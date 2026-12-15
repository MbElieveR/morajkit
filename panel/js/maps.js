/* FLUX Maps — "Haritalar" sekmesi (yalnız After Effects).
 * Çevrimdışı: Natural Earth (public domain) verisi js/maps-data/*.js içinde gömülü; harici harita servisi / API anahtarı yok.
 * Arama (Türkçe + İngilizce, aksan duyarsız, ön ek), enlem-boylam girişi, haritaya tıklayarak konum ekleme,
 * 5 sahne (küre yakınlaşma, ülke vurgusu, pin + radar, rota, kamera uçuşu) ve 5 stil.
 * Önizleme canvas'ı js/maps-lib.js (FMAP) ile çizilir: AE tarafı (jsx/maps.jsx) aynı kodu çalıştırır.
 * main.js render() içinden çağrılır: window.FluxMaps.render(t). Node testleri için DOM'suz yüklenebilir (payload, search).
 */
(function (root) {
  "use strict";
  const FM = root.FMAP;
  const doc = root.document;
  const $ = (s, r) => (r || doc).querySelector(s);
  const $$ = (s, r) => Array.from((r || doc).querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------------- Veri (tembel çözülür) ----------------
  const D = { C: null, byIso: {}, P: null, land: null, idx: null };
  function data() {
    if (D.C) return D;
    D.C = (root.FLUX_MAP_C || []).map((r) => ({ iso: r[0], en: r[1], tr: r[2], nm: r[3], alt: r[4], lx: r[5], ly: r[6], bb: r[7], pop: r[8], r50: r[9], r110: r[10] || null }));
    D.C.forEach((c) => { D.byIso[c.iso] = c; });
    D.P = String(root.FLUX_MAP_P || "").split("\n").filter(Boolean).map((l) => {
      const a = l.split("|");
      return { n: a[0], tr: a[1] || a[0], en: a[2] || a[0], iso: a[3], adm: a[4], pop: +a[5] || 0, lat: +a[6], lon: +a[7], cap: a[8] === "1" };
    });
    D.land = root.FLUX_MAP_LAND || [];
    return D;
  }
  function rings(c, lod) {
    const k = lod === "110" && c.r110 ? "_d110" : "_d50";
    if (!c[k]) c[k] = (lod === "110" && c.r110 ? c.r110 : c.r50).map((s) => FM.dec(s, 100));
    return c[k];
  }
  const cname = (c, lang) => (lang === "en" ? c.en : c.tr);

  // ---------------- Arama ----------------
  function index() {
    if (D.idx) return D.idx;
    const d = data(), I = [];
    d.C.forEach((c) => {
      const names = [c.tr, c.en, c.nm].concat(String(c.alt || "").split("|")).filter(Boolean).map(FM.norm);
      I.push({ k: "country", c, nn: names, pop: c.pop || 0 });
    });
    d.P.forEach((p) => { I.push({ k: "city", p, nn: [p.n, p.tr, p.en].map(FM.norm), pop: p.pop }); });
    D.idx = I;
    return I;
  }
  // q -> [{ k, n(tr/en), lon, lat, iso, bb?, sub }] (en iyi 8)
  function search(q, lang) {
    q = String(q || "").trim();
    if (!q) return [];
    const ll = FM.parseLL(q);
    if (ll) return [ptLoc(ll[0], ll[1], lang, "street")];
    const nq = FM.norm(q);
    if (!nq) return [];
    const res = [];
    index().forEach((e) => {
      let s = 0;
      for (const n of e.nn) {
        if (!n) continue;
        if (n === nq) s = Math.max(s, 100);
        else if (n.indexOf(nq) === 0) s = Math.max(s, 80 - Math.min(20, (n.length - nq.length) * 0.5));
        else if ((" " + n).indexOf(" " + nq) >= 0) s = Math.max(s, 55);
      }
      if (!s) return;
      s += Math.log(1 + e.pop) / Math.LN10 * 2.2 + (e.k === "country" ? 14 : 0) + (e.p && e.p.cap ? 4 : 0);
      res.push([s, e]);
    });
    res.sort((a, b) => b[0] - a[0]);
    const out = [], seen = {};
    for (const r of res) {
      const L = toLoc(r[1], lang), key = L.k + ":" + L.n + ":" + Math.round(L.lat) + ":" + Math.round(L.lon);
      if (seen[key]) continue;
      seen[key] = 1; out.push(L);
      if (out.length >= 8) break;
    }
    return out;
  }
  function toLoc(e, lang) {
    const d = data();
    if (e.k === "country") {
      const c = e.c;
      return { k: "country", lvl: "country", tr: c.tr, en: c.en, n: cname(c, lang), lon: c.lx, lat: c.ly, iso: c.iso, bb: c.bb.slice(), sub: lang === "en" ? "Country" : "Ülke" };
    }
    const p = e.p, c = d.byIso[p.iso];
    return { k: "city", lvl: "city", tr: p.tr, en: p.en, n: lang === "en" ? p.en : p.tr, lon: p.lon, lat: p.lat, iso: p.iso, sub: [p.adm !== p.n ? p.adm : "", c ? cname(c, lang) : p.iso].filter(Boolean).join(", ") };
  }
  const fmtLL = (lon, lat) => `${Math.abs(lat).toFixed(3)}°${lat >= 0 ? "N" : "S"}, ${Math.abs(lon).toFixed(3)}°${lon >= 0 ? "E" : "W"}`;
  // lvl: "street" = yazılan koordinat (sokak ölçeği), "city" = haritaya tıklanan nokta (ülke ölçeği)
  function ptLoc(lon, lat, lang, lvl) {
    const n = fmtLL(lon, lat);
    return { k: "pt", lvl: lvl || "city", tr: n, en: n, n, lon, lat, iso: isoAt(lon, lat), sub: lang === "en" ? "Coordinates" : "Koordinat" };
  }
  // kıyıdaki noktalar sadeleştirilmiş sınırın dışında kalabilir: yakın şehrin ülkesi
  function isoAt(lon, lat) { let iso = countryAt(lon, lat); if (!iso) { const p = nearest(lon, lat, 60); iso = p ? p.iso : ""; } return iso; }
  // çevrimiçi arama sonucu (Photon / Nominatim, js/maps-street.js) -> konum. Şehir / il / ülke türleri ülke ölçeğinde kalır.
  const CITYV = /^(country|state|region|province|county|city|town|municipality|island|archipelago)$/;
  function placeLoc(r, lang) {
    const lvl = (r.k === "place" && CITYV.test(r.v)) || (r.k === "boundary" && r.v === "administrative") ? "city" : "street";
    const n = String(r.n || "").slice(0, 70), sub = [r.type, r.sub].filter(Boolean).join(" · ");
    return { k: "place", lvl, kind: FM.pinKind(r.k, r.v, r.ex, r.n), tr: n, en: n, n, lon: +r.lon, lat: +r.lat, iso: isoAt(+r.lon, +r.lat), sub, on: 1 };
  }
  // en yakın şehir (km sınırı) — haritaya tıklayınca
  function nearest(lon, lat, km) {
    let best = null, bd = km;
    for (const p of data().P) {
      if (Math.abs(p.lat - lat) > 6) continue;
      const d = FM.hav([lon, lat], [p.lon, p.lat]) - Math.log(1 + p.pop) * 1.5;
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  // nokta hangi ülkede (çokgen içi, 1:110m sonra 1:50m)
  function inRing(r, x, y) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; } return c; }
  function countryAt(lon, lat) {
    for (const c of data().C) {
      for (const r of rings(c, "50")) {
        const u = FM.unwrap(r), b = FM.bounds(u);
        for (const s of [-360, 0, 360]) { if (lon + s >= b[0] && lon + s <= b[2] && lat >= b[1] && lat <= b[3] && inRing(u, lon + s, lat)) return c.iso; }
      }
    }
    return "";
  }
  function countryLoc(L, lang) {
    if (L.k === "country") return Object.assign({}, L, { n: lang === "en" ? L.en : L.tr });
    const c = data().byIso[L.iso];
    if (!c) return null;
    return { k: "country", tr: c.tr, en: c.en, n: cname(c, lang), lon: c.lx, lat: c.ly, iso: c.iso, bb: c.bb.slice() };
  }

  // ---------------- AE yükü (aynı veri önizlemeyi de çizer) ----------------
  // st: { scene, locs, style, dur, unit, grid, labels, dist }  ->  Moraj.run'a giden P
  const MAXPTS = 26000;
  function payload(st, lang) {
    const id = st.scene;
    let locs = (st.locs || []).map((L) => ({ k: L.k, n: lang === "en" ? L.en : L.tr, lon: +L.lon, lat: +L.lat, iso: L.iso || "", bb: L.bb || null }));
    let hiIso = "";
    if ((id === "country" || id === "globe") && locs.length) {
      if (id === "country") { const c = countryLoc(st.locs[0], lang); if (c) locs = [{ k: "country", n: c.n, lon: c.lon, lat: c.lat, iso: c.iso, bb: c.bb }]; else locs = [locs[0]]; }
      else locs = [locs[0]];
      hiIso = locs[0].iso;
    }
    const hc = data().byIso[hiIso];
    const P = { cat: "maps", id, locs: locs.map((L) => { const o = { k: L.k, n: L.n, lon: L.lon, lat: L.lat }; if (L.bb) o.bb = L.bb; return o; }),
      style: st.style === "custom" || FM.STY[st.style] ? st.style : "dark", dur: +st.dur || FM.SCN[id].A, unit: st.unit === "mi" ? "mi" : "km", grid: st.grid !== false, labels: st.labels !== false, dist: st.dist !== false, lang, hiIso, hiName: hc ? cname(hc, lang) : "" };
    if (P.style === "custom") P.cust = custOf(st);
    // Ülke Vurgusu + sokak ölçeğinde bir yer: ülke vurgulanır, yerin kendisine pin düşer
    const L0 = (st.locs || [])[0];
    if (id === "country" && L0 && L0.lvl === "street") P.place = { n: lang === "en" ? L0.en : L0.tr, lon: +L0.lon, lat: +L0.lat, kind: L0.kind || "gen" };
    if (!locs.length) return P;
    const nd = FM.need(P), lod = nd.lod;
    let tol = FM.tolDeg(nd.span), list = [], tot = 0, tries = 0;
    do {
      list = []; tot = 0;
      for (const c of data().C) {
        const cut = FM.cut(rings(c, lod), nd.bb, tol);
        if (!cut.length) continue;
        tot += FM.count(cut);
        list.push([c.iso, cname(c, lang), FM.band(c.iso), cut]);
      }
      if (tot > MAXPTS) tol *= 1.5;
    } while (tot > MAXPTS && ++tries < 6);
    P.geo = { lod, c: list.map((e) => [e[0], e[1], e[2], e[3].map((r) => FM.enc(r, 100))]) };
    if (id === "globe") {
      let tg = [];
      const c = data().byIso[hiIso];
      if (c) {
        // küre için hedef ülke: en fazla ~300 nokta
        const rs = rings(c, "50").filter((r) => FM.area(r) > 0.02);
        let t2 = 0.02;
        tg = rs.map((r) => FM.dp(r, t2, true));
        while (FM.count(tg) > 300 && t2 < 2) { t2 *= 1.5; tg = rs.map((r) => FM.dp(r, t2, true)).filter((r) => r.length >= 3); }
        tg.sort((a, b) => FM.area(b) - FM.area(a)); tg = tg.slice(0, 30);
      }
      P.globe = { land: D.land, tgt: tg.map((r) => FM.enc(r, 100)) };
    }
    return P;
  }
  // Özel renkler: { base, land, sea, line, route, ink, acc, pin, bg } (#RRGGBB); eksikler taban stilden
  function custOf(st) {
    const c = st.cust || {}, base = FM.STY[c.base] ? c.base : (FM.STY[st.style] ? st.style : "flux"), b = FM.STY[base], o = { base };
    FM.CUST.concat(["pin"]).forEach((k) => { o[k] = FM.hex(c[k]) || b[k]; });
    return o;
  }
  // yükten önizleme geometrisi (AE ile aynı: FMAP.screen)
  function geoOf(P) {
    const out = [];
    ((P.geo && P.geo.c) || []).forEach((e) => { out.push({ iso: e[0], n: e[1], b: e[2], ll: e[3].map((s) => FM.dec(s, 100)) }); });
    return out;
  }

  // ---------------- Durum ----------------
  const KEY = "flux.maps";
  // out: yalnız "clip" (v5.2: "Düzenlenebilir katmanlar" gizli; kod duruyor). sR: sokak ölçeğinde tek yer çevresindeki yarıçap (m)
  const DEF = { scene: "globe", style: "flux", unit: "km", grid: true, labels: true, dist: true, dur: 0, aspect: "16:9", locs: null, cust: null, out: "clip", clipDur: 0, sR: 1000, nbLine: true, nbRef: null, lid: 1 };
  let S = Object.assign({}, DEF);
  try { Object.assign(S, JSON.parse((root.localStorage && root.localStorage.getItem(KEY)) || "{}")); } catch (e) { }
  if (!S.cust || typeof S.cust !== "object") S.cust = null;
  if (!S.cust) S.cust = custOf({ style: FM.STY[S.style] ? S.style : "flux" });
  S.out = "clip";
  const save = () => { try { root.localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  const lang = () => { try { return JSON.parse(root.localStorage.getItem("moraj.v3") || "{}").lang === "en" ? "en" : "tr"; } catch (e) { return "tr"; } };
  function defLocs() {
    const L = lang();
    return ["İstanbul", "Ankara"].map((n) => search(n, L).filter((x) => x.k === "city")[0]).filter(Boolean);
  }
  const dur = () => +S.dur || FM.SCN[S.scene].A;
  const T = () => { const t = root.I18N && root.I18N[lang()]; return (t && t.maps) || (root.I18N && root.I18N.tr && root.I18N.tr.maps) || {}; };

  // ---------------- Çizim (canvas) ----------------
  const ASP = { "16:9": [16, 9], "9:16": [9, 16], "1:1": [1, 1] };
  // Sahne modeli: yük + görünüm + ekran halkaları (bir kez), her karede yalnız zamanlı parçalar
  function model(st, W, H, L) {
    // Sokak / Yer (OpenStreetMap): js/maps-street.js
    // m.o: çizim seçenekleri (ızgara / etiket / mesafe / birim) — önizlemede canlı S, klipte (js/prv-maps.js) anlık kopya; m.L: dil
    if (st.scene === "street") { const sty = FM.style(st.style === "custom" || FM.STY[st.style] ? st.style : "dark", st.style === "custom" ? custOf(st) : null); const ms = root.FluxStreet ? root.FluxStreet.model(st, W, H, L, sty) : { street: true, empty: true, P: { id: "street", locs: [] }, W, H, A: FM.SCN.street.A, sty, pal: FM.streetPal(sty), f: Math.min(W, H) / 1080 }; ms.o = st; ms.L = L; return ms; }
    // yerler sokak ölçeğindeyse (birbirine yakın sokak / adres / yer) ve OpenStreetMap verisi geldiyse: sokak altlığı üzerinde sahne
    if (streetWant(st)) { const ms = streetModel(st, W, H, L); if (ms) return ms; }
    return flatModel(st, W, H, L);
  }
  function flatModel(st, W, H, L) {
    const P = payload(st, L);
    const m = { P, W, H, id: st.scene, sty: FM.style(P.style, P.cust), A: +st.dur || FM.SCN[st.scene].A, o: st, L };
    if (!P.locs.length) return m;
    const v = FM.frame(P, W, H), f = Math.min(W, H) / 1080, fly = st.scene === "fly";
    m.v = v; m.f = f;
    const ext = fly ? Math.max(W, H) * 2.4 : 40 * f;
    m.land = geoOf(P).map((g) => ({ iso: g.iso, b: g.b, r: FM.screen(v, g.ll, { pad: ext, tol: 0.7 * Math.max(1, f), min: 4 * f * f }) })).filter((g) => g.r.length);
    m.hi = (m.land.find((g) => g.iso === P.hiIso) || {}).r || [];
    m.grid = FM.grid(v, fly ? ext : 20);
    m.pts = P.locs.map((l) => FM.pt(v, l.lon, l.lat));
    if (st.scene === "route" && P.locs.length > 1) {
      const r = FM.route(P.locs), rs = FM.routeScreen(v, r);
      m.route = FM.dp(rs.pts, 0.35, false); m.rs = rs;
      m.km = rs.km[rs.km.length - 1];
    }
    if (fly && P.locs.length > 1) {
      const r = FM.route(P.locs), g = r.ll.map((p) => FM.px(v, p[0], p[1]));
      m.route = g; m.fp = r.idx.map((i) => g[i]);
      const L0 = [0]; let t = 0; for (let i = 1; i < g.length; i++) { t += Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]); L0.push(t); }
      m.frs = r.idx.map((i) => (t ? L0[i] / t : 0));
    } else if (fly) m.fp = m.pts;
    if (P.place) m.pp = FM.pt(v, P.place.lon, P.place.lat);
    if (st.scene === "globe") {
      m.G = FM.globeSetup(v, W, H);
      m.gland = (P.globe.land || []).map((s) => FM.dec(s, 100));
      m.gtgt = (P.globe.tgt || []).map((s) => FM.dec(s, 100));
    }
    return m;
  }
  const rgba = (hex, a) => { const n = parseInt(String(hex).slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  const OPT = (m) => (m && m.o) || S;
  function polys(ctx, rs) { ctx.beginPath(); for (const r of rs) { ctx.moveTo(r[0][0], r[0][1]); for (let i = 1; i < r.length; i++) ctx.lineTo(r[i][0], r[i][1]); ctx.closePath(); } }
  function line(ctx, p) { ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]); }
  function partial(p, u) { // yay uzunluğu oranına kadar
    if (u >= 1) return p;
    const out = [p[0]], a = FM.along(p, u), tot = a[3]; let acc = 0;
    for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (acc + d >= u * tot) break; acc += d; out.push(p[i]); }
    out.push([a[0], a[1]]); return out;
  }
  function pinPath(ctx, x, y, s) {
    const r = 20 * s, h = 50 * s, k = r * 0.5523;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - r * 0.35, y - r * 0.6, x - r, y - h + r * 0.75, x - r, y - h);
    ctx.bezierCurveTo(x - r, y - h - k, x - k, y - h - r, x, y - h - r);
    ctx.bezierCurveTo(x + k, y - h - r, x + r, y - h - k, x + r, y - h);
    ctx.bezierCurveTo(x + r, y - h + r * 0.75, x + r * 0.35, y - r * 0.6, x, y);
    ctx.closePath();
  }
  function drawPin(ctx, m, x, y, T0, t, D) {
    if (t < T0) return;
    const f = m.f, u = (t - T0) / D, dy = (1 - FM.B(u)) * 160 * f;
    ctx.globalAlpha = Math.min(1, (t - T0) * 8);
    pinPath(ctx, x, y - dy, f); ctx.fillStyle = m.sty.pin; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - dy - 50 * f, 8.4 * f, 0, Math.PI * 2); ctx.fillStyle = m.sty.box; ctx.fill();
    ctx.globalAlpha = 1;
  }
  function drawWaves(ctx, m, x, y, T0, t, n, per) {
    const f = m.f;
    if (t >= T0) { const s = FM.O((t - T0) / 0.3); ctx.beginPath(); ctx.ellipse(x, y, 17 * f * s, 17 * f * s * 0.42, 0, 0, Math.PI * 2); ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fill(); }
    for (let i = 0; i < n; i++) {
      const xx = (t - T0) / per - i / n; if (xx < 0) continue;
      const ph = xx - Math.floor(xx), r = 120 * f * ph;
      ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
      ctx.globalAlpha = 1 - ph; ctx.fillStyle = rgba(m.sty.pin, 0.1); ctx.fill(); ctx.lineWidth = 3 * f; ctx.strokeStyle = m.sty.pin; ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  function drawLabel(ctx, m, s, x, y, T0, t, lift, size, bold) {
    if (OPT(m).labels === false || t < T0) return;
    const f = m.f, sz = Math.round((size || 34) * f), u = FM.O((t - T0) / 0.45);
    ctx.globalAlpha = FM.O((t - T0) / 0.35);
    ctx.font = `${bold ? 800 : 700} ${sz}px Hakimi, "ZT Hakimi", system-ui, sans-serif`;
    const w = ctx.measureText(s).width, cy = y - lift - (1 - u) * 14 * f, bh = sz * 1.3, bw = w + sz * 1.1;
    ctx.fillStyle = rgba(m.sty.box, 0.92);
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - bw / 2, cy - bh / 2, bw, bh, bh / 2); else ctx.rect(x - bw / 2, cy - bh / 2, bw, bh); ctx.fill();
    ctx.fillStyle = m.sty.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(s, x, cy + sz * 0.04);
    ctx.globalAlpha = 1;
  }
  function drawFlat(ctx, m, alpha) {
    const s = m.sty;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.sea; ctx.fillRect(-m.W, -m.H, m.W * 3, m.H * 3);
    const cols = [s.land, s.land2, s.land3];
    for (let b = 0; b < 3; b++) {
      const rs = []; m.land.forEach((g) => { if (g.b === b) rs.push.apply(rs, g.r); });
      if (!rs.length) continue;
      polys(ctx, rs); ctx.fillStyle = cols[b]; ctx.fill(); ctx.lineWidth = 1.1 * m.f; ctx.strokeStyle = s.line; ctx.lineJoin = "round"; ctx.stroke();
    }
    if (OPT(m).grid !== false && m.grid.length) {
      ctx.globalAlpha = alpha * 0.4; ctx.beginPath(); m.grid.forEach((l) => { ctx.moveTo(l[0][0], l[0][1]); ctx.lineTo(l[1][0], l[1][1]); });
      ctx.lineWidth = 1.2 * m.f; ctx.strokeStyle = s.grid; ctx.stroke(); ctx.globalAlpha = alpha;
    }
  }
  // t: saniye
  const SH = { pin: (...a) => drawPin(...a), waves: (...a) => drawWaves(...a), label: (...a) => drawLabel(...a), labelsOn: () => S.labels !== false };
  function draw(cv, m, t) {
    if (m.street) { if (root.FluxStreet) root.FluxStreet.draw(cv, m, t, m.o && m.o !== S ? Object.assign({}, SH, { labelsOn: () => m.o.labels !== false }) : SH); return; }
    if (m.sx) { drawStreetScene(cv, m, t); return; }
    const ctx = cv.getContext("2d"), W = m.W, H = m.H, s = m.sty, A = m.A, f = m.f || 1;
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    ctx.fillStyle = s.bg; ctx.fillRect(0, 0, W, H);
    if (!m.v) return;
    if (m.id === "fly") { drawFly(ctx, m, t); return; }
    const push = m.id === "globe" ? 1 : 1 + 0.08 * (1 - FM.O(t / (A + 1.6)));
    const base = ctx.getTransform();
    ctx.translate(W / 2, H / 2); ctx.scale(push, push); ctx.translate(-W / 2, -H / 2);
    if (m.id === "globe") {
      drawGlobe(ctx, m, t);
      const p = m.pts[0];
      drawWaves(ctx, m, p[0], p[1], A + 0.3, t, 2, 1.8); drawPin(ctx, m, p[0], p[1], A, t, 0.55);
      drawLabel(ctx, m, m.P.locs[0].n, p[0], p[1], A + 0.2, t, 100 * f);
    } else {
      drawFlat(ctx, m, 1);
      if (m.id === "country") {
        if (m.hi.length) {
          const u = FM.E((t - 0.2) / A), fo = FM.E((t - 0.2 - A * 0.5) / (A * 0.5));
          polys(ctx, m.hi); ctx.fillStyle = rgba(s.acc, 0.7 * fo); ctx.fill();
          ctx.lineWidth = 3 * f; ctx.strokeStyle = s.acc; ctx.lineJoin = "round";
          m.hi.forEach((r) => { if (u <= 0) return; line(ctx, partial(r.concat([r[0]]), u)); ctx.stroke(); });
        }
        const p = m.pts[0];
        if (m.pp) { // sokak ölçeğindeki yer: ülke adı ortada, yerin pini kendi konumunda
          const q = m.pp, T0 = 0.2 + A * 0.85;
          drawWaves(ctx, m, q[0], q[1], T0 + 0.3, t, 2, 1.8); drawPin(ctx, m, q[0], q[1], T0, t, 0.55);
          drawLabel(ctx, m, m.P.place.n, q[0], q[1], T0 + 0.2, t, 100 * f);
          const far = Math.hypot(p[0] - q[0], p[1] - q[1]) > 150 * f;
          drawLabel(ctx, m, m.P.locs[0].n, far ? p[0] : q[0], far ? p[1] : q[1] + 70 * f, 0.2 + A * 0.75, t, 0, far ? 58 : 44, true);
        } else drawLabel(ctx, m, m.P.locs[0].n, p[0], p[1], 0.2 + A * 0.75, t, 0, 58, true);
      } else if (m.id === "pin") {
        m.pts.forEach((p, i) => {
          const T0 = 0.3 + i * 0.45;
          drawWaves(ctx, m, p[0], p[1], T0 + 0.25 + 0.4 * A, t, 3, 1.8); drawPin(ctx, m, p[0], p[1], T0, t, Math.max(0.2, A * 0.65));
          drawLabel(ctx, m, m.P.locs[i].n, p[0], p[1], T0 + 0.2 + 0.4 * A, t, 100 * f);
        });
      } else if (m.id === "route" && m.route) {
        const u = FM.routeU(t, A);
        line(ctx, m.route); ctx.lineWidth = 2.5 * f; ctx.strokeStyle = rgba(s.route, 0.28); ctx.lineCap = "round"; ctx.stroke();
        if (u > 0) { line(ctx, partial(m.route, u)); ctx.lineWidth = 5 * f; ctx.strokeStyle = s.route; ctx.stroke(); }
        m.rs.fr.forEach((fr, i) => {
          const q = FM.along(m.route, fr), T0 = i === 0 ? 0.15 : 0.4 + A * einv(fr);
          if (t >= T0) { const k = FM.B((t - T0) / 0.45); ctx.beginPath(); ctx.arc(q[0], q[1], 15 * f * k, 0, Math.PI * 2); ctx.fillStyle = s.box; ctx.fill(); ctx.lineWidth = 4 * f * k; ctx.strokeStyle = s.pin; ctx.stroke(); ctx.beginPath(); ctx.arc(q[0], q[1], 6 * f * k, 0, Math.PI * 2); ctx.fillStyle = s.pin; ctx.fill(); }
          drawLabel(ctx, m, m.P.locs[i].n, q[0], q[1], (i === 0 ? 0.25 : 0.5 + A * einv(fr)), t, 34 * f);
        });
        if (u > 0 && u < 1) {
          const a = FM.along(m.route, u), sc = 1.7 * f;
          ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(a[2] * Math.PI / 180); ctx.globalAlpha = Math.min(1, u / 0.04, (1 - u) / 0.04);
          ctx.beginPath(); [[16, 0], [6, 2.2], [-2, 13], [-6, 13], [-1, 2.2], [-10, 2], [-14, 6], [-16, 6], [-13, 0], [-16, -6], [-14, -6], [-10, -2], [-1, -2.2], [-6, -13], [-2, -13], [6, -2.2]].forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p[0] * sc, p[1] * sc));
          ctx.closePath(); ctx.fillStyle = s.route; ctx.fill(); ctx.lineWidth = 1.5 * f; ctx.strokeStyle = s.box; ctx.stroke(); ctx.restore();
        }
        if (OPT(m).dist !== false && t >= 0.4) {
          const mid = FM.along(m.route, 0.5), km = FM.kmAt(m.rs.fr, m.rs.km, u), L = m.L || lang();
          drawLabel(ctx, m, FM.fmtDist(km, OPT(m).unit === "mi" ? "mi" : "km", L), Math.min(Math.max(mid[0], W * 0.12), W * 0.88), Math.min(Math.max(mid[1] - 64 * f, H * 0.1), H * 0.9), 0.4, t, 0, 40, true);
        }
      }
    }
    ctx.setTransform(base);
  }
  // Küre (+ düz haritaya geçiş): sahne A süresinde
  function drawGlobe(ctx, m, t) {
    const W = m.W, H = m.H, s = m.sty, A = m.A, f = m.f || 1;
    const mix = FM.globeMix(t, A);
    if (mix > 0) { drawFlat(ctx, m, mix); if (m.hi.length) { polys(ctx, m.hi); ctx.fillStyle = rgba(s.acc, 0.7); ctx.fill(); ctx.lineWidth = 3 * f; ctx.strokeStyle = s.acc; ctx.stroke(); } ctx.globalAlpha = 1; }
    if (mix < 1) {
      const g = FM.globeAt(m.G, t, A), cx = W / 2, cy = H / 2;
      ctx.globalAlpha = 1 - mix;
      ctx.beginPath(); ctx.arc(cx, cy, g.R + 26 * f, 0, Math.PI * 2); ctx.fillStyle = rgba(s.acc, 0.3 * Math.max(0, Math.min(1, Math.min(W, H) * 0.6 / g.R))); ctx.filter = `blur(${Math.max(1, 40 * f * (ctx.canvas.width / W))}px)`; ctx.fill(); ctx.filter = "none";
      ctx.beginPath(); ctx.arc(cx, cy, g.R, 0, Math.PI * 2); ctx.fillStyle = s.sea; ctx.fill();
      const pr = (rs) => rs.map((r) => r.map((p) => FM.ortho(g, cx, cy, p[0], p[1])));
      polys(ctx, pr(m.gland)); ctx.fillStyle = s.land; ctx.fill();
      if (m.gtgt.length) { ctx.globalAlpha = (1 - mix) * FM.E((t - A * 0.35) / (A * 0.3)); polys(ctx, pr(m.gtgt)); ctx.fillStyle = s.acc; ctx.fill(); ctx.globalAlpha = 1 - mix; }
      ctx.beginPath(); ctx.arc(cx, cy, g.R, 0, Math.PI * 2); ctx.lineWidth = 1.5 * f; ctx.strokeStyle = s.line; ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // E(x) = y tersi (jsx/maps.jsx einv ile aynı)
  function einv(y) { y = Math.min(1, Math.max(0, y)); return y < 0.5 ? Math.pow(y / 4, 1 / 3) : 1 - Math.pow(2 * (1 - y), 1 / 3) / 2; }
  // Kamera uçuşu: AE kamerasıyla aynı geometri (POI, eğim, uzaklık; zoom = W × 1.3889)
  function camAt(m, t) {
    const A = m.A, p = m.fp, n = p.length, T0 = FM.FLY_IN, H0 = FM.FLY_HOLD;
    let c;
    if (n < 2 || t <= T0) c = p[0];
    else { const x = (t - T0) / (A + H0), i = Math.floor(x); if (i >= n - 1) c = p[n - 1]; else { const fr = (x - i) * (A + H0) - H0, u = fr < 0 ? 0 : FM.E(fr / A); c = [p[i][0] + (p[i + 1][0] - p[i][0]) * u, p[i][1] + (p[i + 1][1] - p[i][1]) * u]; } }
    const g = FM.E(t / T0), tl = (50 - (50 - 12) * (1 - g)) * Math.PI / 180, Z = m.W * 1.3889, Dd = Z * (1 + 1.8 * (1 - g));
    return { poi: [c[0], c[1], 0], pos: [c[0], c[1] + Dd * Math.sin(tl), -Dd * Math.cos(tl)], Z };
  }
  function drawFly(ctx, m, t) {
    const W = m.W, H = m.H, s = m.sty, f = m.f, c = camAt(m, t), A = m.A;
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
    const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const F = nrm(sub(c.poi, c.pos)), R = nrm(cr([0, 1, 0], F)), U = cr(F, R), near = 10;
    const cam = (p) => { const d = sub([p[0], p[1], 0], c.pos); return [dot3(d, R), dot3(d, U), dot3(d, F)]; };
    const scr = (q) => [W / 2 + c.Z * q[0] / q[2], H / 2 + c.Z * q[1] / q[2]];
    const clipN = (poly) => { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], ia = a[2] >= near, ib = b[2] >= near; if (ia) out.push(a); if (ia !== ib) { const k = (near - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, near]); } } return out; };
    ctx.fillStyle = s.sea; ctx.fillRect(0, 0, W, H);
    const cols = [s.land, s.land2, s.land3];
    for (let b = 0; b < 3; b++) {
      ctx.beginPath(); let any = false;
      m.land.forEach((g) => { if (g.b !== b) return; g.r.forEach((r) => { const q = clipN(r.map(cam)); if (q.length < 3) return; any = true; const p0 = scr(q[0]); ctx.moveTo(p0[0], p0[1]); for (let i = 1; i < q.length; i++) { const p = scr(q[i]); ctx.lineTo(p[0], p[1]); } ctx.closePath(); }); });
      if (any) { ctx.fillStyle = cols[b]; ctx.fill(); ctx.lineWidth = 1.1 * f; ctx.strokeStyle = s.line; ctx.stroke(); }
    }
    if (OPT(m).grid !== false) { ctx.globalAlpha = 0.4; ctx.beginPath(); m.grid.forEach((l) => { const a = cam(l[0]), b = cam(l[1]); const q = clipN([a, b]); if (q.length < 2) return; const p0 = scr(q[0]), p1 = scr(q[1]); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); }); ctx.lineWidth = 1.2 * f; ctx.strokeStyle = s.grid; ctx.stroke(); ctx.globalAlpha = 1; }
    if (m.route) {
      const x = (t - FM.FLY_IN) / (A + FM.FLY_HOLD), i = Math.floor(x), fr = m.frs;
      let u; if (t <= FM.FLY_IN) u = 0; else if (i >= fr.length - 1) u = 1; else { const g = (x - i) * (A + FM.FLY_HOLD) - FM.FLY_HOLD; u = fr[i] + (fr[i + 1] - fr[i]) * (g < 0 ? 0 : FM.E(g / A)); }
      const drawL = (pts, w, col) => { ctx.beginPath(); let st = false; pts.forEach((p) => { const q = cam(p); if (q[2] < near) { st = false; return; } const sp = scr(q); if (!st) { ctx.moveTo(sp[0], sp[1]); st = true; } else ctx.lineTo(sp[0], sp[1]); }); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.lineCap = "round"; ctx.stroke(); };
      drawL(m.route, 2.5 * f, rgba(s.route, 0.28));
      if (u > 0) drawL(partial(m.route, u), 5 * f, s.route);
    }
    // haze
    const gr = ctx.createLinearGradient(0, 0, 0, H * 0.4); gr.addColorStop(0, s.sea); gr.addColorStop(1, rgba(s.sea, 0)); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H * 0.4);
    m.fp.forEach((p, i) => {
      const q = cam([p[0], p[1]]); if (q[2] < near) return;
      const sp = scr(q), k = Math.max(0.35, Math.min(2.2, c.Z / q[2])), T0 = FM.FLY_IN + i * (FM.FLY_HOLD + A) - 0.2, mm = Object.assign({}, m, { f: f * k });
      drawWaves(ctx, mm, sp[0], sp[1], T0, t, 2, 1.8); drawPin(ctx, mm, sp[0], sp[1], T0, t, 0.5);
      drawLabel(ctx, Object.assign({}, m, { f: f * k }), m.P.locs[i].n, sp[0], sp[1], T0 + 0.15, t, 100 * f * k, 40);
    });
  }

  // ---------------- Sokak ölçeğindeki sahneler (OpenStreetMap altlığı; js/maps-street.js veri + çizim) ----------------
  // Dünya Yakınlaşma, Konum Pini, Rota, Kamera Uçuşu: kullanılan tüm yerler sokak ölçeğinde (adres / sokak / yer / koordinat)
  // ve birbirine en çok SX_KM uzaksa sahne sokak altlığı üzerinde çizilir; değilse (ülke / şehir / uzak yerler) eski ülke ölçeği.
  const SXS = ["globe", "pin", "route", "fly"], SX_KM = 30, SX_MAX = 12000;
  const lvlOf = (x) => x.lvl || (x.k === "country" ? "country" : "city");
  const usedLocs = (st) => { const L = st.locs || []; return st.scene === "globe" ? L.slice(0, 1) : L; };
  const sR = (st) => (FM.OSM_R.indexOf(+st.sR) >= 0 ? +st.sR : 1000);
  const locName = (x, L) => (L === "en" ? x.en : x.tr) || x.tr || x.en || "";
  function streetScale(locs) {
    if (!locs.length || locs.some((x) => lvlOf(x) !== "street")) return false;
    for (let i = 0; i < locs.length; i++) for (let j = i + 1; j < locs.length; j++) if (FM.hav([+locs[i].lon, +locs[i].lat], [+locs[j].lon, +locs[j].lat]) > SX_KM) return false;
    return true;
  }
  function streetWant(st) {
    if (SXS.indexOf(st.scene) < 0 || !root.FluxStreet) return false;
    const U = usedLocs(st);
    if (st.scene === "route" && U.length < 2) return false;
    return streetScale(U);
  }
  // js/maps-street.js yükleyicisi için pin kaynağı (Sokak / Yer sahnesi dışındaki sahneler)
  function streetSrc() { return streetWant(S) ? { pins: usedLocs(S).map((x) => ({ lat: +x.lat, lon: +x.lon })), R: sR(S), max: SX_MAX } : null; }
  function osmLoad() { if (streetWant(S) && root.FluxStreet) root.FluxStreet.load(); osmStat(); }
  function streetModel(st, W, H, L) {
    const FS = root.FluxStreet, id = st.scene, U = usedLocs(st);
    const sty = FM.style(st.style === "custom" || FM.STY[st.style] ? st.style : "dark", st.style === "custom" ? custOf(st) : null);
    const ms = FS.sceneModel(st, W, H, L, sty, U.map((x) => ({ n: locName(x, L), kind: FM.GLYPH[x.kind] ? x.kind : "gen", lat: +x.lat, lon: +x.lon })), sR(st));
    if (!ms) return null;
    const A = +st.dur || FM.SCN[id].A, Ab = Math.max(1.6, A), n = ms.pins.length;
    Object.assign(ms, { sx: id, id, A, Ab, o: st, L, sp: [] });
    let len;
    if (id === "pin") {
      ms.T = FM.pinPlan(ms, Ab, false).T;
      // mesafe çizgileri: ana pinden (x.to) bu pine
      U.forEach((x, i) => {
        if (!x.ln || x.to === undefined) return;
        const j = U.findIndex((y) => y.id === x.to); if (j < 0 || j === i) return;
        ms.sp.push({ a: j, b: i, d: FM.hav([+U[j].lon, +U[j].lat], [+x.lon, +x.lat]) * 1000, T0: Math.max(ms.T[i], ms.T[j]) + 0.5 });
      });
      len = Math.max(FM.pinPlan(ms, Ab, false).len, ms.sp.reduce((a, q) => Math.max(a, q.T0 + 2.6), 0));
    } else if (id === "route") {
      const P = ms.pins.map((p) => [p.x, p.y]), L0 = [0];
      for (let i = 1; i < n; i++) L0.push(L0[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      ms.fr = L0.map((v) => (L0[n - 1] ? v / L0[n - 1] : 0));
      ms.legs = []; for (let i = 1; i < n; i++) ms.legs.push(FM.hav([+U[i - 1].lon, +U[i - 1].lat], [+U[i].lon, +U[i].lat]) * 1000);
      ms.R0 = 1.15;
      ms.T = ms.fr.map((fr, i) => (i ? ms.R0 + A * einv(fr) - 0.3 : ms.R0 - 0.55));
      len = ms.R0 + A + 2.6;
    } else if (id === "fly") {
      ms.fp = ms.pins.map((p) => [p.x, p.y]);
      ms.T = ms.pins.map((p, i) => FM.flyT(i, A) - 0.2);
      len = FM.flyT(Math.max(0, n - 1), A) + 2.4;
    } else { // globe: önce küre (ülke ölçeği modeli), sonra kesintisiz yakınlaşma -> sokak altlığı
      const g = flatModel(Object.assign({}, st, { dur: 0 }), W, H, L);
      if (!g.v) return null;
      const c = ms.v0, cf = Math.cos(c.lat * Math.PI / 180);
      ms.g = g; ms.G1 = g.A; ms.Zd = 4;
      ms.sF = ms.k * 6378209 * cf / g.v.k; // düz harita ölçeği (g.v'ye göre) -> sokak kadrajı
      ms.tp = FM.pt(g.v, c.lon, c.lat);
      ms.Ts = ms.G1 - 0.4; // sokak altlığının kendi saati (belirdiğinde yollar çizilmiş olur, yazılar sonra)
      ms.T = [ms.G1 + ms.Zd - 0.3];
      len = ms.G1 + ms.Zd + 2.4;
    }
    ms.P = { id: "street", scene: id, locs: U, len: Math.round(len * 100) / 100 };
    return ms;
  }
  const labelsOn = (m) => OPT(m).labels !== false;
  // mesafe yazısı (hap): sokak ölçeğinde m / km
  function distPill(ctx, m, txt, x, y, a, k) {
    if (a <= 0) return;
    const f = m.f * (k || 1), sz = Math.round(27 * f), p = m.pal;
    ctx.save(); ctx.globalAlpha = a;
    ctx.font = `800 ${sz}px Hakimi, "ZT Hakimi", system-ui, sans-serif`;
    const w = ctx.measureText(txt).width, bh = sz * 1.45, bw = w + sz * 1.3, dy = (1 - FM.O(a)) * 8 * f;
    ctx.shadowColor = "rgba(0,0,0,.28)"; ctx.shadowBlur = 14 * f; ctx.shadowOffsetY = 4 * f;
    ctx.fillStyle = p.mw; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - bw / 2, y - bh / 2 + dy, bw, bh, bh / 2); else ctx.rect(x - bw / 2, y - bh / 2 + dy, bw, bh); ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = FM.lum(p.mw) > 0.55 ? "#0B0D0E" : "#FFFFFF"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, x, y + dy + sz * 0.05);
    ctx.restore();
  }
  const unitOf = (m) => (OPT(m).unit === "mi" ? "mi" : "km");
  function drawStreetScene(cv, m, t) {
    const ctx = cv.getContext("2d"), W = m.W, H = m.H;
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = m.sty.bg; ctx.fillRect(0, 0, W, H);
    if (m.sx === "pin") drawSPin(ctx, m, t);
    else if (m.sx === "route") drawSRoute(ctx, m, t);
    else if (m.sx === "fly") drawSFly(ctx, m, t);
    else drawSGlobe(ctx, m, t);
  }
  // Konum Pini: pinler sırayla düşer; mesafe çizgileri ana pinden kesik çizgiyle uzar, ortada mesafe
  function drawSPin(ctx, m, t) {
    const FS = root.FluxStreet, W = m.W, H = m.H, f = m.f, len = m.P.len, C = [m.VW / 2, m.VH / 2, 1 + 0.08 * FM.E(t / len)];
    m.lastC = C;
    const scr = FS.base(ctx, m, t, C, W, H, { labels: labelsOn(m) }), P = m.pins.map((p) => scr(p.x, p.y));
    for (const q of m.sp) {
      const u = FM.E((t - q.T0) / 0.8); if (u <= 0) continue;
      const a = P[q.a], b = P[q.b], e = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      ctx.save(); ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(e[0], e[1]); ctx.lineWidth = 9 * f; ctx.strokeStyle = rgba(m.pal.box, 0.55); ctx.stroke();
      ctx.setLineDash([3 * f, 11 * f]); ctx.lineWidth = 5.5 * f; ctx.strokeStyle = m.pal.mw; ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(e[0], e[1], 6 * f, 0, Math.PI * 2); ctx.fillStyle = m.pal.mw; ctx.fill();
      ctx.restore();
      distPill(ctx, m, FM.fmtM(q.d, unitOf(m), m.L || lang()), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, FM.O((t - q.T0 - 0.55) / 0.4));
    }
    m.pins.forEach((pp, i) => FS.pinAt(ctx, m, pp, t - m.T[i], P[i][0], P[i][1], labelsOn(m)));
    FS.attr(ctx, m, t, W, H);
  }
  // Rota: kesik çizgili güzergâh belirir, dolu çizgi + ilerleyen nokta çizer, her bacağın ortasında sayan mesafe
  function drawSRoute(ctx, m, t) {
    const FS = root.FluxStreet, W = m.W, H = m.H, f = m.f, p = m.pal, len = m.P.len, A = m.A, C = [m.VW / 2, m.VH / 2, 1 + 0.06 * FM.E(t / len)];
    m.lastC = C;
    const scr = FS.base(ctx, m, t, C, W, H, { labels: labelsOn(m) }), P = m.pins.map((q) => scr(q.x, q.y)), u = FM.E((t - m.R0) / A);
    ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
    const a0 = FM.O((t - m.R0 + 0.5) / 0.45);
    if (a0 > 0) { ctx.globalAlpha = a0; line(ctx, P); ctx.setLineDash([2 * f, 13 * f]); ctx.lineWidth = 5 * f; ctx.strokeStyle = rgba(p.mw, 0.75); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    if (u > 0) { const q = partial(P, u); line(ctx, q); ctx.lineWidth = 13 * f; ctx.strokeStyle = rgba(p.box, 0.8); ctx.stroke(); line(ctx, q); ctx.lineWidth = 7 * f; ctx.strokeStyle = p.mw; ctx.stroke(); }
    ctx.restore();
    if (OPT(m).dist !== false) {
      for (let i = 0; i < m.legs.length; i++) {
        const lu = m.fr[i + 1] > m.fr[i] ? Math.min(1, Math.max(0, (u - m.fr[i]) / (m.fr[i + 1] - m.fr[i]))) : 1;
        if (u <= m.fr[i] && i > 0) continue;
        const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.hypot(dx, dy) || 1;
        let nx = -dy / dl, ny = dx / dl; if (ny > 0) { nx = -nx; ny = -ny; }
        distPill(ctx, m, FM.fmtM(m.legs[i] * FM.O(lu), unitOf(m), m.L || lang()), (a[0] + b[0]) / 2 + nx * 34 * f, (a[1] + b[1]) / 2 + ny * 34 * f, FM.O((t - m.R0 - (i ? A * einv(m.fr[i]) : 0)) / 0.35));
      }
    }
    if (u > 0 && u < 1) {
      const a = FM.along(P, u), k = Math.min(1, u / 0.03, (1 - u) / 0.03);
      ctx.save(); ctx.globalAlpha = k;
      ctx.beginPath(); ctx.arc(a[0], a[1], 26 * f, 0, Math.PI * 2); ctx.fillStyle = rgba(p.mw, 0.22); ctx.fill();
      ctx.beginPath(); ctx.arc(a[0], a[1], 13 * f, 0, Math.PI * 2); ctx.fillStyle = p.box; ctx.fill();
      ctx.beginPath(); ctx.arc(a[0], a[1], 8 * f, 0, Math.PI * 2); ctx.fillStyle = p.mw; ctx.fill();
      ctx.restore();
    }
    m.pins.forEach((pp, i) => FS.pinAt(ctx, m, pp, t - m.T[i], P[i][0], P[i][1], labelsOn(m)));
    FS.attr(ctx, m, t, W, H);
  }
  // Kamera Uçuşu: eğik 2.5D sokak altlığı (her nokta 3B kameradan yansıtılır), kamera pinler arasında uçar
  function drawSFly(ctx, m, t) {
    const FS = root.FluxStreet, W = m.W, H = m.H, f = m.f, p = m.pal, A = m.A, ST = FM.ST, E = FM.E, O = FM.O, c = camAt(m, t), near = 10;
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
    const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const F = nrm(sub(c.poi, c.pos)), R = nrm(cr([0, 1, 0], F)), U = cr(F, R);
    const cam = (q) => { const d = [q[0] - c.pos[0], q[1] - c.pos[1], -c.pos[2]]; return [dot3(d, R), dot3(d, U), dot3(d, F)]; };
    const scr = (q) => [W / 2 + c.Z * q[0] / q[2], H / 2 + c.Z * q[1] / q[2]];
    const kAt = (q) => Math.max(0.25, Math.min(2.4, c.Z / q[2]));
    const clipN = (poly) => { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], ia = a[2] >= near, ib = b[2] >= near; if (ia) out.push(a); if (ia !== ib) { const k = (near - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, near]); } } return out; };
    const fade = (T0, D) => O((t - T0) / D);
    ctx.globalAlpha = fade(ST.land[0], ST.land[1]); ctx.fillStyle = p.ground; ctx.fillRect(0, 0, W, H);
    const fillP = (list, col) => { ctx.beginPath(); for (const r of list) { const q = clipN(r.map(cam)); if (q.length < 3) continue; const a = scr(q[0]); ctx.moveTo(a[0], a[1]); for (let i = 1; i < q.length; i++) { const b = scr(q[i]); ctx.lineTo(b[0], b[1]); } ctx.closePath(); } ctx.fillStyle = col; ctx.fill(); };
    // çizgiler derinlik kümelerine ayrılır: uzak çizgi ince, yakın kalın
    const BK = [0.35, 0.55, 0.8, 1.1, 1.5, 2.1];
    const strokeL = (list, w, col) => {
      const bins = BK.map(() => []);
      for (const pl of list) {
        let seg = [], kk = 0, nk = 0;
        const flush = () => { if (seg.length > 1) { const k = kk / nk; let bi = 0; while (bi < BK.length - 1 && k > (BK[bi] + BK[bi + 1]) / 2) bi++; bins[bi].push(seg); } seg = []; kk = 0; nk = 0; };
        for (const pt of pl) { const q = cam(pt); if (q[2] < near) { flush(); continue; } seg.push(scr(q)); kk += kAt(q); nk++; }
        flush();
      }
      bins.forEach((b, i) => { if (!b.length) return; ctx.beginPath(); for (const s2 of b) { ctx.moveTo(s2[0][0], s2[0][1]); for (let j = 1; j < s2.length; j++) ctx.lineTo(s2[j][0], s2[j][1]); } ctx.lineWidth = w * BK[i]; ctx.strokeStyle = col; ctx.stroke(); });
    };
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.globalAlpha = fade(ST.water[0], ST.water[1]);
    if (m.prk.length) fillP(m.prk, p.park);
    if (m.riv.length) m.riv.forEach((r) => strokeL([r.p], r.sw, p.water));
    if (m.wat.length) fillP(m.wat, p.water);
    if (m.bld.length) { ctx.globalAlpha = fade(ST.bld[0], ST.bld[1]); fillP(m.bld, p.bldg); }
    ctx.globalAlpha = 1;
    for (const rc of FM.ROADS) { const L = m.roads[rc]; if (!L || !L.length) continue; const u = E((t - ST.road[rc]) / (m.Ab * ST.roadD)); if (u <= 0) continue; strokeL(u >= 1 ? L : L.map((q) => partial(q, u)).filter((q) => q.length > 1), m.rw[rc], p[rc]); }
    const ur = E((t - ST.rail) / (m.Ab * ST.railD));
    if (ur > 0) for (const g of m.rail) strokeL(ur >= 1 ? g.p : g.p.map((q) => partial(q, ur)).filter((q) => q.length > 1), (g.k === "tram" ? 3 : 4.2) * f * (m.z || 1), g.col || p[g.k] || p.train);
    // güzergâh (pinler arası)
    if (m.fp.length > 1) {
      const x = (t - FM.FLY_IN) / (A + FM.FLY_HOLD), i = Math.floor(x), fr = m.fp.map((q, j) => j / (m.fp.length - 1));
      let u; if (t <= FM.FLY_IN) u = 0; else if (i >= fr.length - 1) u = 1; else { const g = (x - i) * (A + FM.FLY_HOLD) - FM.FLY_HOLD; u = fr[i] + (fr[i + 1] - fr[i]) * (g < 0 ? 0 : E(g / A)); }
      const dense = []; for (let j = 0; j < m.fp.length - 1; j++) for (let s2 = 0; s2 < 24; s2++) { const a = m.fp[j], b = m.fp[j + 1]; dense.push([a[0] + (b[0] - a[0]) * s2 / 24, a[1] + (b[1] - a[1]) * s2 / 24]); }
      dense.push(m.fp[m.fp.length - 1]);
      ctx.setLineDash([2 * f, 12 * f]); strokeL([dense], 5 * f, rgba(p.mw, 0.75)); ctx.setLineDash([]);
      if (u > 0) { const q = partial(dense, u); strokeL([q], 12 * f, rgba(p.box, 0.8)); strokeL([q], 7 * f, p.mw); }
    }
    // ufuk sisi
    const gr = ctx.createLinearGradient(0, 0, 0, H * 0.42); gr.addColorStop(0, m.sty.bg); gr.addColorStop(0.35, rgba(m.sty.bg, 0.75)); gr.addColorStop(1, rgba(m.sty.bg, 0)); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H * 0.42);
    // altlık yazıları (semt / ana yol): yansıtılmış konumda, derinliğe göre boyut
    if (labelsOn(m)) m.lab.forEach((lb, i) => {
      const T0 = ST.lab + i * ST.labStep; if (t < T0) return;
      const q = cam([lb.x, lb.y]); if (q[2] < near * 4) return;
      const k = kAt(q); if (k < 0.5) return;
      const sp = scr(q); if (sp[1] < H * 0.18) return;
      let ang = 0; if (lb.a) { const r2 = lb.a * Math.PI / 180, q2 = cam([lb.x + Math.cos(r2) * 40, lb.y + Math.sin(r2) * 40]); if (q2[2] > near) { const s3 = scr(q2); ang = Math.atan2(s3[1] - sp[1], s3[0] - sp[0]); if (Math.abs(ang) > Math.PI / 2) ang += Math.PI; } }
      ctx.save(); ctx.globalAlpha = O((t - T0) / 0.35) * (lb.k === "pl" ? 0.6 : 0.85) * Math.min(1, (k - 0.5) / 0.2); ctx.translate(sp[0], sp[1]); ctx.rotate(ang);
      const sz = lb.sz * Math.min(1.25, k);
      ctx.font = `${lb.k === "pl" ? 700 : 600} ${sz}px Hakimi, "ZT Hakimi", system-ui, sans-serif`; if ("letterSpacing" in ctx) ctx.letterSpacing = lb.caps ? (sz * 0.12) + "px" : "0px";
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineWidth = Math.max(2, sz * 0.16) * 2; ctx.strokeStyle = p.ground; ctx.strokeText(lb.t, 0, 0); ctx.fillStyle = p.ink; ctx.fillText(lb.t, 0, 0); ctx.restore();
    });
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    // pinler (derinliğe göre ölçek; uzaktakiler önce)
    const order = m.pins.map((pp, i) => [i, cam([pp.x, pp.y])]).filter((e) => e[1][2] >= near).sort((a, b) => b[1][2] - a[1][2]);
    for (const [i, q] of order) {
      const pp = m.pins[i], sp = scr(q), k = Math.max(0.55, Math.min(1.6, kAt(q)));
      const p2 = Object.assign({}, pp, { sz: pp.sz * k, lb: pp.lb ? { x: pp.lb.x * k, y: pp.lb.y * k, w: pp.lb.w * k, h: pp.lb.h * k } : null });
      FS.pinAt(ctx, Object.assign({}, m, { f: f * k }), p2, t - m.T[i], sp[0], sp[1], labelsOn(m));
    }
    FS.attr(ctx, m, t, W, H);
  }
  let offC = null;
  function stOff(w, h) {
    if (!offC) offC = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h) : doc.createElement("canvas");
    if (offC.width !== w || offC.height !== h) { offC.width = w; offC.height = h; }
    return offC;
  }
  // Dünya Yakınlaşma: küre döner -> düz harita -> kesintisiz yakınlaşma (ülke -> şehir -> sokak) -> pin
  function drawSGlobe(ctx, m, t) {
    const FS = root.FluxStreet, g = m.g, W = m.W, H = m.H, f = m.f;
    if (t <= m.G1) { drawGlobe(ctx, g, t); return; }
    const w = FM.E((t - m.G1) / m.Zd), lsF = Math.log(m.sF), sc = Math.exp(lsF * w), z = sc / m.sF;
    // sokak altlığı, verinin kadrajın ~yarısını kapladığı ölçekten itibaren belirir (dışı zemin rengi: düz haritanın kara rengi)
    const a = Math.max(0, Math.min(1, (Math.log(z) - Math.log(0.3 / m.e)) / Math.log(2.4)));
    const exS = Math.min(m.VW, m.VH) * 0.62 * z, soft = exS < Math.hypot(W, H) / 2;
    if (a < 1 || soft) {
      // hedef ilk üçte birde ekran merkezine kayar; düz harita g.v çerçevesinin sc kat büyütülmüşü
      const pc = FM.E(Math.min(1, w * 3)), o = [m.tp[0] + (W / 2 - m.tp[0]) * pc, m.tp[1] + (H / 2 - m.tp[1]) * pc];
      const xc = m.tp[0] - (o[0] - W / 2) / sc, yc = m.tp[1] - (o[1] - H / 2) / sc, b0 = ctx.getTransform();
      ctx.translate(W / 2, H / 2); ctx.scale(sc, sc); ctx.translate(-xc, -yc);
      const gg = Object.assign({}, g, { f: g.f / sc });
      drawFlat(ctx, gg, 1);
      const ha = 0.7 * (1 - FM.E(Math.min(1, w * 3.5)));
      if (g.hi.length && ha > 0) { polys(ctx, g.hi); ctx.fillStyle = rgba(g.sty.acc, ha); ctx.fill(); ctx.lineWidth = 3 * g.f / sc; ctx.strokeStyle = rgba(g.sty.acc, ha / 0.7); ctx.stroke(); }
      ctx.setTransform(b0); ctx.globalAlpha = 1;
    }
    if (a > 0) {
      const C = [m.VW / 2, m.VH / 2, z]; m.lastC = C;
      // veri kutusu kadrajdan küçükken altlık ayrı tuvalde çizilip kenarları yumuşak maskeyle düz haritaya karışır
      const ex = exS;
      let scr;
      if (soft) {
        const cv = ctx.canvas, oc = stOff(cv.width, cv.height), o = oc.getContext("2d");
        o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, cv.width, cv.height); o.setTransform(ctx.getTransform());
        scr = FS.base(o, m, t - m.Ts, C, W, H, { labels: labelsOn(m) });
        o.globalCompositeOperation = "destination-in";
        const gr = o.createRadialGradient(W / 2, H / 2, ex * 0.55, W / 2, H / 2, ex); gr.addColorStop(0, "#000"); gr.addColorStop(1, "rgba(0,0,0,0)");
        o.fillStyle = gr; o.fillRect(0, 0, W, H); o.globalCompositeOperation = "source-over";
        const b0 = ctx.getTransform(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(oc, 0, 0); ctx.globalAlpha = 1; ctx.setTransform(b0);
      } else scr = FS.base(ctx, m, t - m.Ts, C, W, H, { alpha: a, labels: labelsOn(m) });
      m.pins.forEach((pp, i) => { const q = scr(pp.x, pp.y); FS.pinAt(ctx, m, pp, t - m.T[i], q[0], q[1], labelsOn(m)); });
      FS.attr(ctx, m, t - m.Ts, W, H, a);
    }
  }

  // ---------------- Sokak ölçeği durum satırı + Yakındakiler ----------------
  function osmStat() {
    const el = $("#mpOsm"); if (!el) return;
    const FS = root.FluxStreet, on = S.scene !== "street" && streetWant(S) && !!FS, tx = T().sx || {};
    el.hidden = !on; if (!on) return;
    const st = FS.statusOf(), isSx = !!(M && M.sx);
    let txt = "", k = "";
    if (st.k === "busy") { txt = st.txt; k = "busy"; }
    else if (st.k === "err") { txt = (st.d === "FAR" ? tx.far || "" : st.txt) + " " + (tx.flat || ""); k = "err"; }
    else if (isSx) { txt = (tx.on || "") + (st.txt ? " · " + st.txt : ""); k = st.k === "stale" ? "warn" : "ok"; }
    else { txt = tx.wait || ""; k = "busy"; }
    el.className = "mp-osm " + k; el.textContent = txt;
  }
  // Yakındakiler: seçili (referans) pinin çevresindeki istasyon / okul / hastane ...; tek Overpass sorgusu, en yakın 8, düz çizgi mesafesi
  const NBC = ["rail", "uni", "school", "hosp", "bus", "mall"], NBK = { rail: "metro", uni: "uni", school: "school", hosp: "hosp", bus: "bus", mall: "mall" };
  let nb = { busy: false, cat: "", ref: null, r: null, err: "", R: 0 };
  let nbRes = null;
  function nbRefLoc() {
    const L = S.locs || [], st = L.filter((x) => lvlOf(x) === "street");
    return st.find((x) => x.id === S.nbRef) || st[0] || null;
  }
  function renderNb() {
    const el = $("#mpNb"); if (!el) return;
    const ref = S.scene === "street" ? null : nbRefLoc(), tn = T().nb || {};
    el.hidden = !ref || !root.FluxStreet; if (el.hidden) return;
    const L = lang(), u = S.unit === "mi" ? "mi" : "km", FS = root.FluxStreet;
    if (nb.ref !== ref.id) nb = { busy: false, cat: "", ref: ref.id, r: null, err: "", R: 0 };
    const added = (x) => S.locs.some((y) => Math.abs(y.lat - x.lat) < 1e-6 && Math.abs(y.lon - x.lon) < 1e-6);
    let list = "";
    if (nb.busy) list = `<p class="mp-smsg busy">${esc(tn.busy || "…")}</p>`;
    else if (nb.err) list = `<p class="mp-smsg err">${esc(nb.err)}</p>`;
    else if (nb.r && !nb.r.length) list = `<p class="mp-smsg">${esc((tn.none || "").replace("%r", FM.fmtM(nb.R, u, L)))}</p>`;
    else if (nb.r) list = nb.r.map((x, i) => { const a = added(x); return `<button class="mp-nbi${a ? " on" : ""}" data-nba="${i}"${a ? " disabled" : ""}><i class="mp-k">${FS.kIcon(x.kind)}</i><span><b>${esc(x.n || (tn.kinds || {})[x.kind] || "")}</b><small>${esc((tn.kinds || {})[x.kind] || FS.typeName(x.k, x.v, L))}</small></span><em>${esc(FM.fmtM(x.d, u, L))}</em><i class="mp-nbp">${a ? "✓" : "+"}</i></button>`; }).join("");
    el.innerHTML = `<div class="mp-nbh"><b>${esc(tn.h || "")}</b><small>${esc((tn.from || "%s").replace("%s", locName(ref, L)))}</small></div>` +
      `<div class="mp-nbc">${NBC.map((c) => `<button class="mp-chip${nb.cat === c ? " on" : ""}" data-nbc="${c}"${nb.busy ? " disabled" : ""}>${FS.kIcon(NBK[c])}<span>${esc((tn.cats || {})[c] || c)}</span></button>`).join("")}</div>` +
      `<label class="mp-nbl"><input type="checkbox" id="mpNbLine"${S.nbLine !== false ? " checked" : ""}><span>${esc(tn.lineOpt || "")}</span></label>` +
      (list ? `<div class="mp-nbr">${list}</div>` : `<p class="mp-smsg">${esc(tn.hint || "")}</p>`);
  }
  async function nbGo(cat) {
    const ref = nbRefLoc(), FS = root.FluxStreet; if (!ref || !FS || nb.busy) return;
    const tn = T().nb || {}, E2 = (T().st && T().st.err) || {};
    nb = { busy: true, cat, ref: ref.id, r: null, err: "", R: (FS.NB[cat] || {}).r || 0 }; renderNb();
    try { const r = await FS.nearby(+ref.lat, +ref.lon, cat, lang()); if (nb.ref !== ref.id || nb.cat !== cat) return; nb = Object.assign(nb, { busy: false, r: r.r, R: r.R }); }
    catch (e) { nb = Object.assign(nb, { busy: false, err: E2[e && e.code] || tn.err || E2.OVP_NET || String(e) }); }
    renderNb();
  }
  function nbAdd(i) {
    const x = nb.r && nb.r[i], ref = nbRefLoc(); if (!x || !ref) return;
    const tn = T().nb || {}, kn = (tn.kinds || {})[x.kind] || "", n = x.n || kn;
    addLoc({ k: "place", lvl: "street", kind: x.kind, tr: n, en: n, lon: x.lon, lat: x.lat, iso: ref.iso || "", sub: kn, to: ref.id, ln: S.nbLine !== false }, true);
    renderNb();
  }
  // önizlemeye tıkla (sokak ölçeğindeki Konum Pini / Rota): o noktaya yer ekle (ad: Nominatim ters arama)
  async function streetClick(m, x, y) {
    const FS = root.FluxStreet, d = FS && FS.data(), C = m.lastC; if (!d || !C || m.sx === "fly" || m.sx === "globe") return;
    const mx = C[0] + (x - m.W / 2) / C[2], my = C[1] + (y - m.H / 2) / C[2];
    const ll = FM.m2ll(m.vw.x + (mx - m.VW / 2) / m.k, m.vw.y + (my - m.VH / 2) / m.k, d.box.lat, d.box.lon);
    const L = lang(), p = addLoc(ptLoc(+ll[1].toFixed(6), +ll[0].toFixed(6), L, "street"), true); if (!p) return;
    try { const r = await FS.reverse(p.lat, p.lon, L); if (r && S.locs.indexOf(p) >= 0) { const q = placeLoc(r, L); p.tr = p.en = q.n; p.sub = q.sub; if (q.kind !== "gen") p.kind = q.kind; save(); renderLocs(); rebuild(); renderCards(); } } catch (e) { }
  }

  // ---------------- Arayüz ----------------
  const ICON = {
    globe: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c2.2 2 2.2 12 0 14M10 3c-2.2 2-2.2 12 0 14"/></svg>',
    country: '<svg viewBox="0 0 20 20"><path d="M4 6.5 8 4l3.5 1.5L16 4.5l-1 5 1.5 3.5-4.5 3-4-1.5-3 1-1.5-4z"/></svg>',
    pin: '<svg viewBox="0 0 20 20"><path d="M10 17s-5-4.6-5-8.4a5 5 0 0 1 10 0C15 12.4 10 17 10 17Z"/><circle cx="10" cy="8.6" r="1.8"/></svg>',
    route: '<svg viewBox="0 0 20 20"><circle cx="4.5" cy="15" r="1.8"/><circle cx="15.5" cy="5" r="1.8"/><path d="M5.8 13.6C7 8 11 6.5 14 5.6" stroke-dasharray="2 2"/></svg>',
    fly: '<svg viewBox="0 0 20 20"><path d="M2.5 15.5 7 9l4 3 6.5-6.5"/><path d="M13.5 5.5h4v4"/></svg>',
    street: '<svg viewBox="0 0 20 20"><path d="M3 7.5h14M3 13h14M7 3v14M13.5 3l-2 14"/><circle cx="10" cy="10" r="1.8"/></svg>'
  };
  let built = false, M = null, raf = 0, t0 = 0, playing = false, cardM = {}, hoverCard = null, results = [], resI = 0;
  // çevrimiçi arama (Photon yazarken, Nominatim yalnız Enter / "İnternette ara" ile): { q, r: konumlar, st: "" | busy | nom | none | err }
  let onl = { q: "", r: [], st: "" }, offR = [], geoT = 0, gseq = 0, nameT = 0;
  function host() { return root.FluxHost; }
  function cvSize() { const a = ASP[S.aspect] || ASP["16:9"]; return a[0] >= a[1] ? [1920, Math.round(1920 * a[1] / a[0])] : [Math.round(1920 * a[0] / a[1]), 1920]; }
  function rebuild() {
    if (!S.locs) S.locs = defLocs();
    const sz = cvSize();
    M = model(S, sz[0], sz[1], lang());
    cardM = {};
    play(false);
    renderOut();
  }
  function frame() {
    const cv = $("#mpCv"); if (!cv || !M) return;
    const len = FM.length(M.P, M.A), t = playing ? Math.min(len, (performance.now() - t0) / 1000) : len;
    draw(cv, M, t);
    const bar = $("#mpBar"); if (bar) bar.style.width = (t / len * 100).toFixed(1) + "%";
    if (playing && t < len) raf = requestAnimationFrame(frame); else { playing = false; const pb = $("#mpPlay"); if (pb) pb.classList.remove("on"); }
  }
  function play(on) {
    cancelAnimationFrame(raf); playing = !!on; t0 = performance.now();
    const pb = $("#mpPlay"); if (pb) pb.classList.toggle("on", playing);
    fit(); frame();
  }
  function fit() {
    const cv = $("#mpCv"); if (!cv || !M) return;
    const box = cv.parentNode, w = box.clientWidth || 320, a = M.W / M.H, maxH = Math.max(180, Math.min(420, (root.innerHeight || 700) * 0.5));
    let cw = w, ch = w / a; if (ch > maxH) { ch = maxH; cw = ch * a; }
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    cv.style.width = cw + "px"; cv.style.height = ch + "px";
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  }
  // kart küçük resmi: sahnenin son karesi; üstüne gelince oynar
  function cardDraw(id, t) {
    const cv = $(`.mp-card[data-s="${id}"] canvas`); if (!cv) return;
    if (!cardM[id]) cardM[id] = model(Object.assign({}, S, { scene: id, dur: 0 }), 640, 360, lang());
    const m = cardM[id];
    draw(cv, m, t === undefined ? FM.length(m.P, m.A) : t);
  }
  let cardRaf = 0, cardT0 = 0;
  function cardLoop() {
    if (!hoverCard) return;
    const m = cardM[hoverCard]; if (!m) return;
    const len = FM.length(m.P, m.A), t = ((performance.now() - cardT0) / 1000) % (len + 0.6);
    cardDraw(hoverCard, Math.min(t, len));
    cardRaf = requestAnimationFrame(cardLoop);
  }
  const LNI = '<svg viewBox="0 0 20 20"><circle cx="4.5" cy="15.5" r="1.8"/><circle cx="15.5" cy="4.5" r="1.8"/><path d="M6 14 14 6" stroke-dasharray="2 2.4"/></svg>';
  function locRow(L, i) {
    const n = lang() === "en" ? L.en : L.tr, tn = T().nb || {}, st = lvlOf(L) === "street", ref = st && nbRefLoc() === L;
    const r = L.to !== undefined ? S.locs.find((y) => y.id === L.to) : null;
    const d = r ? FM.fmtM(FM.hav([+r.lon, +r.lat], [+L.lon, +L.lat]) * 1000, S.unit === "mi" ? "mi" : "km", lang()) : "";
    return `<div class="mp-loc${st ? " st" : ""}${ref ? " ref" : ""}" data-i="${i}"><i class="mp-n">${i + 1}</i>` +
      `<div${st ? ` data-ref="${i}" title="${esc(tn.refT || "")}"` : ""}><b>${st && L.kind ? `<i class="mp-gk">${kindIcon(L)}</i>` : ""}${st ? `<input class="mp-pname" data-lname="${i}" value="${esc(n)}" spellcheck="false" title="${esc(tn.name || "")}">` : esc(n)}</b><small>${d ? `<em>${esc(d)}</em> · ` : ""}${esc(L.sub || "")} · ${fmtLL(L.lon, L.lat)}</small></div>` +
      (r ? `<button class="icon mp-lnb${L.ln ? " on" : ""}" data-ln="${i}" title="${esc(tn.line || "")}">${LNI}</button>` : "<span></span>") +
      `<button class="icon mp-up" data-up="${i}" title="${esc(T().up || "")}" ${i ? "" : "disabled"}><svg viewBox="0 0 20 20"><path d="m5 12 5-5 5 5"/></svg></button>` +
      `<button class="icon mp-x" data-del="${i}" title="${esc(T().remove || "")}"><svg viewBox="0 0 20 20"><path d="m5 5 10 10M15 5 5 15"/></svg></button></div>`;
  }
  function streetUI() {
    const on = S.scene === "street", sb = $("#mpStreet");
    $$(".mp-col > .mp-search, #mpLocs, #mpWarn").forEach((x) => { x.hidden = on; });
    if (on) { const a = $("#mpNb"), b = $("#mpOsm"); if (a) a.hidden = true; if (b) b.hidden = true; }
    if (sb) { sb.hidden = !on; if (on && root.FluxStreet && sb.dataset.built !== lang()) { sb.dataset.built = lang(); root.FluxStreet.ui(sb); } }
    const h = $("#mpHint"); if (h) h.textContent = on ? (T().st && T().st.hint) || "" : T().hint || "";
    const src = $("#mpSrc"); if (src) src.textContent = on ? (T().st && T().st.src) || "" : T().src || "";
  }
  function renderLocs() {
    streetUI();
    const el = $("#mpLocs"); if (!el) return;
    const t = T();
    el.innerHTML = S.locs.length ? S.locs.map(locRow).join("") : `<p class="mp-empty">${esc(t.noLoc || "")}</p>`;
    const need = { route: 2 }[S.scene] || 1, w = $("#mpWarn");
    if (w) { w.textContent = S.locs.length < need ? t.need2 || "" : ((S.scene === "globe" || S.scene === "country") && S.locs.length > 1 ? t.firstOnly || "" : ""); }
    renderNb(); osmStat();
  }
  const kindIcon = (r) => (r.k === "place" || r.lvl === "street") && root.FluxStreet ? root.FluxStreet.kIcon(r.kind || "gen") : ICON[r.k === "country" ? "country" : "pin"];
  function renderResults() {
    const el = $("#mpRes"); if (!el) return;
    const tp = T().pick || {}, q = ($("#mpQ") || {}).value || "";
    let row = "";
    if (onl.q && onl.q === q.trim()) {
      if (onl.st === "busy") row = `<p class="mp-smsg busy">${esc(tp.searching || "…")}</p>`;
      else if (onl.st === "nom") row = `<button class="mp-r mp-nom" data-nom="1"><i class="mp-k">${ICON.pin}</i><b>${esc((tp.nom || "%s").replace("%s", q.trim()))}</b><small>${esc(tp.nomH || "")}</small></button>`;
      else if (onl.st === "none") row = `<p class="mp-smsg">${esc(tp.none || "")}</p>`;
      else if (onl.st === "err") row = `<p class="mp-smsg err">${esc(tp.err || "")}</p>`;
    }
    el.hidden = !results.length && !row;
    el.innerHTML = results.map((r, i) => (r.on && (i === 0 || !results[i - 1].on) && i > 0 ? `<p class="mp-rh">${esc(tp.online || "")}</p>` : "") +
      `<button class="mp-r${i === resI ? " on" : ""}" data-r="${i}"><i class="mp-k ${r.k}">${kindIcon(r)}</i><b>${esc(r.n)}</b><small>${esc(r.sub || "")}</small></button>`).join("") + row;
  }
  // çevrimdışı sonuçlar (ülke / şehir, anında) + çevrimiçi (sokak / adres / yer); aynı ad + yakın konum tekrar etmez
  function mergeRes() {
    const out = offR.slice(0, onl.r.length ? 5 : 8);
    for (const r of onl.r) {
      if (out.some((o) => !o.on && FM.norm(o.n) === FM.norm(r.n) && FM.hav([o.lon, o.lat], [r.lon, r.lat]) < 40)) continue;
      out.push(r); if (out.length >= 14) break;
    }
    results = out; resI = Math.min(resI, Math.max(0, results.length - 1));
  }
  async function online(q, src) {
    const FS = root.FluxStreet; if (!FS || !q) return;
    const my = ++gseq; onl = { q, r: [], st: "busy" }; mergeRes(); renderResults();
    try {
      const r = await FS.geocode(q, src, lang());
      if (my !== gseq) return;
      onl = { q, r: r.r.map((x) => placeLoc(x, lang())), st: r.r.length ? "" : "none", src };
    } catch (e) {
      if (my !== gseq) return;
      if (src === "photon") { FS.setPhotonDown(); onl = { q, r: [], st: "nom" }; } else onl = { q, r: [], st: "err" };
    }
    mergeRes(); renderResults();
  }
  function onType(q) {
    q = String(q || "").trim();
    offR = search(q, lang()); clearTimeout(geoT);
    if (onl.q !== q) onl = { q: "", r: [], st: "" };
    const FS = root.FluxStreet;
    if (FS && q.length >= 3 && !FM.parseLL(q)) {
      if (FS.photonDown()) onl = { q, r: [], st: "nom" };
      else geoT = setTimeout(() => online(q, "photon"), 600);
    }
    resI = 0; mergeRes(); renderResults();
  }
  const MAXL = 12;
  function addLoc(L, keep) {
    if (!L) return null;
    if (S.locs.length >= MAXL) { flashW((T().pick || {}).max || ""); return null; }
    const x = { id: S.lid++, k: L.k, lvl: L.lvl || lvlOf(L), tr: L.tr, en: L.en, lon: +L.lon, lat: +L.lat, iso: L.iso || "", bb: L.bb || null, sub: L.sub || "" };
    if (L.kind && L.kind !== "gen") x.kind = L.kind;
    if (L.to !== undefined) { x.to = L.to; x.ln = !!L.ln; }
    S.locs.push(x);
    if (!keep) { results = []; offR = []; onl = { q: "", r: [], st: "" }; renderResults(); const q = $("#mpQ"); if (q) q.value = ""; }
    changed();
    return x;
  }
  function changed() { save(); renderLocs(); rebuild(); renderCards(); osmLoad(); }
  function flashW(msg) { const w = $("#mpWarn"); if (!w) return; w.textContent = msg; clearTimeout(flashW.t); flashW.t = setTimeout(() => renderLocs(), 3500); }
  function renderCards() {
    const t = T(), el = $("#mpCards"); if (!el) return;
    el.innerHTML = FM.SCENES.concat(["street"]).map((id) => `<button class="mp-card${S.scene === id ? " on" : ""}" data-s="${id}"><span class="mp-pv"><canvas width="640" height="360"></canvas></span>` +
      `<span class="mp-ct"><i>${ICON[id]}</i><b>${esc((t.scenes && t.scenes[id] && t.scenes[id][0]) || id)}</b></span><small>${esc((t.scenes && t.scenes[id] && t.scenes[id][1]) || "")}</small></button>`).join("");
    // küçük resimler sırayla (arayüz donmasın)
    FM.SCENES.concat(["street"]).forEach((id, i) => setTimeout(() => cardDraw(id), 30 + i * 40));
  }
  function renderStyles() {
    const t = T(), el = $("#mpStyles"); if (!el) return;
    el.innerHTML = FM.STYLES.concat(["custom"]).map((k) => {
      const s = k === "custom" ? FM.style("custom", custOf(S)) : FM.STY[k], nm = (t.styles && t.styles[k]) || (k === "custom" ? "Özel" : k);
      return `<button class="mp-sw${S.style === k ? " on" : ""}${k === "custom" ? " mp-swc" : ""}" data-st="${k}" title="${esc(nm)}"><i style="--a:${s.sea};--b:${s.land};--c:${s.acc};--d:${s.line}"></i><span>${esc(nm)}</span></button>`;
    }).join("");
    renderCust();
  }
  // Özel renkler: main.js'in renk seçicisi (.cpick + #cpop); anahtar "map.<renk>" -> FluxMaps.getCol / setCol
  function renderCust() {
    const t = T(), el = $("#mpCust"); if (!el) return;
    const c = custOf(S), L = t.cust || {};
    el.innerHTML = `<div class="mp-ch"><b>${esc(L.h || "")}</b><small>${esc(S.style === "custom" ? (L.on || "") : (L.from || "").replace("%s", (t.styles && t.styles[S.style]) || S.style))}</small></div>` +
      `<div class="cpicks">${FM.CUST.map((k) => `<button class="cpick" data-k="map.${k}" title="${esc(L[k] || k)}"><i style="background:${c[k]}"></i><span>${esc(L[k] || k)}</span></button>`).join("")}</div>`;
  }
  function getCol(k) { return custOf(S)[k] || "#000000"; }
  let recolT = 0;
  function setCol(k, v) {
    v = FM.hex(v); if (!v || FM.CUST.indexOf(k) < 0) return;
    S.cust = custOf(S); S.cust[k] = v; if (k === "acc") S.cust.pin = v;
    S.style = "custom"; save();
    // canlı önizleme: geometri aynı, yalnız renkler
    const sty = FM.style("custom", custOf(S));
    if (M) { M.sty = sty; if (M.street || M.sx) M.pal = FM.streetPal(sty); if (M.g) M.g.sty = sty; if (!playing) frame(); }
    renderStyles();
    clearTimeout(recolT);
    recolT = setTimeout(() => { Object.keys(cardM).forEach((id) => { const c = cardM[id]; c.sty = sty; if (c.street || c.sx) c.pal = FM.streetPal(sty); if (c.g) c.g.sty = sty; cardDraw(id); }); }, 60);
  }
  function renderOpts() {
    const t = T(), el = $("#mpOpts"); if (!el) return;
    const d = dur();
    el.innerHTML = `<label class="mp-o"><span>${esc(t.dur || "")}</span><input type="range" id="mpDur" min="0.4" max="8" step="0.1" value="${d}"><em id="mpDurV">${d.toFixed(1)} s</em></label>` +
      `<div class="mp-o"><span>${esc(t.unit || "")}</span><div class="seg mp-seg">${["km", "mi"].map((u) => `<button data-unit="${u}" class="${S.unit === u ? "on" : ""}">${u}</button>`).join("")}</div></div>` +
      (streetWant(S) ? `<div class="mp-o"><span>${esc((t.sx || {}).radius || "")}</span><div class="seg mp-seg">${FM.OSM_R.map((r) => `<button data-sr="${r}" class="${sR(S) === r ? "on" : ""}">${r < 1000 ? r + " m" : r / 1000 + " km"}</button>`).join("")}</div></div>` : "") +
      `<div class="mp-tg">${(S.scene === "street" ? [["labels", t.labels]] : [["grid", t.grid], ["labels", t.labels], ["dist", t.dist]]).map((o) => `<label><input type="checkbox" data-opt="${o[0]}"${S[o[0]] !== false ? " checked" : ""}><span>${esc(o[1] || o[0])}</span></label>`).join("")}</div>`;
  }
  function renderAsp() { $$(".mp-asp button").forEach((b) => b.classList.toggle("on", b.dataset.asp === S.aspect)); }
  function build(pane) {
    const t = T();
    pane.innerHTML = `<div class="mp" id="mpRoot">
      <div class="mp-notice" id="mpPR" hidden></div>
      <div class="mp-stage"><div class="mp-cvw"><canvas id="mpCv" width="640" height="360" aria-label="map preview"></canvas>
        <div class="mp-asp">${Object.keys(ASP).map((a) => `<button data-asp="${a}">${a}</button>`).join("")}</div>
        <button class="mp-play" id="mpPlay" aria-label="Play"><svg class="pl" viewBox="0 0 20 20"><path d="M6.5 4.5v11l9-5.5z"/></svg><svg class="pa" viewBox="0 0 20 20"><path d="M6 4.5h2.8v11H6zM11.2 4.5H14v11h-2.8z"/></svg></button>
        <i class="mp-bar"><i id="mpBar"></i></i></div>
        <p class="mp-hint" id="mpHint"></p></div>
      <div class="mp-col">
        <div class="mp-search"><svg viewBox="0 0 20 20"><circle cx="8.5" cy="8.5" r="5"/><path d="m12.5 12.5 4 4"/></svg><input id="mpQ" type="text" autocomplete="off" spellcheck="false"><div class="mp-res" id="mpRes" hidden></div></div>
        <div class="mp-locs" id="mpLocs"></div><p class="mp-warn" id="mpWarn"></p><p class="mp-osm" id="mpOsm" hidden></p><div class="mp-nb" id="mpNb" hidden></div><div class="mp-street" id="mpStreet" hidden></div>
        <h4 class="mp-h" id="mpHScn"></h4><div class="mp-cards" id="mpCards"></div>
        <h4 class="mp-h" id="mpHSty"></h4><div class="mp-styles" id="mpStyles"></div><div class="mp-cust" id="mpCust"></div>
        <div class="mp-opts" id="mpOpts"></div>
        <div class="mp-out" id="mpOut"></div>
        <div class="mp-go"><button class="btn lime" id="mpGo"><span id="mpGoT"></span><svg viewBox="0 0 20 20"><path d="M6 14 14 6M7.5 6H14v6.5"/></svg></button><span class="mp-msg" id="mpMsg"></span></div>
        <p class="mp-src" id="mpSrc"></p>
      </div></div>`;
    wire(pane);
    built = true;
  }
  function texts() {
    const t = T();
    $("#mpQ").placeholder = t.searchPh || "";
    $("#mpHint").textContent = t.hint || "";
    $("#mpHScn").textContent = t.scenesH || ""; $("#mpHSty").textContent = t.stylesH || "";
    $("#mpGoT").textContent = (t.clip && t.clip.go) || t.go || "Create";
    $("#mpSrc").textContent = t.src || "";
    streetUI();
    const pr = $("#mpPR"); const isPR = !!(root.__adobe_cep__ && /PPRO/.test(String(hostApp()))); pr.hidden = !isPR; pr.textContent = t.prOnly || "";
  }
  function hostApp() { try { return JSON.parse(root.__adobe_cep__.getHostEnvironment()).appName; } catch (e) { return ""; } }
  function wire(pane) {
    const q = $("#mpQ", pane);
    q.addEventListener("input", () => onType(q.value));
    q.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { resI = Math.min(results.length - 1, resI + 1); renderResults(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { resI = Math.max(0, resI - 1); renderResults(); e.preventDefault(); }
      else if (e.key === "Enter") {
        e.preventDefault(); clearTimeout(geoT);
        if (results[resI]) addLoc(results[resI]);
        else if (q.value.trim().length >= 3 && root.FluxStreet) online(q.value.trim(), "nominatim"); // Nominatim: yalnız açık istekle (otomatik tamamlama yok)
      }
      else if (e.key === "Escape") { results = []; onl = { q: "", r: [], st: "" }; renderResults(); }
    });
    pane.addEventListener("click", (e) => {
      const r = e.target.closest("[data-r]"); if (r) { addLoc(results[+r.dataset.r]); return; }
      if (e.target.closest("[data-nom]")) { online(q.value.trim(), "nominatim"); return; }
      const dl = e.target.closest("[data-del]"); if (dl) { S.locs.splice(+dl.dataset.del, 1); changed(); return; }
      const up = e.target.closest("[data-up]"); if (up) { const i = +up.dataset.up; if (i > 0) { const x = S.locs[i]; S.locs[i] = S.locs[i - 1]; S.locs[i - 1] = x; changed(); } return; }
      const ln = e.target.closest("[data-ln]"); if (ln) { const x = S.locs[+ln.dataset.ln]; if (x) { x.ln = !x.ln; changed(); } return; }
      const rf = e.target.closest("[data-ref]"); if (rf) {
        const x = S.locs[+rf.dataset.ref], inp = e.target.classList.contains("mp-pname"), cur = nbRefLoc();
        if (x && !(inp && cur && cur.id === x.id)) { S.nbRef = x.id; save(); nbRes = null; renderLocs(); if (inp) { const q = $(`[data-lname="${rf.dataset.ref}"]`); if (q) q.focus(); } }
        return; }
      const nc = e.target.closest("[data-nbc]"); if (nc) { nbGo(nc.dataset.nbc); return; }
      const na = e.target.closest("[data-nba]"); if (na) { nbAdd(+na.dataset.nba); return; }
      const sr = e.target.closest("[data-sr]"); if (sr) { S.sR = +sr.dataset.sr; save(); renderOpts(); rebuild(); renderCards(); osmLoad(); return; }
      const c = e.target.closest(".mp-card"); if (c) { S.scene = c.dataset.s; S.dur = 0; save(); $$(".mp-card", pane).forEach((x) => x.classList.toggle("on", x === c)); renderOpts(); renderLocs(); rebuild(); play(true); osmLoad(); return; }
      const st = e.target.closest("[data-st]"); if (st) {
        const k = st.dataset.st;
        // hazır stil seçilince özel renkler ondan doldurulur (oradan ince ayar); "Özel" mevcut özel renkleri kullanır
        if (k !== "custom") S.cust = custOf({ style: k });
        S.style = k; save(); renderStyles(); rebuild(); renderCards(); return;
      }
      const a = e.target.closest("[data-asp]"); if (a) { S.aspect = a.dataset.asp; save(); renderAsp(); rebuild(); if (S.scene === "street" && root.FluxStreet) root.FluxStreet.load(); else osmLoad(); return; }
      const u = e.target.closest("[data-unit]"); if (u) { S.unit = u.dataset.unit; save(); renderOpts(); frame(); return; }
      if (e.target.closest("#mpPlay")) { play(!playing); return; }
      if (e.target.closest("#mpGo")) { go(); return; }
      const cd = e.target.closest("[data-cdur]"); if (cd) { S.clipDur = +cd.dataset.cdur || 0; save(); renderOut(); return; }
      if (!e.target.closest(".mp-search")) { results = []; renderResults(); }
    });
    pane.addEventListener("change", (e) => {
      if (e.target.id === "mpNbLine") { S.nbLine = e.target.checked; save(); return; }
      const o = e.target.dataset.opt; if (o) { S[o] = e.target.checked; save(); if (M && M.sx) rebuild(); else frame(); cardM = {}; renderCards(); }
    });
    pane.addEventListener("input", (e) => {
      const li = e.target.dataset && e.target.dataset.lname;
      if (li !== undefined && S.locs[+li]) { const x = S.locs[+li]; x.tr = x.en = e.target.value.slice(0, 70); save(); clearTimeout(nameT); nameT = setTimeout(() => { rebuild(); renderCards(); }, 250); return; }
      if (e.target.id === "mpDur") { S.dur = +e.target.value; save(); $("#mpDurV").textContent = S.dur.toFixed(1) + " s"; if (M) M.A = S.dur; frame(); renderOut(); } });
    pane.addEventListener("mouseover", (e) => { const c = e.target.closest(".mp-card"); if (c && hoverCard !== c.dataset.s) { hoverCard = c.dataset.s; cardT0 = performance.now(); cancelAnimationFrame(cardRaf); cardLoop(); } });
    pane.addEventListener("mouseout", (e) => { const c = e.target.closest(".mp-card"); if (c && !c.contains(e.relatedTarget)) { const id = hoverCard; hoverCard = null; cancelAnimationFrame(cardRaf); if (id) cardDraw(id); } });
    // haritaya tıkla: konum ekle (en yakın şehir, yoksa koordinat)
    $("#mpCv", pane).addEventListener("click", (e) => {
      if (M && M.street) { const cv = e.currentTarget, r = cv.getBoundingClientRect(); if (root.FluxStreet) root.FluxStreet.clickAt(M, (e.clientX - r.left) / r.width * M.W, (e.clientY - r.top) / r.height * M.H); return; }
      if (M && M.sx) { const cv = e.currentTarget, r = cv.getBoundingClientRect(); streetClick(M, (e.clientX - r.left) / r.width * M.W, (e.clientY - r.top) / r.height * M.H); return; }
      if (!M || !M.v || M.id === "fly" || M.id === "globe") return;
      const cv = e.currentTarget, r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * M.W, y = (e.clientY - r.top) / r.height * M.H;
      const ll = FM.inv(M.v, x, y), km = FM.kmPx(M.v) * 40, p = nearest(ll[0], ll[1], Math.max(15, km)), L = lang();
      addLoc(p ? toLoc({ k: "city", p }, L) : ptLoc(ll[0], ll[1], L));
    });
    root.addEventListener("resize", () => { if (M) { fit(); frame(); } });
  }
  // ---------------- AE'ye gönder ----------------
  // v5.2: tek çıktı Video klip. "Düzenlenebilir katmanlar" (jsx/maps.jsx) gerçek AE'de yüklenemediği için arayüzden kaldırıldı; kod goLayers'ta duruyor.
  function go() { return goClip(); }
  async function goLayers() {
    const t = T(), msg = $("#mpMsg"), Hh = host();
    const need = S.scene === "route" ? 2 : 1, isSt = S.scene === "street";
    if (isSt && !(root.FluxStreet && root.FluxStreet.hasData())) { msg.textContent = (t.st && t.st.noData) || ""; msg.className = "mp-msg err"; return; }
    if (!isSt && S.locs.length < need) { msg.textContent = need > 1 ? t.need2 : t.noLoc; msg.className = "mp-msg err"; return; }
    if (!Hh || !Hh.cep) { msg.textContent = t.noHost || ""; msg.className = "mp-msg warn"; return; }
    const it = root.I18N[lang()] || {};
    msg.textContent = it.working || "…"; msg.className = "mp-msg busy";
    const b = $("#mpGo"); b.classList.add("busy");
    try {
      await Hh.ensureHost();
      // maps.jsx yüklenemediyse (eskiden: sessizce "OK", hiçbir şey eklenmezdi) açık hata
      // v5.0.2: modül kayıtlı değilse burada doğrudan yeniden yüklenir (kendini onarır); olmazsa kesin tanı gösterilir
      const hasQ = "typeof Moraj === 'object' && Moraj.has ? Moraj.has('maps') : '0'";
      let has = String(await Hh.evalScript(hasQ) || "");
      let diag = "";
      if (has !== "1") {
        const r1 = String(await Hh.evalScript(Hh.loadSrc(Hh.extPath() + "/jsx/maps.jsx")) || "");
        has = String(await Hh.evalScript(hasQ) || "");
        if (Hh.resetMods) Hh.resetMods();
        const hv = String(await Hh.evalScript("typeof Moraj === 'object' ? String(Moraj.version) + ' · mods=' + (Moraj.mods ? Moraj.mods() : '?') : typeof Moraj") || "?");
        diag = "[yükleme: " + (r1 === "1" ? "tamam" : r1.replace(/^0\|/, "")) + " · host " + hv + " · " + Hh.extPath() + "]";
      }
      if (has !== "1") { const d = [diag, (Hh.modErr && Hh.modErr.maps) || "", Hh.hostErr || ""].filter(Boolean).join(" "); msg.textContent = (t.noMod || "maps.jsx") + (d ? " " + d : ""); msg.className = "mp-msg err"; altClip(msg); return; }
      const P = isSt ? root.FluxStreet.payload(S, lang()) : payload(S, lang());
      const res = String(await Hh.evalScript(`Moraj.run(${JSON.stringify(P)})`) || ""), parts = res.split("|");
      if (parts[0] === "OK") {
        const w = (parts[2] || "").split(",").filter(Boolean).map((x) => (it.warns && it.warns[x]) || x);
        msg.textContent = [t.done || "OK"].concat(w).join("  ·  "); msg.className = "mp-msg " + (w.length ? "warn" : "ok");
      } else {
        let m = (it.errors && it.errors[parts[1]]) || parts[1] || res;
        if (typeof m === "function") m = m(parts[2]);
        if (parts[1] === "EX") m = `${m} ${parts.slice(2).join("|")}`;
        msg.textContent = m; msg.className = "mp-msg err";
        if (parts[1] === "NO_MOD") altClip(msg);
      }
    } finally { b.classList.remove("busy"); }
  }
  // ---------------- Video klip (maps.jsx'e bağlı değil: js/prv-maps.js + js/prclip.js + host AE.clipImport) ----------------
  // "Düzenlenebilir katmanlar" modül hatası verirse: mesajın sonunda video yolunu öneren düğme
  function altClip(msg) {
    const tc = T().clip || {};
    msg.insertAdjacentHTML("beforeend", ` <span class="mp-alt-t">${esc(tc.altQ || "")}</span><button class="btn mp-alt" data-alt="clip">${esc(tc.alt || tc.go || "Video")}</button>`);
  }
  function autoDur() { return M && !M.empty && (M.street ? M.plan : M.sx ? M.P : M.v) ? root.FluxMapClip ? root.FluxMapClip.auto(FM.length(M.P, M.A)) : 0 : 0; }
  function renderOut() {
    const el = $("#mpOut"); if (!el) return;
    const t = T(), tc = t.clip || {}, a = autoDur();
    el.innerHTML = `<div class="mp-o mp-cdur"><span>${esc(tc.dur || "")}</span><div class="seg mp-seg">` +
        [0, 5, 8, 10, 15].map((v) => `<button data-cdur="${v}" class="${(+S.clipDur || 0) === v ? "on" : ""}">${v ? v + " " + esc(tc.s || "s") : esc(tc.auto || "Auto") + (a ? ` · ${a.toFixed(1)} ${esc(tc.s || "s")}` : "")}</button>`).join("") + `</div></div>` +
      `<p class="mp-outh">${esc(tc.hClip || "")}</p>`;
  }
  // panelde çizilen harita için anlık durum (PRCLIP önbellek anahtarı da budur)
  function clipPayload() {
    const L = lang(), id = S.scene, en = L === "en";
    const st = { scene: id, locs: (S.locs || []).map((x) => { const o = { k: x.k, lvl: lvlOf(x), tr: x.tr, en: x.en, lon: +x.lon, lat: +x.lat, iso: x.iso || "", bb: x.bb || null, sub: x.sub || "" }; if (x.id !== undefined) o.id = x.id; if (x.kind) o.kind = x.kind; if (x.to !== undefined) { o.to = x.to; o.ln = !!x.ln; } return o; }),
      style: S.style === "custom" || FM.STY[S.style] ? S.style : "dark", cust: custOf(S), dur: +S.dur || 0, unit: S.unit === "mi" ? "mi" : "km", grid: S.grid !== false, labels: S.labels !== false, dist: S.dist !== false, sR: sR(S) };
    let name = "", street = null;
    // sokak ölçeği: önbellek anahtarı veriyle değişsin (veri gelmeden çizilen ülke ölçeği klibi yeniden kullanılmasın)
    if (id !== "street" && streetWant(st) && root.FluxStreet) { const d = root.FluxStreet.data(); street = { key: (d && d.key) || "", lay: Object.assign({}, root.FluxStreet.state().lay) }; }
    if (id === "street" && root.FluxStreet) {
      const SS = root.FluxStreet.state(), d = root.FluxStreet.data();
      street = { key: (d && d.key) || "", R: SS.R, cam: !!SS.cam, lay: Object.assign({}, SS.lay), pins: SS.pins.map((p) => ({ n: p.n, kind: p.kind, lat: p.lat, lon: p.lon })) };
      name = SS.pins.length ? SS.pins[0].n + (SS.pins.length > 1 ? " +" + (SS.pins.length - 1) : "") : "";
    } else {
      const nm = st.locs.map((x) => (en ? x.en : x.tr) || "");
      if (id === "route" || id === "fly") name = nm.slice(0, 3).join(" → ") + (nm.length > 3 ? " …" : "");
      else if (id === "pin") name = nm.slice(0, 3).join(", ") + (nm.length > 3 ? " …" : "");
      else if (id === "country") { const c = st.locs[0] && countryLoc(st.locs[0], L); name = c ? c.n : nm[0] || ""; }
      else name = nm[0] || "";
    }
    return { id, lang: L, st, street, name };
  }
  // sokak: veri komp oranındaki görünümü karşılamıyorsa önizleme oranını komp'a yaklaştırıp veriyi tazele
  async function streetFit(I) {
    const FS = root.FluxStreet; if (!FS) return;
    const r = (+I.w || 1920) / (+I.h || 1080);
    if (S.scene !== "street") {
      if (!streetWant(S)) return;
      const U = usedLocs(S).map((x) => ({ lat: +x.lat, lon: +x.lon }));
      if (FS.sceneCovers(U, sR(S), r)) return;
      await FS.load(false, r); // veri komp oranındaki kadrajı da kapsasın
      return;
    }
    if (FS.covers(FS.data(), FS.view(r))) return;
    const a = r > 1.2 ? "16:9" : r < 0.83 ? "9:16" : "1:1";
    if (S.aspect !== a) { S.aspect = a; save(); renderAsp(); rebuild(); }
    await FS.load();
  }
  async function goClip() {
    const t = T(), tc = t.clip || {}, msg = $("#mpMsg"), Hh = host(), C = root.PRCLIP, MC = root.FluxMapClip;
    const need = S.scene === "route" ? 2 : 1, isSt = S.scene === "street";
    const say = (s, k) => { msg.textContent = s; msg.className = "mp-msg " + k; };
    if (isSt && !(root.FluxStreet && root.FluxStreet.hasData())) return say((t.st && t.st.noData) || "", "err");
    if (!isSt && S.locs.length < need) return say(need > 1 ? t.need2 : t.noLoc, "err");
    if (!Hh || !Hh.cep) return say(t.noHost || "", "warn");
    if (!C || !MC) return say(tc.noCore || "", "err");
    if (C.busy()) return;
    const it = root.I18N[lang()] || {}, b = $("#mpGo");
    b.classList.add("busy"); say(tc.prep || "…", "busy");
    let last = 0;
    try {
      const res = await MC.run({
        dur: +S.clipDur || 0, prepare: streetFit,
        onProgress: (u) => { const now = Date.now(); if (now - last > 80 || u >= 1) { last = now; say(typeof tc.prog === "function" ? tc.prog(Math.round(u * 100)) : Math.round(u * 100) + "%", "busy"); } },
        onImport: () => say(tc.importing || "…", "busy")
      });
      const parts = res.split("|");
      if (parts[0] === "OK") {
        const w = (parts[2] || "").split(",").filter(Boolean).map((x) => (it.warns && it.warns[x]) || x);
        say([tc.done || t.done || "OK"].concat(w).join("  ·  "), w.length ? "warn" : "ok");
      } else {
        let m = (tc.errors && tc.errors[parts[1]]) || (it.errors && it.errors[parts[1]]) || parts[1] || res;
        if (typeof m === "function") m = m(parts.slice(2).join("|"));
        if (parts[1] === "EX") m = `${m} ${parts.slice(2).join("|")}`;
        say(m, parts[1] === "CLIP_CANCEL" ? "warn" : "err");
      }
    } catch (e) { say(String((e && e.message) || e), "err"); }
    finally { b.classList.remove("busy"); }
  }
  // main.js render() her çağrıldığında (dil / sekme değişimi)
  function render() {
    if (!doc) return;
    const pane = $('.pane[data-pane="maps"]'); if (!pane) return;
    if (!built) build(pane);
    texts();
    doc.body.classList.toggle("tab-maps", pane.classList.contains("on"));
    if (!pane.classList.contains("on")) { play(false); return; }
    if (!S.locs) S.locs = defLocs();
    S.locs.forEach((x) => { if (x.id === undefined) x.id = S.lid++; });
    // dil değiştiyse adlar
    S.locs.forEach((L) => { if (L.k === "city" || L.k === "country") { const c = L.k === "country" ? data().byIso[L.iso] : null; L.sub = c ? (lang() === "en" ? "Country" : "Ülke") : L.sub; } });
    renderLocs(); renderStyles(); renderOpts(); renderAsp(); renderCards();
    rebuild(); osmLoad();
  }
  // Sokak verisi geldiğinde (maps-street.js): önizleme + kart
  function refresh() {
    if (!built) return;
    if (S.scene === "street") { rebuild(); delete cardM.street; cardDraw("street"); return; }
    if (streetWant(S)) { const was = M && M.sx; rebuild(); renderCards(); if (!was && M && M.sx) play(true); }
    osmStat();
  }
  root.FluxMaps = { render, search, payload, model, draw, clipPayload, goClip, goLayers, countryAt, nearest, data, state: () => S, getCol, setCol, custOf, refresh, frame: () => frame(),
    streetSrc, streetWant, osmStat, placeLoc, addLoc, online, nbGo, nbAdd, nbState: () => nb, playing: () => playing };
  // main.js ilk render()'ı bu dosyadan önce çalışır: sekme açıksa burada kur
  if (doc) setTimeout(render, 0);
})(typeof window !== "undefined" ? window : this);
