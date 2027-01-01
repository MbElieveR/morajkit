/* FLUX v5.2 — Elementler (2D efekt) "Video klip" çıktısı (After Effects). Sözleşme: tools/PRCLIP-API.md
 *
 * Neden: Elementler normalde jsx/fx.jsx modülüyle düzenlenebilir şekil katmanı olarak eklenir. Modül AE'ye
 * yüklenemezse (bkz. v5.2 "// @" önişlemci sorunu) öğe yine eklenebilsin diye bu yol fx.jsx'e HİÇ dokunmaz:
 * aynı çizim kütüphanesi (js/fx2d-lib.js — AE ifadeleri ve kart önizlemesi de bunu çalıştırır) <canvas>'ta
 * kare kare çizilir, js/prclip.js şeffaf QuickTime MOV yazar, host yalnız içe aktarır (AE.clipImport).
 *
 * window.PRV_R.fx(id, P) -> { dur, draw(g, t, o) } | null      P = main.js payload("fx"): { id, color, color2, size, pace }
 * Geometri fx.jsx ile aynı: kütüphane birimi * (komp yüksekliği / 1080) * Boyut, komp ortasında; 12 fps adımlı çizim;
 * süre = fzDur * Hız (+0.2 sn), ateş 4 sn * Hız. Ton sırası Gölge -> Ana -> Çekirdek (üstte). Parlama: gölge bulanıklığı.
 */
