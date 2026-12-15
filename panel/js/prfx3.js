/* FLUX v5.5 prfx3 — Premiere: Arka planlar / Kaplamalar / Stiller ortak çekirdeği (sözleşme: tools/PRCUST-API.md "prfx3")
 *
 * Renderer dosyaları (js/prv-bg.js, js/prv-ovl.js, js/prv-look.js) window.PRFX3.U yardımcılarını kullanır ve
 * PRV_R / PRV_PARAMS kaydeder. Burada ayrıca Özelleştir çekmecesinin (js/prcust.js) çağırdığı eylem yürütücüsü var:
 *
 *   PRFX3.act(action, cat, id, P, onProgress) -> Promise<"OK|n|uyarılar" | "ERR|kod|ayrıntı">
 *     action: "insert"   — hazır klip (MOV) oynatma imlecine (bg / overlay), P.cx.fill saniye boyunca, döngülü
 *             "applyAdj" — seçili ayar katmanına (yoksa seçili klibe): Premiere efekti (karşılığı varsa ve P.cx.how != "mov")
 *                          ya da ayar katmanının üstündeki ize, giriş / çıkışına hizalı kaplama klibi; look: Premiere efektleri
 *   PRFX3.actions(cat, id, P) -> ["insert", "applyAdj"] gibi (PRV_PARAMS[cat].actions ile aynı)
 *   PRFX3.LABEL[action] -> { tr, en } düğme adı
 *   PRFX3.previewOver(canvas, cat, id, P, t) — örnek sahne + öğe (kaplamada karışım modu taklit edilir); önizleme kartı için
 */
