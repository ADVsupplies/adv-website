/* Holiday trading hours notice, shown on every page until the last day has passed (Melbourne time).
   Checkout and the chat helper use CONFIG.specialDays in netlify/functions/lib/config.mjs:
   keep the two lists the same. To retire the notice, just let the dates pass. */
(function () {
  // icon: tree | gift | star | sun | cal | spark | party
  var DAYS = [
    { date: "2026-12-24", label: "Thu 24 Dec", name: "Christmas Eve", text: "7:30am to 4pm", icon: "star" },
    { date: "2026-12-25", label: "Fri 25 Dec", name: "Christmas Day", text: "Closed", icon: "tree" },
    { date: "2026-12-26", label: "Sat 26 Dec", name: "Boxing Day", text: "Closed", icon: "gift" },
    { date: "2026-12-27", label: "Sun 27 Dec", name: "", text: "8:30am to 2:30pm", icon: "sun" },
    { date: "2026-12-28", label: "Mon 28 Dec", name: "Public holiday", text: "7:30am to 2:30pm", icon: "cal" },
    { date: "2026-12-29", label: "Tue 29 Dec", name: "", text: "7:30am to 3pm", icon: "cal" },
    { date: "2026-12-30", until: "2026-12-31", label: "Wed 30 to Thu 31 Dec", name: "", text: "7:30am to 4pm", icon: "cal" },
    { date: "2027-01-01", label: "Fri 1 Jan", name: "New Year's Day", text: "Closed", icon: "spark" },
  ];
  var today;
  try { today = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
  catch (e) { today = new Date().toISOString().slice(0, 10); }
  var left = DAYS.filter(function (d) { return (d.until || d.date) >= today; });
  if (!left.length) return;

  var ICON = {
    tree: '<path d="M12 2l3 5h-2l4 6h-3l4 6H6l4-6H7l4-6H9z" fill="#2E8B57"/><rect x="11" y="19" width="2" height="3" fill="#7A4A1F"/><circle cx="12" cy="2.6" r="1.4" fill="#F5C518"/><circle cx="10" cy="12" r=".9" fill="#C80000"/><circle cx="14" cy="15.5" r=".9" fill="#F5C518"/><circle cx="11" cy="17" r=".9" fill="#C80000"/>',
    gift: '<rect x="3" y="9" width="18" height="12" rx="1.5" fill="#C80000"/><rect x="2" y="6.5" width="20" height="4" rx="1" fill="#E23A3A"/><rect x="11" y="6.5" width="2" height="14.5" fill="#F5C518"/><path d="M12 6.5C10 3 6.5 3.5 7.5 5.5c.8 1.4 3 1 4.5 1zM12 6.5c2-3.5 5.5-3 4.5-1-.8 1.4-3 1-4.5 1z" fill="#F5C518"/>',
    star: '<path d="M12 2l2.9 6.2 6.6.7-5 4.5 1.4 6.6L12 16.8 6.1 20l1.4-6.6-5-4.5 6.6-.7z" fill="#F5C518" stroke="#B88A00" stroke-width=".8"/>',
    sun: '<circle cx="12" cy="12" r="4.5" fill="#F5C518"/><g stroke="#F5C518" stroke-width="2" stroke-linecap="round"><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></g>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2" fill="#fff" stroke="#1A1A1A" stroke-width="1.6"/><rect x="3" y="5" width="18" height="5" rx="2" fill="#C80000"/><path d="M8 3v4M16 3v4" stroke="#1A1A1A" stroke-width="1.8" stroke-linecap="round"/><path d="M7.5 14h3M13.5 14h3M7.5 17.5h3" stroke="#1A1A1A" stroke-width="1.6" stroke-linecap="round"/>',
    spark: '<g stroke-linecap="round" stroke-width="1.8"><path d="M12 12V3" stroke="#F5C518"/><path d="M12 12l6.4-6.4" stroke="#C80000"/><path d="M12 12h9" stroke="#2E8B57"/><path d="M12 12l6.4 6.4" stroke="#F5C518"/><path d="M12 12v9" stroke="#C80000"/><path d="M12 12l-6.4 6.4" stroke="#2E8B57"/><path d="M12 12H3" stroke="#F5C518"/><path d="M12 12L5.6 5.6" stroke="#C80000"/></g><circle cx="12" cy="12" r="2" fill="#fff"/>',
    party: '<path d="M4 21l5-14 9 9z" fill="#F5C518" stroke="#B88A00" stroke-width=".8"/><path d="M6.2 15l3 3M7.6 11l5.4 5.4" stroke="#C80000" stroke-width="1.6"/><circle cx="17" cy="5" r="1.2" fill="#C80000"/><circle cx="20" cy="9" r="1" fill="#2E8B57"/><circle cx="14" cy="3.5" r=".9" fill="#2E8B57"/><path d="M15 9c1-2 3-2.5 4-4" stroke="#C80000" stroke-width="1.4" fill="none" stroke-linecap="round"/>'
  };
  function svg(name, size) { return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" aria-hidden="true" focusable="false">' + (ICON[name] || "") + "</svg>"; }

  var css = document.createElement("style");
  css.textContent =
    ".hol{position:relative;background:#C80000;color:#fff;font:500 15px/1.35 Barlow,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;overflow:hidden}" +
    ".hol::before{content:'';position:absolute;inset:0;opacity:.12;background-image:radial-gradient(#fff 1.2px,transparent 1.6px),radial-gradient(#fff 1px,transparent 1.4px);background-size:38px 38px,23px 23px;background-position:0 0,11px 17px;pointer-events:none}" +
    ".hol-in{position:relative;max-width:1440px;margin:0 auto;padding:14px 28px 20px;display:flex;align-items:center;gap:18px}" +
    ".hol-t{display:flex;align-items:center;gap:10px;flex:0 0 auto}" +
    ".hol-t b{font-family:'Barlow Condensed',Impact,sans-serif;font-weight:800;font-size:26px;line-height:.95;text-transform:uppercase;letter-spacing:.02em;color:#F5C518}" +
    ".hol-t b small{display:block;font-size:14px;color:#fff;letter-spacing:.06em}" +
    ".hol-list{display:flex;flex-wrap:wrap;gap:8px;flex:1 1 auto}" +
    ".hol-d{display:flex;align-items:center;gap:8px;background:#fff;color:#1A1A1A;border-radius:10px;padding:6px 12px 6px 8px;box-shadow:0 2px 0 rgba(0,0,0,.18)}" +
    ".hol-d svg{flex:0 0 auto}.hol-d .w{display:flex;flex-direction:column;line-height:1.15}" +
    ".hol-d .l{font-size:12.5px;font-weight:600;color:#5A5A5A}.hol-d .l em{font-style:normal;color:#C80000;font-weight:700}" +
    ".hol-d .h{font-weight:800;font-size:15px}" +
    ".hol-d.hol-x{background:#1A1A1A;color:#fff}.hol-d.hol-x .l{color:#BDBDBD}.hol-d.hol-x .l em{color:#F5C518}.hol-d.hol-x .h{color:#F5C518;text-transform:uppercase;letter-spacing:.04em}" +
    ".hol-d.hol-n{background:#F5C518}.hol-d.hol-n .l{color:#1A1A1A}" +
    ".hol-lights{position:absolute;left:0;right:0;bottom:4px;height:10px;display:flex;justify-content:space-around;pointer-events:none}" +
    ".hol-lights i{width:7px;height:10px;border-radius:50% 50% 45% 45%;background:#F5C518;animation:holtw 2.4s ease-in-out infinite}" +
    ".hol-lights i:nth-child(3n+1){background:#2E8B57;animation-delay:.8s}.hol-lights i:nth-child(3n+2){background:#fff;animation-delay:1.6s}" +
    "@keyframes holtw{0%,100%{opacity:1}50%{opacity:.35}}" +
    "@media (prefers-reduced-motion:reduce){.hol-lights i{animation:none}}" +
    ".hol-foot{display:block;margin-top:8px}" +
    ".hol-now{display:none}" +
    "@media(max-width:900px){.hol-in{flex-direction:column;align-items:flex-start;padding:12px 16px 20px;gap:10px}.hol-t b{font-size:22px}.hol-list{display:grid;grid-template-columns:1fr 1fr;width:100%;gap:6px}.hol-d{padding:6px 8px}.hol-d .h{font-size:14px}}" +
    // Phones: one line with today's hours that opens to the full list, so products aren't pushed down the page.
    "@media(max-width:640px){.hol-in{padding:0 16px;gap:0}.hol-t{display:none}.hol-now{display:flex;align-items:center;gap:8px;width:100%;min-height:46px;padding:6px 0;background:none;border:0;color:#fff;font:600 15px/1.25 Barlow,system-ui,sans-serif;text-align:left;cursor:pointer}.hol-now b{color:#F5C518}.hol-now u{margin-left:auto;white-space:nowrap}.hol-now svg{flex:0 0 auto}.hol-list,.hol-lights{display:none}.hol.open .hol-list{display:grid;padding:4px 0 14px}}";
  document.head.appendChild(css);

  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var items = left.map(function (d) {
    var closed = /closed/i.test(d.text);
    return '<div class="hol-d' + (closed ? " hol-x" : "") + '">' + svg(d.icon, 26) + '<span class="w"><span class="l">' + esc(d.label) + (d.name ? " <em>" + esc(d.name) + "</em>" : "") + '</span><span class="h">' + esc(closed ? "Closed" : "Open " + d.text) + "</span></span></div>";
  }).join("") + '<div class="hol-d hol-n">' + svg("party", 26) + '<span class="w"><span class="l">Sat 2 Jan onwards</span><span class="h">Back to normal hours!</span></span></div>';
  var now = left[0].date <= today ? left[0] : null, shut = now && /closed/i.test(now.text);
  var line = now ? "Today: <b>" + esc(shut ? "Closed" : now.text) + "</b>" : "Holiday trade hours";
  var lights = new Array(40).join("<i></i>");

  function show() {
    var bar = document.createElement("div");
    bar.className = "hol"; bar.setAttribute("role", "note"); bar.setAttribute("aria-label", "Holiday trading hours");
    bar.innerHTML = '<div class="hol-in"><div class="hol-t">' + svg("tree", 40) + '<b>Holiday<br>trade hours<small>Christmas &amp; New Year</small></b></div><button type="button" class="hol-now" aria-expanded="false">' + svg("tree", 24) + "<span>" + line + '</span><u>Holiday hours</u></button><div class="hol-list">' + items + '</div></div><div class="hol-lights">' + lights + "</div>";
    var btn = bar.querySelector(".hol-now");
    btn.addEventListener("click", function () { btn.setAttribute("aria-expanded", bar.classList.toggle("open")); });
    var header = document.querySelector("header.sh");
    if (header && header.parentNode) header.parentNode.insertBefore(bar, header.nextSibling);
    else document.body.insertBefore(bar, document.body.firstChild);

    // Footer "Visit the yard" hours
    [].forEach.call(document.querySelectorAll(".sf-col"), function (col) {
      var h = col.querySelector("h4"), p = col.querySelector("p");
      if (!h || !p || !/visit the yard/i.test(h.textContent)) return;
      var f = document.createElement("small"); f.className = "hol-foot";
      f.innerHTML = "Holiday hours: " + left.map(function (d) { return esc(d.label) + " " + esc(/closed/i.test(d.text) ? "closed" : d.text); }).join(", ") + ".";
      p.appendChild(f);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", show); else show();
})();
