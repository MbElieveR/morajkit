/* FLUX v5.5 — Reklam bandı (js/prv-band.js)
 * Videonun en altında kenarlara tam yaslı dümdüz bant + üstünde düz yazı; yazı yatay kayar (varsayılan sağdan sola),
 * metin + ayırıcı boşluk tekrarlanır: dikişsiz sonsuz döngü. Tanım js/presets.js MORAJ.band / bandDef.
 *
 * Tek çizim, üç yer:
 *  - Panel kartı: canlı kayan önizleme (FluxBand.pvHTML + tek rAF döngüsü)
 *  - Premiere "Hazır klip" (tools/PRCLIP-API.md): PRV_R.band(id, P) -> { dur, per, draw(g, t, o) } + PRV_PARAMS.band şeması
 *    (tools/PRCUST-API.md; değerler P.cx). Süre = metin periyodunun katı (Dikişsiz döngü açıkken): klip uç uca eklenince de kesintisiz.
 *  - After Effects "Video klip (.mov)" çıktısı: aynı renderer + host AE.clipImport (komp süresince döngü)
 * After Effects katmanları (shape bant + yazı, ifadeyle kayma) jsx/band.jsx; payload P.band (çözülmüş tanım) oradan okunur.
 *
 * Ölçü birimi k = kısa kenar / 1080 (dikey 9:16, kare, 4:5, yatay 16:9, 4K'da aynı oran). Kayma:
 *   L = genişlik(metin + gap boşluk) · v = hız (ya da L / tur süresi) · x0 = ((pad ± v t) mod L) - L, kopyalar x0 + i L
 *   t ile t + L / v aynı kare. Klipte kare hızı / süreye göre v çok az düzeltilir: N kare = tam m tur (ilk kare = N. kare).
 */
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  const R = (root.PRV_R = root.PRV_R || {});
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

  // ---------------- Tanım ----------------
  const K = () => root.MORAJ || {};
  const DEF0 = { fs: 32, w: 500, ps: "ZTHakimi-Medium", col: "#FFFFFF", bcol: "#000000", bop: 100, h: 60, bot: 0, spd: 140, cyc: 0, dir: "rtl", gap: 8, intro: false, dur: 10, snap: true };
  // C: jsx/band.jsx C ile AYNI (PAD: ilk karede metnin soldan boşluğu, fs oranı; INTRO: yumuşak giriş süresi sn)
  const C = { PAD: 0.6, INTRO: 0.6, CAP: 0.7, ZOOM: 3.4 };
  const PH = { tr: "Videodaki görseller temsilidir ve yapay zeka ile oluşturulmuştur.", en: "Visuals are representative and were created with AI." };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const norm = (s) => String(s === undefined || s === null ? "" : s).replace(/\s+/g, " ").trim(); // çift boşluk / satır sonu -> tek boşluk
  const item = (id) => (K().band || []).find((p) => p.id === id) || null;
  const defs = () => Object.assign({}, DEF0, K().bandDef || {});
  const spaces = (n) => { let s = ""; for (let i = 0; i < n; i++) s += " "; return s; };
  const eo3 = (u) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);

  // P: main.js payload("band") { text (özel metin), spd, dur, lang } + P.cx (Premiere Özelleştir) -> çözülmüş tanım (1080 birimi)
  function spec(id, P) {
    const it = item(id); if (!it) return null;
    P = P || {};
    const B = defs(), has = (k) => CX.has(P, k);
    const pv = (k, d) => (P[k] !== undefined && P[k] !== null && P[k] !== "" && isFinite(+P[k]) ? +P[k] : d);
    let txt = has("txt") ? norm(P.cx.txt) : (it.custom ? norm(P.text) : norm(it.txt));
    if (!txt) txt = it.custom ? PH[P.lang === "en" ? "en" : "tr"] : norm(it.txt);
    const fv = has("font") && String(P.cx.font).trim() ? String(P.cx.font).trim() : B.ps;
    const F = CX.font(fv, '"Hakimi", "Segoe UI", sans-serif', B.w);
    const dir = String(CX.get(P, "dir", P.dir || B.dir)) === "ltr" ? "ltr" : "rtl";
    return {
      id, name: it.nm || it.tr, txt, fv, ps: F.ps || fv, w: F.w, F,
      fs: CX.num(P, "fs", pv("fs", B.fs), 6, 300), col: CX.col(P, "col", P.col || B.col),
      bcol: CX.col(P, "bcol", P.bcol || B.bcol), bop: CX.num(P, "bop", pv("bop", B.bop), 0, 100),
      h: CX.num(P, "h", pv("h", B.h), 0, 600), bot: CX.num(P, "bot", pv("bot", B.bot), 0, 2000),
      spd: CX.num(P, "spd", pv("spd", B.spd), 5, 2000), cyc: CX.num(P, "cyc", pv("cyc", B.cyc), 0, 600),
      dir, gap: Math.round(CX.num(P, "gap", pv("gap", B.gap), 0, 60)), intro: CX.bool(P, "intro", P.intro !== undefined ? !!P.intro : B.intro),
      dur: CX.num(P, "dur", pv("dur", B.dur), 0.5, 600), snap: CX.bool(P, "snap", B.snap)
    };
  }

  // ---------------- Ölçü (tuval) ----------------
  let MC = null;
  function mctx() {
    if (MC) return MC;
    let c = null;
    try { c = root.document ? document.createElement("canvas") : null; } catch (e) { c = null; }
    if (!c && typeof OffscreenCanvas !== "undefined") c = new OffscreenCanvas(8, 8);
    MC = c ? c.getContext("2d") : null;
    return MC;
  }
  const famBase = (o) => (o && o.font) || '"Hakimi", "Segoe UI", sans-serif';
  const fontOf = (S, px, o) => CX.css(CX.font(S.fv, famBase(o), S.w), px);
  let MK = new Map();
  function fontKey() { try { return root.document && document.fonts ? document.fonts.status + document.fonts.size : ""; } catch (e) { return ""; } }
  // Metin + gap boşluğun ilerleme genişliği (bir tekrar periyodu, px) ve büyük harf yüksekliği
  function measure(S, px, o) {
    const font = fontOf(S, px, o), key = [S.txt, S.gap, font, fontKey()].join("\u0001");
    let r = MK.get(key);
    if (r) return r;
    const m = mctx();
    if (!m) r = { L: Math.max(1, (S.txt.length * 0.52 + S.gap * 0.26) * px), cap: px * C.CAP };
    else {
      m.font = font;
      const L = m.measureText(S.txt + spaces(S.gap)).width;
      let cap = 0;
      try { cap = m.measureText("H").actualBoundingBoxAscent; } catch (e) { cap = 0; }
      r = { L: Math.max(1, L), cap: cap > 0 ? cap : px * C.CAP };
    }
    if (MK.size > 400) MK = new Map();
    MK.set(key, r);
    return r;
  }
  // Tur süresi (sn): metnin bir kez geçişi (1080 birimiyle; her boyutta aynı)
  function period(S, o) { const L = measure(S, S.fs, o).L, v = S.cyc > 0 ? L / S.cyc : S.spd; return Math.max(0.05, L / Math.max(1e-6, v)); }
  // Önerilen klip süresi: Dikişsiz döngü açıkken periyodun en yakın katı (en az bir tur)
  function loopDur(S, o) { if (!S.snap) return S.dur; const p = period(S, o); return Math.max(1, Math.round(S.dur / p)) * p; }

  // ---------------- Çizim ----------------
  // o: { W, H, fps, dur, font, zoom (kart önizlemesi), free (kare düzeltmesi yok) }
  function state(S, t, o) {
    const z = o.zoom || 1, k = Math.min(o.W, o.H) / 1080 * z;
    const fs = S.fs * k, h = S.h * k, bot = S.bot * k, M = measure(S, fs, o), L = M.L;
    let v = S.cyc > 0 ? L / S.cyc : S.spd * k;
    // Klip: N kare tam m tur olsun (N. kare = ilk kare) — hız en çok %20 düzeltilir
    if (S.snap && !o.free && o.fps > 0 && o.dur > 0) {
      const per = L / v, N = Math.round(o.dur * o.fps), T = N / o.fps, m = Math.max(1, Math.round(T / per));
      if (T > 0 && Math.abs(m * per - T) <= 0.2 * T) v = m * L / T;
    }
    const e = S.intro ? eo3(t / C.INTRO) : 1, off = (1 - e) * (h + bot);
    const top = o.H - bot - h + off, pad = fs * C.PAD, u = S.dir === "ltr" ? v * t : -v * t;
    let ph = (pad + u) % L; if (ph < 0) ph += L;
    return { k, fs, h, bot, L, v, top, x0: ph - L, by: top + h / 2 + M.cap / 2, cap: M.cap };
  }
  function draw(g, S, t, o) {
    const q = state(S, t, o);
    if (q.h > 0 && S.bop > 0) {
      g.globalAlpha = S.bop / 100; g.fillStyle = S.bcol;
      g.fillRect(0, q.top, o.W, q.h);
      g.globalAlpha = 1;
    }
    if (!S.txt) return q;
    g.font = fontOf(S, q.fs, o); g.textBaseline = "alphabetic"; g.textAlign = "left"; g.fillStyle = S.col;
    for (let x = q.x0, n = 0; x < o.W && n < 400; x += q.L, n++) g.fillText(S.txt, x, q.by);
    return q;
  }

  // ---------------- Premiere hazır klip (PRV_R.band) + Özelleştir şeması (PRV_PARAMS.band) ----------------
  function def(id, P) {
    const S = spec(id, P); if (!S) return null;
    const per = period(S), dur = loopDur(S);
    return { dur, per, S, name: S.name, cxSelf: true, draw(g, t, o) { draw(g, S, t, o); } };
  }
  R.band = function (id, P) { try { return def(id, P || {}); } catch (e) { return null; } };
  const G = (tr, en) => ({ g: tr, ge: en });
  PRM.band = function (id, P) {
    const P0 = Object.assign({}, P || {}); delete P0.cx;
    const S = spec(id, P0); if (!S) return [];
    const gT = G("Metin", "Text"), gY = G("Yazı", "Type"), gB = G("Bant", "Band"), gM = G("Hareket", "Motion"), gD = G("Süre", "Duration");
    return [
      Object.assign({ k: "txt", t: "text", tr: "Metin", en: "Text", def: S.txt }, gT),
      Object.assign({ k: "font", t: "font", tr: "Yazı tipi", en: "Font", def: S.fv }, gY),
      Object.assign({ k: "fs", t: "num", tr: "Yazı boyutu", en: "Text size", def: S.fs, min: 8, max: 200, step: 1, unit: "px" }, gY),
      Object.assign({ k: "col", t: "color", tr: "Yazı rengi", en: "Text color", def: S.col }, gY),
      Object.assign({ k: "bcol", t: "color", tr: "Bant rengi", en: "Band color", def: S.bcol }, gB),
      Object.assign({ k: "bop", t: "num", tr: "Bant opaklığı", en: "Band opacity", def: S.bop, min: 0, max: 100, step: 1, unit: "%" }, gB),
      Object.assign({ k: "h", t: "num", tr: "Bant yüksekliği", en: "Band height", def: S.h, min: 0, max: 400, step: 1, unit: "px" }, gB),
      Object.assign({ k: "bot", t: "num", tr: "Alttan boşluk (güvenli alan)", en: "Bottom margin (safe area)", def: S.bot, min: 0, max: 1000, step: 1, unit: "px" }, gB),
      Object.assign({ k: "spd", t: "num", tr: "Kayma hızı", en: "Scroll speed", def: S.spd, min: 10, max: 1000, step: 5, unit: "px/sn" }, gM),
      Object.assign({ k: "cyc", t: "num", tr: "Metin N saniyede bir geçsin (0 = hız)", en: "Text passes every N s (0 = speed)", def: S.cyc, min: 0, max: 300, step: 0.5, unit: "sn" }, gM),
      Object.assign({ k: "dir", t: "select", tr: "Yön", en: "Direction", opts: [["rtl", "Sağdan sola", "Right to left"], ["ltr", "Soldan sağa", "Left to right"]], def: S.dir }, gM),
      Object.assign({ k: "gap", t: "num", tr: "Tekrar arası boşluk", en: "Gap between repeats", def: S.gap, min: 0, max: 40, step: 1, unit: "␣" }, gM),
      Object.assign({ k: "intro", t: "bool", tr: "Yumuşak giriş (bant aşağıdan)", en: "Soft intro (band slides up)", def: S.intro }, gM),
      Object.assign({ k: "dur", t: "num", tr: "Süre", en: "Duration", def: S.dur, min: 1, max: 600, step: 1, unit: "sn" }, gD),
      Object.assign({ k: "snap", t: "bool", tr: "Dikişsiz döngü (süre metin turuna yuvarlanır)", en: "Seamless loop (duration rounds to full text passes)", def: S.snap }, gD)
    ];
  };
  // js/prclip.js tür listesi (aynı dizi): "band" dosyaya dokunmadan eklenir
  try { if (root.PRCLIP && root.PRCLIP.CATS && root.PRCLIP.CATS.indexOf("band") < 0) root.PRCLIP.CATS.push("band"); } catch (e) { }

  // ---------------- Panel: sekme araç çubuğu (kendi durumu: localStorage "flux.band") ----------------
  const SKEY = "flux.band";
  // v5.9 mgtpack2: pr = Premiere çıktısı "mov" (hazır video, varsayılan) | "mgt" (MOGRT düzenlenebilir şablon; js/prmgt.js auto)
  const ST0 = { spd: "mid", out: "pre", dur: "10", txt: "", pr: "mov" };
  function st() { try { return Object.assign({}, ST0, JSON.parse(root.localStorage.getItem(SKEY) || "{}")); } catch (e) { return Object.assign({}, ST0); } }
  function stSet(o) { try { root.localStorage.setItem(SKEY, JSON.stringify(Object.assign(st(), o))); } catch (e) { } }
  const lang = () => { try { return JSON.parse(root.localStorage.getItem("moraj.v3") || "{}").lang === "en" ? "en" : "tr"; } catch (e) { return "tr"; } };
  const isPR = () => { try { return JSON.parse(root.__adobe_cep__.getHostEnvironment()).appName === "PPRO"; } catch (e) { return false; } };
  const TX = () => { const I = root.I18N || {}, l = lang(); return (I[l] && I[l].band) || (I.tr && I.tr.band) || {}; };
  const esc = (x) => String(x === undefined || x === null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const OPT = { spd: ["slow", "mid", "fast"], out: ["pre", "layer", "clip"], dur: ["10", "30", "60"], pr: ["mov", "mgt"] };
  // Premiere'de bant MOGRT şablonu var mı (herhangi bir bant öğesi): yoksa MOGRT seçeneği kapalı
  const mgtHas = () => { try { const G = root.FluxMGT; return !!(G && G.hasTpl && (K().band || []).some((p) => p && G.hasTpl("band", p.id))); } catch (e) { return false; } };

  // main.js payload("band", id): AE ve Premiere aynı alanları alır; P.band = çözülmüş tanım (jsx/band.jsx)
  function payload(id, o) {
    o = o || {};
    const s = st(), it = item(id), l = o.lang || lang();
    const P = { cat: "band", id, lang: l, spd: (K().bandSpd || {})[s.spd] || DEF0.spd, dur: +s.dur || 10, pack: s.out === "layer" ? "layer" : "pre", out: s.out };
    if (it && it.custom) P.text = norm(s.txt) || PH[l];
    const S = spec(id, P);
    if (S) P.band = { name: S.name, txt: S.txt, fs: S.fs, ps: S.ps, w: S.w, col: S.col, bcol: S.bcol, bop: S.bop, h: S.h, bot: S.bot, spd: S.spd, cyc: S.cyc, dir: S.dir, gap: S.gap, intro: S.intro };
    return P;
  }
  const wantClip = () => !isPR() && st().out === "clip";

  function barHTML() {
    const t = TX(), s = st(), pr = isPR();
    const seg = (k, lab) => `<div class="ctl${k === "out" ? " aeOnly" : ""}"><label>${esc(lab)}</label><div class="seg bd-seg" data-bd="${k}">${OPT[k].filter((v) => !(k === "out" && pr && v === "clip"))
      .map((v) => `<button type="button" data-v="${v}" class="${s[k] === v ? "on" : ""}" aria-pressed="${s[k] === v}">${esc((t[k + "O"] || {})[v] || v)}</button>`).join("")}</div></div>`;
    const showDur = pr || s.out === "clip";
    // v5.9: Premiere çıktısı MOV / MOGRT (MOGRT yalnız şablon varsa seçilebilir)
    const has = pr && mgtHas(), prv = has && s.pr === "mgt" ? "mgt" : "mov";
    const prSeg = pr ? `<div class="ctl bd-pr"><label>${esc(t.prOut || "Premiere")}</label><div class="seg bd-seg" data-bd="pr">${OPT.pr.map((v) => `<button type="button" data-v="${v}" class="${prv === v ? "on" : ""}" aria-pressed="${prv === v}"${v === "mgt" && !has ? ` disabled title="${esc(t.prMgtNone || "")}"` : ""}>${esc((t.prOutO || {})[v] || v)}</button>`).join("")}</div></div>` : "";
    return `<div class="toolbar bd-bar">${seg("spd", t.spd)}${pr ? "" : seg("out", t.out)}${showDur ? seg("dur", t.dur) : ""}${prSeg}</div>${pr && prv === "mgt" && t.prMgtNote ? `<small class="bd-prnote">${esc(t.prMgtNote)}</small>` : ""}
      <div class="bd-txt"><label for="bandTxt">${esc(t.custom)}</label><textarea class="inp" id="bandTxt" rows="2" maxlength="900" spellcheck="false" placeholder="${esc(PH[lang()])}">${esc(s.txt)}</textarea>
      <small>${esc(t.customNote)}</small></div>`;
  }
  function renderBar() { const el = root.document && document.getElementById("bandBar"); if (el) el.innerHTML = barHTML(); }

  // ---------------- Kart önizlemesi: canlı kayan bant ----------------
  function pvHTML(p) {
    const t = TX();
    return `<div class="pv band" data-bd="${esc(p.id)}"><i class="bd-scene"></i><canvas class="bdc" width="320" height="180"></canvas><em class="bd-per" title="${esc(t.perTip || "")}"></em></div>`;
  }
  const cardP = (id) => { const P = payload(id); P.cx = undefined; return P; };
  const PVS = new Map(); // id -> { S, per, key }
  function pvSpec(id) {
    const P = cardP(id), key = JSON.stringify([P.text, P.spd, P.lang, fontKey()]);
    let c = PVS.get(id);
    if (!c || c.key !== key) { const S = spec(id, P); c = { S, per: S ? period(S) : 1, key }; PVS.set(id, c); }
    return c;
  }
  function paint(pv, t) {
    const cv = pv.querySelector("canvas"); if (!cv) return;
    const c = pvSpec(pv.dataset.bd); if (!c.S) return;
    try {
      const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, root.devicePixelRatio || 1);
      if (w > 20 && h > 20) { const W = Math.round(w * dpr), H = Math.round(h * dpr); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } }
    } catch (e) { }
    const g = cv.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    let fam = "";
    try { fam = getComputedStyle(document.documentElement).getPropertyValue("--fp").trim(); } catch (e) { fam = ""; }
    draw(g, c.S, t, { W: cv.width, H: cv.height, fps: 60, dur: c.per, font: fam || undefined, zoom: C.ZOOM, free: true });
    const b = pv.querySelector(".bd-per");
    if (b) { const s = (TX().perFmt || "{s} sn / tur").replace("{s}", c.per >= 10 ? c.per.toFixed(0) : c.per.toFixed(1)); if (b.textContent !== s) b.textContent = s; }
  }
  let raf = 0, t0 = 0, last = 0;
  function loop(now) {
    raf = 0;
    if (!root.document || document.hidden) return;
    const list = document.querySelectorAll(".pv.band");
    if (!list.length) return;
    if (!Array.prototype.some.call(list, (pv) => pv.offsetParent)) return; // sekme kapalı: döngü durur, main.js kick ile yeniden başlar
    if (!t0) t0 = now;
    if (now - last > 30) {
      last = now;
      const vh = root.innerHeight || 2000;
      list.forEach((pv) => {
        if (!pv.offsetParent) return;
        const r = pv.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) return;
        paint(pv, (now - t0) / 1000);
      });
    }
    if (root.FluxPerf && root.FluxPerf.idle) return; // panel uykuda: "flux-wake" ile yeniden başlar
    raf = root.FluxPerf ? (root.FluxPerf.next(loop), 1) : requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf && root.requestAnimationFrame) raf = requestAnimationFrame(loop); };
  if (root.addEventListener) root.addEventListener("flux-wake", () => kick());
  function warm() {
    try {
      if (!root.document || !document.fonts) return Promise.resolve();
      return Promise.all([400, 500, 600].map((w) => document.fonts.load(`${w} 40px "Hakimi"`, "Kampanya İıŞşĞğÇçÖöÜü").catch(() => null))).then(() => { PVS.clear(); MK = new Map(); });
    } catch (e) { return Promise.resolve(); }
  }

  // ---------------- After Effects "Video klip (.mov)" ----------------
  async function aeClip(id, P, onProgress) {
    const H = root.FluxHost, Cc = root.PRCLIP;
    if (!H || !H.cep) return "ERR|NOHOST|";
    if (!Cc || !Cc.supports("band", id, P)) return "ERR|CLIP_NODE|";
    await warm();
    const r0 = String(await H.evalScript("Moraj.info()") || "");
    if (!/^OK\|/.test(r0)) return /^ERR\|/.test(r0) ? r0 : "ERR|EX|" + r0;
    let I; try { I = JSON.parse(r0.slice(3)); } catch (e) { return "ERR|EX|" + r0; }
    const W = Math.max(16, Math.round(+I.w || 1920)), Hh = Math.max(16, Math.round(+I.h || 1080)), fps = +I.fps || 30;
    const r = await Cc.render("band", id, P, { W, H: Hh, fps, dir: I.cdir || I.dir, fmt: "mov" }, onProgress);
    if (!r || r.err) return (r && r.err) || "ERR|CLIP_RENDER|";
    const S = spec(id, P);
    const A = { cat: "mapclip", id, clip: r.path, seqImg: !!r.seqImg, dur: r.dur, fps, base: "FLUX Bant · " + (S ? S.name : id), at0: true, loopTo: +I.cdur || 0 };
    return String(await H.evalScript(`Moraj.run(${JSON.stringify(A)})`) || "ERR|EX|");
  }

  // ---------------- Bağlama ----------------
  function mount() {
    if (!root.document || !root.MutationObserver) return;
    document.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest(".bd-seg button"); if (!b) return;
      const k = b.parentElement.dataset.bd; stSet({ [k]: b.dataset.v }); renderBar(); PVS.clear(); kick();
    });
    document.addEventListener("input", (e) => {
      if (!e.target || e.target.id !== "bandTxt") return;
      stSet({ txt: e.target.value }); PVS.delete("band_custom"); kick();
    });
    const go = () => {
      // main.js renderLists bandı yeniden çizince (dil değişimi vb.) araç çubuğu da yenilenir
      const mo = new MutationObserver((ms) => { if (ms.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && (n.matches(".pv.band, .grid, .card") || (n.querySelector && n.querySelector(".pv.band")))))) { kick(); } });
      mo.observe(document.body, { childList: true, subtree: true });
      const L = document.querySelector('[data-list="band"]');
      if (L) new MutationObserver(() => renderBar()).observe(L, { childList: true });
      renderBar(); kick();
    };
    if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
    warm().then(kick);
  }

  root.FluxBand = { C, PH, DEF0, spec, measure, period, loopDur, state, draw, def, payload, wantClip, aeClip, pvHTML, renderBar, warm, kick, norm, st, stSet };
  if (root.document && !root.FLUX_BAND_NOMOUNT) mount();
})();
