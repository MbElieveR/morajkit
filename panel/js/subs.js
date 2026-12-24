/* FLUX v5.11 — Otomatik altyazı sekmesi (yalnız Premiere Pro, Türkçe).
 * Sekansın sesi (Premiere'in kendi WAV ön ayarı) -> js/asr.js (bilgisayarda çalışan konuşma tanıma) -> düzeltilebilir satırlar ->
 *   FLUX yazı şablonları (jsx/mogrt.jsx MG.sb*): her satır ayrı, Premiere'de düzenlenebilir bir şablon klibi, tek izde.
 */
(function () {
  "use strict";
  const A = window.FluxASR, cep = window.__adobe_cep__, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (x) => String(x === undefined || x === null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  let app = ""; try { app = cep ? JSON.parse(cep.getHostEnvironment()).appName : ""; } catch (e) { app = ""; }
  const box = $("#subsBox"); if (!box || app !== "PPRO") return;
  if (!A) { box.innerHTML = `<div class="notice">Altyazı bölümü yüklenemedi (asr.js). FLUX'u yeniden güncelle. / Subtitles failed to load (asr.js). Update FLUX again.</div>`; return; }
  const L = () => window.I18N[document.documentElement.lang === "en" ? "en" : "tr"], T = () => L().sb, H = () => window.FluxHost;
  // Altyazıya uygun, kısa girişli yazı efektleri
  const STY = ["fade_up", "pop", "blur_in", "word_slide", "rise_line", "mask_reveal", "typewriter", "drop_in", "slam_in", "glitch"];
  const COL = ["#FFFFFF", "#FFE14D", "#ACDB3C", "#111212"], MAXC = { xs: 12, s: 24, l: 42 }, SZ = { s: 0.95, m: 1.25, l: 1.65 };
  const KEY = "flux.subs", O = Object.assign({ sty: "fade_up", box: true, len: "auto", sz: "m", pos: "low", col: "#FFFFFF", punct: false, upper: false, io: false }, load().o || {});
  const st = { busy: "", ctl: null, p: null, msg: "", kind: "", L: [], seq: null, placed: null, raw: null };
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  let saveT = 0; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify({ o: O, L: st.L, seq: st.seq, placed: st.placed })); } catch (e) { } }, 150); };
  { const d = load(); if (Array.isArray(d.L) && d.seq) { st.L = d.L; st.seq = d.seq; } if (d.placed) st.placed = d.placed; }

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
    if (ENG) return ENG;
    const N = node(); if (!N) return null;
    let words = null; try { words = N.fs.readFileSync(H().extPath() + "/assets/asr/turbo-words.bin"); } catch (e) { return null; }
    ENG = A.Engine({ node: N, plat: N.plat, words });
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
  function render() {
    const t = T(), E = engine(), ready = !!E && E.ready(), busy = st.busy, has = st.L.length > 0;
    let h = "";
    if (!E) { box.innerHTML = `<div class="notice">${esc(t.noNode)}</div>`; return; }
    if (!E.ok().sup) { box.innerHTML = `<div class="notice">${esc(t.err.ASR_PLAT)}</div>`; return; }
    if (!ready) h += `<div class="sb-card"><b>${esc(t.setT)}</b><p>${esc(t.setP(mb(E.need())))}</p><div class="sb-row"><button class="btn primary" data-do="install" ${busy ? "disabled" : ""}>${esc(t.setB)}</button></div></div>`;
    else h += `<div class="sb-row sb-top"><button class="btn primary" data-do="run" ${busy ? "disabled" : ""}><svg viewBox="0 0 20 20"><rect x="7.5" y="2.5" width="5" height="9" rx="2.5"/><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5"/></svg>${esc(has ? t.again : t.run)}</button>` +
      `<div class="ctl"><label>${esc(t.range)}</label>${seg("io", [[false, t.rAll], [true, t.rIO]], O.io)}</div><button class="btn" data-do="file" ${busy ? "disabled" : ""} title="${esc(t.fileTip)}">${esc(t.file)}</button></div>`;
    h += `<div class="sb-prog" ${busy ? "" : "hidden"}><i><b></b></i><span></span><button class="btn" data-do="stop">${esc(t.stop)}</button></div><p class="sb-msg ${st.kind}" role="status">${esc(st.msg)}</p>`;
    if (has) {
      const nmS = (id) => { const K = (window.MORAJ.text || []).find((x) => x.id === id), en = document.documentElement.lang === "en"; return K ? (typeof K.name === "object" ? K.name[en ? "en" : "tr"] : (en && K.en) || K.tr || K.name || id) : id; };
      h += `<div class="toolbar sb-opts"><div class="ctl"><label>${esc(t.style)}</label><select class="inp" data-sel="sty">${STY.map((s) => `<option value="${s}" ${s === O.sty ? "selected" : ""}>${esc(nmS(s))}</option>`).join("")}</select></div>` +
        `<div class="ctl"><label>${esc(t.box)}</label>${seg("box", [[true, t.yes], [false, t.no]], O.box)}</div>` +
        `<div class="ctl"><label>${esc(t.len)}</label>${seg("len", [["auto", t.lenO.auto], ["xs", t.lenO.xs], ["s", t.lenO.s], ["l", t.lenO.l]], O.len)}</div>` +
        `<div class="ctl"><label>${esc(t.size)}</label>${seg("sz", [["s", t.szO.s], ["m", t.szO.m], ["l", t.szO.l]], O.sz)}</div>` +
        `<div class="ctl"><label>${esc(t.pos)}</label>${seg("pos", [["low", t.posO.low], ["mid", t.posO.mid], ["top", t.posO.top]], O.pos)}</div>` +
        `<div class="ctl"><label>${esc(t.punct)}</label>${seg("punct", [[true, t.yes], [false, t.no]], O.punct)}</div>` +
        `<div class="ctl"><label>${esc(t.upper)}</label>${seg("upper", [[true, t.yes], [false, t.no]], O.upper)}</div>` +
        `<div class="ctl"><label>${esc(t.color)}</label><div class="sb-cols">${COL.map((c) => `<button data-col="${c}" class="${c === O.col ? "on" : ""}" style="background:${c}" title="${c}" aria-label="${c}"></button>`).join("")}</div></div></div>` +
        `<p class="hint">${t.editTip}</p><div class="sb-list">${st.L.map(row).join("")}</div>` +
        `<div class="sb-row sb-foot"><button class="btn primary" data-do="place" ${busy ? "disabled" : ""}>${esc(t.place(st.L.length))}</button><button class="btn" data-do="srt">${esc(t.srt)}</button>` +
        (st.placed && st.placed.ids.length ? `<button class="btn" data-do="clear" ${busy ? "disabled" : ""}>${esc(t.clear)}</button>` : "") + `</div>`;
    }
    box.innerHTML = h; if (busy) prog(st.p);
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
  const cv = document.createElement("canvas").getContext("2d");
  const emW = (s) => { cv.font = "900 100px Hakimi, sans-serif"; return cv.measureText(s).width / 100; };
  function maxLen(w, h) {
    const k = O.len === "auto" ? (h > w * 1.05 ? "s" : "l") : O.len, all = st.L.map((l) => A.styleText(l.t, O)).join(" ") || "ortalama yazı", px = 55 * SZ[O.sz] * Math.min(w, h) / 1080;
    return Math.max(6, Math.min(MAXC[k], Math.floor(0.82 * w / (emW(all) / all.length * px))));
  }
  function reflow() { const s = st.seq; if (!s || !st.L.length) return; let W = []; st.L.forEach((l) => { W = W.concat(A.wordsFrom(l)); }); st.L = A.lines(W, { max: maxLen(s.w, s.h) }); }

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
  async function run(file) {
    const E = engine(), N = node(), t = T(); let tmp = "", off = 0; start("run");
    try {
      prog({ f: 0, t: t.pAudio }); await paint();
      const I = JSON.parse(await host("sbinfo"));
      let src = file;
      if (!file) {
        if (I.au === 0) { const e = new Error(); e.code = "SB_NOAUD"; throw e; }
        if (O.io && !I.io) { const e = new Error(); e.code = "SB_NOIO"; throw e; }
        const P = A.wavPreset(N, N.plat, I.app); if (!P) { const e = new Error(); e.code = "SB_EPR"; throw e; }
        const nm = "flux-altyazi-" + Date.now(), d = N.os.tmpdir(); tmp = N.path.join(d, nm + "." + P.ext);
        const r = await host("sbexport", { id: I.id, out: tmp, epr: P.path, io: O.io ? 1 : 0 });
        let hit = ""; for (let i = 0, last = -1; i < 40 && !hit; i++) { const f = N.fs.readdirSync(d).find((x) => x.indexOf(nm) === 0 && /\.(wav|aiff?|mp3|aac|m4a)$/i.test(x)); if (f) { const z = N.fs.statSync(N.path.join(d, f)).size; if (z > 44 && z === last) hit = N.path.join(d, f); last = z; } if (!hit) { if (st.ctl.stop) throw Object.assign(new Error(), { code: "ASR_STOP" }); await new Promise((q) => setTimeout(q, 250)); } }
        if (!hit) { const e = new Error(); e.code = "SB_EXP"; e.detail = r; throw e; }
        src = tmp = hit; if (O.io) off = I.io[0];
      }
      const wav = isWav(N, src) ? src : await decode(src);
      const R = await E.transcribe(wav, (p) => {
        if (p.ph === "prep") { prog({ f: 0.02, t: t.pPrep }); return; }
        prog({ f: 0.05 + 0.95 * p.f, t: t.pAsr + (p.eta > 1 ? " · " + t.left(mm(p.eta)) : "") });
      }, st.ctl);
      st.seq = { id: I.id, nm: I.nm, w: I.w, h: I.h, end: I.end };
      R.words.forEach((w) => { w.s += off; w.e += off; });
      st.L = [{ s: 0, e: 0, t: R.words.map((w) => w.w).join(" "), ws: R.words }]; reflow();
      stop(); save(); render(); say(t.done(st.L.length), "ok");
    } catch (e) { stop(); render(); say(e.code === "ASR_STOP" ? t.stopped : errOf(e), e.code === "ASR_STOP" ? "" : "err"); }
    finally { if (tmp) { try { N.fs.unlinkSync(tmp); } catch (e) { } } }
  }
  async function pickFile() {
    let f = ""; try { const r = window.cep.fs.showOpenDialogEx ? window.cep.fs.showOpenDialogEx(false, false, T().file, "", ["wav", "mp3", "m4a", "aac", "mp4", "mov"]) : window.cep.fs.showOpenDialog(false, false, T().file, "", ["wav", "mp3", "m4a", "aac", "mp4", "mov"]); f = r && r.err === 0 && r.data && r.data[0] ? r.data[0] : ""; } catch (e) { f = ""; }
    if (!f) return; f = decodeURIComponent(String(f).replace(/^file:\/{2}(?=\/)/, "").replace(/%(?![0-9A-Fa-f]{2})/g, "%25")); run(f);
  }
  const final = () => A.times(st.L, { end: st.seq && st.seq.end > 0 ? st.seq.end : undefined }).map((r) => Object.assign(r, { t: A.styleText(r.t, O) })).filter((r) => r.t);
  async function place() {
    const t = T(), G = window.FluxMGT; start("place"); let ids = [], warn = {};
    try {
      const I = JSON.parse(await host("sbinfo")); if (st.seq && st.seq.id !== I.id) { const e = new Error(); e.code = "SB_SEQ"; throw e; }
      st.seq = { id: I.id, nm: I.nm, w: I.w, h: I.h, end: I.end };
      const key = "text_" + O.sty + (O.box ? "_box" : ""), R = final(); if (!R.length) { const e = new Error(); e.code = "SB_NOLINE"; throw e; }
      if (G && G.feFix) { try { await G.feFix(key); } catch (e) { } }
      const man = JSON.parse(await host("man", { key }));
      const cx = (x) => window.FluxMgtLib.mapCx({ cat: "text", id: O.sty, cx: Object.assign({ txt: x, col: O.col }, O.box ? { boxCol: O.col === "#111212" ? "#FFFFFF" : "#111212" } : {}), fields: [], man }).w;
      if (st.placed && st.placed.seq === I.id && st.placed.ids.length) { prog({ f: 0, t: t.pOld }); await host("sbclear", { id: I.id, ids: st.placed.ids }); st.placed = null; }
      const vi = +(await host("sbtrack", { id: I.id, s: R[0].s, e: R[R.length - 1].e })), y = O.pos === "mid" ? 0.5 : I.h > I.w * 1.05 ? (O.pos === "top" ? 0.17 : 0.74) : (O.pos === "top" ? 0.12 : 0.87), px = 55 * SZ[O.sz] * Math.min(I.w, I.h) / 1080, t0 = Date.now();
      for (let i = 0; i < R.length; i++) {
        if (st.ctl.stop) throw Object.assign(new Error(), { code: "ASR_STOP" });
        prog({ f: i / R.length, t: t.pPlace(i + 1, R.length) + (i > 4 ? " · " + t.left(mm((Date.now() - t0) / i * (R.length - i) / 1000)) : "") });
        const r = JSON.parse(await host("sbplace", { id: I.id, key, vi, s: R[i].s, e: R[i].e, y, sz: SZ[O.sz], mw: emW(R[i].t) * px, writes: cx(R[i].t) }));
        if (r.id) ids.push(r.id); (r.w || []).forEach((w) => { warn[w] = 1; }); if (r.bad) warn.SB_WRITE = 1;
      }
      st.placed = { seq: I.id, ids }; stop(); save(); render();
      const w = Object.keys(warn).map((c) => t.err[c] || (L().warns && typeof L().warns[c] === "string" && L().warns[c]) || "").filter(Boolean); say(t.placed(R.length, vi + 1) + (w.length ? " · " + w.join(" · ") : ""), w.length ? "warn" : "ok");
    } catch (e) { if (ids.length) st.placed = { seq: st.seq.id, ids }; stop(); save(); render(); say((e.code === "ASR_STOP" ? t.stopped : errOf(e)) + (ids.length ? " · " + t.part(ids.length) : ""), e.code === "ASR_STOP" ? "" : "err"); }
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
    if (st.busy) return;
    if (s) { const k = s.parentNode.dataset.sb, v = s.dataset.v; O[k] = v === "true" ? true : v === "false" ? false : v; if (k === "len" || k === "sz" || k === "upper") reflow(); save(); render(); return; }
    if (c) { O.col = c.dataset.col; save(); render(); return; }
    if (x) { st.L.splice(+x.dataset.del, 1); save(); listOnly(); }
  });
  box.addEventListener("change", (e) => { if (e.target.dataset.sel) { O[e.target.dataset.sel] = e.target.value; save(); } });
  box.addEventListener("input", (e) => { const r = e.target.closest(".sb-line"); if (r) { st.L[+r.dataset.i].t = e.target.value; save(); } });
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
  render();
  window.FluxSubs = { st, O, render, final, reflow, engine };
})();
