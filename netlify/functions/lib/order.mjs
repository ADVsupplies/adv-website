import { adSource } from "./adsource.mjs";
import { CONFIG } from "./config.mjs";
import { SUBURBS } from "./suburbs.mjs";

export class InputError extends Error {}

const round2 = (n) => Math.round(n * 100) / 100;

export function findSuburb(name) {
  const k = String(name || "").trim().toLowerCase();
  return SUBURBS.find((s) => s.s.toLowerCase() === k) || null;
}

// Melbourne-local date "YYYY-MM-DD" for a Date
export function localDate(d, tz = CONFIG.timeZone) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

// RFC3339 timestamp for a local date + hour in Melbourne (handles daylight saving)
export function localTimestamp(dateStr, hour, tz = CONFIG.timeZone) {
  const guess = new Date(`${dateStr}T${String(hour).padStart(2, "0")}:00:00Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(guess).map((p) => [p.type, p.value])
  );
  const asLocal = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  const offsetMin = Math.round((asLocal - guess.getTime()) / 60000);
  const sign = offsetMin >= 0 ? "+" : "-";
  const a = Math.abs(offsetMin);
  return `${dateStr}T${String(hour).padStart(2, "0")}:00:00${sign}${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}`;
}

// Melbourne-local time "HH:MM" (24h) for a Date
export function localTime(d, tz = CONFIG.timeZone) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", hour: "2-digit", minute: "2-digit" })
      .formatToParts(d).map((x) => [x.type, x.value])
  );
  return `${p.hour}:${p.minute}`;
}
// "9:42am" style label for a Date, Melbourne time
export function prettyTime(d, tz = CONFIG.timeZone) {
  const [h, m] = localTime(d, tz).split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")}${h < 12 ? "am" : "pm"}`;
}
// Can a delivery still be booked for today? Only before CONFIG.sameDayCutoff (Melbourne time).
export function sameDayOpen(now = new Date()) {
  return !!CONFIG.sameDayCutoff && localTime(now) < CONFIG.sameDayCutoff;
}
export function isToday(dateStr, now = new Date()) {
  return dateStr === localDate(now);
}

export function validDate(dateStr, now = new Date(), mode = "pickup") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || "")) return false;
  const today = localDate(now);
  const day = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 86400000;
  const diff = day(dateStr) - day(today);
  const wd = new Date(day(dateStr) * 86400000).getUTCDay();
  const first = mode === "delivery" && sameDayOpen(now) ? 0 : CONFIG.firstDayOffset;
  return diff >= first && diff <= CONFIG.maxDaysAhead && !CONFIG.closedWeekdays.includes(wd) && !holidayClosed(dateStr);
}

