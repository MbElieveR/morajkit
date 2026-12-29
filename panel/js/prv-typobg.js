/* FLUX v6.3 — Tipografik arka planlar (After Effects)
 * Tanım js/presets.js MORAJ.typo.bgs; önizleme burada, After Effects üreticisi jsx/typo.jsx (S.tbg). Formüller ikisinde AYNI (G sabitleri).
 * js/prv-typo.js kart / Özelleştir / payload yollarını "tb_*" kimliklerinde buraya yönlendirir. draw saftır: aynı t aynı kare.
 */
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  const K = () => root.MORAJ || {};
  const G = { SEP: "   ", PL: 1.2, LX: 1.35, VX: 1.2, STG: 0.37, FI: 0.5, FS: 0.05, HP: 6, HW: 0.35 };
  const CAP = { Anton: 0.86, Gloock: 0.75, Serif: 0.72, SerifIt: 0.72 };
  const of = (id) => ((K().typo || {}).bgs || []).find((x) => x.id === id) || null;
  const is = (id) => !!of(id);
  const cl = (x) => (x > 0 ? (x < 1 ? x : 1) : 0), mod = (a, b) => ((a % b) + b) % b;
  function resolve(id, o) {
    const d = of(id); if (!d) return null; o = o || {};
    const w = ((K().typo || {}).W || {})[d.w] || [700, "ZTHakimi-Bold"], tx = String(o.tpl || "").replace(/\s*\|\s*/g, " ").trim() || (o.lang === "en" ? d.te : d.tx);
    return { v: 1, tbg: 1, id, k: d.k, name: d.tr, D: 10, items: [], tx, ps: w[1], w: w[0], fam: w[2] || "", alt: (w[4] || [])[0] || "", cp: CAP[d.w] || 0.72, fs: d.fs, lh: d.lh || 1, n: d.n || 0, st: d.st || 0,
      c1: d.c1, c2: d.c2, bg: d.bg, bgo: 100, ang: d.ang, spd: d.spd, sz: 100, op: 100 };
  }
  function applyCx(S0, P) {
    const S = JSON.parse(JSON.stringify(S0)), CX = root.PRV_CX; if (!P || !P.cx || !CX) return S;
    S.tx = String(CX.get(P, "tx", S.tx) || " "); const f = String(CX.get(P, "f", "") || "");
    if (f && f !== S.ps) { S.fv = f; S.w = CX.font(f, "", S.w).w; S.cp = 0.72; S.alt = ""; }
    S.c1 = CX.col(P, "c1", S.c1); S.c2 = CX.col(P, "c2", S.c2); S.bg = CX.col(P, "bgc", S.bg);
    S.bgo = CX.num(P, "bgo", S.bgo, 0, 100); S.op = CX.num(P, "op", S.op, 0, 100); S.sz = CX.num(P, "sz", S.sz, 40, 300); S.ang = CX.num(P, "ang", S.ang, -90, 90); S.spd = CX.num(P, "spd", S.spd, -1000, 1000);
    return S;
  }
  function params(id, P) {
    const S = P && P.typo && P.typo.tbg ? P.typo : resolve(id, { lang: P && P.lang }); if (!S) return null;
    const A = { g: "Yazı", ge: "Text" }, B = { g: "Renkler", ge: "Colors" }, C = { g: "Hareket", ge: "Motion" }, giant = S.k === "giant", ring = S.k === "ring", rel = giant || S.k === "wave";
    const out = [Object.assign({ k: "tx", t: "text", tr: giant ? "Harf (ilk harf alınır)" : "Metin", en: giant ? "Letter (first one is used)" : "Text", def: S.tx }, A), Object.assign({ k: "f", t: "font", tr: "Yazı tipi", en: "Font", def: S.ps }, A)];
    if (S.k !== "wave") out.push(Object.assign({ k: "sz", t: "num", tr: "Boyut", en: "Size", def: 100, min: 40, max: 300, step: 5, unit: "%" }, A));
    out.push(Object.assign({ k: "c1", t: "color", tr: "Yazı rengi", en: "Text color", def: S.c1 }, B));
    if (S.k !== "rows") out.push(Object.assign({ k: "c2", t: "color", tr: "Vurgu rengi", en: "Accent color", def: S.c2 }, B));
    out.push(Object.assign({ k: "bgc", t: "color", tr: "Zemin rengi", en: "Background color", def: S.bg }, B), Object.assign({ k: "bgo", t: "num", tr: "Zemin opaklığı", en: "Background opacity", def: 100, min: 0, max: 100, step: 5, unit: "%" }, B),
      Object.assign({ k: "op", t: "num", tr: "Yazı opaklığı", en: "Text opacity", def: 100, min: 0, max: 100, step: 5, unit: "%" }, B),
      Object.assign({ k: "spd", t: "num", tr: "Hız", en: "Speed", def: S.spd, min: rel ? 0 : ring ? -90 : -600, max: rel ? 400 : ring ? 90 : 600, step: ring ? 1 : 5, unit: rel ? "%" : ring ? "°/sn" : "px/sn" }, C));
    if (!ring && S.k !== "wave") out.push(Object.assign({ k: "ang", t: "num", tr: "Açı", en: "Angle", def: S.ang, min: -90, max: 90, step: 1, unit: "°" }, C));
    return out;
  }
  // ---------------- Ortak geometri (jsx/typo.jsx geo ile aynı) ----------------
  function geo(S, W, H) {
    const k = Math.min(W, H) / 1080, fs = S.fs * k * S.sz / 100, cap = fs * S.cp, hyp = Math.sqrt(W * W + H * H), g = { k, fs, cap, L: hyp * G.LX };
    if (S.k === "rows" || S.k === "wall") {
      const a = Math.max(Math.abs(S.ang), 12) * Math.PI / 180;
      g.pitch = cap * S.lh * G.PL; g.n = Math.max(1, Math.min(26, Math.ceil((Math.abs(W * Math.sin(a)) + Math.abs(H * Math.cos(a))) * G.VX / g.pitch)));
    }
    if (S.k === "wave") { g.n = S.n || 7; g.gap = Math.min(W, H) * 0.014; }
    if (S.k === "ring") { g.r0 = fs * 1.9; g.dr = fs * 1.35; g.n = Math.max(2, Math.min(9, Math.ceil((hyp / 2 - g.r0) / g.dr) + 1)); }
    return g;
  }
  const pulse = (i, t) => { const q = mod(t / G.HP + i * 0.618, 1); return q < G.HW ? Math.pow(Math.sin(Math.PI * q / G.HW), 0.6) : 0; };
  const waveW = (i, n, t, T) => 0.22 + Math.pow((1 + Math.sin(2 * Math.PI * (t / T - i / n))) / 2, 2.2) * 1.9;
  function draw(g, S, t, o) {
    const W = o.W, H = o.H, Q = geo(S, W, H), CX = root.PRV_CX, base = o.font || '"Hakimi", "Segoe UI", system-ui, sans-serif';
    const font = S.fv && CX ? CX.css(CX.font(S.fv, base, S.w), Q.fs) : `${S.w} ${Q.fs.toFixed(2)}px ${S.fam ? `"${S.fam}", ` : ""}${base}`;
    const op = S.op / 100, A = (i) => op * cl((t - i * G.FS) / G.FI);
    g.save();
    if (S.bgo > 0) { g.globalAlpha = S.bgo / 100; g.fillStyle = S.bg; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    g.translate(W / 2, H / 2); g.font = font; g.textBaseline = "alphabetic"; g.textAlign = "left"; g.lineJoin = "round";
    const u = S.tx + G.SEP, unit = Math.max(1, g.measureText(u + u + "H").width - g.measureText(u + "H").width);
    if (S.k === "rows" || S.k === "wall") {
      g.rotate(S.ang * Math.PI / 180);
      const s = new Array(Math.min(60, Math.ceil(Q.L / unit) + 2) + 1).join(u);
      for (let i = 0; i < Q.n; i++) {
        const y = (i - (Q.n - 1) / 2) * Q.pitch + Q.cap / 2, x = -Q.L / 2 - mod((i % 2 ? -1 : 1) * S.spd * Q.k * t + i * G.STG * unit, unit);
        g.globalAlpha = A(i);
        if (S.k === "rows") { g.fillStyle = S.c1; g.fillText(s, x, y); continue; }
        g.strokeStyle = S.c1; g.lineWidth = S.st * Q.k; g.strokeText(s, x, y);
        const p = pulse(i, t); if (p > 0.01) { g.globalAlpha = A(i) * p; g.fillStyle = S.c2; g.fillText(s, x, y); }
      }
    } else if (S.k === "giant") {
      const c = Array.from(S.tx.trim() || "A")[0].toLocaleUpperCase("tr"), m = g.measureText(c), l = m.actualBoundingBoxLeft || 0, a = m.actualBoundingBoxAscent || Q.cap, w = l + (m.actualBoundingBoxRight || m.width), h = a + (m.actualBoundingBoxDescent || 0);
      const sc = 1.15 * Math.max(H, W * 0.62) / Math.max(1, h) * S.sz / 100;
      for (let i = 3; i >= 0; i--) {
        const p = giantPos(S, i, t, W, H);
        g.save(); g.translate(p[0], p[1]); g.rotate(p[2] * Math.PI / 180); g.scale(sc, sc); g.globalAlpha = A(i * 3);
        if (i) { g.strokeStyle = S.c2; g.lineWidth = S.st * Q.k / sc; g.strokeText(c, l - w / 2, a - h / 2); } else { g.fillStyle = S.c1; g.fillText(c, l - w / 2, a - h / 2); }
        g.restore();
      }
    } else if (S.k === "wave") {
      const m = g.measureText(S.tx), l = m.actualBoundingBoxLeft || 0, a = m.actualBoundingBoxAscent || Q.cap, w = Math.max(1, l + (m.actualBoundingBoxRight || m.width)), h = Math.max(1, a + (m.actualBoundingBoxDescent || 0));
      const T = 5 * 100 / Math.max(1, S.spd), ws = []; let sum = 0; for (let i = 0; i < Q.n; i++) { ws.push(waveW(i, Q.n, S.spd > 0 ? t : 0, T)); sum += ws[i]; }
      let y = -H / 2 + Q.gap; const av = H - Q.gap * (Q.n + 1);
      for (let i = 0; i < Q.n; i++) {
        const hi = av * ws[i] / sum;
        g.save(); g.translate(-W / 2 + Q.gap, y); g.scale((W - 2 * Q.gap) / w, hi / h); g.globalAlpha = A(i); g.fillStyle = i === Math.floor(Q.n / 2) ? S.c2 : S.c1; g.fillText(S.tx, l, a); g.restore();
        y += hi + Q.gap;
      }
    } else if (S.k === "ring") {
      const uu = S.tx + "  •  ", un = Math.max(1, g.measureText(uu + uu + "H").width - g.measureText(uu + "H").width), cs = Array.from(uu), xs = [], ws = []; let pre = "";
      cs.forEach((c) => { xs.push(g.measureText(pre).width); ws.push(g.measureText(c).width); pre += c; });
      for (let j = 0; j < Q.n; j++) {
        const r = Q.r0 + j * Q.dr, C = 2 * Math.PI * r, R = Math.max(1, Math.round(C / un)); if (C < un * 0.85) continue;
        const trk = (C / R - un) / cs.length, rot = S.spd * (j % 2 ? -1 : 1) * (1 - j * 0.07) * t * Math.PI / 180;
        g.globalAlpha = A(j * 2); g.fillStyle = j % 3 === 1 ? S.c2 : S.c1;
        for (let q = 0; q < R; q++) cs.forEach((c, i) => {
          if (c === " ") return; const th = rot + (q * C / R + xs[i] + i * trk + ws[i] / 2) / r;
          g.save(); g.rotate(th); g.fillText(c, -ws[i] / 2, -r); g.restore();
        });
      }
    }
    g.restore();
  }
  // Dev harf: 0 dolu, 1..3 kontur yankıları (gecikmeli)
  function giantPos(S, i, t, W, H) {
    const s = S.spd / 100, q = 2 * Math.PI * (t - i * 0.6) * s / 14;
    return [Math.sin(q) * W * 0.06 + i * W * 0.035, Math.cos(q * 0.8) * H * 0.05 - i * H * 0.025, S.ang + 5 * Math.sin(q)];
  }
  function def(id, P) {
    P = P || {}; const S0 = P.typo && P.typo.tbg ? P.typo : resolve(id, { lang: P.lang }); if (!S0) return null;
    const S = applyCx(S0, P); return { dur: S.D, T: 1, draw(g, t, o) { draw(g, S, t, o); } };
  }
  root.FluxTbg = { G, is, resolve, applyCx, params, geo, pulse, waveW, giantPos, draw, def };
})();
