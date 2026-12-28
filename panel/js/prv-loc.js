/* FLUX v4.9 — Premiere "Hazır Klip": Konum öğeleri (Premiere'de görünenler, window.PRLOC.ok) canvas çizicisi.
 * Sözleşme: tools/PRCLIP-API.md. Geometri js/prloc.js (statik PNG) ile birebir; zamanlama jsx/host.jsx
 * AE.locPin / locCallout / locText / MSB ile aynı (pin düşer, nokta patlar, çizgi çizilir, kutu açılır, yazı belirir,
 * ölçü sayısı sayar). Hedef nokta karenin ortasında; U birimi = min(W, H) / 1080 * 5.2 * P.prSize.
 * P = main.js payload("loc"): label, sub, color, box, ink, dir, lang + PR: anim (none | fade | rise | pop), dur, out, prSize.
 *  - pop : AE'deki gibi parça parça kurulum; çıkışta kurulum hızlıca tersine oynar
 *  - rise: kurulum + bütün öğe aşağıdan yükselir; çıkışta yukarı süzülüp kaybolur
 *  - fade: son hâl yumuşakça belirir / kaybolur (sayaç yine sayar)
 *  - none: ilk kareden son hâl, çıkış yok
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

  const { clamp, kf, rgba, path, stroke, fill, ellipse, tf, part } = U;
  const I = () => root.I18N;
  const EOC = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3); // ease-out cubic (AE msDrw)
  const fadeK = (ti, d, len) => kf(ti, [[d, 0], [d + (len || 0.3), 1]], "easy");

  // ---- prloc.js çizim yardımcıları (aynı birimler) ----
  function kit(g, c) {
    const acc = c.acc, bx = c.bx, ink = c.ink, FF = c.fv ? CX.font(c.fv, U.fontOf(c.o), 800) : null, F = FF ? FF.fam : U.fontOf(c.o), k = c.px; // k: 1 birim kaç piksel (gölge için)
    const font = (sz, w) => `${FF && FF.it ? "italic " : ""}${FF ? FF.w : (w || 800)} ${sz}px ${F}`;
    const lw = c.lw || 1; // v5.5 prcust: çizgi kalınlığı çarpanı
    const shadow = (on) => { g.shadowColor = on ? "rgba(0,0,0,.38)" : "transparent"; g.shadowBlur = on ? 1.4 * k : 0; g.shadowOffsetY = on ? 0.35 * k : 0; };
    const tw = (s, sz, w) => { g.font = font(sz, w); return g.measureText(s).width; };
    const rr = (x, y, w, h, r) => { r = Math.max(0, Math.min(r, h / 2, w / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    const circ = (x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, Math.PI * 2); };
    const ell = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2); };
    const line = (pts, col, w, e) => { const P = path(pts); stroke(g, P, col, w * lw, 0, e === undefined ? 1 : e); };
    const text = (s, x, y, sz, col, al, w, st) => {
      g.font = font(sz, w); g.textAlign = al || "center"; g.textBaseline = "alphabetic";
      if (st) { g.lineWidth = st; g.lineJoin = "round"; g.strokeStyle = rgba(bx, 0.55); g.strokeText(s, x, y); }
      g.fillStyle = typeof col === "string" ? col : rgba(col); g.fillText(s, x, y);
    };
    const bsz = (s, fs, b) => ({ w: tw(s, fs) + (b.px || 8), h: fs + (b.py || 5) });
    // Kutu: yatay açılma sx (merkezden), kutu alfası ab, yazı alfası at
    const box = (x, y, s, fs, b, sx, ab, at) => {
      const m = bsz(s, fs, b), r = b.pill ? m.h / 2 : (b.r || 1.4);
      if (sx > 0.001 && ab > 0.001) part(g, { x, y, sx, sy: 1, a: ab }, () => {
        shadow(true); rr(-m.w / 2, -m.h / 2, m.w, m.h, r);
        g.fillStyle = b.acc ? rgba(acc) : rgba(bx, 0.94); g.fill(); shadow(false);
        if (b.stroke) { g.lineWidth = 0.6; g.strokeStyle = rgba(acc); g.stroke(); }
        if (b.bar) { g.fillStyle = rgba(acc); g.fillRect(-m.w / 2, m.h / 2 - 1.4, m.w, 1.4); }
      });
      if (at > 0.001) part(g, { a: at, y: (1 - at) * 1.2 }, () => text(s, x, y + fs * 0.36, fs, b.acc ? bx : ink));
      return m;
    };
    return { acc, bx, ink, font, shadow, tw, rr, circ, ell, line, text, bsz, box };
  }

  // Zemin halkası + yayılan dalga (AE.halo)
  function halo(g, K, c, w, h) {
    w = w || 9; h = h || 3;
    const s = kf(c.ti, [[0, 0], [0.45, 1]], "kin");
    if (s > 0.001) { K.ell(0, 0, w * s, h * s); g.fillStyle = rgba(K.acc, 0.3); g.fill(); g.lineWidth = 0.5; g.strokeStyle = rgba(K.acc, 0.85); g.stroke(); }
    const t = c.ta - 0.4;
    if (t >= 0 && c.loops) { const u = (t % 1.6) / 1.6, z = 1 + u * 1.6; K.ell(0, 0, w * z, h * z); g.lineWidth = 0.5; g.strokeStyle = rgba(K.acc, (1 - u) * 0.9 * c.la); g.stroke(); }
  }
  const dot = (ti, t0) => kf(ti, [[t0 || 0, 0], [(t0 || 0) + 0.25, 1.3], [(t0 || 0) + 0.4, 1]], "kin");
  const drop = (ti) => ({ y: kf(ti, [[0, -18], [0.35, 0]], "decel"), a: kf(ti, [[0, 0], [0.12, 1]], "easy") });
  function lbAbove(g, K, c, top, d) {
    const L = c.L; if (!L) return; const a = fadeK(c.ti, d === undefined ? 0.35 : d);
    if (a > 0) part(g, { a, y: (1 - a) * 2 }, () => { K.shadow(true); K.text(L, 0, top - 3, 6.5, K.ink, "center", 800, 1); K.shadow(false); });
  }

  const D = {};
  D.pin = (g, K, c) => {
    halo(g, K, c); const q = drop(c.ti);
    part(g, { y: q.y, a: q.a }, () => {
      K.shadow(true);
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-6, -9, -8, -12, -8, -17); g.arc(0, -17, 8, Math.PI, 0); g.bezierCurveTo(8, -12, 6, -9, 0, 0); g.closePath();
      g.fillStyle = rgba(K.acc); g.fill(); K.shadow(false); K.circ(0, -17, 3); g.fillStyle = rgba(K.bx); g.fill();
    });
    lbAbove(g, K, c, -26);
  };
  D.radar = (g, K, c) => {
    for (let i = 0; i < 3; i++) {
      const t = c.ta - (0.3 + i * 0.55); if (t < 0 && c.loops) continue;
      const u = c.loops ? (t % 1.65) / 1.65 : [0.45, 0.65, 0.85][i], z = u * 3.3; if (z <= 0.01) continue;
      K.ell(0, 0, 8 * z, 2.7 * z); g.lineWidth = 0.6; g.strokeStyle = rgba(K.acc, (1 - u) * c.la); g.stroke();
    }
    halo(g, K, c); const q = drop(c.ti);
    part(g, { y: q.y, a: q.a }, () => { K.shadow(true); K.circ(0, -3, 3.2); g.fillStyle = rgba(K.acc); g.fill(); K.shadow(false); g.lineWidth = 0.8; g.strokeStyle = rgba(K.ink); g.stroke(); });
    lbAbove(g, K, c, -9);
  };
  D.flag = (g, K, c) => {
    halo(g, K, c);
    const sy = kf(c.ti, [[0, 0], [0.4, 1]], "kin"), sx = kf(c.ti, [[0.35, 0], [0.75, 1]], "kin");
    if (sy > 0.001) { K.shadow(true); K.line([[0, 0], [0, -28 * sy]], K.ink, 1.3); K.shadow(false); }
    if (sx > 0.001) part(g, { sx, sy: 1, ax: 0.5, ay: -23 }, () => {
      g.save(); g.translate(0.5, -23); g.transform(1, Math.tan((c.loops ? Math.sin(c.ta * 5) * 6 : 0) * Math.PI / 180), 0, 1, 0, 0); g.translate(-0.5, 23);
      K.shadow(true); g.beginPath(); g.moveTo(0.5, -28); g.quadraticCurveTo(9, -27.5, 17, -24.5); g.quadraticCurveTo(9, -21.5, 0.5, -18.5); g.closePath();
      g.fillStyle = rgba(K.acc); g.fill(); K.shadow(false); g.restore();
    });
    lbAbove(g, K, c, -31);
  };
  D.round = (g, K, c) => {
    halo(g, K, c);
    const e = kf(c.ti, [[0, 0], [0.4, 1]], "kin");
    if (e > 0) { K.shadow(true); K.line([[0, -15], [0, -1]], K.ink, 1.3, e); K.shadow(false); }
    const q = drop(c.ti);
    part(g, { y: q.y, a: q.a }, () => {
      K.shadow(true); K.circ(0, -23, 8.5); g.fillStyle = rgba(K.acc); g.fill(); K.shadow(false);
      g.lineWidth = 1.2; g.strokeStyle = rgba(K.ink); g.stroke(); K.circ(0, -23, 3.4); g.fillStyle = rgba(K.bx); g.fill();
    });
    lbAbove(g, K, c, -33);
  };
  D.callout = (g, K, c) => {
    const L = c.L, Sb = c.Sb, dir = c.dir || "right", mo = { px: 9, py: 5, stroke: true }, so = { px: 7, py: 4, acc: true };
    const m = K.bsz(L, 7, mo), sb = Sb ? K.bsz(Sb, 5.5, so) : null;
    let ln, mx, my, sx = 0, sy = 0;
    if (dir === "center") {
      const bottom = -28; ln = [[0, -2], [0, bottom]];
      if (sb) { sy = bottom - sb.h / 2; my = sy - sb.h / 2 - 2.5 - m.h / 2; } else { my = bottom - m.h / 2; }
      mx = 0;
    } else {
      const s = dir === "left" ? -1 : 1, ex = 26 * s; ln = [[2 * s, -2], [16 * s, -20], [ex, -20]];
      mx = ex + s * m.w / 2; my = -20; sx = ex + s * (sb ? sb.w / 2 : 0); sy = my + m.h / 2 + 2.5 + (sb ? sb.h / 2 : 0);
    }
    const rs = kf(c.ti, [[0.1, 0], [0.5, 1]], "decel"), ds = dot(c.ti), le = kf(c.ti, [[0.15, 0], [0.6, 1]], "kin");
    if (rs > 0.001) { K.circ(0, 0, 4.5 * rs); g.lineWidth = 0.7; g.strokeStyle = rgba(K.acc, 0.75); g.stroke(); }
    K.shadow(true); if (ds > 0.001) { K.circ(0, 0, 2.4 * ds); g.fillStyle = rgba(K.acc); g.fill(); } if (le > 0) K.line(ln, K.acc, 1, le); K.shadow(false);
    K.box(mx, my, L, 7, mo, kf(c.ti, [[0.55, 0], [0.93, 1]], "kin"), kf(c.ti, [[0.55, 0], [0.67, 1]], "easy"), fadeK(c.ti, 0.75));
    if (sb) K.box(sx, sy, Sb, 5.5, so, kf(c.ti, [[0.9, 0], [1.28, 1]], "kin"), kf(c.ti, [[0.9, 0], [1.02, 1]], "easy"), fadeK(c.ti, 1.0));
  };
  // nokta + sap (AE.locText)
  function stem(g, K, c, top, col, w) {
    const ds = dot(c.ti), e = kf(c.ti, [[0.05, 0], [0.4, 1]], "kin");
    K.shadow(true);
    if (ds > 0.001) { K.circ(0, 0, 2 * ds); g.fillStyle = rgba(K.acc); g.fill(); }
    if (e > 0) K.line([[0, -1], [0, top]], col || K.ink, w || 0.9, e);
    K.shadow(false);
  }
  D.label3d = (g, K, c) => {
    stem(g, K, c, -16);
    const a1 = fadeK(c.ti, 0.3), a2 = fadeK(c.ti, 0.45);
    K.shadow(true);
    if (c.Sb && a2 > 0) part(g, { a: a2, y: (1 - a2) * 1.5 }, () => K.text(c.Sb, 0, -19, 5, K.acc, "center", 800, 0.8));
    if (a1 > 0) part(g, { a: a1, y: (1 - a1) * 2 }, () => K.text(c.L, 0, c.Sb ? -26 : -20, 10, K.ink, "center", 800, 1.5));
    K.shadow(false);
  };
  D.box3d = D.pill3d = (g, K, c) => {
    const pill = c.pv === "pill3d", so = { px: 7, py: 3, acc: true, pill }, mo = { px: pill ? 12 : 9, py: 5, stroke: pill, bar: !pill, pill };
    const sb = c.Sb ? K.bsz(c.Sb, 5.5, so) : null, top = sb ? -18 - sb.h - 2 : -18;
    stem(g, K, c, -17);
    K.box(0, top - 6.5, c.L, 8, mo, kf(c.ti, [[0.3, 0], [0.68, 1]], "kin"), kf(c.ti, [[0.3, 0], [0.42, 1]], "easy"), fadeK(c.ti, 0.5));
    if (sb) K.box(0, -18 - 3.5, c.Sb, 5.5, so, kf(c.ti, [[0.6, 0], [0.98, 1]], "kin"), kf(c.ti, [[0.6, 0], [0.72, 1]], "easy"), fadeK(c.ti, 0.7));
  };
  D.title3d = (g, K, c) => {
    const L = c.L, Sb = c.Sb, w = Math.max(K.tw(L, 7.5), Sb ? K.tw(Sb, 5) : 0) + 14, h = Sb ? 22 : 15, y0 = -18 - h;
    stem(g, K, c, -17);
    const sx = kf(c.ti, [[0.3, 0], [0.68, 1]], "kin"), ab = kf(c.ti, [[0.3, 0], [0.42, 1]], "easy");
    if (sx > 0.001) part(g, { sx, sy: 1, a: ab, ax: 0, ay: y0 + h / 2 }, () => { K.shadow(true); K.rr(-w / 2, y0, w, h, 1.5); g.fillStyle = rgba(K.bx, 0.94); g.fill(); K.shadow(false); });
    const ba = kf(c.ti, [[0.3, 0], [0.55, 1]], "easy");
    if (ba > 0) part(g, { a: ba }, () => { g.fillStyle = rgba(K.acc); g.fillRect(-w / 2, y0, 2, h); });
    const a1 = fadeK(c.ti, 0.5), a2 = fadeK(c.ti, 0.65);
    if (a1 > 0) part(g, { a: a1, x: (a1 - 1) * 2 }, () => K.text(L, -w / 2 + 6, y0 + 9.5, 7.5, K.ink, "left"));
    if (Sb && a2 > 0) part(g, { a: a2, x: (a2 - 1) * 2 }, () => K.text(Sb, -w / 2 + 6, y0 + 17.5, 5, K.acc, "left"));
  };
  // Zemin yazısı / dev 3D yazı: katman 0.8 -> 1 ölçek + harf harf belirme
  D.groundtext = D.standtext = (g, K, c) => {
    const st = c.dir || c.def || "fill", ground = c.pv === "groundtext", s = c.L.slice(0, ground ? 18 : 14), sz = ground ? 15 : 17;
    const sc = kf(c.ti, [[0, 0.8], [0.6, 1]], "kin");
    if (!ground) halo(g, K, c);
    part(g, { s: sc }, () => {
      g.save();
      if (ground) { g.scale(1, 0.42); g.transform(1, 0, Math.tan(-28 * Math.PI / 180), 1, 0, 0); }
      else { g.transform(1, Math.tan(-6 * Math.PI / 180), 0, 1, 0, 0); }
      g.font = K.font(sz, 800); g.textAlign = "left"; g.textBaseline = "alphabetic";
      const y = ground ? 5 : -6, W = g.measureText(s).width, ch = Array.from(s), n = ch.length;
      let x = -W / 2, pre = "";
      ch.forEach((cc, i) => {
        const a = kf(c.ti, [[i * 0.04, 0], [i * 0.04 + 0.3, 1]], "easy");
        pre += cc; const xx = -W / 2 + g.measureText(pre).width - g.measureText(cc).width; x = xx;
        if (a <= 0.001) return;
        g.save(); g.globalAlpha *= a; const dy = (1 - EOC(a)) * 4;
        if (st === "outline") { g.lineWidth = 0.8; g.strokeStyle = rgba(K.acc); g.strokeText(cc, x, y + dy); }
        else if (st === "glow") { g.shadowColor = rgba(K.acc); [5 * K.k0, 2 * K.k0].forEach((b) => { g.shadowBlur = b; g.fillStyle = rgba(K.ink); g.fillText(cc, x, y + dy); }); }
        else { K.shadow(true); g.fillStyle = rgba(K.ink); g.fillText(cc, x, y + dy); }
        g.restore();
      });
      void n; g.restore();
    });
  };
  // ---- 3D ölçüler: değer sayarak yükselir ----
  function measure(g, K, c) {
    const p = c.p, en = c.lang === "en", m = /^\s*(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(c.L);
    const raw = m ? m[1] : String(p.to), u = m && m[2] ? m[2] : ((en && p.unitEn) || p.unit || "");
    const dch = /[.,]/.exec(raw), decs = dch ? raw.length - dch.index - 1 : 0, target = parseFloat(raw.replace(",", ".")) || 0;
    const head = (x, y, rot, e) => { if (e === 0) return; g.save(); g.translate(x, y); g.rotate(rot * Math.PI / 180); K.line([[-2.2, 2.2], [0, 0], [2.2, 2.2]], K.acc, 1); g.restore(); };
    const capDef = p.ms === "height" ? (en ? "HEIGHT" : "YÜKSEKLİK") : p.ms === "area" ? ((I() && I()[en ? "en" : "tr"].prl.areaCap) || "") : "";
    const cap = (c.Sb || capDef).toUpperCase();
    const delay = p.ms === "height" ? 0.35 : 0.7, cd = 1.6, e = c.count(delay, cd);
    let val = (target * e).toFixed(decs); if (dch) val = val.replace(".", dch[0]);
    if (p.ms === "height") {
      const t = -44 * e, zs = kf(c.ti, [[0, 0], [0.45, 1]], "kin"), a0 = fadeK(c.ti, 0, 0.2);
      if (zs > 0.001) { K.ell(0, 0, 7 * zs, 2.2 * zs); g.fillStyle = rgba(K.acc, 0.25); g.fill(); g.lineWidth = 0.5; g.strokeStyle = rgba(K.acc); g.stroke(); }
      part(g, { a: a0 }, () => {
        K.shadow(true); K.line([[-5, 0], [5, 0]], K.acc, 1); if (t < -0.01) K.line([[0, 0], [0, t]], K.acc, 1.1);
        K.line([[-3.5, t], [3.5, t]], K.acc, 1); head(0, t, 0); head(0, 0, 180); K.shadow(false);
      });
      const vw = K.tw(val, 7, 900), aN = fadeK(c.ti, 0.1), aU = fadeK(c.ti, 0.2), aC = fadeK(c.ti, 0.25);
      K.shadow(true);
      if (aN > 0) part(g, { a: aN }, () => K.text(val, 5, t + 4, 7, K.ink, "left", 900, 1));
      if (aU > 0) part(g, { a: aU }, () => K.text(u, 6 + vw, t + 4, 4.2, K.acc, "left", 800, 0.8));
      if (cap && aC > 0) part(g, { a: aC }, () => K.text(cap, 5, t + 9.5, 3.2, K.acc, "left", 800, 0.6));
      K.shadow(false);
      return;
    }
    // kat / alan: hedef nokta + çizilen ok + açılan kutu
    const bxX = 27.5, vw = K.tw(val, 7, 900), fw = K.tw(raw, 7, 900), uw = K.tw(u, 4.2, 800), cw = cap ? K.tw(cap, 3.2, 800) : 0;
    const bw = Math.max(fw + uw + 1, cw) + 9, bh = cap ? 19 : 15, by = -14 - bh / 2 - (cap ? 2 : 0);
    const rs = kf(c.ti, [[0.05, 0], [0.4, 1]], "kin"), ds = kf(c.ti, [[0, 0], [0.2, 1.3], [0.32, 1]], "kin"), q = EOC((c.ti - 0.15) / 0.5);
    if (rs > 0.001) { K.circ(0, 0, 3 * rs); g.lineWidth = 0.6; g.strokeStyle = rgba(K.acc, 0.75); g.stroke(); }
    if (ds > 0.001) { K.circ(0, 0, 1.3 * ds); g.fillStyle = rgba(K.acc); g.fill(); }
    const a0 = fadeK(c.ti, 0, 0.12);
    part(g, { a: a0 }, () => { K.shadow(true); if (q > 0) K.line([[4, -2.4], [bxX - 1.5, -14]], K.acc, 1, q); head(4, -2.4, -60); K.shadow(false); });
    const sx = kf(c.ti, [[0.45, 0], [0.8, 1]], "kin"), ab = fadeK(c.ti, 0.45, 0.25);
    if (sx > 0.001) part(g, { a: ab, sx, sy: 1, ax: bxX, ay: by }, () => {
      K.shadow(true); K.rr(bxX, by, bw, bh, 0.8); g.fillStyle = rgba(K.bx, 0.92); g.fill(); K.shadow(false);
      g.fillStyle = rgba(K.acc); g.fillRect(bxX, by, 1.2, bh);
    });
    const aN = fadeK(c.ti, 0.55, 0.25), aU = fadeK(c.ti, 0.6, 0.25);
    if (cap && aU > 0) part(g, { a: aU }, () => K.text(cap, bxX + 4.5, by + 5.6, 3.2, K.acc, "left", 800));
    if (aN > 0) part(g, { a: aN }, () => K.text(val, bxX + 4.5, by + bh - 4.4, 7, K.ink, "left", 900));
    if (aU > 0) part(g, { a: aU }, () => K.text(u, bxX + 5.5 + vw, by + bh - 4.4, 4.2, K.acc, "left", 800));
  }
  D.ms3 = measure;

  const IN_LEN = { pin: 0.7, radar: 0.7, flag: 0.8, round: 0.7, callout: 1.32, label3d: 0.75, box3d: 1.0, pill3d: 1.0, title3d: 0.95, groundtext: 0.9, standtext: 0.9, ms3: 0.9 };

  (root.PRV_R = root.PRV_R || {}).loc = function (id, P) {
    const K0 = root.MORAJ, PL = root.PRLOC;
    const p = K0 && K0.loc && K0.loc.find((x) => x.id === id);
    if (!p || !PL || !PL.ok(p) || !D[p.pv]) return null;
    P = P || {}; U.loadFonts();
    // v5.5 prcust: P.cx (yazılar, renkler, boyut, çizgi kalınlığı, yön, giriş / çıkış); yoksa sekmedeki ayarlar
    const a0 = CX.get(P, "anim", P.anim), anim = ["none", "fade", "rise", "pop"].indexOf(a0) >= 0 ? a0 : "pop";
    const size = (Number(P.prSize) > 0 ? Number(P.prSize) : (Number(P.size) > 0 ? Number(P.size) : 1)) * CX.num(P, "size", 100, 10, 400) / 100;
    const outDef = P.out !== false && P.out !== "off";
    const inLen = IN_LEN[p.pv] || 1, dur = Number(P.dur) > 0 ? Number(P.dur) : 5, outOn = (CX.has(P, "mode") ? CX.mode(P) === "both" : outDef) && anim !== "none";
    const acc = U.hex(CX.col(P, "acc", P.color), "#ACDB3C"), bx = U.hex(CX.col(P, "box", P.box), "#111212"), ink = U.hex(CX.col(P, "ink", P.ink), "#F4F7EC");
    const L = String(CX.get(P, "label", P.label || "")).slice(0, 40), Sb = String(CX.get(P, "sub", P.sub || "")).slice(0, 40);
    const fv = String(CX.get(P, "font", "") || ""), lw = CX.num(P, "lw", 100, 10, 500) / 100, dir = String(CX.get(P, "dir", P.dir || p.def || ""));
    return {
      dur,
      draw(g, t, o) {
        const W = o.W || 1920, H = o.H || 1080, Dd = o.dur || dur, u = Math.min(W, H) / 1080 * 5.2 * size;
        const O = Math.min(0.6, Dd / 4), tOut = Dd - O, out = outOn && t >= tOut ? clamp((t - tOut) / O, 0, 1) : 0;
        // giriş saati: pop / rise -> gerçek kurulum; fade / none -> son hâl
        let ti = anim === "pop" || anim === "rise" ? t : 99, alpha = 1, dy = 0, sc = 1;
        if (anim === "fade") alpha = kf(t, [[0, 0], [0.6, 1]], "easy");
        if (anim === "rise") { dy = kf(t, [[0, 0.05 * H], [Math.min(0.7, inLen), 0]], "decel"); alpha = kf(t, [[0, 0], [0.3, 1]], "easy"); }
        if (out > 0) {
          if (anim === "pop") { ti = inLen * (1 - out); alpha *= out > 0.75 ? 1 - (out - 0.75) / 0.25 : 1; sc = kf(out, [[0, 1], [0.35, 1.04], [1, 0.85]], "easy"); }
          else if (anim === "rise") { ti = inLen * (1 - out * 0.6); dy -= U.EZ.accel(out) * 0.04 * H; alpha *= 1 - U.EZ.easy(out); }
          else alpha *= 1 - U.EZ.easy(out);
        }
        if (alpha <= 0.001) return;
        // sayaç: gerçek saat (fade'de de sayar); çıkışta son değerde kalır
        const count = (delay, cd) => (1 - Math.pow(2, -10 * clamp((t - (anim === "none" ? -99 : anim === "fade" ? 0.1 : delay)) / cd, 0, 1))) / (1 - Math.pow(2, -10));
        const c = { ti, ta: t, la: 1 - out, loops: true, L, Sb, dir: dir || p.def, def: p.def, pv: p.pv, lang: P.lang, p, acc, bx, ink, o, px: u, count, fv, lw };
        g.save(); g.translate(W / 2, H / 2 + dy); g.scale(u * sc, u * sc); g.globalAlpha *= alpha; g.lineJoin = "round"; g.lineCap = "round";
        const Kt = kit(g, c); Kt.k0 = u;
        D[p.pv](g, Kt, c);
        g.restore();
      }
    };
  };
  // ---- v5.5 prcust: Özelleştir alanları (konum işaretleri / callout'lar) ----
  const VN = { left: ["Sol", "Left"], center: ["Orta", "Center"], right: ["Sağ", "Right"], fill: ["Dolgu", "Fill"], outline: ["Kontur", "Outline"], glow: ["Parlama", "Glow"], plain: ["Sade", "Plain"], named: ["Adlı", "Named"] };
  const NOSUB = ["groundtext", "standtext"];
  PRM.loc = function (id, P) {
    const K0 = root.MORAJ, PL = root.PRLOC, p = K0 && K0.loc && K0.loc.find((x) => x.id === id);
    if (!p || !PL || !PL.ok(p) || !D[p.pv]) return null;
    P = P || {};
    const Tg = { g: "Yazı", ge: "Text" }, Cg = { g: "Renkler", ge: "Colors" }, Sg = { g: "Görünüm", ge: "Look" }, G = { g: "Genel", ge: "General" }, out = [];
    const ms = p.pv === "ms3", lbl = String(P.label || "");
    out.push(Object.assign({ k: "label", t: "text", one: true, tr: ms ? "Değer (ör. 96 m)" : "Etiket", en: ms ? "Value (e.g. 96 m)" : "Label", def: lbl, max: 40 }, Tg));
    if (NOSUB.indexOf(p.pv) < 0) out.push(Object.assign({ k: "sub", t: "text", one: true, tr: ms ? "Başlık" : "Alt yazı", en: ms ? "Caption" : "Subtitle", def: String(P.sub || ""), max: 40 }, Tg));
    out.push(Object.assign({ k: "font", t: "font", tr: "Yazı tipi", en: "Font", def: "ZTHakimi-ExtraBold" }, Tg));
    out.push(Object.assign({ k: "acc", t: "color", tr: "Vurgu rengi", en: "Accent color", def: CX.hex6(P.color) || "#ACDB3C" }, Cg),
      Object.assign({ k: "box", t: "color", tr: "Kutu rengi", en: "Box color", def: CX.hex6(P.box) || "#111212" }, Cg),
      Object.assign({ k: "ink", t: "color", tr: "Yazı rengi", en: "Text color", def: CX.hex6(P.ink) || "#F4F7EC" }, Cg));
    out.push(Object.assign({ k: "size", t: "num", tr: "Boyut", en: "Size", def: 100, min: 20, max: 300, step: 5, unit: "%" }, Sg),
      Object.assign({ k: "lw", t: "num", tr: "Çizgi kalınlığı", en: "Line width", def: 100, min: 25, max: 400, step: 5, unit: "%" }, Sg));
    if (p.vars) out.push(Object.assign({ k: "dir", t: "select", tr: p.pv === "callout" ? "Yön" : "Stil", en: p.pv === "callout" ? "Direction" : "Style", opts: p.vars.map((v) => [v, (VN[v] || [v])[0], (VN[v] || [v, v])[1]]), def: P.dir || p.def }, Sg));
    out.push(Object.assign({ k: "anim", t: "select", tr: "Giriş", en: "Entrance", opts: [["pop", "Kurulum", "Build"], ["rise", "Yüksel", "Rise"], ["fade", "Belir", "Fade"], ["none", "Yok", "None"]], def: ["none", "fade", "rise", "pop"].indexOf(P.anim) >= 0 ? P.anim : "pop" }, G));
    return out.concat(CX.gen(Object.assign({}, P, { out: P.out !== false && P.out !== "off" })));
  };
})(window);
