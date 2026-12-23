/* Counts how far visitors get towards an order (looked at a product, opened checkout and so on), so we can see where people leave.
   Each step counts once per visit. Sends only the step and which of our ads brought them: no personal details, no visitor id.
   Our own test visits (utm_medium=internal) aren't counted. */
(function () {
  "use strict";
  var done = {}, off = false;
  try {
    done = JSON.parse(sessionStorage.getItem("adv_steps") || "{}") || {};
    if (new URLSearchParams(location.search).get("utm_medium") === "internal") sessionStorage.setItem("adv_nocount", "1");
    off = sessionStorage.getItem("adv_nocount") === "1";
  } catch (e) {}
  window.ADV_STEP = function (step) {
    if (off || done[step]) return;
    done[step] = 1;
    try { sessionStorage.setItem("adv_steps", JSON.stringify(done)); } catch (e) {}
    try {
      fetch("/api/steps", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ step: step, ad: window.ADV_AD ? window.ADV_AD() : null }) }).catch(function () {});
    } catch (e) {}
  };
  window.ADV_STEP("visit");
})();
