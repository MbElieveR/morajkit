/* FLUX prmgt — Premiere'de DÜZENLENEBİLİR şablonlar (MOGRT), panel tarafı (host: jsx/mogrt.jsx, Moraj.mgt)
 * After Effects: Ayarlar → "Premiere şablonlarını hazırla": MORAJ ön ayarlarındaki yazı / şekil / sayaç (ve
 *   window.MORAJ.mgtCats ile eklenen) TÜM öğeler tek tek Moraj.mgt('build') ile üretilir (ilerleme, durdur).
 *   Tek öğe: karta sağ tıkla → "Bu öğenin Premiere şablonunu üret" (FluxMGT.buildOne).
 * Premiere: çıktı modu "Düzenlenebilir şablon" iken kart tıklama / çift tıklama / sürükle-bırak şablonu ekler
 *   (Moraj.mgt('place') → sequence.importMGT). Şablon yoksa: After Effects açıksa BridgeTalk ile ürettirilir,
 *   olmazsa açık mesaj + (ayara göre) hazır video klibe geri düşülür.
 * Önbellek anahtarı jsx/mogrt.jsx MG.key ile AYNI: <tür>_<kimlik>_<G>x<Y>
 */
(function () {
  "use strict";
  const cep = window.__adobe_cep__;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (x) => String(x === undefined || x === null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const K = () => window.MORAJ || {};
  const L = () => window.I18N[document.documentElement.lang === "en" ? "en" : "tr"];
  const M = () => L().mgt;
  const H = () => window.FluxHost || {};
  let app = "";
  try { app = cep ? JSON.parse(cep.getHostEnvironment()).appName : ""; } catch (e) { app = ""; }
  const isPR = app === "PPRO", isAE = app === "AEFT";
  const BASE = ["text", "shape", "counter"];
  const cats = () => BASE.concat((K().mgtCats || []).filter((c) => BASE.indexOf(c) < 0));
  const items = (cat) => (K()[cat] || []).filter((p) => p && p.id && !p.noMgt);
  const key = (cat, id, W, Hh) => (String(cat) + "_" + String(id) + "_" + Math.round(W) + "x" + Math.round(Hh)).replace(/[^A-Za-z0-9_\-]/g, "_");
  const SIZES = { h: [1920, 1080], v: [1080, 1920] };
  const MODS = ["counter", "fx", "overlay", "device", "organize", "expr", "keys", "maps"];
  const PK = "flux.mgt";
  const pref = Object.assign({ size: "h", miss: "clip" }, (() => { try { return JSON.parse(localStorage.getItem(PK) || "{}"); } catch (e) { return {}; } })());
  const savePref = () => { try { localStorage.setItem(PK, JSON.stringify(pref)); } catch (e) { } };
  const st = { info: null, t: 0, busy: false, stop: false, seq: null, msg: "", prog: null };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------------- Host ----------------
  async function list(fresh) {
    const h = H();
    if (!h.cep || !h.evalScript) return null;
    if (!fresh && st.info && Date.now() - st.t < 4000) return st.info;
    try { if (h.ensureHost) await h.ensureHost(); } catch (e) { }
    const r = String(await h.evalScript("Moraj.mgt('list')") || "");
    if (!/^OK\|/.test(r)) { st.info = null; return null; }
    try { const o = JSON.parse(r.slice(3)); o.set = new Set(o.keys || []); st.info = o; st.t = Date.now(); return o; } catch (e) { st.info = null; return null; }
  }
  async function seqInfo() {
    const r = String(await H().evalScript("Moraj.info()") || "");
    if (!/^OK\|/.test(r)) return { err: r || "ERR|NOHOST|" };
    try { const o = JSON.parse(r.slice(3)); st.seq = o; return o; } catch (e) { return { err: "ERR|EX|" + r }; }
  }
  function errText(r) {
    const q = String(r || "").split("|"), t = L();
    let m = (t.errors && t.errors[q[1]]) || q[1] || r;
    if (typeof m === "function") m = m(q.slice(2).join("|"));
    return q[1] === "EX" ? m + " " + q.slice(2).join("|") : m;
  }
  // Şablon adı: Türkçe öğe adı; tür içinde ya da türler arasında aynı ad varsa türü eklenir (Premiere'de şablon adı benzersiz olmalı)
  function nameOf(cat, p) {
    const n = p.tr || p.en || p.id;
    const dup = cats().some((c) => items(c).some((q) => q !== p && (q.tr || q.en || q.id) === n));
    return dup ? n + " (" + (((window.I18N.tr || {}).tabs || {})[cat] || cat) + ")" : n;
  }
  function buildArgs(cat, p, W, Hh, force) {
    const P = H().payload ? H().payload(cat, p.id) : { cat, id: p.id };
    delete P.prOwn;
    const dur = cat === "counter" ? Math.max(4, (+P.dur || 2) + 2.5) : (P.mode === "both" ? 6 : 5);
    return { P, W, H: Hh, fps: 30, dur, name: nameOf(cat, p), force: !!force };
  }
  // Premiere: sekans boyutu → aynı yön → yatay → dikey
  function pick(cat, id, W, Hh) {
    const s = st.info && st.info.set; if (!s) return "";
    const c = [[W, Hh], W >= Hh ? SIZES.h : SIZES.v, SIZES.h, SIZES.v];
    for (const x of c) { if (!x[0] || !x[1]) continue; const k = key(cat, id, x[0], x[1]); if (s.has(k)) return k; }
    return "";
  }
  function pathSync(cat, id) {
    if (!st.info) return "";
    const q = st.seq || { w: 1920, h: 1080 }, k = pick(cat, id, q.w, q.h);
    return k ? st.info.dir + "/" + k + ".mogrt" : "";
  }

  // ---------------- Premiere: yerleştir ----------------
  // Dönüş: {res} (şablon eklendi ya da hata: apply bunu gösterir) | {note} (şablon yok, hazır klibe düş) | {} (host desteklemiyor)
  async function place(cat, id, P, onMsg) {
    const m = M(), info = await list(true);
    if (!info) return {};
    const I = await seqInfo();
    if (I.err) return { res: I.err };
    let k = pick(cat, id, I.w, I.h);
    if (!k && info.bt) {
      // After Effects açık: şablonu orada ürettir (BridgeTalk), önbellek dosyası görünene kadar bekle
      const p = items(cat).find((x) => x.id === id) || { id, tr: id };
      const sz = I.w >= I.h ? SIZES.h : SIZES.v, want = key(cat, id, sz[0], sz[1]);
      const A = { ext: H().extPath ? H().extPath() : "", ver: String((window.MORAJ_CONFIG || {}).version || ""), mods: MODS, build: buildArgs(cat, p, sz[0], sz[1], false) };
      const r = String(await H().evalScript(`Moraj.mgt('bt', ${JSON.stringify(A)})`) || "");
      if (/^OK\|sent/.test(r)) {
        const t0 = Date.now();
        while (Date.now() - t0 < 90000) {
          if (onMsg) onMsg(m.asking(Math.round((Date.now() - t0) / 1000)));
          const h = String(await H().evalScript(`Moraj.mgt('has', ${JSON.stringify({ key: want })})`) || "");
          if (h === "OK|1") { await sleep(400); await list(true); k = want; break; }
          await sleep(1000);
        }
      }
    }
    if (k) {
      const r = String(await H().evalScript(`Moraj.mgt('place', ${JSON.stringify({ key: k })})`) || "");
      if (/^OK\|/.test(r)) mark();
      return { res: r };
    }
    mark();
    if (pref.miss === "warn") return { res: "ERR|MGT_MISSING|" };
    return { note: m.missing + " — " + m.fellBack };
  }

  // ---------------- After Effects: üret ----------------
  async function build(opts) {
    opts = opts || {};
    const m = M();
    if (st.busy) return { busy: true };
    const info = await list(true);
    if (!info) { st.msg = errText("ERR|NO_MOD|mogrt"); renderSet(); return { err: st.msg }; }
    const sz = opts.size ? SIZES[opts.size] : (SIZES[pref.size] || SIZES.h), todo = [];
    for (const cat of cats()) for (const p of items(cat)) {
      if (opts.only && !(opts.only[0] === cat && opts.only[1] === p.id)) continue;
      if (opts.force || !info.set.has(key(cat, p.id, sz[0], sz[1]))) todo.push([cat, p]);
    }
    if (!todo.length) { st.msg = m.allReady; renderSet(); return { ok: 0, fail: [], total: 0 }; }
    st.busy = true; st.stop = false; st.msg = "";
    let ok = 0; const bad = [];
    for (let i = 0; i < todo.length; i++) {
      if (st.stop) break;
      const [cat, p] = todo[i], nm = nameOf(cat, p);
      st.prog = { i, n: todo.length, nm }; renderProg();
      if (opts.onProg) opts.onProg(i, todo.length, nm);
      const r = String(await H().evalScript(`Moraj.mgt('build', ${JSON.stringify(buildArgs(cat, p, sz[0], sz[1], !!opts.force))})`) || "");
      if (/^OK\|/.test(r)) ok++; else bad.push(nm + ": " + errText(r));
      await sleep(10);
    }
    const stopped = st.stop;
    st.busy = false; st.prog = null;
    await list(true);
    st.msg = m.done(ok, bad.length, stopped) + (bad.length ? " " + bad.slice(0, 3).join(" · ") : "");
    renderSet(); mark();
    return { ok, fail: bad, total: todo.length, stopped };
  }
  const buildOne = (cat, id, size) => build({ only: [cat, id], force: true, size });

  // ---------------- Ayarlar ----------------
  function renderProg() {
    const box = $("#mgtProg"); if (!box) return;
    box.hidden = !st.prog;
    if (!st.prog) return;
    const u = st.prog, m = M();
    $("b", box).style.width = Math.round((u.i / Math.max(1, u.n)) * 100) + "%";
    $("span", box).textContent = m.prog(u.i + 1, u.n, u.nm);
  }
  function renderSet() {
    const box = $("#mgtSet"), lab = $("#setL8"); if (!box) return;
    const m = M(), row = box.closest(".srow");
    if (row) row.hidden = !(isAE || isPR);
    if (lab) lab.textContent = m.setL;
    const info = st.info, all = cats().reduce((a, c) => a + items(c).length, 0);
    const sz = SIZES[pref.size] || SIZES.h;
    const have = info ? cats().reduce((a, c) => a + items(c).filter((p) => info.set.has(key(c, p.id, sz[0], sz[1]))).length, 0) : 0;
    const anyHave = info ? info.keys.length : 0;
    if (isAE) {
      box.innerHTML = `<div class="mgt">
        <div class="updrow"><button class="btn primary" id="mgtGo" ${st.busy ? "disabled" : ""}>${esc(m.go)}</button><button class="btn ghost" id="mgtAll" ${st.busy ? "disabled" : ""}>${esc(m.all)}</button></div>
        <div class="seg mgt-size" id="mgtSize">${Object.keys(SIZES).map((k) => `<button data-mz="${k}" class="${pref.size === k ? "on" : ""}">${esc(m.size[k])}</button>`).join("")}</div>
        <p class="mgt-note">${esc(info ? m.count(have, all) : m.noHost)}${info ? ` <code title="${esc(info.dir)}">${esc(info.dir)}</code>` : ""}</p>
        <div class="mgt-prog" id="mgtProg" hidden><i><b></b></i><span></span><button class="btn ghost" id="mgtStop">${esc(m.stop)}</button></div>
        <p class="mgt-msg">${esc(st.msg)}</p><p class="mgt-note">${esc(m.aeHelp)}</p></div>`;
      renderProg();
    } else if (isPR) {
      box.innerHTML = `<div class="mgt">
        <p class="mgt-note">${esc(info ? (anyHave ? m.prCount(anyHave) : m.prNone) : m.noHost)}</p>
        <div class="mgt-miss"><span>${esc(m.missL)}</span><div class="seg" id="mgtMiss">${["clip", "warn"].map((k) => `<button data-mm="${k}" class="${pref.miss === k ? "on" : ""}">${esc(m.miss[k])}</button>`).join("")}</div></div>
        <p class="mgt-note">${esc(m.prHelp)}</p></div>`;
    }
  }
  document.addEventListener("click", (e) => {
    if (!e.target.closest) return;
    if (e.target.closest("#setBtn")) { list(true).then(renderSet); renderSet(); return; }
    const b = e.target.closest("#mgtSet button"); if (!b) return;
    e.stopPropagation();
    if (b.id === "mgtGo") build({});
    else if (b.id === "mgtAll") build({ force: true });
    else if (b.id === "mgtStop") { st.stop = true; }
    else if (b.dataset.mz) { pref.size = b.dataset.mz; savePref(); renderSet(); }
    else if (b.dataset.mm) { pref.miss = b.dataset.mm; savePref(); renderSet(); }
  }, true);

  // ---------------- Kartlar: şablon rozeti, AE sağ tık menüsü, ipuçları ----------------
  const mode = (cat) => (H().prMode ? H().prMode(cat) : "mgt");
  let markT = 0;
  function mark() {
    clearTimeout(markT);
    markT = setTimeout(async () => {
      if (!isPR && !isAE) return;
      if (!(await list(false))) return;
      if (isPR && !st.seq) await seqInfo();
      const on = (cat) => isAE || mode(cat) === "mgt";
      $$(".card[data-cat]").forEach((c) => {
        const cat = c.dataset.cat;
        if (cats().indexOf(cat) < 0) return;
        const has = on(cat) && !!(isPR ? pathSync(cat, c.dataset.id) : (st.info.set.has(key(cat, c.dataset.id, SIZES[pref.size][0], SIZES[pref.size][1]))));
        c.classList.toggle("mgtok", has);
        let b = $(".mgtb", c);
        if (has && !b) { b = document.createElement("i"); b.className = "mgtb"; c.appendChild(b); }
        if (b) { b.hidden = !has; b.textContent = M().badge; b.title = M().badgeT; }
      });
    }, 60);
  }
  function sync() {
    $$("[data-mgthint]").forEach((el) => {
      const cat = el.dataset.mgthint;
      el.hidden = !(isPR && mode(cat) === "mgt");
      el.textContent = M().hint;
    });
    mark();
    const set = $("#set"); if (set && !set.hidden) renderSet();
  }
  let menu = null;
  const closeMenu = () => { if (menu) { menu.remove(); menu = null; } };
  document.addEventListener("contextmenu", (e) => {
    if (!isAE || !e.target.closest) return;
    const c = e.target.closest(".card[data-cat]");
    if (!c || cats().indexOf(c.dataset.cat) < 0) return;
    e.preventDefault(); closeMenu();
    menu = document.createElement("div"); menu.className = "mgt-menu";
    menu.innerHTML = `<button type="button" data-cat="${esc(c.dataset.cat)}" data-id="${esc(c.dataset.id)}">${esc(M().one)}</button>`;
    document.body.appendChild(menu);
    menu.style.left = Math.min(window.innerWidth - 250, e.clientX) + "px"; menu.style.top = Math.min(window.innerHeight - 50, e.clientY) + "px";
  });
  document.addEventListener("click", async (e) => {
    const b = e.target.closest && e.target.closest(".mgt-menu button");
    if (!b) { closeMenu(); return; }
    const cat = b.dataset.cat, id = b.dataset.id; closeMenu();
    const sEl = $("#statusText"), say = (t, k) => { if (sEl) { sEl.textContent = t; const s = $("#status"); if (s) s.className = "status " + (k || ""); } };
    say(M().oneBusy, "busy");
    const r = await buildOne(cat, id);
    say(r.err ? r.err : (r.fail && r.fail.length ? r.fail[0] : M().oneDone), r.err || (r.fail && r.fail.length) ? "err" : "ok");
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });

  window.FluxMGT = { cats, items, key, list, place, build, buildOne, pathSync, mark, sync, renderSet, _st: st, _pref: pref };
})();