(function (root) {
  "use strict";
  // jsx/fx.jsx DEF ile aynı (c1 ana, c2 çekirdek, dk gölge hedefi, gr parlama yarıçapı 1080p px, gi yoğunluk)
  const DEF = {
    fx_lightning: ["#7FD8FF", "#FFFFFF", "#4B2BB0", 30, 0.7], fx_bolt: ["#BFEFFF", "#FFFFFF", "#4B2BB0", 34, 0.7],
    fx_arc: ["#7FD8FF", "#FFFFFF", "#3F2FA8", 28, 0.55], fx_dash: ["#7FD8FF", "#FFFFFF", "#3A3AA6", 24, 0.55],
    fx_charge: ["#ACDB3C", "#FFFFFF", "#1F6B2A", 30, 0.6], fx_fire: ["#FFB21E", "#FFE58A", "#B0160C", 36, 0.3],
    fx_explosion: ["#FF6A1E", "#FFE58A", "#7A1208", 30, 0.25], fx_spark: ["#FF9A2E", "#FFFFFF", "#B3260A", 26, 0.6],
    fx_impact: ["#FFE14D", "#FFFFFF", "#C2410C", 0, 0], fx_smoke: ["#E6E8E3", "#FFFFFF", "#5F5A78", 0, 0],
    fx_dust: ["#D9D3C7", "#FFFFFF", "#6B5A45", 0, 0], fx_splash: ["#4FB6FF", "#FFFFFF", "#0D3A8A", 0, 0],
    fx_slash: ["#FFFFFF", "#FFFFFF", "#3B4FA8", 26, 0.6]
  };
  const NAMES = { fx_lightning: "Elektrik", fx_bolt: "Şimşek", fx_arc: "Enerji Yayı", fx_dash: "Enerji Çizgileri", fx_charge: "Enerji Toplama",
    fx_fire: "Ateş", fx_explosion: "Patlama", fx_spark: "Kıvılcım", fx_impact: "Darbe", fx_smoke: "Duman Pufu", fx_dust: "Toz Bulutu",
    fx_splash: "Sıvı Sıçrama", fx_slash: "Kılıç İzi" };
  const DKMIX = 0.62, FPS = 12;
  const hex = (h, d) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || "")); return m ? "#" + m[1].toUpperCase() : d; };
  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (a, b, u) => { const A = rgb(a), B = rgb(b); return "#" + A.map((x, i) => Math.round(x + (B[i] - x) * u).toString(16).padStart(2, "0")).join(""); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lib = () => typeof root.fzEl === "function" && typeof root.fzTan === "function" && root.fzDur;

  function tracePoly(g, G, cx, cy, s) {
    const v = G.v, n = v.length, T = root.fzTan(G), I = T[0], O = T[1];
    const X = (p) => cx + p * s, Y = (p) => cy + p * s;
    g.moveTo(X(v[0][0]), Y(v[0][1]));
    const seg = (i, j) => g.bezierCurveTo(X(v[i][0] + O[i][0]), Y(v[i][1] + O[i][1]), X(v[j][0] + I[j][0]), Y(v[j][1] + I[j][1]), X(v[j][0]), Y(v[j][1]));
    for (let i = 1; i < n; i++) seg(i - 1, i);
    if (G.c) { seg(n - 1, 0); g.closePath(); }
  }
  function make(id, P) {
    const D = DEF[id], p = +P.pace > 0 ? clamp(+P.pace, 0.3, 3) : 1, size = +P.size > 0 ? clamp(+P.size, 0.3, 3) : 1;
    const c1 = hex(P.color, D[0]), c2 = hex(P.color2, D[1]), dk = mix(c1, hex(P.color3, D[2]), DKMIX);
    const fill = [dk, c1, c2];
    const loopFire = id === "fx_fire", len = root.fzDur[id] || 2;
    // 6.15: After Effects'te ateş dikişsiz döngü (tutuşma atlanır; alev 2 karede bir poz değiştirir, döngü tam poz sınırında kapanır); süre tam saniye
    const ring = loopFire && !!P.ring, LF = Math.max(2, Math.round(4 * p)) * FPS, S0 = 11;
    const dur = ring ? LF / FPS : loopFire ? 4 * p : len * p + 0.2, lum = P.lum === undefined || isNaN(+P.lum) ? 1 : clamp(+P.lum / 100, 0, 3);
    return {
      dur, name: NAMES[id] || id,
      draw(g, t, o) {
        const F = Math.floor(t * FPS + 0.001);
        paint(g, o, ring ? F % LF + S0 : F);
      }
    };
    function paint(g, o, F) {
        const tl = F / FPS / p;
        if (!loopFire && tl > len + 0.1) return;
        const R = root.fzEl(id, tl, F), k = o.H / 1080, s = k * size, cx = o.W / 2, cy = o.H / 2;
        if (D[3] > 0 && lum > 0) { // AE Glow yaklaşığı: Renk 1 tonunda yumuşak hâle
          g.shadowColor = c1; g.shadowBlur = D[3] * s * (0.6 + D[4]) * lum;
        }
        for (let tone = 0; tone < 3; tone++) {
          g.fillStyle = fill[tone];
          for (const G of R[tone]) { g.beginPath(); tracePoly(g, G, cx, cy, s); g.fill("nonzero"); }
        }
        g.shadowBlur = 0; g.shadowColor = "transparent";
    }
  }
  root.PRV_FXDEF = DEF; // v6: js/aecx.js varsayılan renkler
  (root.PRV_R = root.PRV_R || {}).fx = function (id, P) {
    try { if (!lib() || !DEF[id]) return null; return make(id, P || {}); } catch (e) { return null; }
  };

  // ---------------- Panel -> After Effects (6.15: her zaman video klip; Çizgi Efektler gibi AE.el ile yerleşir) ----------------
  // main.js apply() bunu çağırır: klip çizilir, Moraj.run({ cat: "el" }) ile içe aktarılır.
  async function run(id, P, onProgress) {
    const loop = id === "fx_fire"; if (loop) P = Object.assign({}, P, { ring: true });
    const H = root.FluxHost, C = root.PRCLIP;
    if (!H || !H.cep) return "ERR|NOHOST|";
    if (!C || C.CATS.indexOf("fx") < 0 || !C.supports("fx", id, P)) return "ERR|CLIP_NODE|";
    const r0 = String(await H.evalScript("Moraj.info()") || "");
    if (!/^OK\|/.test(r0)) return /^ERR\|/.test(r0) ? r0 : "ERR|EX|" + r0;
    let I; try { I = JSON.parse(r0.slice(3)); } catch (e) { return "ERR|EX|" + r0; }
    const W = Math.max(16, Math.round(+I.w || 1920)), Hh = Math.max(16, Math.round(+I.h || 1080)), fps = +I.fps || 30;
    const r = await C.render("fx", id, P, { W, H: Hh, fps, dir: I.cdir || I.dir, fmt: "mov" }, onProgress);
    if (!r || r.err) return (r && r.err) || "ERR|CLIP_RENDER|";
    const d = root.PRV_R.fx(id, P);
    const A = { cat: "el", id, file: r.path, seqImg: !!r.seqImg, dur: r.dur, fps, full: false, loop, op: P.op, name: P.name || (d ? d.name : id) };
    return String(await H.evalScript(`Moraj.run(${JSON.stringify(A)})`) || "ERR|EX|");
  }
  root.FluxFxClip = { run, DEF };
})(typeof window !== "undefined" ? window : globalThis);
