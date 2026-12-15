/* FLUX v5.5 prfx3 — Premiere "Stiller": seçili ayar katmanına / klibe Premiere-native efektlerle (jsx/host.jsx PR.FX3L)
 *
 * window.PRV_R.look(id, P) -> { dur, previewOnly: true, draw } — YALNIZ önizleme: örnek sahne üstünde Premiere'de kurulacak
 *   efektlerin yaklaşığı (Renk Tonu + Gürültü + Lumetri vinyeti, Mozaik, Posterleştir ...). MOV üretilmez (PRCLIP.render reddeder).
 * window.PRV_PARAMS.look(id, P) -> alanlar; değerler P.cx ile host'a gider (Moraj.run({cat:"look", id, target:"adj", cx})).
 *   Varsayılanlar AE'deki "Yumuşak / Orta / Güçlü" (P.power 1-3) ile aynı formüller.
 */
(function (root) {
  "use strict";
  const X = () => root.PRFX3 && root.PRFX3.U;
  const IDS = { look_film: 1, look_vhs: 1, look_glitch: 1, look_pixel: 1, look_hand: 1, look_dream: 1 };
  const K0 = (P) => Math.max(1, Math.min(3, Math.round(+P.power || 2)));
  // Alan tanımları: [anahtar, tr, en, tür, varsayılan(K), min, max, adım, birim]
  const FIELDS = {
    look_film: [["tone", "Ton miktarı", "Tint amount", "num", (K) => 20 + 15 * K, 0, 100, 1, "%"], ["warm", "Işık rengi", "Highlight color", "color", () => "#FFF0D1"],
      ["shadow", "Gölge rengi", "Shadow color", "color", () => "#211408"], ["noise", "Gren", "Grain", "num", (K) => 4 + 2 * K, 0, 50, 1, "%"],
      ["vig", "Vinyet", "Vignette", "num", (K) => 40 + 10 * K, 0, 100, 1, "%"], ["fade", "Soluk film", "Faded film", "num", (K) => 10 + 5 * K, 0, 100, 1, ""]],
    look_vhs: [["noise", "Gürültü", "Noise", "num", (K) => 6 + 4 * K, 0, 50, 1, "%"], ["blur", "Bulanıklık", "Blur", "num", (K) => +(1.2 * K).toFixed(1), 0, 20, 0.1, "px"],
      ["sat", "Doygunluk", "Saturation", "num", () => 85, 0, 200, 1, ""], ["jit", "Titreme", "Jitter", "num", (K) => 6 * K, 0, 60, 1, "px"]],
    look_glitch: [["amt", "Sıklık", "Frequency", "num", (K) => 20 + 10 * K, 0, 100, 1, "%"], ["shift", "Kayma", "Shift", "num", (K) => 20 + 15 * K, 0, 200, 1, "px"],
      ["noise", "Gürültü", "Noise", "num", (K) => 3 + 2 * K, 0, 50, 1, "%"]],
    look_pixel: [["px", "Piksel boyutu", "Pixel size", "num", (K) => [0, 7, 11, 17][K], 2, 80, 1, "px"], ["vib", "Canlılık", "Vibrance", "num", () => 25, -100, 100, 1, ""],
      ["f12", "12 kare/sn", "12 fps", "bool", (K) => K >= 3]],
    look_hand: [["lv", "Renk düzeyi", "Color levels", "num", (K) => 14 - 2 * K, 2, 32, 1, ""], ["wob", "Çizgi titremesi", "Line wobble", "num", (K) => +(2 + 1.2 * K).toFixed(1), 0, 20, 0.1, ""],
      ["fps", "Çizim hızı", "Drawing rate", "num", (K) => [0, 15, 12, 10][K], 0, 30, 1, "fps"]],
    look_dream: [["glow", "Işıma", "Glow", "num", (K) => 30 + 10 * K, 0, 100, 1, "%"], ["soft", "Yumuşaklık", "Softness", "num", (K) => 30 + 10 * K, 0, 100, 1, "%"],
      ["sat", "Doygunluk", "Saturation", "num", () => 110, 0, 200, 1, ""]]
  };
  const val = (id, P, k) => { const U = X(), f = FIELDS[id].find((x) => x[0] === k); return U.V(P, k, f[4](K0(P))); };
  const BUF = new Map();
  function buf(n, W, H) { const key = n + ":" + W + "x" + H; let c = BUF.get(key); if (!c) { c = X().canvas(W, H); BUF.set(key, c); } const x = c.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = "source-over"; x.filter = "none"; x.clearRect(0, 0, W, H); return c; }
  function vignette(g, W, H, amt) {
    if (!(amt > 0)) return;
    g.save(); g.translate(W / 2, H / 2); g.scale(1, H / W);
    const r = W * 0.62, gr = g.createRadialGradient(0, 0, r * 0.45, 0, 0, r * 1.05);
    gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, `rgba(0,0,0,${X().clamp(amt, 0, 1)})`);
    g.fillStyle = gr; g.fillRect(-W, -W, W * 2, W * 2); g.restore();
  }
  function posterize(c, lv) {
    const x = c.getContext("2d"), im = x.getImageData(0, 0, c.width, c.height), d = im.data, n = Math.max(2, Math.round(lv)) - 1;
    for (let i = 0; i < d.length; i += 4) { d[i] = Math.round(d[i] / 255 * n) / n * 255; d[i + 1] = Math.round(d[i + 1] / 255 * n) / n * 255; d[i + 2] = Math.round(d[i + 2] / 255 * n) / n * 255; }
    x.putImageData(im, 0, 0);
  }
  const DRAW = {};
  DRAW.look_film = (g, W, H, t, P, o) => {
    const U = X(), k = H / 1080, S = buf("s", W, H), T = buf("t", W, H), s = S.getContext("2d"), x = T.getContext("2d");
    U.scene(s, W, H, t); g.drawImage(S, 0, 0);
    x.filter = "grayscale(1)"; x.drawImage(S, 0, 0); x.filter = "none";
    x.globalCompositeOperation = "multiply"; x.fillStyle = val("look_film", P, "warm"); x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = "screen"; x.fillStyle = val("look_film", P, "shadow"); x.fillRect(0, 0, W, H);
    g.globalAlpha = U.clamp(val("look_film", P, "tone") / 100, 0, 1); g.drawImage(T, 0, 0); g.globalAlpha = 1;
    const fd = val("look_film", P, "fade") / 100; if (fd > 0) { g.globalCompositeOperation = "lighten"; g.fillStyle = `rgba(52,46,40,${U.clamp(fd, 0, 1)})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; }
    vignette(g, W, H, val("look_film", P, "vig") / 100 * 0.75);
    U.grain(g, W, H, Math.floor(t * (o.fps || 30)), "mono", val("look_film", P, "noise") / 100 * 2.4, Math.max(1, k), 2);
  };
  DRAW.look_vhs = (g, W, H, t, P, o) => {
    const U = X(), k = H / 1080, S = buf("s", W, H), st = Math.floor(t * 12), r = U.prng(st * 7 + 3);
    U.scene(S.getContext("2d"), W, H, t);
    const dx = r() < 0.18 ? (r() * 2 - 1) * val("look_vhs", P, "jit") * k : 0;
    g.filter = `blur(${(val("look_vhs", P, "blur") * k).toFixed(2)}px) saturate(${val("look_vhs", P, "sat")}%)`; g.drawImage(S, dx, 0); g.filter = "none";
    U.grain(g, W, H, Math.floor(t * (o.fps || 30)), "color", val("look_vhs", P, "noise") / 100 * 1.6, Math.max(1, k), 5);
  };
  DRAW.look_glitch = (g, W, H, t, P, o) => {
    const U = X(), k = H / 1080, S = buf("s", W, H), i = Math.floor(t * 12), on = (Math.floor(i / 3) * 7919 + 13) % 100 < val("look_glitch", P, "amt"), r = U.prng(i * 5 + 1);
    U.scene(S.getContext("2d"), W, H, t);
    const sh = val("look_glitch", P, "shift") * k, dx = on && r() < 0.8 ? (r() * 2 - 1) * sh : 0, dy = on && r() < 0.2 ? (r() * 2 - 1) * sh * 0.2 : 0;
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H); g.drawImage(S, dx, dy);
    U.grain(g, W, H, Math.floor(t * (o.fps || 30)), "color", val("look_glitch", P, "noise") / 100 * 1.6, Math.max(1, k), 6);
  };
  DRAW.look_pixel = (g, W, H, t, P) => {
    const U = X(), k = H / 1080, px = Math.max(2, Math.round(val("look_pixel", P, "px") * k)), tt = val("look_pixel", P, "f12") ? Math.floor(t * 12) / 12 : t;
    const S = buf("s", W, H); U.scene(S.getContext("2d"), W, H, tt);
    const w = Math.max(1, Math.round(W / px)), h = Math.max(1, Math.round(H / px)), M = buf("m", w, h), m = M.getContext("2d");
    m.filter = `saturate(${100 + val("look_pixel", P, "vib") * 0.5}%)`; m.drawImage(S, 0, 0, w, h); m.filter = "none";
    g.imageSmoothingEnabled = false; g.drawImage(M, 0, 0, W, H); g.imageSmoothingEnabled = true;
  };
  DRAW.look_hand = (g, W, H, t, P) => {
    const U = X(), k = H / 1080, f = val("look_hand", P, "fps"), tt = f > 0 ? Math.floor(t * f) / f : t, w2 = Math.max(2, Math.round(W / 2)), h2 = Math.max(2, Math.round(H / 2));
    const S = buf("s", W, H); U.scene(S.getContext("2d"), W, H, tt);
    const M = buf("h", w2, h2), m = M.getContext("2d"); m.drawImage(S, 0, 0, w2, h2); posterize(M, val("look_hand", P, "lv"));
    const wob = val("look_hand", P, "wob") * k, r = U.prng(Math.floor(tt * 8) * 13 + 1), n = 24, bh = H / n;
    for (let i = 0; i < n; i++) { const dx = (r() * 2 - 1) * wob; g.drawImage(M, 0, i * bh / 2, w2, bh / 2, dx, i * bh, W, bh + 1); }
  };
  DRAW.look_dream = (g, W, H, t, P) => {
    const U = X(), k = H / 1080, gl = val("look_dream", P, "glow") / 100, so = val("look_dream", P, "soft") / 100, S = buf("s", W, H);
    U.scene(S.getContext("2d"), W, H, t);
    g.filter = `brightness(${(1 + gl * 0.35).toFixed(3)}) contrast(${(1 - gl * 0.35).toFixed(3)}) saturate(${val("look_dream", P, "sat")}%) blur(${(so * 3 * k).toFixed(2)}px)`;
    g.drawImage(S, 0, 0); g.filter = `blur(${(24 * k).toFixed(1)}px) brightness(1.3)`;
    g.globalCompositeOperation = "screen"; g.globalAlpha = U.clamp(gl * 0.5, 0, 1); g.drawImage(S, 0, 0); g.filter = "none"; g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  };
  (root.PRV_R = root.PRV_R || {}).look = function (id, P) {
    if (!X() || !IDS[id]) return null;
    P = P || {};
    return { dur: 4, loop: true, previewOnly: true, draw(g, t, o) { DRAW[id](g, o.W, o.H, t, P, o); } };
  };
  (root.PRV_PARAMS = root.PRV_PARAMS || {}).look = function (id, P) {
    if (!X() || !IDS[id]) return null;
    P = P || {}; const K = K0(P);
    return FIELDS[id].map((f) => {
      const o = { k: f[0], g: "Stil", ge: "Look", t: f[3], tr: f[1], en: f[2], def: f[4](K) };
      if (f[3] === "num") Object.assign(o, { min: f[5], max: f[6], step: f[7], unit: f[8] || "" });
      return o;
    });
  };
  root.PRV_PARAMS.look.actions = function (id) { return IDS[id] ? ["applyAdj"] : []; };
  root.PRV_PARAMS.look.note = function (id, P, lang) {
    const en = lang === "en";
    const fx = { look_film: "Tint + Noise + Lumetri Color", look_vhs: "Noise + Gaussian Blur + Lumetri Color + Transform", look_glitch: "Transform (keyframes) + Noise",
      look_pixel: "Mosaic + Lumetri Color (+ Posterize Time)", look_hand: "Posterize + Turbulent Displace + Posterize Time", look_dream: "Lumetri Color (exposure, contrast, sharpen)" }[id] || "";
    return (en ? "Applied to the selected adjustment layer (or clip) with Premiere effects: " : "Seçili ayar katmanına (ya da klibe) Premiere efektleriyle uygulanır: ") + fx;
  };
  if (root.PRFX3) root.PRFX3.NATIVE.look = (id) => !!IDS[id];
})(typeof window !== "undefined" ? window : globalThis);
