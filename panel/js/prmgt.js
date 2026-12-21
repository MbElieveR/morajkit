/* FLUX prmgt — Premiere'de DÜZENLENEBİLİR şablonlar (MOGRT), panel tarafı (host: jsx/mogrt.jsx, Moraj.mgt)
 * After Effects: Ayarlar → "Premiere şablonlarını hazırla": MORAJ ön ayarlarındaki yazı / şekil / sayaç (ve
 *   window.MORAJ.mgtCats ile eklenen) TÜM öğeler tek tek Moraj.mgt('build') ile üretilir (ilerleme, durdur).
 *   Tek öğe: karta sağ tıkla → "Bu öğenin Premiere şablonunu üret" (FluxMGT.buildOne).
 * Premiere: çıktı modu "Düzenlenebilir şablon" iken kart tıklama / çift tıklama / sürükle-bırak şablonu ekler
 *   (Moraj.mgt('place') → sequence.importMGT). Şablon yoksa: After Effects açıksa BridgeTalk ile ürettirilir,
 *   olmazsa açık mesaj + (ayara göre) hazır video klibe geri düşülür.
 * Önbellek anahtarı jsx/mogrt.jsx MG.key ile AYNI: <tür>_<kimlik>_<G>x<Y>
 * v5.6 mgtlib: iki kök — kullanıcı önbelleği (öncelikli) + eklenti klasöründeki paketli kütüphane <eklenti>/mgtlib/<VER>/.
 *   Premiere varsayılanı "Şablon varsa şablon": öğenin (tam boyut ya da en yakın oran) şablonu varsa .mogrt eklenir ve
 *   Özelleştir değerleri (P.cx) Temel Grafikler özelliklerine yazılır (js/mgtlib.js mapCx + host MG.applyCx); yoksa hazır klip.
 *   Ayarlar: kütüphaneyi tek .zip'e paketle (AE) / paketi yükle (AE + PR).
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
  // v5.6: konum işaretlerinden yalnız host'un şablonlayabildiği nokta öğeleri (MG.list -> loc)
  // v5.7: noMgt "rig" (konum düzeneği) yalnız yapım projesiyle toplu üretim destekleniyorsa (host bsup) şablonlanır
  const rigOK = (p) => p.noMgt === "rig" && !!(st && st.info && st.info.bsup);
  const items = (cat) => (K()[cat] || []).filter((p) => p && p.id && (!p.noMgt || rigOK(p)) && (cat !== "loc" || !!(st && st.info && Array.isArray(st.info.loc) && st.info.loc.indexOf(p.id) >= 0)));
  const key = (cat, id, W, Hh) => (String(cat) + "_" + String(id) + "_" + Math.round(W) + "x" + Math.round(Hh)).replace(/[^A-Za-z0-9_\-]/g, "_");
  // v5.4: yaygın boyutlar (AE'de seçmeli üretim); Premiere'de tam eşleşme yoksa AE açıksa sekans boyutunda üretilir,
  // değilse en yakın en-boy oranındaki şablon kadraja sığdırılır (host MG.fit)
  const SIZES = { h: [1920, 1080], v: [1080, 1920], s: [1080, 1080], p: [1080, 1350], k: [3840, 2160] };
  const MODS = ["counter", "fx", "overlay", "device", "organize", "expr", "keys", "maps", "typo", "band"];
  const PK = "flux.mgt";
  const pref = Object.assign({ size: "h", miss: "clip" }, (() => { try { return JSON.parse(localStorage.getItem(PK) || "{}"); } catch (e) { return {}; } })());
  // v5.5 prcust: şablon yoksa varsayılan Hazır klip (iç içe sekans güvenilir değildi); eski kayıt bir kez taşınır, sonra kullanıcı seçimi kalır
  if (!pref.prcust1) { pref.miss = "clip"; pref.prcust1 = 1; try { localStorage.setItem(PK, JSON.stringify(pref)); } catch (e) { } }
  if (!Array.isArray(pref.sizes) || !pref.sizes.length) pref.sizes = [SIZES[pref.size] ? pref.size : "h"];
  pref.sizes = pref.sizes.filter((k) => SIZES[k]); if (!pref.sizes.length) pref.sizes = ["h"];
  if (["clip", "warn", "nest"].indexOf(pref.miss) < 0) pref.miss = "clip";
  // v5.6 mgtlib: varsayılan boyutlar yatay + dikey; Premiere'de "Şablon varsa şablon" (use: tpl | clip). Bir kez taşınır.
  if (!pref.lib1) {
    let raw = {}; try { raw = JSON.parse(localStorage.getItem(PK) || "{}") || {}; } catch (e) { raw = {}; }
    if (!Array.isArray(raw.sizes)) pref.sizes = ["h", "v"]; // kullanıcı boyut seçmemişse (eski varsayılan yalnız yatay)
    pref.lib1 = 1; try { localStorage.setItem(PK, JSON.stringify(pref)); } catch (e) { }
  }
  if (["tpl", "clip"].indexOf(pref.use) < 0) pref.use = "tpl";
  const savePref = () => { try { localStorage.setItem(PK, JSON.stringify(pref)); } catch (e) { } };
  const st = { info: null, t: 0, busy: false, stop: false, seq: null, msg: "", prog: null, report: "", libMsg: "", libPath: "", ask: null, cover: null, eta: 0 };
  const LIB = () => window.FluxMgtLib || null;
  const extP = () => (H().extPath ? H().extPath() : "");
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------------- Host ----------------
  async function list(fresh) {
    const h = H();
    if (!h.cep || !h.evalScript) return null;
    if (!fresh && st.info && Date.now() - st.t < 4000) return st.info;
    try { if (h.ensureHost) await h.ensureHost(); } catch (e) { }
    const r = String(await h.evalScript(`Moraj.mgt('list', ${JSON.stringify({ ext: extP() })})`) || "");
    if (!/^OK\|/.test(r)) { st.info = null; return null; }
    try {
      const o = JSON.parse(r.slice(3));
      // v5.6: set = iki kökün birleşimi (Premiere araması), uset = kullanıcı önbelleği (AE üretimi / paketleme), lset = paketli
      o.uset = new Set(Array.isArray(o.ukeys) ? o.ukeys : (o.keys || [])); o.lset = new Set(o.lkeys || []);
      o.set = new Set((o.keys || []).concat(Array.from(o.lset)));
      st.info = o; st.t = Date.now(); return o;
    } catch (e) { st.info = null; return null; }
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
    if (p.base) { const b = say(cat, p.base); return nameOf(cat, b) + " · " + ((M() && M().boxed) || "Kutulu"); } // v5.7: kutulu yazı türevi
    const n = p.tr || p.en || p.id;
    const dup = cats().some((c) => items(c).some((q) => q !== p && (q.tr || q.en || q.id) === n));
    return dup ? n + " (" + (((window.I18N.tr || {}).tabs || {})[cat] || cat) + ")" : n;
  }
  function buildArgs(cat, p, W, Hh, force, pk) {
    const id0 = p.base || p.id; // v5.7: türev (kutulu yazı) temel öğeyle kurulur, anahtar kimliği p.id
    const P = H().payload ? H().payload(cat, id0) : { cat, id: id0 };
    delete P.prOwn; delete P.cx;
    // v5.8 mgtpack: kutusuz anahtar HER ZAMAN kutusuz kurulur (panelde "Kutulu" açıkken de; eskiden kutusuz şablon kutulu çıkıyordu)
    if (cat === "text") P.boxed = !!p.boxed;
    // Paket: yazılar Giriş + Çıkış (Premiere'de korumalı bölgelerle klip boyuna uyar)
    if (pk && cat === "text") P.mode = "both";
    // v5.7: konum öğelerinin yazısı şablonda HEP olsun (Premiere'de değiştirilir / silinir); pinler panelde etiketsiz gelir
    if (cat === "loc" && !String(P.label || "").trim()) { const q = say(cat, id0), t = L(); P.label = (q.sec === "road" ? t.defRoad : t.defLabel) || "Konum"; }
    // v5.8: bant sonsuz döngü (ifade): şablon 60 sn, Premiere'de kırpılır
    const dur = cat === "counter" ? Math.max(4, (+P.dur || 2) + 2.5) : cat === "band" ? 60 : (P.mode === "both" ? 6 : 5);
    const A = { P, W, H: Hh, fps: 30, dur, name: nameOf(cat, p), force: !!force };
    if (p.base) A.kid = p.id;
    return A;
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
  const say = (cat, id) => { const p = items(cat).find((x) => x.id === id) || (K()[cat] || []).find((x) => x && x.id === id) || { id, tr: id }; return p; };
  // v5.7 mgtbatch: kutulu yazı türevi (anahtar kimliği <id>_box) — Premiere'de kutulu yazı açıksa ve türevin şablonu varsa
  const vid = (cat, id, P) => {
    if (cat !== "text" || !P || !P.boxed || P.typo || !st.info || !st.info.set) return id;
    const pre = key(cat, id + "_box", 0, 0).replace(/0x0$/, "");
    for (const k of st.info.set) if (k.indexOf(pre) === 0 && /^\d+x\d+$/.test(k.slice(pre.length))) return id + "_box";
    return id;
  };
  const payOf = (cat, id) => { try { return H().payload ? H().payload(cat, id) : null; } catch (e) { return null; } };
  async function nest(cat, id, P, onMsg) {
    if (onMsg) onMsg(M().nesting);
    return String(await H().evalScript(`Moraj.mgt('nest', ${JSON.stringify({ P, name: nameOf(cat, say(cat, id)) })})`) || "");
  }
  // MGT_IMPORT: Premiere klibi betik döndükten sonra ekleyebilir -> kısa bekleyip yeniden bakılır
  async function placeKey(k, writes) {
    let r = String(await H().evalScript(`Moraj.mgt('place', ${JSON.stringify(writes && writes.length ? { key: k, ext: extP(), writes } : { key: k, ext: extP() })})`) || "");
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
  // v5.6: anahtarın dosyası — kullanıcı önbelleği öncelikli, yoksa paketli kütüphane
  const fileOf = (k) => (!k || !st.info ? "" : (st.info.uset && st.info.uset.has(k)) || !st.info.lib || !(st.info.lset && st.info.lset.has(k)) ? st.info.dir + "/" + k + ".mogrt" : st.info.lib + "/" + k + ".mogrt");
  function pathSync(cat, id) {
    if (!st.info) return "";
    const q = st.seq || { w: 1920, h: 1080 }, k = pick(cat, id, q.w, q.h);
    // sürükle-bırak dosya yolu: tam boyut ya da aynı en-boy oranı (ölçek gerekmez sayılır)
    return k ? fileOf(k) : "";
  }

  // ---------------- Premiere: yerleştir ----------------
  // Dönüş: {res} (şablon eklendi ya da hata: apply bunu gösterir) | {note} (şablon yok, hazır klibe düş) | {} (host desteklemiyor)
  async function place(cat, id, P, onMsg) {
    const m = M(), info = await list(true);
    if (!info) return {};
    id = vid(cat, id, P);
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

  // ---------------- v5.6 mgtlib: Premiere varsayılanı "Şablon varsa şablon" ----------------
  // Karar (eşzamanlı, önbellekteki listeyle): şablon eklenecek mi
  function decideSync(cat, id, W, Hh) {
    const lib = LIB(); if (!lib || !isPR) return "clip";
    const can = cats().indexOf(cat) >= 0 || !!(st.info && st.info.set && Array.from(st.info.set).some((k) => k.indexOf(cat + "_" + id + "_") === 0));
    return lib.decide({ use: pref.use, mode: mode(cat), can, key: st.info ? pick(cat, id, W, Hh) : "" });
  }
  // Eşzamansız: liste + sekans boyutu tazelenir. Dönüş true = şablon eklenmeli (placeCx)
  async function auto(cat, id) {
    if (!isPR || pref.use !== "tpl" || mode(cat) !== "clip") return false;
    const info = await list(false);
    if (!info || !info.set.size) return false;
    const I = st.seq && Date.now() - (st.seqT || 0) < 4000 ? st.seq : await seqInfo();
    if (!I || I.err) return false;
    st.seqT = Date.now();
    return decideSync(cat, vid(cat, id, payOf(cat, id)), I.w, I.h) === "mgt";
  }
  // Şablonu ekler, P.cx değerlerini Temel Grafikler özelliklerine yazar.
  // Dönüş: {res} (eklendi / kesin hata) | {note} (eklenemedi: çağıran hazır klibe düşer) | {} (şablon yok)
  async function placeCx(cat, id, P, fields, onMsg) {
    const m = M(), info = await list(false);
    if (!info) return {};
    const I = st.seq || (await seqInfo());
    if (!I || I.err) return {};
    const k = pick(cat, vid(cat, id, P), I.w, I.h);
    if (!k) return {};
    if (onMsg) onMsg(m.placing || "");
    let man = null;
    try { const r0 = String(await H().evalScript(`Moraj.mgt('man', ${JSON.stringify({ key: k, ext: extP() })})`) || ""); if (/^OK\|/.test(r0)) man = JSON.parse(r0.slice(3)); } catch (e) { man = null; }
    let F = fields;
    if (!F) { try { const f = window.PRV_PARAMS && window.PRV_PARAMS[cat]; F = typeof f === "function" ? f(id, P) : null; } catch (e) { F = null; } }
    const mp = LIB() ? LIB().mapCx({ cat, id, cx: (P && P.cx) || {}, fields: F || [], man }) : { w: [], miss: Object.keys((P && P.cx) || {}), ok: [] };
    // v5.8 mgtpack: Reklam bandı şablonu — Premiere bant aracının (özel) metni şablonun "Metin" alanına yazılır (metin kaybolmaz)
    if (cat === "band" && P && P.band && P.band.txt && man && Array.isArray(man.props) && man.props.some((q) => q.n === "Metin")) mp.w.unshift({ n: "Metin", a: "x", v: String(P.band.txt), key: "" });
    let r = await placeKey(k, mp.w);
    if (/^OK\|/.test(r)) {
      const q = r.split("|"), fails = [];
      const cf = q.slice(3).find((x) => /^cxfail=/.test(x));
      if (cf) cf.slice(7).split(",").forEach((x) => { if (x) fails.push(x); });
      const n = LIB() ? LIB().missCount(mp.miss, fails) : mp.miss.length;
      const w = (q[2] || "").split(",").filter(Boolean);
      if (n > 0) w.push("MGT_CX_PART:" + n);
      mark();
      return { res: "OK|" + (q[1] || "1") + "|" + w.join(","), key: k, miss: n, writes: mp.w.length };
    }
    if (/^ERR\|MGT_LOCKED\|/.test(r)) return { res: r };
    return { note: errText(r) + " — " + m.fellBack };
  }

  // "KOD:sayı" biçimli uyarılar (MGT_CX_PART:3): i18n warns[KOD] işlevse sayıyla çağrılır
  function warnText(x) {
    const t = L(), s = String(x || ""), i = s.indexOf(":"), c = i > 0 ? s.slice(0, i) : s, w = (t.warns || {})[s] || (t.warns || {})[c];
    if (typeof w === "function") return w(i > 0 ? s.slice(i + 1) : "");
    return w || s;
  }

  // ---------------- After Effects: üret ----------------
  async function build(opts) {
    opts = opts || {};
    const m = M();
    if (st.busy) return { busy: true };
    const info = await list(true);
    if (!info) { st.msg = errText("ERR|NO_MOD|mogrt"); renderSet(); return { err: st.msg }; }
    const szs = (opts.size ? [opts.size] : pref.sizes).map((k) => SIZES[k]).filter(Boolean), todo = [];
    // v5.6: AE'de yalnız kullanıcı önbelleği sayılır (paketli kütüphane salt okunur; paketlenecek olan kullanıcı önbelleği)
    const have = info.uset || info.set;
    let skip = 0;
    for (const sz of szs) for (const cat of cats()) for (const p of items(cat)) {
      if (opts.only && !(opts.only[0] === cat && opts.only[1] === p.id)) continue;
      if (opts.force || !have.has(key(cat, p.id, sz[0], sz[1]))) todo.push([cat, p, sz]); else skip++;
    }
    st.bad = []; st.report = "";
    if (!todo.length) { st.msg = m.allReady; renderSet(); return { ok: 0, fail: [], total: 0, skip }; }
    st.busy = true; st.stop = false; st.msg = "";
    let ok = 0; const bad = [];
    for (let i = 0; i < todo.length; i++) {
      if (st.stop) break;
      const [cat, p, sz] = todo[i], nm = nameOf(cat, p) + (szs.length > 1 ? " · " + sz[0] + "×" + sz[1] : "");
      st.prog = { i, n: todo.length, nm }; renderProg();
      if (opts.onProg) opts.onProg(i, todo.length, nm);
      const r = String(await H().evalScript(`Moraj.mgt('build', ${JSON.stringify(buildArgs(cat, p, sz[0], sz[1], !!opts.force))})`) || "");
      if (/^OK\|skip\|/.test(r)) skip++; else if (/^OK\|/.test(r)) ok++; else bad.push(nm + " [" + key(cat, p.id, sz[0], sz[1]) + "]: " + errText(r));
      await sleep(10);
    }
    const stopped = st.stop;
    st.busy = false; st.prog = null;
    await list(true);
    st.msg = m.done(ok, bad.length, stopped) + (skip && m.skipped ? " " + m.skipped(skip) : "") + (bad.length ? " " + bad.slice(0, 3).join(" · ") : "");
    st.bad = bad;
    st.report = [m.repHead || "FLUX — Premiere şablonları", new Date().toISOString(), (st.info && st.info.dir) || "",
      (m.repSum ? m.repSum(ok, skip, bad.length) : ok + " / " + skip + " / " + bad.length) + (stopped ? " (" + (m.stop || "stop") + ")" : ""),
      "AE " + ((st.info && st.info.appVer) || "?") + " · FLUX " + String((window.MORAJ_CONFIG || {}).version || "")].concat(bad.length ? ["", (m.repBad || "Hatalı:")].concat(bad.map((x) => "- " + x)) : []).join("\n");
    renderSet(); mark();
    return { ok, fail: bad, total: todo.length, stopped, skip };
  }
  const buildOne = (cat, id, size) => build({ only: [cat, id], force: true, size });

  // ---------------- v5.7 mgtbatch: "Tüm kütüphaneyi üret" (gözetimsiz, çökmeye dayanıklı) ----------------
  // Plan: kapsamdaki HER öğe (K.mgtCover + cats()) için satır: üretilecek / vardı / dışarıda (sebep). Kutulu yazı türevleri dahil.
  const covCats = () => { const a = (K().mgtCover || []).slice(); for (const c of cats()) if (a.indexOf(c) < 0) a.push(c); return a; };
  function outWhy(cat, p) {
    if (cats().indexOf(cat) < 0) return typeof p.noMgt === "string" ? p.noMgt : "noMgt";
    if (p.prOnly) return "prOnly";
    if (p.noMgt && !rigOK(p)) return typeof p.noMgt === "string" ? p.noMgt : "noMgt";
    if (cat === "loc" && !(st.info && Array.isArray(st.info.loc) && st.info.loc.indexOf(p.id) >= 0)) return "host";
    return "";
  }
  const boxedOf = (cat, p) => (cat === "text" && K().mgtBoxed && !p.typo && !p.textOnly ? [{ id: p.id + "_box", base: p.id, boxed: true, sec: p.sec }] : []);
  // v5.8 mgtpack: kapsam = js/mgtlib.js packScope (Premiere'e giden kısım: yazılar + kutulu, bant, konum pin / bayrak / etiket,
  // şekiller, sayaçlar); dışarıda kalanlar sebepli satır. Satır: kategori klasörü + okunur dosya adı (paket içi yol)
  function plan(opts) {
    opts = opts || {};
    const szs = (opts.size ? [opts.size] : pref.sizes).map((k) => SIZES[k]).filter(Boolean);
    const have = (st.info && (st.info.uset || st.info.set)) || new Set(), rows = [], todo = [];
    const S = LIB() ? LIB().packScope(K()) : { rows: [], out: [] };
    for (const r of S.rows) {
      if (opts.only && !(opts.only[0] === r.cat && opts.only[1] === r.id)) continue;
      if (r.cat === "loc" && !(st.info && Array.isArray(st.info.loc) && st.info.loc.indexOf(r.id) >= 0)) { rows.push({ cat: r.cat, id: r.id, nm: r.nm, st: "out", why: "host" }); continue; }
      for (const sz of szs) {
        const k = key(r.cat, r.id, sz[0], sz[1]);
        const row = { cat: r.cat, id: r.id, k, nm: r.nm + " · " + sz[0] + "×" + sz[1], st: "wait", why: "", folder: r.folder, stem: r.stem, pnm: r.nm, W: sz[0], H: sz[1] };
        rows.push(row);
        const p = { id: r.id, base: r.base, boxed: !!r.boxed, tr: r.nm };
        if (!opts.force && have.has(k)) row.st = "had"; else todo.push({ cat: r.cat, p, sz, k, row });
      }
    }
    if (!opts.only) for (const o of S.out) rows.push({ cat: o.cat, id: o.id, nm: o.nm, st: "out", why: o.why });
    return { rows, todo };
  }
  function covSum(rows) {
    const by = {};
    for (const r of rows) {
      const o = by[r.cat] || (by[r.cat] = { built: 0, had: 0, out: 0, err: 0, crash: 0, wait: 0, part: 0, ok: 0 }); o[r.st] = (o[r.st] || 0) + 1;
      if (r.vst === "ok") o.ok++; else if (r.vst) o.part++; // v5.8 mgtpack doğrulaması
    }
    return by;
  }
  const catName = (c) => ((L().tabs || {})[c]) || c;
  const stText = (r) => {
    const m = M(), v = r.vst && r.vst !== "ok" ? " · " + ((m.vst && m.vst[r.vst]) || r.vst) + (r.miss && r.miss.length ? ": " + r.miss.slice(0, 5).join(", ") + (r.miss.length > 5 ? " …" : "") : "") : (r.vst === "ok" ? " · " + ((m.vst && m.vst.ok) || "ok") : "");
    return (m.st[r.st] || r.st) + (r.why ? ": " + ((m.why && m.why[r.why]) || r.why) : "") + v;
  };
  function coverText(rows, head) {
    const m = M(), by = covSum(rows), out = [m.repHead || "FLUX — Premiere şablonları", new Date().toISOString(), (st.info && st.info.dir) || ""].concat(head || [], [""]);
    for (const c of Object.keys(by)) { const o = by[c]; out.push(catName(c) + ": " + m.covSum(o.built, o.had, o.out, o.err + o.crash) + (o.wait ? " · " + o.wait + " " + m.st.wait : "") + (o.ok + o.part && m.vSum ? " · " + m.vSum(o.ok, o.part) : "")); }
    // v5.8 mgtpack: paket klasörü başına tam / eksik
    const fo = {};
    for (const r of rows) if (r.folder && r.vst) { const q = fo[r.folder] || (fo[r.folder] = { ok: 0, n: 0 }); q.n++; if (r.vst === "ok") q.ok++; }
    if (Object.keys(fo).length) { out.push(""); for (const f of Object.keys(fo)) out.push(f + ": " + fo[f].ok + "/" + fo[f].n); }
    out.push("", [m.covCat, m.covItem, m.covSt].join("\t"));
    for (const r of rows) out.push([catName(r.cat), r.nm, stText(r)].join("\t"));
    return out.join("\n");
  }
  function covHTML() {
    const rows = st.cover; if (!rows || !rows.length) return "";
    const m = M(), by = covSum(rows);
    const sum = Object.keys(by).map((c) => { const o = by[c]; return `<tr class="mgt-cs"><th>${esc(catName(c))}</th><td colspan="2">${esc(m.covSum(o.built, o.had, o.out, o.err + o.crash))}${o.wait ? " · " + o.wait + " " + esc(m.st.wait) : ""}${o.ok + o.part && m.vSum ? " · " + esc(m.vSum(o.ok, o.part)) : ""}</td></tr>`; }).join("");
    const det = rows.map((r) => `<tr class="mgt-r-${esc(r.st)}${r.vst && r.vst !== "ok" ? " mgt-r-part" : ""}" data-k="${esc(r.k || r.id)}"><td>${esc(catName(r.cat))}</td><td>${esc(r.nm)}</td><td>${esc(stText(r))}</td></tr>`).join("");
    return `<details class="mgt-cov" id="mgtCov"><summary>${esc(m.covT)}</summary><table class="mgt-covsum">${sum}</table>
      <div class="mgt-covwrap"><table class="mgt-covtab"><thead><tr><th>${esc(m.covCat)}</th><th>${esc(m.covItem)}</th><th>${esc(m.covSt)}</th></tr></thead><tbody>${det}</tbody></table></div></details>`;
  }
  async function hostJ(op, A) {
    const r = String(await H().evalScript(`Moraj.mgt('${op}', ${JSON.stringify(A || {})})`) || "");
    if (!/^OK\|/.test(r)) return { err: r || "ERR|NOHOST|" };
    try { return JSON.parse(r.slice(3)); } catch (e) { return { err: "ERR|EX|" + r }; }
  }
  // Kullanıcıya TEK soru (panel içinde; CEP'te confirm() güvenilir değil): true = kaydet ve başla
  function askUser(t, d) { return new Promise((res) => { st.ask = { t, d, res }; renderSet(); }); }
  // Masaüstü (yoksa Belgeler, yoksa önbelleğin üst klasörü)
  const deskOf = (N, dir) => {
    let home = "";
    try { home = String(N.os && N.os.homedir ? N.os.homedir() : "").replace(/\\/g, "/").replace(/\/+$/, ""); } catch (e) { home = ""; }
    const ex = (p) => { try { return typeof N.fs.existsSync === "function" ? N.fs.existsSync(p) : !!N.fs.statSync(p); } catch (e) { return false; } };
    if (home) for (const d of ["Desktop", "Masaüstü", "OneDrive/Desktop", "OneDrive/Masaüstü", "Documents", "Belgeler", "OneDrive/Documents"]) if (ex(home + "/" + d)) return home + "/" + d;
    return String(dir || "").replace(/\/[^\/]*$/, "");
  };
  async function autoZip() {
    const m = M(), lib = LIB(), N = io.node();
    st.libPath = "";
    if (!lib || !N) { st.libMsg = m.noNode; renderSet(); return null; }
    const dir = st.info && st.info.dir; if (!dir) return null;
    let P;
    try { P = lib.packDir(N.fs, dir); } catch (e) { P = { data: null, n: 0 }; }
    if (!P.data || !P.n) { st.libMsg = m.zipNone; renderSet(); return null; }
    const ver = String((window.MORAJ_CONFIG || {}).version || (st.info && st.info.ver) || "v1"), out = (io.desk || deskOf)(N, dir) + "/FLUX-MOGRT-Kutuphane-" + ver + "-" + stamp() + ".zip";
    try { N.fs.writeFileSync(out, P.data); } catch (e) { st.libMsg = m.packErr + " " + String((e && e.message) || e); renderSet(); return null; }
    st.libPath = out; st.libMsg = m.zipped(P.n, out); renderSet();
    return { path: out, n: P.n, files: P.files };
  }
  // ---------------- v5.8 mgtpack: doğrula ("Collect Files"), eksikleri yeniden dene, kategori klasörlü paket ----------------
  const toU8 = (d) => (d instanceof Uint8Array ? d : d && d.buffer ? new Uint8Array(d.buffer, d.byteOffset || 0, d.byteLength !== undefined ? d.byteLength : d.length) : new Uint8Array(d || 0));
  const readJ = (fs, p) => { try { let t = new TextDecoder("utf-8").decode(toU8(fs.readFileSync(p))); if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1); return JSON.parse(t); } catch (e) { return null; } };
  // Tek satır: önbellekteki .mogrt + .json okunur; yazı denetimlerine font düzenleme bayrakları yazılır (bir kez, man.fe);
  // verifyMogrt sonucu row.vst ("ok" | "partial" | "missing") + row.miss. Node yoksa doğrulanamaz ("unverified").
  function check(row) {
    const lib = LIB(), N = io.node();
    if (!lib || !N || !st.info || !st.info.dir || !lib.verifyMogrt) { row.vst = "unverified"; row.miss = []; return false; }
    const f = st.info.dir + "/" + row.k + ".mogrt", jf = st.info.dir + "/" + row.k + ".json";
    const inf = N.zlib && N.zlib.inflateRawSync ? (u) => N.zlib.inflateRawSync(u) : null;
    let d = null;
    try { d = toU8(N.fs.readFileSync(f)); } catch (e) { d = null; }
    const man = readJ(N.fs, jf);
    if (d && man && !man.fe && pref.fe !== false) {
      const fonts = {};
      (man.props || []).forEach((q) => { if (q && q.k === "st" && q.font) fonts[q.n] = { font: q.font, fs: q.fs }; });
      let R = null;
      try { R = lib.patchFonts(d, inf, { fonts }); } catch (e) { R = null; }
      if (R && R.data) { try { N.fs.writeFileSync(f, R.data); d = R.data; } catch (e) { R.data = null; } }
      if (R && (R.data || R.why === "same" || R.why === "notext")) { man.fe = 1; try { N.fs.writeFileSync(jf, JSON.stringify(man)); } catch (e) { } }
    }
    let V;
    try { V = lib.verifyMogrt({ data: d, man, key: row.k, cat: row.cat, inflate: inf, fe: pref.fe !== false }); } catch (e) { V = { st: "missing", miss: ["verify:" + (e && e.message)] }; }
    row.vst = V.st; row.miss = V.miss || [];
    return V.st === "ok";
  }
  async function packZip(rows, report, out) {
    const m = M(), lib = LIB(), N = io.node();
    st.libPath = "";
    if (!lib || !N || !lib.packLibrary) { st.libMsg = m.noNode; renderSet(); return null; }
    const dir = st.info && st.info.dir; if (!dir) return null;
    const ver = String((window.MORAJ_CONFIG || {}).version || (st.info && st.info.ver) || "v1");
    let P;
    try { P = lib.packLibrary(N.fs, dir, rows.map((r) => ({ key: r.k, cat: r.cat, id: r.id, folder: r.folder, stem: r.stem, nm: r.pnm || r.nm, W: r.W, H: r.H, vst: r.vst, miss: r.miss })), { ver, report, out }); } catch (e) { P = { data: null, n: 0 }; }
    if (!P.data || !P.n) { st.libMsg = m.zipNone; renderSet(); return null; }
    const path = (io.desk || deskOf)(N, dir) + "/FLUX-MOGRT-Paket-" + ver + "-" + stamp() + ".zip";
    try { N.fs.writeFileSync(path, P.data); } catch (e) { st.libMsg = m.packErr + " " + String((e && e.message) || e); renderSet(); return null; }
    st.libPath = path; st.libMsg = (m.pzipped || m.zipped)(P.n, path); renderSet();
    return { path, n: P.n, files: P.files, manifest: P.manifest };
  }
  async function buildLib(opts) {
    opts = opts || {};
    const m = M();
    if (st.busy) return { busy: true };
    const info = await list(true);
    if (!info) { st.msg = errText("ERR|NO_MOD|mogrt"); renderSet(); return { err: st.msg }; }
    // Yapım projesi açılamayan ortam (app.newProject yok): v5.6 yolu (kullanıcı projesinde tek tek, kutulu türevler yok)
    if (!info.bsup || opts.legacy) return build(opts);
    const PL = plan(opts), robust = true;
    st.cover = PL.rows; st.bad = []; st.report = ""; st.copied = false; st.libMsg = ""; st.libPath = ""; st.eta = 0;
    st.busy = true; st.stop = false; st.msg = ""; renderSet();
    const notes = [];
    let begun = false;
    const begin = async () => {
      if (begun) return true;
      const pr = await hostJ("bprep");
      if (pr.err) { st.msg = errText(pr.err); return false; }
      if (pr.suspect) notes.push(m.resumed(pr.suspect));
      if (pr.ask) {
        const yes = await askUser(m.askT, pr.unsaved ? m.askNew : m.askD);
        if (!yes) { st.msg = m.cancelled; st.cancel = true; return false; }
      }
      st.msg = m.begin; renderSet();
      const b = await hostJ("bbegin", { save: !!pr.ask });
      if (b.err) { st.msg = errText(b.err); return false; }
      begun = true; return true;
    };
    let ok = 0, skip = 0, tw = 0, nw = 0, retried = 0;
    const bad = [];
    const one = async (it, force, i, n) => {
      st.prog = { i, n, nm: catName(it.cat) + " · " + it.row.nm }; renderProg();
      if (opts.onProg) opts.onProg(i, n, it.row.nm);
      const t0 = Date.now();
      const r = String(await H().evalScript(`Moraj.mgt('bitem', ${JSON.stringify(buildArgs(it.cat, it.p, it.sz[0], it.sz[1], force, true))})`) || "");
      it.row.why = "";
      if (/^OK\|crashed\|/.test(r)) { it.row.st = "crash"; return; }
      if (/^OK\|skip\|/.test(r)) { skip++; it.row.st = "had"; }
      else if (/^OK\|/.test(r)) { ok++; it.row.st = "built"; tw += Date.now() - t0; nw++; }
      else {
        it.row.st = "err"; it.row.why = errText(r || "ERR|NOHOST|"); tw += Date.now() - t0; nw++;
        if (/^ERR\|MGT_BPROJ\|/.test(r)) { st.stop = true; st.abort = true; }
        return;
      }
      check(it.row); // her öğeden sonra doğrula (font bayrakları + eksik denetimi)
    };
    st.cancel = false;
    if (PL.todo.length && !(await begin())) {
      st.busy = false; if (st.cancel) st.cover = null; renderSet();
      return st.cancel ? { cancel: true } : { err: st.msg };
    }
    const n = PL.todo.length;
    for (let i = 0; i < n; i++) {
      if (st.stop) break;
      await one(PL.todo[i], !!opts.force, i, n);
      st.eta = nw ? (tw / nw) * (n - i - 1) / 1000 : 0;
      await sleep(robust ? 150 : 10);
    }
    // Önbellekte olan (atlanan) şablonlar da doğrulanır; eksik / bozuk olanlar yeniden üretilecekler listesine
    if (!st.stop) {
      st.msg = m.verifying || ""; renderSet();
      for (const r of PL.rows) if (r.st === "had" && !r.vst) check(r);
      // Yeniden deneme: yalnız başarısız (hata / doğrulanamayan) olanlar, BİR kez, zorla
      const again = PL.rows.filter((r) => r.k && (r.st === "err" || (r.vst && r.vst !== "ok" && r.vst !== "unverified")) && !st.abort);
      const todo2 = again.map((r) => PL.todo.find((t) => t.row === r) || { cat: r.cat, p: { id: r.id, base: /_box$/.test(r.id) ? r.id.replace(/_box$/, "") : undefined, boxed: /_box$/.test(r.id) && r.cat === "text", tr: r.pnm }, sz: [r.W, r.H], k: r.k, row: r });
      if (todo2.length && (await begin())) {
        for (let i = 0; i < todo2.length; i++) {
          if (st.stop) break;
          todo2[i].row.retry = 1; retried++;
          if (todo2[i].row.st === "built") ok--; // aynı şablon iki kez sayılmasın
          await one(todo2[i], true, i, todo2.length);
          await sleep(robust ? 150 : 10);
        }
      }
    }
    const stopped = st.stop;
    if (begun) {
      st.msg = m.ending; st.prog = null; renderSet();
      const e = await hostJ("bend");
      if (!e.err && e.reopened) notes.push(m.reopened(e.reopened));
    }
    st.busy = false; st.prog = null; st.abort = false;
    await list(true);
    try { await H().evalScript(`Moraj.mgt('flush', ${JSON.stringify({ ext: extP() })})`); } catch (e) { }
    // Son doğrulama: paketlenecek her satır (önbellek dosyası değişmiş olabilir)
    const done = PL.rows.filter((r) => r.k && (r.st === "built" || r.st === "had"));
    for (const r of done) check(r);
    for (const r of PL.rows) {
      if (!r.k) continue;
      if (r.st === "err" || r.st === "crash") bad.push(r.nm + " [" + r.k + "]: " + (r.why || m.st[r.st]));
      else if (r.vst && r.vst !== "ok" && r.vst !== "unverified") bad.push(r.nm + " [" + r.k + "]: " + ((m.vst && m.vst[r.vst]) || r.vst) + " — " + (r.miss || []).slice(0, 4).join(", "));
    }
    const nOk = done.filter((r) => r.vst === "ok").length;
    st.msg = m.done(ok, bad.length, stopped) + (skip && m.skipped ? " " + m.skipped(skip) : "") + (m.vDone ? " " + m.vDone(nOk, done.length, retried) : "") +
      (bad.length ? " " + bad.slice(0, 3).join(" · ") : "") + (notes.length ? " " + notes.join(" ") : "");
    if (!n && !bad.length) st.msg = m.allReady + (m.vDone ? " " + m.vDone(nOk, done.length, 0) : "");
    st.bad = bad;
    st.report = coverText(PL.rows, [(m.repSum ? m.repSum(ok, skip, bad.length) : ok + " / " + skip + " / " + bad.length) + (stopped ? " (" + (m.stop || "stop") + ")" : ""),
      "AE " + ((st.info && st.info.appVer) || "?") + " · FLUX " + String((window.MORAJ_CONFIG || {}).version || "")].concat(notes));
    renderSet(); mark();
    // Paket: YALNIZ doğrulamadan sonra; eksiksiz + kısmi (manifest / raporda işaretli) şablonlar, kategori klasörlerinde
    let zip = null;
    if (!stopped) zip = await packZip(done.filter((r) => r.vst === "ok" || r.vst === "partial" || r.vst === "unverified"), st.report, PL.rows.filter((r) => r.st === "out").map((r) => ({ cat: r.cat, id: r.id, why: r.why })));
    return { ok, fail: bad, total: n, stopped, skip, cover: PL.rows, robust, retried, verified: nOk, zip };
  }
  // ---------------- v5.6 mgtlib: kütüphane paketi (.zip) ----------------
  // Node (CEP --enable-nodejs) ile: fs / zlib / child_process. Testte FluxMGT._io ile değiştirilebilir.
  const nreq = () => { try { if (window.cep_node && window.cep_node.require) return window.cep_node.require; } catch (e) { } try { if (typeof window.require === "function") return window.require; } catch (e) { } return null; };
  const io = { node: () => { const r = nreq(); if (!r) return null; try { return { fs: r("fs"), zlib: r("zlib"), cp: r("child_process"), os: r("os"), plat: (window.cep_node && window.cep_node.process && window.cep_node.process.platform) || (typeof process !== "undefined" ? process.platform : "") }; } catch (e) { return null; } } };
  const stamp = () => { const d = new Date(), z = (n) => String(n).padStart(2, "0"); return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + "-" + z(d.getHours()) + z(d.getMinutes()); };
  // Kaydetme yeri: CEP kaydet penceresi (varsa), yoksa kullanıcı önbelleğinin üst klasörü (…/FLUX/mogrt/)
  function saveTarget(dir) {
    const def = String(dir).replace(/\/[^\/]*$/, "") + "/FLUX-mgtlib-" + ((st.info && st.info.ver) || "v1") + "-" + stamp() + ".zip";
    try {
      const f = window.cep && window.cep.fs;
      if (f && typeof f.showSaveDialogEx === "function") {
        const r = f.showSaveDialogEx(M().packT || "", def.replace(/\/[^\/]*$/, ""), ["zip"], def.split("/").pop());
        if (r && r.err === 0) { if (!r.data) return ""; return /\.zip$/i.test(r.data) ? r.data : r.data + ".zip"; }
      }
    } catch (e) { }
    return def;
  }
  function openFolder(p) {
    const N = io.node(); if (!N || !p) return false;
    const d = String(p).replace(/\/[^\/]*\.zip$/i, "");
    try {
      if (N.plat === "win32") N.cp.spawn("explorer.exe", [d.replace(/\//g, "\\")], { detached: true });
      else if (N.plat === "darwin") N.cp.spawn("open", [d], { detached: true });
      else return false;
      return true;
    } catch (e) { return false; }
  }
  async function pack() {
    const m = M(), lib = LIB(), N = io.node();
    st.libPath = "";
    if (!lib || !N) { st.libMsg = m.noNode; renderSet(); return { err: "nonode" }; }
    const info = await list(true);
    if (!info) { st.libMsg = errText("ERR|NO_MOD|mogrt"); renderSet(); return { err: "nohost" }; }
    const P = lib.packDir(N.fs, info.dir);
    if (!P.data) { st.libMsg = m.packNone; renderSet(); return { err: "empty" }; }
    const out = saveTarget(info.dir);
    if (!out) { st.libMsg = ""; renderSet(); return { err: "cancel" }; }
    try { N.fs.writeFileSync(out, P.data); } catch (e) { st.libMsg = m.packErr + " " + String(e && e.message || e); renderSet(); return { err: "write" }; }
    st.libPath = out;
    st.libMsg = m.packed(P.n, out) + (P.skipped.length ? " " + m.packSkip(P.skipped.length) : "");
    renderSet();
    return { ok: P.n, path: out, files: P.files, skipped: P.skipped };
  }
  // Paket yükleme: data (Uint8Array) -> kullanıcı önbelleği
  async function unpackData(data, nm) {
    const m = M(), lib = LIB(), N = io.node();
    if (!lib || !N) { st.libMsg = m.noNode; renderSet(); return { err: "nonode" }; }
    const info = await list(true);
    if (!info) { st.libMsg = errText("ERR|NO_MOD|mogrt"); renderSet(); return { err: "nohost" }; }
    let R;
    try { R = lib.unpackTo(N.fs, info.dir, data, N.zlib && N.zlib.inflateRawSync ? (u) => N.zlib.inflateRawSync(u) : null); }
    catch (e) { st.libMsg = m.unpackBad + (e && e.message ? " (" + e.message + ")" : ""); renderSet(); return { err: "zip" }; }
    try { await H().evalScript(`Moraj.mgt('flush', ${JSON.stringify({ ext: extP() })})`); } catch (e) { }
    await list(true);
    st.libMsg = m.unpacked(R.n, nm || "") + (R.bad.length ? " " + m.unpackRej(R.bad.length, R.bad.slice(0, 4).map((x) => x.name).join(", ")) : "");
    renderSet(); mark();
    return R;
  }
  function pickZip() {
    // CEP açma penceresi (dosya yolu) -> Node ile oku; yoksa <input type=file> (FileReader)
    try {
      const f = window.cep && window.cep.fs, N = io.node();
      if (f && typeof f.showOpenDialogEx === "function" && N) {
        const r = f.showOpenDialogEx(false, false, M().unpackT || "", "", ["zip"]);
        if (r && r.err === 0) {
          const p = r.data && r.data[0];
          if (!p) return;
          let d = null;
          try { d = N.fs.readFileSync(p); } catch (e) { st.libMsg = M().unpackBad; renderSet(); return; }
          unpackData(new Uint8Array(d.buffer, d.byteOffset, d.byteLength), String(p).split(/[\\/]/).pop());
          return;
        }
      }
    } catch (e) { }
    let inp = $("#mgtZipIn");
    if (!inp) { inp = document.createElement("input"); inp.type = "file"; inp.accept = ".zip,application/zip"; inp.id = "mgtZipIn"; inp.hidden = true; document.body.appendChild(inp); }
    inp.value = "";
    inp.onchange = () => {
      const fl = inp.files && inp.files[0]; if (!fl) return;
      const rd = new FileReader();
      rd.onload = () => unpackData(new Uint8Array(rd.result), fl.name);
      rd.onerror = () => { st.libMsg = M().unpackBad; renderSet(); };
      rd.readAsArrayBuffer(fl);
    };
    inp.click();
  }
  async function copyReport() {
    const t = st.report || "";
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { ok = false; }
    if (!ok) { try { const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); ok = document.execCommand("copy"); ta.remove(); } catch (e) { ok = false; } }
    st.copied = ok; renderSet();
    return ok;
  }

  // ---------------- Ayarlar ----------------
  function renderProg() {
    const box = $("#mgtProg"); if (!box) return;
    box.hidden = !st.prog;
    if (!st.prog) return;
    const u = st.prog, m = M();
    $("b", box).style.width = Math.round((u.i / Math.max(1, u.n)) * 100) + "%";
    $("span", box).textContent = m.prog(u.i + 1, u.n, u.nm) + (st.eta > 0 && m.eta ? " · " + m.eta(st.eta) : "");
  }
  function renderSet() {
    const box = $("#mgtSet"), lab = $("#setL8"); if (!box) return;
    const m = M(), row = box.closest(".srow");
    if (row) row.hidden = !(isAE || isPR);
    if (lab) lab.textContent = m.setL;
    const info = st.info, all = cats().reduce((a, c) => a + items(c).length, 0);
    const szs = pref.sizes.map((k) => SIZES[k]), all2 = all * szs.length;
    const hs = info ? (isAE ? info.uset || info.set : info.set) : null; // v5.6: AE kullanıcı önbelleğini sayar
    const have = info ? szs.reduce((b, sz) => b + cats().reduce((a, c) => a + items(c).filter((p) => hs.has(key(c, p.id, sz[0], sz[1]))).length, 0), 0) : 0;
    const anyHave = info ? info.set.size : 0, nLib = info && info.lset ? info.lset.size : 0;
    // v5.6 mgtlib: kütüphane paketi satırı + son mesaj
    const libRow = (packBtn) => `<div class="updrow mgt-lib">${packBtn ? `<button class="btn ghost" id="mgtPack" ${st.busy ? "disabled" : ""}>${esc(m.pack)}</button>` : ""}<button class="btn ghost" id="mgtUnpack" ${st.busy ? "disabled" : ""}>${esc(m.unpack)}</button></div>
        ${st.libMsg ? `<p class="mgt-msg mgt-libmsg">${esc(st.libMsg)}${st.libPath ? ` <button class="btn ghost mgt-open" id="mgtOpen">${esc(m.openDir)}</button>` : ""}</p>` : ""}`;
    const badList = st.bad && st.bad.length ? `<ul class="mgt-bad">${st.bad.slice(0, 30).map((x) => `<li>${esc(x)}</li>`).join("")}${st.bad.length > 30 ? `<li>… +${st.bad.length - 30}</li>` : ""}</ul>` : "";
    const repBtn = st.report ? `<div class="updrow"><button class="btn ghost" id="mgtCopy">${esc(st.copied ? m.copied : m.copyRep)}</button></div>` : "";
    const askBox = st.ask ? `<div class="mgt-ask" id="mgtAsk"><b>${esc(st.ask.t)}</b><span>${esc(st.ask.d)}</span><div class="updrow"><button class="btn primary" id="mgtAskY">${esc(m.askSave)}</button><button class="btn ghost" id="mgtAskN">${esc(m.askCancel)}</button></div></div>` : "";
    if (isAE) {
      const wasOpen = !!($("#mgtCov") && $("#mgtCov").open);
      box.innerHTML = `<div class="mgt">
        <div class="updrow"><button class="btn primary" id="mgtGo" ${st.busy ? "disabled" : ""}>${esc(m.go)}</button><button class="btn ghost" id="mgtAll" ${st.busy ? "disabled" : ""}>${esc(m.all)}</button></div>
        <div class="seg mgt-size" id="mgtSize">${Object.keys(SIZES).map((k) => `<button data-mz="${k}" class="${pref.sizes.indexOf(k) >= 0 ? "on" : ""}">${esc(m.size[k])}</button>`).join("")}</div>
        <p class="mgt-note">${esc(info ? m.count(have, all2) : m.noHost)}${info ? ` <code title="${esc(info.dir)}">${esc(info.dir)}</code>` : ""}</p>
        <div class="mgt-prog" id="mgtProg" hidden><i><b></b></i><span></span><button class="btn ghost" id="mgtStop">${esc(m.stop)}</button></div>
        ${askBox}<p class="mgt-msg">${esc(st.msg)}</p>${badList}${covHTML()}${repBtn}<p class="mgt-note">${esc(m.sizeHelp)}</p><p class="mgt-note">${esc(m.aeHelp)}</p>
        ${libRow(true)}<p class="mgt-note">${esc(m.libHelpAE)}</p></div>`;
      if (wasOpen && $("#mgtCov")) $("#mgtCov").open = true;
      renderProg();
    } else if (isPR) {
      box.innerHTML = `<div class="mgt">
        <p class="mgt-note">${esc(info ? (anyHave ? m.prCount(anyHave) + (nLib ? " " + m.libCount(nLib) : "") : m.prNone) : m.noHost)}</p>
        <div class="mgt-miss mgt-use"><span>${esc(m.useL)}</span><div class="seg" id="mgtUse">${["tpl", "clip"].map((k) => `<button data-mu="${k}" class="${pref.use === k ? "on" : ""}">${esc(m.use[k])}</button>`).join("")}</div></div>
        <div class="mgt-miss"><span>${esc(m.missL)}</span><div class="seg" id="mgtMiss">${["clip", "warn", "nest"].map((k) => `<button data-mm="${k}" class="${pref.miss === k ? "on" : ""}">${esc(m.miss[k])}</button>`).join("")}</div></div>
        <p class="mgt-note">${esc(m.prHelp)}</p>
        ${libRow(false)}<p class="mgt-note">${esc(m.libHelpPR)}</p></div>`;
    }
  }
  document.addEventListener("click", (e) => {
    if (!e.target.closest) return;
    if (e.target.closest("#setBtn")) { list(true).then(renderSet); renderSet(); return; }
    const b = e.target.closest("#mgtSet button"); if (!b) return;
    e.stopPropagation();
    if (b.id === "mgtGo") buildLib({});
    else if (b.id === "mgtAll") buildLib({ force: true });
    else if (b.id === "mgtAskY" || b.id === "mgtAskN") { const a = st.ask; st.ask = null; renderSet(); if (a) a.res(b.id === "mgtAskY"); }
    else if (b.id === "mgtStop") { st.stop = true; }
    else if (b.id === "mgtPack") pack();
    else if (b.id === "mgtUnpack") pickZip();
    else if (b.id === "mgtOpen") openFolder(st.libPath);
    else if (b.id === "mgtCopy") copyReport();
    else if (b.dataset.mu) { pref.use = b.dataset.mu === "clip" ? "clip" : "tpl"; savePref(); renderSet(); mark(); }
    else if (b.dataset.mz) {
      // çoklu seçim: en az bir boyut seçili kalır
      const z = b.dataset.mz, i = pref.sizes.indexOf(z);
      if (i >= 0) { if (pref.sizes.length > 1) pref.sizes.splice(i, 1); } else pref.sizes.push(z);
      pref.size = pref.sizes[0]; pref.sizesSet = 1; savePref(); renderSet();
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
      const on = (cat) => isAE || mode(cat) === "mgt" || (pref.use === "tpl" && mode(cat) === "clip"); // v5.6: Şablon varsa şablon
      $$(".card[data-cat]").forEach((c) => {
        const cat = c.dataset.cat;
        if (cats().indexOf(cat) < 0) return;
        const has = on(cat) && !!(isPR ? pathSync(cat, c.dataset.id) : pref.sizes.some((z) => (st.info.uset || st.info.set).has(key(cat, c.dataset.id, SIZES[z][0], SIZES[z][1]))));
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

  window.FluxMGT = { cats, items, key, list, place, build, buildOne, pathSync, mark, sync, renderSet, pick, SIZES, _st: st, _pref: pref,
    auto, placeCx, decideSync, warnText, pack, unpackData, pickZip, copyReport, fileOf, _io: io, use: () => pref.use, // v5.6 mgtlib
    buildLib, plan, autoZip, vid, coverText, // v5.7 mgtbatch
    check, packZip }; // v5.8 mgtpack
})();
