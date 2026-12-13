/* FLUX — İfade Kütüphanesi + Akıllı Keyframe Stüdyosu (yalnız After Effects)
 * Panel: Moraj.run({ cat: "expr", id: "...", op: "..." , ... })
 *   op "apply"  : seçili özelliklere (yoksa P.to varsayılanına) ifade uygular. Ayarlanabilir değerler katmana
 *                 Slider / Checkbox Expression Control olarak eklenir; ifade bunlara effect("…")(1) ile bağlanır
 *                 (Özelleştir paneli bu kontrolleri kendiliğinden gösterir). İfade metni panelden gelir (js/expr.js).
 *   op "remove" : seçili özelliklerdeki (özellik seçili değilse katmanın tüm) FLUX ifadelerini ve kontrollerini siler.
 *   op "ease"   : seçili keyframe'lere hız eğrisi (P.bez = [x1,y1,x2,y2] -> temporal ease, influence + speed), P.interp "linear" | "hold".
 *   op "char"   : hareket karakteri (smooth | overshoot | elastic | bounce), P.amt 0-100, P.dur (sn), P.delay (sn),
 *                 P.method "expr" (keyframe eklemez, ifade + kontroller) | "keys" (düzenlenebilir keyframe ekler).
 *   op "reverse", "scale" (P.factor ya da P.dur), "spread", "align" (oynatma kafasına), "stagger" (P.frames, P.order).
 * Çıktılar sıradan AE ifadeleri / keyframe'leri / kontrolleridir: panel kapalıyken de çalışır.
 */
