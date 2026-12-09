/*
 * Moraj v3.5 - After Effects & Premiere Pro host engine (ExtendScript / ES3)
 * Panel: Moraj.run({...})  ->  "OK|<adet>|<uyarılar>"  veya  "ERR|<KOD>|<detay>"
 */
var Moraj = (function () {
    var APP = BridgeTalk.appName; // "aftereffects" | "premierepro"

    // ------------------------------------------------------------------
    // Ortak yardımcılar
    // ------------------------------------------------------------------
    function inArr(a, v) { for (var i = 0; i < a.length; i++) { if (a[i] === v) { return true; } } return false; }
    function fill(n, v) { var a = []; for (var i = 0; i < n; i++) { a.push(v); } return a; }
    function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
    function isArr(v) { return v !== null && typeof v === "object" && typeof v.length === "number"; }
    function lerp(a, b, t) {
        if (isArr(a)) { var r = []; for (var i = 0; i < a.length; i++) { r.push(a[i] + (b[i] - a[i]) * t); } return r; }
        return a + (b - a) * t;
    }
    function mul(v, k) {
        if (isArr(v)) { var r = []; for (var i = 0; i < v.length; i++) { r.push(v[i] * k); } return r; }
        return v * k;
    }
    function add2(v, dx, dy) { var r = []; for (var i = 0; i < v.length; i++) { r.push(v[i]); } r[0] += dx; r[1] += dy; return r; }
    function Fail(code, detail) { this.code = code; this.detail = detail || ""; }

    function cubic(x1, y1, x2, y2) {
        function cA(a1, a2) { return 1 - 3 * a2 + 3 * a1; }
        function cB(a1, a2) { return 3 * a2 - 6 * a1; }
        function cC(a1) { return 3 * a1; }
        function calc(t, a1, a2) { return ((cA(a1, a2) * t + cB(a1, a2)) * t + cC(a1)) * t; }
        return function (x) {
            if (x <= 0) { return 0; }
            if (x >= 1) { return 1; }
            var lo = 0, hi = 1, t = x;
            for (var j = 0; j < 40; j++) { t = (lo + hi) / 2; if (calc(t, x1, x2) < x) { lo = t; } else { hi = t; } }
            return calc(t, y1, y2);
        };
    }
    // Panelin CSS önizlemesiyle aynı eğriler
    var CURVES = {
        kin: [0.33, 0, 0.2, 1],        // Moraj yumuşak varsayılan
        kinStrong: [0.2, 0, 0.1, 1],   // Güçlü
        decel: [0, 0, 0.2, 1],
        accel: [0.8, 0, 1, 1],
        spin: [0.16, 1, 0.3, 1],       // 360: çok hızlı başlar, uzun yavaşlar
        easy: [0.33, 0, 0.67, 1],
        glide: [0.12, 0, 0.25, 1],     // kameraya yaklaşan: uzun, yumuşak süzülme
        linear: [0, 0, 1, 1]
    };
    function curve(id, mirror) {
        var c = CURVES[id] || CURVES.kin;
        if (mirror) { c = [1 - c[2], 1 - c[3], 1 - c[0], 1 - c[1]]; }
        return cubic(c[0], c[1], c[2], c[3]);
    }
    function nz(t, f, seed) {
        var p = 6.2831853;
        return Math.sin(t * f * p + seed) * 0.55 + Math.sin(t * f * 2.31 * p + seed * 1.7) * 0.3 + Math.sin(t * f * 5.13 * p + seed * 2.9) * 0.15;
    }
    function rng(seed) { var s = seed || 7; return function () { s = (s * 16807) % 2147483647; return (s % 10000) / 10000; }; }
    // Döndürülmüş kareyi kadraj dolu tutacak ölçek çarpanı
    function cover(deg, asp) { var r = deg * Math.PI / 180; return Math.abs(Math.cos(r)) + asp * Math.abs(Math.sin(r)); }

    // Glitch dizisi (CSS önizlemesiyle birebir): [zaman oranı, opaklık, x kayma (yazı yüksekliği), skew, gölge]
    var GLITCH = [[0, 0, 0, 0, 0], [0.1, 1, 0.45, 0, 1], [0.2, 0.2, -0.35, 0, 1], [0.3, 1, 0.25, 10, 1], [0.45, 1, -0.12, 0, 1], [0.6, 0.5, -0.12, 0, 1], [0.7, 1, 0, 0, 0]];

    // ==================================================================
    //  AFTER EFFECTS
    // ==================================================================
    var AE = {};
    AE.dims = function (p) {
        var t = p.propertyValueType;
        if (t === PropertyValueType.TwoD) { return 2; }
        if (t === PropertyValueType.ThreeD) { return 3; }
        return 1;
    };
    AE.fix = function (p, v) {
        if (!isArr(v)) { return v; }
        var t = p.propertyValueType;
        if ((t === PropertyValueType.ThreeD || t === PropertyValueType.ThreeD_SPATIAL) && v.length === 2) { return [v[0], v[1], 0]; }
        if ((t === PropertyValueType.TwoD || t === PropertyValueType.TwoD_SPATIAL) && v.length === 3) { return [v[0], v[1]]; }
        return v;
    };
    // [ilk anahtarın çıkış etkisi, son anahtarın giriş etkisi]; null = lineer
    AE.INF = { kin: [33, 80], kinStrong: [20, 90], decel: [null, 85], accel: [85, null], easy: [33, 33], linear: [null, null], glide: [12, 75] };
    AE.inf = function (id, mirror) { var e = AE.INF[id] || AE.INF.kin; return mirror ? [e[1], e[0]] : e; };

    AE.key = function (p, t, v) { p.setValueAtTime(t, AE.fix(p, v)); return p.nearestKeyIndex(t); };
    AE.easePair = function (p, t1, t2, e) {
        var k1 = p.nearestKeyIndex(t1), k2 = p.nearestKeyIndex(t2), n = AE.dims(p);
        var B = KeyframeInterpolationType.BEZIER, L = KeyframeInterpolationType.LINEAR;
        try { p.setInterpolationTypeAtKey(k1, p.keyInInterpolationType(k1), e[0] === null ? L : B); } catch (x1) { }
        try { p.setInterpolationTypeAtKey(k2, e[1] === null ? L : B, p.keyOutInterpolationType(k2)); } catch (x2) { }
        if (e[0] !== null) { try { p.setTemporalEaseAtKey(k1, p.keyInTemporalEase(k1), fill(n, new KeyframeEase(0, e[0]))); } catch (x3) { } }
        if (e[1] !== null) { try { p.setTemporalEaseAtKey(k2, fill(n, new KeyframeEase(0, e[1])), p.keyOutTemporalEase(k2)); } catch (x4) { } }
    };
    AE.tween = function (p, t0, t1, v0, v1, e) { AE.key(p, t0, v0); AE.key(p, t1, v1); AE.easePair(p, t0, t1, e); };
    AE.hold = function (p, t) {
        try { p.setInterpolationTypeAtKey(p.nearestKeyIndex(t), KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD); } catch (e) { }
    };
    AE.linearAll = function (p, t0, t1) {
        for (var k = 1; k <= p.numKeys; k++) {
            var t = p.keyTime(k);
            if (t >= t0 - 0.0001 && t <= t1 + 0.0001) {
                try { p.setInterpolationTypeAtKey(k, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR); } catch (e) { }
            }
        }
    };
    // Kare kare örneklenmiş anahtarlar (360 dönüş vb.)
    AE.sampled = function (p, ts, vs) {
        for (var i = 0; i < ts.length; i++) { p.setValueAtTime(ts[i], AE.fix(p, vs[i])); }
        AE.linearAll(p, ts[0], ts[ts.length - 1]);
    };

    // tracks: [{p, h(gizli), s(görünür), lin, shift}]  w: {i0,i1,o0,o1}
    AE.apply = function (tracks, w, mode, ease) {
        for (var i = 0; i < tracks.length; i++) {
            var tr = tracks[i], p = tr.p, sh = tr.shift || 0;
            if (mode !== "out") { AE.tween(p, w.i0 + sh, w.i1 + sh, tr.h, tr.s, tr.lin ? AE.INF.linear : AE.inf(ease, false)); }
            if (mode !== "in") { AE.tween(p, w.o0 - sh, w.o1 - sh, tr.s, tr.h, tr.lin ? AE.INF.linear : AE.inf(ease, true)); }
        }
    };

    AE.tf = function (L, mn) { return L.property("ADBE Transform Group").property(mn); };
    AE.pos = function (L) {
        var p = AE.tf(L, "ADBE Position");
        try { if (p.dimensionsSeparated) { p.dimensionsSeparated = false; } } catch (e) { }
        return AE.tf(L, "ADBE Position");
    };
    AE.fx = function (L) { return L.property("ADBE Effect Parade"); };
    AE.addFx = function (L, mn, name) {
        var e = AE.fx(L).addProperty(mn);
        var nm = name;
        if (nm) {
            var k = 2;
            while (AE.fx(L).property(nm) && k < 60) { nm = name + " " + (k++); }
            try { e.name = nm; } catch (x) { }
        }
        return nm || e.propertyIndex;
    };
    // Efekt parametresini sıra numarasıyla DEĞİL, matchName / adıyla bulur (sürümden bağımsız)
    AE.fxp = function (L, fxKey, mn, re) {
        var e = AE.fx(L).property(fxKey), p = null, i;
        try { p = e.property(mn); } catch (x) { p = null; }
        if (p && p.propertyValueType !== PropertyValueType.NO_VALUE) { return p; }
        for (i = 1; i <= e.numProperties; i++) {
            var q = e.property(i);
            if (q && q.propertyValueType !== PropertyValueType.NO_VALUE && re.test(q.name)) { return q; }
        }
        throw new Fail("FX_PARAM", mn);
    };
    AE.slider = function (L, name, val) {
        var fx = AE.fx(L);
        if (!fx.property(name)) { var e = fx.addProperty("ADBE Slider Control"); e.name = name; }
        var p = AE.fxp(L, name, "ADBE Slider Control-0001", /slider|kaydırıcı/i);
        p.setValue(val);
        return p;
    };
    AE.radial = function (L, typeZoom) {
        var nm = AE.addFx(L, "ADBE Radial Blur", "Moraj Zoom Blur");
        try { AE.fxp(L, nm, "ADBE Radial Blur-0003", /^(type|tür|tip)/i).setValue(typeZoom === false ? 1 : 2); } catch (e) { }
        return nm;
    };
    AE.radialAmt = function (L, nm) { return AE.fxp(L, nm, "ADBE Radial Blur-0001", /amount|miktar/i); };
    AE.textH = function (L) {
        try { var r = L.sourceRectAtTime(L.inPoint, false); if (r.height > 1) { return r.height; } } catch (e) { }
        return 80;
    };
    AE.textStr = function (L) {
        try { return String(L.property("ADBE Text Properties").property("ADBE Text Document").value.text); } catch (e) { return "Moraj"; }
    };
    // Yazı katmanında anchor'ı yazının ortasına alır (zoom/dönme ortadan olsun diye), konumu korur
    AE.centerAnchor = function (L) {
        try {
            var ap = AE.tf(L, "ADBE Anchor Point"), ps = AE.pos(L), sc = AE.tf(L, "ADBE Scale");
            if (ap.numKeys || ps.numKeys || ap.expression || ps.expression) { return; }
            var r = L.sourceRectAtTime(L.inPoint, false), a = ap.value, s = sc.value, p = ps.value;
            var na = [r.left + r.width / 2, r.top + r.height / 2];
            var dx = (na[0] - a[0]) * s[0] / 100, dy = (na[1] - a[1]) * s[1] / 100;
            ap.setValue(AE.fix(ap, [na[0], na[1], 0]));
            ps.setValue(AE.fix(ps, [p[0] + dx, p[1] + dy, p.length > 2 ? p[2] : 0]));
        } catch (e) { }
    };
    // Harflerin dönme/ölçek merkezini dikeyde ortalar (Grouping Alignment)
    AE.centerGlyphs = function (L) {
        try { L.property("ADBE Text Properties").property("ADBE Text More Options").property("ADBE Text Anchor Point Align").setValue([0, -50]); } catch (e) { }
    };

    // ---- Yazı animatörleri ----
    AE.anims = function (L) { return L.property("ADBE Text Properties").property("ADBE Text Animators"); };
    AE.newAnim = function (L, name, props) {
        var a = AE.anims(L).addProperty("ADBE Text Animator");
        a.name = name;
        var idx = a.propertyIndex, i;
        for (i = 0; i < props.length; i++) { AE.anims(L).property(idx).property("ADBE Text Animator Properties").addProperty(props[i][0]); }
        for (i = 0; i < props.length; i++) {
            var pp = AE.anims(L).property(idx).property("ADBE Text Animator Properties").property(props[i][0]);
            pp.setValue(AE.fix(pp, props[i][1]));
        }
        return idx;
    };
    AE.aprop = function (L, idx, mn) { return AE.anims(L).property(idx).property("ADBE Text Animator Properties").property(mn); };
    AE.sels = function (L, idx) { return AE.anims(L).property(idx).property("ADBE Text Selectors"); };

    // Expression Selector: her harf, ilerleme sürgüsüne (keyframe'li) göre kendi easing'iyle gelir.
    // Önizlemedeki CSS animasyonuyla birebir aynı zamanlama; Offset'in -100..100 sınırı yok.
    AE.EXPR_LIB = 'function _bz(x,a,b,c,d){if(x<=0)return 0;if(x>=1)return 1;var lo=0,hi=1,t=x,X;for(var j=0;j<18;j++){t=(lo+hi)/2;X=((1-3*c+3*a)*t+(3*c-6*a))*t*t+3*a*t;if(X<x)lo=t;else hi=t;}return((1-3*d+3*b)*t+(3*d-6*b))*t*t+3*b*t;}\n';
    AE.exprSel = function (L, idx, based, body) {
        AE.sels(L, idx).addProperty("ADBE Text Expressible Selector");
        var sIdx = AE.sels(L, idx).numProperties;
        try { if (based) { AE.sels(L, idx).property(sIdx).property("ADBE Text Range Type2").setValue(based); } } catch (e1) { }
        AE.sels(L, idx).property(sIdx).property("ADBE Text Expressible Amount").expression = body;
    };
    // kind: "ease" | "pop" | "popOver" | "step"
    AE.charExpr = function (slider, kind, cd, st, strong, ranks) {
        var c = strong ? "0.2,0,0.1,1" : "0.33,0,0.2,1";
        var s = AE.EXPR_LIB + 'var p=effect("' + slider + '")(1)/100;\nvar i=textIndex-1, n=textTotal;\n';
        if (ranks) { s += 'var R=[' + ranks.join(",") + '];if(i<R.length)i=R[i];\n'; }
        if (kind === "step") {
            return s + 'var T=n*' + st + ';\nselectorValue*((p*T>=i*' + st + '+0.0001)?0:1)';
        }
        s += 'var cd=' + cd + ', st=' + st + ', T=cd+(n-1)*st;\nvar u=Math.min(Math.max((p*T-i*st)/cd,0),1);\n';
        if (kind === "ease") { return s + 'selectorValue*(1-_bz(u,' + c + '))'; }
        s += 'function _pop(u){if(u<.55)return .95*_bz(u/.55,' + c + ');if(u<.68)return .95+.27*_bz((u-.55)/.13,' + c + ');return 1.22-.22*_bz((u-.68)/.32,' + c + ');}\nvar sc=_pop(u);\n';
        if (kind === "pop") { return s + 'selectorValue*(1-Math.min(sc,1))'; }
        return s + 'selectorValue*Math.max(sc-1,0)';
    };
    AE.uniqueFx = function (L, base) { var nm = base, k = 2; while (AE.fx(L).property(nm) && k < 60) { nm = base + " " + (k++); } return nm; };
    // Sıralı animasyon: animatör + expression selector + ilerleme sürgüsü. Dönüş: {T, tracks}
    AE.cascade = function (L, name, props, based, n, cd, st, strong, o) {
        o = o || {};
        var slider = AE.uniqueFx(L, name);
        var e = AE.fx(L).addProperty("ADBE Slider Control"); e.name = slider;
        var ranks = null, i;
        if (o.random) {
            ranks = []; for (i = 0; i < n; i++) { ranks.push(i); }
            var r = rng(n * 7 + 3);
            for (i = n - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var tmp = ranks[i]; ranks[i] = ranks[j]; ranks[j] = tmp; }
        }
        var idx = AE.newAnim(L, name, props);
        AE.exprSel(L, idx, based, AE.charExpr(slider, o.kind || "ease", cd, st, strong, ranks));
        if (o.over) {
            var oi = AE.newAnim(L, name + " +", o.over);
            AE.exprSel(L, oi, based, AE.charExpr(slider, "popOver", cd, st, strong, null));
        }
        var T = (o.kind === "step") ? n * st : cd + (Math.max(n, 1) - 1) * st;
        return { T: T, tracks: [{ p: AE.fxp(L, slider, "ADBE Slider Control-0001", /slider|kaydırıcı/i), h: 0, s: 100, lin: true }] };
    };

    AE.TEXT_ONLY = ["fade_up", "blur_in", "pop", "typewriter", "word_slide", "rise_line", "tracking", "random", "drop_in", "spin_in", "mask_reveal", "glitch", "cine_title", "echo_zoom"];

    // Zaman penceresi: oynatma imleci katmanın içindeyse orada başlar
    AE.startAt = function (comp, L) {
        var t = comp.time, fd = comp.frameDuration;
        return (t >= L.inPoint && t < L.outPoint - fd * 2) ? t : L.inPoint;
    };
    AE.textWindow = function (comp, L, P, T) {
        var fd = comp.frameDuration, t0 = AE.startAt(comp, L), outP = L.outPoint - fd;
        if (P.mode === "out") { T = Math.min(T, outP - t0); return { T: T, i0: t0, i1: t0 + T, o0: t0, o1: t0 + T }; }
        if (P.mode === "both" && T * 2 > outP - t0) { T = (outP - t0) / 2.05; }
        T = Math.min(T, outP - t0);
        return { T: T, i0: t0, i1: t0 + T, o0: outP - T, o1: outP };
    };

    AE.textPreset = function (comp, L, id, P) {
        if (P.spec) { AE.cine(comp, L, id, P); return; }
        var pc = P.pace, h = AE.textH(L), txt = AE.textStr(L);
        var nChars = Math.max(1, txt.length);
        var words = txt.split(/\s+/), nWords = 0, w;
        for (w = 0; w < words.length; w++) { if (words[w] !== "") { nWords++; } }
        nWords = Math.max(1, nWords);
        var nLines = Math.max(1, txt.split(/[\r\n\u0003]+/).length);
        var OP = "ADBE Text Opacity", PS = "ADBE Text Position 3D", BL = "ADBE Text Blur", SC = "ADBE Text Scale 3D", RT = "ADBE Text Rotation";
        var nm = "Moraj " + id, res = null, sg = pc.strong;
        var ease = sg ? "kinStrong" : "kin";

        if (id === "fade_up") {
            res = AE.cascade(L, nm, [[OP, 0], [PS, [0, h * 0.6, 0]], [BL, [4, 4]]], 1, nChars, pc.cd, pc.st, sg);
        } else if (id === "blur_in") {
            AE.centerGlyphs(L);
            res = AE.cascade(L, nm, [[OP, 0], [BL, [30, 30]], [SC, [150, 150, 100]]], 1, nChars, pc.cd, pc.st, sg);
        } else if (id === "random") {
            AE.centerGlyphs(L);
            res = AE.cascade(L, nm, [[OP, 0], [BL, [30, 30]], [SC, [150, 150, 100]]], 1, nChars, pc.cd * 0.6, pc.st * 1.4, sg, { random: true });
        } else if (id === "pop") {
            AE.centerGlyphs(L);
            res = AE.cascade(L, nm, [[OP, 0], [SC, [0, 0, 100]]], 1, nChars, pc.cd * 0.95, pc.st, sg, { kind: "pop", over: [[SC, [200, 200, 100]]] });
        } else if (id === "typewriter") {
            res = AE.cascade(L, nm, [[OP, 0]], 1, nChars, 0, pc.td, sg, { kind: "step" });
        } else if (id === "word_slide") {
            res = AE.cascade(L, nm, [[OP, 0], [PS, [0, h * 0.6, 0]], [BL, [8, 8]]], 3, nWords, pc.cd, pc.st * 4, sg);
        } else if (id === "rise_line") {
            res = AE.cascade(L, nm, [[OP, 0], [PS, [0, h * 0.5, 0]], [BL, [6, 6]]], 4, nLines, pc.cd, pc.st * 6, sg);
        } else if (id === "drop_in") {
            AE.centerGlyphs(L);
            res = AE.cascade(L, nm, [[OP, 0], [PS, [0, -h * 1.4, 0]], [RT, -25]], 1, nChars, pc.cd, pc.st, sg);
        } else if (id === "spin_in") {
            AE.centerGlyphs(L);
            res = AE.cascade(L, nm, [[OP, 0], [RT, 120], [SC, [0, 0, 100]]], 1, nChars, pc.cd, pc.st, sg);
        } else if (id === "mask_reveal") {
            var r = L.sourceRectAtTime(AE.startAt(comp, L), false), pad = h * 0.18;
            var m = L.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
            m.name = "Moraj Mask";
            var shp = new Shape();
            shp.vertices = [[r.left - 4000, r.top - pad], [r.left + r.width + 4000, r.top - pad], [r.left + r.width + 4000, r.top + r.height + pad], [r.left - 4000, r.top + r.height + pad]];
            shp.closed = true;
            L.property("ADBE Mask Parade").property(L.property("ADBE Mask Parade").numProperties).property("ADBE Mask Shape").setValue(shp);
            res = AE.cascade(L, nm, [[PS, [0, h * 1.4, 0]]], 1, nChars, pc.cd, pc.st * 0.8, sg);
        } else if (id === "tracking") {
            var ki = AE.newAnim(L, nm, [["ADBE Text Tracking Amount", 0], [OP, 100], [BL, [0, 0]]]);
            res = { T: pc.ld * 1.3, tracks: [
                { p: AE.aprop(L, ki, "ADBE Text Tracking Amount"), h: 400, s: 0 },
                { p: AE.aprop(L, ki, OP), h: 0, s: 100 },
                { p: AE.aprop(L, ki, BL), h: [20, 20], s: [0, 0] }
            ] };
        } else if (id === "glitch") {
            AE.glitch(comp, L, P, h);
            return;
        } else if (id === "cine_zoom" || id === "cine_title") {
            var title = (id === "cine_title");
            if (L instanceof TextLayer) { AE.centerAnchor(L); }
            var tk = null;
            if (title && L instanceof TextLayer) { tk = AE.newAnim(L, nm, [["ADBE Text Tracking Amount", 0]]); }
            var gb = AE.addFx(L, "ADBE Gaussian Blur 2", "Moraj Blur");
            try { AE.fxp(L, gb, "ADBE Gaussian Blur 2-0003", /repeat|tekrar/i).setValue(1); } catch (eR) { }
            var gbp = AE.fxp(L, gb, "ADBE Gaussian Blur 2-0001", /blurriness|bulanıklık/i);
            var sc = AE.tf(L, "ADBE Scale"), op = AE.tf(L, "ADBE Opacity");
            var bs = sc.valueAtTime(L.inPoint, false), bo = op.valueAtTime(L.inPoint, false);
            res = { T: title ? pc.title : pc.ld, tracks: [{ p: sc, h: mul(bs, title ? 1.18 : 1.35), s: bs }, { p: op, h: 0, s: bo }, { p: gbp, h: title ? 25 : 30, s: 0 }] };
            if (tk) { res.tracks.push({ p: AE.aprop(L, tk, "ADBE Text Tracking Amount"), h: 250, s: 0 }); }
        } else if (id === "swift_slide") {
            var ps = AE.pos(L), opp = AE.tf(L, "ADBE Opacity");
            var bp = ps.valueAtTime(L.inPoint, false), bo2 = opp.valueAtTime(L.inPoint, false);
            res = { T: pc.ld, tracks: [{ p: ps, h: add2(bp, -comp.width * 0.18, 0), s: bp }, { p: opp, h: 0, s: bo2 }] };
            L.motionBlur = true; comp.motionBlur = true;
        } else {
            throw new Fail("UNKNOWN", id);
        }
        var w = AE.textWindow(comp, L, P, res.T);
        AE.apply(res.tracks, w, P.mode, ease);
    };

    AE.glitch = function (comp, L, P, h) {
        var G = P.pace.gd, fd = comp.frameDuration;
        if (L instanceof TextLayer) { AE.centerAnchor(L); }
        var ds = AE.addFx(L, "ADBE Drop Shadow", "Moraj RGB");
        try { AE.fxp(L, ds, "ADBE Drop Shadow-0001", /colou?r|renk/i).setValue([0, 0.9, 1, 1]); } catch (e1) { }
        try { AE.fxp(L, ds, "ADBE Drop Shadow-0003", /direction|yön/i).setValue(90); } catch (e2) { }
        try { AE.fxp(L, ds, "ADBE Drop Shadow-0005", /softness|yumuşaklık/i).setValue(0); } catch (e3) { }
        var dist = AE.fxp(L, ds, "ADBE Drop Shadow-0004", /distance|uzaklık|mesafe/i);
        var skew = null;
        if (L instanceof TextLayer) { var si = AE.newAnim(L, "Moraj Glitch Skew", [["ADBE Text Skew", 0]]); skew = AE.aprop(L, si, "ADBE Text Skew"); }
        var ps = AE.pos(L), op = AE.tf(L, "ADBE Opacity");
        var bp = ps.valueAtTime(L.inPoint, false), bo = op.valueAtTime(L.inPoint, false);
        dist = AE.fxp(L, ds, "ADBE Drop Shadow-0004", /distance|uzaklık|mesafe/i);
        var put = function (t, g) {
            AE.key(op, t, bo * g[1]); AE.hold(op, t);
            AE.key(ps, t, add2(bp, g[2] * h, 0)); AE.hold(ps, t);
            AE.key(dist, t, g[4] ? h * 0.12 : 0); AE.hold(dist, t);
            if (skew) { AE.key(skew, t, g[3]); AE.hold(skew, t); }
        };
        var i, w = AE.textWindow(comp, L, P, G);
        G = w.T;
        if (P.mode !== "out") { for (i = 0; i < GLITCH.length; i++) { put(w.i0 + GLITCH[i][0] * G, GLITCH[i]); } }
        if (P.mode !== "in") { for (i = 0; i < GLITCH.length; i++) { put(w.o1 - GLITCH[i][0] * G, GLITCH[i]); } }
    };

    // ---- Kamera ----
    AE.spinKeys = function (comp, L, t0, t1, a0, a1, cv) {
        var fd = comp.frameDuration, rot = AE.tf(L, "ADBE Rotate Z"), sc = AE.tf(L, "ADBE Scale");
        var br = rot.valueAtTime(t0, false), bs = sc.valueAtTime(t0, false), asp = comp.width / comp.height;
        var n = Math.max(2, Math.ceil((t1 - t0) / fd)), ts = [], rv = [], sv = [];
        for (var i = 0; i <= n; i++) {
            var u = i / n, ang = a0 + (a1 - a0) * cv(u);
            ts.push(t0 + (t1 - t0) * u); rv.push(br + ang); sv.push(mul(bs, cover(ang, asp)));
        }
        AE.sampled(rot, ts, rv); AE.sampled(sc, ts, sv);
        L.motionBlur = true; comp.motionBlur = true;
    };
    // Giriş efektleri oynatma imlecinde BAŞLAR, çıkış efektleri imleçte BİTER (imleç katman dışındaysa katman başı/sonu)
    AE.endAt = function (comp, L, d) {
        var t = comp.time, fd = comp.frameDuration;
        return (t > L.inPoint + d && t <= L.outPoint) ? t : L.outPoint - fd;
    };
    // Transform efekti + 360° deklanşör: hareketin kendisinden gerçek motion blur
    AE.blurMove = function (L) {
        var i, e;
        for (i = AE.fx(L).numProperties; i >= 1; i--) { e = AE.fx(L).property(i); if (e && /^Moraj Blur Move/.test(e.name)) { try { e.remove(); } catch (x) { } } }
        var nm = AE.addFx(L, "ADBE Geometry2", "Moraj Blur Move");
        try { AE.fxp(L, nm, "ADBE Geometry2-0009", /use comp|kompozisyon/i).setValue(0); } catch (e1) { }
        try { AE.fxp(L, nm, "ADBE Geometry2-0010", /shutter angle|deklanşör açısı/i).setValue(360); } catch (e2) { }
        return nm;
    };
    // Eski kimlikler -> yeni (hareket + mod)
    AE.CAM_ALIAS = { whip_in: ["whip_zoom", "in"], whip_out: ["whip_zoom", "out"], spin360_in_cw: ["spin360_cw", "in"], spin360_in_ccw: ["spin360_ccw", "in"],
        spin360_out_cw: ["spin360_cw", "out"], spin360_out_ccw: ["spin360_ccw", "out"] };
    AE.CAM_DYN = ["whip_zoom", "spin_zoom", "spin360_cw", "spin360_ccw", "blur_punch", "blur_swing", "blur_shake", "blur_slide_left", "blur_slide_right"];
    // Giriş / Çıkış / Giriş+Çıkış: hareketin zaman pencereleri [[başlangıç, çıkış mı], ...] ve süre
    AE.camPhases = function (comp, L, P, d) {
        var fd = comp.frameDuration, lo = L.inPoint, hi = L.outPoint - fd, mode = P.mode || "in", ph = [];
        d = Math.max(fd * 2, Math.min(d, (hi - lo) / (mode === "both" ? 2.05 : 1)));
        var e = (mode === "out") ? AE.endAt(comp, L, d) : hi;
        if (mode !== "out") { var s0 = Math.min(AE.startAt(comp, L), hi - d); if (mode === "both") { s0 = Math.max(lo, Math.min(s0, e - 2 * d)); } ph.push([s0, false]); }
        if (mode !== "in") { ph.push([e - d, true]); }
        return { d: d, ph: ph };
    };
    AE.camDyn = function (comp, L, id, P) {
        var I = P.power, spin = id.indexOf("spin360") === 0, blur = id.indexOf("blur_") === 0, slide = id.indexOf("blur_slide") === 0;
        var W = AE.camPhases(comp, L, P, spin ? P.spinDur : (slide ? P.dur + 0.15 : (blur ? P.dur * 1.1 + 0.1 : P.dur))), d = W.d, k, t0, out;
        var sc = AE.tf(L, "ADBE Scale"), rot = AE.tf(L, "ADBE Rotate Z"), tb = W.ph[0][0];
        var bs = sc.valueAtTime(tb, false), br = rot.valueAtTime(tb, false);
        // Ayna: çıkışta zamanı ters çevir (u -> 1-u)
        var put = function (p, pts, e) {
            var q = [], j;
            for (j = 0; j < pts.length; j++) { q.push([t0 + d * (out ? 1 - pts[j][0] : pts[j][0]), pts[j][1]]); }
            if (out) { q.reverse(); }
            AE.keys(p, q, e);
        };
        var amt = null, gx = null;
        if (id === "whip_zoom" || id === "spin_zoom") { amt = AE.radialAmt(L, AE.radial(L)); }
        if (blur && !slide) { gx = AE.blurMove(L); }
        L.motionBlur = true; comp.motionBlur = true;
        for (k = 0; k < W.ph.length; k++) {
            t0 = W.ph[k][0]; out = W.ph[k][1];
            if (amt) {
                var big = mul(bs, id === "spin_zoom" ? 1.8 : 1.8 + 0.4 * I);
                if (out) { AE.tween(sc, t0, t0 + d, bs, big, AE.INF.accel); AE.tween(amt, t0, t0 + d, 0, 30 + 15 * I, AE.INF.accel); }
                else { AE.tween(sc, t0, t0 + d, big, bs, AE.INF.decel); AE.tween(amt, t0, t0 + d, 30 + 15 * I, 0, AE.INF.decel); }
                if (id === "spin_zoom") { if (out) { AE.tween(rot, t0, t0 + d, br, br + 20 * I, AE.INF.accel); } else { AE.tween(rot, t0, t0 + d, br - 20 * I, br, AE.INF.decel); } }
            } else if (spin) {
                var dr = (id === "spin360_cw") ? 1 : -1;
                if (out) { AE.spinKeys(comp, L, t0, t0 + d, 0, 360 * dr, curve("spin", true)); } else { AE.spinKeys(comp, L, t0, t0 + d, -360 * dr, 0, curve("spin", false)); }
            } else if (slide) {
                AE.transInClip(comp, L, id === "blur_slide_left" ? "whip_left" : "whip_right", { dur: d, blur: 70 + 25 * I }, t0 + d / 2);
            } else {
                var gs = AE.fxp(L, gx, "ADBE Geometry2-0003", /^(scale|ölçek)/i), grt = AE.fxp(L, gx, "ADBE Geometry2-0007", /rotation|döndür/i);
                if (id === "blur_punch") {
                    put(gs, [[0, 100], [0.3, 100 + 16 * I], [1, 100]], "kin");
                } else if (id === "blur_swing") {
                    var a = 5 + 3 * I;
                    put(grt, [[0, 0], [0.25, -a], [0.55, a * 0.6], [0.8, -a * 0.2], [1, 0]], "kin");
                    put(gs, [[0, 100], [0.25, cover(a, comp.width / comp.height) * 100 + 2], [0.8, 104], [1, 100]], "kin");
                } else {
                    var gp = AE.fxp(L, gx, "ADBE Geometry2-0002", /^(position|konum)/i), c0 = gp.valueAtTime(t0, false), amp = comp.width * 0.018 * I, rr = rng(11 + k), n2 = Math.max(4, Math.round(d / (comp.frameDuration * 2)));
                    put(gs, [[0, 100], [Math.min(0.3, 0.06 / d), 108 + 3 * I], [1, 100]], "decel");
                    for (var q = 0; q <= n2; q++) {
                        var u = q / n2, k2 = (1 - u) * (1 - u), tt = t0 + d * (out ? 1 - u : u);
                        gp.setValueAtTime(tt, AE.fix(gp, q === n2 ? c0 : add2(c0, (rr() - 0.5) * 2 * amp * k2, (rr() - 0.5) * 2 * amp * k2 * 0.7)));
                    }
                }
            }
        }
        return W;
    };
    AE.cameraPreset = function (comp, L, id, P) {
        if (AE.CAM_ALIAS[id]) { P.mode = AE.CAM_ALIAS[id][1]; id = AE.CAM_ALIAS[id][0]; }
        if (inArr(AE.CAM_DYN, id)) { return AE.camDyn(comp, L, id, P); }
        var fd = comp.frameDuration, I = P.power, inP = AE.startAt(comp, L), outP = L.outPoint - fd;
        var sc = AE.tf(L, "ADBE Scale"), rot = AE.tf(L, "ADBE Rotate Z");
        var bs = sc.valueAtTime(inP, false), br = rot.valueAtTime(inP, false);
        var e = AE.INF.easy, d = Math.min(P.dur, outP - inP);
        var bump = function (k) { if (sc.numKeys === 0 && !sc.expression) { sc.setValue(AE.fix(sc, mul(bs, k))); bs = mul(bs, k); } };
        var nm, amt;
        if (id === "push_in") {
            AE.tween(sc, inP, outP, bs, mul(bs, 1 + 0.08 * I), e);
        } else if (id === "pull_out") {
            AE.tween(sc, inP, outP, mul(bs, 1 + 0.08 * I), bs, e);
        } else if (id === "drift_left" || id === "drift_right") {
            var ps = AE.pos(L), bp = ps.valueAtTime(inP, false), off = comp.width * 0.025 * I * (id === "drift_left" ? 1 : -1);
            bump(1.03 + 0.03 * I);
            AE.tween(ps, inP, outP, add2(bp, off, 0), add2(bp, -off, 0), e);
        } else if (id === "ken_burns") {
            AE.tween(sc, inP, outP, mul(bs, 1.04), mul(bs, 1.04 + 0.07 * I), e);
            AE.tween(rot, inP, outP, br, br + 1.2 * I, e);
        } else if (id === "handheld") {
            AE.slider(L, "Handheld Amp", 5 * I);
            AE.slider(L, "Handheld Freq", 1.2);
            bump(1.03 + 0.02 * I);
            AE.pos(L).expression = 'wiggle(effect("Handheld Freq")(1), effect("Handheld Amp")(1), 2, 0.5);';
            AE.tf(L, "ADBE Rotate Z").expression = 'wiggle(effect("Handheld Freq")(1) * 0.7, effect("Handheld Amp")(1) * 0.05, 2, 0.5);';
        } else if (id === "impact") {
            var t = clamp(inP, L.inPoint, outP - 0.1);
            AE.slider(L, "Impact Freq", 16);
            var ampP = AE.slider(L, "Impact Amp", 0);
            AE.tween(ampP, t, Math.min(t + d, outP), 25 * I, 0, AE.INF.decel);
            AE.pos(L).expression = 'wiggle(effect("Impact Freq")(1), effect("Impact Amp")(1));';
            sc = AE.tf(L, "ADBE Scale");
            AE.tween(sc, t, Math.min(t + d, outP), mul(bs, 1.05 + 0.03 * I), bs, AE.INF.decel);
            L.motionBlur = true; comp.motionBlur = true;
        } else {
            throw new Fail("UNKNOWN", id);
        }
    };

    // ---- Geçişler ----
    // Oynatma imlecindeki kesmeyi bulur: A = imleçte biten, B = imleçte başlayan katman
    AE.findCut = function (comp, list, t) {
        var fd = comp.frameDuration, tol = Math.max(fd * 3.5, 0.3), all = [], i, k, X, c = null, bd = 1e9;
        for (i = 1; i <= comp.numLayers; i++) { all.push(comp.layer(i)); }
        var ok = function (X, sel) { return sel ? AE.cutBasic(X) : AE.cutOK(X); };
        var pools = [[list, true], [all, false]];
        // 1) İmlece en yakın kesme anı (önce seçili katmanlarda)
        for (k = 0; k < 2 && c === null; k++) {
            for (i = 0; i < pools[k][0].length; i++) {
                X = pools[k][0][i];
                if (!ok(X, pools[k][1])) { continue; }
                var e2 = [X.inPoint, X.outPoint];
                for (var j = 0; j < 2; j++) { var d = Math.abs(e2[j] - t); if (d <= tol && d < bd) { bd = d; c = e2[j]; } }
            }
        }
        if (c === null) { return { A: null, B: null, t: t }; }
        // 2) O anda biten (A) ve başlayan (B) katman
        var A = null, B = null, near = fd * 1.5;
        for (k = 0; k < 2; k++) {
            for (i = 0; i < pools[k][0].length; i++) {
                X = pools[k][0][i];
                if (!ok(X, pools[k][1])) { continue; }
                if (!A && Math.abs(X.outPoint - c) <= near && X.inPoint < c - fd) { A = X; }
                if (!B && Math.abs(X.inPoint - c) <= near && X.outPoint > c + fd && (!A || X.index !== A.index)) { B = X; }
            }
        }
        // 3) Üst üste binmiş klipler: karşı tarafta o anda görünen katmanı kullan
        if (A && !B) { for (i = 0; i < all.length; i++) { X = all[i]; if (X.index !== A.index && AE.cutOK(X) && X.inPoint < c && X.outPoint > c + fd) { B = X; break; } } }
        if (B && !A) { for (i = 0; i < all.length; i++) { X = all[i]; if (X.index !== B.index && AE.cutOK(X) && X.inPoint < c - fd && X.outPoint > c) { A = X; break; } } }
        return { A: A, B: B, t: c };
    };
    AE.layerAt = function (comp, list, t) {
        var i, X;
        for (i = 0; i < list.length; i++) { X = list[i]; if (AE.cutBasic(X) && X.inPoint <= t && X.outPoint > t) { return X; } }
        for (i = 1; i <= comp.numLayers; i++) { X = comp.layer(i); if (AE.cutOK(X) && X.inPoint <= t && X.outPoint > t) { return X; } }
        return null;
    };
    AE.cutBasic = function (X) { try { return !!(X.hasVideo && X.enabled && !X.nullLayer); } catch (e) { return false; } };
    AE.cutOK = function (X) {
        try {
            if (!X.hasVideo || !X.enabled || X.locked || X.nullLayer || X.adjustmentLayer || X.guideLayer) { return false; }
            if (X instanceof TextLayer || X instanceof ShapeLayer) { return false; }
        } catch (e) { return false; }
        return true;
    };
    // Aynı kesmede daha önce uygulanmış Moraj geçişini temizle (üst üste binmesin, yenisi yerine geçsin)
    AE.TRANS_FX = /^Moraj (Whip|Whip Blur|Zoom Blur|Wipe|Edge|Blur Move)( \d+)?$/;
    AE.keysIn = function (g, lo, hi, depth) {
        if (depth > 4 || !g) { return false; }
        var i, k;
        if (!g.numProperties) {
            if (!g.numKeys) { return false; }
            for (k = 1; k <= g.numKeys; k++) { var t = g.keyTime(k); if (t >= lo && t <= hi) { return true; } }
            return false;
        }
        for (i = 1; i <= g.numProperties; i++) { if (AE.keysIn(g.property(i), lo, hi, depth + 1)) { return true; } }
        return false;
    };
    AE.clearTrans = function (X, t0, t1) {
        var lo = Math.min(t0, t1) - 0.02, hi = Math.max(t0, t1) + 0.02, i, k;
        try {
            for (i = AE.fx(X).numProperties; i >= 1; i--) {
                var e = AE.fx(X).property(i);
                if (e && AE.TRANS_FX.test(e.name) && AE.keysIn(e, lo, hi, 0)) { try { e.remove(); } catch (x1) { } }
            }
        } catch (x2) { }
        var props = [AE.tf(X, "ADBE Scale"), AE.tf(X, "ADBE Rotate Z"), AE.pos(X)];
        for (i = 0; i < props.length; i++) {
            var p = props[i];
            try { for (k = p.numKeys; k >= 1; k--) { var tk = p.keyTime(k); if (tk >= lo && tk <= hi) { p.removeKey(k); } } } catch (x3) { }
        }
    };
    AE.WHIP = { whip_left: [1, 0], whip_right: [-1, 0], whip_up: [0, 1], whip_down: [0, -1] };
    AE.transHalf = function (comp, X, id, P, isOut, cut) {
        var h = P.dur / 2, t0 = isOut ? cut - h : cut, t1 = isOut ? cut : cut + h;
        var e = isOut ? AE.INF.accel : AE.INF.decel;
        AE.clearTrans(X, t0, t1);
        X.motionBlur = true; comp.motionBlur = true;
        if (AE.WHIP[id]) {
            var v = AE.WHIP[id];
            var off = AE.addFx(X, "ADBE Offset", "Moraj Whip");
            var db = AE.addFx(X, "ADBE Motion Blur", "Moraj Whip Blur");
            try { AE.fxp(X, db, "ADBE Motion Blur-0001", /direction|yön/i).setValue(v[0] !== 0 ? 90 : 0); } catch (e1) { }
            var len = AE.fxp(X, db, "ADBE Motion Blur-0002", /length|uzunluk/i);
            var sh = AE.fxp(X, off, "ADBE Offset-0001", /shift|kaydır|merkez/i);
            var base = sh.valueAtTime(t0, false), W = X.width * 0.6 * v[0], H = X.height * 0.6 * v[1];
            if (isOut) { AE.tween(sh, t0, t1, base, add2(base, W, H), e); AE.tween(len, t0, t1, 0, P.blur, e); }
            else { AE.tween(sh, t0, t1, add2(base, -W, -H), base, e); AE.tween(len, t0, t1, P.blur, 0, e); }
        } else if (id === "zoom") {
            var nm = AE.radial(X), amt = AE.radialAmt(X, nm), sc = AE.tf(X, "ADBE Scale"), bs = sc.valueAtTime(t0, false);
            if (isOut) { AE.tween(sc, t0, t1, bs, mul(bs, 2.6), e); AE.tween(amt, t0, t1, 0, P.blur / 4, e); }
            else { AE.tween(sc, t0, t1, mul(bs, 2.6), bs, e); AE.tween(amt, t0, t1, P.blur / 4, 0, e); }
        } else if (id === "spin") {
            if (isOut) { AE.spinKeys(comp, X, t0, t1, 0, 180, curve("accel", false)); }
            else { AE.spinKeys(comp, X, t0, t1, -180, 0, curve("decel", false)); }
        } else {
            throw new Fail("UNKNOWN", id);
        }
    };
    // Tek klip içinde, imleç anında kesintisiz geçiş hareketi (görüntü sarmalanarak başa döner)
    AE.transInClip = function (comp, X, id, P, t) {
        var h = P.dur / 2, t0 = Math.max(X.inPoint, t - h), t1 = Math.min(X.outPoint, t + h), both = [85, 85];
        AE.clearTrans(X, t0, t1);
        X.motionBlur = true; comp.motionBlur = true;
        if (AE.WHIP[id]) {
            var v = AE.WHIP[id];
            var off = AE.addFx(X, "ADBE Offset", "Moraj Whip");
            var db = AE.addFx(X, "ADBE Motion Blur", "Moraj Whip Blur");
            try { AE.fxp(X, db, "ADBE Motion Blur-0001", /direction|yön/i).setValue(v[0] !== 0 ? 90 : 0); } catch (e1) { }
            var len = AE.fxp(X, db, "ADBE Motion Blur-0002", /length|uzunluk/i);
            var sh = AE.fxp(X, off, "ADBE Offset-0001", /shift|kaydır|merkez/i), base = sh.valueAtTime(t0, false);
            AE.tween(sh, t0, t1, base, add2(base, X.width * v[0], X.height * v[1]), both);
            AE.tween(len, t0, t, 0, P.blur, AE.INF.accel); AE.tween(len, t, t1, P.blur, 0, AE.INF.decel);
        } else if (id === "zoom") {
            var nm = AE.radial(X), amt = AE.radialAmt(X, nm), sc = AE.tf(X, "ADBE Scale"), bs = sc.valueAtTime(t0, false);
            AE.tween(sc, t0, t, bs, mul(bs, 2.6), AE.INF.accel); AE.tween(sc, t, t1, mul(bs, 2.6), bs, AE.INF.decel);
            AE.tween(amt, t0, t, 0, P.blur / 4, AE.INF.accel); AE.tween(amt, t, t1, P.blur / 4, 0, AE.INF.decel);
        } else if (id === "spin") {
            AE.spinKeys(comp, X, t0, t1, 0, 360, cubic(0.8, 0, 0.2, 1));
        } else {
            throw new Fail("UNKNOWN", id);
        }
    };
    AE.unlocked = function (layers) { for (var i = 0; i < layers.length; i++) { if (layers[i].locked) { throw new Fail("LOCKED", layers[i].name); } } };
    AE.transition = function (comp, layers, id, P, warns) {
        var t = comp.time, cut = AE.findCut(comp, layers, t);
        AE.unlocked(layers);
        if (cut.A || cut.B) {
            if (cut.A) { AE.transHalf(comp, cut.A, id, P, true, cut.t); }
            if (cut.B) { AE.transHalf(comp, cut.B, id, P, false, cut.t); }
            if (!cut.A || !cut.B) { warns.push("NO_PAIR"); }
            return 1;
        }
        // İmleç bir klibin ortasındaysa: geçişi aynı klibin içinde imleç noktasında yap
        var L = AE.layerAt(comp, layers, t), fd = comp.frameDuration;
        if (L && t > L.inPoint + fd && t < L.outPoint - fd) {
            AE.transInClip(comp, L, id, P, t);
            warns.push("IN_CLIP");
            return 1;
        }
        throw new Fail("NO_CUT");
    };

    // ---- Speed ramp (Hızlıdan yavaşa / Yavaştan hızlıya) ----
    AE.ramp = function (comp, L, P, warns) {
        if (!L.canSetTimeRemapEnabled) { throw new Fail("NO_REMAP"); }
        var F = P.fast / 100, S = P.slow / 100, h = P.trans / 2;
        var a = (P.id === "f2s") ? F : S, b = (P.id === "f2s") ? S : F;
        var st = L.startTime, fd = comp.frameDuration, inP = L.inPoint, outP = L.outPoint;
        var vMax = L.source.duration - fd, v0 = Math.max(0, inP - st), vOut = Math.min(outP - st, vMax);
        var tP = comp.time;
        if (tP < inP + h + fd || tP > outP - h - fd) { tP = inP + Math.min(1.0, (outP - inP) / 2); warns.push("PLAYHEAD_MOVED"); }
        var t1 = tP - h, v1 = v0 + a * (t1 - inP);
        var budget = vMax - 0.1 - v0 - (a + b) * h;
        if (budget <= 0) { throw new Fail("SHORT_SRC"); }
        if (a * (t1 - inP) > budget * (b >= 1 ? 0.5 : 0.85)) { t1 = inP + (budget * (b >= 1 ? 0.5 : 0.85)) / a; v1 = v0 + a * (t1 - inP); warns.push("SHORT_SRC_MOVED"); }
        var t2 = t1 + 2 * h, v2 = v1 + (a + b) * h;
        // Son bölüm en az klibin orijinal bitişine kadar (ya da en az 2 sn) sürsün
        var vEnd = Math.max(vOut, v2 + b * Math.max(2.0, outP - t2));
        if (vEnd > vMax) { vEnd = vMax; }
        var t3 = t2 + (vEnd - v2) / b;

        L.timeRemapEnabled = true;
        var tr = L.property("ADBE Time Remapping");
        while (tr.numKeys > 0) { tr.removeKey(tr.numKeys); }
        var T = [], V = [], SP = [], INF = [];
        if (t1 - inP > fd) { T.push(inP); V.push(v0); SP.push(a); INF.push(33); }
        T.push(t1); V.push(v1); SP.push(a); INF.push(75);
        T.push(t2); V.push(v2); SP.push(b); INF.push(75);
        T.push(t3); V.push(vEnd); SP.push(b); INF.push(33);
        var i;
        for (i = 0; i < T.length; i++) { tr.setValueAtTime(T[i], V[i]); }
        for (i = 0; i < T.length; i++) {
            var k = tr.nearestKeyIndex(T[i]);
            try {
                tr.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
                tr.setTemporalEaseAtKey(k, [new KeyframeEase(SP[i], INF[i])], [new KeyframeEase(SP[i], INF[i])]);
            } catch (eK) { }
        }
        try { L.outPoint = t3 + fd; } catch (eO) { }
        try { L.frameBlendingType = (S < 1) ? FrameBlendingType.PIXEL_MOTION : FrameBlendingType.FRAME_MIX; comp.frameBlending = true; } catch (eF) { }
        // Gerçek hareket bulanıklığı (hızlı kısım için)
        var mb = ["ADBE OFMotionBlur", "CC Force Motion Blur"], added = false;
        for (i = 0; i < mb.length && !added; i++) { try { AE.fx(L).addProperty(mb[i]).name = "Moraj Motion Blur"; added = true; } catch (eM) { } }
        if (!added) { warns.push("NO_PIXEL_MB"); }
        L.motionBlur = true; comp.motionBlur = true;
    };
    AE.speedPreset = function (comp, L, P, warns) {
        var target = L;
        if (P.stabilize) {
            if (!L.canSetTimeRemapEnabled) { throw new Fail("NO_REMAP"); }
            var idx = L.index;
            var pcomp = comp.layers.precompose([idx], L.name + " (Moraj)", false);
            target = comp.layer(idx);
            try { pcomp.layer(1).property("ADBE Effect Parade").addProperty("ADBE SubspaceStabilizer"); warns.push("WARP_ANALYZE"); }
            catch (eW) { warns.push("WARP_FAIL"); }
        }
        AE.ramp(comp, target, P, warns);
        if (P.shake) {
            AE.slider(target, "Turbo Shake", 22);
            AE.slider(target, "Turbo Freq", 14);
            AE.slider(target, "Turbo Zoom", 6);
            var sc = AE.tf(target, "ADBE Scale");
            if (sc.numKeys === 0 && !sc.expression) { sc.setValue(AE.fix(sc, mul(sc.value, 1.06))); }
            var K = 'var s = 1;\ntry { s = thisLayer.timeRemap.velocity; } catch (err) {}\nvar k = Math.min(Math.max(0, s - 1), 3);\n';
            AE.pos(target).expression = K + 'wiggle(effect("Turbo Freq")(1), effect("Turbo Shake")(1) * k);';
            AE.tf(target, "ADBE Scale").expression = K + 'value * (1 + effect("Turbo Zoom")(1) / 100 * k / 3);';
        }
    };

    // ---- Sinematik yazılar (tanım panelden gelir: P.spec; önizleme ile aynı veri) ----
    // spec: { T: saniye, tracks: [{ k: "scale|opacity|blur|tint|sweep|tscale|topacity", e: easing, i: [[oran, değer]...], o: [[oran, değer]...], ob: (Giriş+Çıkış için çıkış) }] }
    AE.ptsKeys = function (p, t0, T, pts, map, e) {
        var i, ts = [];
        for (i = 0; i < pts.length; i++) { ts.push(t0 + pts[i][0] * T); p.setValueAtTime(ts[i], AE.fix(p, map(pts[i][1]))); }
        for (i = 0; i + 1 < ts.length; i++) { AE.easePair(p, ts[i], ts[i + 1], AE.INF[e] || AE.INF.easy); }
    };
    AE.cine = function (comp, L, id, P) {
        var S = P.spec, isText = (L instanceof TextLayer), k = comp.height / 1080;
        var w = AE.textWindow(comp, L, P, S.T), T = w.T, nm = "Moraj " + id;
        if (isText) { AE.centerAnchor(L); }
        var sc = AE.tf(L, "ADBE Scale"), op = AE.tf(L, "ADBE Opacity");
        var bs = sc.valueAtTime(w.i0, false), bo = op.valueAtTime(w.i0, false);
        var r = null;
        try { r = L.sourceRectAtTime(w.i0, false); } catch (eR) { r = null; }
        if (!r || !r.width) { r = { left: 0, top: 0, width: L.width, height: L.height }; }
        var cache = {};
        var get = function (key) {
            if (cache[key]) { return cache[key]; }
            var o = null, fx, ai;
            if (key === "scale") { o = { p: sc, m: function (v) { return mul(bs, v); } }; }
            else if (key === "opacity") { o = { p: op, m: function (v) { return bo * v; } }; }
            else if (key === "blur") {
                fx = AE.addFx(L, "ADBE Gaussian Blur 2", "Moraj Blur");
                try { AE.fxp(L, fx, "ADBE Gaussian Blur 2-0003", /repeat|tekrar/i).setValue(1); } catch (e1) { }
                o = { p: AE.fxp(L, fx, "ADBE Gaussian Blur 2-0001", /blurriness|bulanıklık/i), m: function (v) { return v * k; } };
            } else if (key === "tint") {
                fx = AE.addFx(L, "ADBE Tint", "Moraj Shadow");
                try { AE.fxp(L, fx, "ADBE Tint-0002", /white|beyaz/i).setValue([0, 0, 0, 1]); } catch (e2) { }
                o = { p: AE.fxp(L, fx, "ADBE Tint-0003", /amount|miktar/i), m: function (v) { return v; } };
            } else if (key === "sweep") {
                fx = AE.addFx(L, "CC Light Sweep", "Moraj Light Sweep");
                try { AE.fxp(L, fx, "CC Light Sweep-0002", /direction|yön/i).setValue(-22); } catch (e3) { }
                try { AE.fxp(L, fx, "CC Light Sweep-0004", /^width|genişlik/i).setValue(Math.max(20, r.height * 0.45)); } catch (e4) { }
                try { AE.fxp(L, fx, "CC Light Sweep-0005", /sweep intensity|süpürme yoğunluğu/i).setValue(85); } catch (e5) { }
                var cy = r.top + r.height / 2;
                o = { p: AE.fxp(L, fx, "CC Light Sweep-0001", /center|merkez/i), m: function (v) { return [r.left + v * r.width, cy]; } };
            } else if (key === "tscale" || key === "topacity") {
                if (!cache.anim) {
                    if (!isText) { throw new Fail("NOT_TEXT"); }
                    AE.centerGlyphs(L);
                    cache.anim = AE.newAnim(L, nm, [["ADBE Text Scale 3D", [100, 100, 100]], ["ADBE Text Opacity", 100]]);
                }
                if (key === "tscale") { o = { p: AE.aprop(L, cache.anim, "ADBE Text Scale 3D"), m: function (v) { return [v * 100, v * 100, 100]; } }; }
                else { o = { p: AE.aprop(L, cache.anim, "ADBE Text Opacity"), m: function (v) { return v * 100; } }; }
            } else if (key === "y") {
                var ps = AE.pos(L), bp = ps.valueAtTime(w.i0, false), hh = r.height * (bs[1] / 100);
                o = { p: ps, m: function (v) { return add2(bp, 0, v * hh); } };
            } else if (key === "x") {
                var px2 = AE.pos(L), bx = px2.valueAtTime(w.i0, false), hx = r.height * (bs[1] / 100);
                o = { p: px2, m: function (v) { return add2(bx, v * hx, 0); } };
            } else if (key === "rot") {
                var rz = AE.tf(L, "ADBE Rotate Z"), br = rz.valueAtTime(w.i0, false);
                o = { p: rz, m: function (v) { return br + v; } };
            } else if (key === "flash") {
                fx = AE.addFx(L, "ADBE Tint", "Moraj Flash");
                try { AE.fxp(L, fx, "ADBE Tint-0001", /black|siyah/i).setValue([1, 1, 1, 1]); } catch (e6) { }
                try { AE.fxp(L, fx, "ADBE Tint-0002", /white|beyaz/i).setValue([1, 1, 1, 1]); } catch (e7) { }
                o = { p: AE.fxp(L, fx, "ADBE Tint-0003", /amount|miktar/i), m: function (v) { return v * 100; } };
            }
            cache[key] = o;
            return o;
        };
        for (var i = 0; i < S.tracks.length; i++) {
            var tr = S.tracks[i], g = get(tr.k);
            if (!g) { continue; }
            if (P.mode !== "out") { AE.ptsKeys(g.p, w.i0, T, tr.i, g.m, tr.e); }
            if (P.mode !== "in") { AE.ptsKeys(g.p, w.o0, T, (P.mode === "both" && tr.ob) ? tr.ob : tr.o, g.m, tr.eo || tr.e); }
        }
        if (S.echo) {
            var ec = AE.addFx(L, "ADBE Echo", "Moraj Echo");
            try { AE.fxp(L, ec, "ADBE Echo-0001", /echo time|yankı zaman/i).setValue(-comp.frameDuration * 1.5); } catch (x1) { }
            try { AE.fxp(L, ec, "ADBE Echo-0002", /number|sayı/i).setValue(7); } catch (x2) { }
            try { AE.fxp(L, ec, "ADBE Echo-0003", /starting|başlangıç/i).setValue(1); } catch (x3) { }
            try { AE.fxp(L, ec, "ADBE Echo-0004", /decay|azal/i).setValue(0.62); } catch (x4) { }
            try { AE.fxp(L, ec, "ADBE Echo-0005", /operator|operatör/i).setValue(5); } catch (x5) { }
        }
        if (S.mblur) { L.motionBlur = true; comp.motionBlur = true; }
    };

    // ---- Wipe geçişleri: üstteki klip silinir, alttaki görünür ----
    AE.WIPES = ["wipe_left", "wipe_right", "clock_wipe", "blinds", "fluid_wipe", "grunge_wipe"];
    // Katmanı kesmeden öteye uzatır; kaynak yetmezse Time Remap ile ilk/son kareyi dondurur
    AE.extend = function (X, t0, t1, warns) {
        var src = null;
        try { src = X.source; } catch (e) { src = null; }
        var still = !src || !src.duration || (src.mainSource && src.mainSource.isStill);
        if (!still) {
            var srcIn = X.startTime, srcOut = X.startTime + src.duration * (X.stretch / 100);
            if (t0 < srcIn - 0.0001 || t1 > srcOut + 0.0001) {
                if (X.canSetTimeRemapEnabled && !X.timeRemapEnabled) { X.timeRemapEnabled = true; warns.push("WIPE_FREEZE"); }
            }
        }
        if (t0 < X.inPoint) { X.inPoint = t0; }
        if (t1 > X.outPoint) { X.outPoint = t1; }
    };
    AE.wipeFx = function (comp, X, id, t0, t1, reveal) {
        // reveal=false: X kayboluyor (0->100); reveal=true: X beliriyor (100->0)
        var c0 = reveal ? 100 : 0, c1 = reveal ? 0 : 100, e = [70, 70], nm, prm;
        AE.clearTrans(X, t0, t1);
        if (id === "clock_wipe") {
            nm = AE.addFx(X, "ADBE Radial Wipe", "Moraj Wipe");
            prm = AE.fxp(X, nm, "ADBE Radial Wipe-0001", /completion|tamamlan/i);
            try { AE.fxp(X, nm, "ADBE Radial Wipe-0004", /^wipe$|silme/i).setValue(reveal ? 2 : 1); } catch (e1) { }
            try { AE.fxp(X, nm, "ADBE Radial Wipe-0005", /feather|geçiş yumuşa|tüy/i).setValue(comp.width * 0.01); } catch (e2) { }
        } else if (id === "blinds") {
            nm = AE.addFx(X, "ADBE Venetian Blinds", "Moraj Wipe");
            prm = AE.fxp(X, nm, "ADBE Venetian Blinds-0001", /completion|tamamlan/i);
            try { AE.fxp(X, nm, "ADBE Venetian Blinds-0002", /direction|yön/i).setValue(20); } catch (e3) { }
            try { AE.fxp(X, nm, "ADBE Venetian Blinds-0003", /width|genişlik/i).setValue(comp.width / 10); } catch (e4) { }
            try { AE.fxp(X, nm, "ADBE Venetian Blinds-0004", /feather|tüy/i).setValue(comp.width * 0.004); } catch (e5) { }
        } else {
            var left = (id === "wipe_left");
            nm = AE.addFx(X, "ADBE Linear Wipe", "Moraj Wipe");
            prm = AE.fxp(X, nm, "ADBE Linear Wipe-0001", /completion|tamamlan/i);
            var ang = (left !== reveal) ? 270 : 90;
            if (id === "fluid_wipe" || id === "grunge_wipe") { ang = reveal ? 260 : 80; }
            try { AE.fxp(X, nm, "ADBE Linear Wipe-0002", /angle|açı/i).setValue(ang); } catch (e6) { }
            var fth = (id === "wipe_left" || id === "wipe_right") ? comp.width * 0.03 : (id === "fluid_wipe" ? comp.width * 0.01 : 0);
            try { AE.fxp(X, nm, "ADBE Linear Wipe-0003", /feather|tüy/i).setValue(fth); } catch (e7) { }
            if (id === "fluid_wipe" || id === "grunge_wipe") {
                var fl = (id === "fluid_wipe"), rn = AE.addFx(X, "ADBE Roughen Edges", "Moraj Edge");
                var B = comp.width * (fl ? 0.09 : 0.05), d = t1 - t0;
                try { AE.fxp(X, rn, "ADBE Roughen Edges-0004", /sharpness|keskin/i).setValue(fl ? 0.15 : 4); } catch (r1) { }
                try { AE.fxp(X, rn, "ADBE Roughen Edges-0005", /fractal|fraktal/i).setValue(fl ? 0.7 : 1); } catch (r2) { }
                try { AE.fxp(X, rn, "ADBE Roughen Edges-0006", /^scale|ölçek/i).setValue(fl ? 320 : 45); } catch (r3) { }
                try { AE.fxp(X, rn, "ADBE Roughen Edges-0009", /complexity|karmaşık/i).setValue(fl ? 2 : 6); } catch (r4) { }
                var bd = AE.fxp(X, rn, "ADBE Roughen Edges-0003", /border|kenarlık/i);
                bd.setValueAtTime(t0, 0); bd.setValueAtTime(t0 + d * 0.2, B); bd.setValueAtTime(t1 - d * 0.15, B); bd.setValueAtTime(t1, 0);
                try { AE.tween(AE.fxp(X, rn, "ADBE Roughen Edges-0010", /evolution|evrim/i), t0, t1, 0, fl ? 240 : 720, AE.INF.linear); } catch (r5) { }
            }
        }
        AE.tween(prm, t0, t1, c0, c1, e);
    };
    AE.wipe = function (comp, layers, id, P, warns) {
        var t = comp.time, cut = AE.findCut(comp, layers, t), d = P.dur, A = cut.A, B = cut.B;
        AE.unlocked(layers);
        if (!A && !B) {
            // Kesme yok: imleçteki katman imleçten itibaren silinir, altındaki görünür
            var L = AE.layerAt(comp, layers, t);
            if (!L || t >= L.outPoint - comp.frameDuration * 2) { throw new Fail("NO_CUT"); }
            AE.wipeFx(comp, L, id, t, Math.min(L.outPoint, t + d), false);
            warns.push("WIPE_IN_CLIP");
            return [L];
        }
        if (A && B) {
            var cutT = cut.t;
            if (A.index < B.index) {                 // A üstte: B'yi gerekirse geriye uzat, A'yı sil
                if (B.inPoint > cutT - d) { AE.extend(B, cutT - d, B.outPoint, warns); }
                AE.wipeFx(comp, A, id, cutT - d, cutT, false);
            } else {                                 // B üstte: A'yı gerekirse ileri uzat, B'yi açarak getir
                if (A.outPoint < cutT + d) { AE.extend(A, A.inPoint, cutT + d, warns); }
                AE.wipeFx(comp, B, id, cutT, cutT + d, true);
            }
            return [A, B];
        }
        warns.push("NO_PAIR");
        if (A) { AE.wipeFx(comp, A, id, A.outPoint - d, A.outPoint, false); return [A]; }
        AE.wipeFx(comp, B, id, B.inPoint, B.inPoint + d, true);
        return [B];
    };

    // ---- Uygulanan keyframe'leri görünür yap (Timeline + Effect Controls) ----
    AE.reveal = function (comp, layers) {
        try {
            var i, L;
            for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e0) { } }
            var walk = function (g, depth) {
                if (depth > 6) { return; }
                for (var j = 1; j <= g.numProperties; j++) {
                    var q = g.property(j);
                    if (!q) { continue; }
                    if (q.numKeys !== undefined && q.propertyValueType !== undefined && q.numProperties === undefined) {
                        if (q.numKeys > 0) { try { q.selected = true; } catch (e1) { } }
                    } else if (q.numProperties) { walk(q, depth + 1); }
                }
            };
            for (i = 0; i < layers.length; i++) { L = layers[i]; try { L.selected = true; walk(L, 0); } catch (e2) { } }
            var names = ["Reveal Properties with Keyframes", "Reveal Animating Properties", "Anahtar Kareli Özellikleri Göster", "Canlandırılan Özellikleri Göster"];
            for (i = 0; i < names.length; i++) {
                var id = 0;
                try { id = app.findMenuCommandId(names[i]); } catch (e3) { id = 0; }
                if (id) { try { app.executeCommand(id); } catch (e4) { } break; }
            }
        } catch (e) { }
    };

    // ==================================================================
    //  3D KONUM: kamera takibi + kamerayla birlikte hareket eden işaretler
    // ==================================================================
    AE.COL = { mint: [0.208, 0.839, 0.784], lav: [0.725, 0.663, 0.91], white: [0.957, 0.949, 1], indigo: [0.161, 0.176, 0.439] };
    AE.q = function (s) { return '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"'; };
    AE.c4 = function (c, a) { return [c[0], c[1], c[2], a === undefined ? 1 : a]; };
    AE.isCamLight = function (L) {
        try { if (L instanceof CameraLayer) { return true; } } catch (e1) { }
        try { if (L instanceof LightLayer) { return true; } } catch (e2) { }
        return false;
    };
    AE.camera = function (comp) {
        for (var i = 1; i <= comp.numLayers; i++) {
            var L = comp.layer(i);
            try { if (L instanceof CameraLayer && L.enabled) { return L; } } catch (e) { }
        }
        return null;
    };
    AE.layerName = function (comp, base) {
        var nm = base, k = 2, used = true, i;
        while (used && k < 500) {
            used = false;
            for (i = 1; i <= comp.numLayers; i++) { if (comp.layer(i).name === nm) { used = true; break; } }
            if (used) { nm = base + " " + (k++); }
        }
        return nm;
    };
    // İfadeler katmanı adıyla bulur: aynı adda başka katman varsa hedefi yeniden adlandır
    AE.uniqueTarget = function (comp, T) {
        var c = 0, i;
        for (i = 1; i <= comp.numLayers; i++) { if (comp.layer(i).name === T.name) { c++; } }
        if (c > 1) { T.name = AE.layerName(comp, T.name + " ·"); }
        return T.name;
    };
    // Hedef kameraya ne kadar uzaksa o kadar büyük ölçek: ekranda ~frac * yükseklik görünsün
    AE.depthScale = function (comp, T, t, basePx, frac) {
        var cam = AE.camera(comp);
        if (!cam || T.parent) { return 100; }
        try {
            var cp = AE.tf(cam, "ADBE Position").valueAtTime(t, false), tp = AE.tf(T, "ADBE Position").valueAtTime(t, false);
            var dx = tp[0] - cp[0], dy = tp[1] - cp[1], dz = (tp.length > 2 ? tp[2] : 0) - (cp.length > 2 ? cp[2] : 0);
            var D = Math.sqrt(dx * dx + dy * dy + dz * dz);
            var z = cam.property("ADBE Camera Options Group").property("ADBE Camera Zoom").valueAtTime(t, false);
            if (!(D > 1) || !(z > 1)) { return 100; }
            return clamp(comp.height * frac / basePx * D / z * 100, 2, 50000);
        } catch (e) { return 100; }
    };
    // Hedefin dünya konumunu izleyen kök null
    AE.anchorNull = function (comp, T, nm, sc) {
        var R = comp.layers.addNull();
        R.name = AE.layerName(comp, nm);
        R.threeDLayer = true;
        AE.tf(R, "ADBE Position").expression = "var T = thisComp.layer(" + AE.q(T.name) + ");\nT.toWorld(T.anchorPoint)";
        AE.tf(R, "ADBE Scale").setValue([sc, sc, sc]);
        try { R.label = 10; } catch (e) { }
        return R;
    };
    // Kök null'a bağla, yüzü hep kameraya dönsün
    AE.attach = function (X, R, pos) {
        X.threeDLayer = true;
        if (X.setParentWithJump) { X.setParentWithJump(R); } else { X.parent = R; }
        AE.tf(X, "ADBE Position").setValue(pos);
        AE.tf(X, "ADBE Scale").setValue([100, 100, 100]);
        try { AE.tf(X, "ADBE Orientation").setValue([0, 0, 0]); } catch (e1) { }
        try { X.autoOrient = AutoOrientType.CAMERA_OR_POINT_OF_INTEREST; } catch (e2) { }
        try { X.label = 10; } catch (e3) { }
    };
    // ---- Shape yardımcıları (her seferinde katmandan yeniden bulunur: AE referans geçersizleşmesine karşı) ----
    AE.rootV = function (S) { return S.property("ADBE Root Vectors Group"); };
    AE.grp = function (S, nm) { var g = AE.rootV(S).addProperty("ADBE Vector Group"); g.name = nm; return g.propertyIndex; };
    AE.gc = function (S, gi) { return AE.rootV(S).property(gi).property("ADBE Vectors Group"); };
    AE.gt = function (S, gi, mn) { return AE.rootV(S).property(gi).property("ADBE Vector Transform Group").property(mn); };
    AE.gadd = function (S, gi, mn) { return AE.gc(S, gi).addProperty(mn).propertyIndex; };
    AE.gi = function (S, gi, ii) { return AE.gc(S, gi).property(ii); };
    AE.sPath = function (S, gi, verts, ins, outs, closed, expr) {
        var ii = AE.gadd(S, gi, "ADBE Vector Shape - Group"), p = AE.gi(S, gi, ii).property("ADBE Vector Shape");
        if (verts) {
            var sh = new Shape();
            sh.vertices = verts;
            if (ins) { sh.inTangents = ins; }
            if (outs) { sh.outTangents = outs; }
            sh.closed = !!closed;
            p.setValue(sh);
        }
        if (expr) { p.expression = expr; }
        return ii;
    };
    AE.sEllipse = function (S, gi, size, pos) {
        var ii = AE.gadd(S, gi, "ADBE Vector Shape - Ellipse"), e = AE.gi(S, gi, ii);
        e.property("ADBE Vector Ellipse Size").setValue(size);
        if (pos) { e.property("ADBE Vector Ellipse Position").setValue(pos); }
        return ii;
    };
    AE.sRect = function (S, gi, size, pos, round) {
        var ii = AE.gadd(S, gi, "ADBE Vector Shape - Rect"), e = AE.gi(S, gi, ii);
        e.property("ADBE Vector Rect Size").setValue(size);
        if (pos) { e.property("ADBE Vector Rect Position").setValue(pos); }
        if (round) { e.property("ADBE Vector Rect Roundness").setValue(round); }
        return ii;
    };
    AE.sFill = function (S, gi, col, op) {
        var ii = AE.gadd(S, gi, "ADBE Vector Graphic - Fill"), f = AE.gi(S, gi, ii);
        f.property("ADBE Vector Fill Color").setValue(AE.c4(col));
        if (op !== undefined) { f.property("ADBE Vector Fill Opacity").setValue(op); }
        return ii;
    };
    AE.sStroke = function (S, gi, col, w, op) {
        var ii = AE.gadd(S, gi, "ADBE Vector Graphic - Stroke"), s = AE.gi(S, gi, ii);
        s.property("ADBE Vector Stroke Color").setValue(AE.c4(col));
        s.property("ADBE Vector Stroke Width").setValue(w);
        if (op !== undefined) { s.property("ADBE Vector Stroke Opacity").setValue(op); }
        try { s.property("ADBE Vector Stroke Line Cap").setValue(2); } catch (e1) { }
        try { s.property("ADBE Vector Stroke Line Join").setValue(2); } catch (e2) { }
        return ii;
    };
    AE.sTrim = function (S, gi) { return AE.gadd(S, gi, "ADBE Vector Filter - Trim"); };
    AE.trimP = function (S, gi, ii, which) { return AE.gi(S, gi, ii).property(which === "start" ? "ADBE Vector Trim Start" : "ADBE Vector Trim End"); };
    AE.newText = function (comp, str, size, col, nm) {
        var X = comp.layers.addText(str);
        X.name = AE.layerName(comp, nm);
        var p = X.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value;
        td.fontSize = size;
        try { td.applyFill = true; td.fillColor = [col[0], col[1], col[2]]; } catch (e1) { }
        try { td.applyStroke = false; } catch (e2) { }
        try { td.justification = ParagraphJustification.CENTER_JUSTIFY; } catch (e3) { }
        try { td.font = "Arial-BoldMT"; } catch (e4) { }
        try { td.tracking = 10; } catch (e5) { }
        p.setValue(td);
        return X;
    };
    AE.shadow = function (X) {
        try {
            var nm = AE.addFx(X, "ADBE Drop Shadow", "Moraj Shadow");
            try { AE.fxp(X, nm, "ADBE Drop Shadow-0002", /opacity|opaklık|saydam/i).setValue(140); } catch (e1) { }
            try { AE.fxp(X, nm, "ADBE Drop Shadow-0004", /distance|uzaklık|mesafe/i).setValue(4); } catch (e2) { }
            try { AE.fxp(X, nm, "ADBE Drop Shadow-0005", /softness|yumuşaklık/i).setValue(18); } catch (e3) { }
        } catch (e) { }
    };
    AE.glow = function (X, radius, intensity) {
        var nm = AE.addFx(X, "ADBE Glo2", "Moraj Glow");
        try { AE.fxp(X, nm, "ADBE Glo2-0002", /threshold|eşik/i).setValue(35); } catch (e1) { }
        try { AE.fxp(X, nm, "ADBE Glo2-0003", /radius|yarıçap/i).setValue(radius); } catch (e2) { }
        try { AE.fxp(X, nm, "ADBE Glo2-0004", /intensity|yoğunluk/i).setValue(intensity); } catch (e3) { }
        return nm;
    };
    // Basit anahtar dizisi: [[saniye, değer], ...] + yumuşatma
    AE.keys = function (p, pts, e) {
        var i;
        for (i = 0; i < pts.length; i++) { p.setValueAtTime(pts[i][0], AE.fix(p, pts[i][1])); }
        for (i = 0; i + 1 < pts.length; i++) { AE.easePair(p, pts[i][0], pts[i + 1][0], AE.INF[e] || AE.INF.kin); }
    };
    AE.fadeIn = function (X, t, d) { AE.keys(AE.tf(X, "ADBE Opacity"), [[t, 0], [t + d, 100]], "easy"); };
    AE.tstr = function (t) { return (Math.round(t * 10000) / 10000).toString(); };

    // ---- Renk: ad ("mint") veya hex ("#35D6C8") ----
    AE.rgb = function (v, def) {
        if (isArr(v)) { return v; }
        var s = String(v || "");
        if (AE.COL[s]) { return AE.COL[s]; }
        var m = /^#?([0-9a-fA-F]{6})$/.exec(s);
        if (m) { var n = parseInt(m[1], 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
        return def;
    };
    AE.BOX = [0.055, 0.063, 0.188];
    AE.colors = function (P) {
        return { acc: AE.rgb(P.color, AE.COL.mint), box: AE.rgb(P.box, AE.BOX), ink: AE.rgb(P.ink, AE.COL.white) };
    };
    // Karta (kameraya dönen şekil katmanı) bağlı çocuk katman: kartla birlikte döner, kendi yönü yok
    AE.child = function (X, C, pos) {
        X.threeDLayer = true;
        X.parent = C;
        try { X.autoOrient = AutoOrientType.NO_AUTO_ORIENT; } catch (e0) { }
        AE.tf(X, "ADBE Position").setValue(pos);
        AE.tf(X, "ADBE Scale").setValue([100, 100, 100]);
        try { AE.tf(X, "ADBE Orientation").setValue([0, 0, 0]); } catch (e1) { }
        try { X.label = 10; } catch (e2) { }
    };
    AE.card = function (comp, R, nm) {
        var S = comp.layers.addShape();
        S.name = AE.layerName(comp, nm);
        AE.attach(S, R, [0, 0, 0]);
        return S;
    };
    AE.just = function (X, j) {
        var p = X.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value;
        try { td.justification = j === "left" ? ParagraphJustification.LEFT_JUSTIFY : (j === "right" ? ParagraphJustification.RIGHT_JUSTIFY : ParagraphJustification.CENTER_JUSTIFY); } catch (e) { }
        p.setValue(td);
    };
    AE.rect = function (X, t) {
        try { var r = X.sourceRectAtTime(t, false); if (r && r.width >= 0) { return r; } } catch (e) { }
        return { top: -40, left: -100, width: 200, height: 50 };
    };
    // Metin(ler)in kutusu: boyut ve konum ifadeyle metinden okunur (yazı değişirse kutu da büyür/küçülür)
    AE.bbExpr = function (names) {
        var q = [];
        for (var i = 0; i < names.length; i++) { q.push(AE.q(names[i])); }
        return "var N = [" + q.join(", ") + "], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;\n" +
            "for (var i = 0; i < N.length; i++) { var L = thisComp.layer(N[i]), r = L.sourceRectAtTime(time, false), p = L.transform.position, s = L.transform.scale[0] / 100;\n" +
            "x0 = Math.min(x0, p[0] + r.left * s); y0 = Math.min(y0, p[1] + r.top * s); x1 = Math.max(x1, p[0] + (r.left + r.width) * s); y1 = Math.max(y1, p[1] + (r.top + r.height) * s); }\n";
    };
    AE.textBox = function (S, names, o, t0) {
        var bb = AE.bbExpr(names), px = o.px, py = o.py, g, ii;
        if (o.bar) {
            g = AE.grp(S, "Şerit");
            ii = AE.sRect(S, g, [10, 10]);
            if (o.bar === "left") {
                AE.gi(S, g, ii).property("ADBE Vector Rect Size").expression = bb + "[12, y1 - y0 + " + py + "]";
                AE.gi(S, g, ii).property("ADBE Vector Rect Position").expression = bb + "[x0 - " + (px / 2) + " + 6, (y0 + y1) / 2]";
            } else {
                AE.gi(S, g, ii).property("ADBE Vector Rect Size").expression = bb + "[x1 - x0 + " + px + ", 9]";
                AE.gi(S, g, ii).property("ADBE Vector Rect Position").expression = bb + "[(x0 + x1) / 2, y1 + " + (py / 2) + " - 4.5]";
            }
            AE.sFill(S, g, o.acc);
            AE.keys(AE.gt(S, g, "ADBE Vector Group Opacity"), [[t0, 0], [t0 + 0.25, 100]], "easy");
        }
        g = AE.grp(S, o.nm || "Kutu");
        ii = AE.sRect(S, g, [10, 10], null, o.round);
        AE.gi(S, g, ii).property("ADBE Vector Rect Size").expression = bb + "[x1 - x0 + " + px + ", y1 - y0 + " + py + "]";
        AE.gi(S, g, ii).property("ADBE Vector Rect Position").expression = bb + "[(x0 + x1) / 2, (y0 + y1) / 2]";
        if (o.stroke) { AE.sStroke(S, g, o.acc, o.stroke); }
        AE.sFill(S, g, o.fill, o.op === undefined ? 94 : o.op);
        // Kutu kendi merkezinden açılır
        AE.gt(S, g, "ADBE Vector Anchor").expression = bb + "[(x0 + x1) / 2, (y0 + y1) / 2]";
        AE.gt(S, g, "ADBE Vector Position").expression = bb + "[(x0 + x1) / 2, (y0 + y1) / 2]";
        AE.keys(AE.gt(S, g, "ADBE Vector Scale"), [[t0, [0, 100]], [t0 + 0.38, [100, 100]]], "kin");
        AE.keys(AE.gt(S, g, "ADBE Vector Group Opacity"), [[t0, 0], [t0 + 0.12, 100]], "easy");
        return g;
    };
    // Metin satırları: bir noktaya göre hizalanmış yığın
    //  mode "up":    yığının alt kenarı (0, Y) noktasında, ortalı
    //  mode "right": yığının sol kenarı (E, Y) noktasında, ilk satır Y'de ortalı
    //  mode "left":  sağ kenar (-E, Y)
    AE.textStack = function (comp, C, rows, mode, E, Y, t0) {
        var made = [], i, X, r, x, y, gap = 12, cur;
        var j = mode === "up" ? "center" : (mode === "right" ? "left" : "right");
        for (i = 0; i < rows.length; i++) {
            X = AE.newText(comp, rows[i].str, rows[i].size, rows[i].ink, rows[i].nm);
            AE.just(X, rows[i].just || j);
            rows[i].X = X; rows[i].r = AE.rect(X, t0);
        }
        var wmax = 0;
        for (i = 0; i < rows.length; i++) { if (rows[i].just === "left") { wmax = Math.max(wmax, rows[i].r.width); } }
        if (mode === "up") {
            cur = Y;
            for (i = rows.length - 1; i >= 0; i--) {
                r = rows[i].r;
                var cx = rows[i].just === "left" ? -wmax / 2 - r.left : -(r.left + r.width / 2);
                y = cur - rows[i].py / 2 - (r.top + r.height);
                rows[i].pos = [cx, y, -3];
                cur = y + r.top - rows[i].py / 2 - (rows[i].gap === undefined ? gap : rows[i].gap);
            }
        } else {
            cur = null;
            for (i = 0; i < rows.length; i++) {
                r = rows[i].r;
                x = mode === "right" ? E + rows[i].px / 2 - r.left : -E - rows[i].px / 2 - (r.left + r.width);
                y = (i === 0) ? Y - (r.top + r.height / 2) : cur + rows[i].py / 2 - r.top;
                rows[i].pos = [x, y, -3];
                cur = y + r.top + r.height + rows[i].py / 2 + gap;
            }
        }
        for (i = 0; i < rows.length; i++) {
            AE.child(rows[i].X, C, rows[i].pos);
            AE.fadeIn(rows[i].X, t0 + (rows[i].delay || 0), 0.3);
            made.push(rows[i].X);
        }
        return made;
    };
    AE.label = function (P, def) { return P.label || def || ""; };
    AE.halo = function (S, acc, t0, w, h) {
        // Zemindeki oval + yayılan halka
        var gp = AE.grp(S, "Zemin");
        AE.sEllipse(S, gp, [w, h]);
        AE.sFill(S, gp, acc, 30);
        AE.sStroke(S, gp, acc, 3);
        AE.keys(AE.gt(S, gp, "ADBE Vector Scale"), [[t0, [0, 0]], [t0 + 0.45, [100, 100]]], "kin");
        var gr = AE.grp(S, "Dalga");
        AE.sEllipse(S, gr, [w, h]);
        AE.sStroke(S, gr, acc, 3);
        var tt = AE.tstr(t0 + 0.4);
        AE.gt(S, gr, "ADBE Vector Scale").expression = "var t = time - " + tt + ";\nvar u = t < 0 ? 0 : (t % 1.6) / 1.6;\n[100 + u * 160, 100 + u * 160]";
        AE.gt(S, gr, "ADBE Vector Group Opacity").expression = "var t = time - " + tt + ";\nt < 0 ? 0 : (1 - (t % 1.6) / 1.6) * 90";
    };

    // ---- Konum pinleri ----
    AE.PIN_TOP = { pin: 130, pin_radar: 40, pin_flag: 176, pin_round: 210 };
    AE.locPin = function (comp, T, P, t0) {
        var c = AE.colors(P), id = P.id, top = AE.PIN_TOP[id] || 130;
        var R = AE.anchorNull(comp, T, "Moraj Pin", AE.depthScale(comp, T, t0, 300, 0.2) * P.size);
        var S = AE.card(comp, R, "Moraj Pin · Shape"), g;
        // Gruplar üstten alta sırayla eklenir (ilk grup en üstte çizilir)
        if (id === "pin_radar") {
            g = AE.grp(S, "Nokta");
            AE.sEllipse(S, g, [30, 30], [0, -16]);
            AE.sStroke(S, g, c.ink, 5);
            AE.sFill(S, g, c.acc);
            for (var k = 0; k < 3; k++) {
                var gk = AE.grp(S, "Radar " + (k + 1));
                AE.sEllipse(S, gk, [70, 24]);
                AE.sStroke(S, gk, c.acc, 3);
                var tk = AE.tstr(t0 + 0.3 + k * 0.55);
                AE.gt(S, gk, "ADBE Vector Scale").expression = "var t = time - " + tk + ";\nvar u = t < 0 ? 0 : (t % 1.65) / 1.65;\n[u * 330, u * 330]";
                AE.gt(S, gk, "ADBE Vector Group Opacity").expression = "var t = time - " + tk + ";\nt < 0 ? 0 : (1 - (t % 1.65) / 1.65) * 100";
            }
            AE.halo(S, c.acc, t0, 40, 14);
        } else if (id === "pin_flag") {
            g = AE.grp(S, "Bayrak");
            AE.sPath(S, g, [[4, -176], [96, -158], [4, -122]], [[0, 0], [10, -4], [0, 0]], [[0, 0], [-10, 4], [0, 0]], true);
            AE.sFill(S, g, c.acc);
            AE.gt(S, g, "ADBE Vector Anchor").setValue([4, -150]);
            AE.gt(S, g, "ADBE Vector Position").setValue([4, -150]);
            AE.gt(S, g, "ADBE Vector Skew").expression = "Math.sin(time * 5) * 6";
            AE.keys(AE.gt(S, g, "ADBE Vector Scale"), [[t0 + 0.35, [0, 100]], [t0 + 0.75, [100, 100]]], "kin");
            g = AE.grp(S, "Direk");
            AE.sRect(S, g, [7, 178], [0, -89], 3);
            AE.sFill(S, g, c.ink);
            AE.gt(S, g, "ADBE Vector Anchor").setValue([0, 0]);
            AE.keys(AE.gt(S, g, "ADBE Vector Scale"), [[t0, [100, 0]], [t0 + 0.4, [100, 100]]], "kin");
            AE.halo(S, c.acc, t0, 70, 22);
        } else if (id === "pin_round") {
            g = AE.grp(S, "İç");
            AE.sEllipse(S, g, [40, 40], [0, -162]);
            AE.sFill(S, g, c.box);
            g = AE.grp(S, "Baş");
            AE.sEllipse(S, g, [96, 96], [0, -162]);
            AE.sStroke(S, g, c.ink, 6);
            AE.sFill(S, g, c.acc);
            g = AE.grp(S, "Sap");
            AE.sPath(S, g, [[0, -112], [0, -8]], null, null, false);
            var tr = AE.sTrim(S, g);
            AE.sStroke(S, g, c.ink, 5);
            AE.keys(AE.trimP(S, g, tr, "end"), [[t0, 0], [t0 + 0.4, 100]], "kin");
            AE.halo(S, c.acc, t0, 70, 22);
        } else {
            g = AE.grp(S, "Nokta");
            AE.sEllipse(S, g, [34, 34], [0, -86]);
            AE.sFill(S, g, c.box);
            g = AE.grp(S, "Pin");
            AE.sPath(S, g, [[0, 0], [-42, -84], [0, -126], [42, -84]], [[12, -22], [0, 23], [-23, 0], [0, -23]], [[-12, -22], [0, -23], [23, 0], [0, 23]], true);
            AE.sFill(S, g, c.acc);
            AE.halo(S, c.acc, t0, 76, 24);
        }
        AE.shadow(S);
        // Baş kısmı düşerek gelir, zemin halkası yerinde açılır
        var nG = AE.rootV(S).numProperties;
        for (var i = 1; i <= nG; i++) {
            var gn = AE.rootV(S).property(i).name;
            if (gn === "Zemin" || gn === "Dalga" || /^Radar/.test(gn) || gn === "Direk" || gn === "Bayrak" || gn === "Sap") { continue; }
            AE.keys(AE.gt(S, i, "ADBE Vector Position"), [[t0, [0, -90]], [t0 + 0.35, [0, 0]]], "decel");
            AE.keys(AE.gt(S, i, "ADBE Vector Group Opacity"), [[t0, 0], [t0 + 0.12, 100]], "easy");
        }
        var made = [R, S];
        if (P.label) {
            var rows = [{ str: P.label, size: 58, ink: c.ink, nm: "Moraj Pin · " + P.label, px: 0, py: 0, delay: 0.35 }];
            if (P.sub) { rows.push({ str: P.sub, size: 38, ink: c.acc, nm: "Moraj Pin · " + P.sub, px: 0, py: 0, delay: 0.45, gap: 6 }); }
            made = made.concat(AE.textStack(comp, S, rows, "up", 0, -top - 26, t0));
        }
        return made;
    };

    // ---- Bilgi etiketi: yön (sol / orta / sağ) + isteğe bağlı alt bilgi kutusu ----
    AE.locCallout = function (comp, T, P, t0) {
        var c = AE.colors(P), dir = P.dir || "center", ttl = AE.label(P, "Konum"), sub = P.sub || "";
        var H = 230, E = 150, Y = -150;
        var R = AE.anchorNull(comp, T, "Moraj Etiket", AE.depthScale(comp, T, t0, 420, 0.3) * P.size);
        var S = AE.card(comp, R, "Moraj Etiket · Shape");
        var made = [R, S];
        // Metinler önce oluşturulur (kutu ifadeleri adlarına bakar)
        var rows = [{ str: ttl, size: 52, ink: c.ink, nm: "Moraj Etiket · " + ttl, px: 56, py: 34, delay: 0.75 }];
        if (sub) { rows.push({ str: sub, size: 38, ink: c.ink, nm: "Moraj Etiket · " + sub, px: 44, py: 24, delay: 1.0 }); }
        var mode = dir === "center" ? "up" : (dir === "left" ? "left" : "right");
        made = made.concat(AE.textStack(comp, S, rows, mode, E, dir === "center" ? -H : Y, t0));
        // Kutular (üstte çizilsin diye önce), sonra çizgi ve nokta
        if (sub) { AE.textBox(S, [rows[1].X.name], { px: 44, py: 24, round: 12, fill: c.acc, op: 100, acc: c.acc, nm: "Alt Kutu" }, t0 + 0.9); }
        AE.textBox(S, [rows[0].X.name], { px: 56, py: 34, round: 16, fill: c.box, acc: c.acc, stroke: 3, nm: "Kutu" }, t0 + 0.55);
        var gs = AE.grp(S, "Çizgi");
        var pts = dir === "center" ? [[0, -16], [0, -H]] : (dir === "left" ? [[-10, -12], [-E + 60, Y], [-E, Y]] : [[10, -12], [E - 60, Y], [E, Y]]);
        AE.sPath(S, gs, pts, null, null, false);
        var tr = AE.sTrim(S, gs);
        AE.sStroke(S, gs, c.acc, 4);
        AE.keys(AE.trimP(S, gs, tr, "end"), [[t0 + 0.15, 0], [t0 + 0.6, 100]], "kin");
        var gd = AE.grp(S, "Nokta");
        AE.sEllipse(S, gd, [26, 26]);
        AE.sFill(S, gd, c.acc);
        AE.keys(AE.gt(S, gd, "ADBE Vector Scale"), [[t0, [0, 0]], [t0 + 0.25, [130, 130]], [t0 + 0.4, [100, 100]]], "kin");
        var gr = AE.grp(S, "Halka");
        AE.sEllipse(S, gr, [50, 50]);
        AE.sStroke(S, gr, c.acc, 4, 70);
        AE.keys(AE.gt(S, gr, "ADBE Vector Scale"), [[t0 + 0.1, [0, 0]], [t0 + 0.5, [100, 100]]], "decel");
        return made;
    };

    // ---- 3D yazılar: nokta + sap + yazı / kutulu / hap / başlık kartı ----
    AE.locText = function (comp, T, P, t0) {
        var c = AE.colors(P), id = P.id, ttl = AE.label(P, "Konum"), sub = P.sub || "", stem = 120;
        var R = AE.anchorNull(comp, T, "Moraj 3D Yazı", AE.depthScale(comp, T, t0, 300, 0.24) * P.size);
        var S = AE.card(comp, R, "Moraj 3D · " + ttl), made = [R, S], rows, g, tr;
        var base = -stem - 18;
        if (id === "label3d") {
            rows = [{ str: ttl, size: 96, ink: c.ink, nm: "Moraj 3D · Yazı " + ttl, px: 0, py: 0, delay: 0.3 }];
            if (sub) { rows.push({ str: sub, size: 44, ink: c.acc, nm: "Moraj 3D · Alt " + sub, px: 0, py: 0, delay: 0.45, gap: 8 }); }
            made = made.concat(AE.textStack(comp, S, rows, "up", 0, base, t0));
            for (var i = 0; i < rows.length; i++) { AE.shadow(rows[i].X); }
        } else if (id === "box3d" || id === "pill3d") {
            var pill = id === "pill3d";
            rows = [{ str: ttl, size: pill ? 56 : 64, ink: c.ink, nm: "Moraj 3D · Yazı " + ttl, px: pill ? 70 : 60, py: pill ? 30 : 36, delay: 0.5 }];
            if (sub) { rows.push({ str: sub, size: 40, ink: c.box, nm: "Moraj 3D · Alt " + sub, px: 40, py: 22, delay: 0.7, gap: 10 }); }
            made = made.concat(AE.textStack(comp, S, rows, "up", 0, base, t0));
            if (sub) { AE.textBox(S, [rows[1].X.name], { px: 40, py: 22, round: pill ? 200 : 8, fill: c.acc, op: 100, acc: c.acc, nm: "Alt Kutu" }, t0 + 0.6); }
            AE.textBox(S, [rows[0].X.name], { px: rows[0].px, py: rows[0].py, round: pill ? 400 : 10, fill: c.box, acc: c.acc, bar: pill ? null : "bottom", stroke: pill ? 3 : 0, nm: "Kutu" }, t0 + 0.3);
        } else if (id === "title3d") {
            rows = [{ str: ttl, size: 64, ink: c.ink, nm: "Moraj 3D · Başlık " + ttl, px: 70, py: 0, delay: 0.5, just: "left", gap: 8 }];
            if (sub) { rows.push({ str: sub, size: 38, ink: c.acc, nm: "Moraj 3D · Alt " + sub, px: 70, py: 0, delay: 0.65, just: "left" }); }
            made = made.concat(AE.textStack(comp, S, rows, "up", 0, base - 22, t0));
            AE.textBox(S, sub ? [rows[0].X.name, rows[1].X.name] : [rows[0].X.name], { px: 70, py: 44, round: 8, fill: c.box, acc: c.acc, bar: "left", nm: "Kart" }, t0 + 0.3);
        }
        g = AE.grp(S, "Sap");
        AE.sPath(S, g, [[0, -12], [0, -stem]], null, null, false);
        tr = AE.sTrim(S, g);
        AE.sStroke(S, g, c.ink, 3.5);
        AE.keys(AE.trimP(S, g, tr, "end"), [[t0 + 0.05, 0], [t0 + 0.4, 100]], "kin");
        g = AE.grp(S, "Nokta");
        AE.sEllipse(S, g, [20, 20]);
        AE.sFill(S, g, c.acc);
        AE.keys(AE.gt(S, g, "ADBE Vector Scale"), [[t0, [0, 0]], [t0 + 0.25, [130, 130]], [t0 + 0.4, [100, 100]]], "kin");
        return made;
    };

    // ---- Çizgiler ve alanlar ----
    AE.ptsExpr = function (names) {
        var q = [];
        for (var i = 0; i < names.length; i++) { q.push(AE.q(names[i])); }
        return "var N = [" + q.join(", ") + "];\nvar P = [];\nfor (var i = 0; i < N.length; i++) { var L = thisComp.layer(N[i]); P.push(fromComp(L.toComp(L.anchorPoint))); }\n";
    };
    AE.SORT = "var cx = 0, cy = 0;\nfor (var j = 0; j < P.length; j++) { cx += P[j][0] / P.length; cy += P[j][1] / P.length; }\n" +
        "P.sort(function (a, b) { return Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx); });\n";
    AE.pathExpr = function (names, closed, grow) {
        var s = AE.ptsExpr(names);
        if (closed) { s += AE.SORT; }
        if (grow) { s += "var k = effect(" + AE.q(grow) + ")(1) / 100;\nfor (var m = 0; m < P.length; m++) { P[m] = [cx + (P[m][0] - cx) * k, cy + (P[m][1] - cy) * k]; }\n"; }
        return s + "createPath(P, [], [], " + (closed ? "true" : "false") + ")";
    };
    // Noktaları saran çember (k = büyüme 0..1)
    AE.circleExpr = function (names, grow) {
        var s = AE.ptsExpr(names) + AE.SORT + "var rr = 0;\nfor (var j2 = 0; j2 < P.length; j2++) { rr = Math.max(rr, length(P[j2], [cx, cy])); }\nrr = Math.max(rr * 1.18, 30);\n";
        if (grow) { s += "rr *= effect(" + AE.q(grow) + ")(1) / 100;\n"; }
        return s + "var kk = rr * 0.5523;\ncreatePath([[cx, cy - rr], [cx + rr, cy], [cx, cy + rr], [cx - rr, cy]], [[-kk, 0], [0, -kk], [kk, 0], [0, kk]], [[kk, 0], [0, kk], [-kk, 0], [0, -kk]], true)";
    };
    AE.arrowExpr = function (names, sz) {
        return AE.ptsExpr(names) + "var a = P[P.length - 2], b = P[P.length - 1], d = normalize(sub(b, a)), n = [-d[1], d[0]], s = " + sz + ";\n" +
            "var q = sub(b, mul(d, s));\ncreatePath([add(q, mul(n, s * 0.6)), b, sub(q, mul(n, s * 0.6))], [], [], false)";
    };
    AE.LINE_NAMES = { plot: "Moraj Arsa Sınırı", fill: "Moraj Alan Dolgu", circle: "Moraj Çember Alan", dashed: "Moraj Kesikli Sınır",
        road_glow: "Moraj Yol Vurgusu", road_nav: "Moraj Navigasyon", road_highway: "Moraj Otoyol", road_traffic: "Moraj Akan Trafik",
        saber: "Moraj Neon Yol", flow: "Moraj Işık Akışı" };
    AE.ROADS = ["road_glow", "road_nav", "road_highway", "road_traffic", "saber", "flow"];
    // Yol: noktalardan geçen yumuşak eğri (Catmull-Rom)
    AE.smoothExpr = function (names) {
        return AE.ptsExpr(names) + "var n = P.length, I = [], O = [];\nfor (var i = 0; i < n; i++) { var a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], g = mul(sub(b, a), 1 / 6); I.push(mul(g, -1)); O.push(g); }\ncreatePath(P, I, O, false)";
    };
    // Noktaları yol sırasına diz: en uzak iki noktadan birinden başla, hep en yakına git
    AE.chain = function (targets, t) {
        var n = targets.length, P = [], i, j;
        if (n < 3) { return targets; }
        for (i = 0; i < n; i++) {
            var v = [0, 0, 0];
            try { v = AE.tf(targets[i], "ADBE Position").valueAtTime(t, false); } catch (e) { }
            P.push([v[0], v[1], v.length > 2 ? v[2] : 0]);
        }
        var d = function (a, b) { var x = P[a][0] - P[b][0], y = P[a][1] - P[b][1], z = P[a][2] - P[b][2]; return x * x + y * y + z * z; };
        var s = 0, best = -1;
        for (i = 0; i < n; i++) { for (j = i + 1; j < n; j++) { if (d(i, j) > best) { best = d(i, j); s = i; } } }
        var used = {}, out = [targets[s]], cur = s;
        used[s] = true;
        for (var k = 1; k < n; k++) {
            var nx = -1, nd = 1e30;
            for (i = 0; i < n; i++) { if (!used[i] && d(cur, i) < nd) { nd = d(cur, i); nx = i; } }
            used[nx] = true; out.push(targets[nx]); cur = nx;
        }
        return out;
    };
    // Yol adı: rotanın ortasında, kutulu etiket (ekranda sabit boy)
    AE.roadLabel = function (comp, nA, nB, P, c, w, t0) {
        var str = String(P.label || "").replace(/^\s+|\s+$/g, "") || "Yol";
        var X = AE.newText(comp, str, 30 * w, c.ink, "Moraj Yol Adı");
        AE.tf(X, "ADBE Position").expression = "var A = thisComp.layer(" + AE.q(nA) + "), B = thisComp.layer(" + AE.q(nB) + ");\n" +
            "var p = mul(add(A.toComp(A.anchorPoint), B.toComp(B.anchorPoint)), 0.5);\nadd(p, [0, " + (-36 * w) + "])";
        AE.fadeIn(X, t0 + 0.75, 0.3);
        try { X.label = 10; } catch (e0) { }
        var B2 = comp.layers.addShape();
        B2.name = AE.layerName(comp, "Moraj Yol Adı Kutusu");
        AE.tf(B2, "ADBE Position").setValue([0, 0]);
        AE.tf(B2, "ADBE Anchor Point").setValue([0, 0]);
        AE.textBox(B2, [X.name], { px: 30 * w, py: 16 * w, round: 200, fill: c.box, acc: c.acc, stroke: 2.5 * w, op: 92, nm: "Kutu" }, t0 + 0.55);
        try { B2.label = 10; } catch (e1) { }
        B2.moveAfter(X);
        return [B2, X];
    };
    AE.AREA = ["plot", "fill", "circle", "dashed"];
    AE.dashes = function (S, gi, si, dash, gap, speed, t0) {
        var D = function () { return AE.gi(S, gi, si).property("ADBE Vector Stroke Dashes"); };
        if (!D()) { return; }
        try {
            D().addProperty("ADBE Vector Stroke Dash 1").setValue(dash);
            D().addProperty("ADBE Vector Stroke Gap 1").setValue(gap);
            var off = D().addProperty("ADBE Vector Stroke Offset");
            if (speed) { off.expression = "var t = time - " + AE.tstr(t0) + ";\nt < 0 ? 0 : -t * " + speed; }
        } catch (e) { }
    };
    // Tek null: null'ın düzlemine yatan alan (takipçinin "Create Null" yüzeyi)
    AE.locPlane = function (comp, T, id, P, t0) {
        var c = AE.colors(P), S = comp.layers.addShape(), sz = AE.depthScale(comp, T, t0, 100, 0.42) * (P.size || 1);
        S.name = AE.layerName(comp, AE.LINE_NAMES[id]);
        S.threeDLayer = true;
        if (S.setParentWithJump) { S.setParentWithJump(T); } else { S.parent = T; }
        AE.tf(S, "ADBE Position").setValue([0, 0, 0]);
        AE.tf(S, "ADBE Scale").setValue([100, 100, 100]);
        try { AE.tf(S, "ADBE Orientation").setValue([0, 0, 0]); AE.tf(S, "ADBE Rotate X").setValue(0); AE.tf(S, "ADBE Rotate Y").setValue(0); AE.tf(S, "ADBE Rotate Z").setValue(0); } catch (e0) { }
        try { S.label = 10; } catch (e1) { }
        var w = sz / 90, round = id === "circle";
        var add = function (g) { return round ? AE.sEllipse(S, g, [sz, sz]) : AE.sRect(S, g, [sz, sz * 0.72], null, sz * 0.02); };
        var g = AE.grp(S, "Çizgi"), si, tr;
        add(g);
        tr = AE.sTrim(S, g);
        si = AE.sStroke(S, g, c.acc, 5 * w);
        if (id === "dashed") { AE.dashes(S, g, si, 6 * w, 4 * w, 40 * w, t0); }
        AE.keys(AE.trimP(S, g, tr, "end"), [[t0, 0], [t0 + 1.3, 100]], "kin");
        var gf = AE.grp(S, "Dolgu");
        add(gf);
        var fi = AE.sFill(S, gf, c.acc, id === "fill" || id === "circle" ? 45 : 25);
        if (id === "fill" || id === "circle") {
            AE.keys(AE.gt(S, gf, "ADBE Vector Scale"), [[t0 + 0.6, [0, 0]], [t0 + 1.5, [100, 100]]], "kin");
        } else {
            AE.keys(AE.gi(S, gf, fi).property("ADBE Vector Fill Opacity"), [[t0 + 0.9, 0], [t0 + 1.6, 25]], "easy");
        }
        AE.glow(S, 20, 0.7);
        return [S];
    };
    AE.locLine = function (comp, targets, id, P, t0) {
        if (targets.length === 1 && inArr(AE.AREA, id)) { return AE.locPlane(comp, targets[0], id, P, t0); }
        if (id === "ground_text") { return AE.groundText(comp, targets, P, t0); }
        var need = (id === "plot" || id === "fill" || id === "dashed") ? 3 : 2;
        if (targets.length < need) { throw new Fail("NEED_POINTS", String(need)); }
        var c = AE.colors(P), col = c.acc, names = [], i;
        for (i = 0; i < targets.length; i++) { names.push(AE.uniqueTarget(comp, targets[i])); }
        var closed = inArr(AE.AREA, id), expr = AE.pathExpr(names, closed);
        var S = comp.layers.addShape();
        S.name = AE.layerName(comp, AE.LINE_NAMES[id]);
        var w = Math.max(2, comp.height / 1080) * (P.size || 1), g, tr, si, gf, fi;
        var corners = function () {
            var gk = AE.grp(S, "Köşeler");
            for (var k = 0; k < names.length; k++) {
                var ei = AE.sEllipse(S, gk, [16 * w, 16 * w]);
                AE.gi(S, gk, ei).property("ADBE Vector Ellipse Position").expression = "var L = thisComp.layer(" + AE.q(names[k]) + ");\nfromComp(L.toComp(L.anchorPoint))";
            }
            AE.sFill(S, gk, AE.COL.white);
            AE.sStroke(S, gk, col, 2 * w);
            AE.keys(AE.gt(S, gk, "ADBE Vector Group Opacity"), [[t0, 0], [t0 + 0.3, 100]], "easy");
        };
        if (id === "plot" || id === "dashed") {
            corners();
            g = AE.grp(S, "Çizgi");
            AE.sPath(S, g, null, null, null, true, expr);
            tr = AE.sTrim(S, g);
            si = AE.sStroke(S, g, col, 5 * w);
            if (id === "dashed") { AE.dashes(S, g, si, 16 * w, 12 * w, 60 * w, t0); }
            AE.keys(AE.trimP(S, g, tr, "end"), [[t0, 0], [t0 + 1.4, 100]], "kin");
            gf = AE.grp(S, "Dolgu");
            AE.sPath(S, gf, null, null, null, true, expr);
            fi = AE.sFill(S, gf, col, 0);
            AE.keys(AE.gi(S, gf, fi).property("ADBE Vector Fill Opacity"), [[t0 + 1.0, 0], [t0 + 1.7, id === "dashed" ? 18 : 28]], "easy");
            AE.glow(S, 22, 0.8);
        } else if (id === "fill" || id === "circle") {
            var gs = AE.slider(S, "Moraj Büyüme", 0);
            AE.keys(gs, [[t0 + 0.7, 0], [t0 + 1.7, 100]], "kin");
            if (id === "fill") { corners(); }
            g = AE.grp(S, "Çizgi");
            AE.sPath(S, g, null, null, null, true, id === "circle" ? AE.circleExpr(names) : expr);
            tr = AE.sTrim(S, g);
            AE.sStroke(S, g, col, 5 * w);
            AE.keys(AE.trimP(S, g, tr, "end"), [[t0, 0], [t0 + 1.2, 100]], "kin");
            gf = AE.grp(S, "Dolgu");
            AE.sPath(S, gf, null, null, null, true, id === "circle" ? AE.circleExpr(names, "Moraj Büyüme") : AE.pathExpr(names, true, "Moraj Büyüme"));
            AE.sFill(S, gf, col, 45);
            AE.glow(S, 22, 0.8);
        } else {
            throw new Fail("UNKNOWN", id);
        }
        return [S];
    };

    AE.LOC_POINT = { pin: AE.locPin, pin_radar: AE.locPin, pin_flag: AE.locPin, pin_round: AE.locPin, callout: AE.locCallout,
        label3d: AE.locText, box3d: AE.locText, pill3d: AE.locText, title3d: AE.locText, stand_text: function (c, T, P, t) { return AE.standText(c, T, P, t); } };
    AE.loc = function (comp, list, P, warns) {
        var t0 = comp.time, targets = [], flat = 0, i;
        P.id = ({ route: "road_glow", arrow: "road_nav" })[P.id] || P.id;
        var isLine = inArr(AE.ROADS, P.id) || P.id === "road_text";
        for (i = 0; i < list.length; i++) {
            var L = list[i];
            if (AE.isCamLight(L)) { continue; }
            if (!L.threeDLayer) { flat++; continue; }
            targets.push(L);
        }
        if (!targets.length) {
            if (AE.LOC_POINT[P.id]) { targets = [AE.autoNull(comp, t0, warns)]; }
            else if (!isLine) { throw new Fail("NEED_3D_TARGET"); }
        } else if (flat && !isLine) { warns.push("SKIPPED_2D"); }
        if (!AE.camera(comp) && !isLine) { warns.push("NO_CAMERA"); }
        var made = [];
        if (AE.LOC_POINT[P.id]) {
            for (i = 0; i < targets.length; i++) {
                AE.uniqueTarget(comp, targets[i]);
                made = made.concat(AE.LOC_POINT[P.id](comp, targets[i], P, t0));
            }
        } else if (P.id === "road_text") {
            var G = AE.lineGeom(comp, list, targets, t0, warns);
            made = AE.pathText(comp, G, P, AE.colors(P), t0, P.dir || "fill", Math.round(comp.height * 0.05) * (P.size || 1));
        } else if (isLine) {
            made = AE.lineFx(comp, list, targets, P.id, P, t0, warns);
        } else {
            if (targets.length === 1 && inArr(AE.AREA, P.id)) { warns.push("PLANE_AREA"); }
            made = AE.locLine(comp, targets, P.id, P, t0);
        }
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e0) { } }
        for (i = 0; i < made.length; i++) { try { made[i].selected = true; } catch (e1) { } }
        return made.length;
    };

    // ---- Tek tıkla kamera takibi: After Effects'in 3D Camera Tracker'ını başlatır ----
    AE.track = function (comp, list, warns) {
        var L = null, i;
        for (i = 0; i < list.length; i++) {
            var X = list[i];
            try { if (X instanceof AVLayer && X.hasVideo && X.source && !X.nullLayer && !X.adjustmentLayer) { L = X; break; } } catch (e) { }
        }
        if (!L) { throw new Fail("NEED_FOOTAGE"); }
        if (L.threeDLayer) { throw new Fail("TRACK_2D"); }
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e0) { } }
        L.selected = true;
        var names = ["Track Camera", "Kamerayı İzle", "Kamera İzle", "Kamerayı Takip Et", "Kamera Takibi"];
        for (i = 0; i < names.length; i++) {
            var id = 0;
            try { id = app.findMenuCommandId(names[i]); } catch (e1) { id = 0; }
            if (id) { app.executeCommand(id); warns.push("TRACK_STARTED"); return 1; }
        }
        var mns = ["ADBE 3D Tracker", "ADBE Camera Tracker"];
        for (i = 0; i < mns.length; i++) {
            try { AE.fx(L).addProperty(mns[i]); warns.push("TRACK_STARTED"); return 1; } catch (e2) { }
        }
        throw new Fail("TRACK_FAIL");
    };

    // ---- Ses efekti: imleçte yeni ses katmanı ----
    AE.findItem = function (f) {
        for (var i = 1; i <= app.project.numItems; i++) {
            var it = app.project.item(i);
            try { if (it instanceof FootageItem && it.file && it.file.fsName === f.fsName) { return it; } } catch (e) { }
        }
        return null;
    };
    AE.sfxFolder = function () {
        for (var i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); if (it instanceof FolderItem && it.name === "Moraj SFX") { return it; } }
        return app.project.items.addFolder("Moraj SFX");
    };
    AE.sfx = function (comp, P, warns, at, keepSel) {
        var f = new File(P.file);
        if (!f.exists) { throw new Fail("SFX_MISSING", P.file); }
        var it = AE.findItem(f);
        if (!it) {
            it = app.project.importFile(new ImportOptions(f));
            try { it.parentFolder = AE.sfxFolder(); } catch (e1) { }
        }
        var L = comp.layers.add(it);
        L.startTime = (at === undefined) ? comp.time : at;
        L.name = AE.layerName(comp, "SFX · " + (P.name || it.name));
        try { L.label = 11; } catch (e2) { }
        if (keepSel) { L.selected = false; return 1; }
        for (var i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e3) { } }
        L.selected = true;
        return 1;
    };
    // ==================================================================
    //  ARKA PLAN ve STİL kütüphaneleri (yalnızca After Effects)
    //  Renkler katmandaki "Renk 1/2/3" Color Control efektlerinden okunur:
    //  After Effects içinde de istediğin zaman değiştirebilirsin.
    // ==================================================================
    AE.BGC = function (P) { return [AE.rgb(P.c1, [0.482, 0.361, 1]), AE.rgb(P.c2, AE.COL.mint), AE.rgb(P.c3, AE.BOX)]; };
    AE.colorCtl = function (L, nm, col) {
        var e = AE.addFx(L, "ADBE Color Control", nm);
        try { AE.fxp(L, e, "ADBE Color Control-0001", /colou?r|renk/i).setValue(AE.c4(col)); } catch (x) { }
        return e;
    };
    AE.xFill = function (S, g, expr, op) {
        var ii = AE.sFill(S, g, [1, 1, 1], op);
        if (expr) { AE.gi(S, g, ii).property("ADBE Vector Fill Color").expression = expr; }
        return ii;
    };
    AE.xStroke = function (S, g, expr, w, op) {
        var ii = AE.sStroke(S, g, [1, 1, 1], w, op);
        if (expr) { AE.gi(S, g, ii).property("ADBE Vector Stroke Color").expression = expr; }
        return ii;
    };
    AE.repeater = function (S, g, copies, pos, rot, offset) {
        var ii = AE.gadd(S, g, "ADBE Vector Filter - Repeater"), r = AE.gi(S, g, ii);
        r.property("ADBE Vector Repeater Copies").setValue(copies);
        if (offset) { try { r.property("ADBE Vector Repeater Offset").setValue(offset); } catch (e0) { } }
        var tr = r.property("ADBE Vector Repeater Transform");
        try { tr.property("ADBE Vector Repeater Position").setValue(pos || [0, 0]); } catch (e1) { }
        if (rot) { try { tr.property("ADBE Vector Repeater Rotation").setValue(rot); } catch (e2) { } }
        return ii;
    };
    AE.blur = function (L, r) {
        var nm = AE.addFx(L, "ADBE Gaussian Blur 2", "Moraj Yumuşatma");
        try { AE.fxp(L, nm, "ADBE Gaussian Blur 2-0003", /repeat|tekrar/i).setValue(1); } catch (e0) { }
        try { AE.fxp(L, nm, "ADBE Gaussian Blur 2-0001", /blurriness|bulanıklık/i).setValue(Math.min(r, 2500)); } catch (e1) { }
        return nm;
    };
    AE.blend = function (L, mode) { try { L.blendingMode = BlendingMode[mode]; } catch (e) { } };
    // Tam ekran şekil katmanı: koordinatlar = kompozisyon pikselleri
    AE.flat = function (comp, nm) {
        var S = comp.layers.addShape();
        S.name = AE.layerName(comp, nm);
        AE.tf(S, "ADBE Position").setValue([0, 0]);
        AE.tf(S, "ADBE Anchor Point").setValue([0, 0]);
        try { S.label = 13; } catch (e) { }
        return S;
    };
    AE.full = function (B, nm, k) {
        var g = AE.grp(B.S, nm);
        AE.sRect(B.S, g, [B.W * 1.3, B.H * 1.3], [B.W / 2, B.H / 2]);
        AE.xFill(B.S, g, B.c(k));
        return g;
    };
    AE.n = function (v) { return AE.tstr(v); };

    // ---- Arka planlar ----
    AE.BG = {};
    AE.BG.mood = function (B, comp, cnt, fr) {
        var S = B.S, W = B.W, H = B.H, i, g;
        cnt = cnt || 6;
        for (i = 0; i < cnt; i++) {
            g = AE.grp(S, "Işık " + (i + 1));
            AE.sEllipse(S, g, [H * (fr || 0.78), H * (fr || 0.78)]);
            AE.xFill(S, g, B.c(i % 2 ? 2 : 1), 85);
            AE.gt(S, g, "ADBE Vector Position").expression = "seedRandom(" + (i + 3) + ", true);\nvar ph = random(0, 6.28), sp = random(0.12, 0.24);\n" +
                "[" + AE.n(W / 2) + " + Math.sin(time * sp * 2 + ph) * " + AE.n(W * 0.38) + ", " + AE.n(H / 2) + " + Math.cos(time * sp * 1.6 + ph * 1.3) * " + AE.n(H * 0.32) + "]";
            AE.gt(S, g, "ADBE Vector Scale").expression = "var k = 100 + 30 * Math.sin(time * 0.35 + " + AE.n(i * 1.7) + ");\n[k, k]";
        }
        AE.full(B, "Zemin", 3);
        AE.blur(S, H * 0.16);
    };
    AE.BG.aurora = function (B) {
        var S = B.S, W = B.W, H = B.H, i, g;
        for (i = 0; i < 4; i++) {
            g = AE.grp(S, "Perde " + (i + 1));
            AE.sEllipse(S, g, [W * 1.6, H * 0.2]);
            AE.xFill(S, g, B.c(i % 2 ? 2 : 1), 80);
            AE.gt(S, g, "ADBE Vector Position").expression = "[" + AE.n(W / 2) + " + Math.sin(time * 0.2 + " + i + ") * " + AE.n(W * 0.12) + ", " +
                AE.n(H * (0.28 + 0.14 * i)) + " + Math.sin(time * 0.5 + " + AE.n(i * 1.3) + ") * " + AE.n(H * 0.08) + "]";
            AE.gt(S, g, "ADBE Vector Rotation").expression = "Math.sin(time * 0.3 + " + i + ") * 9";
        }
        AE.full(B, "Zemin", 3);
        AE.blur(S, H * 0.1);
    };
    AE.BG.rays = function (B) {
        var S = B.S, W = B.W, H = B.H, k = B.k, R = W * 1.3, a = 7.5 * Math.PI / 180, g;
        g = AE.grp(S, "Merkez");
        AE.sEllipse(S, g, [H * 0.32, H * 0.32], [W / 2, H / 2]);
        AE.xStroke(S, g, B.c(3), 14 * k);
        AE.xFill(S, g, B.c(1));
        AE.gt(S, g, "ADBE Vector Anchor").setValue([W / 2, H / 2]);
        AE.gt(S, g, "ADBE Vector Position").setValue([W / 2, H / 2]);
        AE.gt(S, g, "ADBE Vector Scale").expression = "posterizeTime(12);\nvar s = 100 + 6 * Math.sin(time * 4);\n[s, s]";
        g = AE.grp(S, "Işınlar");
        AE.sPath(S, g, [[0, 0], [R * Math.cos(-a), R * Math.sin(-a)], [R * Math.cos(a), R * Math.sin(a)]], null, null, true);
        AE.xFill(S, g, B.c(1));
        AE.repeater(S, g, 12, [0, 0], 30);
        AE.gt(S, g, "ADBE Vector Position").setValue([W / 2, H / 2]);
        AE.gt(S, g, "ADBE Vector Rotation").expression = "posterizeTime(12);\ntime * 12";
        AE.full(B, "Zemin", 2);
    };
    AE.BG.stripes = function (B) {
        var S = B.S, W = B.W, H = B.H, k = B.k, g, sp = 130 * k;
        g = AE.grp(S, "Şeritler");
        AE.sRect(S, g, [58 * k, H * 3]);
        AE.xFill(S, g, B.c(1));
        AE.repeater(S, g, 50, [sp, 0], 0, -25);
        AE.gt(S, g, "ADBE Vector Rotation").setValue(30);
        AE.gt(S, g, "ADBE Vector Position").expression = "[" + AE.n(W / 2) + " + (time * " + AE.n(70 * k) + ") % " + AE.n(sp) + ", " + AE.n(H / 2) + "]";
        AE.full(B, "Zemin", 2);
    };
    AE.scan = function (S, W, H, k, op, col) {
        var g = AE.grp(S, "Tarama Çizgileri");
        AE.sRect(S, g, [W * 1.3, 2 * k], [W / 2, 0]);
        AE.sFill(S, g, col || [0, 0, 0], op);
        AE.repeater(S, g, Math.ceil(H / (6 * k)) + 2, [0, 6 * k]);
        return g;
    };
    AE.vhsBand = function (comp, B, nm) {
        var W = B.W, H = B.H, k = B.k, T = AE.flat(comp, nm + " Bant"), g;
        g = AE.grp(T, "Yuvarlanan Bant");
        var ri = AE.sRect(T, g, [W * 1.3, H * 0.09]);
        AE.gi(T, g, ri).property("ADBE Vector Rect Position").expression = "[" + AE.n(W / 2) + ", (time * " + AE.n(110 * k) + ") % " + AE.n(H * 1.4) + " - " + AE.n(H * 0.2) + "]";
        AE.sFill(T, g, [1, 1, 1], 9);
        AE.scan(T, W, H, k, 28);
        var X = AE.newText(comp, "PLAY ▶", 52 * k, [1, 1, 1], nm + " Yazı");
        AE.just(X, "left");
        try { X.property("ADBE Text Properties").property("ADBE Text Document").expression = "\"PLAY \\u25B6\\r\" + timeToTimecode(time)"; } catch (e0) { }
        AE.tf(X, "ADBE Position").setValue([W * 0.06, H * 0.11]);
        AE.tf(X, "ADBE Opacity").expression = "Math.floor(time * 2) % 2 ? 100 : 82";
        try { X.label = 13; } catch (e1) { }
        return [T, X];
    };
    AE.BG.vhs = function (B, comp) {
        AE.BG.mood(B, comp, 3, 0.95);
        var nm = AE.addFx(B.S, "ADBE Noise", "Moraj Kumlanma");
        try { AE.fxp(B.S, nm, "ADBE Noise-0001", /amount|miktar/i).setValue(16); } catch (e) { }
        return AE.vhsBand(comp, B, B.S.name);
    };
    AE.BG.grid = function (B, comp) {
        var S = B.S, W = B.W, H = B.H, k = B.k, g, i;
        // Gökyüzü katmanı: güneş + ufuk ışığı
        g = AE.grp(S, "Güneş Kesikleri");
        for (i = 0; i < 5; i++) { AE.sRect(S, g, [H * 0.6, (4 + i * 3) * k], [W / 2, H * (0.5 + 0.035 * i)]); }
        AE.xFill(S, g, B.c(3));
        g = AE.grp(S, "Güneş");
        AE.sEllipse(S, g, [H * 0.5, H * 0.5], [W / 2, H * 0.43]);
        AE.xFill(S, g, B.c(2));
        g = AE.grp(S, "Ufuk Işığı");
        AE.sEllipse(S, g, [W * 1.5, H * 0.28], [W / 2, H * 0.52]);
        AE.xFill(S, g, B.c(1), 40);
        AE.full(B, "Zemin", 3);
        AE.glow(S, 60 * k, 0.8);
        // 3D ızgara zemini
        var G = AE.flat(comp, S.name + " Izgara");
        G.threeDLayer = true;
        AE.tf(G, "ADBE Position").setValue([W / 2, H * 0.93, 0]);
        try { AE.tf(G, "ADBE Rotate X").setValue(90); } catch (e0) { }
        var sp = 120 * k;
        g = AE.grp(G, "Yatay Çizgiler");
        AE.sRect(G, g, [W * 6, 4 * k]);
        AE.xFill(G, g, "thisComp.layer(" + AE.q(S.name) + ").effect(\"Renk 1\")(1)");
        AE.repeater(G, g, 40, [0, sp], 0, -20);
        AE.gt(G, g, "ADBE Vector Position").expression = "[0, (time * " + AE.n(160 * k) + ") % " + AE.n(sp) + "]";
        g = AE.grp(G, "Dikey Çizgiler");
        AE.sRect(G, g, [4 * k, sp * 40]);
        AE.xFill(G, g, "thisComp.layer(" + AE.q(S.name) + ").effect(\"Renk 1\")(1)");
        AE.repeater(G, g, 41, [150 * k, 0], 0, -20);
        AE.glow(G, 24 * k, 1.2);
        return [G];
    };
    AE.BG.pastel = function (B, comp) {
        var S = B.S, W = B.W, H = B.H;
        var nm = AE.addFx(S, "ADBE 4ColorGradient", "Moraj Gradyan");
        var cols = [1, 2, 3, 2];
        for (var i = 0; i < 4; i++) {
            var pp = AE.fxp(S, nm, "ADBE 4ColorGradient-000" + (i * 2 + 1), new RegExp("(point|nokta) ?" + (i + 1), "i"));
            pp.expression = "[" + AE.n(W / 2) + " + Math.sin(time * 0.3 + " + AE.n(i * 1.6) + ") * " + AE.n(W * 0.38) + ", " + AE.n(H / 2) + " + Math.cos(time * 0.25 + " + AE.n(i * 1.7) + ") * " + AE.n(H * 0.38) + "]";
            AE.fxp(S, nm, "ADBE 4ColorGradient-000" + (i * 2 + 2), new RegExp("(colou?r|renk) ?" + (i + 1), "i")).expression = B.c(cols[i]);
        }
        // 4 renkli gradyan şekil katmanında tüm kareyi boyasın diye tam ekran zemin
        AE.full(B, "Zemin", 3);
    };

    // ---- Stiller: seçili katmanların üstüne ayar katmanı (+ gerekirse doku katmanı) ----
    AE.adjust = function (comp, nm) {
        var A = comp.layers.addSolid([1, 1, 1], AE.layerName(comp, nm), comp.width, comp.height, 1, comp.duration);
        A.adjustmentLayer = true;
        try { A.label = 13; } catch (e) { }
        return A;
    };

    // Parametreyi önce adıyla (TR/EN), sonra matchName ile bul
    AE.fxq = function (L, nm, mn, re) {
        var e = AE.fx(L).property(nm), i, q;
        if (re) { for (i = 1; i <= e.numProperties; i++) { q = e.property(i); if (q && q.propertyValueType !== PropertyValueType.NO_VALUE && re.test(q.name)) { return q; } } }
        try { q = e.property(mn); } catch (x) { q = null; }
        if (q && q.propertyValueType !== PropertyValueType.NO_VALUE) { return q; }
        return null;
    };
    // Efekti ekle (yoksa null döner) ve parametreleri ayarla: [matchName, ad regex, değer, ifade]
    AE.tryFx = function (L, mn, name, sets) {
        var nm;
        try { nm = AE.addFx(L, mn, name); } catch (e) { return null; }
        for (var i = 0; sets && i < sets.length; i++) {
            try {
                var p = AE.fxq(L, nm, sets[i][0], sets[i][1]);
                if (!p) { continue; }
                if (sets[i][3]) { p.expression = sets[i][3]; } else { p.setValue(sets[i][2]); }
            } catch (x) { }
        }
        return nm;
    };
    // Patlama zamanlaması: 0.4 sn'lik dilimlerde rastgele açılır, içinde her kare değişir
    AE.burst = function (seed, chance) {
        return "posterizeTime(12);\nseedRandom(Math.floor(time * 2.5) + " + seed + ", true);\nvar on = random() < " + chance + ";\nseedRandom(Math.floor(time * 12) * 7 + " + seed + ", true);\n";
    };
    AE.LOOK_NAMES = { vhs: "VHS", glitch: "Glitch", hand: "El Çizimi", pixel: "Dijital Piksel", dream: "Rüya Işığı", film: "Vintage Film" };
    AE.look = function (comp, list, P, warns) {
        var key = String(P.id).replace(/^look_/, ""), K = P.power || 2, W = comp.width, H = comp.height, k = H / 1080;
        if (!AE.LOOK_NAMES[key]) { throw new Fail("UNKNOWN", P.id); }
        var top = null, t0 = 0, t1 = comp.duration, i;
        for (i = 0; i < list.length; i++) {
            if (!top || list[i].index < top.index) { top = list[i]; }
            if (i === 0) { t0 = list[i].inPoint; t1 = list[i].outPoint; } else { t0 = Math.min(t0, list[i].inPoint); t1 = Math.max(t1, list[i].outPoint); }
        }
        var base = "Moraj Stil · " + AE.LOOK_NAMES[key], A = AE.adjust(comp, base), over = [], O, nm;
        var noise = function (L, v) { AE.tryFx(L, "ADBE Noise", "Moraj Kumlanma", [["ADBE Noise-0001", /^(amount of noise|amount|gürültü miktarı|miktar)/i, v]]); };
        var jitter = function (amt, chance) {
            AE.tryFx(A, "ADBE Geometry2", "Moraj Titreme", [["ADBE Geometry2-0002", /^(position|konum)$/i, null,
                "posterizeTime(12);\nseedRandom(7, false);\nvar j = random() < " + chance + " ? random(-1, 1) * " + AE.n(amt) + " : 0;\n[value[0] + j, value[1]]"]]);
        };
        if (key === "vhs") {
            jitter(6 * K * k, 0.18);
            noise(A, 6 + 4 * K);
            AE.blur(A, 1.2 * K * k);
            over = AE.vhsBand(comp, { W: W, H: H, k: k }, base);
        } else if (key === "film") {
            AE.tryFx(A, "ADBE Tint", "Moraj Ton", [["ADBE Tint-0001", /black|siyah/i, [0.13, 0.08, 0.04, 1]], ["ADBE Tint-0002", /white|beyaz/i, [1, 0.94, 0.82, 1]],
                ["ADBE Tint-0003", /amount|miktar/i, 20 + 15 * K]]);
            noise(A, 4 + 2 * K);
            O = AE.flat(comp, base + " Vinyet");
            var gv = AE.grp(O, "Vinyet");
            AE.sEllipse(O, gv, [W * 1.25, H * 1.35], [W / 2, H / 2]);
            AE.sStroke(O, gv, [0, 0, 0], W * 0.5, 55 + 10 * K);
            AE.blur(O, H * 0.12);
            AE.tf(O, "ADBE Opacity").expression = "posterizeTime(12);\nseedRandom(9, false);\n92 + random(-8, 8)";
            over = [O];
        } else if (key === "glitch") {
            var ch = AE.n(0.2 + 0.1 * K);
            // 1) RGB ayrışması: kırmızı ve camgöbeği kopyalar zıt yönlere kayar (Aydınlat modu)
            var rgb = function (nm2, off, sgn) {
                var R = AE.adjust(comp, base + " " + nm2);
                AE.tryFx(R, "ADBE Shift Channels", "Moraj Kanal", off);
                AE.tryFx(R, "ADBE Geometry2", "Moraj Kayma", [["ADBE Geometry2-0002", /^(position|konum)$/i, null,
                    AE.burst(5, ch) + "var d = on ? random(8, 26) : 2.5;\n[value[0] + " + sgn + " * d * " + AE.n(k * (0.6 + 0.4 * K)) + ", value[1]]"]]);
                AE.blend(R, "LIGHTEN");
                return R;
            };
            over.push(rgb("Kırmızı", [["x", /green|yeşil/i, 11], ["x", /blue|mavi/i, 11]], -1));
            over.push(rgb("Camgöbeği", [["x", /red|kırmızı/i, 11]], 1));
            // 2) Yırtılma şeritleri: maskeli ayar katmanları yatayda kayar
            for (i = 0; i < 4; i++) {
                var Z = AE.adjust(comp, base + " Yırtık " + (i + 1));
                try {
                    var M = Z.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
                    M.property("ADBE Mask Shape").expression = AE.burst(20 + i, ch) +
                        "var y = random(0, thisComp.height), h = on && random() < 0.8 ? random(6, thisComp.height * 0.13) : 0;\n" +
                        "createPath([[-60, y], [thisComp.width + 60, y], [thisComp.width + 60, y + h], [-60, y + h]], [], [], true)";
                } catch (e1) { }
                AE.tryFx(Z, "ADBE Geometry2", "Moraj Kayma", [["ADBE Geometry2-0002", /^(position|konum)$/i, null,
                    AE.burst(20 + i, ch) + "[value[0] + (on ? random(-1, 1) * thisComp.width * " + AE.n(0.03 + 0.025 * K) + " : 0), value[1]]"]]);
                over.push(Z);
            }
            // 3) Ana katman: blok bozulması + ton sıçraması + kumlanma
            AE.tryFx(A, "ADBE Mosaic", "Moraj Blok", [["ADBE Mosaic-0001", /horizontal|yatay/i, null, AE.burst(3, ch) + "on && random() < 0.25 ? 48 : thisComp.width"],
                ["ADBE Mosaic-0002", /vertical|dikey/i, null, AE.burst(3, ch) + "on && random() < 0.25 ? 27 : thisComp.height"]]);
            AE.tryFx(A, "ADBE Color Balance (HLS)", "Moraj Ton Sıçraması", [["x", /^(hue|ton)$/i, null, AE.burst(9, ch) + "on && random() < 0.3 ? random(-120, 120) : 0"]]);
            noise(A, 3 + 2 * K);
            // 4) Dijital şerit ve tarama çizgileri (yalnızca patlama anlarında)
            O = AE.flat(comp, base + " Bozulma");
            AE.glitchBars(O, { W: W, H: H, c: function (n) { return ["", "[1, 0.2, 0.55, 1]", "[0.2, 1, 0.95, 1]", "[1, 1, 1, 1]"][n]; } }, 8, ch, true);
            AE.scan(O, W, H, k, 10);
            AE.blend(O, "ADD");
            AE.tf(O, "ADBE Opacity").setValue(55 + 10 * K);
            over.push(O);
        } else if (key === "pixel") {
            var px = Math.max(2, Math.round([0, 7, 11, 17][K] * k));
            AE.tryFx(A, "ADBE Mosaic", "Moraj Piksel", [["ADBE Mosaic-0001", /horizontal|yatay/i, Math.round(W / px)], ["ADBE Mosaic-0002", /vertical|dikey/i, Math.round(H / px)],
                ["ADBE Mosaic-0003", /sharp|keskin/i, 1]]);
            AE.tryFx(A, "ADBE Vibrance", "Moraj Canlılık", [["x", /^(vibrance|canlılık)$/i, 25], ["x", /^(saturation|doygunluk)$/i, 10]]);
            if (K === 3) { AE.tryFx(A, "ADBE Posterize Time", "Moraj Kare Hızı", [["ADBE Posterize Time-0001", /frame|kare/i, 12]]); }
            // İnce piksel ızgarası
            O = AE.flat(comp, base + " Izgara");
            var gx = AE.grp(O, "Dikey");
            AE.sRect(O, gx, [Math.max(1, px * 0.12), H * 1.2], [0, H / 2]);
            AE.sFill(O, gx, [0, 0, 0]);
            AE.repeater(O, gx, Math.ceil(W / px) + 1, [W / Math.round(W / px), 0]);
            var gy = AE.grp(O, "Yatay");
            AE.sRect(O, gy, [W * 1.2, Math.max(1, px * 0.12)], [W / 2, 0]);
            AE.sFill(O, gy, [0, 0, 0]);
            AE.repeater(O, gy, Math.ceil(H / px) + 1, [0, H / Math.round(H / px)]);
            AE.tf(O, "ADBE Opacity").setValue(10 + 4 * K);
            over = [O];
        } else if (key === "hand") {
            // Renkleri koruyan çizgi film dolgusu + titreyen (kaynayan) çizgiler
            if (!AE.tryFx(A, "ADBE Cartoon", "Moraj Çizgi Film", [["x", /detail radius|ayrıntı yarıçapı/i, 4 + 2 * K], ["x", /detail threshold|ayrıntı eşiği/i, 8],
                ["x", /shading steps|gölgelendirme adım/i, 9 - K], ["x", /shading smoothness|gölgelendirme yumuşaklığı/i, 70], ["x", /^(threshold|eşik)$/i, 1.4],
                ["x", /^(width|genişlik)$/i, 1 + 0.6 * K], ["x", /^(opacity|opaklık)$/i, 55 + 10 * K]])) {
                AE.tryFx(A, "ADBE Posterize", "Moraj Renk Azaltma", [["ADBE Posterize-0001", /level|düzey|seviye/i, 14 - 2 * K]]);
            }
            AE.tryFx(A, "ADBE Turbulent Displace", "Moraj Çizgi Titremesi", [["x", /^(amount|miktar)$/i, 2 + 1.2 * K], ["x", /^(size|boyut)$/i, 22 * k],
                ["x", /^(complexity|karmaşıklık)$/i, 1.5], ["x", /^(evolution|evrim|gelişim)$/i, null, "posterizeTime(8);\ntime * 140"]]);
            AE.tryFx(A, "ADBE Posterize Time", "Moraj Çizim Hızı", [["ADBE Posterize Time-0001", /frame|kare/i, [0, 15, 12, 10][K]]]);
            // Mürekkep konturu: kenarlar Çarp modunda, görüntü beyazlamaz
            var I2 = AE.adjust(comp, base + " Mürekkep");
            AE.tryFx(I2, "ADBE Find Edges", "Moraj Kontur", [["ADBE Find Edges-0002", /blend|karıştır/i, 0]]);
            AE.tryFx(I2, "ADBE Tint", "Moraj Gri", [["ADBE Tint-0003", /amount|miktar/i, 100]]);
            AE.tryFx(I2, "ADBE Turbulent Displace", "Moraj Çizgi Titremesi", [["x", /^(amount|miktar)$/i, 3 + K], ["x", /^(size|boyut)$/i, 18 * k],
                ["x", /^(evolution|evrim|gelişim)$/i, null, "posterizeTime(8);\ntime * 170"]]);
            AE.blend(I2, "MULTIPLY");
            AE.tf(I2, "ADBE Opacity").setValue(25 + 12 * K);
            // Kağıt dokusu (Bindirme: orta gri nötr, görüntüyü karartmaz)
            O = comp.layers.addSolid([0.5, 0.5, 0.5], AE.layerName(comp, base + " Kağıt"), W, H, 1, comp.duration);
            try { O.label = 13; } catch (e2) { }
            AE.tryFx(O, "ADBE Fractal Noise", "Moraj Doku", [["x", /^(contrast|kontrast)$/i, 160], ["x", /^(scale|ölçek)$/i, 22], ["x", /^(complexity|karmaşıklık)$/i, 4],
                ["x", /^(evolution|evrim|gelişim)$/i, null, "posterizeTime(8);\ntime * 90"]]);
            AE.blend(O, "OVERLAY");
            AE.tf(O, "ADBE Opacity").setValue(18 + 8 * K);
            over = [I2, O];
        } else if (key === "dream") {
            // Doğal parlama: yalnızca parlak bölgeler ışır + ışık huzmeleri + yumuşak hale
            nm = AE.glow(A, 70 * k, 0.25 + 0.12 * K);
            try { AE.fxq(A, nm, "ADBE Glo2-0002", /threshold|eşik/i).setValue(80 - 4 * K); } catch (e3) { }
            AE.tryFx(A, "CC Light Rays", "Moraj Işık Huzmesi", [["x", /^(intensity|yoğunluk)$/i, 18 + 10 * K], ["x", /^(radius|yarıçap)$/i, 30 + 8 * K],
                ["x", /^(warp softness|bükülme yumuşaklığı)$/i, 60],
                ["x", /^(center|merkez)$/i, null, "[thisComp.width * (0.32 + 0.06 * Math.sin(time * 0.25)), thisComp.height * (0.18 + 0.04 * Math.cos(time * 0.2))]"]]);
            var D = AE.adjust(comp, base + " Hale");
            AE.blur(D, 28 * k);
            AE.blend(D, "SCREEN");
            AE.tf(D, "ADBE Opacity").setValue(10 + 5 * K);
            O = AE.flat(comp, base + " Sıcak Işık");
            var g2 = AE.grp(O, "Sızıntı");
            AE.sEllipse(O, g2, [H * 1.1, H * 1.1]);
            AE.sFill(O, g2, [1, 0.72, 0.45]);
            AE.gt(O, g2, "ADBE Vector Position").expression = "[" + AE.n(W * 0.1) + " + Math.sin(time * 0.3) * " + AE.n(W * 0.1) + ", " + AE.n(H * 0.1) + " + Math.cos(time * 0.27) * " + AE.n(H * 0.1) + "]";
            AE.blur(O, H * 0.22);
            AE.tf(O, "ADBE Opacity").setValue(6 + 4 * K);
            AE.blend(O, "SCREEN");
            over = [D, O];
        }
        // Konum: seçili katmanların üstüne (seçim yoksa en üste), onların süresine
        if (top) { A.moveBefore(top); } else { A.moveToBeginning(); }
        var made = [A], prev = A;
        for (i = 0; i < over.length; i++) { over[i].moveBefore(prev); prev = over[i]; made.push(over[i]); }
        for (i = 0; i < made.length; i++) {
            try { made[i].inPoint = t0; made[i].outPoint = t1; } catch (e13) { }
        }
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e14) { } }
        for (i = 0; i < made.length; i++) { try { made[i].selected = true; } catch (e15) { } }
        return made.length;
    };
    // Şekil yolunu el çizimi gibi titret (Wiggle Paths = "Roughen")
    AE.roughen = function (S, g, size, detail, freq) {
        try {
            var ii = AE.gadd(S, g, "ADBE Vector Filter - Roughen"), w = AE.gi(S, g, ii);
            try { w.property("ADBE Vector Roughen Size").setValue(size); } catch (e1) { }
            try { w.property("ADBE Vector Roughen Detail").setValue(detail); } catch (e2) { }
            try { w.property("ADBE Vector Roughen Points").setValue(2); } catch (e3) { }
            try { w.property("ADBE Vector Temporal Freq").setValue(freq); } catch (e4) { }
        } catch (e) { }
    };
    AE.wiggler = function (S, g, size, rate) { AE.roughen(S, g, size, 4, rate); };
    AE.lighter = function (ref, k) { return "var c = " + ref + ";\n[c[0] + (1 - c[0]) * " + k + ", c[1] + (1 - c[1]) * " + k + ", c[2] + (1 - c[2]) * " + k + ", 1]"; };
    AE.BG.bokeh = function (B, comp) {
        var S = B.S, W = B.W, H = B.H, k = B.k, g, i;
        for (i = 0; i < 3; i++) {
            g = AE.grp(S, "Işıma " + (i + 1));
            AE.sEllipse(S, g, [H * 1.1, H * 1.1]);
            AE.xFill(S, g, B.c(i % 2 ? 2 : 1), 40);
            AE.gt(S, g, "ADBE Vector Position").expression = "[" + AE.n(W * (0.2 + 0.3 * i)) + " + Math.sin(time * 0.15 + " + i * 2 + ") * " + AE.n(W * 0.12) + ", " +
                AE.n(H * (0.35 + 0.2 * (i % 2))) + " + Math.cos(time * 0.12 + " + i + ") * " + AE.n(H * 0.12) + "]";
        }
        AE.full(B, "Zemin", 3);
        AE.blur(S, H * 0.22);
        var mk = function (nm, n, d0, d1, blur, op, sp, seed) {
            var L = AE.flat(comp, S.name + " " + nm), r = rng(seed), j;
            for (j = 0; j < n; j++) {
                var gg = AE.grp(L, "Bokeh " + (j + 1)), d = (d0 + r() * (d1 - d0)) * k, ref = B.ref(j % 3 === 2 ? 2 : 1);
                AE.sEllipse(L, gg, [d, d]);
                AE.xStroke(L, gg, AE.lighter(ref, 0.45), d * 0.05, 85);
                AE.xFill(L, gg, ref, 60);
                // Yavaşça yükselir, sağa-sola salınır; ekrandan çıkınca alttan döner (sonsuz)
                AE.gt(L, gg, "ADBE Vector Position").expression = "seedRandom(" + (seed + j) + ", true);\nvar x = random(0, " + AE.n(W) + "), v = random(0.5, 1.2) * " + AE.n(sp * k) +
                    ", o = random(0, " + AE.n(H + 2 * d) + "), ph = random(0, 6.28);\n[x + Math.sin(time * 0.35 + ph) * " + AE.n(40 * k) + ", " + AE.n(H + d) + " - ((time * v + o) % " + AE.n(H + 2 * d) + ")]";
                AE.gt(L, gg, "ADBE Vector Group Opacity").expression = "seedRandom(" + (seed + 50 + j) + ", true);\nvar b = random(" + op + ");\nb * (0.7 + 0.3 * Math.sin(time * random(0.5, 1.4) + " + j + "))";
            }
            AE.blur(L, blur * k);
            AE.blend(L, "ADD");
            return L;
        };
        var far = mk("Uzak Bokeh", 24, 24, 80, 10, "35, 70", 22, 101);
        var near = mk("Yakın Bokeh", 9, 130, 280, 5, "25, 55", 12, 301);
        AE.glow(near, 50 * k, 0.5);
        return [far, near];
    };
    // Pop noktalar: sağa doğru sonsuz kayan nokta deseni
    AE.BG.dots = function (B) {
        var S = B.S, W = B.W, H = B.H, k = B.k, sx = 64 * k, sy = 56 * k, g, j;
        var nx = Math.ceil(W / sx) + 6, ny = Math.ceil(H / (2 * sy)) + 4;
        for (j = 0; j < 2; j++) {
            g = AE.grp(S, j ? "Noktalar B" : "Noktalar A");
            AE.sEllipse(S, g, [24 * k, 24 * k], [0, 0]);
            AE.xFill(S, g, B.c(1));
            AE.repeater(S, g, nx, [sx, 0]);
            AE.repeater(S, g, ny, [0, sy * 2]);
            AE.gt(S, g, "ADBE Vector Position").expression = "[" + AE.n(-3 * sx + (j ? sx / 2 : 0)) + " + (time * " + AE.n(40 * k) + ") % " + AE.n(sx) + ", " + AE.n(-2 * sy + (j ? sy : 0)) + "]";
        }
        AE.full(B, "Zemin", 2);
    };
    AE.BG.hand = function (B) {
        var S = B.S, W = B.W, H = B.H, k = B.k, g, i, sxv = W / 160, syv = H / 90;
        var spots = [[30, 25, 16], [118, 22, 13], [60, 66, 14], [138, 68, 11]];
        // Karalama halkaları (üstte)
        for (i = 0; i < spots.length; i++) {
            g = AE.grp(S, "Karalama " + (i + 1));
            AE.sEllipse(S, g, [spots[i][2] * 2 * sxv, spots[i][2] * 1.6 * sxv], [(spots[i][0] + 6) * sxv, (spots[i][1] - 2) * syv]);
            AE.xStroke(S, g, B.c(1), 9 * k);
            AE.roughen(S, g, 9 * k, 3, 3);
            AE.gt(S, g, "ADBE Vector Anchor").setValue([(spots[i][0] + 6) * sxv, (spots[i][1] - 2) * syv]);
            AE.gt(S, g, "ADBE Vector Position").setValue([(spots[i][0] + 6) * sxv, (spots[i][1] - 2) * syv]);
            AE.gt(S, g, "ADBE Vector Rotation").expression = "Math.sin(time * 0.6 + " + i + ") * 12";
        }
        // Zikzak çizgi: sağa doğru sonsuz akar
        g = AE.grp(S, "Zikzak");
        var pts = [], n = 18, per = W / 7;
        for (i = 0; i <= n; i++) { pts.push([-per * 2 + i * per / 2, H * 0.5 + (i % 2 ? -1 : 1) * H * 0.075]); }
        AE.sPath(S, g, pts, null, null, false);
        AE.xStroke(S, g, B.c(2), 12 * k);
        AE.roughen(S, g, 6 * k, 3, 3);
        AE.gt(S, g, "ADBE Vector Position").expression = "[(time * " + AE.n(60 * k) + ") % " + AE.n(per) + ", 0]";
        // Lekeler (altta)
        for (i = 0; i < spots.length; i++) {
            g = AE.grp(S, "Leke " + (i + 1));
            var d = (spots[i][2] + 5) * 2 * sxv;
            AE.sEllipse(S, g, [d, d], [spots[i][0] * sxv, spots[i][1] * syv]);
            AE.xFill(S, g, B.c(2), 70);
            AE.roughen(S, g, 16 * k, 2, 2);
            AE.gt(S, g, "ADBE Vector Anchor").setValue([spots[i][0] * sxv, spots[i][1] * syv]);
            AE.gt(S, g, "ADBE Vector Position").setValue([spots[i][0] * sxv, spots[i][1] * syv]);
            AE.gt(S, g, "ADBE Vector Scale").expression = "var s = 100 + 6 * Math.sin(time * 0.8 + " + i * 1.7 + ");\n[s, s]";
        }
        AE.full(B, "Kağıt", 3);
        AE.tryFx(S, "ADBE Noise", "Moraj Kağıt Dokusu", [["ADBE Noise-0001", /^(amount of noise|amount|gürültü miktarı|miktar)/i, 5]]);
        AE.tryFx(S, "ADBE Posterize Time", "Moraj Çizim Hızı", [["ADBE Posterize Time-0001", /frame|kare/i, 8]]);
    };
    AE.glitchBars = function (S, B, n, chance, gate) {
        var W = B.W, H = B.H, i, g, z;
        for (i = 0; i < n; i++) {
            var pre = gate ? AE.burst(i * 3 + 1, chance) : "posterizeTime(8);\nvar on = true;\nseedRandom(Math.floor(time * 8) * 7 + " + (i + 1) + ", true);\n";
            // RGB ayrışmalı şerit: iki renkli kopya zıt yönlere kayar
            for (z = 0; z < 2; z++) {
                g = AE.grp(S, "Bozulma " + (i + 1) + (z ? "b" : "a"));
                var ri = AE.sRect(S, g, [100, 10]);
                AE.gi(S, g, ri).property("ADBE Vector Rect Size").expression = pre + "[random(" + AE.n(W * 0.1) + ", " + AE.n(W * 0.9) + "), random(4, " + AE.n(H * 0.08) + ")]";
                AE.gi(S, g, ri).property("ADBE Vector Rect Position").expression = pre + "var p = [random(0, " + AE.n(W) + "), random(0, " + AE.n(H) + ")];\n[p[0] + " + (z ? 1 : -1) + " * random(4, 14), p[1]]";
                AE.xFill(S, g, B.c(z ? 2 : 1));
                AE.gt(S, g, "ADBE Vector Group Opacity").expression = pre + "on && random() < 0.75 ? 100 : 0";
            }
        }
    };
    AE.BG.glitch = function (B, comp) {
        // Taban: yumuşak renk lekeleri + bozulma anlarında sarsılan görüntü
        AE.BG.mood(B, comp, 4, 0.9);
        AE.tryFx(B.S, "ADBE Geometry2", "Moraj Sarsıntı", [["ADBE Geometry2-0002", /^(position|konum)$/i, null, AE.burst(7, 0.45) + "[value[0] + (on ? random(-40, 40) : 0), value[1]]"]]);
        var O = AE.flat(comp, B.S.name + " Bozulma");
        AE.glitchBars(O, { W: B.W, H: B.H, c: B.ref }, 9, 0.45, true);
        AE.scan(O, B.W, B.H, B.k, 26);
        AE.blend(O, "ADD");
        return [O];
    };
    AE.BG_NAMES = { mood: "Mood Işık", aurora: "Aurora", bokeh: "Bokeh", rays: "Çizgi Film Işınları", stripes: "Çizgili", dots: "Pop Noktalar",
        glitch: "Glitch", vhs: "VHS", grid: "Retro Izgara", hand: "El Çizimi", pastel: "Pastel Gradyan" };
    AE.bg = function (comp, P, warns) {
        var key = String(P.id).replace(/^bg_/, "");
        if (!AE.BG[key]) { throw new Fail("UNKNOWN", P.id); }
        var C = AE.BGC(P), S = AE.flat(comp, "Moraj BG · " + (AE.BG_NAMES[key] || key));
        AE.colorCtl(S, "Renk 1", C[0]); AE.colorCtl(S, "Renk 2", C[1]); AE.colorCtl(S, "Renk 3", C[2]);
        var B = { S: S, W: comp.width, H: comp.height, k: comp.height / 1080, c: function (n) { return "effect(\"Renk " + n + "\")(1)"; },
            ref: function (n) { return "thisComp.layer(" + AE.q(S.name) + ").effect(\"Renk " + n + "\")(1)"; } };
        var extra = null;
        try { extra = AE.BG[key](B, comp); } catch (e) {
            if (key !== "pastel") { throw e; }
            for (var q = AE.fx(S).numProperties; q >= 1; q--) { if (/^Moraj Gradyan/.test(AE.fx(S).property(q).name)) { try { AE.fx(S).property(q).remove(); } catch (x) { } } }
            while (AE.rootV(S).numProperties) { AE.rootV(S).property(1).remove(); }
            AE.BG.mood(B, comp); warns.push("BG_FALLBACK");
        }
        // En üste: arka plan hemen görünsün (ana katman, üstünde ekleri)
        S.moveToBeginning();
        var made = [S], i, prev = S;
        if (extra) { for (i = 0; i < extra.length; i++) { extra[i].moveBefore(prev); prev = extra[i]; made.push(extra[i]); } }
        for (i = 0; i < made.length; i++) { try { made[i].inPoint = 0; made[i].outPoint = comp.duration; } catch (e2) { } }
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e0) { } }
        for (i = 0; i < made.length; i++) { try { made[i].selected = true; } catch (e1) { } }
        return made.length;
    };
    // ==== v3.6: Çizgi animasyonları — yol oluşturma anında bir kez hesaplanır, ifadeye bağlı değildir ====
    // Geçici bir null üzerinde ifade çalıştırıp sonucu okur (AE'nin kendi 3D matematiği), sonra null'ı siler
    AE.probe = function (comp, exprs, t) {
        var out = [], i, N = null;
        try {
            N = comp.layers.addNull();
            N.name = "Moraj Ölçüm";
            var nm = AE.fx(N).addProperty("ADBE Point3D Control").name;
            for (i = 0; i < exprs.length; i++) {
                var v = null;
                try {
                    var p = AE.fx(N).property(nm).property(1);
                    p.expression = exprs[i];
                    v = p.valueAtTime(t, false);
                    if (p.expressionError || !v || !(v.length >= 3) || isNaN(v[0]) || isNaN(v[1]) || isNaN(v[2])) { v = null; }
                } catch (e1) { v = null; }
                out.push(v);
            }
        } catch (e) { }
        while (out.length < exprs.length) { out.push(null); }
        try { if (N) { N.remove(); } } catch (e2) { }
        return out;
    };
    // Ekrandaki (x, y) noktasını kameradan çıkan ışınla null'ın yüzeyine indirir -> null'ın kendi koordinatı [x, y, uzaklık]
    AE.projExpr = function (F, x, y) {
        return "var N = thisComp.layer(" + AE.q(F) + "), C = thisComp.activeCamera;\n" +
            "var o = C.toWorld([0, 0, 0]), d = sub(C.toWorld([" + AE.n(x) + " - thisComp.width / 2, " + AE.n(y) + " - thisComp.height / 2, C.cameraOption.zoom]), o);\n" +
            "var O = N.toWorld([0, 0, 0]), n = sub(N.toWorld([0, 0, 1]), O), den = dot(d, n);\n" +
            "var k = Math.abs(den) < 1e-12 ? -1 : dot(sub(O, o), n) / den;\n" +
            "var q = N.fromWorld(add(o, mul(d, k > 0 ? k : 1)));\n[q[0], q[1], k]";
    };
    AE.compExpr = function (nm, x, y) { return "var p = thisComp.layer(" + AE.q(nm) + ").toComp([" + AE.n(x) + ", " + AE.n(y) + ", 0]);\n[p[0], p[1], 0]"; };
    AE.isMoraj = function (L) { return /^Moraj/.test(L.name); };
    // Shape katmanında ilk yol (Pen ile çizilen)
    AE.findPath = function (g, depth) {
        for (var i = 1; i <= g.numProperties; i++) {
            var c = g.property(i);
            if (c.matchName === "ADBE Vector Shape - Group") { return { sh: c.property("ADBE Vector Shape").value, g: null }; }
            if (c.matchName === "ADBE Vector Group" && depth < 4) {
                var r = AE.findPath(c.property("ADBE Vectors Group"), depth + 1);
                if (r) { if (!r.g) { r.g = c.property("ADBE Vector Transform Group"); } return r; }
            }
        }
        return null;
    };
    // Seçili katmanlarda kullanıcının çizdiği yol: Pen ile çizilmiş shape ya da maske
    AE.drawnPath = function (list, t) {
        for (var i = 0; i < list.length; i++) {
            var L = list[i], sh = null, gx = null;
            if (AE.isCamLight(L) || AE.isMoraj(L)) { continue; }
            try {
                if (L.matchName === "ADBE Vector Layer") {
                    var r = AE.findPath(AE.rootV(L), 0);
                    if (r) { sh = r.sh; gx = r.g; }
                }
                if (!sh) {
                    var M = L.property("ADBE Mask Parade"), pick = null, j;
                    if (M && M.numProperties) {
                        for (j = 1; j <= M.numProperties; j++) { if (M.property(j).selected) { pick = M.property(j); } }
                        pick = pick || M.property(M.numProperties);
                        sh = pick.property("ADBE Mask Shape").valueAtTime(t, false);
                    }
                }
            } catch (e) { sh = null; }
            if (sh && sh.vertices && sh.vertices.length >= 2) { return { L: L, sh: sh, g: gx }; }
        }
        return null;
    };
    // Çizilen yolu ekran (comp) koordinatına çevirir: her köşe için [köşe, giriş tutamağı, çıkış tutamağı] (mutlak)
    AE.toScreen = function (comp, src, t) {
        var sh = src.sh, L = src.L, n = sh.vertices.length, pts = [], out = [], i, k;
        var gp = [0, 0], ga = [0, 0], gs = [100, 100];
        var arr2 = function (v, d) { return (v && v.length >= 2 && !isNaN(v[0]) && !isNaN(v[1])) ? v : d; };
        if (src.g) { try { gp = arr2(src.g.property("ADBE Vector Position").value, gp); ga = arr2(src.g.property("ADBE Vector Anchor").value, ga); gs = arr2(src.g.property("ADBE Vector Scale").value, gs); } catch (e0) { } }
        var lay = function (v) { return [(v[0] - ga[0]) * gs[0] / 100 + gp[0], (v[1] - ga[1]) * gs[1] / 100 + gp[1]]; };
        for (i = 0; i < n; i++) {
            var v = sh.vertices[i], a = (sh.inTangents && sh.inTangents[i]) || [0, 0], b = (sh.outTangents && sh.outTangents[i]) || [0, 0];
            pts.push(lay(v), lay([v[0] + a[0], v[1] + a[1]]), lay([v[0] + b[0], v[1] + b[1]]));
        }
        if (!L.threeDLayer && !L.parent) {
            var an = arr2(AE.tf(L, "ADBE Anchor Point").valueAtTime(t, false), [0, 0]), po = arr2(AE.tf(L, "ADBE Position").valueAtTime(t, false), [0, 0]), sc = arr2(AE.tf(L, "ADBE Scale").valueAtTime(t, false), [100, 100]), r = 0;
            try { r = AE.tf(L, "ADBE Rotate Z").valueAtTime(t, false) * Math.PI / 180; } catch (e1) { }
            var cs = Math.cos(r), sn = Math.sin(r);
            for (k = 0; k < pts.length; k++) {
                var x = (pts[k][0] - an[0]) * sc[0] / 100, y = (pts[k][1] - an[1]) * sc[1] / 100;
                out.push([po[0] + x * cs - y * sn, po[1] + x * sn + y * cs]);
            }
        } else {
            var ex = [];
            for (k = 0; k < pts.length; k++) { ex.push(AE.compExpr(L.name, pts[k][0], pts[k][1])); }
            var res = AE.probe(comp, ex, t);
            for (k = 0; k < res.length; k++) { if (!res[k]) { return null; } out.push([res[k][0], res[k][1]]); }
        }
        var R = [];
        for (i = 0; i < n; i++) { R.push([out[3 * i], out[3 * i + 1], out[3 * i + 2]]); }
        return { pts: R, closed: !!sh.closed };
    };
    // Noktalardan yumuşak eğri (Catmull-Rom) -> [köşe, giriş, çıkış]
    AE.smoothPts = function (P) {
        var n = P.length, R = [], i;
        for (i = 0; i < n; i++) {
            var a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], g = [(b[0] - a[0]) / 6, (b[1] - a[1]) / 6];
            R.push([P[i], [P[i][0] - g[0], P[i][1] - g[1]], [P[i][0] + g[0], P[i][1] + g[1]]]);
        }
        return R;
    };
    // Hazır yol: ekranın altından hedef noktaya doğru uzaklaşan kıvrımlı yol (yoksa ekranı boydan boya geçen eğri)
    AE.defaultScreen = function (comp, c) {
        var W = comp.width, H = comp.height, P = [], i, a, b;
        if (c && c[1] > H * 0.12 && c[1] < H * 0.88 && c[0] > 0 && c[0] < W) { a = [c[0] - W * 0.1, H * 0.98]; b = [c[0], c[1]]; }
        else { a = [W * 0.08, H * 0.72]; b = [W * 0.92, H * 0.52]; }
        var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy) || 1;
        for (i = 0; i < 5; i++) {
            var u = i / 4, s = Math.sin(u * Math.PI * 2) * Math.min(W, H) * 0.05 * (1 - u * 0.6);
            P.push([a[0] + dx * u - dy / L * s, a[1] + dy * u + dx / L * s]);
        }
        return AE.smoothPts(P);
    };
    AE.plen = function (G) {
        var s = 0;
        for (var i = 1; i < G.pts.length; i++) { var a = G.pts[i - 1][0], b = G.pts[i][0]; s += Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])); }
        return s;
    };
    // Çizginin geometrisi. F: bağlanacak null (yoksa ekran düzlemi), pts: F'nin (ya da ekranın) koordinatında yol, K: 1 ekran pikseli = K birim
    AE.lineGeom = function (comp, list, targets, t0, warns) {
        var cam = AE.camera(comp), src = AE.drawnPath(list, t0), G = null, F = targets.length ? targets[0] : null, i, j;
        if (targets.length >= 2 && !src) {
            targets = AE.chain(targets, t0); F = targets[0];
            var fn = AE.uniqueTarget(comp, F), ex = [];
            for (i = 0; i < targets.length; i++) {
                ex.push("var F = thisComp.layer(" + AE.q(fn) + "), L = thisComp.layer(" + AE.q(AE.uniqueTarget(comp, targets[i])) + ");\nF.fromWorld(L.toWorld(L.anchorPoint))");
            }
            var r = AE.probe(comp, ex, t0), P = [];
            for (i = 0; i < r.length; i++) { if (r[i]) { P.push([r[i][0], r[i][1]]); } }
            if (P.length >= 2) { G = { F: F, pts: AE.smoothPts(P), closed: false }; }
        }
        if (!G) {
            var scr = null;
            if (src) {
                AE.uniqueTarget(comp, src.L);
                scr = AE.toScreen(comp, src, t0);
                if (scr) {
                    warns.push("LINE_DRAWN");
                    if (src.L.matchName === "ADBE Vector Layer") { try { src.L.enabled = false; src.L.name = AE.layerName(comp, src.L.name + " (kılavuz)"); } catch (eg) { } }
                }
            }
            if (F && cam) {
                var fn2 = AE.uniqueTarget(comp, F);
                if (!scr) {
                    var c = AE.probe(comp, ["var L = thisComp.layer(" + AE.q(fn2) + "), p = L.toComp(L.anchorPoint);\n[p[0], p[1], 0]"], t0)[0];
                    scr = { pts: AE.defaultScreen(comp, c), closed: false };
                }
                var ex2 = [];
                for (i = 0; i < scr.pts.length; i++) { for (j = 0; j < 3; j++) { ex2.push(AE.projExpr(fn2, scr.pts[i][j][0], scr.pts[i][j][1])); } }
                var q = AE.probe(comp, ex2, t0), good = true, R = [];
                for (i = 0; i < scr.pts.length && good; i++) {
                    var a = q[3 * i], b = q[3 * i + 1], d = q[3 * i + 2];
                    if (!a || !b || !d || !(a[2] > 0)) { good = false; } else { R.push([[a[0], a[1]], [b[0], b[1]], [d[0], d[1]]]); }
                }
                if (good) { G = { F: F, pts: R, closed: scr.closed }; } else { warns.push("LINE_2D"); }
            }
            if (!G) {
                if (F && !cam) { warns.push("NO_CAMERA"); }
                if (!scr) { scr = { pts: AE.defaultScreen(comp, null), closed: false }; warns.push("LINE_DEFAULT"); }
                G = { F: null, pts: scr.pts, closed: scr.closed };
            }
        }
        G.K = 1;
        if (G.F) {
            var m = G.pts[Math.floor(G.pts.length / 2)][0], fn3 = G.F.name;
            var s = AE.probe(comp, [AE.compExpr(fn3, m[0], m[1]), AE.compExpr(fn3, m[0] + 100, m[1]), AE.compExpr(fn3, m[0], m[1] + 100)], t0);
            var px = 0;
            if (s[0] && s[1] && s[2]) {
                var d1 = Math.sqrt(Math.pow(s[1][0] - s[0][0], 2) + Math.pow(s[1][1] - s[0][1], 2)), d2 = Math.sqrt(Math.pow(s[2][0] - s[0][0], 2) + Math.pow(s[2][1] - s[0][1], 2));
                px = Math.max(d1, d2);
            }
            G.K = px > 0.001 ? 100 / px : Math.max(0.0001, AE.plen(G) / (comp.width * 0.5));
        }
        return G;
    };
    // Katmanı çerçeveye yerleştir: null'a bağlı (katman uzayı = null uzayı) ya da ekran uzayı
    AE.inFrame = function (X, G) {
        if (G.F) {
            X.threeDLayer = true;
            if (X.setParentWithJump) { X.setParentWithJump(G.F); } else { X.parent = G.F; }
            AE.tf(X, "ADBE Anchor Point").setValue([0, 0, 0]);
            AE.tf(X, "ADBE Position").setValue([0, 0, 0]);
            AE.tf(X, "ADBE Scale").setValue([100, 100, 100]);
            try { AE.tf(X, "ADBE Orientation").setValue([0, 0, 0]); AE.tf(X, "ADBE Rotate X").setValue(0); AE.tf(X, "ADBE Rotate Y").setValue(0); AE.tf(X, "ADBE Rotate Z").setValue(0); } catch (e) { }
        } else {
            AE.tf(X, "ADBE Anchor Point").setValue([0, 0]);
            AE.tf(X, "ADBE Position").setValue([0, 0]);
        }
    };
    AE.gShape = function (G, k) {
        var V = [], I = [], O = [], i;
        k = k || 1;
        for (i = 0; i < G.pts.length; i++) {
            var p = G.pts[i];
            V.push([p[0][0] / k, p[0][1] / k]);
            I.push([(p[1][0] - p[0][0]) / k, (p[1][1] - p[0][1]) / k]);
            O.push([(p[2][0] - p[0][0]) / k, (p[2][1] - p[0][1]) / k]);
        }
        return { V: V, I: I, O: O };
    };
    // Çizgi animasyonu (eski adıyla yollar). Kalınlık = "Çizgi Kalınlığı" (ekran pikseli), zamanlama = "Çizim" kaydırıcısının iki anahtarı
    AE.lineFx = function (comp, list, targets, id, P, t0, warns) {
        var G = AE.lineGeom(comp, list, targets, t0, warns), c = AE.colors(P), col = c.acc, sp = AE.gShape(G);
        var S = comp.layers.addShape();
        S.name = AE.layerName(comp, AE.LINE_NAMES[id]);
        try { S.label = 10; } catch (e0) { }
        AE.inFrame(S, G);
        var px = Math.max(4, Math.round(comp.height * 0.022)) * (P.size || 1);
        AE.slider(S, "Çizgi Kalınlığı", px);
        var T = clamp(Math.round(AE.plen(G) / G.K / comp.width * 1.6 * 10) / 10, 1, 4);
        AE.keys(AE.slider(S, "Çizim", 0), [[t0, 0], [t0 + T, 100]], "kin");
        var K = AE.n(G.K), tt = AE.tstr(t0 + T);
        var wx = function (f) { return "effect(\"Çizgi Kalınlığı\")(1) * " + K + " * " + AE.n(f); };
        var path = function (g) { return AE.sPath(S, g, sp.V, sp.I, sp.O, G.closed); };
        var one = function (nm, strokes, dash) {
            var gg = AE.grp(S, nm), s0 = -1, z;
            path(gg);
            var tq = AE.sTrim(S, gg);
            for (z = 0; z < strokes.length; z++) {
                var sx = AE.sStroke(S, gg, strokes[z][0], 1, strokes[z][2]);
                AE.gi(S, gg, sx).property("ADBE Vector Stroke Width").expression = wx(strokes[z][1]);
                try { AE.gi(S, gg, sx).property("ADBE Vector Stroke Line Cap").setValue(2); } catch (e2) { }
                if (z === 0) { s0 = sx; }
            }
            if (dash) {
                try {
                    var D = function () { return AE.gi(S, gg, s0).property("ADBE Vector Stroke Dashes"); };
                    D().addProperty("ADBE Vector Stroke Dash 1").expression = wx(dash[0]);
                    D().addProperty("ADBE Vector Stroke Gap 1").expression = wx(dash[1]);
                    D().addProperty("ADBE Vector Stroke Offset").expression = "var t = time - " + AE.tstr(t0) + ";\nt < 0 ? 0 : -t * " + wx(dash[2]);
                } catch (e3) { }
            }
            AE.trimP(S, gg, tq, "end").expression = "effect(\"Çizim\")(1)";
            return gg;
        };
        var dot = function (nm, k, d, fillC, strokeC, t1) {
            var gv = AE.grp(S, nm), v = sp.V[k];
            var ev = AE.sEllipse(S, gv, [10, 10], v);
            AE.gi(S, gv, ev).property("ADBE Vector Ellipse Size").expression = "var w = " + wx(d) + ";\n[w, w]";
            var st = AE.sStroke(S, gv, strokeC, 1);
            AE.gi(S, gv, st).property("ADBE Vector Stroke Width").expression = wx(d * 0.18);
            AE.sFill(S, gv, fillC);
            AE.keys(AE.gt(S, gv, "ADBE Vector Group Opacity"), [[t1, 0], [t1 + 0.2, 100]], "easy");
        };
        var loop = function (g, ti, per, len) {
            AE.trimP(S, g, ti, "end").expression = "var t = time - " + tt + ";\nt < 0 ? 0 : clamp(((t / " + per + ") % 1) * (100 + " + len + "), 0, 100)";
            AE.trimP(S, g, ti, "start").expression = "var t = time - " + tt + ";\nt < 0 ? 0 : clamp(((t / " + per + ") % 1) * (100 + " + len + ") - " + len + ", 0, 100)";
        };
        if (id === "road_glow") {
            one("Çizgi", [[AE.COL.white, 0.12, 90], [col, 0.5, 100], [col, 1, 40]]);
            AE.glow(S, 26, 1.0);
        } else if (id === "road_nav") {
            dot("Varış", sp.V.length - 1, 1.5, col, AE.COL.white, t0 + T);
            var gc = AE.grp(S, "Araç");
            path(gc);
            var tc = AE.sTrim(S, gc), cs = AE.sStroke(S, gc, AE.COL.white, 1);
            AE.gi(S, gc, cs).property("ADBE Vector Stroke Width").expression = wx(0.9);
            try { AE.gi(S, gc, cs).property("ADBE Vector Stroke Line Cap").setValue(2); } catch (e4) { }
            loop(gc, tc, 4, 0.5);
            dot("Başlangıç", 0, 1.1, AE.COL.white, col, t0);
            one("Rota", [[col, 0.55], [AE.COL.white, 0.8], [[0, 0, 0], 1, 25]]);
        } else if (id === "road_highway") {
            one("Orta Çizgi", [[AE.COL.white, 0.06]], [0.6, 0.5, 1.2]);
            one("Asfalt", [[c.box, 0.86, 85], [col, 1, 100]]);
            AE.glow(S, 18, 0.6);
        } else if (id === "road_traffic") {
            one("Trafik", [[AE.COL.white, 0.28]], [0.02, 1.4, 2.6]);
            one("Çizgi", [[col, 0.85, 35], [col, 0.18, 85]]);
            AE.glow(S, 20, 1.1);
        } else if (id === "saber") {
            one("Neon", [[AE.COL.white, 0.16], [col, 0.55, 85]]);
            AE.glow(S, 16, 1.6);
            var gw = AE.glow(S, 70, 1.1);
            try { AE.fxq(S, gw, "ADBE Glo2-0004", /intensity|yoğunluk/i).expression = "value * (1 + 0.14 * Math.sin(time * 37) + 0.08 * Math.sin(time * 23.3))"; } catch (e5) { }
        } else {
            var gl = AE.grp(S, "Işık");
            path(gl);
            var tl = AE.sTrim(S, gl), ls = AE.sStroke(S, gl, AE.COL.white, 1);
            AE.gi(S, gl, ls).property("ADBE Vector Stroke Width").expression = wx(0.35);
            try { AE.gi(S, gl, ls).property("ADBE Vector Stroke Line Cap").setValue(2); } catch (e6) { }
            loop(gl, tl, 2.2, 30);
            one("Çizgi", [[col, 0.6, 45]]);
            AE.glow(S, 24, 1.5);
        }
        if (P.dir === "named") { return [S].concat(AE.pathText(comp, G, P, c, t0 + T * 0.6, "fill", px)); }
        return [S];
    };
    // Yol boyunca uzanan yazı (null'ın yüzeyine yatık ya da ekranda). widthPx: yazı boyu = bu kalınlığın ~%80'i
    AE.pathText = function (comp, G, P, c, t1, style, widthPx) {
        var str = String(P.label || "").replace(/^\s+|\s+$/g, "") || "Yol";
        var X = AE.newText(comp, str, 100, c.ink, "Moraj Yol Yazısı · " + str);
        AE.styleText(X, style || "fill", c);
        var p = X.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value;
        try { td.justification = ParagraphJustification.CENTER_JUSTIFY; } catch (e0) { }
        try { td.baselineShift = -34; } catch (e1) { }
        p.setValue(td);
        AE.inFrame(X, G);
        var k = Math.max(0.0001, widthPx * G.K * 0.8 / 100);
        AE.tf(X, "ADBE Scale").setValue(G.F ? [k * 100, k * 100, k * 100] : [k * 100, k * 100]);
        var sp = AE.gShape(G, k), M = X.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
        try { M.maskMode = MaskMode.NONE; } catch (e2) { }
        var sh = new Shape();
        sh.vertices = sp.V; sh.inTangents = sp.I; sh.outTangents = sp.O; sh.closed = false;
        X.property("ADBE Mask Parade").property(1).property("ADBE Mask Shape").setValue(sh);
        var po = X.property("ADBE Text Properties").property("ADBE Text Path Options");
        po.property("ADBE Text Path").setValue(1);
        // Ekranda ters okunmasın: yolun başı sağdaysa yolu ters çevir
        var a = G.pts[0][0], b = G.pts[G.pts.length - 1][0], sa = a, sb = b;
        if (G.F) {
            var s = AE.probe(comp, [AE.compExpr(G.F.name, a[0], a[1]), AE.compExpr(G.F.name, b[0], b[1])], t1);
            sa = s[0]; sb = s[1];
        }
        try { if (sa && sb && sb[0] < sa[0]) { po.property("ADBE Text Reverse Path").setValue(1); } } catch (e3) { }
        AE.keys(AE.tf(X, "ADBE Opacity"), [[t1, 0], [t1 + 0.6, 100]], "easy");
        try { X.label = 10; } catch (e4) { }
        return [X];
    };
    // Yazı stilleri: dolu / kontur / parlak
    AE.styleText = function (X, style, c) {
        var p = X.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value;
        try {
            if (style === "outline") { td.applyFill = false; td.applyStroke = true; td.strokeColor = [c.acc[0], c.acc[1], c.acc[2]]; td.strokeWidth = td.fontSize * 0.06; }
            else { td.applyFill = true; td.fillColor = [c.ink[0], c.ink[1], c.ink[2]]; td.applyStroke = false; }
            td.font = "Arial-BoldMT"; td.tracking = 40;
        } catch (e) { }
        p.setValue(td);
        if (style === "glow") { AE.glow(X, 30, 1.1); } else if (style !== "outline") { AE.shadow(X); }
    };
    // Zemine yatık yazı: 1 null'ın yüzeyinde (birden çok null seçiliyse ilki), ekranda düz okunacak şekilde
    AE.groundText = function (comp, targets, P, t0) {
        var c = AE.colors(P), str = AE.label(P, "Konum"), T = targets[0], i;
        var fn = AE.uniqueTarget(comp, T), at = [0, 0];
        if (targets.length > 1) {
            var ex = [];
            for (i = 0; i < targets.length; i++) { ex.push("var F = thisComp.layer(" + AE.q(fn) + "), L = thisComp.layer(" + AE.q(AE.uniqueTarget(comp, targets[i])) + ");\nF.fromWorld(L.toWorld(L.anchorPoint))"); }
            var r = AE.probe(comp, ex, t0), n = 0;
            for (i = 0; i < r.length; i++) { if (r[i]) { at[0] += r[i][0]; at[1] += r[i][1]; n++; } }
            if (n) { at = [at[0] / n, at[1] / n]; }
        } else {
            try { var ap = AE.tf(T, "ADBE Anchor Point").value; at = [ap[0], ap[1]]; } catch (e0) { }
        }
        var X = AE.newText(comp, str, 200, c.ink, "Moraj Zemin Yazısı · " + str);
        AE.styleText(X, P.dir || "fill", c);
        AE.inFrame(X, { F: T });
        AE.centerAnchor(X);
        AE.tf(X, "ADBE Position").setValue([at[0], at[1], 0]);
        // Boy: ekran genişliğinin ~%40'ı
        var s = AE.probe(comp, [AE.compExpr(fn, at[0], at[1]), AE.compExpr(fn, at[0] + 100, at[1]), AE.compExpr(fn, at[0], at[1] + 100)], t0), k = 100;
        if (s[0] && s[1] && s[2]) {
            var px = Math.max(Math.sqrt(Math.pow(s[1][0] - s[0][0], 2) + Math.pow(s[1][1] - s[0][1], 2)), Math.sqrt(Math.pow(s[2][0] - s[0][0], 2) + Math.pow(s[2][1] - s[0][1], 2)));
            if (px > 0.001) { k = clamp(comp.width * 0.4 * (P.size || 1) * (100 / px) / Math.max(1, AE.rect(X, t0).width) * 100, 0.01, 100000); }
        }
        AE.tf(X, "ADBE Scale").setValue([k, k, k]);
        // Ekranda yatay okunsun: null yüzeyinin X ekseninin ekran açısını telafi et
        try {
            var rz = AE.tf(X, "ADBE Rotate Z");
            rz.expression = "var a = parent.toComp([0, 0, 0]), b = parent.toComp([100, 0, 0]);\n-radiansToDegrees(Math.atan2(b[1] - a[1], b[0] - a[0]))";
            var v = rz.valueAtTime(t0, false);
            rz.expression = "";
            rz.setValue(isNaN(v) ? 0 : v);
        } catch (e1) { }
        try { X.collapseTransformation = true; } catch (e2) { }
        AE.keys(AE.tf(X, "ADBE Opacity"), [[t0, 0], [t0 + 0.5, 100]], "easy");
        try { X.label = 10; } catch (e3) { }
        return [X];
    };
    // Seçim yoksa: imleçte, kameranın baktığı yerde bir konum null'u oluştur
    AE.autoNull = function (comp, t0, warns) {
        var R = comp.layers.addNull(), pos = [comp.width / 2, comp.height / 2, 0];
        R.name = AE.layerName(comp, "Moraj Konum Noktası");
        R.threeDLayer = true;
        if (AE.camera(comp)) {
            var v = AE.probe(comp, ["var C = thisComp.activeCamera;\nC.toWorld([0, 0, C.cameraOption.zoom])"], t0)[0];
            if (v) { pos = v; }
        }
        AE.tf(R, "ADBE Position").setValue(pos);
        try { R.label = 10; } catch (e) { }
        warns.push("AUTO_NULL");
        return R;
    };
    // Dev 3D yazı: null'da, oluşturma anında kameraya dönük sabit (gerçek bir tabela gibi perspektif alır)
    AE.standText = function (comp, T, P, t0) {
        var c = AE.colors(P), str = AE.label(P, "Konum");
        var R = AE.anchorNull(comp, T, "Moraj Dev Yazı", AE.depthScale(comp, T, t0, 200, 0.16) * (P.size || 1));
        var X = AE.newText(comp, str, 200, c.ink, "Moraj Dev 3D · " + str);
        X.threeDLayer = true;
        if (X.setParentWithJump) { X.setParentWithJump(R); } else { X.parent = R; }
        AE.tf(X, "ADBE Position").setValue([0, 0, 0]);
        AE.tf(X, "ADBE Scale").setValue([100, 100, 100]);
        AE.centerAnchor(X);
        var r = AE.rect(X, t0);
        AE.tf(X, "ADBE Anchor Point").setValue([r.left + r.width / 2, r.top + r.height, 0]);
        try {
            var o = AE.tf(X, "ADBE Orientation");
            o.expression = "var p = parent.toWorld([0, 0, 0]), C = thisComp.activeCamera.toWorld([0, 0, 0]);\nlookAt(p, add(p, sub(p, C)))";
            var v = o.valueAtTime(t0, false);
            o.expression = "";
            o.setValue(v);
        } catch (e0) { }
        AE.styleText(X, P.dir || "fill", c);
        try { X.collapseTransformation = true; } catch (e1) { }
        AE.keys(AE.tf(X, "ADBE Opacity"), [[t0, 0], [t0 + 0.4, 100]], "easy");
        AE.keys(AE.tf(X, "ADBE Scale"), [[t0, [80, 80, 80]], [t0 + 0.6, [100, 100, 100]]], "kin");
        try { X.label = 10; } catch (e2) { }
        return [R, X];
    };
    // ==== v3.5: Geçişler = iki klibin arasına konan ayar katmanı (Motion Tile + Transform motion blur) ====
    AE.TRANS_NAMES = { whip_left: "Whip Pan Sola", whip_right: "Whip Pan Sağa", whip_up: "Whip Yukarı", whip_down: "Whip Aşağı", zoom: "Zoom Geçiş",
        spin: "360° Dönüş", spin360_cw: "360° Dönüş", spin360_ccw: "360° Dönüş Ters", whip_zoom: "Whip Zoom", spin_zoom: "Dönerek Zoom",
        blur_punch: "Blur Punch", blur_slide_left: "Blur Kayma Sola", blur_slide_right: "Blur Kayma Sağa", blur_swing: "Blur Salınım", blur_shake: "Blur Sarsıntı" };
    AE.TRANS_DIR = { whip_left: [-1, 0], whip_right: [1, 0], whip_up: [0, -1], whip_down: [0, 1], blur_slide_left: [-1, 0], blur_slide_right: [1, 0] };
    AE.transFx = function (comp, layers, id, P, warns) {
        if (id === "spin") { id = "spin360_cw"; }
        if (!AE.TRANS_NAMES[id]) { throw new Fail("UNKNOWN", id); }
        var fd = comp.frameDuration, cut = AE.findCut(comp, layers, comp.time), c = cut.t, I = P.power || 2;
        if (!cut.A && !cut.B) { warns.push("TRANS_PLAYHEAD"); }
        var spin = id.indexOf("spin360") === 0, slide = id.indexOf("blur_slide") === 0;
        var h = (spin ? P.dur * 0.8 + 0.15 : (slide ? P.dur * 0.6 + 0.08 : P.dur / 2));
        if (id === "blur_shake" || id === "blur_swing") { h = P.dur * 0.6 + 0.1; }
        h = Math.max(fd * 3, Math.round(h / fd) * fd);
        var t0 = Math.max(0, c - h), t1 = c + h, W = comp.width, H = comp.height;
        var A = AE.adjust(comp, "Moraj Geçiş · " + AE.TRANS_NAMES[id]);
        try { A.label = 9; } catch (e0) { }
        // Kenarlar boş kalmasın: aynalanmış döşeme
        AE.tryFx(A, "ADBE Tile", "Moraj Kenar Aynası", [["ADBE Tile-0004", /output width|çıktı genişliği/i, 300], ["ADBE Tile-0005", /output height|çıktı yüksekliği/i, 300],
            ["ADBE Tile-0006", /mirror edges|kenarları yansıt|kenarları aynala/i, 1]]);
        var g = AE.addFx(A, "ADBE Geometry2", "Moraj Geçiş Hareketi");
        try { AE.fxp(A, g, "ADBE Geometry2-0009", /use comp|kompozisyon/i).setValue(0); } catch (e1) { }
        try { AE.fxp(A, g, "ADBE Geometry2-0010", /shutter angle|deklanşör açısı/i).setValue(360); } catch (e2) { }
        var pos = AE.fxp(A, g, "ADBE Geometry2-0002", /^(position|konum)/i), sc = AE.fxp(A, g, "ADBE Geometry2-0003", /^(scale|ölçek)/i);
        var rot = AE.fxp(A, g, "ADBE Geometry2-0007", /rotation|döndür/i), cen = pos.valueAtTime(c, false);
        var acc = AE.INF.accel, dec = AE.INF.decel, ca = c - fd;
        var two = function (p, a0, a1, b0, b1) { AE.tween(p, t0, ca, a0, a1, acc); AE.tween(p, c, t1, b0, b1, dec); };
        var amt = null;
        if (AE.TRANS_DIR[id]) {
            var v = AE.TRANS_DIR[id], m = slide ? 1.0 : 0.7;
            two(pos, cen, add2(cen, v[0] * W * m, v[1] * H * m), add2(cen, -v[0] * W * m, -v[1] * H * m), cen);
            if (slide) { two(sc, 100, 112, 112, 100); }
        } else if (id === "zoom" || id === "whip_zoom" || id === "spin_zoom") {
            var nm = AE.radial(A);
            amt = AE.radialAmt(A, nm);
            if (id === "whip_zoom") { two(sc, 100, 250, 250, 100); }
            else { two(sc, 100, 260, 40, 100); }
            var ra = Math.min(100, (P.blur || 180) / 4 + 10 * I);
            AE.tween(amt, t0, ca, 0, ra, acc); AE.tween(amt, c, t1, ra, 0, dec);
            if (id === "spin_zoom") { two(rot, 0, 90, -90, 0); }
        } else if (spin) {
            var dr = id === "spin360_cw" ? 1 : -1;
            two(rot, 0, 180 * dr, -180 * dr, 0);
        } else if (id === "blur_punch") {
            two(sc, 100, 118 + 8 * I, 118 + 8 * I, 100);
        } else if (id === "blur_swing") {
            var a = 8 + 4 * I;
            two(rot, 0, -a, a, 0);
            two(sc, 100, cover(a, W / H) * 100 + 4, cover(a, W / H) * 100 + 4, 100);
        } else {
            // Sarsıntı: kesmeye doğru artan, sonra sönen titreşim
            var rr = rng(19), n2 = Math.max(6, Math.round((t1 - t0) / (fd * 2))), amp = W * 0.02 * I;
            for (var q = 0; q <= n2; q++) {
                var u = q / n2, env = Math.sin(Math.PI * u), tt = t0 + (t1 - t0) * u;
                pos.setValueAtTime(tt, AE.fix(pos, (q === 0 || q === n2) ? cen : add2(cen, (rr() - 0.5) * 2 * amp * env, (rr() - 0.5) * 1.4 * amp * env)));
            }
            two(sc, 100, 112, 112, 100);
        }
        // Yerleşim: kesmedeki kliplerin üstüne (yoksa en üste), kesmeye ortalı
        var hi = null;
        if (cut.A) { hi = cut.A; }
        if (cut.B && (!hi || cut.B.index < hi.index)) { hi = cut.B; }
        if (hi) { A.moveBefore(hi); } else { A.moveToBeginning(); }
        A.inPoint = t0; A.outPoint = t1;
        A.motionBlur = true;
        if (P.sfx) { try { AE.sfx(comp, { file: P.sfx.file, name: P.sfx.name }, warns, Math.max(0, c - (P.sfx.pk || 0)), true); } catch (e3) { warns.push("SFX_SKIP"); } }
        for (var i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e4) { } }
        A.selected = true;
        return 1;
    };
    // ==== v3.5: Yazı şablonu (yeni yazı katmanı) ve kutulu yazı ====
    AE.newTitle = function (comp, P) {
        var str = String(P.tpl || "").replace(/^\s+|\s+$/g, "") || "Başlık Yazısı", H = comp.height;
        var X = AE.newText(comp, str, Math.round(H * 0.085), [1, 1, 1], "Moraj · " + str);
        AE.centerAnchor(X);
        AE.tf(X, "ADBE Position").setValue([comp.width / 2, H / 2]);
        var t = comp.time, d = Math.max(comp.frameDuration * 10, Math.min(5, comp.duration - t));
        if (t >= comp.duration - comp.frameDuration) { t = 0; d = Math.min(5, comp.duration); }
        X.inPoint = t; X.outPoint = t + d;
        return X;
    };
    // Kutu: yazının arkasında, yazıya bağlı (yazı ne yaparsa o da yapar), yazının boyuna göre esner
    AE.textBack = function (comp, L, P) {
        var col = AE.rgb(P.boxColor, [0.055, 0.063, 0.188]), acc = AE.rgb(P.boxAcc, AE.COL.mint);
        var S = comp.layers.addShape();
        S.name = AE.layerName(comp, L.name + " · Kutu");
        if (S.setParentWithJump) { S.setParentWithJump(L); } else { S.parent = L; }
        try { S.threeDLayer = L.threeDLayer; } catch (e0) { }
        AE.tf(S, "ADBE Anchor Point").setValue(S.threeDLayer ? [0, 0, 0] : [0, 0]);
        AE.tf(S, "ADBE Position").setValue(S.threeDLayer ? [0, 0, 0] : [0, 0]);
        AE.tf(S, "ADBE Scale").setValue(S.threeDLayer ? [100, 100, 100] : [100, 100]);
        try { AE.tf(S, "ADBE Rotate Z").setValue(0); } catch (e1) { }
        AE.tf(S, "ADBE Opacity").expression = "parent.transform.opacity";
        var R = "var r = parent.sourceRectAtTime(time, false), px = r.height * 0.42, py = r.height * 0.3;\n";
        var g = AE.grp(S, "Vurgu Çizgisi");
        var ri = AE.sRect(S, g, [10, 10]);
        AE.gi(S, g, ri).property("ADBE Vector Rect Size").expression = R + "[r.width + px * 2, Math.max(3, r.height * 0.08)]";
        AE.gi(S, g, ri).property("ADBE Vector Rect Position").expression = R + "[r.left + r.width / 2, r.top + r.height + py - Math.max(3, r.height * 0.08) / 2]";
        AE.sFill(S, g, acc);
        g = AE.grp(S, "Kutu");
        ri = AE.sRect(S, g, [10, 10]);
        AE.gi(S, g, ri).property("ADBE Vector Rect Size").expression = R + "[r.width + px * 2, r.height + py * 2]";
        AE.gi(S, g, ri).property("ADBE Vector Rect Position").expression = R + "[r.left + r.width / 2, r.top + r.height / 2]";
        AE.gi(S, g, ri).property("ADBE Vector Rect Roundness").expression = R + "r.height * 0.12";
        AE.sFill(S, g, col, 92);
        // Açılış: kutu soldan sağa açılır (Giriş), kapanış tersine (Çıkış)
        var w = AE.textWindow(comp, L, P, 0.45);
        var sx = function (grp) {
            var a = AE.gt(S, grp, "ADBE Vector Anchor"), p = AE.gt(S, grp, "ADBE Vector Position");
            a.expression = R + "[r.left - px, r.top + r.height / 2]";
            p.expression = R + "[r.left - px, r.top + r.height / 2]";
            var s = AE.gt(S, grp, "ADBE Vector Scale");
            if (P.mode !== "out") { AE.tween(s, w.i0, w.i1, [0, 100], [100, 100], AE.INF.kin); }
            if (P.mode !== "in") { AE.tween(s, w.o0, w.o1, [100, 100], [0, 100], AE.INF.accel); }
        };
        sx(1); sx(2);
        S.moveAfter(L);
        try { S.label = L.label; } catch (e2) { }
        return S;
    };
    // Kamera hareketinin kendi sesi: sesin en yüksek anı hareketin ortasına denk gelir
    AE.camSfx = function (comp, P, W, warns) {
        for (var k = 0; k < W.ph.length; k++) {
            var at = Math.max(0, W.ph[k][0] + W.d * 0.4 - (P.sfx.pk || 0));
            try { AE.sfx(comp, { file: P.sfx.file, name: P.sfx.name }, warns, at, true); } catch (e) { warns.push("SFX_SKIP"); return; }
        }
    };
    AE.run = function (P) {
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) { throw new Fail("NO_COMP"); }
        var layers = comp.selectedLayers;
        if ((!layers || layers.length === 0) && P.cat !== "trans" && P.cat !== "sfx" && P.cat !== "bg" && P.cat !== "look" && P.cat !== "text" && P.cat !== "loc") { throw new Fail("NO_LAYER"); }
        layers = layers || [];
        var list = [], i;
        for (i = 0; i < layers.length; i++) { list.push(layers[i]); }
        var warns = [], n = 0, skippedText = 0, sfxDone = false;
        app.beginUndoGroup("Moraj: " + P.id);
        var noReveal = false;
        try {
            if (P.cat === "sfx") {
                n = AE.sfx(comp, P, warns); noReveal = true;
            } else if (P.cat === "track") {
                n = AE.track(comp, list, warns); noReveal = true;
            } else if (P.cat === "bg") {
                n = AE.bg(comp, P, warns); noReveal = true;
            } else if (P.cat === "look") {
                n = AE.look(comp, list, P, warns); noReveal = true;
            } else if (P.cat === "loc") {
                n = AE.loc(comp, list, P, warns); noReveal = true;
            } else if (P.cat === "trans" && inArr(AE.WIPES, P.id)) {
                var wl = AE.wipe(comp, list, P.id, P, warns);
                n = wl.length; list = wl;
            } else if (P.cat === "trans") {
                n = AE.transFx(comp, list, P.id, P, warns); noReveal = true;
            } else if (P.cat === "text") {
                var tl = [];
                for (i = 0; i < list.length; i++) { if (list[i] instanceof TextLayer) { tl.push(list[i]); } }
                if (P.create || !tl.length) {
                    if (list.length && !tl.length && !P.create) { warns.push("TEXT_CREATED_NONTEXT"); } else { warns.push("TEXT_CREATED"); }
                    tl = [AE.newTitle(comp, P)];
                } else if (tl.length < list.length) { warns.push("SKIPPED_NON_TEXT"); }
                for (i = 0; i < tl.length; i++) {
                    AE.textPreset(comp, tl[i], P.id, P);
                    if (P.boxed) { AE.textBack(comp, tl[i], P); }
                    n++;
                }
                list = tl;
            } else {
                for (i = 0; i < list.length; i++) {
                    var L = list[i];
                    if (P.cat === "text") {
                        if (inArr(AE.TEXT_ONLY, P.id) && !(L instanceof TextLayer)) { skippedText++; continue; }
                        AE.textPreset(comp, L, P.id, P);
                    } else if (P.cat === "camera") {
                        var cw = AE.cameraPreset(comp, L, P.id, P);
                        if (P.sfx && cw && cw.ph && !sfxDone) { sfxDone = true; AE.camSfx(comp, P, cw, warns); }
                    } else if (P.cat === "speed") {
                        AE.speedPreset(comp, L, P, warns);
                    }
                    n++;
                }
            }
        } finally {
            app.endUndoGroup();
        }
        if (n > 0 && !noReveal) { AE.reveal(comp, list); }
        if (n === 0 && skippedText > 0) { throw new Fail("NOT_TEXT"); }
        if (skippedText > 0) { warns.push("SKIPPED_NON_TEXT"); }
        return { n: n, warns: warns };
    };

    // ==================================================================
    //  PREMIERE PRO
    // ==================================================================
    var PR = {};
    PR.N_POS = ["Position", "Konum", "Pozisyon"];
    PR.N_SCALE = ["Scale", "Ölçek", "Ölçekle"];
    PR.N_ROT = ["Rotation", "Döndürme", "Dönüş", "Döndür"];
    PR.N_OP = ["Opacity", "Opaklık", "Saydamlık"];

    PR.fps = function (seq) { try { var tb = parseFloat(seq.timebase); if (tb > 0) { return 254016000000 / tb; } } catch (e) { } return 30; };
    PR.comp = function (clip, mn) {
        for (var i = 0; i < clip.components.numItems; i++) { var c = clip.components[i]; if (c && c.matchName === mn) { return c; } }
        return null;
    };
    PR.param = function (comp, names, idx) {
        if (!comp) { return null; }
        for (var i = 0; i < comp.properties.numItems; i++) { var p = comp.properties[i]; if (p && inArr(names, p.displayName)) { return p; } }
        return comp.properties[idx];
    };
    PR.val = function (p, t) {
        if (p.isTimeVarying()) { try { return p.getValueAtTime(t); } catch (e) { } }
        return p.getValue();
    };
    PR.mt = function (clip, seqT) { return clip.inPoint.seconds + (seqT - clip.start.seconds); };
    PR.ph = function (seq) { try { return seq.getPlayerPosition().seconds; } catch (e) { return -1; } };
    // Oynatma imleci klibin içindeyse oradan başla (sekans zamanı)
    PR.startAt = function (seq, clip, fps) { var t = PR.ph(seq); return (t >= clip.start.seconds && t < clip.end.seconds - 2 / fps) ? t : clip.start.seconds; };
    PR.endAt = function (seq, clip, d, fps) { var t = PR.ph(seq); return (t > clip.start.seconds + d && t <= clip.end.seconds) ? t - 1 / fps : clip.end.seconds - 1 / fps; };
    PR.setKeys = function (p, pts, interp) {
        if (!p.isTimeVarying()) { p.setTimeVarying(true); }
        try { p.removeKeyRange(pts[0][0] - 0.0005, pts[pts.length - 1][0] + 0.0005, false); } catch (e) { }
        for (var i = 0; i < pts.length; i++) {
            p.addKey(pts[i][0]);
            p.setValueAtKey(pts[i][0], pts[i][1], i === pts.length - 1);
            if (interp !== undefined) { try { p.setInterpolationTypeAtKey(pts[i][0], interp, false); } catch (e2) { } }
        }
    };
    // Easing'i kare kare örnekler (Premiere API etki/influence ayarlatmıyor)
    PR.tween = function (p, t0, t1, v0, v1, ease, mirror, fps) {
        var f = (typeof ease === "function") ? ease : curve(ease, mirror), d = t1 - t0;
        var n = (ease === "linear") ? 1 : Math.max(2, Math.min(60, Math.round(d * fps / 2)));
        var pts = [], last = -1;
        for (var i = 0; i <= n; i++) {
            var t = (i === n) ? t1 : t0 + Math.round((d * i / n) * fps) / fps;
            if (t - last < 0.5 / fps) { continue; }
            pts.push([t, lerp(v0, v1, f(i / n))]);
            last = t;
        }
        PR.setKeys(p, pts, ease === "linear" ? 0 : 5);
    };
    PR.ctx = function (seq, clip) {
        var m = PR.comp(clip, "AE.ADBE Motion"), o = PR.comp(clip, "AE.ADBE Opacity");
        var c = { pos: PR.param(m, PR.N_POS, 0), sc: PR.param(m, PR.N_SCALE, 1), rot: PR.param(m, PR.N_ROT, 4), op: PR.param(o, PR.N_OP, 0),
            cs: clip.start.seconds, ce: clip.end.seconds };
        var t0 = PR.mt(clip, c.cs);
        c.bp = PR.val(c.pos, t0); c.bs = PR.val(c.sc, t0); c.br = PR.val(c.rot, t0); c.bo = c.op ? PR.val(c.op, t0) : 100;
        var pix = (Math.abs(c.bp[0]) > 2 || Math.abs(c.bp[1]) > 2);
        c.W = pix ? seq.frameSizeHorizontal : 1; c.H = pix ? seq.frameSizeVertical : 1;
        c.asp = seq.frameSizeHorizontal / seq.frameSizeVertical;
        c.off = function (dx, dy) { return [c.bp[0] + dx * c.W, c.bp[1] + dy * c.H]; };
        return c;
    };

    // QE (belgelenmemiş) ile efekt ekleme; olmazsa null
    PR.qeItem = function (seq, clip) {
        try { app.enableQE(); } catch (e) { return null; }
        if (typeof qe === "undefined" || !qe) { return null; }
        var qs = null;
        try { qs = qe.project.getActiveSequence(); } catch (e1) { return null; }
        if (!qs) { return null; }
        for (var t = 0; t < seq.videoTracks.numTracks; t++) {
            var tr = seq.videoTracks[t];
            for (var c = 0; c < tr.clips.numItems; c++) {
                if (tr.clips[c].nodeId === clip.nodeId) {
                    var qt = qs.getVideoTrackAt(t);
                    for (var i = 0; i < qt.numItems; i++) {
                        var it = qt.getItemAt(i);
                        if (!it || it.type === "Empty") { continue; }
                        var st = null;
                        try { st = it.start.ticks; } catch (e2) { }
                        if (st !== null && String(st) === String(clip.start.ticks)) { return it; }
                    }
                }
            }
        }
        return null;
    };
    PR.addFx = function (seq, clip, spec) {
        var ex = PR.comp(clip, spec[1]);
        if (ex) { return ex; }
        var it = PR.qeItem(seq, clip);
        if (!it) { return null; }
        for (var i = 0; i < spec[0].length; i++) {
            var fx = null;
            try { fx = qe.project.getVideoEffectByName(spec[0][i]); } catch (e) { }
            if (fx) { try { it.addVideoEffect(fx); break; } catch (e2) { } }
        }
        return PR.comp(clip, spec[1]);
    };
    PR.FX_BLUR = [["Gaussian Blur", "Gauss Bulanıklığı", "Gauss Bulanıklaştırma", "Gaussian Bulanıklığı"], "AE.ADBE Gaussian Blur 2"];
    PR.FX_TRANSFORM = [["Transform", "Dönüştür", "Dönüşüm", "Dönüştürme"], "AE.ADBE Geometry2"];
    PR.FX_OFFSET = [["Offset", "Ofset", "Kaydırma", "Kaydır"], "AE.ADBE Offset"];
    PR.FX_DBLUR = [["Directional Blur", "Yönlü Bulanıklık", "Yönlü Bulanıklaştırma"], "AE.ADBE Motion Blur"];

    PR.blurTarget = function (seq, clip, c, warns) {
        var t = PR.addFx(seq, clip, PR.FX_TRANSFORM);
        if (!t) { warns.push("NO_MBLUR"); return { sc: c.sc, rot: c.rot, bs: c.bs, br: c.br }; }
        try { PR.param(t, ["Use Composition's Shutter Angle", "Kompozisyonun Deklanşör Açısını Kullan", "Kompozisyon Deklanşör Açısını Kullan"], 9).setValue(false, true); } catch (e1) { }
        try { PR.param(t, ["Shutter Angle", "Deklanşör Açısı"], 10).setValue(270, true); } catch (e2) { }
        var sc = PR.param(t, PR.N_SCALE, 3), rot = PR.param(t, PR.N_ROT, 7);
        return { sc: sc, rot: rot, bs: PR.val(sc, 0), br: PR.val(rot, 0) };
    };

    PR.PER_CHAR = ["typewriter", "word_slide", "rise_line", "tracking", "random", "mask_reveal", "fade_up", "blur_in", "pop", "drop_in", "spin_in"];

    PR.textPreset = function (seq, clip, id, P, fps, warns) {
        var pc = P.pace, c = PR.ctx(seq, clip), ease = pc.strong ? "kinStrong" : "kin";
        var D = (id === "cine_title") ? pc.title : (id === "glitch" ? pc.gd : pc.ld * 1.25);
        var s0 = PR.startAt(seq, clip, fps);
        D = Math.min(D, (c.ce - s0) / (P.mode === "both" ? 2.05 : 1));
        if (inArr(PR.PER_CHAR, id)) { warns.push("PR_CLIPLEVEL"); }
        var tr = [], map = id;
        if (id === "word_slide" || id === "rise_line" || id === "mask_reveal") { map = "fade_up"; }
        if (id === "random") { map = "blur_in"; }
        if (map === "fade_up") {
            tr = [{ p: c.op, h: 0, s: c.bo }, { p: c.pos, h: c.off(0, 0.05), s: c.bp }];
        } else if (map === "blur_in" || map === "cine_zoom" || map === "cine_title") {
            var k = (map === "cine_zoom") ? 1.35 : (map === "cine_title" ? 1.18 : 1.2);
            tr = [{ p: c.op, h: 0, s: c.bo }, { p: c.sc, h: c.bs * k, s: c.bs }];
            var gb = PR.addFx(seq, clip, PR.FX_BLUR);
            if (gb) { tr.push({ p: gb.properties[0], h: 30, s: 0 }); } else { warns.push("NO_QE_FX"); }
        } else if (map === "pop") {
            tr = [{ p: c.op, h: 0, s: c.bo }, { p: c.sc, h: 0, s: c.bs, o: c.bs * 1.12 }];
        } else if (map === "typewriter") {
            tr = [{ p: c.op, h: 0, s: c.bo, lin: true }];
        } else if (map === "tracking") {
            tr = [{ p: c.op, h: 0, s: c.bo }, { p: c.sc, h: c.bs * 1.1, s: c.bs }];
        } else if (map === "drop_in") {
            tr = [{ p: c.op, h: 0, s: c.bo }, { p: c.pos, h: c.off(0, -0.15), s: c.bp }];
        } else if (map === "spin_in") {
            tr = [{ p: c.op, h: 0, s: c.bo }, { p: c.rot, h: c.br - 90, s: c.br }, { p: c.sc, h: 0, s: c.bs }];
        } else if (map === "swift_slide") {
            tr = [{ p: c.op, h: 0, s: c.bo }, { p: c.pos, h: c.off(-0.15, 0), s: c.bp }];
        } else if (map === "glitch") {
            PR.glitch(clip, c, D, P.mode, fps, s0);
            return;
        } else {
            throw new Fail("UNKNOWN", id);
        }
        var i0 = PR.mt(clip, s0), i1 = i0 + D, o1 = PR.mt(clip, c.ce) - 1 / fps, o0 = o1 - D;
        if (P.mode === "out") { o0 = i0; o1 = i1; }
        for (var i = 0; i < tr.length; i++) {
            var x = tr[i], e = x.lin ? "linear" : ease;
            if (P.mode !== "out") {
                if (x.o !== undefined) {
                    var tm = i0 + D * 0.62;
                    PR.tween(x.p, i0, tm, x.h, x.o, e, false, fps);
                    PR.tween(x.p, tm, i1, x.o, x.s, "easy", false, fps);
                } else { PR.tween(x.p, i0, i1, x.h, x.s, e, false, fps); }
            }
            if (P.mode !== "in") { PR.tween(x.p, o0, o1, x.s, x.h, e, true, fps); }
        }
    };
    PR.glitch = function (clip, c, G, mode, fps, s0) {
        var build = function (t0, dir) {
            var pp = [], op = [];
            for (var i = 0; i < GLITCH.length; i++) {
                var g = GLITCH[i], t = t0 + dir * g[0] * G;
                pp.push([t, c.off(g[2] * 0.05, 0)]); op.push([t, c.bo * g[1]]);
            }
            if (dir < 0) { pp.reverse(); op.reverse(); }
            PR.setKeys(c.pos, pp, 4); PR.setKeys(c.op, op, 4);
        };
        if (mode !== "out") { build(PR.mt(clip, s0), 1); }
        if (mode === "out") { build(PR.mt(clip, s0) + G, -1); }
        if (mode === "both") { build(PR.mt(clip, c.ce) - 1 / fps, -1); }
    };
    PR.spinKeys = function (c, sc, rot, bs, br, t0, t1, a0, a1, cv, fps) {
        var n = Math.max(2, Math.round((t1 - t0) * fps)), rp = [], sp = [];
        for (var i = 0; i <= n; i++) {
            var u = i / n, ang = a0 + (a1 - a0) * cv(u), t = t0 + (t1 - t0) * u;
            rp.push([t, br + ang]); sp.push([t, bs * cover(ang, c.asp)]);
        }
        PR.setKeys(rot, rp, 0); PR.setKeys(sc, sp, 0);
    };

    PR.camDyn = function (seq, clip, id, P, fps, warns) {
        var c = PR.ctx(seq, clip), I = P.power, fd = 1 / fps, mode = P.mode || "in";
        var spin = id.indexOf("spin360") === 0, blur = id.indexOf("blur_") === 0, slide = id.indexOf("blur_slide") === 0;
        var lo = c.cs, hi = c.ce - fd, d = spin ? P.spinDur : (slide ? P.dur + 0.15 : (blur ? P.dur * 1.1 + 0.1 : P.dur));
        d = Math.max(fd * 2, Math.min(d, (hi - lo) / (mode === "both" ? 2.05 : 1)));
        var ph = [], e = (mode === "out") ? PR.endAt(seq, clip, d, fps) : hi;
        if (P.cutT !== undefined) { if (mode === "out") { e = P.cutT - fd; } else { ph.push([P.cutT, false]); mode = "in-done"; } }
        if (mode === "in-done") { mode = "in"; } else if (mode !== "out") { var s0 = Math.min(PR.startAt(seq, clip, fps), hi - d); if (mode === "both") { s0 = Math.max(lo, Math.min(s0, e - 2 * d)); } ph.push([s0, false]); }
        if (mode !== "in") { ph.push([e - d, true]); }
        var b = null, k, m0, out;
        if (!spin && !slide && id !== "blur_shake") { b = PR.blurTarget(seq, clip, c, warns); }
        var bump = function (kk) { if (!c.sc.isTimeVarying()) { c.sc.setValue(c.bs * kk, true); c.bs = c.bs * kk; } };
        // Ayna: çıkışta zaman ters (u -> 1-u)
        var seg = function (p, pts) {
            var q = [], j;
            for (j = 0; j < pts.length; j++) { q.push([m0 + d * (out ? 1 - pts[j][0] : pts[j][0]), pts[j][1]]); }
            if (out) { q.reverse(); }
            for (j = 0; j + 1 < q.length; j++) { PR.tween(p, q[j][0], q[j + 1][0], q[j][1], q[j + 1][1], j === 0 ? "accel" : "kin", false, fps); }
        };
        for (k = 0; k < ph.length; k++) {
            m0 = PR.mt(clip, ph[k][0]); out = ph[k][1];
            if (id === "whip_zoom" || id === "spin_zoom") {
                var big = (id === "spin_zoom") ? 1.8 : 1.8 + 0.4 * I;
                if (out) { PR.tween(b.sc, m0, m0 + d, b.bs, b.bs * big, "accel", false, fps); } else { PR.tween(b.sc, m0, m0 + d, b.bs * big, b.bs, "decel", false, fps); }
                if (id === "spin_zoom") { if (out) { PR.tween(b.rot, m0, m0 + d, b.br, b.br + 20 * I, "accel", false, fps); } else { PR.tween(b.rot, m0, m0 + d, b.br - 20 * I, b.br, "decel", false, fps); } }
            } else if (spin) {
                var dr = (id === "spin360_cw") ? 1 : -1;
                if (out) { PR.spinKeys(c, c.sc, c.rot, c.bs, c.br, m0, m0 + d, 0, 360 * dr, curve("spin", true), fps); }
                else { PR.spinKeys(c, c.sc, c.rot, c.bs, c.br, m0, m0 + d, -360 * dr, 0, curve("spin", false), fps); }
            } else if (slide) {
                PR.transInClip(seq, clip, id === "blur_slide_left" ? "whip_left" : "whip_right", { dur: d, blur: 70 + 25 * I }, ph[k][0] + d / 2, fps, warns);
            } else if (id === "blur_shake") {
                var amp = 0.018 * I, rr = rng(11 + k), pp = [], nn = Math.max(4, Math.round(d * fps / 2));
                if (k === 0) { bump(1.06 + 0.02 * I); }
                for (var q2 = 0; q2 <= nn; q2++) { var u = q2 / nn, k2 = (1 - u) * (1 - u); pp.push([m0 + d * (out ? 1 - u : u), q2 === nn ? c.bp : c.off((rr() - 0.5) * 2 * amp * k2, (rr() - 0.5) * 2 * amp * k2 * 0.7)]); }
                if (out) { pp.reverse(); }
                PR.setKeys(c.pos, pp, 0);
            } else if (id === "blur_punch") {
                seg(b.sc, [[0, b.bs], [0.3, b.bs * (1 + 0.16 * I)], [1, b.bs]]);
            } else {
                var a = 5 + 3 * I, cv = cover(a, c.asp);
                seg(b.rot, [[0, b.br], [0.25, b.br - a], [0.55, b.br + a * 0.6], [0.8, b.br - a * 0.2], [1, b.br]]);
                seg(b.sc, [[0, b.bs], [0.25, b.bs * cv + 2], [0.8, b.bs * 1.04], [1, b.bs]]);
            }
        }
        return { d: d, ph: ph };
    };
    PR.cameraPreset = function (seq, clip, id, P, fps, warns) {
        if (AE.CAM_ALIAS[id]) { P.mode = AE.CAM_ALIAS[id][1]; id = AE.CAM_ALIAS[id][0]; }
        if (inArr(AE.CAM_DYN, id)) { return PR.camDyn(seq, clip, id, P, fps, warns); }
        var c = PR.ctx(seq, clip), I = P.power;
        var s0 = PR.startAt(seq, clip, fps), t0 = PR.mt(clip, s0), t1 = PR.mt(clip, c.ce) - 1 / fps;
        var full = PR.mt(clip, c.ce) - PR.mt(clip, c.cs), d = Math.min(P.dur, t1 - t0);
        var bump = function (k) { if (!c.sc.isTimeVarying()) { c.sc.setValue(c.bs * k, true); c.bs = c.bs * k; } };
        var b, i, n, t;
        if (id === "push_in") {
            PR.tween(c.sc, t0, t1, c.bs, c.bs * (1 + 0.08 * I), "easy", false, fps);
        } else if (id === "pull_out") {
            PR.tween(c.sc, t0, t1, c.bs * (1 + 0.08 * I), c.bs, "easy", false, fps);
        } else if (id === "drift_left" || id === "drift_right") {
            var s = (id === "drift_left") ? 1 : -1;
            bump(1.03 + 0.03 * I);
            PR.tween(c.pos, t0, t1, c.off(0.025 * I * s, 0), c.off(-0.025 * I * s, 0), "easy", false, fps);
        } else if (id === "ken_burns") {
            PR.tween(c.sc, t0, t1, c.bs * 1.04, c.bs * (1.04 + 0.07 * I), "easy", false, fps);
            PR.tween(c.rot, t0, t1, c.br, c.br + 1.2 * I, "easy", false, fps);
        } else if (id === "handheld") {
            bump(1.03 + 0.02 * I);
            var step = Math.max(3, Math.ceil((t1 - t0) * fps / 250)) / fps, pp = [], rp = [];
            for (t = t0; t <= t1 + 0.0001; t += step) {
                pp.push([t, c.off(nz(t, 0.9, 1.3) * 0.005 * I, nz(t, 0.8, 4.1) * 0.005 * I)]);
                rp.push([t, c.br + nz(t, 0.6, 2.2) * 0.3 * I]);
            }
            PR.setKeys(c.pos, pp, 5); PR.setKeys(c.rot, rp, 5);
        } else if (id === "impact") {
            var ts = clamp(s0, c.cs, c.ce - 0.1);
            var m0 = PR.mt(clip, ts), m1 = Math.min(m0 + d, t1);
            b = PR.blurTarget(seq, clip, c, warns);
            var pts = [], r = rng(9);
            n = Math.max(4, Math.round((m1 - m0) * fps));
            for (i = 0; i <= n; i++) {
                var u = i / n, a = 0.02 * I * (1 - u) * (1 - u);
                pts.push([m0 + (m1 - m0) * u, i === n ? c.bp : c.off((r() - 0.5) * a * 2, (r() - 0.5) * a * 2)]);
            }
            PR.setKeys(c.pos, pts, 0);
            PR.tween(b.sc, m0, m1, b.bs * (1.05 + 0.03 * I), b.bs, "decel", false, fps);
        } else {
            throw new Fail("UNKNOWN", id);
        }
    };

    // ---- Premiere geçişleri ----
    PR.trackOf = function (seq, clip) {
        for (var t = 0; t < seq.videoTracks.numTracks; t++) {
            var tr = seq.videoTracks[t];
            for (var c = 0; c < tr.clips.numItems; c++) { if (tr.clips[c].nodeId === clip.nodeId) { return tr; } }
        }
        return null;
    };
    PR.findPrev = function (seq, B, fps) {
        var tr = PR.trackOf(seq, B);
        if (!tr) { return null; }
        for (var c = 0; c < tr.clips.numItems; c++) {
            var X = tr.clips[c];
            if (X.nodeId !== B.nodeId && Math.abs(X.end.seconds - B.start.seconds) < 1.5 / fps) { return X; }
        }
        return null;
    };
    PR.WHIP = { whip_left: [1, 0], whip_right: [-1, 0], whip_up: [0, 1], whip_down: [0, -1] };
    PR.transHalf = function (seq, X, id, P, isOut, cut, fps, warns) {
        var c = PR.ctx(seq, X), h = P.dur / 2;
        var t0 = PR.mt(X, isOut ? cut - h : cut), t1 = PR.mt(X, isOut ? cut : cut + h);
        if (isOut) { t1 -= 1 / fps; }
        var e = isOut ? "accel" : "decel";
        if (PR.WHIP[id]) {
            var v = PR.WHIP[id];
            var off = PR.addFx(seq, X, PR.FX_OFFSET), db = off ? PR.addFx(seq, X, PR.FX_DBLUR) : null;
            if (off) {
                var sh = off.properties[0], base = PR.val(sh, t0);
                var pix = (Math.abs(base[0]) > 2 || Math.abs(base[1]) > 2);
                var dx = 0.6 * v[0] * (pix ? seq.frameSizeHorizontal : 1), dy = 0.6 * v[1] * (pix ? seq.frameSizeVertical : 1);
                if (isOut) { PR.tween(sh, t0, t1, base, [base[0] + dx, base[1] + dy], e, false, fps); }
                else { PR.tween(sh, t0, t1, [base[0] - dx, base[1] - dy], base, e, false, fps); }
                if (db) {
                    try { db.properties[0].setValue(v[0] !== 0 ? 90 : 0, true); } catch (e1) { }
                    if (isOut) { PR.tween(db.properties[1], t0, t1, 0, P.blur, e, false, fps); }
                    else { PR.tween(db.properties[1], t0, t1, P.blur, 0, e, false, fps); }
                }
            } else {
                warns.push("PR_WHIP_FALLBACK");
                var b = PR.blurTarget(seq, X, c, warns);
                if (isOut) { PR.tween(c.pos, t0, t1, c.bp, c.off(0.6 * v[0], 0.6 * v[1]), e, false, fps); PR.tween(b.sc, t0, t1, b.bs, b.bs * 1.3, e, false, fps); }
                else { PR.tween(c.pos, t0, t1, c.off(-0.6 * v[0], -0.6 * v[1]), c.bp, e, false, fps); PR.tween(b.sc, t0, t1, b.bs * 1.3, b.bs, e, false, fps); }
            }
        } else if (id === "zoom") {
            var bz = PR.blurTarget(seq, X, c, warns);
            if (isOut) { PR.tween(bz.sc, t0, t1, bz.bs, bz.bs * 2.6, e, false, fps); }
            else { PR.tween(bz.sc, t0, t1, bz.bs * 2.6, bz.bs, e, false, fps); }
        } else if (id === "spin") {
            if (isOut) { PR.spinKeys(c, c.sc, c.rot, c.bs, c.br, t0, t1, 0, 180, curve("accel", false), fps); }
            else { PR.spinKeys(c, c.sc, c.rot, c.bs, c.br, t0, t1, -180, 0, curve("decel", false), fps); }
        } else {
            throw new Fail("UNKNOWN", id);
        }
    };
    PR.allClips = function (seq) {
        var r = [], t, c;
        for (t = seq.videoTracks.numTracks - 1; t >= 0; t--) { var tr = seq.videoTracks[t]; for (c = 0; c < tr.clips.numItems; c++) { r.push(tr.clips[c]); } }
        return r;
    };
    PR.findCut = function (seq, clips, t, fps) {
        var tol = Math.max(3.5 / fps, 0.3), all = PR.allClips(seq), pools = [clips, all], i, k, X, c = null, bd = 1e9;
        for (k = 0; k < 2 && c === null; k++) {
            for (i = 0; i < pools[k].length; i++) {
                X = pools[k][i];
                var e2 = [X.start.seconds, X.end.seconds];
                for (var j = 0; j < 2; j++) { var d = Math.abs(e2[j] - t); if (d <= tol && d < bd) { bd = d; c = e2[j]; } }
            }
        }
        if (c === null) { return { A: null, B: null, t: t }; }
        var A = null, B = null, near = 1.5 / fps, trA = null;
        for (k = 0; k < 2; k++) {
            for (i = 0; i < pools[k].length; i++) {
                X = pools[k][i];
                if (!A && Math.abs(X.end.seconds - c) <= near) { A = X; }
            }
        }
        if (A) { trA = PR.trackOf(seq, A); }
        for (k = 0; k < 2 && !B; k++) {
            for (i = 0; i < pools[k].length; i++) {
                X = pools[k][i];
                if (Math.abs(X.start.seconds - c) <= near && (!A || X.nodeId !== A.nodeId)) {
                    if (!B || (trA && PR.trackOf(seq, X) === trA)) { B = X; }
                }
            }
        }
        return { A: A, B: B, t: c };
    };
    PR.clipAt = function (seq, clips, t) {
        var i, pools = [clips, PR.allClips(seq)];
        for (var k = 0; k < 2; k++) { for (i = 0; i < pools[k].length; i++) { var X = pools[k][i]; if (X.start.seconds <= t && X.end.seconds > t) { return X; } } }
        return null;
    };
    PR.transInClip = function (seq, X, id, P, t, fps, warns) {
        var c = PR.ctx(seq, X), h = P.dur / 2;
        var m0 = PR.mt(X, Math.max(c.cs, t - h)), m = PR.mt(X, t), m1 = PR.mt(X, Math.min(c.ce - 1 / fps, t + h));
        if (PR.WHIP[id]) {
            var v = PR.WHIP[id], off = PR.addFx(seq, X, PR.FX_OFFSET), db = off ? PR.addFx(seq, X, PR.FX_DBLUR) : null;
            if (!off) {
                // Offset eklenemedi: Motion ile kısa kayma + büyütme (kenarlar görünmesin)
                warns.push("PR_WHIP_FALLBACK");
                PR.tween(c.pos, m0, m, c.bp, c.off(v[0] * 0.12, v[1] * 0.12), "accel", false, fps);
                PR.tween(c.pos, m, m1, c.off(v[0] * 0.12, v[1] * 0.12), c.bp, "decel", false, fps);
                PR.tween(c.sc, m0, m, c.bs, c.bs * 1.32, "accel", false, fps);
                PR.tween(c.sc, m, m1, c.bs * 1.32, c.bs, "decel", false, fps);
                return;
            }
            var sh = off.properties[0], base = PR.val(sh, m0), pix = (Math.abs(base[0]) > 2 || Math.abs(base[1]) > 2);
            var fx = v[0] * (pix ? seq.frameSizeHorizontal : 1), fy = v[1] * (pix ? seq.frameSizeVertical : 1);
            PR.tween(sh, m0, m1, base, [base[0] + fx, base[1] + fy], cubic(0.8, 0, 0.2, 1), false, fps);
            if (db) {
                try { db.properties[0].setValue(v[0] !== 0 ? 90 : 0, true); } catch (e1) { }
                PR.tween(db.properties[1], m0, m, 0, P.blur, "accel", false, fps);
                PR.tween(db.properties[1], m, m1, P.blur, 0, "decel", false, fps);
            }
        } else if (id === "zoom") {
            var b = PR.blurTarget(seq, X, c, warns);
            PR.tween(b.sc, m0, m, b.bs, b.bs * 2.6, "accel", false, fps);
            PR.tween(b.sc, m, m1, b.bs * 2.6, b.bs, "decel", false, fps);
        } else if (id === "spin") {
            PR.spinKeys(c, c.sc, c.rot, c.bs, c.br, m0, m1, 0, 360, cubic(0.8, 0, 0.2, 1), fps);
        } else {
            throw new Fail("UNKNOWN", id);
        }
    };
    PR.transition = function (seq, clips, id, P, fps, warns) {
        var t = PR.ph(seq), cut = PR.findCut(seq, clips, t, fps);
        if (P.sfx && (cut.A || cut.B)) { try { PR.sfx(seq, { file: P.sfx.file, dur: P.sfx.dur }, warns, Math.max(0, cut.t - (P.sfx.pk || 0))); } catch (eS) { warns.push("SFX_SKIP"); } }
        // Kameradan taşınan dinamik geçişler: A klibi çıkış, B klibi giriş hareketi (kesmeye hizalı)
        if (inArr(AE.CAM_DYN, id)) {
            if (!cut.A && !cut.B) { throw new Fail("NO_CUT"); }
            var Q = { power: P.power || 2, dur: P.dur, spinDur: P.dur * 1.6 + 0.3 };
            if (cut.A) { Q.mode = "out"; Q.cutT = cut.A.end.seconds; PR.camDyn(seq, cut.A, id, Q, fps, warns); }
            if (cut.B) { Q.mode = "in"; Q.cutT = cut.B.start.seconds; PR.camDyn(seq, cut.B, id, Q, fps, warns); }
            if (!cut.A || !cut.B) { warns.push("NO_PAIR"); }
            return 1;
        }
        if (cut.A || cut.B) {
            if (cut.A) { PR.transHalf(seq, cut.A, id, P, true, cut.A.end.seconds, fps, warns); }
            if (cut.B) { PR.transHalf(seq, cut.B, id, P, false, cut.B.start.seconds, fps, warns); }
            if (!cut.A || !cut.B) { warns.push("NO_PAIR"); }
            return 1;
        }
        var X = PR.clipAt(seq, clips, t);
        if (X && t > X.start.seconds + 1 / fps && t < X.end.seconds - 1 / fps) {
            PR.transInClip(seq, X, id, P, t, fps, warns);
            warns.push("IN_CLIP");
            return 1;
        }
        throw new Fail("NO_CUT");
    };

    // ---- Premiere hız: API hız değişimine izin vermiyor -> marker + (isteğe bağlı) sarsıntı ----
    PR.speedPreset = function (seq, clip, P, fps, warns) {
        var F = P.fast / 100, S = P.slow / 100, h = P.trans / 2;
        var a = (P.id === "f2s") ? F : S, b = (P.id === "f2s") ? S : F;
        var tP = clamp(seq.getPlayerPosition().seconds, clip.start.seconds + h, clip.end.seconds - h);
        var pts = [[clip.start.seconds, a], [tP - h, a], [tP + h, b]];
        var remapped = PR.remap(clip, [[tP - h, a * 100], [tP + h, b * 100]]);
        if (remapped) { warns.push("PR_REMAP_OK"); }
        if (!remapped) try {
            for (var i = 0; i < pts.length; i++) {
                var mk = seq.markers.createMarker(pts[i][0]);
                var pct = Math.round(pts[i][1] * 100);
                mk.name = "Moraj " + pct + "%";
                mk.comments = "TR: Klibe sağ tık > Show Clip Keyframes > Time Remapping > Speed. Bu noktada hızı %" + pct + " yap, keyframe'i ikiye ayırıp aradaki geçişi yumuşat.\nEN: Right-click clip > Show Clip Keyframes > Time Remapping > Speed. Set " + pct + "% here and split/smooth the keyframe.";
                try { mk.setColorByIndex(i === 0 ? 1 : 3, 0); } catch (eC) { }
            }
        } catch (eM) { warns.push("NO_MARKERS"); }
        if (P.shake) {
            var c = PR.ctx(seq, clip), fastStart = (P.id === "f2s") ? c.cs : tP - h, fastEnd = (P.id === "f2s") ? tP + h : c.ce - 1 / fps;
            var base = c.sc.isTimeVarying() ? c.bs : c.bs * 1.06, ampN = 22 / seq.frameSizeHorizontal * (c.W === 1 ? 1 : seq.frameSizeHorizontal), pp = [], sp = [];
            for (var t = fastStart; t <= fastEnd + 0.0001; t += 1 / fps) {
                var u = (t - fastStart) / Math.max(0.001, fastEnd - fastStart), k = (P.id === "f2s") ? 1 - u : u;
                var m = PR.mt(clip, t);
                pp.push([m, [c.bp[0] + nz(t, 7, 1.1) * ampN * k, c.bp[1] + nz(t, 6.3, 3.7) * ampN * k * 0.8]]);
                sp.push([m, base * (1 + 0.06 * k)]);
            }
            if (pp.length > 1) { PR.setKeys(c.pos, pp, 0); PR.setKeys(c.sc, sp, 0); }
        }
        if (P.stabilize) { warns.push(PR.addFx(seq, clip, [["Warp Stabilizer", "Warp Sabitleyici", "Çarpıtma Sabitleyici"], "AE.ADBE SubspaceStabilizer"]) ? "WARP_NEST" : "NO_QE_WARP"); }
        if (!remapped) { warns.push("PR_RAMP_MARKERS"); }
    };

    // ---- Premiere: sinematik yazılar (Motion/Opacity + Gaussian Blur) ----
    PR.cine = function (seq, clip, id, P, fps, warns) {
        var S = P.spec, c = PR.ctx(seq, clip), s0 = PR.startAt(seq, clip, fps);
        var D = Math.min(S.T, (c.ce - s0) / (P.mode === "both" ? 2.05 : 1));
        var i0 = PR.mt(clip, s0), o1 = PR.mt(clip, c.ce) - 1 / fps, o0 = o1 - D;
        if (P.mode === "out") { o0 = i0; }
        var k = seq.frameSizeVertical / 1080, gb = null, simplified = false;
        var get = function (key) {
            if (key === "scale" || key === "tscale") { return { p: c.sc, m: function (v) { return c.bs * v; } }; }
            if (key === "y") { return { p: c.pos, m: function (v) { return c.off(0, v * 0.07); } }; }
            if (key === "x") { return { p: c.pos, m: function (v) { return c.off(v * 0.07, 0); } }; }
            if (key === "rot") { return { p: c.rot, m: function (v) { return c.br + v; } }; }
            if (key === "opacity" || key === "topacity") { return c.op ? { p: c.op, m: function (v) { return c.bo * v; } } : null; }
            if (key === "blur") {
                if (!gb) { gb = PR.addFx(seq, clip, PR.FX_BLUR); if (!gb) { warns.push("NO_QE_FX"); gb = false; } }
                return gb ? { p: gb.properties[0], m: function (v) { return v * k; } } : null;
            }
            simplified = true;
            return null;
        };
        var keys = function (g, t0, pts, e) {
            for (var j = 0; j + 1 < pts.length; j++) {
                PR.tween(g.p, t0 + pts[j][0] * D, t0 + pts[j + 1][0] * D, g.m(pts[j][1]), g.m(pts[j + 1][1]), PR.EASE[e] || "easy", false, fps);
            }
        };
        var done = {};
        for (var i = 0; i < S.tracks.length; i++) {
            var tr = S.tracks[i], kk = tr.k;
            if (kk === "tscale") { kk = "scale"; } if (kk === "topacity") { kk = "opacity"; }
            if (done[kk]) { continue; }
            var g = get(tr.k);
            if (!g) { continue; }
            done[kk] = true;
            if (P.mode !== "out") { keys(g, i0, tr.i, tr.e); }
            if (P.mode !== "in") { keys(g, o0, (P.mode === "both" && tr.ob) ? tr.ob : tr.o, tr.eo || tr.e); }
        }
        if (simplified || S.echo) { warns.push("PR_CINE_SIMPLE"); }
    };
    // AE influence adları -> Premiere örnekleme eğrileri
    PR.EASE = { easy: "easy", kin: "kin", kinStrong: "kinStrong", decel: "decel", accel: "accel", linear: "linear", glide: "glide" };

    // ---- Premiere wipe: gerçek Premiere geçişleri (QE) ----
    PR.WIPE_NAMES = {
        wipe_left: [["Wipe", "Silme", "Sil"], /^(wipe|sil(me)?)$/i],
        wipe_right: [["Wipe", "Silme", "Sil"], /^(wipe|sil(me)?)$/i],
        clock_wipe: [["Clock Wipe", "Saat Silme", "Saat Yönünde Silme"], /clock|saat/i],
        blinds: [["Venetian Blinds", "Jaluzi", "Venedik Panjuru", "Panjur"], /venetian|jaluzi|panjur/i],
        fluid_wipe: [["Gradient Wipe", "Degrade Silme", "Gradyan Silme", "Wipe", "Silme"], /gradient|degrade|gradyan/i],
        grunge_wipe: [["Paint Splatter", "Boya Sıçraması", "Random Wipe", "Rastgele Silme", "Wipe"], /splatter|sıçra|random|rastgele/i]
    };
    PR.findTransition = function (id) {
        var spec = PR.WIPE_NAMES[id], tr = null, i;
        for (i = 0; i < spec[0].length && !tr; i++) { try { tr = qe.project.getVideoTransitionByName(spec[0][i]); } catch (e) { tr = null; } }
        if (!tr) {
            try {
                var list = qe.project.getVideoTransitionList();
                for (i = 0; i < list.length && !tr; i++) {
                    var nm = list[i].name || String(list[i]);
                    if (spec[1].test(nm)) { tr = qe.project.getVideoTransitionByName(nm); }
                }
            } catch (e2) { }
        }
        return tr;
    };
    PR.tc = function (sec, fps, sep) {
        var f = Math.round(sec * fps), r = Math.round(fps), ff = f % r, s = Math.floor(f / r);
        var p2 = function (n) { return (n < 10 ? "0" : "") + n; };
        return "00" + sep + "00" + sep + p2(s) + sep + p2(ff);
    };
    PR.wipe = function (seq, clips, id, P, fps, warns) {
        var t = PR.ph(seq), cut = PR.findCut(seq, clips, t, fps);
        if (!cut.A && !cut.B) { throw new Fail("NO_CUT"); }
        var tr = null;
        try { app.enableQE(); tr = PR.findTransition(id); } catch (e) { tr = null; }
        if (!tr) { throw new Fail("PR_NEED_QE"); }
        var tries = [];
        if (cut.A) { tries.push([cut.A, false]); }
        if (cut.B) { tries.push([cut.B, true]); }
        var seps = [";", ":"], ok = false;
        for (var i = 0; i < tries.length && !ok; i++) {
            var it = PR.qeItem(seq, tries[i][0]);
            if (!it) { continue; }
            for (var s = 0; s < seps.length && !ok; s++) {
                var dur = PR.tc(P.dur, fps, seps[s]), zero = PR.tc(0, fps, seps[s]);
                try { it.addTransition(tr, tries[i][1], dur, zero, 0.5, false, true); ok = true; } catch (e1) { }
                if (!ok) { try { it.addTransition(tr, tries[i][1], dur, zero, tries[i][1] ? 0 : 1, true, true); ok = true; warns.push("PR_WIPE_SINGLE"); } catch (e2) { } }
            }
        }
        if (!ok) { throw new Fail("PR_WIPE_FAIL"); }
        if (id === "fluid_wipe" || id === "grunge_wipe" || id === "wipe_left") { warns.push("PR_WIPE_EDIT"); }
        if (!cut.A || !cut.B) { warns.push("NO_PAIR"); }
        return 1;
    };

    // ---- Premiere Time Remapping (deneysel): Speed parametresine keyframe ----
    PR.remap = function (clip, pts) {
        var comp = null, i;
        for (i = 0; i < clip.components.numItems; i++) {
            var c = clip.components[i];
            if (c && (/time ?remap|zaman.*(yeniden|eşle|haritala)/i.test(c.displayName || "") || /TimeRemap|Time Remap/i.test(c.matchName || ""))) { comp = c; break; }
        }
        if (!comp || !comp.properties || !comp.properties.numItems) { return false; }
        var sp = comp.properties[0];
        try {
            var cur = sp.getValue(), unit = (typeof cur === "number" && cur > 0 && cur < 5) ? 0.01 : 1;
            sp.setTimeVarying(true);
            for (i = 0; i < pts.length; i++) {
                var m = PR.mt(clip, pts[i][0]);
                sp.addKey(m);
                sp.setValueAtKey(m, pts[i][1] * unit, i === pts.length - 1);
                try { sp.setInterpolationTypeAtKey(m, 5, false); } catch (e1) { }
            }
            var ks = sp.getKeys();
            return !!(ks && ks.length >= pts.length);
        } catch (e) { return false; }
    };

    // ---- Premiere ses efekti: boş bir ses kanalına imleçte ekle ----
    PR.findPI = function (bin, path) {
        for (var i = 0; i < bin.children.numItems; i++) {
            var c = bin.children[i];
            try { if (c.type === ProjectItemType.BIN) { var r = PR.findPI(c, path); if (r) { return r; } } else if (c.getMediaPath && String(c.getMediaPath()).replace(/\\/g, "/") === path) { return c; } } catch (e) { }
        }
        return null;
    };
    PR.bin = function (name) {
        var root = app.project.rootItem;
        for (var i = 0; i < root.children.numItems; i++) { var c = root.children[i]; if (c.type === ProjectItemType.BIN && c.name === name) { return c; } }
        return root.createBin(name);
    };
    PR.sfx = function (seq, P, warns, at) {
        var f = new File(P.file);
        if (!f.exists) { throw new Fail("SFX_MISSING", P.file); }
        var path = String(f.fsName).replace(/\\/g, "/"), pi = PR.findPI(app.project.rootItem, path);
        if (!pi) {
            var bin = PR.bin("Moraj SFX");
            app.project.importFiles([f.fsName], true, bin, false);
            pi = PR.findPI(app.project.rootItem, path);
        }
        if (!pi) { throw new Fail("SFX_IMPORT"); }
        var t = (at === undefined) ? PR.ph(seq) : at, d = P.dur || 1, tr = null, i, k;
        if (t < 0) { t = 0; }
        for (i = 0; i < seq.audioTracks.numTracks && !tr; i++) {
            var A = seq.audioTracks[i], free = true;
            try { if (A.isLocked && A.isLocked()) { continue; } } catch (eL) { }
            for (k = 0; k < A.clips.numItems; k++) {
                var c = A.clips[k];
                if (c.start.seconds < t + d && c.end.seconds > t) { free = false; break; }
            }
            if (free) { tr = A; }
        }
        if (!tr) { tr = seq.audioTracks[seq.audioTracks.numTracks - 1]; warns.push("SFX_OVERWRITE"); }
        var ok = false;
        try { tr.overwriteClip(pi, t); ok = true; } catch (e1) { }
        if (!ok) { try { var tm = new Time(); tm.seconds = t; tr.overwriteClip(pi, tm.ticks); ok = true; } catch (e2) { } }
        if (!ok) { throw new Fail("SFX_IMPORT"); }
        return 1;
    };
    PR.run = function (P) {
        var seq = app.project.activeSequence;
        if (!seq) { throw new Fail("NO_SEQ"); }
        if (P.cat === "loc" || P.cat === "track" || P.cat === "bg" || P.cat === "look") { throw new Fail("AE_ONLY"); }
        if (P.cat === "sfx") { var w0 = []; return { n: PR.sfx(seq, P, w0), warns: w0 }; }
        var sel = seq.getSelection(), clips = [], i;
        for (i = 0; i < sel.length; i++) {
            var it = sel[i];
            try { if (it && it.mediaType === "Video" && it.components && it.start && it.end && it.projectItem) { clips.push(it); } } catch (eS) { }
        }
        if (!clips.length && P.cat !== "trans") { throw new Fail("NO_CLIP"); }
        var fps = PR.fps(seq), warns = [], n = 0, sfxDone = false;
        if (P.cat === "trans" && inArr(AE.WIPES, P.id)) { return { n: PR.wipe(seq, clips, P.id, P, fps, warns), warns: warns }; }
        if (P.cat === "trans") { return { n: PR.transition(seq, clips, P.id, P, fps, warns), warns: warns }; }
        for (i = 0; i < clips.length; i++) {
            if (P.cat === "text" && P.boxed) { warns.push("PR_BOX"); }
            if (P.cat === "text" && P.spec) { PR.cine(seq, clips[i], P.id, P, fps, warns); }
            else if (P.cat === "text") { PR.textPreset(seq, clips[i], P.id, P, fps, warns); }
            else if (P.cat === "camera") {
                var cw = PR.cameraPreset(seq, clips[i], P.id, P, fps, warns);
                if (P.sfx && cw && cw.ph && !sfxDone) {
                    sfxDone = true;
                    for (var sk = 0; sk < cw.ph.length; sk++) {
                        try { PR.sfx(seq, { file: P.sfx.file, dur: P.sfx.dur }, warns, Math.max(0, cw.ph[sk][0] + cw.d * 0.4 - (P.sfx.pk || 0))); } catch (eS) { warns.push("SFX_SKIP"); break; }
                    }
                }
            }
            else if (P.cat === "speed") { PR.speedPreset(seq, clips[i], P, fps, warns); }
            n++;
        }
        return { n: n, warns: warns };
    };

    // ------------------------------------------------------------------
    function uniq(a) { var r = []; for (var i = 0; i < a.length; i++) { if (!inArr(r, a[i])) { r.push(a[i]); } } return r; }
    function run(P) {
        try {
            var res;
            if (APP === "aftereffects") { res = AE.run(P); }
            else if (APP === "premierepro") { res = PR.run(P); }
            else { return "ERR|HOST|" + APP; }
            return "OK|" + res.n + "|" + uniq(res.warns).join(",");
        } catch (e) {
            if (e instanceof Fail) { return "ERR|" + e.code + "|" + e.detail; }
            return "ERR|EX|" + String(e) + (e.line ? " (line " + e.line + ")" : "");
        }
    }
    return { run: run, ping: function () { return APP; }, version: "3.5.0" };
})();
