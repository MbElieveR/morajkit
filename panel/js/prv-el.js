/* FLUX 6.13 — Çizgi Efektler: özgün, kodla çizilen çizgi film efektleri (hazır video dosyası yoktur).
 * window.PRV_R.el(id, P) -> { dur, draw(g, t, o) } | null      P = main.js payload("el"): { id, size: "s|m|l", flip, loop } + P.cx (Özelleştir)
 * window.PRV_PARAMS.el(id, P) -> Özelleştir alanları (Premiere ve After Effects ortak)
 * window.FluxEl: kart önizlemesi (canvas) + After Effects'e ekleme (js/prclip.js şeffaf MOV yazar, host AE.el içe aktarır).
 * Çizim: her öğe kontur + gölge + ana renk + ışık tonlarıyla "cel" boyanır; duman ve ateş, içten büyüyen deliklerle dağılır.
 * Birim 1080p piksel, merkez (0, 0). Aynı (t, tohum) her zaman aynı kareyi verir. */
(function (root) {
  "use strict";
  const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;
  const clamp = (v, a, b) => max(a, min(b, v)), U = (t, a, b) => clamp((t - a) / (b - a), 0, 1), mixn = (a, b, u) => a + (b - a) * u;
  const o2 = (u) => 1 - (1 - u) * (1 - u), o3 = (u) => 1 - Math.pow(1 - u, 3), o5 = (u) => 1 - Math.pow(1 - u, 5), i2 = (u) => u * u, io = (u) => u * u * (3 - 2 * u);
  const back = (u) => { const c = 1.9, x = u - 1; return 1 + (c + 1) * x * x * x + c * x * x; };
  const hash = (a, b, c) => { let h = (a * 374761393 + (b || 0) * 668265263 + (c || 0) * 2147483647 + 1013904223) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 1103515245); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
  const hex6 = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || "")); return m ? "#" + m[1].toUpperCase() : ""; };
  const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };

  // ---------------- Yollar ----------------
  const circ = (x, y, r) => { const p = new Path2D(); if (r > 0.05) p.arc(x, y, r, 0, TAU); return p; };
  const elli = (x, y, a, b) => { const p = new Path2D(); if (a > 0.05 && b > 0.05) p.ellipse(x, y, a, b, 0, 0, TAU); return p; };
  const poly = (v) => { const p = new Path2D(); v.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath(); return p; };
  // Noktalardan geçen yumuşak kapalı eğri
  const soft = (v) => { const p = new Path2D(), n = v.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = m(v[n - 1], v[0]); p.moveTo(s[0], s[1]); for (let i = 0; i < n; i++) { const q = m(v[i], v[(i + 1) % n]); p.quadraticCurveTo(v[i][0], v[i][1], q[0], q[1]); } p.closePath(); return p; };
  // Eksen çizgisi + yarı genişlik -> şerit
  function ribbon(v, w, sharp) {
    const L = [], R = [], n = v.length;
    for (let i = 0; i < n; i++) {
      const a = v[max(0, i - 1)], b = v[min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, h = w(n > 1 ? i / (n - 1) : 0, i);
      L.push([v[i][0] - dy / d * h, v[i][1] + dx / d * h]); R.push([v[i][0] + dy / d * h, v[i][1] - dx / d * h]);
    }
    const all = L.concat(R.reverse()); if (sharp) return poly(all);
    const p = new Path2D(), go = (A, first) => { if (first) p.moveTo(A[0][0], A[0][1]); else p.lineTo(A[0][0], A[0][1]); for (let i = 1; i < A.length - 1; i++) p.quadraticCurveTo(A[i][0], A[i][1], (A[i][0] + A[i + 1][0]) / 2, (A[i][1] + A[i + 1][1]) / 2); const z = A[A.length - 1]; p.lineTo(z[0], z[1]); };
    go(L, true); go(R, false); p.closePath(); return p;
  }
  const star4 = (x, y, r, rot, thin) => { const p = new Path2D(), k = r * (thin || 0.13); for (let i = 0; i < 4; i++) { const a = rot + i * TAU / 4, b = a + TAU / 8, c = a + TAU / 4; if (!i) p.moveTo(x + cos(a) * r, y + sin(a) * r); p.quadraticCurveTo(x + cos(a) * r * 0.2, y + sin(a) * r * 0.2, x + cos(b) * k * 1.25, y + sin(b) * k * 1.25); p.quadraticCurveTo(x + cos(c) * r * 0.2, y + sin(c) * r * 0.2, x + cos(c) * r, y + sin(c) * r); } p.closePath(); return p; };
  const starN = (x, y, n, r1, r0, rot, j, sy) => { const v = []; for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, r = i % 2 ? r0 : r1 * (j ? j(i / 2) : 1); v.push([x + cos(a) * r, y + sin(a) * r * (sy || 1)]); } return v; };
  // Alev dili: tabandan uca kıvrılan damla
  function tongue(x, y, ang, len, w, sway) {
    const c = cos(ang), s = sin(ang), P = (u, v) => [x + c * v - s * u, y + s * v + c * u], p = new Path2D(), h = w / 2, q = (a, b, d) => p.bezierCurveTo(a[0], a[1], b[0], b[1], d[0], d[1]), m = P(-h, 0);
    p.moveTo(m[0], m[1]); q(P(-h * 1.25, len * 0.34), P(sway * 0.2 - h * 0.75, len * 0.6), P(sway, len)); q(P(sway * 0.45 + h * 0.35, len * 0.72), P(h * 1.3, len * 0.42), P(h, 0)); q(P(h * 0.8, -h * 0.9), P(-h * 0.8, -h * 0.9), P(-h, 0)); p.closePath(); return p;
  }

  // ---------------- Cel boyama ----------------
  const BUF = []; let bi = 0;
  function buf(K) {
    let c = BUF[bi]; if (!c) { c = BUF[bi] = document.createElement("canvas"); } bi++;
    if (c.width !== K.W || c.height !== K.H) { c.width = K.W; c.height = K.H; }
    const g = c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.shadowBlur = 0; g.clearRect(0, 0, K.W, K.H); g.setTransform.apply(g, K.M); return g;
  }
  // body: dolgu yolları; tones: [[renk, yollar]] yalnız gövdenin içine; holes: [[x, y, r]] (kenarına kontur gelir); cuts: düz kesikler; glow: hâle rengi
  function cel(K, q) {
    bi = 0; const lw = (q.lw === undefined ? 1 : q.lw) * K.lw, B = buf(K), f = (g, c, L) => { g.fillStyle = c; L.forEach((p) => g.fill(p)); };
    f(B, q.base, q.body); B.globalCompositeOperation = "source-atop"; (q.tones || []).forEach((t) => f(B, t[0], t[1]));
    const H = q.holes || [], C = q.cuts || []; B.globalCompositeOperation = "destination-out"; f(B, "#000", H.map((h) => circ(h[0], h[1], h[2])).concat(C));
    const g = K.g; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = q.a === undefined ? 1 : q.a;
    if (lw > 0.2) {
      const A = buf(K); f(A, K.c.line, q.body); A.strokeStyle = K.c.line; A.lineJoin = q.miter ? "miter" : "round"; A.miterLimit = 5; A.lineWidth = lw * 2; q.body.forEach((p) => A.stroke(p));
      A.globalCompositeOperation = "destination-out"; f(A, "#000", H.map((h) => circ(h[0], h[1], h[2] - lw)).concat(C));
      if (q.glow && K.glow > 0) { g.shadowColor = rgba(q.glow, 0.9); g.shadowBlur = q.gr * K.s * K.glow; }
      g.drawImage(A.canvas, 0, 0); g.shadowBlur = 0; g.shadowColor = "transparent";
    } else if (q.glow && K.glow > 0) { g.shadowColor = rgba(q.glow, 0.9); g.shadowBlur = q.gr * K.s * K.glow; }
    g.drawImage(B.canvas, 0, 0); g.restore();
  }
  // Duman / toz / alev kümesi: [x, y, r, delik 0..1, delik yönü]
  function puffs(K, L, o) {
    o = o || {}; L = L.filter((p) => !(p[3] > 0.9)); if (!L.length) return; // ince kontur kalıntısı bırakma: biten küme kopar
    const c = K.c, D = (k, dx, dy) => L.map((p) => circ(p[0] + p[2] * dx, p[1] + p[2] * dy, p[2] * k)), curl = [];
    L.forEach((p, i) => { if (p[2] < 26 || hash(i, 91, K.seed) > 0.62) return; const a = -2.5 + hash(i, 92, K.seed) * 1.1, r = p[2] * 0.68, v = []; for (let k = 0; k <= 8; k++) v.push([p[0] + cos(a + k * 0.16) * r, p[1] + sin(a + k * 0.16) * r]); curl.push(ribbon(v, (u) => K.lw * 0.62 * sin(u * Math.PI) + 0.3)); });
    const H = []; L.forEach((p) => { if (p[3] > 0.3) { const off = p[2] * 0.34, a = p[4] === undefined ? 0 : p[4], k = p[3]; H.push([p[0] + cos(a) * off * (1 - k * 0.5), p[1] + sin(a) * off * (1 - k * 0.5), (p[2] * 1.2 + K.lw) * k]); } });
    cel(K, { body: L.map((p) => circ(p[0], p[1], p[2])), base: c.c3, tones: o.tones || [[c.c1, D(0.9, -0.13, -0.17)], [c.c2, D(0.44, -0.3, -0.36)], [c.c3, o.nocurl ? [] : curl]], holes: H, lw: o.lw, a: o.a });
  }
  // Kırık yıldırım ekseni
  function jag(a, b, n, amp, K, sd) { const v = [], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; for (let i = 0; i <= n; i++) { const e = i && i < n ? (i % 2 ? 1 : -1) * (0.45 + hash(i, sd, K.seed) * 0.75) * amp : 0, u = i / n + (i && i < n ? (hash(i, sd + 7, K.seed) - 0.5) * 0.5 / n : 0); v.push([a[0] + dx * u - dy / d * e, a[1] + dy * u + dx / d * e]); } return v; }
  const part = (v, u) => { const n = (v.length - 1) * clamp(u, 0, 1), k = Math.floor(n), r = v.slice(0, k + 1); if (k < v.length - 1 && n > k) { const a = v[k], b = v[k + 1]; r.push([mixn(a[0], b[0], n - k), mixn(a[1], b[1], n - k)]); } return r; };
  function bolts(K, L) { // L: [[nokta dizisi, yarı genişlik, uç inceltme]]
    L = L.filter((b) => b[0].length > 1 && b[1] > 0.4); if (!L.length) return;
    const R = (k) => L.map((b) => ribbon(b[0], (u) => b[1] * k * (b[2] === 2 ? min(1, u * 7) * min(1, (1 - u) * 7) * 0.9 + 0.1 : (1 - u * 0.82) * (0.72 + 0.28 * min(1, u * 8))), true));
    cel(K, { body: R(1), base: K.c.c1, tones: [[K.c.c2, R(0.48)]], glow: K.c.c1, gr: 34, miter: true });
  }

  // ---------------- Efektler. D: [süre, {line, c1 ana, c2 ışık, c3 gölge}, kontur, özellik]; çizim: (K, t) ----------------
  const FX = {};
  const SMK = { line: "#2B2A3A", c1: "#F3F4F6", c2: "#FFFFFF", c3: "#B9BFD0" }, DST = { line: "#3B2A20", c1: "#E9D2AE", c2: "#FBF0DA", c3: "#BE9A70" };
  const FIR = { line: "#4A0D0A", c1: "#FF8A1F", c2: "#FFE25A", c3: "#E5301B" }, ELC = { line: "#2A1B6B", c1: "#54C8FF", c2: "#FFFFFF", c3: "#7A5CFF" };

  // Ateş topu: parlama, kabaran alev, sönen kıvılcım
  FX.el_fireball = { dur: 1, pal: FIR, lw: 7, draw(K, t) {
    const c = K.c, u = t, L = [], M = [], Y = [], W = [], n = 11, R = 250 * o5(U(u, 0, 0.5)) + 70 * u, rise = -70 * i2(u);
    if (u < 0.1) { const r = 130 + 260 * o2(u / 0.1), v = (k) => poly(starN(0, 0, 11, r * k, r * k * 0.5, 0.2, (i) => 0.75 + hash(i, 5, K.seed) * 0.5)); cel(K, { body: [v(1)], base: c.c1, tones: [[c.c2, [v(0.72)]], ["#FFFFFF", [v(0.42)]]], miter: true }); return; }
    const g = o3(U(u, 0.06, 0.4)), ho = U(u, 0.46, 1);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + hash(i, 1, K.seed) * 0.5 + u * 0.3, q = 0.82 + hash(i, 2, K.seed) * 0.36, x = cos(a) * R * q, y = sin(a) * R * q * 0.95 + rise, r = (105 + hash(i, 3, K.seed) * 62) * (0.45 + 0.55 * g); L.push([x, y, r, clamp(ho * 1.25 - hash(i, 4, K.seed) * 0.25, 0, 1), a + Math.PI]); }
    L.push([0, rise, R * 0.78 + 30, clamp(ho * 1.5, 0, 1), 0]);
    const k1 = 1 - 0.9 * i2(U(u, 0.34, 0.86)), k2 = 1 - i2(U(u, 0.2, 0.66)), k3 = 1 - U(u, 0.1, 0.42);
    L.forEach((p, i) => { const s = i === n ? 1 : 0.94; const z = s * (0.5 + 0.5 * k1), y = p[1] - rise; M.push(circ(p[0] * z, rise + y * z, p[2] * 0.86 * (0.3 + 0.7 * k1) * (k1 > 0.15 ? 1 : 0))); Y.push(circ(p[0] * 0.8 * k2, rise + y * 0.8 * k2, p[2] * 0.7 * k2)); W.push(circ(p[0] * 0.52 * k3, rise + y * 0.52 * k3, p[2] * 0.5 * k3)); });
    const S = [], S2 = []; for (let i = 0; i < 13; i++) { const a = hash(i, 11, K.seed) * TAU, v = 290 + hash(i, 12, K.seed) * 150, e = o3(U(u, 0.08, 1)), x = cos(a) * v * e, y = sin(a) * v * e + 90 * u * u, r = (11 + hash(i, 13, K.seed) * 15) * (1 - i2(U(u, 0.3, 0.75 + hash(i, 14, K.seed) * 0.25))); if (r < 1) continue; const l = r * (5.4 - 4 * u); S.push(tongue(x, y, a + Math.PI, l, r * 2, 0)); S2.push(circ(x, y, r * 0.6)); }
    if (S.length) cel(K, { body: S, base: c.c1, tones: [[c.c2, S2]], lw: 0.75 });
    puffs(K, L, { tones: [[c.c1, M], [c.c2, Y], ["#FFFFFF", W]] });
  } };

  // Alev çerçevesi: kadrajın dört kenarında yalayan alevler (kesintisiz döngü)
  FX.el_fireframe = { dur: 2, pal: FIR, lw: 7, full: true, cyc: true, draw(K, t) {
    const c = K.c, X = K.X, Y = K.Y, e = K.env(0.35, 0.35), A = [], B = [], C = [], D = K.D; if (e <= 0.01) return;
    const row = (n, f) => { for (let i = 0; i < n; i++) f((i + 0.5) / n, i); };
    const put = (x, y, ang, len, w, sd) => { const cy = 1 + Math.floor(hash(sd, 1, K.seed) * 2), ph = TAU * (t / D * cy + hash(sd, 2, K.seed)), ph2 = TAU * (t / D * (cy + 1) + hash(sd, 3, K.seed)), l = len * (0.78 + 0.3 * sin(ph) + 0.12 * sin(ph2)) * e, sw = w * 0.55 * sin(ph2), k = cos(ang), s = sin(ang);
      A.push(tongue(x, y, ang, l, w, sw)); B.push(tongue(x - k * 8, y - s * 8, ang, l * 0.72, w * 0.74, sw * 0.72)); C.push(tongue(x - k * 14, y - s * 14, ang, l * 0.42, w * 0.46, sw * 0.4)); };
    const nx = Math.round(X / 62), ny = Math.round(Y / 70), b = 16;
    row(nx, (u, i) => { const ed = Math.pow(abs(u * 2 - 1), 2); put((u * 2 - 1) * X, Y + 6, -Math.PI / 2 + (hash(i, 21, K.seed) - 0.5) * 0.25, 150 + 120 * hash(i, 20, K.seed) + 110 * ed, 150, 100 + i); });
    row(nx, (u, i) => { const ed = Math.pow(abs(u * 2 - 1), 2); put((u * 2 - 1) * X, -Y - 6, Math.PI / 2 + (0.5 - u) * 0.9, 62 + 52 * hash(i, 22, K.seed) + 70 * ed, 140, 200 + i); });
    row(ny, (u, i) => { [-1, 1].forEach((s) => put(s * (X + 6), (u * 2 - 1) * Y, -Math.PI / 2 - s * 0.95, 130 + 90 * hash(i, 23 + s, K.seed) + 60 * u, 150, 300 + i * 2 + s)); });
    const fr = (w) => { const p = new Path2D(), x = X + 60, y = Y + 60, q = w * e; p.rect(-x, -y, 2 * x, 60 + q); p.rect(-x, Y - q, 2 * x, 60 + q); p.rect(-x, -y, 60 + q, 2 * y); p.rect(X - q, -y, 60 + q, 2 * y); return p; };
    cel(K, { body: A.concat([fr(b + 12)]), base: c.c3, tones: [[c.c1, B.concat([fr(b)])], [c.c2, C.concat([fr(4)])]] });
    const S = [], S2 = []; for (let i = 0; i < 16; i++) { const cy = 1 + (i % 2), u = (t / D * cy + hash(i, 31, K.seed)) % 1, sd = i % 2 ? 1 : -1, x = (i % 4 < 2 ? (hash(i, 32, K.seed) * 2 - 1) * X * 0.95 : sd * (X - 120 - 90 * hash(i, 33, K.seed))) + 26 * sin(u * 9 + i), y = Y - 190 - u * (300 + 260 * hash(i, 34, K.seed)), r = (9 + 9 * hash(i, 35, K.seed)) * sin(Math.PI * u) * e; if (r > 1) { S.push(tongue(x, y, -Math.PI / 2, r * 3.4, r * 2, r * 0.8 * sin(u * 14))); S2.push(circ(x, y, r * 0.55)); } }
    if (S.length) cel(K, { body: S, base: c.c1, tones: [[c.c2, S2]], lw: 0.6 });
  } };

  // Yıldırım çakması: yukarıdan iner, vurur, titrer, kopar
  FX.el_strike = { dur: 0.7, pal: ELC, lw: 8, full: true, draw(K, t) {
    const Y = K.Y, F = K.F, hit = [30, Y * 0.62], grow = U(t, 0, 0.1), off = U(t, 0.34, 0.66), sd = F < 2 ? 3 : 3 + F, L = [], wob = F < 2 ? 0 : 26, top = [-190 + (hash(F, 41, K.seed) - 0.5) * wob * 3, -Y - 60];
    if (t >= 0.08 && t < 0.2 && K.flash) { K.g.save(); K.g.setTransform(1, 0, 0, 1, 0, 0); K.g.fillStyle = rgba(K.c.c2, t < 0.13 ? 0.55 : 0.2); K.g.fillRect(0, 0, K.W, K.H); K.g.restore(); }
    const main = jag(top, hit, 9, 92, K, 50).map((p, i) => [p[0] + (hash(i, sd, K.seed) - 0.5) * wob, p[1] + (hash(i, sd + 1, K.seed) - 0.5) * wob]), w = 46 * (t < 0.16 ? 1.25 : 1) * (1 - i2(off));
    if (off <= 0) L.push([part(main, o2(grow)), w]); else { const k = Math.floor(mixn(0, 6, off)); L.push([main.slice(k), w, 2]); if (k > 1) L.push([main.slice(0, k), w * 0.6 * (1 - off), 2]); }
    if (grow >= 0.8) [[2, -1, 250, 210], [4, 1, 300, 190], [5, -1, 210, 170], [6, 1, 180, 120]].forEach((b, i) => { const q = main[b[0]], m = jag(q, [q[0] + b[1] * b[2], q[1] + b[3]], 5, 34, K, 60 + i + (F < 2 ? 0 : F * 5)); if (off < 0.55 && !(F > 3 && (F + i) % 3 === 0)) L.push([part(m, U(t, 0.07, 0.16)), w * 0.46]); });
    bolts(K, L);
    if (t >= 0.09) { const u = U(t, 0.09, 0.55), r = 200 * o3(u), k = 1 - i2(u), S = [], S2 = []; if (u < 0.5) { const v = (m) => poly(starN(hit[0], hit[1], 9, (120 + 90 * o2(u * 2)) * m, 44 * m, F * 0.6, (i) => 0.7 + hash(i, F, K.seed) * 0.6, 0.62)); cel(K, { body: [v(1)], base: K.c.c1, tones: [[K.c.c2, [v(0.6)]]], miter: true, glow: K.c.c1, gr: 30 }); }
      for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.06 + 0.88 * (i + hash(i, 44, K.seed)) / 9.5), d = r * (0.9 + hash(i, 45, K.seed) * 0.8), x = hit[0] + cos(a) * d, y = hit[1] + sin(a) * d * 0.9 + 150 * u * u, l = 62 * k; if (l < 4) continue; const q = [[x, y], [x + cos(a) * l, y + sin(a) * l]]; S.push(ribbon(q, (z) => 9 * k * (1 - z * 0.8), true)); S2.push(ribbon(q, (z) => 4 * k * (1 - z), true)); }
      if (S.length) cel(K, { body: S, base: K.c.c1, tones: [[K.c.c2, S2]], lw: 0.65 }); }
  } };

  // Elektrik halkası
  FX.el_ring = { dur: 1.2, pal: ELC, lw: 7, cyc: true, draw(K, t) {
    const F = K.F, e = K.env(0.22, 0.3), L = [], R = 262 * (0.7 + 0.3 * back(K.cycOn ? 1 : U(t, 0, 0.24)));
    for (let k = 0; k < 3; k++) { const m = 2 + k % 2; for (let s = 0; s < m; s++) { const st = hash(k, 71, K.seed) * TAU + s * TAU / m + t / K.D * TAU * (k % 2 ? -1 : 1) + (hash(F, k * 7 + s, K.seed) - 0.5) * 0.5, ln = TAU / m * (0.74 + 0.2 * hash(F, k + s * 5 + 80, K.seed)) * e, n = max(3, Math.round(ln / 0.24)), v = []; for (let i = 0; i <= n; i++) { const a = st + ln * i / n, j = (i % 2 ? 1 : -1) * (12 + 30 * hash(i, F * 3 + k * 11 + s, K.seed)) * (i && i < n ? 1 : 0), r = R + [0, 30, -34][k] + j; v.push([cos(a) * r, sin(a) * r]); } L.push([v, [20, 11, 9][k] * (0.4 + 0.6 * e), 2]); } }
    for (let i = 0; i < 6; i++) { if (hash(i, F + 300, K.seed) > 0.62 * e) continue; const a = hash(i, F + 310, K.seed) * TAU, o = i % 2 ? 1 : -1, a2 = a + 0.28, r2 = R + o * (95 + 60 * hash(i, F + 320, K.seed)); L.push([jag([cos(a) * R, sin(a) * R], [cos(a2) * r2, sin(a2) * r2], 4, 20, K, F * 9 + i), 10]); }
    bolts(K, L);
  } };

  // Kılıç izi
  FX.el_slash = { dur: 0.6, pal: { line: "#16324F", c1: "#8FE3FF", c2: "#FFFFFF", c3: "#3E9BE0" }, lw: 7, draw(K, t) {
    const h = o3(U(t, 0, 0.2)), q = io(U(t, 0.1, 0.56)), a0 = -2.75, a1 = 0.72, A = mixn(a0, a1, h), T = mixn(a0, a1, q), R = 330, N = 36; if (A - T < 0.02) return;
    const arc = (f, t0, t1, off, w) => { const v = []; for (let i = 0; i <= N; i++) { const a = mixn(t0, t1, i / N), r = R + off * sin(Math.PI * i / N); v.push([cos(a) * r - 40, sin(a) * r * 0.8 + 70]); } return ribbon(v, (u) => w * Math.pow(sin(Math.PI * Math.pow(u, 1.7)), 0.9) * f + 0.2); }, f = 1 - 0.65 * q, sp = A - T;
    cel(K, { body: [arc(f, T, A, 0, 74)], base: K.c.c3, tones: [[K.c.c1, [arc(f, T, A, 16, 60)]], [K.c.c2, [arc(f, T + sp * 0.12, A, 36, 34)]]],
      cuts: [[-34, 0.05, 0.62, 5], [-52, 0.2, 0.5, 4], [6, 0.02, 0.38, 4]].map((z) => arc(1, T + sp * z[1], T + sp * z[2], z[0], z[3] * (0.5 + q))), miter: true, glow: K.c.c1, gr: 22 });
    const G = []; [[78, 0.1, 0.8, 7], [-96, 0.25, 0.9, 6]].forEach((z) => G.push(arc(1 - q, T + sp * z[1], T + sp * z[2], z[0], z[3]))); if (q < 0.9) cel(K, { body: G, base: K.c.c2, lw: 0.6 });
    const u = U(t, 0.14, 0.56); if (u > 0 && u < 1) { const S = []; for (let i = 0; i < 7; i++) { const a = a1 + 1.25 + (hash(i, 51, K.seed) - 0.5) * 1.3, d = (40 + 190 * hash(i, 52, K.seed)) * o3(u), x = cos(a1) * R - 40 + cos(a) * d, y = sin(a1) * R * 0.8 + 70 + sin(a) * d; S.push(star4(x, y, (30 + 34 * hash(i, 53, K.seed)) * (1 - u), a, 0.24)); } cel(K, { body: S, base: K.c.c2, lw: 0.55, miter: true }); }
  } };

  // Hız çizgisi
  FX.el_streak = { dur: 0.6, pal: { line: "#5A1E00", c1: "#FFC531", c2: "#FFFFFF", c3: "#FF7A1A" }, lw: 6, draw(K, t) {
    const B = [], M = [], W = []; let ln = 0; const J = (k) => (K.seed === 1 ? 0 : hash(ln, k, K.seed) - 0.5), one = (y0, d0, sp, l0, w) => { ln++; const y = y0 + (ln > 1 ? J(1) * 40 : 0), d = max(0, d0 + (ln > 1 ? J(2) * 0.08 : 0)), len = l0 * (1 + J(3) * 0.5), u = U(t, d, d + sp); if (u <= 0 || u >= 1) return; const hx = mixn(-620, 640, o2(u)), tx = mixn(-620, 640, Math.pow(u, 2.1)), a = max(tx, hx - len), r = (k, e) => { const v = []; for (let i = 0; i <= 12; i++) v.push([mixn(a + (hx - a) * e, hx - (k < 1 ? w * 0.7 : 0), i / 12), y]); return ribbon(v, (z) => w * k * Math.pow(z, 0.75) * Math.sqrt(max(0, 1 - Math.pow(z, 9)))); }; B.push(r(1, 0)); M.push(r(0.72, 0.12)); W.push(r(0.36, 0.34)); };
    one(0, 0, 0.5, 820, 34); one(-74, 0.05, 0.42, 470, 15); one(66, 0.03, 0.46, 560, 17); one(-132, 0.11, 0.36, 300, 9); one(126, 0.09, 0.4, 340, 10); one(-32, 0.14, 0.38, 380, 9);
    if (B.length) cel(K, { body: B, base: K.c.c3, tones: [[K.c.c1, M], [K.c.c2, W]], glow: K.c.c1, gr: 18 });
    const u = U(t, 0.28, 0.58); if (u > 0 && u < 1) { const r = 150 * sin(Math.PI * Math.pow(u, 0.6)); cel(K, { body: [star4(600, 0, r, 0.3 * u, 0.15)], base: K.c.c1, tones: [[K.c.c2, [star4(600, 0, r * 0.62, 0.3 * u, 0.2)]]], miter: true }); }
  } };

  // Parıltı
  FX.el_twinkle = { dur: 0.9, pal: { line: "#7A4A00", c1: "#FFD83A", c2: "#FFFFFF", c3: "#FF9F1C" }, lw: 6, draw(K, t) {
    [[0, 0, 210, 0, 0.62], [185, -150, 104, 0.12, 0.5], [-170, 128, 84, 0.2, 0.48], [150, 150, 62, 0.28, 0.42], [-150, -142, 54, 0.32, 0.42]].forEach((s0, i) => {
      const j = (k) => (K.seed === 1 || !i ? 0 : hash(i, k, K.seed) - 0.5), s = [s0[0] + j(1) * 130, s0[1] + j(2) * 110, s0[2] * (1 + j(3) * 0.5), s0[3], s0[4]];
      const u = U(t, s[3], s[3] + s[4]); if (u <= 0 || u >= 1) return; const k = u < 0.35 ? back(u / 0.35) : 1 - i2((u - 0.35) / 0.65), r = s[2] * k, a = -0.35 * (1 - u); if (r < 2) return;
      cel(K, { body: [star4(s[0], s[1], r, a, 0.2), star4(s[0], s[1], r * 0.5, a + TAU / 8, 0.32)], base: K.c.c3, tones: [[K.c.c1, [star4(s[0] - r * 0.02, s[1] - r * 0.02, r * 0.9, a, 0.16), circ(s[0], s[1], r * 0.2)]], [K.c.c2, [star4(s[0], s[1], r * 0.6, a, 0.15), circ(s[0], s[1], r * 0.12)]]], miter: true, glow: K.c.c1, gr: 20, lw: s[2] > 100 ? 1 : 0.8 });
    });
    const u = U(t, 0.06, 0.55); if (u > 0 && u < 1) { const S = []; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.39, d = 110 + 170 * o3(u), r = 11 * (1 - u) + 1; S.push(circ(cos(a) * d, sin(a) * d, r)); } cel(K, { body: S, base: K.c.c1, lw: 0.6 }); }
  } };

  // Işık patlaması
  FX.el_burst = { dur: 0.7, pal: { line: "#7A2E00", c1: "#FFD02E", c2: "#FFFFFF", c3: "#FF8A1F" }, lw: 7, draw(K, t) {
    const B = [], M = [], n = 16, h = o5(U(t, 0, 0.34)), q = io(U(t, 0.12, 0.62));
    for (let i = 0; i < n; i++) { const a = i / n * TAU + (hash(i, 61, K.seed) - 0.5) * 0.16, l = (i % 2 ? 300 : 440) * (0.85 + 0.3 * hash(i, 62, K.seed)), b = l * h, s = mixn(70, l * 1.02, q), w = (i % 2 ? 13 : 24) * (1 - 0.55 * q); if (b - s < 5) continue; const v = [], c = cos(a), d = sin(a); for (let k = 0; k <= 8; k++) { const r = mixn(s, b, k / 8); v.push([c * r, d * r]); } const r = (m) => ribbon(v, (z) => w * m * Math.pow(sin(Math.PI * Math.pow(0.04 + z * 0.96, 0.62)), 0.85) + 0.2, true); B.push(r(1)); M.push(r(0.46)); }
    if (B.length) cel(K, { body: B, base: K.c.c1, tones: [[K.c.c2, M]], miter: true, glow: K.c.c1, gr: 20 });
    const u = U(t, 0, 0.3); if (u < 1) { const r = 190 * (u < 0.35 ? back(u / 0.35) : 1 - i2((u - 0.35) / 0.65)), v = (k) => poly(starN(0, 0, 12, r * k, r * k * 0.56, 0.13, (i) => 0.82 + 0.36 * hash(i, 63, K.seed))); if (r > 3) cel(K, { body: [v(1)], base: K.c.c3, tones: [[K.c.c1, [v(0.84)]], [K.c.c2, [v(0.56)]]], miter: true }); }
    const z = U(t, 0.08, 0.66); if (z > 0 && z < 1) { const S = []; for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * TAU, d = mixn(150, 400, o3(z)); S.push(circ(cos(a) * d, sin(a) * d, 13 * (1 - z))); } cel(K, { body: S, base: K.c.c2, lw: 0.7 }); }
  } };

  // Duman patlaması
  FX.el_smoke = { dur: 1, pal: SMK, lw: 7, draw(K, t) {
    const L = [], n = 14, R = 275 * o5(U(t, 0, 0.7)) + 45 * t, gr = o3(U(t, 0, 0.24)), h = U(t, 0.28, 0.98);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + (hash(i, 1, K.seed) - 0.5) * 0.3, q = i % 2 ? 1 : 0.78 + 0.2 * hash(i, 2, K.seed), r = (i % 2 ? 72 : 104) + 34 * hash(i, 3, K.seed); L.push([cos(a) * R * q, sin(a) * R * q * 0.86 - 24 * t, r * (0.4 + 0.6 * gr), clamp(h * 1.3 - 0.3 * hash(i, 4, K.seed), 0, 1), a + Math.PI]); }
    if (t < 0.46) L.push([0, 0, (R * 0.8 + 50) * gr, i2(U(t, 0.1, 0.44)) * 0.99, 0]);
    puffs(K, L);
    const S = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.3 * hash(i, 5, K.seed), d = (400 + 110 * hash(i, 6, K.seed)) * o5(U(t, 0, 0.8)), r = (13 + 15 * hash(i, 7, K.seed)) * (1 - i2(U(t, 0.2, 0.8))); if (r > 1 && t > 0.05) S.push(circ(cos(a) * d, sin(a) * d * 0.86, r)); }
    if (S.length) cel(K, { body: S, base: K.c.c1, lw: 0.8 });
  } };

  // Toz bulutu: yerden iki yana yuvarlanır
  FX.el_cloud = { dur: 1.1, pal: DST, lw: 7, draw(K, t) {
    const L = [], e = o5(U(t, 0, 0.9)), gr = o3(U(t, 0, 0.26)), h = U(t, 0.34, 1.06);
    for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 8; i++) { const q = (i + 0.4) / 8, x = s * (40 + 480 * Math.pow(q, 0.9)) * e, r = (118 - 62 * q + 24 * hash(i, 2 + s, K.seed)) * (0.35 + 0.65 * gr), y = 150 - r * (0.8 + 0.5 * hash(i, 8 + s, K.seed) * (1 - q)) - 34 * t; L.push([x, y, r, clamp(h * 1.35 - 0.35 * (1 - q), 0, 1), s > 0 ? 2.6 : 0.55]); }
    for (let i = -2; i <= 2; i++) L.push([i * 62 * e, 150 - 84 * gr - 20 * t, 84 * gr, clamp(h * 1.35, 0, 1), 1.5]);
    for (let i = 0; i < 3; i++) L.push([(i - 1) * 105 * e, 62 - 80 * gr * (i === 1 ? 1.1 : 0.6) - 40 * t, (i === 1 ? 104 : 84) * gr, clamp(h * 1.4, 0, 1), 1.5]);
    puffs(K, L);
    const S = []; for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, v = 300 + 330 * hash(i, 15, K.seed), x = s * v * o2(U(t, 0, 1)), y = 130 - (360 + 260 * hash(i, 16, K.seed)) * t + 560 * t * t, r = (7 + 11 * hash(i, 17, K.seed)) * (1 - i2(U(t, 0.3, 0.9))); if (r > 1 && y < 160) S.push(poly(starN(x, y, 5, r * 1.3, r, i + t * 5))); }
    if (S.length) cel(K, { body: S, base: K.c.c3, lw: 0.75 });
  } };

  // Buhar püfü: alttan yükselen kümeler
  const steam = (K, t, n, every, life, f) => { const L = []; for (let i = 0; i < n; i++) { const a = t - i * every; if (a <= 0 || a >= life) continue; const u = a / life, p = f(u, i, o3(u)); L.push([p[0], p[1], p[2] * (0.3 + 0.7 * o3(U(u, 0, 0.35))), i2(U(u, 0.42, 1)), p[3] === undefined ? 1.57 : p[3]]); } if (L.length) puffs(K, L); };
  FX.el_puff = { dur: 1.5, pal: { line: "#2F4A5E", c1: "#EAF5FB", c2: "#FFFFFF", c3: "#A9CBDD" }, lw: 7, draw(K, t) {
    steam(K, t, 24, 0.03, 0.84, (u, i, e) => { const s = hash(i, 1, K.seed) - 0.5, r = 44 + 48 * hash(i, 2, K.seed) + 34 * u; return [s * 400 * e + 40 * sin(u * 4 + i), 300 - 560 * e * (0.8 + 0.3 * hash(i, 3, K.seed)), r, hash(i, 4, K.seed) * TAU]; });
  } };
  // Kısa buhar: yana fışkırır
  FX.el_puff2 = { dur: 0.9, pal: { line: "#2F4A5E", c1: "#EAF5FB", c2: "#FFFFFF", c3: "#A9CBDD" }, lw: 7, draw(K, t) {
    steam(K, t, 18, 0.017, 0.58, (u, i, e) => { const s = hash(i, 1, K.seed) - 0.5, d = 720 * e * (0.7 + 0.35 * hash(i, 3, K.seed)); return [-340 + d, s * 0.5 * d - 40 * u * u, 30 + 52 * u + 32 * hash(i, 2, K.seed), Math.PI + s * 3]; });
    const u = U(t, 0, 0.26), S = []; if (u > 0 && u < 1) for (let i = 0; i < 5; i += 4) { const a = (i - 2) * 0.2, d0 = mixn(40, 560, i2(u)), d1 = mixn(40, 620, o3(u)), v = [[-380 + cos(a) * d0, sin(a) * d0], [-380 + cos(a) * d1, sin(a) * d1]]; if (d1 - d0 > 8) S.push(ribbon(v, (z) => 7 * (0.2 + z * 0.8), true)); } if (S.length) cel(K, { body: S, base: K.c.c2, lw: 0.6 });
  } };
  // Yumuşak buhar: kontursuz, yarı saydam kıvrımlar
  FX.el_puffsoft = { dur: 2, pal: { line: "#FFFFFF", c1: "#FFFFFF", c2: "#FFFFFF", c3: "#DCEBF2" }, lw: 0, cyc: true, draw(K, t) {
    const e = K.env(0.3, 0.45), D = K.D, g = K.g;
    for (let i = 0; i < 12; i++) { const u = (t / D + i / 12) % 1, x = (hash(i, 1, K.seed) - 0.5) * 210 + 60 * sin(u * 5 + i * 2), y = 280 - 560 * u, r = 62 + 120 * u, a = 0.2 * sin(Math.PI * u) * e, G = g.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, rgba(K.c.c1, a)); G.addColorStop(0.55, rgba(K.c.c1, a * 0.6)); G.addColorStop(1, rgba(K.c.c1, 0)); g.fillStyle = G; g.fillRect(x - r, y - r, r * 2, r * 2); }
    [[-118, 250, 20, 0], [6, 330, 27, 0.36], [124, 235, 18, 0.7]].forEach((s, k) => { const v = [], ph = TAU * (s[3] - t / D), hh = s[1] * 2 * e; for (let i = 0; i <= 30; i++) { const z = i / 30; v.push([s[0] + (18 + 62 * z) * sin(ph + z * 6.2) * (k === 1 ? 1 : 0.8), 290 - z * hh]); } const w = (m) => ribbon(v, (z) => s[2] * m * Math.pow(sin(Math.PI * clamp(0.03 + z * 0.97, 0, 1)), 0.8) * (0.72 + 0.28 * sin(z * 9 + ph * 2)) * e + 0.1);
      cel(K, { body: [w(1)], base: K.c.c3, tones: [[K.c.c1, [w(0.72)]]], a: 0.82, lw: 0 }); });
  } };

  // Su sıçraması: taç, fışkıran kollar, damlalar, halka
  FX.el_splash = { dur: 1.5, pal: { line: "#0B3A73", c1: "#3FB4FF", c2: "#E8FAFF", c3: "#1F7FE0" }, lw: 7, draw(K, t) {
    const G = 1750, y0 = 230, B = [], M = [], W = [], c = K.c, end = 0.2;
    const r1 = U(t, 0.05, 1.1); if (r1 > 0 && r1 < 1) { const a = 560 * o3(r1), w = 26 * (1 - r1), R = (k) => { const p = new Path2D(); p.ellipse(0, y0 + 8, a, a * 0.2, 0, 0, TAU); p.ellipse(0, y0 + 8, max(1, a - w * 3 * k), max(0.5, (a - w * 3 * k) * 0.2), 0, 0, TAU, true); return p; }; if (w > 2) cel(K, { body: [R(1)], base: c.c1, tones: [[c.c2, [R(0.4)]]], lw: 0.7 }); }
    const pa = 250 * o3(U(t, 0, 0.3)), pk = 1 - i2(U(t, 0.55, 1.35)); if (pk > 0.02) { const a = (pa + 60 * t) * pk; B.push(elli(0, y0, a, a * 0.24)); M.push(elli(-a * 0.05, y0 - a * 0.03, a * 0.86, a * 0.17)); W.push(elli(-a * 0.3, y0 - a * 0.07, a * 0.3, a * 0.045)); }
    if (t < 0.5) { const k = sin(Math.PI * Math.pow(t / 0.5, 0.7)), wd = 150 + 330 * t, sh = (m, hh) => { const v = []; for (let i = 0; i <= 14; i++) { const z = i / 7 - 1; v.push([z * wd * (1.15 - 0.15 * z * z) * m, y0 - (i % 2 ? 0.72 : 1) * (190 - 70 * z * z) * k * hh]); } for (let i = 8; i >= 0; i--) { const z = i / 4 - 1; v.push([z * wd * 0.8 * m, y0 + 34 * (1 - z * z) * m]); } return soft(v); }; B.push(sh(1, 1)); M.push(sh(0.93, 0.84)); W.push(ribbon([[-wd * 0.55, y0 - 62 * k], [-wd * 0.28, y0 - 92 * k], [0, y0 - 100 * k]], (z) => 7 * k * sin(Math.PI * z))); }
    for (let i = 0; i < 11; i++) { const q = (i - 5) / 5, vx = q * 430 + (hash(i, 1, K.seed) - 0.5) * 90, vy = -(1130 - 420 * abs(q)) * (0.84 + 0.3 * hash(i, 2, K.seed)), w = 30 - 9 * abs(q) + 9 * hash(i, 3, K.seed), v = [], e0 = max(0, t - end); let last = null;
      for (let k = 0; k <= 14; k++) { const a = mixn(e0, t, k / 14), x = q * 120 + vx * a, y = y0 + vy * a + G * a * a / 2; if (y <= y0 + 4) v.push([x, y]); last = [x, y]; } if (v.length < 3) continue;
      const s = 1 - 0.55 * U(t, 0.35, 1.2), hd = v[v.length - 1], rr = w * 0.92 * s, sh = (m) => ribbon(v, (z) => w * m * s * (t < end ? mixn(1.25, 0.5, z) : 0.12 + 0.55 * Math.pow(z, 1.3)));
      B.push(sh(1)); M.push(sh(0.66)); if (last[1] <= y0) { B.push(circ(hd[0], hd[1], rr)); M.push(circ(hd[0] - rr * 0.12, hd[1] - rr * 0.14, rr * 0.76)); W.push(circ(hd[0] - rr * 0.32, hd[1] - rr * 0.34, rr * 0.27)); } if (t > end) W.push(ribbon(v.map((p) => [p[0] - w * 0.26 * s, p[1]]), (z) => w * 0.13 * s * sin(Math.PI * z))); }
    for (let i = 0; i < 18; i++) { const a = t - 0.03, q = hash(i, 11, K.seed) * 2 - 1, x = q * 520 * a + q * 90, y = y0 - (760 + 620 * hash(i, 12, K.seed)) * a + G * a * a / 2, r = (8 + 15 * hash(i, 13, K.seed)) * (1 - 0.4 * U(t, 0.5, 1.3)); if (a <= 0 || y > y0) continue; B.push(circ(x, y, r)); M.push(circ(x - r * 0.1, y - r * 0.12, r * 0.74)); W.push(circ(x - r * 0.3, y - r * 0.32, r * 0.28)); }
    if (B.length) cel(K, { body: B, base: c.c3, tones: [[c.c1, M], [c.c2, W]] });
  } };

  // Baş dönmesi: başın çevresinde dönen yıldızlar (kesintisiz döngü)
  FX.el_dizzy = { dur: 3, pal: { line: "#7A4A00", c1: "#FFD02E", c2: "#FFF6C2", c3: "#FF9F1C" }, lw: 7, cyc: true, draw(K, t) {
    const e = K.env(0.3, 0.3), n = 5, L = [], rx = 350, ry = 96, tl = -0.1; if (e <= 0.01) return;
    const at = (a) => { const x = cos(a) * rx, y = sin(a) * ry; return [x * cos(tl) - y * sin(tl), x * sin(tl) + y * cos(tl)]; };
    for (let i = 0; i < n; i++) { const a = TAU * (t / K.D * 2 + i / n + (K.seed === 1 ? 0 : hash(1, 2, K.seed) / n)); L.push([a, sin(a), i]); }
    L.sort((a, b) => a[1] - b[1]);
    L.forEach((s) => { const a = s[0], z = 0.78 + 0.26 * s[1], p = at(a), bob = 10 * sin(TAU * t / K.D * 4 + s[2] * 2), r = 70 * z * back(e), v = []; for (let k = 0; k <= 14; k++) { const q = at(a - 0.78 * (1 - k / 14) * e - 0.12); v.push([q[0], q[1] + bob * k / 14]); }
      cel(K, { body: [ribbon(v, (u) => 15 * z * u * e + 0.2)], base: K.c.c2, lw: 0.6, a: 0.92 });
      const rot = -Math.PI / 2 + 0.35 * sin(TAU * t / K.D * 3 + s[2]), S = (k, dx, dy) => soft5(p[0] + r * dx, p[1] + bob + r * dy, r * k, rot);
      cel(K, { body: [S(1, 0, 0)], base: K.c.c3, tones: [[K.c.c1, [S(0.9, -0.06, -0.08)]], [K.c.c2, [elli(p[0] - r * 0.2, p[1] + bob - r * 0.24, r * 0.17, r * 0.12)]]], lw: 0.9 }); });
  } };
  // Köşeleri yumuşak beş köşeli yıldız
  function soft5(x, y, r, rot) { const v = starN(x, y, 5, r, r * 0.5, rot), p = new Path2D(), n = v.length, k = 0.2, at = (a, b, u) => [mixn(a[0], b[0], u), mixn(a[1], b[1], u)]; for (let i = 0; i < n; i += 2) { const a = v[(i + n - 1) % n], b = v[i], c = v[(i + 1) % n], q = at(b, a, k), z = at(b, c, k); if (i) p.lineTo(q[0], q[1]); else p.moveTo(q[0], q[1]); p.quadraticCurveTo(b[0], b[1], z[0], z[1]); p.lineTo(c[0], c[1]); } p.closePath(); return p; }

  // ---------------- Tanım ----------------
  const num = (c, k, d, a, b) => { const v = Number(c[k]); return c[k] === undefined || c[k] === "" || isNaN(v) ? d : clamp(v, a, b); };
  const SZ = { s: 0.6, m: 1, l: 1.45 };
  (root.PRV_R = root.PRV_R || {}).el = function (id, P) {
    const E = FX[id]; if (!E) return null; P = P || {}; const x = P.cx || {};
    const c = {}; ["line", "c1", "c2", "c3"].forEach((k) => { c[k] = hex6(x[k]) || E.pal[k]; });
    const ae = !!P.ae, rep = Math.round(num(x, "rep", P.loop && !ae ? 3 : 1, 1, 20)), open = !!(E.cyc && P.loop && ae) /* After Effects döngüsü: klip uçsuz, host tekrar ettirir */, one = E.dur, dur = one * rep, seed = Math.round(num(x, "seed", 1, 1, 99)), size = (E.full ? 1 : SZ[P.size] || 1) * num(x, "size", 100, 10, 400) / 100;
    const lw = num(x, "lw", E.lw, 0, 40), glow = num(x, "glow", 100, 0, 300) / 100, rot = num(x, "rot", 0, -360, 360) * Math.PI / 180, step = num(x, "step", 24, 0, 60), flip = (x.flip === undefined ? !!P.flip : !!x.flip) ? -1 : 1, flash = x.flash === undefined ? true : !!x.flash;
    return { dur, one, size, loop: open, full: !!E.full, draw(g, t, o) {
      const q = step > 0 ? Math.floor(t * step + 1e-4) / step : t; const D = one, tt = E.cyc ? q : q % one;
      if (q >= dur) return;
      const s = o.H / 1080 * (E.full ? 1 : min(1, o.W / o.H * 0.66)) * size, C = cos(rot), S = sin(rot);
      const M = [s * C * flip, s * S * flip, -s * S, s * C, o.W / 2, o.H / 2];
      // env: çevrimli efektlerde başta açılma, sonda kapanma (döngü klibinde yok)
      const K = { g, W: o.W, H: o.H, M, s, c, lw: E.lw ? lw : 0, glow, seed, D, F: Math.floor(tt * 12 + 1e-4), X: o.W / 2 / s, Y: o.H / 2 / s, flash, cycOn: open, env: (a, b) => (open ? 1 : min(back(U(q, 0, a)), io(1 - U(q, dur - b, dur - 0.5 / 24)))) };
      g.save(); g.setTransform.apply(g, M); E.draw(K, tt); g.restore();
    } };
  };

  // ---------------- Özelleştir alanları ----------------
  const N = { fire: ["Alev rengi", "Flame color", "Parlak renk", "Bright color"], el: ["Ana renk", "Main color", "Çekirdek rengi", "Core color"], sm: ["Duman rengi", "Smoke color", "Işık rengi", "Highlight color"] };
  (root.PRV_PARAMS = root.PRV_PARAMS || {}).el = function (id, P) {
    const E = FX[id]; if (!E) return null; P = P || {};
    const C = { g: "Renkler", ge: "Colors" }, S = { g: "Çizim", ge: "Drawing" }, G = { g: "Genel", ge: "General" }, n = /fire/.test(id) ? N.fire : /smoke|cloud|puff/.test(id) ? N.sm : N.el, F = (o, g) => Object.assign(o, g), soft2 = id === "el_puffsoft", flat2 = /strike|ring|burst/.test(id), out = [];
    out.push(F({ k: "c1", t: "color", tr: n[0], en: n[1], def: E.pal.c1 }, C)); if (!soft2) out.push(F({ k: "c2", t: "color", tr: n[2], en: n[3], def: E.pal.c2 }, C));
    if (!flat2 || id === "el_burst") out.push(F({ k: "c3", t: "color", tr: "Gölge rengi", en: "Shadow color", def: E.pal.c3 }, C));
    if (!soft2) out.push(F({ k: "line", t: "color", tr: "Kontur rengi", en: "Outline color", def: E.pal.line }, C), F({ k: "lw", t: "num", tr: "Kontur kalınlığı", en: "Outline width", def: E.lw, min: 0, max: 24, step: 1, unit: "px" }, S));
    if (/strike|ring|slash|streak|twinkle|burst/.test(id)) out.push(F({ k: "glow", t: "num", tr: "Parlama", en: "Glow", def: 100, min: 0, max: 300, step: 10, unit: "%" }, S));
    if (id === "el_strike") out.push(F({ k: "flash", t: "bool", tr: "Ekran parlaması", en: "Screen flash", def: true }, S));
    out.push(F({ k: "seed", t: "num", tr: "Çeşit", en: "Variation", def: 1, min: 1, max: 99, step: 1 }, S), F({ k: "step", t: "select", tr: "Kare hissi", en: "Frame feel", def: "24", opts: [["24", P.lang === "en" ? "Standard (24)" : "Standart (24)"], ["12", P.lang === "en" ? "Hand-drawn (12)" : "El çizimi (12)"], ["0", P.lang === "en" ? "Smooth" : "Akıcı"]] }, S));
    if (!E.full) out.push(F({ k: "size", t: "num", tr: "Boyut", en: "Size", def: 100, min: 20, max: 400, step: 5, unit: "%" }, G), F({ k: "rot", t: "num", tr: "Döndürme", en: "Rotation", def: 0, min: -180, max: 180, step: 5, unit: "°" }, G));
    out.push(F({ k: "rep", t: "num", tr: "Tekrar", en: "Repeat", def: P.loop && !P.ae ? 3 : 1, min: 1, max: 20, step: 1, unit: "×" }, G), F({ k: "spd", t: "num", tr: "Hız", en: "Speed", def: 100, min: 25, max: 400, step: 5, unit: "%" }, G), F({ k: "op", t: "num", tr: "Opaklık", en: "Opacity", def: 100, min: 0, max: 100, step: 1, unit: "%" }, G));
    return out;
  };

  // ---------------- Kart önizlemesi: duran poster karesi, .play iken oynar ----------------
  const POST = { el_fireball: 0.34, el_fireframe: 1, el_strike: 0.24, el_ring: 0.5, el_slash: 0.17, el_streak: 0.22, el_twinkle: 0.36, el_burst: 0.15, el_smoke: 0.4, el_cloud: 0.34, el_puff: 0.62, el_puff2: 0.34, el_puffsoft: 1, el_splash: 0.42, el_dizzy: 1 };
  const DEF = {}, t0 = new WeakMap(), pvDef = (id) => DEF[id] || (DEF[id] = root.PRV_R.el(id, FX[id] && FX[id].full ? {} : { cx: { size: /fireball|smoke|burst|splash/.test(id) ? 120 : 140 } }));
  function paint(cv, t) { const d = pvDef(cv.dataset.el); if (!d) return; const g = cv.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); d.draw(g, t, { W: cv.width, H: cv.height, dur: d.dur }); }
  const pvHTML = (id) => `<div class="pv elp${FX[id] && FX[id].full ? " full" : ""}${id === "el_puffsoft" ? " dk" : ""}"><canvas data-el="${id}" width="320" height="180"></canvas></div>`;
  const art = () => ["el_fireball", "el_smoke", "el_splash"].map((id, i) => `<canvas data-el="${id}" data-auto="1" width="240" height="200" style="--i:${i}"></canvas>`).join("");
  if (typeof document !== "undefined" && typeof MutationObserver !== "undefined" && typeof requestAnimationFrame !== "undefined") {
    const calm = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches; let want = false;
    const posters = () => { want = false; document.querySelectorAll("canvas[data-el]:not([data-on])").forEach((cv) => { cv.setAttribute("data-on", "1"); paint(cv, POST[cv.dataset.el] || 0.3); }); };
    new MutationObserver((ms) => { for (const m of ms) { if (m.type === "attributes") { if (m.target.classList && m.target.classList.contains("elp")) t0.delete(m.target); } else if (!want && m.addedNodes.length) { want = true; requestAnimationFrame(posters); } } }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
    const live = new Set();
    const tick = () => {
      requestAnimationFrame(tick); if (calm || document.hidden || (root.FluxPerf && root.FluxPerf.idle)) return;
      const now = performance.now(), on = document.querySelectorAll(".pv.elp.play canvas[data-el], canvas[data-auto]");
      live.forEach((cv) => { if (!cv.isConnected) live.delete(cv); else if (!cv.dataset.auto && !cv.parentNode.classList.contains("play")) { live.delete(cv); paint(cv, POST[cv.dataset.el] || 0.3); } });
      on.forEach((cv) => { const k = cv.dataset.auto ? cv : cv.parentNode, d = pvDef(cv.dataset.el); if (!d || !cv.offsetParent) return; if (!t0.has(k)) { t0.set(k, now); cv._f = -1; } live.add(cv); const t = ((now - t0.get(k)) / 1000) % (d.dur + (cv.dataset.auto ? 0.7 : 0.35)), f = Math.floor(t * 24); if (cv._f === f) return; cv._f = f; paint(cv, f / 24); });
    };
    requestAnimationFrame(tick);
  }

  // ---------------- Panel -> After Effects ----------------
  async function run(id, P, onProgress) {
    const H = root.FluxHost, C = root.PRCLIP, bad = (r) => (/^ERR\|/.test(r) ? r : "ERR|EX|" + r);
    if (!H || !H.cep) return "ERR|NOHOST|"; if (!C || !C.supports("el", id, P)) return "ERR|CLIP_NODE|";
    const r0 = String(await H.evalScript("Moraj.info()") || ""); if (!/^OK\|/.test(r0)) return bad(r0);
    let I; try { I = JSON.parse(r0.slice(3)); } catch (e) { return bad(r0); }
    const W = max(16, Math.round(+I.w || 1920)), Hh = max(16, Math.round(+I.h || 1080)), fps = +I.fps || 30;
    const r = await C.render("el", id, P, { W, H: Hh, fps, dir: I.cdir || I.dir, fmt: "mov" }, onProgress); if (!r || r.err) return (r && r.err) || "ERR|CLIP_RENDER|";
    return String(await H.evalScript(`Moraj.run(${JSON.stringify({ cat: "el", id, file: r.path, seqImg: !!r.seqImg, dur: r.dur, fps, full: !!P.full, loop: !!P.loop, name: P.name })})`) || "ERR|EX|");
  }
  root.FluxEl = { FX, IDS: Object.keys(FX), pvHTML, art, paint, run };
})(typeof window !== "undefined" ? window : globalThis);
