/* FLUX v5.17 — Otomatik altyazı sekmesi (yalnız Premiere Pro, Türkçe ve İngilizce).
 * Sekansın sesi (kaynak dosyalardan; olmazsa Premiere'in WAV ön ayarı) -> js/asr.js (bilgisayarda çalışan konuşma tanıma) -> düzeltilebilir satırlar ->
 *   sabit altyazı şablonları (assets/subs, jsx/mogrt.jsx MG.sb*): her satır ayrı, Premiere'de düzenlenebilir bir şablon klibi, tek izde.
 */
(function () {
  "use strict";
  const A = window.FluxASR, cep = window.__adobe_cep__, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (x) => String(x === undefined || x === null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  let app = ""; try { app = cep ? JSON.parse(cep.getHostEnvironment()).appName : ""; } catch (e) { app = ""; }
  const box = $("#subsBox"); if (!box || app !== "PPRO") return;
  if (!A) { box.innerHTML = `<div class="notice">Altyazı bölümü yüklenemedi (asr.js). FLUX'u yeniden güncelle. / Subtitles failed to load (asr.js). Update FLUX again.</div>`; return; }
  const L = () => window.I18N[document.documentElement.lang === "en" ? "en" : "tr"], T = () => L().sb, H = () => window.FluxHost;
  const COL = ["#FFFFFF", "#FFE14D", "#ACDB3C", "#111212"], MAXC = { xs: 12, s: 24, l: 42 }, SZ = { s: 0.95, m: 1.25, l: 1.65 }, CANV = 1920 * 0.97;
  // Şablon ölçüleri (55 birimlik yazıya göre; tools/build_subs_tpl.py ile aynı): satır 78 yüksek; kutu: yanlardan pay, yükseklik 52 + 1,3 pay, köşe yüzdesi
  const BR = { bop: "bop", bxp: "bpad", bxr: "brad" }, UN = 55, BH = 78, BOXH = 52, BK = 1.3;
  const KEY = "flux.subs", DEF = { v: 4, look: "plain", box: false, bcol: "#111212", bop: 90, bpad: 20, brad: 35, font: "ZTHakimi-Medium", len: "auto", sz: 1.25, pos: "low", x: 50, y: 74, anc: "1,1", col: "#FFFFFF", punct: false, upper: false, rng: "sel", fx: "none" };
  const O = (() => { const o = load().o || {}; const g = Object.assign({}, DEF, o.v >= 2 ? o : { len: o.len || DEF.len, sz: o.sz, col: o.col || DEF.col, punct: !!o.punct, upper: !!o.upper });
    if (!(o.v >= 3)) { g.box = o.look === "box"; g.look = "plain"; if (g.box && g.col === "#111212") g.bcol = "#FFFFFF"; } // 5.14: varsayılan temiz yazı, kutu ayrı ayar
    if (!(o.v >= 4) && g.font === "ZTHakimi-Bold") g.font = DEF.font; g.v = 4; // 5.15: varsayılan daha ince
    if (!(+g.sz > 0)) g.sz = SZ[g.sz] || DEF.sz; return g; })();
  const st = { busy: "", ctl: null, p: null, msg: "", kind: "", L: [], seq: null, placed: null, raw: null };
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  let saveT = 0; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { if (!get(SPK)) keep1(LN()); try { localStorage.setItem(KEY, JSON.stringify({ o: O, L: st.L, seq: st.seq, placed: st.placed })); } catch (e) { } }, 150); };
  { const d = load(); if (Array.isArray(d.L) && d.seq) { st.L = d.L; st.seq = d.seq; } if (d.placed) st.placed = d.placed; }

  // Konuşulan dil (altyazı ve Otomatik Vurgu ortak). Seçilmediyse panelin dili; 6.12'den önce bu araçları kullanmış olanda Türkçe
  const SPK = "flux.spoken", get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, keep1 = (v) => { try { localStorage.setItem(SPK, v); } catch (e) { } };
  if (!get(SPK) && (get(KEY) || get("flux.emph.w"))) keep1("tr");
  const uiL = () => (document.documentElement.lang === "en" ? "en" : "tr"), LN = () => { const v = get(SPK); return v === "en" || v === "tr" ? v : uiL(); };
  /** Konuşulan dil; v verilirse seçer */
  function spoken(v) { if (v && v !== LN()) { keep1(v); if (!st.busy) render(); } else if (v) keep1(v); return LN(); }
  const SO = () => Object.assign({}, O, { lang: (st.seq && st.seq.lang) || "tr" }); // satırların dili: büyük harf ve satır bölme

  const nreq = () => { try { if (window.cep_node && window.cep_node.require) return window.cep_node.require; } catch (e) { } try { if (typeof window.require === "function") return window.require; } catch (e) { } return null; };
  let NODE = null, ENG = null;
  function node() {
    if (NODE) return NODE;
    const r = nreq(); if (!r) return null;
    try {
      const pr = (window.cep_node && window.cep_node.process) || (typeof process !== "undefined" ? process : {});
      if (typeof window.Buffer === "undefined") window.Buffer = r("buffer").Buffer;
      NODE = { fs: r("fs"), path: r("path"), http: r("http"), https: r("https"), URL: window.URL, crypto: r("crypto"), cp: r("child_process"), os: r("os"), zlib: r("zlib"), env: pr.env || {}, plat: pr.platform || r("os").platform() };
    } catch (e) { NODE = null; }
    return NODE;
  }
  function engine() {
    if (ENG) { ENG.lang = LN(); return ENG; }
    const N = node(); if (!N) return null;
    let words = null; try { words = N.fs.readFileSync(H().extPath() + "/assets/asr/turbo-words.bin"); } catch (e) { return null; }
    ENG = A.Engine({ node: N, plat: N.plat, words }); ENG.lang = LN();
    return ENG;
  }
  async function host(op, a) {
    if (H().ensureHost) await H().ensureHost();
    const r = String(await H().evalScript(`Moraj.mgt(${JSON.stringify(op)}, ${JSON.stringify(Object.assign({ ext: H().extPath() }, a || {}))})`) || "");
    if (/^OK\|/.test(r)) return r.slice(3);
    const q = r.split("|"), e = new Error(r); e.code = q[1] || "EX"; e.detail = q.slice(2).join("|"); throw e;
  }
  const errOf = (e) => { const m = (T().err[e.code] || (L().errors && L().errors[e.code])), d = e.detail || (e.code ? "" : e.message) || ""; if (typeof m === "function") return m(d); return m ? m + (/^(ASR_(NET|RUN|IO|WAV)|SB_EXP|MGT_IMPORT)$/.test(e.code) && d ? " (" + d + ")" : "") : L().sb.err.x + " " + (e.code || "") + " " + d; };
  const say = (m, k) => { st.msg = m || ""; st.kind = k || ""; const el = $(".sb-msg", box); if (el) { el.textContent = st.msg; el.className = "sb-msg " + st.kind; } };
  const mb = (n) => Math.round(n / 1048576), mm = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const paint = () => new Promise((r) => setTimeout(r, 60));

  // ---------------- Görünüm ----------------
  const seg = (k, vals, cur) => `<div class="seg" data-sb="${k}">` + vals.map((v) => `<button data-v="${esc(v[0])}" class="${String(v[0]) === String(cur) ? "on" : ""}">${esc(v[1])}</button>`).join("") + `</div>`;
  const BCOL = ["#111212", "#FFFFFF", "#ACDB3C", "#FFE14D", "#E5484D", "#2F6BFF"], pxOf = () => { const s = st.seq || { w: 1080, h: 1920 }; return Math.round(UN * upx(s.w, s.h)) + " px"; };
  const rng = (k, a, b, c, u) => `<label>${esc(T().bx[k])}</label><input type="range" min="${a}" max="${b}" step="${c}" data-r="${k}" data-u="${u}" value="${O[k]}" aria-label="${esc(T().bx[k])}"><output>${O[k]}${u}</output>`;
  function render() {
    const t = T(), E = engine(), ready = !!E && E.ready(), busy = st.busy, has = st.L.length > 0, lang = `<div class="ctl"><label>${esc(t.spk)}</label>${seg("spoken", [["tr", "Türkçe"], ["en", "English"]], LN())}</div>`, pk = !!E && E.ok().model;
    let h = "";
    if (!E) { box.innerHTML = `<div class="notice">${esc(t.noNode)}</div>`; return; }
    if (!E.ok().sup) { box.innerHTML = `<div class="notice">${esc(t.err.ASR_PLAT)}</div>`; return; }
    if (!ready) h += `<div class="sb-card"><b>${esc(pk ? t.upT(LN()) : t.setT)}</b><p>${esc(pk ? t.upP(mb(E.need()), LN()) : t.setP(mb(E.need())))}</p><div class="sb-row sb-rng">${lang}</div><div class="sb-row"><button class="btn primary" data-do="install" ${busy ? "disabled" : ""}>${esc(t.setB)}</button></div></div>`;
    else h += `<div class="sb-row sb-top sb-rng"><div class="ctl"><label>${esc(t.range)}</label>${seg("rng", [["sel", t.rSel], ["all", t.rAll], ["io", t.rIO]], O.rng)}</div>${lang}</div><div class="sb-row sb-top"><button class="btn primary" data-do="run" ${busy ? "disabled" : ""}><svg viewBox="0 0 20 20"><rect x="7.5" y="2.5" width="5" height="9" rx="2.5"/><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5"/></svg>${esc(has ? t.again : t.run)}</button>` +
      `<button class="btn" data-do="file" ${busy ? "disabled" : ""} title="${esc(t.fileTip)}">${esc(t.file)}</button></div>`;
    h += `<div class="sb-prog" ${busy ? "" : "hidden"}><i><b></b></i><span></span><button class="btn" data-do="stop">${esc(t.stop)}</button></div><p class="sb-msg ${st.kind}" role="status">${esc(st.msg)}</p>`;
    if (has) {
      h += `<div class="sb-look"><div class="sb-pv"><div class="sb-prev" aria-label="${esc(t.prev)}"><b></b></div><span class="hint">${st.seq ? st.seq.w + " × " + st.seq.h : ""}</span></div><div class="toolbar sb-opts"><div class="ctl"><label>${esc(t.look)}</label>${seg("look", [["plain", t.lookO.plain], ["outline", t.lookO.outline]], O.look)}</div>` +
        `<div class="ctl sb-boxc"><label>${esc(t.bx.t)}</label>${seg("box", [[true, t.yes], [false, t.no]], O.box)}</div>` +
        (O.box ? `<div class="ctl sb-xy sb-bx">${rng("bop", 0, 100, 1, "%")}${rng("bpad", 0, 60, 1, "")}${rng("brad", 0, 100, 5, "%")}<label>${esc(t.bx.col)}</label><div class="sb-cols">${BCOL.map((c) => `<button data-bcol="${c}" class="${c === O.bcol ? "on" : ""}" style="background:${c}" title="${c}" aria-label="${esc(t.bx.col)} ${c}"></button>`).join("")}</div></div>` : "") +
        `<div class="ctl"><label>${esc(t.fx)}</label>${seg("fx", [["none", t.fxO.none], ["rise", t.fxO.rise]], O.fx)}</div>` +
        `<div class="ctl"><label>${esc(t.font)}</label><button class="fp-b" data-sbf="1"><span>${esc(fontNm())}</span><svg viewBox="0 0 12 12"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg></button></div>` +
        `<div class="ctl"><label>${esc(t.len)}</label>${seg("len", [["auto", t.lenO.auto], ["xs", t.lenO.xs], ["s", t.lenO.s], ["l", t.lenO.l]], O.len)}</div>` +
        `<div class="ctl"><label>${esc(t.size)}</label>${seg("sz", [[SZ.s, t.szO.s], [SZ.m, t.szO.m], [SZ.l, t.szO.l]], O.sz)}<div class="sb-szr"><input type="range" min="0.6" max="3" step="0.05" data-r="sz" value="${O.sz}" aria-label="${esc(t.size)}"><output class="sb-px">${pxOf()}</output></div></div>` +
        `<div class="ctl"><label>${esc(t.pos)}</label>${seg("pos", [["low", t.posO.low], ["mid", t.posO.mid], ["top", t.posO.top]], O.pos)}</div>` +
        `<div class="ctl sb-xy"><label>X</label><input type="range" min="0" max="100" step="1" data-xy="x" value="${xy().x}" aria-label="X %"><output>${xy().x}%</output><label>Y</label><input type="range" min="0" max="100" step="1" data-xy="y" value="${xy().y}" aria-label="Y %"><output>${xy().y}%</output></div>` +
        `<div class="ctl"><label title="${esc(t.ancTip)}">${esc(t.anc)}</label><div class="sb-anc" title="${esc(t.ancTip)}">${[0, 1, 2].map((j) => [0, 1, 2].map((i) => `<button data-anc="${i},${j}" class="${O.anc === i + "," + j ? "on" : ""}" aria-label="${esc(t.anc)} ${i + 1},${j + 1}"></button>`).join("")).join("")}</div></div>` +
        `<div class="ctl"><label>${esc(t.punct)}</label>${seg("punct", [[true, t.yes], [false, t.no]], O.punct)}</div>` +
        `<div class="ctl"><label>${esc(t.upper)}</label>${seg("upper", [[true, t.yes], [false, t.no]], O.upper)}</div>` +
        `<div class="ctl"><label>${esc(t.color)}</label><div class="sb-cols">${COL.map((c) => `<button data-col="${c}" class="${c === O.col ? "on" : ""}" style="background:${c}" title="${c}" aria-label="${c}"></button>`).join("")}</div></div></div></div>` +
        `<p class="hint">${t.editTip}</p><div class="sb-list">${st.L.map(row).join("")}</div>` +
        `<div class="sb-row sb-foot"><button class="btn primary" data-do="place" ${busy ? "disabled" : ""}>${esc(t.place(st.L.length))}</button><button class="btn" data-do="srt">${esc(t.srt)}</button>` +
        (st.placed && st.placed.ids.length ? `<button class="btn" data-do="clear" ${busy ? "disabled" : ""}>${esc(t.clear)}</button>` : "") + `</div>`;
    }
    box.innerHTML = h; preview(); if (busy) prog(st.p);
  }
  const row = (l, i) => `<div class="sb-line" data-i="${i}"><button class="sb-t" data-go="${i}" title="${esc(T().go)}">${mm(l.s)}</button><input class="inp" value="${esc(l.t)}" spellcheck="false" aria-label="${esc(T().line)} ${i + 1}"><button class="sb-x" data-del="${i}" title="${esc(T().del)}" aria-label="${esc(T().del)}">×</button></div>`;
  function listOnly(focus, at) {
    const el = $(".sb-list", box); if (!el || !st.L.length) { render(); return; }
    const y = el.scrollTop; el.innerHTML = st.L.map(row).join(""); el.scrollTop = y;
    const b = $('[data-do="place"]', box); if (b) b.textContent = T().place(st.L.length);
    if (focus !== undefined) { const q = $(`.sb-line[data-i="${focus}"] input`, el); if (q) { q.focus(); q.setSelectionRange(at || 0, at || 0); } }
  }
  function prog(p) { st.p = p; const w = $(".sb-prog", box); if (!w || !p) return; w.hidden = !st.busy; $("b", w).style.width = Math.round(Math.max(0, Math.min(1, p.f || 0)) * 100) + "%"; $("span", w).textContent = p.t || ""; }
  const start = (k) => { st.busy = k; st.ctl = { stop: false }; st.p = { f: 0, t: "" }; say(""); render(); }, stop = () => { st.busy = ""; st.p = null; };

  // ---------------- Satır boyu ----------------
  const cv = document.createElement("canvas").getContext("2d"), FAM = {};
  // Seçilen yazı tipi: bilgisayardaki dosya (PostScript adıyla), yoksa paneldeki Hakimi. Ölçü ve önizleme aynı tipi kullanır.
  const hakW = (ps) => { const m = /^ZTHakimi-(\w+)$/.exec(ps), H1 = (window.FluxPrCust && window.FluxPrCust.HAK) || [], x = m && H1.find((q) => q[0] === m[1]); return x ? x[1] : 0; };
  const css = (ps, px) => { const f = FAM[ps], w = hakW(ps); return (f && f.ok ? "400 " : (w || 700) + " ") + px + "px " + (f && f.ok ? '"' + f.n + '", ' : "") + "Hakimi, sans-serif"; };
  async function fontReady(ps) {
    if (FAM[ps]) return FAM[ps].p;
    const f = FAM[ps] = { n: "sbf" + Object.keys(FAM).length, ok: false };
    f.p = (async () => {
      try { const ff = new FontFace(f.n, `local("${ps.replace(/["\\]/g, "")}")`); await ff.load(); document.fonts.add(ff); f.ok = true; } catch (e) { try { await document.fonts.load((hakW(ps) || 700) + " 20px Hakimi", "ığşAB"); } catch (x) { } }
    })();
    return f.p;
  }
  const emW = (s) => { cv.font = css(O.font, 100); return cv.measureText(s).width / 100; };
  const upx = (w, h) => O.sz * Math.min(w, h) / 1080; // bir şablon biriminin sekans pikseli
  const xy = () => { const s = st.seq || { w: 1080, h: 1920 }, P = O.pos === "free" ? O.y : O.pos === "mid" ? 50 : s.h > s.w * 1.05 ? (O.pos === "top" ? 17 : 74) : (O.pos === "top" ? 12 : 87); return { x: O.pos === "free" ? O.x : 50, y: P }; };
  // Satırın yeri: bağlantı noktası (x, y) üstüne gelir; kutu kadrajdan taşmaz, sığmıyorsa küçülür. Dönüş: ölçek çarpanı + kutu ortası (0-1)
  function layout(txt, w, h) {
    const u = upx(w, h), M = 0.04, pad = O.box ? 2 * O.bpad : O.look === "outline" ? 8 : 0, H0 = O.box ? BOXH + BK * O.bpad : BH, tw = emW(txt) * UN + pad, k = Math.min(1, (1 - 2 * M) * w / (tw * u)), bw = tw * u * k / w, bh = H0 * u * k / h, p = xy(), a = O.anc.split(",").map(Number);
    const c = (v, half) => Math.max(M + half, Math.min(1 - M - half, v));
    return { k, u: u * k, bw, bh, x: c(p.x / 100 + (1 - a[0]) * bw / 2, bw / 2), y: c(p.y / 100 + (1 - a[1]) * bh / 2, bh / 2) };
  }
  const rgba = (c, a) => `rgba(${[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join(",")},${a / 100})`;
  function preview() {
    const el = $(".sb-prev", box); if (!el || !st.L.length) return;
    const s = st.seq || { w: 1080, h: 1920 }, r = Math.min(230 / s.w, 260 / s.h), l = st.L[st.cur || 0] || st.L[0], t = A.styleText(l.t, SO()) || "Aa", b = el.firstElementChild, q = layout(t, s.w, s.h), dark = O.col === "#111212", px = UN * q.u * r;
    el.style.width = Math.round(s.w * r) + "px"; el.style.height = Math.round(s.h * r) + "px";
    b.textContent = t; b.className = O.box ? "box" : O.look; const bh = q.bh * s.h * r;
    b.style.cssText = `font:${css(O.font, px)};line-height:${bh}px;height:${bh}px;width:${q.bw * s.w * r + 2}px;left:${q.x * 100}%;top:${q.y * 100}%;color:${O.col};` + (O.box ? `background:${rgba(O.bcol, O.bop)};border-radius:${bh / 2 * O.brad / 100}px` : O.look === "outline" && !dark ? "text-shadow:" + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => `${(3.5 * q.u * r * Math.cos(i * Math.PI / 6)).toFixed(2)}px ${(3.5 * q.u * r * Math.sin(i * Math.PI / 6)).toFixed(2)}px 0 #000`).join(",") : "");
    b.dataset.t = t;
  }
  let FL = null, FW = null;
  /** Font listesinin bölümleri (js/fontpick.js): FLUX'ın kutudaki fontu, sonra bilgisayardakiler */
  const loadF = () => { const P = window.FluxPrCust; if (!FW) FW = P && P.fonts ? P.fonts().then((a) => { const seen = {}; FL = a.map((f) => ({ ps: P.psOf(f[0]) || f[5] || "", n: f[1] + (f[2] ? " " + f[2] : ""), file: f[6] || "" })).filter((f) => f.ps && !/^ZTHakimi/.test(f.ps) && f.ps[0] !== "." && !seen[f.ps] && (seen[f.ps] = 1)); }) : Promise.resolve(); return FW; };
  function fontG() {
    const P = window.FluxPrCust, F = FL || [], H1 = ((P && P.HAK) || []).map((x) => ({ ps: "ZTHakimi-" + x[0], n: "Hakimi " + x[0], css: `font-family:Hakimi;font-weight:${x[1]}` })), miss = O.font && !/^ZTHakimi/.test(O.font) && !F.some((f) => f.ps === O.font) ? [{ ps: O.font, n: O.font }] : [];
    return [{ h: "FLUX", L: H1 }, { h: T().fontSys, L: miss.concat(F) }];
  }
  const fontNm = () => { const x = fontG().reduce((a, g) => a || g.L.find((f) => f.ps === O.font), null); return x ? x.n : O.font; };
  function fontPick(b) { const w = !FL, l = st.L[st.cur || 0] || st.L[0]; window.FluxFontPick.open(b, { groups: fontG(), cur: O.font, sample: l ? A.styleText(l.t, SO()).slice(0, 40) : "Aa", wait: w, on: (ps) => { O.font = ps; save(); fontReady(O.font).then(() => { reflow(); save(); render(); }); } }); if (w) loadF().then(() => { FL = FL || []; window.FluxFontPick.update(fontG()); }); }
  function maxLen(w, h) {
    const k = O.len === "auto" ? (h > w * 1.05 ? "s" : "l") : O.len, all = st.L.map((l) => A.styleText(l.t, SO())).join(" ") || "ortalama yazı", px = UN * upx(w, h);
    return Math.max(6, Math.min(MAXC[k], Math.floor(0.82 * w / (emW(all) / all.length * px))));
  }
  function reflow() { const s = st.seq; if (!s || !st.L.length) return; let W = []; st.L.forEach((l) => { W = W.concat(A.wordsFrom(l)); }); st.L = A.lines(W, { max: maxLen(s.w, s.h), lang: s.lang || "tr" }); }

  // ---------------- İşler ----------------
  async function install() {
    const E = engine(), t = T(); start("install");
    try {
      await E.install((p) => prog({ f: p.ph === "down" ? p.f : p.f, t: p.ph === "down" ? t.pDown(mb(p.n), mb(p.of)) : t.pOpen }), st.ctl);
      stop(); render(); say(t.setOK, "ok");
    } catch (e) { stop(); render(); say(e.code === "ASR_STOP" ? t.stopped : errOf(e), e.code === "ASR_STOP" ? "" : "err"); }
  }
  async function decode(file) { // WAV dışındaki sesler: tarayıcının çözücüsü, 16 kHz mono
    const N = node(); if (N.fs.statSync(file).size > 1.5e9) { const e = new Error(); e.code = "SB_BIG"; throw e; }
    const b = N.fs.readFileSync(file), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    let a; try { a = await new Promise((r, j) => { const p = new C(1, 1, A.SR).decodeAudioData(ab, r, j); if (p && p.catch) p.catch(j); }); } catch (x) { const e = new Error(); e.code = "SB_DEC"; throw e; }
    const o = new Float32Array(a.length); for (let c = 0; c < a.numberOfChannels; c++) { const d = a.getChannelData(c); for (let i = 0; i < o.length; i++) o[i] += d[i] / a.numberOfChannels; }
    return { pcm: o };
  }
  const isWav = (N, f) => { try { const d = N.fs.openSync(f, "r"), b = window.Buffer ? window.Buffer.alloc(12) : Buffer.alloc(12); N.fs.readSync(d, b, 0, 12, 0); N.fs.closeSync(d); return /^(RIFF|RF64|BW64)....WAVE$/s.test(b.toString("latin1")); } catch (e) { return false; } };
  const wavDur = (N, f) => { let d = 0, h = null; try { h = N.fs.openSync(f, "r"); d = A.wavInfo(N.fs, h).dur || 0; } catch (e) { d = 0; } finally { try { if (h !== null) N.fs.closeSync(h); } catch (e) { } } return d; };
  /** Sekansın sesini yazıya döker; arayüze dokunmaz (altyazı ve Otomatik Vurgu ortak kullanır).
   * o: {rng "sel" | "all" | "io", file, tracks: yalnız bu ses izleri, ctl {stop}, prog(p)} -> {R {words}, I sbinfo, R0, none, wide, less, from, heard} */
  async function hearSeq(o) {
    const E = engine(), N = node(), t = T(), ctl = o.ctl || { stop: false }, say2 = o.prog || (() => 0); let tmp = "", off = 0, R0 = null, none = false, grab = null, used = false, less = null, wide = false, from = "", heard = 0;
    try {
      const I = JSON.parse(await host("sbinfo"));
      let src = o.file;
      if (!o.file) {
        if (I.au === 0) { const e = new Error(); e.code = "SB_NOAUD"; throw e; }
        if (o.rng === "sel") { if (I.sel && I.sel.length) { R0 = I.sel; wide = !!I.wide; } else none = true; }
        const io = o.rng === "io"; if (io && !I.io) { const e = new Error(); e.code = "SB_NOIO"; throw e; }
        const P = A.wavPreset(N, N.plat, I.app);
        // 1. yol: kliplerin kendi dosyaları. Premiere'e hiç dışa aktarma yaptırmaz, ses yarım gelemez. Olmazsa 2. yol: dışa aktarma
        const rg = io ? I.io : R0 ? [R0[0][0], R0[R0.length - 1][1]] : [0, I.end];
        const direct = async (solo) => {
          if (!I.parts) return null;
          const K = {}; I.parts.forEach((x) => { if (x.q) K[x.k] = 1; }); used = solo && Object.keys(K).length > 0 && I.parts.some((x) => !K[x.k]);
          const Q = I.parts.filter((x) => (!used || K[x.k]) && (!o.tracks || o.tracks.indexOf(x.k) >= 0) && x.e > rg[0] && x.s < rg[1]); if (!Q.length) return null;
          try { const pcm = await A.mix(N.fs, Q, rg, async (f) => (await decode(f)).pcm, (f) => isWav(N, f), ctl); less = null; return { pcm }; } catch (e) { if (e.code === "ASR_STOP") throw e; used = false; return null; }
        };
        // solo: seçili klibin ses izi dışındakiler dışa aktarma sürerken susturulur (müzik karışmasın)
        grab = async (solo) => {
          const m = await direct(solo); if (m) { from = "file"; heard = rg[1] - rg[0]; off = rg[0]; return m; }
          if (!P) { const e = new Error(); e.code = "SB_EPR"; throw e; }
          from = "pr"; off = io ? I.io[0] : R0 ? R0[0][0] : 0;
          const nm = "flux-altyazi-" + Date.now(), d = N.os.tmpdir(), out = N.path.join(d, nm + "." + P.ext); tmp = out;
          const r = await host("sbexport", { id: I.id, out, epr: P.path, io: io ? 1 : 0, solo: solo ? 1 : 0, only: o.tracks || null }); used = /^S:/.test(r);
          let hit = ""; for (let i = 0, last = -1, same = 0; i < 60 && !hit; i++) { const f = N.fs.readdirSync(d).find((x) => x.indexOf(nm) === 0 && /\.(wav|aiff?|mp3|aac|m4a)$/i.test(x)); if (f) { const z = N.fs.statSync(N.path.join(d, f)).size; same = z > 44 && z === last ? same + 1 : 0; if (same > 2) hit = N.path.join(d, f); last = z; } if (!hit) { if (ctl.stop) throw Object.assign(new Error(), { code: "ASR_STOP" }); await new Promise((q) => setTimeout(q, 250)); } }
          if (!hit) { const e = new Error(); e.code = "SB_EXP"; e.detail = r.replace(/^S:/, ""); throw e; }
          // Dosya hâlâ yazılıyor olabilir: süresi beklenenden kısaysa uzamasını bekle (en çok ~8 sn)
          const want = io ? I.io[1] - I.io[0] : I.end; let d0 = wavDur(N, hit);
          for (let i = 0; i < 16 && d0 > 0 && want > 0 && d0 < want - 1; i++) { if (ctl.stop) throw Object.assign(new Error(), { code: "ASR_STOP" }); await new Promise((q) => setTimeout(q, 500)); d0 = wavDur(N, hit); }
          less = d0 > 0 && want > 0 && d0 < want - 1 ? [d0, want] : null; heard = R0 ? rg[1] - rg[0] : d0; return hit;
        };
        src = await grab(!!R0); if (io) R0 = null;
      }
      const open = async (x) => (typeof x !== "string" ? x : isWav(N, x) ? x : await decode(x)), wav = await open(src);
      const hear = (x) => E.transcribe(x, (p) => {
        if (p.ph === "prep") { say2({ f: 0.02, t: t.pPrep }); return; }
        say2({ f: 0.05 + 0.95 * p.f, t: t.pAsr + (p.eta > 1 ? " · " + t.left(mm(p.eta)) : "") });
      }, ctl, R0 && from !== "file" ? [R0[0][0], R0[R0.length - 1][1]] : null);
      let R; try { R = await hear(wav); } catch (e) { // seçili klibin kendi sesinde konuşma yoksa bütün izler dinlenir
        if (e.code !== "ASR_NOSPEECH" || !used) throw e;
        if (tmp) { try { N.fs.unlinkSync(tmp); } catch (x) { } } src = await grab(false); R = await hear(await open(src));
      }
      R.words.forEach((w) => { w.s += off; w.e += off; });
      if (R0) R.words = R.words.filter((w) => { const m = (w.s + w.e) / 2; return R0.some((q) => m >= q[0] && m <= q[1]); });
      if (!R.words.length) { const e = new Error(); e.code = "ASR_NOSPEECH"; throw e; }
      return { R, I, R0, none, wide, less, from, heard };
    } finally { if (tmp) { try { N.fs.unlinkSync(tmp); } catch (e) { } } }
  }
  async function run(file) {
    const t = T(); start("run");
    try {
      prog({ f: 0, t: t.pAudio }); await paint();
      const { R, I, R0, none, wide, less, from, heard } = await hearSeq({ file, rng: O.rng, ctl: st.ctl, prog });
      st.seq = { id: I.id, nm: I.nm, w: I.w, h: I.h, end: I.end, rng: R0, lang: R.lang || LN() }; st.cur = 0;
      await fontReady(O.font);
      st.L = [{ s: 0, e: 0, t: R.words.map((w) => w.w).join(" "), ws: R.words }]; reflow();
      const wn = [none ? t.noSel : "", wide ? t.wide : "", R0 && I.more > 0 ? t.more(I.more) : "", less ? t.short(mm(less[0]), mm(less[1])) : "", R.left > 1.5 ? t.left2(Math.round(R.left)) : ""].filter(Boolean), W = R.words;
      stop(); save(); render(); say([t.done(st.L.length), t.cov(mm(W[0].s), mm(W[W.length - 1].e)) + (from ? " (" + t.heard(heard ? mm(heard) : "", from) + ")" : "")].concat(wn).join(" · "), wn.length ? "warn" : "ok");
    } catch (e) { stop(); render(); say(e.code === "ASR_STOP" ? t.stopped : errOf(e), e.code === "ASR_STOP" ? "" : "err"); }
  }
  async function pickFile() {
    let f = ""; try { const r = window.cep.fs.showOpenDialogEx ? window.cep.fs.showOpenDialogEx(false, false, T().file, "", ["wav", "mp3", "m4a", "aac", "mp4", "mov"]) : window.cep.fs.showOpenDialog(false, false, T().file, "", ["wav", "mp3", "m4a", "aac", "mp4", "mov"]); f = r && r.err === 0 && r.data && r.data[0] ? r.data[0] : ""; } catch (e) { f = ""; }
    if (!f) return; f = decodeURIComponent(String(f).replace(/^file:\/{2}(?=\/)/, "").replace(/%(?![0-9A-Fa-f]{2})/g, "%25")); run(f);
  }
  const final = () => A.times(st.L, { end: st.seq && st.seq.end > 0 ? st.seq.end : undefined }).map((r) => { // seçili klibin dışına taşmaz
    const q = st.seq && st.seq.rng && st.seq.rng.find((x) => (r.s + r.e) / 2 >= x[0] && (r.s + r.e) / 2 <= x[1]);
    return Object.assign(r, q ? { s: Math.max(r.s, q[0]), e: Math.min(r.e, q[1]) } : {}, { t: A.styleText(r.t, SO()) });
  }).filter((r) => r.t && r.e - r.s > 0.04);
  async function place() {
    const done = (id) => { st.placed = { seq: id, ids: keep.map((k) => k[0]).concat(ids), t: keep.map((k) => k[1]).concat(ts), vi }; };
    const t = T(); start("place"); let ids = [], ts = [], keep = [], warn = {}, vi = -1; const old = st.placed;
    try {
      const I = JSON.parse(await host("sbinfo")); if (st.seq && st.seq.id !== I.id) { const e = new Error(); e.code = "SB_SEQ"; throw e; }
      st.seq = { id: I.id, nm: I.nm, w: I.w, h: I.h, end: I.end, rng: (st.seq && st.seq.rng) || null, lang: (st.seq && st.seq.lang) || "tr" };
      const dark = O.col === "#111212", R = final(); if (!R.length) { const e = new Error(); e.code = "SB_NOLINE"; throw e; }
      await fontReady(O.font);
      // 1920'den geniş satır varsa büyük tuval: yazı hiçbir boyutta büyütülmüş görüntü olmaz
      const wpx = (q) => q.bw * I.w, key = "text_caption" + (O.box ? "_box" : O.look === "outline" && !dark ? "_outline" : "") + (R.some((x) => wpx(layout(x.t, I.w, I.h)) > CANV) ? "_4k" : "");
      const man = JSON.parse(await host("man", { key }));
      const cx = (x) => window.FluxMgtLib.mapCx({ cat: "text", id: "caption", cx: Object.assign({ txt: x, col: O.col, font: O.font }, O.box ? { boxCol: O.bcol } : {}), fields: [], man }).w.concat(O.box ? man.props.filter((x) => BR[x.r]).map((x) => ({ n: x.n, a: "n", v: O[BR[x.r]], key: x.r })) : []);
      if (old && old.seq === I.id && old.ids.length) { // yalnız bu aralıktaki eskiler kalkar; başka klibin altyazısı kalır
        prog({ f: 0, t: t.pOld }); const rg = st.seq.rng, rm = [];
        old.ids.forEach((id, i) => { const x = old.t && old.t[i]; if (rg && x !== undefined && !rg.some((q) => x >= q[0] - 0.05 && x < q[1])) keep.push([id, x]); else rm.push(id); });
        if (rm.length) await host("sbclear", { id: I.id, ids: rm }); if (old.vi !== undefined) vi = old.vi; st.placed = null;
      }
      vi = +(await host("sbtrack", { id: I.id, s: R[0].s, e: R[R.length - 1].e, vi })); const t0 = Date.now();
      const put = async (i) => {
        const q = layout(R[i].t, I.w, I.h), r = JSON.parse(await host("sbplace", { id: I.id, key, vi, s: R[i].s, e: R[i].e, x: q.x, y: q.y, sz: O.sz * q.k, wp: wpx(q), fx: O.fx, writes: cx(R[i].t) }));
        (r.w || []).forEach((w) => { warn[w] = 1; }); if (r.bad) warn.SB_WRITE = 1; return r.id;
      };
      const NID = [];
      for (let i = 0; i < R.length; i++) {
        if (st.ctl.stop) throw Object.assign(new Error(), { code: "ASR_STOP" });
        prog({ f: i / R.length, t: t.pPlace(i + 1, R.length) + (i > 4 ? " · " + t.left(mm((Date.now() - t0) / i * (R.length - i) / 1000)) : "") });
        NID[i] = await put(i); if (NID[i]) { ids.push(NID[i]); ts.push(R[i].s); }
      }
      // Son denetim: sonradan gelen klip öncekini ezmiş ya da kısaltmış olabilir; eksik satır bir kez daha konur
      const chk = async () => { const K = R.map((x, i) => [NID[i], x.s, x.e, i]).filter((x) => x[0]), c = JSON.parse(await host("sbcheck", { id: I.id, L: K })); return c.miss.map((j) => K[j][3]); };
      let lost = await chk();
      if (lost.length) {
        await host("sbclear", { id: I.id, ids: lost.map((i) => NID[i]) });
        for (const i of lost) { const k = ids.indexOf(NID[i]); if (k >= 0) { ids.splice(k, 1); ts.splice(k, 1); } NID[i] = await put(i); if (NID[i]) { ids.push(NID[i]); ts.push(R[i].s); } }
        if ((await chk()).length) warn.SB_LOST = 1;
      }
      done(I.id); stop(); save(); render();
      const w = Object.keys(warn).map((c) => t.err[c] || (L().warns && typeof L().warns[c] === "string" && L().warns[c]) || "").filter(Boolean); say(t.placed(R.length, vi + 1) + (w.length ? " · " + w.join(" · ") : ""), w.length ? "warn" : "ok");
    } catch (e) { if (ids.length || keep.length) done(st.seq.id); stop(); save(); render(); say((e.code === "ASR_STOP" ? t.stopped : errOf(e)) + (ids.length ? " · " + t.part(ids.length) : ""), e.code === "ASR_STOP" ? "" : "err"); }
  }
  async function clear() {
    try { const n = +(await host("sbclear", { id: st.placed.seq, ids: st.placed.ids })); st.placed = null; save(); render(); say(T().cleared(n), "ok"); } catch (e) { say(errOf(e), "err"); }
  }
  function srt() {
    const N = node(), t = T(), nm = ((st.seq && st.seq.nm) || "altyazi").replace(/[\\/:*?"<>|]/g, "-") + ".srt"; let p = "";
    try { const f = window.cep.fs, r = f.showSaveDialogEx(t.srt, N.os.homedir(), ["srt"], nm); if (r && r.err === 0) { if (!r.data) return; p = /\.srt$/i.test(r.data) ? r.data : r.data + ".srt"; } } catch (e) { p = N.path.join(N.os.homedir(), "Desktop", nm); }
    try { N.fs.writeFileSync(p, "\ufeff" + A.srt(final()), "utf8"); say(t.srtOK + " " + p, "ok"); } catch (e) { say(t.err.ASR_IO + " (" + e.message + ")", "err"); }
  }

  // ---------------- Olaylar ----------------
  box.addEventListener("click", (e) => {
    const d = e.target.closest("[data-do]"), s = e.target.closest("[data-sb] button"), c = e.target.closest("[data-col]"), g = e.target.closest("[data-go]"), x = e.target.closest("[data-del]");
    if (d) { const k = d.dataset.do; if (k === "stop") { if (st.ctl) st.ctl.stop = true; return; } if (st.busy) return; ({ install, run: () => run(), file: pickFile, place, clear, srt })[k](); return; }
    if (g) { host("sbgo", { id: st.seq && st.seq.id, t: st.L[+g.dataset.go].s }).catch((er) => say(errOf(er), "err")); return; }
    if (st.busy) return; const fb = e.target.closest("[data-sbf]"); if (fb) { fontPick(fb); return; }
    const an = e.target.closest("[data-anc]"); if (an) { O.anc = an.dataset.anc; save(); render(); return; }
    if (s) { const k = s.parentNode.dataset.sb, v = s.dataset.v; if (k === "spoken") { if (!st.busy) spoken(v); return; } if (k === "pos") O.anc = "1,1"; O[k] = v === "true" ? true : v === "false" ? false : k === "sz" ? +v : v; if (k === "len" || k === "sz" || k === "upper") reflow(); save(); render(); return; }
    const bc = e.target.closest("[data-bcol]"); if (bc) { O.bcol = bc.dataset.bcol; save(); render(); return; }
    if (c) { O.col = c.dataset.col; save(); render(); return; }
    if (x) { st.L.splice(+x.dataset.del, 1); save(); listOnly(); }
  });
  box.addEventListener("change", (e) => { if (e.target.dataset.r === "sz") { reflow(); save(); render(); return; } });
  box.addEventListener("focusin", (e) => { const r = e.target.closest(".sb-line"); if (r) { st.cur = +r.dataset.i; preview(); } });
  box.addEventListener("input", (e) => {
    const rk = e.target.dataset.r; if (rk) { O[rk] = +e.target.value; e.target.nextElementSibling.textContent = rk === "sz" ? pxOf() : e.target.value + (e.target.dataset.u || ""); if (rk === "sz") $$("[data-sb=sz] .on", box).forEach((b) => b.classList.remove("on")); save(); preview(); return; }
    const k = e.target.dataset.xy; if (k) { const p = xy(); O.x = p.x; O.y = p.y; O[k] = +e.target.value; O.pos = "free"; e.target.nextElementSibling.textContent = e.target.value + "%"; $$("[data-sb=pos] .on", box).forEach((b) => b.classList.remove("on")); save(); preview(); return; }
    const r = e.target.closest(".sb-line"); if (r) { st.L[+r.dataset.i].t = e.target.value; save(); preview(); } });
  box.addEventListener("keydown", (e) => {
    const r = e.target.closest(".sb-line"); if (!r || e.target.tagName !== "INPUT" || e.isComposing || st.busy) return;
    const i = +r.dataset.i, l = st.L[i], a = e.target.selectionStart, b = e.target.selectionEnd, v = e.target.value; e.stopPropagation();
    if (e.key === "Enter") { // imleçten böl
      e.preventDefault(); const A1 = v.slice(0, a).trim(), B1 = v.slice(a).trim(); if (!A1 || !B1) return;
      const W = A.wordsFrom(Object.assign({}, l, { t: A1 + " " + B1 })), k = A1.split(/\s+/).length, p = W.slice(0, k), q = W.slice(k);
      st.L.splice(i, 1, { s: l.s, e: p[p.length - 1].e, t: A1, ws: p }, { s: q[0].s, e: l.e, t: B1, ws: q }); save(); listOnly(i + 1, 0);
    } else if (e.key === "Backspace" && a === 0 && b === 0 && i > 0) { // öncekiyle birleştir
      e.preventDefault(); const p = st.L[i - 1], at = String(p.t).trim().length + 1;
      st.L.splice(i - 1, 2, { s: p.s, e: l.e, t: (String(p.t).trim() + " " + v.trim()).trim(), ws: A.wordsFrom(p).concat(A.wordsFrom(l)) }); save(); listOnly(i - 1, at);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") { const q = $(`.sb-line[data-i="${i + (e.key === "ArrowDown" ? 1 : -1)}"] input`, box); if (q) { e.preventDefault(); q.focus(); } }
  });
  new MutationObserver(() => render()).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  window.addEventListener("beforeunload", () => { if (st.ctl) st.ctl.stop = true; });
  render(); fontReady(O.font).then(preview);
  window.FluxSubs = { st, O, spoken, layout, render, final, reflow, engine, hear: hearSeq, installEngine: (prog2, ctl) => engine().install(prog2, ctl), io: { node, host, errOf, decode, isWav, wavDur } }; // io: js/silence.js
})();
