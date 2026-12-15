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
    // js/prmgt.js ile AYNI kural
    MG.key = function (cat, id, W, Hh) { return (String(cat) + "_" + String(id) + "_" + Math.round(W) + "x" + Math.round(Hh)).replace(/[^A-Za-z0-9_\-]/g, "_"); };
    MG.path = function (key, ext) { return String(MG.dir(false).fsName).replace(/\\/g, "/") + "/" + key + (ext || ".mogrt"); };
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
    MG.manCache = {};
    MG.man = function (key) {
        if (MG.manCache[key]) { return MG.manCache[key]; }
        var s = MG.readText(MG.path(key, ".json")), o = null;
        if (s) { try { o = MG.parse(s); } catch (e) { o = null; } }
        if (o) { MG.manCache[key] = o; }
        return o;
    };
    // Premiere: şablon adından (Temel Grafikler bileşeninin görünen adı) özellik listesi
    MG.manByTpl = function (tpl) {
        var d = MG.dir(false), fs, i, k, m;
        tpl = String(tpl || "");
        for (k in MG.manCache) { if (MG.manCache.hasOwnProperty(k) && MG.manCache[k].tpl === tpl) { return MG.manCache[k]; } }
        if (!d.exists) { return null; }
        try { fs = d.getFiles("*.json") || []; } catch (e) { fs = []; }
        for (i = 0; i < fs.length; i++) {
            k = String(fs[i].name).replace(/\.json$/i, "");
            if (MG.manCache[k]) { continue; }
            m = MG.man(k);
            if (m && m.tpl === tpl) { return m; }
        }
        return null;
    };
    MG.list = function () {
        var d = MG.dir(false), keys = [], fs, i, bt = false, api = false;
        if (d.exists) {
            try { fs = d.getFiles("*.mogrt") || []; } catch (e) { fs = []; }
            for (i = 0; i < fs.length; i++) { keys.push(String(fs[i].name).replace(/\.mogrt$/i, "")); }
        }
        if (APP === "premierepro") {
            try { bt = typeof BridgeTalk !== "undefined" && !!BridgeTalk.isRunning && !!BridgeTalk.isRunning("aftereffects"); } catch (eB) { bt = false; }
            try { var sq = app.project.activeSequence; api = !!(sq && typeof sq.importMGT === "function"); } catch (eA) { api = false; }
        } else if (APP === "aftereffects") {
            try { api = parseFloat(app.version) >= 15; } catch (eV) { api = false; }
        }
        return { dir: String(d.fsName).replace(/\\/g, "/"), ver: MG.VER, app: APP, keys: keys, bt: bt, api: api };
    };

    // ------------------------------------------------------------------
    //  AFTER EFFECTS: üretim
    // ------------------------------------------------------------------
    MG.copy = function (P) { var Q = {}, k; for (k in P) { if (P.hasOwnProperty(k)) { Q[k] = P[k]; } } return Q; };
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
        if (cat !== "mogrt" && AE.MOD[cat]) { AE.MOD[cat](comp, Q, warns, []); return; }
        if (inArr(AE.MODS, cat)) { throw new Fail("NO_MOD", cat); }
        throw new Fail("MGT_CAT", cat);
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
        return s.replace(/^(FLUX|Moraj)\s*((Şekil|Sayaç|Yazı|Element|Efekt)\s*)?(·\s*)?/, "").replace(/^\s+|\s+$/g, "") || s;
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
                if (!entry(nm)) { var e0 = { n: nm, k: k, g: g, r: r, p: curPart }; if (ex) { e0.min = ex.min; e0.max = ex.max; } out.push(e0); }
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
            var e = { n: nm, k: k, g: g, r: r, p: curPart };
            if (ex) { e.min = ex.min; e.max = ex.max; }
            out.push(e);
            return true;
        };
        var uniq = function (nm, layerShort) {
            if (!used[nm] || pre[nm]) { return nm; }
            var b = (layerShort ? layerShort + " · " : "") + nm, k = 2, c = b;
            while (used[c] && k < 40) { c = b + " " + (k++); }
            return c;
        };
        var texts = 0, vec = 0, X, nmT, mine = {}, curPart = "";
        for (i = 1; i <= tpl.numLayers; i++) {
            X = tpl.layer(i);
            var guide = false;
            try { guide = !!X.guideLayer; } catch (eg) { guide = false; }
            // Parça (Özelleştir'in etiket bağlamı) ve grup adı: ana şekil / yazı / kutu / imleç / sayaç
            curPart = (cat === "counter" || guide || String(X.name) === "Kontrol") ? "counter" : (X instanceof TextLayer ? "text" : AE.CU.part(X));
            var ls = curPart === "main" || curPart === "counter" ? "" : (MG.PARTS[curPart] || MG.sname(X.name, item));
            var gL = curPart === "counter" ? "Sayaç" : (curPart === "main" ? "Şekil" : (ls || "Ayarlar"));
            if (X instanceof TextLayer) {
                var sp = null, exprOn = false;
                try { sp = AE.CU.src(X); exprOn = !!(sp.expressionEnabled && sp.expression); } catch (eS) { sp = null; }
                if (sp && !exprOn) {
                    // Yazı öğesinde "Yazı", "Yazı 2"...; sayaç / şekilde katmanın kendi adı (sayaç modülünün EGP adlarıyla aynı)
                    if (cat === "text" || /^(FLUX|Moraj)/.test(String(X.name))) { texts++; nmT = texts > 1 ? "Yazı " + texts : "Yazı"; }
                    else { nmT = String(X.name); }
                    var grp = guide ? "Sayaç" : nmT;
                    add(sp, uniq(nmT, ""), "st", grp, guide ? "g" : "x");
                    if (!guide && cat !== "counter") { MG.textExtras(tpl, X, nmT, grp, add, uniq, mine); }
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
                add(q, uniq(ls && curPart !== "text" ? ls + " · " + fn : fn, ls), k, g2, fn, k === "n" && /Boyut/.test(fn) ? { min: 10, max: 400 } : null);
            }
            if (X instanceof ShapeLayer && vec < MG.MAXV) { vec += MG.vecEss(X, ls, gL, add, uniq, MG.MAXV - vec); }
        }
        return out;
    };
    // Yazı rengi (Doldur efekti, efekt yığınının başında) + yazı boyutu (Slider -> Ölçek ifadesi)
    MG.textExtras = function (tpl, X, nmT, grp, add, uniq, mine) {
        var td = null, stroke = false, E = AE.fx(X), j, hasFill = false;
        try { td = AE.CU.src(X).value; stroke = !!td.applyStroke; } catch (e) { td = null; }
        for (j = 1; j <= E.numProperties; j++) { try { if (E.property(j).matchName === "ADBE Fill") { hasFill = true; } } catch (e1) { } }
        if (!AE.CU.fillFx(X) && !hasFill && !stroke) {
            try {
                var fx = E.addProperty("ADBE Fill");
                fx.name = nmT + " Rengi";
                mine[X.index + ":" + fx.name] = 1;
                var c = fx.property("ADBE Fill-0002");
                try { c.setValue(AE.c4(td && td.fillColor ? td.fillColor : [1, 1, 1])); } catch (eC) { }
                try { fx.moveTo(1); } catch (eM) { }
                add(c, uniq(nmT + " Rengi", ""), "c", grp, "Yazı Rengi");
            } catch (eF) { }
        }
        var sc = null;
        try { sc = AE.tf(X, "ADBE Scale"); } catch (eS) { sc = null; }
        if (sc && !(sc.expressionEnabled && sc.expression)) {
            try {
                var snm = nmT + " Boyutu", sl = AE.slider(X, snm, 100);
                mine[X.index + ":" + snm] = 1;
                sc.expression = "var k = effect(" + AE.q(snm) + ")(1) / 100;\nvalue * k;";
                add(sl, uniq(snm, ""), "n", grp, "sz", { min: 10, max: 400 });
            } catch (eZ) { }
        }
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
    MG.build = function (A) {
        if (APP !== "aftereffects") { throw new Fail("AE_ONLY"); }
        var P = A.P || {}, cat = String(P.cat || A.cat || ""), id = String(P.id || A.id || "");
        if (!cat || !id) { throw new Fail("MGT_CAT", cat + ":" + id); }
        var W = Math.round(clamp(Number(A.W) || 1920, 16, 8192)), Hh = Math.round(clamp(Number(A.H) || 1080, 16, 8192)), fps = clamp(Number(A.fps) || 30, 1, 120);
        var key = MG.key(cat, id, W, Hh), dir = MG.dir(true), path = String(dir.fsName).replace(/\\/g, "/") + "/" + key + ".mogrt", f = new File(path);
        if (f.exists && !A.force) { return "OK|skip|" + path + "|"; }
        var name = String(A.name || id).substring(0, 60), dur = clamp(Number(A.dur) || 5, 1, 120);
        var before = {}, i, warns = [], prev = null, err = null, man = null, tpl = null;
        for (i = 1; i <= app.project.numItems; i++) { before[app.project.item(i).id] = 1; }
        try { prev = app.project.activeItem; } catch (eP) { prev = null; }
        AE._fok = {}; AE._fchk = false; AE.fontLog = [];
        app.beginUndoGroup("FLUX: Premiere şablonu");
        try {
            var F = app.project.items.addFolder(MG.TMP);
            var comp = app.project.items.addComp("FLUX · " + name, W, Hh, 1, dur, fps);
            try { comp.parentFolder = F; } catch (eF) { }
            if (typeof comp.exportAsMotionGraphicsTemplate !== "function") { throw new Fail("MGT_API", String(app.version)); }
            MG.make(comp, cat, P, warns);
            tpl = MG.tplOf(comp);
            if (tpl !== comp) { try { tpl.parentFolder = F; } catch (eF2) { } }
            man = MG.ess(tpl, cat, tpl.name, warns);
            try { tpl.motionGraphicsTemplateName = "FLUX · " + name; } catch (eN) { }
            if (f.exists) { try { f.remove(); } catch (eR) { } }
            var ok = false;
            try { ok = tpl.exportAsMotionGraphicsTemplate(true, f.fsName) !== false; } catch (eX) { throw new Fail("MGT_EXPORT", String(eX)); }
            if (!ok || !(new File(path)).exists) { throw new Fail("MGT_EXPORT", key); }
            var mid = cat === "shape" ? id.replace(/^sh_/, "") : id;
            var M = { v: 1, key: key, name: name, tpl: "FLUX · " + name, cat: cat, id: mid, pid: id, W: W, H: Hh, dur: Number(tpl.duration) || dur, host: H.version, props: man };
            MG.writeText(MG.path(key, ".json"), MG.str(M));
            MG.manCache[key] = M;
        } catch (e) { err = e; }
        finally {
            MG.cleanup(before);
            app.endUndoGroup();
            if (prev && prev instanceof CompItem) { try { prev.openInViewer(); } catch (eV) { } }
        }
        if (err) {
            try { if (f.exists) { f.remove(); } } catch (eD) { }
            throw err;
        }
        return "OK|built|" + path + "|" + H.uniq(warns).join(",");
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
    MG.place = function (A) {
        if (APP !== "premierepro") { throw new Fail("PR_ONLY"); }
        var seq = app.project.activeSequence;
        if (!seq) { throw new Fail("NO_SEQ"); }
        var key = String(A.key || ""), path = MG.path(key), f = new File(path);
        if (!key || !f.exists) { throw new Fail("MGT_MISSING", key); }
        if (typeof seq.importMGT !== "function") { throw new Fail("MGT_API_PR"); }
        var fps = PR.fps(seq), warns = [], t = PR.ph(seq), i, M = MG.man(key);
        if (t < 0) { t = 0; }
        var d = Number(A.dur) || (M && Number(M.dur)) || 5;
        var clips = MG.selClips(seq), tr = PR.clipTrack(seq, clips, t, d, warns), vi = 0;
        vi = MG.trackIdx(seq, tr);
        var before = tr.clips.numItems, ti = null, emsg = "";
        try { ti = seq.importMGT(f.fsName, PR.T(t).ticks, vi, 0); } catch (eI) { ti = null; emsg = String(eI); }
        // Dönüş değeri (TrackItem) bazı sürümlerde boş: izde imleçte başlayan yeni klip aranır
        if (!ti) {
            for (i = 0; i < tr.clips.numItems; i++) {
                var c = tr.clips[i];
                try { if (Math.abs(c.start.seconds - t) < 1 / fps) { ti = c; break; } } catch (eC) { }
            }
            if (!ti && tr.clips.numItems <= before) { throw new Fail("MGT_IMPORT", emsg || key); }
        }
        // Sekans boyutu şablondan farklıysa: kısa kenar oranında Hareket > Ölçek
        if (ti && M && M.W && M.H) {
            var k = Math.min(seq.frameSizeHorizontal, seq.frameSizeVertical) / Math.min(M.W, M.H);
            if (Math.abs(k - 1) > 0.01) {
                try {
                    var m = PR.motion(ti), sp = m ? PR.param(m, PR.N_SCALE, 1) : null;
                    if (sp) { sp.setValue(Math.round(k * 1000) / 10, true); warns.push("MGT_SCALED"); }
                } catch (eS) { }
            }
        }
        if (ti) { try { ti.setSelected(true, true); } catch (eSel) { } }
        return "OK|1|" + H.uniq(warns).join(",");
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
    MG.prRead = function () {
        var ti = MG.prItem(), mc = MG.mgc(ti), G = [], gi = {}, name = "", kind = "mgt", id = "", i;
        var grp = function (n, part, ty) {
            if (gi[n] === undefined) { gi[n] = G.length; G.push({ n: n, part: part, ty: ty, f: [] }); }
            return G[gi[n]];
        };
        var fld = AE.CU.fld;
        if (mc) {
            name = String(mc.displayName || ti.name || "");
            var M = MG.manByTpl(name), props = mc.properties, n = 0;
            try { n = props.numItems; } catch (eN) { n = 0; }
            if (M) { kind = String(M.cat || "mgt"); id = String(M.id || ""); name = String(M.tpl || name); }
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
                            if (typeof raw === "string") { grp(g, part, ty).f.push(fld({ id: P + "t", k: "t", r: pn, v: raw })); }
                            continue;
                        }
                        var tx = String(o.textEditValue === undefined ? "" : o.textEditValue).replace(/\r\n?/g, "\n");
                        if (me && me.r === "g") { grp("Sayaç", "counter", "counter").f.push(fld({ id: P + "x", k: "t", r: "g:" + pn, v: tx, one: true })); continue; }
                        var GT = grp(g, "text", "text");
                        GT.f.push(fld({ id: P + "x", k: "t", r: "x", v: tx }));
                        if (o.capPropFontEdit && isArr(o.fontEditValue) && o.fontEditValue.length) { GT.f.push(fld({ id: P + "font", k: "font", r: "font", v: String(o.fontEditValue[0]) })); }
                        if (o.capPropFontSizeEdit && isArr(o.fontSizeEditValue) && o.fontSizeEditValue.length) { GT.f.push(fld({ id: P + "fs", k: "n", r: "fs", v: Number(o.fontSizeEditValue[0]) || 0, min: 1, max: 1296, step: 1, u: "px" })); }
                    } else if (k === "c") {
                        var cv = p.getColorValue();
                        if (!isArr(cv) || cv.length < 3) { continue; }
                        var o4 = cv.length >= 4 ? 1 : 0;
                        var cr = (me && me.r && me.r !== "vf" && me.r !== "vs") ? String(me.r) : pn;
                        grp(g, part, ty).f.push(fld({ id: P + "c", k: "c", r: cr, v: "#" + MG.hex2(cv[o4]) + MG.hex2(cv[o4 + 1]) + MG.hex2(cv[o4 + 2]) }));
                    } else if (k === "n") {
                        var nv = Number(p.getValue());
                        if (!isFinite(nv)) { continue; }
                        if (me && me.r === "sz") { grp(g, part, ty).f.push(fld({ id: P + "n", k: "n", r: "sz", v: nv, min: 10, max: 400, step: 1, u: "%" })); }
                        else { grp(g, part, ty).f.push(fld({ id: P + "n", k: "n", r: me && me.r && me.r !== "vw" ? String(me.r) : pn, v: nv, step: 0.1, min: me && me.min !== undefined ? me.min : undefined, max: me && me.max !== undefined ? me.max : undefined })); }
                    } else if (k === "b") {
                        grp(g, part, ty).f.push(fld({ id: P + "b", k: "b", r: me && me.r ? String(me.r) : pn, v: !!p.getValue() }));
                    } else if (k === "t") {
                        grp(g, part, ty).f.push(fld({ id: P + "t", k: "t", r: pn, v: String(p.getValue()) }));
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
                if (mm) { grp(G.length ? "Yazı " + (G.length + 1) : "Yazı", "text", "text").f.push(fld({ id: "R:" + i + ":x", k: "ro", r: "x", v: mm[1] })); }
            }
            if (!G.length) { throw new Fail("PR_CUST_NOMGT"); }
            kind = "prtext";
            try { name = String(ti.name); } catch (eTN) { name = ""; }
        }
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
        } else if (a === "font" && isArr(o.fontEditValue)) {
            for (i = 0; i < o.fontEditValue.length; i++) { o.fontEditValue[i] = String(v); }
        } else if (a === "fs" && isArr(o.fontSizeEditValue)) {
            for (i = 0; i < o.fontSizeEditValue.length; i++) { o.fontSizeEditValue[i] = clamp(Number(v) || 1, 1, 1296); }
        } else { return false; }
        return true;
    };
    MG.prWrite = function (W) {
        var ti = MG.prItem(), mc = MG.mgc(ti), n = 0, warns = [], i;
        if (!mc) { throw new Fail("PR_CUST_NOMGT"); }
        for (i = 0; i < W.length; i++) {
            var w = W[i], a = String(w.id || "").split(":"), p = null;
            if (a[0] !== "M") { continue; }
            try { p = mc.properties[Number(a[1])]; } catch (eP) { p = null; }
            if (!p) { continue; }
            try {
                if (a[2] === "x" || a[2] === "font" || a[2] === "fs") {
                    var raw = p.getValue(), o = MG.stJSON(raw);
                    if (o) { if (MG.stSet(o, a[2], w.v)) { p.setValue(MG.str(o), true); } }
                    else if (a[2] === "x") { p.setValue(String(w.v), true); }
                    else { continue; }
                } else if (a[2] === "c") {
                    var c = AE.rgb(w.v, [1, 1, 1]);
                    p.setColorValue(255, Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255), true);
                } else if (a[2] === "n") { p.setValue(Number(w.v) || 0, true); }
                else if (a[2] === "b") { p.setValue(!!w.v, true); }
                else if (a[2] === "t") { p.setValue(String(w.v), true); }
                else { continue; }
                n++;
            } catch (eW) { warns.push("CUST_FAIL"); }
        }
        return n + "|" + H.uniq(warns).join(",");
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
    H.hook.mgt = function (op, A) {
        A = A || {};
        return wrap(function () {
            if (op === "list") { return "OK|" + MG.str(MG.list()); }
            if (op === "has") { return "OK|" + ((new File(MG.path(String(A.key || "")))).exists ? "1" : "0"); }
            if (op === "build") { return MG.build(A); }
            if (op === "place") { return MG.place(A); }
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
    H.hook.MG = MG; // testler için
    // Moraj.run({cat:"mogrt"}) kullanılmaz
    return function () { throw new Fail("UNKNOWN", "mogrt"); };
});
