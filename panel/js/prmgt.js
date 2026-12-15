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
  // v5.4: yaygın boyutlar (AE'de seçmeli üretim); Premiere'de tam eşleşme yoksa AE açıksa sekans boyutunda üretilir,
  // değilse en yakın en-boy oranındaki şablon kadraja sığdırılır (host MG.fit)
  const SIZES = { h: [1920, 1080], v: [1080, 1920], s: [1080, 1080], p: [1080, 1350], k: [3840, 2160] };
  const MODS = ["counter", "fx", "overlay", "device", "organize", "expr", "keys", "maps"];
  const PK = "flux.mgt";
  const pref = Object.assign({ size: "h", miss: "clip" }, (() => { try { return JSON.parse(localStorage.getItem(PK) || "{}"); } catch (e) { return {}; } })());
  // v5.5 prcust: şablon yoksa varsayılan Hazır klip (iç içe sekans güvenilir değildi); eski kayıt bir kez taşınır, sonra kullanıcı seçimi kalır
  if (!pref.prcust1) { pref.miss = "clip"; pref.prcust1 = 1; try { localStorage.setItem(PK, JSON.stringify(pref)); } catch (e) { } }
  if (!Array.isArray(pref.sizes) || !pref.sizes.length) pref.sizes = [SIZES[pref.size] ? pref.size : "h"];
  pref.sizes = pref.sizes.filter((k) => SIZES[k]); if (!pref.sizes.length) pref.sizes = ["h"];
  if (["clip", "warn", "nest"].indexOf(pref.miss) < 0) pref.miss = "clip";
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
  // Premiere: önce sekans boyutu (tam), sonra önbellekteki boyutlardan en-boy oranı en yakın (eşitse sekansa en yakın çözünürlük)
  function sizesOf(cat, id) {
    const s = st.info && st.info.set, pre = key(cat, id, 0, 0).replace(/0x0$/, ""), out = [];
    if (!s) return out;
    for (const k of s) { if (k.indexOf(pre) !== 0) continue; const m = /^(\d+)x(\d+)$/.exec(k.slice(pre.length)); if (m) out.push([+m[1], +m[2], k]); }
    return out;
  }
  function pick(cat, id, W, Hh) {
    const s = st.info && st.info.set; if (!s) return "";
    const k0 = key(cat, id, W, Hh); if (s.has(k0)) return k0;
    const ar = Math.log((W || 16) / (Hh || 9));
    let best = "", bd = 1e9;
    for (const [w, h, k] of sizesOf(cat, id)) {
      const d = Math.abs(Math.log(w / h) - ar) * 1000 + Math.abs(Math.log(Math.min(w, h) / Math.min(W || 1920, Hh || 1080)));
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }
  const exact = (cat, id, W, Hh) => !!(st.info && st.info.set && st.info.set.has(key(cat, id, W, Hh)));
  const say = (cat, id) => { const p = items(cat).find((x) => x.id === id) || { id, tr: id }; return p; };
  async function nest(cat, id, P, onMsg) {
    if (onMsg) onMsg(M().nesting);
    return String(await H().evalScript(`Moraj.mgt('nest', ${JSON.stringify({ P, name: nameOf(cat, say(cat, id)) })})`) || "");
  }
  // MGT_IMPORT: Premiere klibi betik döndükten sonra ekleyebilir -> kısa bekleyip yeniden bakılır
  async function placeKey(k) {
    let r = String(await H().evalScript(`Moraj.mgt('place', ${JSON.stringify({ key: k })})`) || "");
    if (/^ERR\|MGT_IMPORT\|/.test(r)) {
      await sleep(1200);
      const r2 = String(await H().evalScript("Moraj.mgt('seek')") || "");
      if (/^OK\|/.test(r2)) r = r2;
    }
    return r;
  }
  async function btBuild(cat, id, W, Hh, onMsg) {
    const m = M(), p = say(cat, id), want = key(cat, id, W, Hh);
    const A = { ext: H().extPath ? H().extPath() : "", ver: String((window.MORAJ_CONFIG || {}).version || ""), mods: MODS, build: buildArgs(cat, p, W, Hh, true) };
    const r = String(await H().evalScript(`Moraj.mgt('bt', ${JSON.stringify(A)})`) || "");
    if (!/^OK\|sent/.test(r)) return "";
    const t0 = Date.now();
    while (Date.now() - t0 < 120000) {
      if (onMsg) onMsg(m.asking(Math.round((Date.now() - t0) / 1000)));
      const h = String(await H().evalScript(`Moraj.mgt('has', ${JSON.stringify({ key: want })})`) || "");
      if (h === "OK|1") { await sleep(400); await list(true); return want; }
      await sleep(1000);
    }
    return "";
  }
  function pathSync(cat, id) {
    if (!st.info) return "";
    const q = st.seq || { w: 1920, h: 1080 }, k = pick(cat, id, q.w, q.h);
    // sürükle-bırak dosya yolu: tam boyut ya da aynı en-boy oranı (ölçek gerekmez sayılır)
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
    // Tam boyut yok ve After Effects açık: şablon sekansın kendi boyutunda üretilir (BridgeTalk)
    if (!exact(cat, id, I.w, I.h) && info.bt) { const b = await btBuild(cat, id, I.w, I.h, onMsg); if (b) k = b; }
    if (k) {
      let r = await placeKey(k);
      // Bozuk önbellek dosyası silindi (MGT_BAD): AE açıksa bir kez yeniden üretilir
      if (/^ERR\|MGT_BAD\|/.test(r) && info.bt) { const b = await btBuild(cat, id, I.w, I.h, onMsg); if (b) r = await placeKey(b); }
      if (/^OK\|/.test(r)) mark();
      if (/^OK\|/.test(r) || pref.miss === "warn" || !/^ERR\|MGT_(IMPORT|BAD|LOCKED)\|/.test(r)) return { res: r };
      // Şablon eklenemedi: v5.5 — varsayılan Hazır klip (ayrıntılı hata notta); iç içe yedek yalnız kullanıcı seçtiyse (yazı)
      if (pref.miss === "nest" && cat === "text") {
        const rn = await nest(cat, id, P, onMsg);
        return /^OK\|/.test(rn) ? { res: rn, pre: errText(r) } : { res: r };
      }
      return /^ERR\|MGT_LOCKED\|/.test(r) ? { res: r } : { note: errText(r) + " — " + m.fellBack };
    }
    mark();
    if (pref.miss === "warn") return { res: "ERR|MGT_MISSING|" };
    if (pref.miss === "nest" && cat === "text") {
      const rn = await nest(cat, id, P, onMsg);
      if (/^OK\|/.test(rn)) return { res: rn };
      return { note: m.missing + " — " + errText(rn) + " — " + m.fellBack };
    }
    return { note: m.missing + " — " + m.fellBack };
  }

  // ---------------- After Effects: üret ----------------
  async function build(opts) {
    opts = opts || {};
    const m = M();
    if (st.busy) return { busy: true };
    const info = await list(true);
    if (!info) { st.msg = errText("ERR|NO_MOD|mogrt"); renderSet(); return { err: st.msg }; }
    const szs = (opts.size ? [opts.size] : pref.sizes).map((k) => SIZES[k]).filter(Boolean), todo = [];
    for (const sz of szs) for (const cat of cats()) for (const p of items(cat)) {
      if (opts.only && !(opts.only[0] === cat && opts.only[1] === p.id)) continue;
      if (opts.force || !info.set.has(key(cat, p.id, sz[0], sz[1]))) todo.push([cat, p, sz]);
    }
    if (!todo.length) { st.msg = m.allReady; renderSet(); return { ok: 0, fail: [], total: 0 }; }
    st.busy = true; st.stop = false; st.msg = "";
    let ok = 0; const bad = [];
    for (let i = 0; i < todo.length; i++) {
      if (st.stop) break;
      const [cat, p, sz] = todo[i], nm = nameOf(cat, p) + (szs.length > 1 ? " · " + sz[0] + "×" + sz[1] : "");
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
    const szs = pref.sizes.map((k) => SIZES[k]), all2 = all * szs.length;
    const have = info ? szs.reduce((b, sz) => b + cats().reduce((a, c) => a + items(c).filter((p) => info.set.has(key(c, p.id, sz[0], sz[1]))).length, 0), 0) : 0;
    const anyHave = info ? info.keys.length : 0;
    if (isAE) {
      box.innerHTML = `<div class="mgt">
        <div class="updrow"><button class="btn primary" id="mgtGo" ${st.busy ? "disabled" : ""}>${esc(m.go)}</button><button class="btn ghost" id="mgtAll" ${st.busy ? "disabled" : ""}>${esc(m.all)}</button></div>
        <div class="seg mgt-size" id="mgtSize">${Object.keys(SIZES).map((k) => `<button data-mz="${k}" class="${pref.sizes.indexOf(k) >= 0 ? "on" : ""}">${esc(m.size[k])}</button>`).join("")}</div>
        <p class="mgt-note">${esc(info ? m.count(have, all2) : m.noHost)}${info ? ` <code title="${esc(info.dir)}">${esc(info.dir)}</code>` : ""}</p>
        <div class="mgt-prog" id="mgtProg" hidden><i><b></b></i><span></span><button class="btn ghost" id="mgtStop">${esc(m.stop)}</button></div>
        <p class="mgt-msg">${esc(st.msg)}</p><p class="mgt-note">${esc(m.sizeHelp)}</p><p class="mgt-note">${esc(m.aeHelp)}</p></div>`;
      renderProg();
    } else if (isPR) {
      box.innerHTML = `<div class="mgt">
        <p class="mgt-note">${esc(info ? (anyHave ? m.prCount(anyHave) : m.prNone) : m.noHost)}</p>
        <div class="mgt-miss"><span>${esc(m.missL)}</span><div class="seg" id="mgtMiss">${["clip", "warn", "nest"].map((k) => `<button data-mm="${k}" class="${pref.miss === k ? "on" : ""}">${esc(m.miss[k])}</button>`).join("")}</div></div>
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
    else if (b.dataset.mz) {
      // çoklu seçim: en az bir boyut seçili kalır
      const z = b.dataset.mz, i = pref.sizes.indexOf(z);
      if (i >= 0) { if (pref.sizes.length > 1) pref.sizes.splice(i, 1); } else pref.sizes.push(z);
      pref.size = pref.sizes[0]; savePref(); renderSet();
    }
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
        const has = on(cat) && !!(isPR ? pathSync(cat, c.dataset.id) : pref.sizes.some((z) => st.info.set.has(key(cat, c.dataset.id, SIZES[z][0], SIZES[z][1]))));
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

  window.FluxMGT = { cats, items, key, list, place, build, buildOne, pathSync, mark, sync, renderSet, pick, SIZES, _st: st, _pref: pref };
})();
