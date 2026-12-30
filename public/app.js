(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var money = function (c) { return "$" + (c / 100).toFixed(2).replace(/\.00$/, ""); };
  var money2 = function (c) { return "$" + (c / 100).toFixed(2); };
  var r2 = function (n) { return Math.round(n * 100) / 100; };
  var fmtM3 = function (q) { return (+q).toFixed(2).replace(/\.?0+$/, "") + " m³"; };

  (function () {
    if (document.getElementById("modal")) return;
    var w = document.createElement("div");
    w.innerHTML = '<div class="modal" id="modal" hidden><div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="mName"><button class="x" data-close aria-label="Close">×</button><div class="m-img" id="mImg"></div><div class="m-body"><div class="m-cat" id="mCat"></div><h3 id="mName"></h3><div class="m-price" id="mPrice"></div><p class="m-desc" id="mDesc"></p><div id="mOpts"></div><div class="m-total"><span>Total</span><b id="mTotal"></b></div><button class="btn block" id="mAdd">Add to cart</button></div></div></div>' +
      '<div class="drawer" id="drawer" hidden><div class="drawer-bg" data-close></div><aside class="drawer-box" aria-label="Cart"><div class="d-head"><h3 id="dTitle">Your cart</h3><button class="x" data-close aria-label="Close">×</button></div><div class="d-body" id="dBody"></div><div class="d-foot" id="dFoot"></div></aside></div>' +
      '<div class="toast" id="toast"></div>';
    while (w.firstChild) document.body.appendChild(w.firstChild);
  })();
  var DATA = null, BYID = {}, ZONES = {};
  var S = { cat: "All", q: "", shown: 48 };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("adv_" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("adv_" + k, JSON.stringify(v)); } catch (e) {} }
  };
  // Checkout details (suburb, address, contact) only last for this visit, so every new visit starts blank.
  var sess = {
    get: function (k, d) { try { var v = sessionStorage.getItem("adv_" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { sessionStorage.setItem("adv_" + k, JSON.stringify(v)); } catch (e) {} }
  };
  try { localStorage.removeItem("adv_checkout"); } catch (e) {}
  var cart = store.get("cart", []);
  var co = sess.get("checkout", { mode: "delivery", suburb: "", contact: {}, address: {}, date: "", notes: "" });
  var step = "cart";

  function save() { store.set("cart", cart); sess.set("checkout", co); var cc = $("#cartCount"); if (cc) cc.textContent = cart.length; }

  // Tell steps.js how far this visitor got (anonymous count, once per visit).
  function count(s) { if (window.ADV_STEP) window.ADV_STEP(s); }
  // A popup or the cart is open: stop the page scrolling and hide the chat button, which would sit over the order buttons.
  function lock(on) { document.body.style.overflow = on ? "hidden" : ""; document.body.classList.toggle("adv-open", on); }

  function toast(msg) { var t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove("show"); }, 2200); }

  /* ---------- suburbs ---------- */
  function findSuburb(name) { var k = String(name || "").trim().toLowerCase(); return DATA.suburbs.filter(function (s) { return s.s.toLowerCase() === k; })[0] || null; }
  function matchSuburbs(v) {
    v = v.trim().toLowerCase(); if (v.length < 2) return [];
    var a = DATA.suburbs.filter(function (s) { return s.s.toLowerCase().indexOf(v) === 0 || s.pc.indexOf(v) === 0; });
    var b = DATA.suburbs.filter(function (s) { return s.s.toLowerCase().indexOf(v) > 0 && a.indexOf(s) < 0; });
    return a.concat(b).slice(0, 8);
  }
  function outsideMsg() {
    return '<div class="res no"><b>Outside our standard area</b>We don\'t have a set online rate for that suburb, but we can often still get a load to you. <a href="tel:0397996399">Call (03) 9799 6399</a> and we\'ll quote it.</div>';
  }
  function zoneMsg(s) {
    var z = ZONES[s.z];
    return '<div class="res ok"><b>Yes, we deliver to ' + esc(s.s) + '</b>Zone ' + s.z + (z ? ' · <span class="price">' + money(z.price) + ' per load</span>' : "") + "</div>";
  }
  // Generic autocomplete; onPick(suburb|null)
  function autocomplete(input, list, onPick) {
    var hits = [], ai = -1;
    function close() { list.style.display = "none"; ai = -1; }
    function pick(s) { input.value = s.s; close(); onPick(s); }
    input.addEventListener("input", function () {
      hits = matchSuburbs(input.value); ai = -1;
      if (!hits.length) { close(); onPick(input.value.trim().length > 3 ? null : undefined); return; }
      list.innerHTML = hits.map(function (s, i) { return '<div data-i="' + i + '">' + esc(s.s) + " " + s.pc + " <small>Zone " + s.z + "</small></div>"; }).join("");
      list.style.display = "block";
      var exact = findSuburb(input.value); onPick(exact || undefined);
    });
    list.addEventListener("mousedown", function (e) { var t = e.target.closest("[data-i]"); if (t) { e.preventDefault(); pick(hits[+t.dataset.i]); } });
    input.addEventListener("keydown", function (e) {
      if (list.style.display !== "block") return;
      var items = list.children;
      if (e.key === "ArrowDown") ai = Math.min(ai + 1, items.length - 1);
      else if (e.key === "ArrowUp") ai = Math.max(ai - 1, 0);
      else if (e.key === "Enter") { e.preventDefault(); pick(hits[ai < 0 ? 0 : ai]); return; }
      else if (e.key === "Escape") { close(); return; } else return;
      e.preventDefault();
      [].forEach.call(items, function (x, i) { x.classList.toggle("on", i === ai); });
    });
    input.addEventListener("blur", function () { setTimeout(function () { close(); var s = findSuburb(input.value); if (s) onPick(s); else if (input.value.trim().length > 3) onPick(null); }, 150); });
  }

  /* ---------- pricing ---------- */
  function bulkPrice(p, q) {
    q = r2(q);
    if (q < 1 && p.fractions && p.fractions[String(q)] != null) return p.fractions[String(q)];
    return Math.round(q * p.price);
  }
  function linePrice(l) {
    var p = BYID[l.id]; if (!p) return 0;
    if (p.bulk) return bulkPrice(p, l.qty);
    var v = p.variations.filter(function (x) { return x.id === l.variationId; })[0] || p.variations[0];
    return v.price * l.qty;
  }
  // Truck loads: same rules as the server (netlify/functions/lib/order.mjs loadsFor)
  function fitsTogether(x, y) {
    var hi = Math.max(x, y), lo = Math.min(x, y);
    return DATA.settings.fleet.some(function (t) { return t.splits.some(function (sp) { return hi <= sp[0] && lo <= sp[1]; }); });
  }
  function loadsFor(vols) {
    var v = vols.filter(function (x) { return x > 0; });
    if (!v.length) return 1;
    var maxSingle = Math.max.apply(null, DATA.settings.fleet.map(function (t) { return t.single; }));
    var n = 0, left = [];
    v.forEach(function (q) { n += Math.floor(q / maxSingle); var r = r2(q % maxSingle); if (r > 0) left.push(r); });
    left.sort(function (x, y) { return y - x; });
    if (left.length > 10) return n + left.length;
    function best(list) {
      if (!list.length) return 0;
      var first = list[0], rest = list.slice(1), m = 1 + best(rest);
      rest.forEach(function (q, j) { if (fitsTogether(first, q)) m = Math.min(m, 1 + best(rest.filter(function (_, i) { return i !== j; }))); });
      return m;
    }
    return n + best(left);
  }
  function bulkVols() { return cart.filter(function (l) { return BYID[l.id] && BYID[l.id].bulk; }).map(function (l) { return +l.qty; }); }
  function loads() { return loadsFor(bulkVols()); }
  function isPaver(p) { return !!p && (/paver/i.test(p.name || "") || (/paver/i.test(p.category || "") && !/block|wall|cap|step|edg|kerb|post|glue|adhesive|sealer/i.test(p.name || ""))); }
  function hasPavers() { return cart.some(function (l) { return isPaver(BYID[l.id]); }); }
  var PAVER_NOTE = '<div class="pv-note"><b>More than 90 pavers?</b> We can organise delivery. Please <a href="tel:0397996399">call the yard on (03) 9799 6399</a> ahead to organise it.</div>';
  function pickupOnly() { return cart.filter(function (l) { var p = BYID[l.id]; return p && !p.deliver; }).map(function (l) { return BYID[l.id].name; }); }
  function bulkTotal() { return bulkVols().reduce(function (a, b) { return a + b; }, 0); }
  // 1 m³+ of bulk (delivery only) with a pick-up-only item: neither option can take the whole cart, so say what to do.
  function mixedMsg(nz) {
    var one = nz.length === 1;
    return "<b>These can't go in one online order.</b> Your bulk materials are delivery only, and " + esc(nz.join(", ")) + (one ? " is" : " are") + ' pick up only. <a href="tel:0397996399">Call (03) 9799 6399</a> and we\'ll sort out the whole order, or remove ' + (one ? "that item" : "those items") + " to order the bulk materials online.";
  }
  function deliveryProblem() {
    if (co.mode !== "delivery") {
      var bt = bulkTotal(), mn = DATA.settings.minBulkForDelivery, pk = pickupOnly();
      if (bt >= mn && pk.length) return mixedMsg(pk);
      return bt >= mn ? "Bulk orders of " + mn + " m³ or more are delivery only. Choose delivery, or reduce to under " + mn + " m³ to pick up." : null;
    }
    var st = DATA.settings;
    var nz = pickupOnly();
    if (nz.length && bulkTotal() >= st.minBulkForDelivery) return mixedMsg(nz);
    if (nz.length) return "Pick up only: " + esc(nz.join(", ")) + ". We deliver bulk materials and timber sleepers. Remove " + (nz.length > 1 ? "these items" : "this item") + " or choose pick up.";
    var vols = bulkVols(), tot = vols.reduce(function (a, b) { return a + b; }, 0);
    if (vols.length && tot < st.minBulkForDelivery) return 'Minimum delivery is ' + st.minBulkForDelivery + ' m³ in total. You can mix products (e.g. 0.5 + 0.5 m³). You have ' + r2(tot) + ' m³. Anything less is pick up only. Choose pick up, or add more.';
    if (loadsFor(vols) > st.maxLoads) return 'That order needs more than ' + st.maxLoads + ' truck loads. Please <a href="tel:0397996399">call us</a> and we\'ll organise it.';
    return null;
  }
  function deliveryFee() {
    if (co.mode !== "delivery") return 0;
    var s = findSuburb(co.suburb); if (!s || !ZONES[s.z]) return null;
    return ZONES[s.z].price * loads();
  }

  /* ---------- shop ---------- */
  function renderChips() {
    if (!$("#chips")) return;
    var cats = ["All"].concat(DATA.categories);
    $("#chips").innerHTML = cats.map(function (c) {
      return '<button class="chip' + (c === S.cat ? " on" : "") + '" data-c="' + esc(c) + '">' + esc(niceCat(c)) + "</button>";
    }).join("");
  }
  function niceCat(c) { return c === "All" ? "All products" : c.toLowerCase().replace(/(^|[\s\/&])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
  function filtered() {
    var q = S.q.toLowerCase();
    return DATA.products.filter(function (p) {
      return (S.cat === "All" || p.category === S.cat) && (!q || (p.name + " " + p.category).toLowerCase().indexOf(q) > -1);
    });
  }
  function renderGrid() {
    if (!$("#grid")) return;
    var list = filtered();
    var shown = list.slice(0, S.shown);
    $("#grid").innerHTML = shown.length ? shown.map(function (p) {
      var img = p.image ? '<div class="p-img" style="background-image:url(\'' + esc(pimg(p.image, 480)) + '\')">' : '<div class="p-img none">ADV';
      return '<button class="p" data-id="' + p.id + '">' + img + (p.quote ? '<span class="p-tag">Quote</span>' : p.out ? '<span class="p-tag out">Sold out</span>' : p.bulk ? '<span class="p-tag">Bulk m³</span>' : !p.deliver ? '<span class="p-tag out">Pick up only</span>' : "") + "</div>" +
        '<div class="p-b"><div class="p-cat">' + esc(niceCat(p.category)) + '</div><div class="p-n">' + esc(p.name) + "</div>" +
        '<div class="p-pr">' + (p.quote ? "<small>Contact us for a quote</small>" : p.bulk ? money(p.price) + " <small>per m³</small>" : (p.variations.length > 1 ? "<small>from</small> " : "") + money(p.price)) + "</div></div></button>";
    }).join("") : '<div class="empty">No products match that search.</div>';
    $("#moreBtn").hidden = list.length <= S.shown;
  }

  // Square serves full-size original PNGs from the US; resize, compress and cache them via Netlify's image CDN.
  function pimg(u, w) { return /^https:\/\/items-images-production\.s3\./.test(u) ? "/.netlify/images?url=" + encodeURIComponent(u) + "&w=" + w + "&q=72" : u; }

  /* ---------- product modal ---------- */
  var M = { p: null, qty: 1, variationId: null };
  function openProduct(id) {
    var p = BYID[id]; if (!p) return;
    if (p.quote) return openQuote(p);
    $("#mTotal").parentNode.style.display = ""; $("#mAdd").style.display = "";
    var firstIn = p.bulk ? null : (p.variations.filter(function (v) { return v.stock !== 0; })[0] || p.variations[0]);
    M = { p: p, qty: 1, variationId: p.bulk ? null : firstIn.id };
    setModalImg(p);
    $("#mCat").textContent = niceCat(p.category);
    $("#mName").textContent = p.name;
    $("#mPrice").innerHTML = p.bulk ? money2(p.price) + " <small>per m³</small>" : (p.variations.length > 1 ? "<small>from</small> " : "") + money2(p.price);
    $("#mDesc").textContent = p.desc || "";
    $("#mDesc").style.display = p.desc ? "" : "none";
    var h = "";
    if (p.bulk) {
      h += '<details class="calc"><summary>Not sure how much you need? Work it out</summary>' +
        '<div class="row3"><div class="field"><label>Length (m)</label><input id="cL" type="number" min="0" step="0.1" inputmode="decimal"></div>' +
        '<div class="field"><label>Width (m)</label><input id="cW" type="number" min="0" step="0.1" inputmode="decimal"></div>' +
        '<div class="field"><label>Depth (mm)</label><input id="cD" type="number" min="0" step="10" value="75" inputmode="numeric"></div></div>' +
        '<div class="calc-out" id="cOut">Enter your area to calculate.</div></details>';
      h += '<div class="field"><label>Quantity (cubic metres)</label><div class="qty"><button type="button" data-q="-1" aria-label="Less">−</button><input id="mQty" type="number" step="' + DATA.settings.bulkStep + '" min="' + DATA.settings.bulkStep + '" max="' + DATA.settings.bulkMaxPerProduct + '" value="1"><button type="button" data-q="1" aria-label="More">+</button></div>' +
        '<div class="hint">Delivery is 1 m³ or more in total (you can mix products). Under 1 m³ is pick up only. 10 m³ or more? <a href="tel:0397996399">Call for bulk pricing</a>.</div></div>';
    } else {
      if (p.variations.length > 1) {
        h += '<div class="field"><label>Option</label><select id="mVar">' + p.variations.map(function (v) { return '<option value="' + v.id + '"' + (v.stock === 0 ? " disabled" : "") + (v.id === M.variationId ? " selected" : "") + ">" + esc(v.name) + " — " + money2(v.price) + (v.stock === 0 ? " (out of stock)" : "") + "</option>"; }).join("") + "</select></div>";
      }
      h += '<div class="field"><label>Quantity</label><div class="qty"><button type="button" data-q="-1" aria-label="Less">−</button><input id="mQty" type="number" step="1" min="1" max="999" value="1"><button type="button" data-q="1" aria-label="More">+</button></div></div>';
    }
    if (isPaver(p)) h += PAVER_NOTE;
    $("#mOpts").innerHTML = h;
    updModal();
    $("#modal").hidden = false; lock(true); count("product");
  }
  // No real photo: show a plain "photo coming soon" panel, never a stock image.
  function setModalImg(p) {
    var mi = $("#mImg");
    mi.style.backgroundImage = p.image ? "url('" + pimg(p.image, 900) + "')" : "none";
    mi.className = "m-img" + (p.image ? "" : " none");
    mi.innerHTML = p.image ? "" : NOPHOTO;
  }
  var NOPHOTO = '<span class="nophoto"><b>ADV</b><small>Photo coming soon</small></span>';
  // "Contact us for a quote" listings (FormBoss edging, water tanks): no price or cart, just a quote request.
  function openQuote(p) {
    M = { p: p, qty: 1, variationId: null };
    setModalImg(p);
    $("#mCat").textContent = niceCat(p.category);
    $("#mName").textContent = p.name;
    $("#mPrice").innerHTML = "Contact us for a quote";
    if (p.exampleImage) $("#mImg").insertAdjacentHTML("beforeend", p.image ? '<span class="ex-tag">Example photo</span>' : "");
    $("#mDesc").textContent = (p.desc || "") + (p.exampleImage ? (p.desc ? " " : "") + "Photos are an example only. Please call the yard on (03) 9799 6399 and speak to our staff to confirm sizes, options and availability." : "");
    $("#mDesc").style.display = $("#mDesc").textContent ? "" : "none";
    $("#mTotal").parentNode.style.display = "none"; $("#mAdd").style.display = "none";
    $("#mOpts").innerHTML = '<form class="qform" id="qForm" novalidate>' +
      '<div class="row2"><div class="field"><label for="qName">Name</label><input id="qName" name="name" autocomplete="name"></div>' +
      '<div class="field"><label for="qPhone">Mobile</label><input id="qPhone" name="phone" type="tel" autocomplete="tel" placeholder="04xx xxx xxx"></div></div>' +
      '<div class="field"><label for="qEmail">Email</label><input id="qEmail" name="email" type="email" autocomplete="email"></div>' +
      '<div class="field"><label for="qMsg">What do you need? (optional)</label><textarea id="qMsg" name="msg" rows="2" maxlength="400" placeholder="e.g. sizes, colours, lengths, suburb"></textarea></div>' +
      '<input name="company_website" tabindex="-1" autocomplete="off" hidden>' +
      '<p class="qmsg" id="qErr" hidden></p>' +
      '<button class="btn block" type="submit" id="qSend">Contact us for a quote</button>' +
      '<div class="hint">Or call the shop on <a href="tel:0397996399">(03) 9799 6399</a>.</div></form>';
    $("#qForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, btn = $("#qSend"), err = $("#qErr");
      var item = p.name + (f.msg.value.trim() ? ": " + f.msg.value.trim() : "");
      var d = { kind: "quote", name: f.name.value, email: f.email.value, phone: f.phone.value, suburb: co.suburb || "", mode: "", items: item, page: location.pathname, ad: window.ADV_AD ? window.ADV_AD() : null, company_website: f.company_website.value };
      err.hidden = true; btn.disabled = true; btn.textContent = "Sending…";
      fetch("/api/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (r) {
          if (!r.ok) throw new Error(r.j && r.j.error || "Something went wrong.");
          $("#mOpts").innerHTML = '<div class="qdone"><b>Thanks, we\'ve got it.</b> The team will be in touch about ' + esc(p.name) + ' within one business day.</div>';
        })
        .catch(function (x) { err.hidden = false; err.textContent = (x.message || "Something went wrong.") + " You can also call (03) 9799 6399."; btn.disabled = false; btn.textContent = "Contact us for a quote"; });
    });
    $("#modal").hidden = false; lock(true);
  }
  function maxQty(p, vid) {
    var st = DATA.settings;
    if (p.bulk) return p.stock == null ? st.bulkMaxPerProduct : Math.min(st.bulkMaxPerProduct, Math.floor(p.stock / st.bulkStep + 1e-9) * st.bulkStep);
    var v = p.variations.filter(function (x) { return x.id === vid; })[0] || p.variations[0];
    return v.stock == null ? 999 : Math.min(999, v.stock);
  }
  function clampQty(p, q, vid) {
    var mx = maxQty(p, vid);
    if (p.bulk) { var st = DATA.settings.bulkStep; q = Math.round(q / st) * st; return r2(Math.min(mx, Math.max(st, q || st))); }
    return Math.min(mx, Math.max(1, Math.floor(q) || 1));
  }
  function updModal() {
    var p = M.p, qi = $("#mQty");
    M.qty = clampQty(p, parseFloat(qi.value), M.variationId);
    var t = p.bulk ? bulkPrice(p, M.qty) : (p.variations.filter(function (v) { return v.id === M.variationId; })[0] || p.variations[0]).price * M.qty;
    $("#mTotal").textContent = money2(t);
    var none = maxQty(p, M.variationId) <= 0;
    $("#mAdd").disabled = none;
    $("#mAdd").textContent = none ? "Sold out — call (03) 9799 6399" : "Add to cart";
  }
  function calc() {
    var L = parseFloat($("#cL").value), W = parseFloat($("#cW").value), D = parseFloat($("#cD").value);
    if (!(L > 0 && W > 0 && D > 0)) { $("#cOut").textContent = "Enter your area to calculate."; return; }
    var m3 = L * W * D / 1000, st = DATA.settings.bulkStep, up = Math.ceil(m3 / st - 1e-9) * st;
    up = r2(Math.max(st, up));
    if (up > DATA.settings.bulkMaxPerProduct) { $("#cOut").innerHTML = "You need about <b>" + m3.toFixed(2) + " m³</b>. That's a bulk order, so please <a href=\"tel:0397996399\">call us</a> for pricing."; return; }
    $("#cOut").innerHTML = "You need about <b>" + m3.toFixed(2) + " m³</b>. We've set the quantity to <b>" + fmtM3(up) + "</b>.";
    $("#mQty").value = up; updModal();
  }
  function addToCart() {
    var p = M.p, q = M.qty;
    if (maxQty(p, M.variationId) <= 0) return;
    var existing = cart.filter(function (l) { return l.id === p.id && (p.bulk || l.variationId === M.variationId); })[0];
    if (existing) {
      existing.qty = clampQty(p, existing.qty + q, M.variationId);
    } else {
      cart.push({ id: p.id, variationId: M.variationId, qty: q });
    }
    count("cart"); save(); closeAll(); toast("Added to cart: " + p.name); openCart();
  }

  /* ---------- cart / checkout ---------- */
  function openCart() { step = "cart"; renderCart(); $("#drawer").hidden = false; lock(true); }
  function closeAll() { $("#modal").hidden = true; $("#drawer").hidden = true; lock(false); }

  function variationName(l) { var p = BYID[l.id]; if (!p || p.bulk) return ""; var v = p.variations.filter(function (x) { return x.id === l.variationId; })[0]; return v && p.variations.length > 1 ? v.name : ""; }

  function totalsHtml() {
    var sub = cart.reduce(function (a, l) { return a + linePrice(l); }, 0);
    var fee = deliveryFee();
    var h = '<div class="sum"><span>Products</span><span>' + money2(sub) + "</span></div>";
    if (co.mode === "delivery") {
      var s = findSuburb(co.suburb);
      h += '<div class="sum"><span>Delivery' + (s ? " · Zone " + s.z + (loads() > 1 ? " × " + loads() + " loads" : "") : "") + "</span><span>" + (fee == null ? "Choose suburb" : money2(fee)) + "</span></div>";
    } else h += '<div class="sum"><span>Pick up from yard</span><span>Free</span></div>';
    h += '<div class="sum t"><span>Total (incl. GST)</span><span>' + money2(sub + (fee || 0)) + "</span></div>";
    return h;
  }

  function cartFoot() {
    var ok = !deliveryProblem() && (co.mode === "pickup" || deliveryFee() != null);
    return totalsHtml() + '<div class="no-return" role="note"><b>Choose wisely.</b> ' + (co.mode === "pickup" ? "Once the product has been loaded and collected, we do not return items." : "Once the product has been delivered and dumped, we do not return items.") + '</div>' + '<button class="btn block" id="toDetails" style="margin-top:12px"' + (ok ? "" : " disabled") + ">Continue</button>";
  }

  function renderCart() {
    var body = $("#dBody"), foot = $("#dFoot");
    $("#dTitle").textContent = step === "cart" ? "Your cart" : "Your details";
    if (!cart.length) {
      body.innerHTML = '<div class="empty-cart"><p>Your cart is empty.</p><button class="btn" data-close>Start shopping</button></div>';
      foot.innerHTML = ""; return;
    }
    if (step === "cart") {
      var h = cart.map(function (l, i) {
        var p = BYID[l.id]; if (!p) return "";
        var qty = '<div class="qty sm"><button data-li="' + i + '" data-d="-1" aria-label="Less">−</button><input data-li="' + i + '" type="number" value="' + l.qty + '" step="' + (p.bulk ? DATA.settings.bulkStep : 1) + '"><button data-li="' + i + '" data-d="1" aria-label="More">+</button></div>';
        return '<div class="li"><div class="li-img" style="background-image:url(\'' + esc(p.image ? pimg(p.image, 160) : "") + '\')"></div><div><div class="li-n">' + esc(p.name) + '</div><div class="li-s">' +
          (p.bulk ? fmtM3(l.qty) + " · " + money2(p.price) + " per m³" : esc(variationName(l))) + "</div>" + qty + '</div><div class="li-r"><b>' + money2(linePrice(l)) + '</b><button class="li-rm" data-rm="' + i + '">Remove</button></div></div>';
      }).join("");
      if (hasPavers()) h += PAVER_NOTE;
      h += '<div class="seg"><button data-mode="delivery" class="' + (co.mode === "delivery" ? "on" : "") + '">Delivery</button><button data-mode="pickup" class="' + (co.mode === "pickup" ? "on" : "") + '">Pick up</button></div>';
      var prob = deliveryProblem(), probHtml = prob ? '<div class="err" style="margin-top:10px">' + prob + "</div>" : "";
      if (prob) count(pickupOnly().length ? "blocked-mixed" : "blocked-other");
      if (co.mode === "delivery") {
        var s = findSuburb(co.suburb);
        h += probHtml + '<div class="field"><label for="cSub">Delivery suburb</label><div class="ac"><input id="cSub" type="text" autocomplete="off" placeholder="Add suburb" value="' + esc(co.suburb) + '"><div class="ac-list" id="cSubList"></div></div></div>' +
          '<div id="cSubRes">' + (s ? zoneMsg(s) : (co.suburb.length > 3 ? outsideMsg() : "")) + "</div>";
      } else {
        h += probHtml + '<p class="note">Collect from our yard at 320 Hallam Rd, Hampton Park. Open 7 days, 8am to 4pm.' + holidaySummary() + '</p>';
      }
      body.innerHTML = h;
      foot.innerHTML = cartFoot();
      if (co.mode === "delivery") {
        autocomplete($("#cSub"), $("#cSubList"), function (s) {
          if (s === undefined) return;
          var nextSub = s ? s.s : $("#cSub").value.trim();
          if (co.address && co.address.placeId && nextSub !== co.suburb) co.address = { line2: co.address.line2 || "" };
          co.suburb = nextSub;
          if (nextSub) count(s ? "suburb-ok" : "suburb-outside");
          if (s && !co.address.postcode) co.address.postcode = s.pc;
          if (s) co.address.postcode = s.pc;
          save();
          if (!$("#cSubRes")) return;
          $("#cSubRes").innerHTML = s ? zoneMsg(s) : outsideMsg();
          $("#dFoot").innerHTML = cartFoot();
        });
      }
    } else {
      var c = co.contact || {}, a = co.address || {}, dl = co.mode === "delivery";
      var dmin = dateAdd(dl && sameDayOpen() ? 0 : DATA.settings.firstDayOffset), dmax = dateAdd(DATA.settings.maxDaysAhead);
      var f = '<button class="back" id="toCart">← Back to cart</button><div id="coErr"></div>' +
        '<div class="row2"><div class="field"><label for="fFirst">First name</label><input id="fFirst" autocomplete="given-name" value="' + esc(c.first) + '"></div>' +
        '<div class="field"><label for="fLast">Last name</label><input id="fLast" autocomplete="family-name" value="' + esc(c.last) + '"></div></div>' +
        '<div class="field"><label for="fPhone">Mobile</label><input id="fPhone" type="tel" autocomplete="tel" placeholder="04xx xxx xxx" value="' + esc(c.phone) + '"><div class="hint">' + (dl ? "Our driver will call this number on the day." : "We'll call if there's a problem with your order.") + "</div></div>" +
        '<div class="field"><label for="fEmail">Email</label><input id="fEmail" type="email" autocomplete="email" value="' + esc(c.email) + '"></div>';
      if (dl) {
        var s2 = findSuburb(co.suburb);
        if (DATA.settings.addressSearch) {
          f += a.placeId
            ? '<div class="field"><label>Delivery address</label><div class="res ok"><b>' + esc(a.line1) + ", " + esc(co.suburb) + " VIC " + esc(a.postcode) + '</b>Zone ' + (s2 ? s2.z : "") + ' delivery · <a href="#" id="addrChange">Change address</a></div></div>'
            : '<div class="field"><label for="fAddr">Delivery address</label><div class="ac"><input id="fAddr" type="text" autocomplete="off" placeholder="Add street address"><div class="ac-list" id="fAddrList"></div></div><div class="hint" id="fAddrHint">Pick your address from the list. Can\'t find it? Call <a href="tel:0397996399">(03) 9799 6399</a>.</div></div>';
          f += '<div class="field"><label for="fLine2">Unit, lot or site name (optional)</label><input id="fLine2" autocomplete="address-line2" value="' + esc(a.line2) + '"></div>';
        } else {
          f += '<div class="field"><label for="fLine1">Delivery street address</label><input id="fLine1" autocomplete="address-line1" placeholder="Add street address" value="' + esc(a.line1) + '"></div>' +
            '<div class="field"><label for="fLine2">Unit, lot or site name (optional)</label><input id="fLine2" autocomplete="address-line2" value="' + esc(a.line2) + '"></div>' +
            '<div class="row2"><div class="field"><label>Suburb</label><input value="' + esc(s2 ? s2.s : "") + '" disabled></div>' +
            '<div class="field"><label for="fPc">Postcode</label><input id="fPc" inputmode="numeric" maxlength="4" value="' + esc(a.postcode || (s2 && s2.pc) || "") + '"></div></div>';
        }
      }
      if (!dl) {
        var cl = co.collector || {}, other = cl.other === true;
        f += '<div class="field"><label>Who\'s collecting?</label><div class="seg3 seg2"><button type="button" data-collect="me" aria-pressed="' + !other + '" class="' + (other ? "" : "on") + '">Me</button><button type="button" data-collect="other" aria-pressed="' + other + '" class="' + (other ? "on" : "") + '">Someone else</button></div></div>';
        if (other) f += '<div class="row2"><div class="field"><label for="fCName">Collector\'s full name</label><input id="fCName" autocomplete="off" value="' + esc(cl.name) + '"></div>' +
          '<div class="field"><label for="fCPhone">Collector\'s mobile</label><input id="fCPhone" type="tel" autocomplete="off" placeholder="04xx xxx xxx" value="' + esc(cl.phone) + '"></div></div>' +
          '<div class="hint" style="margin:-6px 0 12px">We\'ll text them the order number. At the yard they give their name and order number to collect.</div>';
      }
      f += '<div class="field"><label for="fDate">' + (dl ? "Delivery date" : "Pick-up date") + '</label><input id="fDate" type="date" min="' + dmin + '" max="' + dmax + '" value="' + esc(co.date && co.date >= dmin && !isClosed(co.date) ? co.date : "") + '"><div id="fDateErr">' + (co.date && co.date >= dmin && !isClosed(co.date) ? holidayNote(co.date) : "") + '</div><div id="fDayFull"></div>' + (dl ? sameDayHint() : '<div class="hint">Monday to Saturday. You\'ll receive a text message to confirm your pick-up time.</div>') + '</div>' +
        (dl ? timeField() : "") +
        (dl ? '<div class="field"><label>Where should we tip it?</label><div class="seg3">' + DATA.settings.tipLocations.map(function (t) { return '<button type="button" data-tip="' + esc(t) + '" aria-pressed="' + (co.tip === t) + '" class="' + (co.tip === t ? "on" : "") + '">' + esc(t) + "</button>"; }).join("") + '</div><div class="hint">Our trucks stay on the road, so we can\'t tip in backyards or on lawns past the nature strip.</div></div>' : "") +
        '<div class="field"><label for="fNotes">' + (dl ? "Access notes (optional)" : "Notes (optional)") + '</label><textarea id="fNotes" rows="2" maxlength="400" placeholder="' + (dl ? "e.g. Gate code, steep street, call when 10 minutes away." : "") + '">' + esc(co.notes) + "</textarea></div>";
      body.innerHTML = f;
      showDayFull();
      if (dl && DATA.settings.addressSearch && !a.placeId) addressSearch($("#fAddr"), $("#fAddrList"));
      foot.innerHTML = totalsHtml() + '<button class="btn block" id="pay" style="margin-top:12px">Pay Secure Checkout</button>';
    }
  }

  /* ---------- address search (street, suburb and postcode locked together) ---------- */
  var addrSession = null;
  function newSession() { addrSession = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12); }
  function addressSearch(input, list) {
    var hits = [], ai = -1, timer = null, seq = 0;
    if (!addrSession) newSession();
    var HELP = ($("#fAddrHint") || {}).innerHTML || "", CALL = 'call <a href="tel:0397996399">(03) 9799 6399</a> and we\'ll take your order.';
    function notFound() { close(); count("address-none"); hint("We can't find that address. Check the spelling, or if it's a new street or estate, " + CALL, true); }
    function down() { close(); hint("Address search isn't working right now. Please " + CALL, true); }
    function close() { list.style.display = "none"; ai = -1; }
    function hint(html, bad) { var h = $("#fAddrHint"); if (h) { h.innerHTML = html; h.style.color = bad ? "#b00020" : ""; } }
    function pick(hit) {
      close(); input.value = hit.text; input.disabled = true; hint("Checking address…");
      fetch("/api/address?id=" + encodeURIComponent(hit.id) + "&s=" + addrSession)
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          newSession();
          if (!res.ok) throw new Error(res.j.error || "Address search isn't working right now.");
          var sub = findSuburb(res.j.suburb);
          if (!sub || !ZONES[sub.z]) throw new Error("We don't have a set online rate for " + res.j.suburb + ". Call (03) 9799 6399 and we'll quote it.");
          readForm();
          var moved = sub.s !== co.suburb;
          co.suburb = sub.s;
          co.address = { placeId: hit.id, line1: res.j.line1, postcode: res.j.postcode, line2: (co.address || {}).line2 || "" };
          count("address-ok"); save(); renderCart();
          if (moved) $("#coErr").innerHTML = '<div class="res ok" style="margin-bottom:12px"><b>Delivery updated</b>That address is in ' + esc(sub.s) + " (Zone " + sub.z + "), so the delivery price has been updated below.</div>";
        })
        .catch(function (e) { input.disabled = false; input.value = ""; input.focus(); hint(esc(e.message) , true); });
    }
    input.addEventListener("input", function () {
      var v = input.value.trim(); clearTimeout(timer);
      if (v.length < 4) { seq++; close(); hint(HELP); return; }
      timer = setTimeout(function () {
        var my = ++seq;
        fetch("/api/address?q=" + encodeURIComponent(v) + "&s=" + addrSession)
          .then(function (r) { if (!r.ok) throw new Error("address search " + r.status); return r.json(); })
          .then(function (j) {
            if (my !== seq) return;
            hits = j.items || []; ai = -1;
            if (!hits.length) {
              close(); hint(HELP);
              // Give them a moment to finish typing before saying it can't be found.
              if (v.length >= 8) timer = setTimeout(notFound, 900);
              return;
            }
            hint(HELP);
            list.innerHTML = hits.map(function (h, i) { return '<div data-i="' + i + '">' + esc(h.text) + "</div>"; }).join("");
            list.style.display = "block";
          }).catch(function () { if (my === seq) down(); });
      }, 250);
    });
    list.addEventListener("mousedown", function (e) { var t = e.target.closest("[data-i]"); if (t) { e.preventDefault(); pick(hits[+t.dataset.i]); } });
    input.addEventListener("keydown", function (e) {
      if (list.style.display !== "block") return;
      var items = list.children;
      if (e.key === "ArrowDown") ai = Math.min(ai + 1, items.length - 1);
      else if (e.key === "ArrowUp") ai = Math.max(ai - 1, 0);
      else if (e.key === "Enter") { e.preventDefault(); pick(hits[ai < 0 ? 0 : ai]); return; }
      else if (e.key === "Escape") { close(); return; } else return;
      e.preventDefault();
      [].forEach.call(items, function (x, i) { x.classList.toggle("on", i === ai); });
    });
    input.addEventListener("blur", function () { setTimeout(close, 150); });
  }

  function dateAdd(n) {
    var d = new Date(Date.now() + n * 86400000);
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  }

  /* ---------- same-day delivery (orders before the cutoff, Melbourne time) ---------- */
  function melTime() {
    return new Intl.DateTimeFormat("en-GB", { timeZone: "Australia/Melbourne", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  }
  function sameDayOpen() { var c = DATA.settings.sameDayCutoff; return !!c && melTime() < c; }
  function cutoffLabel() {
    var p = String(DATA.settings.sameDayCutoff || "10:00").split(":"), h = +p[0], m = +p[1];
    return (h % 12 || 12) + (m ? ":" + p[1] : "") + (h < 12 ? "am" : "pm");
  }
  function sameDayHint() {
    if (!DATA.settings.sameDayCutoff) return "";
    return '<div class="hint">Order before ' + cutoffLabel() + " for same-day delivery (later delivery times only).</div>";
  }

  /* ---------- delivery date + time rules ---------- */
  function specialDay(d) { return (DATA.settings.specialDays || []).filter(function (x) { return x.date === d; })[0] || null; }
  function prettyDate(d) { return new Date(d + "T12:00:00Z").toLocaleDateString("en-AU", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }); }
  function isClosed(d) { var sd = specialDay(d); return !!d && (DATA.settings.closedWeekdays.indexOf(new Date(d + "T12:00:00Z").getUTCDay()) > -1 || !!(sd && sd.closed)); }
  function closedMsg(d) {
    var sd = specialDay(d);
    if (sd && sd.closed) return "We're closed on " + sd.name + " (" + prettyDate(d) + "). Please choose another date.";
    return co.mode === "delivery" ? DATA.settings.sundayMessage : "Pick up is Monday to Saturday. Please choose another date.";
  }
  function holidaySummary() {
    var today = dateAdd(0), days = (DATA.settings.specialDays || []).filter(function (x) { return x.date >= today; });
    return days.length ? " Holiday hours: " + days.map(function (x) { return esc(prettyDate(x.date)) + (x.closed ? " closed" : " " + esc(x.hours)); }).join(", ") + "." : "";
  }
  function holidayNote(d) {
    var sd = specialDay(d);
    if (!sd || !sd.hours) return "";
    return '<div class="hint" style="color:#8a5a00"><b>' + esc(sd.name) + ":</b> open " + esc(sd.hours) + (sd.windows ? " only" + (co.mode === "delivery" ? ", so fewer delivery times are available." : ".") : ".") + "</div>";
  }
  function deliveryWindows() {
    var s = findSuburb(co.suburb), w = DATA.settings.deliveryWindows || []; if (!s) return [];
    var sd = co.date ? specialDay(co.date) : null, today = co.date && co.date === dateAdd(0);
    if (today && !sameDayOpen()) return [];
    return w.filter(function (x) {
      return (!x.maxZone || s.z <= x.maxZone) && (!sd || !sd.windows || sd.windows.indexOf(x.id) > -1) &&
        (!today || x.id.slice(0, 5) > DATA.settings.sameDayCutoff);
    });
  }
  /* Full slots ("date/window"), marked by staff or by the online limit. The server checks again at payment. */
  var FULL = [];
  function slotFull(id) { return !!co.date && FULL.indexOf(co.date + "/" + id) > -1; }
  function loadFull() {
    fetch("/api/slots").then(function (r) { return r.json(); }).then(function (j) {
      FULL = j.full || [];
      if ($("#fTime")) { co.date = $("#fDate").value; co.time = $("#fTime").value; $("#fTime").closest(".field").outerHTML = timeField(); showDayFull(); save(); }
    }).catch(function () {});
  }
  function dayFullMsg() {
    var w = co.mode === "delivery" && co.date ? deliveryWindows() : [];
    return w.length && w.every(function (x) { return slotFull(x.id); }) ? "Deliveries on " + prettyDate(co.date) + " are full. Please choose another date." : "";
  }
  function showDayFull() {
    var m = dayFullMsg(), box = $("#fDayFull"); if (box) box.innerHTML = m ? '<div class="err" style="margin-top:8px">' + esc(m) + "</div>" : "";
  }
  function deliverySlots() { return deliveryWindows().filter(function (x) { return !slotFull(x.id); }).map(function (x) { return x.id; }); }
  function timeField() {
    var sl = deliverySlots(); if (co.time && sl.indexOf(co.time) < 0) co.time = "";
    return '<div class="field"><label for="fTime">Delivery time</label><select id="fTime"><option value="">Choose a time</option>' +
      deliveryWindows().map(function (w) { return '<option value="' + w.id + '"' + (co.time === w.id ? " selected" : "") + (slotFull(w.id) ? " disabled" : "") + ">" + esc(w.label) + (slotFull(w.id) ? " (Full)" : "") + "</option>"; }).join("") +
      '</select><div class="hint">You\'ll receive a text message to confirm your time of delivery.</div></div>';
  }
  function sameDayProblem(d) {
    if (co.mode !== "delivery" || !d || d !== dateAdd(0)) return "";
    if (!sameDayOpen()) return "Same-day delivery is only for orders placed before " + cutoffLabel() + ". Please choose another date.";
    co.date = d;
    if (!deliveryWindows().length) return "There are no same-day delivery times left for your zone. Please choose another date or call (03) 9799 6399.";
    return "";
  }
  function checkDate(inp) {
    var box = $("#fDateErr"); if (!box) return;
    var sp = sameDayProblem(inp.value);
    if (isClosed(inp.value) || sp) {
      box.innerHTML = '<div class="err" style="margin-top:8px">' + esc(sp || closedMsg(inp.value)) + "</div>";
      inp.value = ""; co.date = ""; save();
    } else {
      co.date = inp.value; save();
      box.innerHTML = holidayNote(inp.value) + (co.mode === "delivery" && inp.value === dateAdd(0) ? '<div class="hint" style="color:#8a5a00"><b>Same-day delivery:</b> later delivery times only. We\'ll call you if we need to change the time.</div>' : "");
    }
    var tf = $("#fTime");
    if (tf) { co.time = tf.value; tf.closest(".field").outerHTML = timeField(); showDayFull(); save(); }
  }

  function readForm() {
    co.contact = { first: $("#fFirst").value.trim(), last: $("#fLast").value.trim(), phone: $("#fPhone").value.trim(), email: $("#fEmail").value.trim() };
    if (co.mode !== "delivery" && deliveryProblem()) return "Bulk orders of " + DATA.settings.minBulkForDelivery + " m³ or more are delivery only. Please go back to the cart and choose delivery.";
    if (co.mode === "delivery") {
      if (DATA.settings.addressSearch) { co.address = co.address || {}; co.address.line2 = $("#fLine2").value.trim(); }
      else co.address = { line1: $("#fLine1").value.trim(), line2: $("#fLine2").value.trim(), postcode: $("#fPc").value.trim() };
    }
    if ($("#fCName")) { co.collector = { other: true, name: $("#fCName").value.trim(), phone: $("#fCPhone").value.trim() }; }
    co.date = $("#fDate").value; co.notes = $("#fNotes").value.trim();
    if ($("#fTime")) co.time = $("#fTime").value;
    save();
  }
  function formError() {
    var c = co.contact;
    if (!c.first || !c.last) return "Please enter your first and last name.";
    if (!/^(\+?61|0)4\d{8}$|^(\+?61|0)[2378]\d{8}$/.test(c.phone.replace(/[\s()-]/g, ""))) return "Please enter a valid Australian phone number.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) return "Please enter a valid email address.";
    if (co.mode === "delivery") {
      if (DATA.settings.addressSearch && !co.address.placeId) return "Please search for your delivery address and pick it from the list.";
      if (deliveryFee() == null || deliveryProblem()) return "Please go back to the cart and check your delivery details.";
      if ((co.address.line1 || "").length < 4) return "Please enter the street address for delivery.";
      if (!/^\d{4}$/.test(co.address.postcode || "")) return "Please enter a 4-digit postcode.";
    }
    if (co.mode !== "delivery" && co.collector && co.collector.other) {
      if (co.collector.name.split(/\s+/).filter(Boolean).length < 2) return "Please enter the collector's first and last name.";
      if (!/^(\+?61|0)4\d{8}$/.test(co.collector.phone.replace(/[\s()-]/g, ""))) return "Please enter the collector's Australian mobile number (04xx xxx xxx).";
    }
    if (co.mode === "delivery" && DATA.settings.tipLocations.indexOf(co.tip) < 0) return "Please choose where to tip it: driveway, crossover or nature strip.";
    if (!co.date) return "Please choose a date.";
    if (isClosed(co.date)) return closedMsg(co.date);
    var sp = sameDayProblem(co.date); if (sp) return sp;
    if (dayFullMsg()) return dayFullMsg();
    if (co.mode === "delivery" && deliverySlots().indexOf(co.time) < 0) return "Please choose a delivery time.";
    return null;
  }
  function pay(btn) {
    readForm();
    var e = formError();
    if (e) { $("#coErr").innerHTML = '<div class="err">' + esc(e) + "</div>"; $("#dBody").scrollTop = 0; return; }
    count("pay-pressed");
    btn.disabled = true; btn.textContent = "Opening secure checkout…";
    fetch("/api/checkout", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ad: window.ADV_AD ? window.ADV_AD() : null, items: cart, mode: co.mode, suburb: co.suburb, address: co.address, contact: co.contact, date: co.date, time: co.mode === "delivery" ? co.time : "", tip: co.tip, notes: co.notes, collector: co.mode !== "delivery" && co.collector && co.collector.other ? { name: co.collector.name, phone: co.collector.phone } : null })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (res.j.slotFull) loadFull();
        if (!res.ok || !res.j.url) throw new Error(res.j.error || "Checkout failed");
        count("checkout");
        store.set("pending", { ref: res.j.ref, at: Date.now() });
        window.location.href = res.j.url;
      })
      .catch(function (err) {
        count("pay-error");
        btn.disabled = false; btn.textContent = "Pay Secure Checkout";
        $("#coErr").innerHTML = '<div class="err">' + esc(err.message) + "</div>"; $("#dBody").scrollTop = 0;
      });
  }

  /* ---------- zones section ---------- */
  function renderZones() {
    if (!$("#zones")) return;
    var by = {};
    DATA.suburbs.forEach(function (s) { (by[s.z] = by[s.z] || []).push(s.s); });
    $("#zones").innerHTML = DATA.zones.sort(function (a, b) { return a.zone - b.zone; }).map(function (z) {
      return '<div class="zone"><h4><span>Zone ' + z.zone + ' <small>' + (by[z.zone] || []).length + " suburbs</small></span><b>" + money(z.price) + "</b></h4><p>" + (by[z.zone] || []).sort().map(esc).join(", ") + "</p></div>";
    }).join("");
  }


  /* ---------- products page ---------- */
  var PS = { q: "", open: {} };
  var CATCFG = [
    ["MULCHES", "Mulch", "Suppress weeds, retain moisture, finish the look.", "mulch"],
    ["PEBBLES", "Pebbles", "Decorative ground cover that lifts the whole front of a property.", "pebbles"],
    ["TOPPINGS & SCREENINGS", "Toppings & Screenings", "Gravel and screenings for driveways, paths and base layers.", "toppings"],
    ["COMPOST & SOIL", "Compost & Soil", "Feed your garden from the ground up.", "soil"],
    ["SAND", "Sand", "Washed, graded and ready for any job.", "sand"],
    ["ROCKS", "Rocks", "Bold, natural statement pieces for any landscape.", "rocks"],
    ["FIREWOOD", "Firewood", "Dry, split and ready to burn.", "firewood"],
    ["BAG PRODUCTS", "Bag Products", "Quality products, conveniently bagged & ready to go.", "bags"],
    ["BLOCKS & PAVERS", "Blocks & Pavers", "Solid surfaces for paths, driveways and walls.", "blocks"],
    ["TIMBERS", "Timber", "Sleepers, posts and structural timber in stock.", "timber"],
    ["HARDWARE & TOOLS", "Hardware & Tools", "The right gear, when you need it.", "hardware"],
    ["ACCESSORIES", "Accessories", "Everything else the job needs.", "accessories"],
    ["LAWN / TURF & GRASS SEEDS", "Lawn, Turf & Grass Seed", "Establish, repair and maintain a healthy lawn.", "lawn"],
    ["SOIL TREATMENT", "Soil Treatment", "Condition, enrich and prepare your ground.", "soiltreat"],
    ["LIQUID / CHEMICAL PRODUCTS", "Liquid & Chemical Products", "Fertilisers, herbicides and treatments for every application.", "liquid"],
    ["WATER TANK", "Water Tanks", "Reliable water storage for any property.", "tank"]
  ];
  var SHADES = ["#C80000", "#B00808", "#961010", "#7A1414", "#5E1717", "#431818", "#2B2B2B", "#3D3D3D", "#555555", "#707070", "#8C8C8C", "#A9A9A9", "#C4C4C4", "#DCDCDC", "#EEEEEE", "#FFFFFF"];
  var slug = function (s) { return String(s).toLowerCase().replace(/&/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); };
  function psCats() {
    var known = CATCFG.map(function (c) { return c[0]; });
    var list = CATCFG.filter(function (c) { return DATA.categories.indexOf(c[0]) > -1; });
    DATA.categories.forEach(function (c) { if (known.indexOf(c) < 0) list.push([c, niceCat(c), "", ""]); });
    return list.map(function (c, i) {
      // Lead image = a real product photo from that category (never a stock/placeholder image).
      var lead = DATA.products.filter(function (p) { return p.category === c[0] && p.image && !/\btrade\b/i.test(p.name); })[0];
      return { key: c[0], name: c[1], tag: c[2], img: lead ? pimg(lead.image, 480) : "", id: "cat-" + slug(c[1]), bg: "#F2F2F2", dark: false, redHead: true };
    });
  }
  function pcard(p, cat) {
    var img = p.image ? pimg(p.image, 480) : "";
    var tag = p.quote ? (p.exampleImage && img ? '<span class="pc-tag">Example photo</span>' : "") : p.out ? '<span class="pc-tag out">Sold out</span>' : !p.deliver ? '<span class="pc-tag pk">Pick up</span>' : "";
    var unit = p.bulk ? "per m³" : (p.variations && p.variations.length > 1 ? "from" : "each");
    var price = p.quote ? '<span class="pc-pr pc-q"><b>Contact us for a quote</b></span>' : '<span class="pc-pr"><b>' + money(p.price) + "</b><span>" + unit + "</span></span>";
    return '<button type="button" class="pcard" data-id="' + p.id + '"><span class="pc-img' + (img ? "" : " none") + '"' + (img ? ' style="background-image:url(\'' + esc(img) + '\')"' : "") + ">" + (img ? "" : NOPHOTO) + tag + '</span><span class="pc-b"><span class="pc-n">' + esc(p.name) + '</span><span class="pc-row">' + price + '<span class="pc-v">' + (p.quote ? "Ask" : "View") + "</span></span></span></button>";
  }
  function renderSections() {
    var box = $("#psSections"); if (!box || !DATA) return;
    var cats = psCats(), q = PS.q.toLowerCase(), any = false, SHOW = 8, html = "";
    var chips = $("#psChips");
    if (chips && !chips.innerHTML) chips.innerHTML = cats.map(function (c) { return '<a href="#' + c.id + '" style="background:#C80000;color:#fff">' + esc(c.name) + "</a>"; }).join("");
    cats.forEach(function (c) {
      var all = DATA.products.filter(function (p) { return p.category === c.key && !/\btrade\b/i.test(p.name) && (!q || p.name.toLowerCase().indexOf(q) > -1); });
      // Products with a real photo first, so a category never leads with a "photo coming soon" tile.
      // Quote listings (e.g. FormBoss edging) sit right after the lead photo so they're not buried.
      var withPic = all.filter(function (p) { return p.image && !p.quote; }), quotes = all.filter(function (p) { return p.quote; });
      all = withPic.slice(0, 1).concat(quotes, withPic.slice(1), all.filter(function (p) { return !p.image && !p.quote; }));
      if (!all.length) return; any = true;
      var open = !!PS.open[c.key] || !!q, shown = open ? all : all.slice(0, SHOW);
      var fg = c.dark ? "#fff" : "#1A1A1A", sub = c.dark ? "rgba(255,255,255,.88)" : "#3A3A3A";
      html += '<section class="ps-sec" id="' + c.id + '" aria-label="' + esc(c.name) + '" style="background:' + c.bg + ";color:" + fg + '"><div class="sx-wrap">' +
        '<div class="ps-hd">' + (c.img ? '<img src="' + c.img + '" alt="" loading="lazy">' : "") + '<div><h2' + (c.redHead ? ' style="color:#C80000"' : "") + ">" + esc(c.name) + '</h2><span class="sx-bar" style="margin:2px 0"></span>' + (c.tag ? '<p style="color:' + sub + '">' + esc(c.tag) + "</p>" : "") + '<span class="ps-count">' + all.length + " product" + (all.length > 1 ? "s" : "") + "</span></div></div>" +
        '<div class="ps-grid">' + shown.map(function (p) { return pcard(p, c); }).join("") + "</div>" +
        (!q && all.length > SHOW ? '<button type="button" class="ps-more" data-psmore="' + esc(c.key) + '">' + (PS.open[c.key] ? "Show fewer" : "Show all " + all.length) + "</button>" : "") +
        "</div></section>";
    });
    box.innerHTML = html;
    var none = $("#psNone"); if (none) { none.hidden = any; none.innerHTML = any ? "" : 'No products match “' + esc(PS.q) + '”. Try another word, or call <a href="tel:0397996399">(03) 9799 6399</a>.'; }
    if (location.hash && !renderSections.jumped) { renderSections.jumped = 1; var el = document.getElementById(location.hash.slice(1)); if (el) setTimeout(function () { el.scrollIntoView(); }, 30); }
  }
  if ($("#psQ")) { var psT; $("#psQ").addEventListener("input", function (e) { clearTimeout(psT); psT = setTimeout(function () { PS.q = e.target.value.trim(); renderSections(); }, 150); }); }

  /* ---------- home calculator ---------- */
  var DEPTHS = { "MULCHES": 75, "COMPOST & SOIL": 100, "SAND": 50, "PEBBLES": 50, "ROCKS": 100, "TOPPINGS & SCREENINGS": 75 };
  function hcInit() {
    var sel = $("#hcProd"); if (!sel) return;
    var bulk = DATA.products.filter(function (p) { return p.bulk && !/\btrade\b/i.test(p.name); }), groups = {};
    bulk.forEach(function (p) { (groups[p.category] = groups[p.category] || []).push(p); });
    sel.innerHTML = Object.keys(groups).map(function (g) { return '<optgroup label="' + esc(niceCat(g)) + '">' + groups[g].map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + " (" + money(p.price) + "/m³)</option>"; }).join("") + "</optgroup>"; }).join("");
    var pick = bulk.filter(function (p) { return /blackwood/i.test(p.name); })[0] || bulk[0];
    if (pick) sel.value = pick.id;
    sel.addEventListener("change", function () { var p = BYID[sel.value]; if (p && DEPTHS[p.category]) $("#hcD").value = DEPTHS[p.category]; hcCalc(); });
    ["#hcL", "#hcW", "#hcD"].forEach(function (k) { $(k).addEventListener("input", hcCalc); });
    hcCalc();
  }
  var HC = null;
  function hcCalc() {
    var p = BYID[$("#hcProd").value], L = parseFloat($("#hcL").value), W = parseFloat($("#hcW").value), D = parseFloat($("#hcD").value), out = $("#hcOut");
    if (!p || !(L > 0 && W > 0 && D > 0)) { HC = null; out.innerHTML = '<span>Enter the length, width and depth of your area.</span>'; return; }
    var st = DATA.settings.bulkStep, m3 = L * W * D / 1000, up = r2(Math.max(st, Math.ceil(m3 / st - 1e-9) * st));
    var big = up > DATA.settings.bulkMaxPerProduct;
    HC = big ? null : { p: p, q: up };
    out.innerHTML = '<div class="hc-row"><span>You need about <b>' + m3.toFixed(2) + ' m³</b></span><span class="hc-big">Order ' + fmtM3(up) + "</span></div>" +
      (big ? '<div class="hc-row"><span>That\'s a bulk order (10 m³ or more). Call us for bulk pricing.</span><a class="sx-btn" href="tel:0397996399">Call (03) 9799 6399</a></div>'
           : '<div class="hc-row"><span>' + esc(p.name) + ' · <b class="pr">' + money2(bulkPrice(p, up)) + '</b> plus delivery</span><button type="button" class="sx-btn" id="hcAdd">Add ' + fmtM3(up) + " to cart</button></div>");
  }
  function hcAdd() {
    if (!HC) return;
    M = { p: HC.p, qty: HC.q, variationId: null };
    var ex = cart.filter(function (l) { return l.id === HC.p.id; })[0];
    if (ex) ex.qty = clampQty(HC.p, ex.qty + HC.q, null); else cart.push({ id: HC.p.id, variationId: null, qty: HC.q });
    count("cart"); save(); toast("Added to cart: " + HC.p.name); openCart();
  }

  /* ---------- events ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t.closest("[data-close]")) { closeAll(); return; }
    if (t.id === "modal") { closeAll(); return; }
    var sc = t.closest("[data-shopcat]");
    if (sc && DATA) {
      var want = sc.dataset.shopcat, hit = DATA.categories.filter(function (x) { return x.toUpperCase().indexOf(want) === 0; })[0];
      if (hit) { S.cat = hit; S.q = ""; S.shown = 48; var sb = $("#q"); if (sb) sb.value = ""; renderChips(); renderGrid(); }
      return;
    }
    var c = t.closest(".chip"); if (c) { S.cat = c.dataset.c; S.shown = 48; renderChips(); renderGrid(); return; }
    var pc = t.closest(".p, .pcard"); if (pc) { openProduct(pc.dataset.id); return; }
    var pm = t.closest("[data-psmore]"); if (pm) { PS.open[pm.dataset.psmore] = !PS.open[pm.dataset.psmore]; renderSections(); return; }
    if (t.closest("#hcAdd")) { hcAdd(); return; }
    if (t.closest("#moreBtn")) { S.shown += 48; renderGrid(); return; }
    if (t.closest("#cartBtn")) { openCart(); return; }
    var q = t.closest("[data-q]"); if (q) { var st = M.p.bulk ? DATA.settings.bulkStep : 1; $("#mQty").value = clampQty(M.p, M.qty + st * +q.dataset.q, M.variationId); updModal(); return; }
    if (t.closest("#mAdd")) { updModal(); addToCart(); return; }
    var d = t.closest("[data-d]"); if (d) {
      var l = cart[+d.dataset.li], p = BYID[l.id], s2 = p.bulk ? DATA.settings.bulkStep : 1;
      l.qty = clampQty(p, l.qty + s2 * +d.dataset.d, l.variationId); save(); renderCart(); return;
    }
    var rm = t.closest("[data-rm]"); if (rm) { cart.splice(+rm.dataset.rm, 1); save(); renderCart(); return; }
    var md = t.closest("[data-mode]"); if (md) { co.mode = md.dataset.mode; save(); renderCart(); return; }
    if (t.closest("#toDetails")) { step = "details"; count("details"); renderCart(); loadFull(); return; }
    if (t.closest("#toCart")) { readForm(); step = "cart"; renderCart(); return; }
    if (t.closest("#addrChange")) { e.preventDefault(); readForm(); co.address = { line2: co.address.line2 || "" }; save(); renderCart(); return; }
    var tp = t.closest("[data-tip]"); if (tp) { readForm(); co.tip = tp.dataset.tip; save(); [].forEach.call(document.querySelectorAll("[data-tip]"), function (b) { var on = b.dataset.tip === co.tip; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); return; }
    var ck = t.closest("[data-collect]"); if (ck) { readForm(); var cl = co.collector || {}; cl.other = ck.dataset.collect === "other"; co.collector = cl; save(); renderCart(); return; }
    var pb = t.closest("#pay"); if (pb) { pay(pb); return; }
  });
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.id === "mQty") { t.value = clampQty(M.p, parseFloat(t.value), M.variationId); updModal(); }
    if (t.id === "mVar") { M.variationId = t.value; updModal(); }
    if (t.id === "fDate") checkDate(t);
    if (t.id === "fTime") { co.time = t.value; save(); }
    if (t.dataset && t.dataset.li != null && t.tagName === "INPUT") { var l = cart[+t.dataset.li]; l.qty = clampQty(BYID[l.id], parseFloat(t.value), l.variationId); save(); renderCart(); }
  });
  document.addEventListener("input", function (e) {
    if (["cL", "cW", "cD"].indexOf(e.target.id) > -1) calc();
    if (e.target.id === "mQty") { var v = parseFloat(e.target.value); if (v > 0) { M.qty = clampQty(M.p, v, M.variationId); $("#mTotal").textContent = money2(M.p.bulk ? bulkPrice(M.p, M.qty) : (M.p.variations.filter(function (x) { return x.id === M.variationId; })[0] || M.p.variations[0]).price * M.qty); } }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeAll(); });
  var qt; if ($("#q")) $("#q").addEventListener("input", function (e) { clearTimeout(qt); qt = setTimeout(function () { S.q = e.target.value.trim(); S.shown = 48; renderGrid(); }, 150); });

  /* ---------- boot ---------- */
  fetch("/api/catalog").then(function (r) { return r.json(); }).then(function (d) {
    if (d.error) throw new Error(d.error);
    DATA = d;
    d.products.forEach(function (p) { BYID[p.id] = p; });
    d.zones.forEach(function (z) { ZONES[z.zone] = z; });
    cart = cart.filter(function (l) { return BYID[l.id] && maxQty(BYID[l.id], l.variationId) > 0; });
    cart.forEach(function (l) { l.qty = clampQty(BYID[l.id], l.qty, l.variationId); });
    save(); renderChips(); renderGrid(); renderZones();
    var pz = $("#promoZones");
    if (pz) pz.innerHTML = d.zones.slice().sort(function (a, b) { return a.zone - b.zone; }).map(function (z) { return "<span>Zone " + z.zone + " <b>" + money(z.price) + "</b></span>"; }).join("");
    if ($("#heroSuburb")) autocomplete($("#heroSuburb"), $("#heroList"), function (s) {
      if (s === undefined) { $("#heroRes").innerHTML = ""; return; }
      $("#heroRes").innerHTML = s ? zoneMsg(s) : outsideMsg();
      if (s) { co.address = co.address || {}; if (co.address.placeId && s.s !== co.suburb) co.address = { line2: co.address.line2 || "" }; co.suburb = s.s; co.address.postcode = co.address.placeId ? co.address.postcode : s.pc; co.mode = "delivery"; save(); }
    });
    // Arriving from the delivery map: /?suburb=Berwick#shop preselects that suburb.
    var qsSub = findSuburb(new URLSearchParams(location.search).get("suburb"));
    if (qsSub) {
      co.address = co.address || {};
      if (co.address.placeId && qsSub.s !== co.suburb) co.address = { line2: co.address.line2 || "" };
      co.suburb = qsSub.s; co.mode = "delivery"; save();
      if ($("#heroRes")) $("#heroRes").innerHTML = zoneMsg(qsSub); else toast("Delivering to " + qsSub.s + " · Zone " + qsSub.z);
    }
    if (co.suburb && findSuburb(co.suburb) && $("#heroSuburb")) { $("#heroSuburb").value = co.suburb; }
    renderSections(); hcInit();
    // Old QR codes: /product/<slug>/<id> redirects to /products?item=<id>&from=<slug> and opens that product.
    var qp = new URLSearchParams(location.search), qsItem = qp.get("item");
    if (qsItem) {
      var hit = BYID[qsItem];
      if (!hit) { var want = slug(String(qp.get("from") || "").replace(/-?(custom|online|fixed|trade)-?$/i, "")); hit = want ? DATA.products.filter(function (p) { return slug(p.name) === want; })[0] : null; }
      if (hit) { var hc = document.getElementById("cat-" + slug(niceCat(hit.category))); if (hc) hc.scrollIntoView(); openProduct(hit.id); }
    }
  }).catch(function (e) {
    var box = $("#grid") || $("#psSections"); if (!box) return;
    box.innerHTML = '<div class="empty">' + esc(e.message || "Products couldn't be loaded.") + ' Please call <a href="tel:0397996399">(03) 9799 6399</a>.</div>';
  });
  save();
})();
