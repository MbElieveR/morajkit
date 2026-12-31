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
  /* ---- v5.5 prcust: Özelleştir değerleri (P.cx) + yazı tipi çözümü + PRV_PARAMS ortak alanları
   *      (prv-text / prv-typo / prv-shape / prv-counter / prv-loc dosyalarında birebir aynı blok) ---- */
  const CX = root.PRV_CX || (root.PRV_CX = (function () {
    const HW = { hairline: [100, "Hakimi Hairline"], thin: [100], extralight: [200], ultralight: [200], light: [300], regular: [400], book: [400], normal: [400], roman: [400],
      medium: [500], demibold: [600], semibold: [600], bold: [700], extrabold: [800], ultrabold: [800], heavy: [800], black: [900], extrablack: [900, "Hakimi ExtraBlack"], ultrablack: [900, "Hakimi ExtraBlack"] };
    const has = (P, k) => !!(P && P.cx && typeof P.cx === "object" && P.cx[k] !== undefined && P.cx[k] !== null);
    const get = (P, k, d) => (has(P, k) ? P.cx[k] : d);
    const num = (P, k, d, lo, hi) => {
      let v = has(P, k) && P.cx[k] !== "" ? Number(P.cx[k]) : Number(d);
      if (!isFinite(v)) v = Number(d) || 0;
      if (lo !== undefined) v = Math.max(lo, v); if (hi !== undefined) v = Math.min(hi, v);
      return v;
    };
    const hex6 = (v) => { const s = String(v || "").trim(); return /^#?[0-9a-f]{6}$/i.test(s) ? ("#" + s.replace(/^#/, "")).toUpperCase() : ""; };
    const col = (P, k, d) => hex6(get(P, k, "")) || hex6(d) || d;
    const bool = (P, k, d) => { const v = get(P, k, d); return v === true || v === 1 || v === "1" || v === "on" || v === "true"; };
    // Yazı tipi değeri -> { w, fam (CSS aile listesi, sonda base), it (italik), ps }
    //   "ZTHakimi-Black" / "Hakimi Bold" (Hakimi ağırlıkları + lisanslı alt kümeler) | sistem fontu "Arial-BoldMT", "Segoe UI Semibold", "Georgia"
    const STY = /[-\s]?(Hairline|Thin|ExtraLight|UltraLight|Light|Regular|Book|Normal|Roman|Medium|DemiBold|SemiBold|Bold|ExtraBold|UltraBold|Heavy|Black|ExtraBlack|UltraBlack)?[-\s]?(Italic|Oblique)?$/i;
    function font(v, base, dw) {
      base = base || '"Hakimi", "Segoe UI", sans-serif';
      const s = String(v || "").replace(/["\;{}]/g, "").trim();
      if (!s) return { w: dw || 700, fam: base, it: false, ps: "" };
      const h = /^(?:ZT)?Hakimi(?:[-\s]?([A-Za-z]+))?$/i.exec(s);
      if (h) { const q = HW[String(h[1] || "regular").toLowerCase()] || HW.regular; return { w: q[0], fam: (q[1] ? `"${q[1]}", ` : "") + '"Hakimi", ' + base, it: false, ps: s }; }
      const t = s.replace(/(MT|PS)$/, ""), m = STY.exec(t), styled = !!(m && (m[1] || m[2]));
      const fam = styled ? t.slice(0, m.index).trim() : t, q = (m && m[1] && HW[m[1].toLowerCase()]) || [styled ? 400 : (dw || 400)];
      return { w: q[0], fam: `"${s}", ` + (fam && fam !== s ? `"${fam}", ` : "") + base, it: !!(m && m[2]), ps: s };
    }
    const css = (f, px) => `${f.it ? "italic " : ""}${f.w} ${(+px).toFixed(2)}px ${f.fam}`;
    // Ortak "Genel" alanları: animasyon modu, hız, opaklık (hız / opaklık js/prclip.js'te uygulanır)
    function gen(P, o) {
      o = o || {};
      const G = { g: "Genel", ge: "General" }, out = [];
      if (!o.noMode) out.push(Object.assign({ k: "mode", t: "select", tr: "Animasyon", en: "Animation", opts: [["in", "Giriş", "In"], ["both", "Giriş + Çıkış", "In + Out"]],
        def: P && (P.mode === "both" || P.mode === "out" || P.out === true) ? "both" : "in" }, G));
      out.push(Object.assign({ k: "spd", t: "num", tr: "Hız", en: "Speed", def: 100, min: 25, max: 400, step: 5, unit: "%" }, G));
      out.push(Object.assign({ k: "op", t: "num", tr: "Opaklık", en: "Opacity", def: 100, min: 0, max: 100, step: 1, unit: "%" }, G));
      return out;
    }
    // P.cx.mode -> P.mode (renderer'lar eski alanı okur)
    const mode = (P, d) => { const m = get(P, "mode", d); return m === "both" || m === "out" ? m : "in"; };
    return { has, get, num, col, bool, font, css, gen, mode, hex6, HW };
  })());
  const PRM = (root.PRV_PARAMS = root.PRV_PARAMS || {});
  /* ---- v5.5 prcust ortak blok sonu ---- */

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
  const setOf = (id) => { const T = K().typo || {}; return (T.sets || []).concat(T.combo || []).find((s) => s.id === id) || null; };
  const TB = () => root.FluxTbg, isTbg = (id) => !!(TB() && TB().is(id)); // v6.3 tipografik arka planlar (js/prv-typobg.js)
  const isTypo = (id) => !!setOf(id) || isTbg(id);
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
          ["rw", "rg", "dx", "rt", "z", "st"].forEach((q) => { if (it[q]) r[q] = +it[q]; }); // v6.3 font birleşimleri
          if (w[3]) r.mx = w[3]; if (w[4]) { r.alt = w[4][0]; r.fam2 = w[4][1]; } if (w[5]) r.itl = 1;
        } else Object.assign(r, { len: +(it.len || 0), full: +(it.full || 0), th: +(it.th || 2) });
        return r;
      }),
      big: s.big || undefined, // v6.3.1: AE yazı boyu çarpanı (önizlemenin 1,6 katıyla aynı)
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
  const ss = (u) => { u = cl(u); return u * u * (3 - 2 * u); };
  const M = (it, i) => (it.mx ? it.mx[i] : [C.ASC, C.DSC, C.MT, C.MB][i]);
  // Öğe durumu: dy (fs oranı, + aşağı), op (0..1), trk (ek harf aralığı, 1/1000 em), sx (çizgi ölçeği)
  function state(S, idx, t, T, mode) {
    const it = S.items[idx], q = phase(S, it.dl, it.du, idx, t, T, mode), pin = q[0], pout = q[1];
    const r = { pin, pout, dy: 0, op: 1, trk: 0, sx: 1 };
    switch (it.a) {
      case "rise": r.dy = C.RISE * (1 - pin) - C.RISE * (1 - pout); r.op = cl(pin * 4) * cl(pout * 4); break;
      case "track": r.trk = C.TRK_I * (1 - pin) + C.TRK_O * (1 - pout); r.op = pin * pout; break;
      case "fade": r.dy = C.FADE * (1 - pin) - C.FADE * (1 - pout); r.op = pin * pout; break;
      case "chars": r.dy = -C.UP_O * (1 - pout); r.op = pout; break; // giriş harf harf (charIn)
      case "write": r.pin = mode === "out" ? 1 : ss((t - it.dl * S.sp) / (it.du * S.sp)); r.op = pout; break; // soldan yazılma
      case "pop": r.sc = 1 + 0.45 * (1 - pin); r.op = cl(pin * 3) * pout; break;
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
  const PUNCT = /[.,:;!?¿¡'"“”‘’`´()[\]{}«»…—–\-_/\\|*+=&%$#@^~<>]+/g; // v5.5: vurgulu kelime karşılaştırması (eski Chromium: \p{} yok)
  let MC = null;
  function mctx() {
    if (MC) return MC;
    let c = null;
    try { c = document.createElement("canvas"); } catch (e) { c = null; }
    if (!c && typeof OffscreenCanvas !== "undefined") c = new OffscreenCanvas(8, 8);
    MC = c.getContext("2d");
    return MC;
  }
  const famOf = (it, base) => (it.fv ? CX.font(it.fv, base, it.w).fam : (it.fam ? `"${it.fam}", ` : "") + (it.fam2 ? `"${it.fam2}", ` : "") + base);
  const fontOf = (it, fs, base) => (it.fv ? CX.css(CX.font(it.fv, base, it.w), fs) : `${it.itl ? "italic " : ""}${it.w} ${fs.toFixed(2)}px ${famOf(it, base)}`);
  function layout(S, o) {
    const k = Math.min(o.W, o.H) / 1080 * 1.6, base = o.font || '"Hakimi", "Segoe UI", system-ui, sans-serif';
    let ready = "";
    try { ready = root.document && document.fonts ? document.fonts.status + document.fonts.size : ""; } catch (e) { ready = ""; }
    const key = JSON.stringify([S, o.W, o.H, base, ready]);
    if (layout.c && layout.c.key === key) return layout.c.L;
    const m = mctx(), L = { k, items: [], mw: 0 };
    S.items.forEach((it) => {
      if (it.k !== "t") { L.items.push({ up: it.th * k / 2, dn: it.th * k / 2 }); return; }
      const fs = it.fs * k, font = fontOf(it, fs, base);
      m.font = font;
      const cs = Array.from(it.x || ""), xs = [];
      let pre = "", word = 0, prevSp = true; const wd = [];
      cs.forEach((c) => { pre += c; xs.push(m.measureText(pre).width - m.measureText(c).width); const sp = /\s/.test(c); if (!sp && prevSp && xs.length > 1) word++; prevSp = sp; wd.push(sp ? -1 : word + 1); });
      // v5.5 prcust: harfin ait olduğu kelime (vurgulu kelime eşleşmesi için, noktalama hariç, küçük harf)
      const words = String(it.x || "").split(/\s+/).filter(Boolean).map((w) => w.replace(PUNCT, "").toLocaleLowerCase("tr"));
      const adv = m.measureText(pre).width, trk = it.trk / 1000 * fs, w = adv + Math.max(0, cs.length - 1) * trk;
      L.items.push({ font, fs, cs, xs, wd, adv, w, up: fs * M(it, 0), dn: fs * M(it, 1), words });
    });
    // Satırlar: rw 1 olan öğe öncekiyle aynı satırda (v6.3). Dikey yığın ortalanır.
    const n = S.items.length; let y = 0, pd = 0, pg = 0, j = 0;
    while (j < n) {
      let e = j, U = 0, D = 0, w = 0; while (e + 1 < n && S.items[e + 1].rw) e++;
      for (let q = j; q <= e; q++) { U = Math.max(U, L.items[q].up); D = Math.max(D, L.items[q].dn); w += (L.items[q].w || 0) + (q < e ? (S.items[q].rg || 0) * k : 0); }
      y += (j ? pd + pg : 0) + U;
      let x = -w / 2;
      for (let q = j; q <= e; q++) { const I = L.items[q]; I.y = y; I.xl = x - (-w / 2); I.xc = x + (I.w || 0) / 2; x += (I.w || 0) + (S.items[q].rg || 0) * k; }
      if (S.items[j].k === "t") L.mw = Math.max(L.mw, w);
      pd = D; pg = S.items[e].g * k; j = e + 1;
    }
    const tot = n ? y + pd : 0;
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
  // Tek parça yazı (bitişik el yazısı / kontur). "write": yumuşak kenarlı maske soldan sağa açılır (AE: FLUX Yazma maskesi)
  let WC = null;
  function whole(g, it, q, st, x0, by, k) {
    const paint1 = (c, x, y) => {
      c.font = q.font; c.textBaseline = "alphabetic"; c.textAlign = "left";
      try { c.letterSpacing = (it.trk / 1000 * q.fs).toFixed(2) + "px"; } catch (e) { }
      if (it.st) { c.strokeStyle = it.c; c.lineWidth = it.st * k; c.lineJoin = "round"; c.strokeText(it.x, x, y); } else { c.fillStyle = it.c; c.fillText(it.x, x, y); }
      try { c.letterSpacing = "0px"; } catch (e) { }
    };
    g.globalAlpha = Math.min(1, st.op);
    if (it.a !== "write" || st.pin >= 0.999) { paint1(g, x0, by); g.globalAlpha = 1; return; }
    if (st.pin <= 0.001) { g.globalAlpha = 1; return; }
    const pad = 0.6 * q.fs, w = q.w + 2 * pad, h = 2.6 * q.fs, m = g.getTransform ? g.getTransform() : null, z = m ? Math.min(2, Math.max(0.2, Math.sqrt(m.a * m.a + m.b * m.b))) : 1;
    WC = WC || document.createElement("canvas"); WC.width = Math.max(2, Math.ceil(w * z)); WC.height = Math.max(2, Math.ceil(h * z));
    const c = WC.getContext("2d"); c.setTransform(z, 0, 0, z, 0, 0); c.clearRect(0, 0, w, h);
    paint1(c, pad, 1.6 * q.fs);
    const f = 0.5 * q.fs, X = (w + f) * st.pin, gr = c.createLinearGradient(X - f, 0, X, 0);
    gr.addColorStop(0, "#000"); gr.addColorStop(1, "rgba(0,0,0,0)");
    c.globalCompositeOperation = "destination-in"; c.fillStyle = gr; c.fillRect(0, 0, w, h); c.globalCompositeOperation = "source-over";
    g.drawImage(WC, x0 - pad, by - 1.6 * q.fs, w, h); g.globalAlpha = 1;
  }
  function drawSet(g, S, t, o, mode, zoom) {
    const L = layout(S, o), k = L.k, T = o.dur;
    let fit = Math.min(1, C.FIT * o.W / (L.mw + (S.bar ? (S.bar.gap + S.bar.th) * k * 2 : 0)), 0.9 * o.H / Math.max(1, L.tot)); // v5.18: 1.6 kat (şablonlarla aynı)
    if (zoom) fit = Math.min(zoom, C.FIT * o.W / (L.mw + (S.bar ? (S.bar.gap + S.bar.th) * k * 2 : 0)), 0.84 * o.H / Math.max(1, L.tot));
    g.save();
    g.translate(o.W / 2, o.H / 2);
    g.scale(fit, fit);
    if (S.bar) {
      const s = barState(S, t, T, mode), b = S.bar, x = L.xl - (b.gap + b.th) * k;
      if (s > 0.001) { g.fillStyle = b.c; g.fillRect(x, -L.tot / 2, b.th * k, L.tot * s); }
    }
    S.items.map((it, i) => i).sort((a, b) => ((S.items[a].z || 0) - (S.items[b].z || 0)) || a - b).forEach((i) => {
      const it = S.items[i], q = L.items[i], st = state(S, i, t, T, mode);
      if (it.k === "r") {
        if (st.sx <= 0.001 || st.op <= 0.001) return;
        const w = q.len * st.sx, h = it.th * k, x = S.al === "l" ? L.xl : -w / 2;
        g.globalAlpha = st.op; g.fillStyle = it.c; g.fillRect(x, q.y - h / 2, w, h); g.globalAlpha = 1;
        return;
      }
      if (st.op <= 0.001 || !q.cs.length) return;
      const ext = st.trk / 1000 * q.fs, trk = it.trk / 1000 * q.fs + ext, w = q.adv + Math.max(0, q.cs.length - 1) * trk;
      const dx = (it.dx || 0) * k, x0 = (S.al === "l" ? L.xl + q.xl : q.xc - w / 2) + dx, by = q.y + st.dy * q.fs;
      g.save();
      if (it.rt || st.sc) { const ax = (S.al === "l" ? L.xl + q.xl : q.xc) + dx; g.translate(ax, q.y); if (it.rt) g.rotate(it.rt * Math.PI / 180); if (st.sc) g.scale(st.sc, st.sc); g.translate(-ax, -q.y); }
      if (it.a === "rise") { g.beginPath(); g.rect(-o.W * 4, q.y - M(it, 2) * q.fs, o.W * 8, (M(it, 2) + M(it, 3)) * q.fs); g.clip(); }
      if (it.a === "write" || it.st) { whole(g, it, q, st, x0, by, k); g.restore(); return; }
      g.font = q.font; g.textBaseline = "alphabetic"; g.textAlign = "left";
      q.cs.forEach((c, ci) => {
        if (/\s/.test(c)) return;
        let a = st.op, cy = by;
        if (it.a === "chars") { const e = charIn(S, i, ci, t, mode); a *= e; cy += C.CH_I * q.fs * (1 - e); }
        if (a <= 0.002) return;
        g.globalAlpha = Math.min(1, a);
        g.fillStyle = (it.ac && q.wd[ci] === it.ac) || (S.accW && q.wd[ci] > 0 && q.words[q.wd[ci] - 1] === S.accW) ? S.acc : it.c;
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
    const F = (K().typo || {}).files || {};
    const oflP = Promise.all(Object.keys(F).map((fam) => new FontFace(fam, `url("${base}desktop/${F[fam]}.ttf")`, { weight: "1 1000" }).load().then((ff) => { document.fonts.add(ff); }).catch(() => 0)));
    fontsP = oflP.then(() => Promise.all(LIC.map((f) => new FontFace(f[0], `url("${base}${f[2]}.woff2") format("woff2")`, { weight: f[1] }).load()
      .then((ff) => { document.fonts.add(ff); return 1; }).catch(() => 0))))
      .then((r) => { layout.c = null; return r.reduce((a, b) => a + b, 0); });
    return fontsP;
  }
  // Genel Hakimi ağırlıklarını da yükle (ilk çizimde ölçü kaymasın)
  function warm() {
    try { if (root.document && document.fonts) [300, 400, 500, 600, 700, 800].forEach((w) => document.fonts.load(`${w} 40px "Hakimi"`).catch(() => null)); } catch (e) { }
    return loadFonts();
  }

  // ---------------- PRCLIP renderer (PRV_R.text sarmalanır) ----------------
  // v5.5 prcust: P.cx -> çözülmüş setin kopyası (satır başına metin / yazı tipi / boyut / renk / harf aralığı; çizgi rengi /
  // kalınlığı; vurgu rengi + kelimesi; hizalama). AE payload'ı (P.typo) değişmez: yalnız Premiere klibi / önizleme.
  const normW = (w) => String(w || "").replace(PUNCT, "").toLocaleLowerCase("tr");
  function applyCx(S0, P) {
    if (S0 && S0.tbg) return TB().applyCx(S0, P);
    if (!P || !P.cx || typeof P.cx !== "object") return S0;
    const S = JSON.parse(JSON.stringify(S0)), acc = CX.col(P, "acc", S.acc);
    S.items.forEach((it, i) => {
      if (it.ck === "acc") it.c = acc;
      if (it.k === "t") {
        it.x = String(CX.get(P, "t" + i, it.x));
        const fv = String(CX.get(P, "f" + i, "") || "");
        if (fv && fv !== it.ps) { it.fv = fv; delete it.alt; delete it.mx; delete it.itl; it.w = CX.font(fv, "", it.w).w; }
        it.fs = CX.num(P, "s" + i, it.fs, 4, 900); it.trk = CX.num(P, "k" + i, it.trk, -300, 3000);
        it.c = CX.col(P, "c" + i, it.c);
        it.o = CX.num(P, "o" + i, Math.round(it.o * 100), 0, 100) / 100;
      } else {
        it.c = CX.col(P, "c" + i, it.c); it.th = CX.num(P, "th" + i, it.th, 0.5, 60);
        it.o = CX.num(P, "o" + i, Math.round(it.o * 100), 0, 100) / 100;
      }
    });
    if (S.bar) { if (S.bar.ck === "acc") S.bar.c = acc; S.bar.c = CX.col(P, "barC", S.bar.c); S.bar.th = CX.num(P, "barT", S.bar.th, 0.5, 60); }
    S.acc = acc;
    if (CX.has(P, "accW")) { S.accW = normW(P.cx.accW); S.items.forEach((it) => { it.ac = 0; }); }
    const al = CX.get(P, "al", S.al); S.al = al === "l" ? "l" : "c";
    return S;
  }
  function def(id, P) {
    P = P || {};
    if (isTbg(id)) return TB().def(id, P);
    const S0 = P.typo && P.typo.items ? P.typo : resolve(id, { lang: P.lang });
    if (!S0) return null;
    const S = applyCx(S0, P), mode = CX.mode(P, P.mode);
    return { dur: S.D, T: inEnd(S), draw(g, t, o) { drawSet(g, S, t, o, mode, 0); } };
  }
  // Satır / grup adlarının İngilizcesi (presets.js n alanı Türkçe katman adı)
  const NEN = { "Üst Satır": "Top line", "Başlık 1": "Title 1", "Başlık 2": "Title 2", "Etiket": "Label", "Açıklama": "Description", "Sayı": "Number", "Birim": "Unit",
    "Alt Satır": "Bottom line", "Çizgi": "Line", "El Yazısı": "Script", "Başlık 3": "Title 3", "Başlık 4": "Title 4", "Çizgi Üst": "Top rule", "Çizgi Alt": "Bottom rule" };
  function params(id, P) {
    P = P || {};
    if (isTbg(id)) return TB().params(id, P);
    const S = P.typo && P.typo.items ? P.typo : resolve(id, { lang: P.lang });
    if (!S) return null;
    const out = [], W = (K().typo || {}).W || {};
    S.items.forEach((it, i) => {
      const G = { g: it.n || ("Öğe " + (i + 1)), ge: NEN[it.n] || it.n || ("Item " + (i + 1)) };
      if (it.k === "t") {
        const ps = it.ps || ((W[it.wn] || [])[1]) || "ZTHakimi-Bold";
        out.push(Object.assign({ k: "t" + i, t: "text", tr: "Metin", en: "Text", def: it.x || "" }, G),
          Object.assign({ k: "f" + i, t: "font", tr: "Yazı tipi", en: "Font", def: ps }, G),
          Object.assign({ k: "s" + i, t: "num", tr: "Boyut", en: "Size", def: it.fs, min: 8, max: 400, step: 1, unit: "px" }, G),
          Object.assign({ k: "c" + i, t: "color", tr: "Renk", en: "Color", def: it.c }, G),
          Object.assign({ k: "k" + i, t: "num", tr: "Harf aralığı", en: "Tracking", def: it.trk, min: -200, max: 1500, step: 5 }, G),
          Object.assign({ k: "o" + i, t: "num", tr: "Opaklık", en: "Opacity", def: Math.round((it.o === undefined ? 1 : it.o) * 100), min: 0, max: 100, step: 1, unit: "%" }, G));
      } else {
        out.push(Object.assign({ k: "c" + i, t: "color", tr: "Renk", en: "Color", def: it.c }, G),
          Object.assign({ k: "th" + i, t: "num", tr: "Kalınlık", en: "Thickness", def: it.th, min: 0.5, max: 40, step: 0.5, unit: "px" }, G),
          Object.assign({ k: "o" + i, t: "num", tr: "Opaklık", en: "Opacity", def: Math.round((it.o === undefined ? 1 : it.o) * 100), min: 0, max: 100, step: 1, unit: "%" }, G));
      }
    });
    if (S.bar) {
      const G = { g: "Vurgu çubuğu", ge: "Accent bar" };
      out.push(Object.assign({ k: "barC", t: "color", tr: "Renk", en: "Color", def: S.bar.c }, G), Object.assign({ k: "barT", t: "num", tr: "Kalınlık", en: "Thickness", def: S.bar.th, min: 1, max: 40, step: 1, unit: "px" }, G));
    }
    // Vurgu: renk (acc'li tüm öğeler) + vurgulu kelime (başlık satırlarında eşleşen kelime)
    let aw = "";
    S.items.forEach((it) => { if (!aw && it.k === "t" && it.ac) aw = (String(it.x || "").split(/\s+/).filter(Boolean)[it.ac - 1] || ""); });
    const A = { g: "Vurgu", ge: "Accent" };
    out.push(Object.assign({ k: "acc", t: "color", tr: "Vurgu rengi", en: "Accent color", def: S.acc }, A),
      Object.assign({ k: "accW", t: "text", tr: "Vurgulu kelime", en: "Accent word", def: aw.replace(PUNCT, ""), ph: "—" }, A),
      Object.assign({ k: "al", t: "select", tr: "Hizalama", en: "Alignment", g: "Genel", ge: "General", opts: [["c", "Orta", "Center"], ["l", "Sol", "Left"]], def: S.al }));
    return out.concat(CX.gen(P));
  }
  const baseP = PRM.text;
  PRM.text = function (id, P) { if (isTypo(id)) return params(id, P); return typeof baseP === "function" ? baseP(id, P) : null; };
  const base = R.text;
  R.text = function (id, P) { if (isTypo(id)) return def(id, P); return typeof base === "function" ? base(id, P) : null; };

  // ---------------- Panel kartı ----------------
  const PV = { W: 640, H: 360 };
  const pvDur = (S) => S.tbg ? 8 : inEnd(S) + 1.1 + outLen(S);
  function pvSpec(id) {
    const st = (() => { try { return JSON.parse(localStorage.getItem("moraj.v3") || "{}"); } catch (e) { return {}; } })();
    if (isTbg(id)) return TB().resolve(id, { lang: st.lang || "tr" });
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
    if (S.tbg) { TB().draw(g, S, t, { W: cv.width, H: cv.height, font: fam || undefined, zoom: 1.25 }); return; }
    drawSet(g, S, t, { W: cv.width, H: cv.height, fps: 30, dur, font: fam || undefined }, "both", 1.7);
  }
  const live = new WeakMap();
  function still(pv) {
    const cv = pv.querySelector("canvas"), S = pvSpec(pv.dataset.ty);
    if (!cv || !S) return;
    paint(cv, S, S.tbg ? 3 : inEnd(S) + 0.3, pvDur(S));
  }
  // main.js renderLists sonu: kartlar artık yeniden kurulmaz; görünen durağan kart ölçüsü / rengi değiştiyse tazelenir
  function refresh() {
    if (!root.document) return;
    const st = (() => { try { return JSON.parse(localStorage.getItem("moraj.v3") || "{}"); } catch (e) { return {}; } })();
    document.querySelectorAll(".pv.typo").forEach((pv) => {
      const cv = pv.querySelector("canvas"); if (!cv || !pv.offsetParent || live.has(pv)) return;
      const k = [cv.clientWidth, cv.clientHeight, root.devicePixelRatio, st.lang, st.txtAcc, fontsOK].join("|"); if (pv._k === k) return; pv._k = k; still(pv);
    });
  }
  let fontsOK = 0;
  function start(pv) {
    stop(pv);
    const cv = pv.querySelector("canvas"), S = pvSpec(pv.dataset.ty);
    if (!cv || !S) return;
    let lp = 0; const dur = pvDur(S), t0 = performance.now();
    const step = (now) => {
      const t = (now - t0) / 1000;
      if (t >= dur) { paint(cv, S, dur - 1e-3, dur); live.delete(pv); return; }
      if (root.FluxPerf && root.FluxPerf.idle) { live.delete(pv); return; } // panel uykuda
      if (now - lp > 28) { lp = now; paint(cv, S, t, dur); }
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
    warm().then(() => { fontsOK = 1; document.querySelectorAll(".pv.typo").forEach((pv) => { if (!live.has(pv)) still(pv); }); });
  }
  // main.js payload(): AE + Premiere aynı çözülmüş tanımı alır
  function payload(id, S0) {
    S0 = S0 || {};
    if (isTbg(id)) return TB().resolve(id, { lang: S0.lang, tpl: S0.tpl });
    return resolve(id, { lang: S0.lang, tpl: S0.tpl, acc: S0.txtAcc, ink: "#FFFFFF", pace: S0.pace });
  }

  root.FluxTypo = { C, resolve, applyCx, params, isTypo, state, charIn, barState, inEnd, outLen, holdT, layout, drawSet, def, pvHTML, loopMs, payload, loadFonts, warm, still, refresh, PV };
  if (root.document && !root.FLUX_TYPO_NOMOUNT) mount();
})();
