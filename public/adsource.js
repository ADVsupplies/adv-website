/* Remembers for 30 days if this visitor arrived from one of our paid ads, so an order or enquiry can be matched to it.
   Only the ad's name is kept on the visitor's own device. No personal details, no third-party tracker. */
(function () {
  "use strict";
  var KEY = "adv_ad", DAYS = 30;
  function read(search) {
    var q = new URLSearchParams(search), g = function (k) { return (q.get(k) || "").toLowerCase(); };
    var src = g("utm_source"), med = g("utm_medium");
    if (q.get("gclid") || q.get("gbraid") || q.get("wbraid") || (src === "google" && /cpc|ppc|paid/.test(med))) return { source: "google" };
    // A plain fbclid also comes from our unpaid Facebook posts, so an ad must carry its utm tags too.
    if (/^(facebook|fb|instagram|ig|meta)/.test(src) && !/organic/.test(med))
      return { source: "meta", ad: (g("utm_content") + " " + g("utm_campaign")).trim().slice(0, 120) };
    return null;
  }
  try {
    var hit = read(location.search);
    if (hit) { hit.at = Date.now(); localStorage.setItem(KEY, JSON.stringify(hit)); }
  } catch (e) {}
  window.ADV_AD = function () {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || "null");
      return v && Date.now() - v.at < DAYS * 864e5 ? { source: v.source, ad: v.ad || "" } : null;
    } catch (e) { return null; }
  };
})();
