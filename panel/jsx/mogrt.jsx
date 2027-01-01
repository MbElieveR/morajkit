/* FLUX — Premiere düzenlenebilir şablonları (MOGRT) modülü
 *
 * After Effects: FLUX öğesini (yazı / şekil / sayaç / ileride başka türler) GEÇİCİ bir kompozisyonda mevcut
 *   AE.* üreticileriyle kurar, Özelleştir'in okuduğu alanları (Kaynak Metin, Slider / Color / Checkbox
 *   Expression Control'ler, şekil dolgu / kontur renkleri) Temel Grafikler'e (Essential Graphics) ekler,
 *   .mogrt olarak dışa aktarır ve oluşturduğu tüm proje öğelerini siler.
 * Premiere Pro: önbellekteki .mogrt'yi oynatma imlecine ekler (sequence.importMGT), seçili şablon klibinin
 *   özelliklerini Özelleştir paneli için okur / yazar (trackItem.getMGTComponent()). After Effects açıksa
 *   BridgeTalk ile eksik şablonu ürettirebilir.
 * Önbellek: Folder.userData/FLUX/mogrt/v1/<tür>_<kimlik>_<G>x<Y>.mogrt + aynı adlı .json (özellik listesi).
 *   v5.6 mgtlib: ikinci kök <eklenti>/mgtlib/v1/ (kurulum paketiyle gelen HAZIR kütüphane, salt okunur). Premiere'de arama
 *   sırası kullanıcı önbelleği -> paketli kütüphane; eklerken Özelleştir değerleri (A.writes) MG.applyCx ile yazılır.
 *   Folder.userData işletim sisteminin kullanıcı veri klasörüdür (Windows: %APPDATA%, macOS: ~/Library/Application
 *   Support); ExtendScript'te uygulamadan bağımsızdır, AE ve Premiere aynı klasörü görür.
 * Panel: Moraj.mgt(op, A) -> "OK|..." / "ERR|kod|ayrıntı"; Premiere'de Moraj.cust('read2' / 'write2') buraya yönlenir.
 */
