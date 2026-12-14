(function () {
  "use strict";
  var cfg = window.HGPA_CONFIG || {};
  var POPUP_KEY = "hgpa_popup_seen";
  var SUBMIT_KEY = "hgpa_enquiry_sent";

  /* ---------- Mobile nav ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); }
    });
  }

  /* ---------- Scroll animations ----------
     Every content block slides/fades in as it scrolls into view. Blocks in the same row come in one after
     another (staggered); two-column layouts come in from the left and right; photos zoom in slightly. */
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var AUTO = ".section-head, .card, .stat, .result, .gallery__item, .award, .review, .faq details, .cta-band, .social-tile, .product, .results-title, .results-top__text, .two-col > *, .prose > h2, .prose > p, .prose > ul, .subject-table, .video-wrap";
  var blocks = [];
  document.querySelectorAll(AUTO).forEach(function (el) {
    if (el.closest(".hero, .page-hero, .popup, .footer, .header") || el.parentElement.closest(".reveal-skip")) return;
    if (blocks.indexOf(el) === -1) blocks.push(el);
  });
  document.querySelectorAll(".reveal").forEach(function (el) { if (blocks.indexOf(el) === -1) blocks.push(el); });
  blocks.forEach(function (el) {
    el.classList.add("reveal");
    var parent = el.parentElement;
    if (parent.classList.contains("two-col") || parent.classList.contains("results-top")) {
      el.classList.add(el === parent.firstElementChild ? "reveal--left" : "reveal--right");
    } else if (el.matches(".result, .gallery__item, .award, .video-wrap")) {
      el.classList.add("reveal--zoom");
    }
    // stagger siblings in the same row/grid (max 0.5s)
    var sibs = Array.prototype.filter.call(parent.children, function (c) { return blocks.indexOf(c) > -1; });
    var i = sibs.indexOf(el);
    if (sibs.length > 1 && i > 0) el.style.setProperty("--d", Math.min(i % 8 * 0.09, 0.5) + "s");
  });
  // once shown, drop the animation classes so hover effects work normally again
  function done(el) {
    el.addEventListener("transitionend", function end(e) {
      if (e.target !== el || e.propertyName !== "opacity") return;
      el.removeEventListener("transitionend", end);
      el.classList.remove("reveal", "reveal--left", "reveal--right", "reveal--zoom");
      el.style.removeProperty("--d");
    });
  }
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var keep = en.target.classList.contains("section-head"); // keeps .in for the heading underline
        if (!keep) done(en.target);
        en.target.classList.add("in");
        io.unobserve(en.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    blocks.forEach(function (el) { io.observe(el); });
  } else {
    blocks.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- Count-up numbers in the stats row ---------- */
  var stats = document.querySelectorAll(".stat b");
  if ("IntersectionObserver" in window && !reduce) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        cio.unobserve(en.target);
        var el = en.target, m = /^(\d+)(.*)$/.exec(el.textContent.trim());
        if (!m) return;
        var to = Number(m[1]), rest = m[2], t0 = null, dur = 1400;
        (function step(ts) {
          if (!t0) t0 = ts;
          var p = Math.min(1, (ts - t0) / dur), eased = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(to * eased) + rest;
          if (p < 1) requestAnimationFrame(step);
        })(performance.now());
      });
    }, { threshold: 0.6 });
    stats.forEach(function (b) { cio.observe(b); });
  }

  /* ---------- YouTube lite embed (loads video only on click: faster page) ---------- */
  document.querySelectorAll("[data-yt]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var src = btn.getAttribute("data-yt");
      var iframe = document.createElement("iframe");
      iframe.src = src + (src.indexOf("?") > -1 ? "&" : "?") + "autoplay=1";
      iframe.title = btn.getAttribute("aria-label") || "HGPA Classes on YouTube";
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
      iframe.allowFullscreen = true;
      btn.replaceWith(iframe);
    });
  });

  /* ---------- Google reviews: live Trustindex widget if configured ---------- */
  var widget = document.getElementById("google-reviews-widget");
  if (widget && cfg.TRUSTINDEX_WIDGET_ID) {
    var s = document.createElement("script");
    s.src = "https://cdn.trustindex.io/loader.js?" + encodeURIComponent(cfg.TRUSTINDEX_WIDGET_ID);
    s.defer = true; s.async = true;
    widget.appendChild(s);
    var fallback = document.getElementById("reviews-fallback");
    if (fallback) fallback.hidden = true;
  }

  /* ---------- Popup ---------- */
  var popup = document.getElementById("enquiry-popup");
  function storageGet(store, k) { try { return store.getItem(k); } catch (e) { return null; } }
  function storageSet(store, k, v) { try { store.setItem(k, v); } catch (e) {} }

  function openPopup() {
    if (!popup || popup.classList.contains("show")) return;
    popup.classList.add("show");
    popup.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    var first = popup.querySelector("input:not(.hp)");
    if (first) setTimeout(function () { first.focus(); }, 60);
    storageSet(sessionStorage, POPUP_KEY, "1");
    if (window.hgpaTrack) window.hgpaTrack("popup_open");
  }
  function closePopup() {
    if (!popup) return;
    popup.classList.remove("show");
    popup.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }
  function recentlySubmitted() {
    var t = Number(storageGet(localStorage, SUBMIT_KEY) || 0);
    var days = cfg.POPUP_HIDE_DAYS_AFTER_SUBMIT || 30;
    return t && Date.now() - t < days * 864e5;
  }

  if (popup) {
    popup.addEventListener("click", function (e) {
      if (e.target === popup || e.target.closest(".popup__close")) closePopup();
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePopup(); });

    var autoAllowed = !storageGet(sessionStorage, POPUP_KEY) && !recentlySubmitted();
    if (autoAllowed) {
      var fired = false;
      var fire = function () {
        if (fired) return; fired = true;
        window.removeEventListener("scroll", onScroll);
        openPopup();
      };
      var onScroll = function () {
        var h = document.documentElement;
        var pct = (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) * 100;
        if (pct >= (cfg.POPUP_SCROLL_PERCENT || 35)) fire();
      };
      setTimeout(fire, cfg.POPUP_DELAY_MS || 6000);
      window.addEventListener("scroll", onScroll, { passive: true });
    }
  }
  document.querySelectorAll("[data-open-popup]").forEach(function (b) {
    b.addEventListener("click", function (e) { e.preventDefault(); openPopup(); });
  });

  /* ---------- Enquiry forms ---------- */
  function val(form, name) { var el = form.elements[name]; return el ? String(el.value || "").trim() : ""; }

  function whatsappFallback(data) {
    var lines = ["Hello HGPA Classes, I want to enquire.", "Name: " + data.name, "Phone: " + data.phone];
    if (data.course) lines.push("Course: " + data.course);
    if (data.branch) lines.push("Branch: " + data.branch);
    if (data.message) lines.push("Message: " + data.message);
    window.open("https://wa.me/" + (cfg.WHATSAPP || "919665195753") + "?text=" + encodeURIComponent(lines.join("\n")), "_blank", "noopener");
  }

  document.querySelectorAll("form[data-enquiry]").forEach(function (form) {
    var status = form.querySelector(".form-status");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (val(form, "botcheck")) return; // spam bot filled the hidden field

      var data = {
        name: val(form, "name"),
        phone: val(form, "phone").replace(/[^\d+]/g, ""),
        email: val(form, "email"),
        course: val(form, "course"),
        branch: val(form, "branch"),
        message: [val(form, "city") ? "City: " + val(form, "city") : "", val(form, "message")].filter(Boolean).join("\n")
      };
      if (data.name.length < 2) return setStatus("Please enter your name.", "err");
      if (!/^(\+?91)?[6-9]\d{9}$/.test(data.phone)) return setStatus("Please enter a valid 10-digit mobile number.", "err");

      // Save the enquiry to the HGPA admin dashboard (in addition to email / WhatsApp below)
      try {
        var ids = window.hgpaIds ? window.hgpaIds() : {};
        fetch((cfg.API_BASE || "") + "/api/lead", {
          method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
          body: JSON.stringify(Object.assign({ form: form.getAttribute("data-enquiry"), page: location.pathname, path: location.pathname, vid: ids.vid, sid: ids.sid }, data))
        }).catch(function () {});
      } catch (err) {}

      var btn = form.querySelector("button[type=submit]");
      if (btn) btn.disabled = true;
      setStatus("Sending…", "");

      var done = function () {
        storageSet(localStorage, SUBMIT_KEY, String(Date.now()));
        form.reset();
        setStatus("Thank you! Our counsellor will call you shortly.", "ok");
        if (btn) btn.disabled = false;
        if (window.gtag) window.gtag("event", "generate_lead", { form: form.getAttribute("data-enquiry"), course: data.course });
        if (form.closest(".popup")) setTimeout(closePopup, 2200);
      };

      if (!cfg.WEB3FORMS_KEY) { whatsappFallback(data); done(); return; }

      fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(Object.assign({
          access_key: cfg.WEB3FORMS_KEY,
          subject: "New enquiry (" + (data.course || "General") + ") — hgpaclasses.com",
          from_name: "HGPA Website",
          page: location.href,
          form: form.getAttribute("data-enquiry")
        }, data))
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (res && res.success) done();
        else throw new Error("failed");
      }).catch(function () {
        if (btn) btn.disabled = false;
        setStatus("Couldn't send. Opening WhatsApp instead…", "err");
        whatsappFallback(data);
      });
    });

    function setStatus(text, cls) {
      if (!status) return;
      status.textContent = text;
      status.className = "form-status" + (cls ? " " + cls : "");
    }
  });

  /* ---------- Toast: real HGPA results + real recent enquiries (no invented names) ---------- */
  (function () {
    var host = document.querySelector(".toast-proof");
    if (!host || sessionStorage.getItem("hgpa_toast_off")) return;
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var ago = function (ts) {
      var m = Math.max(1, Math.round((Date.now() - ts) / 60000));
      return m < 60 ? m + (m === 1 ? " minute ago" : " minutes ago") : Math.round(m / 60) < 24 ? Math.round(m / 60) + (Math.round(m / 60) === 1 ? " hour ago" : " hours ago") : Math.round(m / 1440) + " days ago";
    };
    var items = [];
    try {
      JSON.parse(host.getAttribute("data-results")).forEach(function (r) {
        items.push({ icon: "🏆", html: "<b>" + esc(r[0]) + "</b> " + esc(r[1]) + " <b>" + esc(r[3]) + "</b> " + esc(r[2]), meta: "HGPA result", href: "/#results" });
      });
    } catch (e) {}
    var live = [];
    fetch((cfg.API_BASE || "") + "/api/activity").then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
      (rows || []).forEach(function (a) {
        var who = "A student" + (a.city ? " from <b>" + esc(a.city) + "</b>" : "");
        live.push(a.kind === "order"
          ? { icon: "📘", html: who + " ordered <b>" + esc(a.product) + "</b>", meta: ago(a.ts), href: "/books/" }
          : { icon: "🎓", html: who + " enquired about <b>" + esc(a.course || "our courses") + "</b>", meta: ago(a.ts), href: "/#courses" });
      });
    }).catch(function () {});

    var el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    el.innerHTML = '<a class="toast__body" href="#"><span class="toast__icon" aria-hidden="true"></span><span><span class="toast__text"></span><span class="toast__meta"></span></span></a><button class="toast__close" type="button" aria-label="Close">✕</button><span class="toast__bar"></span>';
    document.body.appendChild(el);
    var i = 0, timer;
    var busy = function () { return document.querySelector(".popup.show") || document.querySelector(".consent-bar"); };
    var next = function () {
      if (sessionStorage.getItem("hgpa_toast_off")) return;
      if (busy() || !items.length) { timer = setTimeout(next, 5000); return; }
      // every other toast is a real recent enquiry/order when there are any
      var pick = live.length && i % 2 ? live[(i >> 1) % live.length] : items[(i >> 1) % items.length];
      i++;
      el.querySelector(".toast__icon").textContent = pick.icon;
      el.querySelector(".toast__text").innerHTML = pick.html;
      el.querySelector(".toast__meta").textContent = "🕒 " + pick.meta;
      el.querySelector(".toast__body").setAttribute("href", pick.href);
      el.classList.add("show");
      timer = setTimeout(function () { el.classList.remove("show"); timer = setTimeout(next, 12000); }, 6500);
    };
    el.querySelector(".toast__close").addEventListener("click", function () {
      clearTimeout(timer); el.classList.remove("show");
      try { sessionStorage.setItem("hgpa_toast_off", "1"); } catch (e) {}
    });
    timer = setTimeout(next, 9000);
  })();

  /* ---------- Footer year ---------- */
  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();
})();
