/* FLUX v6.2: Karosel önizlemesi (kart, büyük önizleme, Özelleştir) ve varsayılanları.
 * Geometri jsx/carousel.jsx ifadeleriyle aynıdır (tests/carousel ikisini karşılaştırır); birim: kartın kendi pikseli.
 * After Effects'in varsayılan kamerası gibi: uzaklık = genişlik * 50 / 36.
 * Chromium 74 sınırı: ?. ve ?? yok. */
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  const { sin, cos, tan, abs, min, max, floor, ceil, pow, exp, PI, round } = Math;
  const FMT = { port: [1080, 1920], land: [1920, 1080], four: [1080, 1350], sq: [1080, 1080] };
  const FIT = { cr_ring: [.62, .6], cr_strip: [.78, .74], cr_vert: [.8, .62], cr_cover: [.62, .7], cr_stack: [.74, .7], cr_fan: [.6, .62], cr_full: [1, 1], cr_wall: [.62, .3] };
  const DEF = { fmt: "four", cnt: 6, size: 100, gap: 6, rad: 5, bw: 0, bc: "#FFFFFF", sh: 40, ease: "soft", hold: 1.4, tr: .9, spd: 100, delay: 0, intro: .9, out: 0, dir: "rtl", dim: 35, tilt: 0, ang: 0, bg: "none" };
  const PER = { cr_ring: { tilt: 6, dim: 45 }, cr_stack: { ease: "soft", sh: 50, dim: 45 }, cr_full: { sh: 60, hold: 1.8, tr: 1.1, rad: 6 }, cr_wall: { ang: -8, dim: 0, rad: 6, hold: 1.6, tr: 1, sh: 25 }, cr_cover: { gap: 2, dim: 50 }, cr_fan: { gap: 0 } };
  // Araç çubuğundaki seçimler + öğenin kendi varsayılanları
  function base(id, o) {
    o = o || {}; const D = Object.assign({}, DEF, PER[id] || {});
    if (FMT[o.fmt]) D.fmt = o.fmt; if (o.bg === "blur" && id !== "cr_full" && id !== "cr_wall") D.bg = "blur"; D.spd = { slow: 70, fast: 150 }[o.pace] || 100; return D;
  }
  const spec = (id, P) => Object.assign(base(id, {}), (P && P.car) || {}, (P && P.cx) || {});

  // ---------------- Geometri ----------------
  function layout(id, S, W, H, m) {
    const f = id === "cr_full" ? [W, H] : FMT[S.fmt] || FMT.four, cw = f[0], ch = f[1], q = FIT[id];
    const F = (id === "cr_full" ? 1 : min(W * q[0] / cw, H * q[1] / ch)) * max(.05, S.size / 100), F1 = id === "cr_full" ? 1 : F, G = S.gap / 100 * min(cw, ch), L = { id, S, W, H, cw, ch, F, G, m };
    let need = 8;
    if (id === "cr_strip") need = 2 * ceil((W / (2 * F1) + cw / 2) / max(cw * .2, cw * .84 + G)) + 2;
    else if (id === "cr_vert") need = 2 * ceil((H / (2 * F1) + ch / 2) / max(ch * .2, ch * .84 + G)) + 2;
    else if (id === "cr_stack") need = 5; else if (id === "cr_full") need = 3;
    else if (id === "cr_wall") { L.rows = min(7, max(3, ceil(H * 1.18 / ((ch + G) * F1)))); L.per = min(16, max(4, ceil(W * 1.3 / ((cw + G) * F1)) + 2)); need = 1; }
    L.n = m * max(1, ceil(min(need, 24) / m)); return L;
  }
  const EZ = { soft: 1, spring: 2, sharp: 3, flow: 4 };
  function prog(id, S, time) {
    const h = max(0, S.hold), T = max(.05, S.tr), A = max(0, S.intro), t = max(0, time - S.delay - A * .6) * max(0, S.spd) / 100;
    let k = floor(t / (h + T)), m = id === "cr_wall" ? 4 : EZ[S.ease] || 1, f = min(1, max(0, (t - k * (h + T) - h) / T)), e = f;
    if (m >= 4) { k = 0; e = t / (h + T); } else if (f <= 0) e = 0; else if (f >= 1) e = 1;
    else if (m === 2) { const g = (x) => 1 - exp(-7 * x) * (cos(8 * x) + .875 * sin(8 * x)); e = g(f) / g(1); }
    else if (m === 3) e = f < .5 ? pow(2, 20 * f - 10) / 2 : (2 - pow(2, 10 - 20 * f)) / 2;
    else e = f < .5 ? 4 * f * f * f : 1 - pow(2 - 2 * f, 3) / 2;
    if (id === "cr_full" || id === "cr_wall") return k + e;
    const u = A > 0 ? min(1, max(0, (time - S.delay) / (A * 1.4))) : 1; return k + e - pow(1 - u, 3);
  }
  // Tek kart: { x, y, z, ry, rz, s, op (0-1), dim (0-1), M }
  function pose(L, o, p, time, dur) {
    const { id, S, cw: W, ch: H, G, F, n } = L, R = S.dir === "ltr" ? -1 : 1, i = o.i; let d;
    if (id === "cr_wall") { d = i - p * (o.r % 2 ? -1 : 1) * R + (o.r % 2 ? .5 : 0) + L.per / 2; d = d - L.per * floor(d / L.per) - L.per / 2; }
    else if (id === "cr_stack") { d = i - p + 1; d = d - n * floor(d / n) - 1; }
    else { d = i - p + n / 2; d = d - n * floor(d / n) - n / 2; }
    const a = abs(d), g = d < 0 ? -1 : 1, one = min(1, a), rest = max(0, a - 1), A = max(0, S.intro), Z = max(0, S.out);
    const u = A > 0 ? min(1, max(0, (time - S.delay - min(4, a) * .07) / A)) : time >= S.delay ? 1 : 0; let E = 1 - pow(1 - u, 3);
    const v = Z > 0 ? min(1, max(0, (dur - time - min(4, a) * .05) / Z)) : 1; E = min(E, 1 - pow(1 - v, 3));
    let x = 0, y = 0, z = 0, ry = 0, rz = 0, s = 1, op = 1, dim = one, M = 1;
    if (id === "cr_ring") { const b = d * PI * 2 / n, Q = (W + G) / (2 * tan(PI / n)); x = sin(b) * Q * R; z = (1 - cos(b)) * Q; let e = d * 360 / n; if (abs(e) > 90) e += 180; ry = -e * R; dim = (1 - cos(b)) / 2; }
    else if (id === "cr_strip") { x = g * R * (one * (W * .92 + G) + rest * (W * .84 + G)); s = 1 - .16 * one; }
    else if (id === "cr_vert") { y = g * R * (one * (H * .92 + G) + rest * (H * .84 + G)); s = 1 - .16 * one; }
    else if (id === "cr_cover") { x = g * R * (one * W * .6 + rest * W * .3 + a * G); z = one * W * .45 + rest * W * .12; ry = g * one * 52 * R; op = min(1, max(0, 3.4 - a)); dim = one * .8; }
    else if (id === "cr_stack") {
      if (d < 0) { x = -R * a * (L.W / (2 * F) + W * .8); y = a * H * .05; z = -a * W * .05; rz = -R * a * 14; dim = 0; } else { y = -d * (H * .07 + G * .3); z = d * W * .18; op = min(1, max(0, 3.6 - d)); dim = min(1, d / 3); }
    } else if (id === "cr_fan") { const b = d * 13 * PI / 180, Q = max(H * 1.6, W * 2.6) + G * 2; x = sin(b) * Q * R; y = (1 - cos(b)) * Q; z = a * W * .06; rz = d * 13 * R; s = 1 - .1 * one; op = min(1, max(0, 3.4 - a)); }
    else if (id === "cr_full") { const fr = p - floor(p); M = 4 * fr * (1 - fr); x = d * R * (W * (1 - .12 * M) + G * M); s = 1 - .12 * M; dim = one * M; }
    else { x = d * (W + G); dim = 0; }
    if (id === "cr_wall") y = (o.r - (L.rows - 1) / 2) * (H + G) + (1 - E) * L.H * .4 / F; else if (id !== "cr_full") y += (1 - E) * L.H * .75 / F;
    return { d, x, y, z: z + a * .5, ry, rz, s, op: op * min(1, E * (id === "cr_full" ? 1 : 2.5)), dim, M };
  }

  // ---------------- Örnek görseller (etkinlik kareleri, telifsiz çizim) ----------------
  const PAL = [["#C8EE6B", "#2E6B45", "#0F2A1E"], ["#FFC08A", "#C9484F", "#3A1030"], ["#A9D4FF", "#3E62C9", "#101C46"], ["#FFE2A0", "#D98434", "#4A2410"], ["#D8C8FF", "#7A55CF", "#22123F"], ["#A8F0DE", "#1F8C8C", "#06262E"]];
  const IMG = {};
  const rnd = (i) => { const v = sin(i * 127.1 + 11.7) * 43758.5453; return v - floor(v); };
  function pic(i, ar) {
    const k = i % 6 + "_" + round(ar * 100); if (IMG[k]) return IMG[k];
    const c = document.createElement("canvas"), w = c.width = ar >= 1 ? 360 : round(360 * ar), h = c.height = ar >= 1 ? round(360 / ar) : 360, g = c.getContext("2d"), P = PAL[i % 6], m = min(w, h), G = g.createLinearGradient(0, 0, w * .3, h);
    const disc = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const people = (y, s, f, n) => { for (let q = 0; q < n; q++) { const x = (q + .5 + (rnd(q + i * 9) - .5) * .5) / n * w, r = s * (.85 + rnd(q * 3 + i) * .3), yy = y + rnd(q + 40) * s * .5; disc(x, yy, r * .5, f); g.beginPath(); g.ellipse(x, yy + r * 1.65, r * .95, r * 1.2, 0, 0, 7); g.fill(); g.fillRect(x - r * .95, yy + r * 1.6, r * 1.9, h); } };
    G.addColorStop(0, P[0]); G.addColorStop(.5, P[1]); G.addColorStop(1, P[2]); g.fillStyle = G; g.fillRect(0, 0, w, h);
    const t = i % 6;
    if (t === 0 || t === 2) { // sahne: ışık huzmeleri, perde, kalabalık
      g.globalCompositeOperation = "lighter"; for (let q = 0; q < 5; q++) { const x = w * (.1 + q * .2); g.fillStyle = "rgba(255,255,255,.13)"; g.beginPath(); g.moveTo(x - 3, 0); g.lineTo(x + 3, 0); g.lineTo(x + w * (.28 - q * .1) + m * .13, h * .72); g.lineTo(x + w * (.28 - q * .1) - m * .13, h * .72); g.fill(); } g.globalCompositeOperation = "source-over";
      g.fillStyle = "rgba(255,255,255,.88)"; g.fillRect(w * .28, h * .3, w * .44, h * .2); g.fillStyle = P[1]; g.fillRect(w * .33, h * .35, w * .2, h * .028); g.fillRect(w * .33, h * .405, w * .3, h * .02); g.fillStyle = P[2]; g.fillRect(0, h * .63, w, h * .03); people(h * .72, m * .1, P[2], 6);
    } else if (t === 1 || t === 4) { // gün batımı ve ekip
      disc(w * .68, h * .3, m * .17, "rgba(255,255,255,.85)"); g.fillStyle = P[1]; g.globalAlpha = .7; g.beginPath(); g.moveTo(0, h * .62); g.lineTo(w * .3, h * .42); g.lineTo(w * .55, h * .6); g.lineTo(w * .8, h * .46); g.lineTo(w, h * .6); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.globalAlpha = 1; people(h * .56, m * .17, P[2], 3);
    } else { // kutlama: konfeti, ip ışıklar
      g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, h * .12); g.quadraticCurveTo(w / 2, h * .3, w, h * .1); g.stroke(); for (let q = 1; q < 9; q++) { const u = q / 9; disc(u * w, (1 - u) * (1 - u) * h * .12 + 2 * u * (1 - u) * h * .3 + u * u * h * .1 + 5, m * .022, "#FFF7D0"); }
      for (let q = 0; q < 46; q++) { g.fillStyle = [P[0], "#fff", "#ACDB3C", "#FF7D6B"][q % 4]; g.save(); g.translate(rnd(q) * w, h * .2 + rnd(q + 90) * h * .5); g.rotate(q); g.fillRect(-3, -5, 6, 10); g.restore(); } people(h * .66, m * .13, P[2], 4);
    }
    return (IMG[k] = c);
  }

  // ---------------- Çizim ----------------
  function rr(g, x, y, w, h, r) { r = max(0, min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  let SC = null; // kartın düz hâli (köşe, çerçeve, karartma)
  function face(L, i, q, kw, kh) {
    const S = L.S; if (!SC) SC = document.createElement("canvas"); if (SC.width !== kw || SC.height !== kh) { SC.width = kw; SC.height = kh; }
    const g = SC.getContext("2d"), k = L.id === "cr_full" ? min(1, q.M * 3) : 1, im = pic(i, L.cw / L.ch); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, kw, kh);
    const bw = S.bw * kw / L.cw * k; g.save(); rr(g, 0, 0, kw, kh, min(kw, kh) * min(50, S.rad) / 100 * k); g.clip(); g.drawImage(im, 0, 0, kw, kh); if (bw > 0) { g.strokeStyle = S.bc; g.lineWidth = bw * 2; g.stroke(); }
    const dm = min(1, max(0, S.dim / 100 * q.dim)); if (dm > .004) { g.fillStyle = "rgba(0,0,0," + dm + ")"; g.fillRect(0, 0, kw, kh); } g.restore(); return SC;
  }
  function draw(g, id, S, t, o, m) {
    const W = o.W, H = o.H, U = 1080 / min(W, H), VW = W * U, VH = H * U, L = layout(id, S, VW, VH, m), D = VW * 50 / 36, p = prog(id, S, t), list = [], dur = o.dur || 8, tx = S.tilt * PI / 180, az = S.ang * PI / 180, ct = cos(tx), st = sin(tx), ca = cos(az), sa = sin(az), oy = id === "cr_stack" ? VH * .04 : 0;
    const F = L.F;
    // kart noktası -> ekran (Sahne: ölçek, X eğimi, Z açısı; sonra kamera)
    const proj = (q, lx, ly) => {
      const rz = q.rz * PI / 180, ry = q.ry * PI / 180; let x = lx * q.s, y = ly * q.s, X = x * cos(rz) - y * sin(rz), Y = x * sin(rz) + y * cos(rz), Z = -X * sin(ry); X = X * cos(ry);
      X = (X + q.x) * F; Y = (Y + q.y) * F; Z = (Z + q.z) * F; const x1 = X * ca - Y * sa, y1 = X * sa + Y * ca, y2 = y1 * ct - Z * st, z2 = y1 * st + Z * ct, k = D / max(D * .05, D + z2); return [(VW / 2 + x1 * k) / U, (VH / 2 + oy + y2 * k) / U, k / U, z2];
    };
    if (S.bg === "blur" && id !== "cr_full") for (let i = 0; i < m; i++) { let d = i - p + m / 2; d = abs(d - m * floor(d / m) - m / 2); const al = (m < 2 ? 1 : min(1, max(0, (1 - d) * 2))) * min(1, max(0, (t - S.delay) / .6)); if (al > 0) { const im = blurred(i, L.cw / L.ch), s = max(W / im.width, H / im.height) * 1.18; g.globalAlpha = al; g.drawImage(im, (W - im.width * s) / 2, (H - im.height * s) / 2, im.width * s, im.height * s); } } g.globalAlpha = 1;
    if (id === "cr_wall") for (let r = 0; r < L.rows; r++) for (let i = 0; i < L.per; i++) list.push({ i, r, im: (i + r * max(1, round(m / L.rows + .5))) % m });
    else for (let i = 0; i < L.n; i++) list.push({ i, r: 0, im: i % m });
    list.forEach((c) => { c.q = pose(L, c, p, t, dur); c.c = proj(c.q, 0, 0); }); list.sort((a, b) => b.c[3] - a.c[3]);
    list.forEach((c) => {
      const q = c.q; if (q.op <= .003) return; const hw = L.cw / 2, hh = L.ch / 2, A = proj(q, -hw, -hh), B = proj(q, hw, -hh), C = proj(q, hw, hh), E = proj(q, -hw, hh), xs = [A[0], B[0], C[0], E[0]], ys = [A[1], B[1], C[1], E[1]];
      if (max.apply(0, xs) < 0 || min.apply(0, xs) > W || max.apply(0, ys) < 0 || min.apply(0, ys) > H) return;
      const kw = max(8, min(1400, round(L.cw * F * c.c[2] * 1.05))), kh = max(8, round(kw * L.ch / L.cw)), im = face(L, c.im, q, kw, kh); g.save(); g.globalAlpha = q.op;
      const sh = S.sh / 100 * (id === "cr_full" ? min(1, q.M * 3) : 1), r = min(L.cw, L.ch) * F * c.c[2];
      if (sh > 0) { // yumuşak gölge: kartın biçiminde
        g.save(); g.shadowColor = "rgba(0,0,0," + sh + ")"; g.shadowBlur = r * .13; const far = W * 4; g.shadowOffsetX = far; g.shadowOffsetY = r * .025; g.fillStyle = "#000"; g.beginPath(); const nx = (P, Q, u) => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u], e = .03;
        [nx(A, B, e), nx(A, B, 1 - e), nx(B, C, e), nx(B, C, 1 - e), nx(C, E, e), nx(C, E, 1 - e), nx(E, A, e), nx(E, A, 1 - e)].forEach((P, z) => (z ? g.lineTo(P[0] - far, P[1]) : g.moveTo(P[0] - far, P[1]))); g.fill(); g.restore();
      }
      if (abs(q.ry) < .2 && abs(S.tilt) < .2) { g.setTransform((B[0] - A[0]) / kw, (B[1] - A[1]) / kw, (E[0] - A[0]) / kh, (E[1] - A[1]) / kh, A[0], A[1]); g.drawImage(im, 0, 0); }
      else { // perspektif: ince dilimler
        const N = max(6, min(40, round(kw / 14))), hor = abs(q.ry) >= abs(S.tilt) * .8; 
        for (let j = 0; j < N; j++) {
          const u0 = j / N, u1 = (j + 1) / N, a = hor ? proj(q, -hw + L.cw * u0, -hh) : proj(q, -hw, -hh + L.ch * u0), b = hor ? proj(q, -hw + L.cw * u1, -hh) : proj(q, hw, -hh + L.ch * u0), d = hor ? proj(q, -hw + L.cw * u0, hh) : proj(q, -hw, -hh + L.ch * u1);
          if (hor) { const s0 = kw * u0, sw = kw / N, v = 1 + .7 / max(1, Math.hypot(b[0] - a[0], b[1] - a[1])); g.setTransform((b[0] - a[0]) * v / sw, (b[1] - a[1]) * v / sw, (d[0] - a[0]) / kh, (d[1] - a[1]) / kh, a[0], a[1]); g.drawImage(im, s0, 0, sw, kh, 0, 0, sw, kh); }
          else { const s0 = kh * u0, sh2 = kh / N, v = 1 + .7 / max(1, Math.hypot(d[0] - a[0], d[1] - a[1])); g.setTransform((b[0] - a[0]) / kw, (b[1] - a[1]) / kw, (d[0] - a[0]) * v / sh2, (d[1] - a[1]) * v / sh2, a[0], a[1]); g.drawImage(im, 0, s0, kw, sh2, 0, 0, kw, sh2); }
        }
      }
      g.restore();
    });
  }
  const BL = {};
  function blurred(i, ar) { const k = i % 6 + "_" + round(ar * 100); if (BL[k]) return BL[k]; const s = pic(i, ar), a = document.createElement("canvas"); a.width = 48; a.height = max(12, round(48 * s.height / s.width)); const g = a.getContext("2d"); g.imageSmoothingQuality = "high"; const b = document.createElement("canvas"); b.width = 7; b.height = max(3, round(7 * s.height / s.width)); const q = b.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(s, 0, 0, b.width, b.height); g.drawImage(b, 0, 0, a.width, a.height); g.fillStyle = "rgba(0,0,0,.42)"; g.fillRect(0, 0, a.width, a.height); return (BL[k] = a); }

  const turn = (id, S, m) => (S.delay + S.intro * .6 + m * (S.hold + S.tr) / (max(5, S.spd) / 100));
  function def(id, P) { if (!FIT[id]) return null; const S = spec(id, P), m = max(2, min(20, round(S.cnt))); return { dur: min(16, turn(id, S, m)), draw: (g, t, o) => draw(g, id, S, t, o, m) }; }
  (root.PRV_R = root.PRV_R || {}).carousel = (id, P) => { try { return def(id, P); } catch (e) { return null; } };
  try { if (root.PRCLIP && root.PRCLIP.CATS && root.PRCLIP.CATS.indexOf("carousel") < 0) root.PRCLIP.CATS.push("carousel"); } catch (e) { }

  // ---------------- Özelleştir alanları ----------------
  (root.PRV_PARAMS = root.PRV_PARAMS || {}).carousel = function (id, P) {
    if (!FIT[id]) return null; const D = spec(id, { car: P && P.car }), M = { g: "Hareket", ge: "Motion" }, C = { g: "Kart", ge: "Card" }, V = { g: "Görünüm", ge: "Look" }, wall = id === "cr_wall", full = id === "cr_full";
    const n = (k, tr, en, a, b, s, u, g) => Object.assign({ k, t: "num", tr, en, def: D[k], min: a, max: b, step: s, unit: u }, g), sel = (k, tr, en, opts, g) => Object.assign({ k, t: "select", tr, en, opts, def: D[k] }, g);
    const F = [n("spd", "Hız", "Speed", 10, 400, 5, "%", M)];
    if (!wall) F.push(sel("ease", "Geçiş", "Easing", [["soft", "Yumuşak", "Smooth"], ["spring", "Yaylı", "Spring"], ["sharp", "Keskin", "Sharp"], ["flow", "Sürekli", "Constant"]], M));
    F.push(n("hold", "Kart bekleme süresi", "Hold per card", 0, 20, .1, "sn", M), n("tr", "Geçiş süresi", "Transition time", .1, 10, .1, "sn", M), n("delay", "Başlama gecikmesi", "Start delay", 0, 30, .1, "sn", M),
      sel("dir", "Yön", "Direction", id === "cr_vert" ? [["rtl", "Yukarı", "Up"], ["ltr", "Aşağı", "Down"]] : [["rtl", "Sola", "Left"], ["ltr", "Sağa", "Right"]], M), n("intro", "Giriş süresi", "Entrance", 0, 5, .1, "sn", M), n("out", "Çıkış süresi", "Exit", 0, 5, .1, "sn", M));
    if (!full) F.push(sel("fmt", "Kart boyutu", "Card shape", [["port", "Dikey", "Vertical"], ["land", "Yatay", "Landscape"], ["four", "Portre", "Portrait"], ["sq", "Kare", "Square"]], C));
    F.push(n("cnt", "Boş kart sayısı", "Empty cards", 2, 20, 1, "", C)); if (!full) F.push(n("size", "Ölçek", "Scale", 20, 200, 5, "%", C));
    F.push(n("gap", "Kart arası boşluk", "Gap", -40, 100, 1, "%", C), n("rad", "Köşe yuvarlaklığı", "Corner radius", 0, 50, 1, "%", C), n("bw", "Çerçeve kalınlığı", "Border width", 0, 25, 1, "px", C), Object.assign({ k: "bc", t: "color", tr: "Çerçeve rengi", en: "Border color", def: D.bc }, C));
    F.push(n("sh", "Gölge", "Shadow", 0, 100, 5, "%", V)); if (!wall) F.push(n("dim", "Yan kartları karart", "Dim side cards", 0, 100, 5, "%", V)); F.push(n("tilt", "Eğim", "Tilt", -60, 60, 1, "°", V), n("ang", "Açı", "Angle", -90, 90, 1, "°", V));
    if (!full && !wall) F.push(sel("bg", "Arka plan", "Background", [["none", "Yok", "None"], ["blur", "Bulanık", "Blurred"]], V));
    return F;
  };

  // ---------------- Kartlar: durağan kare; üzerine gelince akar ----------------
  const pvHTML = (p) => `<div class="pv crp"><canvas data-cr="${p.id}" width="8" height="8"></canvas></div>`;
  function payload(id) { try { return root.FluxHost.payload("carousel", id); } catch (e) { return {}; } }
  function paint(cv, t) { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const k = min(1.5, root.devicePixelRatio || 1), W = round(w * k), H = round(h * k); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const g = cv.getContext("2d"), P = payload(cv.dataset.cr), d = def(cv.dataset.cr, P); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); if (d) d.draw(g, t, { W, H, dur: 99 }); }
  let hot = null, t0 = 0, raf = 0, last = 0;
  function loop(now) { raf = 0; if (!hot || !hot.isConnected || document.hidden || (window.FluxPerf && window.FluxPerf.idle)) { hot = null; return; } if (now - last > 31) { last = now; paint(hot, 1.6 + (now - t0) / 1000); } raf = requestAnimationFrame(loop); }
  function still() { Array.prototype.forEach.call(document.querySelectorAll("canvas[data-cr]"), (c) => { if (c !== hot && c.offsetParent) paint(c, 1.6); }); }
  function mount() {
    let q = 0; const soon = () => { if (!q) q = requestAnimationFrame(() => { q = 0; still(); }); };
    document.addEventListener("mouseover", (e) => { const c = e.target.closest && e.target.closest('.card[data-cat="carousel"]'), v = c && c.querySelector("canvas[data-cr]"); if (v === hot) return; const old = hot; hot = v || null; if (old) paint(old, 1.6); if (hot) { t0 = performance.now(); if (!raf) raf = requestAnimationFrame(loop); } });
    document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("[data-tab], [data-opt], [data-go]")) setTimeout(soon, 30); });
    root.addEventListener("resize", soon);
    new MutationObserver((ms) => { if (ms.some((m) => Array.prototype.some.call(m.addedNodes, (n) => n.nodeType === 1 && (n.matches("canvas[data-cr]") || n.querySelector("canvas[data-cr]"))) || (m.type === "attributes" && m.target.classList.contains("pane")))) soon(); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    soon();
  }
  root.FluxCarousel = { base, spec, layout, prog, pose, draw, pvHTML, still, FIT, FMT, DEF };
  if (root.document && root.document.body && !root.FLUX_BAND_NOMOUNT) mount();
})();
