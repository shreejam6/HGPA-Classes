/* HGPA admin dashboard — talks to /api/admin/* on the same server. No external libraries. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var state = { days: 30, view: "overview", meta: null, cache: {} };
  var C = { s1: "#257de0", s2: "#f47230", s3: "#00b894", hot: "#d9480f", warm: "#f59f62", cold: "#c2c2c2", seq: ["#0f4a96", "#1b64be", "#338ced", "#84b9f3"] };
  var VIEWS = {
    overview: ["Overview", "How many people visit, how engaged they are, and who is ready for admission."],
    visitors: ["Visitors & interest", "Every visitor with an admission-interest score from what they did on the site."],
    leads: ["Enquiry forms", "Students who filled an enquiry form, with their interest score."],
    store: ["Book orders", "Who looked at which book or notes, who started an order, and orders per product."],
    products: ["Books & notes", "Add, edit or hide the books and notes shown on the website."],
    traffic: ["Pages & traffic", "Which pages people read, how long they stay, and where they come from."],
  };

  /* ---------------- utils ---------------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function n(v) { return Number(v || 0).toLocaleString("en-IN"); }
  function rupee(v) { return "₹" + Number(v || 0).toLocaleString("en-IN"); }
  function dur(s) { s = Math.round(s || 0); if (s < 60) return s + "s"; var m = Math.floor(s / 60); if (m < 60) return m + "m " + (s % 60) + "s"; return Math.floor(m / 60) + "h " + (m % 60) + "m"; }
  function ago(ts) { if (!ts) return "–"; var d = (Date.now() - ts) / 1000; if (d < 60) return "just now"; if (d < 3600) return Math.floor(d / 60) + " min ago"; if (d < 86400) return Math.floor(d / 3600) + " h ago"; if (d < 7 * 86400) return Math.floor(d / 86400) + " d ago"; return dt(ts); }
  function dt(ts) { return new Date(ts).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); }
  function dtt(ts) { return new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); }
  function short(d) { var x = new Date(d + "T00:00:00"); return x.toLocaleDateString("en-IN", { day: "numeric", month: "short" }); }
  function toast(t) { var el = $("#toast"); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 2600); }
  function who(r) { return r.name || r.email || r.phone ? '<b>' + esc(r.name || r.email || r.phone) + "</b><small>" + esc([r.email, r.phone].filter(Boolean).join(" · ") || "") + "</small>" : "<b>Anonymous visitor</b><small>#" + esc((r.id || r.visitor_id || "").slice(0, 8)) + "</small>"; }
  function badge(t) { return t ? '<span class="badge t-' + esc(t) + '">' + esc(t) + "</span>" : '<span class="muted">–</span>'; }
  function scoreBar(s) { if (s == null) return '<span class="muted">–</span>'; return '<div class="score"><div class="score__track"><div class="score__fill" style="width:' + s + "%;background:" + (s >= 70 ? C.hot : s >= 40 ? C.warm : C.cold) + '"></div></div><b>' + s + "%</b></div>"; }
  function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }

  function api(path, opts) {
    opts = opts || {};
    var sep = path.indexOf("?") > -1 ? "&" : "?";
    var url = "/api/admin/" + path + (opts.method && opts.method !== "GET" ? "" : sep + "days=" + state.days);
    return fetch(url, { method: opts.method || "GET", headers: { "Content-Type": "application/json", "X-HGPA-Admin": "1" }, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: "same-origin" })
      .then(function (r) {
        if (r.status === 401) { showLogin(); throw new Error("auth"); }
        return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Request failed"); return j; });
      });
  }

  /* ---------------- tooltip ---------------- */
  var tip = $("#tip");
  function showTip(html, x, y) { tip.innerHTML = html; tip.hidden = false; var w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.min(window.innerWidth - w - 8, x + 14) + "px"; tip.style.top = Math.max(8, y - h - 10) + "px"; }
  function hideTip() { tip.hidden = true; }

  /* ---------------- charts ---------------- */
  function niceMax(v) { if (v <= 4) return 4; var p = Math.pow(10, Math.floor(Math.log10(v))); var m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; }
  function legend(series) { return series.length > 1 ? '<div class="legend">' + series.map(function (s) { return '<span><i style="background:' + s.color + '"></i>' + esc(s.name) + "</span>"; }).join("") + "</div>" : ""; }

  // Line / area chart with crosshair tooltip
  function lineChart(el, labels, series, o) {
    o = o || {};
    var W = el.clientWidth || 600, H = o.height || 220, P = { l: 36, r: 12, t: 10, b: 26 };
    var max = niceMax(Math.max.apply(null, series.reduce(function (a, s) { return a.concat(s.values); }, [1])));
    var iw = W - P.l - P.r, ih = H - P.t - P.b, nPts = labels.length;
    var x = function (i) { return P.l + (nPts === 1 ? iw / 2 : (i / (nPts - 1)) * iw); };
    var y = function (v) { return P.t + ih - (v / max) * ih; };
    var g = "";
    for (var k = 0; k <= 4; k++) { var v = (max / 4) * k; g += '<line class="grid-l" x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text x="' + (P.l - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + n(v) + "</text>"; }
    var step = Math.max(1, Math.ceil(nPts / Math.floor(iw / 64)));
    labels.forEach(function (l, i) { if (i % step === 0 || i === nPts - 1) g += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(o.fmtX ? o.fmtX(l) : l) + "</text>"; });
    g += '<line class="axis-l" x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + y(0) + '" y2="' + y(0) + '"/>';
    series.forEach(function (s) {
      var d = s.values.map(function (v, i) { return (i ? "L" : "M") + x(i).toFixed(1) + "," + y(v).toFixed(1); }).join("");
      if (o.area) g += '<path d="' + d + "L" + x(nPts - 1) + "," + y(0) + "L" + x(0) + "," + y(0) + 'Z" fill="' + s.color + '" opacity=".12"/>';
      g += '<path d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
    });
    g += '<line class="cross" id="cx" y1="' + P.t + '" y2="' + y(0) + '" visibility="hidden"/>';
    series.forEach(function (s, si) { g += '<circle data-dot="' + si + '" r="4.5" fill="' + s.color + '" stroke="#fff" stroke-width="2" visibility="hidden"/>'; });
    g += '<rect class="hit" x="' + P.l + '" y="0" width="' + iw + '" height="' + H + '"/>';
    el.innerHTML = legend(series) + '<svg viewBox="0 0 ' + W + " " + H + '" height="' + H + '" role="img" aria-label="' + esc(o.label || "Line chart") + '">' + g + "</svg>";
    var svg = el.querySelector("svg"), cx = svg.querySelector("#cx"), dots = $$("[data-dot]", svg);
    svg.addEventListener("mousemove", function (e) {
      var r = svg.getBoundingClientRect(), mx = ((e.clientX - r.left) / r.width) * W;
      var i = Math.max(0, Math.min(nPts - 1, Math.round(((mx - P.l) / iw) * (nPts - 1))));
      cx.setAttribute("x1", x(i)); cx.setAttribute("x2", x(i)); cx.setAttribute("visibility", "visible");
      dots.forEach(function (d, si) { d.setAttribute("cx", x(i)); d.setAttribute("cy", y(series[si].values[i])); d.setAttribute("visibility", "visible"); });
      showTip("<b>" + esc(o.fmtX ? o.fmtX(labels[i]) : labels[i]) + "</b>" + series.map(function (s) { return '<div><span><i style="background:' + s.color + '"></i>' + esc(s.name) + "</span><b>" + n(s.values[i]) + "</b></div>"; }).join(""), e.clientX, e.clientY);
    });
    svg.addEventListener("mouseleave", function () { cx.setAttribute("visibility", "hidden"); dots.forEach(function (d) { d.setAttribute("visibility", "hidden"); }); hideTip(); });
  }

  // Vertical columns (one or more series, grouped)
  function columnChart(el, labels, series, o) {
    o = o || {};
    var W = el.clientWidth || 600, H = o.height || 220, P = { l: 36, r: 8, t: 10, b: 26 };
    var max = niceMax(Math.max.apply(null, series.reduce(function (a, s) { return a.concat(s.values); }, [1])));
    var iw = W - P.l - P.r, ih = H - P.t - P.b, band = iw / labels.length, gap = 2;
    var bw = Math.max(2, Math.min(28, (band * 0.72 - gap * (series.length - 1)) / series.length));
    var y = function (v) { return P.t + ih - (v / max) * ih; };
    var g = "";
    for (var k = 0; k <= 4; k++) { var v = (max / 4) * k; g += '<line class="grid-l" x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text x="' + (P.l - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + n(v) + "</text>"; }
    var step = Math.max(1, Math.ceil(labels.length / Math.floor(iw / 56)));
    labels.forEach(function (l, i) {
      var cxm = P.l + band * i + band / 2, gw = bw * series.length + gap * (series.length - 1);
      series.forEach(function (s, si) {
        var v = s.values[i] || 0, bx = cxm - gw / 2 + si * (bw + gap), by = y(v), h = y(0) - by;
        if (h > 0) { var rr = Math.min(4, bw / 2, h); g += '<path d="M' + bx + "," + y(0) + "V" + (by + rr) + "Q" + bx + "," + by + " " + (bx + rr) + "," + by + "H" + (bx + bw - rr) + "Q" + (bx + bw) + "," + by + " " + (bx + bw) + "," + (by + rr) + "V" + y(0) + 'Z" fill="' + s.color + '"/>'; }
      });
      g += '<rect class="hit" data-i="' + i + '" x="' + (P.l + band * i) + '" y="' + P.t + '" width="' + band + '" height="' + ih + '"/>';
      if (i % step === 0) g += '<text x="' + cxm + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(o.fmtX ? o.fmtX(l) : l) + "</text>";
    });
    g += '<line class="axis-l" x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + y(0) + '" y2="' + y(0) + '"/>';
    el.innerHTML = legend(series) + '<svg viewBox="0 0 ' + W + " " + H + '" height="' + H + '" role="img" aria-label="' + esc(o.label || "Column chart") + '">' + g + "</svg>";
    $$(".hit", el).forEach(function (r) {
      r.addEventListener("mousemove", function (e) { var i = +r.getAttribute("data-i"); showTip("<b>" + esc(o.fmtX ? o.fmtX(labels[i]) : labels[i]) + "</b>" + series.map(function (s) { return '<div><span><i style="background:' + s.color + '"></i>' + esc(s.name) + "</span><b>" + (o.fmtV ? o.fmtV(s.values[i]) : n(s.values[i])) + "</b></div>"; }).join(""), e.clientX, e.clientY); });
      r.addEventListener("mouseleave", hideTip);
    });
  }

  // Horizontal bars as HTML (readable labels, value at the end)
  function hbars(rows, o) {
    o = o || {};
    if (!rows.length) return '<div class="empty">No data in this period yet.</div>';
    var max = Math.max.apply(null, rows.map(function (r) { return r.n; }).concat([1]));
    var total = o.total || rows.reduce(function (s, r) { return s + r.n; }, 0);
    return '<div class="hbars">' + rows.map(function (r, i) {
      return '<div class="hbar" title="' + esc(r.k) + ": " + n(r.n) + '"><span class="hbar__k">' + esc(r.k || "(none)") + '</span><span class="hbar__track"><span class="hbar__fill" style="display:block;width:' + Math.max(1, (r.n / (r.max || max)) * 100) + "%;background:" + (o.colors ? o.colors[i] : o.color || C.s1) + '"></span></span><span class="hbar__v">' + (o.fmt ? o.fmt(r.n) : n(r.n)) + (o.share ? "<small>" + pct(r.n, total) + "%</small>" : "") + "</span></div>";
    }).join("") + "</div>";
  }

  function funnel(steps) {
    var top = steps[0][1] || 1;
    return '<div class="funnel">' + steps.map(function (s, i) {
      var p = pct(s[1], top), prev = i ? steps[i - 1][1] : 0;
      return '<div class="funnel__row"><div class="funnel__top"><span>' + esc(s[0]) + "</span><b>" + n(s[1]) + (i ? ' <span class="muted">· ' + pct(s[1], prev) + "% of previous</span>" : "") + '</b></div><div class="funnel__bar" style="width:' + Math.max(4, p) + "%;background:" + C.seq[i] + (i === 3 ? ";color:#0e1a3a" : "") + '">' + p + "%</div></div>";
    }).join("") + "</div>";
  }

  function ring(score) {
    var r = 38, c = 2 * Math.PI * r, col = score >= 70 ? C.hot : score >= 40 ? C.warm : C.cold;
    return '<svg class="ring" viewBox="0 0 92 92"><circle cx="46" cy="46" r="' + r + '" fill="none" stroke="#eef0f4" stroke-width="9"/><circle cx="46" cy="46" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + (c * score) / 100 + " " + c + '" transform="rotate(-90 46 46)"/><text x="46" y="52" text-anchor="middle" font-size="20" font-weight="800" fill="#191919">' + score + "%</text></svg>";
  }

  function kpi(label, val, cur, prev, o) {
    o = o || {};
    var d = "";
    if (prev != null) {
      if (!prev && !cur) d = '<span class="delta flat">No change</span>';
      else if (!prev) d = '<span class="delta flat">New this period</span>';
      else {
        var ch = Math.round(((cur - prev) / prev) * 100), good = o.lowerIsBetter ? ch < 0 : ch > 0;
        d = '<span class="delta ' + (ch === 0 ? "flat" : good ? "up" : "down") + '">' + (ch > 0 ? "▲ " : ch < 0 ? "▼ " : "") + Math.abs(ch) + "% vs previous " + state.days + (state.days === 1 ? " day" : " days") + "</span>";
      }
    }
    return '<div class="card kpi"><span class="kpi__label">' + esc(label) + (o.info ? ' <span class="info" title="' + esc(o.info) + '">i</span>' : "") + '</span><span class="kpi__val num">' + val + "</span>" + d + "</div>";
  }
  function card(title, sub, body, tools) { return '<section class="card"><div class="card__head"><div><h2>' + esc(title) + "</h2>" + (sub ? "<p>" + esc(sub) + "</p>" : "") + "</div>" + (tools ? '<div class="card__tools">' + tools + "</div>" : "") + "</div>" + body + "</section>"; }
  function exportBtn(type, label) { return '<a class="btn btn--ghost btn--sm" href="/api/admin/export?type=' + type + "&days=" + state.days + '">⤓ ' + esc(label || "Export CSV") + "</a>"; }

  /* ---------------- views ---------------- */
  var view = $("#view");
  var render = {};

  render.overview = function () {
    return api("overview").then(function (d) {
      var k = d.kpi, p = d.prev, totalTier = d.tiers.reduce(function (s, t) { return s + t.n; }, 0) || 1;
      var tierCol = { Hot: C.hot, Warm: C.warm, Cold: C.cold };
      view.innerHTML =
        '<div class="grid g-kpi">' +
          kpi("Visitors", n(k.visitors), k.visitors, p.visitors) +
          kpi("Returning visitors", n(k.returning), k.returning, p.returning, { info: "Visitors who came back on another day or in another session." }) +
          kpi("Avg. time per visit", dur(k.avg_time_s), k.avg_time_s, p.avg_time_s, { info: "Engaged time: only counted while the page is open in front and the visitor is scrolling, clicking or typing." }) +
          kpi("Bounce rate", k.bounce_rate + "<small>%</small>", k.bounce_rate, p.bounce_rate, { lowerIsBetter: true, info: "Visits that saw one page for less than 10 seconds." }) +
          kpi("Enquiry forms", n(k.leads), k.leads, p.leads) +
          kpi("Visitor → enquiry", k.conversion + "<small>%</small>", k.conversion, p.conversion) +
          kpi("Hot prospects", n(k.hot), k.hot, p.hot, { info: "Visitors with an admission-interest score of 70% or more." }) +
          kpi("Book orders", n(k.orders) + ' <small>' + rupee(k.revenue) + "</small>", k.orders, p.orders) +
        "</div>" +
        (d.live.length ? '<div style="margin-top:16px">' + card("On the site right now", "Active in the last 5 minutes", '<div class="tbl-wrap"><table><thead><tr><th>Visitor</th><th>Page</th><th>Device</th><th>Last activity</th></tr></thead><tbody>' + d.live.map(function (l) { return '<tr class="click" data-vid="' + esc(l.id) + '"><td class="who">' + who(l) + "</td><td>" + esc(l.path) + "</td><td>" + esc(l.device || "") + "</td><td>" + ago(l.ts) + "</td></tr>"; }).join("") + "</tbody></table></div>") + "</div>" : "") +
        '<div class="grid g-21" style="margin-top:16px">' +
          card("Daily visitors", "Unique visitors per day", '<div class="chart" id="c-visitors"></div>') +
          card("Admission interest", "Visitors grouped by interest score", '<div class="segbar">' + d.tiers.map(function (t) { return t.n ? '<span style="flex:' + t.n + ";background:" + tierCol[t.k] + '" title="' + t.k + ": " + t.n + '"></span>' : ""; }).join("") + '</div><div class="tierlegend">' +
            d.tiers.map(function (t) { return "<div>" + badge(t.k) + "<b class=\"num\">" + n(t.n) + "</b><small>" + pct(t.n, totalTier) + "% · " + (t.k === "Hot" ? "70–100%" : t.k === "Warm" ? "40–69%" : "below 40%") + "</small></div>"; }).join("") + '</div><p class="muted" style="font-size:.78rem;margin-top:12px">Score comes from time spent, pages and course pages viewed, return visits, WhatsApp/call clicks, forms and orders. <a href="#visitors">See how it is calculated</a></p>') +
        "</div>" +
        '<div class="grid g-2" style="margin-top:16px">' +
          card("Enquiries and book orders per day", "", '<div class="chart" id="c-conv"></div>') +
          card("Admission funnel", "From visit to enquiry", funnel(d.funnel)) +
        "</div>" +
        '<div style="margin-top:16px">' + card("Hot prospects to contact", "Highest interest first. Click a row to see their full journey.", hotTable(d.hotList), '<a class="btn btn--ghost btn--sm" href="#visitors">All visitors →</a>') + "</div>" +
        '<div class="grid g-3" style="margin-top:16px">' +
          card("Course interest", "Visitors who opened each course page", hbars(d.courseViews, { color: C.s1 })) +
          card("Where visitors come from", "First source of each visit", hbars(d.sources, { color: C.s1, share: true })) +
          card("Devices", "", hbars(d.devices, { color: C.s1, share: true })) +
        "</div>" +
        '<div class="grid g-2" style="margin-top:16px">' +
          card("Busiest hours", "Page views by hour of day (IST)", '<div class="chart" id="c-hours"></div>') +
          card("Courses asked about in forms", "", hbars(d.leadCourses, { color: C.s2 })) +
        "</div>";
      var fmt = state.days === 1 ? null : short;
      lineChart($("#c-visitors"), d.daily.labels, [{ name: "Visitors", color: C.s1, values: d.daily.visitors }], { area: true, fmtX: fmt, label: "Daily visitors" });
      columnChart($("#c-conv"), d.daily.labels, [{ name: "Enquiries", color: C.s1, values: d.daily.leads }, { name: "Book orders", color: C.s2, values: d.daily.orders }], { fmtX: fmt, label: "Enquiries and orders per day" });
      columnChart($("#c-hours"), d.hours.map(function (_, i) { return i; }), [{ name: "Page views", color: C.s1, values: d.hours }], { fmtX: function (h) { return (h % 12 || 12) + (h < 12 ? "am" : "pm"); }, label: "Page views by hour", height: 200 });
      bindRows();
    });
  };
  function hotTable(rows) {
    if (!rows.length) return '<div class="empty">No hot prospects in this period yet.</div>';
    return '<div class="tbl-wrap"><table><thead><tr><th>Visitor</th><th>Interest</th><th>Courses viewed</th><th class="r">Time on site</th><th class="r">Visits</th><th>Status</th><th>Suggested action</th><th>Last seen</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr class="click" data-vid="' + esc(r.id) + '"><td class="who">' + who(r) + "</td><td>" + scoreBar(r.score) + "</td><td>" + (r.courses.map(function (c) { return '<span class="pill">' + esc(c) + "</span>"; }).join("") || '<span class="muted">–</span>') + '</td><td class="r num">' + dur(r.active_s) + '</td><td class="r num">' + r.sessions + "</td><td>" + (r.ordered ? '<span class="pill">Ordered</span>' : "") + (r.lead ? '<span class="pill">Enquired</span>' : r.ordered ? "" : '<span class="muted">Not contacted</span>') + "</td><td>" + esc(r.action) + "</td><td>" + ago(r.last_ts) + "</td></tr>"; }).join("") + "</tbody></table></div>";
  }

  render.visitors = function () {
    var f = state.vf || (state.vf = { q: "", tier: "", known: false });
    var qs = "visitors?q=" + encodeURIComponent(f.q) + "&tier=" + f.tier + "&known=" + (f.known ? 1 : 0);
    return api(qs).then(function (d) {
      var rules = (state.meta && state.meta.scoreRules) || [];
      view.innerHTML =
        card("All visitors", n(d.total) + " visitors in this period" + (d.total > 500 ? " (showing top 500 by interest)" : ""),
          '<div class="filters"><input type="search" id="vq" placeholder="Search name, email, phone" value="' + esc(f.q) + '">' +
          '<div class="seg" id="vtier">' + ["", "Hot", "Warm", "Cold"].map(function (t) { return '<button data-t="' + t + '" class="' + (f.tier === t ? "is-on" : "") + '">' + (t || "All") + "</button>"; }).join("") + "</div>" +
          '<label><input type="checkbox" id="vknown"' + (f.known ? " checked" : "") + "> Only identified (filled a form or ordered)</label></div>" +
          (d.rows.length ? '<div class="tbl-wrap"><table><thead><tr><th>Visitor</th><th>Admission interest</th><th>Tier</th><th class="r">Time on site</th><th class="r">Pages</th><th class="r">Visits</th><th>Courses viewed</th><th>Source</th><th>Device</th><th>Last seen</th></tr></thead><tbody>' +
            d.rows.map(function (r) { return '<tr class="click" data-vid="' + esc(r.id) + '"><td class="who">' + who(r) + "</td><td>" + scoreBar(r.score) + "</td><td>" + badge(r.tier) + '</td><td class="r num">' + dur(r.active_s) + '</td><td class="r num">' + r.pages + '</td><td class="r num">' + r.sessions + "</td><td>" + (r.courses.map(function (c) { return '<span class="pill">' + esc(c) + "</span>"; }).join("") || '<span class="muted">–</span>') + "</td><td>" + esc(r.source || "") + "</td><td>" + esc(r.device || "") + "</td><td>" + ago(r.last_ts) + "</td></tr>"; }).join("") + "</tbody></table></div>"
          : '<div class="empty">No visitors match these filters.</div>'),
          exportBtn("visitors")) +
        '<div style="margin-top:16px">' + card("How the admission-interest score works", "Points add up to a maximum of 100%. Hot = 70%+, Warm = 40–69%, Cold = below 40%.",
          hbars(rules.map(function (r) { return { k: r[0], n: r[1] }; }), { color: C.s1, fmt: function (v) { return "up to " + v + " pts"; } }) +
          '<p class="muted" style="font-size:.8rem;margin-top:12px">A visitor\'s name, email and phone appear only after they fill an enquiry form or place an order on this device. Before that they are shown as an anonymous visitor.</p>') + "</div>";
      var t; $("#vq").addEventListener("input", function (e) { clearTimeout(t); t = setTimeout(function () { f.q = e.target.value; render.visitors().then(function () { var i = $("#vq"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }); }, 350); });
      $("#vtier").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; f.tier = b.getAttribute("data-t"); render.visitors(); });
      $("#vknown").addEventListener("change", function (e) { f.known = e.target.checked; render.visitors(); });
      bindRows();
    });
  };

  render.leads = function () {
    return api("leads").then(function (d) {
      var by = {}; d.rows.forEach(function (r) { by[r.status] = (by[r.status] || 0) + 1; });
      var hot = d.rows.filter(function (r) { return r.tier === "Hot"; }).length;
      view.innerHTML =
        '<div class="grid g-kpi">' + kpi("Enquiries", n(d.rows.length)) + kpi("Hot enquiries", n(hot), null, null, { info: "Enquiries from visitors with 70%+ interest." }) +
          d.statuses.map(function (s) { return kpi(s.charAt(0).toUpperCase() + s.slice(1), n(by[s] || 0)); }).join("") + "</div>" +
        '<div style="margin-top:16px">' + card("Enquiry forms", "Change the status as your team follows up. Click a name to see the student's visits.",
          d.rows.length ? '<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Student</th><th>Course</th><th>Branch</th><th>Form</th><th>Interest</th><th class="r">Time on site</th><th>Status</th><th>Contact</th></tr></thead><tbody>' +
            d.rows.map(function (r) {
              var ph = (r.phone || "").replace(/\D/g, ""); if (ph.length === 10) ph = "91" + ph;
              return "<tr><td>" + dtt(r.ts) + '</td><td class="who"' + (r.visitor_id ? ' data-vid="' + esc(r.visitor_id) + '" style="cursor:pointer"' : "") + "><b>" + esc(r.name) + "</b><small>" + esc([r.phone, r.email].filter(Boolean).join(" · ")) + "</small>" + (r.message ? '<small style="display:block;margin-top:2px">“' + esc(r.message) + "”</small>" : "") + "</td><td>" + esc(r.course || "–") + "</td><td>" + esc(r.branch || "–") + "</td><td>" + esc(r.form || "") + "</td><td>" + scoreBar(r.score) + '</td><td class="r num">' + (r.active_s != null ? dur(r.active_s) : "–") + '</td><td><select class="inline" data-lead="' + esc(r.id) + '">' + d.statuses.map(function (s) { return "<option" + (s === r.status ? " selected" : "") + ">" + esc(s) + "</option>"; }).join("") + '</select></td><td class="actions"><a href="tel:' + esc(r.phone) + '">Call</a><a href="https://wa.me/' + esc(ph) + '" target="_blank" rel="noopener">WhatsApp</a></td></tr>';
            }).join("") + "</tbody></table></div>" : '<div class="empty">No enquiries in this period yet.</div>', exportBtn("leads")) + "</div>";
      $$("[data-lead]").forEach(function (s) { s.addEventListener("change", function () { api("leads/" + s.getAttribute("data-lead"), { method: "PATCH", body: { status: s.value } }).then(function () { toast("Status updated"); }); }); });
      bindRows();
    });
  };

  render.store = function () {
    return api("store").then(function (d) {
      var t = d.totals, pp = d.perProduct.slice().sort(function (a, b) { return b.orders - a.orders || b.viewers - a.viewers; });
      view.innerHTML =
        '<div class="grid g-kpi">' + kpi("Product views", n(t.views)) + kpi("People who viewed", n(t.viewers)) + kpi("Started an order", n(t.starts), null, null, { info: "Opened the order form for a product." }) + kpi("Orders", n(t.orders)) + kpi("Order value", rupee(t.revenue)) + kpi("View → order", pct(t.orders, t.viewers) + "<small>%</small>") + "</div>" +
        '<div class="grid g-2" style="margin-top:16px">' +
          card("Orders per product", "Excludes cancelled orders", hbars(pp.filter(function (p) { return p.orders; }).map(function (p) { return { k: p.title, n: p.orders }; }), { color: C.s2 })) +
          card("Orders per day", "", '<div class="chart" id="c-orders"></div>') +
        "</div>" +
        '<div style="margin-top:16px">' + card("Product performance", "Views, order attempts and orders for each book and notes item",
          pp.length ? '<div class="tbl-wrap"><table><thead><tr><th>Product</th><th>Type</th><th class="r">Views</th><th class="r">Viewers</th><th class="r">Started order</th><th class="r">Didn\'t finish</th><th class="r">Orders</th><th class="r">Qty</th><th class="r">Value</th><th>View → order</th></tr></thead><tbody>' +
            pp.map(function (p) { return "<tr><td><b>" + esc(p.title) + "</b>" + (p.active ? "" : ' <span class="pill">Hidden</span>') + '<br><small class="muted">' + esc(p.course || "") + "</small></td><td>" + (p.type === "notes" ? "Notes" : "Book") + '</td><td class="r num">' + n(p.views) + '</td><td class="r num">' + n(p.viewers) + '</td><td class="r num">' + n(p.order_starts) + '</td><td class="r num">' + n(p.abandoned) + '</td><td class="r num"><b>' + n(p.orders) + '</b></td><td class="r num">' + n(p.qty) + '</td><td class="r num">' + rupee(p.revenue) + "</td><td>" + scoreBar(Math.min(100, Math.round(p.conversion))) + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<div class="empty">No products yet. Add books and notes in the “Books & notes” tab.</div>') + "</div>" +
        '<div style="margin-top:16px">' + card("Who viewed which book", "Each row is one visitor and one product. Students who started but didn't order are worth a call.",
          d.interest.length ? '<div class="tbl-wrap" style="max-height:440px"><table><thead><tr><th>Visitor</th><th>Product</th><th class="r">Views</th><th>Tried to order</th><th>Ordered</th><th>Last viewed</th></tr></thead><tbody>' +
            d.interest.map(function (r) { return '<tr class="click" data-vid="' + esc(r.visitor_id) + '"><td class="who">' + who(r) + "</td><td>" + esc(r.product) + '</td><td class="r num">' + r.views + "</td><td>" + (r.started ? "Yes" : '<span class="muted">No</span>') + "</td><td>" + (r.ordered ? "<b>Yes</b>" : r.started ? '<span class="badge t-Hot">Abandoned</span>' : '<span class="muted">No</span>') + "</td><td>" + ago(r.last) + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<div class="empty">No product views in this period yet.</div>') + "</div>" +
        '<div style="margin-top:16px">' + card("Orders", "Update status as you confirm, receive payment and dispatch.",
          d.orders.length ? '<div class="tbl-wrap" style="max-height:520px"><table><thead><tr><th>Order</th><th>Date</th><th>Product</th><th class="r">Qty</th><th class="r">Amount</th><th>Customer</th><th>Address</th><th>Status</th></tr></thead><tbody>' +
            d.orders.map(function (o) { return "<tr><td><b>" + esc(o.id) + "</b></td><td>" + dtt(o.ts) + "</td><td>" + esc(o.product_title) + '</td><td class="r num">' + o.qty + '</td><td class="r num">' + rupee(o.amount) + '</td><td class="who"' + (o.visitor_id ? ' data-vid="' + esc(o.visitor_id) + '" style="cursor:pointer"' : "") + "><b>" + esc(o.name) + "</b><small>" + esc([o.phone, o.email].filter(Boolean).join(" · ")) + "</small></td><td><small>" + esc([o.address, o.city, o.pin].filter(Boolean).join(", ") || "Soft copy") + '</small></td><td><select class="inline" data-order="' + esc(o.id) + '">' + d.statuses.map(function (s) { return "<option" + (s === o.status ? " selected" : "") + ">" + s + "</option>"; }).join("") + "</select></td></tr>"; }).join("") + "</tbody></table></div>" : '<div class="empty">No orders in this period yet.</div>', exportBtn("orders")) + "</div>";
      columnChart($("#c-orders"), d.daily.labels, [{ name: "Orders", color: C.s2, values: d.daily.orders }], { fmtX: state.days === 1 ? null : short, label: "Orders per day" });
      $$("[data-order]").forEach(function (s) { s.addEventListener("change", function () { api("orders/" + s.getAttribute("data-order"), { method: "PATCH", body: { status: s.value } }).then(function () { toast("Order updated"); }); }); });
      bindRows();
    });
  };

  render.products = function () {
    return api("products").then(function (list) {
      var edit = state.editing ? list.filter(function (p) { return p.id === state.editing; })[0] : null;
      var p = edit || { type: "book", active: 1 };
      view.innerHTML = '<div class="grid g-12">' +
        card(edit ? "Edit product" : "Add a book or notes", "Shows on the website's Books & Notes page.",
          '<form class="pform" id="pform">' +
          '<label>Title<input name="title" required maxlength="140" value="' + esc(p.title || "") + '"></label>' +
          '<div class="row"><label>Type<select name="type"><option value="book"' + (p.type === "book" ? " selected" : "") + '>Printed book</option><option value="notes"' + (p.type === "notes" ? " selected" : "") + '>Notes</option></select></label>' +
          '<label>Course<input name="course" list="courses" placeholder="e.g. CA Foundation" value="' + esc(p.course || "") + '"></label></div>' +
          '<datalist id="courses"><option>CA Foundation</option><option>CA Intermediate</option><option>CS Executive</option><option>CMA Foundation</option><option>CMA Intermediate</option><option>CMA Final</option><option>11th & 12th Commerce</option></datalist>' +
          '<div class="row"><label>Price (₹)<input name="price" type="number" min="0" value="' + (p.price != null ? p.price : "") + '"></label><label>MRP (₹, optional)<input name="mrp" type="number" min="0" value="' + (p.mrp || "") + '"></label><label>Format<input name="format" placeholder="e.g. PDF, Hard copy" value="' + esc(p.format || "") + '"></label></div>' +
          '<label>Description<textarea name="description" rows="4" maxlength="1500">' + esc(p.description || "") + "</textarea></label>" +
          '<label>Cover image (JPG, PNG or WebP, up to 3 MB)<input name="image" type="file" accept="image/png,image/jpeg,image/webp"></label>' +
          (p.image ? '<img src="' + esc(p.image) + '" alt="" style="max-width:140px;border-radius:8px">' : "") +
          '<label class="check"><input type="checkbox" name="active"' + (p.active ? " checked" : "") + "> Show on website</label>" +
          '<div style="display:flex;gap:8px"><button class="btn btn--primary" type="submit">' + (edit ? "Save changes" : "Add product") + "</button>" + (edit ? '<button class="btn btn--ghost" type="button" id="pcancel">Cancel</button>' : "") + "</div></form>") +
        card("All books & notes", list.length + " products",
          list.length ? '<div class="tbl-wrap"><table><thead><tr><th></th><th>Title</th><th>Course</th><th class="r">Price</th><th>On site</th><th></th></tr></thead><tbody>' +
            list.map(function (x) { return "<tr><td>" + (x.image ? '<img class="thumb" src="' + esc(x.image) + '" alt="">' : '<span class="thumb">' + (x.type === "notes" ? "Notes" : "Book") + "</span>") + "</td><td><b>" + esc(x.title) + '</b><br><small class="muted">' + (x.type === "notes" ? "Notes" : "Book") + (x.format ? " · " + esc(x.format) : "") + "</small></td><td>" + esc(x.course || "") + '</td><td class="r num">' + (x.price ? rupee(x.price) : "Free") + "</td><td>" + (x.active ? "Visible" : '<span class="muted">Hidden</span>') + '</td><td style="white-space:nowrap"><button class="btn btn--ghost btn--sm" data-edit="' + esc(x.id) + '">Edit</button> <button class="btn btn--danger btn--sm" data-del="' + esc(x.id) + '">Delete</button></td></tr>'; }).join("") + "</tbody></table></div>" : '<div class="empty">No products yet.</div>') +
        "</div>";
      var form = $("#pform");
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var f = form.elements, file = f.image.files[0];
        var body = { title: f.title.value, type: f.type.value, course: f.course.value, price: f.price.value, mrp: f.mrp.value, format: f.format.value, description: f.description.value, active: f.active.checked };
        var go = function () {
          api(edit ? "products/" + edit.id : "products", { method: edit ? "PUT" : "POST", body: body }).then(function () { toast(edit ? "Saved" : "Product added"); state.editing = null; render.products(); }).catch(function (err) { toast(err.message); });
        };
        if (file) { if (file.size > 3 * 1024 * 1024) return toast("Image must be under 3 MB"); var rd = new FileReader(); rd.onload = function () { body.imageData = rd.result; go(); }; rd.readAsDataURL(file); }
        else go();
      });
      if ($("#pcancel")) $("#pcancel").addEventListener("click", function () { state.editing = null; render.products(); });
      $$("[data-edit]").forEach(function (b) { b.addEventListener("click", function () { state.editing = b.getAttribute("data-edit"); render.products(); window.scrollTo(0, 0); }); });
      $$("[data-del]").forEach(function (b) { b.addEventListener("click", function () { if (!confirm("Delete this product? Its past orders stay in the Orders list.")) return; api("products/" + b.getAttribute("data-del"), { method: "DELETE" }).then(function () { toast("Deleted"); render.products(); }); }); });
    });
  };

  render.traffic = function () {
    return api("pages").then(function (d) {
      var clickNames = { whatsapp: "WhatsApp", call: "Phone call", email: "Email", youtube: "YouTube", instagram: "Instagram", maps: "Google Maps", google_reviews: "Google reviews", enquire_button: "Enquire / demo buttons" };
      view.innerHTML =
        card("Pages", "How people use each page", d.pages.length ? '<div class="tbl-wrap"><table><thead><tr><th>Page</th><th class="r">Views</th><th class="r">Visitors</th><th class="r">Avg. time</th><th>Avg. scroll depth</th></tr></thead><tbody>' +
          d.pages.map(function (p) { return '<tr><td><a href="' + esc(p.path) + '" target="_blank" rel="noopener">' + esc(p.path) + '</a></td><td class="r num">' + n(p.views) + '</td><td class="r num">' + n(p.visitors) + '</td><td class="r num">' + dur(p.avg_time_s) + "</td><td>" + scoreBar(p.avg_scroll).replace(/background:[^"]+/, "background:" + C.s1) + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<div class="empty">No page views in this period yet.</div>') +
        '<div class="grid g-3" style="margin-top:16px">' +
          card("Traffic sources", "Visits by source", hbars(d.sources.map(function (s) { return { k: s.k, n: s.sessions }; }), { color: C.s1, share: true })) +
          card("Landing pages", "First page of each visit", hbars(d.landing, { color: C.s1 })) +
          card("Contact & social clicks", "", hbars(d.clicks.map(function (c) { return { k: clickNames[c.k] || c.k, n: c.n }; }), { color: C.s3 })) +
        "</div>" +
        '<div class="grid g-2" style="margin-top:16px">' +
          card("Campaigns (UTM links)", "Add ?utm_source=instagram&utm_campaign=ca-batch to links you share to track them here", d.campaigns.length ? '<div class="tbl-wrap"><table><thead><tr><th>Campaign</th><th>Source</th><th class="r">Visits</th></tr></thead><tbody>' + d.campaigns.map(function (c) { return "<tr><td>" + esc(c.k) + "</td><td>" + esc(c.src) + '</td><td class="r num">' + n(c.n) + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<div class="empty">No campaign links used in this period.</div>') +
          card("Browsers", "", hbars(d.browsers, { color: C.s1, share: true })) +
        "</div>";
    });
  };

  /* ---------------- visitor drawer ---------------- */
  var drawer = $("#drawer");
  function bindRows() { $$("[data-vid]", view).forEach(function (r) { r.addEventListener("click", function (e) { if (e.target.closest("a,select,button")) return; openVisitor(r.getAttribute("data-vid")); }); }); }
  var EV = { pageview: "Opened page", click: "Clicked", form_start: "Started filling a form", popup_open: "Saw the enquiry popup", product_view: "Viewed product", order_start: "Opened order form", lead: "Submitted enquiry", order: "Placed order" };
  var CLICK = { whatsapp: "WhatsApp", call: "Call", email: "Email", youtube: "YouTube", instagram: "Instagram", maps: "Google Maps", google_reviews: "Google reviews", enquire_button: "Enquire button" };
  function openVisitor(id) {
    drawer.classList.add("show"); drawer.setAttribute("aria-hidden", "false");
    $("#drawer-body").innerHTML = '<div class="empty">Loading…</div>';
    api("visitor/" + encodeURIComponent(id)).then(function (d) {
      var v = d.visitor, a = d.agg, nm = v.name || v.email || v.phone;
      $("#drawer-body").innerHTML =
        '<div class="profile"><div class="profile__av">' + esc(nm ? nm.trim().charAt(0).toUpperCase() : "?") + '</div><div><h2 id="drawer-title">' + esc(nm || "Anonymous visitor") + '</h2><p class="muted">' + esc([v.email, v.phone].filter(Boolean).join(" · ") || "#" + v.id.slice(0, 8) + " · not identified yet") + "</p></div></div>" +
        '<div class="stack">' +
        '<section class="card"><div class="big-score">' + ring(d.score) + "<div>" + badge(d.tier) + '<h3 style="margin:6px 0 2px">Admission interest: ' + d.score + '%</h3><p class="muted">Suggested: <b>' + esc(d.action) + "</b></p>" +
          (v.phone ? '<p style="margin-top:8px"><a class="btn btn--dark btn--sm" href="tel:' + esc(v.phone) + '">Call</a> <a class="btn btn--ghost btn--sm" target="_blank" rel="noopener" href="https://wa.me/' + esc((v.phone.replace(/\D/g, "").length === 10 ? "91" : "") + v.phone.replace(/\D/g, "")) + '">WhatsApp</a></p>' : "") + "</div></div></section>" +
        '<div class="kv"><div><small>Time on site</small><b>' + dur((a.active_ms || 0) / 1000) + "</b></div><div><small>Visits</small><b>" + (a.sessions || 0) + "</b></div><div><small>Pages viewed</small><b>" + (a.pages || 0) + "</b></div><div><small>First seen</small><b>" + dt(v.first_seen) + "</b></div><div><small>Came from</small><b>" + esc(v.first_source || "–") + "</b></div><div><small>Device</small><b>" + esc([v.device, v.model].filter(Boolean).join(" · ")) + "</b></div><div><small>System & browser</small><b>" + esc([v.os, v.browser].filter(Boolean).join(" · ")) + "</b></div><div><small>Screen</small><b>" + esc(v.screen ? v.screen.replace("x", " × ") : "–") + "</b></div><div><small>Language</small><b>" + esc(v.lang || "–") + "</b></div></div>" +
        card("Why this score", "", hbars(d.breakdown.map(function (b) { return { k: b.label, n: b.pts, max: b.max }; }), { color: C.s1, fmt: function (x) { return x + " pts"; } })) +
        card("Pages they spent time on", "", d.pages.length ? hbars(d.pages.map(function (p) { return { k: p.path, n: Math.round(p.active_ms / 1000) }; }), { color: C.s1, fmt: dur }) : '<div class="empty">No pages.</div>') +
        (d.leads.length ? card("Enquiries", "", d.leads.map(function (l) { return "<p><b>" + esc(l.course || "General") + "</b> · " + esc(l.branch || "") + ' <span class="muted">' + dtt(l.ts) + " · " + esc(l.status) + "</span></p>" + (l.message ? '<p class="muted">“' + esc(l.message) + "”</p>" : ""); }).join("")) : "") +
        (d.orders.length ? card("Orders", "", d.orders.map(function (o) { return "<p><b>" + esc(o.product_title) + "</b> × " + o.qty + " · " + rupee(o.amount) + ' <span class="muted">' + dtt(o.ts) + " · " + esc(o.status) + "</span></p>"; }).join("")) : "") +
        card("Journey", "Most recent first", '<ul class="timeline">' + d.timeline.map(function (t) {
          var txt = EV[t.type] || t.type;
          if (t.type === "click") txt += " " + (CLICK[t.target] || t.target || "");
          if (t.product) txt += ": " + t.product;
          else if (t.type === "pageview") txt += " " + t.path;
          return '<li><time>' + dtt(t.ts) + '</time><span class="ev-' + t.type + '">' + esc(txt) + "</span></li>";
        }).join("") + "</ul>") +
        "</div>";
    }).catch(function () { $("#drawer-body").innerHTML = '<div class="empty">Couldn\'t load this visitor.</div>'; });
  }
  function closeDrawer() { drawer.classList.remove("show"); drawer.setAttribute("aria-hidden", "true"); }
  drawer.addEventListener("click", function (e) { if (e.target === drawer || e.target.closest(".drawer__close")) closeDrawer(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawer(); });

  /* ---------------- shell ---------------- */
  function go(quiet) {
    var v = (location.hash || "#overview").slice(1);
    if (!render[v]) v = "overview";
    state.view = v;
    $$(".side__nav a").forEach(function (a) { a.classList.toggle("is-on", a.getAttribute("data-view") === v); });
    $("#view-title").textContent = VIEWS[v][0]; $("#view-sub").textContent = VIEWS[v][1];
    $("#range").style.visibility = v === "products" ? "hidden" : "visible";
    document.title = VIEWS[v][0] + " · HGPA Admin";
    if (!quiet) view.style.opacity = ".5";
    api("overview?days=1").then(function (d) { $("#live-n").textContent = d.live.length; $("#live-pill").title = d.live.length ? "Active in the last 5 minutes: " + d.live.map(function (l) { return (l.name || l.email || "Anonymous") + " on " + l.path; }).join(", ") : "No one active in the last 5 minutes"; }).catch(function () {});
    render[v]().catch(function (e) { if (e.message !== "auth") view.innerHTML = '<div class="card empty">Couldn\'t load data: ' + esc(e.message) + "</div>"; }).then(function () { view.style.opacity = ""; });
  }
  function showLogin() { $("#app").hidden = true; $("#login").hidden = false; setTimeout(function () { $("#pw").focus(); }, 50); }
  function start() {
    api("me").then(function (m) {
      state.meta = m; $("#login").hidden = true; $("#app").hidden = false;
      go();
    }).catch(function () {});
  }
  $("#login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: $("#pw").value }) })
      .then(function (r) { return r.json(); }).then(function (j) { if (j.ok) { $("#pw").value = ""; $("#login-err").textContent = ""; start(); } else $("#login-err").textContent = j.error || "Sign-in failed"; });
  });
  $("#logout").addEventListener("click", function () { fetch("/api/admin/logout", { method: "POST" }).then(showLogin); });
  $("#range").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; state.days = +b.getAttribute("data-days"); $$("#range button").forEach(function (x) { x.classList.toggle("is-on", x === b); }); go(); });
  $("#refresh").addEventListener("click", go);
  // keep the numbers live: refresh every 30 s while this tab is open (not on the product editor)
  setInterval(function () { if (document.visibilityState === "visible" && !$("#app").hidden && state.view !== "products" && !drawer.classList.contains("show") && !(document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))) go(true); }, 30000);
  window.addEventListener("hashchange", go);
  var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { if (state.view === "overview" || state.view === "store") go(); }, 300); });
  start();
})();
