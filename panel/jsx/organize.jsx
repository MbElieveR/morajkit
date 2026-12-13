/* FLUX — Katman Düzenleyici + Derin Kompozisyon Kopyalayıcı (yalnız After Effects)
 * Moraj.ext("organize", ...) — host.jsx'ten sonra yüklenir. ES3.
 * Panel girişi: Moraj.org({ op: "peek" | "scan" | "layers" | "group" | "dupScan" | "dup", ... })
 *   peek: hafif durum (aktif komp, katman / seçim sayısı, derin kopya hedefi) — panel açıkken yoklanır
 *   -> "OK|<json>"  veya  "ERR|<KOD>|<detay>"
 * Etkin kompozisyon gerekmeyen işler (proje klasörleme, Proje panelindeki seçimden derin kopya) da
 * Moraj.run'ın "etkin komp" koşuluna takılmasın diye kendi giriş noktası vardır.
 * Her işlem tek bir geri alma adımıdır (app.beginUndoGroup / endUndoGroup).
 *
 * Katman Düzenleyici (op "layers"):
 *   label  : türe göre etiket rengi           prefix : türe göre ad öneki (TXT_, SHP_ ...)
 *   pre/suf: seçili / tüm katmanlara serbest ön ek / son ek
 *   sort   : "none" | "safe" (yalnız görüntü üretmeyen katmanlar: kamera, ışık, null, ses en üste)
 *            | "full" (tüm katmanlar türe göre; görüntü sırası değişebilir, iz matı çiftleri birlikte taşınır)
 *   unused : boş / kullanılmayan katmanları bul ve seç   shy: yardımcı null'ları shy yap + hideShyLayers
 *   flux   : FLUX ile oluşturulmuş katmanları (yorum: FLUX#...) bul ve seç
 *   folders: Proje panelinde kökteki öğeleri türe göre klasörle (Comps, Footage, Audio, Images, Solids)
 *   Katman adları değişince aynı komptaki ve diğer kompların comp("...").layer("...") ifadeleri güncellenir.
 *
 * Derin kopya (op "dup"): hedef komp(lar) ve içindeki tüm iç içe precomp'lar kopyalanır; kopyalar
 * birbirini kullanır (layer.replaceSource). Aynı precomp bir kez kopyalanır. Footage paylaşılır.
 * Hedef: Proje panelinde seçili kompler; yoksa / aktif kompta precomp katmanı seçiliyse onların kaynağı;
 * yoksa aktif komp. Precomp katman adları yeni kaynağın adını alır (elle verilmiş özel ad korunur);
 * kopyalardaki ifadelerde comp("eski") -> comp("yeni") ve layer("eski katman adı") -> layer("yeni") güncellenir.
 * P.name: tek kökte yeni kök adı (boşsa "<Ad> 02"). Bitince yeni kök görüntüleyicide açılır. Döngü korumalı.
 */
