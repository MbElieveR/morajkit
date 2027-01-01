/* FLUX prmgt — Premiere'de DÜZENLENEBİLİR şablonlar (MOGRT), panel tarafı (host: jsx/mogrt.jsx, Moraj.mgt)
 * After Effects (v5.9 mgtpack2): Ayarlar → tek buton "Paketle" (After Effects'in Collect Files mantığı: dosyaları doğrula ve
 *   paketle). Kapsam js/mgtlib.js packScope: tüm yazılar (kutusuz + kutulu + tipografi setleri), şekiller, sayaçlar, 3D Konum'dan
 *   yalnız Konum Pini + Bilgi Etiketi, Reklam bandı. Her şablon BİR KEZ, boyuttan bağımsız üretilir (komp = öğenin kendi sınırı +
 *   pay, içerik ortada); TEK yapım projesinde partiler halinde (bmake… → bsave → bexp… → bflush), ilerleme çubuğu, Durdur,
 *   çökmeden sonra kaldığı yerden devam. Sonunda doğrulama + bir yeniden deneme + Masaüstüne kategori klasörlü tek .zip.
 *   Boyut seçici, "Hepsini yeniden üret", AE'de paket yükleme ve kart sağ tık tek öğe üretimi KALDIRILDI.
 * v5.9.2 mgtpack3: Paketle şimdilik YALNIZ yazılar (js/mgtlib.js PACK.scope). Öğe başına TEK host çağrısı (Moraj.mgt('pitem')),
 *   öğe listesi (bekliyor / üretiliyor / ✓ / ✗ sebep / atlandı — çöktü) + ilerleme çubuğu; After Effects hiçbir pencere açmaz
 *   (ASCII hazırlık klasörü Folder.userData/FLUX/pack). Çöken öğe sonraki çalışmada atlanır, "Çökenleri tekrar dene" yeniden dener.
 *   Masaüstüne FLUX-MOGRT klasörü (kategori klasörleri + manifest.json + _flux/*.json + RAPOR.txt) Node ile yazılır, ayrıca .zip.
 * Premiere: çıktı modu "Düzenlenebilir şablon" ya da "Şablon varsa şablon" iken şablon eklenir (Moraj.mgt('place') →
 *   sequence.importMGT). Şablon her sekans boyutunda aynıdır (sekansa göre yeniden üretim YOK); sekanstan büyükse sığdırılır.
 *   Reklam bandı: bant araç çubuğunda MOV (varsayılan) / MOGRT seçimi (FluxBand.st().pr).
 * Önbellek anahtarı jsx/mogrt.jsx MG.key ile AYNI: <tür>_<kimlik> (eski boyutlu <tür>_<kimlik>_<G>x<Y> anahtarlar yalnız geriye
 *   uyum için aranır: tam boyut, sonra en yakın oran).
 * v5.6 mgtlib: iki kök — kullanıcı önbelleği (öncelikli) + eklenti klasöründeki paketli kütüphane <eklenti>/mgtlib/<VER>/.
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
  // v5.9 mgtpack2: W / H yoksa boyuttan bağımsız anahtar <tür>_<kimlik>; eski boyutlu anahtar yalnız geriye uyum
  const key = (cat, id, W, Hh) => (String(cat) + "_" + String(id) + (+W > 0 && +Hh > 0 ? "_" + Math.round(W) + "x" + Math.round(Hh) : "")).replace(/[^A-Za-z0-9_\-]/g, "_");
  const MODS = ["counter", "fx", "overlay", "device", "carousel", "organize", "expr", "keys", "maps", "typo", "band"];
  const PK = "flux.mgt";
  const pref = Object.assign({ miss: "clip" }, (() => { try { return JSON.parse(localStorage.getItem(PK) || "{}"); } catch (e) { return {}; } })());
  // v5.5 prcust: şablon yoksa varsayılan Hazır klip (iç içe sekans güvenilir değildi); eski kayıt bir kez taşınır, sonra kullanıcı seçimi kalır
  if (!pref.prcust1) { pref.miss = "clip"; pref.prcust1 = 1; try { localStorage.setItem(PK, JSON.stringify(pref)); } catch (e) { } }
  if (["clip", "warn", "nest"].indexOf(pref.miss) < 0) pref.miss = "clip";
  // v5.9 mgtpack2: boyut seçimi yok (şablonlar boyuttan bağımsız) — eski kayıt alanları silinir
  delete pref.size; delete pref.sizes; delete pref.sizesSet;
  if (["tpl", "clip"].indexOf(pref.use) < 0) pref.use = "tpl";
  const savePref = () => { try { localStorage.setItem(PK, JSON.stringify(pref)); } catch (e) { } };
  const st = { info: null, t: 0, busy: false, stop: false, seq: null, msg: "", prog: null, report: "", libMsg: "", libPath: "", ask: null, cover: null, eta: 0, resume: null };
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
      st.info = o; st.t = Date.now();
      if (isPR && !st.swept) { st.swept = true; setTimeout(() => { sweep().catch(() => { }); }, 1200); } // v5.9.6 mgtfont
      return o;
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
    const dup = cats().some((c) => items(c).some((q) => q !== p && !(c === cat && q.id === p.id) && (q.tr || q.en || q.id) === n));
    return dup ? n + " (" + (((window.I18N.tr || {}).tabs || {})[cat] || cat) + ")" : n;
  }
  // v5.9: W / H verilmez -> host boyuttan bağımsız kurar (1920x1080 tasarım tuvali, sonra öğenin kendi sınırı + pay)
  function buildArgs(cat, p, force, pk) {
    const id0 = p.base || p.id; // v5.7: türev (kutulu yazı) temel öğeyle kurulur, anahtar kimliği p.id
    const P = H().payload ? H().payload(cat, id0) : { cat, id: id0 };
    delete P.prOwn; delete P.cx; delete P.bf;
    // v5.8 mgtpack: kutusuz anahtar HER ZAMAN kutusuz kurulur (panelde "Kutulu" açıkken de; eskiden kutusuz şablon kutulu çıkıyordu)
    if (cat === "text") P.boxed = !!p.boxed;
    // Paket: yazılar Giriş + Çıkış (Premiere'de korumalı bölgelerle klip boyuna uyar)
    if (pk && cat === "text") P.mode = "both";
    // v5.7: konum öğelerinin yazısı şablonda HEP olsun (Premiere'de değiştirilir / silinir); pinler panelde etiketsiz gelir
    if (cat === "loc" && !String(P.label || "").trim()) { const q = say(cat, id0), t = L(); P.label = (q.sec === "road" ? t.defRoad : t.defLabel) || "Konum"; }
    // v6.15: sayaç şablonu panelin araç çubuğundaki değerlerle DEĞİL, öğenin kendi varsayılanıyla kurulur
    if (cat === "counter") {
      const q = say(cat, id0);
      Object.assign(P, { color: "#ACDB3C", ink: "#FFFFFF", from: q.from, to: q.to, dur: 2, dec: q.dec || 0, pre: q.pre || "", suf: q.suf || "", label: q.label || "", sep: ".", lang: "tr", pace: 1 });
    }
    // v5.8: bant sonsuz döngü (ifade): şablon 60 sn, Premiere'de kırpılır
    const dur = cat === "counter" ? Math.max(4, (+P.dur || 2) + 2.5) : cat === "band" ? 60 : (P.mode === "both" ? 6 : 5);
    const A = { P, fps: 30, dur, name: nameOf(cat, p), force: !!force };
    if (p.base) A.kid = p.id;
    return A;
  }
  // Premiere: önce boyuttan bağımsız şablon; yoksa (geriye uyum) eski boyutlu anahtarlar: sekans boyutu (tam), sonra en-boy
  // oranı en yakın (eşitse sekansa en yakın çözünürlük)
  function sizesOf(cat, id) {
    const s = st.info && st.info.set, pre = key(cat, id) + "_", out = [];
    if (!s) return out;
    for (const k of s) { if (k.indexOf(pre) !== 0) continue; const m = /^(\d+)x(\d+)$/.exec(k.slice(pre.length)); if (m) out.push([+m[1], +m[2], k]); }
    return out;
  }
  function pick(cat, id, W, Hh) {
    const s = st.info && st.info.set; if (!s) return "";
    const kf = key(cat, id); if (s.has(kf)) return kf;
    const k0 = key(cat, id, W, Hh); if (s.has(k0)) return k0;
    const ar = Math.log((W || 16) / (Hh || 9));
    let best = "", bd = 1e9;
    for (const [w, h, k] of sizesOf(cat, id)) {
      const d = Math.abs(Math.log(w / h) - ar) * 1000 + Math.abs(Math.log(Math.min(w, h) / Math.min(W || 1920, Hh || 1080)));
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }
  const exact = (cat, id, W, Hh) => !!(st.info && st.info.set && (st.info.set.has(key(cat, id)) || st.info.set.has(key(cat, id, W, Hh))));
  const hasTpl = (cat, id) => !!(st.info && st.info.set && (st.info.set.has(key(cat, id)) || sizesOf(cat, id).length));
  const say = (cat, id) => { const p = items(cat).find((x) => x.id === id) || (K()[cat] || []).find((x) => x && x.id === id) || { id, tr: id }; return p; };
  // v5.7 mgtbatch: kutulu yazı türevi (anahtar kimliği <id>_box) — Premiere'de kutulu yazı açıksa ve türevin şablonu varsa
  // v6.1.4: öğenin Özelleştir'deki "Kutu" düğmesi (P.cx.boxed) genel ayardan önce gelir; önizleme de böyle çizer (js/prv-text.js)
  const wantBox = (cat, P) => { const c = P && P.cx; if (cat !== "text" || !P || P.typo) return false; const v = c && Object.prototype.hasOwnProperty.call(c, "boxed") ? c.boxed : P.boxed; return v === true || v === 1 || v === "1" || v === "on" || v === "true"; };
  // kutu isteniyor ama bu yazının kutulu şablonu yok: kutusuz şablon yerine hazır klip eklenir
  const noBox = (cat, id, P) => wantBox(cat, P) && !say(cat, id).textOnly && vid(cat, id, P) === id;
  const vid = (cat, id, P) => {
    if (!wantBox(cat, P) || !st.info || !st.info.set) return id;
    if (st.info.set.has(key(cat, id + "_box"))) return id + "_box";
    const pre = key(cat, id + "_box") + "_";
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
  // Şablon HİÇ yoksa ve After Effects açıksa: BİR KEZ boyuttan bağımsız üretilir (sekans boyutuna göre yeniden üretim yok)
  async function btBuild(cat, id, onMsg) {
    const m = M(), p = say(cat, id), want = key(cat, id);
    const A = { ext: H().extPath ? H().extPath() : "", ver: String((window.MORAJ_CONFIG || {}).version || ""), mods: MODS, build: buildArgs(cat, p, true) };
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
  // v5.9.6 mgtfont: önbellek kopyası yamanamadıysa (feSeen) ve paketli kütüphanede varsa kütüphane (host MG.find ile aynı karar)
  const fileOf = (k) => (!k || !st.info ? "" : ((st.info.uset && st.info.uset.has(k)) && !(feSeen[k] && !feSeen[k].ok && st.info.lib && st.info.lset && st.info.lset.has(k))) || !st.info.lib || !(st.info.lset && st.info.lset.has(k)) ? st.info.dir + "/" + k + ".mogrt" : st.info.lib + "/" + k + ".mogrt");
  function pathSync(cat, id) {
    if (!st.info) return "";
    const q = st.seq || { w: 1920, h: 1080 }, P1 = payOf(cat, id), k = noBox(cat, id, P1) ? "" : pick(cat, vid(cat, id, P1), q.w, q.h);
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
    // v5.9: şablon hiç yoksa ve After Effects açıksa bir kez boyuttan bağımsız üretilir (BridgeTalk); eski boyutlu şablon varsa o kullanılır
    if (!k && info.bt) { const b = await btBuild(cat, id, onMsg); if (b) k = b; }
    if (k) {
      feFix(k); // v5.9.6 mgtfont: yamanmamış önbellek şablonu eklemeden ÖNCE yamanır
      let r = await placeKey(k);
      // Bozuk önbellek dosyası silindi (MGT_BAD): AE açıksa bir kez yeniden üretilir
      if (/^ERR\|MGT_BAD\|/.test(r) && info.bt) { const b = await btBuild(cat, id, onMsg); if (b) r = await placeKey(b); }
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
  // v5.9 Reklam bandı: Premiere bant araç çubuğundaki seçim (MOV varsayılan / MOGRT); "Ekleme" ayarından bağımsız
  const bandMgt = () => { try { const B = window.FluxBand; return !!(B && B.st && B.st().pr === "mgt"); } catch (e) { return false; } };
  function decideSync(cat, id, W, Hh) {
    const lib = LIB(); if (!lib || !isPR) return "clip";
    if (cat === "band") return bandMgt() && st.info && pick(cat, id, W, Hh) ? "mgt" : "clip";
    const can = cats().indexOf(cat) >= 0 || !!(st.info && st.info.set && (st.info.set.has(key(cat, id)) || Array.from(st.info.set).some((k) => k.indexOf(cat + "_" + id + "_") === 0)));
    return lib.decide({ use: pref.use, mode: mode(cat), can, key: st.info ? pick(cat, id, W, Hh) : "" });
  }
  // Eşzamansız: liste + sekans boyutu tazelenir. Dönüş true = şablon eklenmeli (placeCx)
  async function auto(cat, id) {
    if (!isPR) return false;
    if (cat === "band") {
      if (!bandMgt()) return false;
      const bi = await list(false);
      if (!bi || !bi.set.size) return false;
      const I = st.seq && Date.now() - (st.seqT || 0) < 4000 ? st.seq : await seqInfo();
      if (!I || I.err) return false;
      st.seqT = Date.now();
      return !!pick(cat, id, I.w, I.h);
    }
    if (pref.use !== "tpl" || mode(cat) !== "clip") return false;
    const info = await list(false);
    if (!info || !info.set.size) return false;
    const I = st.seq && Date.now() - (st.seqT || 0) < 4000 ? st.seq : await seqInfo();
    if (!I || I.err) return false;
    st.seqT = Date.now();
    const P1 = payOf(cat, id); if (noBox(cat, id, P1)) return false;
    return decideSync(cat, vid(cat, id, P1), I.w, I.h) === "mgt";
  }
  // Şablonu ekler, P.cx değerlerini Temel Grafikler özelliklerine yazar.
  // Dönüş: {res} (eklendi / kesin hata) | {note} (eklenemedi: çağıran hazır klibe düşer) | {} (şablon yok)
  async function placeCx(cat, id, P, fields, onMsg) {
    const m = M(), info = await list(false);
    if (!info) return {};
    const I = st.seq || (await seqInfo());
    if (!I || I.err) return {};
    if (noBox(cat, id, P)) return {};
    const k = pick(cat, vid(cat, id, P), I.w, I.h);
    if (!k) return {};
    if (onMsg) onMsg(m.placing || "");
    feFix(k); // v5.9.6 mgtfont
    await fontsReady(P && P.cx);
    let man = null;
    try { const r0 = String(await H().evalScript(`Moraj.mgt('man', ${JSON.stringify({ key: k, ext: extP() })})`) || ""); if (/^OK\|/.test(r0)) man = JSON.parse(r0.slice(3)); } catch (e) { man = null; }
    let F = fields;
    if (!F) { try { const f = window.PRV_PARAMS && window.PRV_PARAMS[cat]; F = typeof f === "function" ? f(id, P) : null; } catch (e) { F = null; } }
    const mp = LIB() ? LIB().mapCx({ cat, id, cx: (P && P.cx) || {}, fields: F || [], man, ps: psName }) : { w: [], miss: Object.keys((P && P.cx) || {}), ok: [] };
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
      fontMiss((P && P.cx) || {}).forEach((x) => { if (w.indexOf(x) < 0) w.push(x); }); // v5.9.6 mgtfont
      mark();
      return { res: "OK|" + (q[1] || "1") + "|" + w.join(","), key: k, miss: n, writes: mp.w.length };
    }
    if (/^ERR\|MGT_LOCKED\|/.test(r)) return { res: r };
    return { note: errText(r) + " — " + m.fellBack };
  }

  // v5.9.4 mgtq: yazı tipi değeri -> PostScript adı (Özelleştir'in sistem font listesi; Hakimi değerleri zaten PS adı)
  const psName = (v) => { try { const C = window.FluxPrCust; return C && C.psOf ? C.psOf(v) : ""; } catch (e) { return ""; } };
  // v5.9.6 mgtfont: font eşlemesinden ÖNCE sistem font listesi yüklenmiş olmalı (yoksa psOf boş döner ve "Aile-Stil" yazılırdı;
  //   Premiere yalnız PostScript adını uygular). Eklemeden önce (placeCx) ve seçili klibe (applySel) uygularken beklenir.
  const isSysFont = (v) => !!v && typeof v === "string" && !/^(?:ZT)?Hakimi/i.test(v) && !/^#[0-9A-Fa-f]{6}$/.test(v);
  async function fontsReady(cx) {
    const C = window.FluxPrCust;
    if (!C || typeof C.fonts !== "function" || !cx || typeof cx !== "object") return;
    if (!Object.keys(cx).some((k) => /^(font|f\d+)$/.test(k) && isSysFont(cx[k]))) return;
    try { await Promise.race([C.fonts(), sleep(8000)]); } catch (e) { }
  }
  // v5.9.6 mgtfont: seçilen sistem yazı tipi bu bilgisayarda yüklü değilse uyarı kodu (Premiere başka fonta düşer ya da reddeder)
  const fontMiss = (cx) => {
    const C = window.FluxPrCust;
    if (!C || typeof C.fontKnown !== "function" || !cx || typeof cx !== "object") return [];
    return Object.keys(cx).filter((k) => /^(font|f\d+)$/.test(k) && isSysFont(cx[k]) && C.fontKnown(cx[k]) === false).map((k) => "MGT_FONT_MISS:" + String(cx[k]).replace(/[,|]/g, " "));
  };
  const addW = (r, codes) => {
    r = String(r || "");
    if (!codes || !codes.length || !/^OK\|/.test(r)) return r;
    const q = r.split("|"); while (q.length < 3) q.push("");
    const w = (q[2] || "").split(",").filter(Boolean);
    codes.forEach((c) => { if (w.indexOf(c) < 0) w.push(c); });
    q[2] = w.join(","); return q.join("|");
  };
  // v5.9.6 mgtfont: Premiere güvenlik ağı — kullanıcı önbelleğindeki (After Effects "Paketle" ile üretilmiş) şablon .json'u fe < 2
  //   ise (font bayrakları kapalı, Tümü Büyük Harf, ters sıra) .mogrt eklenmeden önce yamanır (js/mgtlib.js patchFile). Anahtar
  //   başına bir kez denenir. Yamanamazsa (yazma izni / kilit) host MG.find paketli kütüphanedeki yamalı kopyayı seçer.
  const feSeen = {};
  function feFix(k) {
    if (!k || !st.info || !st.info.dir || !(st.info.uset && st.info.uset.has(k))) return null;
    if (feSeen[k]) return feSeen[k];
    const lib = LIB(), N = io.node();
    if (!lib || !lib.patchFile || !N) return null;
    const inf = N.zlib && N.zlib.inflateRawSync ? (u) => N.zlib.inflateRawSync(u) : null;
    let r = null;
    try { r = lib.patchFile(N.fs, inf, st.info.dir + "/" + k + ".mogrt", st.info.dir + "/" + k + ".json"); } catch (e) { r = { ok: false, why: "ex:" + ((e && e.message) || e) }; }
    feSeen[k] = { ok: !!(r && r.ok), why: (r && r.why) || "" };
    return feSeen[k];
  }
  // Premiere paneli açılınca BİR KEZ: önbellekteki fe < 2 şablonlar arka planda yamanır (her dosya arasında arayüze nefes)
  //   v5.9.6: After Effects "Paketle" sonunda da çağrılır (any = true): satır durumu ne olursa olsun (ör. host çağrısı hata
  //   döndü ama dosya yazıldı) önbellekte yamasız kalan şablon bırakılmaz.
  async function sweep(any) {
    const N = io.node(), lib = LIB();
    if ((!isPR && !any) || !N || !lib || !lib.patchFile || !st.info || !st.info.dir) return { n: 0, node: !!N };
    const dir = st.info.dir;
    let names = [];
    try { names = N.fs.readdirSync(dir).map(String); } catch (e) { return { n: 0 }; }
    const have = new Set(names);
    let n = 0, bad = 0;
    for (const nm of names) {
      if (!/^[A-Za-z0-9_\-]+\.json$/.test(nm)) continue;
      const k = nm.slice(0, -5);
      if (!have.has(k + ".mogrt") || (feSeen[k] && !any)) continue;
      if (any) delete feSeen[k];
      const man = readJ(N.fs, dir + "/" + nm);
      if (!man || (Number(man.fe) || 0) >= 2 || !Array.isArray(man.props) || !man.props.some((q) => q && q.k === "st")) continue;
      if (st.info.uset && !st.info.uset.has(k)) st.info.uset.add(k);
      const r = feFix(k);
      if (r && r.ok && r.why === "patched") n++; else if (r && !r.ok) bad++;
      await sleep(0);
    }
    if (n) { try { await H().evalScript(`Moraj.mgt('flush', ${JSON.stringify({ ext: extP() })})`); } catch (e) { } }
    st.sweep = { n, bad, t: Date.now() };
    return st.sweep;
  }
  // v5.9.4 mgtq: seçili FLUX şablon klipleri (Premiere) -> [{tpl, key, cat, id}]
  async function selMgt() {
    if (!isPR || !H().evalScript) return [];
    const r = String(await Promise.race([H().evalScript("Moraj.mgt('msel', {})"), new Promise((res) => setTimeout(() => res(""), 1500))]) || "");
    if (!/^OK\|/.test(r)) return [];
    try {
      const o = JSON.parse(r.slice(3)), A = Array.isArray(o.items) ? o.items : [];
      // v6.1.4: kutulu şablonun kimliği "<id>_box" gelir; panelde öğe "<id>"dir (yoksa kutulu klip düzenlemeye açılmaz)
      A.forEach((x) => { if (x && x.cat === "text" && /_box$/.test(x.id || "")) { x.id = x.id.replace(/_box$/, ""); x.boxed = true; } });
      return A;
    } catch (e) { return []; }
  }
  const manCache = {};
  async function manOf(k) {
    if (manCache[k]) return manCache[k];
    try { const r0 = String(await H().evalScript(`Moraj.mgt('man', ${JSON.stringify({ key: k, ext: extP() })})`) || ""); if (/^OK\|/.test(r0)) return (manCache[k] = JSON.parse(r0.slice(3))); } catch (e) { }
    return null;
  }
  // Seçili şablon klibinin gerçek değerleri (özellik adı -> {x, font, fs} | "#RRGGBB" | sayı)
  async function readSel(k) {
    const r = String(await H().evalScript(`Moraj.mgt('mread', ${JSON.stringify({ key: k || "", ext: extP() })})`) || "");
    if (!/^OK\|/.test(r)) return null;
    try { return JSON.parse(r.slice(3)); } catch (e) { return null; }
  }
  // Özelleştir değerleri -> seçili (aynı şablondan) kliplere. only: yalnız bu cx anahtarları (canlı: kullanıcının değiştirdiği)
  async function applySel(k, cat, id, cx, fields, only) {
    const man = await manOf(k);
    if (!man) return "ERR|MGT_MISSING|" + k;
    let F = Array.isArray(fields) ? fields : [];
    const c = Object.assign({}, cx || {});
    if (Array.isArray(only)) { F = F.filter((f) => only.indexOf(f.k) >= 0); Object.keys(c).forEach((x) => { if (only.indexOf(x) < 0) delete c[x]; }); }
    await fontsReady(c);
    const mp = LIB() ? LIB().mapCx({ cat, id, cx: c, fields: F, man, ps: psName }) : { w: [] };
    if (!mp.w.length) return "OK|0|";
    return addW(String(await H().evalScript(`Moraj.mgt('mapply', ${JSON.stringify({ key: k, writes: mp.w, ext: extP() })})`) || ""), fontMiss(c));
  }

  // "KOD:sayı" biçimli uyarılar (MGT_CX_PART:3): i18n warns[KOD] işlevse sayıyla çağrılır
  function warnText(x) {
    const t = L(), s = String(x || ""), i = s.indexOf(":"), c = i > 0 ? s.slice(0, i) : s, w = (t.warns || {})[s] || (t.warns || {})[c];
    if (typeof w === "function") return w(i > 0 ? s.slice(i + 1) : "");
    return w || s;
  }

  // ---------------- After Effects: üret ----------------
  // Yapım projesi açılamayan eski After Effects (app.newProject yok): aynı kapsam / doğrulama / paket, öğeler kullanıcı
  // projesinde tek tek üretilir (Moraj.mgt('build'), geçici öğeler silinir)
  const build = (opts) => buildLib(Object.assign({}, opts || {}, { legacy: true }));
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
    const have = (st.info && (st.info.uset || st.info.set)) || new Set(), rows = [], todo = [];
    // v5.9.2: tek öğe (only) kapsamdan bağımsız; Paketle kapsamı js/mgtlib.js PACK.scope (şimdilik yalnız yazılar)
    const S = LIB() ? LIB().packScope(K(), { all: !!opts.only || !!opts.all || !!opts.cats }) : { rows: [], out: [] };
    for (const r of S.rows) {
      if (opts.cats && opts.cats.indexOf(r.cat) < 0) continue; // v6.15: yalnız bu türler (sayaç test butonu)
      if (opts.only && !(opts.only[0] === r.cat && opts.only[1] === r.id)) continue;
      if (opts.retry && opts.retry.indexOf(key(r.cat, r.id)) < 0) continue; // v5.9.2: yalnız çöken / hata veren
      if (r.cat === "loc" && !(st.info && Array.isArray(st.info.loc) && st.info.loc.indexOf(r.id) >= 0)) { rows.push({ cat: r.cat, id: r.id, nm: r.nm, st: "out", why: "host" }); continue; }
      // v5.9 mgtpack2: her öğe BİR şablon (boyuttan bağımsız anahtar <tür>_<kimlik>)
      const k = key(r.cat, r.id);
      const row = { cat: r.cat, id: r.id, k, nm: r.nm, st: "wait", why: "", folder: r.folder, stem: r.stem, pnm: r.nm, free: true };
      rows.push(row);
      const p = { id: r.id, base: r.base, boxed: !!r.boxed, tr: r.nm };
      if (!opts.force && have.has(k)) row.st = "had"; else todo.push({ cat: r.cat, p, k, row });
    }
    if (!opts.only && !opts.retry && !opts.cats) for (const o of S.out) rows.push({ cat: o.cat, id: o.id, nm: o.nm, st: "out", why: o.why });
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
  // v5.9.2: OneDrive'a taşınmış Masaüstü önce (ör. C:\Users\<ad>\OneDrive\Masaüstü); Node Unicode yolları sorunsuz yazar
  const deskOf = (N, dir) => {
    let home = "";
    try { home = String(N.os && N.os.homedir ? N.os.homedir() : "").replace(/\\/g, "/").replace(/\/+$/, ""); } catch (e) { home = ""; }
    const ex = (p) => { try { return typeof N.fs.existsSync === "function" ? N.fs.existsSync(p) : !!N.fs.statSync(p); } catch (e) { return false; } };
    const lib = LIB();
    const d = lib && lib.deskDir ? lib.deskDir(ex, home, N.env || {}) : "";
    return d || String(dir || "").replace(/\/[^\/]*$/, "");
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
    // v5.9.6 mgtfont: Node yoksa font yaması da doğrulama da yapılamaz — artık sessizce "tamam" sayılmaz (raporda "node")
    if (!lib || !N || !st.info || !st.info.dir || !lib.verifyMogrt) { row.vst = "unverified"; row.miss = [N ? "lib" : "node"]; row.fe = N ? "lib" : "node"; return false; }
    const f = st.info.dir + "/" + row.k + ".mogrt", jf = st.info.dir + "/" + row.k + ".json";
    const inf = N.zlib && N.zlib.inflateRawSync ? (u) => N.zlib.inflateRawSync(u) : null;
    // v5.9.4 mgtq (man.fe 2): font bayrakları TÜM denetim dizilerinde (capParams dahil), Tümü Büyük Harf kapalı, Özellikler
    //   paneli sırası = .json özellik sırası (üst satır önce, "Yerleşim" sonda). v5.9.6: tek yol js/mgtlib.js patchFile
    //   (geçici dosya + yeniden adlandırma, tek biçim parçası); sonuç row.fe ("had" | "patched" | sebep) raporda görünür
    let FE = null;
    if (pref.fe !== false && lib.patchFile) { try { FE = lib.patchFile(N.fs, inf, f, jf); } catch (e) { FE = { ok: false, why: "ex:" + ((e && e.message) || e) }; } }
    row.fe = FE ? (FE.ok ? FE.why : "x:" + FE.why) : "";
    let d = null;
    if (FE && FE.data) d = toU8(FE.data);
    else { try { d = toU8(N.fs.readFileSync(f)); } catch (e) { d = null; } }
    const man = (FE && FE.man) || readJ(N.fs, jf);
    let V;
    try { V = lib.verifyMogrt({ data: d, man, key: row.k, cat: row.cat, inflate: inf, fe: pref.fe !== false }); } catch (e) { V = { st: "missing", miss: ["verify:" + (e && e.message)] }; }
    row.vst = V.st; row.miss = V.miss || [];
    if (FE && !FE.ok && V.st !== "missing") { row.vst = "partial"; row.miss = row.miss.concat(["fe:" + FE.why]); }
    // v5.9: başka bir FLUX sürümüyle üretilmiş şablon "eski" sayılır (Paketle yeniden üretir)
    if (V.st !== "missing" && man && man.host && st.info.host && String(man.host) !== String(st.info.host)) { row.vst = "stale"; row.miss = ["host:" + man.host]; }
    return row.vst === "ok";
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
  // v5.9.2 mgtpack3: "Paketle" = PENCERESİZ, ÖĞE BAŞINA TEK host çağrısı (Moraj.mgt('pitem')). Panel döngüyü yürütür: her öğeden
  // sonra liste / ilerleme çubuğu güncellenir, After Effects nefes alır. Sıra: pprep (önceki çalışmada çöken öğe -> "çöktü"
  // listesi) -> [panel içi tek soru: kaydedilmemiş değişiklik] -> pbegin (ASCII hazırlık klasöründe yapım projesi) -> pitem… -> pend.
  // Çöken öğeler atlanır ("atlandı — çöktü"); "Çökenleri tekrar dene" yalnız çöken / hata veren öğeleri yeniden dener.
  // Bitince doğrulama, Masaüstü/FLUX-MOGRT/<kategori>/<ad>.mogrt + manifest.json + _flux/*.json + RAPOR.txt (Node) ve .zip.
  const CHUNK = 1; // geriye uyum (eski testler / dışa açık alan): artık parti yok
  const isBoxK = (r) => /_box$/.test(r.id) && r.cat === "text";
  const todoOf = (r, force) => ({ cat: r.cat, p: { id: r.id, base: isBoxK(r) ? r.id.replace(/_box$/, "") : undefined, boxed: isBoxK(r), tr: r.pnm }, k: r.k, row: r, force: !!force });
  // Yeniden denenecek anahtarlar: son çalışmanın çöken / hata veren satırları, yoksa host günlüğündeki (progress.json) liste
  function retryKeys() {
    const a = (st.cover || []).filter((r) => r.k && (r.st === "err" || r.st === "crash")).map((r) => r.k);
    if (a.length) return a;
    const R = st.resume; if (!R) return [];
    const out = (R.crashed || []).slice();
    for (const k of Object.keys(R.failed || {})) if (out.indexOf(k) < 0) out.push(k);
    return out;
  }
  async function buildLib(opts) {
    opts = opts || {};
    const m = M();
    if (st.busy) return { busy: true };
    const info = await list(true);
    if (!info) { st.msg = errText("ERR|NO_MOD|mogrt"); renderSet(); return { err: st.msg }; }
    const legacy = !info.bsup || !info.one || !!opts.legacy;
    const retry = Array.isArray(opts.retry) ? new Set(opts.retry) : null;
    st.bad = []; st.report = ""; st.copied = false; st.libMsg = ""; st.libPath = ""; st.deskPath = ""; st.eta = 0; st.resume = null; st.cancel = false;
    st.busy = true; st.stop = false; st.msg = m.verifying || ""; st.cover = null; renderSet();
    const notes = [];
    // 1) Önceki çalışmada yarıda kalan öğe (After Effects çöktü) -> host "çöktü" listesine alır
    let pr = { crashed: [] };
    if (!legacy) {
      pr = await hostJ("pprep");
      if (pr.err) { st.busy = false; st.msg = errText(pr.err); renderSet(); return { err: st.msg }; }
    }
    const crashed = new Set(pr.crashed || []);
    const PL = plan(retry ? Object.assign({}, opts, { retry: Array.from(retry), force: true }) : opts);
    st.cover = PL.rows;
    // Önbellekte olanlar ÖNCE doğrulanır (Collect Files): dosyası yok / bozuk ya da başka FLUX sürümüyle üretilmiş olan yeniden üretilir
    for (const r of PL.rows) {
      if (r.st !== "had") continue;
      check(r);
      if (r.vst === "missing" || r.vst === "stale") { r.st = "wait"; r.vst = ""; r.miss = []; PL.todo.push(todoOf(r, true)); }
    }
    // Çöken öğeler atlanır (yalnız "Çökenleri tekrar dene" dener)
    const todo = [];
    for (const it of PL.todo) {
      if (crashed.has(it.k) && !(retry && retry.has(it.k))) { it.row.st = "crash"; it.row.why = ""; continue; }
      if (retry && retry.has(it.k)) it.retry = true;
      todo.push(it);
    }
    if (pr.suspect) { const r = PL.rows.find((x) => x.k === pr.suspect); notes.push(m.crashedNote ? m.crashedNote(r ? r.nm : pr.suspect) : pr.suspect); }
    renderSet();
    let begun = false;
    const nAll = PL.rows.filter((r) => r.k).length;
    if (todo.length && !legacy) {
      if (pr.ask) {
        const yes = await askUser(m.askT, pr.unsaved ? m.askNew : m.askD);
        if (!yes) { st.msg = m.cancelled; st.busy = false; st.cover = null; renderSet(); return { cancel: true }; }
      }
      st.msg = m.begin; renderSet();
      const b = await hostJ("pbegin", { save: !!pr.ask, n: nAll });
      if (b.err) { st.busy = false; st.msg = errText(b.err); renderSet(); return { err: st.msg }; }
      if (b.rescued && m.rescued) notes.push(m.rescued(b.rescued));
      begun = true;
    }
    // 2) Öğe başına TEK çağrı
    let ok = 0, skip = 0, tw = 0, nw = 0, retried = 0;
    const n = todo.length, bad = [];
    st.msg = ""; renderSet();
    const runList = async (list, force) => {
      for (let i = 0; i < list.length && !st.stop; i++) {
        const it = list[i];
        it.row.st = "run"; it.row.why = "";
        st.prog = { i, n: list.length, nm: it.row.nm, cat: it.cat, ph: "run", all: nAll }; renderProg(); renderList();
        if (opts.onProg) opts.onProg(i, list.length, it.row.nm, "run");
        const A = buildArgs(it.cat, it.p, force || !!opts.force || !!it.force || !!it.retry, true);
        if (it.retry) A.retry = true;
        const t0 = Date.now();
        let r = "";
        try { r = String(await H().evalScript(`Moraj.mgt('${legacy ? "build" : "pitem"}', ${JSON.stringify(A)})`) || ""); } catch (e) { r = "ERR|EX|" + String((e && e.message) || e); }
        tw += Date.now() - t0; nw++;
        if (/^OK\|crashed\|/.test(r)) it.row.st = "crash";
        else if (/^OK\|skip\|/.test(r)) { skip++; it.row.st = "had"; check(it.row); }
        else if (/^OK\|/.test(r)) { ok++; it.row.st = "built"; check(it.row); }
        else {
          it.row.st = "err"; it.row.why = errText(r || "ERR|NOHOST|");
          if (/^ERR\|MGT_BPROJ\|/.test(r)) { st.stop = true; st.abort = true; }
        }
        st.eta = (tw / nw) * Math.max(0, list.length - i - 1) / 1000;
        st.prog = { i: i + 1, n: list.length, nm: it.row.nm, cat: it.cat, ph: "done", all: nAll }; renderProg(); renderList();
        await sleep(40);
      }
    };
    await runList(todo, false);
    // Bir kez otomatik yeniden deneme: hata veren (çökme DEĞİL) ya da doğrulamada eksik / kısmi çıkanlar
    if (!st.stop) {
      for (const r of PL.rows) if (r.st === "had" && !r.vst) check(r);
      const again = PL.rows.filter((r) => r.k && (r.st === "err" || ((r.st === "built" || r.st === "had") && r.vst && r.vst !== "ok" && r.vst !== "unverified")))
        .map((r) => todo.find((t) => t.row === r) || todoOf(r, true));
      if (again.length && !legacy && !begun && (!pr.ask || (await askUser(m.askT, pr.unsaved ? m.askNew : m.askD)))) {
        const b = await hostJ("pbegin", { save: !!pr.ask, n: nAll });
        if (!b.err) begun = true;
      }
      if (again.length && (legacy || begun)) {
        for (const t of again) { t.row.retry = 1; retried++; if (t.row.st === "built") ok--; }
        await runList(again, true);
      }
    }
    for (const r of PL.rows) if (r.st === "run") r.st = "wait";
    const stopped = st.stop;
    if (begun) {
      st.msg = m.ending; st.prog = null; renderSet();
      const e = await hostJ("pend");
      if (!e.err && e.reopened) notes.push(m.reopened(e.reopened));
    }
    st.busy = false; st.prog = null; st.abort = false;
    await list(true);
    try { await H().evalScript(`Moraj.mgt('flush', ${JSON.stringify({ ext: extP() })})`); } catch (e) { }
    // v5.9.6 mgtfont: önbellekteki TÜM yamasız şablonlar (bu çalışmada hata / çökme sayılan ama dosyası yazılmış olanlar dahil)
    try { await sweep(true); } catch (e) { }
    // Son doğrulama: paketlenecek her satır
    const done = PL.rows.filter((r) => r.k && (r.st === "built" || r.st === "had"));
    for (const r of done) check(r);
    // v5.9.6 mgtfont: font yaması yapılamadıysa (Node yok / yazılamadı) raporda açıkça söylenir
    { const nf = done.filter((r) => r.fe === "node" || /^x:/.test(String(r.fe || ""))).length; if (nf && m.feFail) notes.push(m.feFail(nf, (done.find((r) => r.fe === "node" || /^x:/.test(String(r.fe || ""))) || {}).fe)); }
    for (const r of PL.rows) {
      if (!r.k) continue;
      if (r.st === "err" || r.st === "crash") bad.push(r.nm + " [" + r.k + "]: " + (r.why || m.st[r.st]));
      else if (r.vst && r.vst !== "ok" && r.vst !== "unverified") bad.push(r.nm + " [" + r.k + "]: " + ((m.vst && m.vst[r.vst]) || r.vst) + " — " + (r.miss || []).slice(0, 4).join(", "));
    }
    const nOk = done.filter((r) => r.vst === "ok").length;
    st.msg = m.done(ok, bad.length, stopped) + (skip && m.skipped ? " " + m.skipped(skip) : "") + (m.vDone ? " " + m.vDone(nOk, done.length, retried) : "") +
      (bad.length ? " " + bad.slice(0, 3).join(" · ") : "") + (notes.length ? " " + notes.join(" ") : "");
    if (!n && !bad.length) st.msg = (nOk === done.length || !m.allHad ? m.allReady : m.allHad) + (m.vDone ? " " + m.vDone(nOk, done.length, 0) : "") + (notes.length ? " " + notes.join(" ") : "");
    st.bad = bad;
    const crashedL = PL.rows.filter((r) => r.k && r.st === "crash").map((r) => r.nm + " [" + r.k + "]"), failedL = PL.rows.filter((r) => r.k && r.st === "err").map((r) => r.nm + " [" + r.k + "]: " + r.why);
    st.report = coverText(PL.rows, [(m.repSum ? m.repSum(ok, skip, bad.length) : ok + " / " + skip + " / " + bad.length) + (stopped ? " (" + (m.stop || "stop") + ")" : ""),
      "AE " + ((st.info && st.info.appVer) || "?") + " · FLUX " + String((window.MORAJ_CONFIG || {}).version || ""), m.repFree || "",
      (m.repCrashed || "Çöken") + ": " + (crashedL.length ? crashedL.join(", ") : "-"), (m.repFailed || "Hata") + ": " + (failedL.length ? failedL.join(" | ") : "-")].concat(notes));
    renderSet(); mark();
    // Çıktı: YALNIZ doğrulamadan sonra; eksiksiz + kısmi şablonlar. Masaüstü açık klasör (FLUX-MOGRT) + tek .zip
    let zip = null, desk = null;
    if (!stopped) {
      const good = done.filter((r) => r.vst === "ok" || r.vst === "partial" || r.vst === "unverified");
      const outL = PL.rows.filter((r) => r.st === "out").map((r) => ({ cat: r.cat, id: r.id, why: r.why }));
      desk = deskCopy(good, st.report, outL);
      zip = await packZip(good, st.report, outL);
      if (desk && desk.n && m.deskCopied) { st.libMsg = m.deskCopied(desk.n, desk.dir) + (st.libMsg ? " " + st.libMsg : ""); renderSet(); }
    }
    return { ok, fail: bad, total: n, stopped, skip, cover: PL.rows, robust: true, retried, verified: nOk, zip, desk, one: !legacy };
  }
  // Masaüstü/FLUX-MOGRT/<kategori>/<okunur ad>.mogrt + _flux/<anahtar>.json + manifest.json + RAPOR.txt (Node fs: Türkçe yollar sorunsuz)
  function deskCopy(rows, report, out) {
    const lib = LIB(), N = io.node();
    if (!lib || !N || !lib.writeTree || !st.info || !st.info.dir) return null;
    const dir = st.info.dir, base = (io.desk || deskOf)(N, dir);
    if (!base) return null;
    const ver = String((window.MORAJ_CONFIG || {}).version || (st.info && st.info.ver) || "v1");
    let R = null;
    try { R = lib.writeTree(N.fs, base, rows.map((r) => ({ key: r.k, cat: r.cat, id: r.id, folder: r.folder, stem: r.stem, nm: r.pnm || r.nm, W: r.W, H: r.H, vst: r.vst, miss: r.miss, free: true })), dir, { ver, report, out }); }
    catch (e) { st.libMsg = M().packErr + " " + String((e && e.message) || e); renderSet(); return null; }
    if (R && R.n) st.deskPath = R.dir;
    return R;
  }
  // ---------------- v5.6 mgtlib: kütüphane paketi (.zip) ----------------
  // Node (CEP --enable-nodejs) ile: fs / zlib / child_process. Testte FluxMGT._io ile değiştirilebilir.
  const nreq = () => { try { if (window.cep_node && window.cep_node.require) return window.cep_node.require; } catch (e) { } try { if (typeof window.require === "function") return window.require; } catch (e) { } return null; };
  const io = { node: () => { const r = nreq(); if (!r) return null; try { return { fs: r("fs"), zlib: r("zlib"), cp: r("child_process"), os: r("os"), plat: (window.cep_node && window.cep_node.process && window.cep_node.process.platform) || (typeof process !== "undefined" ? process.platform : ""), env: (window.cep_node && window.cep_node.process && window.cep_node.process.env) || (typeof process !== "undefined" ? process.env : {}) }; } catch (e) { return null; } } };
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
    renderCt();
    const box = $("#mgtProg"); if (!box) return;
    box.hidden = !st.prog;
    if (!st.prog) return;
    const u = st.prog, m = M();
    // v5.9.2: çubuk = biten öğe / toplam; metin n / N · kategori · öğe · aşama · kalan süre
    const f = u.i / Math.max(1, u.n);
    $("b", box).style.width = Math.round(Math.min(1, f) * 100) + "%";
    $("span", box).textContent = m.prog(Math.min(u.n, u.i + (u.ph === "run" ? 1 : 0)), u.n, (u.cat ? catName(u.cat) + " · " : "") + u.nm) + (u.ph && m.ph && m.ph[u.ph] ? " · " + m.ph[u.ph] : "") + (st.eta > 0 && m.eta ? " · " + m.eta(st.eta) : "");
  }
  // v5.9.2 mgtpack3: öğe listesi (ad + durum), üretilen öğeye otomatik kaydırma
  const liText = (r) => {
    const m = M(), L2 = m.lst || {};
    if (r.st === "err") return (L2.err || "✗") + (r.why ? " " + r.why : "");
    if ((r.st === "built" || r.st === "had") && r.vst && r.vst !== "ok" && r.vst !== "unverified") return (L2.part || "✓ kısmi") + (r.miss && r.miss.length ? ": " + r.miss.slice(0, 3).join(", ") : "");
    return L2[r.st] || r.st;
  };
  function listHTML() {
    const rows = (st.cover || []).filter((r) => r.k);
    if (!rows.length) return "";
    return `<ol class="mgt-list" id="mgtList">${rows.map((r) => `<li class="mgt-li s-${esc(r.st)}${r.vst && r.vst !== "ok" && r.vst !== "unverified" && (r.st === "built" || r.st === "had") ? " s-part" : ""}" data-k="${esc(r.k)}"><span class="mgt-ln">${esc(r.nm)}</span><span class="mgt-ls">${esc(liText(r))}</span></li>`).join("")}</ol>`;
  }
  function renderList() {
    const el = $("#mgtList");
    if (!el) { renderSet(); return; }
    const top = el.scrollTop;
    el.outerHTML = listHTML();
    const nl = $("#mgtList"); if (!nl) return;
    nl.scrollTop = top;
    scrollCur(nl);
  }
  // üretilen öğe listenin ortasına (konum kutulara göre: offsetParent'tan bağımsız)
  function scrollCur(nl) {
    const cur = nl && $(".mgt-li.s-run", nl); if (!cur) return;
    const y = cur.getBoundingClientRect().top - nl.getBoundingClientRect().top + nl.scrollTop;
    nl.scrollTop = Math.max(0, y - nl.clientHeight / 2 + cur.offsetHeight / 2);
  }
  // v6.15 GEÇİCİ: Sayaçlar bölümündeki test butonu — yalnız sayaçları sırayla MOGRT yapar (After Effects)
  const CT = { cats: ["counter"] };
  function renderCt() {
    const box = $("#ctPack"); if (!box) return;
    box.hidden = !isAE; if (!isAE) return;
    const m = M(), c = m.ct, hs = st.info ? st.info.uset || st.info.set : null, L0 = (K().counter || []).filter((p) => p && p.id && !/^ms3_/.test(p.id)), n = hs ? L0.filter((p) => hs.has(key("counter", p.id))).length : 0, mine = st.busy ? st.ctRun : st.ctDone;
    const u = st.prog, rk = !st.busy && st.ctDone ? retryKeys().filter((k) => /^counter_/.test(k)) : [];
    box.innerHTML = `<div class="ct-h"><b>${esc(c.t)}</b><span>${esc(c.n(n, L0.length))}</span></div><p>${esc(c.d)}</p>
      <div class="ct-b"><button class="btn primary" data-ct="go" ${st.busy ? "disabled" : ""}>${esc(c.go)}</button>${rk.length ? `<button class="btn ghost" data-ct="retry">${esc((m.retry || "") + " (" + rk.length + ")")}</button>` : ""}${st.busy && st.ctRun ? `<button class="btn ghost" data-ct="stop">${esc(m.stop)}</button>` : ""}${!st.busy && mine && (st.deskPath || st.libPath) ? `<button class="btn ghost" data-ct="open">${esc(m.openDir)}</button>` : ""}</div>` +
      (mine && u ? `<div class="ct-p"><i><b style="width:${Math.round(Math.min(1, u.i / Math.max(1, u.n)) * 100)}%"></b></i><span>${esc(Math.min(u.n, u.i + (u.ph === "run" ? 1 : 0)) + " / " + u.n + " · " + u.nm)}</span></div>` : "") +
      (mine && st.ask ? `<div class="ct-a"><b>${esc(st.ask.t)}</b><span>${esc(st.ask.d)}</span><div class="ct-b"><button class="btn primary" data-ct="y">${esc(m.askSave)}</button><button class="btn ghost" data-ct="n">${esc(m.askCancel)}</button></div></div>` : "") +
      (mine && st.msg ? `<p class="ct-m">${esc(st.msg)}</p>` : "") + (mine && st.libMsg ? `<p class="ct-m">${esc(st.libMsg)}</p>` : "");
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("#ctPack button"); if (!b) return;
    const k = b.dataset.ct, run = (o) => { if (st.busy) return; st.ctRun = true; st.ctDone = false; buildLib(o).then(() => { st.ctRun = false; st.ctDone = true; renderCt(); }); };
    if (k === "go") run(Object.assign({}, CT));
    else if (k === "retry") { const r = retryKeys().filter((x) => /^counter_/.test(x)); if (r.length) run(Object.assign({ retry: r }, CT)); }
    else if (k === "stop") st.stop = true;
    else if (k === "open") openFolder(st.deskPath || st.libPath);
    else if ((k === "y" || k === "n") && st.ask) { const a = st.ask; st.ask = null; renderSet(); a.res(k === "y"); }
  });
  function renderSet() {
    renderCt();
    const box = $("#mgtSet"), lab = $("#setL8"); if (!box) return;
    const m = M(), row = box.closest(".srow");
    if (row) row.hidden = !(isAE || isPR);
    if (lab) lab.textContent = m.setL;
    const info = st.info;
    const anyHave = info ? info.set.size : 0, nLib = info && info.lset ? info.lset.size : 0;
    // v5.6 mgtlib: kütüphane paketi satırı (yalnız Premiere: paketi yükle) + son mesaj
    const libRow = () => `<div class="updrow mgt-lib"><button class="btn ghost" id="mgtUnpack" ${st.busy ? "disabled" : ""}>${esc(m.unpack)}</button></div>${libMsg()}`;
    const libMsg = () => st.libMsg ? `<p class="mgt-msg mgt-libmsg">${esc(st.libMsg)}${st.libPath ? ` <button class="btn ghost mgt-open" id="mgtOpen">${esc(m.openDir)}</button>` : ""}</p>` : "";
    const badList = st.bad && st.bad.length ? `<ul class="mgt-bad">${st.bad.slice(0, 30).map((x) => `<li>${esc(x)}</li>`).join("")}${st.bad.length > 30 ? `<li>… +${st.bad.length - 30}</li>` : ""}</ul>` : "";
    const repBtn = st.report ? `<div class="updrow"><button class="btn ghost" id="mgtCopy">${esc(st.copied ? m.copied : m.copyRep)}</button></div>` : "";
    const askBox = st.ask ? `<div class="mgt-ask" id="mgtAsk"><b>${esc(st.ask.t)}</b><span>${esc(st.ask.d)}</span><div class="updrow"><button class="btn primary" id="mgtAskY">${esc(m.askSave)}</button><button class="btn ghost" id="mgtAskN">${esc(m.askCancel)}</button></div></div>` : "";
    if (isAE) {
      // v5.9 mgtpack2: TEK buton "Paketle" (Dosyaları doğrula ve paketle) + ilerleme çubuğu + Durdur. Boyut seçici, "Hepsini
      // yeniden üret", paket yükleme ve kart sağ tık tek öğe üretimi yok.
      const wasOpen = !!($("#mgtCov") && $("#mgtCov").open);
      const S = LIB() ? LIB().packScope(K()) : { rows: [] }, hs = info ? info.uset || info.set : null;
      const rows = S.rows.filter((r) => r.cat !== "loc" || !info || (Array.isArray(info.loc) && info.loc.indexOf(r.id) >= 0));
      const have = hs ? rows.filter((r) => hs.has(key(r.cat, r.id))).length : 0;
      const res = st.resume && !st.busy && ((st.resume.active && have < rows.length) || (st.resume.crashed || []).length) ?`<p class="mgt-msg mgt-resume">${esc(m.resumeNote(have, rows.length))}</p>` : "";
      const rk = st.busy ? [] : retryKeys();
      const retryBtn = rk.length ? `<button class="btn ghost" id="mgtRetry" title="${esc(m.retryT || "")}">${esc((m.retry || "Çökenleri tekrar dene") + " (" + rk.length + ")")}</button>` : "";
      box.innerHTML = `<div class="mgt">
        <div class="updrow"><button class="btn primary mgt-go" id="mgtGo" title="${esc(m.goT)}" ${st.busy ? "disabled" : ""}><span>${esc(m.go)}</span><small>${esc(m.goSub)}</small></button>${retryBtn}</div>
        <p class="mgt-note">${esc(info ? m.count(have, rows.length) : m.noHost)}${info ? ` <code title="${esc(info.dir)}">${esc(info.dir)}</code>` : ""}</p>
        <div class="mgt-prog" id="mgtProg" hidden><i><b></b></i><span></span><button class="btn ghost" id="mgtStop">${esc(m.stop)}</button></div>
        ${askBox}${res}${listHTML()}<p class="mgt-msg">${esc(st.msg)}</p>${badList}${covHTML()}${repBtn}${libMsg()}<p class="mgt-note">${esc(m.aeHelp)}</p></div>`;
      if (wasOpen && $("#mgtCov")) $("#mgtCov").open = true;
      renderProg();
      scrollCur($("#mgtList", box));
    } else if (isPR) {
      box.innerHTML = `<div class="mgt">
        <p class="mgt-note">${esc(info ? (anyHave ? m.prCount(anyHave) + (nLib ? " " + m.libCount(nLib) : "") : m.prNone) : m.noHost)}</p>
        <div class="mgt-miss mgt-use"><span>${esc(m.useL)}</span><div class="seg" id="mgtUse">${["tpl", "clip"].map((k) => `<button data-mu="${k}" class="${pref.use === k ? "on" : ""}">${esc(m.use[k])}</button>`).join("")}</div></div>
        <div class="mgt-miss"><span>${esc(m.missL)}</span><div class="seg" id="mgtMiss">${["clip", "warn", "nest"].map((k) => `<button data-mm="${k}" class="${pref.miss === k ? "on" : ""}">${esc(m.miss[k])}</button>`).join("")}</div></div>
        <p class="mgt-note">${esc(m.prHelp)}</p>
        ${libRow()}<p class="mgt-note">${esc(m.libHelpPR)}</p></div>`;
    }
  }
  document.addEventListener("click", (e) => {
    if (!e.target.closest) return;
    if (e.target.closest("#setBtn")) { list(true).then(() => (isAE ? resumeCheck() : null)).then(renderSet); renderSet(); return; }
    const b = e.target.closest("#mgtSet button"); if (!b) return;
    e.stopPropagation();
    if (b.id === "mgtGo") buildLib({});
    else if (b.id === "mgtRetry") { const k = retryKeys(); if (k.length) buildLib({ retry: k }); }
    else if (b.id === "mgtAskY" || b.id === "mgtAskN") { const a = st.ask; st.ask = null; renderSet(); if (a) a.res(b.id === "mgtAskY"); }
    else if (b.id === "mgtStop") { st.stop = true; }
    else if (b.id === "mgtUnpack" && isPR) pickZip();
    else if (b.id === "mgtOpen") openFolder(st.deskPath || st.libPath);
    else if (b.id === "mgtCopy") copyReport();
    else if (b.dataset.mu) { pref.use = b.dataset.mu === "clip" ? "clip" : "tpl"; savePref(); renderSet(); mark(); }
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
      renderCt();
      if (isPR && !st.seq) await seqInfo();
      // v5.9: bant araç çubuğundaki MOGRT seçeneği şablon varlığına bağlı: değişince yeniden çizilir
      if (isPR && window.FluxBand && window.FluxBand.renderBar) {
        const bh = (K().band || []).some((p) => p && hasTpl("band", p.id));
        if (bh !== st.bandHas) { st.bandHas = bh; if (!(document.activeElement && document.activeElement.id === "bandTxt")) window.FluxBand.renderBar(); }
      }
      const on = (cat) => isAE || mode(cat) === "mgt" || (pref.use === "tpl" && mode(cat) === "clip"); // v5.6: Şablon varsa şablon
      $$(".card[data-cat]").forEach((c) => {
        const cat = c.dataset.cat;
        if (cats().indexOf(cat) < 0) return;
        const has = on(cat) && !!(isPR ? pathSync(cat, c.dataset.id) : (st.info.uset || st.info.set).has(key(cat, c.dataset.id)));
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
  // v5.9 mgtpack2: AE kart sağ tık "Bu öğenin Premiere şablonunu üret" KALDIRILDI (kullanıcı tek tek düşünmemeli: Paketle)
  // Yarıda kalan paketleme (After Effects çöktü / kapandı): günlük (progress.json) etkinse Ayarlar'da not; Paketle devam eder
  async function resumeCheck() {
    if (!isAE || st.busy) return null;
    const info = st.info || (await list(false));
    const r = await hostJ(info && info.one ? "pstat" : "bstat");
    st.resume = !r.err && (r.active || (Array.isArray(r.crashed) && r.crashed.length) || (r.failed && Object.keys(r.failed).length)) ? r : null;
    return st.resume;
  }

  window.FluxMGT = { cats, items, key, list, place, build, pathSync, mark, sync, renderSet, pick, hasTpl, bandMgt, resumeCheck, CHUNK, _st: st, _pref: pref,
    auto, placeCx, decideSync, warnText, pack, unpackData, pickZip, copyReport, fileOf, _io: io, use: () => pref.use, // v5.6 mgtlib
    buildLib, plan, autoZip, vid, coverText, // v5.7 mgtbatch
    check, packZip, // v5.8 mgtpack
    retryKeys, deskCopy, renderList, // v5.9.2 mgtpack3
    selMgt, applySel, readSel, manOf, psName, // v5.9.4 mgtq
    feFix, sweep, fontsReady, _feSeen: feSeen }; // v5.9.6 mgtfont
})();
