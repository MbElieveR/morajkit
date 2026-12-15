/* FLUX v5.5 prfx3 — Premiere "Arka planlar": tam kare, dikişsiz döngülü hazır klip (sözleşme: tools/PRCLIP-API.md + PRCUST-API.md)
 *
 * window.PRV_R.bg(id, P) -> { dur, loop: true, draw(g, t, o) }      P = main.js payload("bg"): { c1, c2, c3 } (+ P.cx Özelleştir değerleri)
 * window.PRV_PARAMS.bg(id, P) -> alanlar (Renk 1/2/3, Hız, Gren, Süre ...) — After Effects'teki "Renk 1/2/3" ve "Hız" kontrolleriyle aynı adlar.
 * Döngü: Hız %100'de 8 sn (AE v5.2 arka planlarıyla aynı: w = PI / 4). Bütün hareketler s = t * Hız / 100 zamanında 8 sn periyotlu;
 * klip bir döngü uzunluğundadır (8 / (Hız / 100) sn), host istenen süre boyunca arka arkaya koyar.
 * Geometri AE.BG.* (jsx/host.jsx) ile aynı oranlarda; bulanıklıklar radyal gradyanla (hızlı, her karede aynı).
 */
(function (root) {
  "use strict";
  const X = () => root.PRFX3 && root.PRFX3.U;
  const PER = 8, w = Math.PI / 4;
  const NAMES = { bg_mood: "Mood Işık", bg_aurora: "Aurora", bg_pastel: "Pastel Gradyan", bg_bokeh: "Bokeh Işıklar", bg_rays: "Çizgi Film Işınları",
    bg_dots: "Pop Noktalar", bg_stripes: "Çizgili", bg_hand: "El Çizimi", bg_glitch: "Glitch", bg_vhs: "VHS", bg_grid: "Retro Izgara",
    bg_grain: "Grenli Gradyan", bg_waves: "Dalga Katmanları", bg_marble: "Sıvı Doku", bg_rings: "Halka Dalgası", bg_shapes: "Uçuşan Şekiller", bg_tech: "Tekno Izgara" };
  // Gren varsayılanı (AE: grain "Gren" 9, VHS gürültü 16, El çizimi kağıt 5)
  const GRAIN = { bg_grain: 9, bg_vhs: 16, bg_hand: 5 };

  function fill(g, W, H, col) { g.fillStyle = col; g.fillRect(0, 0, W, H); }
  // Yumuşak ışıklar (AE mood: 6 elips + Gauss bulanıklığı)
  function mood(g, W, H, s, C, cnt, fr) {
    const U = X();
    for (let i = 0; i < cnt; i++) {
      const ph = U.rnd(i + 3, 1) * U.TAU, a = 1 + (i % 2), b = 1 + ((i + 1) % 2);
      const x = W / 2 + Math.sin(s * w * a + ph) * W * 0.38, y = H / 2 + Math.cos(s * w * b + ph * 1.3) * H * 0.32;
      const sc = 1 + 0.3 * Math.sin(s * w + i * 1.7);
      U.blob(g, x, y, H * fr * 0.5 * sc * 1.45, i % 2 ? C.c2 : C.c1, 0.85);
    }
  }
  function scan(g, W, H, k, a, col) {
    g.fillStyle = col || "#000"; g.globalAlpha = a;
    for (let y = 0; y < H; y += 6 * k) g.fillRect(0, y, W, Math.max(1, 2 * k));
    g.globalAlpha = 1;
  }
  // Glitch şeritleri: 8 adım/sn, tohum adım % 64 (8 sn döngü)
  function bars(g, W, H, s, cols, n, chance) {
    const U = X(), st = Math.floor(s * 8) % 64, on = U.rnd(st, 7) < chance;
    if (!on) return;
    for (let i = 0; i < n; i++) {
      const r = U.prng(st * 97 + i * 13 + 1);
      for (let z = 0; z < 2; z++) {
        if (r() > 0.75) continue;
        const bw = W * (0.1 + 0.8 * r()), bh = 4 + r() * H * 0.08, x = r() * W, y = r() * H;
        g.fillStyle = cols[z]; g.fillRect(x - bw / 2 + (z ? 1 : -1) * (4 + r() * 10), y - bh / 2, bw, bh);
      }
    }
  }
  const BG = {};
  BG.bg_mood = (g, W, H, s, k, C) => { fill(g, W, H, C.c3); mood(g, W, H, s, C, 6, 0.78); };
  BG.bg_aurora = (g, W, H, s, k, C) => {
    const U = X(); fill(g, W, H, C.c3);
    for (let i = 0; i < 4; i++) {
      const x = W / 2 + Math.sin(s * w + i) * W * 0.12, y = H * (0.28 + 0.14 * i) + Math.sin(s * w * 2 + i * 1.3) * H * 0.08;
      U.blob(g, x, y, W * 0.8, i % 2 ? C.c2 : C.c1, 0.8, 1, 0.2 * H / W * 1.5, Math.sin(s * w + i) * 9 * Math.PI / 180);
    }
  };
  BG.bg_pastel = (g, W, H, s, k, C) => {
    const U = X(), cols = [C.c1, C.c2, C.c3, C.c2]; fill(g, W, H, U.mix(C.c3, C.c2, 0.5));
    for (let i = 0; i < 4; i++) {
      const x = W / 2 + Math.sin(s * w + i * 1.6) * W * 0.38, y = H / 2 + Math.cos(s * w + i * 1.7) * H * 0.38;
      U.blob(g, x, y, Math.max(W, H) * 0.75, cols[i], 0.95);
    }
  };
  BG.bg_bokeh = (g, W, H, s, k, C) => {
    const U = X(); fill(g, W, H, C.c3);
    for (let i = 0; i < 3; i++) U.blob(g, W * (0.2 + 0.3 * i) + Math.sin(s * w + i * 2) * W * 0.12, H * (0.35 + 0.2 * (i % 2)) + Math.cos(s * w + i) * H * 0.12, H * 0.75, i % 2 ? C.c2 : C.c1, 0.4);
    // Diskler: her biri 8 sn'de bir doğar, yükselir, söner (yaşam döngüsü: dikişsiz)
    const lay = (n, d0, d1, seed, alpha, soft) => {
      for (let j = 0; j < n; j++) {
        const d = (d0 + U.rnd(j, seed) * (d1 - d0)) * k, u = ((s / PER + U.rnd(j, seed + 1)) % 1 + 1) % 1, env = Math.pow(Math.sin(Math.PI * u), 1.3);
        const x = U.rnd(j, seed + 2) * W + Math.sin(s * w + j) * 40 * k, y = H * (0.15 + 0.85 * U.rnd(j, seed + 3)) - u * H * 0.22;
        const col = j % 3 === 2 ? C.c2 : C.c1, a = alpha * env * (0.7 + 0.3 * Math.sin(s * w * 2 + j));
        g.globalCompositeOperation = "lighter";
        g.fillStyle = U.css(col, a * 0.6); g.beginPath(); g.arc(x, y, d / 2, 0, U.TAU); g.fill();
        g.strokeStyle = U.css(U.mix(col, "#FFFFFF", 0.45), a * 0.85); g.lineWidth = d * 0.05; g.stroke();
        if (soft) U.blob(g, x, y, d * 0.9, col, a * 0.35);
        g.globalCompositeOperation = "source-over";
      }
    };
    lay(24, 24, 80, 101, 0.55, false); lay(9, 130, 280, 301, 0.42, true);
  };
  BG.bg_rays = (g, W, H, s, k, C, t, o) => {
    const U = X(), R = W * 1.3, a = 7.5 * Math.PI / 180, q = Math.floor(s * 12) / 12; // 12 fps adımlı
    fill(g, W, H, C.c2);
    g.save(); g.translate(W / 2, H / 2); g.rotate(q * 11.25 * Math.PI / 180); g.fillStyle = C.c1;
    for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(R * Math.cos(-a), R * Math.sin(-a)); g.lineTo(R * Math.cos(a), R * Math.sin(a)); g.closePath(); g.fill(); g.rotate(Math.PI / 6); }
    g.restore();
    const sc = 1 + 0.06 * Math.sin(q * U.TAU);
    g.beginPath(); g.arc(W / 2, H / 2, H * 0.16 * sc, 0, U.TAU); g.fillStyle = C.c1; g.fill(); g.lineWidth = 14 * k * sc; g.strokeStyle = C.c3; g.stroke();
  };
  BG.bg_dots = (g, W, H, s, k, C) => {
    const sx = 64 * k, sy = 56 * k, off = (s * sx / 1.6) % sx; fill(g, W, H, C.c2); g.fillStyle = C.c1;
    for (let j = 0; j < 2; j++) for (let y = -2 * sy + (j ? sy : 0); y < H + sy; y += sy * 2) for (let x = -3 * sx + (j ? sx / 2 : 0) + off; x < W + sx; x += sx) { g.beginPath(); g.arc(x, y, 12 * k, 0, X().TAU); g.fill(); }
  };
  BG.bg_stripes = (g, W, H, s, k, C) => {
    const sp = 130 * k, off = (s * sp / 1.6) % sp; fill(g, W, H, C.c2);
    g.save(); g.translate(W / 2, H / 2); g.rotate(30 * Math.PI / 180); g.fillStyle = C.c1;
    for (let i = -25; i < 25; i++) g.fillRect(i * sp + off - 29 * k, -H * 1.5, 58 * k, H * 3);
    g.restore();
  };
  BG.bg_hand = (g, W, H, s, k, C, t) => {
    const U = X(), sx = W / 160, sy = H / 90, st = Math.floor(s * 8) % 64, spots = [[30, 25, 16], [118, 22, 13], [60, 66, 14], [138, 68, 11]];
    fill(g, W, H, C.c3);
    const rough = (cx, cy, rx, ry, amp, seed) => {
      const r = U.prng(st * 31 + seed); g.beginPath();
      for (let i = 0; i <= 28; i++) { const a = i / 28 * U.TAU, e = 1 + (r() - 0.5) * amp; g[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * rx * e, cy + Math.sin(a) * ry * e); }
      g.closePath();
    };
    spots.forEach((p, i) => { const d = (p[2] + 5) * sx, sc = 1 + 0.06 * Math.sin(s * w + i * 1.7); g.fillStyle = U.css(C.c2, 0.7); rough(p[0] * sx, p[1] * sy, d * sc, d * sc, 0.12, i); g.fill(); });
    const per = W / 7, off = (s * per / 4) % per; g.strokeStyle = C.c2; g.lineWidth = 12 * k; g.lineJoin = "round"; g.beginPath();
    const r = U.prng(st * 7 + 3);
    for (let i = 0; i <= 18; i++) { const x = -per * 2 + i * per / 2 + off, y = H * 0.5 + (i % 2 ? -1 : 1) * H * 0.075 + (r() - 0.5) * 6 * k; g[i ? "lineTo" : "moveTo"](x, y); }
    g.stroke();
    spots.forEach((p, i) => {
      g.save(); g.translate((p[0] + 6) * sx, (p[1] - 2) * sy); g.rotate(Math.sin(s * w + i) * 12 * Math.PI / 180);
      g.strokeStyle = C.c1; g.lineWidth = 9 * k; rough(0, 0, p[2] * sx, p[2] * 0.8 * sx, 0.1, 50 + i); g.stroke(); g.restore();
    });
  };
  BG.bg_glitch = (g, W, H, s, k, C) => {
    const U = X(), st = Math.floor(s * 8) % 64, on = U.rnd(st, 7) < 0.45;
    fill(g, W, H, C.c3);
    g.save(); if (on) g.translate((U.rnd(st, 11) * 2 - 1) * 40 * k, 0); mood(g, W, H, s, C, 4, 0.9); g.restore();
    g.globalCompositeOperation = "lighter"; bars(g, W, H, s, [C.c1, C.c2], 9, 0.45); g.globalCompositeOperation = "source-over";
    scan(g, W, H, k, 0.26);
  };
  BG.bg_vhs = (g, W, H, s, k, C, t, o, P) => {
    const U = X(); fill(g, W, H, C.c3); mood(g, W, H, s, C, 3, 0.95);
    const y = ((s * H * 1.4 / PER) % (H * 1.4)) - H * 0.2;
    g.fillStyle = "rgba(255,255,255,0.09)"; g.fillRect(0, y - H * 0.045, W, H * 0.09);
    scan(g, W, H, k, 0.28);
    if (U.V(P, "tc", true)) {
      g.fillStyle = Math.floor(t * 2) % 2 ? "#FFFFFF" : "rgba(255,255,255,0.82)"; g.font = `700 ${Math.round(52 * k)}px ${o.font || "sans-serif"}`; g.textAlign = "left"; g.textBaseline = "alphabetic";
      g.fillText("PLAY ▶", W * 0.06, H * 0.11); g.fillText(U.tc(t, o.fps), W * 0.06, H * 0.11 + 60 * k);
    }
  };
  BG.bg_grid = (g, W, H, s, k, C) => {
    const U = X(), hz = H * 0.52; fill(g, W, H, C.c3);
    U.blob(g, W / 2, H * 0.52, W * 0.75, C.c1, 0.45, 1, 0.19);
    g.save(); g.shadowColor = C.c2; g.shadowBlur = 60 * k; g.fillStyle = C.c2; g.beginPath(); g.arc(W / 2, H * 0.43, H * 0.25, 0, U.TAU); g.fill(); g.restore();
    g.fillStyle = C.c3; for (let i = 0; i < 5; i++) g.fillRect(W / 2 - H * 0.3, H * (0.5 + 0.035 * i) - (4 + i * 3) * k / 2, H * 0.6, (4 + i * 3) * k);
    // Zemin: perspektif ızgara (yatay çizgiler bize doğru akar, 1 sn'de bir aralık)
    g.fillStyle = C.c3; g.fillRect(0, hz + H * 0.08, W, H);
    g.save(); g.beginPath(); g.rect(0, hz + H * 0.08, W, H); g.clip();
    g.strokeStyle = C.c1; g.shadowColor = C.c1; g.shadowBlur = 24 * k; const y0 = hz + H * 0.08, f = H * 0.35, u = (s % 1);
    for (let j = 0; j < 30; j++) { const z = 1 + j - u; if (z <= 0.05) continue; const y = y0 + f / z * 0.9; if (y > H + 10) continue; g.lineWidth = Math.max(1, 4 * k / z * 1.5); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.lineWidth = 3 * k;
    for (let i = -20; i <= 20; i++) { const xb = W / 2 + i * 150 * k * 3.2; g.beginPath(); g.moveTo(W / 2 + i * 150 * k * 0.25, y0); g.lineTo(xb, H * 1.6); g.stroke(); }
    g.restore();
  };
  BG.bg_grain = (g, W, H, s, k, C) => {
    const U = X(), a = 0.75 + 0.3 * Math.sin(s * w), L = H * 0.85;
    const gr = g.createLinearGradient(W / 2 - Math.cos(a) * L, H / 2 - Math.sin(a) * L, W / 2 + Math.cos(a) * L, H / 2 + Math.sin(a) * L);
    gr.addColorStop(0, C.c2); gr.addColorStop(1, C.c3); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const PP = [[0.24, 0.3, 1.15, 0, 1], [0.8, 0.72, 0.9, 2.2, -1]];
    g.globalCompositeOperation = "screen";
    PP.forEach((p, i) => {
      const x = W * p[0] + Math.sin(s * w + p[3]) * W * 0.1 * p[4], y = H * p[1] + Math.cos(s * w + p[3]) * H * 0.12, sc = 1 + 0.12 * Math.sin(s * w * 2 + i);
      U.blob(g, x, y, H * p[2] * 0.5 * sc * 1.6, C.c1, (i ? 0.32 : 0.48) * 0.75 * 1.3);
    });
    g.globalCompositeOperation = "source-over";
  };
  BG.bg_waves = (g, W, H, s, k, C) => {
    const U = X(), WV = [[0.8, 0.045, 2, 1, 0.3, 1], [0.67, 0.055, 1, -1, 1.7, 0.67], [0.54, 0.06, 2, 1, 2.9, 0.33], [0.41, 0.05, 1, -1, 4.2, 0]];
    fill(g, W, H, C.c3); U.blob(g, W / 2, H * 0.38, W * 0.7, C.c1, 0.14, 1, 0.36);
    for (let i = WV.length - 1; i >= 0; i--) {
      const v = WV[i], K = 2 * Math.PI * v[2] / (W + 240), K2 = K * 2.5, p1 = s * w * v[3] + v[4], p2 = -s * w * 2 * v[3] + v[4] * 1.7, y0 = H * v[0], A = H * v[1];
      g.fillStyle = U.mix(C.c1, C.c2, v[5]); g.beginPath(); g.moveTo(-120, H + 120);
      for (let x = -120; x <= W + 120; x += 8) g.lineTo(x, y0 + A * Math.sin(K * x + p1) + A * 0.35 * Math.sin(K2 * x + p2));
      g.lineTo(W + 120, H + 120); g.closePath(); g.fill();
    }
  };
  // Sıvı doku: alan bükmeli değer gürültüsü (küçük ızgarada, büyütülür), üç tona boyanır; zaman daire üzerinde (döngü)
  const MARB = new Map();
  BG.bg_marble = (g, W, H, s, k, C) => {
    const U = X(), gw = 192, gh = Math.max(8, Math.round(gw * H / W));
    let M = MARB.get(gw + "x" + gh); if (!M) { M = { c: U.canvas(gw, gh), n1: U.vnoise(11), n2: U.vnoise(23) }; MARB.set(gw + "x" + gh, M); }
    const x = M.c.getContext("2d"), im = x.createImageData(gw, gh), d = im.data, c1 = U.rgb(C.c1), c2 = U.rgb(C.c2), c3 = U.rgb(C.c3);
    const ox = Math.cos(s * w) * 1.6, oy = Math.sin(s * w) * 1.6, sc = 3.6 / gw; // ~3.6 hücre genişlik (AE Fractal ölçek 620)
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const px = i * sc, py = j * sc;
      const wx = M.n2(px * 0.7 + ox, py * 0.7 + oy) * 2.2, wy = M.n2(px * 0.7 - oy + 5, py * 0.7 + ox + 5) * 2.2;
      let v = M.n1(px + wx + ox * 0.5, py + wy + oy * 0.5) * 0.65 + M.n1(px * 2.3 + wy, py * 2.3 - wx) * 0.35;
      v = Math.max(0, Math.min(1, (v - 0.5) * 2.35 + 0.48));
      const a = v < 0.5 ? c3 : c2, b = v < 0.5 ? c2 : c1, u = v < 0.5 ? v * 2 : (v - 0.5) * 2, o2 = (j * gw + i) * 4;
      d[o2] = a[0] + (b[0] - a[0]) * u; d[o2 + 1] = a[1] + (b[1] - a[1]) * u; d[o2 + 2] = a[2] + (b[2] - a[2]) * u; d[o2 + 3] = 255;
    }
    x.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(M.c, 0, 0, W, H);
  };
  BG.bg_rings = (g, W, H, s, k, C) => {
    const U = X(), maxD = Math.sqrt(W * W + H * H) * 1.08; fill(g, W, H, C.c3);
    g.save(); g.shadowBlur = 30 * k;
    for (let i = 0; i < 8; i++) {
      const u = ((s / 4 + i / 8) % 1 + 1) % 1, d = H * 0.1 + u * maxD, a = Math.min(1, u * 8) * Math.pow(1 - u, 0.8);
      const col = i % 2 ? C.c2 : C.c1; g.shadowColor = U.css(col, a * 0.6); g.strokeStyle = U.css(col, a); g.lineWidth = 4 * k + u * 26 * k;
      g.beginPath(); g.arc(W / 2, H / 2, d / 2, 0, U.TAU); g.stroke();
    }
    const u0 = (s / 2) % 1, sc = 1 + 0.22 * Math.exp(-u0 * 6); g.shadowColor = C.c1; g.fillStyle = C.c1; g.beginPath(); g.arc(W / 2, H / 2, H * 0.05 * sc, 0, U.TAU); g.fill();
    g.restore();
  };
  BG.bg_shapes = (g, W, H, s, k, C) => {
    const U = X(); fill(g, W, H, C.c3); g.lineCap = "round"; g.lineJoin = "round";
    for (let i = 0; i < 16; i++) {
      const r1 = U.rnd(i, 201), r2 = U.rnd(i, 203), r3 = U.rnd(i, 207), ty = i % 6, d = (46 + 44 * r3) * k, m = d * 1.2, r = d / 2;
      const kk = 1 + (i % 2), rot = [1, -1, 2, -2][i % 4], sw = 1 + (i % 3), Bh = H + 2 * m;
      const y = ((r2 * Bh - s / PER * Bh * kk) % Bh + Bh) % Bh - m, x = W * (0.04 + 0.92 * r1) + Math.sin(s * w * sw + r3 * U.TAU) * H * 0.03;
      const col = i % 3 === 1 ? C.c2 : C.c1;
      g.save(); g.translate(x, y); g.rotate((r2 * 360 + s * 45 * rot) * Math.PI / 180); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 7 * k; g.beginPath();
      if (ty === 0) { g.arc(0, 0, r, 0, U.TAU); g.stroke(); }
      else if (ty === 1) { g.moveTo(0, -r); g.lineTo(r * 0.87, r * 0.5); g.lineTo(-r * 0.87, r * 0.5); g.closePath(); g.stroke(); }
      else if (ty === 2) { g.moveTo(-r, 0); g.lineTo(r, 0); g.moveTo(0, -r); g.lineTo(0, r); g.stroke(); }
      else if (ty === 3) { U.rrect(g, -d * 0.4, -d * 0.4, d * 0.4, d * 0.4, 4 * k); g.stroke(); }
      else if (ty === 4) { g.arc(0, 0, d * 0.225, 0, U.TAU); g.fill(); }
      else { g.moveTo(-r, 0); g.lineTo(-r / 2, -r / 3); g.lineTo(0, 0); g.lineTo(r / 2, -r / 3); g.lineTo(r, 0); g.stroke(); }
      g.restore();
    }
  };
  const TECH = new Map();
  BG.bg_tech = (g, W, H, s, k, C) => {
    const U = X(), sp = 60 * k, M = sp * 4, o = ((s / PER * M * 2) % M + M) % M;
    fill(g, W, H, C.c3); U.blob(g, W / 2, H / 2, W * 0.6, C.c2, 0.6, 1, H / W);
    let T = TECH.get(W + "x" + H); if (!T) { T = U.canvas(W, H); TECH.set(W + "x" + H, T); }
    const x = T.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, W, H);
    const GL = [[sp, 1.5, 0.22], [M, 2.5, 0.55]];
    GL.forEach(([step, th, a]) => {
      x.fillStyle = U.css(C.c1, a);
      for (let X0 = -M + o; X0 < W + M; X0 += step) x.fillRect(X0 - th * k / 2, 0, th * k, H);
      for (let Y0 = -M + o; Y0 < H + M; Y0 += step) x.fillRect(0, Y0 - th * k / 2, W, th * k);
    });
    const nx = Math.ceil(W / M) + 2, ny = Math.ceil(H / M) + 2;
    for (let i = 0; i < 7; i++) {
      const cx = Math.floor(U.rnd(i, 301) * nx), cy = Math.floor(U.rnd(i, 303) * ny), A = (nx + 1) * M, Bh = (ny + 1) * M;
      const px = ((cx * M + o) % A + A) % A - M, py = ((cy * M + o) % Bh + Bh) % Bh - M, p = Math.sin(s * w * (1 + i % 3) + i * 1.9);
      x.fillStyle = U.css(C.c1, U.clamp(p * 1.6 - 0.4, 0, 1)); x.fillRect(px - 5 * k, py - 5 * k, 10 * k, 10 * k);
    }
    x.fillStyle = U.css(C.c1, 0.7); x.fillRect(0, ((s / 4) % 1) * H * 1.3 - H * 0.15 - 1.5 * k, W, 3 * k);
    // kenarlara doğru sönsün: yumuşak elips maske
    x.globalCompositeOperation = "destination-in"; x.save(); x.translate(W / 2, H / 2); x.scale(1, (H * 0.66) / (W * 0.6));
    const gr = x.createRadialGradient(0, 0, 0, 0, 0, W * 0.6 + H * 0.4); gr.addColorStop(0, "#000"); gr.addColorStop(0.55, "#000"); gr.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = gr; x.fillRect(-W * 2, -W * 2, W * 4, W * 4); x.restore(); x.globalCompositeOperation = "source-over";
    g.save(); g.shadowColor = C.c1; g.shadowBlur = 12 * k; g.drawImage(T, 0, 0); g.restore();
  };

  function cols(id, P) {
    const U = X();
    return { c1: U.V(P, "c1", U.hex(P.c1, "#ACDB3C")), c2: U.V(P, "c2", U.hex(P.c2, "#3F5A12")), c3: U.V(P, "c3", U.hex(P.c3, "#0B0D0D")) };
  }
  (root.PRV_R = root.PRV_R || {}).bg = function (id, P) {
    const U = X(); if (!U || !BG[id]) return null;
    P = P || {};
    const C = cols(id, P), spd = U.clamp(U.V(P, "spd", 100), 10, 800) / 100, gren = U.clamp(U.V(P, "gren", GRAIN[id] || 0), 0, 100);
    const L = PER / spd;
    return {
      dur: L, loop: true, fill: U.V(P, "fill", 10), name: NAMES[id] || id,
      draw(g, t, o) {
        const W = o.W, H = o.H, k = H / 1080, s = (t % L) * spd;
        BG[id](g, W, H, s, k, C, t, o, P);
        if (gren > 0) U.grain(g, W, H, Math.floor(t * (o.fps || 30) + 1e-6), "mono", gren / 100 * 2.2, Math.max(1, k), 3);
      }
    };
  };
  // ---------------- Özelleştir şeması ----------------
  (root.PRV_PARAMS = root.PRV_PARAMS || {}).bg = function (id, P) {
    const U = X(); if (!U || !BG[id]) return null;
    P = P || {};
    const g1 = "Renkler", g2 = "Hareket", g3 = "Doku", g4 = "Süre";
    const L = [
      { k: "c1", g: g1, ge: "Colors", t: "color", tr: "Renk 1", en: "Color 1", def: U.hex(P.c1, "#ACDB3C") },
      { k: "c2", g: g1, ge: "Colors", t: "color", tr: "Renk 2", en: "Color 2", def: U.hex(P.c2, "#3F5A12") },
      { k: "c3", g: g1, ge: "Colors", t: "color", tr: "Renk 3", en: "Color 3", def: U.hex(P.c3, "#0B0D0D") },
      { k: "spd", g: g2, ge: "Motion", t: "num", tr: "Hız", en: "Speed", def: 100, min: 25, max: 400, step: 5, unit: "%" },
      { k: "gren", g: g3, ge: "Texture", t: "num", tr: "Gren", en: "Grain", def: GRAIN[id] || 0, min: 0, max: 40, step: 1 }
    ];
    if (id === "bg_vhs") L.push({ k: "tc", g: g3, ge: "Texture", t: "bool", tr: "PLAY ve zaman kodu", en: "PLAY and timecode", def: true });
    L.push({ k: "fill", g: g4, ge: "Duration", t: "num", tr: "Süre (döngülü)", en: "Duration (looped)", def: 10, min: 1, max: 600, step: 1, unit: "sn" });
    return L;
  };
  root.PRV_PARAMS.bg.actions = function () { return ["insert"]; };
  root.PRV_BG_NAMES = NAMES;
})(typeof window !== "undefined" ? window : globalThis);
