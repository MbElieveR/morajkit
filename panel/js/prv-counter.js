/* FLUX v4.9 — Premiere "Hazır Klip": Sayaç öğeleri (K.counter, 13 öğe) canvas çizicisi.
 * Sözleşme: tools/PRCLIP-API.md. AE sürümü jsx/counter.jsx + jsx/host.jsx AE.MSB (ölçüler) ile aynı yerleşim, süre ve eğriler.
 * P = main.js payload("counter"): from, to, dur (sayma süresi), dec, pre, suf, label, sep, color, ink, lang, pace.
 * Sayma eğrisi AE ile aynı (ease-out expo, 0.3 sn gecikme); süre sayaçları gerçek zamanlı (doğrusal).
 * Çıkış: P.mode "both" / "out" (ya da P.out === true) ise görünme animasyonları sonda tersine oynar (değer sabit kalır).
 */
(function (root) {
  "use strict";
  /* ---- ortak yardımcılar (prv-shape / prv-counter / prv-loc dosyalarında birebir aynı blok) ---- */
  const U = root.PRV_U1 || (root.PRV_U1 = (function () {
    function cubic(x1, y1, x2, y2) {
      const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
      const X = (t) => ((ax * t + bx) * t + cx) * t, Y = (t) => ((ay * t + by) * t + cy) * t;
      return (x) => {
        if (x <= 0) return 0; if (x >= 1) return 1;
        let lo = 0, hi = 1, t = x;
        for (let j = 0; j < 30; j++) { t = (lo + hi) / 2; if (X(t) < x) lo = t; else hi = t; }
        return Y(t);
      };
    }
    // host.jsx CURVES ile aynı (AE etki değerlerinin karşılığı)
    const EZ = { kin: cubic(0.33, 0, 0.2, 1), kinStrong: cubic(0.2, 0, 0.1, 1), decel: cubic(0, 0, 0.2, 1), accel: cubic(0.8, 0, 1, 1),
      easy: cubic(0.33, 0, 0.67, 1), linear: (x) => Math.min(1, Math.max(0, x)), glide: cubic(0.12, 0, 0.25, 1) };
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const lerp = (a, b, f) => (Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * f) : a + (b - a) * f);
    // Anahtar kareler: K = [[t, v], ...] (v sayı ya da dizi); her aralık aynı eğriyle
    function kf(t, K, e) {
      if (t <= K[0][0]) return K[0][1];
      const fn = EZ[e] || EZ.kin;
      for (let i = 0; i < K.length - 1; i++) {
        const a = K[i], b = K[i + 1];
        if (t < b[0]) return lerp(a[1], b[1], fn((t - a[0]) / Math.max(1e-6, b[0] - a[0])));
      }
      return K[K.length - 1][1];
    }
    const prog = (t, a, d, e) => (EZ[e] || EZ.kin)(clamp((t - a) / Math.max(1e-6, d), 0, 1));
    function hex(h, def) {
      const m = /^#?([0-9a-f]{6})$/i.exec(String(h || "")) || /^#?([0-9a-f]{6})$/i.exec(def || "#FFFFFF");
      const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255];
    }
    const rgba = (c, a) => { const v = Array.isArray(c) ? c : hex(c); return `rgba(${Math.round(v[0])},${Math.round(v[1])},${Math.round(v[2])},${a === undefined ? 1 : a})`; };
    const mixc = (a, b, f) => { const x = Array.isArray(a) ? a : hex(a), y = Array.isArray(b) ? b : hex(b); return x.map((v, i) => v + (y[i] - v) * f); };
    // ---- yollar: örneklenmiş çoklu doğru (uzunluk tabanlı kırpma = AE Trim Paths) ----
    function path(pts, closed) {
      const p = closed ? pts.concat([pts[0]]) : pts.slice(), c = [0];
      for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
      return { p, c, L: c[c.length - 1], closed: !!closed };
    }
    function pointAt(P, d) {
      const p = P.p, c = P.c; if (d <= 0) return p[0].slice(); if (d >= P.L) return p[p.length - 1].slice();
      let lo = 0, hi = c.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] < d) lo = m; else hi = m; }
      const f = (d - c[lo]) / Math.max(1e-9, c[hi] - c[lo]);
      return [p[lo][0] + (p[hi][0] - p[lo][0]) * f, p[lo][1] + (p[hi][1] - p[lo][1]) * f];
    }
    function subPts(P, a, b) {
      const da = clamp(a, 0, 1) * P.L, db = clamp(b, 0, 1) * P.L; if (db - da <= 1e-6) return null;
      const out = [pointAt(P, da)];
      for (let i = 0; i < P.p.length; i++) if (P.c[i] > da && P.c[i] < db) out.push(P.p[i]);
      out.push(pointAt(P, db)); return out;
    }
    function trace(g, pts, closed) { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (closed) g.closePath(); }
    // Çizgi (a..b kesri), yuvarlak uç / birleşim (AE sStroke gibi)
    function stroke(g, P, col, w, a, b, alpha) {
      if (a === undefined) { a = 0; b = 1; }
      const full = a <= 0 && b >= 1, pts = full ? P.p : subPts(P, a, b); if (!pts) return;
      g.save(); if (alpha !== undefined) g.globalAlpha *= clamp(alpha, 0, 1);
      g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = w; g.strokeStyle = typeof col === "string" ? col : rgba(col);
      trace(g, pts, full && P.closed); g.stroke(); g.restore();
    }
    function fill(g, P, col, alpha) {
      g.save(); if (alpha !== undefined) g.globalAlpha *= clamp(alpha, 0, 1);
      g.fillStyle = typeof col === "string" ? col : rgba(col); trace(g, P.p, true); g.fill(); g.restore();
    }
    const sample = (fn, n, closed) => { const a = []; const m = closed ? n : n + 1; for (let i = 0; i < m; i++) a.push(fn(i / n)); return a; };
    // AE elips yolu: tepeden başlar, saat yönünde
    const ellipse = (rx, ry, cx, cy, n) => sample((u) => [(cx || 0) + Math.sin(u * 2 * Math.PI) * rx, (cy || 0) - Math.cos(u * 2 * Math.PI) * ry], n || 96, true);
    function rrect(w, h, r, cx, cy) {
      cx = cx || 0; cy = cy || 0; r = Math.max(0, Math.min(r || 0, w / 2, h / 2));
      const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, pts = [[cx, y0]];
      const arc = (ox, oy, a0) => { for (let i = 0; i <= 8; i++) { const a = a0 + i / 8 * Math.PI / 2; pts.push([ox + Math.cos(a) * r, oy + Math.sin(a) * r]); } };
      arc(x1 - r, y0 + r, -Math.PI / 2); arc(x1 - r, y1 - r, 0); arc(x0 + r, y1 - r, Math.PI / 2); arc(x0 + r, y0 + r, Math.PI);
      return pts;
    }
    function bez(p0, c1, c2, p3, n) {
      const a = []; for (let i = 0; i <= n; i++) { const t = i / n, m = 1 - t;
        a.push([m * m * m * p0[0] + 3 * m * m * t * c1[0] + 3 * m * t * t * c2[0] + t * t * t * p3[0], m * m * m * p0[1] + 3 * m * m * t * c1[1] + 3 * m * t * t * c2[1] + t * t * t * p3[1]]); }
      return a;
    }
    const tf = (pts, o) => { // ölçek / dönüş / öteleme (önce ölçek, sonra dönüş, sonra öteleme)
      const s = o.s === undefined ? 1 : o.s, sx = o.sx === undefined ? s : o.sx, sy = o.sy === undefined ? s : o.sy, r = (o.r || 0) * Math.PI / 180, c = Math.cos(r), n = Math.sin(r);
      return pts.map((q) => { const x = q[0] * sx, y = q[1] * sy; return [x * c - y * n + (o.x || 0), x * n + y * c + (o.y || 0)]; });
    };
    // ---- yazı ----
    const fontOf = (o) => (o && o.font) || '"Hakimi", "Segoe UI", sans-serif';
    const bodyOf = (o) => '"Hakimi", ' + fontOf(o);
    const CAP = 0.358; // büyük harf / rakam yüksekliğinin yarısı (em), AE ile aynı
    function tw(g, s, size, fam, w, track) {
      g.font = `${w || 700} ${size}px ${fam}`;
      const sp = (track || 0) * size; return g.measureText(String(s)).width + (sp ? sp * Math.max(0, String(s).length - 1) : 0);
    }
    // y = yazının dikey ortası (AE anchor gibi); al: "left" | "center" | "right"; track: em cinsinden harf aralığı
    function text(g, s, x, y, size, fam, w, col, al, track, alpha) {
      s = String(s); if (!s) return 0;
      const W = tw(g, s, size, fam, w, track), base = y + CAP * size;
      let x0 = al === "left" ? x : al === "right" ? x - W : x - W / 2;
      g.save(); if (alpha !== undefined) g.globalAlpha *= clamp(alpha, 0, 1);
      g.font = `${w || 700} ${size}px ${fam}`; g.fillStyle = typeof col === "string" ? col : rgba(col); g.textBaseline = "alphabetic";
      if (!track) { g.textAlign = "left"; g.fillText(s, x0, base); }
      else { g.textAlign = "left"; const sp = track * size; for (const ch of s) { g.fillText(ch, x0, base); x0 += g.measureText(ch).width + sp; } }
      g.restore(); return W;
    }
    // Sabit tohumlu sözde rastgele [0, 1) (host.jsx AE.rnd ile aynı)
    const rnd = (i, s) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
    // Parça çiz: kaydır / ölçekle / döndür (orijin = çapa), alfa çarpanlı
    function part(g, o, fn) {
      if (o.a !== undefined && o.a <= 0.001) return;
      const s = o.s === undefined ? 1 : o.s, sx = o.sx === undefined ? s : o.sx, sy = o.sy === undefined ? s : o.sy;
      if (Math.abs(sx) < 1e-4 || Math.abs(sy) < 1e-4) return;
      g.save(); if (o.a !== undefined) g.globalAlpha *= clamp(o.a, 0, 1);
      g.translate((o.x || 0) + (o.ax || 0), (o.y || 0) + (o.ay || 0)); if (o.r) g.rotate(o.r * Math.PI / 180); g.scale(sx, sy);
      g.translate(-(o.ax || 0), -(o.ay || 0)); fn(); g.restore();
    }
    const wantsOut = (P) => !!P && (P.mode === "both" || P.mode === "out" || P.out === true);
    // Zaman çizelgesi: giriş (inLen) + bekleme + isteğe bağlı çıkış (girişin hızlı tersi). build(g, c): c.ti giriş saati, c.ta gerçek saat
    function clip(spec) {
      return {
        dur: spec.dur,
        draw(g, t, o) {
          const W = o.W || 1920, H = o.H || 1080, P = spec.P || o.P || {}, D = o.dur || spec.dur;
          const k = (spec.unit ? spec.unit(W, H) : Math.min(W, H) / 1080) * (spec.size || 1);
          let ti = t, alpha = 1, u = 0;
          const out = spec.out !== undefined ? spec.out : (!spec.transient && wantsOut(P));
          if (out) {
            const O = Math.min(Math.max(0.35, spec.inLen * 0.55), D * 0.3, spec.outMax || 0.9), t0 = D - O;
            if (t >= t0) { u = clamp((t - t0) / O, 0, 1); ti = spec.inLen * (1 - u); alpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1; }
          }
          g.save(); g.translate(W / 2, H / 2); g.scale(k, k); g.globalAlpha *= alpha;
          spec.build(g, { ti, ta: t, u, k, W: W / k, H: H / k, P, o, D });
          g.restore();
        }
      };
    }
    function loadFonts() {
      try { if (root.document && document.fonts) [500, 600, 700, 800].forEach((w) => document.fonts.load(`${w} 40px "Hakimi"`).catch(() => null)); } catch (e) { }
    }
    return { cubic, EZ, clamp, lerp, kf, prog, hex, rgba, mixc, path, pointAt, subPts, trace, stroke, fill, sample, ellipse, rrect, bez, tf,
      fontOf, bodyOf, CAP, tw, text, rnd, part, wantsOut, clip, loadFonts };
  })());
  /* ---- ortak yardımcılar sonu ---- */
  /* ---- v5.5 prcust: Özelleştir değerleri (P.cx) + yazı tipi çözümü + PRV_PARAMS ortak alanları
   *      (prv-text / prv-typo / prv-shape / prv-counter / prv-loc dosyalarında birebir aynı blok) ---- */
  const CX = root.PRV_CX || (root.PRV_CX = (function () {
    const HW = { hairline: [100, "Hakimi Hairline"], thin: [100], extralight: [200], ultralight: [200], light: [300], regular: [400], book: [400], normal: [400], roman: [400],
      medium: [500], demibold: [600], semibold: [600], bold: [700], extrabold: [800], ultrabold: [800], heavy: [800], black: [900], extrablack: [900, "Hakimi ExtraBlack"], ultrablack: [900, "Hakimi ExtraBlack"] };
    const has = (P, k) => !!(P && P.cx && typeof P.cx === "object" && P.cx[k] !== undefined && P.cx[k] !== null);
    const get = (P, k, d) => (has(P, k) ? P.cx[k] : d);
    const num = (P, k, d, lo, hi) => {
      let v = has(P, k) && P.cx[k] !== "" ? Number(P.cx[k]) : Number(d);
      if (!isFinite(v)) v = Number(d) || 0;
      if (lo !== undefined) v = Math.max(lo, v); if (hi !== undefined) v = Math.min(hi, v);
      return v;
    };
    const hex6 = (v) => { const s = String(v || "").trim(); return /^#?[0-9a-f]{6}$/i.test(s) ? ("#" + s.replace(/^#/, "")).toUpperCase() : ""; };
    const col = (P, k, d) => hex6(get(P, k, "")) || hex6(d) || d;
    const bool = (P, k, d) => { const v = get(P, k, d); return v === true || v === 1 || v === "1" || v === "on" || v === "true"; };
    // Yazı tipi değeri -> { w, fam (CSS aile listesi, sonda base), it (italik), ps }
    //   "ZTHakimi-Black" / "Hakimi Bold" (Hakimi ağırlıkları + lisanslı alt kümeler) | sistem fontu "Arial-BoldMT", "Segoe UI Semibold", "Georgia"
    const STY = /[-\s]?(Hairline|Thin|ExtraLight|UltraLight|Light|Regular|Book|Normal|Roman|Medium|DemiBold|SemiBold|Bold|ExtraBold|UltraBold|Heavy|Black|ExtraBlack|UltraBlack)?[-\s]?(Italic|Oblique)?$/i;
    function font(v, base, dw) {
      base = base || '"Hakimi", "Segoe UI", sans-serif';
      const s = String(v || "").replace(/["\;{}]/g, "").trim();
      if (!s) return { w: dw || 700, fam: base, it: false, ps: "" };
      const h = /^(?:ZT)?Hakimi(?:[-\s]?([A-Za-z]+))?$/i.exec(s);
      if (h) { const q = HW[String(h[1] || "regular").toLowerCase()] || HW.regular; return { w: q[0], fam: (q[1] ? `"${q[1]}", ` : "") + '"Hakimi", ' + base, it: false, ps: s }; }
      const t = s.replace(/(MT|PS)$/, ""), m = STY.exec(t), styled = !!(m && (m[1] || m[2]));
      const fam = styled ? t.slice(0, m.index).trim() : t, q = (m && m[1] && HW[m[1].toLowerCase()]) || [styled ? 400 : (dw || 400)];
      return { w: q[0], fam: `"${s}", ` + (fam && fam !== s ? `"${fam}", ` : "") + base, it: !!(m && m[2]), ps: s };
    }
    const css = (f, px) => `${f.it ? "italic " : ""}${f.w} ${(+px).toFixed(2)}px ${f.fam}`;
    // Ortak "Genel" alanları: animasyon modu, hız, opaklık (hız / opaklık js/prclip.js'te uygulanır)
    function gen(P, o) {
      o = o || {};
      const G = { g: "Genel", ge: "General" }, out = [];
      if (!o.noMode) out.push(Object.assign({ k: "mode", t: "select", tr: "Animasyon", en: "Animation", opts: [["in", "Giriş", "In"], ["both", "Giriş + Çıkış", "In + Out"]],
        def: P && (P.mode === "both" || P.mode === "out" || P.out === true) ? "both" : "in" }, G));
      out.push(Object.assign({ k: "spd", t: "num", tr: "Hız", en: "Speed", def: 100, min: 25, max: 400, step: 5, unit: "%" }, G));
      out.push(Object.assign({ k: "op", t: "num", tr: "Opaklık", en: "Opacity", def: 100, min: 0, max: 100, step: 1, unit: "%" }, G));
      return out;
    }
    // P.cx.mode -> P.mode (renderer'lar eski alanı okur)
    const mode = (P, d) => { const m = get(P, "mode", d); return m === "both" || m === "out" ? m : "in"; };
    return { has, get, num, col, bool, font, css, gen, mode, hex6, HW };
  })());
  const PRM = (root.PRV_PARAMS = root.PRV_PARAMS || {});
  /* ---- v5.5 prcust ortak blok sonu ---- */

  const { clamp, kf, prog, rgba, path, stroke, fill, ellipse, rrect, tf, text, tw, part, clip, CAP } = U;

  // presets.js / counter.jsx DEF ile aynı varsayılanlar
  const DEF = {
    ct_basic: { from: 0, to: 38535 }, ct_label: { from: 0, to: 576, label: "GÖRÜNTÜLENME", labelEn: "VIEWS" },
    ct_price: { from: 0, to: 99, label: "Temel Paket", labelEn: "Basic Plan", pre: "₺", preEn: "$" }, ct_percent: { from: 0, to: 87, suf: "%" },
    ct_rating: { from: 0, to: 4.6, dec: 1 }, ct_timer: { from: 0, to: 5 }, ct_countdown: { from: 10, to: 0 },
    ct_progress: { from: 0, to: 5, label: "Sponsorlu bölüm", labelEn: "Sponsored segment" },
    ms_area: { from: 0, to: 1250, label: "TOPLAM ALAN", labelEn: "TOTAL AREA", unit: "m²" },
    ms_height: { from: 0, to: 96, label: "YÜKSEKLİK", labelEn: "HEIGHT", unit: "m" },
    ms_floors: { from: 0, to: 32, label: "", unit: "KAT", unitEn: "FLOORS" },
    ms_dist: { from: 0, to: 2.4, dec: 1, label: "MESAFE", labelEn: "DISTANCE", unit: "km" },
    ms_price: { from: 0, to: 45000, label: "BAŞLANGIÇ FİYATI", labelEn: "STARTING FROM", pre: "₺", preEn: "$", unit: "/ m²" }
  };
  const num = (v, d) => { const n = Number(v); return (v === null || v === undefined || v === "" || isNaN(n)) ? d : n; };
  const str = (v, d) => (v === null || v === undefined ? d : String(v));
  function fmt(v, n, sep, dp) {
    const s = Math.abs(v).toFixed(n), p = s.split("."); let i = p[0], o = "";
    while (i.length > 3) { o = sep + i.substr(i.length - 3) + o; i = i.substr(0, i.length - 3); }
    o = i + o;
    return (v < 0 && Number(s) !== 0 ? "-" : "") + o + (n > 0 ? dp + p[1] : "");
  }
  const p2 = (x) => (x < 10 ? "0" : "") + x;
  // AE valExpr: ease-out expo
  const expo = (t) => (t >= 1 ? 1 : (1 - Math.pow(2, -10 * t)) / (1 - Math.pow(2, -10)));
  // Giriş: ölçek from -> 1 (kin), opaklık (easy, 0.6 d)
  const pop = (ti, t, d, from) => ({ s: kf(ti, [[t, from], [t + d, 1]], "kin"), a: kf(ti, [[t, 0], [t + d * 0.6, 1]], "easy") });
  const fadeUp = (ti, t, d, dy) => ({ y: kf(ti, [[t, dy], [t + d, 0]], "kin"), a: kf(ti, [[t, 0], [t + d * 0.7, 1]], "easy") });
  const fade = (ti, t, d, to) => kf(ti, [[t, 0], [t + d, to === undefined ? 1 : to]], "easy");

  const IT = {};
  // ---- Sayılar ----
  IT.ct_basic = (B) => ({
    inLen: 0.4, nat: 0.3 + B.dur,
    build(g, c) { const q = pop(c.ti, 0, 0.35 * B.p, 0.92); part(g, { s: q.s, a: q.a }, () => text(g, B.val(c.ta, 0.3), 0, 0, 118.8, B.F, B.w(700), B.ink, "center")); }
  });
  IT.ct_label = (B) => ({
    inLen: 0.6, nat: 0.3 + B.dur,
    build(g, c) {
      const p = B.p, q = pop(c.ti, 0, 0.35 * p, 0.85), sx = kf(c.ti, [[0.12 * p, 0], [0.5 * p, 1]], "kin"), l = pop(c.ti, 0.15 * p, 0.4 * p, 0.85);
      part(g, { y: -25, s: q.s, a: q.a }, () => text(g, B.val(c.ta, 0.3), 0, 0, 118.8, B.F, B.w(700), B.ink, "center"));
      part(g, { y: 40, sx, sy: 1 }, () => fill(g, path(rrect(70, 5, 2.5), true), B.acc));
      part(g, { y: 75, s: l.s, a: l.a }, () => text(g, B.label, 0, 0, 30, B.F, B.w(500), B.ink, "center", 0.3));
    }
  });
  IT.ct_price = (B) => ({
    inLen: 0.75, nat: 0.4 + B.dur,
    build(g, c) {
      const p = B.p, T = fadeUp(c.ti, 0, 0.4 * p, 30), O = fadeUp(c.ti, 0.12 * p, 0.4 * p, 30), X = fadeUp(c.ti, 0.24 * p, 0.45 * p, 30);
      part(g, { y: -130 + T.y, a: T.a }, () => text(g, B.label, 0, 0, 44, B.H, B.w(800), B.acc, "center", 0.02));
      part(g, { y: -72 + O.y, a: kf(c.ti, [[0.12 * p, 0], [0.4 * p, 0.75]], "easy") }, () => text(g, B.en ? "Only" : "Sadece", 0, 0, 30, B.F, B.w(500), B.ink, "center", 0.06));
      part(g, { y: 30 + X.y, a: X.a }, () => text(g, B.val(c.ta, 0.4), 0, 0, 140.4, B.F, B.w(700), B.ink, "center"));
    }
  });
  IT.ct_percent = (B) => {
    const R = 190, ring = path(ellipse(R, R, 0, 0, 160), true);
    return {
      inLen: 0.45, nat: 0.3 + B.dur,
      build(g, c) {
        const q = pop(c.ti, 0, 0.4 * B.p, 0.8), n = pop(c.ti, 0.08 * B.p, 0.35 * B.p, 0.85), v = clamp(B.raw(c.ta, 0.3), 0, 100) / 100;
        part(g, { s: q.s, a: q.a }, () => { stroke(g, ring, B.zem || B.acc, 22, 0, 1, 0.2); g.lineCap = "round"; stroke(g, ring, B.acc, 22, 0, v); });
        part(g, { s: n.s, a: n.a }, () => text(g, B.val(c.ta, 0.3), 0, 0, 97.2, B.F, B.w(700), B.ink, "center"));
      }
    };
  };
  IT.ct_rating = (B) => {
    const R = 72, pts = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * 0.48 : R; pts.push([Math.cos(a) * r, Math.sin(a) * r + 6]); }
    const st = path(pts, true);
    return {
      inLen: 0.6, nat: 0.3 + B.dur,
      build(g, c) {
        const p = B.p, s = kf(c.ti, [[0, 0], [0.25 * p, 1.25], [0.42 * p, 0.94], [0.55 * p, 1]], "easy"), r = kf(c.ti, [[0, -40], [0.45 * p, 0]], "kin");
        part(g, { x: -105, s, r }, () => { fill(g, st, B.acc); g.save(); g.lineJoin = "round"; g.lineWidth = 7; g.strokeStyle = rgba(B.acc); U.trace(g, st.p, true); g.stroke(); g.restore(); });
        const q = pop(c.ti, 0.1 * p, 0.35 * p, 0.9);
        part(g, { x: -15, s: q.s, a: q.a }, () => text(g, B.val(c.ta, 0.3), 0, 0, 129.6, B.F, B.w(700), B.ink, "left"));
      }
    };
  };
  // ---- Süreler (doğrusal) ----
  const lin = (B, ta, delay) => clamp((ta - delay) / B.tdur, 0, 1);
  IT.ct_timer = (B) => {
    const W = 420;
    return {
      inLen: 0.45, nat: 0.3 + B.tdur,
      build(g, c) {
        const t = lin(B, c.ta, 0.3), r = B.from + (B.to - B.from) * t, cc = Math.floor(Math.max(r, 0) * 100 + 0.000001);
        const mm = Math.floor(cc / 6000), ss = Math.floor(cc / 100) % 60; // Biçim (AE ile aynı): 0 dk:sn.sl, 1 dk:sn, 2 sa:dk:sn
        const s = B.fmt === 1 ? p2(mm) + ":" + p2(ss) : B.fmt === 2 ? p2(Math.floor(mm / 60)) + ":" + p2(mm % 60) + ":" + p2(ss) : p2(mm) + ":" + p2(ss) + "." + p2(cc % 100), q = pop(c.ti, 0, 0.35 * B.p, 0.92);
        part(g, { y: -15, s: q.s, a: q.a }, () => text(g, s, 0, 0, 118.8, B.F, B.w(700), B.ink, "center"));
        part(g, { a: fade(c.ti, 0.1 * B.p, 0.3 * B.p) }, () => {
          fill(g, path(rrect(W, 6, 3, 0, 85), true), B.zem || B.ink, 0.18);
          if (t > 0) fill(g, path(rrect(W * t, 6, Math.min(3, W * t / 2), -W / 2 + W * t / 2, 85), true), B.acc);
        });
      }
    };
  };
  IT.ct_countdown = (B) => {
    const R = 210, ring = path(ellipse(R, R, 0, 0, 160), true);
    return {
      inLen: 0.45, nat: 0.3 + B.tdur,
      build(g, c) {
        const a = B.from, b = B.to, t = lin(B, c.ta, 0.3), r = a + (b - a) * t;
        const u = a > b ? Math.ceil(r - 0.0001) : Math.floor(r + 0.0001), qv = Math.max(Math.abs(u), 0);
        const s = (u < 0 ? "-" : "") + (B.fmt === 1 ? "" + qv : B.fmt === 2 ? p2(Math.floor(qv / 3600)) + ":" + p2(Math.floor(qv / 60) % 60) + ":" + p2(qv % 60) : p2(Math.floor(qv / 60)) + ":" + p2(qv % 60));
        const el = (c.ta - 0.3) * Math.abs(b - a) / B.tdur; let sc = 1;
        if (el >= 0 && el <= Math.abs(b - a) + 0.5) sc = 1 + 0.07 * Math.exp(-(el - Math.floor(el)) * 9);
        const q = pop(c.ti, 0, 0.4 * B.p, 0.85);
        part(g, { s: q.s, a: q.a }, () => { stroke(g, ring, B.zem || B.acc, 14, 0, 1, 0.2); stroke(g, ring, B.acc, 14, 0, 1 - t); });
        part(g, { s: sc, a: kf(c.ti, [[0, 0], [0.25 * B.p, 1]], "easy") }, () => text(g, s, 0, 0, 118.8, B.F, B.w(700), Math.abs(r - b) <= 3 ? B.acc : B.ink, "center"));
      }
    };
  };
  IT.ct_progress = (B) => ({
    inLen: 0.3, nat: 0.3 + B.tdur,
    build(g, c) {
      const W = c.W, h = 8, y = c.H / 2 - 14, x0 = -W / 2, t = lin(B, c.ta, 0.3), a = fade(c.ti, 0, 0.2 * B.p);
      part(g, { a }, () => {
        g.fillStyle = rgba(B.zem || [140, 140, 140], 0.55); g.fillRect(x0, y - h / 2, W, h);
        g.fillStyle = rgba(B.acc); g.fillRect(x0, y - h / 2, W * t, h);
      });
      const q = Math.max(0, Math.ceil(B.tdur * (1 - t) - 0.0001)), s = p2(Math.floor(q / 60)) + ":" + p2(q % 60), fs = 30, cy = y - h / 2 - 22 - CAP * fs;
      g.save(); g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 6 * c.k; g.shadowOffsetY = 2 * c.k;
      const w = text(g, s, x0 + 24, cy, fs, B.F, B.w(700), B.ink, "left", 0, a);
      text(g, B.label, x0 + 24 + w + 14, cy, fs, B.F, B.w(500), B.ink, "left", 0, kf(c.ti, [[0.05 * B.p, 0], [0.25 * B.p, 0.85]], "easy"));
      g.restore();
    }
  });

  // ---- Ölçüler (AE.MSB; birim s = min(W / 1200, H / 1080), merkez = karenin ortası) ----
  const head = (g, B, x, y, a, rot, alpha) => stroke(g, path(tf([[-a, a], [0, 0], [a, a]], { r: rot, x, y })), B.acc, B.lw, 0, 1, alpha);
  const bar = (g, col, cx, cy, w, h, alpha) => { if (w <= 0 || h <= 0) return; g.save(); g.globalAlpha *= alpha === undefined ? 1 : alpha; g.fillStyle = rgba(col); g.fillRect(cx - w / 2, cy - h / 2, w, h); g.restore(); };
  // Sayı + birim (birim sağda, taban hizalı). A: 0 sol, 0.5 orta. Dönüş: kutu sınırları (büyük harf yüksekliği)
  function pair(g, B, s, ns, ratio, X, Y, A, aN, aU) {
    const us = Math.round(ns * ratio * 10) / 10, nw = tw(g, s, ns, B.F, B.w(700)), uw = B.unit ? tw(g, B.unit, us, B.F, B.w(600)) : 0, G = uw > 0 ? Math.round(ns * 0.12) : 0;
    const x = X - (nw + G + uw) * A;
    text(g, s, x, Y, ns, B.F, B.w(700), B.ink, "left", 0, aN);
    if (B.unit) text(g, B.unit, x + nw + G, Y + CAP * (ns - us), us, B.F, B.w(600), B.acc, "left", 0, aU);
    return { x0: x, x1: x + nw + G + uw, y0: Y - CAP * ns, y1: Y + CAP * ns };
  }
  const drw = (ti, at, d) => { const q = clamp((ti - at) / d, 0, 1); return 1 - Math.pow(1 - q, 3); };
  IT.ms_height = (B) => ({
    inLen: 0.6, nat: 0.35 + B.dur,
    build(g, c) {
      const L = 0.56 * c.H, Ox = -150, Oy = Math.round(0.56 * c.H * c.k) / 2 / c.k, e = B.e(c.ta, 0.35), a0 = fade(c.ti, 0, 0.2);
      part(g, { x: Ox, y: Oy, a: a0 }, () => {
        bar(g, B.acc, 0, -L * e / 2, B.lw, L * e); bar(g, B.acc, 0, -L * e, 64, B.lw); bar(g, B.acc, 0, 0, 96, B.lw);
        head(g, B, 0, -L * e, 15, 0); head(g, B, 0, 0, 15, 180);
      });
      const ns = 110, Y = Oy - L * e;
      pair(g, B, B.val(c.ta, 0.35), ns, 0.45, Ox + 46, Y, 0, fade(c.ti, 0.1, 0.3), fade(c.ti, 0.2, 0.3));
      if (B.label) text(g, B.label, Ox + 46, Y + CAP * ns + 26 + CAP * 30, 30, B.H, B.w(800), B.acc, "left", 0.2, fade(c.ti, 0.25, 0.3));
    }
  });
  IT.ms_floors = (B) => ({
    inLen: 0.9, nat: 0.7 + B.dur,
    build(g, c) {
      const Ox = -250, Oy = 80, G = 24, L = 260, th = 35 * Math.PI / 180, cs = Math.cos(th), e = B.e(c.ta, 0.7), q = drw(c.ti, 0.15, 0.5);
      // kat çentikleri
      part(g, { x: Ox - 58, y: Oy + 110, a: fade(c.ti, 0.2, 0.3) }, () => {
        const lit = Math.floor(e * 12 + 0.0001);
        for (let i = 0; i < 12; i++) bar(g, i < lit ? B.acc : B.ink, 0, -20 * i, 30, Math.max(B.lw, 5), i < lit ? 1 : 0.28);
      });
      // ok + nokta + halka
      part(g, { x: Ox, y: Oy, a: fade(c.ti, 0, 0.12) }, () => {
        const len = Math.max(0, L * q - G);
        if (len > 0) part(g, { r: -35 }, () => bar(g, B.acc, G + len / 2, 0, len, B.lw));
        stroke(g, path(tf([[G + 14, -14], [G, 0], [G + 14, 14]], { r: -35 })), B.acc, B.lw);
        const rs = kf(c.ti, [[0.05, 0], [0.4, 1]], "kin"); if (rs > 0) stroke(g, path(ellipse(20 * rs, 20 * rs), true), B.acc, B.lw, 0, 1, 0.65);
        const ds = kf(c.ti, [[0, 0], [0.2, 1.3], [0.32, 1]], "kin"); if (ds > 0) fill(g, path(ellipse(8 * ds, 8 * ds), true), B.acc);
      });
      // kutu + yazılar (ok ucunda)
      const ns = 84, PX = 28, PY = 18, P = G * 0.75 + PX, X = Ox + cs * L + P, Y = Oy - Math.sin(th) * L, s = B.val(c.ta, 0.7);
      const us = Math.round(ns * 0.42 * 10) / 10, nw = tw(g, s, ns, B.F, B.w(700)), uw = B.unit ? tw(g, B.unit, us, B.F, B.w(600)) + Math.round(ns * 0.12) : 0;
      const bx0 = X - PX, bx1 = X + nw + uw + PX, by0 = Y - CAP * ns - PY, by1 = Y + CAP * ns + PY, ab = fade(c.ti, 0.45, 0.25);
      part(g, { a: ab }, () => {
        fill(g, path(rrect(bx1 - bx0, by1 - by0, 0, (bx0 + bx1) / 2, (by0 + by1) / 2), true), B.box, 0.9);
        bar(g, B.acc, bx0 + 3, (by0 + by1) / 2, 6, by1 - by0);
      });
      pair(g, B, s, ns, 0.42, X, Y, 0, fade(c.ti, 0.55, 0.25), fade(c.ti, 0.6, 0.25));
      if (B.label) text(g, B.label, X, Y - (CAP * ns + PY + 16 + CAP * 26), 26, B.H, B.w(800), B.acc, "left", 0.2, fade(c.ti, 0.6, 0.3));
    }
  });
  IT.ms_area = (B) => ({
    inLen: 0.65, nat: 0.3 + B.dur,
    build(g, c) {
      const HH = 150, cl = 46, q = drw(c.ti, 0, 0.6), ns = 130, kq = 0.55 + 0.45 * q;
      const fw = Math.round(Math.max(560, tw(g, B.pre + fmt(B.to, B.dec, B.sep, B.dp), ns, B.F, B.w(700)) + (B.unit ? tw(g, B.unit, Math.round(ns * 4.2) / 10, B.F, B.w(600)) : 0) + ns * 0.12 + 170));
      fill(g, path(rrect(fw * kq, 2 * HH * kq, 0), true), B.acc, 0.07 * (q > 0 ? 1 : 0));
      [[-1, -1, 0], [1, -1, 90], [1, 1, 180], [-1, 1, 270]].forEach((C) => {
        if (q > 0) stroke(g, path(tf([[0, cl], [0, 0], [cl, 0]], { r: C[2], x: C[0] * fw / 2 * kq, y: C[1] * HH * kq })), B.acc, B.lw, 0, 1, q);
      });
      pair(g, B, B.val(c.ta, 0.3), ns, 0.42, 0, 14, 0.5, fade(c.ti, 0.1, 0.3), fade(c.ti, 0.15, 0.3));
      if (B.label) text(g, B.label, 0, -HH * 0.62, 30, B.H, B.w(800), B.acc, "center", 0.25, fade(c.ti, 0.2, 0.3));
    }
  });
  IT.ms_dist = (B) => ({
    inLen: 0.5, nat: 0.35 + B.dur,
    build(g, c) {
      const R = 22, L = Math.min(0.66 * c.W, 1000), e = B.e(c.ta, 0.35), Oy = 20, h = Math.max(0, L / 2 - R) * e;
      part(g, { y: Oy, a: fade(c.ti, 0, 0.12) }, () => {
        bar(g, B.acc, 0, 0, Math.max(0, L - 2 * R) * e, B.lw);
        head(g, B, -h, 0, 14, -90); head(g, B, h, 0, 14, 90);
        [0, 1].forEach((i) => {
          const s = kf(c.ti, [[i * 0.08, 0], [i * 0.08 + 0.3, 1]], "kin"); if (s <= 0) return;
          part(g, { x: (i ? 1 : -1) * L / 2, s }, () => { fill(g, path(ellipse(8, 8), true), B.acc); stroke(g, path(ellipse(18, 18), true), B.ink, B.lw, 0, 1, 0.55); });
        });
      });
      pair(g, B, B.val(c.ta, 0.35), 96, 0.42, 0, Oy - 66, 0.5, fade(c.ti, 0.15, 0.3), fade(c.ti, 0.2, 0.3));
      if (B.label) text(g, B.label, 0, Oy + 60, 28, B.H, B.w(800), B.acc, "center", 0.25, fade(c.ti, 0.25, 0.3));
    }
  });
  IT.ms_price = (B) => ({
    inLen: 0.7, nat: 0.3 + B.dur,
    build(g, c) {
      const W2 = 150, y = 96, q = drw(c.ti, 0.1, 0.6);
      part(g, { a: fade(c.ti, 0.1, 0.15) }, () => { bar(g, B.acc, -W2 * q, y, B.lw, 24); bar(g, B.acc, W2 * q, y, B.lw, 24); bar(g, B.acc, 0, y, 2 * W2 * q, B.lw); });
      pair(g, B, B.val(c.ta, 0.3), 120, 0.36, 0, 0, 0.5, fade(c.ti, 0.05, 0.3), fade(c.ti, 0.15, 0.3));
      if (B.label) text(g, B.label, 0, -y, 30, B.H, B.w(800), B.acc, "center", 0.25, fade(c.ti, 0, 0.3));
    }
  });

  // Sekme ayarlarından (payload) çözülmüş temel değerler — renderer ve Özelleştir varsayılanları aynı yerden
  const REAL = ["ct_timer", "ct_countdown", "ct_progress"]; // "Süre" gerçek zaman (sayma süresi değil)
  function base(id, P) {
    const D = DEF[id], en = P.lang === "en", p = clamp(Number(P.pace) > 0 ? Number(P.pace) : 1, 0.3, 3);
    const from = num(P.from, D.from), to = num(P.to, D.to), dur = clamp(num(P.dur, 2 * p), 0.1, 600);
    let tdur = Math.abs(to - from); if (!(tdur > 0)) tdur = dur; tdur = clamp(tdur, 0.1, 3600);
    return { en, p, from, to, dec: Math.round(clamp(num(P.dec, D.dec || 0), 0, 6)), sep: str(P.sep, en ? "," : "."), dur, tdur,
      label: (P.label === undefined || P.label === null || P.label === "") ? (en && D.labelEn ? D.labelEn : (D.label || "")) : String(P.label),
      pre: str(P.pre, en && D.preEn !== undefined ? D.preEn : (D.pre || "")), suf: str(P.suf, D.suf || ""), unit: str(P.unit, en && D.unitEn !== undefined ? D.unitEn : (D.unit || "")) };
  }
  (root.PRV_R = root.PRV_R || {}).counter = function (id, P) {
    if (!IT[id]) return null;
    P = P || {}; U.loadFonts();
    // v5.5 prcust: P.cx alanları (AE Özelleştir'deki sayaç kontrolleriyle aynı adlar), yoksa sekmedeki ayarlar
    const V = base(id, P);
    if (P.cx) P = Object.assign({}, P, { mode: CX.mode(P, P.mode) });
    const D = DEF[id], en = V.en, p = V.p, sep = String(CX.get(P, "sep", V.sep));
    let dp = en ? "." : ","; if (dp === sep) dp = sep === "." ? "," : ".";
    const from = CX.num(P, "from", V.from), to = CX.num(P, "to", V.to), dec = Math.round(CX.num(P, "dec", V.dec, 0, 6));
    const fv = String(CX.get(P, "font", "") || ""), FW = fv ? CX.font(fv, "", 700).w : 0;
    const B = {
      p, en, from, to, dec, sep, dp, label: String(CX.get(P, "label", V.label)), acc: U.hex(CX.col(P, "acc", P.color), "#ACDB3C"), ink: U.hex(CX.col(P, "ink", P.ink), "#FFFFFF"),
      box: U.hex(CX.col(P, "box", P.box), "#0B0D0D"), zem: CX.has(P, "zem") ? U.hex(CX.col(P, "zem", "")) : null, fmt: Math.round(CX.num(P, "fmt", 0, 0, 2)),
      pre: String(CX.get(P, "pre", V.pre)), suf: String(CX.get(P, "suf", V.suf)), unit: String(CX.get(P, "unit", V.unit)),
      dur: V.dur, F: '"Hakimi", sans-serif', H: '"Hakimi", sans-serif', w: (d) => FW || d
    };
    B.tdur = V.tdur;
    if (CX.has(P, "dur")) { if (REAL.indexOf(id) >= 0) B.tdur = CX.num(P, "dur", B.tdur, 0.1, 3600); else B.dur = CX.num(P, "dur", B.dur, 0.1, 600); }
    B.e = (ta, delay) => expo(clamp((ta - delay) / Math.max(0.01, B.dur), 0, 1));
    B.raw = (ta, delay) => from + (to - from) * B.e(ta, delay);
    B.val = (ta, delay) => B.pre + fmt(B.raw(ta, delay), dec, sep, dp) + B.suf;
    const ms = /^ms_/.test(id);
    if (ms) { B.val = (ta, delay) => B.pre + fmt(B.raw(ta, delay), dec, sep, dp); }
    const it = IT[id](B), nat = it.nat, dur = Math.max(4 * p, nat + 1.5);
    return clip({
      P, dur, inLen: it.inLen * (ms ? 1 : p),
      unit: ms ? (W, H) => Math.min(W / 1200, H / 1080) : null, size: CX.num(P, "size", 100, 10, 400) / 100,
      build(g, c) {
        // yazı aileleri o.font'tan (gövde: Hakimi, başlık: panel --fh); Özelleştir'de font seçildiyse ikisi de o
        B.F = fv ? CX.font(fv, U.bodyOf(c.o), 700).fam : U.bodyOf(c.o); B.H = fv ? B.F : U.fontOf(c.o);
        if (ms) B.lw = Math.max(1, Math.round(30 * Math.min(c.H * c.k / 1080, c.k * 1.4)) / 10) / c.k;
        it.build(g, c);
      }
    });
  };
  // ---- v5.5 prcust: Özelleştir alanları (AE cust2 sayaç kontrolleriyle aynı sıra: Başlangıç, Bitiş, Süre, Ondalık, Ön ek, Son ek,
  //      Binlik ayracı, Biçim, Renk 1, Yazı rengi, Zemin rengi) ----
  const ACC = { ct_label: ["Çizgi rengi", "Line color"], ct_price: ["Başlık rengi", "Title color"], ct_percent: ["Halka rengi", "Ring color"], ct_rating: ["Yıldız rengi", "Star color"],
    ct_timer: ["Çubuk rengi", "Bar color"], ct_countdown: ["Halka rengi (son 3 sn yazı)", "Ring color (last 3 s text)"], ct_progress: ["Çubuk rengi", "Bar color"] };
  const ZEM = { ct_percent: ["Halka zemini", "Ring track", "acc"], ct_timer: ["Çubuk zemini", "Bar track", "ink"], ct_countdown: ["Halka zemini", "Ring track", "acc"], ct_progress: ["Çubuk zemini", "Bar track", "#8C8C8C"] };
  const FMT = { ct_timer: [["0", "dk:sn.sl", "mm:ss.cc"], ["1", "dk:sn", "mm:ss"], ["2", "sa:dk:sn", "hh:mm:ss"]], ct_countdown: [["0", "dk:sn", "mm:ss"], ["1", "sn", "ss"], ["2", "sa:dk:sn", "hh:mm:ss"]] };
  PRM.counter = function (id, P) {
    if (!IT[id]) return null;
    P = P || {};
    const V = base(id, P), G = { g: "Sayaç ayarları", ge: "Counter settings" }, Cg = { g: "Renkler", ge: "Colors" }, Tg = { g: "Yazı", ge: "Text" }, ms = /^ms_/.test(id), real = REAL.indexOf(id) >= 0;
    const acc = CX.hex6(P.color) || "#ACDB3C", ink = CX.hex6(P.ink) || "#FFFFFF", out = [];
    out.push(Object.assign({ k: "from", t: "num", tr: "Başlangıç değeri", en: "Start value", def: V.from, step: real ? 1 : (V.dec ? Math.pow(10, -V.dec) : 1) }, G),
      Object.assign({ k: "to", t: "num", tr: "Bitiş değeri", en: "End value", def: V.to, step: real ? 1 : (V.dec ? Math.pow(10, -V.dec) : 1) }, G),
      Object.assign({ k: "dur", t: "num", tr: real ? "Süre (sn, gerçek zaman)" : "Süre (sn)", en: real ? "Duration (s, real time)" : "Duration (s)", def: +(real ? V.tdur : V.dur).toFixed(2), min: 0.1, max: real ? 3600 : 600, step: real ? 1 : 0.1, unit: "sn" }, G));
    if (!real) {
      out.push(Object.assign({ k: "dec", t: "num", tr: "Ondalık basamak", en: "Decimals", def: V.dec, min: 0, max: 6, step: 1 }, G),
        Object.assign({ k: "pre", t: "text", one: true, tr: "Ön ek", en: "Prefix", def: V.pre }, G));
      if (!ms) out.push(Object.assign({ k: "suf", t: "text", one: true, tr: "Son ek", en: "Suffix", def: V.suf }, G));
      out.push(Object.assign({ k: "sep", t: "text", one: true, tr: "Binlik ayracı", en: "Thousands separator", def: V.sep, ph: "—" }, G));
    }
    if (FMT[id]) out.push(Object.assign({ k: "fmt", t: "select", tr: "Zaman biçimi", en: "Time format", opts: FMT[id], def: "0" }, G));
    if (ms) out.push(Object.assign({ k: "unit", t: "text", one: true, tr: "Birim", en: "Unit", def: V.unit }, G));
    if (V.label || DEF[id].label !== undefined || id === "ct_label" || id === "ct_price" || id === "ct_progress") out.push(Object.assign({ k: "label", t: "text", one: true, tr: "Etiket", en: "Label", def: V.label }, G));
    const an = ACC[id] || ["Vurgu rengi", "Accent color"];
    out.push(Object.assign({ k: "acc", t: "color", tr: an[0], en: an[1], def: acc }, Cg), Object.assign({ k: "ink", t: "color", tr: "Yazı rengi", en: "Text color", def: ink }, Cg));
    if (ZEM[id]) { const z = ZEM[id]; out.push(Object.assign({ k: "zem", t: "color", tr: z[0], en: z[1], def: z[2] === "acc" ? acc : z[2] === "ink" ? ink : z[2] }, Cg)); }
    if (id === "ms_floors") out.push(Object.assign({ k: "box", t: "color", tr: "Zemin rengi", en: "Background color", def: CX.hex6(P.box) || "#0B0D0D" }, Cg));
    out.push(Object.assign({ k: "font", t: "font", tr: "Yazı tipi", en: "Font", def: "ZTHakimi-Bold" }, Tg), Object.assign({ k: "size", t: "num", tr: "Boyut", en: "Size", def: 100, min: 20, max: 300, step: 5, unit: "%" }, Tg));
    return out.concat(CX.gen(P));
  };
})(window);
