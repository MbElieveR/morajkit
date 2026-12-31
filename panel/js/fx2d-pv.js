/* FLUX — Elementler (2D efekt) kart önizlemesi. js/fx2d-lib.js'in çizimini SVG'ye döker; AE'deki şekil
 * ifadeleri aynı kütüphaneyi çalıştırdığı için önizleme = AE çıktısı. css/fx2d.css ile birlikte.
 * main.js: fxPV(p) -> window.fx2dPV(p, renk1, renk2). Kart .play iken 12 fps adımlı oynar (kare kare çizim),
 * değilse öğenin "poster" karesi görünür. Tempo: :root --fxp. Harici bağımlılık yok.
 */
(function () {
  if (typeof fzEl !== "function") return;
  // Gölge tonu hedefleri (jsx/fx.jsx DEF.dk ile aynı): gölge = karışım(Renk 1, hedef, 0.62)
  const DK = { fx_lightning: "#4B2BB0", fx_bolt: "#4B2BB0", fx_arc: "#3F2FA8", fx_dash: "#3A3AA6", fx_charge: "#1F6B2A", fx_fire: "#B0160C",
    fx_explosion: "#7A1208", fx_spark: "#B3260A", fx_impact: "#C2410C", fx_smoke: "#5F5A78", fx_dust: "#6B5A45", fx_splash: "#0D3A8A", fx_slash: "#3B4FA8" };
  const GLOW = { fx_lightning: 1, fx_bolt: 1, fx_arc: 1, fx_dash: 1, fx_charge: 1, fx_spark: 1, fx_slash: 1 };
  const SC = { fx_bolt: 0.088, fx_fire: 0.094, fx_dust: 0.098 }, FPS = 12;
  const rgb = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); const n = m ? parseInt(m[1], 16) : 0xffffff; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (a, b, u) => { const A = rgb(a), B = rgb(b); return "#" + A.map((x, i) => Math.round(x + (B[i] - x) * u).toString(16).padStart(2, "0")).join(""); };
  const f1 = (x) => Math.round(x * 10) / 10;
  function pathD(g) {
    const v = g.v, n = v.length, T = fzTan(g), I = T[0], O = T[1];
    let s = "M" + f1(v[0][0]) + " " + f1(v[0][1]);
    const seg = (i, j) => { s += "C" + f1(v[i][0] + O[i][0]) + " " + f1(v[i][1] + O[i][1]) + " " + f1(v[j][0] + I[j][0]) + " " + f1(v[j][1] + I[j][1]) + " " + f1(v[j][0]) + " " + f1(v[j][1]); };
    for (let i = 1; i < n; i++) seg(i - 1, i);
    if (g.c) { seg(n - 1, 0); s += "Z"; }
    return s;
  }
  // Her çokgen ayrı <path>: çakışan alt yollar ters yönlü olursa delik açmasın
  function frame(id, t, F) {
    const R = fzEl(id, t, F);
    return R.map((L, k) => L.map((g) => `<path class="z${k}" d="${pathD(g)}"/>`).join("")).join("");
  }
  window.fx2dFrame = frame;
  const poster = (id) => frame(id, fzPoster[id] || 0.3, 0);
  window.fx2dPV = (p, a, b) => {
    const d = mix(a, DK[p.id] || "#202020", 0.62);
    return `<div class="pv efx fz fz-${p.pv}${GLOW[p.id] ? " fzglow" : ""}" data-fz="${p.id}" style="--fa:${a};--fb:${b};--fd:${d}"><svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid meet"><g class="fxsz"><g class="fzg" transform="translate(80 45) scale(${SC[p.id] || 0.1})">${poster(p.id)}</g></g></svg></div>`;
  };
  // Özel renk değişince açık kartları yeniden renklendir (yalnız CSS değişkenleri)
  window.fx2dRecolor = (a, b) => {
    document.querySelectorAll(".pv.fz").forEach((el) => { const id = el.dataset.fz; el.style.setProperty("--fa", a); el.style.setProperty("--fb", b); el.style.setProperty("--fd", mix(a, DK[id] || "#202020", 0.62)); });
  };

  // ---- 12 fps oynatıcı: .play eklendiği an sıfırdan başlar ----
  const start = new WeakMap(), live = new Set();
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  new MutationObserver((ms) => {
    for (const m of ms) { const el = m.target; if (el.classList && el.classList.contains("fz") && el.classList.contains("play")) start.set(el, performance.now()); }
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["class"] });
  function tick() {
    if (document.hidden || reduce || (window.FluxPerf && window.FluxPerf.idle)) return;
    const on = document.querySelectorAll(".pv.fz.play"); if (!on.length && !live.size) return;
    const now = performance.now();
    let pace = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--fxp")) || 1;
    for (const el of Array.from(live)) {
      if (!el.isConnected || !el.classList.contains("play")) { live.delete(el); if (el.isConnected) { const g = el.querySelector(".fzg"); if (g) g.innerHTML = poster(el.dataset.fz); } }
    }
    on.forEach((el) => {
      if (!start.has(el)) start.set(el, now);
      live.add(el);
      const ms = now - start.get(el), F = Math.floor(ms / 1000 * FPS), t = F / FPS / pace, id = el.dataset.fz;
      if (el._fzF === F) return;
      el._fzF = F;
      const g = el.querySelector(".fzg");
      if (g) g.innerHTML = id === "fx_fire" || t <= (fzDur[id] || 2) + 0.1 ? frame(id, t, F) : "";
    });
  }
  setInterval(tick, 1000 / FPS);
})();
