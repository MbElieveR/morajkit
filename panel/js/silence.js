/* FLUX v6.4 — Sessizlik Kesici (Premiere Pro). Ses kliplerin kendi dosyalarından okunur (js/subs.js io + js/asr.js mix), boşluklar
 * ses seviyesinden bulunur (model inmez), kesme jsx/prtools.jsx'te sekansın kopyasında yapılır. detect/plan saf işlevlerdir (node ile de test edilir). */
(function (root) {
  "use strict";
  const HOP = 0.01;
  // 10 ms'lik pencerelerde ses düzeyi (dB). pcm: 16 kHz mono
  function levels(pcm, sr) {
    const w = Math.round(sr * HOP), n = Math.floor(pcm.length / w), L = new Float32Array(n);
    for (let i = 0; i < n; i++) { let e = 0; for (let j = i * w, z = j + w; j < z; j++) e += pcm[j] * pcm[j]; L[i] = Math.max(-90, 10 * Math.log10(e / w + 1e-12)); }
    const S = new Float32Array(n); // 50 ms yumuşatma
    for (let i = 0; i < n; i++) { let s = 0, k = 0; for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) { s += L[j]; k++; } S[i] = s / k; }
    return S;
  }
  // Zemin gürültüsü ile konuşma düzeyi arasında bir eşik. sens 0-100 (50: aradaki mesafenin %40'ı)
  function threshold(L, sens) {
    const a = Float32Array.from(L).sort(), q = (p) => a[Math.min(a.length - 1, Math.floor(p * a.length))] || -90;
    const hi = q(0.95), lo = Math.max(q(0.08), hi - 55); return { hi, lo, thr: hi - lo < 9 ? lo - 1 : Math.min(lo + (hi - lo) * (0.15 + 0.5 * sens / 100), hi - 30 + 0.24 * sens) }; // boşluksuz / müzikli kayıtta konuşmanın kendisi kesilmesin
  }
  // -> boşluklar [[s, e]] (sn, 0 = pcm başı), pay düşülmüş
  function detect(L, o) {
    const T = threshold(L, o.sens), n = L.length, V = []; let i = 0;
    while (i < n) { // açılış eşikte, kapanış 4 dB altında: kelime sonları kırpılmaz
      if (L[i] < T.thr) { i++; continue; }
      let j = i; while (j < n && L[j] >= T.thr - 4) j++;
      let a = i; while (a > 0 && L[a - 1] >= T.thr - 4) a--;
      V.push([a * HOP, j * HOP]); i = j;
    }
    const S = V.filter((v) => v[1] - v[0] >= 0.06), out = [], end = n * HOP; let p = 0; // 60 ms'den kısa tıkırtı konuşma değildir
    if (!S.length) return [];
    const add = (a, b, head, tail) => { if (b - a < o.min) return; const s = head ? a : a + o.pad, e = tail ? b : b - o.pad * 0.8; if (e - s >= 0.12) out.push([s, e]); };
    S.forEach((v, k) => { add(p, v[0], k === 0, false); p = v[1]; }); add(p, end, false, true);
    return out;
  }
  // Kesilecek boşluklar -> kareye oturmuş aralıklar + kalan parçalar [s, e, kaydırma]. end: sekans sonu
  function plan(G, fps, end) {
    const up = (t) => Math.ceil(t * fps - 1e-6) / fps, dn = (t) => Math.floor(t * fps + 1e-6) / fps, R = [], K = []; let p = 0, sh = 0;
    G.forEach((g) => { const s = Math.max(up(g[0]), R.length ? R[R.length - 1][1] : 0), e = g[1] >= end - 0.5 / fps ? end : dn(g[1]); if (e - s >= 2.5 / fps) R.push([s, e]); });
    R.forEach((r) => { if (r[0] > p) K.push([p, r[0], sh]); sh += r[1] - r[0]; p = r[1]; });
    if (end > p + 0.5 / fps) K.push([p, end, sh]);
    return { R, K, cut: sh };
  }
  const API = { levels, threshold, detect, plan };
  if (typeof window === "undefined") { module.exports = API; return; }

  const $ = (s, r) => (r || document).querySelector(s), esc = (x) => String(x === undefined || x === null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const L = () => window.I18N[document.documentElement.lang === "en" ? "en" : "tr"], T = () => L().sil, IO = () => window.FluxSubs && window.FluxSubs.io;
  const KEY = "flux.sil", O = { sens: 50, min: 0.5, pad: 0.12, rng: "all" };
  try { Object.assign(O, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch (e) { } };
  const st = { I: null, on: {}, lv: null, off: 0, rgs: null, G: [], skip: {}, busy: false, ctl: null, msg: "", kind: "", made: null };
  const num = (v) => v.toLocaleString(document.documentElement.lang === "en" ? "en" : "tr");
  const mm = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const fail = (code, d) => Object.assign(new Error(code), { code, detail: d || "" }), rest = () => new Promise((r) => setTimeout(r, 40));
  const errT = (e) => (T().err[e.code] ? T().err[e.code] + (/SC_(RAZOR|MOVE|REM|CLONE|AUD)/.test(e.code) && e.detail ? " (" + e.detail + ")" : "") : IO().errOf(e));
  const say = (m, k) => { st.msg = m || ""; st.kind = k || ""; const el = $("#silMsg"); if (el) { el.textContent = st.msg; el.className = "sil-msg " + st.kind; } };
  const prog = (f, t) => { const w = $("#silProg"); if (!w) return; w.hidden = !st.busy; $("b", w).style.width = Math.round(100 * Math.max(0, Math.min(1, f))) + "%"; $("span", w).textContent = t || ""; };
  const chk = () => { if (st.ctl && st.ctl.stop) throw fail("ASR_STOP"); };

  const keep = () => st.G.filter((g) => !st.skip[g[0].toFixed(2)]);
  function recalc() {
    st.G = [];
    if (!st.lv) return;
    const n = st.lv.length * HOP;
    (st.rgs || [[st.off, st.off + n]]).forEach((r) => { // seçimde her klip kendi içinde aranır
      const a = Math.max(0, Math.round((r[0] - st.off) / HOP)), b = Math.min(st.lv.length, Math.round((r[1] - st.off) / HOP));
      detect(st.lv.subarray(a, b), O).forEach((g) => st.G.push([g[0] + a * HOP + st.off, g[1] + a * HOP + st.off]));
    });
  }
  const P = () => plan(keep(), st.I.fps, st.I.end);
  function stat() {
    const el = $("#silStat"); if (!el || !st.lv) return; const p = P(), t = T();
    el.textContent = p.R.length ? t.stat(p.R.length, num(Math.round(p.cut * 10) / 10), mm(st.I.end), mm(st.I.end - p.cut)) : t.none;
    const b = $("#silCut"); b.disabled = st.busy || !p.R.length; b.textContent = t.cut(p.R.length); $("#silMark").disabled = st.busy || !p.R.length;
    draw();
  }
  function draw() {
    const c = $("#silWave"); if (!c || !st.lv) return;
    const z = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight, g = c.getContext("2d"), n = st.lv.length, cs = getComputedStyle(c), th = threshold(st.lv, O.sens); c.width = W * z; c.height = H * z; g.setTransform(z, 0, 0, z, 0, 0);
    const X = (t) => (t - st.off) / (n * HOP) * W;
    st.G.forEach((q) => { const s = st.skip[q[0].toFixed(2)]; g.fillStyle = s ? "rgba(130,130,130,.18)" : "rgba(229,72,77,.34)"; g.fillRect(X(q[0]), 0, Math.max(1, X(q[1]) - X(q[0])), H); });
    g.fillStyle = cs.color;
    for (let x = 0; x < W; x += 2) { let m = -90; for (let i = Math.floor(x / W * n), e = Math.max(i + 1, Math.floor((x + 2) / W * n)); i < e && i < n; i++) if (st.lv[i] > m) m = st.lv[i]; const h = Math.max(1, Math.min(1, (m - th.hi + 50) / 54) * H * 0.92); g.fillRect(x, (H - h) / 2, 1.4, h); }
  }
  const tracks = () => (st.I ? st.I.tr.map((x) => `<label class="sil-tr"><input type="checkbox" data-tr="${x.i}" ${st.on[x.i] ? "checked" : ""} ${st.busy ? "disabled" : ""}><b>A${x.i + 1}</b><span>${esc(x.nm)}</span></label>`).join("") : "");
  const rg = (k, a, b, s, u) => `<label class="sil-r" title="${esc(k === "sens" ? T().sensTip : "")}"><span>${esc(T()[k])}</span><input type="range" min="${a}" max="${b}" step="${s}" data-r="${k}" value="${O[k]}" ${st.busy ? "disabled" : ""}><output>${num(O[k])}${u}</output></label>`;
  function render() {
    const M = $("#silModal"); if (!M) return; const t = T();
    $("#silT").textContent = t.t; $("#silSub").textContent = t.sub;
    $("#silBody").innerHTML = `<div class="sil-row"><span>${esc(t.rng)}</span><div class="seg">${[["all", t.rAll], ["sel", t.rSel]].map((x) => `<button data-g="${x[0]}" class="${O.rng === x[0] ? "on" : ""}" ${st.busy ? "disabled" : ""}>${esc(x[1])}</button>`).join("")}</div></div>` +
      (st.I && st.I.tr.length > 1 ? `<div class="sil-trs"><p title="${esc(t.trTip)}">${esc(t.tr)}</p>${tracks()}<small>${esc(t.trTip)}</small></div>` : "") +
      `<button class="btn ${st.lv ? "" : "primary"}" id="silFind" ${st.busy ? "disabled" : ""}>${esc(st.lv ? t.again : t.find)}</button>` +
      `<div id="silProg" class="sil-prog" ${st.busy ? "" : "hidden"}><i><b></b></i><span></span><button class="btn" id="silStop">${esc(t.stop)}</button></div>` +
      (st.lv ? `<canvas id="silWave" title="${esc(t.tip)}"></canvas><p class="sil-stat" id="silStat"></p>${rg("sens", 0, 100, 5, "")}${rg("min", 0.2, 2, 0.05, " " + t.s)}${rg("pad", 0, 0.5, 0.01, " " + t.s)}<small>${esc(t.tip)}</small>` +
        `<div class="sil-foot"><button class="btn primary" id="silCut"></button><button class="btn" id="silMark">${esc(t.mark)}</button></div>` : "") +
      `<p id="silMsg" class="sil-msg ${st.kind}" role="status">${esc(st.msg)}</p>`;
    stat();
  }
  async function info() {
    const I = JSON.parse(await IO().host("scinfo")), same = st.I && st.I.id === I.id && JSON.stringify(st.I.tr) === JSON.stringify(I.tr);
    if (!same) { st.on = {}; const cam = I.tr.some((x) => x.cam); I.tr.forEach((x, k) => { st.on[x.i] = cam ? !!x.cam : k === 0; }); st.lv = null; st.skip = {}; }
    st.I = I; return I;
  }
  const guard = async (f) => {
    if (st.busy) return; st.busy = true; st.ctl = { stop: false }; say(""); render();
    try { await f(); } catch (e) { say(e.code === "ASR_STOP" ? (e.note || L().sb.stopped) : errT(e) + (e.note ? " " + e.note : ""), e.code === "ASR_STOP" ? "" : "err"); }
    st.busy = false; render();
  };
  async function find() {
    prog(0.1, T().pRead); await rest();
    const N = IO().node(), A = window.FluxASR, old = st.lv; st.lv = null;
    try {
      const I = await info(), R = O.rng === "sel" ? I.sel : null; if (O.rng === "sel" && !(R && R.length)) throw fail("SC_NOSEL");
      const on = I.tr.filter((x) => st.on[x.i]).map((x) => x.i); if (!on.length) throw fail("SC_NOTR");
      const rng = R ? [R[0][0], R[R.length - 1][1]] : [0, I.end], dec = async (f) => (await IO().decode(f)).pcm, wav = (f) => IO().isWav(N, f);
      let pcm = null, why = "", tmp = "";
      if (I.parts) { try { pcm = await A.mix(N.fs, I.parts.filter((x) => on.indexOf(x.k) >= 0 && x.e > rng[0] && x.s < rng[1]), rng, dec, wav, st.ctl); } catch (e) { if (e.code === "ASR_STOP") throw e; why = e.detail || e.message; } }
      if (!pcm) { // hızı değişmiş klip vb.: Premiere sekansın sesini dışa aktarır
        prog(0.3, T().pRead); const E = A.wavPreset(N, N.plat, I.app); if (!E) throw fail("SC_AUD", why);
        const nm = "flux-sessizlik-" + Date.now(), d = N.os.tmpdir(); tmp = N.path.join(d, nm + "." + E.ext);
        try {
          await IO().host("sbexport", { id: I.id, out: tmp, epr: E.path, io: 0, solo: 0 });
          let hit = "", last = -1, same = 0; for (let i = 0; i < 60 && !hit; i++) { chk(); const f = N.fs.readdirSync(d).find((x) => x.indexOf(nm) === 0 && /\.(wav|aiff?|mp3|aac|m4a)$/i.test(x)); if (f) { const z = N.fs.statSync(N.path.join(d, f)).size; same = z > 44 && z === last ? same + 1 : 0; last = z; if (same > 2) hit = N.path.join(d, f); } if (!hit) await new Promise((r) => setTimeout(r, 250)); }
          if (!hit) throw fail("SC_AUD", why); tmp = hit; const W = wav(hit), D = W ? IO().wavDur(N, hit) : I.end;
          pcm = await A.mix(N.fs, [{ p: hit, s: 0, e: Math.min(D, I.end), i: 0, g: 1 }], rng, dec, wav, st.ctl);
        } finally { try { N.fs.unlinkSync(tmp); } catch (e) { } }
      }
      chk(); st.off = rng[0]; st.rgs = R; st.skip = {}; st.lv = levels(pcm, A.SR); recalc();
    } catch (e) { st.lv = old; throw e; }
  }
  const same = async () => { const id = st.I.id, e = st.I.end, I = JSON.parse(await IO().host("scinfo")); if (I.id !== id || Math.abs(I.end - e) > 0.05) { st.lv = null; throw fail("SC_SEQ"); } return I; };
  async function cut() {
    const t = T(), h = IO().host; let C = null; const p = P(), a = st.I.tr.filter((x) => st.on[x.i]).map((x) => x.i), src = st.I.id;
    await same();
    try {
      prog(0.03, t.pCopy); await rest(); C = JSON.parse(await h("scbegin", { id: src, name: st.I.nm + " · " + t.suf }));
      const Z = []; p.R.forEach((r) => { if (r[0] > 0) Z.push(r[0]); if (r[1] < st.I.end - 0.5 / st.I.fps) Z.push(r[1]); });
      const by = async (list, k, op, key, f0, f1, tx) => { for (let i = 0; i < list.length; i += k) { chk(); prog(f0 + (f1 - f0) * i / list.length, tx(Math.min(i + k, list.length), list.length)); await h(op, { id: C.id, a, [key]: list.slice(i, i + k) }); } };
      await by(Z, 8, "sccut", "T", 0.06, 0.6, t.pCut);
      await by(p.R, 40, "screm", "R", 0.6, 0.72, () => t.pRem);
      await by(p.K, 10, "scpack", "K", 0.72, 0.97, () => t.pPack);
      await h("scend", { id: C.id, a }); st.lv = null; st.I = null;
      say(t.done(p.R.length, C.nm), "ok");
    } catch (e) { // yarım kopya bırakma
      if (C) { let ok = ""; try { ok = await h("scdel", { id: C.id, src }); } catch (x) { ok = ""; } e.note = ok !== "1" ? t.stay : e.code === "ASR_STOP" ? t.stopped : t.back; }
      throw e;
    }
  }
  async function mark() { await same(); const R = P().R; await IO().host("scmark", { id: st.I.id, R }); say(T().marked(R.length), "ok"); }

  function build() {
    if ($("#silModal")) return;
    const M = document.createElement("div"); M.className = "modal og sil"; M.id = "silModal"; M.hidden = true;
    M.innerHTML = `<div class="sheet og-sheet" role="dialog" aria-modal="true" aria-labelledby="silT"><div class="og-head"><h2 id="silT"></h2><button class="og-x" id="silX" aria-label="close"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div><p class="sub" id="silSub"></p><div class="og-body" id="silBody"></div></div>`;
    document.body.appendChild(M);
    const at = (e) => { const r = $("#silWave").getBoundingClientRect(); return st.off + (e.clientX - r.left) / r.width * st.lv.length * HOP; };
    M.addEventListener("click", (e) => {
      if (e.target === M || e.target.closest("#silX")) { close(); return; }
      if (e.target.id === "silStop") { if (st.ctl) st.ctl.stop = true; return; }
      if (st.busy) return;
      const g = e.target.closest("[data-g]"); if (g) { O.rng = g.dataset.g; save(); st.lv = null; render(); return; }
      if (e.target.id === "silFind") guard(find); else if (e.target.id === "silCut") guard(cut); else if (e.target.id === "silMark") guard(mark);
      else if (e.target.id === "silWave") IO().host("scgo", { id: st.I.id, t: Math.max(0, at(e)) }).catch(() => 0);
    });
    M.addEventListener("dblclick", (e) => { if (e.target.id !== "silWave" || st.busy) return; const x = at(e), q = st.G.find((g) => x >= g[0] && x <= g[1]); if (q) { const k = q[0].toFixed(2); if (st.skip[k]) delete st.skip[k]; else st.skip[k] = 1; stat(); } });
    M.addEventListener("input", (e) => { const k = e.target.dataset.r; if (!k) return; O[k] = +e.target.value; e.target.nextElementSibling.textContent = num(O[k]) + (k === "sens" ? "" : " " + T().s); save(); st.skip = {}; recalc(); stat(); });
    M.addEventListener("change", (e) => { const k = e.target.dataset.tr; if (k !== undefined) { st.on[k] = e.target.checked; st.lv = null; render(); } });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !M.hidden) close(); });
    window.addEventListener("resize", () => { if (!M.hidden) draw(); });
  }
  function close() { if (st.busy) return; $("#silModal").hidden = true; }
  function open() { build(); render(); $("#silModal").hidden = false; render(); if (!st.busy && IO()) info().then(render).catch((e) => { st.I = null; st.lv = null; render(); say(errT(e), "err"); }); }
  root.FluxSilence = Object.assign(API, { open, close, st, O });
})(typeof window !== "undefined" ? window : this);
