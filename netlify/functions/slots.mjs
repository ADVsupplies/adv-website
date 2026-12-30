import { createHash, timingSafeEqual } from "node:crypto";
import { timeLabel } from "./lib/order.mjs";
import { bookableDays, countOnline, fullSlots, isFull, readLimit, readMarks, setLimit, setMark } from "./lib/slots.mjs";

// SHA-256 of the key in the staff page link (/slots.html#<key>). To cancel the link, replace this with a new key's hash.
const STAFF_KEY_HASH = "1f0b5dd292043d0541f429e406e2f76b0c37f035ac08db5085eb76a4e0fb984b";

const json = (status, obj) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

const isStaff = (req) =>
  timingSafeEqual(createHash("sha256").update(req.headers.get("x-slots-key") || "").digest(), Buffer.from(STAFF_KEY_HASH, "hex"));

async function staffView() {
  let countError = false;
  const [marks, limit, counts] = await Promise.all([
    readMarks(),
    readLimit(),
    countOnline().catch((e) => (console.error("slots: counts", e.message), (countError = true), {})),
  ]);
  const days = bookableDays().map(({ date, windows }) => ({
    date,
    windows: windows.map((id) => {
      const slot = `${date}/${id}`;
      return { id, label: timeLabel(id), online: counts[slot] || 0, mark: marks[slot] || null, full: isFull(slot, { marks, counts, limit }) };
    }),
  }));
  return { limit, countError, days };
}

// GET  /api/slots                          -> { full: ["2027-01-05/08:00-10:00"] }   (checkout)
// GET  /api/slots        (x-slots-key)     -> every bookable slot, for /slots.html
// POST /api/slots        (x-slots-key)     { date, window, full } or { limit }
export default async (req) => {
  if (req.method === "GET" && !req.headers.has("x-slots-key"))
    return json(200, { full: await fullSlots() });
  if (!isStaff(req)) return json(403, { error: "This link isn't valid. Ask for the current staff link." });
  try {
    if (req.method === "GET") return json(200, await staffView());
    if (req.method !== "POST") return json(405, { error: "Method not allowed" });
    const body = await req.json().catch(() => null);
    if (body && "limit" in body) {
      if (body.limit !== null && !(Number.isInteger(body.limit) && body.limit >= 1 && body.limit <= 99))
        return json(400, { error: "The limit must be a whole number from 1 to 99, or blank for no limit." });
      await setLimit(body.limit);
      return json(200, await staffView());
    }
    const day = bookableDays().find((d) => d.date === body?.date);
    if (!day || !day.windows.includes(body.window) || typeof body.full !== "boolean")
      return json(400, { error: "That time can no longer be changed. Refresh the page." });
    const slot = `${body.date}/${body.window}`;
    if (body.full) await setMark(slot, "full");
    else {
      // Reopening a slot that is over the online limit needs an "open" mark, or it would close again.
      const [limit, counts] = await Promise.all([readLimit(), countOnline()]);
      await setMark(slot, isFull(slot, { marks: {}, counts, limit }) ? "open" : null);
    }
    return json(200, await staffView());
  } catch (e) {
    console.error("slots error", e);
    return json(502, { error: "Couldn't load or save just now. Please try again." });
  }
};

export const config = { path: "/api/slots" };