Moraj.ext("expr", function (AE, H) {
    var Fail = H.Fail, clamp = H.clamp;
    var SEP = " · ";
    var MARK = "// FLUX:";
    var DEF_MN = { pos: "ADBE Position", scale: "ADBE Scale", rot: "ADBE Rotate Z", op: "ADBE Opacity", anchor: "ADBE Anchor Point" };
    var PT = (typeof PropertyType !== "undefined") ? PropertyType : {};
    var PVT = (typeof PropertyValueType !== "undefined") ? PropertyValueType : {};
    var KIT = (typeof KeyframeInterpolationType !== "undefined") ? KeyframeInterpolationType : { LINEAR: 6612, BEZIER: 6613, HOLD: 6614 };

    function num(v, d) { var n = Number(v); return (v === null || v === undefined || v === "" || isNaN(n)) ? d : n; }

    // ---------------- Özellik yardımcıları ----------------
    function isLeaf(p) {
        if (!p) { return false; }
        try { if (PT.PROPERTY !== undefined && p.propertyType !== undefined) { return p.propertyType === PT.PROPERTY; } } catch (e) { }
        try { return typeof p.setValue === "function" && !(p.numProperties > 0); } catch (e2) { return false; }
    }
    function canExpr(p) { try { return p.canSetExpression !== false; } catch (e) { return false; } }
    function dimOf(p) {
        var v;
        try { v = p.value; } catch (e) { return 0; }
        if (typeof v === "number") { return 1; }
        if (v && typeof v === "object" && typeof v.length === "number") { return v.length; }
        return 0;
    }
    function isSpatial(p) {
        try { return p.propertyValueType === PVT.TwoD_SPATIAL || p.propertyValueType === PVT.ThreeD_SPATIAL; } catch (e) { return false; }
    }
    function isTextDoc(p) { try { return p.matchName === "ADBE Text Document"; } catch (e) { return false; } }
    function layerOf(p) {
        var q = p, g = 0;
        try { while (q && q.parentProperty && g < 40) { q = q.parentProperty; g++; } } catch (e) { }
        return q;
    }
    // Katmandan özelliğe yol: [{mn|i}] — efekt eklenince eski başvurular geçersizleşebilir, bu yüzden yeniden çözülür
    function pathArr(p) {
        var a = [], q = p, g = 0;
        try {
            while (q && q.parentProperty && g < 40) {
                var par = q.parentProperty, byIdx = false;
                try { byIdx = PT.INDEXED_GROUP !== undefined && par.propertyType === PT.INDEXED_GROUP; } catch (e1) { }
                a.unshift(byIdx ? { i: q.propertyIndex, n: q.name } : { mn: q.matchName });
                q = par; g++;
            }
        } catch (e) { }
        return a;
    }
    function resolve(L, a) {
        var q = L;
        for (var i = 0; i < a.length; i++) {
            if (!q) { return null; }
            try { q = a[i].mn !== undefined ? q.property(a[i].mn) : q.property(a[i].i); } catch (e) { return null; }
        }
        return q;
    }
    // İfade içinde aynı özelliğe başka katmandan ulaşma yolu: ("ADBE Transform Group")("ADBE Position")
    function exprPath(a) {
        var s = "";
        for (var i = 0; i < a.length; i++) { s += "(" + (a[i].mn !== undefined ? AE.q(a[i].mn) : AE.q(a[i].n)) + ")"; }
        return s;
    }
    function fxParade(L) { try { return L.property("ADBE Effect Parade"); } catch (e) { return null; } }
    function fxNames(L) {
        var E = fxParade(L), out = {}, j;
        if (!E) { return out; }
        for (j = 1; j <= E.numProperties; j++) { try { out[E.property(j).name] = true; } catch (e) { } }
        return out;
    }
    function fxByName(L, nm) {
        var E = fxParade(L), j;
        if (!E) { return null; }
        for (j = 1; j <= E.numProperties; j++) { try { if (E.property(j).name === nm) { return E.property(j); } } catch (e) { } }
        return null;
    }
    // Katmandaki tüm ifadeli özellikler
    function walkExprs(g, d, out) {
        if (!g || d > 9) { return; }
        var n = 0;
        try { n = g.numProperties || 0; } catch (e) { n = 0; }
        for (var i = 1; i <= n; i++) {
            var c = null;
            try { c = g.property(i); } catch (e2) { c = null; }
            if (!c) { continue; }
            if (isLeaf(c)) {
                var ex = "";
                try { ex = c.expression || ""; } catch (e3) { ex = ""; }
                if (ex) { out.push(c); }
                // ayrılmış boyutlar (X / Y Position) üst özelliğin altında değil: ayrıca bak
                try {
                    if (c.dimensionsSeparated) {
                        for (var s = 0; s < 3; s++) { var fl = null; try { fl = c.getSeparationFollower(s); } catch (e4) { fl = null; } if (fl && fl.expression) { out.push(fl); } }
                    }
                } catch (e5) { }
            } else { walkExprs(c, d + 1, out); }
        }
    }
    function layerExprs(L) { var out = []; walkExprs(L, 0, out); return out; }
    function isFlux(p) { try { return String(p.expression || "").indexOf(MARK) === 0; } catch (e) { return false; } }
    function refNames(src) {
        var re = /effect\("((?:[^"\\]|\\.)*)"\)/g, m, out = [];
        src = String(src || "");
        while ((m = re.exec(src)) !== null) { var nm = m[1].replace(/\\(.)/g, "$1"); if (!H.inArr(out, nm)) { out.push(nm); } }
        return out;
    }
    // Adları verilen kontrollerden artık hiçbir ifadenin kullanmadıklarını sil (yalnız FLUX'un eklediği türler)
    function purge(L, names) {
        var rest = layerExprs(L), used = {}, i, k;
        for (i = 0; i < rest.length; i++) { var rn = refNames(rest[i].expression); for (k = 0; k < rn.length; k++) { used[rn[k]] = true; } }
        for (i = 0; i < names.length; i++) {
            if (used[names[i]]) { continue; }
            var fx = fxByName(L, names[i]);
            if (fx) {
                var mn = "";
                try { mn = fx.matchName; } catch (e2) { mn = ""; }
                if (mn === "ADBE Slider Control" || mn === "ADBE Checkbox Control" || mn === "ADBE Angle Control" || mn === "ADBE Point Control" || mn === "ADBE Color Control") {
                    try { fx.remove(); } catch (e3) { }
                }
            }
        }
    }
    // Özelliğin FLUX ifadesini ve (başka ifade kullanmıyorsa) bağlı kontrolleri sil
    function cleanProp(L, p) {
        var names = refNames(p.expression), path = pathArr(p);
        try { p.expression = ""; } catch (e) { return false; }
        purge(L, names);
        return resolve(L, path) || true;
    }

    // ---------------- Hedef özellikler ----------------
    function selLeaves(L) {
        var sp = [], out = [], i;
        try { sp = L.selectedProperties || []; } catch (e) { sp = []; }
        for (i = 0; i < sp.length; i++) { if (isLeaf(sp[i])) { out.push(sp[i]); } }
        return out;
    }
    function textProp(L) {
        try { return L.property("ADBE Text Properties").property("ADBE Text Document"); } catch (e) { return null; }
    }
    function defProp(L, to) {
        if (to === "text") { return textProp(L); }
        try { return L.property("ADBE Transform Group").property(DEF_MN[to] || DEF_MN.pos); } catch (e) { return null; }
    }
    function dimsOk(P, d, p) {
        if (P.text) { return d === 0 && !!p && isTextDoc(p); }
        if (d < 1) { return false; }
        if (!P.dims || !P.dims.length) { return true; }
        return H.inArr(P.dims, d);
    }
    // Ayrılmış boyutlu Position -> X/Y(/Z) Position
    function expand(p) {
        var sep = false;
        try { sep = !!p.dimensionsSeparated; } catch (e) { sep = false; }
        if (!sep) { return [p]; }
        var out = [], d = dimOf(p) || 2;
        for (var i = 0; i < d; i++) { try { var f = p.getSeparationFollower(i); if (f) { out.push(f); } } catch (e2) { } }
        return out.length ? out : [p];
    }
    function targetsFor(L, P, warns) {
        var sel = selLeaves(L), out = [], i, j;
        for (i = 0; i < sel.length; i++) {
            if (!canExpr(sel[i])) { warns.push("EX_SKIP"); continue; }
            var ex = expand(sel[i]);
            for (j = 0; j < ex.length; j++) {
                if (dimsOk(P, dimOf(ex[j]), ex[j])) { out.push(ex[j]); } else { warns.push(P.text ? "EX_TEXTONLY" : "EX_DIM"); }
            }
        }
        if (!out.length) {
            var d = defProp(L, P.to);
            if (d) {
                var ed = expand(d);
                for (j = 0; j < ed.length; j++) { if (dimsOk(P, dimOf(ed[j]), ed[j])) { out.push(ed[j]); } }
            }
        }
        return out;
    }
    function defTarget(L) {
        var n = 1, c = null;
        try { c = L.containingComp; n = c ? c.numLayers : 1; } catch (e) { n = 1; }
        if (L.index > 1) { return L.index - 1; }
        return Math.min(L.index + 1, Math.max(1, n));
    }
    function uniqBase(L, title, ctl) {
        if (!ctl || !ctl.length) { return title; }
        var have = fxNames(L), k = 1, base = title;
        for (; k < 500; k++) {
            base = k === 1 ? title : title + " " + k;
            var clash = false;
            for (var i = 0; i < ctl.length; i++) { if (have[base + SEP + ctl[i].n]) { clash = true; break; } }
            if (!clash) { return base; }
        }
        return base;
    }
    function applyOne(L, p, P, warns) {
        if (isFlux(p)) { var r = cleanProp(L, p); p = (r && r !== true) ? r : p; }
        var path = pathArr(p), ctl = P.ctl || [], base = uniqBase(L, String(P.title || P.key), ctl);
        var code = String(P.code || "value;"), i;
        for (i = 0; i < ctl.length; i++) {
            var c = ctl[i], nm = base + SEP + c.n, E = fxParade(L);
            if (!E) { throw new Fail("EX_NOFX"); }
            var fx = E.addProperty(c.t === "b" ? "ADBE Checkbox Control" : "ADBE Slider Control");
            try { fx.name = nm; } catch (eN) { }
            var v = c.v === "above" ? defTarget(L) : (c.t === "b" ? (num(c.v, 0) ? 1 : 0) : num(c.v, 0));
            try { fx.property(1).setValue(v); } catch (eV) { }
            code = code.split("{{" + c.k + "}}").join("effect(" + AE.q(nm) + ")(1)");
        }
        code = code.split("$PATH").join(exprPath(path));
        p = resolve(L, path) || p;
        p.expression = MARK + P.key + " — " + String(P.title || P.key) + "\n" + code;
        try { p.expressionEnabled = true; } catch (eE) { }
        try { if (p.expressionError) { warns.push("EX_ERR"); } } catch (eR) { }
        return 1;
    }
    function applyExpr(list, P, warns) {
        if (!list.length) { throw new Fail("NO_LAYER"); }
        var n = 0, i, j;
        for (i = 0; i < list.length; i++) {
            var L = list[i];
            if (L.locked) { warns.push("KEY_LOCKED"); continue; }
            if (P.text && !(L instanceof TextLayer)) { warns.push("EX_TEXTONLY"); continue; }
            var T = targetsFor(L, P, warns), paths = [];
            for (j = 0; j < T.length; j++) { paths.push(pathArr(T[j])); }
            // efekt eklemek eski başvuruları geçersiz kılabilir: her hedef yeniden çözülür
            for (j = 0; j < paths.length; j++) { var p = resolve(L, paths[j]) || T[j]; n += applyOne(L, p, P, warns); }
        }
        if (n === 0) { throw new Fail(P.text ? "EX_NOTEXT" : "EX_NONE"); }
        return n;
    }
    // ---------------- v4.6: hedefe göre uygulama (katman seç -> uygula; keyframe / özellik seçimi gerekmez) ----------------
    var ANIM = "FLUX · ";                                   // FLUX'un eklediği yazı animatörü / Trim Paths adı öneki
    var TO_MN = { pos: "ADBE Position", scale: "ADBE Scale", rot: "ADBE Rotate Z", rotY: "ADBE Rotate Y", op: "ADBE Opacity" };
    function srcComp(L) { var s = null; try { s = L.source; } catch (e) { s = null; } return (s && s instanceof CompItem) ? s : null; }
    function isAV(L) {
        try { if (!(L instanceof AVLayer)) { return false; } } catch (e) { return false; }
        try { if (L.nullLayer || L.adjustmentLayer) { return false; } } catch (e2) { }
        return true;
    }
    function isText(L) { try { return L instanceof TextLayer; } catch (e) { return false; } }
    function isShape(L) { try { return L instanceof ShapeLayer; } catch (e) { return false; } }
    function fixV(p, v) { try { return AE.fix ? AE.fix(p, v) : v; } catch (e) { return v; } }
    function vAt(p, t) { try { return p.valueAtTime(t, false); } catch (e) { try { return p.value; } catch (e2) { return null; } } }
    // Katmanın görünen merkezinin kompozisyondaki yeri (ön-kompozisyonun dönme / ölçek merkezi buraya konur)
    function centerOf(comp, L) {
        var t = comp.time;
        if (!(t >= L.inPoint && t < L.outPoint)) { t = L.inPoint; }
        var G = L.property("ADBE Transform Group");
        var pos = vAt(G.property("ADBE Position"), t), ap = vAt(G.property("ADBE Anchor Point"), t), sc = vAt(G.property("ADBE Scale"), t), rz = vAt(G.property("ADBE Rotate Z"), t);
        if (!pos || typeof pos.length !== "number") { return null; }
        var a0 = (ap && ap.length) ? ap[0] : 0, a1 = (ap && ap.length) ? ap[1] : 0, c = [a0, a1];
        try { var r = L.sourceRectAtTime(t, false); if (r && r.width > 0 && r.height > 0) { c = [r.left + r.width / 2, r.top + r.height / 2]; } } catch (eR) { }
        var dx = (c[0] - a0) * ((sc && sc.length) ? sc[0] : 100) / 100, dy = (c[1] - a1) * ((sc && sc.length) ? sc[1] : 100) / 100;
        var a = (typeof rz === "number" ? rz : 0) * Math.PI / 180;
        var out = [pos[0] + dx * Math.cos(a) - dy * Math.sin(a), pos[1] + dx * Math.sin(a) + dy * Math.cos(a)];
        return (isNaN(out[0]) || isNaN(out[1])) ? null : out;
    }
    // Seçili katmanı ön-kompozisyona al: yeni katman aynı yerde, aynı zaman aralığında; dönme / ölçek merkezi içeriğin ortası
    function prep(comp, L, P, warns) {
        if (!P.pre || srcComp(L) || !isAV(L)) { return L; }
        try { if (L.parent) { warns.push("EX_PARENT"); return L; } } catch (e0) { }
        try { if (L.threeDLayer) { warns.push("EX_3D"); return L; } } catch (e1) { }
        var c = null;
        try { c = centerOf(comp, L); } catch (e2) { c = null; }
        var a0 = L.inPoint, b0 = L.outPoint, idx = L.index, O = null, C = null;
        try { C = comp.layers.precompose([idx], "FLUX · " + L.name, true); O = comp.layer(idx); } catch (e3) { O = null; }
        if (!O) { warns.push("EX_NOPRE"); return L; }
        try { var fo = AE.fluxFolder ? AE.fluxFolder() : null; if (fo && C) { C.parentFolder = fo; } } catch (eF) { }
        // vektör logo / şekil büyürken keskin kalsın
        try { O.collapseTransformation = true; } catch (eK) { }
        try { O.outPoint = b0; } catch (e4) { }
        try { O.inPoint = a0; } catch (e5) { }
        if (c) {
            try {
                var G = O.property("ADBE Transform Group"), ap = G.property("ADBE Anchor Point"), ps = G.property("ADBE Position");
                ap.setValue(fixV(ap, [c[0], c[1]]));
                G = O.property("ADBE Transform Group"); ps = G.property("ADBE Position");
                ps.setValue(fixV(ps, [c[0], c[1]]));
            } catch (e6) { }
        }
        try { O.selected = true; } catch (e7) { }
        return O;
    }
    function joinDims(p) {
        var sep = false;
        try { sep = !!p.dimensionsSeparated; } catch (e) { sep = false; }
        if (!sep) { return true; }
        for (var i = 0; i < 3; i++) {
            var f = null;
            try { f = p.getSeparationFollower(i); } catch (e2) { f = null; }
            try { if (f && (f.numKeys > 0 || f.expression)) { return false; } } catch (e3) { }
        }
        try { p.dimensionsSeparated = false; return true; } catch (e4) { return false; }
    }
    // Efektin kendisinin seçtiği özellik
    function propFor(L, to, warns) {
        if (to === "text") { return textProp(L); }
        if (to === "time") {
            try {
                if (!L.timeRemapEnabled) {
                    if (L.canSetTimeRemapEnabled) { L.timeRemapEnabled = true; } else { warns.push("EX_NOREMAP"); return null; }
                }
                return L.property("ADBE Time Remapping");
            } catch (eT) { warns.push("EX_NOREMAP"); return null; }
        }
        if (!TO_MN[to]) { return null; }
        if (to === "rotY") { try { if (!L.threeDLayer) { L.threeDLayer = true; } } catch (e3) { warns.push("EX_SKIP"); return null; } }
        var p = null;
        try { p = L.property("ADBE Transform Group").property(TO_MN[to]); } catch (e) { p = null; }
        if (!p) { warns.push("EX_SKIP"); return null; }
        if (to === "pos" && !joinDims(p)) { warns.push("EX_SEP"); return null; }
        if (!canExpr(p)) { warns.push("EX_SKIP"); return null; }
        return p;
    }
    function animGroup(L) { try { return L.property("ADBE Text Properties").property("ADBE Text Animators"); } catch (e) { return null; } }
    function vecGroup(L) { try { return L.property("ADBE Root Vectors Group"); } catch (e) { return null; } }
    function exprsIn(g) { var out = []; walkExprs(g, 0, out); var n = []; for (var i = 0; i < out.length; i++) { n = n.concat(refNames(out[i].expression)); } return n; }
    // FLUX'un eklediği animatör / Trim Paths gruplarını sil (ad öneki ANIM; nm verilirse yalnız o ad). Dönüş: kullandıkları kontrol adları
    function dropGroups(G, nm) {
        var names = [], j;
        if (!G) { return names; }
        for (j = G.numProperties; j >= 1; j--) {
            var g = null, gn = "";
            try { g = G.property(j); gn = String(g.name); } catch (e) { g = null; }
            if (!g || gn.indexOf(ANIM) !== 0 || (nm && gn !== nm)) { continue; }
            names = names.concat(exprsIn(g));
            try { g.remove(); } catch (e2) { }
        }
        return names;
    }
    function addCtl(L, base, ctl, ord, P, rep) {
        for (var i = 0; i < ctl.length; i++) {
            var c = ctl[i], nm = base + SEP + c.n, E = fxParade(L);
            if (!E) { throw new Fail("EX_NOFX"); }
            var fx = E.addProperty(c.t === "b" ? "ADBE Checkbox Control" : "ADBE Slider Control");
            try { fx.name = nm; } catch (eN) { }
            var v = c.t === "b" ? (num(c.v, 0) ? 1 : 0) : num(c.v, 0);
            if (c.k === "delay" && ord > 0) { v = Math.round((v + ord * num(P.stag, 0)) * 1000) / 1000; }
            try { fx.property(1).setValue(v); } catch (eV) { }
            rep.push(["{{" + c.k + "}}", "effect(" + AE.q(nm) + ")(1)"]);
        }
    }
    function subst(code, rep) {
        var s = String(code || "");
        for (var i = 0; i < rep.length; i++) { s = s.split(rep[i][0]).join(rep[i][1]); }
        return s;
    }
    function setExpr(p, P, code, warns) {
        p.expression = MARK + P.key + " — " + String(P.title || P.key) + "\n" + code;
        try { p.expressionEnabled = true; } catch (eE) { }
        try { if (p.expressionError) { warns.push("EX_ERR"); } } catch (eR) { }
    }
    // Bir katmana bir efekt (S: {ctl, fx, anim}) — ord: seçimdeki sıra (giriş gecikmesi kademelenir); lead: zincirde izlenen katmanın adı
    function applySpec(L, S, P, ord, lead, warns) {
        var title = String(P.title || P.key), fxs = S.fx || [], i, paths = [], names = [];
        // 1) hedef özellikler ve aynı efektin eski kopyası (yeniden uygulamada kontroller birikmez)
        for (i = 0; i < fxs.length; i++) {
            if (fxs[i].to === "trim") { paths.push(null); continue; }
            var p = propFor(L, fxs[i].to, warns);
            if (p && isFlux(p)) { names = names.concat(refNames(p.expression)); try { p.expression = ""; } catch (eC) { } }
            paths.push(p ? pathArr(p) : null);
        }
        if (S.anim) { names = names.concat(dropGroups(animGroup(L), ANIM + title)); }
        for (i = 0; i < fxs.length; i++) { if (fxs[i].to === "trim") { names = names.concat(dropGroups(vecGroup(L), ANIM + title)); } }
        purge(L, names);
        var any = !!S.anim;
        for (i = 0; i < paths.length; i++) { if (paths[i] || fxs[i].to === "trim") { any = true; } }
        if (!any) { return 0; }
        // 2) kontroller
        var ctl = S.ctl || [], rep = [];
        addCtl(L, uniqBase(L, title, ctl), ctl, ord, P, rep);
        if (lead !== undefined && lead !== null) { rep.push(["$LEAD", AE.q(lead)]); }
        // 3) ifadeler (efekt eklemek eski başvuruları geçersiz kılabilir: her hedef yeniden çözülür)
        var n = 0;
        for (i = 0; i < fxs.length; i++) {
            if (fxs[i].to === "trim") { if (addTrim(L, title, subst(fxs[i].code, rep), P, warns)) { n++; } continue; }
            if (!paths[i]) { continue; }
            var q = resolve(L, paths[i]);
            if (!q) { warns.push("EX_SKIP"); continue; }
            setExpr(q, P, subst(fxs[i].code, rep), warns);
            n++;
        }
        if (S.anim && addAnim(L, title, S.anim, rep, P, warns)) { n++; }
        return n ? 1 : 0;
    }
    // Yazı animatörü: özellikler + Expression Selector (kelime / harf sırası ifadede)
    function addAnim(L, title, A, rep, P, warns) {
        var G = animGroup(L);
        if (!G) { warns.push("EX_SKIP"); return false; }
        var a = G.addProperty("ADBE Text Animator"), ai = a.propertyIndex, i;
        try { a.name = ANIM + title; } catch (eN) { }
        for (i = 0; i < A.props.length; i++) {
            try { animGroup(L).property(ai).property("ADBE Text Animator Properties").addProperty(A.props[i][0]); } catch (eA) { warns.push("EX_SKIP"); }
        }
        for (i = 0; i < A.props.length; i++) {
            var pp = null;
            try { pp = animGroup(L).property(ai).property("ADBE Text Animator Properties").property(A.props[i][0]); } catch (eP) { pp = null; }
            if (!pp) { continue; }
            try { pp.setValue(fixV(pp, A.props[i][1])); } catch (eV) { }
            if (A.props[i][2]) { try { setExpr(pp, P, subst(A.props[i][2], rep), warns); } catch (eX) { warns.push("EX_SKIP"); } }
        }
        var SG = animGroup(L).property(ai).property("ADBE Text Selectors");
        SG.addProperty("ADBE Text Expressible Selector");
        var sel = animGroup(L).property(ai).property("ADBE Text Selectors").property(SG.numProperties);
        try { if (A.based) { sel.property("ADBE Text Range Type2").setValue(A.based); } } catch (eB) { }
        setExpr(sel.property("ADBE Text Expressible Amount"), P, subst(A.sel, rep), warns);
        return true;
    }
    // Şekil çizimi: Trim Paths (Bitiş ifadeyle 0 -> 100)
    function addTrim(L, title, code, P, warns) {
        var V = vecGroup(L);
        if (!V) { warns.push("EX_SKIP"); return false; }
        var t = V.addProperty("ADBE Vector Filter - Trim"), ti = t.propertyIndex;
        try { t.name = ANIM + title; } catch (eN) { }
        var end = vecGroup(L).property(ti).property("ADBE Vector Trim End");
        setExpr(end, P, code, warns);
        return true;
    }
    // Ön-kompozisyonun içindeki uygun katmanlar (yazı / şekil efektleri için)
    function innerOf(L, test) {
        var out = [], C = srcComp(L), i;
        if (test(L)) { return [L]; }
        if (!C) { return out; }
        for (i = 1; i <= C.numLayers; i++) { var X = C.layer(i); if (test(X) && !X.locked) { out.push(X); } }
        return out;
    }
    // Zincirde izlenen katman adla bulunur: ad çakışıyorsa (sıradaki seçili katmanlar hariç) sonuna numara eklenir
    function uniqName(comp, L, later) {
        var nm = String(L.name), k = 2, i, clash = function (s) {
            for (i = 1; i <= comp.numLayers; i++) { var X = comp.layer(i); if (X !== L && !H.inArr(later, X) && X.name === s) { return true; } }
            return false;
        };
        if (!clash(nm)) { return nm; }
        while (clash(nm + " " + k) && k < 500) { k++; }
        try { L.name = nm + " " + k; } catch (e) { }
        return String(L.name);
    }
    function applyLib(comp, list, P, warns) {
        var mode = P.mode, i, j, n = 0, live = [];
        if (!list.length) { throw new Fail(mode === "text" ? "EX_PICKTEXT" : "EX_PICK"); }
        for (i = 0; i < list.length; i++) { if (list[i].locked) { warns.push("KEY_LOCKED"); } else { live.push(list[i]); } }
        if (!live.length) { throw new Fail("EX_PICK"); }
        var S = { ctl: P.ctl || [], fx: P.fx || [], anim: P.anim || null };
        if (mode === "text" || mode === "shape") {
            var test = mode === "text" ? isText : isShape, ord = 0;
            for (i = 0; i < live.length; i++) {
                var T = innerOf(live[i], test);
                if (!T.length) { warns.push(mode === "text" ? "EX_TEXTONLY" : "EX_SHAPEONLY"); continue; }
                for (j = 0; j < T.length; j++) { n += applySpec(T[j], S, P, ord, null, warns); ord++; }
            }
            if (!n) { throw new Fail(mode === "text" ? "EX_NOTEXT" : "EX_NOSHAPE"); }
            return n;
        }
        if (P.multi === "chain" && live.length < 2) { throw new Fail("EX_TWO"); }
        var O = [];
        for (i = 0; i < live.length; i++) { O.push(prep(comp, live[i], P, warns)); }
        if (P.multi === "chain") {
            var names = [];
            for (i = 0; i < O.length; i++) { names.push(uniqName(comp, O[i], O.slice(i + 1))); }
            n += applySpec(O[0], P.lead || S, P, 0, null, warns);
            for (i = 1; i < O.length; i++) { n += applySpec(O[i], S, P, i, names[i - 1], warns); }
        } else {
            for (i = 0; i < O.length; i++) { n += applySpec(O[i], S, P, i, null, warns); }
        }
        if (!n) { throw new Fail("EX_NONE"); }
        return n;
    }
    // Kaldır: seçili özelliklerdeki (özellik seçili değilse katmandaki ve ön-kompozisyonun içindeki) FLUX ifadeleri, animatörleri, Trim Paths'leri
    function removeFrom(L, sel) {
        var n = 0, j, T = [], names = [];
        if (sel.length) {
            for (j = 0; j < sel.length; j++) { var ex = expand(sel[j]); for (var q = 0; q < ex.length; q++) { if (isFlux(ex[q])) { T.push(pathArr(ex[q])); } } }
        } else {
            var g1 = dropGroups(animGroup(L), ""), g2 = dropGroups(vecGroup(L), "");
            if (g1.length || g2.length) { n++; names = g1.concat(g2); purge(L, names); }
            var all = layerExprs(L);
            for (j = 0; j < all.length; j++) { if (isFlux(all[j])) { T.push(pathArr(all[j])); } }
        }
        for (j = 0; j < T.length; j++) { var p = resolve(L, T[j]); if (p && isFlux(p)) { cleanProp(L, p); n++; } }
        return n;
    }
    function removeExpr(list, warns) {
        if (!list.length) { throw new Fail("EX_PICK"); }
        var n = 0, i, k;
        for (i = 0; i < list.length; i++) {
            var L = list[i], sel = selLeaves(L);
            n += removeFrom(L, sel);
            var C = sel.length ? null : srcComp(L);
            if (C) { for (k = 1; k <= C.numLayers; k++) { n += removeFrom(C.layer(k), []); } }
        }
        if (n === 0) { throw new Fail("EX_NOFLUX"); }
        return n;
    }

    // ---------------- Keyframe yardımcıları ----------------
    function keyTargets(list) {
        var out = [], i, j, k;
        for (i = 0; i < list.length; i++) {
            var L = list[i], sel = selLeaves(L);
            for (j = 0; j < sel.length; j++) {
                var ex = expand(sel[j]);
                for (var e = 0; e < ex.length; e++) {
                    var p = ex[e], nk = 0;
                    try { nk = p.numKeys || 0; } catch (eK) { nk = 0; }
                    if (!nk) { continue; }
                    var ks = [];
                    try { ks = p.selectedKeys || []; } catch (eS) { ks = []; }
                    var c = [];
                    for (k = 0; k < ks.length; k++) { c.push(ks[k]); }
                    if (!c.length) { for (k = 1; k <= nk; k++) { c.push(k); } }
                    c.sort(function (a, b) { return a - b; });
                    out.push({ L: L, p: p, ks: c });
                }
            }
        }
        return out;
    }
    function needKeys(list) {
        if (!list.length) { throw new Fail("NO_LAYER"); }
        var T = keyTargets(list);
        if (!T.length) { throw new Fail("KEY_NONE"); }
        return T;
    }
    function easeLen(p) { return (isSpatial(p) || dimOf(p) <= 1) ? 1 : dimOf(p); }
    function mkEase(sp, inf) { return new KeyframeEase(sp, clamp(inf, 0.1, 100)); }
    // Segment (k1 -> k2) ortalama hızları: uzaysal özellikte yol uzunluğu / süre, diğerlerinde boyut başına işaretli fark / süre
    function segSpeeds(p, k1, k2) {
        var dt = p.keyTime(k2) - p.keyTime(k1), a = p.keyValue(k1), b = p.keyValue(k2), out = [], i;
        if (dt <= 0) { dt = 1e-3; }
        if (typeof a === "number") { return [(b - a) / dt]; }
        if (isSpatial(p)) { var s = 0; for (i = 0; i < a.length; i++) { s += (b[i] - a[i]) * (b[i] - a[i]); } return [Math.sqrt(s) / dt]; }
        for (i = 0; i < a.length; i++) { out.push((b[i] - a[i]) / dt); }
        return out;
    }
    function easeArr(p, speeds, ratio, inf, warns) {
        var out = [], sp = isSpatial(p);
        for (var i = 0; i < easeLen(p); i++) {
            var s = (speeds[i] !== undefined ? speeds[i] : speeds[0]) * ratio;
            if (sp && s < 0) { s = 0; warns.push("KEY_SPATIAL"); }
            out.push(mkEase(s, inf));
        }
        return out;
    }
    function bezRatio(dy, dx) { if (Math.abs(dy) < 1e-9) { return 0; } return clamp(dy / Math.max(dx, 1e-3), -20, 20); }
    function easeKeys(T, P, warns) {
        var n = 0, t, j;
        var bz = P.bez || [0.33, 0, 0.67, 1];
        var x1 = clamp(num(bz[0], 0.33), 0, 1), y1 = num(bz[1], 0), x2 = clamp(num(bz[2], 0.67), 0, 1), y2 = num(bz[3], 1);
        for (t = 0; t < T.length; t++) {
            var p = T[t].p, ks = T[t].ks, nk = p.numKeys;
            for (j = 0; j < ks.length; j++) {
                var k = ks[j];
                try {
                    if (P.interp === "linear" || P.interp === "hold") {
                        var it = P.interp === "linear" ? KIT.LINEAR : KIT.HOLD;
                        p.setInterpolationTypeAtKey(k, P.interp === "hold" ? p.keyInInterpolationType(k) : it, it);
                        n++; continue;
                    }
                    var inE = p.keyInTemporalEase(k), outE = p.keyOutTemporalEase(k);
                    var inT = p.keyInInterpolationType(k), outT = p.keyOutInterpolationType(k);
                    if (k > 1) { inE = easeArr(p, segSpeeds(p, k - 1, k), bezRatio(1 - y2, 1 - x2), (1 - x2) * 100, warns); inT = KIT.BEZIER; }
                    if (k < nk) { outE = easeArr(p, segSpeeds(p, k, k + 1), bezRatio(y1, x1), x1 * 100, warns); outT = KIT.BEZIER; }
                    p.setInterpolationTypeAtKey(k, inT, outT);
                    try { p.setTemporalContinuousAtKey(k, false); p.setTemporalAutoBezierAtKey(k, false); } catch (eC) { }
                    p.setTemporalEaseAtKey(k, inE, outE);
                    n++;
                } catch (e) { warns.push("KEY_SKIP"); }
            }
        }
        if (!n) { throw new Fail("KEY_NONE"); }
        return n;
    }

    // Keyframe anlık görüntüsü / yeniden kurulum (ters çevirme, ölçekleme, hizalama)
    function snap(p, k) {
        var o = { t: p.keyTime(k), v: p.keyValue(k) };
        try { o.ii = p.keyInInterpolationType(k); o.oi = p.keyOutInterpolationType(k); } catch (e1) { }
        try { o.ie = p.keyInTemporalEase(k); o.oe = p.keyOutTemporalEase(k); } catch (e2) { }
        try { o.tc = p.keyTemporalContinuous(k); o.ta = p.keyTemporalAutoBezier(k); } catch (e3) { }
        if (isSpatial(p)) {
            try { o.si = p.keyInSpatialTangent(k); o.so = p.keyOutSpatialTangent(k); } catch (e4) { }
            try { o.sc = p.keySpatialContinuous(k); o.sa = p.keySpatialAutoBezier(k); } catch (e5) { }
            try { o.rv = p.keyRoving(k); } catch (e6) { }
        }
        return o;
    }
    function neg(v) { if (!v || typeof v.length !== "number") { return v; } var r = []; for (var i = 0; i < v.length; i++) { r.push(-v[i]); } return r; }
    function put(p, o, t, swap) {
        p.setValueAtTime(t, o.v);
        var k = p.nearestKeyIndex(t);
        try { if (o.ii !== undefined) { p.setInterpolationTypeAtKey(k, swap ? o.oi : o.ii, swap ? o.ii : o.oi); } } catch (e1) { }
        try { if (o.tc !== undefined) { p.setTemporalContinuousAtKey(k, o.tc); p.setTemporalAutoBezierAtKey(k, o.ta); } } catch (e2) { }
        try { if (o.ie) { p.setTemporalEaseAtKey(k, swap ? o.oe : o.ie, swap ? o.ie : o.oe); } } catch (e3) { }
        // ters çevirmede yön değişir: giriş / çıkış teğetleri yer değiştirir
        try { if (o.si) { p.setSpatialTangentsAtKey(k, swap ? o.so : o.si, swap ? o.si : o.so); } } catch (e4) { }
        try { if (o.sc !== undefined) { p.setSpatialContinuousAtKey(k, o.sc); p.setSpatialAutoBezierAtKey(k, o.sa); } } catch (e5) { }
        try { if (o.rv) { p.setRovingAtKey(k, true); } } catch (e6) { }
        try { p.setSelectedAtKey(k, true); } catch (e7) { }
        return k;
    }
    // ks: seçili anahtarlar; fn(t) yeni zaman
    function remap(p, ks, fn, swap) {
        var S = [], i;
        for (i = 0; i < ks.length; i++) { S.push(snap(p, ks[i])); }
        for (i = ks.length - 1; i >= 0; i--) { p.removeKey(ks[i]); }
        for (i = 0; i < S.length; i++) { put(p, S[i], fn(S[i].t), swap); }
        return S.length;
    }
    function span(T) {
        var lo = 1e9, hi = -1e9, i, j;
        for (i = 0; i < T.length; i++) { for (j = 0; j < T[i].ks.length; j++) { var t = T[i].p.keyTime(T[i].ks[j]); if (t < lo) { lo = t; } if (t > hi) { hi = t; } } }
        return [lo, hi];
    }
    function reverseKeys(T, warns) {
        var n = 0, i;
        for (i = 0; i < T.length; i++) {
            var ks = T[i].ks; if (ks.length < 2) { warns.push("KEY_SHORT"); continue; }
            var p = T[i].p, a = p.keyTime(ks[0]), b = p.keyTime(ks[ks.length - 1]);
            n += remap(p, ks, function (t) { return a + b - t; }, true) > 0 ? 1 : 0;
        }
        if (!n) { throw new Fail("KEY_TWO"); }
        return n;
    }
    function scaleKeys(T, P, warns) {
        var s = span(T), f = num(P.factor, 1), i, n = 0;
        if (P.dur !== undefined && P.dur !== null && P.dur !== "") { f = (s[1] - s[0]) > 1e-6 ? Math.max(0.01, num(P.dur, 1)) / (s[1] - s[0]) : 1; }
        f = clamp(f, 0.01, 100);
        for (i = 0; i < T.length; i++) {
            if (T[i].ks.length < 2 && T.length === 1) { warns.push("KEY_SHORT"); }
            n += remap(T[i].p, T[i].ks, function (t) { return s[0] + (t - s[0]) * f; }, false) > 0 ? 1 : 0;
        }
        return n;
    }
    function spreadKeys(T, warns) {
        var n = 0, i;
        for (i = 0; i < T.length; i++) {
            var ks = T[i].ks; if (ks.length < 3) { warns.push("KEY_SHORT"); continue; }
            var p = T[i].p, a = p.keyTime(ks[0]), b = p.keyTime(ks[ks.length - 1]), m = ks.length - 1, c = 0;
            n += remap(p, ks, function () { var t = a + (b - a) * c / m; c++; return t; }, false) > 0 ? 1 : 0;
        }
        if (!n) { throw new Fail("KEY_THREE"); }
        return n;
    }
    function alignKeys(comp, T) {
        var s = span(T), d = comp.time - s[0], i, n = 0;
        if (Math.abs(d) < 1e-6) { return T.length; }
        for (i = 0; i < T.length; i++) { n += remap(T[i].p, T[i].ks, function (t) { return t + d; }, false) > 0 ? 1 : 0; }
        return n;
    }
    function staggerLayers(comp, list, P, warns) {
        if (list.length < 2) { throw new Fail("KEY_LAYERS"); }
        var L = list.slice(0), fr = num(P.frames, 2), fd = comp.frameDuration || (1 / 30), i, n = 0;
        if (P.order === "top") { L.sort(function (a, b) { return a.index - b.index; }); }
        else if (P.order === "rev") { L.reverse(); }
        // ilk katman yerinde kalır, diğerleri ilk katmanın başlangıcına göre dizilir
        var base = L[0].inPoint;
        for (i = 0; i < L.length; i++) {
            if (L[i].locked) { warns.push("KEY_LOCKED"); continue; }
            var want = base + i * fr * fd, d = want - L[i].inPoint;
            if (P.keep) { d = i * fr * fd; }
            try { L[i].startTime = L[i].startTime + d; n++; } catch (e) { warns.push("KEY_SKIP"); }
        }
        return n;
    }

    // ---------------- Hareket karakteri ----------------
    var TAIL = {
        // [zaman oranı, son değişime göre genlik] — +: hareket yönünde aşma, -: geri sekme
        overshoot: [[0.42, 1], [1, 0]],
        elastic: [[0.2, 1], [0.42, -0.55], [0.63, 0.28], [0.82, -0.12], [1, 0]],
        bounce: [[0.28, -1], [0.52, 0], [0.7, -0.38], [0.84, 0], [0.93, -0.12], [1, 0]]
    };
    function vAdd(a, b, k) {
        if (typeof a === "number") { return a + (b - a) * k; }
        var r = []; for (var i = 0; i < a.length; i++) { r.push(a[i] + (b[i] - a[i]) * k); } return r;
    }
    function tailKeys(T, P, warns) {
        var tl = TAIL[P.kind] || TAIL.overshoot, A = clamp(num(P.amt, 50), 0, 100) / 100 * 0.35, D = Math.max(0.05, num(P.dur, 0.6)), n = 0, i, j;
        for (i = 0; i < T.length; i++) {
            var p = T[i].p, ks = T[i].ks, k = ks[ks.length - 1];
            if (k < 2) { warns.push("KEY_TWO_W"); continue; }
            if (dimOf(p) < 1) { warns.push("EX_DIM"); continue; }
            var t0 = p.keyTime(k), v1 = p.keyValue(k), v0 = p.keyValue(k - 1), d = D;
            if (k < p.numKeys) { var gap = p.keyTime(k + 1) - t0; if (gap * 0.9 < d) { d = gap * 0.9; warns.push("KEY_TAIL_SHORT"); } }
            // son değişimin tersine bakan ofset: (v1 - v0) * genlik  ->  v1 + (v1 - v0) * a
            var made = [];
            for (j = 0; j < tl.length; j++) {
                if (tl[j][0] >= 1) { break; }
                var tt = t0 + d * tl[j][0], vv = vAdd(v1, v0, -tl[j][1] * A);
                p.setValueAtTime(tt, vv); made.push(tt);
            }
            var tEnd = t0 + d;
            p.setValueAtTime(tEnd, v1); made.push(tEnd);
            // yumuşak tepe noktaları; sekmenin zemin dokunuşları keskin (bounce)
            for (j = 0; j < made.length; j++) {
                try {
                    var kk = p.nearestKeyIndex(made[j]), floor = P.kind === "bounce" && j < tl.length - 1 && tl[j][1] === 0;
                    var e = []; for (var q = 0; q < easeLen(p); q++) { e.push(mkEase(0, floor ? 0.1 : 45)); }
                    if (floor) { p.setInterpolationTypeAtKey(kk, KIT.LINEAR, KIT.LINEAR); }
                    else { p.setInterpolationTypeAtKey(kk, KIT.BEZIER, KIT.BEZIER); p.setTemporalEaseAtKey(kk, e, e); }
                    try { p.setSelectedAtKey(kk, true); } catch (eS) { }
                } catch (eE) { }
            }
            // ana anahtara varış: hızlı gelsin (çıkış hızı aşmaya devam eder)
            try {
                var kA = p.nearestKeyIndex(t0), sp = segSpeeds(p, kA - 1, kA);
                var ein = easeArr(p, sp, 1.2, 20, warns), eout = easeArr(p, sp, P.kind === "bounce" ? -1 : 1, 20, []);
                if (P.kind === "bounce") { p.setInterpolationTypeAtKey(kA, KIT.BEZIER, KIT.LINEAR); p.setTemporalEaseAtKey(kA, ein, p.keyOutTemporalEase(kA)); }
                else { p.setInterpolationTypeAtKey(kA, KIT.BEZIER, KIT.BEZIER); p.setTemporalEaseAtKey(kA, ein, eout); }
            } catch (eA) { }
            n++;
        }
        if (!n) { throw new Fail("KEY_TWO"); }
        return n;
    }
    function charKeys(comp, list, P, warns) {
        var T = needKeys(list), n = 0, i;
        var dl = num(P.delay, 0);
        if (Math.abs(dl) > 1e-6) {
            for (i = 0; i < T.length; i++) { remap(T[i].p, T[i].ks, function (t) { return t + dl; }, false); }
            T = needKeys(list);
        }
        var a = clamp(num(P.amt, 50), 0, 100) / 100, inf = 0.15 + 0.7 * a;
        if (P.kind === "smooth" || !P.kind) { return easeKeys(T, { bez: [inf, 0, 1 - inf, 1] }, warns); }
        // önce yumuşak giriş (çıkış tarafı karakter verir)
        try { easeKeys(T, { bez: [inf, 0, 0.85, 1] }, warns); } catch (eE) { }
        if (P.method === "keys") { return tailKeys(T, P, warns); }
        // İfade yöntemi: keyframe eklemez; anahtarlı özelliklere ifade + kontroller
        var done = {};
        for (i = 0; i < T.length; i++) {
            var p = T[i].p, L = T[i].L, key = String(L.index) + "|" + pathArr(p).length + "|" + p.matchName + "|" + p.name;
            if (done[key]) { continue; }
            done[key] = true;
            if (!dimsOk({ dims: [] }, dimOf(p))) { warns.push("EX_DIM"); continue; }
            n += applyOne(L, p, P, warns);
        }
        if (!n) { throw new Fail("KEY_NONE"); }
        return n;
    }

    return function (comp, P, warns, list) {
        var op = P.op || "apply";
        if (op === "apply") { return (P.mode === "text" || P.mode === "obj" || P.mode === "shape") ? applyLib(comp, list, P, warns) : applyExpr(list, P, warns); }
        if (op === "remove") { return removeExpr(list, warns); }
        if (op === "stagger") { return staggerLayers(comp, list, P, warns); }
        if (op === "char") { return charKeys(comp, list, P, warns); }
        var T = needKeys(list);
        if (op === "ease") { return easeKeys(T, P, warns); }
        if (op === "reverse") { return reverseKeys(T, warns); }
        if (op === "scale") { return scaleKeys(T, P, warns); }
        if (op === "spread") { return spreadKeys(T, warns); }
        if (op === "align") { return alignKeys(comp, T); }
        throw new Fail("EX_OP", op);
    };
});