Moraj.ext("mogrt", function (AE, H) {
    var Fail = H.Fail, PR = H.PR, APP = H.app, clamp = H.clamp, isArr = H.isArr, inArr = H.inArr;
    var MG = { VER: "v1", TMP: "FLUX Premiere şablonu (geçici)", MAXV: 12 };

    // ------------------------------------------------------------------
    //  JSON (ExtendScript ES3'te JSON nesnesi yok): küçük, güvenli ayrıştırıcı + yazıcı (anahtar sırası korunur)
    // ------------------------------------------------------------------
    MG.q = function (s) {
        s = String(s);
        var out = "", i, c, n;
        for (i = 0; i < s.length; i++) {
            c = s.charAt(i); n = s.charCodeAt(i);
            if (c === "\\") { out += "\\\\"; }
            else if (c === '"') { out += '\\"'; }
            else if (c === "\n") { out += "\\n"; }
            else if (c === "\r") { out += "\\r"; }
            else if (c === "\t") { out += "\\t"; }
            else if (n < 32) { out += "\\u" + ("000" + n.toString(16)).slice(-4); }
            else { out += c; }
        }
        return '"' + out + '"';
    };
    MG.str = function (v) {
        var a = [], k, i;
        if (v === null || v === undefined) { return "null"; }
        if (typeof v === "boolean") { return v ? "true" : "false"; }
        if (typeof v === "number") { return isFinite(v) ? String(v) : "null"; }
        if (typeof v === "string") { return MG.q(v); }
        if (isArr(v)) { for (i = 0; i < v.length; i++) { a.push(MG.str(v[i])); } return "[" + a.join(",") + "]"; }
        if (typeof v === "object") {
            for (k in v) { if (v.hasOwnProperty(k) && v[k] !== undefined && typeof v[k] !== "function") { a.push(MG.q(k) + ":" + MG.str(v[k])); } }
            return "{" + a.join(",") + "}";
        }
        return "null";
    };
    MG.parse = function (src) {
        var s = String(src), i = 0;
        var bad = function () { throw new Error("JSON " + i); };
        var ws = function () { while (i < s.length && " \t\r\n".indexOf(s.charAt(i)) >= 0) { i++; } };
        var str = function () {
            var out = "", c;
            i++;
            while (i < s.length) {
                c = s.charAt(i++);
                if (c === '"') { return out; }
                if (c === "\\") {
                    c = s.charAt(i++);
                    if (c === "u") { out += String.fromCharCode(parseInt(s.substr(i, 4), 16)); i += 4; }
                    else if (c === "n") { out += "\n"; }
                    else if (c === "r") { out += "\r"; }
                    else if (c === "t") { out += "\t"; }
                    else if (c === "b") { out += "\b"; }
                    else if (c === "f") { out += "\f"; }
                    else { out += c; }
                } else { out += c; }
            }
            return bad();
        };
        var num = function () {
            var m = /^-?\d+(\.\d+)?([eE][+\-]?\d+)?/.exec(s.substr(i));
            if (!m) { bad(); }
            i += m[0].length;
            return Number(m[0]);
        };
        var val = function () {
            var c, a, o, k;
            ws(); c = s.charAt(i);
            if (c === "{") {
                o = {}; i++; ws();
                if (s.charAt(i) === "}") { i++; return o; }
                while (i < s.length) {
                    ws(); if (s.charAt(i) !== '"') { bad(); }
                    k = str(); ws();
                    if (s.charAt(i++) !== ":") { bad(); }
                    o[k] = val(); ws();
                    c = s.charAt(i++);
                    if (c === "}") { return o; }
                    if (c !== ",") { bad(); }
                }
                return bad();
            }
            if (c === "[") {
                a = []; i++; ws();
                if (s.charAt(i) === "]") { i++; return a; }
                while (i < s.length) {
                    a.push(val()); ws();
                    c = s.charAt(i++);
                    if (c === "]") { return a; }
                    if (c !== ",") { bad(); }
                }
                return bad();
            }
            if (c === '"') { return str(); }
            if (s.substr(i, 4) === "true") { i += 4; return true; }
            if (s.substr(i, 5) === "false") { i += 5; return false; }
            if (s.substr(i, 4) === "null") { i += 4; return null; }
            return num();
        };
        var v = val();
        ws();
        if (i < s.length) { bad(); }
        return v;
    };
    // Kaynak Metin (AE'de yapılmış şablonun yazı özelliği) Premiere'de JSON dizge olarak okunur: {"textEditValue": ...}
    MG.stJSON = function (raw) {
        if (typeof raw !== "string" || !/^\s*\{/.test(raw) || raw.indexOf("textEditValue") < 0) { return null; }
        try { var o = MG.parse(raw); return (o && typeof o === "object" && !isArr(o)) ? o : null; } catch (e) { return null; }
    };

    // ------------------------------------------------------------------
    //  Önbellek klasörü / anahtarlar / özellik listeleri
    // ------------------------------------------------------------------
    MG.base = function () {
        var b = null;
        try { b = Folder.userData; } catch (e) { b = null; }
        if (!b) { b = Folder.myDocuments; }
        return String(b.fsName).replace(/\\/g, "/");
    };
    MG.mkdirs = function (p) {
        var parts = String(p).split("/"), cur = "", i, f;
        for (i = 0; i < parts.length; i++) {
            cur = i ? cur + "/" + parts[i] : parts[i];
            if (!cur || /^[A-Za-z]:$/.test(cur) || /^\/+$/.test(cur)) { continue; }
            f = new Folder(cur);
            if (!f.exists) { try { f.create(); } catch (e) { } }
        }
        return new Folder(p);
    };
    MG.dir = function (make) {
        var p = MG.base() + "/FLUX/mogrt/" + MG.VER;
        return make ? MG.mkdirs(p) : new Folder(p);
    };
    // js/prmgt.js ile AYNI kural. v5.9 mgtpack2: boyuttan BAĞIMSIZ şablon anahtarı <tür>_<kimlik> (W / H verilmezse);
    //   eski boyutlu anahtar <tür>_<kimlik>_<G>x<Y> yalnız geriye uyumluluk (önbellekteki / paketteki eski şablonlar)
    MG.key = function (cat, id, W, Hh) {
        var k = String(cat) + "_" + String(id);
        if (Number(W) > 0 && Number(Hh) > 0) { k += "_" + Math.round(W) + "x" + Math.round(Hh); }
        return k.replace(/[^A-Za-z0-9_\-]/g, "_");
    };
    MG.path = function (key, ext) { return String(MG.dir(false).fsName).replace(/\\/g, "/") + "/" + key + (ext || ".mogrt"); };
    // ------------------------------------------------------------------
    //  v5.6 mgtlib: eklenti klasöründeki PAKETLİ kütüphane <eklenti>/mgtlib/<VER>/ (aynı ad düzeni, .mogrt + .json).
    //  Arama sırası: kullanıcı önbelleği (MG.dir) -> paketli kütüphane. Paketli klasör salt okunur olabilir: ASLA yazılmaz,
    //  silinmez, onarılmaz. Eklenti yolu: panel her çağrıda A.ext verir; yoksa bu dosyanın yolundan (<eklenti>/jsx/mogrt.jsx).
    // ------------------------------------------------------------------
    MG.EXT = "";
    try {
        var fn0 = String($.fileName || "");
        if (/mogrt\.jsx$/i.test(fn0)) { MG.EXT = String((new File(fn0)).parent.parent.fsName).replace(/\\/g, "/"); }
    } catch (eExt) { MG.EXT = ""; }
    MG.setExt = function (p) {
        p = String(p || "").replace(/\\/g, "/").replace(/\/+$/, "");
        if (p && p !== MG.EXT) { MG.EXT = p; MG.manCache = {}; MG.libIdx = null; }
    };
    MG.libBase = function () { return MG.EXT ? MG.EXT + "/mgtlib/" + MG.VER : ""; };
    MG.libDir = function () { var b = MG.libBase(); return b ? new Folder(b) : null; };
    // v5.8 mgtpack: paketli kütüphane kategori klasörlü olabilir (<kök>/manifest.json: anahtar -> dosya yolu); düz ad düzeni de geçerli
    MG.libIdx = null;
    MG.libIdxB = "";
    MG.libIndex = function () {
        var b = MG.libBase(), idx = {}, cands, i, j, m, base, it, k;
        if (!b) { return null; }
        if (MG.libIdx && MG.libIdxB === b) { return MG.libIdx; }
        cands = [b + "/manifest.json", b + "/FLUX MOGRT/manifest.json"];
        for (i = 0; i < cands.length; i++) {
            m = MG.manRead(cands[i]);
            if (!m || m.flux !== "mgtpack" || !isArr(m.items)) { continue; }
            base = cands[i].replace(/\/manifest\.json$/, "");
            for (j = 0; j < m.items.length; j++) {
                it = m.items[j] || {}; k = String(it.key || "");
                if (!/^[A-Za-z0-9_\-]+$/.test(k) || !it.file || /\.\./.test(String(it.file)) || /\.\./.test(String(it.meta || ""))) { continue; }
                idx[k] = { f: base + "/" + String(it.file), j: it.meta ? base + "/" + String(it.meta) : "" };
            }
            break;
        }
        MG.libIdx = idx; MG.libIdxB = b;
        return idx;
    };
    MG.libPath = function (key, ext) {
        var b = MG.libBase(), I, e;
        if (!b) { return ""; }
        // v5.12: sabit altyazı şablonları panelle gelir (tools/build_subs_tpl.py)
        if (/^text_caption/.test(String(key))) { return MG.EXT + "/assets/subs/" + key + (ext || ".mogrt"); }
        I = MG.libIndex(); e = I ? I[key] : null;
        if (e) { if ((ext || ".mogrt") === ".mogrt") { return e.f; } if (ext === ".json" && e.j) { return e.j; } }
        return b + "/" + key + (ext || ".mogrt");
    };
    // Yerleştirilecek dosya: geçerli kullanıcı dosyası -> geçerli paketli dosya -> (ikisi de yoksa) kullanıcı yolu
    // v5.9.6 mgtfont: .json font yaması düzeyi (fe; 2 = font bayrakları + sıra + büyük harf kapalı); okunamazsa -1
    MG.feOf = function (path) { var m = path ? MG.manRead(path) : null; return m ? (Number(m.fe) || 0) : -1; };
    // v5.18: paketli kopya kullanıcı önbelleğindekinden yeniyse (fe: 3 = 4K tuval, sürgü sınırları, otomatik sığdırma) o kullanılır
    MG.newer = function (key) { var l = MG.feOf(MG.libPath(key, ".json")); return l >= 2 && l > MG.feOf(MG.path(key, ".json")); };
    MG.find = function (key) {
        var u = MG.path(key), su = MG.stat(u), lp, sl;
        if (MG.valid(su)) {
            // v5.9.6 mgtfont: önbellek kopyası yamanmamış (fe < 2: font seçici yok, ters sıra) ve paketli kütüphanedeki kopya
            //   yamalıysa kütüphane seçilir (panel önbelleği yamayabildiyse fe = 2 olur ve önbellek kullanılır)
            lp = MG.libPath(key);
            if (lp && MG.newer(key)) {
                sl = MG.stat(lp);
                if (MG.valid(sl)) { return { path: lp, st: sl, lib: true, ust: su, fe: true }; }
            }
            return { path: u, st: su, lib: false };
        }
        lp = MG.libPath(key);
        if (lp) { sl = MG.stat(lp); if (MG.valid(sl)) { return { path: lp, st: sl, lib: true, ust: su }; } }
        return { path: u, st: su, lib: false };
    };
    MG.readText = function (path) {
        var f = new File(path), s = null;
        if (!f.exists) { return null; }
        try { f.encoding = "UTF-8"; if (f.open("r")) { s = f.read(); f.close(); } } catch (e) { try { f.close(); } catch (e2) { } s = null; }
        return s;
    };
    MG.writeText = function (path, s) {
        var f = new File(path);
        try { f.encoding = "UTF-8"; if (!f.open("w")) { return false; } f.write(s); f.close(); return true; } catch (e) { try { f.close(); } catch (e2) { } return false; }
    };
    // ------------------------------------------------------------------
    //  v5.4 .mogrt dosya denetimi. ExtendScript'te new File(yol) var olan bir KLASÖRÜ gösteriyorsa Folder döner
    //  (exists = true). v5.3 AE'de exportAsMotionGraphicsTemplate'e dosya yolu veriyordu; belgeye göre ikinci
    //  bağımsız değişken KLASÖRDÜR ve dosya adı motionGraphicsTemplateName'den gelir -> "<anahtar>.mogrt" adında bir
    //  klasör oluşuyor, Premiere'de importMGT(klasör) null dönüyordu (MGT_IMPORT). Bu yardımcılar geçerliliği denetler,
    //  eski klasörleri onarır.
    // ------------------------------------------------------------------
    MG.isDir = function (o) { return !!o && typeof o.getFiles === "function"; };
    MG.stat = function (path) {
        var f = new File(path), st = { path: String(path), ex: false, dir: false, size: 0, zip: false, def: false, kind: "" }, head = "", tail = "";
        try { st.ex = !!f.exists; } catch (e) { st.ex = false; }
        if (!st.ex) { return st; }
        if (MG.isDir(f)) { st.dir = true; return st; }
        try { st.size = Number(f.length) || 0; } catch (eL) { st.size = 0; }
        if (st.size <= 0) { return st; }
        try {
            f.encoding = "BINARY";
            if (f.open("r")) {
                head = String(f.read(4) || "");
                // ZIP merkez dizini (dosya adları) sondadır: son ~64 KB okunur
                try { f.seek(st.size > 66000 ? st.size - 66000 : 0, 0); } catch (eS) { }
                tail = String(f.read(66000) || "");
                f.close();
            }
        } catch (eR) { try { f.close(); } catch (eC) { } }
        st.zip = head.length >= 4 && head.charCodeAt(0) === 0x50 && head.charCodeAt(1) === 0x4B && head.charCodeAt(2) === 3 && head.charCodeAt(3) === 4;
        st.def = tail.indexOf("definition.json") >= 0;
        st.kind = tail.indexOf("project.aegraphic") >= 0 ? "ae" : (tail.indexOf(".prgraphic") >= 0 ? "pr" : "");
        return st;
    };
    MG.valid = function (st) { return !!(st && st.ex && !st.dir && st.size > 0 && st.zip && st.def); };
    MG.yn = function (b) { return b ? "evet" : "hayır"; };
    MG.desc = function (st) {
        if (!st.ex) { return "dosya yok (" + st.path + ")"; }
        if (st.dir) { return "dosya değil KLASÖR (" + st.path + ")"; }
        return "dosya " + st.size + " B, zip " + MG.yn(st.zip) + ", definition.json " + MG.yn(st.def) + (st.kind ? ", yapan " + (st.kind === "ae" ? "After Effects" : "Premiere") : "");
    };
    MG.dname = function (o) { var n = String(o.name); try { n = decodeURI(n); } catch (e) { } return n; };
    // Bozuk / geçersiz önbellek girdisi silinir (panel yeniden üretir)
    MG.drop = function (key) {
        var exts = [".mogrt", ".json"], i, f;
        for (i = 0; i < exts.length; i++) { try { f = new File(MG.path(key, exts[i])); if (f.exists && !MG.isDir(f)) { f.remove(); } } catch (e) { } }
        delete MG.manCache[key];
    };
    // Klasörün içindeki dosyalar (bir düzey) ve kendisi silinir
    MG.rmdir = function (F) {
        var fs2 = [], i;
        if (!F || !F.exists) { return true; }
        try { fs2 = F.getFiles() || []; } catch (e) { fs2 = []; }
        for (i = 0; i < fs2.length; i++) { try { if (MG.isDir(fs2[i])) { MG.rmdir(fs2[i]); } else { fs2[i].remove(); } } catch (eR) { } }
        try { F.remove(); } catch (eF) { }
        return !F.exists;
    };
    // v5.3 önbelleği: "<anahtar>.mogrt" KLASÖRÜ -> içindeki geçerli .mogrt dosyası "<anahtar>.mogrt" olarak taşınır
    MG.fixLegacy = function (key) {
        var path = MG.path(key), o = new File(path), fs2 = [], i, src = null, tmp = MG.path(key, ".mogrt.tmp"), T;
        if (!o.exists || !MG.isDir(o)) { return false; }
        try { fs2 = o.getFiles() || []; } catch (e) { fs2 = []; }
        for (i = 0; i < fs2.length && !src; i++) {
            if (!MG.isDir(fs2[i]) && /\.mogrt$/i.test(MG.dname(fs2[i])) && MG.valid(MG.stat(fs2[i].fsName))) { src = fs2[i]; }
        }
        if (src) {
            try { T = new File(tmp); if (T.exists) { T.remove(); } } catch (eT) { }
            try { if (!src.copy(tmp)) { src = null; } } catch (eC) { src = null; }
        }
        MG.rmdir(o);
        if (!src) { return false; }
        T = new File(tmp);
        if ((new File(path)).exists) { try { T.remove(); } catch (eX) { } return false; }
        try { T.rename(key + ".mogrt"); } catch (eN) { }
        return MG.valid(MG.stat(path));
    };
    // Dosya sistemi için güvenli şablon adı (AE dosya adını Temel Grafikler adından türetir)
    MG.fname = function (s) { return String(s).replace(/[\\\/:\*\?"<>\|\u0000-\u001f]/g, "-").replace(/^\s+|\s+$/g, "").substring(0, 80) || "FLUX"; };
    // Büyük sayıyı bilimsel gösterim olmadan tam sayı dizgesine çevirir (ExtendScript 1e15 üstünü "1e+15" yazar)
    MG.digits = function (n) {
        n = Math.round(Number(n));
        if (!isFinite(n) || n <= 0) { return "0"; }
        var s = "", q;
        while (n > 0) { q = Math.floor(n / 10); s = String(Math.round(n - q * 10) % 10) + s; n = q; }
        return s;
    };
    MG.manCache = {};
    MG.manRead = function (path) {
        var s = path ? MG.readText(path) : null, o = null;
        if (s) { try { o = MG.parse(s); } catch (e) { o = null; } }
        return (o && typeof o === "object" && !isArr(o)) ? o : null;
    };
    // Özellik listesi: kullanıcı önbelleği, yoksa paketli kütüphane (v5.6)
    MG.man = function (key) {
        if (MG.manCache[key]) { return MG.manCache[key]; }
        var o = MG.newer(key) ? null : MG.manRead(MG.path(key, ".json"));
        if (!o) { o = MG.manRead(MG.libPath(key, ".json")); }
        if (o) { MG.manCache[key] = o; }
        return o;
    };
    // v5.15: klibin şablonu. Bileşen adı Premiere sürümüne / diline göre şablon adı olmayabilir: klip adı, proje öğesi adı (dosya adı),
    //   en son özellik adları denenir (altyazı şablonları kendi kutu sürgülerinden tanınır)
    MG.propSig = function (mc) {
        var a = [], i, n = 0;
        try { n = mc.properties.numItems; } catch (e) { n = 0; }
        for (i = 0; i < n; i++) { try { a.push(String(mc.properties[i].displayName)); } catch (eP) { a.push("?"); } }
        return "|" + a.join("|") + "|";
    };
    MG.manOfClip = function (mc, ti) {
        var N = [], i, nm, M;
        try { N.push(mc.displayName); } catch (e1) { }
        try { N.push(ti.name); } catch (e2) { }
        try { N.push(ti.projectItem.name); } catch (e3) { }
        for (i = 0; i < N.length; i++) {
            nm = String(N[i] || "").replace(/\.(mogrt|aegraphic)$/i, ""); if (!nm) { continue; }
            M = MG.manByTpl(nm); if (M) { return M; }
            if (/^text_caption/.test(nm)) { M = MG.man(nm); if (M) { return M; } }
        }
        return MG.propSig(mc).indexOf("|Kutu: Opaklığı|") >= 0 ? MG.man("text_caption_box") : null;
    };
    // Premiere: şablon adından (Temel Grafikler bileşeninin görünen adı) özellik listesi (iki kök)
    MG.manByTpl = function (tpl) {
        var roots = [MG.dir(false), MG.libDir()], fs, i, j, k, m, d;
        tpl = String(tpl || "");
        for (k in MG.manCache) { if (MG.manCache.hasOwnProperty(k) && MG.manCache[k].tpl === tpl) { return MG.manCache[k]; } }
        for (j = 0; j < roots.length; j++) {
            d = roots[j];
            if (!d || !d.exists) { continue; }
            try { fs = d.getFiles("*.json") || []; } catch (e) { fs = []; }
            for (i = 0; i < fs.length; i++) {
                k = MG.dname(fs[i]).replace(/\.json$/i, "");
                if (MG.manCache[k]) { continue; }
                m = MG.man(k);
                if (m && m.tpl === tpl) { return m; }
            }
        }
        var I = MG.libIndex();
        if (I) { for (k in I) { if (I.hasOwnProperty(k) && !MG.manCache[k]) { m = MG.man(k); if (m && m.tpl === tpl) { return m; } } } }
        return null;
    };
    // Paketli kütüphanenin anahtarları (salt okunur: onarım / silme yok)
    MG.libKeys = function () {
        var d = MG.libDir(), out = [], fs, i, nm, len;
        if (!d || !d.exists) { return out; }
        try { fs = d.getFiles("*.mogrt") || []; } catch (e) { fs = []; }
        for (i = 0; i < fs.length; i++) {
            if (MG.isDir(fs[i])) { continue; }
            nm = MG.dname(fs[i]).replace(/\.mogrt$/i, "");
            try { len = Number(fs[i].length) || 0; } catch (eL) { len = 0; }
            if (len > 0 && /^[A-Za-z0-9_\-]+$/.test(nm)) { out.push(nm); }
        }
        var I = MG.libIndex(), k;
        if (I) { for (k in I) { if (I.hasOwnProperty(k) && !inArr(out, k)) { try { if ((new File(I[k].f)).exists) { out.push(k); } } catch (eI) { } } } }
        return out;
    };
    MG.list = function () {
        var d = MG.dir(false), keys = [], bad = [], fixed = [], fs, i, bt = false, api = false, nm, len;
        if (d.exists) {
            try { fs = d.getFiles("*.mogrt") || []; } catch (e) { fs = []; }
            for (i = 0; i < fs.length; i++) {
                nm = MG.dname(fs[i]).replace(/\.mogrt$/i, "");
                if (MG.isDir(fs[i])) { if (MG.fixLegacy(nm)) { keys.push(nm); fixed.push(nm); } else { bad.push(nm); } continue; }
                try { len = Number(fs[i].length) || 0; } catch (eL) { len = 0; }
                if (len > 0) { keys.push(nm); } else { bad.push(nm); }
            }
        }
        var ukeys = keys.slice(0), lkeys = MG.libKeys(), seen = {}, all = [];
        for (i = 0; i < ukeys.length; i++) { seen[ukeys[i]] = 1; all.push(ukeys[i]); }
        for (i = 0; i < lkeys.length; i++) { if (!seen[lkeys[i]]) { seen[lkeys[i]] = 1; all.push(lkeys[i]); } }
        keys = all;
        var locIds = [], q;
        try { if (AE.LOC_POINT) { for (q in AE.LOC_POINT) { if (AE.LOC_POINT.hasOwnProperty(q)) { locIds.push(q); } } } } catch (eLP) { locIds = []; }
        // v5.7 mgtbatch: kendi düzeneğiyle kurulan konum öğeleri (yol / alan / zemin / yola yazı)
        if (locIds.length && typeof AE.loc === "function") { for (q in MG.LOC_RIG) { if (MG.LOC_RIG.hasOwnProperty(q) && !inArr(locIds, q)) { locIds.push(q); } } }
        var bsup = false;
        if (APP === "premierepro") {
            try { bt = typeof BridgeTalk !== "undefined" && !!BridgeTalk.isRunning && !!BridgeTalk.isRunning("aftereffects"); } catch (eB) { bt = false; }
            try { var sq = app.project.activeSequence; api = !!(sq && typeof sq.importMGT === "function"); } catch (eA) { api = false; }
        } else if (APP === "aftereffects") {
            try { api = parseFloat(app.version) >= 15; } catch (eV) { api = false; }
            try { bsup = typeof app.newProject === "function" && typeof app.open === "function"; } catch (eBs) { bsup = false; }
        }
        var pv = "";
        try { pv = String(app.version); } catch (eV2) { pv = ""; }
        var lb = MG.libDir();
        return { dir: String(d.fsName).replace(/\\/g, "/"), ver: MG.VER, app: APP, appVer: pv, keys: keys, ukeys: ukeys, lkeys: lkeys,
            lib: lb && lb.exists ? MG.libBase() : "", ext: MG.EXT, loc: locIds, bad: bad, fixed: fixed, bt: bt, api: api, bsup: bsup,
            host: H.version, free: true, chunk: true, one: true, sdir: APP === "aftereffects" ? MG.pdir() : "" };
    };

    // ------------------------------------------------------------------
    //  AFTER EFFECTS: üretim
    // ------------------------------------------------------------------
    MG.copy = function (P) { var Q = {}, k; for (k in P) { if (P.hasOwnProperty(k)) { Q[k] = P[k]; } } return Q; };
    // v5.7 mgtbatch: hedef isteyen konum öğeleri için şablon içi düzenek. pts: [x oranı, y oranı, z (px)] 3B null'lar,
    //   cam: kamera katmanı (varsayılan görüşle aynı: "kameralı düz sürüm"), path: çizilmiş yol (shape katmanı, gizlenir)
    MG.RIG_ROAD = [[0.16, 0.66, 0], [0.42, 0.5, 0], [0.62, 0.56, 0], [0.86, 0.36, 0]];
    MG.RIG_AREA = [[0.3, 0.33, 0], [0.7, 0.3, 0], [0.74, 0.68, 0], [0.27, 0.7, 0]];
    MG.LOC_RIG = {
        road_glow: { pts: MG.RIG_ROAD }, road_nav: { pts: MG.RIG_ROAD }, road_highway: { pts: MG.RIG_ROAD }, road_traffic: { pts: MG.RIG_ROAD },
        saber: { pts: MG.RIG_ROAD }, flow: { pts: MG.RIG_ROAD },
        plot: { pts: MG.RIG_AREA }, fill: { pts: MG.RIG_AREA }, dashed: { pts: MG.RIG_AREA }, circle: { pts: [[0.5, 0.5, 0], [0.66, 0.5, 0]] },
        ground_text: { ground: [0.5, 0.74, 400], cam: true },
        road_text: { path: [[0.12, 0.7], [0.5, 0.52], [0.88, 0.66]] }
    };
    MG.rig = function (comp, Q, R, warns) {
        var W = comp.width, Hh = comp.height, list = [], i, L, S = null, V = [];
        if (R.cam) {
            try { var C = comp.layers.addCamera("Kamera", [W / 2, Hh / 2]); try { C.name = "Kamera"; } catch (eN) { } } catch (eC) { warns.push("MGT_NOCAM"); }
        }
        if (R.path) {
            S = comp.layers.addShape();
            S.name = "Yol Çizimi";
            try { AE.tf(S, "ADBE Anchor Point").setValue([0, 0]); AE.tf(S, "ADBE Position").setValue([0, 0]); } catch (eT) { }
            for (i = 0; i < R.path.length; i++) { V.push([R.path[i][0] * W, R.path[i][1] * Hh]); }
            AE.sPath(S, AE.grp(S, "Yol"), V, null, null, false);
            list.push(S);
        }
        // Zemin: kameraya göre yere yatık "FLUX Zemin" null'ı (AE.groundText bunu hedef alır; takip gerekmez)
        if (R.ground) {
            L = comp.layers.addNull();
            L.name = "FLUX Zemin";
            L.threeDLayer = true;
            try { L.comment = "FLUX#zemin"; } catch (eZc) { }
            AE.tf(L, "ADBE Position").setValue([R.ground[0] * W, R.ground[1] * Hh, R.ground[2] || 0]);
            try { AE.tf(L, "ADBE Rotate X").setValue(90); } catch (eZr) { }
            list.push(L);
        }
        for (i = 0; R.pts && i < R.pts.length; i++) {
            L = comp.layers.addNull();
            L.name = "Nokta " + (i + 1);
            L.threeDLayer = true;
            AE.tf(L, "ADBE Position").setValue([R.pts[i][0] * W, R.pts[i][1] * Hh, R.pts[i][2] || 0]);
            list.push(L);
        }
        AE.loc(comp, list, Q, warns);
        // Yol çizimi yalnız kılavuz: görünmez (ifadeler okumaya devam eder)
        if (S) { try { S.enabled = false; } catch (eE) { } }
        warns.push("MGT_RIG");
    };
    // Öğeyi geçici kompozisyonda kurar (paket = katman: her şey bu kompta; sayaç kendi prekompunu yapar)
    MG.make = function (comp, cat, P, warns) {
        var Q = MG.copy(P);
        Q.pack = "layer"; Q.create = true;
        if (cat === "text" && Q.typo) {
            if (!AE.MOD.typo) { throw new Fail("NO_MOD", "typo"); }
            AE.MOD.typo(comp, Q, warns, []);
            return;
        }
        if (cat === "text") {
            var L = AE.newTitle(comp, Q);
            AE.textPreset(comp, L, Q.id, Q);
            if (Q.boxed) { AE.textBack(comp, L, Q); }
            return;
        }
        if (cat === "shape") { AE.shape(comp, Q, warns); return; }
        // v5.6 mgtlib: konum işaretleri — kendi hedefini (otomatik null) kuran nokta öğeleri (pin, callout, 3B etiket...)
        // v5.7 mgtbatch: yol / alan / zemin / yola yazı öğeleri şablonda kendi hedefleriyle kurulur (MG.LOC_RIG: 3B null'lar,
        // gerekirse kamera ya da çizilmiş yol); null konumları Temel Grafikler'de "Nokta N" olarak düzenlenebilir.
        if (cat === "loc") {
            if (!AE.LOC_POINT || typeof AE.loc !== "function") { throw new Fail("MGT_CAT", "loc:" + Q.id); }
            if (AE.LOC_POINT[Q.id]) { AE.loc(comp, [], Q, warns); return; }
            if (!MG.LOC_RIG[Q.id]) { throw new Fail("MGT_CAT", "loc:" + Q.id); }
            MG.rig(comp, Q, MG.LOC_RIG[Q.id], warns);
            return;
        }
        if (cat === "counter") { Q.tlen = MG.CTLEN; }
        if (cat !== "mogrt" && AE.MOD[cat]) { AE.MOD[cat](comp, Q, warns, []); return; }
        if (inArr(AE.MODS, cat)) { throw new Fail("NO_MOD", cat); }
        throw new Fail("MGT_CAT", cat);
    };
    // ------------------------------------------------------------------
    //  v6.15: SAYAÇ şablonlarına yalnız Premiere için ek denetimler (After Effects'te eklenen sayaca dokunmaz):
    //   "Sayı Yazı Tipi" (kılavuz yazı: sayının fontu buradan okunur; sayının kendi Kaynak Metin'i ifadeyle sürüldüğü için
    //   doğrudan açılamıyor), "Sayı Boyutu" (%), "Sayı Harf Aralığı". Genel Konum / Ölçek / Döndürme / Opaklık: ana null.
    // ------------------------------------------------------------------
    MG.CTLEN = 10;
    MG.CTFONT = "Sayı Yazı Tipi";
    MG.CTORD = ["Başlangıç", "Bitiş", "Süre", "Ondalık", "Biçim", "Ön Ek", "Son Ek", "Binlik Ayracı", "Birim", "Etiket", "Başlık", "Alt Yazı", "Sayı Yazı Tipi", "Sayı Boyutu", "Sayı Harf Aralığı",
        "Renk 1", "Yazı Rengi", "Zemin Rengi", "Kutu Rengi"];
    MG.counterExtras = function (tpl, id) {
        var i, X, N = null, K = null, p = null, td = null, G = null, ex, c, ai, k = "thisComp.layer(\"Kontrol\").effect(\"Sayı Boyutu\")(1) / 100", byFs = /^ms_/.test(id) || id === "ct_progress";
        for (i = 1; i <= tpl.numLayers; i++) {
            X = tpl.layer(i);
            if (X.nullLayer && String(X.name) === "Kontrol") { K = X; }
            if (X instanceof TextLayer) {
                try { if (X.guideLayer) { AE.tf(X, "ADBE Opacity").setValue(0); } } catch (eG) { }
                if (/^(Sayı|Süre Metni)$/.test(String(X.name))) { N = X; }
            }
        }
        if (!N || !K) { return false; }
        p = AE.CU.src(N); td = p.value;
        AE.slider(K, "Sayı Boyutu", 100);
        AE.slider(K, "Sayı Harf Aralığı", 0);
        // Font taşıyıcı: içeriği görünmez, yalnız yazı tipi okunur
        G = AE.newText(tpl, "1234567890", 40, [1, 1, 1], MG.CTFONT, "body", 700);
        try { c = AE.CU.src(G).value; c.font = td.font; AE.CU.src(G).setValue(c); } catch (eF) { }
        try { G.guideLayer = true; } catch (eL) { }
        AE.tf(G, "ADBE Opacity").setValue(0);
        AE.tf(G, "ADBE Position").setValue([40, 40]);
        // Sayının ifadesi: son satır değeri verir; metin aynı, yazı tipi kılavuzdan (eski ifade motorunda sade metin)
        ex = String(p.expression).replace(/\s+$/, ""); i = ex.lastIndexOf("\n") + 1;
        p.expression = ex.substring(0, i) + "var _o = \"\" + (" + ex.substring(i).replace(/;$/, "") + "), _r = _o;\n" +
            "try { _r = text.sourceText.style.setFont(thisComp.layer(" + AE.q(MG.CTFONT) + ").text.sourceText.style.font)" +
            (byFs ? ".setFontSize(Math.max(1, text.sourceText.style.fontSize * " + k + "))" : "") + ".setText(_o); } catch (err) { _r = _o; }\n_r";
        if (!byFs) {
            c = AE.tf(N, "ADBE Scale");
            ex = c.expressionEnabled ? String(c.expression || "") : "";
            c.expression = /\[s, s\]\s*$/.test(ex) ? ex.replace(/\[s, s\]\s*$/, "s *= " + k + ";\n[s, s]") : "value * " + k;
        }
        ai = AE.newAnim(N, "FLUX Ayar", [["ADBE Text Tracking Amount", 0]]);
        AE.aprop(N, ai, "ADBE Text Tracking Amount").expression = "thisComp.layer(\"Kontrol\").effect(\"Sayı Harf Aralığı\")(1)";
        return true;
    };
    // Premiere Özellikler paneli sırası: değerler, metinler, yazı tipi / boyut, renkler, diğerleri, en sonda Yerleşim
    MG.ctOrder = function (out) {
        var a = [], b = [], c = [], i, j;
        for (j = 0; j < MG.CTORD.length; j++) { for (i = 0; i < out.length; i++) { if (out[i].n === MG.CTORD[j]) { a.push(out[i]); } } }
        for (i = 0; i < out.length; i++) { if (inArr(a, out[i])) { continue; } if (out[i].g === "Yerleşim") { c.push(out[i]); } else { b.push(out[i]); } }
        return a.concat(b, c);
    };
    // Şablon kompozisyonu: tek katman bir prekompsa (sayaç, paketli öğe) onun kaynağı, değilse geçici komp
    MG.tplOf = function (comp) {
        var L = comp.numLayers === 1 ? comp.layer(1) : null, s = null;
        try { s = L ? L.source : null; } catch (e) { s = null; }
        return (s && s instanceof CompItem) ? s : comp;
    };
    MG.PARTS = { text: "Yazı", cursor: "İmleç", box: "Kutu" };
    MG.sname = function (nm, item) {
        var s = String(nm || "");
        if (item && s.indexOf(item) === 0 && s.length > item.length) { s = s.substring(item.length); }
        return s.replace(/^(FLUX|Moraj)\s*((Şekil|Sayaç|Yazı|Element|Efekt|Bant)\s*)?(·\s*)?/, "").replace(/^\s+|\s+$/g, "") || s;
    };
    MG.can = function (p, tpl) {
        try { if (p.canAddToMotionGraphicsTemplate && !p.canAddToMotionGraphicsTemplate(tpl)) { return false; } } catch (e) { }
        return true;
    };
    // Temel Grafikler: özellik listesi kurulur, adlar Türkçe ve benzersiz
    MG.ess = function (tpl, cat, item, warns) {
        var out = [], used = {}, pre = {}, n = 0, i, j;
        try { n = Number(tpl.motionGraphicsTemplateControllerCount) || 0; } catch (e0) { n = 0; }
        for (i = 1; i <= n; i++) {
            try { var nm0 = String(tpl.getMotionGraphicsTemplateControllerName(i)); pre[nm0] = 1; used[nm0] = 1; } catch (e1) { }
        }
        var entry = function (nm) { for (var q = 0; q < out.length; q++) { if (out[q].n === nm) { return out[q]; } } return null; };
        // Önceden eklenmiş (sayaç modülü) özelliğin türü listeye yazılır; yeni özellik eklenir
        var add = function (p, nm, k, g, r, ex) {
            if (!p) { return false; }
            if (pre[nm]) {
                if (!entry(nm)) { var e0 = { n: nm, k: k, g: g, r: r, p: curPart, ln: curLn }; MG.exOf(e0, ex); out.push(e0); }
                return false;
            }
            if (used[nm] || !MG.can(p, tpl)) { return false; }
            var ok = false;
            try {
                if (typeof p.addToMotionGraphicsTemplateAs === "function") { ok = p.addToMotionGraphicsTemplateAs(tpl, nm) !== false; }
                else if (typeof p.addToMotionGraphicsTemplate === "function") { ok = p.addToMotionGraphicsTemplate(tpl) !== false; warns.push("MGT_OLDNAMES"); }
            } catch (eA) { ok = false; }
            if (!ok) { return false; }
            used[nm] = 1;
            var e = { n: nm, k: k, g: g, r: r, p: curPart, ln: curLn }; // v5.6: ln = katman adı (Premiere eşlemesi, js/mgtlib.js)
            MG.exOf(e, ex);
            out.push(e);
            return true;
        };
        var uniq = function (nm, layerShort) {
            if (!used[nm] || pre[nm]) { return nm; }
            var b = (layerShort ? layerShort + " · " : "") + nm, k = 2, c = b;
            while (used[c] && k < 40) { c = b + " " + (k++); }
            return c;
        };
        var texts = 0, vec = 0, X, nmT, mine = {}, curPart = "", curLn = "";
        // v5.9.4 mgtq: ana null (MG.master) varsa yazı başına / grup Konum-Bağlantı Noktası yerine TEK "Yerleşim" grubu
        var MS = cat === "text" || cat === "counter" ? MG.masterOf(tpl) : null, typo = false;
        if (MS && cat === "text") { for (i = 1; i <= tpl.numLayers; i++) { try { if (tpl.layer(i).nullLayer && /^(Kontrol|(FLUX|Moraj) Yazı)/.test(String(tpl.layer(i).name)) && AE.fx(tpl.layer(i)).property("Vurgu Rengi")) { typo = true; } } catch (eTy) { } } }
        // v5.8 mgtpack: bant yazısının rengi (görünen kayan yazı) Kontrol'deki "Yazı Rengi" ile (efekt döngüsünden ÖNCE kurulur)
        if (cat === "band") { MG.bandExtras(tpl); }
        for (i = 1; i <= tpl.numLayers; i++) {
            X = tpl.layer(i);
            try { curLn = String(X.name); } catch (eLn) { curLn = ""; }
            var guide = false;
            try { guide = !!X.guideLayer; } catch (eg) { guide = false; }
            // Parça (Özelleştir'in etiket bağlamı) ve grup adı: ana şekil / yazı / kutu / imleç / sayaç
            try { curPart = (cat === "counter" || guide || String(X.name) === "Kontrol") ? "counter" : (X instanceof TextLayer ? "text" : AE.CU.part(X)); } catch (ePt) { curPart = "main"; }
            var ls = curPart === "main" || curPart === "counter" ? "" : (MG.PARTS[curPart] || MG.sname(X.name, item));
            var gL = curPart === "counter" ? "Sayaç" : (curPart === "main" ? "Şekil" : (ls || "Ayarlar"));
            var isNull = false;
            try { isNull = !!X.nullLayer; } catch (eNl) { isNull = false; }
            if (cat === "band" && isNull) { ls = ""; gL = "Bant"; }
            // v5.8 mgtpack: tipografi setinin Kontrol null'ı = grup: Premiere'de grup Konum / Bağlantı Noktası
            if (MS && X === MS) { MG.masterEss(X, add, uniq); continue; }
            if (cat === "text" && isNull && !MS && /^(FLUX|Moraj) Yazı/.test(curLn)) { MG.xform(tpl, X, "", ls || "Grup", add, uniq, mine); }
            if (X instanceof TextLayer) {
                var sp = null, exprOn = false;
                try { sp = AE.CU.src(X); exprOn = !!(sp.expressionEnabled && sp.expression); } catch (eS) { sp = null; }
                if (sp && !exprOn) {
                    // Yazı öğesinde "Yazı", "Yazı 2"...; sayaç / şekilde katmanın kendi adı (sayaç modülünün EGP adlarıyla aynı)
                    if (cat === "text" || /^(FLUX|Moraj)/.test(String(X.name))) { texts++; nmT = texts > 1 ? "Yazı " + texts : "Yazı"; }
                    else { nmT = String(X.name); }
                    var grp = guide ? "Sayaç" : nmT, tdv = null;
                    try { tdv = sp.value; } catch (eTd) { tdv = null; }
                    add(sp, uniq(nmT, ""), "st", grp, nmT === MG.CTFONT ? "nf" : (guide ? "g" : "x"), tdv ? { font: String(tdv.font || ""), fs: Number(tdv.fontSize) || 0 } : null);
                    if (!guide && cat !== "counter" && cat !== "band") { MG.textExtras(tpl, X, nmT, grp, add, uniq, mine, cat, MS ? { typo: typo } : null); }
                }
            }
            // İfade kontrolleri (Kontrol null'ı ve öğe katmanları)
            var E = null;
            try { E = X.property("ADBE Effect Parade"); } catch (eE) { E = null; }
            for (j = 1; E && j <= E.numProperties; j++) {
                var fx = E.property(j), mn = fx.matchName, q = null, k = "";
                if (mn === "ADBE Color Control") { k = "c"; } else if (mn === "ADBE Slider Control") { k = "n"; } else if (mn === "ADBE Checkbox Control") { k = "b"; } else { continue; }
                try { q = fx.property(1); } catch (eQ) { q = null; }
                if (!q || !AE.CU.free(q)) { continue; }
                var fn = String(fx.name), g2 = (X instanceof TextLayer && !guide) ? nmT : gL;
                if (mine[i + ":" + fn]) { continue; } // yazı rengi / boyutu: yukarıda eklendi
                add(q, uniq(ls && curPart !== "text" ? ls + " · " + fn : fn, ls), k, g2, fn, k === "n" && /Boyut/.test(fn) ? { min: 10, max: 400 } : (cat === "counter" && fn === "Ondalık" ? { min: 0, max: 6 } : (fn === "Sayı Harf Aralığı" ? { min: -300, max: 1000 } : null)));
            }
            if (X instanceof ShapeLayer && vec < MG.MAXV) { vec += MG.vecEss(X, ls, gL, add, uniq, MG.MAXV - vec); }
            // v5.7 mgtbatch: konum düzeneğinin noktaları (MG.rig) — Premiere'de yol / alan geometrisi değiştirilebilir
            if (cat === "loc" && /^Nokta \d+$/.test(curLn)) {
                var pp = null;
                try { pp = AE.tf(X, "ADBE Position"); } catch (eP) { pp = null; }
                if (pp && AE.CU.free(pp)) { add(pp, uniq(curLn, ""), "p", "Noktalar", "pt"); }
            }
        }
        if (cat === "counter") { return MG.ctOrder(out); }
        return MS ? MG.essOrder(out) : out;
    };
    // v5.9.4 mgtq: mantıksal sıra (Premiere Özellikler paneli definition.json sırasını gösterir; js/mgtlib.js patchDef bu
    //   sırayı yazar): önce yazı grupları (üstteki satır önce), sonra diğer denetimler (vurgu, kutu), en sonda "Yerleşim"
    MG.essOrder = function (out) {
        var a = [], b = [], c = [], i, g;
        for (i = 0; i < out.length; i++) {
            g = String(out[i].g || "");
            if (g === "Yerleşim") { c.push(out[i]); } else if (/^Yazı( \d+)?$/.test(g)) { a.push(out[i]); } else { b.push(out[i]); }
        }
        return a.concat(b, c);
    };
    // Ana null'ın denetimleri (grup "Yerleşim"): Konum, Ölçek, Döndürme, Opaklık, Bağlantı Noktası
    MG.masterEss = function (N, add, uniq) {
        var G = "Yerleşim", p = null, E = null, f;
        try { p = AE.tf(N, "ADBE Position"); if (p && AE.CU.free(p)) { add(p, uniq("Konum", ""), "p", G, "pos"); } } catch (e0) { }
        try { E = AE.fx(N); } catch (e1) { E = null; }
        try { f = E.property("Ölçek"); if (f) { add(f.property(1), uniq("Ölçek", ""), "n", G, "msc", { min: 1, max: 1000 }); } } catch (e2) { }
        try { f = E.property("Döndürme"); if (f) { add(f.property(1), uniq("Döndürme", ""), "n", G, "mrot"); } } catch (e3) { }
        try { f = E.property("Opaklık"); if (f) { add(f.property(1), uniq("Opaklık", ""), "n", G, "mop", { min: 0, max: 100 }); } } catch (e4) { }
        try { p = AE.tf(N, "ADBE Anchor Point"); if (p && AE.CU.free(p)) { add(p, uniq("Bağlantı Noktası", ""), "p", G, "anc"); } } catch (e5) { }
    };
    MG.exOf = function (e, ex) {
        if (!ex) { return; }
        if (ex.min !== undefined) { e.min = ex.min; e.max = ex.max; }
        if (ex.font) { e.font = ex.font; e.fs = ex.fs; }
    };
    // Yazı rengi + yazı boyutu (Slider -> Ölçek ifadesi) + (v5.8) konum / bağlantı noktası.
    // v5.8 mgtpack KÖK NEDEN DÜZELTMESİ: eskiden renk için katmana "Doldur" (ADBE Fill) efekti eklenip yığının BAŞINA
    //   taşınıyordu. Doldur, katmanın TÜM piksellerini tek renge boyar: yazı animatörlerinin renk işleri (tipografi setinde
    //   "Vurgulu Kelime" rengi, harf bazlı dolgu rengi) şablonda kayboluyordu; AE'de uygulanan öğede Doldur yok.
    //   Şimdi renk, seçicisiz (tüm harfler) ilk sıradaki bir "Dolgu Rengi" animatörüyle verilir; sonraki animatörler
    //   (vurgu kelimesi vb.) kendi aralığında onu ezmeye devam eder — AE'deki görünüm birebir korunur.
    MG.textExtras = function (tpl, X, nmT, grp, add, uniq, mine, cat, TQ) {
        var td = null, cn, cp, ai, A;
        try { td = AE.CU.src(X).value; } catch (e) { td = null; }
        if (!AE.CU.fillFx(X) && td && td.applyFill !== false) {
            try {
                cn = AE.uniqueFx(X, nmT + " Rengi");
                var ce = AE.fx(X).addProperty("ADBE Color Control");
                ce.name = cn;
                mine[X.index + ":" + cn] = 1;
                var c0 = AE.c4(td.fillColor ? td.fillColor : [1, 1, 1]);
                AE.fxp(X, cn, "ADBE Color Control-0001", /colou?r|renk/i).setValue(c0);
                ai = AE.newAnim(X, "FLUX Yazı Rengi", [["ADBE Text Fill Color", c0]]);
                A = AE.anims(X);
                if (ai !== 1) { try { A.property(ai).moveTo(1); ai = 1; } catch (eM) { } }
                AE.aprop(X, ai, "ADBE Text Fill Color").expression = "effect(" + AE.q(cn) + ")(1)";
                cp = AE.fxp(X, cn, "ADBE Color Control-0001", /colou?r|renk/i);
                add(cp, uniq(nmT + " Rengi", ""), "c", grp, "Yazı Rengi");
            } catch (eF) { }
        }
        var sc = null;
        try { sc = AE.tf(X, "ADBE Scale"); } catch (eS) { sc = null; }
        if (sc && !(sc.expressionEnabled && sc.expression)) {
            try {
                var snm = nmT + " Boyutu", sl = AE.slider(X, snm, 100);
                mine[X.index + ":" + snm] = 1;
                sc.expression = "var k = effect(" + AE.q(snm) + ")(1) / 100;\nvalue * k;";
                sl = AE.fxp(X, snm, "ADBE Slider Control-0001", /slider|kaydırıcı/i);
                add(sl, uniq(snm, ""), "n", grp, "sz", { min: 10, max: 400 });
            } catch (eZ) { }
        }
        if (TQ) { MG.textTune(X, nmT, grp, add, uniq, mine, TQ); return; }
        if (cat !== "counter") { MG.xform(tpl, X, nmT, grp, add, uniq, mine); }
    };
    // v5.9.4 mgtq: Premiere'in Kaynak Metin JSON'u harf / satır aralığı ve opaklık taşımaz: yazı başına denetimler.
    //   Harf Aralığı (1/1000 em, yazının kendi aralığına EKLENİR) ve Satır Aralığı (% , yalnız çok satırlı olabilen yazı)
    //   "FLUX Ayar" animatörüyle (toplanır, ön ayar animatörlerine dokunmaz); Opaklık katman Opaklık'ına çarpan (MG.wrapX).
    MG.textTune = function (X, nmT, grp, add, uniq, mine, TQ) {
        var ai = -1, nm, sl, fsE = "var fs = 55; try { var q = text.sourceText.style.fontSize; if (q > 0) { fs = q; } } catch (e) { }\n";
        try {
            nm = AE.uniqueFx(X, nmT + " Harf Aralığı"); AE.slider(X, nm, 0); mine[X.index + ":" + nm] = 1;
            ai = AE.newAnim(X, "FLUX Ayar", [["ADBE Text Tracking Amount", 0]]);
            AE.aprop(X, ai, "ADBE Text Tracking Amount").expression = "effect(" + AE.q(nm) + ")(1)";
            sl = AE.fxp(X, nm, "ADBE Slider Control-0001", /slider|kaydırıcı/i);
            add(sl, uniq(nmT + " Harf Aralığı", ""), "n", grp, "trk", { min: -300, max: 3000 });
        } catch (eT) { }
        if (!TQ.typo) {
            try {
                nm = AE.uniqueFx(X, nmT + " Satır Aralığı"); AE.slider(X, nm, 120); mine[X.index + ":" + nm] = 1;
                if (ai < 1) { ai = AE.newAnim(X, "FLUX Ayar", [["ADBE Text Line Spacing", [0, 0]]]); }
                else { AE.anims(X).property(ai).property("ADBE Text Animator Properties").addProperty("ADBE Text Line Spacing"); }
                AE.aprop(X, ai, "ADBE Text Line Spacing").expression = fsE + "[0, (effect(" + AE.q(nm) + ")(1) - 120) / 100 * fs]";
                sl = AE.fxp(X, nm, "ADBE Slider Control-0001", /slider|kaydırıcı/i);
                add(sl, uniq(nmT + " Satır Aralığı", ""), "n", grp, "lh", { min: 50, max: 300 });
            } catch (eL) { }
        }
        try {
            nm = AE.uniqueFx(X, nmT + " Opaklığı"); AE.slider(X, nm, 100); mine[X.index + ":" + nm] = 1;
            MG.opMul(X, "effect(" + AE.q(nm) + ")(1) / 100");
            sl = AE.fxp(X, nm, "ADBE Slider Control-0001", /slider|kaydırıcı/i);
            add(sl, uniq(nmT + " Opaklığı", ""), "n", grp, "op", { min: 0, max: 100 });
        } catch (eO) { }
    };
    // v5.8 mgtpack: katman Konum / Bağlantı Noktası Temel Grafikler'de (Premiere Özellikler paneli). Serbest özellik doğrudan
    //   eklenir; anahtar kareli olan (giriş / çıkış hareketi) Nokta Denetimi + "value + kayma" ifadesiyle (animasyon korunur).
    //   İfadeyle yerleşen katman (tipografi satırı) atlanır: grubun (Kontrol) denetimi kullanılır.
    MG.xform = function (tpl, X, nm, grp, add, uniq, mine) {
        var sp = [["ADBE Position", nm ? nm + " Konumu" : "Konum", "pos"], ["ADBE Anchor Point", nm ? nm + " Bağlantı Noktası" : "Bağlantı Noktası", "anc"]];
        var i, p, n0, v0, fn, d3, pc;
        for (i = 0; i < sp.length; i++) {
            p = null;
            try { p = AE.tf(X, sp[i][0]); } catch (e0) { p = null; }
            if (!p) { continue; }
            try { if (p.dimensionsSeparated) { continue; } } catch (eD) { }
            try { if (p.expressionEnabled && p.expression) { if (i === 0) { return; } continue; } } catch (eE) { }
            n0 = uniq(sp[i][1], "");
            if (AE.CU.free(p) && add(p, n0, "p", grp, sp[i][2])) { continue; }
            try {
                v0 = p.valueAtTime(0, false);
                if (!isArr(v0) || v0.length < 2) { continue; }
                d3 = v0.length > 2;
                fn = AE.uniqueFx(X, sp[i][1]);
                var e = AE.fx(X).addProperty("ADBE Point Control");
                e.name = fn;
                mine[X.index + ":" + fn] = 1;
                AE.fxp(X, fn, "ADBE Point Control-0001", /point|nokta/i).setValue([v0[0], v0[1]]);
                AE.tf(X, sp[i][0]).expression = "var d = effect(" + AE.q(fn) + ")(1) - [" + AE.n(v0[0]) + ", " + AE.n(v0[1]) + "];\nvalue + [d[0], d[1]" + (d3 ? ", 0" : "") + "];";
                pc = AE.fxp(X, fn, "ADBE Point Control-0001", /point|nokta/i);
                add(pc, n0, "p", grp, sp[i][2]);
            } catch (eP) { }
        }
    };
    // v5.8 mgtpack: Reklam bandı — görünen "Bant Yazısı" rengi Kontrol'deki "Yazı Rengi" denetiminden (dolgu rengi animatörü)
    MG.bandExtras = function (tpl) {
        var K = null, Y = null, i, X, td = null;
        for (i = 1; i <= tpl.numLayers; i++) {
            X = tpl.layer(i);
            try { if (X.nullLayer && !K && String(X.name) !== "FLUX Merkez") { K = X; } } catch (e) { }
            if (X instanceof TextLayer && /^Bant Yazısı/.test(String(X.name))) { Y = X; }
        }
        if (!K || !Y) { return false; }
        try {
            td = AE.CU.src(Y).value;
            var c0 = AE.c4(td && td.fillColor ? td.fillColor : [1, 1, 1]);
            var c = AE.addFx(K, "ADBE Color Control", "Yazı Rengi");
            AE.fxp(K, c, "ADBE Color Control-0001", /colou?r|renk/i).setValue(c0);
            var ai = AE.newAnim(Y, "FLUX Yazı Rengi", [["ADBE Text Fill Color", c0]]);
            AE.aprop(Y, ai, "ADBE Text Fill Color").expression = "thisComp.layer(" + AE.q(K.name) + ").effect(" + AE.q(c) + ")(1)";
            return true;
        } catch (eB) { return false; }
    };
    // Şekil içeriği: ifadesiz / anahtarsız dolgu ve kontur renkleri, kontur kalınlıkları
    MG.vecEss = function (X, ls, g, add, uniq, lim) {
        var root = null, cnt = 0;
        try { root = AE.rootV(X); } catch (e) { return 0; }
        var walk = function (G, gname, depth) {
            var i, c, mn, p;
            for (i = 1; i <= G.numProperties && cnt < lim; i++) {
                c = G.property(i); mn = c.matchName;
                if (mn === "ADBE Vector Group" && depth < 6) {
                    var inner = null;
                    try { inner = c.property("ADBE Vectors Group"); } catch (e1) { inner = null; }
                    if (inner) { walk(inner, c.name, depth + 1); }
                } else if (mn === "ADBE Vector Graphic - Fill" || mn === "ADBE Vector Graphic - Stroke") {
                    var isF = mn === "ADBE Vector Graphic - Fill", base = (gname ? MG.sname(gname) : ls) || "Şekil";
                    try {
                        p = c.property(isF ? "ADBE Vector Fill Color" : "ADBE Vector Stroke Color");
                        if (AE.CU.free(p) && add(p, uniq(base + (isF ? " · Dolgu Rengi" : " · Kontur Rengi"), ls), "c", g, isF ? "vf" : "vs")) { cnt++; }
                    } catch (e2) { }
                    if (!isF && cnt < lim) {
                        try {
                            p = c.property("ADBE Vector Stroke Width");
                            if (AE.CU.free(p) && add(p, uniq(base + " · Kontur Kalınlığı", ls), "n", g, "vw", { min: 0, max: 200 })) { cnt++; }
                        } catch (e3) { }
                    }
                }
            }
        };
        walk(root, "", 0);
        return cnt;
    };
    // Bu üretimde oluşan TÜM proje öğeleri (geçici komp, prekomplar, yeni klasörler) silinir; önce kompozisyonlar
    MG.cleanup = function (before) {
        var kill = [], i, it, pass;
        try { for (i = 1; i <= app.project.numItems; i++) { it = app.project.item(i); if (!before[it.id]) { kill.push(it); } } } catch (e) { }
        for (pass = 0; pass < 2; pass++) {
            for (i = 0; i < kill.length; i++) {
                it = kill[i];
                if ((it instanceof FolderItem) !== (pass === 1)) { continue; }
                try { it.remove(); } catch (e2) { }
            }
        }
        return kill.length;
    };
    // Dışa aktarılan dosyayı bekler: AE dışa aktarmayı bitirdikten sonra da dosyayı bir süre yazabilir (canlı gözlem:
    // çağrı döndükten 10+ sn sonra). Geçerli (zip + definition.json) ve boyutu iki yoklamada aynı olan ilk .mogrt döner.
    MG.waitOut = function (F, ms) {
        var n = Math.max(1, Math.ceil((Number(ms) || 60000) / 250)), k, fs2, i, f, st, last = -1;
        for (k = 0; k <= n; k++) {
            f = null;
            try { fs2 = F.getFiles("*.mogrt") || []; } catch (e) { fs2 = []; }
            for (i = 0; i < fs2.length; i++) { if (!MG.isDir(fs2[i])) { f = fs2[i]; break; } }
            if (f) {
                st = MG.stat(f.fsName);
                if (MG.valid(st) && (st.size === last || k === n)) { return f; }
                last = MG.valid(st) ? st.size : -1;
            }
            if (k < n) { try { $.sleep(250); } catch (eS) { } }
        }
        return null;
    };
    // Adobe Fonts dışı fontlar (AE 24+ app.fonts): AE dışa aktarırken uyarı penceresi gösterebilir; Premiere'in
    // çalıştığı bilgisayarda kurulu olmaları gerekir
    MG.fontCheck = function (tpl, warns) {
        var bad = [], i, X, fn, m;
        try { if (!app.fonts || typeof app.fonts.getFontsByPostScriptName !== "function") { return bad; } } catch (e) { return bad; }
        for (i = 1; i <= tpl.numLayers; i++) {
            X = tpl.layer(i);
            if (!(X instanceof TextLayer)) { continue; }
            try {
                fn = String(AE.CU.src(X).value.font);
                m = app.fonts.getFontsByPostScriptName(fn);
                if (m && m.length && m[0].isFromAdobeFonts === false && !inArr(bad, fn)) { bad.push(fn); }
            } catch (e2) { }
        }
        if (bad.length) { warns.push("MGT_FONTS"); }
        return bad;
    };
    // ------------------------------------------------------------------
    //  v5.8 mgtpack: "Collect Files" doğrulaması için şablon İMZASI. MG.make'ten hemen sonra (= After Effects'te uygulanan
    //  öğenin aynısı) ve dışa aktarmadan hemen önce alınır; panel (js/mgtlib.js verifyMogrt) farkı eksik sayar:
    //   lost: AE uygulamasında olup şablonda kaybolan / kapanan efekt, animatör, maske ; xerr: ifade hataları ;
    //   need: düzenlenebilir yazı katmanı + serbest kontrol sayısı (Temel Grafikler'de olmalı)
    // ------------------------------------------------------------------
    MG.walk = function (G, fn, d) {
        var i, n = 0, c;
        if (d > 8) { return; }
        try { n = Number(G.numProperties) || 0; } catch (e) { n = 0; }
        for (i = 1; i <= n; i++) {
            try { c = G.property(i); } catch (e2) { c = null; }
            if (!c) { continue; }
            var sub = 0;
            try { sub = Number(c.numProperties) || 0; } catch (e3) { sub = 0; }
            if (sub > 0) { MG.walk(c, fn, d + 1); } else { fn(c); }
        }
    };
    MG.sig = function (comp) {
        var out = [], i, j, X, E, A, s, f;
        for (i = 1; i <= comp.numLayers; i++) {
            X = comp.layer(i);
            s = { n: String(X.name), fx: [], an: [], mk: 0 };
            try {
                E = X.property("ADBE Effect Parade");
                for (j = 1; E && j <= E.numProperties; j++) { f = E.property(j); if (f.enabled !== false) { s.fx.push(String(f.matchName) + "|" + String(f.name)); } }
            } catch (e) { }
            if (X instanceof TextLayer) {
                try { A = AE.anims(X); for (j = 1; j <= A.numProperties; j++) { if (A.property(j).enabled !== false) { s.an.push(String(A.property(j).name)); } } } catch (e2) { }
            }
            try { s.mk = Number(X.property("ADBE Mask Parade").numProperties) || 0; } catch (e3) { s.mk = 0; }
            out.push(s);
        }
        return out;
    };
    MG.lost = function (a, b) {
        var out = [], i, j, k, B, by = {};
        for (i = 0; i < b.length; i++) { by[b[i].n] = b[i]; }
        for (i = 0; i < a.length; i++) {
            B = by[a[i].n];
            if (!B) { out.push(a[i].n); continue; }
            for (j = 0; j < a[i].fx.length; j++) { if (!inArr(B.fx, a[i].fx[j])) { out.push(a[i].n + " › " + a[i].fx[j].split("|")[1]); } }
            for (k = 0; k < a[i].an.length; k++) { if (!inArr(B.an, a[i].an[k])) { out.push(a[i].n + " › " + a[i].an[k]); } }
            if (B.mk < a[i].mk) { out.push(a[i].n + " › maske"); }
        }
        return out;
    };
    MG.need = function (comp) {
        var o = { texts: 0, ctl: 0 }, i, j, X, sp, E, mn, q;
        for (i = 1; i <= comp.numLayers; i++) {
            X = comp.layer(i);
            if (X instanceof TextLayer) {
                try { sp = AE.CU.src(X); if (!(sp.expressionEnabled && sp.expression)) { o.texts++; } } catch (e) { }
            }
            try { E = X.property("ADBE Effect Parade"); } catch (e2) { E = null; }
            for (j = 1; E && j <= E.numProperties; j++) {
                try {
                    mn = E.property(j).matchName;
                    if (mn !== "ADBE Color Control" && mn !== "ADBE Slider Control" && mn !== "ADBE Checkbox Control") { continue; }
                    q = E.property(j).property(1);
                    if (q && AE.CU.free(q)) { o.ctl++; }
                } catch (e3) { }
            }
        }
        return o;
    };
    // İfade hataları (değer bir kez hesaplatılır ki expressionError dolsun); en çok 12
    MG.xerrs = function (comp) {
        var out = [], i, X, t = (Number(comp.duration) || 2) / 2;
        for (i = 1; i <= comp.numLayers && out.length < 12; i++) {
            X = comp.layer(i);
            MG.walk(X, function (p) {
                var ex = "", er = "";
                try { ex = p.expressionEnabled ? String(p.expression || "") : ""; } catch (e) { ex = ""; }
                if (!ex || out.length >= 12) { return; }
                try { p.valueAtTime(t, false); } catch (e2) { }
                try { er = String(p.expressionError || ""); } catch (e3) { er = ""; }
                if (er) { out.push(String(X.name) + " › " + String(p.name) + ": " + er.substring(0, 120)); }
            }, 0);
        }
        return out;
    };
    // Premiere'de klip uzatılıp kısaltılınca giriş / çıkış animasyonu bozulmasın: anahtar karelerin ilk / son yarısı
    // korumalı bölge (Responsive Design – Time; AE 16.1+ MarkerValue.protectedRegion). Bant sonsuz döngü: dokunulmaz.
    MG.protect = function (comp, cat) {
        // v6.15 sayaç: korumalı bölge yok — klip kısaltılınca sayma hızlanmasın, yalnız sonu kesilsin
        if (cat === "band" || cat === "counter") { return 0; }
        var D = Number(comp.duration) || 0, inE = 0, outS = D, i, n = 0;
        if (!(D > 0)) { return 0; }
        for (i = 1; i <= comp.numLayers; i++) {
            MG.walk(comp.layer(i), function (p) {
                var k, t, nk = 0;
                try { nk = Number(p.numKeys) || 0; } catch (e) { nk = 0; }
                for (k = 1; k <= nk; k++) {
                    try { t = p.keyTime(k); } catch (e2) { continue; }
                    if (t <= D / 2) { if (t > inE) { inE = t; } } else if (t < outS) { outS = t; }
                }
            }, 0);
        }
        try {
            if (typeof MarkerValue === "undefined") { return 0; }
            var mp = comp.markerProperty, mv;
            if (inE > 0) { mv = new MarkerValue("FLUX Giriş"); mv.duration = inE; mv.protectedRegion = true; mp.setValueAtTime(0, mv); n++; }
            if (outS < D) { mv = new MarkerValue("FLUX Çıkış"); mv.duration = D - outS; mv.protectedRegion = true; mp.setValueAtTime(outS, mv); n++; }
        } catch (eM) { }
        return n;
    };
    MG.save = function (pf) { try { app.project.save(pf); return true; } catch (e) { return false; } };
    // ------------------------------------------------------------------
    //  v5.9 mgtpack2: BOYUTTAN BAĞIMSIZ şablon. Öğe bir tasarım tuvalinde (varsayılan 1920x1080) kurulur, animasyonun
    //  TAMAMI boyunca (MG.FIT.n örnek an) görünür katmanların sourceRectAtTime kutuları komp koordinatına çevrilip birleştirilir
    //  (tuvalle kesişim: tuval dışındaki giriş / çıkış yolları sayılmaz), pay eklenir, çift sayıya yuvarlanır (en az / en çok
    //  sınırlı) ve komp bu boyuta küçültülür; içerik "FLUX Merkez" null'ına bağlanıp kompun ortasına kaydırılır. Tuvalin bir
    //  ekseninin tamamını kaplayan öğede (reklam bandı) o eksen tuval boyunda kalır (span). Komp boyutu değişince içerik boyutu
    //  da değişiyorsa (komp boyutuna bağlı ifade) tuval boyutuna geri dönülür (MGT_SIZEDEP). Premiere'de şablon her sekansta
    //  ortaya gelir; kullanıcı Konum / Ölçek / Bağlantı Noktası ile ayarlar.
    // ------------------------------------------------------------------
    MG.FIT = { m: 0.06, mmin: 24, min: 64, max: 8192, n: 16 };
    MG.v2 = function (L, mn, t, d) {
        var p = null, v = null;
        try { p = AE.tf(L, mn); } catch (e) { p = null; }
        if (!p) { return d; }
        try { if (p.dimensionsSeparated && mn === "ADBE Position") { return [MG.n1(L, "ADBE Position_0", t, d[0]), MG.n1(L, "ADBE Position_1", t, d[1])]; } } catch (eD) { }
        try { v = p.valueAtTime(t, false); } catch (e2) { try { v = p.value; } catch (e3) { v = null; } }
        if (isArr(v) && v.length >= 2 && isFinite(v[0]) && isFinite(v[1])) { return [Number(v[0]), Number(v[1])]; }
        return d;
    };
    MG.n1 = function (L, mn, t, d) {
        var p = null, v = null;
        try { p = AE.tf(L, mn); } catch (e) { p = null; }
        if (!p) { return d; }
        try { v = p.valueAtTime(t, false); } catch (e2) { try { v = p.value; } catch (e3) { v = null; } }
        return (typeof v === "number" && isFinite(v)) ? v : d;
    };
    // Katman uzayındaki nokta -> komp uzayı (2B: bağlantı noktası, ölçek, Z dönüşü, konum; ebeveyn zinciri)
    MG.l2c = function (L, x, y, t) {
        var k = 0, a, s, p, r, c, sn, X, Y;
        while (L && k < 16) {
            k++;
            a = MG.v2(L, "ADBE Anchor Point", t, [0, 0]); s = MG.v2(L, "ADBE Scale", t, [100, 100]); p = MG.v2(L, "ADBE Position", t, [0, 0]);
            r = MG.n1(L, "ADBE Rotate Z", t, 0) * Math.PI / 180;
            X = (x - a[0]) * s[0] / 100; Y = (y - a[1]) * s[1] / 100;
            c = Math.cos(r); sn = Math.sin(r);
            x = X * c - Y * sn + p[0]; y = X * sn + Y * c + p[1];
            try { L = L.parent; } catch (eP) { L = null; }
        }
        return [x, y];
    };
    MG.measurable = function (X) {
        try { if (X.enabled === false) { return false; } } catch (e0) { }
        try { if (X.guideLayer || X.nullLayer || X.adjustmentLayer) { return false; } } catch (e1) { }
        try { if (typeof CameraLayer !== "undefined" && X instanceof CameraLayer) { return false; } } catch (e2) { }
        try { if (typeof LightLayer !== "undefined" && X instanceof LightLayer) { return false; } } catch (e3) { }
        return typeof X.sourceRectAtTime === "function";
    };
    // Animasyon boyunca görünür içeriğin komp koordinatlarındaki birleşik kutusu: {l, t, r, b} ya da null
    //   v5.9.4 mgtq: times (isteğe bağlı) = yalnız bu anlar (giriş bittikten sonraki duruş kareleri); textOnly = yalnız yazı katmanları
    MG.bounds = function (comp, times, textOnly) {
        var D = Number(comp.duration) || 1, fd = Number(comp.frameDuration) || (1 / 30), n = MG.FIT.n, R = null, i, k, j, X, t, r, c, ip, op, pts, TT = [];
        if (isArr(times) && times.length) { for (k = 0; k < times.length; k++) { TT.push(Math.min(Math.max(0, D - fd), Math.max(0, Number(times[k]) || 0))); } }
        else { for (k = 0; k <= n; k++) { TT.push(Math.min(Math.max(0, D - fd), D * k / n)); } }
        for (i = 1; i <= comp.numLayers; i++) {
            X = comp.layer(i);
            if (!MG.measurable(X)) { continue; }
            if (textOnly && !(X instanceof TextLayer)) { continue; }
            ip = -1e9; op = 1e9;
            try { ip = Number(X.inPoint); op = Number(X.outPoint); } catch (eI) { }
            for (k = 0; k < TT.length; k++) {
                t = TT[k];
                if (t < ip || t >= op) { continue; }
                r = null;
                try { r = X.sourceRectAtTime(t, false); } catch (eR) { r = null; }
                if (!r || !(Number(r.width) > 0) || !(Number(r.height) > 0)) { continue; }
                pts = [[r.left, r.top], [r.left + r.width, r.top], [r.left, r.top + r.height], [r.left + r.width, r.top + r.height]];
                for (j = 0; j < 4; j++) {
                    c = MG.l2c(X, Number(pts[j][0]), Number(pts[j][1]), t);
                    if (!isFinite(c[0]) || !isFinite(c[1])) { continue; }
                    if (!R) { R = { l: c[0], t: c[1], r: c[0], b: c[1] }; }
                    else { R.l = Math.min(R.l, c[0]); R.t = Math.min(R.t, c[1]); R.r = Math.max(R.r, c[0]); R.b = Math.max(R.b, c[1]); }
                }
            }
        }
        return R;
    };
    MG.even = function (v) { var n = Math.round(clamp(Number(v) || 0, MG.FIT.min, MG.FIT.max)); return n % 2 ? n + 1 : n; };
    // İçeriği kaydırır: köksüz her katman (konumu 0,0 / bağlantı noktası 0,0) "FLUX Merkez" null'ına bağlanır, null kayar
    MG.shift = function (comp, dx, dy) {
        var N = null, i, X, n = 0, ni, par;
        try { N = comp.layers.addNull(); } catch (e) { return false; }
        try { N.name = "FLUX Merkez"; } catch (eN) { }
        try { N.comment = "FLUX#merkez"; } catch (eC) { }
        try { AE.tf(N, "ADBE Anchor Point").setValue([0, 0]); AE.tf(N, "ADBE Position").setValue([0, 0]); } catch (eT) { }
        ni = N.index;
        for (i = 1; i <= comp.numLayers; i++) {
            if (i === ni) { continue; }
            X = comp.layer(i); par = null;
            try { par = X.parent; } catch (eP) { par = null; }
            if (par) { continue; }
            try { if (typeof X.setParentWithJump === "function") { X.setParentWithJump(N); } else { X.parent = N; } n++; } catch (eS) { }
        }
        try { AE.tf(N, "ADBE Position").setValue([dx, dy]); } catch (eV) { return false; }
        try { N.moveToEnd(); } catch (eM) { }
        return n > 0;
    };
    MG.fitComp = function (comp, warns) {
        var W0 = Number(comp.width), H0 = Number(comp.height), F = MG.FIT, R = MG.bounds(comp);
        if (!R) { warns.push("MGT_NOBOUNDS"); return { W: W0, H: H0, keep: 1 }; }
        // tuvalle kesişim (tuval dışındaki giriş / çıkış yolu şablona girmez)
        var C = { l: Math.max(0, R.l), t: Math.max(0, R.t), r: Math.min(W0, R.r), b: Math.min(H0, R.b) };
        if (!(C.r - C.l > 0) || !(C.b - C.t > 0)) { warns.push("MGT_NOBOUNDS"); return { W: W0, H: H0, keep: 1 }; }
        var bw = C.r - C.l, bh = C.b - C.t, m = Math.max(F.mmin, Math.round(Math.max(bw, bh) * F.m));
        var spW = bw >= W0 - 1, spH = bh >= H0 - 1;
        var W = spW ? W0 : MG.even(bw + 2 * m), Hh = spH ? H0 : MG.even(bh + 2 * m), span = spW ? (spH ? "wh" : "w") : (spH ? "h" : "");
        if (W === W0 && Hh === H0) { return { W: W0, H: H0, keep: 1, span: span, b: [C.l, C.t, C.r, C.b] }; }
        try { comp.width = W; comp.height = Hh; } catch (eS) { warns.push("MGT_NOFIT"); return { W: W0, H: H0, keep: 1 }; }
        var R2 = MG.bounds(comp) || R, rw = R.r - R.l, rh = R.b - R.t;
        if (Math.abs((R2.r - R2.l) - rw) > Math.max(4, rw * 0.1) || Math.abs((R2.b - R2.t) - rh) > Math.max(4, rh * 0.1)) {
            // içerik komp boyutuna bağlı: tuval boyutunda kalır
            try { comp.width = W0; comp.height = H0; } catch (eB) { }
            warns.push("MGT_SIZEDEP");
            return { W: W0, H: H0, keep: 1 };
        }
        // içerik kompla birlikte kaydıysa (ifade) aynı kaydırma kesişim kutusuna da uygulanır
        var ox = R2.l - R.l, oy = R2.t - R.t;
        var dx = W / 2 - (C.l + C.r) / 2 - ox, dy = Hh / 2 - (C.t + C.b) / 2 - oy;
        if (spW) { dx = 0; }
        if (spH) { dy = 0; }
        if ((Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5) && !MG.shift(comp, dx, dy)) { warns.push("MGT_NOCENTER"); }
        return { W: W, H: Hh, span: span, dx: Math.round(dx), dy: Math.round(dy), b: [Math.round(C.l), Math.round(C.t), Math.round(C.r), Math.round(C.b)] };
    };
    // ------------------------------------------------------------------
    //  v5.9.4 mgtq: YAZI şablonları önizleme / MOV ile AYNI görünsün (Premiere'de çok küçük / ortasız / kırpık geliyordu).
    //  1) Ölçü DURUŞ karelerinde alınır (giriş bittikten sonra, çıkış başlamadan önce): ekran dışından gelen giriş yolu (harf
    //     aralığı açılması, kayarak gelme) kutuyu genişletmez — eskiden tipografi setleri tuval genişliğini kaplayıp "bant" gibi
    //     (span "w") sekans altına küçültülüyordu.
    //  2) Komp KARE referans tuval (tuvalin uzun kenarı: 1920x1920): tasarım tuvali (1920x1080) yatayda da dikeyde de içinde
    //     kalır -> tuval içindeki tüm animasyon yolu görünür, yazı içeride taşınınca / büyütülünce kırpılmaz; yatay ve dikey
    //     sekansta aynı şablon. İçeriğin duruş merkezi kompun ortasında.
    //  3) "FLUX Merkez" ana null'ı (tüm içerik ona bağlı): Temel Grafikler "Yerleşim" grubu = Konum, Ölçek, Döndürme, Opaklık,
    //     Bağlantı Noktası (tüm yazı birlikte; Premiere Hareket > Konum / Ölçek de kırpmadan çalışır).
    //  Premiere yerleştirmesi (MG.fitFree): ölçek = sekansın kısa kenarı / 1080 (MOV ile aynı birim), en geniş yazı sekans
    //  genişliğinin F oranını aşarsa küçültülür (yazı 0.88, tipografi seti 0.86 — js/prv-text.js / js/prv-typo.js ile aynı).
    // ------------------------------------------------------------------
    MG.TQ = { REF: 1080, F_TEXT: 0.88, F_TYPO: 0.86, N: "FLUX Merkez" };
    MG.holdTimes = function (comp, P) {
        var D = Number(comp.duration) || 1, fd = Number(comp.frameDuration) || (1 / 30), a = 0, b = D, i, S = P ? P.typo : null, e = 0, sp, it;
        var md = P && (P.mode === "both" || P.mode === "out") ? P.mode : "in";
        if (S && isArr(S.items) && S.items.length) {
            // jsx/typo.jsx inEnd / outLen ile aynı
            sp = clamp(Number(S.sp) || 1, 0.3, 3);
            for (i = 0; i < S.items.length; i++) { it = S.items[i] || {}; e = Math.max(e, ((Number(it.dl) || 0) + (it.du === undefined ? 0.9 : Number(it.du) || 0)) * sp); }
            if (S.bar) { e = Math.max(e, ((Number(S.bar.dl) || 0) + (S.bar.du === undefined ? 0.8 : Number(S.bar.du) || 0)) * sp); }
            a = md === "out" ? 0 : e + 0.02;
            b = md === "in" ? D : D - ((S.items.length - 1) * 0.08 + 0.55) * sp;
        } else {
            var inE = 0, outS = D;
            for (i = 1; i <= comp.numLayers; i++) {
                MG.walk(comp.layer(i), function (p) {
                    var k, t, nk = 0;
                    try { nk = Number(p.numKeys) || 0; } catch (e0) { nk = 0; }
                    for (k = 1; k <= nk; k++) {
                        try { t = p.keyTime(k); } catch (e1) { continue; }
                        if (t <= D / 2) { if (t > inE) { inE = t; } } else if (t < outS) { outS = t; }
                    }
                }, 0);
            }
            a = inE > 0 ? inE : D * 0.4; b = outS < D ? outS : Math.max(a, D * 0.6);
        }
        a = Math.max(0, a + 2 * fd); b = Math.min(D - fd, b - 2 * fd);
        if (!(b > a)) { return [Math.min(D - fd, Math.max(0, (a + b) / 2))]; }
        return [a, (a + b) / 2, b];
    };
    // Opaklık çarpanı: katmanın Opaklık'ı (anahtarı / ifadesi korunur) x M (ifade). Ebeveyninden alan (kutu) atlanır.
    MG.wrapX = function (ex, M) {
        if (!ex) { return "value * (" + M + ");"; }
        var L = String(ex).replace(/\s+$/, "").split(/\r\n|\r|\n/), i = L.length - 1, last = L[i].replace(/^\s+/, "").replace(/;\s*$/, "");
        if (last && !/^(var|function|if|for|while|return|else|do|switch|try|catch|\/\/|\/\*|\})/.test(last) && !/[{}]\s*$/.test(last) && last.indexOf(";") < 0) {
            L[i] = "return " + last + ";";
            return "var __fluxV = (function () {\n" + L.join("\n") + "\n})();\n__fluxV * (" + M + ");";
        }
        var q = '"' + String(ex).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r\n|\r|\n/g, "\\n") + '"';
        return "var __fluxE = eval(" + q + ");\n__fluxE * (" + M + ");";
    };
    MG.opMul = function (X, M) {
        var p = null, ex = "";
        try { p = AE.tf(X, "ADBE Opacity"); } catch (e) { p = null; }
        if (!p) { return false; }
        try { ex = p.expressionEnabled ? String(p.expression || "") : ""; } catch (e1) { ex = ""; }
        if (/parent\.transform\.opacity/.test(ex)) { return false; }
        try { p.expression = MG.wrapX(ex, M); return true; } catch (e2) { return false; }
    };
    // Ana null: köksüz her katman ona bağlanır (dünya konumu korunur), sonra null'ın bağlantı noktası = içeriğin duruş
    // merkezi, konumu = hedef (kompun ortası). Ölçek / Döndürme / Opaklık denetimleri null'da (Temel Grafikler: MG.ess).
    MG.master = function (comp, anc, pos) {
        var N = null, i, X, ni, par, nm, M;
        try { N = comp.layers.addNull(); } catch (e) { return null; }
        try { N.name = MG.TQ.N; } catch (eN) { }
        try { N.comment = "FLUX#merkez"; } catch (eC) { }
        try { AE.tf(N, "ADBE Anchor Point").setValue([0, 0]); AE.tf(N, "ADBE Position").setValue([0, 0]); } catch (eT) { }
        ni = N.index;
        for (i = 1; i <= comp.numLayers; i++) {
            if (i === ni) { continue; }
            X = comp.layer(i); par = null;
            try { par = X.parent; } catch (eP) { par = null; }
            if (par) { continue; }
            try { if (typeof X.setParentWithJump === "function") { X.setParentWithJump(N); } else { X.parent = N; } } catch (eS) { }
        }
        try { AE.tf(N, "ADBE Anchor Point").setValue([anc[0], anc[1]]); AE.tf(N, "ADBE Position").setValue([pos[0], pos[1]]); } catch (eV) { return null; }
        nm = String(N.name);
        try { AE.slider(N, "Ölçek", 100); AE.tf(N, "ADBE Scale").expression = "var s = effect(\"Ölçek\")(1);\n[s, s]"; } catch (eSc) { }
        try {
            var ra = AE.addFx(N, "ADBE Angle Control", "Döndürme");
            AE.tf(N, "ADBE Rotate Z").expression = "effect(" + AE.q(typeof ra === "string" ? ra : "Döndürme") + ")(1)";
        } catch (eR) { }
        try { AE.slider(N, "Opaklık", 100); } catch (eO) { }
        M = "thisComp.layer(" + AE.q(nm) + ").effect(\"Opaklık\")(1) / 100";
        for (i = 1; i <= comp.numLayers; i++) {
            X = comp.layer(i);
            if (X === N || !MG.measurable(X)) { continue; }
            MG.opMul(X, M);
        }
        try { N.moveToEnd(); } catch (eM) { }
        return N;
    };
    MG.masterOf = function (comp) {
        var i, X;
        for (i = comp.numLayers; i >= 1; i--) {
            X = comp.layer(i);
            try { if (X.nullLayer && (String(X.comment) === "FLUX#merkez" || String(X.name) === MG.TQ.N)) { return X; } } catch (e) { }
        }
        return null;
    };
    // Yazıların harf durumu: Karakter panelinden devralınan "Tümü Büyük Harf" kapatılır (anahtarlı Kaynak Metin dahil)
    MG.normCaps = function (comp) {
        var i, k, X, p, td, n = 0;
        if (typeof AE.noCaps !== "function") { return 0; }
        for (i = 1; i <= comp.numLayers; i++) {
            X = comp.layer(i);
            if (!(X instanceof TextLayer)) { continue; }
            try { p = AE.CU.src(X); } catch (e) { continue; }
            try {
                if (Number(p.numKeys) > 0) { for (k = 1; k <= p.numKeys; k++) { td = p.keyValue(k); if (AE.noCaps(td)) { p.setValueAtKey(k, td); n++; } } }
                else { td = p.value; if (AE.noCaps(td)) { p.setValue(td); n++; } }
            } catch (e2) { }
        }
        return n;
    };
    // Tipografi setinin kendi sığdırması (Kontrol null'ı ölçeği = min(1, 0.86 x komp genişliği / en geniş satır) x Boyut)
    MG.typoFit = function (comp, t) {
        var i, X, v;
        for (i = 1; i <= comp.numLayers; i++) {
            X = comp.layer(i);
            try {
                if (!X.nullLayer || !AE.fx(X).property("Boyut")) { continue; }
                v = AE.tf(X, "ADBE Scale").valueAtTime(t, false);
                if (isArr(v) && Number(v[0]) > 0) { return Math.round(Number(v[0]) / Math.max(1e-6, Number(AE.fx(X).property("Boyut").property(1).valueAtTime(t, false)) || 100) * 1000) / 1000; }
            } catch (e) { }
        }
        return 1;
    };
    MG.fitText = function (comp, warns, times, F) {
        var W0 = Number(comp.width), H0 = Number(comp.height), R = MG.bounds(comp, times), keep = 0, ox = 0, oy = 0, out;
        if (!R) { R = MG.bounds(comp); }
        if (!R) { warns.push("MGT_NOBOUNDS"); MG.master(comp, [W0 / 2, H0 / 2], [W0 / 2, H0 / 2]); return { W: W0, H: H0, keep: 1 }; }
        var T = MG.bounds(comp, times, true) || R, Q = MG.even(Math.max(W0, H0)), cx = (R.l + R.r) / 2, cy = (R.t + R.b) / 2;
        if (Q !== W0 || Q !== H0) {
            try { comp.width = Q; comp.height = Q; } catch (eS) { keep = 1; warns.push("MGT_NOFIT"); }
            if (!keep) {
                var R2 = MG.bounds(comp, times) || R, rw = R.r - R.l, rh = R.b - R.t;
                if (Math.abs((R2.r - R2.l) - rw) > Math.max(4, rw * 0.1) || Math.abs((R2.b - R2.t) - rh) > Math.max(4, rh * 0.1)) {
                    try { comp.width = W0; comp.height = H0; } catch (eB) { }
                    warns.push("MGT_SIZEDEP"); keep = 1;
                } else { ox = R2.l - R.l; oy = R2.t - R.t; }
            }
        }
        var W = keep ? W0 : Q, Hh = keep ? H0 : Q, ax = cx + ox, ay = cy + oy, px = keep ? ax : W / 2, py = keep ? ay : Hh / 2;
        if (!MG.master(comp, [ax, ay], [px, py])) { warns.push("MGT_NOCENTER"); px = ax; py = ay; }
        var dx = px - ax, dy = py - ay, rnd = function (v) { return Math.round(v); };
        out = { W: W, H: Hh, sq: keep ? 0 : 1, cw: W0, ch: H0, kd: Math.round(Math.min(W0, H0) / MG.TQ.REF * 1000) / 1000, F: F || MG.TQ.F_TEXT,
            dx: rnd(dx), dy: rnd(dy), b: [rnd(R.l + ox + dx), rnd(R.t + oy + dy), rnd(R.r + ox + dx), rnd(R.b + oy + dy)], tw: rnd(T.r - T.l), th: rnd(T.b - T.t),
            ht: [] };
        for (var i = 0; times && i < times.length; i++) { out.ht.push(Math.round(times[i] * 1000) / 1000); }
        if (keep) { out.keep = 1; }
        return out;
    };
    // Anahtar + boyut kararı: A.W / A.H verilmişse ESKİ boyutlu şablon (geriye uyum), yoksa boyuttan bağımsız (A.cw / A.ch tuval)
    MG.akey = function (A) {
        var P = A.P || {}, cat = String(P.cat || A.cat || ""), id = String(P.id || A.id || ""), kid = String(A.kid || id);
        var free = !(Number(A.W) > 0 && Number(A.H) > 0) || !!A.free;
        var W = free ? Number(A.cw) || 1920 : Number(A.W), Hh = free ? Number(A.ch) || 1080 : Number(A.H);
        W = Math.round(clamp(W, 16, 8192)); Hh = Math.round(clamp(Hh, 16, 8192));
        return { cat: cat, id: id, kid: kid, free: free, W: W, H: Hh, key: free ? MG.key(cat, kid) : MG.key(cat, kid, W, Hh) };
    };
    // 1) KUR: öğe etkin projede kurulur, Temel Grafikler hazırlanır (dışa aktarma yok). Hata olursa oluşan öğeler silinir.
    MG.mk = function (A) {
        if (APP !== "aftereffects") { throw new Fail("AE_ONLY"); }
        var K = MG.akey(A), P = A.P || {}, cat = K.cat, id = K.id;
        if (!cat || !id) { throw new Fail("MGT_CAT", cat + ":" + id); }
        var dir = MG.dir(true), dp = String(dir.fsName).replace(/\\/g, "/"), name = String(A.name || id).substring(0, 60);
        var C = { key: K.key, path: dp + "/" + K.key + ".mogrt", dp: dp, cat: cat, id: id, kid: K.kid, P: P, free: K.free, warns: [], before: {}, name: name,
            tplName: A.asc ? MG.asc("FLUX - " + name) : MG.fname("FLUX · " + name), dur: clamp(Number(A.dur) || 5, 1, 120), fps: clamp(Number(A.fps) || 30, 1, 120), W: K.W, H: K.H, fit: null };
        var i, tpl;
        for (i = 1; i <= app.project.numItems; i++) { C.before[app.project.item(i).id] = 1; }
        AE._fok = {}; AE._fchk = false; AE.fontLog = []; AE.brand = "";
        try {
            var F = app.project.items.addFolder(MG.TMP);
            var comp = app.project.items.addComp("FLUX · " + name, K.W, K.H, 1, C.dur, C.fps);
            try { comp.parentFolder = F; } catch (eF) { }
            if (typeof comp.exportAsMotionGraphicsTemplate !== "function") { throw new Fail("MGT_API", String(app.version)); }
            MG.make(comp, cat, P, C.warns);
            tpl = MG.tplOf(comp);
            if (tpl !== comp) { try { tpl.parentFolder = F; } catch (eF2) { } }
            // v5.9.4 mgtq: yazılar (tipografi setleri dahil) duruş karesine göre kare referans tuvalde + ana null
            if (cat === "text") { MG.normCaps(tpl); }
            if (K.free && cat === "text") {
                var hts = MG.holdTimes(tpl, P);
                C.fit = MG.fitText(tpl, C.warns, hts, P.typo ? MG.TQ.F_TYPO : MG.TQ.F_TEXT);
                if (P.typo) { C.fit.fc = MG.typoFit(tpl, hts[0]); }
            } else if (K.free && cat === "counter") {
                if (!MG.counterExtras(tpl, id)) { C.warns.push("MGT_PARTIAL"); }
                // v6.15: sayı Premiere'de uzayabilir / büyüyebilir: yazılar gibi kare tuval + ana null (süre çubuğu kenara bağlı: eski yol)
                if (id === "ct_progress") { C.fit = MG.fitComp(tpl, C.warns); }
                else { var cD = Number(tpl.duration) || C.dur; C.fit = MG.fitText(tpl, C.warns, [cD - 0.1], MG.TQ.F_TEXT); }
            } else if (K.free) { C.fit = MG.fitComp(tpl, C.warns); }
            try { C.W = Number(tpl.width) || C.W; C.H = Number(tpl.height) || C.H; } catch (eWH) { }
            var sig0 = MG.sig(tpl);
            C.need = MG.need(tpl);
            C.man = MG.ess(tpl, cat, tpl.name, C.warns);
            MG.protect(tpl, cat);
            C.lost = MG.lost(sig0, MG.sig(tpl)); C.xer = MG.xerrs(tpl);
            if (C.lost.length || C.xer.length) { C.warns.push("MGT_PARTIAL"); }
            try { tpl.motionGraphicsTemplateName = C.tplName; } catch (eN) { }
            C.tdur = Number(tpl.duration) || C.dur;
            MG.fontCheck(tpl, C.warns);
            C.tpl = tpl;
        } catch (e) { MG.cleanup(C.before); throw e; }
        return C;
    };
    // 2) DIŞA AKTAR: önce boş ara klasöre (dosya adı = şablon adı), sonra önbelleğe <anahtar>.mogrt + .json.
    //    o.canSave: dosya çıkmazsa (proje değişmiş: AE kaydet sorusunu bastırınca dışa aktarma iptal olur) etkin proje BİR kez
    //    sessizce kaydedilip bir kez daha denenir (yalnız yapım projesinde).
    MG.xp = function (C, o) {
        o = o || {};
        var stage = new Folder(C.dp + "/_stage_" + C.key), path = C.path, key = C.key, ok = null, xerr = "", out = null, k;
        if (MG.isDir(new File(path))) { MG.fixLegacy(key); }
        MG.rmdir(stage); MG.mkdirs(String(stage.fsName).replace(/\\/g, "/"));
        try {
            for (k = 0; k < 2 && !out; k++) {
                if (k === 1) { if (!o.canSave || !MG.pfile() || !MG.save(app.project.file)) { break; } C.saved = (C.saved || 0) + 1; }
                if (!C.tpl) { break; }
                ok = null; xerr = "";
                try { ok = C.tpl.exportAsMotionGraphicsTemplate(true, String(stage.fsName)); } catch (eX) { xerr = String(eX); }
                out = MG.waitOut(stage, o.wait);
                // AE 25.1: başarılı dışa aktarmadan sonra komp nesnesi "geçersiz" olabilir: bir daha dokunulmaz
                if (out || ok === true) { C.tpl = null; }
            }
            C.tpl = null;
            if (!out) { throw new Fail(o.pf || ok === true ? "MGT_EXPORT" : "MGT_UNSAVED", "dönüş " + ok + (xerr ? ", hata " + xerr : "") + ", klasörde .mogrt yok (" + stage.fsName + ")"); }
            try { var old = new File(path); if (old.exists) { if (MG.isDir(old)) { MG.rmdir(old); } else { old.remove(); } } } catch (eO) { }
            var cp = false;
            try { cp = out.copy(path); } catch (eCp) { cp = false; }
            if (!cp) { throw new Fail("MGT_EXPORT", "kopyalanamadı: " + path); }
            var st = MG.stat(path);
            if (!MG.valid(st)) { MG.drop(key); throw new Fail("MGT_BAD", key + " — " + MG.desc(st)); }
            var M = MG.meta(C, st);
            MG.writeText(MG.path(key, ".json"), MG.str(M));
            MG.manCache[key] = M;
        } catch (e) {
            try { var fe = new File(path); if (fe.exists && !MG.valid(MG.stat(path))) { MG.drop(key); } } catch (eD) { }
            MG.rmdir(stage);
            throw e;
        }
        MG.rmdir(stage);
        return "OK|built|" + path + "|" + H.uniq(C.warns).join(",");
    };
    // Şablonun özellik listesi / doğrulama bilgisi (.json)
    MG.meta = function (C, st) {
        var mid = C.cat === "shape" ? C.id.replace(/^sh_/, "") : C.id;
        var M = { v: 3, key: C.key, name: C.name, tpl: C.tplName, cat: C.cat, id: mid, pid: C.id, W: C.W, H: C.H, dur: C.tdur, size: st.size, host: H.version, props: C.man };
        if (C.free) { M.free = true; if (C.fit) { M.fit = C.fit; if (C.fit.span) { M.span = C.fit.span; } if (C.fit.F) { M.tq = 1; } } }
        if (C.kid !== C.id) { M.kid = C.kid; M.boxed = !!C.P.boxed; }
        M.need = C.need; M.lost = C.lost; M.xerr = C.xer; // v5.8 mgtpack: doğrulama (js/mgtlib.js verifyMogrt)
        if (C.cat === "text" && C.P.typo) { M.typo = true; }
        return M;
    };
    // Tek öğe (BridgeTalk / yapım projesi olmayan eski yol): kullanıcı projesinde kurulur, dışa aktarılır, geçici öğeler silinir
    MG.build = function (A) {
        if (APP !== "aftereffects") { throw new Fail("AE_ONLY"); }
        var K = MG.akey(A);
        if (!K.cat || !K.id) { throw new Fail("MGT_CAT", K.cat + ":" + K.id); }
        var path = MG.path(K.key);
        if (MG.isDir(new File(path))) { MG.fixLegacy(K.key); }
        var st0 = MG.stat(path);
        if (st0.ex && !A.force && MG.valid(st0)) { return "OK|skip|" + path + "|"; }
        var prev = null, pf = null, saved = false, C = null, err = null, r = "", sup = false;
        try { prev = app.project.activeItem; } catch (eP) { prev = null; }
        try { pf = app.project.file; } catch (ePf) { pf = null; }
        app.beginUndoGroup("FLUX: Premiere şablonu");
        try {
            C = MG.mk(A);
            // Belge: proje son kayıttan beri değiştiyse AE dışa aktarırken "kaydet" sorar: kayıtlı projede önce kaydedilir;
            // hiç kaydedilmemiş projede pencereler bastırılır (sorulursa dışa aktarma iptal olabilir -> MGT_UNSAVED)
            if (pf) { saved = MG.save(pf); if (!saved) { C.warns.push("MGT_NOSAVE"); } }
            if (!pf) { try { app.beginSuppressDialogs(); sup = true; } catch (eB) { sup = false; } }
            try { r = MG.xp(C, { wait: A.wait, pf: !!pf }); } finally { if (sup) { try { app.endSuppressDialogs(false); } catch (eE) { } } }
        } catch (e) { err = e; }
        finally {
            if (C) { MG.cleanup(C.before); }
            app.endUndoGroup();
            // Diskteki proje geçici öğeler olmadan yeniden kaydedilir (kullanıcının durumu)
            if (saved) { MG.save(pf); if (C) { C.warns.push("MGT_SAVED"); } }
            if (prev && prev instanceof CompItem) { try { prev.openInViewer(); } catch (eV) { } }
        }
        if (err) { throw err; }
        return saved && !/MGT_SAVED/.test(r) ? r + (/\|$/.test(r) ? "" : ",") + "MGT_SAVED" : r;
    };

    // ------------------------------------------------------------------
    //  v5.7 mgtbatch / v5.9 mgtpack2: GÖZETİMSİZ "Paketle" (Collect Files). TEK yapım projesi, öğe başına proje açma /
    //  kaydetme YOK, pencere YOK. Panel öğeleri küçük gruplar (parti) halinde yürütür:
    //   bprep  -> ilerleme günlüğü (progress.json) okunur; yarıda kalan öğe (running) "çökme şüphesi"; kullanıcı projesi sorusu
    //   bbegin -> (istenirse kullanıcı projesi TEK kez kaydedilir) kullanıcı projesi kapatılır, boş YAPIM projesi açılıp
    //             Folder.userData/FLUX/mogrt/_build/flux-build.aep olarak kaydedilir
    //   bmake  -> öğe yapım projesinde kurulur (komp + Temel Grafikler), kuyruğa alınır — dışa aktarılmaz
    //   bsave  -> partideki tüm kompların kurulmasından sonra yapım projesi BİR kez sessizce kaydedilir (dışa aktarma
    //             kaydet sormasın diye: Adobe belgesi)
    //   bexp   -> kuyruktaki komp .mogrt olarak dışa aktarılır (proje bu arada değişmez: soru çıkmaz)
    //   bflush -> partinin tüm geçici öğeleri silinir, app.purge; her MG.BN öğede yapım projesi kaydetmeden kapatılıp
    //             (DO_NOT_SAVE_CHANGES) yenisi açılır (bellek)
    //   bend   -> yapım projesi kaydetmeden kapatılır, kullanıcının proje dosyası varsa yeniden açılır
    //   bstat  -> günlük (panel: yarıda kalan paketleme notu)
    //   Çökme: günlükte running = öğe anahtarı kalır; yeniden başlatınca bprep bunu crash[anahtar]++ yapar, öğe bir kez daha
    //   denenir; ikinci çökmede (crash >= 2) bmake atlar ("OK|crashed|"). Önbellekte geçerli olan öğeler atlanır = kaldığı
    //   yerden devam. bitem = tek öğelik parti (geriye uyum).
    // ------------------------------------------------------------------
    MG.BN = 24;
    MG.bN = 0;
    MG.bq = [];
    MG.bdir = function () { return String(MG.mkdirs(MG.base() + "/FLUX/mogrt/_build").fsName).replace(/\\/g, "/"); };
    MG.bproj = function () { return MG.bdir() + "/flux-build.aep"; };
    MG.blog = function () { return MG.bdir() + "/progress.json"; };
    MG.bread = function () {
        var o = MG.manRead(MG.blog()) || {};
        if (!o.crash || typeof o.crash !== "object" || isArr(o.crash)) { o.crash = {}; }
        o.running = String(o.running || "");
        o.user = String(o.user || "");
        return o;
    };
    MG.bwrite = function (o) { o.v = 2; o.t = new Date().getTime(); return MG.writeText(MG.blog(), MG.str(o)); };
    MG.pfile = function () {
        var f = null;
        try { f = app.project.file; } catch (e) { f = null; }
        return f ? String(f.fsName).replace(/\\/g, "/") : "";
    };
    MG.same = function (a, b) { return String(a).replace(/\\/g, "/").toLowerCase() === String(b).replace(/\\/g, "/").toLowerCase(); };
    MG.inBuild = function () { var f = MG.pfile(); return !!f && MG.same(f, MG.bproj()); };
    MG.dirty = function () { try { var d = app.project.dirty; if (typeof d === "boolean") { return d; } } catch (e) { } return null; };
    MG.nItems = function () { try { return Number(app.project.numItems) || 0; } catch (e) { return 0; } };
    MG.sup = function (on) {
        try { if (on) { app.beginSuppressDialogs(); } else { app.endSuppressDialogs(false); } } catch (e) { }
    };
    MG.purge = function () {
        try { app.purge(PurgeTarget.ALL_CACHES); return true; } catch (e) { return false; }
    };
    // Etkin projeyi kaydetmeden kapatır (yapım projesi)
    MG.closeNS = function () {
        try { return app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES) !== false; } catch (e) { return false; }
    };
    // Yeni boş yapım projesi: aç + hemen kaydet (eski dosya silinir: üzerine yazma sorusu olmasın)
    MG.newBuild = function () {
        var bp = MG.bproj(), f = new File(bp);
        MG.sup(true);
        try {
            // v5.9.2: newProject değişmiş projede "kaydet?" sorar -> önce HER ZAMAN kaydetmeden kapatılır
            MG.closeNS();
            app.newProject();
            try { if (f.exists) { f.remove(); } } catch (eR) { }
            MG.saveTo(bp);
        } finally { MG.sup(false); }
        if (!MG.inBuild()) { throw new Fail("MGT_BPROJ", bp); }
        MG.bN = 0; MG.bq = [];
        return bp;
    };
    MG.bprep = function () {
        if (APP !== "aftereffects") { throw new Fail("AE_ONLY"); }
        var pr = MG.bread(), suspect = "", cur = MG.pfile(), inB = MG.inBuild(), d = MG.dirty(), n = MG.nItems();
        if (pr.running) {
            suspect = pr.running;
            pr.crash[suspect] = (Number(pr.crash[suspect]) || 0) + 1;
            pr.running = "";
            MG.bwrite(pr);
        }
        // Soru: kayıtlı ve değişmiş (ya da değişiklik bilinemiyor) proje; hiç kaydedilmemiş ama içi dolu proje
        var ask = !inB && ((!!cur && d !== false) || (!cur && n > 0));
        return { ask: ask, user: inB ? "" : cur, unsaved: !cur && n > 0, dirty: d, items: n, inBuild: inB, build: MG.bproj(),
            prev: pr.active ? pr.user : "", suspect: suspect, crash: pr.crash, newProject: typeof app.newProject === "function" };
    };
    MG.bstat = function () {
        var pr = MG.bread();
        return { active: !!pr.active, running: pr.running, total: Number(pr.total) || 0, done: Number(pr.done) || 0, crash: pr.crash, t: pr.t || 0 };
    };
    MG.bbegin = function (A) {
        if (APP !== "aftereffects") { throw new Fail("AE_ONLY"); }
        if (typeof app.newProject !== "function") { throw new Fail("MGT_API", "newProject"); }
        var pr = MG.bread(), cur = MG.pfile();
        if (!MG.inBuild()) {
            // v5.9.2 mgtpack3: PENCERE YOK (eskiden "Farklı kaydet" penceresi + "kaydet?" sorulu kapatma vardı)
            cur = MG.keepUser(A);
            // Çökme sonrası boş projeyle başlandıysa önceki oturumun kullanıcı projesi korunur
            if (cur || !pr.active) { pr.user = cur; }
        }
        pr.running = ""; pr.active = true; pr.started = new Date().getTime();
        if (A && Number(A.n) >= 0) { pr.total = Number(A.n) || 0; pr.done = Number(A.had) || 0; }
        MG.bwrite(pr);
        MG.newBuild();
        return { user: pr.user, build: MG.bproj() };
    };
    MG.bmark = function (key, ph) { var pr = MG.bread(); pr.running = key; pr.ph = ph; MG.bwrite(pr); };
    MG.bmake = function (A) {
        if (APP !== "aftereffects") { throw new Fail("AE_ONLY"); }
        if (!MG.inBuild()) { throw new Fail("MGT_BPROJ", MG.pfile()); }
        var K = MG.akey(A), key = K.key, pr = MG.bread(), C = null, err = null, rec = false;
        if ((Number(pr.crash[key]) || 0) >= 2) { return "OK|crashed|" + key + "|" + pr.crash[key]; }
        if (!A.force && MG.valid(MG.stat(MG.path(key)))) { return "OK|skip|" + MG.path(key) + "|"; }
        if (!MG.bq.length && MG.bN >= MG.BN) { MG.newBuild(); rec = true; }
        MG.bmark(key, "make");
        MG.sup(true);
        try { C = MG.mk(A); } catch (e) { err = e; }
        finally {
            MG.sup(false);
            pr = MG.bread(); pr.running = ""; MG.bwrite(pr);
        }
        if (err) { MG.purge(); throw err; }
        MG.bq.push(C);
        if (rec) { C.warns.push("MGT_RECYCLED"); }
        return "OK|made|" + key + "|" + H.uniq(C.warns).join(",");
    };
    MG.bsave = function () {
        if (APP !== "aftereffects") { throw new Fail("AE_ONLY"); }
        if (!MG.inBuild()) { throw new Fail("MGT_BPROJ", MG.pfile()); }
        if (!MG.bq.length) { return { saved: false, n: 0 }; }
        var ok = false;
        MG.sup(true);
        try { ok = MG.save(app.project.file); } finally { MG.sup(false); }
        return { saved: ok, n: MG.bq.length };
    };
    MG.bexp = function (A) {
        if (APP !== "aftereffects") { throw new Fail("AE_ONLY"); }
        if (!MG.inBuild()) { throw new Fail("MGT_BPROJ", MG.pfile()); }
        var key = String(A.key || ""), C = null, i, r = "", err = null, pr;
        for (i = 0; i < MG.bq.length; i++) { if (MG.bq[i].key === key && !MG.bq[i].done) { C = MG.bq[i]; break; } }
        if (!C) { throw new Fail("MGT_BQ", key); }
        MG.bmark(key, "exp");
        MG.sup(true);
        try { r = MG.xp(C, { wait: A.wait, canSave: true, pf: true }); } catch (e) { err = e; }
        finally {
            MG.sup(false);
            C.done = true;
            pr = MG.bread(); pr.running = "";
            if (!err) { delete pr.crash[key]; pr.done = (Number(pr.done) || 0) + 1; }
            MG.bwrite(pr);
        }
        if (err) { throw err; }
        return r;
    };
    // Partinin geçici öğeleri: yapım projesi yalnız FLUX'un kendi öğelerini tutar — hepsi silinir
    MG.bflush = function () {
        if (APP !== "aftereffects") { throw new Fail("AE_ONLY"); }
        var n = MG.bq.length, rm = 0;
        if (MG.inBuild()) { rm = MG.cleanup({}); }
        MG.bq = [];
        MG.bN += n;
        MG.purge();
        return { n: n, removed: rm, bN: MG.bN };
    };
    // Tek öğelik parti (geriye uyum: v5.7 panel / testler)
    MG.bitem = function (A) {
        var r = MG.bmake(A), rec = /MGT_RECYCLED/.test(r), x;
        if (!/^OK\|made\|/.test(r)) { return r; }
        try {
            MG.bsave();
            x = MG.bexp({ key: r.split("|")[2], wait: A.wait });
        } finally { MG.bflush(); }
        return rec && !/MGT_RECYCLED/.test(x) ? x + (/\|$/.test(x) ? "" : ",") + "MGT_RECYCLED" : x;
    };
    MG.bend = function () {
        if (APP !== "aftereffects") { throw new Fail("AE_ONLY"); }
        var pr = MG.bread(), u = pr.user, back = "";
        MG.bq = [];
        MG.sup(true);
        try {
            if (MG.inBuild()) { MG.closeNS(); }
            if (u && (new File(u)).exists) {
                try { app.open(new File(u)); back = MG.pfile(); } catch (eO) { back = ""; }
            }
        } finally { MG.sup(false); }
        try { var bf = new File(MG.bproj()); if (bf.exists && !MG.inBuild()) { bf.remove(); } } catch (eR) { }
        pr.running = ""; pr.active = false; pr.ended = new Date().getTime();
        MG.bwrite(pr);
        MG.bN = 0;
        return { user: u, reopened: back };
    };

    // ------------------------------------------------------------------
    //  v5.9.2 mgtpack3: PENCERESİZ, ÖĞE BAŞINA TEK ÇAĞRI "Paketle" (şimdilik yalnız yazılar; kapsam panelde js/mgtlib.js PACK.scope)
    //   Gerçek AE raporu (v5.9.1): After Effects sürekli klasör / kaydet penceresi açıyordu, hangi öğenin üretildiği görünmüyordu,
    //   birkaç öğeden sonra yanıt vermeyip çöküyordu. Kurallar:
    //   - Her şey YALNIZ ASCII bir hazırlık klasöründe: Folder.userData/FLUX/pack (Windows %APPDATA%\FLUX\pack; ASCII değilse
    //     Folder.temp, sonra herkese açık klasör). Yapım projesi oraya ASCII adla kaydedilir; HER dışa aktarmadan ÖNCE dosyalı
    //     app.project.save(File) (dosyasız kayıt yok: dosyasız kayıt "Farklı kaydet" penceresi açar).
    //   - exportAsMotionGraphicsTemplate hedefi hazırlık klasöründe anahtar adlı ASCII klasör; şablon adı ASCII (dosya adı ondan
    //     türer). Dönüş false ya da dosya yoksa öğe HATASI (pencere açabilecek hiçbir yedek yol yok).
    //   - Pencereler bastırılır (beginSuppressDialogs); proje kapatma YALNIZ DO_NOT_SAVE_CHANGES; yeni projeden önce kapatılır.
    //   - Kullanıcı projesi: değişmişse kendi dosyasına, hiç kaydedilmemiş + doluysa hazırlık klasörüne kaydedilir (pencere yok).
    //   - Çökme: öğeye başlamadan progress.json {cur: anahtar}; sonraki açılışta cur bitmemişse "çöktü" listesine girer ve
    //     atlanır (A.retry ile yeniden denenir). Her öğeden sonra öğeleri silinir + app.purge; her MG.PN öğede yapım projesi yenilenir.
    //   pprep -> pbegin -> pitem (öğe başına bir çağrı) ... -> pend (MG.pfinish; MG.pend Premiere tarafında başka iş) ; pstat (panel: yarıda kalan / çöken öğeler)
    // ------------------------------------------------------------------
    MG.PN = 6;
    MG.pN = 0;
    MG.TRA = { "ç": "c", "Ç": "C", "ğ": "g", "Ğ": "G", "ı": "i", "İ": "I", "ö": "o", "Ö": "O", "ş": "s", "Ş": "S", "ü": "u", "Ü": "U", "·": "-", "â": "a", "î": "i", "û": "u" };
    MG.isAscii = function (s) { return /^[\x20-\x7e]*$/.test(String(s)); };
    // ASCII dosya / şablon adı (Türkçe harfler karşılığına, diğerleri boşluk)
    MG.asc = function (s) {
        var t = String(s || ""), out = "", i, c;
        for (i = 0; i < t.length; i++) { c = t.charAt(i); out += MG.TRA.hasOwnProperty(c) ? MG.TRA[c] : c; }
        out = out.replace(/[^A-Za-z0-9 ._()\-]+/g, " ").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "").substring(0, 80);
        return out || "FLUX";
    };
    MG.tstamp = function () {
        var d = new Date(), z = function (n) { return (n < 10 ? "0" : "") + n; };
        return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + "-" + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds());
    };
    MG.isWin = function () { try { return /win/i.test(String($.os)); } catch (e) { return false; } };
    MG.pdirC = "";
    MG.pdir = function () {
        if (MG.pdirC) { try { if ((new Folder(MG.pdirC)).exists) { return MG.pdirC; } } catch (e0) { } }
        var c = [], i, p, first = "", F;
        try { c.push(String(Folder.userData.fsName)); } catch (e1) { }
        try { c.push(String(Folder.temp.fsName)); } catch (e2) { }
        c.push(MG.isWin() ? "C:/Users/Public" : "/Users/Shared");
        for (i = 0; i < c.length; i++) {
            if (!c[i] || c[i] === "undefined") { continue; }
            p = c[i].replace(/\\/g, "/").replace(/\/+$/, "") + "/FLUX/pack";
            if (!first) { first = p; }
            if (!MG.isAscii(p)) { continue; }
            F = MG.mkdirs(p);
            if (F.exists) { MG.pdirC = p; return p; }
        }
        MG.pdirC = first; MG.mkdirs(first);
        return first;
    };
    MG.pproj = function () { return MG.pdir() + "/flux-pack-build.aep"; };
    MG.plog = function () { return MG.pdir() + "/progress.json"; };
    MG.pread = function () {
        var o = MG.manRead(MG.plog()) || {};
        if (!isArr(o.done)) { o.done = []; }
        if (!isArr(o.crashed)) { o.crashed = []; }
        if (!o.failed || typeof o.failed !== "object" || isArr(o.failed)) { o.failed = {}; }
        o.cur = String(o.cur || ""); o.user = String(o.user || "");
        return o;
    };
    MG.pwrite = function (o) { o.v = 3; o.t = new Date().getTime(); return MG.writeText(MG.plog(), MG.str(o)); };
    MG.pull = function (a, k) { var out = [], i; for (i = 0; i < a.length; i++) { if (a[i] !== k) { out.push(a[i]); } } return out; };
    MG.pinBuild = function () { var f = MG.pfile(); return !!f && MG.same(f, MG.pproj()); };
    // Etkin projeyi verilen DOSYAYA kaydeder (dosyasız save() hiç çağrılmaz); dönüş false ya da dosya yoksa false
    MG.saveTo = function (f) {
        var F = null, r;
        try { F = typeof f === "string" ? new File(f) : f; } catch (e) { F = null; }
        if (!F) { return false; }
        try { r = app.project.save(F); } catch (e2) { return false; }
        if (r === false) { return false; }
        try { return !!(new File(String(F.fsName))).exists; } catch (e3) { return true; }
    };
    // Kullanıcı projesi: değişmişse (ya da istenirse) pencere açmadan kaydedilir, sonra kaydetmeden kapatılır. Dönüş: proje yolu
    MG.keepUser = function (A) {
        var cur = MG.pfile(), d = MG.dirty(), n = MG.nItems(), ok = true;
        if ((A && A.save) || d === true) {
            if (cur) { ok = MG.saveTo(app.project.file); }
            else if (n > 0) { ok = MG.saveTo(MG.pdir() + "/kurtarilan-proje-" + MG.tstamp() + ".aep"); }
            if (!ok) { throw new Fail("MGT_NOSAVE", cur || MG.pdir()); }
            cur = MG.pfile();
        }
        MG.closeNS();
        return cur;
    };
    // Yeni boş yapım projesi: (açık proje KAYDETMEDEN kapatılır) -> newProject -> ASCII yola dosyalı kayıt
    MG.pnew = function () {
        var bp = MG.pproj();
        MG.closeNS();
        app.newProject();
        try { var f = new File(bp); if (f.exists) { f.remove(); } } catch (eR) { }
        if (!MG.saveTo(bp) || !MG.pinBuild()) { throw new Fail("MGT_BPROJ", bp); }
        MG.pN = 0;
        return bp;
    };
    MG.pprep = function () {
        if (APP !== "aftereffects") { throw new Fail("AE_ONLY"); }
        var pr = MG.pread(), suspect = "", cur = MG.pfile(), inB = MG.pinBuild(), d = MG.dirty(), n = MG.nItems(), sd = MG.pdir();
        // Önceki çalışmada başlayıp bitmeyen öğe: After Effects çöktü / kapandı -> "çöktü" listesine (sonraki çalışmalar atlar)
        if (pr.cur && !inArr(pr.done, pr.cur)) {
            suspect = pr.cur;
            if (!inArr(pr.crashed, suspect)) { pr.crashed.push(suspect); }
        }
        if (pr.cur) { pr.cur = ""; MG.pwrite(pr); }
        var ask = !inB && ((!!cur && d !== false) || (!cur && n > 0));
        return { ask: ask, user: inB ? "" : cur, unsaved: !cur && n > 0, dirty: d, items: n, inBuild: inB, build: MG.pproj(), sdir: sd,
            ascii: MG.isAscii(sd), prev: pr.active ? pr.user : "", suspect: suspect, crashed: pr.crashed, failed: pr.failed,
            done: pr.done.length, newProject: typeof app.newProject === "function", pn: MG.PN };
    };
    MG.pbegin = function (A) {
        if (APP !== "aftereffects") { throw new Fail("AE_ONLY"); }
        if (typeof app.newProject !== "function") { throw new Fail("MGT_API", "newProject"); }
        A = A || {};
        var pr = MG.pread(), cur = "", rescued = "";
        MG.sup(true);
        try {
            if (!MG.pinBuild()) {
                var had = MG.pfile();
                cur = MG.keepUser(A);
                if (cur && !had) { rescued = cur; }
                // Çökme sonrası boş projeyle başlandıysa önceki oturumun kullanıcı projesi korunur
                if (cur || !pr.active) { pr.user = cur; }
            }
            if (A.fresh) { pr.done = []; pr.failed = {}; }
            pr.cur = ""; pr.active = true; pr.started = new Date().getTime();
            MG.pwrite(pr);
            MG.pnew();
        } finally { MG.sup(false); }
        return { user: pr.user, rescued: rescued, build: MG.pproj(), sdir: MG.pdir(), crashed: pr.crashed };
    };
    // Dışa aktar: hazırlık klasöründe anahtar adlı boş klasöre -> <pack>/out/<anahtar>.mogrt + önbelleğe <anahtar>.mogrt (+ .json)
    MG.xp3 = function (C, A) {
        var sd = MG.pdir(), key = C.key, stP = sd + "/x/" + key, outP = sd + "/out/" + key + ".mogrt", stage, ok = null, xerr = "", out, st, M, i, dst, o;
        MG.rmdir(new Folder(stP)); stage = MG.mkdirs(stP); MG.mkdirs(sd + "/out");
        try {
            try { ok = C.tpl.exportAsMotionGraphicsTemplate(true, String(stage.fsName)); } catch (eX) { xerr = String(eX); }
            C.tpl = null; // AE 25.1: dışa aktarmadan sonra komp nesnesi geçersiz olabilir
            if (ok === false || xerr) { throw new Fail("MGT_EXPORT", "dönüş " + ok + (xerr ? ", hata " + xerr : "")); }
            out = MG.waitOut(stage, A && A.wait);
            if (!out) { throw new Fail("MGT_EXPORT", "dönüş " + ok + ", klasörde .mogrt yok (" + stage.fsName + ")"); }
            dst = [outP, C.path];
            for (i = 0; i < dst.length; i++) {
                try { o = new File(dst[i]); if (o.exists) { if (MG.isDir(o)) { MG.rmdir(o); } else { o.remove(); } } } catch (eO) { }
                if (!out.copy(dst[i])) { throw new Fail("MGT_EXPORT", "kopyalanamadı: " + dst[i]); }
            }
            st = MG.stat(C.path);
            if (!MG.valid(st)) { MG.drop(key); throw new Fail("MGT_BAD", key + " — " + MG.desc(st)); }
            M = MG.meta(C, st);
            MG.writeText(MG.path(key, ".json"), MG.str(M));
            MG.writeText(sd + "/out/" + key + ".json", MG.str(M));
            MG.manCache[key] = M;
        } catch (e) {
            try { var fe = new File(C.path); if (fe.exists && !MG.valid(MG.stat(C.path))) { MG.drop(key); } } catch (eD) { }
            MG.rmdir(new Folder(stP));
            throw e;
        }
        MG.rmdir(new Folder(stP));
        return "OK|built|" + C.path + "|" + H.uniq(C.warns).join(",");
    };
    // TEK öğe = TEK çağrı (panel döngüsü yürütür; arayüz her öğeden sonra güncellenir, After Effects nefes alır)
    MG.pitem = function (A) {
        if (APP !== "aftereffects") { throw new Fail("AE_ONLY"); }
        if (!MG.pinBuild()) { throw new Fail("MGT_BPROJ", MG.pfile()); }
        A = A || {};
        var K = MG.akey(A), key = K.key, pr = MG.pread(), C = null, err = null, r = "", rec = false;
        if (inArr(pr.crashed, key)) {
            if (!A.retry) { return "OK|crashed|" + key + "|"; }
            pr.crashed = MG.pull(pr.crashed, key);
        }
        if (!A.force && MG.valid(MG.stat(MG.path(key)))) { return "OK|skip|" + MG.path(key) + "|"; }
        if (MG.pN >= MG.PN) { MG.sup(true); try { MG.pnew(); } finally { MG.sup(false); } rec = true; }
        // Başlamadan ÖNCE: çökerse bir sonraki açılışta bu öğe "çöktü" sayılır
        pr.cur = key; MG.pwrite(pr);
        A.asc = true;
        MG.sup(true);
        try {
            C = MG.mk(A);
            // Dışa aktarma kaydedilmemiş projede "kaydet?" sorar: önce yapım projesi DOSYASINA kaydedilir
            if (!MG.saveTo(MG.pproj())) { throw new Fail("MGT_NOSAVE", MG.pproj()); }
            r = MG.xp3(C, A);
        } catch (e) { err = e; }
        finally {
            if (C) { C.tpl = null; }
            if (MG.pinBuild()) { MG.cleanup({}); }
            MG.purge();
            MG.pN++;
            MG.sup(false);
            pr = MG.pread(); pr.cur = "";
            if (!err) { if (!inArr(pr.done, key)) { pr.done.push(key); } delete pr.failed[key]; }
            else { pr.failed[key] = err instanceof Fail ? String(err.code) : "EX"; }
            MG.pwrite(pr);
        }
        if (err) { throw err; }
        return rec ? r + (/\|$/.test(r) ? "" : ",") + "MGT_RECYCLED" : r;
    };
    MG.pfinish = function () {
        if (APP !== "aftereffects") { throw new Fail("AE_ONLY"); }
        var pr = MG.pread(), u = pr.user, back = "";
        MG.sup(true);
        try {
            if (MG.pinBuild()) { MG.closeNS(); }
            if (u && (new File(u)).exists) {
                try { app.open(new File(u)); back = MG.pfile(); } catch (eO) { back = ""; }
            }
        } finally { MG.sup(false); }
        try { var bf = new File(MG.pproj()); if (bf.exists && !MG.pinBuild()) { bf.remove(); } } catch (eR) { }
        pr.cur = ""; pr.active = false; pr.ended = new Date().getTime();
        MG.pwrite(pr);
        MG.pN = 0;
        return { user: u, reopened: back, crashed: pr.crashed, failed: pr.failed, sdir: MG.pdir() };
    };
    MG.pstat = function () {
        var pr = MG.pread();
        return { active: !!pr.active, cur: pr.cur, done: pr.done.length, crashed: pr.crashed, failed: pr.failed, sdir: MG.pdir(), t: pr.t || 0 };
    };
    // ------------------------------------------------------------------
    //  PREMIERE PRO: yerleştirme
    // ------------------------------------------------------------------
    MG.selClips = function (seq) {
        var sel = [], clips = [], i;
        try { sel = seq.getSelection() || []; } catch (e) { sel = []; }
        for (i = 0; i < sel.length; i++) {
            try {
                var it = sel[i], mt = "";
                if (!it || !it.start || !it.end) { continue; }
                try { mt = String(it.mediaType || ""); } catch (eM) { mt = ""; }
                if (mt !== "Audio") { clips.push(it); }
            } catch (eS) { }
        }
        return clips;
    };
    // İz nesneleri her erişimde yeni sarmalayıcı olabilir: kimlik (id + ad) ile karşılaştır
    MG.trackIdx = function (seq, tr) {
        var i, v, n = seq.videoTracks.numTracks;
        for (i = 0; i < n; i++) { v = seq.videoTracks[i]; if (v === tr) { return i; } }
        for (i = 0; i < n; i++) {
            v = seq.videoTracks[i];
            try { if (v.id !== undefined && v.id === tr.id && String(v.name) === String(tr.name)) { return i; } } catch (e) { }
        }
        return n - 1;
    };
    MG.locked = function (tr) { try { return !!(tr && tr.isLocked && tr.isLocked()); } catch (e) { return false; } };
    // Tüm video izlerindeki kliplerin kimlikleri (importMGT'nin eklediği yeni klibi bulmak için)
    MG.snap = function (seq) {
        var s = { ids: {}, n: [], t: 0 }, i, j, tr, c;
        for (i = 0; i < seq.videoTracks.numTracks; i++) {
            tr = seq.videoTracks[i]; s.n.push(tr.clips.numItems);
            for (j = 0; j < tr.clips.numItems; j++) { c = tr.clips[j]; try { s.ids[String(c.nodeId)] = 1; } catch (e) { } }
        }
        return s;
    };
    // importMGT dönüşü (TrackItem) ya da HERHANGİ bir izde önceki anlık görüntüde olmayan klip
    MG.newClip = function (seq, s, r) {
        var i, j, tr, c, nid;
        if (r && typeof r === "object") {
            try { if (r.start && r.end && (r.nodeId === undefined || !s.ids[String(r.nodeId)])) { return r; } } catch (eR) { }
        }
        for (i = 0; i < seq.videoTracks.numTracks; i++) {
            tr = seq.videoTracks[i];
            for (j = 0; j < tr.clips.numItems; j++) {
                c = tr.clips[j];
                try { nid = c.nodeId; } catch (eN) { nid = undefined; }
                if (nid !== undefined && nid !== null && String(nid) !== "" && !s.ids[String(nid)]) { return c; }
            }
            // nodeId okunamıyorsa: klip sayısı artan iz
            if (i < s.n.length && tr.clips.numItems > s.n[i]) {
                for (j = 0; j < tr.clips.numItems; j++) { try { if (tr.clips[j].nodeId === undefined) { return tr.clips[j]; } } catch (eU) { } }
            }
        }
        return null;
    };
    // Hedef iz: imleçte boş ve kilitsiz; yoksa QE ile yeni iz
    MG.pickTrack = function (seq, clips, t, d, warns) {
        var tr = PR.clipTrack(seq, clips, t, d, warns), i, n;
        if (!MG.locked(tr) && PR.trackFree(tr, t, d)) { return tr; }
        n = seq.videoTracks.numTracks;
        for (i = n - 1; i >= 0; i--) { if (!MG.locked(seq.videoTracks[i]) && PR.trackFree(seq.videoTracks[i], t, d)) { return seq.videoTracks[i]; } }
        try { app.enableQE(); qe.project.getActiveSequence().addTracks(1, n, 0); } catch (eQ) { }
        if (seq.videoTracks.numTracks > n && !MG.locked(seq.videoTracks[seq.videoTracks.numTracks - 1])) { return seq.videoTracks[seq.videoTracks.numTracks - 1]; }
        if (!MG.locked(tr)) { return tr; }
        for (i = n - 1; i >= 0; i--) { if (!MG.locked(seq.videoTracks[i])) { warns.push("CLIP_NOTRACK"); return seq.videoTracks[i]; } }
        throw new Fail("MGT_LOCKED");
    };
    MG.audioIdx = function (seq) {
        var i, n = 0;
        try { n = seq.audioTracks.numTracks; } catch (e) { n = 0; }
        for (i = 0; i < n; i++) { if (!MG.locked(seq.audioTracks[i])) { return i; } }
        return 0;
    };
    // Belgelenen imza: importMGT(yol, zaman TİK DİZGESİ, video izi 0 tabanlı, ses izi 0 tabanlı) -> TrackItem.
    // Bazı sürümlerde boş döner / sessizce eklemez: sırayla farklı biçimler denenir.
    MG.tries = function (seq, f, t, vi) {
        var fps = PR.fps(seq), tb = 0, a = [], p0 = String(f.fsName), alt;
        try { tb = parseFloat(seq.timebase); } catch (e) { tb = 0; }
        var tk = String(PR.T(t).ticks), fr = tb > 0 ? MG.digits(Math.round(t * fps) * tb) : tk;
        a.push(["A", p0, tk, vi, 0]);
        a.push(["B", p0, fr, vi, MG.audioIdx(seq)]);
        alt = p0.indexOf("\\") >= 0 ? p0.replace(/\\/g, "/") : (/^[A-Za-z]:\//.test(p0) ? p0.replace(/\//g, "\\") : "");
        if (alt) { a.push(["C", alt, fr, vi, 0]); }
        a.push(["D", p0, fr, vi, 0]);
        return a;
    };
    // Şablon sekanstan farklı boyuttaysa: kadraja sığdır (Hareket › Ölçek); oran farklıysa ayrı uyarı
    // v5.9 mgtpack2: boyuttan bağımsız şablon (M.free) sekansa göre YENİDEN ÜRETİLMEZ ve büyütülmez: ortaya gelir, yalnız
    //   sekanstan büyükse sığacak kadar küçültülür. Tuvalin genişliğini kaplayan şablon (M.span "w": reklam bandı) sekans
    //   genişliğine ölçeklenip alta oturtulur (Premiere Konum 0–1 oranı). Eski boyutlu şablonlar eski kural (her zaman sığdır).
    // v5.9.4 mgtq: ölçek / konum hesabı (saf; testler için ayrı). Dönüş {k: ölçek, p: [x, y] Premiere Konum (0–1) | null}
    //   Yazı şablonu (M.tq ya da yazı türünde boyuttan bağımsız eski şablon): MOV / önizleme ile aynı ekran boyu —
    //   k = (sekansın kısa kenarı / 1080) / (tasarım birimi kd x şablonun kendi sığdırması fc), en geniş yazı sekans genişliğinin
    //   F oranını (0.88 / tipografi 0.86) aşarsa küçültülür; ayrıca yükseklikte %92 sınırı. İçeriğin duruş merkezi sekansın ortasına.
    MG.placeMath = function (sw, sh, M) {
        var W = Number(M.W), Hh = Number(M.H), f = M.fit || {}, k, F, tw, th, b, bx, by, p = null;
        if (!(sw > 0) || !(sh > 0) || !(W > 0) || !(Hh > 0)) { return null; }
        var isText = M.tq || (String(M.cat || "") === "text" && M.free);
        if (!isText) { return null; }
        // v5.18: 3840 tuval + ana ölçekte vk katı: tuval kadrajı kaplar, yazının boyu "Ölçek" ile verilir (Hareket > Ölçek 2 kata kadar net)
        if (Number(f.vk) > 0) {
            k = Math.min(sw, sh * 16 / 9) / W;
            return { k: Math.round(k * 10000) / 10000, p: null, z: Math.round(clamp(50 * (Math.min(sw, sh) / MG.TQ.REF) / k, 10, 1000) * 10) / 10 };
        }
        F = Number(f.F) || (M.typo ? MG.TQ.F_TYPO : MG.TQ.F_TEXT);
        b = isArr(f.b) && f.b.length === 4 ? f.b : null;
        tw = Number(f.tw) || (b ? b[2] - b[0] : W); th = Number(f.th) || (b ? b[3] - b[1] : Hh);
        if (b && String(M.cat || "") === "counter") { tw = b[2] - b[0]; th = b[3] - b[1]; } // v6.16: sayaçta çerçeve / ok / halka da sığsın
        if (!M.tq) { b = null; } // eski şablon: kutu tuval koordinatında (komp ortası zaten içeriğin ortası)
        k = (Math.min(sw, sh) / MG.TQ.REF) / ((Number(f.kd) || 1) * (Number(f.fc) || 1));
        if (tw > 0 && tw * k > F * sw) { k = F * sw / tw; }
        if (th > 0 && th * k > 0.92 * sh) { k = 0.92 * sh / th; }
        if (b) {
            bx = (b[0] + b[2]) / 2; by = (b[1] + b[3]) / 2;
            if (Math.abs(bx - W / 2) > 0.5 || Math.abs(by - Hh / 2) > 0.5) { p = [0.5 + (W / 2 - bx) * k / sw, 0.5 + (Hh / 2 - by) * k / sh]; }
        }
        return { k: Math.round(k * 10000) / 10000, p: p };
    };
    MG.fitFree = function (seq, ti, M, warns) {
        var sw = Number(seq.frameSizeHorizontal), sh = Number(seq.frameSizeVertical), W = Number(M.W), Hh = Number(M.H), k = 1, m, sp, pp;
        if (!(sw > 0) || !(sh > 0) || !(W > 0) || !(Hh > 0)) { return; }
        var PM = MG.placeMath(sw, sh, M);
        if (PM) {
            try { m = PR.motion(ti); } catch (eM0) { m = null; }
            if (!m) { return; }
            if (Math.abs(PM.k - 1) > 0.001) {
                try { sp = PR.param(m, PR.N_SCALE, 1); if (sp) { sp.setValue(Math.round(PM.k * 1000) / 10, true); } } catch (eS0) { }
            }
            try { pp = PR.param(m, PR.N_POS, 0); if (pp) { pp.setValue(PM.p || [0.5, 0.5], true); } } catch (eP0) { }
            if (PM.z && Math.abs(PM.z - 100) > 0.5) { MG.applyCx(ti, [{ n: "Ölçek", a: "n", v: PM.z, key: "" }], warns); }
            return;
        }
        if (M.span === "w") { k = sw / W; if (Hh * k > sh) { k = sh / Hh; } }
        else { k = Math.min(1, sw / W, sh / Hh); }
        try { m = PR.motion(ti); } catch (eM) { m = null; }
        if (!m) { return; }
        if (Math.abs(k - 1) > 0.01) {
            try { sp = PR.param(m, PR.N_SCALE, 1); if (sp) { sp.setValue(Math.round(k * 1000) / 10, true); warns.push("MGT_SCALED"); } } catch (eS) { }
        }
        if (M.span === "w") {
            try { pp = PR.param(m, PR.N_POS, 0); if (pp) { pp.setValue([0.5, Math.max(0, 1 - (Hh * k / 2) / sh)], true); } } catch (eP) { }
        }
    };
    MG.fit = function (seq, ti, M, warns) {
        if (!ti || !M || !M.W || !M.H) { return; }
        if (M.free) { MG.fitFree(seq, ti, M, warns); return; }
        var sw = Number(seq.frameSizeHorizontal), sh = Number(seq.frameSizeVertical), k = Math.min(sw / M.W, sh / M.H);
        if (!(k > 0) || Math.abs(k - 1) <= 0.01) { return; }
        try {
            var m = PR.motion(ti), sp = m ? PR.param(m, PR.N_SCALE, 1) : null;
            if (sp) { sp.setValue(Math.round(k * 1000) / 10, true); warns.push(Math.abs(sw / sh - M.W / M.H) > 0.01 ? "MGT_FIT" : "MGT_SCALED"); }
        } catch (eS) { }
    };
    MG.pend = null;
    MG.place = function (A) {
        if (APP !== "premierepro") { throw new Fail("PR_ONLY"); }
        var seq = app.project.activeSequence;
        if (!seq) { throw new Fail("NO_SEQ"); }
        var key = String(A.key || ""), path = MG.path(key), st = MG.stat(path);
        if (key && st.dir) { MG.fixLegacy(key); st = MG.stat(path); }
        // v5.6 mgtlib: kullanıcı önbelleğinde geçerli dosya yoksa paketli kütüphane (salt okunur)
        if (key && !MG.valid(st)) {
            var FD = MG.find(key);
            if (FD.lib) { if (st.ex && !st.dir) { MG.drop(key); } path = FD.path; st = FD.st; }
        } else if (key) {
            // v5.9.6 mgtfont: geçerli ama yamasız önbellek kopyası + yamalı paketli kopya -> paketli (önbellek SİLİNMEZ)
            var FD2 = MG.find(key);
            if (FD2.lib && FD2.fe) { path = FD2.path; st = FD2.st; }
        }
        if (!key || !st.ex) { throw new Fail("MGT_MISSING", key); }
        if (!MG.valid(st)) { MG.drop(key); throw new Fail("MGT_BAD", key + " — " + MG.desc(st)); }
        if (typeof seq.importMGT !== "function") { throw new Fail("MGT_API_PR"); }
        var warns = [], t = PR.ph(seq), M = MG.man(key), f = new File(path), k;
        if (t < 0) { t = 0; }
        var d = Number(A.dur) || (M && Number(M.dur)) || 5;
        var clips = MG.selClips(seq), tr = MG.pickTrack(seq, clips, t, d, warns), vi = MG.trackIdx(seq, tr);
        var s0 = MG.snap(seq), tries = MG.tries(seq, f, t, vi), log = [], ti = null;
        for (k = 0; k < tries.length && !ti; k++) {
            var a = tries[k], r = null, e = "";
            try { r = seq.importMGT(a[1], a[2], a[3], a[4]); } catch (eI) { r = null; e = String(eI); }
            ti = MG.newClip(seq, s0, r);
            log.push(a[0] + "(" + a[3] + "," + a[4] + ")=" + (e ? "hata " + e : (r ? "TrackItem" : String(r))) + (ti ? " +klip" : ""));
        }
        var pv = "";
        try { pv = String(app.version); } catch (eV) { pv = "?"; }
        if (!ti) {
            // Premiere klibi betik döndükten sonra ekleyebilir: panel kısa süre sonra 'seek' ile yeniden bakar
            MG.pend = { key: key, s: s0, seq: String(seq.sequenceID || seq.name || ""), writes: A.writes || null };
            throw new Fail("MGT_IMPORT", key + " — " + MG.desc(st) + ", Premiere " + pv + ", iz V" + (vi + 1) + (MG.locked(tr) ? " (kilitli)" : "") +
                ", imleç " + (Math.round(t * 100) / 100) + " sn, denemeler: " + log.join("; "));
        }
        MG.pend = null;
        if (k > 1) { warns.push("MGT_RETRY"); }
        MG.fit(seq, ti, M, warns);
        var cxf = MG.applyCx(ti, A.writes, warns);
        try { ti.setSelected(true, true); } catch (eSel) { }
        return "OK|1|" + H.uniq(warns).join(",") + cxf;
    };
    // v5.6 mgtlib: eklenen şablon klibine Premiere Özelleştir değerleri (panel js/mgtlib.js FluxMgtLib.mapCx üretir).
    //   writes: [{n: özellik adı (Temel Grafikler), a: "x"|"font"|"fs"|"c"|"n"|"b"|"t", v: değer, key: cx anahtarı}]
    //   Ad -> getMGTComponent().properties dizini çözülür, yazma MG.writeMc (Özelleştir'in M:<i>:<alan> yolu).
    //   Dönüş: "" ya da "|cxfail=<anahtar,anahtar>" (yazılamayan cx anahtarları; panel MGT_CX_PART uyarısına çevirir)
    MG.applyCx = function (ti, writes, warns) {
        if (!writes || !isArr(writes) || !writes.length) { return ""; }
        var mc = MG.mgc(ti), idx = {}, W = [], bad = [], i, n = 0, nm, w;
        try { n = mc ? mc.properties.numItems : 0; } catch (eN) { n = 0; }
        for (i = 0; i < n; i++) { try { nm = String(mc.properties[i].displayName); if (idx[nm] === undefined) { idx[nm] = i; } } catch (eD) { } }
        for (i = 0; i < writes.length; i++) {
            w = writes[i] || {};
            if (!mc || idx[String(w.n)] === undefined) { if (w.key && !inArr(bad, String(w.key))) { bad.push(String(w.key)); } continue; }
            W.push({ id: "M:" + idx[String(w.n)] + ":" + String(w.a || ""), v: w.v, key: w.key });
        }
        var R = mc ? MG.writeMc(mc, W, warns) : { fail: [] };
        for (i = 0; i < R.fail.length; i++) { if (R.fail[i].key && !inArr(bad, String(R.fail[i].key))) { bad.push(String(R.fail[i].key)); } }
        return bad.length ? "|cxfail=" + bad.join(",").replace(/\|/g, "_") : "";
    };
    // Gecikmeli eklenen şablon klibi (MGT_IMPORT'tan sonra panel çağırır)
    MG.seek = function () {
        if (APP !== "premierepro") { throw new Fail("PR_ONLY"); }
        var seq = app.project.activeSequence, P0 = MG.pend, warns = ["MGT_LATE"];
        if (!seq || !P0) { throw new Fail("MGT_IMPORT", "seek"); }
        var ti = MG.newClip(seq, P0.s, null);
        if (!ti) { throw new Fail("MGT_IMPORT", P0.key + " — gecikmeli de eklenmedi"); }
        MG.pend = null;
        MG.fit(seq, ti, MG.man(P0.key), warns);
        var cxf = MG.applyCx(ti, P0.writes, warns);
        try { ti.setSelected(true, true); } catch (eSel) { }
        return "OK|1|" + H.uniq(warns).join(",") + cxf;
    };
    // After Effects açıksa eksik şablonu BridgeTalk ile ürettir (yanıt beklenmez; panel önbellek dosyasını yoklar)
    MG.bt = function (A) {
        if (typeof BridgeTalk === "undefined" || !BridgeTalk.isRunning) { throw new Fail("MGT_NOBT"); }
        var run = false;
        try { run = !!BridgeTalk.isRunning("aftereffects"); } catch (e) { run = false; }
        if (!run) { throw new Fail("MGT_NOAE"); }
        var ext = String(A.ext || "").replace(/\\/g, "/"), mods = A.mods || [], i, body = [];
        var q = function (nm) { return MG.q(ext + "/jsx/" + nm + ".jsx"); };
        body.push("(function () { try {");
        body.push("if (typeof Moraj !== 'object' || !Moraj || String(Moraj.version) !== " + MG.q(String(A.ver || "")) + ") { $.evalFile(" + q("host") + "); }");
        for (i = 0; i < mods.length; i++) {
            if (!/^[a-z0-9]+$/.test(String(mods[i]))) { continue; }
            body.push("if (Moraj.has(" + MG.q(mods[i]) + ") !== '1') { try { $.evalFile(" + q(mods[i]) + "); } catch (e" + i + ") { } }");
        }
        body.push("if (Moraj.has('mogrt') !== '1') { $.evalFile(" + q("mogrt") + "); }");
        body.push("return Moraj.mgt('build', " + MG.str(A.build || {}) + ");");
        body.push("} catch (e) { return 'ERR|EX|' + e; } })();");
        var b = new BridgeTalk();
        b.target = "aftereffects";
        b.body = body.join("\n");
        b.onError = function () { };
        var ok = false;
        try { ok = b.send(); } catch (eS) { ok = false; }
        if (ok === false) { throw new Fail("MGT_NOAE"); }
        return "OK|sent|";
    };

    // ------------------------------------------------------------------
    //  PREMIERE PRO: "İç içe" yedeği (After Effects / şablon yokken). Seçili Premiere klipleri (yazı, grafik, logo)
    //  iç içe sekansa alınır (Adobe belgesindeki nestSelection örneği: giriş/çıkış + createSubsequence + overwriteClip),
    //  içindeki her parça Premiere'in kendi anahtar kareleriyle (Hareket, Opaklık; QE ile Gauss Bulanıklığı, Kırp)
    //  canlandırılır. Seçim yoksa Premiere'in yerleşik yazı şablonu (Premiere'de yapılmış .mogrt, ör. Basic Title)
    //  eklenir: yazı Premiere'de tamamen düzenlenebilir, her sekans boyutunda çalışır.
    //  AE yazı efekti -> Premiere karşılığı (PR.OWN izleri + aşağıdaki Kırp ekleri):
    // ------------------------------------------------------------------
    MG.EQ = {
        typewriter: { crop: ["r", 85, 0] }, mask_reveal: { crop: ["t", 56, 0] }, word_slide: { crop: ["r", 90, 0] },
        rise_line: { crop: ["t", 56, 0] }
    };
    MG.FX_CROP = [["Crop", "Kırp", "Kırpma"], "AE.ADBE Clip", /^(crop|kırp(ma)?)$/i];
    MG.CROP_N = { l: ["Left", "Sol"], t: ["Top", "Üst"], r: ["Right", "Sağ"], b: ["Bottom", "Alt"] };
    MG.CROP_I = { l: 0, t: 1, r: 2, b: 3 };
    // Premiere'in yerleşik / kullanıcının yazı şablonları arasında Premiere'de yapılmış bir başlık .mogrt'si
    MG.nativeTpl = function () {
        var roots = [], ap = "", i, j, fs2, st, nm, best = null, bs = 9;
        try { ap = String(app.path || "").replace(/\\/g, "/").replace(/\/$/, ""); } catch (e) { ap = ""; }
        if (ap) { roots.push(ap + "/Essential Graphics", ap + "/Contents/Essential Graphics", ap.replace(/\/[^\/]*$/, "") + "/Essential Graphics"); }
        roots.push(MG.base() + "/Adobe/Common/Motion Graphics Templates");
        for (i = 0; i < roots.length; i++) {
            var F = new Folder(roots[i]);
            if (!F.exists) { continue; }
            try { fs2 = F.getFiles("*.mogrt") || []; } catch (eF) { fs2 = []; }
            for (j = 0; j < fs2.length; j++) {
                if (MG.isDir(fs2[j])) { continue; }
                nm = MG.dname(fs2[j]);
                var sc = /basic title|temel başlık/i.test(nm) ? 0 : (/title|başlık|text|yazı/i.test(nm) ? 1 : 2);
                if (sc >= bs) { continue; }
                st = MG.stat(fs2[j].fsName);
                if (MG.valid(st) && st.kind === "pr") { best = fs2[j].fsName; bs = sc; }
            }
            if (bs === 0) { break; }
        }
        return best ? String(best) : "";
    };
    MG.clipsOf = function (sq) {
        var r = [], i, j, tr;
        for (i = 0; i < sq.videoTracks.numTracks; i++) { tr = sq.videoTracks[i]; for (j = 0; j < tr.clips.numItems; j++) { r.push(tr.clips[j]); } }
        return r;
    };
    MG.findItem = function (V, t, fps, pi) {
        var j, c;
        for (j = 0; j < V.clips.numItems; j++) {
            c = V.clips[j];
            try { if (Math.abs(c.start.seconds - t) < 1 / fps && (!pi || !c.projectItem || String(c.projectItem.nodeId) === String(pi.nodeId))) { return c; } } catch (e) { }
        }
        return null;
    };
    // Seçili parçaları iç içe sekansa alır; başarısızsa null (parçalar yerinde kalır)
    MG.makeNest = function (seq, parts, s0, e0, nm, fps, warns) {
        if (typeof seq.createSubsequence !== "function") { return null; }
        var VT = seq.videoTracks, AT = seq.audioTracks, keep = {}, top = 0, i, tg = [], ta = [], oi = null, oo = null, sub = null, na = 0;
        for (i = 0; i < parts.length; i++) { var x = PR.trackIdx(seq, parts[i]); if (x >= 0) { keep[x] = 1; top = Math.max(top, x); } }
        try { na = AT.numTracks; } catch (eA) { na = 0; }
        for (i = 0; i < VT.numTracks; i++) { try { tg.push(!!VT[i].isTargeted()); VT[i].setTargeted(!!keep[i], false); } catch (e1) { tg.push(null); } }
        for (i = 0; i < na; i++) { try { ta.push(!!AT[i].isTargeted()); AT[i].setTargeted(false, false); } catch (e2) { ta.push(null); } }
        try { oi = seq.getInPointAsTime(); oo = seq.getOutPointAsTime(); } catch (e3) { }
        try { seq.setInPoint(s0); seq.setOutPoint(e0); sub = seq.createSubsequence(false); } catch (e4) { sub = null; }
        try { if (oi) { seq.setInPoint(oi.seconds); } if (oo) { seq.setOutPoint(oo.seconds); } } catch (e5) { }
        for (i = 0; i < tg.length; i++) { if (tg[i] !== null) { try { VT[i].setTargeted(tg[i], false); } catch (e6) { } } }
        for (i = 0; i < ta.length; i++) { if (ta[i] !== null) { try { AT[i].setTargeted(ta[i], false); } catch (e7) { } } }
        var pi = null;
        try { pi = sub ? sub.projectItem : null; } catch (e8) { pi = null; }
        if (!sub || !pi) { return null; }
        try { sub.name = nm; } catch (e9) { }
        // İç sekansta seçilmemiş içerik (aynı izlerde aralığa giren klipler) kaldırılır
        var inner = MG.clipsOf(sub), j, k, hit;
        for (j = 0; j < inner.length; j++) {
            hit = false;
            for (k = 0; k < parts.length && !hit; k++) {
                try { hit = String(inner[j].name) === String(parts[k].name) && Math.abs(inner[j].start.seconds + s0 - parts[k].start.seconds) < 1 / fps; } catch (eH) { hit = false; }
            }
            if (!hit) { try { inner[j].remove(false, false); } catch (eR) { } }
        }
        for (k = 0; k < parts.length; k++) { try { parts[k].remove(false, false); } catch (eP) { warns.push("MGT_NEST_KEEP"); } }
        var V = VT[top], ok = false;
        try { V.overwriteClip(pi, PR.T(s0).ticks); ok = true; } catch (eO) { }
        if (!ok) { try { V.overwriteClip(pi, s0); ok = true; } catch (eO2) { } }
        return { sub: sub, item: ok ? MG.findItem(V, s0, fps, pi) : null };
    };
    // ownAnim'e verilen sekans vekili: iç sekansın boyutu / izleri, oynatma imleci parçanın gecikmeli başlangıcı
    MG.px = function (sq, ph) {
        return { frameSizeHorizontal: sq.frameSizeHorizontal, frameSizeVertical: sq.frameSizeVertical, timebase: sq.timebase,
            videoTracks: sq.videoTracks, getPlayerPosition: function () { return PR.T(ph); }, _sq: sq };
    };
    MG.cropAnim = function (sq, clip, spec, w, fps, warns) {
        var c = PR.addFx(sq, clip, MG.FX_CROP);
        if (!c) { warns.push("NO_QE_FX"); return; }
        var p = PR.param(c, MG.CROP_N[spec[0]], MG.CROP_I[spec[0]]);
        if (!p) { return; }
        for (var i = 0; i < w.W.length; i++) {
            var W = w.W[i], out = W[2];
            PR.tween(p, PR.mt(clip, W[0]), PR.mt(clip, W[0] + w.D * 0.8), out ? spec[2] : spec[1], out ? spec[1] : spec[2], out ? "accel" : "decel", false, fps);
        }
    };
    MG.nest = function (A) {
        if (APP !== "premierepro") { throw new Fail("PR_ONLY"); }
        var seq = app.project.activeSequence;
        if (!seq) { throw new Fail("NO_SEQ"); }
        var P = A.P || {}, id = String(P.id || A.id || ""), fps = PR.fps(seq), warns = [], t = PR.ph(seq), parts = [], sel = MG.selClips(seq), i;
        if (t < 0) { t = 0; }
        for (i = 0; i < sel.length; i++) { if (PR.motion(sel[i])) { parts.push(sel[i]); } }
        if (!parts.length) {
            var np = A.tpl ? String(A.tpl) : MG.nativeTpl();
            if (!np || !MG.valid(MG.stat(np)) || typeof seq.importMGT !== "function") { throw new Fail("MGT_NEST_SRC", np); }
            var tr0 = MG.pickTrack(seq, [], t, 5, warns), s0n = MG.snap(seq), r0 = null;
            try { r0 = seq.importMGT((new File(np)).fsName, PR.T(t).ticks, MG.trackIdx(seq, tr0), 0); } catch (eI) { r0 = null; }
            var c0 = MG.newClip(seq, s0n, r0);
            if (!c0) { throw new Fail("MGT_NEST_SRC", np); }
            parts.push(c0); warns.push("MGT_NEST_NATIVE");
        }
        parts.sort(function (a, b) { return a.start.seconds - b.start.seconds; });
        var s0 = parts[0].start.seconds, e0 = 0;
        for (i = 0; i < parts.length; i++) { e0 = Math.max(e0, parts[i].end.seconds); }
        var nz = null;
        try { nz = MG.makeNest(seq, parts, s0, e0, "FLUX · " + String(A.name || id).substring(0, 60), fps, warns); } catch (eN) { nz = null; }
        var sq = seq, list = parts, opened = false;
        if (nz) {
            sq = nz.sub; list = MG.clipsOf(sq);
            // QE yalnız etkin sekansta çalışır (Bulanıklık / Kırp): iç sekans geçici olarak açılır
            try { if (app.project.openSequence(String(sq.sequenceID))) { opened = true; } } catch (eOp) { opened = false; }
        } else { warns.push("MGT_NEST_FLAT"); }
        var gap = list.length > 1 ? Math.min(0.15, 0.6 / list.length) : 0, n = 0, eq = MG.EQ[id] || (/^ty_/.test(id) ? MG.EQ.rise_line : null);
        var sfps = PR.fps(sq);
        for (i = 0; i < list.length; i++) {
            var cl = list[i], w = null;
            try {
                w = PR.ownAnim(MG.px(sq, cl.start.seconds + gap * i), cl, id, P, sfps, warns);
                if (w && eq && eq.crop) { MG.cropAnim(sq, cl, eq.crop, w, sfps, warns); }
                n++;
            } catch (eA) { MG.lastErr = String(eA.code || eA) + (eA.line ? " (" + eA.line + ")" : ""); if (eA instanceof Fail && i === list.length - 1 && !n) { throw eA; } warns.push("MGT_NEST_PART"); }
        }
        if (opened) { try { app.project.openSequence(String(seq.sequenceID)); } catch (eBack) { } }
        if (nz && nz.item) { try { nz.item.setSelected(true, true); } catch (eS) { } }
        warns.push(nz ? "MGT_NEST" : "MGT_NEST_FLAT");
        return "OK|" + Math.max(1, n) + "|" + H.uniq(warns).join(",");
    };

    // ------------------------------------------------------------------
    //  PREMIERE PRO: Özelleştir (seçili şablon klibi)
    //  Alan kimliği: M:<özellik dizini>:<x|font|fs|c|n|b|t>   (salt okunur Premiere yazısı: R:<bileşen>:x)
    // ------------------------------------------------------------------
    MG.prItem = function () {
        var seq = app.project.activeSequence;
        if (!seq) { throw new Fail("NO_SEQ"); }
        var clips = MG.selClips(seq), i;
        for (i = 0; i < clips.length; i++) { try { if (clips[i].components) { return clips[i]; } } catch (e) { } }
        throw new Fail("PR_CUST_SEL");
    };
    MG.mgc = function (ti) {
        try { if (typeof ti.getMGTComponent === "function") { return ti.getMGTComponent(); } } catch (e) { }
        return null;
    };
    MG.hex2 = function (n) { var h = Math.round(clamp(Number(n) || 0, 0, 255)).toString(16); return h.length < 2 ? "0" + h : h; };
    MG.manProp = function (M, nm) {
        if (!M || !M.props) { return null; }
        for (var i = 0; i < M.props.length; i++) { if (M.props[i].n === nm) { return M.props[i]; } }
        return null;
    };
    // Özellik listesi yoksa tür tahmini (kullanıcının kendi .mogrt'leri)
    MG.guess = function (p, nm) {
        var v;
        try { v = p.getValue(); } catch (e) { v = undefined; }
        if (/renk|rengi|colou?r|farbe|couleur/i.test(nm)) {
            try { var c = p.getColorValue(); if (isArr(c) && c.length >= 3) { return "c"; } } catch (eC) { }
        }
        if (typeof v === "boolean") { return "b"; }
        if (typeof v === "number") { return "n"; }
        if (typeof v === "string") { return MG.stJSON(v) ? "st" : "t"; }
        return "";
    };
    // Tek klibin alanları ortak G listesine eklenir. sx: iç içe sekans parçası için kimlik eki (":<sekans>:<iz>:<klip>"),
    // gp: grup adı öneki. strict false: Premiere yazısı olmayan klip hata vermez (iç içe sekansta video vb.)
    MG.readClip = function (ti, sx, gp, G, gi, strict) {
        var mc = MG.mgc(ti), name = "", kind = "mgt", id = "", i, g0 = G.length;
        var grp = function (n, part, ty) {
            n = gp + n;
            if (gi[n] === undefined) { gi[n] = G.length; G.push({ n: n, part: part, ty: ty, f: [] }); }
            return G[gi[n]];
        };
        var fld = AE.CU.fld;
        if (mc) {
            name = String(mc.displayName || ti.name || "");
            var M = MG.manOfClip(mc, ti), props = mc.properties, n = 0;
            try { n = props.numItems; } catch (eN) { n = 0; }
            if (M) { kind = String(M.cat || "mgt"); id = String(M.id || ""); name = M.id === "caption" ? String(M.name) : String(M.tpl || name); }
            for (i = 0; i < n; i++) {
                var p = props[i], pn = "", me, k, g, ty;
                try { pn = String(p.displayName); } catch (eD) { continue; }
                me = MG.manProp(M, pn);
                k = me ? me.k : MG.guess(p, pn);
                if (!k) { continue; }
                g = me && me.g ? String(me.g) : (k === "st" || k === "t" ? pn : "Ayarlar");
                ty = g === "Sayaç" ? "counter" : ((k === "st" || (me && (me.r === "Yazı Rengi" || me.r === "sz"))) ? "text" : (kind === "shape" ? "shape" : "layer"));
                var part = me && me.p ? String(me.p) : (ty === "counter" ? "counter" : (ty === "text" ? "text" : "main"));
                if (part === "counter") { ty = "counter"; } else if (part === "text") { ty = "text"; }
                var P = "M:" + i + ":";
                try {
                    if (k === "st") {
                        var raw = p.getValue(), o = MG.stJSON(raw);
                        if (!o) {
                            if (typeof raw === "string") { grp(g, part, ty).f.push(fld({ id: P + "t" + sx, k: "t", r: pn, v: raw })); }
                            continue;
                        }
                        var tx = String(o.textEditValue === undefined ? "" : o.textEditValue).replace(/\r\n?/g, "\n");
                        if (me && me.r === "nf") { if (isArr(o.fontEditValue) && o.fontEditValue.length) { grp("Sayaç", "counter", "counter").f.push(fld({ id: P + "font" + sx, k: "font", r: "font", v: String(o.fontEditValue[0]), lock: o.capPropFontEdit ? undefined : true })); } continue; }
                        if (me && me.r === "g") { grp("Sayaç", "counter", "counter").f.push(fld({ id: P + "x" + sx, k: "t", r: "g:" + pn, v: tx, one: true })); continue; }
                        var GT = grp(g, "text", "text");
                        GT.f.push(fld({ id: P + "x" + sx, k: "t", r: "x", v: tx }));
                        // v5.9.6 mgtfont: font düzenlemesi kapalı (eski / yamanmamış şablon) yazıda da alan gösterilir (lock): yazınca
                        //   host uyarır (MGT_FONT_LOCK); kullanıcı alanın neden çalışmadığını görür
                        if (isArr(o.fontEditValue) && o.fontEditValue.length) { GT.f.push(fld({ id: P + "font" + sx, k: "font", r: "font", v: String(o.fontEditValue[0]), lock: o.capPropFontEdit ? undefined : true })); }
                        if (o.capPropFontSizeEdit && isArr(o.fontSizeEditValue) && o.fontSizeEditValue.length) { GT.f.push(fld({ id: P + "fs" + sx, k: "n", r: "fs", v: Number(o.fontSizeEditValue[0]) || 0, min: 1, max: 1296, step: 1, u: "px" })); }
                    } else if (k === "c") {
                        var cv = p.getColorValue();
                        if (!isArr(cv) || cv.length < 3) { continue; }
                        var o4 = cv.length >= 4 ? 1 : 0;
                        var cr = (me && me.r && me.r !== "vf" && me.r !== "vs") ? String(me.r) : pn;
                        grp(g, part, ty).f.push(fld({ id: P + "c" + sx, k: "c", r: cr, v: "#" + MG.hex2(cv[o4]) + MG.hex2(cv[o4 + 1]) + MG.hex2(cv[o4 + 2]) }));
                    } else if (k === "n") {
                        var nv = Number(p.getValue());
                        if (!isFinite(nv)) { continue; }
                        if (me && me.r === "sz") { grp(g, part, ty).f.push(fld({ id: P + "n" + sx, k: "n", r: "sz", v: nv, min: 10, max: 400, step: 1, u: "%" })); }
                        else { grp(g, part, ty).f.push(fld({ id: P + "n" + sx, k: "n", r: me && me.r && me.r !== "vw" ? String(me.r) : pn, v: nv, step: me && me.p === "box" ? 1 : 0.1, min: me && me.min !== undefined ? me.min : undefined, max: me && me.max !== undefined ? me.max : undefined })); }
                    } else if (k === "b") {
                        grp(g, part, ty).f.push(fld({ id: P + "b" + sx, k: "b", r: me && me.r ? String(me.r) : pn, v: !!p.getValue() }));
                    } else if (k === "t") {
                        grp(g, part, ty).f.push(fld({ id: P + "t" + sx, k: "t", r: pn, v: String(p.getValue()) }));
                    }
                } catch (eF) { }
            }
        } else {
            // Premiere'in kendi yazısı (Temel Grafikler metin katmanı): bileşen adından metin okunur (betikle düzenlenemez)
            var cs = null, nc = 0;
            try { cs = ti.components; nc = cs.numItems; } catch (eC2) { nc = 0; }
            for (i = 0; i < nc; i++) {
                var dn = "";
                try { dn = String(cs[i].displayName); } catch (eDN) { continue; }
                var mm = /^(?:Text|Metin|Texte|Testo|Texto)\s*\(([\s\S]*)\)\s*$/.exec(dn);
                if (mm) { grp(G.length > g0 ? "Yazı " + (G.length - g0 + 1) : "Yazı", "text", "text").f.push(fld({ id: "R:" + i + ":x" + sx, k: "ro", r: "x", v: mm[1] })); }
            }
            if (G.length === g0) { if (strict) { throw new Fail("PR_CUST_NOMGT"); } return null; }
            kind = "prtext";
            try { name = String(ti.name); } catch (eTN) { name = ""; }
        }
        return { name: name, kind: kind, id: id };
    };
    // Seçili klip FLUX iç içe sekansıysa (projectItem bir sekans): o sekans ve dizini
    MG.nestOf = function (ti) {
        var pi = null, i, n = 0, sq;
        try { pi = ti.projectItem; } catch (e) { pi = null; }
        try { if (!pi || !pi.isSequence || !pi.isSequence()) { return null; } } catch (e2) { return null; }
        try { n = app.project.sequences.numSequences; } catch (e3) { n = 0; }
        for (i = 0; i < n; i++) {
            sq = app.project.sequences[i];
            try { if (sq.projectItem && String(sq.projectItem.nodeId) === String(pi.nodeId)) { return { seq: sq, i: i }; } } catch (e4) { }
        }
        return null;
    };
    MG.prRead = function () {
        var ti = MG.prItem(), G = [], gi = {}, i, R = null, ns = MG.mgc(ti) ? null : MG.nestOf(ti);
        if (ns) {
            var sq = ns.seq, tr, j, k = 0, r1, nm = "";
            try { nm = String(ti.name); } catch (eN) { nm = ""; }
            for (i = 0; i < sq.videoTracks.numTracks; i++) {
                tr = sq.videoTracks[i];
                for (j = 0; j < tr.clips.numItems; j++) {
                    k++;
                    r1 = MG.readClip(tr.clips[j], ":" + ns.i + ":" + i + ":" + j, k > 1 ? k + ". " : "", G, gi, false);
                    if (r1 && !R) { R = r1; }
                }
            }
            if (!G.length) { throw new Fail("PR_CUST_NOMGT"); }
            R = { name: nm, kind: "nest", id: R ? R.id : "" };
        } else { R = MG.readClip(ti, "", "", G, gi, true); }
        var name = R.name, kind = R.kind, id = R.id;
        var gs = [], q;
        for (i = 0; i < G.length; i++) {
            if (!G[i].f.length) { continue; }
            q = G[i];
            gs.push('{"n":' + H.jstr(q.n) + ',"l":' + i + ',"part":' + H.jstr(q.part) + ',"ty":' + H.jstr(q.ty) + ',"f":[' + q.f.join(",") + ']}');
        }
        return '{"v":2,"pr":true,"name":' + H.jstr(name) + ',"kind":' + H.jstr(kind) + ',"id":' + H.jstr(id) + ',"fontApi":false,"g":[' + gs.join(",") + ']}';
    };
    // Kaynak Metin JSON'unda tek alan değiştirilir; bilinmeyen alanlara dokunulmaz
    MG.stSet = function (o, a, v) {
        var k, n, i;
        if (a === "x") {
            var old = String(o.textEditValue === undefined ? "" : o.textEditValue), s = String(v);
            s = old.indexOf("\n") >= 0 ? s.replace(/\r\n?/g, "\n") : s.replace(/\r\n|\n/g, "\r");
            o.textEditValue = s;
            var R = o.fontTextRunLength;
            if (isArr(R) && R.length) {
                n = R.length;
                var rest = 0;
                for (i = 0; i < n - 1; i++) { rest += Number(R[i]) || 0; }
                if (n === 1) { o.fontTextRunLength = [s.length]; }
                else if (s.length > rest) { R[n - 1] = s.length - rest; }
                else {
                    // Biçim parçaları yeni metne sığmıyor: hepsi ilk parçanın biçimine indirgenir
                    for (k in o) { if (o.hasOwnProperty(k) && isArr(o[k]) && o[k].length === n) { o[k] = [o[k][0]]; } }
                    o.fontTextRunLength = [s.length];
                    if (o.capPropTextRunCount !== undefined) { o.capPropTextRunCount = 1; }
                }
            }
        } else if (a === "font") {
            // v5.9.4 mgtq: Premiere yazı tipini yalnız PostScript adıyla ve capPropFontEdit açıkken uygular
            if (!String(v || "")) { return false; }
            if (!isArr(o.fontEditValue) || !o.fontEditValue.length) { o.fontEditValue = [String(v)]; }
            for (i = 0; i < o.fontEditValue.length; i++) { o.fontEditValue[i] = String(v); }
            o.capPropFontEdit = true; o.capPropFontFauxStyleEdit = true;
        } else if (a === "fs") {
            if (!isArr(o.fontSizeEditValue) || !o.fontSizeEditValue.length) { o.fontSizeEditValue = [100]; }
            for (i = 0; i < o.fontSizeEditValue.length; i++) { o.fontSizeEditValue[i] = clamp(Number(v) || 1, 1, 1296); }
            o.capPropFontSizeEdit = true;
        } else if (a === "caps") {
            // Tümü büyük harf: yazı yazıldığı gibi görünsün (önizleme / MOV ile aynı)
            n = 0;
            if (isArr(o.fontFSAllCapsValue)) { for (i = 0; i < o.fontFSAllCapsValue.length; i++) { if (o.fontFSAllCapsValue[i] !== !!v) { o.fontFSAllCapsValue[i] = !!v; n++; } } }
            else if (o.fontFSAllCapsValue !== undefined && o.fontFSAllCapsValue !== !!v) { o.fontFSAllCapsValue = !!v; n++; }
            if (isArr(o.fontFSSmallCapsValue)) { for (i = 0; i < o.fontFSSmallCapsValue.length; i++) { if (o.fontFSSmallCapsValue[i]) { o.fontFSSmallCapsValue[i] = false; n++; } } }
            if (!n) { return false; }
        } else { return false; }
        return true;
    };
    // Tek bileşene (mc) yazma; W: [{id: "M:<i>:<alan>[:<sekans>:<iz>:<klip>]", v}] -> {n: yazılan, fail: [yazılamayan w]}
    //   (v5.6: Özelleştir yazma yolu MG.prWrite ile şablon eklerken cx uygulaması MG.applyCx ortak kullanır)
    MG.writeMc = function (mc0, W, warns) {
        var n = 0, fail = [], i, mc;
        for (i = 0; i < W.length; i++) {
            var w = W[i], a = String(w.id || "").split(":"), p = null, done = false;
            if (a[0] !== "M") { continue; }
            mc = mc0;
            // İç içe sekans parçası: M:<özellik>:<alan>:<sekans>:<iz>:<klip>
            if (a.length >= 6) {
                try { mc = MG.mgc(app.project.sequences[Number(a[3])].videoTracks[Number(a[4])].clips[Number(a[5])]); } catch (eN) { mc = null; }
            }
            if (mc) { try { p = mc.properties[Number(a[1])]; } catch (eP) { p = null; } }
            if (p) {
                try {
                    if (a[2] === "x" || a[2] === "font" || a[2] === "fs" || a[2] === "caps") {
                        var raw = p.getValue(), o = MG.stJSON(raw), lock = !!(o && o.capPropFontEdit === false);
                        if (o) { if (MG.stSet(o, a[2], w.v)) { p.setValue(MG.str(o), true); done = true; } }
                        else if (a[2] === "x") { p.setValue(String(w.v), true); done = true; }
                        // v5.9.6 mgtfont: yazı tipi geri okunur. Premiere kabul etmediyse (şablonda font düzenleme kapalı ya da
                        //   PostScript adı bu bilgisayarda yok) sessiz kalınmaz: uyarı + alan "uygulanamadı" listesine
                        if (done && a[2] === "font") {
                            var o2 = null;
                            try { o2 = MG.stJSON(p.getValue()); } catch (eRb) { o2 = null; }
                            if (o2 ? o2.capPropFontEdit === false : lock) { warns.push("MGT_FONT_LOCK"); done = false; }
                            else if (o2 && isArr(o2.fontEditValue) && o2.fontEditValue.length && String(o2.fontEditValue[0]) !== String(w.v)) { warns.push("MGT_FONT_REJ"); done = false; }
                        }
                    } else if (a[2] === "c") {
                        var c = AE.rgb(w.v, [1, 1, 1]);
                        p.setColorValue(255, Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255), true); done = true;
                    } else if (a[2] === "n") { p.setValue(Number(w.v) || 0, true); done = true; }
                    else if (a[2] === "b") { p.setValue(!!w.v, true); done = true; }
                    else if (a[2] === "t") { p.setValue(String(w.v), true); done = true; }
                } catch (eW) { warns.push("CUST_FAIL"); done = false; }
            }
            if (done) { n++; } else { fail.push(w); }
        }
        return { n: n, fail: fail };
    };
    // v5.9.4 mgtq: FLUX Özelleştir -> seçili FLUX şablon (MOGRT) klibi (canlı uygula). Seçili Temel Grafikler klipleri:
    //   [{tpl, key, cat, id}] (şablon adı .json'daki tpl ile eşlenir)
    MG.selMgt = function () {
        var seq = app.project.activeSequence, out = [], i, c, mc, nm, Mn;
        if (!seq) { return { n: 0, items: [] }; }
        var clips = MG.selClips(seq);
        for (i = 0; i < clips.length; i++) {
            c = clips[i]; mc = MG.mgc(c);
            if (!mc) { continue; }
            nm = "";
            try { nm = String(mc.displayName || c.name || ""); } catch (eN) { nm = ""; }
            Mn = MG.manOfClip(mc, c);
            out.push({ tpl: nm, key: Mn ? String(Mn.key || "") : "", cat: Mn ? String(Mn.cat || "") : "", id: Mn ? String(Mn.kid || Mn.pid || Mn.id || "") : "" });
        }
        return { n: out.length, items: out };
    };
    // Seçili (A.key şablonundan) her klibe writes (js/mgtlib.js mapCx). Dönüş "OK|n|uyarılar[|cxfail=...]"
    MG.applySel = function (A) {
        if (APP !== "premierepro") { throw new Fail("PR_ONLY"); }
        var seq = app.project.activeSequence;
        if (!seq) { throw new Fail("NO_SEQ"); }
        var clips = MG.selClips(seq), n = 0, warns = [], i, c, mc, nm, Mn, cxf = "";
        for (i = 0; i < clips.length; i++) {
            c = clips[i]; mc = MG.mgc(c);
            if (!mc) { continue; }
            nm = "";
            try { nm = String(mc.displayName || c.name || ""); } catch (eN) { nm = ""; }
            Mn = MG.manOfClip(mc, c);
            if (A && A.key && (!Mn || String(Mn.key) !== String(A.key))) { continue; }
            cxf = MG.applyCx(c, A ? A.writes : null, warns) || cxf;
            n++;
        }
        if (!n) { throw new Fail("PR_CUST_SEL"); }
        return "OK|" + n + "|" + H.uniq(warns).join(",") + cxf;
    };
    // Seçili şablon klibinin değerleri (özellik adı -> metin / renk / sayı): çekmece klibin GERÇEK yazısıyla açılır
    MG.readSel = function (A) {
        var seq = app.project.activeSequence, clips, i, j, c, mc, nm, Mn, p, n = 0, pn, raw, o, cv, vals = {};
        if (!seq) { throw new Fail("NO_SEQ"); }
        clips = MG.selClips(seq);
        for (i = 0; i < clips.length; i++) {
            c = clips[i]; mc = MG.mgc(c);
            if (!mc) { continue; }
            try { nm = String(mc.displayName || c.name || ""); } catch (eN) { nm = ""; }
            Mn = MG.manOfClip(mc, c);
            if (A && A.key && (!Mn || String(Mn.key) !== String(A.key))) { continue; }
            try { n = mc.properties.numItems; } catch (eP) { n = 0; }
            for (j = 0; j < n; j++) {
                try {
                    p = mc.properties[j]; pn = String(p.displayName);
                    var me = MG.manProp(Mn, pn), k = me ? me.k : MG.guess(p, pn);
                    if (k === "st") { raw = p.getValue(); o = MG.stJSON(raw); vals[pn] = o ? { x: String(o.textEditValue === undefined ? "" : o.textEditValue).replace(/\r\n?/g, "\n"), font: isArr(o.fontEditValue) && o.fontEditValue.length ? String(o.fontEditValue[0]) : "", fs: isArr(o.fontSizeEditValue) && o.fontSizeEditValue.length ? Number(o.fontSizeEditValue[0]) : 0 } : { x: String(raw) }; }
                    else if (k === "c") { cv = p.getColorValue(); if (isArr(cv) && cv.length >= 3) { var o4 = cv.length >= 4 ? 1 : 0; vals[pn] = "#" + MG.hex2(cv[o4]) + MG.hex2(cv[o4 + 1]) + MG.hex2(cv[o4 + 2]); } }
                    else if (k === "n") { vals[pn] = Number(p.getValue()); }
                } catch (eV) { }
            }
            return { key: Mn ? String(Mn.key || "") : "", tpl: nm, vals: vals };
        }
        throw new Fail("PR_CUST_SEL");
    };
    MG.prWrite = function (W) {
        var ti = MG.prItem(), mc0 = MG.mgc(ti), warns = [];
        if (!mc0 && !MG.nestOf(ti)) { throw new Fail("PR_CUST_NOMGT"); }
        var R = MG.writeMc(mc0, W, warns), W2 = [], cl, i, mc, nm;
        // v5.15: aynı şablondan birden çok klip seçiliyse renk / sayı / yazı tipi hepsine yazılır (yazının kendisi yalnız ilkine)
        for (i = 0; mc0 && i < W.length; i++) { if (!/^M:\d+:[xt]/.test(String(W[i].id))) { W2.push(W[i]); } }
        if (W2.length) {
            cl = MG.selClips(app.project.activeSequence); nm = MG.propSig(mc0);
            for (i = 0; i < cl.length; i++) {
                if (cl[i] === ti) { continue; }
                try { if (cl[i].nodeId !== undefined && String(cl[i].nodeId) === String(ti.nodeId)) { continue; } } catch (eN) { }
                mc = MG.mgc(cl[i]); if (mc && MG.propSig(mc) === nm) { MG.writeMc(mc, W2, warns); }
            }
        }
        return R.n + "|" + H.uniq(warns).join(",");
    };

    // ------------------------------------------------------------------
    //  Dağıtım
    // ------------------------------------------------------------------
    var wrap = function (f) {
        try { return f(); } catch (e) {
            if (e instanceof Fail) { return "ERR|" + e.code + "|" + e.detail; }
            return "ERR|EX|" + String(e) + (e.line ? " (line " + e.line + ")" : "");
        }
    };
    // ------------------------------------------------------------------
    //  v5.11 Otomatik altyazı (js/subs.js): sekans bilgisi, ses dışa aktarma, satır satır şablon yerleştirme
    // ------------------------------------------------------------------
    MG.sbSeq = function (id) {
        if (APP !== "premierepro") { throw new Fail("PR_ONLY"); }
        var seq = app.project.activeSequence;
        if (!seq) { throw new Fail("NO_SEQ"); }
        if (id && String(seq.sequenceID) !== String(id)) { throw new Fail("SB_SEQ"); }
        return seq;
    };
    MG.sbEnd = function (seq) {
        var e = 0, i, j, tr, G = [seq.videoTracks, seq.audioTracks], g;
        try { e = parseFloat(seq.end) / 254016000000; } catch (x) { e = 0; }
        if (e > 0) { return e; }
        e = 0;
        for (g = 0; g < 2; g++) { for (i = 0; i < G[g].numTracks; i++) { tr = G[g][i]; for (j = 0; j < tr.clips.numItems; j++) { e = Math.max(e, tr.clips[j].end.seconds); } } }
        return e;
    };
    // Seçili kliplerin kapladığı aralıklar (yazı şablonları sayılmaz): [[başlangıç, bitiş]], birleşik ve sıralı
    // v5.15: ses seçiliyse aralık yalnız seçili seslerdir. Yalnız görüntü seçiliyse ve ona bağlı ses yoksa (ayrı seslendirme),
    //   aralık görüntünün boyu değil altındaki ses kliplerinin tamamıdır; söz yarıda kesilmez. W.wide = 1
    MG.sbSel = function (seq, W) {
        var a = [], R = [], g, i, j, k, c, s, e, A0 = [], V = [], tr, hit, x;
        try { g = seq.getSelection(); } catch (eG) { g = null; }
        for (i = 0; g && i < g.length; i++) {
            c = g[i];
            try { if (MG.mgc(c)) { continue; } } catch (eM) { }
            try { s = Number(c.start.seconds); e = Number(c.end.seconds); if (e > s) { (String(c.mediaType) === "Audio" ? A0 : V).push([Math.max(0, s), e]); } } catch (eT) { }
        }
        if (A0.length) { a = A0; } else {
            for (k = 0; k < V.length; k++) {
                hit = []; x = false;
                for (i = 0; !x && i < seq.audioTracks.numTracks; i++) {
                    tr = seq.audioTracks[i];
                    for (j = 0; j < tr.clips.numItems; j++) {
                        try { s = Number(tr.clips[j].start.seconds); e = Number(tr.clips[j].end.seconds); } catch (eA) { continue; }
                        if (Math.abs(s - V[k][0]) < 0.1 && Math.abs(e - V[k][1]) < 0.1) { x = true; break; }
                        if (Math.min(e, V[k][1]) - Math.max(s, V[k][0]) > 0.1) { hit.push([Math.max(0, s), e]); }
                    }
                }
                if (x || !hit.length) { a.push(V[k]); } else { a = a.concat(hit); if (W) { W.wide = 1; } }
            }
        }
        a.sort(function (x, y) { return x[0] - y[0]; });
        for (i = 0; i < a.length; i++) {
            if (R.length && a[i][0] <= R[R.length - 1][1] + 0.05) { R[R.length - 1][1] = Math.max(R[R.length - 1][1], a[i][1]); } else { R.push([a[i][0], a[i][1]]); }
        }
        return R;
    };
    // Seçili aralığın dışında kalan, aynı ses dosyasından gelen parça sayısı (kayıt kesilmiş, yalnız bir parçası seçilmiş)
    MG.sbMore = function (seq, R) {
        var src = {}, n = 0, i, j, k, q, c, nm, m, inn;
        for (q = 0; q < 2 && R.length; q++) {
            for (i = 0; i < seq.audioTracks.numTracks; i++) {
                for (j = 0; j < seq.audioTracks[i].clips.numItems; j++) {
                    c = seq.audioTracks[i].clips[j]; nm = "";
                    try { nm = String(c.projectItem.nodeId || c.projectItem.name || ""); } catch (e) { nm = ""; }
                    if (!nm) { continue; }
                    try { m = (Number(c.start.seconds) + Number(c.end.seconds)) / 2; } catch (eM) { continue; }
                    inn = false; for (k = 0; k < R.length; k++) { if (m >= R[k][0] && m <= R[k][1]) { inn = true; } }
                    if (q === 0) { if (inn) { src[i + ":" + nm] = 1; } } else if (!inn && src[i + ":" + nm]) { n++; }
                }
            }
        }
        return n;
    };
    // Ses klipleri, kaynak dosyadan okunmak üzere: {p dosya, s, e, i kaynaktaki başı, g kazanç, k iz, q seçili}. Okunamayacak bir klip varsa null
    MG.sbParts = function (seq) {
        var ids = {}, g, i, j, tr, c, o, m, v, out = [];
        try { g = seq.getSelection(); } catch (eG) { g = null; }
        for (i = 0; g && i < g.length; i++) { try { if (g[i].nodeId) { ids[String(g[i].nodeId)] = 1; } } catch (eI) { } }
        for (i = 0; i < seq.audioTracks.numTracks; i++) {
            tr = seq.audioTracks[i]; m = false;
            try { m = !!tr.isMuted(); } catch (eM) { m = false; }
            for (j = 0; j < tr.clips.numItems; j++) {
                c = tr.clips[j];
                try {
                    if (m || c.disabled === true) { continue; }
                    o = { p: String(c.projectItem.getMediaPath() || ""), s: Number(c.start.seconds), e: Number(c.end.seconds), i: Number(c.inPoint.seconds), g: 1, k: i, q: ids[String(c.nodeId)] ? 1 : 0 };
                    if (!o.p || !(o.e > o.s) || !(o.i >= 0)) { return null; }
                    if (typeof c.getSpeed === "function" && Math.abs(Number(c.getSpeed()) - 1) > 0.001) { return null; }
                    if (typeof c.isSpeedReversed === "function" && Number(c.isSpeedReversed())) { return null; }
                } catch (eC) { return null; }
                // Ses düzeyi: 0 dB = 0,17783
                try { v = c.components[0].properties[1]; v = v.isTimeVarying() ? null : v.getValue(); if (typeof v === "number" && v >= 0 && v <= 1) { o.g = Math.round(v / 0.17782794 * 1000) / 1000; } } catch (eV) { }
                out.push(o);
            }
        }
        return out.length ? out : null;
    };
    // Dolu ses izleri: {k sıra, n parça, s ilk başlangıç, e son bitiş, f dosya adı, q seçili klip bu izde, h içerik izi}. Otomatik Vurgu sesin değiştiğini "h" ile anlar
    MG.sbTr = function (seq) {
        var ids = {}, g, i, j, c, o, h, nm, r = [];
        try { g = seq.getSelection(); } catch (eG) { g = null; }
        for (i = 0; g && i < g.length; i++) { try { if (g[i].nodeId) { ids[String(g[i].nodeId)] = 1; } } catch (eI) { } }
        try {
            for (i = 0; i < seq.audioTracks.numTracks; i++) {
                o = { k: i, n: 0, s: 0, e: 0, f: "", q: 0, h: "" }; h = 7;
                for (j = 0; j < seq.audioTracks[i].clips.numItems; j++) {
                    c = seq.audioTracks[i].clips[j]; nm = "";
                    try { nm = String(c.name || ""); if (!o.f) { o.f = nm; } if (!o.n) { o.s = Number(c.start.seconds); } o.e = Math.max(o.e, Number(c.end.seconds)); if (ids[String(c.nodeId)]) { o.q = 1; } } catch (eN) { }
                    try { nm += "|" + Math.round(Number(c.start.seconds) * 100) + "|" + Math.round(Number(c.end.seconds) * 100) + "|" + Math.round(Number(c.inPoint.seconds) * 100); } catch (eT) { }
                    for (g = 0; g < nm.length; g++) { h = (h * 31 + nm.charCodeAt(g)) % 2147483647; }
                    o.n++;
                }
                o.h = String(h); if (o.n) { r.push(o); }
            }
        } catch (eA) { }
        return r;
    };
    MG.sbInfo = function () {
        var seq = MG.sbSeq(), o = { id: String(seq.sequenceID), nm: String(seq.name), w: Number(seq.frameSizeHorizontal), h: Number(seq.frameSizeVertical), fps: PR.fps(seq), end: MG.sbEnd(seq), io: null, app: "", au: 0 }, a = -1, b = -1, i;
        try { a = Number(seq.getInPointAsTime().seconds); b = Number(seq.getOutPointAsTime().seconds); } catch (e) { a = -1; b = -1; }
        if (!(a >= 0)) { a = 0; }
        if (b > a && (a > 0.02 || b < o.end - 0.05)) { o.io = [a, Math.min(b, o.end)]; }
        try { o.app = String(app.path || ""); } catch (eA) { o.app = ""; }
        o.sel = MG.sbSel(seq, o); o.more = MG.sbMore(seq, o.sel); o.parts = MG.sbParts(seq); o.tr = MG.sbTr(seq);
        try { for (i = 0; i < seq.audioTracks.numTracks; i++) { o.au += seq.audioTracks[i].clips.numItems; } } catch (eU) { o.au = -1; }
        return o;
    };
    // Seçimde ses klibi varsa sesi olmayan öteki izleri sustur. Dönüş: susturulan izler (iş bitince açılır)
    MG.sbSolo = function (seq, only) {
        var ids = {}, g, i, j, tr, keep = [], n = 0, out = [], c;
        try { g = seq.getSelection(); } catch (eG) { g = null; }
        for (i = 0; g && i < g.length; i++) { try { if (g[i].nodeId) { ids[String(g[i].nodeId)] = 1; } } catch (eI) { } }
        for (i = 0; i < seq.audioTracks.numTracks; i++) {
            tr = seq.audioTracks[i]; keep[i] = false;
            if (only) { for (j = 0; j < only.length; j++) { if (Number(only[j]) === i) { keep[i] = true; n++; } } continue; } // istenen izler
            for (j = 0; j < tr.clips.numItems; j++) { c = tr.clips[j]; try { if (ids[String(c.nodeId)]) { keep[i] = true; n++; break; } } catch (eC) { } }
            try { if (keep[i] && tr.isMuted()) { return []; } } catch (eK) { return []; } // seçili iz zaten kapalı: karışma
        }
        if (!n) { return out; }
        for (i = 0; i < seq.audioTracks.numTracks; i++) {
            tr = seq.audioTracks[i];
            if (keep[i] || !tr.clips.numItems) { continue; }
            try { if (!tr.isMuted()) { tr.setMute(1); out.push(tr); } } catch (eM) { }
        }
        return out;
    };
    // A: {id, out, epr, io, solo}
    MG.sbExport = function (A) {
        var seq = MG.sbSeq(A.id), out = new File(String(A.out)), epr = new File(String(A.epr)), r = "";
        if (!epr.exists) { throw new Fail("SB_EPR"); }
        if (typeof seq.exportAsMediaDirect !== "function") { throw new Fail("SB_EXP", "API"); }
        if (out.exists) { out.remove(); }
        var mt = A.solo || (A.only && A.only.length) ? MG.sbSolo(seq, A.only && A.only.length ? A.only : null) : [], i;
        try { r = String(seq.exportAsMediaDirect(out.fsName, epr.fsName, A.io ? 1 : 0)); }
        finally { for (i = 0; i < mt.length; i++) { try { mt[i].setMute(0); } catch (eU) { } } }
        return (mt.length ? "S:" : "") + r;
    };
    // Bütün altyazıların gireceği tek boş iz. A: {id, s, e, vi: önceki altyazı izi (boşsa o kullanılır)}
    MG.sbTrack = function (A) {
        var seq = MG.sbSeq(A.id), warns = [], d = Math.max(1, Number(A.e) - Number(A.s) + 8), i, n = seq.videoTracks.numTracks, top = -1, tr;
        i = Number(A.vi);
        if (i >= 0 && i < n && !MG.locked(seq.videoTracks[i]) && PR.trackFree(seq.videoTracks[i], Number(A.s), d)) {
            for (top = i + 1; top < n && PR.trackFree(seq.videoTracks[top], Number(A.s), d - 8); top++) { }
            if (top >= n) { return i; } // üstünde bu aralıkta klip yok: altyazı örtülmez
            top = -1;
        }
        for (i = 0; i < n; i++) { if (seq.videoTracks[i].clips.numItems) { top = i; } }
        for (i = top + 1; i < n; i++) { if (!MG.locked(seq.videoTracks[i])) { return i; } }
        try { app.enableQE(); qe.project.getActiveSequence().addTracks(1, n, 0); } catch (eQ) { }
        if (seq.videoTracks.numTracks > n) { return seq.videoTracks.numTracks - 1; }
        for (i = n - 1; i >= 0; i--) { tr = seq.videoTracks[i]; if (!MG.locked(tr) && PR.trackFree(tr, Number(A.s), d)) { return i; } }
        throw new Fail("SB_TRACK");
    };
    MG.sbSnap = function (seq, t) { var f = PR.fps(seq); return Math.round(Number(t) * f) / f; };
    MG.sbSize = function (ti) {
        var mc = MG.mgc(ti), i, n = 0;
        try { n = mc.properties.numItems; } catch (e) { n = 0; }
        for (i = 0; i < n; i++) { try { if (String(mc.properties[i].displayName) === "Yazı Boyutu") { return Number(mc.properties[i].getValue()); } } catch (eP) { } }
        return 0;
    };
    // Yükselerek gelme: klibin ilk 0,3 sn'sinde konum aşağıdan yerine, opaklık 0'dan 100'e (Premiere keyframe'i, Efekt Denetimleri'nden düzenlenir)
    MG.sbRise = function (ti, pp, v, dy, fps, warns) {
        var a = ti.start.seconds, d = Math.min(0.3, (ti.end.seconds - a) / 3), t0 = PR.mt(ti, a), t1 = PR.mt(ti, a + d), op, k = PR.keyFail;
        try {
            PR.tween(pp, t0, t1, [v[0], v[1] + dy], v, "decel", false, fps);
            op = PR.param(PR.comp(ti, "AE.ADBE Opacity"), PR.N_OP, 0);
            if (op) { PR.tween(op, t0, t1, 0, 100, "decel", false, fps); }
            if (PR.keyFail > k) { throw new Error("key"); }
        } catch (e) { // yarım kalan hareket yazıyı görünmez bırakmasın
            try { pp.setTimeVarying(false); pp.setValue(v, true); } catch (e1) { }
            try { if (op) { op.setTimeVarying(false); op.setValue(100, true); } } catch (e2) { }
            warns.push("SB_FX");
        }
    };
    // Bir satır. A: {id, key, vi, s, e, writes, sz (55 birime göre), wp: satırın piksel eni, x, y (satır kutusunun ortası, 0-1)}
    // Keskinlik: büyütmeyi şablonun içindeki yazı yapar (vektör, "Yazı Boyutu"); Hareket ölçeği %100 kalır, konum tam piksele oturur
    MG.sbPlace = function (A) {
        var seq = MG.sbSeq(A.id), key = String(A.key || ""), F = MG.find(key), warns = [], s = MG.sbSnap(seq, A.s), e = MG.sbSnap(seq, A.e), vi = Number(A.vi) || 0, k, a, r, ti = null, s0, tries, er = "";
        if (!key || !MG.valid(F.st)) { throw new Fail("MGT_MISSING", key); }
        if (typeof seq.importMGT !== "function") { throw new Fail("MGT_API_PR"); }
        if (!(e > s)) { e = s + 1 / PR.fps(seq); }
        s0 = MG.snap(seq); tries = MG.tries(seq, new File(F.path), s, vi);
        for (k = 0; k < tries.length && !ti; k++) {
            a = tries[k]; r = null;
            try { r = seq.importMGT(a[1], a[2], a[3], a[4]); } catch (eI) { r = null; er = String(eI); }
            ti = MG.newClip(seq, s0, r);
        }
        if (!ti) { throw new Fail("MGT_IMPORT", er); }
        MG.lastTi = ti; // jsx/prtools.jsx emput
        for (k = 0; k < 3; k++) { try { ti.end = PR.T(e); if (Math.abs(ti.end.seconds - e) <= 1.5 / PR.fps(seq)) { break; } } catch (eE) { } }
        if (k > 2) { warns.push("SB_TRIM"); }
        var M = MG.man(key), sw = Number(seq.frameSizeHorizontal), sh = Number(seq.frameSizeVertical), m = null, sp, pp, f, b, z, bx, by, mot, got, want;
        if (M) {
            f = M.fit || {}; b = isArr(f.b) && f.b.length === 4 ? f.b : null;
            z = (Math.min(sw, sh) / MG.TQ.REF) / ((Number(f.kd) || 1) * (Number(f.fc) || 1)) * (Number(A.sz) || 1);
            bx = b ? (b[0] + b[2]) / 2 : Number(M.W) / 2; by = b ? (b[1] + b[3]) / 2 : Number(M.H) / 2;
            try { m = PR.motion(ti); } catch (eM) { m = null; }
            mot = Math.max(1, (Number(A.wp) || 0) / (Number(M.W) * 0.97)); // yalnız tuvale sığmayan dev satırda
            want = Math.round(z / mot * 1000) / 10;
            MG.applyCx(ti, [{ n: "Yazı Boyutu", a: "n", v: want, key: "size" }], []);
            got = MG.sbSize(ti); if (!(got > 0)) { got = 100; }
            if (Math.abs(got - want) > 0.2) { mot = z * 100 / got; warns.push("SB_SOFT"); } // yazılamadıysa eski yol: Hareket ölçeği
            try { sp = PR.param(m, PR.N_SCALE, 1); sp.setValue(Math.round(mot * 1000) / 10, true); } catch (eS) { warns.push("SB_MOTION"); }
            bx = Math.round((A.x === undefined ? 0.5 : Number(A.x)) * sw + (Number(M.W) / 2 - bx) * z); by = Math.round(Number(A.y) * sh + (Number(M.H) / 2 - by) * z);
            try { pp = PR.param(m, PR.N_POS, 0); pp.setValue([bx / sw, by / sh], true); } catch (eP) { warns.push("SB_MOTION"); }
            if (A.fx === "rise") { MG.sbRise(ti, pp, [bx / sw, by / sh], z * 24 / sh, PR.fps(seq), warns); }
        }
        var cx = MG.applyCx(ti, A.writes, warns), nid = "";
        try { nid = String(ti.nodeId); } catch (eN) { nid = ""; }
        return { id: nid, w: H.uniq(warns), bad: cx ? cx.replace("|cxfail=", "") : "" };
    };
    // Son denetim: her satır hâlâ izde mi, başı ve sonu doğru mu? Kaymış olan düzeltilir. A: {id, L: [[kimlik, s, e]]}. Dönüş {miss: [sıra], fix}
    MG.sbCheck = function (A) {
        var seq = MG.sbSeq(A.id), by = {}, L = A.L || [], i, j, tr, c, s, e, f = 1.5 / PR.fps(seq), o = { miss: [], fix: 0 };
        for (i = 0; i < seq.videoTracks.numTracks; i++) { tr = seq.videoTracks[i]; for (j = 0; j < tr.clips.numItems; j++) { try { by[String(tr.clips[j].nodeId)] = tr.clips[j]; } catch (eI) { } } }
        for (i = 0; i < L.length; i++) {
            c = by[String(L[i][0])]; if (!c) { o.miss.push(i); continue; }
            s = MG.sbSnap(seq, L[i][1]); e = Math.max(MG.sbSnap(seq, L[i][2]), s + 1 / PR.fps(seq));
            try {
                if (Math.abs(c.start.seconds - s) > f) { o.miss.push(i); continue; }
                if (Math.abs(c.end.seconds - e) > f) { c.end = PR.T(e); o.fix++; if (Math.abs(c.end.seconds - e) > f) { o.miss.push(i); } }
            } catch (eC) { }
        }
        return o;
    };
    // Son eklenen altyazıları kaldır (yalnız kimliği verilen klipler). A: {id, ids}
    MG.sbClear = function (A) {
        var seq = MG.sbSeq(A.id), ids = {}, i, j, tr, n = 0;
        for (i = 0; i < (A.ids || []).length; i++) { if (A.ids[i]) { ids[String(A.ids[i])] = 1; } }
        for (i = 0; i < seq.videoTracks.numTracks; i++) {
            tr = seq.videoTracks[i];
            for (j = tr.clips.numItems - 1; j >= 0; j--) { try { if (ids[String(tr.clips[j].nodeId)]) { tr.clips[j].remove(false, false); n++; } } catch (e) { } }
        }
        return n;
    };
    MG.sbGo = function (A) { var seq = MG.sbSeq(A.id); seq.setPlayerPosition(String(PR.T(MG.sbSnap(seq, A.t)).ticks)); return 1; };
    H.hook.mgt = function (op, A) {
        A = A || {};
        if (A.ext) { MG.setExt(A.ext); }
        return wrap(function () {
            if (op === "list") { return "OK|" + MG.str(MG.list()); }
            if (op === "has") { return "OK|" + (MG.valid(MG.find(String(A.key || "")).st) ? "1" : "0"); }
            if (op === "man") { var Mn = MG.man(String(A.key || "")); return Mn ? "OK|" + MG.str(Mn) : "ERR|MGT_MISSING|" + String(A.key || ""); }
            if (op === "flush") { MG.manCache = {}; MG.libIdx = null; return "OK|"; }
            if (op === "build") { return MG.build(A); }
            if (op === "bprep") { return "OK|" + MG.str(MG.bprep()); }
            if (op === "bbegin") { return "OK|" + MG.str(MG.bbegin(A)); }
            if (op === "bitem") { return MG.bitem(A); }
            if (op === "bmake") { return MG.bmake(A); }
            if (op === "bsave") { return "OK|" + MG.str(MG.bsave()); }
            if (op === "bexp") { return MG.bexp(A); }
            if (op === "bflush") { return "OK|" + MG.str(MG.bflush()); }
            if (op === "bstat") { return "OK|" + MG.str(MG.bstat()); }
            if (op === "bend") { return "OK|" + MG.str(MG.bend()); }
            if (op === "pprep") { return "OK|" + MG.str(MG.pprep()); }
            if (op === "pbegin") { return "OK|" + MG.str(MG.pbegin(A)); }
            if (op === "pitem") { return MG.pitem(A); }
            if (op === "pend") { return "OK|" + MG.str(MG.pfinish()); }
            if (op === "pstat") { return "OK|" + MG.str(MG.pstat()); }
            if (op === "place") { return MG.place(A); }
            if (op === "sbinfo") { return "OK|" + MG.str(MG.sbInfo()); }
            if (op === "sbexport") { return "OK|" + MG.sbExport(A); }
            if (op === "sbtrack") { return "OK|" + MG.sbTrack(A); }
            if (op === "sbplace") { return "OK|" + MG.str(MG.sbPlace(A)); }
            if (op === "sbcheck") { return "OK|" + MG.str(MG.sbCheck(A)); }
            if (op === "sbclear") { return "OK|" + MG.sbClear(A); }
            if (op === "sbgo") { return "OK|" + MG.sbGo(A); }
            if (op === "seek") { return MG.seek(); }
            if (op === "msel") { return "OK|" + MG.str(MG.selMgt()); }
            if (op === "mapply") { return MG.applySel(A); }
            if (op === "mread") { return "OK|" + MG.str(MG.readSel(A)); }
            if (op === "err") { return "OK|" + String(MG.lastErr || ""); }
            if (op === "nest") { return MG.nest(A); }
            if (op === "stat") { var S = MG.find(String(A.key || "")).st; return "OK|" + (MG.valid(S) ? "1" : "0") + "|" + MG.desc(S); }
            if (op === "bt") { return MG.bt(A); }
            if (op === "key") { return "OK|" + MG.key(A.cat, A.id, A.W, A.H); }
            throw new Fail("UNKNOWN", "mgt:" + op);
        });
    };
    H.hook.prCust = function (op, W) {
        return wrap(function () {
            if (op === "read2") { return "OK|" + MG.prRead(); }
            if (op === "write2") { return "OK|" + MG.prWrite(W || []); }
            if (op === "fonts") { return "OK|[]"; }
            throw new Fail("AE_ONLY");
        });
    };
    MG.wrap = wrap; // jsx/prtools.jsx
    H.hook.MG = MG; // testler için
    // Moraj.run({cat:"mogrt"}) kullanılmaz
    return function () { throw new Fail("UNKNOWN", "mogrt"); };
});
