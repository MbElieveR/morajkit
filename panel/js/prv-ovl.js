/* FLUX v5.5 prfx3 — Premiere "Kaplamalar": şeffaf hazır klip + Premiere-native karşılıklar (sözleşme: tools/PRCUST-API.md)
 *
 * window.PRV_R.overlay(id, P) -> { dur, loop, still, draw(g, t, o) } | null    P = main.js payload("overlay"): { amt, blend, fps } (+ P.cx)
 * window.PRV_PARAMS.overlay(id, P) -> alanlar — After Effects kaplama kontrolleriyle (jsx/overlay.jsx DEF) aynı adlar:
 *   Opaklık, Yoğunluk, Hız (ışıklarda akış %, diğerlerinde kare/sn), Ölçek, Renk 1/2/3, öğeye özel (Vuruş, Sallanma ...),
 *   çerçevelerde öğeye özel liste (Miktar, Boyut, Yumuşaklık ... / Oran, Giriş Süresi ...), Karışım modu, Süre.
 * window.PRV_PARAMS.el(id, P) -> lisanslı video elementleri (el/lic_*.mov): Opaklık, Karışım, Hız, Renk tonu (host uygular).
 * Opaklık klibe işlenir (önizleme = MOV); Karışım modunu host Premiere'in Opaklık > Karışım Modu'na yazar.
 * Döngü: ışık kaplamaları Hız %100'de 8 sn (s = t * Hız / 100), kare hızlı dokular 4 sn; Sinema Şeridi ve Vizör REC
 * döngüsüzdür (giriş / çıkış, zaman kodu): klip istenen süre kadar çizilir. Vinyet durağandır: tek PNG (still).
 */
