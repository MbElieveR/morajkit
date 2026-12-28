/* FLUX v4.9 — Premiere "Hazır Klip": yazı ön ayarları canvas renderer'ı (js/prv-text.js)
 * Sözleşme: tools/PRCLIP-API.md — window.PRV_R.text(id, P) -> { dur, draw(g, t, o) } | null
 * After Effects tarafının (jsx/host.jsx AE.textPreset / AE.cascade / AE.glitch / AE.cine / AE.textBack)
 * birebir kare kare karşılığı: harf animatörleri (expression selector eğrileri), katman dönüşümleri,
 * Gaussian Blur / Tint / CC Light Sweep / Echo / Drop Shadow efektleri ve hareket bulanıklığı yaklaşımları.
 * draw saftır: aynı (t, o) her zaman aynı kareyi verir.
 */
(function () {
  "use strict";
  const root = window;
  const R = (window.PRV_R = window.PRV_R || {});
  const K = () => window.MORAJ || {};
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

  // ---------------- Eğriler (main.js / host.jsx ile aynı) ----------------
  function cubic(x1, y1, x2, y2) {
    const A = (a, b) => 1 - 3 * b + 3 * a, B = (a, b) => 3 * b - 6 * a, C = (a) => 3 * a;
    const calc = (t, a, b) => ((A(a, b) * t + B(a, b)) * t + C(a)) * t;
    return (x) => {
      if (x <= 0) return 0; if (x >= 1) return 1;
      let lo = 0, hi = 1, t = x;
      for (let j = 0; j < 30; j++) { t = (lo + hi) / 2; if (calc(t, x1, x2) < x) lo = t; else hi = t; }
      return calc(t, y1, y2);
    };
  }
  const INF0 = { kin: [33, 80], kinStrong: [20, 90], decel: [null, 85], accel: [85, null], easy: [33, 33], linear: [null, null], glide: [12, 75] };
  const curves = {};
  // AE etki (influence) değerinden hız eğrisi — panel önizlemesindeki infCurve ile aynı
  function inf(name) {
    if (name === "linear") return (x) => Math.min(1, Math.max(0, x));
    if (curves[name]) return curves[name];
    const tab = K().inf || INF0, e = tab[name] || tab.easy || INF0.easy;
    const a = e[0] === null ? 0 : e[0] / 100, b = e[1] === null ? 0 : e[1] / 100;
    return (curves[name] = cubic(a, 0, 1 - b, 1));
  }
  // Harf ifadesi (AE.charExpr) eğrileri
  const CH = { soft: cubic(0.33, 0, 0.2, 1), strong: cubic(0.2, 0, 0.1, 1) };
  function popSc(u, c) {
    if (u < 0.55) return 0.95 * c(u / 0.55);
    if (u < 0.68) return 0.95 + 0.27 * c((u - 0.55) / 0.13);
    return 1.22 - 0.22 * c((u - 0.68) / 0.32);
  }
  // host.jsx rng (Rastgele harf sırası AE ile aynı olsun)
  function rng(seed) { let s = seed || 7; return function () { s = (s * 16807) % 2147483647; return (s % 10000) / 10000; }; }
  const GLITCH = [[0, 0, 0, 0, 0], [0.1, 1, 0.45, 0, 1], [0.2, 0.2, -0.35, 0, 1], [0.3, 1, 0.25, 10, 1], [0.45, 1, -0.12, 0, 1], [0.6, 0.5, -0.12, 0, 1], [0.7, 1, 0, 0, 0]];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, u) => a + (b - a) * u;

  // ---------------- Tuval yardımcıları ----------------
  function mkCanvas(W, H) {
    let c = null;
    try { c = document.createElement("canvas"); } catch (e) { c = null; }
    if (!c && typeof OffscreenCanvas !== "undefined") c = new OffscreenCanvas(W, H);
    c.width = W; c.height = H;
    return c;
  }
  let MC = null;
  function measureCtx() { if (!MC) MC = mkCanvas(8, 8).getContext("2d"); return MC; }
  function hexRgb(h, def) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(h || "").trim());
    const n = m ? parseInt(m[1], 16) : parseInt(def.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rrect(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  // ---------------- Yerleşim (AE yeni başlık AE.titleSize: 55 px @1080 kısa kenar, kalınlık 900, izleme 10, ortalı, satır aralığı %120) ----------------
  // Harf konumları önek genişliklerinden (kerning dahil) ölçülür.
  // st (v5.5 prcust, P.cx): { fv: yazı tipi değeri ("" = panel fontu, 900), size (px @1080), trk (1/1000 em), lh (%) }
  function layout(txt, o, st) {
    st = st || {};
    const k = Math.min(o.W, o.H) / 1080, fam = o.font || '"Hakimi", "Segoe UI", sans-serif';
    const F = st.fv ? CX.font(st.fv, fam, 900) : { w: 900, fam, it: false };
    const size = st.size > 0 ? st.size : 110, tk = st.trk === undefined ? 10 : st.trk, lhp = st.lh > 0 ? st.lh : 120;
    let ready = "";
    try { ready = document.fonts ? document.fonts.status + document.fonts.size : ""; } catch (e) { ready = ""; }
    const key = [txt, o.W, o.H, fam, ready, F.w, F.fam, F.it, size, tk, lhp].join("\u0001");
    if (layout.c && layout.c.key === key) return layout.c.L;
    const m = measureCtx(), lines = txt.split("\n");
    let fs = size * k; // v5.18: Premiere varsayılanı 110 (55 küçük kalıyordu; şablonlarla aynı ekran boyu)
    const fontAt = (s) => CX.css(F, s);
    m.font = fontAt(fs);
    let maxW = 0;
    lines.forEach((ln) => { const n = Array.from(ln).length; maxW = Math.max(maxW, m.measureText(ln).width + Math.max(0, n - 1) * fs * tk / 1000); });
    if (maxW > o.W * 0.88) { fs *= (o.W * 0.88) / maxW; m.font = fontAt(fs); }
    const trk = fs * tk / 1000, lh = fs * lhp / 100, capH = (m.measureText("H").actualBoundingBoxAscent || fs * 0.7);
    const out = { fs, font: fontAt(fs), trk, lh, capH, k, lines: [], chars: [] };
    let idx = 0, word = 0, inkT = Infinity, inkB = -Infinity, inkL = Infinity, inkR = -Infinity;
    lines.forEach((ln, li) => {
      const cs = Array.from(ln), base = li * lh, L = { cs: [], adv: 0, base, n: cs.length };
      let pre = "", prevSp = true;
      cs.forEach((c, ci) => {
        pre += c; const x1 = m.measureText(pre).width, cw = m.measureText(c).width, x0 = x1 - cw, sp = /\s/.test(c);
        if (!sp && prevSp && ci > 0) word++;
        if (!sp && prevSp && ci === 0 && li > 0) word++;
        prevSp = sp;
        const mm = m.measureText(c);
        const ch = { c, sp, x: x0, w: cw, ci, line: li, idx: idx++, word, base, asc: mm.actualBoundingBoxAscent || 0, dsc: mm.actualBoundingBoxDescent || 0,
          il: mm.actualBoundingBoxLeft || 0, ir: mm.actualBoundingBoxRight || (x1 - x0) };
        L.cs.push(ch); out.chars.push(ch);
      });
      L.adv = m.measureText(ln).width;
      if (cs.length) {
        const mm = m.measureText(ln), w = L.adv + (cs.length - 1) * trk;
        inkT = Math.min(inkT, base - (mm.actualBoundingBoxAscent || fs * 0.75));
        inkB = Math.max(inkB, base + (mm.actualBoundingBoxDescent || 0));
        inkL = Math.min(inkL, -w / 2 - (mm.actualBoundingBoxLeft || 0));
        inkR = Math.max(inkR, -w / 2 + w);
      }
      idx++; // satır sonu da AE'de bir karakter (\r)
      out.lines.push(L);
    });
    if (!isFinite(inkT)) { inkT = -capH; inkB = 0; inkL = -fs; inkR = fs; }
    out.nWords = Math.max(1, word + (out.chars.some((c) => !c.sp) ? 1 : 0));
    out.nLines = lines.length;
    // Mürekkep kutusunun merkezi karenin ortasına (AE.centerAnchor + konum ortada)
    out.ox = o.W / 2 - (inkL + inkR) / 2; out.oy = o.H / 2 - (inkT + inkB) / 2;
    out.rect = { l: inkL + out.ox, t: inkT + out.oy, w: inkR - inkL, h: inkB - inkT };
    out.rect.cx = out.rect.l + out.rect.w / 2; out.rect.cy = out.rect.t + out.rect.h / 2;
    layout.c = { key, L: out };
    return out;
  }
  // Ek izleme (tracking, em/1000) ile harflerin x konumu
  function charX(L, ch, extra) {
    const ln = L.lines[ch.line], tr = L.trk + extra, w = ln.adv + (ln.n - 1) * tr;
    return L.ox - w / 2 + ch.x + ch.ci * tr;
  }
  function rectAt(L, extra) {
    if (!extra) return L.rect;
    let w0 = 0, w1 = 0;
    L.lines.forEach((ln) => { w0 = Math.max(w0, ln.adv + (ln.n - 1) * L.trk); w1 = Math.max(w1, ln.adv + (ln.n - 1) * (L.trk + extra)); });
    const r = L.rect, nw = r.w + (w1 - w0);
    return { l: r.cx - nw / 2, t: r.t, w: nw, h: r.h, cx: r.cx, cy: r.cy };
  }

  // ---------------- Ön ayar tanımları ----------------
  // Harf kademeleri (AE.cascade): props(a, ch, L) -> harf durumu; a = seçici miktarı (1 = gizli)
  function cascadeDef(id, pc, nChars, L0) {
    const cd = pc.cd, st = pc.st;
    const D = {
      fade_up: { cd, st, based: "c", st0: (a, s, h) => { s.op = 1 - a; s.dy = h * 0.6 * a; s.blur = 4 * a; } },
      blur_in: { cd, st, based: "c", mid: true, st0: (a, s) => { s.op = 1 - a; s.blur = 30 * a; s.sc = 1 + 0.5 * a; } },
      random: { cd: cd * 0.6, st: st * 1.4, based: "c", mid: true, random: true, st0: (a, s) => { s.op = 1 - a; s.blur = 30 * a; s.sc = 1 + 0.5 * a; } },
      pop: { cd: cd * 0.95, st, based: "c", mid: true, kind: "pop" },
      typewriter: { cd: 0, st: pc.td, based: "c", kind: "step" },
      word_slide: { cd, st: st * 4, based: "w", st0: (a, s, h) => { s.op = 1 - a; s.dy = h * 0.6 * a; s.blur = 8 * a; } },
      rise_line: { cd, st: st * 6, based: "l", st0: (a, s, h) => { s.op = 1 - a; s.dy = h * 0.5 * a; s.blur = 6 * a; } },
      drop_in: { cd, st, based: "c", mid: true, st0: (a, s, h) => { s.op = 1 - a; s.dy = -h * 1.4 * a; s.rot = -25 * a; } },
      spin_in: { cd, st, based: "c", mid: true, st0: (a, s) => { s.op = 1 - a; s.rot = 120 * a; s.sc = 1 - a; } },
      mask_reveal: { cd, st: st * 0.8, based: "c", mask: true, st0: (a, s, h) => { s.dy = h * 1.4 * a; } }
    }[id];
    if (!D) return null;
    D.n = D.based === "w" ? L0.nWords : D.based === "l" ? L0.nLines : nChars;
    D.T = D.kind === "step" ? D.n * D.st : D.cd + (Math.max(D.n, 1) - 1) * D.st;
    if (D.random) {
      const n = nChars, ranks = []; for (let i = 0; i < n; i++) ranks.push(i);
      const r = rng(n * 7 + 3);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const tmp = ranks[i]; ranks[i] = ranks[j]; ranks[j] = tmp; }
      D.ranks = ranks;
    }
    return D;
  }

  R.text = function (id, P) {
    const M = K(), item = (M.text || []).find((x) => x.id === id);
    if (!item) return null;
    P = P || {};
    const pc = P.pace || (M.textPace && M.textPace.medium) || { cd: 0.65, st: 0.04, ld: 0.95, td: 0.06, title: 1.8, gd: 0.6, strong: false };
    const mode = CX.mode(P, P.mode);
    const txt = String(CX.get(P, "txt", P.tpl == null ? "" : P.tpl)).replace(/\r\n?/g, "\n").replace(/^\s+|\s+$/g, "") || "Başlık Yazısı";
    // v5.5 prcust: yazı tipi / boyut / renk / harf + satır aralığı (P.cx; yoksa AE ile aynı varsayılanlar)
    const ST = { fv: String(CX.get(P, "font", "") || ""), size: CX.num(P, "size", 110, 4, 600), trk: CX.num(P, "trk", 10, -300, 3000), lh: CX.num(P, "lh", 120, 40, 400) };
    const inkCol = CX.col(P, "col", "#FFFFFF");
    const nChars = Math.max(1, Array.from(txt).length);
    const ease = pc.strong ? "kinStrong" : "kin", chC = pc.strong ? CH.strong : CH.soft;
    let spec = P.spec;
    if (!spec && item.cine && M.cine && M.cine[item.cine]) { const c = M.cine[item.cine]; spec = { T: c.T(pc), tracks: c.tracks, echo: !!c.echo, mblur: !!c.mblur }; }
    // Kelime / satır sayısı için yerleşimden bağımsız kaba sayım (süre hesabı)
    const L0 = { nWords: Math.max(1, txt.split(/\s+/).filter(Boolean).length), nLines: Math.max(1, txt.split("\n").length) };
    let kind, T, cas = null;
    if (spec) { kind = "cine"; T = +spec.T || 1; }
    else if ((cas = cascadeDef(id, pc, nChars, L0))) { kind = "cas"; T = cas.T; }
    else if (id === "tracking") { kind = "track"; T = pc.ld * 1.3; }
    else if (id === "cine_zoom") { kind = "zoom"; T = pc.ld; }
    else if (id === "cine_title") { kind = "title"; T = pc.title; }
    else if (id === "swift_slide") { kind = "swift"; T = pc.ld; }
    else if (id === "glitch") { kind = "glitch"; T = pc.gd; }
    else return null;
    const HOLD = 2.5;
    const dur = +((mode !== "out" ? T : 0) + HOLD + (mode !== "in" ? T : 0)).toFixed(3);
    const mblur = kind === "swift" || (kind === "cine" && !!spec.mblur);
    const boxed = CX.bool(P, "boxed", !!P.boxed), boxCol = hexRgb(CX.col(P, "boxCol", P.boxColor), "#111212"), accCol = hexRgb(CX.col(P, "acc", P.boxAcc), "#ACDB3C");

    // Zaman penceresi (AE.textWindow; çıkış klibin sonunda biter — son kare tamamen kaybolmuş)
    function win(o, Tn) {
      const D = o.dur > 0 ? o.dur : dur, fd = 1 / (o.fps || 30), end = Math.max(fd, D - fd);
      let Tw = Tn;
      if (mode === "both" && Tw * 2 > end) Tw = end / 2.05;
      Tw = Math.max(1e-3, Math.min(Tw, end));
      return { T: Tw, s: Tn / Tw, i0: 0, i1: Tw, o0: end - Tw, o1: end };
    }
    // Giriş anim. yerel zamanı (0..Tn); çıkışta ters oynatma (AE: kaydırıcı 100->0 lineer; ayna eğri = zaman tersi)
    function tau(t, w, Tn) {
      if (mode !== "in" && t >= w.o0) return clamp((w.o1 - t) * w.s, 0, Tn);
      if (mode !== "out" && t < w.i1) return clamp((t - w.i0) * w.s, 0, Tn);
      return Tn;
    }
    const animating = (t, w) => (mode !== "out" && t <= w.i1 + 0.02) || (mode !== "in" && t >= w.o0 - 0.02);

    // Sinematik iz (AE.cine + AE.ptsKeys): giriş anahtarları + çıkış anahtarları, aradaki bölüm lineer
    function trackVal(tr, t, w) {
      const ks = [];
      if (mode !== "out") tr.i.forEach((q, j) => ks.push({ t: w.i0 + q[0] * w.T, v: q[1], e: tr.e, g: 0, j }));
      if (mode !== "in") ((mode === "both" && tr.ob) ? tr.ob : tr.o).forEach((q, j) => ks.push({ t: w.o0 + q[0] * w.T, v: q[1], e: tr.eo || tr.e, g: 1, j }));
      if (!ks.length) return null;
      if (t <= ks[0].t) return ks[0].v;
      for (let j = 0; j + 1 < ks.length; j++) {
        const a = ks[j], b = ks[j + 1];
        if (t <= b.t) {
          const x = (t - a.t) / Math.max(1e-6, b.t - a.t);
          return a.g === b.g ? lerp(a.v, b.v, inf(a.e)(x)) : lerp(a.v, b.v, x);
        }
      }
      return ks[ks.length - 1].v;
    }

    // Her kare için ortak durum: katman dönüşümü + efektler + harf durumu
    function state(t, o, L) {
      const k = L.k, h = L.rect.h, S = { op: 1, sc: 1, dx: 0, dy: 0, rot: 0, blur: 0, tint: 0, flash: 0, sweep: null, trk: 0, skew: 0, shadow: false, ch: null, echo: false, tsc: 1, top: 1, cursor: null };
      if (kind === "cas") {
        const w = win(o, cas.T), u = tau(t, w, cas.T);
        const cd = cas.cd, st = cas.st;
        S.ch = (ch) => {
          let i = cas.based === "w" ? ch.word : cas.based === "l" ? ch.line : ch.idx;
          if (cas.ranks && i < cas.ranks.length) i = cas.ranks[i];
          const s = { op: 1, sc: 1, dy: 0, rot: 0, blur: 0, skew: 0 };
          if (cas.kind === "step") { s.op = (u >= i * st + 0.0001 && u > 0) ? 1 : 0; if (u >= cas.T) s.op = 1; return s; }
          const v = cd > 0 ? clamp((u - i * st) / cd, 0, 1) : 1;
          if (cas.kind === "pop") { const sc = popSc(v, chC); s.op = Math.min(sc, 1); s.sc = sc; return s; }
          cas.st0(1 - chC(v), s, h);
          return s;
        };
        if (cas.kind === "step" && animating(t, w) && u > 0 && u < cas.T) S.cursor = u;
        S.mid = !!cas.mid; S.mask = !!cas.mask;
      } else if (kind === "track" || kind === "zoom" || kind === "title" || kind === "swift") {
        const w = win(o, T), x = inf(ease)(tau(t, w, T) / T), a = 1 - x; // a = gizli oranı
        S.op = x;
        if (kind === "track") { S.trk = 400 * a; S.blurCh = 20 * a; }
        if (kind === "zoom") { S.sc = lerp(1.35, 1, x); S.blur = 30 * a; }
        if (kind === "title") { S.sc = lerp(1.18, 1, x); S.blur = 25 * a; S.trk = 250 * a; }
        if (kind === "swift") { S.dx = -o.W * 0.18 * a; }
      } else if (kind === "glitch") {
        const w = win(o, T); let row = GLITCH[GLITCH.length - 1];
        if (mode !== "in" && t >= w.o0) {
          const y = (w.o1 - t) / w.T; let best = null;
          for (const g of GLITCH) if (g[0] >= y - 1e-9 && (!best || g[0] < best[0])) best = g;
          if (best) row = best;
        } else if (mode !== "out" && t < w.i0 + 0.7 * w.T) {
          const x = (t - w.i0) / w.T;
          for (const g of GLITCH) if (g[0] <= x + 1e-9) row = g;
        }
        S.op = row[1]; S.dx = row[2] * h; S.skew = row[3]; S.shadow = !!row[4];
      } else if (kind === "cine") {
        const w = win(o, T);
        for (const tr of spec.tracks) {
          const v = trackVal(tr, t, w);
          if (v === null) continue;
          if (tr.k === "scale") S.sc = v; else if (tr.k === "opacity") S.op = v; else if (tr.k === "blur") S.blur = v;
          else if (tr.k === "tint") S.tint = v; else if (tr.k === "sweep") S.sweep = v; else if (tr.k === "flash") S.flash = v;
          else if (tr.k === "tscale") S.tsc = v; else if (tr.k === "topacity") S.top = v;
          else if (tr.k === "y") S.dy = v * h; else if (tr.k === "x") S.dx = v * h; else if (tr.k === "rot") S.rot = v;
          else if (tr.k === "trk") S.trk = v; else if (tr.k === "skew") S.skew = v;
        }
        S.dy *= S.sc; S.dx *= S.sc; // hh = r.height * ölçek (AE ile aynı)
        if (S.tsc !== 1 || S.top !== 1) { const ts = S.tsc, to = S.top; S.mid = true; S.ch = () => ({ op: to, sc: ts, dy: 0, rot: 0, blur: 0, skew: 0 }); }
        S.echo = !!spec.echo;
      }
      if (!S.ch) { const bc = S.blurCh || 0, sk = S.skew; S.ch = () => ({ op: 1, sc: 1, dy: 0, rot: 0, blur: bc, skew: sk }); }
      // Kutu (AE.textBack): 0.45 sn, soldan sağa açılır; çıkışta hızlanarak kapanır
      if (boxed) {
        const wb = win(o, 0.45); let bx = 1;
        if (mode !== "out" && t < wb.i1) bx = inf("kin")((t - wb.i0) / wb.T);
        if (mode !== "in" && t >= wb.o0) bx = 1 - inf("accel")((t - wb.o0) / wb.T);
        S.box = clamp(bx, 0, 1);
      }
      return S;
    }

    // Katman dönüşüm matrisi (çapa = yazı kutusunun merkezi)
    function layerTf(c, S, L) {
      const r = L.rect;
      c.translate(r.cx + S.dx, r.cy + S.dy);
      if (S.rot) c.rotate(S.rot * Math.PI / 180);
      if (S.sc !== 1) c.scale(S.sc, S.sc);
      c.translate(-r.cx, -r.cy);
    }
    // Yazı "katmanı": harfler kendi animatör durumlarıyla tuvale çizilir
    function drawText(c, S, L) {
      const k = L.k, base0 = L.oy;
      c.save();
      layerTf(c, S, L);
      if (S.mask) {
        const r = L.rect, pad = r.h * 0.18;
        c.beginPath(); c.rect(-1e5, r.t - pad, 2e5, r.h + pad * 2); c.clip();
      }
      c.font = L.font; c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillStyle = inkCol;
      const extra = S.trk * L.fs / 1000;
      let lastX = null, lastB = null;
      for (const ch of L.chars) {
        const s = S.ch(ch);
        const x = charX(L, ch, extra), b = base0 + ch.base;
        if (s.op > 0.001 && S.cursor !== null && S.cursor !== undefined) { lastX = x + ch.w; lastB = b; }
        if (ch.sp || s.op <= 0.001 || s.sc <= 0.0005) continue;
        const ax = x + ch.w / 2, ay = S.mid ? b - L.capH / 2 : b;
        c.save();
        c.globalAlpha = clamp(s.op, 0, 1);
        if (s.blur > 0.05) c.filter = `blur(${(s.blur * k * S.sc).toFixed(2)}px)`;
        c.translate(ax, ay + s.dy * 1);
        if (s.rot) c.rotate(s.rot * Math.PI / 180);
        if (s.sc !== 1) c.scale(s.sc, s.sc);
        if (s.skew) c.transform(1, 0, -Math.tan(s.skew * Math.PI / 180), 1, 0, 0);
        c.fillText(ch.c, -ch.w / 2, b - ay);
        c.restore();
      }
      // Daktilo imleci (yalnız yazarken; AE'de yok, Premiere klibine okunabilirlik için)
      if (S.cursor !== null && S.cursor !== undefined) {
        const ln = L.lines[0];
        if (lastX === null) { lastX = charX(L, ln.cs[0] || { line: 0, x: 0, ci: 0 }, extra); lastB = base0 + ln.base; }
        c.globalAlpha = 1; c.fillStyle = inkCol;
        c.fillRect(lastX + L.fs * 0.06, lastB - L.capH * 1.08, Math.max(2, L.fs * 0.055), L.capH * 1.26);
      }
      c.restore();
    }
    // Kutu: yazının arkasında, katman dönüşümünü ve opaklığını izler
    function drawBox(g, S, L) {
      if (!boxed || S.box <= 0.001 || S.op <= 0.001) return;
      const r = rectAt(L, S.trk * L.fs / 1000), px = r.h * 0.42, py = r.h * 0.3, bw = r.w + px * 2, bh = r.h + py * 2;
      const x0 = r.l - px, y0 = r.t - py, lh = Math.max(3 * L.k, r.h * 0.08);
      g.save();
      layerTf(g, S, L);
      g.globalAlpha = clamp(S.op, 0, 1);
      g.translate(x0, 0); g.scale(S.box, 1); g.translate(-x0, 0);
      g.fillStyle = `rgba(${boxCol.join(",")},0.92)`;
      rrect(g, x0, y0, bw, bh, r.h * 0.12); g.fill();
      g.fillStyle = `rgb(${accCol.join(",")})`;
      g.fillRect(x0, y0 + bh - lh, bw, lh);
      g.restore();
    }

    // Tamponlar (örnek başına bir kez; boyut değişirse yeniden)
    const B = {};
    function buf(name, W, H) {
      let c = B[name];
      if (!c || c.width !== W || c.height !== H) { c = B[name] = mkCanvas(W, H); }
      const x = c.getContext("2d");
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = "source-over"; x.filter = "none"; x.shadowBlur = 0; x.shadowColor = "rgba(0,0,0,0)";
      x.clearRect(0, 0, W, H);
      return x;
    }

    // Tek bir zaman örneğinin bileşimi
    function compose(g, t, o, L, tTf) {
      const S = state(t, o, L), W = o.W, H = o.H, k = L.k;
      if (tTf !== undefined && tTf !== t) {
        // Hareket bulanıklığı yalnız dönüşümü örnekler (AE gibi); opaklık / efektler kare anında kalır
        const Q = state(tTf, o, L); S.sc = Q.sc; S.dx = Q.dx; S.dy = Q.dy; S.rot = Q.rot;
      }
      drawBox(g, S, L);
      if (S.op <= 0.001) return;
      const lx = buf("L", W, H);
      if (S.echo) {
        // Echo efekti: 7 yankı, -1.5 kare aralık, azalma 0.62, "arkada birleştir"
        const dt = 1.5 / (o.fps || 30), we = win(o, T);
        // Klip sonunda yankılar da sönsün (son kare boş kalsın)
        const fade = mode !== "in" ? clamp((we.o1 - t) / (7 * dt), 0, 1) : 1;
        for (let j = 7; j >= 1; j--) {
          const tj = t - j * dt;
          if (tj < 0) continue;
          const Sj = state(tj, o, L);
          const ex = buf("E", W, H);
          drawText(ex, Object.assign({}, Sj, { dx: S.dx, dy: S.dy, sc: S.sc, rot: S.rot }), L);
          lx.globalAlpha = Math.pow(0.62, j) * fade; lx.drawImage(B.E, 0, 0); lx.globalAlpha = 1;
        }
      }
      drawText(lx, S, L);
      const lc = B.L;
      // Tint (Gölgeden Doğan / Derin Odak): siyaha karışım
      if (S.tint > 0.05) { lx.globalCompositeOperation = "source-atop"; lx.fillStyle = `rgba(0,0,0,${clamp(S.tint / 100, 0, 1)})`; lx.fillRect(0, 0, W, H); lx.globalCompositeOperation = "source-over"; }
      // Flaş: beyaza karışım
      if (S.flash > 0.01) { lx.globalCompositeOperation = "source-atop"; lx.fillStyle = `rgba(255,255,255,${clamp(S.flash, 0, 1)})`; lx.fillRect(0, 0, W, H); lx.globalCompositeOperation = "source-over"; }
      const bpx = S.blur * k * S.sc;
      const flt = bpx > 0.05 ? `blur(${bpx.toFixed(2)}px)` : "none";
      // Glitch: camgöbeği Drop Shadow (yön 90°, uzaklık h*0.12, yumuşaklık 0, opaklık %50)
      if (S.shadow) {
        const sx = buf("S", W, H);
        sx.drawImage(lc, 0, 0); sx.globalCompositeOperation = "source-in"; sx.fillStyle = "rgb(0,230,255)"; sx.fillRect(0, 0, W, H);
        g.save(); g.globalAlpha = 0.5 * clamp(S.op, 0, 1); g.drawImage(B.S, L.rect.h * 0.12, 0); g.restore();
      }
      g.save();
      g.globalAlpha = clamp(S.op, 0, 1);
      g.filter = flt;
      if (S.flash > 0.01) { g.shadowColor = `rgba(255,255,255,${(0.9 * S.flash).toFixed(3)})`; g.shadowBlur = 44 * k * S.flash; }
      g.drawImage(lc, 0, 0);
      g.restore();
      // CC Light Sweep: eğik ışık bandı (yön -22°, genişlik h*0.45, yoğunluk 85)
      if (S.sweep !== null && S.sweep !== undefined) {
        const r = L.rect, bw = Math.max(20 * k, r.h * 0.45) * 1.6, cx = r.l + S.sweep * r.w, cy = r.cy;
        const sx = buf("S", W, H);
        sx.drawImage(lc, 0, 0); sx.globalCompositeOperation = "source-in";
        const a = 22 * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a) * -1;
        const gr = sx.createLinearGradient(cx - dx * bw, cy - dy * bw, cx + dx * bw, cy + dy * bw);
        gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,255,0.85)"); gr.addColorStop(1, "rgba(255,255,255,0)");
        sx.fillStyle = gr; sx.fillRect(0, 0, W, H);
        g.save(); g.globalAlpha = clamp(S.op, 0, 1); g.filter = flt; g.globalCompositeOperation = "lighter";
        g.shadowColor = "rgba(255,255,255,0.95)"; g.shadowBlur = 26 * k; g.drawImage(B.S, 0, 0); g.shadowBlur = 60 * k; g.drawImage(B.S, 0, 0); g.restore();
      }
    }

    function draw(g, t, o) {
      o = o || {};
      if (!o.W) { o = Object.assign({ W: g.canvas.width, H: g.canvas.height, fps: 30, dur }, o); }
      const L = layout(txt, o, ST);
      const w = win(o, T);
      if (mblur && animating(t, w)) {
        // Hareket bulanıklığı: 180° obtüratör (faz -90), kare ortalı N örnek; yalnız dönüşüm örneklenir.
        // Örnekler kayan noktalı tamponda ortalanır (8 bit 'lighter' birikimi bantlanma yapıyordu).
        const N = 8, fd = 1 / (o.fps || 30), W = o.W, H = o.H, k = L.k;
        const ts = [], Ss = [];
        for (let j = 0; j < N; j++) { ts.push(Math.max(0, t + ((j + 0.5) / N - 0.5) * fd * 0.5)); Ss.push(state(ts[j], o, L)); }
        const S0 = Ss[0], S1 = Ss[N - 1], r = L.rect;
        const move = Math.abs(S0.dx - S1.dx) + Math.abs(S0.dy - S1.dy) + Math.abs(S0.sc - S1.sc) * Math.max(r.w, r.h) + Math.abs(S0.rot - S1.rot) * Math.PI / 180 * r.w;
        if (move > 0.35) {
          // Etkilenen bölge: tüm örneklerin dönüştürülmüş yazı kutusu + bulanıklık / kutu / parıltı payı
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          const pad = Math.max(...Ss.map((q) => q.blur * k * q.sc * 3 + (q.blurCh || 0) * k * 3)) + r.h * 0.5 * (boxed ? 1 : 0) + 70 * k;
          Ss.forEach((q) => {
            const c = Math.cos(q.rot * Math.PI / 180), sn = Math.sin(q.rot * Math.PI / 180);
            [[r.l, r.t], [r.l + r.w, r.t], [r.l, r.t + r.h], [r.l + r.w, r.t + r.h]].forEach(([px, py]) => {
              const ux = (px - r.cx) * q.sc, uy = (py - r.cy) * q.sc, X = r.cx + q.dx + ux * c - uy * sn, Y = r.cy + q.dy + ux * sn + uy * c;
              x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
            });
          });
          x0 = Math.max(0, Math.floor(x0 - pad)); y0 = Math.max(0, Math.floor(y0 - pad));
          x1 = Math.min(W, Math.ceil(x1 + pad)); y1 = Math.min(H, Math.ceil(y1 + pad));
          if (x1 <= x0 || y1 <= y0) return;
          const bw = x1 - x0, bh = y1 - y0, acc = new Float32Array(bw * bh * 4);
          for (let j = 0; j < N; j++) {
            const fx = buf("F", W, H);
            compose(fx, t, o, L, ts[j]);
            const d = fx.getImageData(x0, y0, bw, bh).data;
            for (let i = 0; i < d.length; i += 4) {
              const al = d[i + 3];
              if (!al) continue;
              acc[i] += d[i] * al; acc[i + 1] += d[i + 1] * al; acc[i + 2] += d[i + 2] * al; acc[i + 3] += al;
            }
          }
          const img = g.createImageData(bw, bh), od = img.data;
          for (let i = 0; i < od.length; i += 4) {
            const A = acc[i + 3];
            if (!A) continue;
            od[i] = Math.round(acc[i] / A); od[i + 1] = Math.round(acc[i + 1] / A); od[i + 2] = Math.round(acc[i + 2] / A); od[i + 3] = Math.round(A / N);
          }
          const ox = buf("A", W, H);
          ox.putImageData(img, x0, y0);
          g.drawImage(B.A, 0, 0);
          return;
        }
      }
      compose(g, t, o, L);
    }
    return { dur, draw, T, kind };
  };

  // ---------------- v5.5 prcust: Özelleştir alanları (tools/PRCUST-API.md) ----------------
  PRM.text = function (id, P) {
    const item = (K().text || []).find((x) => x.id === id);
    if (!item || item.typo) return null;
    P = P || {};
    const T = { g: "Yazı", ge: "Text" }, B = { g: "Kutu", ge: "Box" };
    return [
      Object.assign({ k: "txt", t: "text", multi: true, tr: "Metin", en: "Text", def: String(P.tpl == null ? "" : P.tpl) }, T),
      Object.assign({ k: "font", t: "font", tr: "Yazı tipi", en: "Font", def: "ZTHakimi-Black" }, T),
      Object.assign({ k: "size", t: "num", tr: "Boyut", en: "Size", def: 110, min: 8, max: 400, step: 1, unit: "px" }, T),
      Object.assign({ k: "col", t: "color", tr: "Renk", en: "Color", def: "#FFFFFF" }, T),
      Object.assign({ k: "trk", t: "num", tr: "Harf aralığı", en: "Tracking", def: 10, min: -200, max: 1500, step: 5 }, T),
      Object.assign({ k: "lh", t: "num", tr: "Satır aralığı", en: "Leading", def: 120, min: 60, max: 260, step: 5, unit: "%" }, T),
      Object.assign({ k: "boxed", t: "bool", tr: "Kutu", en: "Box", def: !!P.boxed }, B),
      Object.assign({ k: "boxCol", t: "color", tr: "Kutu rengi", en: "Box color", def: CX.hex6(P.boxColor) || "#111212" }, B),
      Object.assign({ k: "acc", t: "color", tr: "Alt çizgi rengi", en: "Underline color", def: CX.hex6(P.boxAcc) || "#ACDB3C" }, B)
    ].concat(CX.gen(P));
  };
})();
