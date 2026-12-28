/* FLUX v5.18 — Premiere wipe geçişleri: kesmenin üstüne konan klibi çizer (js/prclip.js "trans" renderer'ı).
 * Host (jsx/host.jsx PR.wipePrep) her kesme için A'nın son ve B'nin ilk karesini PNG olarak verir.
 *  t < kesme : şeffaf zemin (altta A oynar) + açılan bölgede B'nin karesi
 *  t >= kesme: henüz silinmemiş bölgede A'nın karesi, gerisi şeffaf (altta B oynar)
 * İki yarı kesmede aynı görüntüyü verir. Kareler yoksa: renkli FLUX wipe'ı (ekranı kapatır, kesmede altındaki değişir, açılır).
 * P: { a, b (kare yolları), cut (sn, klibin içinde), ga, gb (kliplerin arasındaki boşluk, kesmeye göre sn), c1, c2 }
 */
(function (root) {
  "use strict";
  const IDS = ["wipe_left", "wipe_right", "clock_wipe", "blinds", "fluid_wipe", "grunge_wipe"];
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u;
  const ss = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  // Yumuşak kalkış, uzun iniş: orta noktası tam kesmede (u 0.5 -> 0.5)
  const ease = (u) => { u = clamp(u, 0, 1); return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; };
  const IMG = {};
  const cvs = {};
  function C(k, W, H) { let c = cvs[k]; if (!c) c = cvs[k] = document.createElement("canvas"); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const g = c.getContext("2d", { willReadFrequently: k === "n" }); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.filter = "none"; g.clearRect(0, 0, W, H); return g; }

  // Değer gürültüsü (grunge kenarı)
  const h2 = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return lerp(lerp(h2(X, Y), h2(X + 1, Y), u), lerp(h2(X, Y + 1), h2(X + 1, Y + 1), u), v); };
  let NOISE = null;
  // Eşik haritası: 0..1, küçük olan önce açılır. Soldan sağa ilerleyen, yatay fırça izli, yer yer sıçramalı kenar
  function noise(w, h) {
    if (NOISE && NOISE.w === w && NOISE.h === h) return NOISE;
    const d = new Float32Array(w * h), as = w / h; let lo = 1e9, hi = -1e9;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, X = u * as, Y = y / h;
      const brush = vn(X * 2.2 + 3, Y * 26), big = vn(X * 3 + 11, Y * 4 + 7), mid = vn(X * 11 + 31, Y * 30 + 17), fine = vn(X * 70, Y * 90), sp = vn(X * 24 + 5, Y * 24 + 9);
      const v = u + (brush - 0.5) * 0.2 + (big - 0.5) * 0.24 + (mid - 0.5) * 0.09 + (fine - 0.5) * 0.045 - (sp > 0.8 ? (sp - 0.8) * 0.9 : 0);
      d[y * w + x] = v; if (v < lo) lo = v; if (v > hi) hi = v;
    }
    for (let i = 0; i < d.length; i++) d[i] = (d[i] - lo) / (hi - lo);
    return (NOISE = { w, h, d });
  }

  // Açılan bölge (beyaz, alfa): u 0 = hiç, 1 = tüm kare
  function mask(id, g, W, H, u, soft) {
    const S = Math.min(W, H);
    if (u <= 0) return;
    g.fillStyle = "#fff";
    if (u >= 1) { g.fillRect(0, 0, W, H); return; }
    if (id === "wipe_left" || id === "wipe_right") {
      const f = S * 0.05 * soft, L = id === "wipe_left", x = lerp(L ? W : 0, L ? -f : W + f, u);
      const G = L ? g.createLinearGradient(x, 0, x + f, 0) : g.createLinearGradient(x - f, 0, x, 0);
      for (let i = 0; i <= 8; i++) { const q = i / 8, a = ss(0, 1, q); G.addColorStop(q, `rgba(255,255,255,${(L ? a : 1 - a).toFixed(4)})`); }
      g.fillStyle = G; g.fillRect(0, 0, W, H);
    } else if (id === "clock_wipe") {
      const cx = W / 2, cy = H / 2, R = Math.hypot(W, H), n = 24, d = 2.4 * Math.PI / 180 * soft, th = u * (Math.PI * 2 + d);
      // Açısal yumuşak kenar: ince dilimler üst üste (alfa birikimi yumuşak geçişe denk)
      const wedge = (a0, a1, al) => { a0 = Math.max(0, a0); a1 = Math.min(Math.PI * 2, a1); if (a1 <= a0) return; g.globalAlpha = al; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, a0 - Math.PI / 2, a1 - Math.PI / 2); g.closePath(); g.fill(); };
      wedge(0, th - d, 1);
      for (let i = 0; i < n; i++) { const a = th - d + d * i / n; wedge(a - 0.0006, a + d / n, 1 - ss(0, 1, (i + 0.5) / n)); }
      g.globalAlpha = 1;
    } else if (id === "blinds") {
      const n = Math.max(5, Math.round(W / H * 5.6)), w = W / n, lag = 0.42; // şeritler soldan sağa sırayla açılır
      for (let i = 0; i < n; i++) { const p = clamp((u * (1 + lag) - lag * i / (n - 1)), 0, 1), e = p * p * (3 - 2 * p), x = i * w; if (e > 0) g.fillRect(x - 0.3, 0, w * e + (e >= 1 ? 0.8 : 0.3), H); }
    } else if (id === "fluid_wipe") {
      const env = Math.sin(Math.PI * u), A = S * 0.17 * Math.pow(env, 0.7), X = lerp(-S * 0.02, W + S * 0.02, u), N = 90;
      const edge = (y, ph, k) => X + k * A * (0.62 * Math.sin(y * 5.1 + ph) + 0.3 * Math.sin(y * 9.7 - ph * 1.6 + 1.2) + 0.14 * Math.sin(y * 17 + ph * 2.3));
      g.beginPath(); g.moveTo(-2, -2);
      for (let i = 0; i <= N; i++) { const y = i / N; g.lineTo(edge(y, 1.1 + u * 5.2, 1), y * H); }
      g.lineTo(-2, H + 2); g.closePath(); g.fill();
      // Kopan damlalar: kenarın önünde büyür, kenar yetişince birleşir
      [[0.17, 0.10, 0.052], [0.44, 0.17, 0.03], [0.69, 0.13, 0.062], [0.9, 0.2, 0.034]].forEach(([y, ah, r], i) => {
        const px = edge(y, 1.1 + u * 5.2, 1) + S * ah * env, py = (y + 0.02 * Math.sin(u * 9 + i * 2)) * H, rr = S * r * env;
        if (rr > 0.5) { g.beginPath(); g.ellipse(px, py, rr * 1.18, rr, 0.2, 0, Math.PI * 2); g.fill(); }
      });
    } else { // grunge_wipe
      const w = Math.min(960, W), h = Math.max(2, Math.round(w * H / W)), N = noise(w, h), n = C("n", w, h), im = n.createImageData(w, h), D = im.data, e = 0.012, T = lerp(-e, 1 + e, u);
      for (let i = 0; i < N.d.length; i++) { const q = i * 4; D[q] = D[q + 1] = D[q + 2] = 255; D[q + 3] = 255 * clamp((T - N.d[i]) / e + 0.5, 0, 1); }
      n.putImageData(im, 0, 0); g.imageSmoothingQuality = "high"; g.drawImage(cvs.n, 0, 0, W, H);
    }
  }
  const fit = (g, im, W, H) => g.drawImage(im, 0, 0, W, H);
  // Kenar derinliği: açılan bölgenin silinmemiş görüntüye düşen gölgesi (iki yarıda da aynı yerde)
  function shade(g, W, H, u) {
    const a = 0.42 * Math.sin(Math.PI * clamp(u, 0, 1)); if (a <= 0.01) return;
    const S = Math.min(W, H), s = C("s", Math.round(W / 4), Math.round(H / 4));
    s.filter = `blur(${(S * 0.016 / 4).toFixed(2)}px)`; s.drawImage(cvs.m, 0, 0, W / 4, H / 4); s.filter = "none";
    s.globalCompositeOperation = "source-in"; s.fillStyle = "#000"; s.fillRect(0, 0, W, H);
    g.globalAlpha = a; g.drawImage(cvs.s, 0, 0, W, H); g.globalAlpha = 1;
  }

  root.PRV_R = root.PRV_R || {};
  root.PRV_R.trans = function (id, P) {
    if (IDS.indexOf(id) < 0) return null;
    P = P || {};
    const cut = Number(P.cut) || 0.35, A = IMG[P.a], B = IMG[P.b];
    return {
      dur: Number(P.d) || cut * 2,
      draw(g, t, o) {
        const W = o.W, H = o.H, D = o.dur, f = 1 / (o.fps || 30), u0 = clamp((t + f / 2) / D, 0, 1), before = t < cut - f / 4;
        if (!A || !B) { // renkli wipe: vurgu şeridi önde, koyu yüzey arkada; tam kesmede ekran kapalı
          const L = [[P.c1 || "#ACDB3C", 0], [P.c2 || "#0B0D0D", 0.16]], q = clamp(t / D, 0, 1);
          L.forEach(([col, lag], i) => {
            const on = ease(clamp((q - lag * 0.5) / (0.5 - lag * 0.5 - f / D * 0.5), 0, 1)), off = i === 0 ? ease(clamp((q - 0.5) / 0.42, 0, 1)) : ease(clamp((q - 0.5) / 0.34, 0, 1));
            const m = C("m", W, H); mask(id, m, W, H, on, 0.25);
            if (off > 0) { const x = C("x", W, H); mask(id, x, W, H, off, 0.25); m.globalCompositeOperation = "destination-out"; m.drawImage(cvs.x, 0, 0); }
            m.globalCompositeOperation = "source-in"; m.fillStyle = col; m.fillRect(0, 0, W, H);
            if (i === 0) g.drawImage(cvs.m, 0, 0); else g.drawImage(cvs.m, 0, 0);
          });
          return;
        }
        const u = ease(u0), m = C("m", W, H); mask(id, m, W, H, u, 1);
        const gap = (P.ga || 0) < -f / 4 && t >= cut + P.ga - f / 4 && t < cut + (P.gb || 0) - f / 4; // iki klip arası boşluk: tam kare çizilir
        if (before || gap) {
          if (gap) fit(g, A, W, H);
          shade(g, W, H, u);
          const x = C("x", W, H); fit(x, B, W, H); x.globalCompositeOperation = "destination-in"; x.drawImage(cvs.m, 0, 0);
          g.drawImage(cvs.x, 0, 0);
        } else {
          fit(g, A, W, H); shade(g, W, H, u);
          g.globalCompositeOperation = "destination-out"; g.drawImage(cvs.m, 0, 0); g.globalCompositeOperation = "source-over";
        }
      }
    };
  };

  // ---------------- Akış: kesmeler + kareler (host) -> klip(ler) (PRCLIP) -> yerleştir (host) ----------------
  function readImg(io, path) {
    return new Promise((res) => {
      try {
        const u8 = io.bytes(path); if (!u8 || !u8.byteLength) return res(null);
        const url = URL.createObjectURL(new Blob([u8], { type: "image/png" })), im = new Image();
        im.onload = () => { res(im); setTimeout(() => URL.revokeObjectURL(url), 30000); }; im.onerror = () => res(null); im.src = url;
      } catch (e) { res(null); }
    });
  }
  // host(str) -> Promise<string>; P: main.js payload("trans", id); done: "OK|n|uyarılar" ya da "ERR|kod|ayrıntı"
  async function run(id, P, host, onProgress, opt) {
    opt = opt || {};
    const PR = root.PRCLIP, io = opt.io || PR.io || PR.nodeIO();
    if (!io) return "ERR|CLIP_NODE|";
    const r = String(await host(`Moraj.wipePrep(${JSON.stringify({ dur: P.dur, shots: opt.shots })})`) || "");
    if (!/^OK\|/.test(r)) return r || "ERR|NOHOST|";
    let I; try { I = JSON.parse(r.slice(3)); } catch (e) { return "ERR|EX|" + r.slice(0, 200); }
    const warns = String(I.warns || "").split(",").filter(Boolean), L = [], n = I.cuts.length; let cover = false;
    const old = [];
    try {
      for (let i = 0; i < n; i++) {
        const c = I.cuts[i], d = 2 * c.h / I.fps, Q = { cut: c.h / I.fps, d, ga: c.ga, gb: c.gb };
        if (c.a) old.push(c.a); if (c.b) old.push(c.b);
        if (c.a && c.b) {
          const [a, b] = await Promise.all([readImg(io, c.a), readImg(io, c.b)]);
          if (a && b) { Q.a = c.a; Q.b = c.b; IMG[c.a] = a; IMG[c.b] = b; }
        }
        if (!Q.a) cover = true;
        const v = await PR.render("trans", id, Q, { W: I.w, H: I.h, fps: I.fps, dur: d, dir: I.dir, fmt: "mov", io }, (u) => onProgress && onProgress((i + u) / n));
        delete IMG[c.a]; delete IMG[c.b];
        if (v.err) return v.err;
        L.push({ t: c.t, h: c.h, top: c.top, path: v.path });
      }
    } finally { old.forEach((p) => { try { io.remove(p); } catch (e) { } }); }
    if (cover) warns.push("WIPE_COVER");
    const q = String(await host(`Moraj.run(${JSON.stringify(Object.assign({}, P, { wclips: L }))})`) || "").split("|");
    if (q[0] === "OK" && warns.length) q[2] = [...new Set(warns.concat((q[2] || "").split(",").filter(Boolean)))].join(",");
    return q.join("|");
  }
  root.FluxWipe = { IDS, run, mask, _img: IMG, ease };
})(typeof window !== "undefined" ? window : globalThis);
