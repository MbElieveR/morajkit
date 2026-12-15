/* FLUX v4.9 — Premiere "Hazır Klip": Şekil öğeleri (K.shape, 21 öğe) canvas çizicisi.
 * Sözleşme: tools/PRCLIP-API.md. AE sürümü jsx/host.jsx AE.SH.* ile aynı geometri, süre ve eğriler
 * (1080p birimleri, k = min(W, H) / 1080). P = main.js payload("shape"): color, color2, width, pace, label.
 * Çıkış: P.mode "both" / "out" (ya da P.out === true) ise giriş animasyonu sonda hızlıca tersine oynar.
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

  const { EZ, clamp, kf, prog, rgba, mixc, path, pointAt, stroke, fill, sample, ellipse, rrect, bez, tf, text, tw, rnd, part, clip } = U;
  const INK = [11, 13, 13];

  // Ok başı (açık V) — uçta, teğete dönük; t anında patlar (AE.shHead)
  function head(g, c, tip, deg, t) {
    const H = 30 + c.w * 1.3, s = kf(c.ti, [[t, 0], [t + 0.24 * c.p * 0.6, 1.25], [t + 0.24 * c.p, 1]], "easy");
    if (s <= 0.001) return;
    stroke(g, path(tf([[-H, -H * 0.78], [0, 0], [-H, H * 0.78]], { s, r: deg, x: tip[0], y: tip[1] })), c.c1, c.w);
  }
  const ang = (fn) => { const a = fn(0.999), b = fn(1); return Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; };
  function mid(pts) { let a = 1e9, b = 1e9, cc = -1e9, d = -1e9; pts.forEach((q) => { a = Math.min(a, q[0]); b = Math.min(b, q[1]); cc = Math.max(cc, q[0]); d = Math.max(d, q[1]); }); return [(a + cc) / 2, (b + d) / 2]; }
  // Gövdesi çizilen ok: orta noktası karenin ortasında
  function arrowPath(fn, n, dDraw) {
    const pts = sample(fn, n), M = mid(pts), P0 = path(pts.map((q) => [q[0] - M[0], q[1] - M[1]])), tip = fn(1), A = ang(fn);
    return {
      nat: dDraw + 0.3, inLen: dDraw + 0.2,
      build(g, c) {
        stroke(g, P0, c.c1, c.w, 0, prog(c.ti, 0, dDraw * c.p, "kin"));
        head(g, c, [tip[0] - M[0], tip[1] - M[1]], A, (dDraw - 0.08) * c.p);
      }
    };
  }
  // Elle çizilmiş gibi daire (AE.shLoopFn)
  const loopFn = (rx, ry, turns, a0, wob) => (u) => {
    const a = a0 + u * turns * Math.PI * 2, r = 1 + (wob ? (0.05 * Math.sin(3 * a + 1) + 0.035 * Math.sin(5 * a + 2)) : 0) + 0.05 - 0.09 * u;
    return [Math.cos(a) * rx * r, Math.sin(a) * ry * r];
  };
  // Fare imleci (ucu 0,0) + tıklama dalgası (AE.shCursor)
  const CUR = [[0, 0], [0, 50], [12, 39], [21, 58], [29, 54], [20, 36], [36, 36]].map((q) => [q[0] * 1.3, q[1] * 1.3]);
  function cursor(g, c, tIn, tClick, from) {
    const p = c.p, ti = c.ti;
    // dalga (imlecin altında)
    const rs = kf(ti, [[tClick, 0], [tClick + 0.5 * p, 75]], "decel"), ra = kf(ti, [[tClick, 0], [tClick + 0.03, 1], [tClick + 0.5 * p, 0]], "linear");
    if (rs > 0.5 && ra > 0) stroke(g, path(ellipse(rs, rs), true), c.rip || c.c1, c.w * 0.6, 0, 1, ra);
    const pos = kf(ti, [[tIn, from], [tClick - 0.1 * p, [0, 0]]], "kinStrong"), a = kf(ti, [[tIn, 0], [tIn + 0.15 * p, 1]], "easy");
    const s = kf(ti, [[tClick, 1], [tClick + 0.08, 0.85], [tClick + 0.22, 1]], "easy");
    part(g, { x: pos[0], y: pos[1], s, a }, () => {
      const P0 = path(CUR, true); fill(g, P0, c.cur || c.c2); stroke(g, P0, c.ink || INK, 3.5);
    });
  }
  // Merkezden fırlayan çizgiler (AE.shRays: trim sonu decel, trim başı kin)
  function rays(g, c, n, r1, r2, a0, t, d, col, mult, jitter) {
    const e = prog(c.ti, t, d * 0.55, "decel"), s = prog(c.ti, t + d * 0.25, d * 0.75, "kin");
    if (e <= s) return;
    for (let i = 0; i < n; i++) {
      const a = (a0 + i * 360 / n) * Math.PI / 180, rr = jitter ? r2 * (0.8 + 0.35 * rnd(i, n)) : r2;
      stroke(g, path([[Math.cos(a) * r1, Math.sin(a) * r1], [Math.cos(a) * rr, Math.sin(a) * rr]]), col, c.w * mult, s, e);
    }
  }
  // 4 köşeli parıltı yıldızı (AE.shStar)
  function star(g, c, R, pos, t, col) {
    const p = c.p, s = kf(c.ti, [[t, 0], [t + 0.22 * p, 1.2], [t + 0.38 * p, 1], [t + 0.9 * p, 1], [t + 1.2 * p, 0]], "easy");
    if (s <= 0.001) return;
    const r = kf(c.ti, [[t, -45], [t + 1.2 * p, 90]], "decel"), D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    let pts = [];
    for (let i = 0; i < 4; i++) { const a = D[i], b = D[(i + 1) % 4]; pts = pts.concat(bez([a[0] * R, a[1] * R], [a[0] * R * 0.38, a[1] * R * 0.38], [b[0] * R * 0.38, b[1] * R * 0.38], [b[0] * R, b[1] * R], 12).slice(i ? 1 : 0)); }
    fill(g, path(tf(pts, { s, r, x: pos[0], y: pos[1] }), true), col);
  }

  // ---- Öğeler: her biri { nat (doğal süre, pace=1), inLen, transient?, build(g, c) } ----
  const SH = {};
  SH.arrow = () => arrowPath((u) => [-190 + 380 * u, 55 - 110 * u], 1, 0.45);
  SH.arrow_curve = () => arrowPath((u) => [-220 + 440 * u, 60 - 40 * u - 190 * Math.sin(Math.PI * u)], 64, 0.65);
  SH.arrow_loop = () => arrowPath((u) => { const th = u * Math.PI * 2, cc = 70, b = 110; return [cc * th + b * Math.sin(th) - cc * Math.PI, b * Math.cos(th)]; }, 160, 0.85);
  SH.arrow_point = () => {
    const P0 = path([[-230, -26], [-95, -26], [-95, -72], [0, 0], [-95, 72], [-95, 26], [-230, 26]], true);
    return {
      nat: 4, inLen: 0.45, loop: true,
      build(g, c) {
        const p = c.p, s = kf(c.ti, [[0, 0], [0.38 * p * 0.6, 1.18], [0.38 * p, 1]], "easy"), t = c.ta - 0.4 * p;
        const dx = t < 0 ? 0 : Math.abs(Math.sin(t * Math.PI * 1.6 / p)) * 34;
        part(g, { x: 115 - dx, s }, () => { fill(g, P0, c.c1); stroke(g, P0, c.c2, c.w * 0.45); });
      }
    };
  };
  SH.circle = () => {
    const P0 = path(sample(loopFn(260, 130, 1.08, -2.6, false), 160));
    return { nat: 1, inLen: 0.75, build(g, c) { stroke(g, P0, c.c1, c.w, 0, prog(c.ti, 0, 0.7 * c.p, "kin")); } };
  };
  SH.scribble = () => {
    const base = sample(loopFn(260, 130, 1.15, -2.4, true), 200);
    return {
      nat: 1.1, inLen: 0.9,
      build(g, c) {
        // Wiggle Paths (Roughen 2.5 px, 3 Hz): normal yönünde yumuşak titreşim
        const tt = c.ta * 3, pts = base.map((q, i) => {
          const a = base[Math.max(0, i - 1)], b = base[Math.min(base.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
          const j = 2.5 * (Math.sin(i * 0.61 + tt * 2.1) * 0.6 + Math.sin(i * 1.73 + tt * 3.7 + 1.3) * 0.4) + 2.5 * Math.sin(i * 0.23 + 0.7);
          return [q[0] - dy / L * j, q[1] + dx / L * j];
        });
        stroke(g, path(pts), c.c1, c.w, 0, prog(c.ti, 0, 0.85 * c.p, "easy"));
      }
    };
  };
  SH.box = () => {
    const P0 = path(rrect(600, 220, 18), true);
    return { nat: 1, inLen: 0.75, build(g, c) { const e = prog(c.ti, 0, 0.7 * c.p, "kin"); stroke(g, P0, c.c1, c.w, 0, e); } };
  };
  SH.corners = () => {
    const D = [600, 220], L = clamp(Math.min(D[0], D[1]) * 0.28, 24, 90), sx = [-1, 1, 1, -1], sy = [-1, -1, 1, 1], rot = [0, 90, 180, 270];
    return {
      nat: 0.8, inLen: 0.65,
      build(g, c) {
        for (let i = 0; i < 4; i++) {
          const t = i * 0.05 * c.p, cx = sx[i] * D[0] / 2, cy = sy[i] * D[1] / 2;
          const pos = kf(c.ti, [[t, [cx + sx[i] * 80, cy + sy[i] * 80]], [t + 0.45 * c.p, [cx, cy]]], "kinStrong");
          const s = kf(c.ti, [[t, 1.4], [t + 0.45 * c.p, 1]], "kinStrong"), a = kf(c.ti, [[t, 0], [t + 0.2 * c.p, 1]], "easy");
          if (a > 0) stroke(g, path(tf([[0, L], [0, 0], [L, 0]], { s, r: rot[i], x: pos[0], y: pos[1] })), c.c1, c.w, 0, 1, a);
        }
      }
    };
  };
  SH.underline = () => {
    const W = 560, P0 = path(sample((u) => [-W / 2 + W * u, -9 * Math.sin(Math.PI * u) + 4 * u], 40));
    return { nat: 0.7, inLen: 0.5, build(g, c) { stroke(g, P0, c.c1, c.w, 0, prog(c.ti, 0, 0.45 * c.p, "decel")); } };
  };
  SH.cross = () => {
    const w = 180, h = 120, A = path([[-w, -h], [w, h]]), B = path([[w, -h], [-w, h]]);
    return {
      nat: 0.8, inLen: 0.6,
      build(g, c) {
        stroke(g, A, c.c1, c.w, 0, prog(c.ti, 0, 0.3 * c.p, "kin"));
        stroke(g, B, c.c1, c.w, 0, prog(c.ti, 0.25 * c.p, 0.3 * c.p, "kin"));
      }
    };
  };
  SH.cursor = () => ({ nat: 1.4, inLen: 1.4, build(g, c) { cursor(g, c, 0, 0.8 * c.p, [300, 230]); } });
  const subDef = (P) => {
    const label = String((P && P.label) || "ABONE OL").slice(0, 40), en = (P && P.lang === "en") || (!(P && P.lang) && /SUBSCRIBE/i.test(label));
    return { label, done: en ? "SUBSCRIBED" : "ABONE OLUNDU" };
  };
  SH.subscribe = (P) => {
    const sd = subDef(P), label = String(CX.get(P, "lbl", sd.label)).slice(0, 40), done = String(CX.get(P, "done", sd.done)).slice(0, 40);
    const fs = 44, bh = 100, px = 56, n = Math.max(label.length, done.length), F0 = CX.get(P, "font", "");
    const bwEst = Math.max(n * fs * 0.66 + px * 2, 300), grey = U.hex(CX.col(P, "doneBg", "#3A3D38")), doneCol = U.hex(CX.col(P, "doneTx", "#DBDED9")), txCol = U.hex(CX.col(P, "btnTx", "#0B0D0D"));
    return {
      nat: 2.2, inLen: 2.2,
      build(g, c) {
        const p = c.p, tc = 1.0 * p, ti = c.ti, FF = F0 ? CX.font(F0, U.bodyOf(c.o), 700) : { w: 700, fam: U.bodyOf(c.o) }, F = FF.fam;
        const sc = kf(ti, [[0, 0], [0.28 * p, 1.08], [0.42 * p, 1], [tc, 1], [tc + 0.08, 0.92], [tc + 0.28, 1]], "easy");
        const isDone = ti >= tc + 0.05, s = isDone ? done : label, sw = kf(ti, [[tc, 0], [tc + 0.1, 1]], "linear");
        part(g, { s: sc }, () => {
          const bw = Math.max(tw(g, s, fs, F, FF.w) + px * 2, 300);
          fill(g, path(rrect(bw, bh, bh / 2), true), mixc(c.c1, grey, sw));
          text(g, s, 0, 0, fs, F, FF.w, isDone ? doneCol : txCol, "center");
        });
        // imleç ayrı katmanda (buton ölçeğinden bağımsız)
        part(g, { x: Math.min(bwEst / 2 - 70, 120), y: 20 }, () => cursor(g, c, 0.35 * p, tc, [280, 220]));
      }
    };
  };
  SH.like = () => {
    const s0 = 6.2, heart = path(sample((u) => { const t = u * Math.PI * 2, a = Math.sin(t); return [16 * a * a * a * s0, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s0 - 18]; }, 120, true), true);
    return {
      nat: 0.9, inLen: 0.6,
      build(g, c) {
        const p = c.p, s = kf(c.ti, [[0, 0], [0.22 * p, 1.28], [0.36 * p, 0.9], [0.5 * p, 1]], "easy");
        rays(g, c, 8, 135, 190, 22.5, 0.12 * p, 0.45 * p, c.c2, 0.7, false);
        part(g, { s }, () => fill(g, heart, c.c1));
      }
    };
  };
  SH.bell = () => {
    const V = [[0, -95], [-62, -30], [-72, 45], [-100, 72], [100, 72], [72, 45], [62, -30]];
    const I = [[35, 0], [4, -28], [0, -20], [10, -10], [0, 0], [8, 14], [4, 28]], O = [[-35, 0], [-4, 28], [-8, 14], [0, 0], [-10, -10], [0, -20], [-4, -28]];
    let pts = [];
    for (let i = 0; i < V.length; i++) { const a = V[i], b = V[(i + 1) % V.length], o = O[i], n = I[(i + 1) % V.length];
      pts = pts.concat(bez(a, [a[0] + o[0], a[1] + o[1]], [b[0] + n[0], b[1] + n[1]], b, 14).slice(0, -1)); }
    const body = path(pts, true), knob = path(ellipse(12, 12, 0, -104), true), clap = path(ellipse(20, 13, 0, 88), true), badge = path(ellipse(26, 26, 68, -66), true);
    return {
      nat: 4, inLen: 0.7, loop: true,
      build(g, c) {
        const p = c.p, s = kf(c.ti, [[0, 0], [0.4 * p * 0.6, 1.12], [0.4 * p, 1]], "easy");
        const t = c.ta - 0.3 * p, per = 2.4 * p, m = t < 0 ? 0 : t % per;
        const r = t < 0 ? 0 : 16 * Math.sin(m * Math.PI * 2 * 2.4 / p) * Math.exp(-m * 2.4 / p);
        part(g, { s, r, ax: 0, ay: -104 }, () => { fill(g, clap, c.c1); fill(g, body, c.c1); fill(g, knob, c.c1); });
        const bs = kf(c.ti, [[0.35 * p, 0], [0.35 * p + 0.3 * p * 0.6, 1.25], [0.65 * p, 1]], "easy");
        part(g, { s: bs, ax: 68, ay: -66 }, () => { fill(g, badge, c.bad || [255, 59, 48]); stroke(g, badge, c.badR || [255, 255, 255], 5); });
      }
    };
  };
  SH.check = () => {
    const disc = path(ellipse(100, 100), true), mark = path([[-46, 2], [-14, 34], [50, -32]]);
    return {
      nat: 0.9, inLen: 0.65,
      build(g, c) {
        const p = c.p, s = kf(c.ti, [[0, 0], [0.42 * p * 0.6, 1.12], [0.42 * p, 1]], "easy");
        part(g, { s }, () => fill(g, disc, c.c1));
        stroke(g, mark, c.c2, c.w * 1.3, 0, prog(c.ti, 0.3 * p, 0.3 * p, "kin"));
      }
    };
  };
  SH.line = () => {
    const W = 350, P0 = path([[-W, 0], [W, 0]]);
    return {
      nat: 1.6, inLen: 1.6, transient: true,
      build(g, c) {
        const p = c.p, K1 = [[0, 0.5], [0.45 * p, 0], [1.1 * p, 0], [1.5 * p, 0.5]], K2 = [[0, 0.5], [0.45 * p, 1], [1.1 * p, 1], [1.5 * p, 0.5]];
        stroke(g, P0, c.c1, c.w, kf(c.ti, K1, "kin"), kf(c.ti, K2, "kin"));
      }
    };
  };
  SH.burst = () => ({
    nat: 0.8, inLen: 0.8, transient: true,
    build(g, c) {
      rays(g, c, 5, 60, 150, -54, 0.05 * c.p, 0.55 * c.p, c.c2, 0.7, true);
      rays(g, c, 5, 70, 200, -90, 0, 0.55 * c.p, c.c1, 1, true);
    }
  });
  SH.sparkle = () => ({
    nat: 1.6, inLen: 1.6, transient: true,
    build(g, c) {
      star(g, c, 30, [-125, 75], 0.3 * c.p, c.c2);
      star(g, c, 40, [130, -95], 0.15 * c.p, c.c2);
      star(g, c, 90, [0, 0], 0, c.c1);
    }
  });
  SH.ripple = () => ({
    nat: 1.4, inLen: 1.4, transient: true,
    build(g, c) {
      for (let i = 2; i >= 0; i--) {
        const t = i * 0.25 * c.p, d = 0.9 * c.p, r = kf(c.ti, [[t, 0], [t + d, 160]], "decel"), a = kf(c.ti, [[t, 1], [t + d, 0]], "accel");
        if (c.ti >= t && r > 0.5 && a > 0) stroke(g, path(ellipse(r, r), true), i === 1 ? c.c2 : c.c1, c.w * 0.8, 0, 1, a);
      }
    }
  });
  SH.speed = () => ({
    nat: 1.2, inLen: 1.2, transient: true,
    build(g, c) {
      const W = c.W * 0.45;
      for (let i = 0; i < 7; i++) {
        const y = -150 + 300 * i / 6 + (rnd(i, 3) - 0.5) * 30, x0 = -W + rnd(i, 5) * 120, x1 = W - rnd(i, 7) * 120;
        const t = rnd(i, 9) * 0.35 * c.p, d = (0.4 + rnd(i, 11) * 0.2) * c.p;
        const e = prog(c.ti, t, d, "decel"), s = prog(c.ti, t + d * 0.35, d * 0.9, "kin");
        if (e > s) stroke(g, path([[x0, y], [x1, y]]), i % 3 === 1 ? c.c2 : c.c1, c.w * (i % 2 ? 0.5 : 0.8), s, e);
      }
    }
  });
  SH.confetti = () => {
    const box = path(rrect(16, 9, 0), true), dot = path(ellipse(5.5, 5.5), true);
    return {
      nat: 2.1, inLen: 2.1, transient: true,
      build(g, c) {
        const p = c.p, t = Math.max(0, c.ti) / p, e = 1 - Math.exp(-t * 2.8);
        if (c.ti <= 0) return;
        const cols = [c.c1, c.c2, mixc(c.c1, c.c2, 0.5)];
        for (let i = 0; i < 24; i++) {
          const r1 = rnd(i, 1), r2 = rnd(i, 2), r3 = rnd(i, 3), a = -Math.PI / 2 + (r1 - 0.5) * Math.PI * 1.5, sp = 650 + r2 * 700;
          const vx = Math.cos(a) * sp, vy = Math.sin(a) * sp, op = t < 1.3 ? 1 : Math.max(0, 1 - (t - 1.3) * 1.6);
          const s = t < 0.12 ? t / 0.12 : 1;
          part(g, { x: vx / 2.8 * e, y: vy / 2.8 * e + 520 * t * t, r: r3 * 360 + t * (r3 - 0.5) * 900, sx: s * Math.cos(t * (6 + r2 * 8)), sy: s, a: op },
            () => fill(g, i % 3 === 2 ? dot : box, cols[i % 3]));
        }
      }
    };
  };

  (root.PRV_R = root.PRV_R || {}).shape = function (id, P) {
    const key = String(id || "").replace(/^sh_/, "");
    if (!SH[key]) return null;
    P = P || {};
    U.loadFonts();
    // v5.5 prcust: P.cx -> renkler / kalınlık / boyut / mod (yoksa sekmedeki ayarlar)
    if (P.cx) P = Object.assign({}, P, { mode: CX.mode(P, P.mode) });
    const it = SH[key](P), p = clamp(Number(P.pace) > 0 ? Number(P.pace) : 1, 0.3, 3), w = clamp(CX.num(P, "w", Number(P.width) > 0 ? Number(P.width) : 10), 0.5, 200);
    const c1 = U.hex(CX.col(P, "c1", P.color), "#ACDB3C"), c2 = U.hex(CX.col(P, "c2", P.color2), "#FFFFFF");
    const ex = { ink: CX.has(P, "ink") ? U.hex(CX.col(P, "ink", "#0B0D0D")) : null, cur: CX.has(P, "cur") ? U.hex(CX.col(P, "cur", "")) : null, rip: CX.has(P, "rip") ? U.hex(CX.col(P, "rip", "")) : null,
      bad: CX.has(P, "bad") ? U.hex(CX.col(P, "bad", "#FF3B30")) : null };
    const nat = it.nat * p, dur = it.transient ? Math.max(1, nat + 0.25) : Math.max(3, nat + 1.5);
    return clip({
      P, dur, inLen: it.inLen * p, transient: !!it.transient, size: (Number(P.size) > 0 ? Number(P.size) : 1) * CX.num(P, "size", 100, 10, 400) / 100,
      build(g, c) { c.p = p; c.w = w; c.c1 = c1; c.c2 = c2; c.ink = ex.ink; c.cur = ex.cur; c.rip = ex.rip; c.bad = ex.bad; it.build(g, c); }
    });
  };
  // ---- v5.5 prcust: Özelleştir alanları (tools/PRCUST-API.md) ----
  // Öğe başına renk adları: [birinci renk, ikinci renk (null = kullanılmıyor)]
  const CN = {
    arrow: [["Ok rengi", "Arrow color"], null], arrow_curve: [["Ok rengi", "Arrow color"], null], arrow_loop: [["Ok rengi", "Arrow color"], null],
    arrow_point: [["Dolgu rengi", "Fill color"], ["Kontur rengi", "Outline color"]], circle: [["Çizgi rengi", "Line color"], null], scribble: [["Çizgi rengi", "Line color"], null],
    box: [["Çerçeve rengi", "Frame color"], null], corners: [["Köşe rengi", "Corner color"], null], underline: [["Çizgi rengi", "Line color"], null], cross: [["Çarpı rengi", "Cross color"], null],
    cursor: [["Tıklama dalgası rengi", "Click ripple color"], ["İmleç rengi", "Cursor color"]], subscribe: [["Buton rengi", "Button color"], ["İmleç rengi", "Cursor color"]],
    like: [["Kalp rengi", "Heart color"], ["Işın rengi", "Ray color"]], bell: [["Zil rengi", "Bell color"], null], check: [["Daire rengi", "Disc color"], ["İşaret rengi", "Mark color"]],
    line: [["Çizgi rengi", "Line color"], null], burst: [["Uzun ışın rengi", "Long ray color"], ["Kısa ışın rengi", "Short ray color"]],
    sparkle: [["Büyük yıldız rengi", "Big star color"], ["Küçük yıldız rengi", "Small star color"]], ripple: [["Dalga rengi", "Ripple color"], ["Orta dalga rengi", "Middle ripple color"]],
    speed: [["Çizgi rengi", "Line color"], ["İkinci çizgi rengi", "Second line color"]], confetti: [["Renk 1", "Color 1"], ["Renk 2", "Color 2"]]
  };
  const STROKE = ["arrow", "arrow_curve", "arrow_loop", "arrow_point", "circle", "scribble", "box", "corners", "underline", "cross", "cursor", "subscribe", "check", "line", "burst", "ripple", "speed"];
  PRM.shape = function (id, P) {
    const key = String(id || "").replace(/^sh_/, "");
    if (!SH[key]) return null;
    P = P || {};
    const n = CN[key] || [["Renk 1", "Color 1"], ["Renk 2", "Color 2"]], C = { g: "Renkler", ge: "Colors" }, S = { g: "Şekil", ge: "Shape" }, out = [];
    const c1 = CX.hex6(P.color) || "#ACDB3C", c2 = CX.hex6(P.color2) || "#FFFFFF";
    if (key === "subscribe") {
      const sd = subDef(P), B = { g: "Buton", ge: "Button" }, Cu = { g: "İmleç", ge: "Cursor" };
      out.push(Object.assign({ k: "lbl", t: "text", tr: "Buton yazısı", en: "Button text", def: sd.label }, B),
        Object.assign({ k: "done", t: "text", tr: "Abone olunca yazı", en: "Subscribed text", def: sd.done }, B),
        Object.assign({ k: "font", t: "font", tr: "Yazı tipi", en: "Font", def: "ZTHakimi-Bold" }, B),
        Object.assign({ k: "c1", t: "color", tr: "Buton rengi", en: "Button color", def: c1 }, B),
        Object.assign({ k: "btnTx", t: "color", tr: "Yazı rengi", en: "Text color", def: "#0B0D0D" }, B),
        Object.assign({ k: "doneBg", t: "color", tr: "Abone olunca buton rengi", en: "Subscribed button color", def: "#3A3D38" }, B),
        Object.assign({ k: "doneTx", t: "color", tr: "Abone olunca yazı rengi", en: "Subscribed text color", def: "#DBDED9" }, B),
        Object.assign({ k: "cur", t: "color", tr: "İmleç rengi", en: "Cursor color", def: c2 }, Cu),
        Object.assign({ k: "ink", t: "color", tr: "İmleç kenar rengi", en: "Cursor outline color", def: "#0B0D0D" }, Cu),
        Object.assign({ k: "rip", t: "color", tr: "Tıklama dalgası rengi", en: "Click ripple color", def: c1 }, Cu));
    } else {
      out.push(Object.assign({ k: "c1", t: "color", tr: n[0][0], en: n[0][1], def: c1 }, C));
      if (n[1]) out.push(Object.assign({ k: "c2", t: "color", tr: n[1][0], en: n[1][1], def: c2 }, C));
      if (key === "cursor") out.push(Object.assign({ k: "ink", t: "color", tr: "İmleç kenar rengi", en: "Cursor outline color", def: "#0B0D0D" }, C));
      if (key === "bell") out.push(Object.assign({ k: "bad", t: "color", tr: "Rozet rengi", en: "Badge color", def: "#FF3B30" }, C));
    }
    if (STROKE.indexOf(key) >= 0) out.push(Object.assign({ k: "w", t: "num", tr: "Kontur kalınlığı", en: "Stroke width", def: Number(P.width) > 0 ? Number(P.width) : 10, min: 1, max: 60, step: 1, unit: "px" }, S));
    out.push(Object.assign({ k: "size", t: "num", tr: "Boyut", en: "Size", def: 100, min: 20, max: 300, step: 5, unit: "%" }, S));
    const tr = SH[key](P).transient;
    return out.concat(CX.gen(P, { noMode: !!tr }));
  };
})(window);
