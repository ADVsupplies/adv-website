// Which delivery slots are full. A slot is a date + window, e.g. "2027-01-05/08:00-10:00".
// Full = staff marked it full on /slots.html, or it reached the limit of paid online deliveries.
// Phone and yard orders carry no delivery time in Square, so only website orders are counted.
import { getStore } from "@netlify/blobs";
import { CONFIG } from "./config.mjs";
import { sq } from "./square.mjs";
import { deliverySlots, localDate, validDate } from "./order.mjs";

const store = () => getStore({ name: "delivery-slots", consistency: "strong" });
const MARK = "mark/"; // mark/<date>/<window> = "full", or "open" (staff keep it open past the limit)
const LIMIT = "limit"; // online deliveries per slot; missing = no limit

export async function readMarks() {
  const s = store();
  const { blobs } = await s.list({ prefix: MARK });
  const today = localDate(new Date());
  const keys = blobs.map((b) => b.key).filter((k) => k.slice(MARK.length) >= today);
  const vals = await Promise.all(keys.map((k) => s.get(k)));
  return Object.fromEntries(keys.map((k, i) => [k.slice(MARK.length), vals[i]]));
}
export async function readLimit() {
  const n = parseInt(await store().get(LIMIT), 10);
  return n > 0 ? n : null;
}
export async function setLimit(n) {
  if (n == null) await store().delete(LIMIT);
  else await store().set(LIMIT, String(n));
}
export async function setMark(slot, value) {
  if (value) await store().set(MARK + slot, value);
  else await store().delete(MARK + slot);
}

// The slot a Square order holds, or null when it doesn't hold one (unpaid, cancelled, refunded, pick up).
export function slotOf(order) {
  if (!(order.tenders || []).length || (order.net_amount_due_money?.amount ?? 0) !== 0) return null;
  if (order.state === "CANCELED" || (order.fulfillments || []).some((f) => f.state === "CANCELED")) return null;
  if ((order.net_amounts?.total_money?.amount ?? 1) === 0) return null; // fully refunded
  const note = (order.line_items || []).map((l) => String(l.note || "")).find((n) => n.startsWith("DELIVER TO: "));
  if (!note) return null;
  const parts = note.split(" | ");
  const time = parts.find((p) => p.startsWith("TIME: "));
  const w = time && CONFIG.deliveryWindows.find((x) => x.label === time.slice(6).trim());
  return w && /^\d{4}-\d{2}-\d{2}$/.test(parts[1]) ? `${parts[1]}/${w.id}` : null;
}

// { "2027-01-05/08:00-10:00": 2 } from paid website orders
export async function countOnline(now = new Date()) {
  const counts = {};
  const since = new Date(now.getTime() - (CONFIG.maxDaysAhead + 5) * 86400000).toISOString();
  let cursor;
  do {
    const r = await sq("/v2/orders/search", {
      method: "POST",
      body: {
        location_ids: [CONFIG.locationId],
        limit: 500,
        cursor,
        query: {
          filter: {
            source_filter: { source_names: ["ADV Website"] },
            state_filter: { states: ["OPEN", "COMPLETED"] },
            date_time_filter: { created_at: { start_at: since } },
          },
          sort: { sort_field: "CREATED_AT", sort_order: "DESC" },
        },
      },
    });
    for (const o of r.orders || []) {
      const s = slotOf(o);
      if (s) counts[s] = (counts[s] || 0) + 1;
    }
    cursor = r.cursor;
  } while (cursor);
  return counts;
}

export function isFull(slot, { marks, counts, limit }) {
  if (marks[slot]) return marks[slot] === "full";
  return !!limit && (counts[slot] || 0) >= limit;
}

const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timed out")), ms))]);

// Every full slot from today on. Never throws: if a source is down, its slots stay bookable,
// because a missed "full" is a phone call but a broken checkout is a lost order.
export async function fullSlots() {
  const safe = (p, fallback, what) => within(p, 4000).catch((e) => (console.error("slots:", what, e.message), fallback));
  const [marks, limit] = await Promise.all([safe(readMarks(), {}, "marks"), safe(readLimit(), null, "limit")]);
  const counts = limit ? await safe(countOnline(), {}, "counts") : {};
  const today = localDate(new Date());
  return [...new Set([...Object.keys(marks), ...Object.keys(counts)])]
    .filter((s) => s >= today && isFull(s, { marks, counts, limit }))
    .sort();
}

// Days and windows for the staff page: the same ones checkout can offer.
export function bookableDays(now = new Date()) {
  const days = [];
  const start = Date.parse(localDate(now) + "T12:00:00Z");
  for (let i = 0; i <= CONFIG.maxDaysAhead; i++) {
    const date = new Date(start + i * 86400000).toISOString().slice(0, 10);
    if (!validDate(date, now, "delivery")) continue;
    const windows = deliverySlots(1, date, now);
    if (windows.length) days.push({ date, windows });
  }
  return days;
}