Moraj.ext("organize", function (AE, H) {
    var Fail = H.Fail, inArr = H.inArr;

    // ---------------- küçük yardımcılar ----------------
    function js(v) {
        if (v === null || v === undefined) { return "null"; }
        if (typeof v === "number") { return isFinite(v) ? String(v) : "0"; }
        if (typeof v === "boolean") { return v ? "true" : "false"; }
        if (typeof v === "string") { return '"' + v.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r\n|\r|\n/g, "\\n").replace(/[\u0000-\u001f]/g, " ") + '"'; }
        var i, a = [];
        if (H.isArr(v)) { for (i = 0; i < v.length; i++) { a.push(js(v[i])); } return "[" + a.join(",") + "]"; }
        for (i in v) { if (v.hasOwnProperty(i)) { a.push(js(String(i)) + ":" + js(v[i])); } }
        return "{" + a.join(",") + "}";
    }
    function has(o, k) { return o.hasOwnProperty(k); }
    function isComp(it) { return !!it && it instanceof CompItem; }
    function isFolder(it) { return !!it && it instanceof FolderItem; }
    function isFootage(it) { return !!it && it instanceof FootageItem; }
    function srcOf(L) { try { return L.source || null; } catch (e) { return null; } }
    function idOf(it) { try { if (it.id !== undefined && it.id !== null) { return "i" + it.id; } } catch (e) { } return null; }
    // Kilitli katmanda değişiklik: geçici aç, sonra yeniden kilitle
    function unlocked(L, fn) {
        var lk = false;
        try { lk = !!L.locked; } catch (e0) { lk = false; }
        if (lk) { try { L.locked = false; } catch (e1) { } }
        try { return fn(); } finally { if (lk) { try { L.locked = true; } catch (e2) { } } }
    }
    function layersOf(comp) { var a = [], i; for (i = 1; i <= comp.numLayers; i++) { a.push(comp.layer(i)); } return a; }
    function projItems() { var a = [], i, P = app.project; for (i = 1; i <= P.numItems; i++) { a.push(P.item(i)); } return a; }
    function compsOf() { var a = projItems(), r = [], i; for (i = 0; i < a.length; i++) { if (isComp(a[i])) { r.push(a[i]); } } return r; }

    // ---------------- katman türü ----------------
    // Etiket numaraları AE'nin varsayılan etiket listesine göre (Tercihler > Etiketler):
    // 1 Kırmızı 2 Sarı 3 Su 4 Pembe 5 Lavanta 6 Şeftali 7 Deniz Köpüğü 8 Mavi 9 Yeşil 10 Mor 11 Turuncu
    // 12 Kahve 13 Fuşya 14 Camgöbeği 15 Kumtaşı 16 Koyu Yeşil
    var KINDS = ["camera", "light", "null", "adjust", "audio", "text", "shape", "precomp", "video", "image", "solid", "other"];
    var LABEL = { text: 2, shape: 8, solid: 15, "null": 10, camera: 14, light: 6, audio: 9, precomp: 11, video: 3, image: 7, adjust: 5, other: 0 };
    var PFX = { text: "TXT_", shape: "SHP_", solid: "SOL_", "null": "NUL_", camera: "CAM_", light: "LGT_", audio: "AUD_", precomp: "PRE_", video: "VID_", image: "IMG_", adjust: "ADJ_", other: "" };
    var PFX_RE = /^(TXT|SHP|SOL|NUL|CAM|LGT|AUD|PRE|VID|IMG|ADJ)_/;
    // görüntü üretmeyen türler: sıraları değişse de kare değişmez
    var NONVIS = { camera: 1, light: 1, "null": 1, audio: 1 };

    function kindOf(L) {
        if (L instanceof TextLayer) { return "text"; }
        if (L instanceof ShapeLayer) { return "shape"; }
        if (L instanceof CameraLayer) { return "camera"; }
        if (L instanceof LightLayer) { return "light"; }
        try { if (L.nullLayer) { return "null"; } } catch (e0) { }
        try { if (L.adjustmentLayer) { return "adjust"; } } catch (e1) { }
        var s = srcOf(L);
        if (!s) { return "other"; }
        if (isComp(s)) { return "precomp"; }
        var ms = null;
        try { ms = s.mainSource; } catch (e2) { ms = null; }
        try { if (ms && typeof SolidSource !== "undefined" && ms instanceof SolidSource) { return "solid"; } } catch (e3) { }
        var hv = true, ha = false;
        try { hv = !!s.hasVideo; ha = !!s.hasAudio; } catch (e4) { }
        if (!hv && ha) { return "audio"; }
        try { if (ms && ms.isStill) { return "image"; } } catch (e5) { }
        return "video";
    }
    function itemKind(it) {
        if (isComp(it)) { return "comp"; }
        if (!isFootage(it)) { return ""; }
        var ms = null;
        try { ms = it.mainSource; } catch (e0) { ms = null; }
        try { if (ms && typeof SolidSource !== "undefined" && ms instanceof SolidSource) { return "solid"; } } catch (e1) { }
        var hv = true, ha = false;
        try { hv = !!it.hasVideo; ha = !!it.hasAudio; } catch (e2) { }
        if (!hv && ha) { return "audio"; }
        try { if (ms && ms.isStill) { return "image"; } } catch (e3) { }
        return "footage";
    }

    // ---------------- ifadeler ----------------
    function isProp(p) {
        try { return p.propertyType === PropertyType.PROPERTY; } catch (e) { return false; }
    }
    // Katmandaki tüm ifadeli özellikleri gezer: fn(prop, exprText)
    function walkExpr(group, fn, depth) {
        if (depth > 40 || !group) { return; }
        var n = 0, i;
        try { n = group.numProperties || 0; } catch (e0) { n = 0; }
        for (i = 1; i <= n; i++) {
            var p = null;
            try { p = group.property(i); } catch (e1) { p = null; }
            if (!p) { continue; }
            if (isProp(p)) {
                var ex = "";
                try { ex = p.canSetExpression ? String(p.expression || "") : ""; } catch (e2) { ex = ""; }
                if (ex) { fn(p, ex); }
            } else { walkExpr(p, fn, depth + 1); }
        }
    }
    function exprOfComp(comp, fn) {
        var i;
        for (i = 1; i <= comp.numLayers; i++) { walkExpr(comp.layer(i), fn, 0); }
    }
    function setExpr(p, txt) {
        try { p.expression = txt; return true; } catch (e) { return false; }
    }
    function reEsc(s) { return String(s).replace(/[\\^$.*+?()[\]{}|\/]/g, "\\$&"); }
    // ifade dizesindeki tırnaklı ad: "ad" veya 'ad'
    function quoted(name, g) { return "([\"'])" + reEsc(name) + "\\" + (g || 1); }

    // Katman adı değişimleri -> ifadeler. map: eskiAd -> yeniAd (tek komp)
    // Aynı komp: layer("eski")  — thisComp.layer / layer() / comp("X").layer() (X bu komp ise)
    // Diğer kompler: comp("bu komp").layer("eski")
    function fixLayerRefs(comp, ren, scope) {
        var olds = [], k, n = 0;
        for (k in ren) { if (has(ren, k)) { olds.push(k); } }
        if (!olds.length) { return 0; }
        var comps = scope || compsOf(), ci;
        for (ci = 0; ci < comps.length; ci++) {
            var C = comps[ci], same = C === comp;
            exprOfComp(C, function (p, ex) {
                var out = ex, j;
                for (j = 0; j < olds.length; j++) {
                    var o = olds[j], nw = ren[o];
                    if (out.indexOf(o) < 0) { continue; }
                    if (same) {
                        // thisComp.layer("eski") ve çıplak layer("eski") (başka bir nesnenin .layer'ı değil)
                        out = out.replace(new RegExp("(\\bthisComp\\s*\\.\\s*layer\\s*\\(\\s*)" + quoted(o, 2) + "(\\s*\\))", "g"), function (m, a, q, c) { return a + q + nw + q + c; });
                        out = out.replace(new RegExp("(^|[^\\w$.])(layer\\s*\\(\\s*)" + quoted(o, 3) + "(\\s*\\))", "g"), function (m, a, b, q, c) { return a + b + q + nw + q + c; });
                    }
                    out = out.replace(new RegExp("(comp\\s*\\(\\s*" + quoted(comp.name, 2) + "\\s*\\)\\s*\\.\\s*layer\\s*\\(\\s*)" + quoted(o, 3) + "(\\s*\\))", "g"), function (m, a, q1, q, c) { return a + q + nw + q + c; });
                }
                if (out !== ex && setExpr(p, out)) { n++; }
            });
        }
        return n;
    }

    // ---------------- hedef katmanlar ----------------
    function activeComp() { var c = app.project.activeItem; return isComp(c) ? c : null; }
    function targets(comp) {
        var sel = comp.selectedLayers, a = [], i;
        if (sel && sel.length) { for (i = 0; i < sel.length; i++) { a.push(sel[i]); } return { ls: a, sel: true }; }
        return { ls: layersOf(comp), sel: false };
    }
    function tagOf(L) { try { var c = String(L.comment || ""); return /^FLUX#/.test(c) ? c : ""; } catch (e) { return ""; } }
    // iz matı: L'nin hemen altındaki katman L'yi mat olarak kullanıyor mu (klasik) / L başka katmanın trackMatteLayer'ı mı
    function matteUser(L) {
        try { if (L.trackMatteType !== undefined && L.trackMatteType !== TrackMatteType.NO_TRACK_MATTE) { return true; } } catch (e) { }
        return false;
    }
    // AE 2023+: trackMatteLayer ile bağlı mat sıradan bağımsızdır
    function modernMatte(L) { try { return !!L.trackMatteLayer; } catch (e) { return false; } }
    function matteSet(comp) {
        var s = {}, i, L, M;
        for (i = 1; i <= comp.numLayers; i++) {
            L = comp.layer(i);
            if (!matteUser(L)) { continue; }
            M = null;
            try { M = L.trackMatteLayer || null; } catch (e) { M = null; }
            if (!M && i > 1) { M = comp.layer(i - 1); }
            if (M) { s[M.index] = L.index; }
        }
        return s;
    }

    // ---------------- sıralama ----------------
    function rank(k) { for (var i = 0; i < KINDS.length; i++) { if (KINDS[i] === k) { return i; } } return KINDS.length; }
    function stableSort(a, key) {
        var t = [], i;
        for (i = 0; i < a.length; i++) { t.push({ v: a[i], k: key(a[i]), i: i }); }
        t.sort(function (x, y) { return x.k !== y.k ? x.k - y.k : x.i - y.i; });
        var r = [];
        for (i = 0; i < t.length; i++) { r.push(t[i].v); }
        return r;
    }
    // İstenen tam sırayı uygula (yalnız gereken taşımalar)
    function applyOrder(comp, want) {
        var k, moved = 0;
        for (k = 0; k < want.length; k++) {
            var cur = comp.layer(k + 1);
            if (cur === want[k]) { continue; }
            (function (W, C) { unlocked(W, function () { W.moveBefore(C); }); })(want[k], cur);
            moved++;
        }
        return moved;
    }
    // birimler: iz matı kullanan katman + matı tek birim (matı üstte)
    function units(comp, ls) {
        var inT = {}, i, u = [], used = {};
        for (i = 0; i < ls.length; i++) { inT[ls[i].index] = true; }
        var all = layersOf(comp);
        for (i = 0; i < all.length; i++) {
            var L = all[i];
            if (!inT[L.index] || used[L.index]) { continue; }
            var grp = [L];
            used[L.index] = true;
            // L bir mat ise kullanıcıyı (altındakini) yanına al; kullanıcının türü sayılır
            var nx = i + 1 < all.length ? all[i + 1] : null, k = kindOf(L);
            if (nx && matteUser(nx) && inT[nx.index] && !used[nx.index]) {
                var M = null;
                try { M = nx.trackMatteLayer || null; } catch (e) { M = null; }
                if (!M || M === L) { grp.push(nx); used[nx.index] = true; k = kindOf(nx); }
            }
            u.push({ ls: grp, k: k });
        }
        return u;
    }
    function sortLayers(comp, ls, mode, warns) {
        var all = layersOf(comp), inT = {}, i, j;
        for (i = 0; i < ls.length; i++) { inT[ls[i].index] = true; }
        var mats = matteSet(comp), slots = [], U;
        if (mode === "safe") {
            // görüntü üretmeyenler (mat olmayanlar) en üste, türe göre; diğerlerinin sırası aynen kalır
            var top = [], rest = [];
            for (i = 0; i < all.length; i++) {
                var L = all[i], k = kindOf(L);
                if (inT[L.index] && NONVIS[k] && !has(mats, L.index)) { top.push(L); } else { rest.push(L); }
            }
            top = stableSort(top, function (x) { return rank(kindOf(x)); });
            return applyOrder(comp, top.concat(rest));
        }
        // full: hedeflerin kapladığı yuvalara türe göre sıralı birimler.
        // Klasik iz matı çiftinin yalnız bir yarısı hedefteyse ikisi de yerinde kalır.
        var keep = [];
        for (i = 0; i < all.length; i++) {
            var X = all[i], ok = !!inT[X.index];
            if (ok && matteUser(X) && i > 0 && !modernMatte(X)) { ok = !!inT[all[i - 1].index]; }
            if (ok && has(mats, X.index) && i + 1 < all.length && all[i + 1].index === mats[X.index]) { ok = !!inT[all[i + 1].index]; }
            if (ok) { keep.push(X); }
        }
        if (keep.length < ls.length) { warns.push("ORG_MATTE_KEPT"); }
        ls = keep; inT = {};
        for (i = 0; i < ls.length; i++) { inT[ls[i].index] = true; }
        U = stableSort(units(comp, ls), function (x) { return rank(x.k); });
        for (i = 0; i < all.length; i++) { if (inT[all[i].index]) { slots.push(i); } }
        var flat = [];
        for (i = 0; i < U.length; i++) { for (j = 0; j < U[i].ls.length; j++) { flat.push(U[i].ls[j]); } }
        var want = all.slice(0);
        for (i = 0; i < slots.length; i++) { want[slots[i]] = flat[i]; }
        if (ls.length < all.length) { warns.push("ORG_SORT_SEL"); }
        return applyOrder(comp, want);
    }

    // ---------------- boş / kullanılmayan ----------------
    function opacityZero(L) {
        var p = null;
        try { p = L.property("ADBE Transform Group").property("ADBE Opacity"); } catch (e) { p = null; }
        if (!p) { return false; }
        try { if (p.expressionEnabled && p.expression) { return false; } } catch (e1) { }
        try {
            if (p.numKeys > 0) {
                for (var k = 1; k <= p.numKeys; k++) { if (Number(p.keyValue(k)) > 0) { return false; } }
                return true;
            }
            return Number(p.value) <= 0;
        } catch (e2) { return false; }
    }
    function isEmpty(L, k) {
        try {
            if (k === "text") {
                var d = L.property("ADBE Text Properties").property("ADBE Text Document");
                if (d.numKeys > 0 || (d.expressionEnabled && d.expression)) { return false; }
                return String(d.value.text).replace(/[\s\u00a0]+/g, "") === "";
            }
            if (k === "shape") { return L.property("ADBE Root Vectors Group").numProperties === 0; }
        } catch (e) { }
        return false;
    }
    // reasons: "out" komp dışı, "op0" opaklık 0, "off" gizli ve sesi kapalı, "empty" boş yazı/şekil
    function unusedScan(comp, ls) {
        var all = layersOf(comp), parents = {}, mats = matteSet(comp), refs = [], i, out = [];
        for (i = 0; i < all.length; i++) { try { if (all[i].parent) { parents[all[i].parent.index] = true; } } catch (e) { } }
        exprOfComp(comp, function (p, ex) { refs.push(ex); });
        var refTxt = refs.join("\n");
        for (i = 0; i < ls.length; i++) {
            var L = ls[i], k = kindOf(L), why = "";
            var a = Math.min(L.inPoint, L.outPoint), b = Math.max(L.inPoint, L.outPoint);
            var used = !!parents[L.index] || has(mats, L.index) || (refTxt && new RegExp("layer\\s*\\(\\s*" + quoted(L.name) + "\\s*\\)").test(refTxt));
            if (b <= 0 || a >= comp.duration) { why = "out"; }
            else if (used) { why = ""; }
            else if (isEmpty(L, k)) { why = "empty"; }
            else if (k !== "camera" && k !== "light" && k !== "null" && k !== "audio" && opacityZero(L)) { why = "op0"; }
            else {
                var vOff = true, aOff = true;
                try { vOff = !L.enabled; } catch (e1) { vOff = false; }
                try { if (L.hasAudio) { aOff = !L.audioEnabled; } } catch (e2) { }
                if (k === "null" || k === "camera" || k === "light") { vOff = vOff && !parents[L.index]; }
                if (vOff && aOff) { why = "off"; }
            }
            if (why) { out.push({ L: L, why: why }); }
        }
        return out;
    }
    function selectOnly(comp, ls) {
        var i, all = layersOf(comp), want = {};
        for (i = 0; i < ls.length; i++) { want[ls[i].index] = true; }
        for (i = 0; i < all.length; i++) { try { all[i].selected = !!want[all[i].index]; } catch (e) { } }
    }

    // ---------------- FLUX grupları ----------------
    function fluxGroups(comp) {
        var g = [], idx = {}, i, all = layersOf(comp);
        for (i = 0; i < all.length; i++) {
            var t = tagOf(all[i]);
            if (!t) { continue; }
            if (!has(idx, t)) { idx[t] = g.length; g.push({ tag: t, ls: [], name: "" }); }
            var G = g[idx[t]];
            G.ls.push(all[i]);
            if (!G.name && !all[i].shy) { G.name = all[i].name; }
        }
        for (i = 0; i < g.length; i++) {
            if (!g[i].name) { g[i].name = g[i].ls[0].name; }
            g[i].kind = g[i].tag.replace(/^FLUX#/, "").replace(/-\d+-\d+$/, "");
        }
        return g;
    }

    // ---------------- proje klasörleri ----------------
    var FOLDER = { comp: "Comps", footage: "Footage", audio: "Audio", image: "Images", solid: "Solids" };
    function rootFolder(name) {
        var R = app.project.rootFolder, i, it;
        for (i = 1; i <= R.numItems; i++) { it = R.item(i); if (isFolder(it) && it.name === name) { return it; } }
        return app.project.items.addFolder(name);
    }
    // Yalnız kök düzeyindeki öğeler taşınır: kullanıcının klasörlerine dokunulmaz.
    function organizeProject(res) {
        var R = app.project.rootFolder, i, move = [], F = {}, n = 0;
        for (i = 1; i <= R.numItems; i++) {
            var it = R.item(i), k = itemKind(it);
            if (k && FOLDER[k]) { move.push({ it: it, k: k }); }
        }
        for (i = 0; i < move.length; i++) {
            var m = move[i];
            if (!F[m.k]) { F[m.k] = rootFolder(FOLDER[m.k]); }
            try { m.it.parentFolder = F[m.k]; n++; res.byFolder[FOLDER[m.k]] = (res.byFolder[FOLDER[m.k]] || 0) + 1; } catch (e) { }
        }
        return n;
    }

    // ---------------- Katman Düzenleyici ----------------
    function countKinds(ls) {
        var c = {}, i;
        for (i = 0; i < ls.length; i++) { var k = kindOf(ls[i]); c[k] = (c[k] || 0) + 1; }
        return c;
    }
    function opLayers(P, warns) {
        var comp = activeComp(), res = { labeled: 0, renamed: 0, exprFixed: 0, moved: 0, unused: 0, why: {}, shy: 0, flux: 0, fluxGroups: 0, folders: 0, byFolder: {} };
        var needComp = P.label || P.prefix || P.pre || P.suf || (P.sort && P.sort !== "none") || P.unused || P.shy || P.flux;
        if (needComp && !comp) { throw new Fail("NO_COMP"); }
        if (!needComp && !P.folders) { throw new Fail("ORG_NOTHING"); }
        var T = comp ? targets(comp) : { ls: [], sel: false }, ls = T.ls, i, pick = [];
        res.scope = T.sel ? "sel" : "comp";
        res.total = ls.length;
        app.beginUndoGroup("FLUX: Katman Düzenleyici");
        try {
            if (P.label) {
                for (i = 0; i < ls.length; i++) {
                    (function (L) {
                        var lb = LABEL[kindOf(L)];
                        if (lb === undefined || L.label === lb) { return; }
                        unlocked(L, function () { L.label = lb; });
                        res.labeled++;
                    })(ls[i]);
                }
            }
            if (P.prefix || P.pre || P.suf) {
                var ren = {}, dup = {}, pre = String(P.pre || ""), suf = String(P.suf || ""), allL = layersOf(comp);
                // komp içinde aynı adı taşıyan birden çok katman varsa o ad ifadelerde belirsizdir
                for (i = 0; i < allL.length; i++) { dup[allL[i].name] = (dup[allL[i].name] || 0) + 1; }
                for (i = 0; i < ls.length; i++) {
                    (function (L) {
                        var old = L.name, nm = old;
                        if (P.prefix) { nm = PFX[kindOf(L)] + nm.replace(PFX_RE, ""); }
                        if (pre && nm.indexOf(pre) !== 0) { nm = pre + nm; }
                        if (suf && nm.slice(nm.length - suf.length) !== suf) { nm = nm + suf; }
                        if (nm === old) { return; }
                        unlocked(L, function () { L.name = nm; });
                        res.renamed++;
                        ren[old] = dup[old] > 1 ? null : nm;
                    })(ls[i]);
                }
                // belirsiz adlara (null) dokunma
                var clean = {}, k;
                for (k in ren) { if (has(ren, k) && ren[k] !== null) { clean[k] = ren[k]; } }
                res.exprFixed = fixLayerRefs(comp, clean);
            }
            if (P.sort === "safe" || P.sort === "full") { res.moved = sortLayers(comp, ls, P.sort, warns); }
            if (P.shy) {
                var anyShy = false;
                for (i = 0; i < ls.length; i++) {
                    (function (L) {
                        if (kindOf(L) !== "null") { return; }
                        anyShy = true;
                        if (L.shy) { return; }
                        unlocked(L, function () { L.shy = true; });
                        res.shy++;
                    })(ls[i]);
                }
                if (anyShy) { try { comp.hideShyLayers = true; } catch (eH) { } }
            }
            if (P.folders) { res.folders = organizeProject(res); }
        } finally { app.endUndoGroup(); }
        // seçim (geri alma adımı değil): kullanılmayanlar + FLUX katmanları
        if (P.unused) {
            var U = unusedScan(comp, ls);
            res.unused = U.length;
            for (i = 0; i < U.length; i++) { pick.push(U[i].L); res.why[U[i].why] = (res.why[U[i].why] || 0) + 1; }
        }
        if (P.flux) {
            var G = fluxGroups(comp), inT = {}, gi, j;
            for (i = 0; i < ls.length; i++) { inT[ls[i].index] = true; }
            for (gi = 0; gi < G.length; gi++) {
                // seçim varsa: seçili katmanların grupları; yoksa tüm FLUX grupları
                var hit = !T.sel;
                for (j = 0; j < G[gi].ls.length && !hit; j++) { if (inT[G[gi].ls[j].index]) { hit = true; } }
                if (!hit) { continue; }
                res.fluxGroups++;
                for (j = 0; j < G[gi].ls.length; j++) { pick.push(G[gi].ls[j]); res.flux++; }
            }
        }
        if (P.unused || P.flux) { selectOnly(comp, pick); }
        if (P.unused && !res.unused) { warns.push("ORG_NO_UNUSED"); }
        if (P.flux && !res.flux) { warns.push("ORG_NO_FLUX"); }
        return res;
    }
    function opScan() {
        var comp = activeComp(), res = { comp: null, kinds: {}, total: 0, sel: 0, unused: 0, why: {}, groups: [], rootItems: 0, dup: null };
        if (comp) {
            var T = targets(comp), U = unusedScan(comp, T.ls), G = fluxGroups(comp), i;
            res.comp = comp.name; res.total = comp.numLayers; res.sel = T.sel ? T.ls.length : 0;
            res.kinds = countKinds(T.ls); res.unused = U.length;
            for (i = 0; i < U.length; i++) { res.why[U[i].why] = (res.why[U[i].why] || 0) + 1; }
            for (i = 0; i < G.length; i++) { res.groups.push({ tag: G[i].tag, name: G[i].name, kind: G[i].kind, n: G[i].ls.length }); }
        }
        var R = app.project.rootFolder;
        for (var r = 1; r <= R.numItems; r++) { if (FOLDER[itemKind(R.item(r))]) { res.rootItems++; } }
        try { res.dup = dupPlan(); } catch (e) { res.dup = null; }
        return res;
    }
    function opGroup(P) {
        var comp = activeComp();
        if (!comp) { throw new Fail("NO_COMP"); }
        var G = fluxGroups(comp), i;
        for (i = 0; i < G.length; i++) { if (G[i].tag === P.tag) { selectOnly(comp, G[i].ls); return { n: G[i].ls.length, name: G[i].name }; } }
        throw new Fail("ORG_NO_FLUX");
    }

    // ---------------- Derin kopya ----------------
    // Aktif kompta seçili precomp katmanlarının kaynakları (tekil)
    function selPrecomps(comp) {
        var r = [], sel = [], i, s;
        if (!comp) { return r; }
        try { sel = comp.selectedLayers || []; } catch (e) { sel = []; }
        for (i = 0; i < sel.length; i++) { s = srcOf(sel[i]); if (isComp(s) && !inArr(r, s)) { r.push(s); } }
        return r;
    }
    // Derin kopya hedefi. src: "project" (Proje panelinde seçili) | "layer" (komptaki seçili precomp) | "active" (açık komp)
    // Proje panelindeki seçim yalnız açık kompun kendisiyse ve o kompta precomp katmanı seçiliyse kullanıcı
    // zaman çizelgesinde precomp'u seçmiştir (ör. pre-compose sonrası): hedef o precomp olur.
    function dupTarget() {
        var sel = [], i, r = [], a = activeComp(), pc = selPrecomps(a), src = "";
        try { sel = app.project.selection || []; } catch (e) { sel = []; }
        for (i = 0; i < sel.length; i++) { if (isComp(sel[i]) && !inArr(r, sel[i])) { r.push(sel[i]); } }
        if (pc.length && (!r.length || (r.length === 1 && r[0] === a))) { r = pc; src = "layer"; }
        else if (r.length) { src = "project"; }
        else if (a) { r.push(a); src = "active"; }
        return { roots: pruneRoots(r), src: src };
    }
    function dupRoots() { return dupTarget().roots; }
    function pruneRoots(r) {
        var i;
        // başka bir seçili kompun içinde zaten bulunan kök ayrıca kopyalanmaz (o ağaçla birlikte gelir)
        var out = [], j, inside;
        for (i = 0; i < r.length; i++) {
            inside = false;
            for (j = 0; j < r.length && !inside; j++) { if (j !== i && r[j] !== r[i] && contains(r[j], r[i], {})) { inside = true; } }
            if (!inside && !inArr(out, r[i])) { out.push(r[i]); }
        }
        if (!out.length && r.length) { out.push(r[0]); } // karşılıklı döngü
        return out;
    }
    function contains(a, b, seen) {
        var k = idOf(a) || a.name, i, s;
        if (seen[k]) { return false; }
        seen[k] = true;
        for (i = 1; i <= a.numLayers; i++) {
            s = srcOf(a.layer(i));
            if (isComp(s) && (s === b || contains(s, b, seen))) { return true; }
        }
        return false;
    }
    // Ağaç taraması: kopyalanacak kompler (sırayla, tekil), paylaşılan footage sayısı, döngüler
    function scanTree(roots) {
        var seen = {}, stack = {}, comps = [], foot = {}, nFoot = 0, cycles = 0, shared = 0, uses = {};
        function key(c) { return idOf(c) || ("n" + c.name); }
        function visit(c, d) {
            var k = key(c);
            uses[k] = (uses[k] || 0) + 1;
            if (stack[k]) { cycles++; return; }
            if (seen[k]) { return; }
            seen[k] = true; stack[k] = true; comps.push({ c: c, d: d });
            for (var i = 1; i <= c.numLayers; i++) {
                var s = srcOf(c.layer(i));
                if (isComp(s)) { visit(s, d + 1); }
                else if (s && isFootage(s)) { var fk = idOf(s) || s.name; if (!foot[fk]) { foot[fk] = 1; nFoot++; } }
            }
            stack[k] = false;
        }
        for (var i = 0; i < roots.length; i++) { visit(roots[i], 0); }
        for (var u in uses) { if (has(uses, u) && uses[u] > 1) { shared++; } }
        return { comps: comps, footage: nFoot, cycles: cycles, shared: shared };
    }
    function dupPlan() {
        var T = dupTarget(), roots = T.roots;
        if (!roots.length) { return null; }
        var S = scanTree(roots), names = [], rn = [], i;
        for (i = 0; i < S.comps.length && i < 40; i++) { names.push({ n: S.comps[i].c.name, d: S.comps[i].d }); }
        for (i = 0; i < roots.length; i++) { rn.push(roots[i].name); }
        return { roots: roots.length, rootNames: rn, src: T.src, sug: newName(roots[0].name, {}, {}), key: rootsKey(roots),
            comps: S.comps.length, precomps: S.comps.length - roots.length, footage: S.footage, shared: S.shared, cycles: S.cycles, list: names };
    }
    function rootsKey(roots) {
        var a = [], i;
        for (i = 0; i < roots.length; i++) { a.push((idOf(roots[i]) || "") + ":" + roots[i].name + ":" + roots[i].numLayers); }
        return a.join("/");
    }
    // Hafif durum: panel açıkken ~1.5 sn'de bir çağrılır (ağaç taraması / ifade gezintisi yok)
    function opPeek() {
        var comp = activeComp(), res = { comp: null, total: 0, sel: 0, dup: null }, T;
        if (comp) {
            res.comp = comp.name; res.total = comp.numLayers;
            try { res.sel = (comp.selectedLayers || []).length; } catch (e) { res.sel = 0; }
        }
        T = dupTarget();
        if (T.roots.length) {
            var rn = [], i;
            for (i = 0; i < T.roots.length; i++) { rn.push(T.roots[i].name); }
            res.dup = { key: T.src + "|" + rootsKey(T.roots), src: T.src, rootNames: rn };
        }
        return res;
    }
    function nameTaken(n) {
        var a = projItems(), i;
        for (i = 0; i < a.length; i++) { if (a[i].name === n) { return true; } }
        return false;
    }
    function pad2(n) { return n < 10 ? "0" + n : String(n); }
    // "Ana" -> "Ana 02"; "Ana 02" -> "Ana 03" (boş olan ilk numara); "Pre-comp 1" -> "Pre-comp 1 02" (tek haneli son sayı
    // AE'nin kendi adıdır, kopya numarası sayılmaz); önekte: "<önek>Ana" (çakışırsa numara)
    function newName(old, P, taken) {
        var base = String(old), n = 2, m, cand;
        function free(x) { return !taken[x] && !nameTaken(x); }
        if (P.mode === "prefix" && P.prefix) {
            // zaten bu önekle başlıyorsa önek ikinci kez eklenmez
            cand = base.indexOf(String(P.prefix)) === 0 ? base : String(P.prefix) + base;
            if (free(cand)) { return cand; }
            base = cand;
            m = /^(.*\S)\s+(\d{2,3})$/.exec(base);
            if (m) { base = m[1]; n = Math.max(2, parseInt(m[2], 10) + 1); }
        } else {
            m = /^(.*\S)\s+(\d{2,3})$/.exec(base);
            if (m) { base = m[1]; n = Math.max(2, parseInt(m[2], 10) + 1); }
        }
        for (; n < 1000; n++) { cand = base + " " + pad2(n); if (free(cand)) { return cand; } }
        return base + " " + (new Date().getTime());
    }
    function uniqFolder(name, parent) {
        var nm = name, n = 2, i, clash;
        do {
            clash = false;
            for (i = 1; i <= parent.numItems; i++) { if (isFolder(parent.item(i)) && parent.item(i).name === nm) { clash = true; break; } }
            if (clash) { nm = name + " " + n; n++; }
        } while (clash && n < 999);
        var f = app.project.items.addFolder(nm);
        try { f.parentFolder = parent; } catch (e) { }
        return f;
    }
    // Kopyalardaki ifadelerde comp("eski") -> comp("yeni"); tek geçişte (zincirleme değişim olmaz)
    var COMP_RE = /(\bcomp\s*\(\s*)(["'])((?:\\.|(?!\2)[^\\\r\n])*)\2(\s*\))/g;
    function fixCompRefs(comp, byName) {
        var n = 0;
        exprOfComp(comp, function (p, ex) {
            if (ex.indexOf("comp") < 0) { return; }
            var out = ex.replace(COMP_RE, function (m, a, q, nm, c) {
                var raw = nm.replace(/\\(.)/g, "$1");
                if (!has(byName, "@" + raw) || byName["@" + raw] === null) { return m; }
                var nn = byName["@" + raw].replace(/\\/g, "\\\\").replace(new RegExp(q, "g"), "\\" + q);
                return a + q + nn + q + c;
            });
            if (out !== ex && setExpr(p, out)) { n++; }
        });
        return n;
    }
    // Kullanıcının verdiği kök adı: boşsa / alınmışsa otomatik numara
    function rootName(c, P, taken) {
        var want = String(P.name || "").replace(/^\s+|\s+$/g, "");
        if (!want) { return newName(c.name, P, taken); }
        if (!taken[want] && !nameTaken(want)) { return want; }
        return newName(want, {}, taken);
    }
    function opDup(P, warns) {
        var roots = dupRoots();
        if (!roots.length) { throw new Fail("DD_NONE"); }
        var map = {}, stack = {}, made = [], byName = {}, taken = {}, folders = [], lren = [], res = { roots: 0, comps: 0, replaced: 0, exprFixed: 0, cycles: 0, footage: 0, renamed: 0, names: [], opened: "" };
        var folder = null, i, preNm = {}, custom = roots.length === 1 && !!P.name;
        function key(c) { return idOf(c) || ("n" + c.name); }
        function dup(c) {
            var k = key(c);
            if (stack[k]) { res.cycles++; return null; }   // döngü: özgün kalır
            if (has(map, k)) { return map[k]; }
            stack[k] = true;
            var nm = has(preNm, k) ? preNm[k] : newName(c.name, P, taken), nc = c.duplicate();
            taken[nm] = true;
            nc.name = nm;
            try { nc.parentFolder = folder; } catch (eF) { }
            map[k] = nc; made.push(nc); res.comps++;
            // aynı adlı iki farklı komp kopyalandıysa comp("ad") belirsiz: ifadeye dokunma
            if (has(byName, "@" + c.name)) { byName["@" + c.name] = null; warns.push("DD_SAME_NAME"); } else { byName["@" + c.name] = nm; }
            // katman adı değişimleri (ifadeler için): aynı adı taşıyan birden çok katman varsa o ad belirsizdir
            var ren = {}, cnt = {}, j;
            for (j = 1; j <= nc.numLayers; j++) { cnt[nc.layer(j).name] = (cnt[nc.layer(j).name] || 0) + 1; }
            lren.push({ c: nc, ren: ren });
            for (j = 1; j <= nc.numLayers; j++) {
                var L = nc.layer(j), s = srcOf(L);
                if (s && isFootage(s)) { res.footage++; continue; }
                if (!isComp(s)) { continue; }
                var ch = dup(s);
                if (!ch || ch === s) { continue; }
                (function (Lx, oldSrc, newSrc) {
                    var setNm = true, oldNm = Lx.name;
                    try { setNm = Lx.isNameSet !== false; } catch (eN) { setNm = true; }
                    try {
                        unlocked(Lx, function () {
                            Lx.replaceSource(newSrc, false);
                            // şablon mantığı: katman adı yeni kaynağın adını alır. Elle verilmiş özel ad korunur.
                            if (setNm && oldNm === oldSrc.name && Lx.name !== newSrc.name) { try { Lx.name = newSrc.name; } catch (eR) { } }
                        });
                        res.replaced++;
                        if (Lx.name !== oldNm) {
                            res.renamed++;
                            if (cnt[oldNm] === 1) { ren[oldNm] = Lx.name; }
                        }
                    } catch (eS) { warns.push("DD_REPLACE"); }
                })(L, s, ch);
            }
            stack[k] = false;
            return nc;
        }
        app.beginUndoGroup("FLUX: Derin Kopya");
        try {
            for (i = 0; i < roots.length; i++) {
                var R = roots[i];
                if (has(map, key(R))) { continue; } // başka bir kökün içinde zaten kopyalandı
                var par = app.project.rootFolder;
                try { if (R.parentFolder) { par = R.parentFolder; } } catch (eP) { }
                // kökün yeni adı önce belirlenir; klasör de bu adı taşır ("Ana 02")
                var rn = custom ? rootName(R, P, taken) : newName(R.name, P, taken);
                taken[rn] = true; preNm[key(R)] = rn;
                folder = uniqFolder(rn, par);
                folders.push(folder);
                var nr = dup(R);
                if (nr) { res.roots++; res.names.push(nr.name); }
            }
            for (i = 0; i < made.length; i++) { res.exprFixed += fixCompRefs(made[i], byName); }
            // precomp katmanlarının yeni adları -> yalnız kopyalardaki layer("...") ifadeleri
            for (i = 0; i < lren.length; i++) { res.exprFixed += fixLayerRefs(lren[i].c, lren[i].ren, made); }
            // yeni kökleri Proje panelinde seç
            try {
                var sel = app.project.selection || [];
                for (i = 0; i < sel.length; i++) { try { sel[i].selected = false; } catch (eD) { } }
                for (i = 0; i < roots.length; i++) { var m = map[key(roots[i])]; if (m) { try { m.selected = true; } catch (eSel) { } } }
            } catch (eS2) { }
        } finally { app.endUndoGroup(); }
        // yeni kökü görüntüleyicide aç (geri alma adımı değil)
        var first = map[key(roots[0])];
        if (first) { try { first.openInViewer(); res.opened = first.name; } catch (eO) { } }
        if (res.cycles) { warns.push("DD_CYCLE"); }
        res.folder = folders.length ? folders[0].name : "";
        res.folders = folders.length;
        return res;
    }

    // ---------------- giriş ----------------
    function entry(P) {
        var warns = [], r;
        try {
            if (BridgeTalk.appName !== "aftereffects") { return "ERR|AE_ONLY|"; }
            P = P || {};
            if (P.op === "peek") { r = opPeek(); }
            else if (P.op === "scan") { r = opScan(); }
            else if (P.op === "dupScan") { r = dupPlan(); if (!r) { throw new Fail("DD_NONE"); } }
            else if (P.op === "group") { r = opGroup(P); }
            else if (P.op === "dup") { r = opDup(P, warns); }
            else if (P.op === "layers") { r = opLayers(P, warns); }
            else { throw new Fail("EX", "op " + P.op); }
            var u = [], i;
            for (i = 0; i < warns.length; i++) { if (!inArr(u, warns[i])) { u.push(warns[i]); } }
            r.warns = u;
            return "OK|" + js(r);
        } catch (e) {
            if (e instanceof Fail) { return "ERR|" + e.code + "|" + e.detail; }
            return "ERR|EX|" + String(e) + (e.line ? " (line " + e.line + ")" : "");
        }
    }
    Moraj.org = entry;
    // Test / iç kullanım
    entry.kindOf = kindOf; entry.LABEL = LABEL;

    // Moraj.run({cat:"organize", op:...}) ile de çağrılabilir (etkin komp gerekir)
    return function (comp, P, warns, list) {
        var w = [], r = P.op === "dup" ? opDup(P, w) : opLayers(P, w), i;
        for (i = 0; i < w.length; i++) { warns.push(w[i]); }
        return P.op === "dup" ? r.comps : (r.labeled + r.renamed + r.moved + r.shy + r.unused + r.flux + r.folders);
    };
});
