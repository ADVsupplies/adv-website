// ===== ADV website settings — edit here =====
export const CONFIG = {
  locationId: process.env.SQUARE_LOCATION_ID || "L1BHBSX7V7V23", // ADV Master Yard
  phone: "(03) 9799 6399",
  email: "sales@advsupplies.com.au",

  // Square categories that are internal groupings, not shop departments
  // WATER TANK: the separate tank items are replaced by one "Contact us for a quote" listing (see quoteProducts).
  hiddenCategories: ["DELIVERY", "TRADE", "FIXED PRICES", "CUSTOM m3", "WATER TANK"],
  // Products kept off the public site (they stay in Square for trade / POS). Matched on the start of the
  // name without the (CUSTOM)/(ONLINE) tag, so "GRANETIC SAND" hides the bulk and the bagged version.
  hiddenProducts: [
    "SANDY LOAM", "BUDGET TOPSOIL", "BAIRNSDALE TOPPINGS",
    // Benjamin's amendments, Dec 2026: removed from the website
    "BLACK & GREY PEBBLES 20-60MM 20KG BAG", // wrong image
    "BRIGHTONLITE CEMENT",
    "ENRICHED PLANTING MIX",
    "FLAT RIVER 20-40MM 20KG BAG", "FLAT RIVER OVERSIZE 20KG BAG",
    "GEELONG GREY (OVERSIZE) 20KG BAG", "GEELONG GREY 7MM 20KG BAG",
    "GRANETIC SAND",
    "ICE 50MM PEBBLE", "ICE PEBBLE 50MM",
    // Not sold in bags: bagged listing removed, bulk listing kept
    "LILYCAN TOPPINGS 20KG BAG", "LUNA PEBBLES 20-40MM 20KG BAG", "NOVA 10-20MM 20KG BAG",
    "OCEAN PEARL 14MM 20KG BAG", "OCEAN PEARL 20MM 20KG BAG", "TUSCAN TOPPINGS 20KG BAG",
    // Ironbark firewood bags: both listings removed (Dec 2026)
    "IRON BARK FIREWOOD (15KG BAG)", "IRONBARK FIREWOOD",
    // No photo and not worth photographing (owner's call, 11 Dec 2026)
    "CYCLONE HAND GARDEN TOOLS-ASSORTED", "CYCLONE HEDGE SHEARS 510MM", "CYCLONE QUICK RELEASE PRUNER-200MM",
    "MIXED FIREWOOD", "CRACK FIX 4.5KG", "CRETEFIX 5KG", "CRETEFIX 10KG", "DIZOLVA WB 5LT",
    "ECO-ETECH WB 10LT", "ECO-ETECH WB 20L", "PINK GRANITE", "RUBBLE",
  ],
  // Listings with no price or cart: they show a "Contact us for a quote" form instead.
  // image: a full URL or a /img/... path; leave null to show the "photo coming soon" tile.
  // exampleImage: true labels the photo "Example photo" and tells customers to call the yard to confirm.
  quoteProducts: [
    {
      id: "quote-formboss-edging",
      name: "FormBoss Garden Edging",
      category: "ACCESSORIES",
      desc: "FormBoss steel garden edging for clean, long-lasting garden bed and path borders. Tell us the lengths, heights and finish you're after and we'll send you a quote.",
      image: null, // send one example photo, saved as /img/quote-formboss.jpg
      exampleImage: true,
    },
    {
      id: "quote-water-tanks",
      name: "Water Tanks",
      category: "WATER TANK",
      desc: "Slimline, super slim, low line, squat and round poly water tanks from 1,000 to 5,000 litres, in a range of colours. Contact the shop to talk through sizes, options and pricing.",
      image: null, // send one example photo, saved as /img/quote-water-tanks.jpg
      exampleImage: true,
    },
  ],
  // Products shown with a "Sold out" label that can't be ordered online. Matched like hiddenProducts.
  soldOutProducts: ["ICE 20MM PEBBLE"],

  // Stock check is OFF (Square counts are not reliable). Set true to block items Square shows at zero.
  enforceStock: false,

  // Bulk (m³) ordering limits for online orders
  bulkStep: 0.25,          // customers order in quarter-metres
  bulkMaxPerProduct: 9.75, // 10 m³ or more = call the yard
  maxLoads: 4,             // the Detrack scenario creates at most 4 jobs per order

  // The six ADV trucks (same names as Detrack). single = most m³ of ONE material.
  // splits = the two-compartment options [bigger side, smaller side] for TWO materials.
  // Bags, hardware, blocks etc. ride in the cab (no extra load).
  fleet: [
    { id: "T1", single: 3, splits: [[1.5, 1.5]] },
    { id: "T2", single: 4, splits: [[2, 2]] },
    { id: "T3", single: 4, splits: [[2, 2]] },
    { id: "T4", single: 8, splits: [[4, 2], [3, 3]] },
    { id: "T5", single: 8, splits: [[4, 2], [3, 3]] },
    { id: "T6", single: 10, splits: [] },
  ],
  minBulkForDelivery: 1,
  // What can be delivered: every bulk (m³) product, plus the non-bulk products matched here.
  // Everything else is pick up only.
  deliverNonBulk: [{ category: "TIMBERS", nameIncludes: "SLEEPER" }],

  // Delivery / pickup dates
  firstDayOffset: 1,       // earliest = tomorrow (pick up, and delivery after the same-day cutoff)
  // Same-day delivery: orders placed before this Melbourne time can book a delivery window
  // later the same day, but only windows that start after the cutoff (e.g. 11am-1pm, 2pm-3:30pm).
  // From the cutoff on, the earliest delivery is tomorrow. Set to null to turn same-day off.
  // (The chat assistant's text in chatbrain.mjs also says 10am: update it if this changes.)
  sameDayCutoff: "10:00",
  maxDaysAhead: 30,
  closedWeekdays: [0],     // 0 = Sunday
  // Delivery times customers can pick (Mon-Sat). Latest time depends on the zone.
  // Delivery time windows customers pick from (Mon-Sat). maxZone limits a window to zones up to that number.
  deliveryWindows: [
    { id: "08:00-10:00", label: "8am - 10am" },
    { id: "11:00-13:00", label: "11am - 1pm" },
    { id: "14:00-15:30", label: "2pm - 3:30pm", maxZone: 3 },
  ],
  // Public holidays / special trading days (Melbourne dates, YYYY-MM-DD).
  // closed: no delivery or pick up that day. hours: shown at checkout and in chat.
  // windows: the only delivery windows offered that day (ids from deliveryWindows above).
  // Past dates are ignored automatically. The site-wide banner lists the same days in public/holiday.js.
  specialDays: [
    { date: "2026-12-24", name: "Christmas Eve", hours: "7:30am to 4pm" },
    { date: "2026-12-25", name: "Christmas Day", closed: true },
    { date: "2026-12-26", name: "Boxing Day", closed: true },
    { date: "2026-12-27", name: "Sunday", hours: "8:30am to 2:30pm" },
    { date: "2026-12-28", name: "Boxing Day public holiday", hours: "7:30am to 2:30pm", windows: ["08:00-10:00", "11:00-13:00"] },
    { date: "2026-12-29", name: "Holiday period", hours: "7:30am to 3pm", windows: ["08:00-10:00", "11:00-13:00"] },
    { date: "2026-12-30", name: "Holiday period", hours: "7:30am to 4pm" },
    { date: "2026-12-31", name: "New Year's Eve", hours: "7:30am to 4pm" },
    { date: "2027-01-01", name: "New Year's Day", closed: true },
  ],
  sundayMessage: "Sunday deliveries: please call the yard on (03) 9799 6399 for availability. A Sunday surcharge applies.",
  deliverHour: 12,         // midday Melbourne = same calendar date in UTC, so Make/Detrack never shift the day
  timeZone: "Australia/Melbourne",

  // Where the truck may tip. Trucks are insured on the road only, so no backyards.
  tipLocations: ["Driveway", "Crossover", "Nature strip"],
};
