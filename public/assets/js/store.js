/* HGPA Classes — Books & Notes store: lists products from /api/products and sends orders to /api/orders. */
(function () {
  "use strict";
  var cfg = window.HGPA_CONFIG || {};
  var API = cfg.API_BASE || "";
  var grid = document.getElementById("store-grid");
  var popup = document.getElementById("order-popup");
  if (!grid || !popup) return;
  var form = popup.querySelector("form[data-order]");
  var status = form.querySelector(".form-status");
  var products = [], current = null, filter = "all";
  var track = function (t, x) { if (window.hgpaTrack) window.hgpaTrack(t, x); };
  var rupee = function (n) { return n ? "₹" + Number(n).toLocaleString("en-IN") : "Free"; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var seen = {};

  function render() {
    var list = products.filter(function (p) { return filter === "all" || (p.course || "").indexOf(filter) === 0; });
    if (!list.length) { grid.innerHTML = "<p>No books or notes here yet. WhatsApp us to ask about upcoming material.</p>"; return; }
    grid.innerHTML = list.map(function (p) {
      return '<article class="card product" data-id="' + esc(p.id) + '">' +
        '<div class="product__img">' + (p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(p.title) + '" loading="lazy">' : esc((p.course || "HGPA").split(" ")[0])) + "</div>" +
        '<div class="product__body"><div class="product__meta"><span>' + (p.type === "notes" ? "Notes" : "Book") + "</span>" + (p.course ? "<span>" + esc(p.course) + "</span>" : "") + (p.format ? "<span>" + esc(p.format) + "</span>" : "") + "</div>" +
        "<h3>" + esc(p.title) + "</h3><p>" + esc((p.description || "").slice(0, 140)) + ((p.description || "").length > 140 ? "…" : "") + "</p>" +
        '<div class="product__price">' + rupee(p.price) + (p.mrp > p.price ? "<s>" + rupee(p.mrp) + "</s>" : "") + "</div>" +
        '<button class="btn btn--primary" data-order-id="' + esc(p.id) + '">Order now</button></div></article>';
    }).join("");
    // a product counts as "viewed" once its card has been on screen for a second
    if ("IntersectionObserver" in window) {
      var timers = {};
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var id = en.target.getAttribute("data-id");
          if (en.isIntersecting && !seen[id]) timers[id] = setTimeout(function () { seen[id] = 1; track("product_view", { product: id }); io.unobserve(en.target); }, 1000);
          else clearTimeout(timers[id]);
        });
      }, { threshold: 0.6 });
      grid.querySelectorAll(".product").forEach(function (el) { io.observe(el); });
    }
  }

  fetch(API + "/api/products").then(function (r) { return r.json(); }).then(function (list) {
    products = Array.isArray(list) ? list : []; render();
  }).catch(function () { grid.innerHTML = "<p>Couldn't load books and notes right now. Please WhatsApp us to order.</p>"; });

  document.querySelector(".store-filters").addEventListener("click", function (e) {
    var b = e.target.closest("[data-filter]"); if (!b) return;
    filter = b.getAttribute("data-filter");
    this.querySelectorAll(".chip").forEach(function (c) { c.classList.toggle("is-on", c === b); });
    render();
  });

  function open(p) {
    current = p;
    if (!seen[p.id]) { seen[p.id] = 1; track("product_view", { product: p.id }); }
    track("order_start", { product: p.id });
    popup.querySelector("#order-title").textContent = p.title;
    popup.querySelector("#order-type").textContent = (p.type === "notes" ? "Notes" : "Book") + (p.course ? " · " + p.course : "");
    popup.querySelector("#order-desc").textContent = p.description || "";
    popup.querySelector("#order-price").textContent = rupee(p.price);
    var img = popup.querySelector(".order-img");
    if (p.image) { img.src = p.image; img.alt = p.title; img.hidden = false; } else img.hidden = true;
    var isBook = p.type === "book";
    form.querySelector(".ship").hidden = !isBook;
    form.elements.address.required = isBook; form.elements.pin.required = isBook;
    form.elements.product_id.value = p.id;
    status.textContent = ""; status.className = "form-status";
    popup.classList.add("show"); popup.setAttribute("aria-hidden", "false"); document.body.style.overflow = "hidden";
    setTimeout(function () { form.elements.name.focus(); }, 60);
  }
  function close() { popup.classList.remove("show"); popup.setAttribute("aria-hidden", "true"); document.body.style.overflow = ""; }
  grid.addEventListener("click", function (e) {
    var b = e.target.closest("[data-order-id]"); if (!b) return;
    var p = products.filter(function (x) { return x.id === b.getAttribute("data-order-id"); })[0];
    if (p) open(p);
  });
  popup.addEventListener("click", function (e) { if (e.target === popup || e.target.closest(".popup__close")) close(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && popup.classList.contains("show")) close(); });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = form.elements, ids = window.hgpaIds ? window.hgpaIds() : {};
    var data = { product_id: f.product_id.value, name: f.name.value.trim(), phone: f.phone.value.replace(/[^\d+]/g, ""), email: f.email.value.trim(),
      address: f.address.value.trim(), city: f.city.value.trim(), pin: f.pin.value.trim(), qty: f.qty.value, botcheck: f.botcheck.value, vid: ids.vid, sid: ids.sid };
    if (data.name.length < 2) return say("Please enter your name.", "err");
    if (!/^(\+?91)?[6-9]\d{9}$/.test(data.phone)) return say("Please enter a valid 10-digit mobile number.", "err");
    if (current && current.type === "book" && (data.address.length < 8 || !/^\d{6}$/.test(data.pin))) return say("Please enter your delivery address and 6-digit PIN code.", "err");
    var btn = form.querySelector("button[type=submit]"); btn.disabled = true; say("Placing order…", "");
    fetch(API + "/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        btn.disabled = false;
        if (!res.ok) return say(res.error || "Couldn't place the order. Please try again.", "err");
        form.reset();
        say("Order " + res.order_id + " received (" + res.qty + " × " + res.title + ", " + rupee(res.amount) + "). We'll contact you shortly to confirm.", "ok");
      })
      .catch(function () { btn.disabled = false; say("Couldn't place the order. Please WhatsApp us instead.", "err"); });
  });
  function say(t, c) { status.textContent = t; status.className = "form-status" + (c ? " " + c : ""); }
})();