(function (root) {
  "use strict";
  const TAU = Math.PI * 2;
  // ------------------------------------------------------------------ yardımcılar
  const hex = (h, d) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h == null ? "" : h)); return m ? "#" + m[1].toUpperCase() : (d === undefined ? "#FFFFFF" : d); };
  const rgb = (h) => { const n = parseInt(hex(h).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const css = (h, a) => { const c = rgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a === undefined ? 1 : Math.max(0, Math.min(1, a))})`; };
  const mix = (a, b, u) => { const A = rgb(a), B = rgb(b); return "#" + A.map((x, i) => Math.round(x + (B[i] - x) * u).toString(16).padStart(2, "0")).join("").toUpperCase(); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // host.jsx AE.rnd ile aynı: tekrarlanabilir [0, 1)
  const rnd = (i, s) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
  function prng(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // P.cx değeri (yoksa d); sayı alanları sayıya çevrilir
  function V(P, k, d) {
    const c = P && P.cx; let v = c && Object.prototype.hasOwnProperty.call(c, k) ? c[k] : undefined;
    if (v === undefined || v === null || v === "") return d;
    if (typeof d === "number") { const n = Number(v); return isNaN(n) ? d : n; }
    if (typeof d === "boolean") return v === true || v === 1 || v === "1" || v === "true" || v === "on";
    if (typeof d === "string" && /^#[0-9A-F]{6}$/i.test(d)) return hex(v, d);
    return v;
  }
  function canvas(w, h) {
    if (root.document && document.createElement) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    if (typeof OffscreenCanvas === "function") return new OffscreenCanvas(w, h);
    return null;
  }
  // Yumuşak ışık lekesi: merkez renk -> saydam (Gauss benzeri düşüş)
  function blob(g, x, y, r, col, a, sx, sy, rot) {
    if (!(r > 0) || !(a > 0)) return;
    g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(sx || 1, sy || 1);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r), c = rgb(col);
    const st = [[0, 1], [0.25, 0.82], [0.5, 0.48], [0.75, 0.17], [1, 0]];
    st.forEach(([o, m]) => gr.addColorStop(o, `rgba(${c[0]},${c[1]},${c[2]},${clamp(a * m, 0, 1)})`));
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.restore();
  }
  // Gren dokuları (tohumlu, önbellekli): mode "mono" beyaz/siyah benekler (alfa = sapma), "gray" opak gri, "color" renkli
  const TILES = new Map();
  function tile(seed, mode, n) {
    n = n || 256; const key = mode + ":" + seed + ":" + n;
    if (TILES.has(key)) return TILES.get(key);
    const c = canvas(n, n); if (!c) return null;
    const x = c.getContext("2d"), im = x.createImageData(n, n), d = im.data, r = prng(seed * 7919 + 17);
    for (let i = 0; i < n * n; i++) {
      const v = r(), o = i * 4;
      if (mode === "color") { d[o] = r() * 255; d[o + 1] = r() * 255; d[o + 2] = r() * 255; d[o + 3] = 255; }
      else if (mode === "gray") { const q = v * 255; d[o] = d[o + 1] = d[o + 2] = q; d[o + 3] = 255; }
      else { const w = v > 0.5; d[o] = d[o + 1] = d[o + 2] = w ? 255 : 0; d[o + 3] = Math.abs(v - 0.5) * 2 * 255; }
    }
    x.putImageData(im, 0, 0); TILES.set(key, c); return c;
  }
  // Kareyi doku ile döşe (f: kare no -> doku ve kaydırma seçimi), sc: tane boyutu
  function grain(g, W, H, f, mode, alpha, sc, seed) {
    if (!(alpha > 0)) return;
    const T = tile(((f % 6) + 6) % 6 + (seed || 0) * 10, mode); if (!T) return;
    const r = prng(f * 131 + (seed || 0) + 5), s = Math.max(0.5, sc || 1);
    g.save(); g.globalAlpha *= clamp(alpha, 0, 1);
    const pat = g.createPattern(T, "repeat");
    g.translate(-r() * 256 * s, -r() * 256 * s); g.scale(s, s);
    g.fillStyle = pat; g.fillRect(0, 0, W / s + 512, H / s + 512);
    g.restore();
  }
  // Düzgün (değer) gürültü, periyodik zaman için daire üzerinde örneklenir
  function vnoise(seed) {
    const P = new Uint8Array(512), r = prng(seed);
    const p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) P[i] = p[i & 255];
    const G = new Float32Array(256); for (let i = 0; i < 256; i++) G[i] = r();
    const fade = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
      const a = G[P[X + P[Y]]], b = G[P[X + 1 + P[Y]]], c = G[P[X + P[Y + 1]]], d = G[P[X + 1 + P[Y + 1]]];
      const u = fade(xf), v = fade(yf);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
  }
  function star(g, x, y, R, r) {
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? r : R; g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q); }
    g.closePath();
  }
  function rrect(g, x0, y0, x1, y1, r) {
    r = Math.max(0, Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2));
    g.moveTo(x0 + r, y0); g.lineTo(x1 - r, y0); g.arcTo(x1, y0, x1, y0 + r, r); g.lineTo(x1, y1 - r); g.arcTo(x1, y1, x1 - r, y1, r);
    g.lineTo(x0 + r, y1); g.arcTo(x0, y1, x0, y1 - r, r); g.lineTo(x0, y0 + r); g.arcTo(x0, y0, x0 + r, y0, r); g.closePath();
  }
  // Zaman kodu (kare sayısından)
  function tc(t, fps) {
    const F = Math.max(1, Math.round(fps || 25)), n = Math.floor(t * F + 1e-6), p = (v) => String(v).padStart(2, "0");
    return `${p(Math.floor(n / (F * 3600)))}:${p(Math.floor(n / (F * 60)) % 60)}:${p(Math.floor(n / F) % 60)}:${p(n % F)}`;
  }
  // Örnek sahne (stil / kaplama önizlemesi): gökyüzü, güneş, tepeler, figür — kart önizlemelerindeki sahneyle aynı fikir
  function scene(g, W, H, t) {
    const k = H / 1080, sk = g.createLinearGradient(0, 0, 0, H);
    sk.addColorStop(0, "#2B5C8A"); sk.addColorStop(0.55, "#E9A15B"); sk.addColorStop(1, "#5A3B2E");
    g.fillStyle = sk; g.fillRect(0, 0, W, H);
    blob(g, W * 0.68, H * 0.42, H * 0.36, "#FFE7B0", 0.9);
    g.fillStyle = "#FFF4D6"; g.beginPath(); g.arc(W * 0.68, H * 0.42, H * 0.09, 0, TAU); g.fill();
    const hill = (y0, a, f, ph, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += W / 48) g.lineTo(x, y0 + Math.sin(x / W * f + ph) * a); g.lineTo(W, H); g.closePath(); g.fill(); };
    hill(H * 0.66, H * 0.05, 5, 1, "#7A4A3A"); hill(H * 0.76, H * 0.04, 7, 2.2, "#4A2E2A"); hill(H * 0.86, H * 0.03, 4, 0.4, "#2A1C1E");
    const x = W * 0.33 + Math.sin(t * 1.2) * W * 0.01, y = H * 0.8;
    g.fillStyle = "#16100F"; g.beginPath(); g.arc(x, y - 210 * k, 34 * k, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(x - 46 * k, y); g.lineTo(x - 30 * k, y - 170 * k); g.lineTo(x + 30 * k, y - 170 * k); g.lineTo(x + 46 * k, y); g.closePath(); g.fill();
    g.fillStyle = "#F2F2F2"; g.font = `700 ${Math.round(64 * k)}px sans-serif`; g.textAlign = "left"; g.fillText("FLUX", W * 0.06, H * 0.14);
  }
  // Karışım modu -> canvas globalCompositeOperation (önizleme taklidi)
  const GCO = { normal: "source-over", screen: "screen", overlay: "overlay", multiply: "multiply", softlight: "soft-light", soft_light: "soft-light", add: "lighter", lighten: "lighten", hardlight: "hard-light" };
  const bmKey = (b) => String(b || "normal").toLowerCase().replace(/[^a-z]/g, "");

  const U = { TAU, hex, rgb, css, mix, clamp, rnd, prng, V, canvas, blob, tile, grain, vnoise, star, rrect, tc, scene, bmKey };

  // ------------------------------------------------------------------ eylemler
  const LABEL = {
    insert: { tr: "Sekansa ekle", en: "Add to sequence" },
    applyAdj: { tr: "Seçili ayar katmanına uygula", en: "Apply to selected adjustment layer" }
  };
  function actions(cat, id, P) {
    const A = root.PRV_PARAMS && root.PRV_PARAMS[cat] && root.PRV_PARAMS[cat].actions;
    try { const a = typeof A === "function" ? A(id, P || {}) : A; return Array.isArray(a) ? a.slice() : []; } catch (e) { return []; }
  }
  // Öğenin varsayılan karışım modu (js/presets.js "bm")
  function presetBm(cat, id) {
    const L = root.MORAJ && root.MORAJ[cat]; const p = Array.isArray(L) ? L.find((x) => x.id === id) : null;
    return (p && p.bm) || "NORMAL";
  }
  async function info(H) {
    const r0 = String(await H.evalScript("Moraj.info()") || "");
    if (!/^OK\|/.test(r0)) return { err: /^ERR\|/.test(r0) ? r0 : "ERR|EX|" + r0 };
    try { return JSON.parse(r0.slice(3)); } catch (e) { return { err: "ERR|EX|" + r0 }; }
  }
  async function act(action, cat, id, P, onProgress) {
    const H = root.FluxHost, C = root.PRCLIP;
    if (!H || !H.cep) return "ERR|NOHOST|";
    P = Object.assign({}, P || {}); P.cx = Object.assign({}, P.cx || {});
    if (actions(cat, id, P).indexOf(action) < 0) return "ERR|PR_NA|" + id;
    try { if (H.ensureHost) await H.ensureHost(); } catch (e) { }
    const run = async (A) => String(await H.evalScript(`Moraj.run(${JSON.stringify(A)})`) || "ERR|EX|");
    const base = { cat, id, cx: P.cx, bm: presetBm(cat, id), lang: P.lang };
    if (cat === "look") return run(Object.assign({}, P, base, { target: "adj", power: P.power || 2 }));
    if (cat === "el") return run(Object.assign({}, P, base));
    const I = await info(H); if (I.err) return I.err;
    const nat = !!(NATIVE[cat] && NATIVE[cat](id, P));
    if (action === "applyAdj") {
      if (!I.sel || !(I.sel.n > 0)) return "ERR|NO_CLIP|";
      const how = String(P.cx.how || "auto");
      if (nat && how !== "mov") return run(Object.assign({}, base, { target: "adj", how: "fx" }));
    }
    const def = C && root.PRV_R && root.PRV_R[cat] && root.PRV_R[cat](id, P);
    if (!def || !C.supports(cat, id, P) || def.previewOnly) return nat ? run(Object.assign({}, base, { target: action === "applyAdj" ? "adj" : "sel", how: "fx" })) : "ERR|PR_NA|" + id;
    const fps = +I.fps || 30, W = Math.max(16, Math.round(+I.w || 1920)), Hh = Math.max(16, Math.round(+I.h || 1080));
    const span = action === "applyAdj" ? Math.max(1 / fps, (+I.sel.t1 || 0) - (+I.sel.t0 || 0)) : clamp(Number(P.cx.fill) || Number(def.fill) || def.dur || 10, 1 / fps, 3600);
    const loop = !!def.loop, still = !!def.still;
    const clipDur = still ? 1 / fps : (loop ? def.dur : clamp(span, 1 / fps, 1800));
    const fmt = still ? "png" : undefined;
    const r = await C.render(cat, id, P, { W, H: Hh, fps, dur: clipDur, dir: I.cdir || I.dir, fmt }, onProgress);
    if (!r || r.err) return (r && r.err) || "ERR|CLIP_RENDER|";
    return run(Object.assign({}, base, { clip: r.path, seqImg: still ? false : !!r.seqImg, still, loop, dur: clipDur, clipDur, fill: span, target: action === "applyAdj" ? "adj" : "seq" }));
  }
  // Önizleme: bg tam kare; overlay örnek sahne üstünde karışım moduyla; look kendi sahnesini çizer
  function previewOver(cv, cat, id, P, t) {
    const C = root.PRCLIP; if (!C || !cv) return false;
    const g = cv.getContext("2d");
    if (cat !== "overlay") return C.preview(cv, cat, id, P, t);
    const tmp = canvas(cv.width, cv.height); if (!tmp || !C.preview(tmp, cat, id, P, t)) return false;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    scene(g, cv.width, cv.height, t || 0);
    let b = bmKey(V(P, "blend", "auto")); if (b === "auto") b = bmKey(presetBm(cat, id));
    g.globalCompositeOperation = GCO[b] || "source-over"; g.drawImage(tmp, 0, 0); g.globalCompositeOperation = "source-over";
    return true;
  }
  // NATIVE[cat](id, P) -> Premiere efektiyle uygulanabilir mi (renderer dosyaları doldurur)
  const NATIVE = {};
  root.PRFX3 = { U, LABEL, NATIVE, actions, act, previewOver, presetBm, info };
})(typeof window !== "undefined" ? window : globalThis);
