/* HGPA Classes — first-party website analytics.
   Sends page views, engaged time, scroll depth and key clicks to /api/collect on this site only.
   Visitors can turn it off from the notice at the bottom of the page (stored as hgpa_analytics=off). */
(function () {
  "use strict";
  var cfg = window.HGPA_CONFIG || {};
  var API = (cfg.API_BASE || "") + "/api/collect";
  var OPT = "hgpa_analytics";
  function get(s, k) { try { return s.getItem(k); } catch (e) { return null; } }
  function set(s, k, v) { try { s.setItem(k, v); } catch (e) {} }
  function rid() { return (Date.now().toString(36) + Math.random().toString(36).slice(2, 12)).slice(0, 20); }

  var noop = function () {};
  window.hgpaTrack = noop;
  window.hgpaIds = function () { return {}; };

  /* ---------- Notice ---------- */
  var choice = get(localStorage, OPT);
  if (!choice) {
    var bar = document.createElement("div");
    bar.className = "consent-bar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Analytics notice");
    bar.innerHTML = '<p>We use our own analytics to see which pages and courses students find useful. No advertising trackers. <a href="/privacy-policy/">Privacy policy</a></p><div><button type="button" data-c="off" class="btn btn--ghost btn--sm">Decline</button><button type="button" data-c="on" class="btn btn--dark btn--sm">OK</button></div>';
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-c]"); if (!b) return;
      set(localStorage, OPT, b.getAttribute("data-c"));
      bar.remove();
      if (b.getAttribute("data-c") === "off") { window.hgpaTrack = noop; stopped = true; }
    });
    document.addEventListener("DOMContentLoaded", function () { document.body.appendChild(bar); });
  }
  if (choice === "off" || navigator.globalPrivacyControl) return;
  var stopped = false;

  /* ---------- Visitor & session ids ---------- */
  var vid = get(localStorage, "hgpa_vid");
  if (!vid) { vid = rid(); set(localStorage, "hgpa_vid", vid); }
  var last = Number(get(localStorage, "hgpa_last") || 0);
  var sid = get(sessionStorage, "hgpa_sid");
  if (!sid || Date.now() - last > 30 * 60e3) { sid = rid(); set(sessionStorage, "hgpa_sid", sid); set(sessionStorage, "hgpa_landing", location.pathname); set(sessionStorage, "hgpa_ref", document.referrer || ""); }
  var params = new URLSearchParams(location.search);
  var utm = { source: params.get("utm_source") || "", medium: params.get("utm_medium") || "", campaign: params.get("utm_campaign") || "" };
  if (utm.source) set(sessionStorage, "hgpa_utm", JSON.stringify(utm));
  else { try { utm = JSON.parse(get(sessionStorage, "hgpa_utm") || "{}"); } catch (e) {} }

  var queue = [];
  var path = location.pathname;
  function push(type, extra) {
    if (stopped) return;
    var e = { t: Date.now(), type: type, path: path };
    for (var k in extra) if (extra[k] != null) e[k] = extra[k];
    queue.push(e);
    set(localStorage, "hgpa_last", String(Date.now()));
    if (type !== "heartbeat" && type !== "scroll") flush();
  }
  function flush(beacon) {
    if (!queue.length) return;
    var body = JSON.stringify({ vid: vid, sid: sid, ref: get(sessionStorage, "hgpa_ref") || "", landing: get(sessionStorage, "hgpa_landing") || path, utm: utm, screen: screen.width + "x" + screen.height, lang: navigator.language || "", events: queue.splice(0, 50) });
    if (beacon && navigator.sendBeacon) { navigator.sendBeacon(API, new Blob([body], { type: "text/plain" })); return; }
    fetch(API, { method: "POST", body: body, keepalive: true, headers: { "Content-Type": "text/plain" } }).catch(function () {});
  }
  window.hgpaTrack = function (type, extra) { push(type, extra || {}); };
  window.hgpaIds = function () { return { vid: vid, sid: sid, path: path }; };

  push("pageview");

  /* ---------- Engaged time: counts only while the tab is visible and the visitor interacted in the last 30 s ---------- */
  var lastInput = Date.now(), lastTick = Date.now(), pending = 0;
  ["mousemove", "keydown", "scroll", "touchstart", "click"].forEach(function (ev) { window.addEventListener(ev, function () { lastInput = Date.now(); }, { passive: true }); });
  setInterval(function () {
    var now = Date.now();
    if (document.visibilityState === "visible" && now - lastInput < 30000) pending += now - lastTick;
    lastTick = now;
    if (pending >= 15000) { push("heartbeat", { ms: pending }); pending = 0; flush(); }
  }, 5000);

  /* ---------- Scroll depth ---------- */
  var maxScroll = 0, sentScroll = 0;
  window.addEventListener("scroll", function () {
    var h = document.documentElement;
    var pct = Math.round(((h.scrollTop + h.clientHeight) / Math.max(1, h.scrollHeight)) * 100);
    if (pct > maxScroll) maxScroll = Math.min(100, pct);
  }, { passive: true });

  function leave() {
    if (pending > 1000) { push("heartbeat", { ms: pending }); pending = 0; }
    if (maxScroll > sentScroll) { push("scroll", { value: maxScroll }); sentScroll = maxScroll; }
    flush(true);
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") leave(); });
  window.addEventListener("pagehide", leave);

  /* ---------- Clicks on contact & social links ---------- */
  document.addEventListener("click", function (e) {
    var a = e.target.closest("a, button");
    if (!a) return;
    var t = a.getAttribute("data-track");
    var href = a.getAttribute("href") || "";
    if (!t) {
      if (/wa\.me|whatsapp/i.test(href)) t = "whatsapp";
      else if (/^tel:/i.test(href)) t = "call";
      else if (/^mailto:/i.test(href)) t = "email";
      else if (/youtube\.com|youtu\.be/i.test(href)) t = "youtube";
      else if (/instagram\.com/i.test(href)) t = "instagram";
      else if (/google\.[^/]+\/maps|maps\.app\.goo\.gl|search\.google\.com\/local/i.test(href)) t = /review/i.test(href) ? "google_reviews" : "maps";
      else if (a.hasAttribute("data-open-popup")) t = "enquire_button";
    }
    if (t) push("click", { target: t });
  }, true);

  /* ---------- Form started (first field focused) ---------- */
  document.addEventListener("focusin", function (e) {
    var f = e.target.closest && e.target.closest("form[data-enquiry]");
    if (!f || f.__started) return;
    f.__started = true;
    push("form_start", { target: f.getAttribute("data-enquiry") });
  });
})();