(function (root) {
  "use strict";
  const X = () => root.PRFX3 && root.PRFX3.U;
  const w = Math.PI / 4;
  // overlay.jsx DEF ile aynı (op: varsayılan Opaklık, spd: Hız akış %, c1-3 renk varsayılanları, ex: ek kaydırıcılar)
  const DEF = {
    ov_grain: { op: 70 }, ov_dust: { op: 100, c1: "#F4EFE4" }, ov_scratch: { op: 85, c1: "#F7F3EA" },
    ov_flicker: { op: 100, adj: true, ex: [["wv", "Sallanma", "Weave", 3, 0, 20]] },
    ov_grunge: { op: 85, ex: [["bpm", "Vuruş", "Beat", 120, 20, 300]] }, ov_paper: { op: 80, c1: "#F1E6CF" }, ov_ink: { op: 100, c1: "#15130F" },
    ov_leak: { op: 100, spd: 1, c1: "#FF7A2E", c2: "#FF2E63" }, ov_flare: { op: 90, spd: 1, c1: "#FFE2B8" },
    ov_vhs: { op: 100 }, ov_static: { op: 100 }, ov_rgb: { op: 100, adj: true, ex: [["jit", "Titreşim", "Jitter", 30, 0, 100]] },
    ov_anam: { op: 100, spd: 1, c1: "#4FB6FF", c2: "#EAF6FF" }, ov_prism: { op: 90, spd: 1, c1: "#FF4F7B", c2: "#3FD0FF", c3: "#FFE066" },
    ov_bokeh: { op: 100, spd: 1, c1: "#FFC46B", c2: "#8FD8FF" }, ov_rays: { op: 90, spd: 1, c1: "#FFE6B0" }, ov_sparkle: { op: 100, spd: 1, c1: "#FFFFFF", c2: "#FFD58A" },
    ov_motes: { op: 90, spd: 1, c1: "#FFF1D2" }, ov_tint: { op: 80, spd: 1, c1: "#FF8A4C", c2: "#4C7DFF" },
    // çerçeveler: öğeye özel kontroller [anahtar, tr, en, tür, varsayılan, min, max, adım]
    ov_vignette: { fix: true, ctl: [["amt", "Miktar", "Amount", "s", "YO", 0, 100, 1], ["size", "Boyut", "Size", "s", 100, 10, 200, 1], ["soft", "Yumuşaklık", "Softness", "s", 55, 0, 150, 1],
      ["round", "Yuvarlaklık", "Roundness", "s", 25, 0, 100, 1], ["col", "Renk", "Color", "c", "#000000"]] },
    ov_letterbox: { fix: true, ctl: [["op", "Opaklık", "Opacity", "s", 100, 0, 100, 1], ["ratio", "Oran", "Aspect", "s", 2.39, 1, 4, 0.01], ["inDur", "Giriş Süresi", "Intro Duration", "s", 0.8, 0, 5, 0.1],
      ["out", "Çıkış Animasyonu", "Outro", "b", true], ["col", "Renk", "Color", "c", "#000000"], ["lop", "Çizgi Opaklığı", "Line Opacity", "s", 0, 0, 100, 1], ["lcol", "Çizgi Rengi", "Line Color", "c", "#FFFFFF"]] },
    ov_gate: { fix: true, ctl: [["op", "Opaklık", "Opacity", "s", 100, 0, 100, 1], ["pad", "Kenar Payı", "Margin", "s", 3.5, 0, 40, 0.1], ["rad", "Köşe Yuvarlaklığı", "Corner Radius", "s", 7, 0, 50, 0.5],
      ["soft", "Yumuşaklık", "Softness", "s", 1.2, 0, 20, 0.1], ["wv", "Sallanma", "Weave", "s", 1.5, 0, 20, 0.1], ["fall", "Işık Düşüşü", "Falloff", "s", 35, 0, 100, 1], ["col", "Renk", "Color", "c", "#050505"]] },
    ov_rec: { fix: true, ctl: [["op", "Opaklık", "Opacity", "s", 90, 0, 100, 1], ["pad", "Kenar Payı", "Margin", "s", 6, 0, 40, 0.5], ["len", "Köşe Uzunluğu", "Corner Length", "s", 9, 0, 50, 0.5],
      ["th", "Kalınlık", "Thickness", "s", 4, 0.5, 20, 0.5], ["blink", "Yanıp Sönme", "Blink", "s", 1, 0, 6, 0.5], ["fcol", "Çerçeve Rengi", "Frame Color", "c", "#FFFFFF"], ["rcol", "REC Rengi", "REC Color", "c", "#FF3B30"],
      ["rec", "REC yazısı", "REC text", "t", "REC"], ["info", "Çekim Bilgisi", "Shot Info", "t", ""], ["tc", "Zaman kodu", "Timecode", "b", true]] }
  };
  const BM = { ov_grain: "OVERLAY", ov_dust: "SCREEN", ov_scratch: "SCREEN", ov_grunge: "OVERLAY", ov_paper: "MULTIPLY", ov_ink: "MULTIPLY", ov_leak: "SCREEN", ov_flare: "SCREEN",
    ov_vhs: "SCREEN", ov_static: "OVERLAY", ov_anam: "SCREEN", ov_prism: "SCREEN", ov_bokeh: "SCREEN", ov_rays: "SCREEN", ov_sparkle: "SCREEN",
    ov_vignette: "NORMAL", ov_letterbox: "NORMAL", ov_gate: "NORMAL", ov_rec: "NORMAL", ov_motes: "SCREEN", ov_tint: "SOFT_LIGHT" };
  const AMT = { low: 35, mid: 60, high: 85 };
  // Premiere-native karşılığı olanlar (host PR.FX3N): Lumetri vinyeti, Renk Tonu, Gürültü, Parlaklık ve Kontrast anahtarları
  const NATIVE = { ov_vignette: 1, ov_tint: 1, ov_grain: 1, ov_flicker: 1 };
  const LOOPLESS = { ov_letterbox: 1, ov_rec: 1 };
  const amt0 = (P) => { const a = P && P.amt; return typeof a === "number" ? a : (AMT[a] || AMT.mid); };

  // ------------------------------------------------------------------ çizimler: (g, W, H, t, k, S) — S: { op, yo (0-1), sc, c1.., s (akış zamanı), f (kare no), fps }
  const D = {};
  D.ov_grain = (g, W, H, t, k, S) => { X().grain(g, W, H, S.f, "mono", S.yo * 0.95 * S.op, Math.max(1, k * (0.55 + S.sc * 0.65)), 1); };
  D.ov_dust = (g, W, H, t, k, S) => {
    const U = X(), r = U.prng(S.f * 7 + 3), n = Math.round(14 + S.yo * 60);
    g.fillStyle = S.c1;
    for (let i = 0; i < n; i++) {
      const x = r() * W, y = r() * H, rr = (0.6 + r() * r() * 3.4) * k * S.sc, a = 0.45 + r() * 0.55;
      g.globalAlpha = S.op * a; g.beginPath(); g.ellipse(x, y, rr, rr * (0.5 + r() * 0.6), r() * 3, 0, U.TAU); g.fill();
      if (r() < 0.3) { g.beginPath(); g.arc(x + rr, y + rr * 0.5, rr * 0.6, 0, U.TAU); g.fill(); }
    }
    g.strokeStyle = S.c1; g.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      const sd = 11 + i * 17, h = U.prng(Math.floor(S.f / 3) * 17 + sd), on = U.prng(Math.floor(S.f / 3) * 31 + sd)() < 0.12 + S.yo * 0.35;
      if (!on) continue;
      const j = U.prng(S.f * 5 + sd); let x0 = h() * W + (j() - 0.5) * 3, y0 = h() * H + (j() - 0.5) * 3;
      const a = h() * U.TAU, len = (40 + h() * 110) * k * S.sc, bend = (h() - 0.5) * 4.8;
      g.globalAlpha = S.op * (0.55 + j() * 0.45); g.lineWidth = (1.3 + 0.4 * i) * k * S.sc; g.beginPath(); g.moveTo(x0, y0);
      for (let q = 1; q <= 6; q++) { const u = q / 6, an = a + bend * u * u; x0 += Math.cos(an) * len / 6; y0 += Math.sin(an) * len / 6; g.lineTo(x0, y0); }
      g.stroke();
    }
  };
  D.ov_scratch = (g, W, H, t, k, S) => {
    const U = X(); g.fillStyle = S.c1;
    for (let i = 0; i < 7; i++) {
      const sd = 7 + i * 13, rate = 0.35 + U.rnd(i, 3) * 0.6, u = t * rate + U.rnd(i, 5) * 3, seg = Math.floor(u);
      const a = U.prng(seg * 7 + sd), b = U.prng(seg * 7 + sd + 1000)(), j = U.prng(S.f * 29 + sd), m = U.prng(S.f * 13 + sd), z = U.prng(S.f * 11 + sd);
      if (!(b < 0.2 + S.yo * 0.6)) continue;
      const al = j() < 0.15 ? 0 : 0.3 + j() * 0.7; if (!al) continue;
      const x0 = (0.04 + a() * 0.92) * W, dr = (a() * 2 - 1) * 40 * k, ww = Math.max(0.5, (0.6 + z() * 2) * k * S.sc), hh = H * (0.7 + z() * 0.7);
      const x = x0 + dr * (u - seg) + (m() * 2 - 1) * 1.5 * k, y = H / 2 + (m() * 0.4 - 0.2) * H;
      g.globalAlpha = S.op * al; g.fillRect(x - ww / 2, y - hh / 2, ww, hh);
    }
    const fl = U.prng(S.f * 3 + 5); const fa = fl() < 0.05 + S.yo * 0.08 ? (3 + fl() * 7) * S.yo * 1.6 / 100 : fl() * 0.015;
    g.globalAlpha = S.op * fa; g.fillRect(0, 0, W, H);
  };
  // Kirli doku (grunge / kağıt / mürekkep): tohumlu, önbellekli 640 px doku
  const TEX = new Map();
  function texture(kind, v) {
    const U = X(), key = kind + v; if (TEX.has(key)) return TEX.get(key);
    const c = U.canvas(640, 360), x = c.getContext("2d"), r = U.prng(v * 101 + (kind === "paper" ? 7 : 3));
    if (kind === "grunge") {
      x.fillStyle = "rgba(128,128,128,0)"; x.clearRect(0, 0, 640, 360);
      for (let i = 0; i < 90; i++) U.blob(x, r() * 640, r() * 360, 10 + r() * 70, r() < 0.5 ? "#000000" : "#FFFFFF", 0.15 + r() * 0.45);
      x.lineCap = "round";
      for (let i = 0; i < 26; i++) { x.strokeStyle = r() < 0.5 ? "rgba(0,0,0,.55)" : "rgba(255,255,255,.5)"; x.lineWidth = 0.5 + r() * 2.5; x.beginPath(); let px = r() * 640, py = r() * 360; x.moveTo(px, py); for (let q = 0; q < 5; q++) { px += (r() - 0.5) * 80; py += (r() - 0.5) * 30; x.lineTo(px, py); } x.stroke(); }
      for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.5 ? "rgba(0,0,0,.6)" : "rgba(255,255,255,.6)"; x.fillRect(r() * 640, r() * 360, 1 + r() * 2, 1 + r() * 2); }
    } else {
      // kağıt: lifler + benekler (koyu, saydam üstüne)
      for (let i = 0; i < 40; i++) U.blob(x, r() * 640, r() * 360, 20 + r() * 80, "#000000", 0.05 + r() * 0.08);
      x.lineCap = "round";
      for (let i = 0; i < 420; i++) { x.strokeStyle = `rgba(0,0,0,${0.05 + r() * 0.18})`; x.lineWidth = 0.4 + r() * 0.9; const px = r() * 640, py = r() * 360, a = r() * Math.PI, L = 4 + r() * 22; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * L * 0.5 + (r() - 0.5) * 4, py + Math.sin(a) * L * 0.5 + (r() - 0.5) * 4, px + Math.cos(a) * L, py + Math.sin(a) * L); x.stroke(); }
      for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.22})`; x.fillRect(r() * 640, r() * 360, 1, 1); }
    }
    TEX.set(key, c); return c;
  }
  D.ov_grunge = (g, W, H, t, k, S) => {
    const U = X(), bt = 4 / Math.max(1, Math.round(4 * Math.max(20, S.ex.bpm) / 60)), b = Math.floor(t / bt), ph = (t - b * bt) / bt, hr = U.prng(b * 11 + 3);
    const env = hr() < 0.35 + S.yo * 0.6 ? Math.exp(-ph * 5) : 0, T = texture("grunge", ((b * 13 + Math.floor(S.f / 4)) % 8 + 8) % 8), o = U.prng(b * 3 + 1);
    const tw = Math.max(W, W * S.sc * 1.4), th = Math.max(H, tw * 360 / 640);
    g.globalAlpha = S.op * (0.18 + 0.82 * env);
    g.drawImage(T, -o() * (tw - W), -o() * (th - H), tw, th);
  };
  D.ov_paper = (g, W, H, t, k, S) => {
    const T = texture("paper", S.f % 4);
    g.globalAlpha = S.op; g.fillStyle = S.c1; g.fillRect(0, 0, W, H);
    g.globalAlpha = S.op * (0.25 + S.yo * 0.75);
    const tw = W * S.sc, th = tw * 360 / 640;
    for (let y = 0; y < H; y += th) for (let x = 0; x < W; x += tw) g.drawImage(T, x, y, tw, th);
  };
  D.ov_ink = (g, W, H, t, k, S) => {
    const U = X(), m = (14 + S.yo * 100 * 0.9) * k * S.sc, n = U.vnoise(5), a0 = U.TAU * S.f / Math.max(1, Math.round(4 * (S.fps || 12))), ca = Math.cos(a0) * 2, sa = Math.sin(a0) * 2; // döngü: kaynama daire üzerinde
    g.globalAlpha = S.op; g.fillStyle = S.c1; g.beginPath(); g.rect(-50, -50, W + 100, H + 100);
    const pts = [], N = 160;
    for (let i = 0; i < N; i++) {
      const u = i / N, per = 2 * (W + H), d = u * per; let x, y, nx, ny;
      if (d < W) { x = d; y = 0; nx = 0; ny = 1; } else if (d < W + H) { x = W; y = d - W; nx = -1; ny = 0; } else if (d < 2 * W + H) { x = W - (d - W - H); y = H; nx = 0; ny = -1; } else { x = 0; y = H - (d - 2 * W - H); nx = 1; ny = 0; }
      const e = m * (0.7 + 0.6 * n(i * 0.35 + ca + 8, sa + 8) + 0.25 * n(i * 1.7 + 9 + ca * 1.3, sa * 1.3 + 20));
      pts.push([x + nx * e, y + ny * e]);
    }
    pts.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p[0], p[1])); g.closePath(); g.fill("evenodd");
    for (let i = 0; i < 12; i++) {
      const tt = U.rnd(i, 71), side = i % 4, d = (40 + U.rnd(i, 73) * 110) * k * (0.3 + S.yo) * S.sc;
      const p = side === 0 ? [tt * W, 0] : side === 1 ? [W, tt * H] : side === 2 ? [tt * W, H] : [0, tt * H];
      g.beginPath(); g.ellipse(p[0], p[1], d / 2, d / 2 * (0.6 + U.rnd(i, 75) * 0.6), U.rnd(i, 77) * Math.PI, 0, U.TAU); g.fill();
    }
  };
  D.ov_leak = (g, W, H, t, k, S) => {
    const U = X(), s = S.s, BL = [[1, 0.02, 0.3, 0.62, 0.08, 0.2, 1, 1, 0.3], [2, 0.97, 0.78, 0.7, 0.07, 0.16, 1, 2, 2.1], [3, 0.12, 0.96, 0.46, 0.12, 0.06, 2, 1, 4.2], [1, 0.86, 0.04, 0.42, 0.1, 0.08, 1, 2, 5.4]];
    g.globalCompositeOperation = "lighter";
    BL.forEach((o) => {
      const col = o[0] === 3 ? U.mix(S.c1, S.c2, 0.5) : (o[0] === 1 ? S.c1 : S.c2);
      const x = W * o[1] + Math.sin(s * w * o[6] + o[8]) * W * o[4], y = H * o[2] + Math.sin(s * w * o[7] + o[8] * 1.7) * H * o[5];
      const r = W * o[3] * 0.6 * (0.85 + 0.18 * Math.sin(s * w * 2 + o[8])) * S.sc * 1.25;
      const a = 0.55 + 0.27 * Math.sin(s * w * 2 + o[8]) + 0.18 * Math.sin(s * w * 3 + o[8] * 2);
      U.blob(g, x, y, r, col, U.clamp(a * S.yo * 1.5, 0, 1) * S.op);
    });
  };
  function band(g, cx, cy, bw, len, rot, col, a) {
    const U = X(); if (!(a > 0)) return;
    g.save(); g.translate(cx, cy); g.rotate(rot);
    const gr = g.createLinearGradient(-bw * 1.6, 0, bw * 1.6, 0), c = U.rgb(col);
    [[0, 0], [0.3, 0.35], [0.5, 1], [0.7, 0.35], [1, 0]].forEach(([o, m]) => gr.addColorStop(o, `rgba(${c[0]},${c[1]},${c[2]},${U.clamp(a * m, 0, 1)})`));
    g.fillStyle = gr; g.fillRect(-bw * 1.6, -len / 2, bw * 3.2, len); g.restore();
  }
  D.ov_flare = (g, W, H, t, k, S) => {
    const U = X(), u = ((S.s % 4) + 4) % 4 / 4, v = Math.min(1, u / 0.8), e = 0.5 - 0.5 * Math.cos(Math.PI * v);
    g.globalCompositeOperation = "lighter";
    band(g, -0.35 * W + 1.7 * W * e, H / 2, W * 0.07 * S.sc, H * 2.4, 22 * Math.PI / 180, S.c1, Math.sin(Math.PI * v) * S.yo * 1.1 * S.op);
    U.blob(g, -0.1 * W + 1.2 * W * e, H * 0.22 + H * 0.18 * e, W * 0.36 * S.sc * 1.3, S.c1, 0.7 * Math.sin(Math.PI * v) * S.yo * 0.9 * S.op);
  };
  D.ov_anam = (g, W, H, t, k, S) => {
    const U = X(), s = S.s, u = ((s % 8) + 8) % 8 / 8, e = 0.5 - 0.5 * Math.cos(Math.PI * u), env = Math.pow(Math.sin(Math.PI * u), 1.5);
    const px = W * (-0.12 + 1.24 * e), py = H * (0.36 + 0.06 * Math.sin(s * w * 2)), A = S.op * Math.min(1, 0.35 + S.yo);
    g.globalCompositeOperation = "lighter";
    U.blob(g, px, py, W * 1.1, S.c1, env * 0.35 * A, 1, Math.max(0.004, 44 * k * S.sc / (W * 1.1)));
    U.blob(g, px, py, W * 1.1, S.c1, env * A, 1, Math.max(0.0015, 7 * k * S.sc / (W * 1.1)));
    const GH = [[0.35, 70, 0.4], [0.8, 150, 0.26], [1.25, 46, 0.45], [-0.45, 110, 0.22]];
    GH.forEach((q, i) => {
      const gx = W / 2 + (W / 2 - px) * q[0], gy = H / 2 + (H / 2 - py) * q[0], r = q[1] * k * S.sc / 2;
      g.fillStyle = U.css(i % 2 ? S.c2 : S.c1, q[2] * env * S.yo * 0.9 * S.op); g.beginPath(); g.arc(gx, gy, r, 0, U.TAU); g.fill();
    });
    U.blob(g, px, py, H * 0.3 * S.sc * (0.6 + 0.4 * env) * 1.4, S.c2, env * (0.45 + S.yo * 0.7) * S.op);
  };
  D.ov_prism = (g, W, H, t, k, S) => {
    const U = X(), s = S.s, cx = W * (0.5 + 0.34 * Math.sin(s * w)), cy = H / 2, sp = W * 0.05 * (0.6 + S.yo) * S.sc, cols = [S.c1, S.c3, S.c2];
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 3; i++) {
      const a = 0.55 + 0.25 * Math.sin(s * w * 2 + i * 1.7) + 0.2 * Math.sin(s * w * 4 + i * 2.3);
      band(g, cx + (i - 1) * sp * 0.9135, cy - (i - 1) * sp * 0.4067, W * 0.0375 * S.sc + W * 0.015, H * 2.8, -24 * Math.PI / 180, cols[i], U.clamp(a * S.yo * 1.4, 0, 1) * S.op);
    }
    const avg = U.mix(U.mix(U.mix(S.c1, S.c2, 0.5), S.c3, 1 / 3), "#FFFFFF", 0.5);
    U.blob(g, cx + H * 0.2, H * 0.12, H * 0.5 * S.sc * 1.3, avg, (0.4 + 0.2 * Math.sin(s * w)) * S.yo * S.op);
  };
  D.ov_bokeh = (g, W, H, t, k, S) => {
    const U = X(), s = S.s, LY = [[12, 40, 110, 3, 0.25], [6, 130, 260, 41, 0.4]];
    g.globalCompositeOperation = "lighter";
    LY.forEach(([n, d0, d1, sd, rise], j) => {
      for (let i = 0; i < n; i++) {
        const r1 = U.rnd(i, sd), r2 = U.rnd(i, sd + 1), r3 = U.rnd(i, sd + 2), r4 = U.rnd(i, sd + 3), warm = U.rnd(i, sd + 4) < 0.62, idx = j ? i * 2 + 1 : i;
        const on = U.clamp(4 + S.yo * 15 - idx, 0, 1); if (!on) continue;
        const u = ((s / 8 + r2) % 1 + 1) % 1, env = Math.sin(Math.PI * u);
        const d = (d0 + (d1 - d0) * r3) * k * S.sc * (0.92 + 0.08 * Math.sin(s * w * 2 + r2 * 6)), x = r1 * W + Math.sin(s * w + r1 * 6) * W * 0.025;
        const y = H * (0.2 + 0.85 * r4) - u * H * rise, col = warm ? S.c1 : S.c2, a = on * env * (0.55 + 0.45 * Math.sin(s * w * 2 + r4 * 6)) * (0.35 + 0.65 * S.yo) * S.op;
        if (j) U.blob(g, x, y, d * 0.75, col, a * 0.5);
        g.fillStyle = U.css(col, 0.34 * a); g.beginPath(); g.arc(x, y, d / 2, 0, U.TAU); g.fill();
        g.strokeStyle = U.css(col, 0.7 * a); g.lineWidth = 2.5 * k * (j ? 2 : 1); g.stroke();
      }
    });
  };
  D.ov_rays = (g, W, H, t, k, S) => {
    const U = X(), s = S.s, P = [W * (0.2 + 0.08 * Math.sin(s * w)), -H * 0.12], L = Math.sqrt(W * W + H * H) * 1.4;
    g.globalCompositeOperation = "lighter";
    const c = U.rgb(S.c1), A = Math.min(1, S.yo * 1.3) * S.op;
    for (let i = 0; i < 7; i++) {
      const r1 = U.rnd(i, 91), r2 = U.rnd(i, 93), a = (30 + i * 13 + r1 * 6 + 4 * Math.sin(s * w * (1 + (i % 2)) + i * 1.9)) * Math.PI / 180, ww = (1.1 + r2 * 2.2) * (0.7 + S.yo * 0.6) * Math.PI / 180;
      const o = U.clamp(0.4 + 0.35 * Math.sin(s * w * 2 + i * 2.1) + 0.25 * Math.sin(s * w * 3 + i * 0.7), 0, 1) * (0.55 + r2 * 0.4) * A;
      const gr = g.createRadialGradient(P[0], P[1], 0, P[0], P[1], H * 1.35 * S.sc + H * 0.3);
      gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${o})`); gr.addColorStop(0.5, `rgba(${c[0]},${c[1]},${c[2]},${o * 0.4})`); gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(P[0], P[1]); g.lineTo(P[0] + Math.cos(a - ww) * L, P[1] + Math.sin(a - ww) * L); g.lineTo(P[0] + Math.cos(a + ww) * L, P[1] + Math.sin(a + ww) * L); g.closePath(); g.fill();
    }
    U.blob(g, P[0], P[1], H * 0.75 * S.sc * 1.3, S.c1, (0.5 + 0.15 * Math.sin(s * w)) * S.yo * 1.2 * S.op);
  };
  D.ov_sparkle = (g, W, H, t, k, S) => {
    const U = X(), s = S.s, Rr = 34 * k;
    g.globalCompositeOperation = "lighter"; g.shadowBlur = 22 * k * 1.2;
    for (let i = 0; i < 14; i++) {
      const ni = 3 + (i % 4), per = 8 / ni, sd = 7 + i * 19, v = s + U.rnd(i, 53) * per, c = Math.floor(v / per), u = v / per - c;
      const on = U.clamp(4 + S.yo * 12 - i, 0, 1); if (!on) continue;
      const r = U.prng((((c % ni) + ni) % ni) * 37 + sd), env = Math.pow(Math.sin(Math.PI * u), 2);
      const x = (0.05 + r() * 0.9) * W, y = (0.05 + r() * 0.9) * H, m = env * (0.45 + r() * 0.8) * S.sc, col = i % 3 === 1 ? S.c2 : S.c1;
      if (!(m > 0.01)) continue;
      g.save(); g.translate(x, y); g.rotate((u * 70 - 35) * Math.PI / 180); g.scale(m, m);
      g.shadowColor = U.css(col, 0.9); g.fillStyle = U.css(col, on * S.op); U.star(g, 0, 0, Rr, Rr * 0.14); g.fill();
      g.fillStyle = U.css(col, on * S.op * 0.22); g.beginPath(); g.arc(0, 0, Rr * 0.275, 0, U.TAU); g.fill(); g.restore();
    }
    g.shadowBlur = 0;
  };
  D.ov_vhs = (g, W, H, t, k, S) => {
    const U = X(); U.grain(g, W, H, S.f, "color", S.op * 0.6 * Math.min(1, S.yo * 0.5) * 0.9, Math.max(1, 2 * k * S.sc), 4);
    const y = ((t / 4) % 1) * H * 1.5 - H * 0.25, r = U.prng(Math.floor(t * 1.5) * 5 + 2), yy = r() < 0.25 ? r() * H : y, h = H * (0.03 + S.yo * 0.05) * S.sc;
    g.save(); g.beginPath(); g.rect(0, yy - h, W, 2 * h); g.clip();
    g.globalAlpha = S.op * (0.45 + S.yo * 0.55); const T = U.tile(S.f % 6 + 70, "gray");
    if (T) g.drawImage(T, 0, (S.f * 37) % 200, 256, 40, -20, yy - h, W + 40, 2 * h);
    g.restore();
    const sp = Math.max(1, 4 * k * S.sc), off = (t * 14 * k) % sp; g.fillStyle = "#000"; g.globalAlpha = S.op * (0.2 + S.yo * 0.45);
    for (let q = off - sp; q < H; q += sp) g.fillRect(0, q, W, Math.max(1, 1.6 * k * S.sc));
  };
  D.ov_static = (g, W, H, t, k, S) => {
    const U = X(), T = U.tile(S.f % 6 + 90, "gray"); if (!T) return;
    const draw = (a) => { if (!(a > 0)) return; g.globalAlpha = a; const r = U.prng(S.f * 17 + 3), sw = 2 * Math.max(1, k * S.sc), sh = Math.max(1, k * S.sc); for (let y = -r() * 256 * sh; y < H; y += 256 * sh) for (let x = -r() * 256 * sw; x < W; x += 256 * sw) g.drawImage(T, x, y, 256 * sw, 256 * sh); };
    draw(S.op * (0.15 + S.yo * 0.5));
    const b = U.prng(Math.floor(t * 2.5) * 7 + 11)(); if (b < 0.08 + S.yo * 0.3) draw(S.op * (0.55 + U.prng(S.f * 3 + 5)() * 0.4));
  };
  D.ov_motes = (g, W, H, t, k, S) => {
    const U = X(), s = S.s, LY = [[30, 2.5, 6, 11, false], [8, 9, 17, 57, true]];
    g.globalCompositeOperation = "lighter";
    LY.forEach(([n, d0, d1, sd, near]) => {
      for (let i = 0; i < n; i++) {
        const r1 = U.rnd(i, sd), r2 = U.rnd(i, sd + 1), r3 = U.rnd(i, sd + 2), r4 = U.rnd(i, sd + 3), r5 = U.rnd(i, sd + 4);
        const on = U.clamp(n * 0.3 + S.yo * n - i, 0, 1); if (!on) continue;
        const u = ((s / 8 + r5) % 1 + 1) % 1, life = Math.sin(Math.PI * u), d = (d0 + (d1 - d0) * r3) * k * S.sc;
        const x = r1 * W + (u - 0.5) * (r4 - 0.5) * H * 0.3 + Math.sin(s * w + r2 * 6.28) * H * 0.03, y = r2 * H - u * H * (0.1 + r4 * 0.12) + Math.sin(s * w * 2 + r1 * 6.28) * H * 0.02;
        const tw = 0.5 + 0.5 * Math.sin(s * w * (2 + (i % 3)) + r3 * 6.28), a = on * life * (0.3 + 0.7 * tw * tw) * S.op * Math.min(1, 0.45 + S.yo);
        U.blob(g, x, y, d * (near ? 1.4 : 2.2), S.c1, a * (near ? 0.6 : 0.5));
        if (!near) { g.fillStyle = U.css(S.c1, a); g.beginPath(); g.arc(x, y, d / 2, 0, U.TAU); g.fill(); }
      }
    });
  };
  D.ov_tint = (g, W, H, t, k, S) => {
    const U = X(), s = S.s, a = 0.55 + 0.45 * Math.sin(s * w), L = H * 0.75 * S.sc, dx = Math.cos(a) * L, dy = Math.sin(a) * L;
    const gr = g.createLinearGradient(W / 2 - dx, H / 2 - dy, W / 2 + dx, H / 2 + dy); gr.addColorStop(0, S.c1); gr.addColorStop(1, S.c2);
    g.globalAlpha = S.op * Math.min(1, S.yo * 1.35); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    g.globalCompositeOperation = "lighter";
    U.blob(g, W / 2 - dx * 1.1, H / 2 - dy * 1.1, H * 0.8 * S.sc * 1.3, U.mix(S.c1, "#FFFFFF", 0.35), (0.35 + 0.15 * Math.sin(s * w * 2)) * S.yo * S.op);
  };
  // ---- çerçeveler (öğeye özel kontroller C) ----
  function vigCut(g, W, H, g0, u0, f0, col, a) {
    const ax = W * 0.52 * Math.max(0.05, g0), ay = H * 0.52 * Math.max(0.05, g0), rc = Math.sqrt(ax * ay), u = X().clamp(u0, 0, 1);
    const rx = ax + (rc - ax) * u, ry = ay + (rc - ay) * u, f = H * (0.04 + 0.96 * X().clamp(f0, 0, 1.5));
    g.save(); g.globalAlpha = X().clamp(a, 0, 1); g.fillStyle = col; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "destination-out"; g.translate(W / 2, H / 2); g.scale(1, ry / rx);
    const ri = Math.max(0, rx - f * 0.6), ro = rx + f * 0.6, gr = g.createRadialGradient(0, 0, ri, 0, 0, Math.max(ri + 1, ro));
    [[0, 1], [0.2, 0.93], [0.5, 0.5], [0.8, 0.07], [1, 0]].forEach(([o, m]) => gr.addColorStop(o, `rgba(0,0,0,${m})`));
    g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(0, 0, Math.max(ri + 1, ro), 0, X().TAU); g.fill();
    g.beginPath(); g.arc(0, 0, ri, 0, X().TAU); g.fillStyle = "#000"; g.fill(); g.restore();
  }
  D.ov_vignette = (g, W, H, t, k, S) => { const C = S.C; vigCut(g, W, H, C.size / 100, C.round / 100, C.soft / 100, C.col, C.amt / 100); };
  D.ov_letterbox = (g, W, H, t, k, S, o) => {
    const C = S.C, h = Math.max(0, (H - W / Math.max(0.1, C.ratio)) / 2), d = Math.max(0.01, C.inDur), u = X().clamp(t / d, 0, 1);
    let e = 1 - Math.pow(1 - u, 3);
    if (C.out) { const v = X().clamp((o.dur - 1 / (o.fps || 30) - t) / d, 0, 1); e *= 1 - Math.pow(1 - v, 3); }
    g.globalAlpha = X().clamp(C.op / 100, 0, 1); g.fillStyle = C.col;
    g.fillRect(-20, h * e - h - 1, W + 40, h + 2); g.fillRect(-20, H - h * e - 1, W + 40, h + 2);
    if (h * e > 0.5 && C.lop > 0) { g.globalAlpha *= C.lop / 100; g.fillStyle = C.lcol; const lw = Math.max(1, 2 * k); g.fillRect(-20, h * e - lw / 2, W + 40, lw); g.fillRect(-20, H - h * e - lw / 2, W + 40, lw); }
  };
  D.ov_gate = (g, W, H, t, k, S) => {
    const U = X(), C = S.C, op = U.clamp(C.op / 100, 0, 1);
    vigCut(g, W, H, 1.08, 0.15, 0.7, C.col, U.clamp(C.fall / 100, 0, 1) * op);
    const st = Math.floor(t * 12 + 1e-6) % 48, r = U.prng(st * 3 + 7), a = C.wv * k, P4 = U.TAU / 4;
    const ox = (r() * 0.7 - 0.35) * a + Math.sin(t * P4) * a * 0.3, oy = (r() * 2 - 1) * a + Math.sin(t * P4 * 2 + 1) * a * 0.5;
    let m = Math.min(H * Math.max(0, C.pad) / 100, H * 0.45); const rr = U.clamp(H * C.rad / 100, 0, (H - 2 * m) / 2 - 1), f = H * Math.max(0, C.soft) / 100;
    g.save(); g.globalAlpha = op; g.fillStyle = C.col; if (f > 0.3) g.filter = `blur(${(f / 2).toFixed(2)}px)`;
    g.translate(ox, oy); g.beginPath(); g.rect(-W, -H, W * 3, H * 3); U.rrect(g, m, m, W - m, H - m, rr); g.fill("evenodd"); g.restore();
  };
  D.ov_rec = (g, W, H, t, k, S, o) => {
    const U = X(), C = S.C, m = H * U.clamp(C.pad, 0, 40) / 100, L = H * Math.max(0, C.len) / 100, sw = Math.max(0.5, C.th) * H / 1080;
    g.globalAlpha = U.clamp(C.op / 100, 0, 1); g.shadowColor = "rgba(0,0,0,0.9)"; g.shadowBlur = 8 * k;
    g.strokeStyle = C.fcol; g.fillStyle = C.fcol; g.lineWidth = sw; g.lineCap = "round"; g.lineJoin = "round";
    [[[m, m + L], [m, m], [m + L, m]], [[W - m - L, m], [W - m, m], [W - m, m + L]], [[W - m, H - m - L], [W - m, H - m], [W - m - L, H - m]], [[m + L, H - m], [m, H - m], [m, H - m - L]]]
      .forEach((p) => { g.beginPath(); g.moveTo(p[0][0], p[0][1]); g.lineTo(p[1][0], p[1][1]); g.lineTo(p[2][0], p[2][1]); g.stroke(); });
    const a = H * 0.022; g.lineWidth = sw * 0.6; g.beginPath(); g.moveTo(W / 2 - a, H / 2); g.lineTo(W / 2 + a, H / 2); g.moveTo(W / 2, H / 2 - a); g.lineTo(W / 2, H / 2 + a); g.stroke();
    const bw = 46 * k, bh = 22 * k, bx = W - m - H * 0.055, by = H - m - H * 0.048;
    g.lineWidth = 2.5 * k; g.beginPath(); U.rrect(g, bx - bw / 2, by - bh / 2, bx + bw / 2, by + bh / 2, 3 * k); g.stroke();
    g.fillRect(bx - bw * 0.13 - bw * 0.31, by - bh * 0.28, bw * 0.62, bh * 0.56); g.fillRect(bx + bw / 2 + 1 * k, by - bh * 0.21, 4 * k, bh * 0.42);
    const blink = C.blink > 0 ? (Math.floor(t * C.blink * 2) % 2 ? 0 : 1) : 1;
    if (blink) { g.fillStyle = C.rcol; g.beginPath(); g.arc(m + H * 0.045, m + H * 0.05, 11 * k, 0, U.TAU); g.fill(); }
    const F = o.font || "sans-serif", fr = Math.round(o.fps || 25);
    g.fillStyle = C.fcol; g.textBaseline = "alphabetic"; g.font = `600 ${Math.round(34 * k)}px ${F}`;
    g.textAlign = "left"; g.fillText(C.rec, m + H * 0.075, m + H * 0.05 + H * 0.0115);
    if (C.tc) { g.textAlign = "right"; g.fillText(U.tc(t, o.fps), W - m - H * 0.035, m + H * 0.05 + H * 0.0115); }
    g.font = `600 ${Math.round(26 * k)}px ${F}`; g.textAlign = "left";
    g.fillText(C.info || `ISO 400    F2.8    1/${fr * 2}    ${fr}p`, m + H * 0.035, H - m - H * 0.048 + H * 0.009);
    g.shadowBlur = 0;
  };

  // ------------------------------------------------------------------ durum + kayıt
  function state(id, P) {
    const U = X(), d = DEF[id];
    const S = { op: U.clamp(U.V(P, "op", d.op || 100), 0, 100) / 100, yo: U.clamp(U.V(P, "amt", amt0(P)), 0, 100) / 100, sc: U.clamp(U.V(P, "sc", 100), 10, 400) / 100, ex: {} };
    ["c1", "c2", "c3"].forEach((c) => { if (d[c]) S[c] = U.V(P, c, U.hex(c === "c1" ? P.color : c === "c2" ? P.color2 : P.color3, d[c])); });
    (d.ex || []).forEach((e) => { S.ex[e[0]] = U.V(P, e[0], e[3]); });
    if (d.ctl) { S.C = {}; d.ctl.forEach((c) => { const dv = c[4] === "YO" ? amt0(P) : c[4]; S.C[c[0]] = U.V(P, c[0], dv); }); S.op = 1; }
    S.spd = d.spd ? U.clamp(U.V(P, "spd", 100), 10, 800) / 100 : 1;
    S.fps = d.spd ? 0 : U.clamp(Math.round(U.V(P, "spd", +P.fps > 0 ? +P.fps : 12)), 1, 60);
    return S;
  }
  (root.PRV_R = root.PRV_R || {}).overlay = function (id, P) {
    const U = X(); if (!U || !D[id] || !DEF[id]) return null;
    P = P || {};
    const S = state(id, P), d = DEF[id], loop = !LOOPLESS[id], still = id === "ov_vignette";
    const L = d.spd ? 8 / S.spd : 4;
    return {
      dur: loop ? (still ? 5 : L) : U.clamp(U.V(P, "fill", 10), 0.5, 600), loop, still, fill: U.V(P, "fill", 10), bm: BM[id] || "NORMAL",
      draw(g, t, o) {
        const W = o.W, H = o.H, k = H / 1080, tt = loop ? t % L : t;
        S.s = tt * S.spd; S.f = Math.floor(tt * (S.fps || o.fps || 30) + 1e-6);
        D[id](g, W, H, tt, k, S, o);
      }
    };
  };
  // ---------------- Özelleştir şeması ----------------
  const BLENDS = [["auto", "Otomatik", "Auto"], ["normal", "Normal", "Normal"], ["screen", "Ekran", "Screen"], ["add", "Doğrusal Soldurma (Ekle)", "Linear Dodge (Add)"],
    ["overlay", "Bindirme", "Overlay"], ["softlight", "Yumuşak Işık", "Soft Light"], ["multiply", "Çarp", "Multiply"], ["lighten", "Açlaştır", "Lighten"]];
  const blendOpts = (lang) => BLENDS.map((b) => [b[0], lang === "en" ? b[2] : b[1]]);
  (root.PRV_PARAMS = root.PRV_PARAMS || {}).overlay = function (id, P) {
    const U = X(), d = DEF[id]; if (!U || !d) return null;
    P = P || {};
    const L = [], G = "Kaplama", Ge = "Overlay", C = "Renkler", Ce = "Colors";
    if (d.ctl) {
      d.ctl.forEach((c) => {
        const dv = c[4] === "YO" ? amt0(P) : c[4];
        if (c[3] === "c") L.push({ k: c[0], g: C, ge: Ce, t: "color", tr: c[1], en: c[2], def: dv });
        else if (c[3] === "b") L.push({ k: c[0], g: G, ge: Ge, t: "bool", tr: c[1], en: c[2], def: !!dv });
        else if (c[3] === "t") L.push({ k: c[0], g: "Yazılar", ge: "Texts", t: "text", tr: c[1], en: c[2], def: dv });
        else L.push({ k: c[0], g: G, ge: Ge, t: "num", tr: c[1], en: c[2], def: dv, min: c[5], max: c[6], step: c[7], unit: c[0] === "op" || c[0] === "amt" || c[0] === "fall" || c[0] === "lop" || c[0] === "size" || c[0] === "soft" || c[0] === "round" ? (c[0] === "soft" && id === "ov_gate" ? "" : "%") : "" });
      });
    } else {
      L.push({ k: "op", g: G, ge: Ge, t: "num", tr: "Opaklık", en: "Opacity", def: d.op || 100, min: 0, max: 100, step: 1, unit: "%" });
      L.push({ k: "amt", g: G, ge: Ge, t: "num", tr: "Yoğunluk", en: "Intensity", def: amt0(P), min: 0, max: 100, step: 1, unit: "%" });
      if (d.spd) L.push({ k: "spd", g: G, ge: Ge, t: "num", tr: "Hız", en: "Speed", def: 100, min: 25, max: 400, step: 5, unit: "%" });
      else L.push({ k: "spd", g: G, ge: Ge, t: "num", tr: "Hız (kare/sn)", en: "Speed (fps)", def: +P.fps > 0 ? +P.fps : 12, min: 1, max: 30, step: 1, unit: "fps" });
      if (!d.adj) L.push({ k: "sc", g: G, ge: Ge, t: "num", tr: "Ölçek", en: "Scale", def: 100, min: 25, max: 300, step: 5, unit: "%" });
      ["c1", "c2", "c3"].forEach((c, i) => { if (d[c]) L.push({ k: c, g: C, ge: Ce, t: "color", tr: "Renk " + (i + 1), en: "Color " + (i + 1), def: d[c] }); });
      (d.ex || []).forEach((e) => L.push({ k: e[0], g: G, ge: Ge, t: "num", tr: e[1], en: e[2], def: e[3], min: e[4], max: e[5], step: 1 }));
    }
    if (!d.fix && !d.adj) L.push({ k: "blend", g: "Premiere", ge: "Premiere", t: "select", tr: "Karışım modu", en: "Blend mode", def: "auto", opts: blendOpts(P.lang) });
    if (NATIVE[id] && !d.adj) L.push({ k: "how", g: "Premiere", ge: "Premiere", t: "select", tr: "Ayar katmanına", en: "On adjustment layer", def: "auto",
      opts: P.lang === "en" ? [["auto", "Premiere effect"], ["mov", "Overlay clip"]] : [["auto", "Premiere efekti"], ["mov", "Kaplama klibi"]] });
    if (!d.adj) L.push({ k: "fill", g: "Süre", ge: "Duration", t: "num", tr: LOOPLESS[id] ? "Süre" : "Süre (döngülü)", en: LOOPLESS[id] ? "Duration" : "Duration (looped)", def: 10, min: 1, max: 600, step: 1, unit: "sn" });
    return L;
  };
  root.PRV_PARAMS.overlay.actions = function (id) {
    if (!DEF[id]) return [];
    if (DEF[id].adj) return NATIVE[id] ? ["applyAdj"] : [];
    return ["insert", "applyAdj"];
  };
  // Çekmecede gösterilecek kısa not (tr / en)
  root.PRV_PARAMS.overlay.note = function (id, P, lang) {
    const en = lang === "en";
    if (id === "ov_rgb") return en ? "No Premiere equivalent (needs channel shift): use it in After Effects." : "Premiere'de karşılığı yok (kanal kaydırma gerekir): After Effects'te kullan.";
    if (id === "ov_flicker") return en ? "Applied to the selected adjustment layer / clip with Brightness & Contrast keyframes." : "Seçili ayar katmanına / klibe Parlaklık ve Kontrast anahtar kareleriyle uygulanır.";
    if (id === "ov_vignette") return en ? "On an adjustment layer: Lumetri Color vignette (black only; pick “Overlay clip” for a colored vignette)." : "Ayar katmanında: Lumetri Rengi vinyeti (yalnız siyah; renkli vinyet için “Kaplama klibi”).";
    if (NATIVE[id]) return en ? "On an adjustment layer it's applied with a Premiere effect; otherwise as a transparent clip." : "Ayar katmanında Premiere efektiyle, yoksa şeffaf klip olarak uygulanır.";
    return en ? "Added as a transparent clip; on an adjustment layer it's aligned above it, looped to its length." : "Şeffaf klip olarak eklenir; ayar katmanı seçiliyse onun üstüne, süresine hizalı (döngülü) konur.";
  };
  root.PRFX3_OVL = { DEF, BM, NATIVE };
  if (root.PRFX3) root.PRFX3.NATIVE.overlay = (id, P) => !!NATIVE[id] && !(P && P.cx && P.cx.how === "mov");

  // ---------------- Lisanslı video elementleri (el/lic_*.mov): Premiere tarafında uygulanan ayarlar ----------------
  (root.PRV_PARAMS = root.PRV_PARAMS || {}).el = function (id, P) {
    P = P || {}; const G = "Premiere";
    return [
      { k: "op", g: G, ge: G, t: "num", tr: "Opaklık", en: "Opacity", def: 100, min: 0, max: 100, step: 1, unit: "%" },
      { k: "blend", g: G, ge: G, t: "select", tr: "Karışım modu", en: "Blend mode", def: "normal", opts: blendOpts(P.lang).filter((o) => o[0] !== "auto") },
      { k: "spd", g: G, ge: G, t: "num", tr: "Hız", en: "Speed", def: 100, min: 25, max: 400, step: 5, unit: "%" },
      { k: "tint", g: "Renk", ge: "Color", t: "num", tr: "Renk tonu miktarı", en: "Tint amount", def: 0, min: 0, max: 100, step: 1, unit: "%" },
      { k: "tintCol", g: "Renk", ge: "Color", t: "color", tr: "Renk tonu", en: "Tint color", def: "#FFFFFF" }
    ];
  };
  root.PRV_PARAMS.el.actions = function () { return ["insert"]; };
  root.PRV_PARAMS.el.video = true; // önizleme: kartın kendi videosu (CSS: opacity, mix-blend-mode, playbackRate)
})(typeof window !== "undefined" ? window : globalThis);
