import { createHash, timingSafeEqual } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { adSource } from "./lib/adsource.mjs";
import { localDate } from "./lib/order.mjs";

// Anonymous count of how far visitors get towards an order (sent by public/steps.js).
// Each step is stored as one empty entry named day/source/step/random: no names, addresses or visitor ids.
const STEPS = ["visit", "product", "cart", "suburb-ok", "suburb-outside", "blocked-mixed", "blocked-other", "details", "address-none", "address-ok", "pay-pressed", "pay-error", "checkout"];
// SHA-256 of the key that reads the totals.
const READ_KEY_HASH = "c8786247f9ed2edace06e5a5d9886fc444d10ac8c5f8c0ccff1d168887dd6003";

const json = (status, obj) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

// POST /api/steps { step, ad }      -> 204
// GET  /api/steps  (x-steps-key)    -> { "2026-12-24": { "M": { "visit": 12, "cart": 1 } } }
export default async (req) => {
  const store = getStore("order-steps");
  if (req.method === "POST") {
    let host = "";
    try { host = new URL(req.headers.get("origin") || "").host; } catch {}
    if (host !== new URL(req.url).host) return json(403, { error: "Forbidden" });
    const body = await req.json().catch(() => null);
    if (!body || !STEPS.includes(body.step)) return json(400, { error: "Bad request" });
    const from = adSource(body.ad);
    try {
      await store.set(`${localDate(new Date())}/${from ? from.code : "other"}/${body.step}/${crypto.randomUUID()}`, "1");
    } catch (e) {
      console.error("step not counted", e.message);
    }
    return new Response(null, { status: 204 });
  }
  if (req.method === "GET") {
    const given = createHash("sha256").update(req.headers.get("x-steps-key") || "").digest();
    if (!timingSafeEqual(given, Buffer.from(READ_KEY_HASH, "hex"))) return json(403, { error: "Forbidden" });
    const { blobs } = await store.list();
    const out = {};
    for (const { key } of blobs) {
      const [day, source, step] = key.split("/");
      const s = ((out[day] ||= {})[source] ||= {});
      s[step] = (s[step] || 0) + 1;
    }
    return json(200, out);
  }
  return json(405, { error: "Method not allowed" });
};

export const config = { path: "/api/steps" };
