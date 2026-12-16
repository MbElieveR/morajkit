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
    for (const e of ents) {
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
      pre: ["Ön Ek"], suf: ["Son Ek"], sep: ["Binlik Ayracı"], unit: ["Birim"], label: ["Etiket"] },
    shape: { c1: ["Renk 1"], c2: ["Renk 2"], w: ["Kalınlık"], btnTx: ["Yazı Rengi"] },
    loc: {},
    fx: { c1: ["Renk 1"], c2: ["Renk 2"] }
  };
  // Varsayılanı da yazılan (cx'te olmasa da) alanlar: Premiere panelindeki metin / renk seçimleri şablona taşınır.
  // Yazılamazlarsa uyarı sayılmaz (yalnız kullanıcının değiştirdiği cx alanları sayılır).
  const DEF_NUM = { counter: ["from", "to", "dur", "dec", "fmt"] };
  function defOK(cat, f) {
    if (f.def === undefined || f.def === null) return false;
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
      if (isTypo && (m = /^(t|f|s|c)(\d+)$/.exec(k))) {
        const i = +m[2], X = typoX[i];
        if (m[1] === "c" && !fk["t" + i] && (fk["c" + i] || !X)) { // çizgi öğesi: dolgu rengi
          const g = fk[k] ? String(fk[k].g || "") : "";
          return props.filter((p) => p.k === "c" && (p.r === "vf" || p.r === "vs") && g && layerIs(p, g)).map((p) => ({ p, a: "c", v }));
        }
        if (!X) return [];
        if (m[1] === "t") return [{ p: X, a: "x", v }];
        if (m[1] === "f") return [{ p: X, a: "font", v }];
        if (m[1] === "s") return inG(X, "sz").map((p) => ({ p, a: "n", v: scaled(k, v) }));
        return inG(X, "Yazı Rengi").map((p) => ({ p, a: "c", v }));
      }
      if (isTypo && k === "acc") return byName(["Vurgu Rengi"]).filter((p) => p.k === "c").map((p) => ({ p, a: "c", v }));
      if (isTypo && k === "barC") return props.filter((p) => p.k === "c" && (p.r === "vf" || p.r === "vs") && layerIs(p, "Çubuk")).map((p) => ({ p, a: "c", v }));
      if (cat === "text" && !isTypo) {
        const X = xs[0];
        if (k === "txt") return X ? [{ p: X, a: "x", v }] : [];
        if (k === "font") return xs.map((p) => ({ p, a: "font", v }));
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
      if (k === "font" && cat !== "text") return xs.map((p) => ({ p, a: "font", v }));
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
      if (user) (n ? okk : miss).push(k);
    }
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

  const api = { zipWrite, zipRead, crc32, okName, isMogrt, packDir, unpackTo, mapCx, decide, missCount, NAMES, ZipErr };
  root.FluxMgtLib = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
