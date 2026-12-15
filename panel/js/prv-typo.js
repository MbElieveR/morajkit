/* FLUX v5.3 — Tipografi setleri (js/prv-typo.js)
 * Tek tanım (js/presets.js MORAJ.typo) -> panel kart önizlemesi + Premiere "Hazır Klip" (tools/PRCLIP-API.md, PRV_R.text sarmalanır)
 * + After Effects payload'ı (P.typo; jsx/typo.jsx aynı yerleşim ve zamanlama formüllerini ifade olarak yazar).
 * Yerleşim: öğeler alt alta; yazı satırının çapası taban çizgisi (üstü fs*ASC, altı fs*DSC), çizginin çapası ortası.
 * Blok karenin ortasına; en geniş yazı kare genişliğinin %86'sını aşarsa tüm blok küçülür (AE: Kontrol null ölçeği).
 * Zamanlama (sn): giriş öğe başına dl..dl+du (tempo çarpanı sp), çıkış sondan TO önce, öğe başına OST kademeli, ODU sürer.
 * draw saftır: aynı (t, o) aynı kareyi verir.
 */
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  const R = (root.PRV_R = root.PRV_R || {});
  const K = () => root.MORAJ || {};

  // ---------------- Ortak sabitler (jsx/typo.jsx T.C ile AYNI tutulmalı) ----------------
  const C = { RISE: 1.35, MT: 1.02, MB: 0.32, UP_I: 0.5, UP_O: 0.35, FADE: 0.18, TRK_I: 450, TRK_O: 250, CH_I: 0.55, CH_ST: 0.035,
    ASC: 0.74, DSC: 0.26, FIT: 0.86, ODU: 0.55, OST: 0.08 };
  const cl = (x) => (x > 0 ? (x < 1 ? x : 1) : 0);
  const eo = (u) => 1 - Math.pow(1 - cl(u), 5);   // giriş: quint ease-out
  const ei = (u) => { u = cl(u); return u * u * u; }; // çıkış: cubic ease-in
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const HEX = /^#?([0-9a-f]{6})$/i;
  const hex = (v, d) => { const m = HEX.exec(String(v || "").trim()); return m ? "#" + m[1].toUpperCase() : d; };

  // ---------------- Tanım -> çözülmüş set (payload P.typo) ----------------
  const setOf = (id) => ((K().typo || {}).sets || []).find((s) => s.id === id) || null;
  const isTypo = (id) => !!setOf(id);
  // Şablon yazısı (Yazı sekmesindeki alan) başlık satırlarına: "|" satır böler; tek parça uzunsa iki dengeli satıra bölünür
  function tplLines(tpl, nH) {
    let parts = String(tpl || "").split("|").map((x) => x.trim()).filter(Boolean);
    if (!parts.length) return null;
    if (parts.length === 1 && nH > 1 && parts[0].length > 16 && /\s/.test(parts[0])) {
      const w = parts[0].split(/\s+/), half = parts[0].length / 2;
      let a = "", i = 0;
      while (i < w.length - 1 && (a + " " + w[i]).trim().length <= half + 2) { a = (a + " " + w[i]).trim(); i++; }
      if (!a) { a = w[0]; i = 1; }
      parts = [a, w.slice(i).join(" ")];
    }
    if (parts.length > nH) parts = parts.slice(0, nH - 1).concat([parts.slice(nH - 1).join(" ")]);
    return parts;
  }
  // o: { lang, tpl (kullanıcının yazdığı, boşsa set metni), acc, ink, pace ({ ld }) }
  function resolve(id, o) {
    const s = setOf(id); if (!s) return null;
    o = o || {};
    const W = (K().typo || {}).W || {}, en = o.lang === "en";
    const ink = hex(o.ink, "#FFFFFF"), acc = hex(o.acc, "#ACDB3C");
    let items = s.items.map((it) => Object.assign({}, it));
    const H = items.filter((it) => it.h), parts = tplLines(o.tpl, H.length);
    if (parts && H.length) {
      H.forEach((it, i) => { if (i < parts.length) it._x = parts[i]; else it._drop = 1; });
      items = items.filter((it) => !it._drop);
    }
    const sp = clamp((Number(o.pace && o.pace.ld) || 0.95) / 0.95, 0.7, 1.35);
    const out = {
      v: 1, id, name: s.tr, al: s.al === "l" ? "l" : "c", D: Number(s.D) || 5, sp: +sp.toFixed(3), ink, acc,
      items: items.map((it) => {
        const r = { k: it.k === "r" ? "r" : "t", n: it.n, a: it.a || (it.k === "r" ? "wipe" : "up"), dl: +(it.dl || 0), du: +(it.du || 0.9), g: +(it.g || 0),
          o: it.o === undefined ? 1 : +it.o, c: it.c === "acc" ? acc : ink, ck: it.c === "acc" ? "acc" : "ink" };
        if (r.k === "t") {
          const w = W[it.w] || W.Bold || [700, "ZTHakimi-Bold"];
          Object.assign(r, { x: it._x !== undefined ? it._x : (en ? it.en : it.tr), wn: it.w, w: w[0], ps: w[1], fam: w[2] || "", fs: +it.fs, trk: +(it.trk || 0), ac: +(it.ac || 0) });
        } else Object.assign(r, { len: +(it.len || 0), full: +(it.full || 0), th: +(it.th || 2) });
        return r;
      }),
      bar: s.bar ? { th: +s.bar.th, gap: +s.bar.gap, c: s.bar.c === "acc" ? acc : ink, ck: s.bar.c === "acc" ? "acc" : "ink", dl: +(s.bar.dl || 0), du: +(s.bar.du || 0.8) } : null
    };
    return out;
  }

  // ---------------- Zamanlama ----------------
  // Girişin bittiği an (tüm öğeler yerinde), çıkışın toplam süresi
  function inEnd(S) { let e = 0; S.items.forEach((it) => { e = Math.max(e, (it.dl + it.du) * S.sp); }); if (S.bar) e = Math.max(e, (S.bar.dl + S.bar.du) * S.sp); return e; }
  const outLen = (S) => ((S.items.length - 1) * C.OST + C.ODU) * S.sp;
  // Ölçüm anı (AE sourceRectAtTime): girişten sonra; yalnız çıkışta başlangıç
  const holdT = (S, mode) => (mode === "out" ? 0 : inEnd(S) + 0.02);
  function phase(S, dl, du, idx, t, T, mode) {
    const pin = mode === "out" ? 1 : eo((t - dl * S.sp) / (du * S.sp));
    const pout = mode === "in" ? 1 : 1 - ei((t - (T - outLen(S) + idx * C.OST * S.sp)) / (C.ODU * S.sp));
    return [pin, pout];
  }
  // Öğe durumu: dy (fs oranı, + aşağı), op (0..1), trk (ek harf aralığı, 1/1000 em), sx (çizgi ölçeği)
  function state(S, idx, t, T, mode) {
    const it = S.items[idx], q = phase(S, it.dl, it.du, idx, t, T, mode), pin = q[0], pout = q[1];
    const r = { pin, pout, dy: 0, op: 1, trk: 0, sx: 1 };
    switch (it.a) {
      case "rise": r.dy = C.RISE * (1 - pin) - C.RISE * (1 - pout); r.op = cl(pin * 4) * cl(pout * 4); break;
      case "track": r.trk = C.TRK_I * (1 - pin) + C.TRK_O * (1 - pout); r.op = pin * pout; break;
      case "fade": r.dy = C.FADE * (1 - pin) - C.FADE * (1 - pout); r.op = pin * pout; break;
      case "chars": r.dy = -C.UP_O * (1 - pout); r.op = pout; break; // giriş harf harf (charIn)
      case "wipe": r.sx = pin * pout; r.op = 1; break;
      default: r.dy = C.UP_I * (1 - pin) - C.UP_O * (1 - pout); r.op = pin * pout;
    }
    r.op *= it.o;
    return r;
  }
  // "chars": i. harfin giriş miktarı (0 gizli .. 1 yerinde); i = textIndex - 1 (boşluklar dahil)
  function charIn(S, idx, i, t, mode) {
    if (mode === "out") return 1;
    const it = S.items[idx];
    return eo((t - (it.dl + i * C.CH_ST) * S.sp) / (it.du * S.sp));
  }
  function barState(S, t, T, mode) { const b = S.bar, q = phase(S, b.dl, b.du, 0, t, T, mode); return q[0] * q[1]; }

  // ---------------- Yerleşim (tuval) ----------------
  let MC = null;
  function mctx() {
    if (MC) return MC;
    let c = null;
    try { c = document.createElement("canvas"); } catch (e) { c = null; }
    if (!c && typeof OffscreenCanvas !== "undefined") c = new OffscreenCanvas(8, 8);
    MC = c.getContext("2d");
    return MC;
  }
  const famOf = (it, base) => (it.fam ? `"${it.fam}", ` : "") + base;
  function layout(S, o) {
    const k = Math.min(o.W, o.H) / 1080, base = o.font || '"Hakimi", "Segoe UI", system-ui, sans-serif';
    let ready = "";
    try { ready = root.document && document.fonts ? document.fonts.status + document.fonts.size : ""; } catch (e) { ready = ""; }
    const key = JSON.stringify([S, o.W, o.H, base, ready]);
    if (layout.c && layout.c.key === key) return layout.c.L;
    const m = mctx(), L = { k, items: [], mw: 0 };
    S.items.forEach((it) => {
      if (it.k !== "t") { L.items.push({ up: it.th * k / 2, dn: it.th * k / 2 }); return; }
      const fs = it.fs * k, font = `${it.w} ${fs.toFixed(2)}px ${famOf(it, base)}`;
      m.font = font;
      const cs = Array.from(it.x || ""), xs = [];
      let pre = "", word = 0, prevSp = true; const wd = [];
      cs.forEach((c) => { xs.push(m.measureText(pre).width); pre += c; const sp = /\s/.test(c); if (!sp && prevSp && xs.length > 1) word++; prevSp = sp; wd.push(sp ? -1 : word + 1); });
      const adv = m.measureText(pre).width, trk = it.trk / 1000 * fs, w = adv + Math.max(0, cs.length - 1) * trk;
      L.items.push({ font, fs, cs, xs, wd, adv, w, up: fs * C.ASC, dn: fs * C.DSC });
      L.mw = Math.max(L.mw, w);
    });
    // Dikey yığın (ortalanmış)
    let y = L.items.length ? L.items[0].up : 0;
    L.items.forEach((q, i) => { if (i) y += L.items[i - 1].dn + S.items[i - 1].g * k + q.up; q.y = y; });
    const tot = L.items.length ? y + L.items[L.items.length - 1].dn : 0;
    L.items.forEach((q) => { q.y -= tot / 2; });
    L.tot = tot;
    L.mw = Math.max(L.mw, 1);
    L.xl = S.al === "l" ? -L.mw / 2 : 0;
    // çizgi uzunlukları
    S.items.forEach((it, i) => { if (it.k === "r") L.items[i].len = it.full ? L.mw * it.full : it.len * k; });
    layout.c = { key, L };
    return L;
  }

  // ---------------- Çizim ----------------
  function drawSet(g, S, t, o, mode, zoom) {
    const L = layout(S, o), k = L.k, T = o.dur;
    let fit = Math.min(1, C.FIT * o.W / L.mw);
    if (zoom) fit = Math.min(zoom, C.FIT * o.W / (L.mw + (S.bar ? (S.bar.gap + S.bar.th) * k * 2 : 0)), 0.84 * o.H / Math.max(1, L.tot));
    g.save();
    g.translate(o.W / 2, o.H / 2);
    g.scale(fit, fit);
    if (S.bar) {
      const s = barState(S, t, T, mode), b = S.bar, x = L.xl - (b.gap + b.th) * k;
      if (s > 0.001) { g.fillStyle = b.c; g.fillRect(x, -L.tot / 2, b.th * k, L.tot * s); }
    }
    S.items.forEach((it, i) => {
      const q = L.items[i], st = state(S, i, t, T, mode);
      if (it.k === "r") {
        if (st.sx <= 0.001 || st.op <= 0.001) return;
        const w = q.len * st.sx, h = it.th * k, x = S.al === "l" ? L.xl : -w / 2;
        g.globalAlpha = st.op; g.fillStyle = it.c; g.fillRect(x, q.y - h / 2, w, h); g.globalAlpha = 1;
        return;
      }
      if (st.op <= 0.001 || !q.cs.length) return;
      const ext = st.trk / 1000 * q.fs, trk = it.trk / 1000 * q.fs + ext, w = q.adv + Math.max(0, q.cs.length - 1) * trk;
      const x0 = S.al === "l" ? L.xl : -w / 2, by = q.y + st.dy * q.fs;
      g.save();
      if (it.a === "rise") { g.beginPath(); g.rect(-o.W * 4, q.y - C.MT * q.fs, o.W * 8, (C.MT + C.MB) * q.fs); g.clip(); }
      g.font = q.font; g.textBaseline = "alphabetic"; g.textAlign = "left";
      q.cs.forEach((c, ci) => {
        if (/\s/.test(c)) return;
        let a = st.op, cy = by;
        if (it.a === "chars") { const e = charIn(S, i, ci, t, mode); a *= e; cy += C.CH_I * q.fs * (1 - e); }
        if (a <= 0.002) return;
        g.globalAlpha = Math.min(1, a);
        g.fillStyle = it.ac && q.wd[ci] === it.ac ? S.acc : it.c;
        g.fillText(c, x0 + q.xs[ci] + ci * trk, cy);
      });
      g.restore();
    });
    g.restore();
  }

  // ---------------- Lisanslı ince / ağır ağırlıklar (yoksa en yakın genel ağırlık) ----------------
  let fontBase = "fonts/";
  try {
    const cs = root.document && document.currentScript && document.currentScript.src;
    if (cs) fontBase = cs.replace(/[^/]*$/, "") + "../fonts/";
  } catch (e) { }
  const LIC = [["Hakimi", "100", "lic_hakimi-100"], ["Hakimi", "200", "lic_hakimi-200"], ["Hakimi", "900", "lic_hakimi-900"],
    ["Hakimi Hairline", "100", "lic_hakimi-hairline"], ["Hakimi ExtraBlack", "900", "lic_hakimi-950"]];
  let fontsP = null;
  function loadFonts(base) {
    if (fontsP) return fontsP;
    if (!root.document || !document.fonts || typeof FontFace === "undefined") return (fontsP = Promise.resolve(0));
    base = base || fontBase;
    fontsP = Promise.all(LIC.map((f) => new FontFace(f[0], `url("${base}${f[2]}.woff2") format("woff2")`, { weight: f[1] }).load()
      .then((ff) => { document.fonts.add(ff); return 1; }).catch(() => 0)))
      .then((r) => { layout.c = null; return r.reduce((a, b) => a + b, 0); });
    return fontsP;
  }
  // Genel Hakimi ağırlıklarını da yükle (ilk çizimde ölçü kaymasın)
  function warm() {
    try { if (root.document && document.fonts) [300, 400, 500, 600, 700, 800].forEach((w) => document.fonts.load(`${w} 40px "Hakimi"`).catch(() => null)); } catch (e) { }
    return loadFonts();
  }

  // ---------------- PRCLIP renderer (PRV_R.text sarmalanır) ----------------
  function def(id, P) {
    P = P || {};
    const S = P.typo && P.typo.items ? P.typo : resolve(id, { lang: P.lang });
    if (!S) return null;
    const mode = P.mode === "out" || P.mode === "both" ? P.mode : "in";
    return { dur: S.D, T: inEnd(S), draw(g, t, o) { drawSet(g, S, t, o, mode, 0); } };
  }
  const base = R.text;
  R.text = function (id, P) { if (isTypo(id)) return def(id, P); return typeof base === "function" ? base(id, P) : null; };

  // ---------------- Panel kartı ----------------
  const PV = { W: 640, H: 360 };
  const pvDur = (S) => inEnd(S) + 1.1 + outLen(S);
  function pvSpec(id) {
    const st = (() => { try { return JSON.parse(localStorage.getItem("moraj.v3") || "{}"); } catch (e) { return {}; } })();
    return resolve(id, { lang: st.lang || "tr", acc: st.txtAcc, tpl: "", pace: { ld: 0.95 } });
  }
  function paint(cv, S, t, dur) {
    // Kartın gerçek en-boy oranı (esnetme yok), en çok 2x çözünürlük
    try {
      const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, root.devicePixelRatio || 1);
      if (w > 20 && h > 20) { const W = Math.round(w * dpr), H = Math.round(h * dpr); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } }
    } catch (e) { }
    const g = cv.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    const fam = (() => { try { return getComputedStyle(document.documentElement).getPropertyValue("--fp").trim(); } catch (e) { return ""; } })();
    drawSet(g, S, t, { W: cv.width, H: cv.height, fps: 30, dur, font: fam || undefined }, "both", 1.7);
  }
  const live = new WeakMap();
  function still(pv) {
    const cv = pv.querySelector("canvas"), S = pvSpec(pv.dataset.ty);
    if (!cv || !S) return;
    paint(cv, S, inEnd(S) + 0.3, pvDur(S));
  }
  function start(pv) {
    stop(pv);
    const cv = pv.querySelector("canvas"), S = pvSpec(pv.dataset.ty);
    if (!cv || !S) return;
    const dur = pvDur(S), t0 = performance.now();
    const step = (now) => {
      const t = (now - t0) / 1000;
      if (t >= dur) { paint(cv, S, dur - 1e-3, dur); live.delete(pv); return; }
      paint(cv, S, t, dur);
      live.set(pv, requestAnimationFrame(step));
    };
    live.set(pv, requestAnimationFrame(step));
  }
  function stop(pv) { const r = live.get(pv); if (r) cancelAnimationFrame(r); live.delete(pv); }
  function pvHTML(p) { return `<div class="pv txt typo" data-ty="${p.id}"><canvas class="tyc" width="${PV.W}" height="${PV.H}"></canvas></div>`; }
  function loopMs(p) { const S = pvSpec(p.id); return S ? Math.round(pvDur(S) * 1000) + 700 : 4000; }
  function mount() {
    if (!root.document || !root.MutationObserver) return;
    const scan = (n) => { if (n.nodeType !== 1) return; if (n.matches && n.matches(".pv.typo")) still(n); if (n.querySelectorAll) n.querySelectorAll(".pv.typo").forEach(still); };
    const mo = new MutationObserver((ms) => ms.forEach((m) => {
      if (m.type === "childList") m.addedNodes.forEach(scan);
      else if (m.type === "attributes" && m.target.matches && m.target.matches(".pv.typo")) {
        if (m.target.classList.contains("play")) start(m.target); else { stop(m.target); still(m.target); }
      }
    }));
    const go = () => { mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] }); scan(document.body); };
    if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
    warm().then(() => { document.querySelectorAll(".pv.typo").forEach((pv) => { if (!live.has(pv)) still(pv); }); });
  }
  // main.js payload(): AE + Premiere aynı çözülmüş tanımı alır
  function payload(id, S0) {
    S0 = S0 || {};
    return resolve(id, { lang: S0.lang, tpl: S0.tpl, acc: S0.txtAcc, ink: "#FFFFFF", pace: S0.pace });
  }

  root.FluxTypo = { C, resolve, isTypo, state, charIn, barState, inEnd, outLen, holdT, layout, drawSet, def, pvHTML, loopMs, payload, loadFonts, warm, still, PV };
  if (root.document && !root.FLUX_TYPO_NOMOUNT) mount();
})();
