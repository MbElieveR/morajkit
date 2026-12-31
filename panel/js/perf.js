/* FLUX v6.9 — Performans. Panel çizimi monitör hızına değil sabit bir hıza bağlıdır (280 Hz ekranda da saniyede en çok 60 kare),
 * kullanılmayan panel uyur: animasyon, önizleme ve SVG süzgeçleri durur, ekran kartı Premiere / After Effects'e kalır.
 * Kip (Ayarlar → Performans): auto = sürekli önizleme 30 kare, full = 60 kare, eco = 20 kare ve yalnız üstüne gelinen kart oynar. */
(function (root) {
  "use strict";
  const KEY = "flux.perf", MS = { auto: 33, full: 16, eco: 50 }, MODES = ["auto", "full", "eco"];
  let mode = "auto"; try { const m = localStorage.getItem(KEY); if (MS[m]) mode = m; } catch (e) { }
  const raf0 = root.requestAnimationFrame.bind(root), caf0 = root.cancelAnimationFrame.bind(root), CAP = 15;
  // Tüm panel için kare tavanı: tek kuyruk, tek zamanlayıcı
  let Q = [], id = 0, at = -1e9, tm = 0, rf = 0;
  function flush(now) { rf = 0; at = now; const L = Q; Q = []; L.forEach((x) => { if (x.f) { try { x.f(now); } catch (e) { setTimeout(() => { throw e; }, 0); } } }); }
  const ask = () => { tm = 0; if (!rf) rf = raf0(flush); };
  root.requestAnimationFrame = function (f) { const x = { i: ++id, f }; Q.push(x); if (!tm && !rf) { const w = CAP - (performance.now() - at); if (w > 1.5) tm = setTimeout(ask, w - 1); else ask(); } return x.i; };
  root.cancelAnimationFrame = function (i) { const x = Q.find((y) => y.i === i); if (x) x.f = null; };

  let old = false; try { old = !!localStorage.getItem("moraj.v3"); } catch (e) { } // panel daha önce kullanıldı mı (js/whatsnew.js); main.js kaydetmeden bakılır
  const P = root.FluxPerf = {
    old,
    mode: () => mode, MODES, ms: () => MS[mode], idle: false,
    /** Sürekli dönen önizleme: kipin hızında bir sonraki kare. cancel(kimlik) ile durur */
    next(f, fast) { const x = { t: 0, r: 0 }; if (fast) x.r = root.requestAnimationFrame(f); else x.t = setTimeout(() => { x.t = 0; x.r = root.requestAnimationFrame(f); }, Math.max(0, MS[mode] - 10)); return x; },
    set(m) { if (!MS[m]) return; mode = m; try { localStorage.setItem(KEY, m); } catch (e) { } paint(); wake(); root.dispatchEvent(new Event("flux-perf")); },
    /** Klip üretilirken arayüze nefes: [çalışma ms, ara ms] */
    slice: () => (mode === "eco" ? [14, 10] : [26, 4]), cores: () => (mode === "eco" || (navigator.hardwareConcurrency || 4) <= 4 ? 2 : 3)
  };
  const doc = root.document, body = () => doc.body;
  let last = performance.now(), t1 = 0;
  const smil = () => { const s = doc.querySelector(".fx-defs"); if (!s || !s.pauseAnimations) return; const p = doc.querySelector('.pane.on[data-pane="look"], .pane.on[data-pane="bg"], .pane.on[data-pane="fav"]'), run = !!p && !P.idle; if (run) s.unpauseAnimations(); else s.pauseAnimations(); };
  function sleep(on) { if (P.idle === on) return; P.idle = on; body().classList.toggle("idle", on); smil(); if (!on) root.dispatchEvent(new Event("flux-wake")); }
  // İlk 8 saniyede uyunmaz: açılış animasyonu sürer
  function look() { t1 = 0; const w = performance.now() - last, lim = doc.hasFocus() ? 20000 : 4000; if (doc.hidden || (w >= lim && performance.now() > 8000)) { sleep(true); return; } smil(); t1 = setTimeout(look, 1500); }
  function wake() { last = performance.now(); if (P.idle) sleep(false); if (!t1) t1 = setTimeout(look, 1500); }
  function paint() {
    if (!body()) return; body().classList.toggle("eco", mode === "eco");
    const e = doc.getElementById("setPerf"), T = root.I18N && root.I18N[doc.documentElement.lang === "en" ? "en" : "tr"]; if (!e || !T || !T.perf) return;
    doc.getElementById("setL10").textContent = T.perf.t; e.innerHTML = MODES.map((m) => `<button data-pf="${m}" class="${m === mode ? "on" : ""}" title="${T.perf.d[m]}">${T.perf[m]}</button>`).join(""); doc.getElementById("setPerfN").textContent = T.perf.d[mode];
  }
  function init() {
    paint(); wake();
    ["mousemove", "mousedown", "keydown", "wheel", "touchstart"].forEach((e) => root.addEventListener(e, wake, { passive: true, capture: true })); root.addEventListener("focus", wake); doc.addEventListener("visibilitychange", () => { if (doc.hidden) sleep(true); else wake(); });
    const S = doc.getElementById("setPerf"); if (S) S.addEventListener("click", (e) => { const b = e.target.closest("[data-pf]"); if (b) { e.stopPropagation(); P.set(b.dataset.pf); } });
    new MutationObserver(paint).observe(doc.documentElement, { attributes: true, attributeFilter: ["lang"] }); void caf0;
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init); else init();
})(window);
