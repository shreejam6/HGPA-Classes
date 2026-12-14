/* HGPA demo mirror helper — only loaded on the local demo copy of the live site (port 4174).
   Adds a "Demo preview" badge, reports popup opens and form starts, and records any form
   submitted on the live pages as a lead in the dashboard. Nothing is sent to the institute. */
(function () {
  "use strict";
  var track = function (t, x) { if (window.hgpaTrack) window.hgpaTrack(t, x); };
  var ids = function () { return window.hgpaIds ? window.hgpaIds() : {}; };

  function badge() {
    var b = document.createElement("div");
    b.id = "hgpa-demo-badge";
    b.textContent = "Demo preview · tracked in HGPA dashboard";
    document.body.appendChild(b);
  }
  function toast(msg) {
    var t = document.createElement("div");
    t.id = "hgpa-demo-toast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 4500);
  }
  if (document.body) badge(); else document.addEventListener("DOMContentLoaded", badge);

  /* the "box" a field belongs to: a real <form>, or a popup / Elementor block that fakes one */
  function boxOf(el) {
    return el.closest("form") || el.closest("[class*='brave_popup'], [class*='brave_form'], .elementor-form, .elementor-widget-container") || document.body;
  }
  function labelText(inp) {
    var s = [inp.name, inp.id, inp.placeholder, inp.getAttribute("aria-label")];
    if (inp.id) { var l = document.querySelector("label[for='" + inp.id + "']"); if (l) s.push(l.textContent); }
    var pl = inp.closest("label"); if (pl) s.push(pl.textContent);
    return s.join(" ").toLowerCase();
  }
  function readFields(box) {
    var out = { name: "", email: "", phone: "", course: "", message: "" };
    box.querySelectorAll("input, select, textarea").forEach(function (inp) {
      var v = (inp.value || "").trim();
      if (!v || inp.type === "hidden" || inp.type === "submit" || inp.type === "checkbox" || inp.type === "radio" || inp.type === "password") return;
      var k = labelText(inp);
      if (!out.email && (inp.type === "email" || /e-?mail/.test(k))) out.email = v;
      else if (!out.phone && (inp.type === "tel" || /phone|mobile|contact|number|whatsapp/.test(k) || /^[+\d][\d\s-]{9,}$/.test(v))) out.phone = v;
      else if (!out.course && (inp.tagName === "SELECT" || /course|class|batch|program/.test(k))) out.course = v;
      else if (!out.message && (inp.tagName === "TEXTAREA" || /message|query|comment/.test(k))) out.message = v;
      else if (!out.name && /name/.test(k)) out.name = v;
    });
    if (!out.name) { // first plain text field is usually the name
      var t = box.querySelector("input[type='text'], input:not([type])");
      if (t && t.value.trim() && t.value.trim() !== out.course) out.name = t.value.trim();
    }
    return out;
  }

  var sent = new WeakMap();
  function capture(box) {
    var last = sent.get(box) || 0;
    if (Date.now() - last < 8000) return;
    var f = readFields(box);
    var phone = f.phone.replace(/[^\d+]/g, "");
    if (!/^(\+?91)?[6-9]\d{9}$/.test(phone)) return;
    sent.set(box, Date.now());
    var i = ids();
    fetch("/api/lead", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ form: "live-site", name: f.name || "Website visitor", phone: phone, email: f.email, course: f.course, message: f.message, page: location.pathname, path: i.path, vid: i.vid, sid: i.sid }),
    }).then(function (r) { if (r.ok) toast("Demo: this enquiry is now in the HGPA dashboard. It was not sent to the institute."); }).catch(function () {});
  }

  /* form started */
  var started = new WeakSet();
  document.addEventListener("focusin", function (e) {
    var el = e.target;
    if (!el.matches || !el.matches("input, textarea, select")) return;
    var box = boxOf(el);
    if (started.has(box)) return;
    started.add(box);
    track("form_start", { target: "live-site" });
  });

  /* submits: real form submits, and submit-looking buttons in popups */
  document.addEventListener("submit", function (e) { if (!e.target.hasAttribute("data-hgpa-form")) capture(e.target); }, true);
  window.addEventListener("submit", function (e) { if (!e.defaultPrevented) { e.preventDefault(); toast("Demo: form not sent to the institute."); } });
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button, input[type='submit'], [class*='form_button'], [class*='submit']");
    if (!b || b.closest("[data-hgpa-form]")) return;
    var box = boxOf(b);
    if (box !== document.body && box.querySelector("input")) setTimeout(function () { capture(box); }, 0);
  }, true);

  /* Their enquiry forms are Cognito Forms iframes (another site we cannot read, and which would
     really reach the institute). In the demo each one is swapped for the same fields, kept local. */
  var CSS = "font:14px/1.4 system-ui,sans-serif;color:#0e1a3a;padding:16px;background:#fff;border-radius:10px;text-align:left";
  var FIELD = "display:block;width:100%;box-sizing:border-box;margin:4px 0 12px;padding:9px 10px;border:1px solid #c9cfdb;border-radius:6px;font:14px system-ui,sans-serif;background:#fff;color:#0e1a3a";
  function demoForm() {
    var f = document.createElement("form");
    f.setAttribute("data-hgpa-form", "");
    f.setAttribute("style", CSS);
    f.innerHTML =
      '<label>Name *<input name="name" required autocomplete="name" style="' + FIELD + '"></label>' +
      '<label>Email<input name="email" type="email" autocomplete="email" style="' + FIELD + '"></label>' +
      '<label>Phone *<input name="phone" type="tel" required autocomplete="tel" placeholder="10-digit mobile" style="' + FIELD + '"></label>' +
      '<label>Name of course *<select name="course" required style="' + FIELD + '"><option value="">Select</option><option>CA</option><option>CS</option><option>CMA</option><option>11th &amp; 12th</option></select></label>' +
      '<label>Level<select name="level" style="' + FIELD + '"><option value="">Select</option><option>Foundation</option><option>Inter / Executive</option><option>Final / Professional</option></select></label>' +
      '<button type="submit" style="width:100%;padding:11px;border:0;border-radius:8px;background:#f0a018;color:#0e1a3a;font:700 15px system-ui,sans-serif;cursor:pointer">Submit</button>' +
      '<p data-msg style="margin:10px 0 0;font-size:12px;color:#5b6478">Demo form: entries go to the HGPA dashboard only.</p>';
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var d = new FormData(f), msg = f.querySelector("[data-msg]");
      var phone = String(d.get("phone") || "").replace(/[^\d+]/g, "");
      if (!/^(\+?91)?[6-9]\d{9}$/.test(phone)) { msg.textContent = "Please enter a valid 10-digit mobile number."; msg.style.color = "#c0392b"; return; }
      var i = ids();
      fetch("/api/lead", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ form: f.closest("[class*='brave_popup']") ? "live-popup" : "live-page", name: d.get("name"), phone: phone, email: d.get("email"), course: d.get("course"), message: d.get("level") ? "Level: " + d.get("level") : "", page: location.pathname, path: i.path, vid: i.vid, sid: i.sid }),
      }).then(function (r) {
        msg.style.color = r.ok ? "#1b7f4b" : "#c0392b";
        msg.textContent = r.ok ? "Thank you! We will call you shortly." : "Could not save. Check the name and phone.";
        if (r.ok) { f.reset(); toast("Demo: enquiry recorded in the HGPA dashboard. Not sent to the institute."); }
      });
    }, true);
    return f;
  }
  function swapForms() {
    document.querySelectorAll("iframe[src*='cognitoforms.com']").forEach(function (fr) {
      var f = demoForm();
      if (fr.offsetHeight === 0 && fr.offsetWidth === 0) f.style.minWidth = "260px";
      fr.replaceWith(f);
    });
  }
  swapForms();
  new MutationObserver(swapForms).observe(document.documentElement, { childList: true, subtree: true });

  /* enquiry popup shown */
  var popupSent = false;
  function checkPopup() {
    if (popupSent) return;
    var pops = document.querySelectorAll("[class*='brave_popup'], .elementor-popup-modal, [role='dialog']");
    for (var i = 0; i < pops.length; i++) {
      var r = pops[i].getBoundingClientRect();
      if (r.width > 100 && r.height > 100 && getComputedStyle(pops[i]).visibility !== "hidden" && getComputedStyle(pops[i]).display !== "none") {
        popupSent = true; track("popup_open"); return;
      }
    }
  }
  new MutationObserver(checkPopup).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
})();