// Public holidays / special trading days (CONFIG.specialDays).
export function specialDay(dateStr) {
  return (CONFIG.specialDays || []).find((d) => d.date === dateStr) || null;
}
export function holidayClosed(dateStr) {
  const d = specialDay(dateStr);
  return !!(d && d.closed);
}
export function prettyDate(dateStr) {
  const d = new Date(dateStr + "T12:00:00Z");
  return d.toLocaleDateString("en-AU", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
}
export function holidayMessage(dateStr) {
  const d = specialDay(dateStr);
  return d && d.closed ? `We're closed on ${d.name} (${prettyDate(dateStr)}). Please choose another date.` : "";
}

// Delivery times offered for a zone: ["08:00", "08:30", ...] up to the zone's latest time.
// Delivery windows offered for a zone, e.g. ["08:00-10:00", "11:00-13:00"].
// Same day (before the cutoff): only windows that start after the cutoff.
export function deliverySlots(zone, dateStr, now = new Date()) {
  const day = dateStr ? specialDay(dateStr) : null;
  if (day && day.closed) return [];
  const today = dateStr && isToday(dateStr, now);
  if (today && !sameDayOpen(now)) return [];
  return CONFIG.deliveryWindows
    .filter((w) => !w.maxZone || zone <= w.maxZone)
    .filter((w) => !day || !day.windows || day.windows.includes(w.id))
    .filter((w) => !today || w.id.slice(0, 5) > CONFIG.sameDayCutoff)
    .map((w) => w.id);
}
export function cutoffLabel() {
  const [h, m] = String(CONFIG.sameDayCutoff || "10:00").split(":").map(Number);
  return `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""}${h < 12 ? "am" : "pm"}`;
}
export function timeLabel(id) {
  const w = CONFIG.deliveryWindows.find((x) => x.id === id);
  return w ? w.label : String(id);
}

export function auPhone(p) {
  const d = String(p || "").replace(/[^\d+]/g, "");
  if (/^\+61\d{9}$/.test(d)) return d;
  if (/^61\d{9}$/.test(d)) return "+" + d;
  if (/^0\d{9}$/.test(d)) return "+61" + d.slice(1);
  return null;
}

// Turn the cart into Square line items. Prices always come from the Square catalog, never the browser.
export function buildLines(catalog, items) {
  if (!Array.isArray(items) || !items.length) throw new InputError("Your cart is empty.");
  const byId = Object.fromEntries(catalog.products.map((p) => [p.id, p]));
  const lines = [];
  let bulkCount = 0;
  const volumes = [];
  const noZone = [];
  for (const it of items) {
    const p = byId[it.id];
    if (!p) throw new InputError("One of the products in your cart is no longer available. Please refresh the page.");
    if (p.quote) throw new InputError(`${p.name} is priced on request. Please call ${CONFIG.phone} or send us a quote request.`);
    if (p.bulk) {
      const q = round2(+it.qty);
      const step = CONFIG.bulkStep;
      if (!(q >= step) || Math.abs(q / step - Math.round(q / step)) > 1e-9)
        throw new InputError(`${p.name}: choose a quantity in ${step} m³ steps.`);
      if (q > CONFIG.bulkMaxPerProduct)
        throw new InputError(`${p.name}: for 10 m³ or more please call us on ${CONFIG.phone}.`);
      if (p.stock != null && q > p.stock)
        throw new InputError(p.stock < step ? `${p.name} is sold out. Please call ${CONFIG.phone}.` : `${p.name}: only ${p.stock} m³ in stock.`);
      bulkCount++;
      volumes.push(q);
      const fx = p._fixed && p._fixed[q];
      if (q < 1 && fx) lines.push({ catalog_object_id: fx.id, quantity: "1" });
      else
        // One clear line per material, e.g. "Tree Mulch x 2.5 m³" at the full price.
        // (Square's payment page rounds 2.5 m³ to "x 2" when the line is a catalog item.)
        // Make reads the cubic metres from the " x N" at the end of the name.
        lines.push({
          name: `${p.name} x ${String(q)} m³`.slice(0, 500),
          quantity: "1",
          base_price_money: { amount: Math.round(p.price * q), currency: "AUD" },
        });
    } else {
      if (!p.deliver) noZone.push(p.name);
      const v = p.variations.find((x) => x.id === it.variationId) || (p.variations.length === 1 ? p.variations[0] : null);
      if (!v) throw new InputError(`${p.name}: choose an option.`);
      const q = Math.floor(+it.qty);
      if (!(q >= 1 && q <= 999)) throw new InputError(`${p.name}: quantity must be between 1 and 999.`);
      if (v.stock != null && q > v.stock)
        throw new InputError(v.stock === 0 ? `${p.name} is sold out. Please call ${CONFIG.phone}.` : `${p.name}: only ${v.stock} in stock.`);
      lines.push({ catalog_object_id: v.id, quantity: String(q) });
    }
  }
  return { lines, bulkCount, volumes, noZone };
}

// Can two materials (m³ each) share one truck's two compartments?
export function fitsTogether(a, b) {
  const hi = Math.max(a, b), lo = Math.min(a, b);
  return CONFIG.fleet.some((t) => t.splits.some(([x, y]) => hi <= x && lo <= y));
}

// Fewest truck loads for a list of bulk volumes (m³), using the real fleet in config.
export function loadsFor(volumes) {
  const v = volumes.filter((x) => x > 0);
  if (!v.length) return 1; // bags / hardware only
  const maxSingle = Math.max(...CONFIG.fleet.map((t) => t.single));
  let loads = 0;
  const left = [];
  for (const q of v) {
    loads += Math.floor(q / maxSingle);
    const rest = Math.round((q % maxSingle) * 100) / 100;
    if (rest > 0) left.push(rest);
  }
  left.sort((x, y) => y - x);
  if (left.length > 10) return loads + left.length;
  const best = (list) => {
    if (!list.length) return 0;
    const [a, ...rest] = list;
    let m = 1 + best(rest);
    for (let j = 0; j < rest.length; j++)
      if (fitsTogether(a, rest[j])) m = Math.min(m, 1 + best(rest.filter((_, i) => i !== j)));
    return m;
  };
  return loads + best(left);
}

// full = delivery slots that can't be booked, as "date/window" (see slots.mjs)
export function buildOrder(catalog, body, now = new Date(), full = []) {
  const mode = body.mode === "pickup" ? "pickup" : "delivery";
  const c = body.contact || {};
  const first = String(c.first || "").trim().slice(0, 60);
  const last = String(c.last || "").trim().slice(0, 60);
  const email = String(c.email || "").trim().slice(0, 120);
  const phone = auPhone(c.phone);
  if (!first || !last) throw new InputError("Please enter your first and last name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InputError("Please enter a valid email address.");
  if (!phone) throw new InputError("Please enter a valid Australian phone number.");
  if (/^\d{4}-\d{2}-\d{2}$/.test(body.date || "") && CONFIG.closedWeekdays.includes(new Date(body.date + "T12:00:00Z").getUTCDay()))
    throw new InputError(mode === "delivery" ? CONFIG.sundayMessage : "Pick up is Monday to Saturday. Please choose another date.");
  if (holidayClosed(body.date)) throw new InputError(holidayMessage(body.date));
  if (mode === "delivery" && isToday(body.date, now) && !sameDayOpen(now))
    throw new InputError(`Same-day delivery is only for orders placed before ${cutoffLabel()}. Please choose another date.`);
  if (!validDate(body.date, now, mode))
    throw new InputError(mode === "delivery" && sameDayOpen(now)
      ? "Please choose a valid date (Monday to Saturday)."
      : "Please choose a valid date (Monday to Saturday, from tomorrow).");
  let notes = String(body.notes || "").trim().slice(0, 400);
  if (mode === "delivery") {
    const tip = CONFIG.tipLocations.find((t) => t.toLowerCase() === String(body.tip || "").toLowerCase());
    if (!tip) throw new InputError("Please choose where to tip it: " + CONFIG.tipLocations.join(", ") + ".");
    notes = "TIP ON: " + tip.toUpperCase() + (notes ? " | " + notes : "");
  }

  // Pick up by someone else: the buyer names who is collecting (name + mobile only).
  let collector = null;
  if (mode === "pickup" && body.collector && (body.collector.name || body.collector.phone)) {
    const cName = String(body.collector.name || "").replace(/[|\n\r]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
    const cPhone = auPhone(body.collector.phone);
    if (cName.split(" ").length < 2) throw new InputError("Please enter the collector's first and last name.");
    if (!cPhone || !/^\+614\d{8}$/.test(cPhone)) throw new InputError("Please enter the collector's Australian mobile number (04xx xxx xxx).");
    collector = { name: cName, phone: cPhone };
  }

  const { lines, bulkCount, volumes, noZone } = buildLines(catalog, body.items);
  if (mode === "pickup" && volumes.reduce((x, y) => x + y, 0) >= CONFIG.minBulkForDelivery)
    throw new InputError(`Bulk orders of ${CONFIG.minBulkForDelivery} m³ or more are delivery only. Please choose delivery.`);
  const display = `${first} ${last}`;
  const from = adSource(body.ad); // paid ad the customer came from: -G Google, -M / -MV Facebook/Instagram
  const ref = "WEB-" + now.getTime().toString(36).toUpperCase().slice(-6) + Math.random().toString(36).slice(2, 4).toUpperCase() + (from ? "-" + from.code : "");

  let zoneLine = null;
  let suburb = null;
  let address = null;
  if (mode === "delivery") {
    suburb = findSuburb(body.suburb);
    if (!suburb) throw new InputError(`We don't have a set rate for that suburb. Please call ${CONFIG.phone} to arrange delivery.`);
    const zone = catalog.zones[suburb.z];
    if (!zone) throw new InputError(`Delivery to Zone ${suburb.z} isn't available online right now. Please call ${CONFIG.phone}.`);
    const line1 = String(body.address?.line1 || "").trim().slice(0, 120);
    const line2 = String(body.address?.line2 || "").trim().slice(0, 120);
    const postcode = String(body.address?.postcode || suburb.pc || "").trim();
    if (line1.length < 4) throw new InputError("Please enter the street address for delivery.");
    if (!/^\d{4}$/.test(postcode)) throw new InputError("Please enter a 4-digit postcode.");
    if (noZone.length)
      throw new InputError(`Pick up only: ${noZone.join(", ")}. We deliver bulk materials and timber sleepers. Remove ${noZone.length > 1 ? "these items" : "this item"} or choose pick up.`);
    const totalBulk = volumes.reduce((a, b) => a + b, 0);
    if (bulkCount && totalBulk < CONFIG.minBulkForDelivery)
      throw new InputError(`Minimum delivery is ${CONFIG.minBulkForDelivery} m³ in total (products can be mixed). Anything less is pick up only. Please choose pick up.`);
    const loads = loadsFor(volumes);
    if (loads > CONFIG.maxLoads)
      throw new InputError(`That order needs more than ${CONFIG.maxLoads} truck loads. Please call ${CONFIG.phone} and we'll organise it.`);
    lines.push({ catalog_object_id: zone.variationId, quantity: String(loads) });
    address = { line1: line2 ? `${line1}, ${line2}` : line1, suburb: suburb.s, postcode };
    const slots = deliverySlots(suburb.z, body.date, now);
    const day = specialDay(body.date);
    const sameDay = isToday(body.date, now);
    if (sameDay && !slots.length)
      throw new InputError(`There are no same-day delivery times left for Zone ${suburb.z}. Please choose another date or call ${CONFIG.phone}.`);
    if (!slots.includes(String(body.time || "")))
      throw new InputError(sameDay
        ? `For same-day delivery please choose: ${slots.map(timeLabel).join(", ")}.`
        : day && day.hours
        ? `${day.name} (${prettyDate(body.date)}) has shorter hours. Please choose a delivery time: ${slots.map(timeLabel).join(", ")}.`
        : `Please choose a delivery time: ${slots.map(timeLabel).join(", ")} for Zone ${suburb.z}.`);
    if (full.includes(`${body.date}/${body.time}`))
      throw Object.assign(new InputError(`Sorry, ${timeLabel(body.time)} on ${prettyDate(body.date)} is now full. Please choose another time or date.`), { slotFull: true });
    // Staff see when the order was placed, and same-day orders stand out, in the Detrack
    // Instructions (Make copies everything from "TIME:" onwards into ACCESS).
    const placed = `${prettyDate(localDate(now)).replace(",", "")}, ${prettyTime(now)}`;
    notes = "TIME: " + timeLabel(body.time) + " | " + (sameDay ? `SAME DAY ORDER - placed ${prettyTime(now)}` : `ORDERED: ${placed}`) + " | " + notes;
    zoneLine = lines[lines.length - 1];
  }

  // Delivery details travel on the Square order in a note on the delivery line:
  //   DELIVER TO: address | date | name | phone | email | TIME: 9:30 AM | TIP ON: X | customer notes
  // Make splits it on " | " to build the Detrack job. Square payment links keep neither a
  // delivery fulfillment nor order metadata, so nothing relies on those.
  const clip = (s, n = 250) => String(s).slice(0, n);
  const bar = (s) => String(s).replace(/\s*\|\s*/g, " "); // keep the note's " | " separators unambiguous
  const metadata = { adv_mode: mode, adv_name: clip(display), adv_phone: phone, adv_email: clip(email), adv_date: body.date };
  if (notes) metadata.adv_note = clip(notes);
  if (mode === "delivery") metadata.adv_time = String(body.time);
  if (mode === "delivery") {
    metadata.adv_line1 = clip(address.line1);
    metadata.adv_suburb = address.suburb;
    metadata.adv_postcode = address.postcode;
    zoneLine.note = clip(
      `DELIVER TO: ${address.line1}, ${address.suburb} VIC ${address.postcode} | ${body.date} | ${bar(display)} | ${phone} | ${bar(email)}${notes ? " | " + notes : ""}`,
      480
    );
  } else {
    // COLLECTOR: name +614xxxxxxxx  (Make texts the staff and the collector from this)
    if (collector) metadata.adv_collector = clip(`${collector.name} ${collector.phone}`);
    lines[0].note = clip(
      `PICK UP: ${body.date} | ${bar(display)} | ${phone} | ${bar(email)}${collector ? ` | COLLECTOR: ${collector.name} ${collector.phone}` : ""}${notes ? " | " + bar(notes) : ""}`,
      480
    );
  }

  const order = {
    location_id: CONFIG.locationId,
    reference_id: ref,
    source: { name: "ADV Website" },
    pricing_options: { auto_apply_taxes: true },
    line_items: lines,
    metadata,
  };
  return { order, ref, mode, contact: { first, last, email, phone }, address, suburb, notes, collector };
}
