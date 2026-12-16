/* Holiday trading hours notice, shown on every page until the last day has passed (Melbourne time).
   Checkout and the chat helper use CONFIG.specialDays in netlify/functions/lib/config.mjs:
   keep the two lists the same. To retire the notice, just let the dates pass. */
(function () {
  var DAYS = [
    { date: "2026-12-24", label: "Thu 24 Dec", name: "", text: "Open 7:30am to 4pm" },
    { date: "2026-12-25", label: "Fri 25 Dec", name: "Christmas Day", text: "Closed" },
    { date: "2026-12-26", label: "Sat 26 Dec", name: "Boxing Day", text: "Closed" },
    { date: "2026-12-27", label: "Sun 27 Dec", name: "", text: "Open 8:30am to 2:30pm" },
    { date: "2026-12-28", label: "Mon 28 Dec", name: "Public holiday", text: "Open 7:30am to 2:30pm" },
    { date: "2026-12-29", until: "2026-12-31", label: "Tue 29 to Thu 31 Dec", name: "", text: "Open 7:30am to 4pm" },
    { date: "2027-01-01", label: "Fri 1 Jan", name: "New Year's Day", text: "Closed" },
  ];
  var today;
  try { today = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
  catch (e) { today = new Date().toISOString().slice(0, 10); }
  var left = DAYS.filter(function (d) { return (d.until || d.date) >= today; });
  if (!left.length) return;

  var css = document.createElement("style");
  css.textContent =
    ".hol{background:#F5C518;color:#1A1A1A;font:500 15px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}" +
    ".hol-in{max-width:1440px;margin:0 auto;padding:10px 28px;display:flex;flex-wrap:wrap;align-items:center;gap:4px 18px}" +
    ".hol b{font-weight:800;text-transform:uppercase;letter-spacing:.04em;margin-right:4px}" +
    ".hol span{white-space:nowrap}.hol em{font-style:normal;opacity:.75}" +
    ".hol-foot{display:block;margin-top:8px}" +
    "@media(max-width:600px){.hol-in{padding:8px 16px;font-size:14px}}";
  document.head.appendChild(css);

  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var items = left.map(function (d) {
    return "<span>" + esc(d.label) + (d.name ? " <em>(" + esc(d.name) + ")</em>" : "") + ": <strong>" + esc(d.text) + "</strong></span>";
  }).join("");

  function show() {
    var bar = document.createElement("div");
    bar.className = "hol"; bar.setAttribute("role", "note"); bar.setAttribute("aria-label", "Holiday trading hours");
    bar.innerHTML = '<div class="hol-in"><b>Holiday trade hours</b>' + items + "<span><strong>Sat 2 Jan onwards: back to normal trading hours!</strong></span></div>";
    var header = document.querySelector("header.sh");
    if (header && header.parentNode) header.parentNode.insertBefore(bar, header.nextSibling);
    else document.body.insertBefore(bar, document.body.firstChild);

    // Footer "Visit the yard" hours
    [].forEach.call(document.querySelectorAll(".sf-col"), function (col) {
      var h = col.querySelector("h4"), p = col.querySelector("p");
      if (!h || !p || !/visit the yard/i.test(h.textContent)) return;
      var f = document.createElement("small"); f.className = "hol-foot";
      f.innerHTML = "Holiday hours: " + left.map(function (d) { return esc(d.label) + " " + esc(d.text.toLowerCase()); }).join(", ") + ".";
      p.appendChild(f);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", show); else show();
})();
