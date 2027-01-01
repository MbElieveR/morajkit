/* FLUX v5.6 mgtlib — Premiere şablon KÜTÜPHANESİ yardımcıları (saf JS; DOM yok, Node'da test edilir: tests/mgtlib)
 *  - zipWrite / zipRead: sıkıştırmasız (store) ZIP yazıcı, store + deflate okuyucu (deflate için zlib.inflateRawSync verilir)
 *  - packDir(fs, dir): kullanıcı önbelleğindeki GEÇERLİ .mogrt (+ aynı adlı .json) dosyalarını tek zip'e koyar
 *  - unpackTo(fs, dir, zip, inflateRaw): yalnız düz dosya adları ^[A-Za-z0-9_\-]+\.(mogrt|json)$ — klasör / yol geçişi yok
 *  - mapCx(o): Premiere Özelleştir değerleri (P.cx, PRV_PARAMS alan anahtarları) -> şablonun Temel Grafikler özellikleri
 *    (jsx/mogrt.jsx MG.ess'in yazdığı .json props: {n, k, g, r, p, ln}); host MG.applyCx adla çözüp yazar
 *  - decide(o): Premiere'de öğe eklenirken şablon mu hazır klip mi
 */
(function (root) {
  "use strict";
  // ---------------- ZIP ----------------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const utf8 = (s) => new TextEncoder().encode(String(s));
  const unutf8 = (u) => new TextDecoder("utf-8").decode(u);
  const u8 = (d) => (d instanceof Uint8Array ? d : (typeof d === "string" ? utf8(d) : new Uint8Array(d || 0)));
  function dosTime(dt) {
    const d = dt || new Date();
    return { t: ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | ((d.getSeconds() >> 1) & 31), d: (((d.getFullYear() - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31) };
  }
  // entries: [{name, data: Uint8Array|string}] -> Uint8Array (yöntem 0 = store, UTF-8 ad bayrağı)
  function zipWrite(entries, when) {
    const T = dosTime(when), parts = [], cen = [];
    let off = 0;
    for (const e of entries) {
      const data = u8(e.data), nm = utf8(e.name), crc = crc32(data);
      const h = new Uint8Array(30 + nm.length), dv = new DataView(h.buffer);
      dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true); dv.setUint16(8, 0, true);
      dv.setUint16(10, T.t, true); dv.setUint16(12, T.d, true); dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
      dv.setUint16(26, nm.length, true); dv.setUint16(28, 0, true); h.set(nm, 30);
      parts.push(h, data);
      const c = new Uint8Array(46 + nm.length), cv = new DataView(c.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
      cv.setUint16(12, T.t, true); cv.setUint16(14, T.d, true); cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
      cv.setUint16(28, nm.length, true); cv.setUint32(42, off, true); c.set(nm, 46);
      cen.push(c);
      off += h.length + data.length;
    }
    const cdLen = cen.reduce((a, c) => a + c.length, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true); ev.setUint32(12, cdLen, true); ev.setUint32(16, off, true);
    const all = parts.concat(cen, [end]), out = new Uint8Array(all.reduce((a, p) => a + p.length, 0));
    let p = 0; for (const x of all) { out.set(x, p); p += x.length; }
    return out;
  }
  class ZipErr extends Error { constructor(m) { super(m); this.code = "MGL_ZIP"; } }
  const MAXE = 400 * 1024 * 1024; // tek dosya üst sınırı (bozuk / kötü niyetli arşiv)
  // Merkez dizinden okur -> [{name, data}] ; yöntem 0 (store) ya da 8 (deflate, inflateRaw(Uint8Array) -> Uint8Array gerekir); CRC denetlenir
  function zipRead(buf, inflateRaw) {
    const b = u8(buf), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [];
    let e = b.length - 22;
    const lim = Math.max(0, b.length - 22 - 65535);
    while (e >= lim && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < lim || e < 0) throw new ZipErr("zip değil");
    const n = dv.getUint16(e + 10, true);
    let p = dv.getUint32(e + 16, true);
    for (let i = 0; i < n; i++) {
      if (p + 46 > b.length || dv.getUint32(p, true) !== 0x02014b50) throw new ZipErr("merkez dizin");
      const flag = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true), crc = dv.getUint32(p + 16, true), cs = dv.getUint32(p + 20, true), us = dv.getUint32(p + 24, true);
      const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const nb = b.subarray(p + 46, p + 46 + nl), name = (flag & 0x0800) ? unutf8(nb) : Array.from(nb, (c) => String.fromCharCode(c)).join("");
      p += 46 + nl + xl + cl;
      if (/\/$/.test(name)) { out.push({ name, dir: true, data: new Uint8Array(0) }); continue; }
      if (flag & 1) throw new ZipErr("şifreli: " + name);
      if (cs > MAXE || us > MAXE) throw new ZipErr("çok büyük: " + name);
      if (lo + 30 > b.length || dv.getUint32(lo, true) !== 0x04034b50) throw new ZipErr("yerel başlık: " + name);
      const ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
      if (ds + cs > b.length) throw new ZipErr("kesik: " + name);
      const raw = b.subarray(ds, ds + cs);
      let data;
      if (method === 0) data = raw;
      else if (method === 8) { if (typeof inflateRaw !== "function") throw new ZipErr("deflate açıcı yok: " + name); data = u8(inflateRaw(raw)); }
      else throw new ZipErr("yöntem " + method + ": " + name);
      if (data.length !== us || crc32(data) !== crc) throw new ZipErr("CRC: " + name);
      out.push({ name, data });
    }
    return out;
  }

  // ---------------- Kütüphane paketi ----------------
  const NAME = /^[A-Za-z0-9_\-]+\.(mogrt|json)$/;
  const okName = (n) => typeof n === "string" && n.length <= 160 && NAME.test(n);
  const isMogrt = (d) => !!d && d.length > 22 && d[0] === 0x50 && d[1] === 0x4B && d[2] === 3 && d[3] === 4;
  const norm = (p) => String(p || "").replace(/\\/g, "/").replace(/\/+$/, "");
  // Önbellekteki geçerli .mogrt'ler (+ .json): -> {data, files, skipped}
  function packDir(fs, dir) {
    dir = norm(dir);
    let names = [];
    try { names = fs.readdirSync(dir); } catch (e) { names = []; }
    names = names.map(String).sort();
    const files = [], skipped = [], ent = [], have = new Set(names);
    for (const n of names) {
      if (!/\.mogrt$/i.test(n)) continue;
      if (!okName(n)) { skipped.push(n); continue; }
      let d = null;
      try { if (fs.statSync(dir + "/" + n).isFile()) d = fs.readFileSync(dir + "/" + n); } catch (e) { d = null; }
      if (!d || !isMogrt(d)) { skipped.push(n); continue; }
      ent.push({ name: n, data: d }); files.push(n);
      const j = n.replace(/\.mogrt$/i, ".json");
      if (have.has(j)) {
        try { const jd = fs.readFileSync(dir + "/" + j); JSON.parse(unutf8(u8(jd))); ent.push({ name: j, data: jd }); files.push(j); } catch (e) { skipped.push(j); }
      }
    }
    return { data: ent.length ? zipWrite(ent) : null, files, skipped, n: ent.filter((x) => /\.mogrt$/i.test(x.name)).length };
  }
  // Zip -> dir. Kötü adlar / geçersiz içerik atlanır ve bildirilir: {ok: [ad], bad: [{name, why}]}
  function unpackTo(fs, dir, zipData, inflateRaw) {
    dir = norm(dir);
    const ents = zipRead(zipData, inflateRaw), ok = [], bad = [];
    const good = [];
    // v5.8 mgtpack: kategori klasörlü paket -> manifest ile anahtar adlı düz dosyalar (<anahtar>.mogrt + .json)
    const MF = findManifest(ents);
    if (MF) {
      const by = {}; for (const e of ents) if (!e.dir) by[e.name] = e;
      for (const it of MF.manifest.items) {
        const k = String(it && it.key || "");
        if (!okName(k + ".mogrt")) { bad.push({ name: String(it && it.file || k), why: "name" }); continue; }
        const m = by[MF.base + String(it.file || "")], j = it.meta ? by[MF.base + String(it.meta)] : null;
        if (!m || !isMogrt(m.data)) { bad.push({ name: String(it.file || k), why: m ? "data" : "missing" }); continue; }
        good.push({ name: k + ".mogrt", data: m.data });
        if (j) { try { const o = jparse(j.data); if (!o || typeof o !== "object") throw 0; good.push({ name: k + ".json", data: j.data }); } catch (x) { bad.push({ name: String(it.meta), why: "data" }); } }
      }
    }
    for (const e of MF ? [] : ents) {
      if (e.dir) { bad.push({ name: e.name, why: "dir" }); continue; }
      if (!okName(e.name)) { bad.push({ name: e.name, why: "name" }); continue; }
      if (/\.mogrt$/i.test(e.name) && !isMogrt(e.data)) { bad.push({ name: e.name, why: "data" }); continue; }
      if (/\.json$/i.test(e.name)) { try { const o = JSON.parse(unutf8(e.data)); if (!o || typeof o !== "object") throw 0; } catch (x) { bad.push({ name: e.name, why: "data" }); continue; } }
      good.push(e);
    }
    if (good.length) { try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { } }
    for (const e of good) {
      try { fs.writeFileSync(dir + "/" + e.name, e.data); ok.push(e.name); } catch (x) { bad.push({ name: e.name, why: "write" }); }
    }
    return { ok, bad, n: ok.filter((x) => /\.mogrt$/i.test(x)).length };
  }

  // ---------------- cx -> Temel Grafikler eşlemesi ----------------
  const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k) && o[k] !== undefined && o[k] !== null;
  const HEX = /^#?[0-9a-f]{6}$/i;
  const act = (p) => ({ st: "x", c: "c", n: "n", b: "b", t: "t" })[p.k] || "";
  // Tür başına: cx anahtarı -> Temel Grafikler adları (önce tam ad n, yoksa rol r; jsx/counter.jsx, host.jsx shL, typo.jsx ile aynı Türkçe adlar)
  const NAMES = {
    counter: { from: ["Başlangıç"], to: ["Bitiş"], dur: ["Süre"], dec: ["Ondalık"], fmt: ["Biçim"], acc: ["Renk 1"], ink: ["Yazı Rengi"], zem: ["Zemin Rengi"], box: ["Kutu Rengi"],
      pre: ["Ön Ek"], suf: ["Son Ek"], sep: ["Binlik Ayracı"], unit: ["Birim"], label: ["Etiket", "Başlık"], size: ["Sayı Boyutu"] },
    shape: { c1: ["Renk 1"], c2: ["Renk 2"], w: ["Kalınlık"], btnTx: ["Yazı Rengi"] },
    loc: {},
    fx: { c1: ["Renk 1"], c2: ["Renk 2"] }
  };
  // Varsayılanı da yazılan (cx'te olmasa da) alanlar: Premiere panelindeki metin / renk seçimleri şablona taşınır.
  // Yazılamazlarsa uyarı sayılmaz (yalnız kullanıcının değiştirdiği cx alanları sayılır).
  const DEF_NUM = { counter: ["from", "to", "dur", "dec", "fmt"] };
  function defOK(cat, f) {
    if (f.def === undefined || f.def === null) return false;
    if (cat === "counter" && f.k === "sep") return String(f.def) !== "."; // şablonda nokta; İngilizcede virgül yazılır
    if (f.t === "text") return String(f.def) !== "";
    if (f.t === "color") return HEX.test(String(f.def));
    if ((f.t === "num" || f.t === "select") && (DEF_NUM[cat] || []).indexOf(f.k) >= 0) return isFinite(Number(f.def));
    return false;
  }
  // o: {cat, id, cx, fields (PRV_PARAMS[cat](id, P)), man (.json: {props})} -> {w: [{n, a, v, key}], miss: [cx anahtarı], ok: [cx anahtarı]}
  function mapCx(o) {
    o = o || {};
    const cat = String(o.cat || ""), cx = o.cx && typeof o.cx === "object" ? o.cx : {}, F = Array.isArray(o.fields) ? o.fields.filter((f) => f && f.k) : [];
    const props = (o.man && Array.isArray(o.man.props) ? o.man.props : []).filter((p) => p && p.n && p.k);
    const fk = {}; F.forEach((f) => { fk[f.k] = f; });
    const eff = {}, order = [];
    F.forEach((f) => { if (has(cx, f.k)) { eff[f.k] = cx[f.k]; order.push(f.k); } else if (defOK(cat, f)) { eff[f.k] = f.def; order.push(f.k); } });
    Object.keys(cx).forEach((k) => { if (!(k in eff) && has(cx, k)) { eff[k] = cx[k]; order.push(k); } });
    const W = [], miss = [], okk = [];
    const val = (p, a, v) => (a === "c" ? (HEX.test(String(v)) ? ("#" + String(v).replace(/^#/, "")).toUpperCase() : null)
      : a === "n" || a === "fs" ? (isFinite(Number(v)) ? Number(v) : null) : a === "b" ? !!v : String(v === undefined || v === null ? "" : v));
    const xs = props.filter((p) => p.k === "st" && p.r === "x");
    // v5.9.4 mgtq: yazı tipi değeri -> PostScript adı (Premiere yalnız PS adını uygular; o.ps panelin sistem font listesinden çözer)
    const psOf = (v) => { const s0 = String(v === undefined || v === null ? "" : v); try { const r = typeof o.ps === "function" ? o.ps(s0) : ""; return r ? String(r) : s0; } catch (e) { return s0; } };
    const byName = (names, pool) => {
      pool = pool || props;
      for (const nm of names) { const a = pool.filter((p) => p.n === nm); if (a.length) return a; }
      for (const nm of names) { const a = pool.filter((p) => p.r === nm); if (a.length) return a; }
      return [];
    };
    const inG = (X, r) => (X ? props.filter((p) => p.g === X.g && p.r === r) : []);
    const layerIs = (p, nm) => { const l = String(p.ln || ""), q = String(p.p || ""); return l === nm || l.replace(/ \d+$/, "") === nm || q === nm; };
    const scaled = (k, v) => { const f = fk[k], d = f && Number(f.def) > 0 ? Number(f.def) : 55; return Math.round(Number(v) / d * 1000) / 10; };
    const isTypo = F.some((f) => /^t\d+$/.test(f.k)) || (!F.length && Object.keys(cx).some((k) => /^t\d+$/.test(k)));
    // Tipografi seti: metin öğeleri (t<i>) sırayla şablonun "x" yazılarına; ad (katman = öğe adı) varsa ada göre
    const typoX = {};
    if (isTypo) {
      const idx = (F.length ? F.map((f) => f.k) : Object.keys(cx)).filter((k) => /^t\d+$/.test(k)).map((k) => +k.slice(1)).filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
      const used = new Set();
      idx.forEach((i, j) => {
        const g = fk["t" + i] ? String(fk["t" + i].g || "") : "";
        let X = g ? xs.find((p) => !used.has(p) && p.ln && layerIs(p, g)) : null;
        if (!X) X = xs[j] && !used.has(xs[j]) ? xs[j] : xs.find((p) => !used.has(p)) || null;
        if (X) { used.add(X); typoX[i] = X; }
      });
    }
    const T = (k, v) => { // -> [{p, a, v}]
      let m;
      // v5.9.4 mgtq: harf aralığı (şablonda EK aralık: değer - varsayılan), satır aralığı (%), yazı opaklığı, ana opaklık
      if (isTypo && (m = /^(k|o)(\d+)$/.exec(k)) && typoX[+m[2]] && fk["t" + m[2]]) {
        const X = typoX[+m[2]];
        if (m[1] === "k") return inG(X, "trk").map((p) => ({ p, a: "n", v: Number(v) - (Number(fk[k] && fk[k].def) || 0) }));
        return inG(X, "op").map((p) => ({ p, a: "n", v }));
      }
      if (k === "op" && fk[k] && String(fk[k].g || "") === "Genel") return props.filter((p) => p.r === "mop").map((p) => ({ p, a: "n", v }));
      if (cat === "text" && !isTypo && (k === "trk" || k === "lh")) {
        const X = xs[0];
        if (k === "trk") return inG(X, "trk").map((p) => ({ p, a: "n", v: Number(v) - (Number(fk[k] && fk[k].def) || 0) }));
        return inG(X, "lh").map((p) => ({ p, a: "n", v }));
      }
      if (isTypo && (m = /^(t|f|s|c)(\d+)$/.exec(k))) {
        const i = +m[2], X = typoX[i];
        if (m[1] === "c" && !fk["t" + i] && (fk["c" + i] || !X)) { // çizgi öğesi: dolgu rengi
          const g = fk[k] ? String(fk[k].g || "") : "";
          return props.filter((p) => p.k === "c" && (p.r === "vf" || p.r === "vs") && g && layerIs(p, g)).map((p) => ({ p, a: "c", v }));
        }
        if (!X) return [];
        if (m[1] === "t") return [{ p: X, a: "x", v }];
        if (m[1] === "f") return [{ p: X, a: "font", v: psOf(v) }];
        if (m[1] === "s") return inG(X, "sz").map((p) => ({ p, a: "n", v: scaled(k, v) }));
        return inG(X, "Yazı Rengi").map((p) => ({ p, a: "c", v }));
      }
      if (isTypo && k === "acc") return byName(["Vurgu Rengi"]).filter((p) => p.k === "c").map((p) => ({ p, a: "c", v }));
      if (isTypo && k === "barC") return props.filter((p) => p.k === "c" && (p.r === "vf" || p.r === "vs") && layerIs(p, "Çubuk")).map((p) => ({ p, a: "c", v }));
      if (cat === "text" && !isTypo) {
        const X = xs[0];
        if (k === "txt") return X ? [{ p: X, a: "x", v }] : [];
        if (k === "font") return xs.map((p) => ({ p, a: "font", v: psOf(v) }));
        if (k === "size") return inG(X, "sz").map((p) => ({ p, a: "n", v: scaled(k, v) }));
        if (k === "col") { const a = inG(X, "Yazı Rengi"); return (a.length ? a : byName(["Yazı Rengi"]).filter((p) => p.k === "c")).map((p) => ({ p, a: "c", v })); }
        if (k === "boxCol") return props.filter((p) => p.k === "c" && p.p === "box" && /Kutu/.test(p.n) && !/Vurgu/.test(p.n)).map((p) => ({ p, a: "c", v }));
        if (k === "acc") return props.filter((p) => p.k === "c" && p.p === "box" && /Vurgu/.test(p.n)).map((p) => ({ p, a: "c", v }));
        return [];
      }
      // Metin alanları: şekil (buton yazıları), konum (etiket / alt yazı), sayaç (etiket)
      if (cat === "shape" && (k === "lbl" || k === "done")) { const X = xs[k === "lbl" ? 0 : 1]; return X ? [{ p: X, a: "x", v }] : []; }
      if (cat === "loc" && (k === "label" || k === "sub")) { const X = xs[k === "label" ? 0 : 1]; return X ? [{ p: X, a: "x", v }] : []; }
      // Konum işaretleri: renkler şekil dolgu / konturlarından (jsx host.jsx locPin / locCallout / locText grup adları)
      if (cat === "loc" && k === "ink") return props.filter((p) => p.k === "c" && p.r === "Yazı Rengi").map((p) => ({ p, a: "c", v }));
      if (cat === "loc" && k === "box") return props.filter((p) => p.k === "c" && /^(Kutu|Kart) · Dolgu/.test(p.n)).map((p) => ({ p, a: "c", v }));
      if (cat === "loc" && k === "acc") return props.filter((p) => p.k === "c" && /^(Nokta|Bayrak|Şerit|Radar \d+|Baş|Dalga) · (Dolgu|Kontur) Rengi/.test(p.n)).map((p) => ({ p, a: "c", v }));
      if (k === "font" && cat !== "text") return xs.concat(props.filter((p) => p.r === "nf")).map((p) => ({ p, a: "font", v: psOf(v) }));
      const tab = NAMES[cat] || NAMES.fx, names = tab[k];
      if (!names) return [];
      return byName(names).map((p) => ({ p, a: act(p), v }));
    };
    for (const k of order) {
      const user = has(cx, k);
      let list = [];
      try { list = T(k, eff[k]) || []; } catch (e) { list = []; }
      let n = 0;
      for (const q of list) {
        if (!q || !q.p || !q.a) continue;
        const v = val(q.p, q.a, q.v);
        if (v === null) continue;
        W.push({ n: q.p.n, a: q.a, v, key: user ? k : "" });
        n++;
      }
      // v6.1.4 kutu: şablonun kutulu / kutusuz olması zaten bu ayarın karşılığıdır; kutu kapalıyken kutu renkleri eksik sayılmaz
      if (user && !n && cat === "text" && !isTypo && /^(boxed|boxCol|acc)$/.test(k)) {
        const hb = !!(o.man && o.man.boxed) || props.some((p) => p.p === "box"), on = has(eff, "boxed") ? eff.boxed === true || eff.boxed === "on" || eff.boxed === 1 : hb;
        if (k === "boxed" ? on === hb : !on && !hb) { okk.push(k); continue; }
      }
      if (user) (n ? okk : miss).push(k);
    }
    // v5.9.4 mgtq: yazılar yazıldığı gibi — Tümü Büyük Harf kapatılır (eski paketlerde açık geliyordu); cx sayılmaz
    if (cat === "text" && o.caps !== true) xs.forEach((p) => W.push({ n: p.n, a: "caps", v: false, key: "" }));
    return { w: W, miss, ok: okk };
  }

  // ---------------- Karar ----------------
  // o: {use: "tpl"|"clip", mode: çıktı modu ("clip" | "own" | "mgt"), key: bulunan şablon anahtarı ("" = yok), can: tür şablonlanabilir}
  // -> "mgt" (şablon ekle) | "clip" (hazır klip, v5.5 yolu)
  function decide(o) {
    o = o || {};
    if (o.mode === "mgt") return "mgt"; // gelişmiş mod: her zaman şablon (eski yol, js/prmgt.js place)
    if (o.mode && o.mode !== "clip") return "clip"; // "Seçili klibime uygula" vb.
    if (o.use === "clip" || o.can === false) return "clip";
    return o.key ? "mgt" : "clip";
  }
  // Uyarı sayısı: kullanıcı cx alanlarından eşlenemeyen + host'un yazamadığı (benzersiz)
  function missCount(miss, hostFail) { const s = new Set((miss || []).concat((hostFail || []).filter(Boolean))); return s.size; }

  // =====================================================================================================
  //  v5.8 mgtpack: "Collect Files" mantığıyla Premiere şablon PAKETİ
  //   - packScope(K): kütüphanenin Premiere'e giden kısmı (kategori klasörü + okunur dosya adı); dışarıda kalanlar sebepli
  //   - mogrtInfo / verifyMogrt: .mogrt zip + definition.json + .json özellik listesi + host imzası (efekt / animatör kaybı,
  //     ifade hatası) denetimi -> "ok" | "partial" | "missing"
  //   - patchFonts: definition.json'da yazı denetimlerinin font / boyut / sahte stil düzenleme bayrakları (NEEDS REAL-PR CHECK)
  //   - packLibrary: <kök>/<kategori>/<Ad> <G>x<Y>.mogrt + _flux/<anahtar>.json + manifest.json (+ RAPOR.txt)
  //   - unpackTo manifest'li paketi anahtar adlı düz önbelleğe açar (Premiere klasörden bağımsız anahtarla bulur)
  // =====================================================================================================
  const PACK = {
    root: "FLUX MOGRT",
    // v5.9.2 mgtpack3: "Paketle" kapsamı — şimdilik YALNIZ yazılar (kutusuz + kutulu + tipografi setleri). Diğerlerini yeniden
    // açmak için buraya ekle (ör. ["text", "band", "loc", "shape", "counter"]) ya da null (hepsi). Kod yolları duruyor.
    scope: ["text"],
    desk: "FLUX-MOGRT", // Masaüstüne açık klasör adı (Node kopyalar)
    loc: ["pin", "callout"], // v5.9 mgtpack2: 3D Konum'dan yalnız Konum Pini + Bilgi Etiketi
    shapeSec: { arrow: "Oklar", mark: "Vurgula ve Isaretle", ui: "Arayuz ve Sosyal Medya", burst: "Cizgi ve Patlama" },
    band: { band_estate: "Gayrimenkul", band_ecom: "E-ticaret", band_custom: "Ozel Metin" },
    // Paket dışı kategoriler (sebep kodu; i18n mgt.why): Premiere'de hazır klip / ayar katmanı / ses olarak kalır
    out: { fx: "packEl", el: "packEl", overlay: "packMov", device: "packDev", bg: "packMov", look: "packLook", camera: "packAE", trans: "packAE" }
  };
  const TRMAP = { "ç": "c", "Ç": "C", "ğ": "g", "Ğ": "G", "ı": "i", "İ": "I", "ö": "o", "Ö": "O", "ş": "s", "Ş": "S", "ü": "u", "Ü": "U", "²": "2", "°": "", "←": "Sol", "→": "Sag", "↻": "", "↺": "" };
  // Dosya / klasör adı: Türkçe harfler ASCII, yalnız harf / rakam / boşluk / . _ ( ) -
  function ascii(s) {
    return String(s || "").replace(/[çÇğĞıİöÖşŞüÜ²°←→↻↺]/g, (c) => TRMAP[c]).normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9 ._()\-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "FLUX";
  }
  function packScope(K, opts) {
    K = K || {}; opts = opts || {};
    const rows = [], out = [], used = {};
    const push = (r) => {
      r.stem = ascii(r.nm); let s = r.stem, k = 2;
      while (used[r.folder + "/" + s]) s = r.stem + " " + (k++);
      used[r.folder + "/" + s] = 1; r.stem = s; rows.push(r);
    };
    for (const p of K.text || []) {
      if (!p || !p.id || p.aeOnly) continue; // v6.3: yalnız AE
      const nm = p.tr || p.en || p.id;
      if (p.typo) { push({ cat: "text", id: p.id, folder: "Yazilar/Tipografi Setleri", nm, typo: true }); continue; }
      push({ cat: "text", id: p.id, folder: "Yazilar/Kutusuz", nm });
      if (!p.textOnly) push({ cat: "text", id: p.id + "_box", base: p.id, boxed: true, folder: "Yazilar/Kutulu", nm: nm + " (Kutulu)" });
      else out.push({ cat: "text", id: p.id + "_box", nm: nm + " (Kutulu)", why: "textOnly" });
    }
    for (const p of K.band || []) if (p && p.id) push({ cat: "band", id: p.id, folder: "Reklam Bandi/" + (PACK.band[p.id] || ascii(p.tr || p.id)), nm: p.tr || p.id });
    for (const p of K.loc || []) {
      if (!p || !p.id) continue;
      if (PACK.loc.indexOf(p.id) >= 0) push({ cat: "loc", id: p.id, folder: "Konum", nm: p.tr || p.id });
      else out.push({ cat: "loc", id: p.id, nm: p.tr || p.id, why: "packLoc" });
    }
    for (const p of K.shape || []) if (p && p.id) push({ cat: "shape", id: p.id, folder: "Sekiller/" + (PACK.shapeSec[p.sec] || "Diger"), nm: p.tr || p.id });
    for (const p of K.counter || []) if (p && p.id) push({ cat: "counter", id: p.id, folder: "Sayaclar", nm: p.tr || p.id });
    for (const c of Object.keys(PACK.out)) for (const p of K[c] || []) if (p && p.id) out.push({ cat: c, id: p.id, nm: p.tr || p.id, why: PACK.out[c] });
    // v5.9.2: kapsam dışı kategoriler (şimdilik) sebepli satır
    const sc = opts.all || !Array.isArray(PACK.scope) ? null : PACK.scope;
    if (sc) {
      const keep = [];
      for (const r of rows) { if (sc.indexOf(r.cat) >= 0) keep.push(r); else out.push({ cat: r.cat, id: r.id, nm: r.nm, why: "packLater" }); }
      return { rows: keep, out };
    }
    return { rows, out };
  }
  // v5.9.2 mgtpack3: Masaüstü (Node tarafı; Türkçe / OneDrive yolları). Sıra: OneDrive ortam değişkeni, ~/OneDrive, ~/Desktop,
  //   ~/Masaüstü, Belgeler. ex(yol) -> klasör var mı
  function deskDir(ex, home, env) {
    env = env || {};
    const n = (p) => String(p || "").replace(/\\/g, "/").replace(/\/+$/, "");
    const H = n(home), c = [];
    for (const v of ["OneDrive", "OneDriveConsumer", "OneDriveCommercial"]) if (env[v]) c.push(n(env[v]) + "/Desktop", n(env[v]) + "/Masaüstü");
    if (H) for (const d of ["OneDrive/Desktop", "OneDrive/Masaüstü", "Desktop", "Masaüstü", "Documents", "Belgeler", "OneDrive/Documents"]) c.push(H + "/" + d);
    for (const p of c) { try { if (ex(p)) return p; } catch (e) { } }
    return "";
  }
  // v5.9 mgtpack2: W / H verilmezse boyuttan BAĞIMSIZ anahtar <tür>_<kimlik> (jsx/mogrt.jsx MG.key ile aynı kural)
  const keyOf = (cat, id, W, H) => (String(cat) + "_" + String(id) + (+W > 0 && +H > 0 ? "_" + Math.round(W) + "x" + Math.round(H) : "")).replace(/[^A-Za-z0-9_\-]/g, "_");
  // Paket içi yol: [<kök>/]<kategori klasörü>/<Ad>[ <G>x<Y>].mogrt (root "" = kök olmadan, manifest'teki göreli yol).
  //   Boyuttan bağımsız şablonda (r.free ya da W / H yok) dosya adında boyut yok.
  const zipPathOf = (r, W, H, root) => { const k = root === undefined ? PACK.root : String(root); return (k ? k + "/" : "") + r.folder + "/" + r.stem + (!r.free && +W > 0 && +H > 0 ? " " + Math.round(W) + "x" + Math.round(H) : "") + ".mogrt"; };

  // ---- .mogrt içeriği ----
  const jparse = (u) => { let s = unutf8(u8(u)); if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1); return JSON.parse(s); };
  const defName = (n) => /(^|\/)definition\.json$/i.test(n);
  function mogrtInfo(data, inflateRaw) {
    const o = { ok: false, why: "", def: null, ents: null };
    if (!data || !isMogrt(u8(data))) { o.why = "zip"; return o; }
    try { o.ents = zipRead(data, inflateRaw); } catch (e) { o.why = "zip:" + (e && e.message); return o; }
    const d = o.ents.find((e) => !e.dir && defName(e.name));
    if (!d) { o.why = "def"; return o; }
    try { o.def = jparse(d.data); } catch (e) { o.why = "defjson"; return o; }
    o.ok = true;
    return o;
  }
  // definition.json içindeki denetim listesi (gerçek AE: clientControls; eski / sahte: controllers; capsule: capParams)
  function defControls(def) {
    let best = null;
    const walk = (v, d) => {
      if (!v || typeof v !== "object" || d > 6) return;
      if (Array.isArray(v)) { v.forEach((x) => walk(x, d + 1)); return; }
      for (const k of Object.keys(v)) {
        if (/^(clientControls|controllers|capParams)$/i.test(k) && Array.isArray(v[k]) && (!best || v[k].length > best.length)) best = v[k];
        else walk(v[k], d + 1);
      }
    };
    walk(def, 0);
    return best;
  }
  // Denetimin görünen adı (gerçek AE: uiName.strDB[].str ; sahte: name)
  function ctlName(c) {
    if (!c || typeof c !== "object") return "";
    if (typeof c.name === "string") return c.name;
    if (typeof c.capPropUIName === "string") return c.capPropUIName; // v5.9.4 mgtq: sourceInfoLocalized…capsuleparams.capParams
    const u = c.uiName || c.displayName;
    if (typeof u === "string") return u;
    if (u && Array.isArray(u.strDB) && u.strDB.length) return String(u.strDB[0].str || "");
    return "";
  }
  const FE = /^capProp(FontEdit|FontSizeEdit|FontFauxStyleEdit)$/;
  const isFontBlock = (k) => /^font_?edit_?info$/i.test(k);
  // Yazı denetimi mi (gerçek AE'de tür kodu belgelenmemiş: yazı değeri / font bloğu / sahte "st")
  function isTextCtl(c) {
    if (!c || typeof c !== "object") return false;
    if (c.kind === "st" || /^(text|sourcetext|source_text)$/i.test(String(c.type || ""))) return true;
    if (Object.keys(c).some(isFontBlock)) return true;
    const v = c.value;
    if ("textEditValue" in c || (c.capPropType === 0 && "capPropDefault" in c && typeof c.capPropDefault === "string")) return true; // capParams yazı girdisi
    return !!(v && typeof v === "object" && "textEditValue" in v);
  }
  // v5.9.4 mgtq: definition.json'daki TÜM denetim dizileri (clientControls + sourceInfoLocalized.<dil>.capsuleparams.capParams).
  //   KÖK NEDEN (font Premiere'de değişmiyordu): eski patchFonts yalnız en uzun diziyi (clientControls) düzeltiyordu; Premiere'in
  //   Kaynak Metin JSON'u capParams'taki capPropFontEdit / capPropFontSizeEdit bayraklarını taşır (bunlar false kalıyordu).
  function ctlArrays(def) {
    const out = [];
    const walk = (v, d) => {
      if (!v || typeof v !== "object" || d > 8) return;
      if (Array.isArray(v)) { v.forEach((x) => walk(x, d + 1)); return; }
      for (const k of Object.keys(v)) {
        if (/^(clientControls|controllers|capParams)$/i.test(k) && Array.isArray(v[k])) out.push(v[k]);
        else walk(v[k], d + 1);
      }
    };
    walk(def, 0);
    return out;
  }
  function fontFlags(def) { // -> {texts, on (tüm bayraklar açık yazı denetimi), flags, caps (Tümü Büyük Harf açık yazı)} — TÜM dizilerde
    const r = { texts: 0, on: 0, flags: 0, caps: 0 };
    const AC = /^fontFSAllCapsValue$/;
    for (const C of ctlArrays(def)) {
      for (const c of C) {
        if (!isTextCtl(c)) continue;
        r.texts++;
        let all = true, seen = 0, cap = false;
        const walk = (v, d) => { if (!v || typeof v !== "object" || d > 4) return; for (const k of Object.keys(v)) { if (FE.test(k)) { seen++; if (v[k] !== true) all = false; } else if (AC.test(k)) { if (v[k] === true || (Array.isArray(v[k]) && v[k].some((x) => x === true))) cap = true; } else walk(v[k], d + 1); } };
        walk(c, 0);
        r.flags += seen;
        if (seen >= 2 && all) r.on++;
        if (cap) r.caps++;
      }
    }
    return r;
  }
  // v5.9.6 mgtfont: capParams yazı girdisi TEK biçim parçasına (style run) indirgenir. Premiere'in Kaynak Metin JSON'u
  //   (capParams ile aynı şekil): {textEditValue, fontEditValue: [PS], fontSizeEditValue: [n], fontFSBoldValue: [b], …,
  //   fontTextRunLength: [uzunluk], capPropTextRunCount: n}. Birden çok parça (karakter başına farklı font / boyut) olursa
  //   Premiere yazı tipi seçicisini "karışık" sayar; yazı tipi yazımı yalnız ilk parçaya gider. Dize fontEditValue diziye
  //   çevrilir, eksik biçim dizileri tamamlanır. Dönüş: değişti mi.
  const RUN_KEYS = ["fontEditValue", "fontSizeEditValue", "fontFSBoldValue", "fontFSItalicValue", "fontFSAllCapsValue", "fontFSSmallCapsValue"];
  function oneRun(c, f) {
    if (!c || typeof c !== "object" || c.capPropType !== 0) return false;
    const before = JSON.stringify(c);
    const txt = typeof c.textEditValue === "string" ? c.textEditValue : (typeof c.capPropDefault === "string" ? c.capPropDefault : "");
    if (typeof c.fontEditValue === "string") c.fontEditValue = [c.fontEditValue];
    if (!Array.isArray(c.fontEditValue) && f && f.font) c.fontEditValue = [String(f.font)];
    if (Array.isArray(c.fontEditValue) && c.fontEditValue.length) {
      const def = { fontSizeEditValue: Number(f && f.fs) > 0 ? Number(f.fs) : 100, fontFSBoldValue: false, fontFSItalicValue: false, fontFSAllCapsValue: false, fontFSSmallCapsValue: false };
      for (const k of RUN_KEYS) {
        let v = c[k];
        if (v === undefined || v === null) { if (k in def) c[k] = [def[k]]; continue; }
        if (!Array.isArray(v)) v = [v];
        if (v.length > 1) v = [v[0]];
        c[k] = v;
      }
      if (Array.isArray(c.fontTextRunLength) ? c.fontTextRunLength.length !== 1 || Number(c.fontTextRunLength[0]) !== txt.length : true) c.fontTextRunLength = [txt.length];
      if (c.capPropTextRunCount !== 1) c.capPropTextRunCount = 1;
    }
    return JSON.stringify(c) !== before;
  }
  // v5.9.6 mgtfont: önbellekteki TEK şablonu yerinde yamar (paket sonrası AE paneli + Premiere güvenlik ağı aynı yolu kullanır).
  //   fs: Node fs (readFileSync / writeFileSync / renameSync), inflateRaw: zlib.inflateRawSync. Sıra: .json (fe >= 2 ise iş yok)
  //   -> .mogrt patchFonts (font bayrakları + sıra + Tümü Büyük Harf kapalı + tek biçim parçası) -> geçici dosyaya yaz + yeniden
  //   adlandır (Premiere yarım dosya görmesin) -> .json fe = 2. Dönüş {ok, why ("had" | "patched" | "same" | "notext" |
  //   "nojson" | "nomogrt" | "<patchFonts sebebi>" | "write:<hata>"), R}
  function patchFile(fs, inflateRaw, mogrtPath, jsonPath, o) {
    o = o || {};
    let man = null, d = null;
    try { man = jparse(fs.readFileSync(jsonPath)); } catch (e) { man = null; }
    if (!man || typeof man !== "object") return { ok: false, why: "nojson" };
    if ((Number(man.fe) || 0) >= 2 && !o.force) return { ok: true, why: "had", man };
    try { d = u8(fs.readFileSync(mogrtPath)); } catch (e) { d = null; }
    if (!d) return { ok: false, why: "nomogrt", man };
    const fonts = {};
    (man.props || []).forEach((q) => { if (q && q.k === "st" && q.font) fonts[q.n] = { font: q.font, fs: q.fs }; });
    let R = null;
    try { R = patchFonts(d, inflateRaw, { fonts, order: (man.props || []).map((q) => q && q.n).filter(Boolean), caps: man.caps === true }); } catch (e) { return { ok: false, why: "ex:" + ((e && e.message) || e), man }; }
    if (!R.data && R.why !== "same" && R.why !== "notext") return { ok: false, why: R.why || "patch", man, R };
    if (R.data) {
      const tmp = mogrtPath + ".fe.tmp";
      try {
        fs.writeFileSync(tmp, R.data);
        let mv = false;
        if (typeof fs.renameSync === "function") { try { fs.renameSync(tmp, mogrtPath); mv = true; } catch (x) { mv = false; } }
        if (!mv) { fs.writeFileSync(mogrtPath, R.data); try { if (typeof fs.unlinkSync === "function") fs.unlinkSync(tmp); } catch (x) { } }
      } catch (e) {
        try { if (typeof fs.unlinkSync === "function") fs.unlinkSync(tmp); } catch (x) { }
        return { ok: false, why: "write:" + ((e && (e.code || e.message)) || e), man, R };
      }
    }
    man.fe = 2;
    try { fs.writeFileSync(jsonPath, JSON.stringify(man)); } catch (e) { return { ok: false, why: "write:" + ((e && (e.code || e.message)) || e), man, R }; }
    return { ok: true, why: R.data ? "patched" : R.why, man, R, data: R.data || d };
  }
  // ---- Font düzenleme bayrakları (NEEDS REAL-PR CHECK: definition.json şeması Adobe'de belgelenmemiştir) ----
  // Kanıt: Premiere'de AE şablonunun Kaynak Metin değeri JSON'unda capPropFontEdit / capPropFontSizeEdit + fontEditValue /
  // fontSizeEditValue alanları (jsx/mogrt.jsx MG.readClip), topluluk örneklerinde definition.json "fonteditinfo" bloğu.
  // 1) Var olan capPropFont* bayrakları true yapılır. 2) opts.insert: bloğu olmayan yazı denetimine (font biliniyorsa)
  //    "fonteditinfo" eklenir. Dönüş: {data (yeni zip) | null (değişiklik yok / okunamadı), set, ins, texts, why}
  //    v5.9.4 mgtq: TÜM denetim dizileri (capParams dahil); Tümü Büyük Harf kapatılır (opts.caps === true değilse);
  //    opts.order (Temel Grafikler adları, mantıksal sıra: üst satır önce, "Yerleşim" sonda) verilirse diziler o sıraya dizilir
  //    (Premiere Özellikler paneli definition.json sırasını gösterir; AE betikle eklenenleri TERS sırada yazıyordu).
  //    Dönüş: {data (yeni zip) | null, set, ins, caps, ord, texts, why}
  function patchFonts(data, inflateRaw, opts) {
    opts = opts || {};
    const I = mogrtInfo(data, inflateRaw), R = { data: null, set: 0, ins: 0, caps: 0, ord: 0, run: 0, texts: 0, why: "" };
    if (!I.ok) { R.why = I.why; return R; }
    const fonts = opts.fonts || {}, AC = /^fontFS(AllCaps|SmallCaps)Value$/, wantCaps = opts.caps === true;
    const arrays = ctlArrays(I.def);
    for (const C of arrays) {
      for (const c of C) {
        if (!isTextCtl(c)) continue;
        R.texts++;
        if ("capPropType" in c && oneRun(c, fonts[ctlName(c)])) R.run++;
        let has = false;
        const walk = (v, d) => {
          if (!v || typeof v !== "object" || d > 4) return;
          for (const k of Object.keys(v)) {
            if (FE.test(k)) { has = true; if (v[k] !== true) { v[k] = true; R.set++; } }
            else if (AC.test(k) && !(wantCaps && /AllCaps/.test(k))) {
              if (v[k] === true) { v[k] = false; R.caps++; }
              else if (Array.isArray(v[k])) v[k].forEach((x, i) => { if (x === true) { v[k][i] = false; R.caps++; } });
            } else walk(v[k], d + 1);
          }
        };
        walk(c, 0);
        if (has) {
          // var olan blokta eksik bayrak (ör. yalnız FontEdit) tamamlanır
          for (const k of Object.keys(c)) if (isFontBlock(k) && c[k] && typeof c[k] === "object") for (const f of ["capPropFontEdit", "capPropFontSizeEdit", "capPropFontFauxStyleEdit"]) if (c[k][f] !== true) { c[k][f] = true; R.set++; }
          if ("capPropFontEdit" in c) for (const f of ["capPropFontEdit", "capPropFontSizeEdit", "capPropFontFauxStyleEdit"]) if (c[f] !== true) { c[f] = true; R.set++; }
          continue;
        }
        const f = fonts[ctlName(c)];
        if ("capPropType" in c) { // capParams yazı girdisi: bayraklar düz alan
          for (const k of ["capPropFontEdit", "capPropFontSizeEdit", "capPropFontFauxStyleEdit"]) { c[k] = true; R.set++; }
          if (f && f.font && !Array.isArray(c.fontEditValue)) c.fontEditValue = [String(f.font)];
          continue;
        }
        if (opts.insert !== false && f && f.font) {
          c.fonteditinfo = { capPropFontEdit: true, capPropFontFauxStyleEdit: true, capPropFontSizeEdit: true, fontEditValue: String(f.font),
            fontSizeEditValue: Number(f.fs) > 0 ? Number(f.fs) : 100, fontFSBoldValue: false, fontFSItalicValue: false, fontFSAllCapsValue: false, fontFSSmallCapsValue: false };
          R.ins++;
        }
      }
    }
    if (Array.isArray(opts.order) && opts.order.length) {
      const rank = {}; opts.order.forEach((n, i) => { if (!(String(n) in rank)) rank[String(n)] = i; });
      for (const C of arrays) {
        const before = C.map(ctlName).join("\u0001");
        const idx = C.map((c, i) => [c, i]);
        idx.sort((a, b) => { const ra = ctlName(a[0]) in rank ? rank[ctlName(a[0])] : 1e6 + a[1], rb = ctlName(b[0]) in rank ? rank[ctlName(b[0])] : 1e6 + b[1]; return ra - rb || a[1] - b[1]; });
        idx.forEach((x, i) => { C[i] = x[0]; });
        if (C.map(ctlName).join("\u0001") !== before) R.ord++;
      }
    }
    if (!R.set && !R.ins && !R.caps && !R.ord && !R.run) { R.why = R.texts ? "same" : "notext"; return R; }
    const out = I.ents.map((e) => (e.dir ? { name: e.name, data: new Uint8Array(0) } : defName(e.name) ? { name: e.name, data: utf8(JSON.stringify(I.def)) } : { name: e.name, data: e.data }));
    R.data = zipWrite(out);
    return R;
  }
  // ---- Doğrulama ("Collect Files"): o = {data (.mogrt), man (.json), key, cat, inflate, fe (font bayrakları bekleniyor)} ----
  //  -> {st: "ok" | "partial" | "missing", miss: [eksik], n: denetim sayısı}
  function verifyMogrt(o) {
    o = o || {};
    const miss = [], R = { st: "ok", miss, n: 0 };
    if (!o.data) { R.st = "missing"; miss.push("file"); return R; }
    const I = mogrtInfo(o.data, o.inflate);
    if (!I.ok) { R.st = "missing"; miss.push("mogrt:" + I.why); return R; }
    const M = o.man;
    if (!M || !Array.isArray(M.props)) { R.st = "missing"; miss.push("json"); return R; }
    if (o.key && M.key && M.key !== o.key) miss.push("key:" + M.key);
    const P = M.props, cat = String(o.cat || M.cat || "");
    const C = defControls(I.def);
    R.n = C ? C.length : P.length;
    if (C && C.length < P.length) miss.push("controls:" + C.length + "/" + P.length);
    const need = M.need || {};
    // 1) her düzenlenebilir yazı katmanı (Kaynak Metin) şablonda
    const st = P.filter((p) => p.k === "st");
    if ((Number(need.texts) || 0) > st.length) miss.push("texts:" + st.length + "/" + need.texts);
    // 2) yazı başına renk + boyut (+ yazı öğelerinde konum) — sayaç ve bant yazıları kendi denetimleriyle gelir
    if (cat !== "counter" && cat !== "band") {
      for (const x of st.filter((p) => p.r === "x")) {
        const g = P.filter((p) => p.g === x.g && p !== x);
        if (!g.some((p) => p.k === "c" && p.r === "Yazı Rengi")) miss.push("color:" + x.n);
        if (!g.some((p) => p.r === "sz")) miss.push("size:" + x.n);
        if (cat === "text" && !M.typo && !g.some((p) => p.k === "p" && p.r === "pos") && !P.some((p) => p.k === "p" && p.r === "pos")) miss.push("pos:" + x.n);
      }
      if (cat === "text" && M.typo && !P.some((p) => p.k === "p" && p.r === "pos")) miss.push("pos:grup");
    }
    // 3) serbest kontroller (Slider / Renk / Onay) — kaynak öğede olan her biri
    const ctl = P.filter((p) => p.k === "c" || p.k === "n" || p.k === "b").length;
    if ((Number(need.ctl) || 0) > ctl) miss.push("ctl:" + ctl + "/" + need.ctl);
    // 4) animasyon / efekt: AE'deki uygulamada olup şablonda kaybolan + ifade hataları (host imzası)
    for (const x of M.lost || []) miss.push("fx:" + x);
    for (const x of M.xerr || []) miss.push("expr:" + x);
    // 5) Premiere'de font düzenleme (yazı denetimi varsa)
    if (o.fe && st.length) { const F = fontFlags(I.def); if (F.texts && F.on < F.texts) miss.push("font:" + F.on + "/" + F.texts); if (F.caps) miss.push("caps:" + F.caps); }
    if (miss.length) R.st = "partial";
    return R;
  }
  // ---- Paket: rows [{key, cat, id, folder, stem, nm, W, H}] (doğrulanmış) -> {data, files, n, manifest} ----
  function packLibrary(fs, dir, rows, opts) {
    const E = packEntries(fs, dir, rows, opts);
    return { data: E.items.length ? zipWrite(E.ent) : null, files: E.files, n: E.items.length, manifest: E.manifest, skipped: E.skipped };
  }
  // v5.9.2: açık klasör (Masaüstü/FLUX-MOGRT): aynı girdiler diske. fs.mkdirSync(recursive) gerekir. -> {dir, n, files, manifest}
  function writeTree(fs, base, rows, dir, opts) {
    opts = Object.assign({}, opts || {}, { root: (opts && opts.root) || PACK.desk });
    const E = packEntries(fs, dir, rows, opts), out = norm(base) + "/" + opts.root, made = {};
    const mk = (d) => { if (made[d]) return; try { fs.mkdirSync(d, { recursive: true }); } catch (e) { } made[d] = 1; };
    const files = [];
    if (!E.items.length) return { dir: out, n: 0, files, manifest: E.manifest, skipped: E.skipped };
    for (const e of E.ent) {
      const p = norm(base) + "/" + e.name;
      mk(p.slice(0, p.lastIndexOf("/")));
      fs.writeFileSync(p, typeof e.data === "string" ? new TextEncoder().encode(e.data) : e.data);
      files.push(p);
    }
    return { dir: out, n: E.items.length, files, manifest: E.manifest, skipped: E.skipped };
  }
  function packEntries(fs, dir, rows, opts) {
    opts = opts || {};
    dir = norm(dir);
    const root = opts.root || PACK.root, ent = [], items = [], files = [], skipped = [];
    for (const r of rows || []) {
      if (!r || !okName(r.key + ".mogrt")) { skipped.push(r && r.key); continue; }
      let d = null, j = null;
      try { d = fs.readFileSync(dir + "/" + r.key + ".mogrt"); } catch (e) { d = null; }
      if (!d || !isMogrt(u8(d))) { skipped.push(r.key); continue; }
      let jm = null;
      try { j = fs.readFileSync(dir + "/" + r.key + ".json"); jm = jparse(j); } catch (e) { j = null; }
      // v5.9: boyuttan bağımsız şablonun komp boyutu (öğenin kendi sınırı + pay) .json'dan
      const free = !!(r.free || (jm && jm.free)), W = free ? (jm && +jm.W) || r.W || 0 : r.W, H = free ? (jm && +jm.H) || r.H || 0 : r.H;
      const rel = zipPathOf(Object.assign({}, r, { free }), W, H, ""), meta = "_flux/" + r.key + ".json";
      ent.push({ name: root + "/" + rel, data: d }); files.push(root + "/" + rel);
      if (j) { ent.push({ name: root + "/" + meta, data: j }); files.push(root + "/" + meta); }
      const it = { key: r.key, cat: r.cat, id: r.id, nm: r.nm, folder: r.folder, file: rel, meta: j ? meta : "", W, H, st: r.vst || "ok", miss: r.miss || [] };
      if (free) it.free = true;
      items.push(it);
    }
    const counts = {};
    for (const it of items) { const c = counts[it.folder] || (counts[it.folder] = 0); counts[it.folder] = c + 1; }
    const manifest = { flux: "mgtpack", v: 2, free: items.some((x) => x.free), ver: String(opts.ver || ""), made: new Date().toISOString(), root, n: items.length, counts, items, out: opts.out || [] };
    ent.push({ name: root + "/manifest.json", data: JSON.stringify(manifest, null, 1) });
    if (opts.report) ent.push({ name: root + "/RAPOR.txt", data: "\uFEFF" + String(opts.report).replace(/\r?\n/g, "\r\n") });
    return { ent, items, files, manifest, skipped };
  }
  // Paketteki manifest (kök klasör bağımsız): {manifest, base ("FLUX MOGRT/")}
  function findManifest(ents) {
    for (const e of ents) {
      if (e.dir || !/(^|\/)manifest\.json$/.test(e.name)) continue;
      try { const m = jparse(e.data); if (m && m.flux === "mgtpack" && Array.isArray(m.items)) return { manifest: m, base: e.name.replace(/manifest\.json$/, "") }; } catch (x) { }
    }
    return null;
  }
  const api = { zipWrite, zipRead, crc32, okName, isMogrt, packDir, unpackTo, mapCx, decide, missCount, NAMES, ZipErr,
    PACK, ascii, packScope, keyOf, zipPathOf, mogrtInfo, defControls, fontFlags, patchFonts, verifyMogrt, packLibrary, findManifest, // v5.8 mgtpack
    packEntries, writeTree, deskDir, // v5.9.2 mgtpack3
    oneRun, patchFile }; // v5.9.6 mgtfont
  root.FluxMgtLib = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
