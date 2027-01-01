/*
 * FLUX v4.0 (eski adı Moraj) - After Effects & Premiere Pro host engine (ExtendScript / ES3)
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
    // asp her iki yönde de geçerli: dikey (9:16) karede uzun kenar/kısa kenar oranı kullanılır
    function cover(deg, asp) { var r = deg * Math.PI / 180; if (asp < 1) { asp = 1 / asp; } return Math.abs(Math.cos(r)) + asp * Math.abs(Math.sin(r)); }

    // ---- Kapsama geometrisi (her en-boy oranı, her katman boyutu) ----
    // G = { c: kadrajın 4 köşesi (dönme/ölçek merkezine göre, ekran pikseli), a, b: içeriğin yarı genişlik/yüksekliği,
    //       ox, oy: içerik merkezinin dönme merkezine göre kayması }   (hepsi mevcut/temel ölçekte)
    function geoRect(W, H, px, py, cw, ch, ox, oy) {
        return { c: [[-px, -py], [W - px, -py], [W - px, H - py], [-px, H - py]], a: cw / 2, b: ch / 2, ox: ox || 0, oy: oy || 0 };
    }
    function gSide(q, o, a) {
        if (q > 1e-9) { return (o + a) > 1e-6 ? q / (o + a) : 1e6; }
        if (q < -1e-9) { return (a - o) > 1e-6 ? -q / (a - o) : 1e6; }
        return 0;
    }
    // İçerik deg derece döndürülüp (dx, dy) kaydırıldığında kadrajı boşluksuz örtmesi için gereken en küçük ölçek katsayısı
    function need(G, deg, dx, dy) {
        var r = deg * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r), k = 0, i, x, y;
        for (i = 0; i < G.c.length; i++) {
            x = G.c[i][0] - (dx || 0); y = G.c[i][1] - (dy || 0);
            k = Math.max(k, gSide(x * cs + y * sn, G.ox, G.a), gSide(-x * sn + y * cs, G.oy, G.b));
        }
        return k;
    }
    function gList(G) { return (G && G.c) ? [G] : (G || []); }
    // Temel duruma (deg0) göre gereken ek ölçek (>= 1). Katman kadrajı zaten örtmüyorsa (bilerek küçültülmüş) oran korunur.
    function coverK(G, deg, deg0, dx, dy) {
        var L = gList(G), k = 1, i;
        for (i = 0; i < L.length; i++) { k = Math.max(k, need(L[i], deg, dx, dy) / Math.max(1, need(L[i], deg0 || 0, 0, 0))); }
        return k;
    }
    // Efekt uzayı (Transform/Offset efekti katmanın içinde çalışır, katman sınırında kırpılır):
    // örtülmesi gereken bölge = kadraj ∩ katman; dönme merkezi = katman merkezi
    function clipG(G, rotated) {
        var L = gList(G), R = [], i;
        for (i = 0; i < L.length; i++) {
            var g = L[i], x0 = g.ox - g.a, x1 = g.ox + g.a, y0 = g.oy - g.b, y1 = g.oy + g.b;
            if (!rotated) { x0 = Math.max(x0, g.c[0][0]); x1 = Math.min(x1, g.c[2][0]); y0 = Math.max(y0, g.c[0][1]); y1 = Math.min(y1, g.c[2][1]); }
            if (x1 - x0 < 1 || y1 - y0 < 1) { x0 = g.ox - g.a; x1 = g.ox + g.a; y0 = g.oy - g.b; y1 = g.oy + g.b; }
            R.push({ c: [[x0 - g.ox, y0 - g.oy], [x1 - g.ox, y0 - g.oy], [x1 - g.ox, y1 - g.oy], [x0 - g.ox, y1 - g.oy]], a: g.a, b: g.b, ox: 0, oy: 0 });
        }
        return R;
    }
    // Kaydırmayı, verilen ölçekte (k) kenar boşluğu bırakmayacak kadar kısaltır: [dx, dy] döner
    function fitShift(G, k, deg, deg0, dx, dy) {
        if (coverK(G, deg, deg0, dx, dy) <= k + 1e-6) { return [dx, dy]; }
        var lo = 0, hi = 1, j;
        for (j = 0; j < 24; j++) { var m = (lo + hi) / 2; if (coverK(G, deg, deg0, dx * m, dy * m) <= k) { lo = m; } else { hi = m; } }
        return [dx * lo, dy * lo];
    }
    // Döndür + ölçek kare kare: ang(u) temel açıya eklenen derece, z(u) tasarım ölçeği; ölçek = max(z, kapsama).
    // Kareler arası doğrusal ara değerde de boşluk kalmasın diye her anahtar komşu aralığın en kötü kapsamasını alır.
    function rsPlan(G, n, angF, zF, deg0) {
        var out = [], ks = [], i, j, S;
        var cv = function (u) { return coverK(G, deg0 + angF(u), deg0); };
        // Aralık başına alt örnek: en az 5, hızlı dönüşte ~1.5° adım
        var sub = function (i0) { return Math.min(240, Math.max(5, Math.ceil(Math.abs(angF((i0 + 1) / n) - angF(i0 / n)) / 1.5))); };
        var pin = function (i0) { return (i0 === 0 || i0 === n) && Math.abs(angF(i0 / n) % 360) < 1e-6; };
        for (i = 0; i <= n; i++) {
            var k = cv(i / n);
            if (i > 0) { S = sub(i - 1); for (j = 1; j < S; j++) { k = Math.max(k, cv((i - j / S) / n)); } }
            if (i < n) { S = sub(i); for (j = 1; j < S; j++) { k = Math.max(k, cv((i + j / S) / n)); } }
            if (k > 1.0001) { k += 0.008; }
            ks.push(k);
        }
        // Uçta açı 0/360 ise kullanıcının ölçeği aynen geri gelir (k = 1); komşu anahtar, doğrusal geçişte boşluk kalmayacak kadar büyütülür
        var fixEnd = function (e, nb) {
            ks[e] = 1;
            var a = Math.min(e, nb); S = sub(a);
            for (j = 1; j < S; j++) {
                var f = j / S, c = cv((nb + (e - nb) * f) / n);
                if (c > 1) { ks[nb] = Math.max(ks[nb], 1 + (c - 1) / (1 - f) + 0.008); }
            }
        };
        if (n >= 1 && pin(0)) { fixEnd(0, 1); }
        if (n >= 1 && pin(n)) { fixEnd(n, n - 1); }
        for (i = 0; i <= n; i++) { out.push([angF(i / n), Math.max(zF ? zF(i / n) : 1, ks[i])]); }
        return out;
    }
    // Parçalı eğri: pts [[u, v], ...], her parçada aynı eğri
    function pwF(pts, cv) {
        return function (u) {
            if (u <= pts[0][0]) { return pts[0][1]; }
            for (var j = 0; j + 1 < pts.length; j++) {
                var a = pts[j], b = pts[j + 1];
                if (u <= b[0]) { return a[1] + (b[1] - a[1]) * cv((u - a[0]) / Math.max(1e-6, b[0] - a[0])); }
            }
            return pts[pts.length - 1][1];
        };
    }
    // Çözünürlük birimi: 1920x1080 alanına göre (dikey 1080x1920 = 1, 4K = 2, 1080x1080 = 0.75)
    function resU(W, H) { return Math.sqrt(Math.max(1, W * H)) / 1440; }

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
        var nm = AE.addFx(L, "ADBE Radial Blur", "FLUX Zoom Blur");
        try { AE.fxp(L, nm, "ADBE Radial Blur-0003", /^(type|tür|tip)/i).setValue(typeZoom === false ? 1 : 2); } catch (e) { }
        return nm;
    };
    AE.radialAmt = function (L, nm) { return AE.fxp(L, nm, "ADBE Radial Blur-0001", /amount|miktar/i); };
    AE.textH = function (L) {
        try { var r = L.sourceRectAtTime(L.inPoint, false); if (r.height > 1) { return r.height; } } catch (e) { }
        return 80;
    };
    AE.textStr = function (L) {
        try { return String(L.property("ADBE Text Properties").property("ADBE Text Document").value.text); } catch (e) { return "FLUX"; }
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

    AE.TEXT_ONLY = ["fade_up", "blur_in", "pop", "typewriter", "word_slide", "rise_line", "tracking", "random", "drop_in", "spin_in", "mask_reveal", "glitch", "cine_title", "echo_zoom", "bl_slash", "bl_gather", "bl_unfold", "bl_dive", "bl_glint"];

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
        var nm = "FLUX " + id, res = null, sg = pc.strong;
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
            m.name = "FLUX Mask";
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
            var gb = AE.addFx(L, "ADBE Gaussian Blur 2", "FLUX Blur");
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
        var ds = AE.addFx(L, "ADBE Drop Shadow", "FLUX RGB");
        try { AE.fxp(L, ds, "ADBE Drop Shadow-0001", /colou?r|renk/i).setValue([0, 0.9, 1, 1]); } catch (e1) { }
        try { AE.fxp(L, ds, "ADBE Drop Shadow-0003", /direction|yön/i).setValue(90); } catch (e2) { }
        try { AE.fxp(L, ds, "ADBE Drop Shadow-0005", /softness|yumuşaklık/i).setValue(0); } catch (e3) { }
        var dist = AE.fxp(L, ds, "ADBE Drop Shadow-0004", /distance|uzaklık|mesafe/i);
        var skew = null;
        if (L instanceof TextLayer) { var si = AE.newAnim(L, "FLUX Glitch Skew", [["ADBE Text Skew", 0]]); skew = AE.aprop(L, si, "ADBE Text Skew"); }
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
    // Katmanın ekrandaki dikdörtgeni (2D, ebeveynsiz varsayım): kompozisyondan farklı boyutlu / ölçekli footage dahil
    AE.geo = function (comp, L, t) {
        var W = comp.width, H = comp.height, lw = W, lh = H, s = [100, 100], p = [W / 2, H / 2], a = null;
        try { if (L.width > 0 && L.height > 0) { lw = L.width; lh = L.height; } } catch (e0) { }
        try { var v = AE.tf(L, "ADBE Scale").valueAtTime(t, false); if (isArr(v)) { s = v; } } catch (e1) { }
        try { var q = AE.tf(L, "ADBE Position").valueAtTime(t, false); if (isArr(q)) { p = q; } } catch (e2) { }
        try { a = AE.tf(L, "ADBE Anchor Point").valueAtTime(t, false); } catch (e3) { a = null; }
        if (!isArr(a)) { a = [lw / 2, lh / 2]; }
        var sx = Math.abs(s[0]) / 100, sy = Math.abs(s[1]) / 100;
        if (!(sx > 0)) { sx = 1; } if (!(sy > 0)) { sy = 1; }
        return geoRect(W, H, p[0], p[1], lw * sx, lh * sy, (lw / 2 - a[0]) * sx, (lh / 2 - a[1]) * sy);
    };
    // Katmanın üzerindeki Transform/Offset efektleri için (katman uzayı; katman pikseli = ekran pikseli / ölçek)
    AE.fxGeo = function (comp, L, t) {
        var g = AE.geo(comp, L, t), rot = 0, s = [100, 100];
        try { rot = AE.tf(L, "ADBE Rotate Z").valueAtTime(t, false) || 0; } catch (e) { rot = 0; }
        try { var v = AE.tf(L, "ADBE Scale").valueAtTime(t, false); if (isArr(v)) { s = v; } } catch (e1) { }
        var R = clipG(g, Math.abs(rot % 360) > 0.01)[0], sx = Math.abs(s[0]) / 100 || 1, sy = Math.abs(s[1]) / 100 || 1, i;
        for (i = 0; i < 4; i++) { R.c[i] = [R.c[i][0] / sx, R.c[i][1] / sy]; }
        R.a /= sx; R.b /= sy;
        return R;
    };
    // Kadrajın katman pikseli cinsinden boyutu (efekt parametreleri bu uzayda)
    AE.frameInLayer = function (comp, L, t) {
        var s = [100, 100];
        try { var v = AE.tf(L, "ADBE Scale").valueAtTime(t, false); if (isArr(v)) { s = v; } } catch (e) { }
        return [comp.width / (Math.abs(s[0]) / 100 || 1), comp.height / (Math.abs(s[1]) / 100 || 1)];
    };
    // Kare kare döndür + ölçek (kapsama garantili). rotP/scP katman ya da Transform efekti olabilir.
    AE.rsKeys = function (comp, rotP, scP, t0, t1, angF, zF, G, br, bs) {
        var fd = comp.frameDuration, n = Math.max(2, Math.ceil((t1 - t0) / fd - 1e-6)), plan = rsPlan(G, n, angF, zF, br), ts = [], rv = [], sv = [], i;
        for (i = 0; i <= n; i++) { ts.push(t0 + (t1 - t0) * i / n); rv.push(br + plan[i][0]); sv.push(mul(bs, plan[i][1])); }
        AE.sampled(rotP, ts, rv); AE.sampled(scP, ts, sv);
    };
    AE.spinKeys = function (comp, L, t0, t1, a0, a1, cv, z0, z1) {
        var rot = AE.tf(L, "ADBE Rotate Z"), sc = AE.tf(L, "ADBE Scale");
        var br = rot.valueAtTime(t0, false), bs = sc.valueAtTime(t0, false), G = AE.geo(comp, L, t0);
        var zF = (z0 === undefined) ? null : function (u) { return z0 + (z1 - z0) * cv(u); };
        AE.rsKeys(comp, rot, sc, t0, t1, function (u) { return a0 + (a1 - a0) * cv(u); }, zF, G, br, bs);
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
        for (i = AE.fx(L).numProperties; i >= 1; i--) { e = AE.fx(L).property(i); if (e && /^(FLUX|Moraj) Blur Move/.test(e.name)) { try { e.remove(); } catch (x) { } } }
        var nm = AE.addFx(L, "ADBE Geometry2", "FLUX Blur Move");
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
                var zb = id === "spin_zoom" ? 1.8 : 1.8 + 0.4 * I, big = mul(bs, zb);
                if (out) { AE.tween(amt, t0, t0 + d, 0, 30 + 15 * I, AE.INF.accel); } else { AE.tween(amt, t0, t0 + d, 30 + 15 * I, 0, AE.INF.decel); }
                if (id === "spin_zoom") {
                    // Dönerken köşeler boş kalmasın: dönüş + ölçek kare kare, ölçek = max(tasarım, kapsama)
                    if (out) { AE.spinKeys(comp, L, t0, t0 + d, 0, 20 * I, curve("accel", false), 1, zb); } else { AE.spinKeys(comp, L, t0, t0 + d, -20 * I, 0, curve("decel", false), zb, 1); }
                } else if (out) { AE.tween(sc, t0, t0 + d, bs, big, AE.INF.accel); } else { AE.tween(sc, t0, t0 + d, big, bs, AE.INF.decel); }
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
                    // Transform efekti katman uzayında: kapsama = kadraj ∩ katman (her en-boy oranı / footage boyutu)
                    var a = 5 + 3 * I, FG = AE.fxGeo(comp, L, t0), cvk = curve("kin", false);
                    var angS = pwF([[0, 0], [0.25, -a], [0.55, a * 0.6], [0.8, -a * 0.2], [1, 0]], cvk);
                    var zS = pwF([[0, 1], [0.25, coverK(FG, a, 0) + 0.02], [0.8, 1.04], [1, 1]], cvk);
                    AE.rsKeys(comp, grt, gs, t0, t0 + d, function (u) { return angS(out ? 1 - u : u); }, function (u) { return zS(out ? 1 - u : u); }, FG, 0, 100);
                } else {
                    // Sarsıntı: genlik çözünürlüğe göre (dikeyde de aynı şiddet), her an ölçeğin örttüğü kadarla sınırlı
                    var gp = AE.fxp(L, gx, "ADBE Geometry2-0002", /^(position|konum)/i), c0 = gp.valueAtTime(t0, false), rr = rng(11 + k), n2 = Math.max(4, Math.round(d / (comp.frameDuration * 2)));
                    var FL = AE.frameInLayer(comp, L, t0), amp = 0.018 * I * 1920 * resU(FL[0], FL[1]), SG = AE.fxGeo(comp, L, t0);
                    var pk = Math.min(0.3, 0.06 / d), zs = 1.08 + 0.03 * I;
                    // Ölçek ve kaydırma aynı anlarda örneklenir (doğrusal ara değer): kaydırma her an o ölçeğin örttüğü kadarla sınırlı
                    var zT = pwF(out ? [[0, 1], [1 - pk, zs], [1, 1]] : [[0, 1], [pk, zs], [1, 1]], curve("decel", false)), sts = [], svs = [];
                    for (var q = 0; q <= n2; q++) {
                        var u = q / n2, k2 = (1 - u) * (1 - u), tt = t0 + d * (out ? 1 - u : u);
                        var zu = zT(out ? 1 - u : u);
                        if (q === 0 || q === n2) { zu = 1; }
                        sts.push(tt); svs.push(zu * 100);
                        var sh = fitShift(SG, zu, 0, 0, (rr() - 0.5) * 2 * amp * k2, (rr() - 0.5) * 2 * amp * k2 * 0.7);
                        if (q === 0) { sh = [0, 0]; }
                        gp.setValueAtTime(tt, AE.fix(gp, q === n2 ? c0 : add2(c0, sh[0], sh[1])));
                    }
                    if (out) { sts.reverse(); svs.reverse(); }
                    AE.sampled(gs, sts, svs); AE.linearAll(gp, t0, t0 + d);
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
        var bump = function (k) { if (sc.numKeys === 0 && !sc.expression) { sc.setValue(AE.fix(sc, mul(bs, k))); bs = mul(bs, k); return true; } return false; };
        // Kapsama: katmanın ekrandaki gerçek boyutu (comp'tan farklı footage, kullanıcı ölçeği) + çözünürlük birimi
        var G = AE.geo(comp, L, inP), U = resU(comp.width, comp.height);
        var nm, amt;
        if (id === "push_in") {
            AE.tween(sc, inP, outP, bs, mul(bs, 1 + 0.08 * I), e);
        } else if (id === "pull_out") {
            AE.tween(sc, inP, outP, mul(bs, 1 + 0.08 * I), bs, e);
        } else if (id === "drift_left" || id === "drift_right") {
            // Kayma mesafesi çözünürlüğe göre (dikeyde de aynı hız); büyütme kaymayı kenar boşluğu bırakmadan karşılar
            var ps = AE.pos(L), bp = ps.valueAtTime(inP, false), off = 48 * U * I * (id === "drift_left" ? 1 : -1);
            var kd = Math.max(1.03 + 0.03 * I, coverK(G, br, br, off, 0) * 1.004);
            if (!bump(kd)) { off = fitShift(G, 1, br, br, off, 0)[0]; }
            AE.tween(ps, inP, outP, add2(bp, off, 0), add2(bp, -off, 0), e);
        } else if (id === "ken_burns") {
            // Son ölçek dönüşün (dikey karede daha fazla) gerektirdiği kapsamanın altına inmez
            AE.tween(sc, inP, outP, mul(bs, 1.04), mul(bs, Math.max(1.04 + 0.07 * I, coverK(G, br + 1.2 * I, br) * 1.004)), e);
            AE.tween(rot, inP, outP, br, br + 1.2 * I, e);
        } else if (id === "handheld") {
            // Genlik piksel cinsinden çözünürlüğe göre; dönme genliği çözünürlükten bağımsız (amp / U)
            var hA = 5 * I * U;
            AE.slider(L, "Handheld Amp", hA);
            AE.slider(L, "Handheld Freq", 1.2);
            bump(Math.max(1.03 + 0.02 * I, coverK(G, br + 1.5 * 0.25 * I, br, 1.5 * hA, 1.5 * hA) * 1.004));
            AE.pos(L).expression = 'wiggle(effect("Handheld Freq")(1), effect("Handheld Amp")(1), 2, 0.5);';
            AE.tf(L, "ADBE Rotate Z").expression = 'wiggle(effect("Handheld Freq")(1) * 0.7, effect("Handheld Amp")(1) * ' + AE.tstr(0.05 / U) + ', 2, 0.5);';
        } else if (id === "impact") {
            var t = clamp(inP, L.inPoint, outP - 0.1);
            AE.slider(L, "Impact Freq", 16);
            var ampP = AE.slider(L, "Impact Amp", 0);
            var iA = 25 * I * U;
            AE.tween(ampP, t, Math.min(t + d, outP), iA, 0, AE.INF.decel);
            AE.pos(L).expression = 'wiggle(effect("Impact Freq")(1), effect("Impact Amp")(1));';
            sc = AE.tf(L, "ADBE Scale");
            AE.tween(sc, t, Math.min(t + d, outP), mul(bs, Math.max(1.05 + 0.03 * I, coverK(G, br, br, 1.1 * iA, 1.1 * iA) * 1.004)), bs, AE.INF.decel);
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
    AE.TRANS_FX = /^(?:FLUX|Moraj) (Whip|Whip Blur|Zoom Blur|Wipe|Edge|Blur Move)( \d+)?$/;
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
            var off = AE.addFx(X, "ADBE Offset", "FLUX Whip");
            var db = AE.addFx(X, "ADBE Motion Blur", "FLUX Whip Blur");
            try { AE.fxp(X, db, "ADBE Motion Blur-0001", /direction|yön/i).setValue(v[0] !== 0 ? 90 : 0); } catch (e1) { }
            var len = AE.fxp(X, db, "ADBE Motion Blur-0002", /length|uzunluk/i);
            var sh = AE.fxp(X, off, "ADBE Offset-0001", /shift|kaydır|merkez/i);
            // Mesafe ve bulanıklık katman pikselinde, kadrajın katmandaki boyutuna göre (4K / ölçekli / dikey footage)
            var FL = AE.frameInLayer(comp, X, t0), bl = P.blur * resU(FL[0], FL[1]);
            var base = sh.valueAtTime(t0, false), W = Math.min(X.width, FL[0]) * 0.6 * v[0], H = Math.min(X.height, FL[1]) * 0.6 * v[1];
            if (isOut) { AE.tween(sh, t0, t1, base, add2(base, W, H), e); AE.tween(len, t0, t1, 0, bl, e); }
            else { AE.tween(sh, t0, t1, add2(base, -W, -H), base, e); AE.tween(len, t0, t1, bl, 0, e); }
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
            var off = AE.addFx(X, "ADBE Offset", "FLUX Whip");
            var db = AE.addFx(X, "ADBE Motion Blur", "FLUX Whip Blur");
            try { AE.fxp(X, db, "ADBE Motion Blur-0001", /direction|yön/i).setValue(v[0] !== 0 ? 90 : 0); } catch (e1) { }
            var len = AE.fxp(X, db, "ADBE Motion Blur-0002", /length|uzunluk/i);
            var sh = AE.fxp(X, off, "ADBE Offset-0001", /shift|kaydır|merkez/i), base = sh.valueAtTime(t0, false);
            var FL = AE.frameInLayer(comp, X, t0), bl = P.blur * resU(FL[0], FL[1]);
            // Tam katman boyu kadar kaydırma: görüntü kesintisiz sarmalanıp aynı kareye döner
            AE.tween(sh, t0, t1, base, add2(base, X.width * v[0], X.height * v[1]), both);
            AE.tween(len, t0, t, 0, bl, AE.INF.accel); AE.tween(len, t, t1, bl, 0, AE.INF.decel);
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
        for (i = 0; i < mb.length && !added; i++) { try { AE.fx(L).addProperty(mb[i]).name = "FLUX Motion Blur"; added = true; } catch (eM) { } }
        if (!added) { warns.push("NO_PIXEL_MB"); }
        L.motionBlur = true; comp.motionBlur = true;
    };
    AE.speedPreset = function (comp, L, P, warns) {
        var target = L;
        if (P.stabilize) {
            if (!L.canSetTimeRemapEnabled) { throw new Fail("NO_REMAP"); }
            var idx = L.index;
            var pcomp = comp.layers.precompose([idx], L.name + " (FLUX)", false);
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
        var w = AE.textWindow(comp, L, P, S.T), T = w.T, nm = "FLUX " + id;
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
                fx = AE.addFx(L, "ADBE Gaussian Blur 2", "FLUX Blur");
                try { AE.fxp(L, fx, "ADBE Gaussian Blur 2-0003", /repeat|tekrar/i).setValue(1); } catch (e1) { }
                o = { p: AE.fxp(L, fx, "ADBE Gaussian Blur 2-0001", /blurriness|bulanıklık/i), m: function (v) { return v * k; } };
            } else if (key === "tint") {
                fx = AE.addFx(L, "ADBE Tint", "FLUX Shadow");
                try { AE.fxp(L, fx, "ADBE Tint-0002", /white|beyaz/i).setValue([0, 0, 0, 1]); } catch (e2) { }
                o = { p: AE.fxp(L, fx, "ADBE Tint-0003", /amount|miktar/i), m: function (v) { return v; } };
            } else if (key === "sweep") {
                fx = AE.addFx(L, "CC Light Sweep", "FLUX Light Sweep");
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
            } else if (key === "trk" || key === "skew") {
                // v6: harf aralığı / harf eğimi kendi yazı animatöründe
                if (!isText) { throw new Fail("NOT_TEXT"); }
                var am = key === "trk" ? "ADBE Text Tracking Amount" : "ADBE Text Skew";
                var ax = AE.newAnim(L, nm + (key === "trk" ? " Aralık" : " Eğim"), [[am, 0]]);
                o = { p: AE.aprop(L, ax, am), m: function (v) { return v; } };
            } else if (key === "flash") {
                fx = AE.addFx(L, "ADBE Tint", "FLUX Flash");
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
            var ec = AE.addFx(L, "ADBE Echo", "FLUX Echo");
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
    // Wipe'ın katman uzayında görmesi gereken bölge: kadraj ∩ katman (katman pikseli). Katman dönükse tüm katman.
    AE.wipeArea = function (comp, X, t) {
        var lw = comp.width, lh = comp.height, rot = 0, s = [100, 100];
        try { if (X.width > 0 && X.height > 0) { lw = X.width; lh = X.height; } } catch (e0) { }
        try { rot = AE.tf(X, "ADBE Rotate Z").valueAtTime(t, false) || 0; } catch (e1) { rot = 0; }
        try { var v = AE.tf(X, "ADBE Scale").valueAtTime(t, false); if (isArr(v)) { s = v; } } catch (e2) { }
        var g = AE.geo(comp, X, t), sx = Math.abs(s[0]) / 100 || 1, sy = Math.abs(s[1]) / 100 || 1;
        var r = [0, 0, lw, lh];
        if (Math.abs(rot % 360) < 0.01) {
            // ekran (dönme merkezine göre) -> katman pikseli; negatif ölçek (ayna) için kenarlar yer değiştirir
            var L0 = g.ox - g.a, T0 = g.oy - g.b;
            var xa = (g.c[0][0] - L0) / sx, xb = (g.c[2][0] - L0) / sx, ya = (g.c[0][1] - T0) / sy, yb = (g.c[2][1] - T0) / sy;
            if (s[0] < 0) { xa = lw - xa; xb = lw - xb; } if (s[1] < 0) { ya = lh - ya; yb = lh - yb; }
            var q = [Math.max(0, Math.min(xa, xb)), Math.max(0, Math.min(ya, yb)), Math.min(lw, Math.max(xa, xb)), Math.min(lh, Math.max(ya, yb))];
            if (q[2] - q[0] >= 1 && q[3] - q[1] >= 1) { r = q; }
        }
        return { r: r, lw: lw, lh: lh, w: r[2] - r[0], h: r[3] - r[1], D: Math.sqrt((r[2] - r[0]) * (r[2] - r[0]) + (r[3] - r[1]) * (r[3] - r[1])) };
    };
    // Linear Wipe tamamlanma aralığı: kenar yalnızca görünen bölgeyi tarasın (katman kadrajdan büyükse ölü süre olmasın)
    AE.wipeRange = function (Z, ang, fth) {
        var a = ang * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a);
        var pr = function (R) { var v = [R[0] * dx + R[1] * dy, R[2] * dx + R[1] * dy, R[2] * dx + R[3] * dy, R[0] * dx + R[3] * dy]; return [Math.min(v[0], v[1], v[2], v[3]), Math.max(v[0], v[1], v[2], v[3])]; };
        var P = pr([0, 0, Z.lw, Z.lh]), F = pr(Z.r), sp = Math.max(1, P[1] - P[0]), pad = fth / sp * 100 + 0.5;
        var c0 = (F[0] - P[0]) / sp * 100 - pad, c1 = (F[1] - P[0]) / sp * 100 + pad;
        return [c0 <= 0.5 ? 0 : clamp(c0, 0, 100), c1 >= 99.5 ? 100 : clamp(c1, 0, 100)];
    };
    AE.wipeFx = function (comp, X, id, t0, t1, reveal) {
        // reveal=false: X kayboluyor (0->100); reveal=true: X beliriyor (100->0)
        // Ölçüler: kadrajın katmandaki görünen bölgesine göre. Köşegen (D) birimi: 1920x1080 ile 9:16 aynı piksel görünümü verir.
        var c0 = reveal ? 100 : 0, c1 = reveal ? 0 : 100, e = [70, 70], nm, prm, Z = AE.wipeArea(comp, X, t0), k = Z.D / 2203;
        AE.clearTrans(X, t0, t1);
        if (id === "clock_wipe") {
            nm = AE.addFx(X, "ADBE Radial Wipe", "FLUX Wipe");
            prm = AE.fxp(X, nm, "ADBE Radial Wipe-0001", /completion|tamamlan/i);
            try { AE.fxp(X, nm, "ADBE Radial Wipe-0004", /^wipe$|silme/i).setValue(reveal ? 2 : 1); } catch (e1) { }
            try { AE.fxp(X, nm, "ADBE Radial Wipe-0005", /feather|geçiş yumuşa|tüy/i).setValue(19.2 * k); } catch (e2) { }
            // Merkez: kadrajın ortası (katman kadrajdan farklı boyutta / kaydırılmışsa da)
            try { AE.fxp(X, nm, "ADBE Radial Wipe-0003", /wipe center|silme merkezi|merkez/i).setValue([(Z.r[0] + Z.r[2]) / 2, (Z.r[1] + Z.r[3]) / 2]); } catch (e2b) { }
        } else if (id === "blinds") {
            nm = AE.addFx(X, "ADBE Venetian Blinds", "FLUX Wipe");
            prm = AE.fxp(X, nm, "ADBE Venetian Blinds-0001", /completion|tamamlan/i);
            // Dikey karede yön 90° döner ve şerit genişliği uzun kenara göre: her oranda ~10 şerit, aynı görünüm
            try { AE.fxp(X, nm, "ADBE Venetian Blinds-0002", /direction|yön/i).setValue(Z.h > Z.w * 1.05 ? 110 : 20); } catch (e3) { }
            try { AE.fxp(X, nm, "ADBE Venetian Blinds-0003", /width|genişlik/i).setValue(Math.max(Z.w, Z.h) / 10); } catch (e4) { }
            try { AE.fxp(X, nm, "ADBE Venetian Blinds-0004", /feather|tüy/i).setValue(7.68 * k); } catch (e5) { }
        } else {
            var left = (id === "wipe_left");
            nm = AE.addFx(X, "ADBE Linear Wipe", "FLUX Wipe");
            prm = AE.fxp(X, nm, "ADBE Linear Wipe-0001", /completion|tamamlan/i);
            var ang = (left !== reveal) ? 270 : 90;
            if (id === "fluid_wipe" || id === "grunge_wipe") { ang = reveal ? 260 : 80; }
            try { AE.fxp(X, nm, "ADBE Linear Wipe-0002", /angle|açı/i).setValue(ang); } catch (e6) { }
            var fth = (id === "wipe_left" || id === "wipe_right") ? 57.6 * k : (id === "fluid_wipe" ? 19.2 * k : 0);
            try { AE.fxp(X, nm, "ADBE Linear Wipe-0003", /feather|tüy/i).setValue(fth); } catch (e7) { }
            var rg = AE.wipeRange(Z, ang, fth);
            c0 = reveal ? rg[1] : rg[0]; c1 = reveal ? rg[0] : rg[1];
            if (id === "fluid_wipe" || id === "grunge_wipe") {
                var fl = (id === "fluid_wipe"), rn = AE.addFx(X, "ADBE Roughen Edges", "FLUX Edge");
                var B = (fl ? 172.8 : 96) * k, d = t1 - t0;
                try { AE.fxp(X, rn, "ADBE Roughen Edges-0004", /sharpness|keskin/i).setValue(fl ? 0.15 : 4); } catch (r1) { }
                try { AE.fxp(X, rn, "ADBE Roughen Edges-0005", /fractal|fraktal/i).setValue(fl ? 0.7 : 1); } catch (r2) { }
                try { AE.fxp(X, rn, "ADBE Roughen Edges-0006", /^scale|ölçek/i).setValue((fl ? 320 : 45) * k); } catch (r3) { }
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
    // ---- Yazı tipleri: önizlemedeki FLUX fontu ZT Hakimi (v5.3: başlıklar da), yoksa güzel bir sistem fontu ----
    //  role: "head" (başlık / büyük yazılar) | "body" (sayaç rakamları, etiket, gövde) — ikisi de Hakimi, yalnız varsayılan ağırlık farklı
    //  w: ağırlık (100–950). Menda PostScript adları panel webfont'larının ad tablosundan (Menda-Medium … Menda-Black),
    //  Hakimi adları masaüstü TTF'lerden (ZTHakimi-Thin … ZTHakimi-ExtraBlack) okundu.
    AE.FONT_MENDA = { 500: "Menda-Medium", 600: "Menda-SemiBold", 700: "Menda-Bold", 800: "Menda-ExtraBold", 900: "Menda-Black" };
    AE.FONT_HAKIMI = { 100: "ZTHakimi-Thin", 200: "ZTHakimi-ExtraLight", 300: "ZTHakimi-Light", 400: "ZTHakimi-Regular", 500: "ZTHakimi-Medium",
        600: "ZTHakimi-DemiBold", 700: "ZTHakimi-Bold", 800: "ZTHakimi-ExtraBold", 900: "ZTHakimi-Black", 950: "ZTHakimi-ExtraBlack" };
    AE.FONT_SYS = {
        win: { light: ["Bahnschrift-SemiLight", "Bahnschrift", "SegoeUI", "SegoeUI-Semibold"], mid: ["Bahnschrift-SemiBold", "SegoeUI-Semibold", "SegoeUI-Bold"],
            bold: ["Bahnschrift-Bold", "SegoeUI-Bold", "SegoeUI-Black", "Bahnschrift"] },
        mac: { light: ["HelveticaNeue", "HelveticaNeue-Medium", "SFProDisplay-Regular", "SFProText-Regular"], mid: ["HelveticaNeue-Medium", "SFProDisplay-Semibold", "HelveticaNeue-Bold"],
            bold: ["HelveticaNeue-Bold", "SFProDisplay-Bold", "SFProDisplay-Heavy", "HelveticaNeue-CondensedBold"] }
    };
    AE.brand = "";      // v6.5 Marka Kiti yazı tipi (PostScript adı; AE.run her çalıştırmada yazar)
    AE._fok = {};       // PostScript adı -> true / false (bu AE oturumu boyunca önbellek)
    AE.fontLog = [];    // son seçimler (tanı / test için)
    // Ağırlığa en yakın anahtarlar (yakından uzağa; eşitlikte kalın olan önce)
    function nearW(map, w) {
        var ks = [], k;
        for (k in map) { if (map.hasOwnProperty(k)) { ks.push(Number(k)); } }
        ks.sort(function (a, b) { var d = Math.abs(a - w) - Math.abs(b - w); return d !== 0 ? d : b - a; });
        var out = [];
        for (k = 0; k < ks.length; k++) { out.push(map[ks[k]]); }
        return out;
    }
    AE.isMac = function () { try { return /mac/i.test($.os); } catch (e) { return false; } };
    // Denenecek PostScript adları, öncelik sırasıyla
    AE.fontCands = function (role, w) {
        w = Number(w) || (role === "body" ? 600 : 800);
        var L = AE.brand ? [AE.brand] : [], s = AE.FONT_SYS[AE.isMac() ? "mac" : "win"], i;
        // v5.3: üretilen tüm yazılar (başlık dahil) ZT Hakimi; yoksa sistem fontu (Menda yalnız panel arayüzü başlıklarında)
        L = L.concat(nearW(AE.FONT_HAKIMI, w).slice(0, 3));
        var sys = w >= 650 ? s.bold : (w >= 500 ? s.mid : s.light);
        for (i = 0; i < sys.length; i++) { L.push(sys[i]); }
        return L;
    };
    // AE 24+: app.fonts.getFontsByPostScriptName ile kurulu mu? (API yoksa null)
    AE.fontApi = function (nm) {
        try {
            if (typeof app === "undefined" || !app.fonts || typeof app.fonts.getFontsByPostScriptName !== "function") { return null; }
            var r = app.fonts.getFontsByPostScriptName(nm);
            return !!(r && r.length > 0);
        } catch (e) { return null; }
    };
    // Kurulu ilk adayı döndürür; API yoksa null (o zaman AE.setFont deneyerek seçer); hiçbiri yoksa "" (AE varsayılanı)
    AE.font = function (role, w) {
        var L = AE.fontCands(role, w), i, ok;
        for (i = 0; i < L.length; i++) {
            if (AE._fok[L[i]] === true) { return L[i]; }
            if (AE._fok[L[i]] === false) { continue; }
            ok = AE.fontApi(L[i]);
            if (ok === null) { return null; }
            AE._fok[L[i]] = ok;
            if (ok) { return L[i]; }
        }
        return "";
    };
    // Eski AE: FLUX fontlarının dosyası font klasörlerinde yoksa o adayları hiç deneme
    // (AE bilinmeyen adı sessizce tutarsa yazı "eksik font" olarak kalmasın)
    AE.fontFiles = function () {
        if (AE._fchk) { return; }
        AE._fchk = true;
        var dirs = [], has = { menda: false, hakimi: false }, i, j, k;
        try {
            if (AE.isMac()) { dirs = [Folder("~/Library/Fonts"), Folder("/Library/Fonts")]; }
            else { dirs = [Folder($.getenv("LOCALAPPDATA") + "/Microsoft/Windows/Fonts"), Folder($.getenv("WINDIR") + "/Fonts")]; }
            for (i = 0; i < dirs.length; i++) {
                if (!dirs[i] || !dirs[i].exists) { continue; }
                var fs = dirs[i].getFiles();
                for (j = 0; j < fs.length; j++) {
                    var n = String(fs[j].name).toLowerCase();
                    if (n.indexOf("menda") >= 0) { has.menda = true; }
                    if (n.indexOf("hakimi") >= 0) { has.hakimi = true; }
                }
            }
        } catch (e) { return; }
        var mark = function (list) { for (k in list) { if (list.hasOwnProperty(k)) { AE._fok[list[k]] = false; } } };
        if (!has.menda) { mark(AE.FONT_MENDA); }
        if (!has.hakimi) { mark(AE.FONT_HAKIMI); }
    };
    // Kaynak Metin özelliğine (p) td belgesini, rolüne uygun fontla yazar. Seçilen adı döndürür ("" = AE varsayılanı).
    // Eski AE'de (app.fonts yok) her aday atanır, belge geri okunur: AE adı tutmadıysa (bilinmeyen font) sonraki denenir.
    AE.setFont = function (p, td, role, w) {
        var nm = AE.font(role, w), orig = "", L, i, c, back;
        try { orig = td.font; } catch (e0) { }
        if (nm !== null) {
            if (nm) { try { td.font = nm; } catch (e1) { nm = ""; } }
            try { p.setValue(td); } catch (e2) { }
            AE.fontLog.push(role + ":" + (nm || "-"));
            return nm;
        }
        L = AE.fontCands(role, w);
        AE.fontFiles();
        for (i = 0; i < L.length; i++) {
            c = L[i];
            if (AE._fok[c] === false) { continue; }
            try {
                td.font = c;
                p.setValue(td);
                back = "";
                try { back = p.value.font; } catch (e3) { back = c; }
                if (back === c) { AE._fok[c] = true; AE.fontLog.push(role + ":" + c); return c; }
            } catch (e4) { }
            AE._fok[c] = false;
        }
        try { if (orig) { td.font = orig; } p.setValue(td); } catch (e5) { }
        AE.fontLog.push(role + ":-");
        return "";
    };
    // Büyük harf / rakam yüksekliğinin yarısı (em): bağlantı noktasını yazının dikey ortasına koymak için
    AE.fontCap = function (nm) {
        nm = String(nm || "");
        if (/^ZTHakimi/.test(nm)) { return 0.35; }
        if (/^Menda/.test(nm)) { return 0.322; }
        return 0.358;
    };
    // role / w: yukarıdaki AE.setFont (varsayılan: başlık, 800)
    AE.newText = function (comp, str, size, col, nm, role, w) {
        var X = comp.layers.addText(str);
        X.name = AE.layerName(comp, nm);
        var p = X.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value;
        td.fontSize = size;
        try { td.applyFill = true; td.fillColor = [col[0], col[1], col[2]]; } catch (e1) { }
        try { td.applyStroke = false; } catch (e2) { }
        try { td.justification = ParagraphJustification.CENTER_JUSTIFY; } catch (e3) { }
        try { td.tracking = 10; } catch (e5) { }
        AE.noCaps(td);
        AE.setFont(p, td, role || "head", w || 800);
        return X;
    };
    // v5.9.4 mgtq: yazı yazıldığı gibi (küçük / büyük harf korunur). Yeni yazı katmanı Karakter panelinin o anki durumunu
    //   devralır; orada "Tümü Büyük Harf" açıksa şablon (Premiere: fontFSAllCapsValue) her şeyi büyük harf gösteriyordu.
    //   AE 24+: fontCapsOption (yazılabilir); eski sürümde allCaps salt okunur olabilir (hata yutulur). Dönüş: değişti mi
    AE.noCaps = function (td) {
        var ch = false;
        try {
            if (typeof FontCapsOption !== "undefined" && td.fontCapsOption !== undefined && td.fontCapsOption !== FontCapsOption.FONT_NORMAL_CAPS) { td.fontCapsOption = FontCapsOption.FONT_NORMAL_CAPS; ch = true; }
        } catch (e) { }
        try { if (td.allCaps) { td.allCaps = false; ch = true; } } catch (e2) { }
        try { if (td.smallCaps) { td.smallCaps = false; ch = true; } } catch (e3) { }
        return ch;
    };
    AE.shadow = function (X) {
        try {
            var nm = AE.addFx(X, "ADBE Drop Shadow", "FLUX Shadow");
            try { AE.fxp(X, nm, "ADBE Drop Shadow-0002", /opacity|opaklık|saydam/i).setValue(140); } catch (e1) { }
            try { AE.fxp(X, nm, "ADBE Drop Shadow-0004", /distance|uzaklık|mesafe/i).setValue(4); } catch (e2) { }
            try { AE.fxp(X, nm, "ADBE Drop Shadow-0005", /softness|yumuşaklık/i).setValue(18); } catch (e3) { }
        } catch (e) { }
    };
    AE.glow = function (X, radius, intensity) {
        var nm = AE.addFx(X, "ADBE Glo2", "FLUX Glow");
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
            X = AE.newText(comp, rows[i].str, rows[i].size, rows[i].ink, rows[i].nm, rows[i].role || (i ? "body" : "head"), rows[i].w || (i ? 600 : 800));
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
        var R = AE.anchorNull(comp, T, "FLUX Pin", AE.depthScale(comp, T, t0, 300, 0.2) * P.size);
        var S = AE.card(comp, R, "FLUX Pin · Shape"), g;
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
            var rows = [{ str: P.label, size: 58, ink: c.ink, nm: "FLUX Pin · " + P.label, px: 0, py: 0, delay: 0.35 }];
            if (P.sub) { rows.push({ str: P.sub, size: 38, ink: c.acc, nm: "FLUX Pin · " + P.sub, px: 0, py: 0, delay: 0.45, gap: 6 }); }
            made = made.concat(AE.textStack(comp, S, rows, "up", 0, -top - 26, t0));
        }
        return made;
    };

    // ---- Bilgi etiketi: yön (sol / orta / sağ) + isteğe bağlı alt bilgi kutusu ----
    AE.locCallout = function (comp, T, P, t0) {
        var c = AE.colors(P), dir = P.dir || "center", ttl = AE.label(P, "Konum"), sub = P.sub || "";
        var H = 230, E = 150, Y = -150;
        var R = AE.anchorNull(comp, T, "FLUX Etiket", AE.depthScale(comp, T, t0, 420, 0.3) * P.size);
        var S = AE.card(comp, R, "FLUX Etiket · Shape");
        var made = [R, S];
        // Metinler önce oluşturulur (kutu ifadeleri adlarına bakar)
        var rows = [{ str: ttl, size: 52, ink: c.ink, nm: "FLUX Etiket · " + ttl, px: 56, py: 34, delay: 0.75 }];
        if (sub) { rows.push({ str: sub, size: 38, ink: c.ink, nm: "FLUX Etiket · " + sub, px: 44, py: 24, delay: 1.0 }); }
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
        var R = AE.anchorNull(comp, T, "FLUX 3D Yazı", AE.depthScale(comp, T, t0, 300, 0.24) * P.size);
        var S = AE.card(comp, R, "FLUX 3D · " + ttl), made = [R, S], rows, g, tr;
        var base = -stem - 18;
        if (id === "label3d") {
            rows = [{ str: ttl, size: 96, ink: c.ink, nm: "FLUX 3D · Yazı " + ttl, px: 0, py: 0, delay: 0.3 }];
            if (sub) { rows.push({ str: sub, size: 44, ink: c.acc, nm: "FLUX 3D · Alt " + sub, px: 0, py: 0, delay: 0.45, gap: 8 }); }
            made = made.concat(AE.textStack(comp, S, rows, "up", 0, base, t0));
            for (var i = 0; i < rows.length; i++) { AE.shadow(rows[i].X); }
        } else if (id === "box3d" || id === "pill3d") {
            var pill = id === "pill3d";
            rows = [{ str: ttl, size: pill ? 56 : 64, ink: c.ink, nm: "FLUX 3D · Yazı " + ttl, px: pill ? 70 : 60, py: pill ? 30 : 36, delay: 0.5 }];
            if (sub) { rows.push({ str: sub, size: 40, ink: c.box, nm: "FLUX 3D · Alt " + sub, px: 40, py: 22, delay: 0.7, gap: 10 }); }
            made = made.concat(AE.textStack(comp, S, rows, "up", 0, base, t0));
            if (sub) { AE.textBox(S, [rows[1].X.name], { px: 40, py: 22, round: pill ? 200 : 8, fill: c.acc, op: 100, acc: c.acc, nm: "Alt Kutu" }, t0 + 0.6); }
            AE.textBox(S, [rows[0].X.name], { px: rows[0].px, py: rows[0].py, round: pill ? 400 : 10, fill: c.box, acc: c.acc, bar: pill ? null : "bottom", stroke: pill ? 3 : 0, nm: "Kutu" }, t0 + 0.3);
        } else if (id === "title3d") {
            rows = [{ str: ttl, size: 64, ink: c.ink, nm: "FLUX 3D · Başlık " + ttl, px: 70, py: 0, delay: 0.5, just: "left", gap: 8 }];
            if (sub) { rows.push({ str: sub, size: 38, ink: c.acc, nm: "FLUX 3D · Alt " + sub, px: 70, py: 0, delay: 0.65, just: "left" }); }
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
    AE.LINE_NAMES = { plot: "FLUX Arsa Sınırı", fill: "FLUX Alan Dolgu", circle: "FLUX Çember Alan", dashed: "FLUX Kesikli Sınır",
        road_glow: "FLUX Yol Vurgusu", road_nav: "FLUX Navigasyon", road_highway: "FLUX Otoyol", road_traffic: "FLUX Akan Trafik",
        saber: "FLUX Neon Yol", flow: "FLUX Işık Akışı" };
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
        var X = AE.newText(comp, str, 30 * w, c.ink, "FLUX Yol Adı", "body", 700);
        AE.tf(X, "ADBE Position").expression = "var A = thisComp.layer(" + AE.q(nA) + "), B = thisComp.layer(" + AE.q(nB) + ");\n" +
            "var p = mul(add(A.toComp(A.anchorPoint), B.toComp(B.anchorPoint)), 0.5);\nadd(p, [0, " + (-36 * w) + "])";
        AE.fadeIn(X, t0 + 0.75, 0.3);
        try { X.label = 10; } catch (e0) { }
        var B2 = comp.layers.addShape();
        B2.name = AE.layerName(comp, "FLUX Yol Adı Kutusu");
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
    // ==== v4.4 Alanlar: tek tip kontrol seti (Özelleştir panelinden ayarlanır) ====
    // Çizgi Kalınlığı 38 · Dolgu Opaklığı 45 · Köşe Yuvarlaklığı 97 · Ölçek 100 (çizgi kalınlığı ölçekten etkilenmez)
    AE.AREA_DEF = { stroke: 38, fill: 45, round: 97, scale: 100 };
    AE.areaCtl = function (S, c, opt) {
        AE.colorCtl(S, "Çizgi Rengi", c.acc);
        AE.colorCtl(S, "Dolgu Rengi", c.acc);
        AE.slider(S, "Çizgi Kalınlığı", AE.AREA_DEF.stroke);
        AE.slider(S, "Dolgu Opaklığı", AE.AREA_DEF.fill);
        if (opt.round) { AE.slider(S, "Köşe Yuvarlaklığı", AE.AREA_DEF.round); }
        if (opt.scale) { AE.slider(S, "Ölçek", AE.AREA_DEF.scale); }
    };
    // u: 1 kaydırıcı birimi = u katman birimi. sk: ölçek telafisi (grup ölçeklenince çizgi sabit kalsın)
    AE.areaX = {
        sk: function (scalable) { return scalable ? "var sk = Math.max(effect(\"Ölçek\")(1), 1) / 100;\n" : "var sk = 1;\n"; },
        width: function (u, scalable, k) { return AE.areaX.sk(scalable) + "effect(\"Çizgi Kalınlığı\")(1) * " + AE.n(u * (k || 1)) + " / sk"; },
        scale: function (grow, t0) {
            var g = grow ? "var k = ease(time, " + AE.tstr(t0 + 0.6) + ", " + AE.tstr(t0 + 1.5) + ", 0, 1);\n" : "var k = 1;\n";
            return g + "var s = effect(\"Ölçek\")(1) * k;\n[s, s]";
        },
        fillOp: function (fade, t0) {
            return fade ? "ease(time, " + AE.tstr(t0 + 0.9) + ", " + AE.tstr(t0 + 1.6) + ", 0, 1) * effect(\"Dolgu Opaklığı\")(1)" : "effect(\"Dolgu Opaklığı\")(1)";
        }
    };
    // Ortak alan kurucu: mk(g) gruba yolu ekler. o = { u, scalable, round, center:[x,y], grow }
    AE.areaBuild = function (S, id, c, t0, mk, o) {
        AE.areaCtl(S, c, { round: !!o.round, scale: !!o.scalable });
        var fillGrow = id === "fill" || id === "circle";
        var setup = function (g) {
            if (!o.scalable) { return; }
            var ce = o.center || [0, 0];
            try { AE.gt(S, g, "ADBE Vector Anchor").setValue(ce); AE.gt(S, g, "ADBE Vector Position").setValue(ce); } catch (e0) { }
        };
        var g = AE.grp(S, "Çizgi"), pi;
        setup(g);
        pi = mk(g);
        if (o.round && pi) { try { AE.gi(S, g, pi).property("ADBE Vector Rect Roundness").expression = AE.areaX.sk(true) + "effect(\"Köşe Yuvarlaklığı\")(1) * " + AE.n(o.u) + " / sk"; } catch (er) { } }
        var tr = AE.sTrim(S, g);
        var si = AE.xStroke(S, g, "effect(\"Çizgi Rengi\")(1)", 1);
        AE.gi(S, g, si).property("ADBE Vector Stroke Width").expression = AE.areaX.width(o.u, o.scalable);
        if (id === "dashed") {
            try {
                var D = function () { return AE.gi(S, g, si).property("ADBE Vector Stroke Dashes"); };
                D().addProperty("ADBE Vector Stroke Dash 1").expression = AE.areaX.width(o.u, o.scalable, 2.4);
                D().addProperty("ADBE Vector Stroke Gap 1").expression = AE.areaX.width(o.u, o.scalable, 1.8);
                D().addProperty("ADBE Vector Stroke Offset").expression = "var t = time - " + AE.tstr(t0) + ";\nt < 0 ? 0 : -t * (" + AE.areaX.width(o.u, o.scalable, 3).replace(/\n/g, " ") + ")";
            } catch (ed) { }
        }
        AE.keys(AE.trimP(S, g, tr, "end"), [[t0, 0], [t0 + 1.3, 100]], "kin");
        if (o.scalable) { AE.gt(S, g, "ADBE Vector Scale").expression = AE.areaX.scale(false, t0); }
        var gf = AE.grp(S, "Dolgu");
        setup(gf);
        var pf = mk(gf);
        if (o.round && pf) { try { AE.gi(S, gf, pf).property("ADBE Vector Rect Roundness").expression = AE.areaX.sk(true) + "effect(\"Köşe Yuvarlaklığı\")(1) * " + AE.n(o.u) + " / sk"; } catch (er2) { } }
        var fi = AE.xFill(S, gf, "effect(\"Dolgu Rengi\")(1)", 0);
        AE.gi(S, gf, fi).property("ADBE Vector Fill Opacity").expression = AE.areaX.fillOp(!fillGrow, t0);
        if (o.scalable) { AE.gt(S, gf, "ADBE Vector Scale").expression = AE.areaX.scale(fillGrow, t0); }
        else if (fillGrow && o.center) {
            try { AE.gt(S, gf, "ADBE Vector Anchor").setValue(o.center); AE.gt(S, gf, "ADBE Vector Position").setValue(o.center); } catch (e1) { }
            AE.keys(AE.gt(S, gf, "ADBE Vector Scale"), [[t0 + 0.6, [0, 0]], [t0 + 1.5, [100, 100]]], "kin");
        }
        AE.glow(S, 18, 0.55);
        try { S.label = 10; } catch (e2) { }
    };
    // Ekran pikseli -> kaydırıcı birimi: 38 ≈ 1080p'de 13.6 px
    AE.areaPx = function (comp) { return Math.min(comp.width, comp.height) / 1080 * 13.6 / AE.AREA_DEF.stroke; };
    // Tek null: null'ın düzlemine yatan alan (takipçinin "Create Null/Solid" yüzeyi)
    AE.locPlane = function (comp, T, id, P, t0) {
        var c = AE.colors(P), S = comp.layers.addShape(), W = comp.width, H = comp.height;
        var sz = AE.depthScale(comp, T, t0, 100, 0.42 * Math.min(W, H) / H) * (P.size || 1);
        S.name = AE.layerName(comp, AE.LINE_NAMES[id]);
        S.threeDLayer = true;
        if (S.setParentWithJump) { S.setParentWithJump(T); } else { S.parent = T; }
        AE.tf(S, "ADBE Position").setValue([0, 0, 0]);
        AE.tf(S, "ADBE Scale").setValue([100, 100, 100]);
        try { AE.tf(S, "ADBE Orientation").setValue([0, 0, 0]); AE.tf(S, "ADBE Rotate X").setValue(0); AE.tf(S, "ADBE Rotate Y").setValue(0); AE.tf(S, "ADBE Rotate Z").setValue(0); } catch (e0) { }
        var round = id === "circle";
        var mk = function (g) { return round ? AE.sEllipse(S, g, [sz, sz]) : AE.sRect(S, g, [sz, sz * 0.72], null, 0); };
        AE.areaBuild(S, id, c, t0, mk, { u: sz / 1270, scalable: true, round: !round, center: [0, 0] });
        return [S];
    };
    // Çizilen (zemine ya da ekrana) kapalı yoldan alan: lineGeom çıktısı G
    AE.areaPath = function (comp, G, id, P, t0) {
        var c = AE.colors(P), sp = AE.gShape(G), S = comp.layers.addShape(), i;
        S.name = AE.layerName(comp, AE.LINE_NAMES[id]);
        AE.inFrame(S, G);
        var ce = [0, 0];
        for (i = 0; i < sp.V.length; i++) { ce[0] += sp.V[i][0] / sp.V.length; ce[1] += sp.V[i][1] / sp.V.length; }
        var u = AE.areaPx(comp) * (G.K || 1);
        var mk = function (g) {
            if (id === "circle") {
                var r = 0;
                for (var k = 0; k < sp.V.length; k++) { r = Math.max(r, Math.sqrt(Math.pow(sp.V[k][0] - ce[0], 2) + Math.pow(sp.V[k][1] - ce[1], 2))); }
                return AE.sEllipse(S, g, [r * 2, r * 2], ce);
            }
            return AE.sPath(S, g, sp.V, sp.I, sp.O, true);
        };
        AE.areaBuild(S, id, c, t0, mk, { u: u, scalable: true, round: false, center: ce });
        return [S];
    };
    AE.locLine = function (comp, targets, id, P, t0) {
        if (targets.length === 1 && inArr(AE.AREA, id)) { return AE.locPlane(comp, targets[0], id, P, t0); }
        var need = (id === "plot" || id === "fill" || id === "dashed") ? 3 : 2;
        if (targets.length < need) { throw new Fail("NEED_POINTS", String(need)); }
        if (!inArr(AE.AREA, id)) { throw new Fail("UNKNOWN", id); }
        var c = AE.colors(P), names = [], i;
        for (i = 0; i < targets.length; i++) { names.push(AE.uniqueTarget(comp, targets[i])); }
        var S = comp.layers.addShape();
        S.name = AE.layerName(comp, AE.LINE_NAMES[id]);
        var u = AE.areaPx(comp), fillGrow = id === "fill" || id === "circle";
        if (fillGrow) { AE.keys(AE.slider(S, "FLUX Büyüme", 0), [[t0 + 0.7, 0], [t0 + 1.7, 100]], "kin"); }
        var mk = (function () {
            var first = true;
            return function (g) {
                // ilk grup çizgi (tam yol), ikinci grup dolgu (büyüyen yol)
                var grow = !first && fillGrow ? "FLUX Büyüme" : undefined;
                first = false;
                var ex = id === "circle" ? AE.circleExpr(names, grow) : AE.pathExpr(names, true, grow);
                AE.sPath(S, g, null, null, null, true, ex);
                return 0;
            };
        })();
        AE.areaBuild(S, id, c, t0, mk, { u: u, scalable: false, round: false });
        if (id !== "circle") {
            var gk = AE.grp(S, "Köşeler");
            for (var k = 0; k < names.length; k++) {
                var ei = AE.sEllipse(S, gk, [16, 16]);
                AE.gi(S, gk, ei).property("ADBE Vector Ellipse Size").expression = "var w = effect(\"Çizgi Kalınlığı\")(1) * " + AE.n(u * 2.6) + ";\n[w, w]";
                AE.gi(S, gk, ei).property("ADBE Vector Ellipse Position").expression = "var L = thisComp.layer(" + AE.q(names[k]) + ");\nfromComp(L.toComp(L.anchorPoint))";
            }
            AE.sFill(S, gk, AE.COL.white);
            var sk = AE.xStroke(S, gk, "effect(\"Çizgi Rengi\")(1)", 1);
            AE.gi(S, gk, sk).property("ADBE Vector Stroke Width").expression = "effect(\"Çizgi Kalınlığı\")(1) * " + AE.n(u * 0.5);
            AE.keys(AE.gt(S, gk, "ADBE Vector Group Opacity"), [[t0, 0], [t0 + 0.3, 100]], "easy");
            // köşeler en üstte görünsün
            try { AE.rootV(S).property(AE.rootV(S).numProperties).moveTo(1); } catch (em) { }
        }
        return [S];
    };

    AE.LOC_POINT = { pin: AE.locPin, pin_radar: AE.locPin, pin_flag: AE.locPin, pin_round: AE.locPin, callout: AE.locCallout,
        label3d: AE.locText, box3d: AE.locText, pill3d: AE.locText, title3d: AE.locText, stand_text: function (c, T, P, t) { return AE.standText(c, T, P, t); } };
    AE.loc = function (comp, list, P, warns) {
        var t0 = comp.time, targets = [], flat = 0, i;
        P.id = ({ route: "road_glow", arrow: "road_nav" })[P.id] || P.id;
        if (P.id === "ground") { return AE.ground(comp, list, warns); }
        // v4.5: zemin yazısı ve yola yazı kendi hedeflerini bulur (FLUX Zemin / Çizim Alanı)
        if (P.id === "ground_text") { return AE.locDone(comp, AE.groundText(comp, list, P, warns, t0), P.id); }
        if (P.id === "road_text") { return AE.locDone(comp, AE.roadText(comp, list, P, warns, t0), P.id); }
        var isLine = inArr(AE.ROADS, P.id);
        var drawn = inArr(AE.AREA, P.id) ? AE.drawnPath(list, t0) : null;
        if (drawn) { isLine = true; }
        for (i = 0; i < list.length; i++) {
            var L = list[i];
            if (AE.isCamLight(L)) { continue; }
            if (!L.threeDLayer) { flat++; continue; }
            if (/^FLUX (Çizim Alanı|Zemin)/.test(L.name) && !isLine && !inArr(AE.AREA, P.id)) { continue; }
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
        } else if (drawn) {
            var GA = AE.lineGeom(comp, list, targets, t0, warns);
            made = AE.areaPath(comp, GA, P.id, P, t0);
        } else if (isLine) {
            made = AE.lineFx(comp, list, targets, P.id, P, t0, warns);
        } else {
            if (targets.length === 1 && inArr(AE.AREA, P.id)) { warns.push("PLANE_AREA"); }
            made = AE.locLine(comp, targets, P.id, P, t0);
        }
        return AE.locDone(comp, made, P.id);
    };
    AE.locDone = function (comp, made, id) {
        var i;
        AE.tidy(comp, made, id);
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e0) { } }
        for (i = 0; i < made.length; i++) { try { if (!made[i].shy) { made[i].selected = true; } } catch (e1) { } }
        return made.length;
    };
    // v4.4: bir öğenin katmanları tek grup: ortak etiket (yorum), yardımcı null'lar gizli (shy), kök null'da "Ölçek".
    // Özelleştir paneli gruptaki herhangi bir katman seçilince tüm grubun ayarlarını gösterir.
    AE.tidy = function (comp, made, id) {
        if (!made || !made.length) { return; }
        var tag = "FLUX#" + id + "-" + (new Date().getTime()) + "-" + Math.floor(Math.random() * 1000), i, shy = 0;
        for (i = 0; i < made.length; i++) {
            var L = made[i];
            try { L.comment = tag; } catch (e0) { }
            if (made.length > 1 && L.nullLayer) {
                try { L.shy = true; shy++; } catch (e1) { }
                try {
                    if (AE.fx(L).numProperties === 0) { // yalnızca boş yardımcı null'lar (kendi kontrolleri olan Kontrol null'larına dokunma)
                        AE.slider(L, "Ölçek", 100);
                        var sc = AE.tf(L, "ADBE Scale");
                        if (!sc.expression) { sc.expression = "value * effect(\"Ölçek\")(1) / 100"; }
                    }
                } catch (e2) { }
            }
        }
        if (shy) { try { comp.hideShyLayers = true; } catch (e3) { } }
    };

    // ---- Tek tıkla kamera takibi: After Effects'in 3D Camera Tracker'ını başlatır ----
    AE.TRACK_MAX = 10;
    AE.track = function (comp, list, warns) {
        var L = null, i;
        for (i = 0; i < list.length; i++) {
            var X = list[i];
            try { if (X instanceof AVLayer && X.hasVideo && X.source && !X.nullLayer && !X.adjustmentLayer) { L = X; break; } } catch (e) { }
        }
        if (!L) { throw new Fail("NEED_FOOTAGE"); }
        if (L.threeDLayer) { throw new Fail("TRACK_2D"); }
        var C = comp, T = L, fd = comp.frameDuration || (1 / 30);
        // v4.4: zaten FLUX takip kompozisyonundaysak yeniden sarmalama
        var inTrack = /^FLUX Takip/.test(comp.name);
        if (!inTrack) {
            var a0 = L.inPoint, b0 = L.outPoint, t = comp.time;
            var s0 = (t > a0 + fd && t < b0 - 1) ? t : a0;
            s0 = Math.round(s0 / fd) * fd;
            var e0 = Math.min(b0, s0 + AE.TRACK_MAX);
            if (e0 - s0 < fd * 2) { s0 = a0; e0 = Math.min(b0, a0 + AE.TRACK_MAX); }
            var cut = (b0 - a0) > (e0 - s0) + fd / 2;
            var idx = L.index, nm = "FLUX Takip · " + L.name;
            C = comp.layers.precompose([idx], nm, true);
            var O = comp.layer(idx);
            T = C.layer(1);
            // iç katman: kırpılan aralık 0'dan başlasın
            T.inPoint = s0; T.outPoint = e0;
            T.startTime = T.startTime - s0;
            C.duration = Math.max(fd * 2, e0 - s0);
            try { C.workAreaStart = 0; C.workAreaDuration = C.duration; } catch (ew) { }
            // dış katman: aynı yerde dursun
            O.startTime = s0; O.inPoint = s0; O.outPoint = s0 + C.duration;
            try { O.label = 10; } catch (el) { }
            try { O.comment = "FLUX#track"; } catch (ec) { }
            if (cut) { warns.push("TRACK_CUT"); }
            warns.push("TRACK_PRECOMP");
            try { C.openInViewer(); } catch (eo) { }
            try { C.time = 0; } catch (et) { }
        }
        for (i = 1; i <= C.numLayers; i++) { try { C.layer(i).selected = false; } catch (e0) { } }
        try { T.selected = true; } catch (es) { }
        var mns = ["ADBE 3D Tracker", "ADBE Camera Tracker"];
        for (i = 0; i < mns.length; i++) {
            try { if (!AE.fx(T).property(mns[i])) { AE.fx(T).addProperty(mns[i]); } warns.push("TRACK_STARTED"); return 1; } catch (e2) { }
        }
        var names = ["Track Camera", "Kamerayı İzle", "Kamera İzle", "Kamerayı Takip Et", "Kamera Takibi"];
        for (i = 0; i < names.length; i++) {
            var id = 0;
            try { id = app.findMenuCommandId(names[i]); } catch (e1) { id = 0; }
            if (id) { app.executeCommand(id); warns.push("TRACK_STARTED"); return 1; }
        }
        throw new Fail("TRACK_FAIL");
    };

    // ---- v4.4 Zemin: takip katmanlarından (1 yönlü katman ya da 3+ null) yere yatan "FLUX Zemin" + çizim alanı ----
    AE.worldOf = function (comp, Ls, t) {
        var ex = [], i;
        for (i = 0; i < Ls.length; i++) { ex.push("var L = thisComp.layer(" + AE.q(Ls[i].name) + ");\nL.toWorld(L.anchorPoint)"); }
        return AE.probe(comp, ex, t);
    };
    AE.isFlatNull = function (L) {
        try {
            if (L.parent) { return false; }
            var o = AE.tf(L, "ADBE Orientation").value, rx = AE.tf(L, "ADBE Rotate X").value, ry = AE.tf(L, "ADBE Rotate Y").value;
            return Math.abs(o[0]) < 0.01 && Math.abs(o[1]) < 0.01 && Math.abs(rx) < 0.01 && Math.abs(ry) < 0.01;
        } catch (e) { return false; }
    };
    AE.ground = function (comp, list, warns) {
        var T = [], i;
        for (i = 0; i < list.length; i++) {
            var L = list[i];
            if (AE.isCamLight(L) || !L.threeDLayer || /^FLUX (Zemin|Çizim)/.test(L.name)) { continue; }
            T.push(L);
        }
        if (!T.length) { throw new Fail("NEED_3D_TARGET"); }
        if (T.length === 2) { throw new Fail("NEED_POINTS", "3"); }
        var G = AE.makeGround(comp, T, warns), S = G.S;
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (ej) { } }
        try { S.selected = true; } catch (ek) { }
        warns.push("GROUND_DRAW");
        return 2;
    };
    // Zemin null'ı + Çizim Alanı kılavuzunu kurar (T: 1 ya da 3+ takip katmanı). Dönüş: { Z, S }
    AE.makeGround = function (comp, T, warns) {
        var t0 = comp.time, i;
        var cam = AE.camera(comp);
        if (!cam) { warns.push("NO_CAMERA"); }
        var Z = comp.layers.addNull();
        Z.name = AE.layerName(comp, "FLUX Zemin");
        Z.threeDLayer = true;
        try { Z.label = 10; } catch (e0) { }
        var center = null;
        if (T.length === 1) {
            AE.uniqueTarget(comp, T[0]);
            if (AE.isFlatNull(T[0]) && T[0].nullLayer) { warns.push("GROUND_UPRIGHT"); }
            if (Z.setParentWithJump) { Z.setParentWithJump(T[0]); } else { Z.parent = T[0]; }
            var ap = [0, 0, 0];
            try { ap = AE.tf(T[0], "ADBE Anchor Point").value; } catch (ea) { }
            AE.tf(Z, "ADBE Position").setValue([ap[0], ap[1], ap.length > 2 ? ap[2] : 0]);
            try { AE.tf(Z, "ADBE Orientation").setValue([0, 0, 0]); } catch (eb) { }
            center = AE.worldOf(comp, [T[0]], t0)[0];
        } else {
            for (i = 0; i < T.length; i++) { AE.uniqueTarget(comp, T[i]); }
            var W = AE.worldOf(comp, T, t0), P = [];
            for (i = 0; i < W.length; i++) { if (W[i]) { P.push(W[i]); } }
            if (P.length < 3) { throw new Fail("NEED_POINTS", "3"); }
            var c = [0, 0, 0], n = [0, 0, 0];
            for (i = 0; i < P.length; i++) { c[0] += P[i][0] / P.length; c[1] += P[i][1] / P.length; c[2] += P[i][2] / P.length; }
            // Newell yöntemi: nokta bulutuna en uygun düzlemin normali (sıradan bağımsız olsun diye merkez etrafında açıya göre sırala)
            var q = AE.planeNormal(P, c);
            n = q;
            if (cam) {
                var cp = AE.probe(comp, ["var C = thisComp.activeCamera;\nC.toWorld([0, 0, 0])"], t0)[0];
                if (cp && (n[0] * (cp[0] - c[0]) + n[1] * (cp[1] - c[1]) + n[2] * (cp[2] - c[2])) > 0) { n = [-n[0], -n[1], -n[2]]; }
            }
            AE.tf(Z, "ADBE Position").setValue(c);
            var ori = AE.probe(comp, ["lookAt([0, 0, 0], [" + AE.n(n[0]) + ", " + AE.n(n[1]) + ", " + AE.n(n[2]) + "])"], t0)[0];
            if (ori) { try { AE.tf(Z, "ADBE Orientation").setValue(ori); } catch (ec) { } }
            center = c;
        }
        // ekranda ~1 piksel = kaç zemin birimi
        var u = 1;
        if (cam && center) {
            var cpos = AE.probe(comp, ["var C = thisComp.activeCamera;\nC.toWorld([0, 0, 0])"], t0)[0];
            var zoom = 0;
            try { zoom = cam.property("ADBE Camera Options Group").property("ADBE Camera Zoom").valueAtTime(t0, false); } catch (ez) { }
            if (cpos && zoom > 1) {
                var dx = center[0] - cpos[0], dy = center[1] - cpos[1], dz = center[2] - cpos[2];
                u = Math.max(0.0001, Math.sqrt(dx * dx + dy * dy + dz * dz) / zoom);
            }
        }
        // üst katman ölçekliyse (takipçi katı katmanları küçük ölçekle gelir) zemin birimini düzelt
        var ws = AE.probe(comp, ["var Z = thisComp.layer(" + AE.q(Z.name) + ");\n[length(Z.toWorldVec([1, 0, 0])), 0, 1]"], t0)[0];
        if (ws && ws[0] > 1e-6) { u = u / ws[0]; }
        var S = comp.layers.addShape();
        S.name = AE.layerName(comp, "FLUX Çizim Alanı");
        S.threeDLayer = true;
        if (S.setParentWithJump) { S.setParentWithJump(Z); } else { S.parent = Z; }
        AE.tf(S, "ADBE Anchor Point").setValue([0, 0, 0]);
        AE.tf(S, "ADBE Position").setValue([0, 0, 0]);
        AE.tf(S, "ADBE Scale").setValue([100, 100, 100]);
        try { AE.tf(S, "ADBE Orientation").setValue([0, 0, 0]); AE.tf(S, "ADBE Rotate X").setValue(0); AE.tf(S, "ADBE Rotate Y").setValue(0); AE.tf(S, "ADBE Rotate Z").setValue(0); } catch (ed) { }
        var span = Math.max(comp.width, comp.height) * 1.6 * u, cell = span / 16;
        var gl = AE.grp(S, "Izgara");
        AE.sRect(S, gl, [span, cell * 0.04 + 0.0001], [0, -span / 2]);
        AE.sFill(S, gl, [0.674, 0.859, 0.235], 55);
        AE.repeater(S, gl, 17, [0, cell], 0, 0);
        var gv = AE.grp(S, "Izgara Dikey");
        AE.sRect(S, gv, [cell * 0.04 + 0.0001, span], [-span / 2, 0]);
        AE.sFill(S, gv, [0.674, 0.859, 0.235], 55);
        AE.repeater(S, gv, 17, [cell, 0], 0, 0);
        var gz = AE.grp(S, "Zemin");
        AE.sRect(S, gz, [span, span], [0, 0]);
        AE.sFill(S, gz, [0.674, 0.859, 0.235], 12);
        try { S.guideLayer = true; } catch (eg) { }
        try { S.label = 10; } catch (eh) { }
        try { Z.comment = "FLUX#zemin"; S.comment = "FLUX#zemin"; } catch (ei) { }
        return { Z: Z, S: S };
    };
    AE.planeNormal = function (P, c) {
        // en büyük yayılımlı iki eksene göre açıya göre sırala, sonra Newell
        var Q = [], i;
        for (i = 0; i < P.length; i++) { Q.push([P[i][0] - c[0], P[i][1] - c[1], P[i][2] - c[2]]); }
        var best = [0, 0, 0], k, m;
        // kaba başlangıç normali: tüm üçlülerin çapraz çarpımlarının toplamı (işaret hizalı)
        for (i = 0; i < Q.length; i++) {
            for (k = i + 1; k < Q.length; k++) {
                var a = Q[i], b = Q[k], x = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
                if (x[0] * best[0] + x[1] * best[1] + x[2] * best[2] < 0) { x = [-x[0], -x[1], -x[2]]; }
                best = [best[0] + x[0], best[1] + x[1], best[2] + x[2]];
            }
        }
        m = Math.sqrt(best[0] * best[0] + best[1] * best[1] + best[2] * best[2]);
        if (!(m > 1e-9)) { return [0, -1, 0]; }
        return [best[0] / m, best[1] / m, best[2] / m];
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
        for (var i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); if (it instanceof FolderItem && it.name === "FLUX SFX") { return it; } }
        return app.project.items.addFolder("FLUX SFX");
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
        var nm = AE.addFx(L, "ADBE Gaussian Blur 2", "FLUX Yumuşatma");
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
        var X = AE.newText(comp, "PLAY ▶", 52 * k, [1, 1, 1], nm + " Yazı", "body", 700);
        AE.just(X, "left");
        try { X.property("ADBE Text Properties").property("ADBE Text Document").expression = "\"PLAY \\u25B6\\r\" + timeToTimecode(time)"; } catch (e0) { }
        AE.tf(X, "ADBE Position").setValue([W * 0.06, H * 0.11]);
        AE.tf(X, "ADBE Opacity").expression = "Math.floor(time * 2) % 2 ? 100 : 82";
        try { X.label = 13; } catch (e1) { }
        return [T, X];
    };
    AE.BG.vhs = function (B, comp) {
        AE.BG.mood(B, comp, 3, 0.95);
        var nm = AE.addFx(B.S, "ADBE Noise", "FLUX Kumlanma");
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
        var nm = AE.addFx(S, "ADBE 4ColorGradient", "FLUX Gradyan");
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
        var base = "FLUX Stil · " + AE.LOOK_NAMES[key], A = AE.adjust(comp, base), over = [], O, nm;
        var noise = function (L, v) { AE.tryFx(L, "ADBE Noise", "FLUX Kumlanma", [["ADBE Noise-0001", /^(amount of noise|amount|gürültü miktarı|miktar)/i, v]]); };
        var jitter = function (amt, chance) {
            AE.tryFx(A, "ADBE Geometry2", "FLUX Titreme", [["ADBE Geometry2-0002", /^(position|konum)$/i, null,
                "posterizeTime(12);\nseedRandom(7, false);\nvar j = random() < " + chance + " ? random(-1, 1) * " + AE.n(amt) + " : 0;\n[value[0] + j, value[1]]"]]);
        };
        if (key === "vhs") {
            jitter(6 * K * k, 0.18);
            noise(A, 6 + 4 * K);
            AE.blur(A, 1.2 * K * k);
            over = AE.vhsBand(comp, { W: W, H: H, k: k }, base);
        } else if (key === "film") {
            AE.tryFx(A, "ADBE Tint", "FLUX Ton", [["ADBE Tint-0001", /black|siyah/i, [0.13, 0.08, 0.04, 1]], ["ADBE Tint-0002", /white|beyaz/i, [1, 0.94, 0.82, 1]],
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
                AE.tryFx(R, "ADBE Shift Channels", "FLUX Kanal", off);
                AE.tryFx(R, "ADBE Geometry2", "FLUX Kayma", [["ADBE Geometry2-0002", /^(position|konum)$/i, null,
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
                AE.tryFx(Z, "ADBE Geometry2", "FLUX Kayma", [["ADBE Geometry2-0002", /^(position|konum)$/i, null,
                    AE.burst(20 + i, ch) + "[value[0] + (on ? random(-1, 1) * thisComp.width * " + AE.n(0.03 + 0.025 * K) + " : 0), value[1]]"]]);
                over.push(Z);
            }
            // 3) Ana katman: blok bozulması + ton sıçraması + kumlanma
            AE.tryFx(A, "ADBE Mosaic", "FLUX Blok", [["ADBE Mosaic-0001", /horizontal|yatay/i, null, AE.burst(3, ch) + "on && random() < 0.25 ? 48 : thisComp.width"],
                ["ADBE Mosaic-0002", /vertical|dikey/i, null, AE.burst(3, ch) + "on && random() < 0.25 ? 27 : thisComp.height"]]);
            AE.tryFx(A, "ADBE Color Balance (HLS)", "FLUX Ton Sıçraması", [["x", /^(hue|ton)$/i, null, AE.burst(9, ch) + "on && random() < 0.3 ? random(-120, 120) : 0"]]);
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
            AE.tryFx(A, "ADBE Mosaic", "FLUX Piksel", [["ADBE Mosaic-0001", /horizontal|yatay/i, Math.round(W / px)], ["ADBE Mosaic-0002", /vertical|dikey/i, Math.round(H / px)],
                ["ADBE Mosaic-0003", /sharp|keskin/i, 1]]);
            AE.tryFx(A, "ADBE Vibrance", "FLUX Canlılık", [["x", /^(vibrance|canlılık)$/i, 25], ["x", /^(saturation|doygunluk)$/i, 10]]);
            if (K === 3) { AE.tryFx(A, "ADBE Posterize Time", "FLUX Kare Hızı", [["ADBE Posterize Time-0001", /frame|kare/i, 12]]); }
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
            if (!AE.tryFx(A, "ADBE Cartoon", "FLUX Çizgi Film", [["x", /detail radius|ayrıntı yarıçapı/i, 4 + 2 * K], ["x", /detail threshold|ayrıntı eşiği/i, 8],
                ["x", /shading steps|gölgelendirme adım/i, 9 - K], ["x", /shading smoothness|gölgelendirme yumuşaklığı/i, 70], ["x", /^(threshold|eşik)$/i, 1.4],
                ["x", /^(width|genişlik)$/i, 1 + 0.6 * K], ["x", /^(opacity|opaklık)$/i, 55 + 10 * K]])) {
                AE.tryFx(A, "ADBE Posterize", "FLUX Renk Azaltma", [["ADBE Posterize-0001", /level|düzey|seviye/i, 14 - 2 * K]]);
            }
            AE.tryFx(A, "ADBE Turbulent Displace", "FLUX Çizgi Titremesi", [["x", /^(amount|miktar)$/i, 2 + 1.2 * K], ["x", /^(size|boyut)$/i, 22 * k],
                ["x", /^(complexity|karmaşıklık)$/i, 1.5], ["x", /^(evolution|evrim|gelişim)$/i, null, "posterizeTime(8);\ntime * 140"]]);
            AE.tryFx(A, "ADBE Posterize Time", "FLUX Çizim Hızı", [["ADBE Posterize Time-0001", /frame|kare/i, [0, 15, 12, 10][K]]]);
            // Mürekkep konturu: kenarlar Çarp modunda, görüntü beyazlamaz
            var I2 = AE.adjust(comp, base + " Mürekkep");
            AE.tryFx(I2, "ADBE Find Edges", "FLUX Kontur", [["ADBE Find Edges-0002", /blend|karıştır/i, 0]]);
            AE.tryFx(I2, "ADBE Tint", "FLUX Gri", [["ADBE Tint-0003", /amount|miktar/i, 100]]);
            AE.tryFx(I2, "ADBE Turbulent Displace", "FLUX Çizgi Titremesi", [["x", /^(amount|miktar)$/i, 3 + K], ["x", /^(size|boyut)$/i, 18 * k],
                ["x", /^(evolution|evrim|gelişim)$/i, null, "posterizeTime(8);\ntime * 170"]]);
            AE.blend(I2, "MULTIPLY");
            AE.tf(I2, "ADBE Opacity").setValue(25 + 12 * K);
            // Kağıt dokusu (Bindirme: orta gri nötr, görüntüyü karartmaz)
            O = comp.layers.addSolid([0.5, 0.5, 0.5], AE.layerName(comp, base + " Kağıt"), W, H, 1, comp.duration);
            try { O.label = 13; } catch (e2) { }
            AE.tryFx(O, "ADBE Fractal Noise", "FLUX Doku", [["x", /^(contrast|kontrast)$/i, 160], ["x", /^(scale|ölçek)$/i, 22], ["x", /^(complexity|karmaşıklık)$/i, 4],
                ["x", /^(evolution|evrim|gelişim)$/i, null, "posterizeTime(8);\ntime * 90"]]);
            AE.blend(O, "OVERLAY");
            AE.tf(O, "ADBE Opacity").setValue(18 + 8 * K);
            over = [I2, O];
        } else if (key === "dream") {
            // Doğal parlama: yalnızca parlak bölgeler ışır + ışık huzmeleri + yumuşak hale
            nm = AE.glow(A, 70 * k, 0.25 + 0.12 * K);
            try { AE.fxq(A, nm, "ADBE Glo2-0002", /threshold|eşik/i).setValue(80 - 4 * K); } catch (e3) { }
            AE.tryFx(A, "CC Light Rays", "FLUX Işık Huzmesi", [["x", /^(intensity|yoğunluk)$/i, 18 + 10 * K], ["x", /^(radius|yarıçap)$/i, 30 + 8 * K],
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
        AE.tryFx(S, "ADBE Noise", "FLUX Kağıt Dokusu", [["ADBE Noise-0001", /^(amount of noise|amount|gürültü miktarı|miktar)/i, 5]]);
        AE.tryFx(S, "ADBE Posterize Time", "FLUX Çizim Hızı", [["ADBE Posterize Time-0001", /frame|kare/i, 8]]);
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
        AE.tryFx(B.S, "ADBE Geometry2", "FLUX Sarsıntı", [["ADBE Geometry2-0002", /^(position|konum)$/i, null, AE.burst(7, 0.45) + "[value[0] + (on ? random(-40, 40) : 0), value[1]]"]]);
        var O = AE.flat(comp, B.S.name + " Bozulma");
        AE.glitchBars(O, { W: B.W, H: B.H, c: B.ref }, 9, 0.45, true);
        AE.scan(O, B.W, B.H, B.k, 26);
        AE.blend(O, "ADD");
        return [O];
    };
    // ---- v5.2 (ovl3) arka planları: hepsi katmandaki "Hız" kaydırıcısıyla (%) akar; Hız 100'de 8 sn'de dikişsiz döngü.
    //      Renkler Renk 1 / 2 / 3 (Özelleştir panelinden de değişir). Yalnız şekil katmanı + yerleşik efektler.
    AE.bgT = function (B, own) {
        var r = own ? "effect(\"Hız\")(1)" : "thisComp.layer(" + AE.q(B.S.name) + ").effect(\"Hız\")(1)";
        return "var t = time * " + r + " / 100, w = Math.PI / 4;\n";
    };
    AE.bgSpeed = function (B) { try { AE.slider(B.S, "Hız", 100); } catch (e) { } };
    AE.bgMix = function (a, b, u) {
        return "var a = " + a + ", b = " + b + ";\n[a[0] + (b[0] - a[0]) * " + AE.n(u) + ", a[1] + (b[1] - a[1]) * " + AE.n(u) + ", a[2] + (b[2] - a[2]) * " + AE.n(u) + ", 1]";
    };
    AE.RX = { rShape: /^(ramp shape|rampa şekli|degrade şekli)$/i, rStart: /^(start of ramp|rampa başlangıcı|degrade başlangıcı)$/i, rStartC: /^(start colou?r|başlangıç rengi)$/i,
        rEnd: /^(end of ramp|rampa sonu|degrade sonu)$/i, rEndC: /^(end colou?r|bitiş rengi)$/i, rScatter: /^(ramp scatter|rampa dağılımı|degrade dağılımı)$/i,
        nAmt: /^(amount of noise|amount|gürültü miktarı|miktar)/i, nCol: /colou?r noise|renkli gürültü|renk gürültüsü/i };
    // Grenli gradyan: yavaşça salınan çapraz gradyan (Renk 2 -> Renk 3) + süzülen Renk 1 ışığı + film greni ("Gren" kaydırıcısı)
    AE.BG.grain = function (B, comp) {
        var S = B.S, W = B.W, H = B.H, g, i;
        AE.bgSpeed(B);
        try { AE.slider(S, "Gren", 9); } catch (e0) { }
        AE.full(B, "Zemin", 3);
        var T = AE.bgT(B, true) + "var a = 0.75 + 0.3 * Math.sin(t * w), L = " + AE.n(H * 0.85) + ";\n";
        AE.tryFx(S, "ADBE Ramp", "FLUX Gradyan", [["ADBE Ramp-0005", AE.RX.rShape, 1],
            ["ADBE Ramp-0001", AE.RX.rStart, null, T + "[" + AE.n(W / 2) + " - Math.cos(a) * L, " + AE.n(H / 2) + " - Math.sin(a) * L]"],
            ["ADBE Ramp-0002", AE.RX.rStartC, null, B.c(2)],
            ["ADBE Ramp-0003", AE.RX.rEnd, null, T + "[" + AE.n(W / 2) + " + Math.cos(a) * L, " + AE.n(H / 2) + " + Math.sin(a) * L]"],
            ["ADBE Ramp-0004", AE.RX.rEndC, null, B.c(3)],
            ["ADBE Ramp-0006", AE.RX.rScatter, 25]]);
        var GR = [["ADBE Noise-0001", AE.RX.nAmt, null, "clamp(thisComp.layer(" + AE.q(S.name) + ").effect(\"Gren\")(1), 0, 100)"], ["ADBE Noise-0002", AE.RX.nCol, 0]];
        AE.tryFx(S, "ADBE Noise", "FLUX Gren", GR);
        var G = AE.flat(comp, S.name + " Işık"), P = [[0.24, 0.3, 1.15, 0, 1], [0.8, 0.72, 0.9, 2.2, -1]];
        for (i = 0; i < P.length; i++) {
            g = AE.grp(G, "Işık " + (i + 1));
            AE.sEllipse(G, g, [H * P[i][2], H * P[i][2]]);
            AE.xFill(G, g, B.ref(1), i ? 32 : 48);
            AE.gt(G, g, "ADBE Vector Position").expression = AE.bgT(B, false) + "[" + AE.n(W * P[i][0]) + " + Math.sin(t * w + " + AE.n(P[i][3]) + ") * " + AE.n(W * 0.1 * P[i][4]) + ", " +
                AE.n(H * P[i][1]) + " + Math.cos(t * w + " + AE.n(P[i][3]) + ") * " + AE.n(H * 0.12) + "]";
            AE.gt(G, g, "ADBE Vector Scale").expression = AE.bgT(B, false) + "var s = 100 + 12 * Math.sin(t * w * 2 + " + i + ");\n[s, s]";
        }
        AE.blur(G, H * 0.24);
        AE.tryFx(G, "ADBE Noise", "FLUX Gren", GR);
        AE.blend(G, "SCREEN");
        AE.tf(G, "ADBE Opacity").setValue(75);
        return [G];
    };
    // Dalga katmanları: arkadan öne dört yumuşak sinüs dalgası (Renk 1 -> Renk 2), gökyüzü Renk 3
    AE.BG.waves = function (B) {
        var S = B.S, W = B.W, H = B.H, i, g;
        AE.bgSpeed(B);
        // ilk grup en üstte çizilir: önden arkaya
        var WV = [[0.8, 0.045, 2, 1, 0.3, 1], [0.67, 0.055, 1, -1, 1.7, 0.67], [0.54, 0.06, 2, 1, 2.9, 0.33], [0.41, 0.05, 1, -1, 4.2, 0]];
        for (i = 0; i < WV.length; i++) {
            var v = WV[i];
            g = AE.grp(S, "Dalga " + (i + 1));
            AE.sPath(S, g, [[0, 0], [W, 0], [W, H], [0, H]], null, null, true,
                AE.bgT(B, true) + "var Wc = " + AE.n(W) + ", Hc = " + AE.n(H) + ", N = 18, X0 = -120, seg = (Wc + 240) / N;\n" +
                "var y0 = Hc * " + AE.n(v[0]) + ", A = Hc * " + AE.n(v[1]) + ", K = 2 * Math.PI * " + v[2] + " / (Wc + 240), K2 = K * 2.5;\n" +
                "var p1 = t * w * " + v[3] + " + " + AE.n(v[4]) + ", p2 = -t * w * " + (2 * v[3]) + " + " + AE.n(v[4] * 1.7) + ";\n" +
                "var pts = [], ins = [], outs = [], j, x, y, d;\n" +
                "for (j = 0; j <= N; j++) {\n  x = X0 + j * seg;\n  y = y0 + A * Math.sin(K * x + p1) + A * 0.35 * Math.sin(K2 * x + p2);\n" +
                "  d = A * K * Math.cos(K * x + p1) + A * 0.35 * K2 * Math.cos(K2 * x + p2);\n" +
                "  pts.push([x, y]); ins.push([-seg / 3, -d * seg / 3]); outs.push([seg / 3, d * seg / 3]);\n}\n" +
                "pts.push([Wc + 120, Hc + 120]); ins.push([0, 0]); outs.push([0, 0]);\npts.push([X0, Hc + 120]); ins.push([0, 0]); outs.push([0, 0]);\n" +
                "createPath(pts, ins, outs, true)");
            AE.xFill(S, g, AE.bgMix(B.c(1), B.c(2), v[5]));
        }
        g = AE.grp(S, "Ufuk Işığı");
        AE.sEllipse(S, g, [W * 1.4, H * 0.5], [W / 2, H * 0.38]);
        AE.xFill(S, g, B.c(1), 14);
        AE.full(B, "Gökyüzü", 3);
    };
    // Sıvı doku: döngülü Fractal Noise (spline) + Turbulent Displace, üç tona boyanır (Renk 1 parlak, Renk 2 orta, Renk 3 gölge)
    AE.BG.marble = function (B) {
        var S = B.S, W = B.W, H = B.H, k = B.k, T = AE.bgT(B, true);
        AE.bgSpeed(B);
        AE.full(B, "Zemin", 3);
        AE.tryFx(S, "ADBE Fractal Noise", "FLUX Doku", [["ADBE Fractal Noise-0002", /^(noise type|gürültü türü)$/i, 4],
            ["ADBE Fractal Noise-0004", /^(contrast|kontrast)$/i, 135], ["ADBE Fractal Noise-0005", /^(brightness|parlaklık)$/i, -4],
            ["ADBE Fractal Noise-0006", /^(overflow|taşma)$/i, 1],
            ["ADBE Fractal Noise-0010", /^(scale|ölçek)$/i, 620 * k],
            ["ADBE Fractal Noise-0013", /^(offset turbulence|türbülans ofseti|kaydırma türbülansı)$/i, null, T + "[" + AE.n(W / 2) + " + Math.cos(t * w) * " + AE.n(H * 0.18) + ", " + AE.n(H / 2) + " + Math.sin(t * w) * " + AE.n(H * 0.18) + "]"],
            ["ADBE Fractal Noise-0016", /^(complexity|karmaşıklık)$/i, 3], ["ADBE Fractal Noise-0018", /^(sub influence.*|alt etki.*)$/i, 45],
            ["ADBE Fractal Noise-0026", /^(cycle evolution|evrimi döngüle|döngü evrimi|evrim döngüsü)$/i, 1],
            ["ADBE Fractal Noise-0027", /^(cycle \(in revolutions\)|döngü.*\(.*\))$/i, 1],
            ["ADBE Fractal Noise-0024", /^(evolution|evrim|gelişim)$/i, null, T + "t * 45"]]);
        AE.tryFx(S, "ADBE Turbulent Displace", "FLUX Akış", [["x", /^(amount|miktar)$/i, 70], ["x", /^(size|boyut)$/i, 260 * k],
            ["x", /^(complexity|karmaşıklık)$/i, 1.5],
            ["x", /^(cycle evolution|evrimi döngüle|döngü evrimi|evrim döngüsü)$/i, 1], ["x", /^(cycle \(in revolutions\)|döngü.*\(.*\))$/i, 1],
            ["x", /^(evolution|evrim|gelişim)$/i, null, T + "t * 45"]]);
        AE.tryFx(S, "ADBE Tritone", "FLUX Ton", [["ADBE Tritone-0001", /^(highlights|vurgular|parlak alanlar)$/i, null, B.c(1)],
            ["ADBE Tritone-0002", /^(midtones|orta tonlar)$/i, null, B.c(2)], ["ADBE Tritone-0003", /^(shadows|gölgeler)$/i, null, B.c(3)]]);
    };
    // Halka dalgası: merkezden dışa yayılan, kalınlaşıp sönen eş merkezli halkalar (Renk 1 / 2) + nabız gibi atan merkez
    AE.BG.rings = function (B) {
        var S = B.S, W = B.W, H = B.H, k = B.k, N = 8, i, g, maxD = Math.sqrt(W * W + H * H) * 1.08;
        AE.bgSpeed(B);
        g = AE.grp(S, "Merkez");
        AE.sEllipse(S, g, [H * 0.1, H * 0.1]);
        AE.xFill(S, g, B.c(1));
        AE.gt(S, g, "ADBE Vector Position").setValue([W / 2, H / 2]);
        AE.gt(S, g, "ADBE Vector Scale").expression = AE.bgT(B, true) + "var u = (t / 2) % 1, s = 100 + 22 * Math.exp(-u * 6);\n[s, s]";
        for (i = 0; i < N; i++) {
            g = AE.grp(S, "Halka " + (i + 1));
            var ei = AE.sEllipse(S, g, [100, 100]), U = AE.bgT(B, true) + "var u = ((t / 4 + " + AE.n(i / N) + ") % 1 + 1) % 1;\n";
            AE.gi(S, g, ei).property("ADBE Vector Ellipse Size").expression = U + "var d = " + AE.n(H * 0.1) + " + u * " + AE.n(maxD) + ";\n[d, d]";
            var si = AE.xStroke(S, g, B.c(i % 2 ? 2 : 1), 10 * k);
            AE.gi(S, g, si).property("ADBE Vector Stroke Width").expression = U + AE.n(4 * k) + " + u * " + AE.n(26 * k);
            AE.gt(S, g, "ADBE Vector Position").setValue([W / 2, H / 2]);
            AE.gt(S, g, "ADBE Vector Group Opacity").expression = U + "Math.min(1, u * 8) * Math.pow(1 - u, 0.8) * 100";
        }
        AE.full(B, "Zemin", 3);
        AE.glow(S, 30 * k, 0.6);
    };
    // Uçuşan şekiller: halka, üçgen, artı, kare, nokta ve dalgacık; yavaşça yükselir, döner, alttan geri gelir (8 sn döngü)
    AE.BG.shapes = function (B) {
        var S = B.S, W = B.W, H = B.H, k = B.k, n = 16, i, g, r;
        AE.bgSpeed(B);
        for (i = 0; i < n; i++) {
            var r1 = AE.rnd(i, 201), r2 = AE.rnd(i, 203), r3 = AE.rnd(i, 207), ty = i % 6, d = (46 + 44 * r3) * k, m = d * 1.2;
            g = AE.grp(S, "Şekil " + (i + 1));
            r = d / 2;
            if (ty === 0) { AE.sEllipse(S, g, [d, d]); }
            else if (ty === 1) { AE.shPoly(S, g, [[0, -r], [r * 0.87, r * 0.5], [-r * 0.87, r * 0.5]], true); }
            else if (ty === 2) { AE.shPoly(S, g, [[-r, 0], [r, 0]], false); AE.shPoly(S, g, [[0, -r], [0, r]], false); }
            else if (ty === 3) { AE.sRect(S, g, [d * 0.8, d * 0.8], [0, 0], 4 * k); }
            else if (ty === 4) { AE.sEllipse(S, g, [d * 0.45, d * 0.45]); }
            else { AE.shPoly(S, g, [[-r, 0], [-r / 2, -r / 3], [0, 0], [r / 2, -r / 3], [r, 0]], false); }
            var col = B.c(i % 3 === 1 ? 2 : 1);
            if (ty === 4) { AE.xFill(S, g, col); }
            else { AE.xStroke(S, g, col, 7 * k); }
            var kk = 1 + (i % 2), rot = [1, -1, 2, -2][i % 4], sw = 1 + (i % 3);
            AE.gt(S, g, "ADBE Vector Position").expression = AE.bgT(B, true) + "var Bh = " + AE.n(H + 2 * m) + ", y = ((" + AE.n(r2) + " * Bh - t / 8 * Bh * " + kk + ") % Bh + Bh) % Bh - " + AE.n(m) + ";\n" +
                "[" + AE.n(W * (0.04 + 0.92 * r1)) + " + Math.sin(t * w * " + sw + " + " + AE.n(r3 * 6.28) + ") * " + AE.n(H * 0.03) + ", y]";
            AE.gt(S, g, "ADBE Vector Rotation").expression = AE.bgT(B, true) + AE.n(r2 * 360) + " + t * 45 * " + rot;
        }
        AE.full(B, "Zemin", 3);
    };
    // Tekno ızgara: kenarlara doğru sönen, çapraz kayan ince + kalın ızgara, ızgarayla kayan yanıp sönen düğümler ve tarama çizgisi
    AE.BG.tech = function (B, comp) {
        var S = B.S, W = B.W, H = B.H, k = B.k, g, i, sp = 60 * k, M = sp * 4;
        AE.bgSpeed(B);
        g = AE.grp(S, "Merkez Işığı");
        AE.sEllipse(S, g, [W * 0.9, H * 0.9], [W / 2, H / 2]);
        AE.xFill(S, g, B.c(2), 60);
        AE.full(B, "Zemin", 3);
        AE.blur(S, H * 0.2);
        var G = AE.flat(comp, S.name + " Izgara"), ref = B.ref(1);
        var OFF = AE.bgT(B, false) + "var o = (t / 8 * " + AE.n(M * 2) + ") % " + AE.n(M) + ";\n";
        var GL = [["İnce Dikey", sp, 1.5, 22, 1], ["İnce Yatay", sp, 1.5, 22, 0], ["Kalın Dikey", M, 2.5, 55, 1], ["Kalın Yatay", M, 2.5, 55, 0]];
        for (i = 0; i < GL.length; i++) {
            var q = GL[i], vert = q[4] === 1;
            g = AE.grp(G, q[0]);
            AE.sRect(G, g, vert ? [q[2] * k, H + 4 * M] : [W + 4 * M, q[2] * k], [0, 0]);
            AE.xFill(G, g, ref, q[3]);
            AE.repeater(G, g, Math.ceil((vert ? W : H) / q[1]) + 6, vert ? [q[1], 0] : [0, q[1]]);
            AE.gt(G, g, "ADBE Vector Position").expression = OFF + (vert ? "[" + AE.n(-M) + " + o, " + AE.n(H / 2) + "]" : "[" + AE.n(W / 2) + ", " + AE.n(-M) + " + o]");
        }
        var nx = Math.ceil(W / M) + 2, ny = Math.ceil(H / M) + 2;
        for (i = 0; i < 7; i++) {
            var cx = Math.floor(AE.rnd(i, 301) * nx), cy = Math.floor(AE.rnd(i, 303) * ny);
            g = AE.grp(G, "Düğüm " + (i + 1));
            AE.sRect(G, g, [10 * k, 10 * k], [0, 0]);
            AE.xFill(G, g, ref);
            AE.gt(G, g, "ADBE Vector Position").expression = OFF + "var A = " + AE.n((nx + 1) * M) + ", Bh = " + AE.n((ny + 1) * M) + ";\n" +
                "[((" + AE.n(cx * M) + " + o) % A + A) % A - " + AE.n(M) + ", ((" + AE.n(cy * M) + " + o) % Bh + Bh) % Bh - " + AE.n(M) + "]";
            AE.gt(G, g, "ADBE Vector Group Opacity").expression = AE.bgT(B, false) + "var p = Math.sin(t * w * " + (1 + i % 3) + " + " + AE.n(i * 1.9) + ");\nclamp(p * 160 - 40, 0, 100)";
        }
        g = AE.grp(G, "Tarama");
        AE.sRect(G, g, [W * 1.3, 3 * k], [0, 0]);
        AE.xFill(G, g, ref, 70);
        AE.gt(G, g, "ADBE Vector Position").expression = AE.bgT(B, false) + "[" + AE.n(W / 2) + ", ((t / 4) % 1) * " + AE.n(H * 1.3) + " - " + AE.n(H * 0.15) + "]";
        try {
            var Mk = G.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
            Mk.property("ADBE Mask Shape").expression = "var cx = " + AE.n(W / 2) + ", cy = " + AE.n(H / 2) + ", rx = " + AE.n(W * 0.6) + ", ry = " + AE.n(H * 0.66) + ", q = 0.5523;\n" +
                "createPath([[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]], [[-rx * q, 0], [0, -ry * q], [rx * q, 0], [0, ry * q]], [[rx * q, 0], [0, ry * q], [-rx * q, 0], [0, -ry * q]], true)";
            try { Mk.property("ADBE Mask Feather").setValue([H * 0.4, H * 0.4]); } catch (e1) { }
        } catch (e0) { }
        AE.glow(G, 12 * k, 0.7);
        return [G];
    };
    AE.BG_NAMES = { mood: "Mood Işık", aurora: "Aurora", bokeh: "Bokeh", rays: "Çizgi Film Işınları", stripes: "Çizgili", dots: "Pop Noktalar",
        glitch: "Glitch", vhs: "VHS", grid: "Retro Izgara", hand: "El Çizimi", pastel: "Pastel Gradyan" };
    // v5.2 (ovl3)
    AE.BG_NAMES.grain = "Grenli Gradyan"; AE.BG_NAMES.waves = "Dalga Katmanları"; AE.BG_NAMES.marble = "Sıvı Doku";
    AE.BG_NAMES.rings = "Halka Dalgası"; AE.BG_NAMES.shapes = "Uçuşan Şekiller"; AE.BG_NAMES.tech = "Tekno Izgara";
    AE.bg = function (comp, P, warns) {
        var key = String(P.id).replace(/^bg_/, "");
        if (!AE.BG[key]) { throw new Fail("UNKNOWN", P.id); }
        var C = AE.BGC(P), S = AE.flat(comp, "FLUX BG · " + (AE.BG_NAMES[key] || key));
        AE.colorCtl(S, "Renk 1", C[0]); AE.colorCtl(S, "Renk 2", C[1]); AE.colorCtl(S, "Renk 3", C[2]);
        var B = { S: S, W: comp.width, H: comp.height, k: comp.height / 1080, c: function (n) { return "effect(\"Renk " + n + "\")(1)"; },
            ref: function (n) { return "thisComp.layer(" + AE.q(S.name) + ").effect(\"Renk " + n + "\")(1)"; } };
        var extra = null;
        try { extra = AE.BG[key](B, comp); } catch (e) {
            if (key !== "pastel") { throw e; }
            for (var q = AE.fx(S).numProperties; q >= 1; q--) { if (/^(FLUX|Moraj) Gradyan/.test(AE.fx(S).property(q).name)) { try { AE.fx(S).property(q).remove(); } catch (x) { } } }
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
    // ==================================================================
    //  ŞEKİL ÖĞELERİ (v4.1): oklar, işaretler, arayüz öğeleri, patlamalar
    //  Yeni shape katmanı en üste, oynatma imlecinde başlar. Renkler "Renk 1/2"
    //  Color Control efektlerinden, çizgi kalınlığı "Kalınlık" sliderından okunur.
    // ==================================================================
    AE.SH_NAMES = { arrow: "Ok", arrow_curve: "Kavisli Ok", arrow_loop: "Döngü Ok", arrow_point: "İşaret Eden Ok",
        circle: "Daire İçine Al", scribble: "El Çizimi Daire", box: "Kare İçine Al", corners: "Köşe Çerçeve", underline: "Altını Çiz", cross: "Üstünü Çiz",
        cursor: "İmleç Tıklama", subscribe: "Abone Ol Butonu", like: "Beğeni", bell: "Bildirim Zili", check: "Onay İşareti",
        line: "Çizgi", burst: "Patlama", sparkle: "Parıltı Yıldız", ripple: "Halka Dalga", speed: "Hız Çizgileri", confetti: "Konfeti" };
    AE.SH = {};
    AE.INK = [0.043, 0.051, 0.051];
    // Tekrarlanabilir sözde rastgele [0, 1)
    AE.rnd = function (i, s) { var x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
    // Tek seçili katmanın ekrandaki kutusu (comp koordinatı) ya da null
    AE.shTarget = function (comp, t) {
        var sel = comp.selectedLayers || [], L = null, c = 0, i, r = null;
        for (i = 0; i < sel.length; i++) { if (!AE.isCamLight(sel[i])) { c++; L = sel[i]; } }
        if (c !== 1) { return null; }
        try { r = L.sourceRectAtTime(t, false); } catch (e0) { r = null; }
        if (!r || !(r.width > 0) || !(r.height > 0)) {
            try { r = { left: 0, top: 0, width: L.width, height: L.height }; } catch (e1) { r = null; }
        }
        if (!r || !(r.width > 0) || !(r.height > 0)) { return null; }
        var x0 = r.left, y0 = r.top, x1 = r.left + r.width, y1 = r.top + r.height, G = null;
        try { G = AE.toScreen(comp, { L: L, sh: { vertices: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], closed: true }, g: null }, t); } catch (e2) { G = null; }
        if (!G) { return null; }
        var a = 1e9, b = 1e9, cc = -1e9, d = -1e9;
        for (i = 0; i < G.pts.length; i++) {
            var q = G.pts[i][0];
            if (!q || isNaN(q[0]) || isNaN(q[1])) { return null; }
            a = Math.min(a, q[0]); b = Math.min(b, q[1]); cc = Math.max(cc, q[0]); d = Math.max(d, q[1]);
        }
        if (!(cc - a > 1) || !(d - b > 1)) { return null; }
        return { x0: a, y0: b, w: cc - a, h: d - b, cx: (a + cc) / 2, cy: (b + d) / 2 };
    };
    // Hedefe göre (yoksa varsayılan) boyut, 1080p ölçekli
    AE.shDims = function (B, dw, dh, px, py) {
        var k = B.k;
        if (B.tb) { return [Math.max(B.tb.w + px * k, 80 * k), Math.max(B.tb.h + py * k, 60 * k)]; }
        return [dw * k, dh * k];
    };
    AE.shL = function (comp, nm, B, pos) {
        var S = comp.layers.addShape();
        S.name = AE.layerName(comp, nm);
        AE.tf(S, "ADBE Anchor Point").setValue([0, 0]);
        AE.tf(S, "ADBE Position").setValue(pos || [B.cx, B.cy]);
        AE.colorCtl(S, "Renk 1", B.col[1]);
        AE.colorCtl(S, "Renk 2", B.col[2]);
        try { AE.slider(S, "Kalınlık", B.w); } catch (e0) { }
        try { S.label = 9; } catch (e1) { }
        return S;
    };
    AE.shCol = function (n) {
        if (n === "mix") { return "var a = effect(\"Renk 1\")(1), b = effect(\"Renk 2\")(1);\n[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1]"; }
        return "effect(\"Renk " + n + "\")(1)";
    };
    AE.shRGB = function (B, n) {
        if (n === "mix") { return lerp(B.col[1], B.col[2], 0.5); }
        return B.col[n];
    };
    AE.shF = function (B, S, g, n, op) {
        var ii = AE.sFill(S, g, AE.shRGB(B, n), op);
        try { AE.gi(S, g, ii).property("ADBE Vector Fill Color").expression = AE.shCol(n); } catch (e) { }
        return ii;
    };
    AE.shS = function (B, S, g, n, mult, op) {
        var m = mult || 1, ii = AE.sStroke(S, g, AE.shRGB(B, n), B.w * B.k * m, op);
        try { AE.gi(S, g, ii).property("ADBE Vector Stroke Color").expression = AE.shCol(n); } catch (e0) { }
        try { AE.gi(S, g, ii).property("ADBE Vector Stroke Width").expression = "effect(\"Kalınlık\")(1) * " + AE.n(B.k * m); } catch (e1) { }
        return ii;
    };
    // Köşeli yol (tutamaksız)
    AE.shPoly = function (S, g, pts, closed) {
        var z = [], i;
        for (i = 0; i < pts.length; i++) { z.push([0, 0]); }
        return AE.sPath(S, g, pts, z, z, closed);
    };
    // Parametrik eğri fn(u), u: 0..1 -> bezier yol (tutamaklar türevden)
    AE.shCurve = function (fn, n, closed) {
        var v = [], ins = [], outs = [], i, e = 0.0005, du = 1 / n, cnt = closed ? n : n + 1;
        for (i = 0; i < cnt; i++) {
            var u = i * du, p = fn(u), a = fn(u - e), b = fn(u + e);
            var dx = (b[0] - a[0]) / (2 * e) * du / 3, dy = (b[1] - a[1]) / (2 * e) * du / 3;
            v.push(p); ins.push([-dx, -dy]); outs.push([dx, dy]);
        }
        return { v: v, i: ins, o: outs };
    };
    AE.shPathC = function (S, g, C, closed) { return AE.sPath(S, g, C.v, C.i, C.o, closed); };
    AE.shMid = function (C) {
        var a = 1e9, b = 1e9, c = -1e9, d = -1e9, i;
        for (i = 0; i < C.v.length; i++) { a = Math.min(a, C.v[i][0]); b = Math.min(b, C.v[i][1]); c = Math.max(c, C.v[i][0]); d = Math.max(d, C.v[i][1]); }
        return [(a + c) / 2, (b + d) / 2];
    };
    // Trim Paths ile çizim: son 0 -> 100
    AE.shDraw = function (S, g, ta, tb, e) {
        var ii = AE.sTrim(S, g);
        AE.keys(AE.trimP(S, g, ii, "end"), [[ta, 0], [tb, 100]], e || "kin");
        return ii;
    };
    AE.shPop = function (S, g, t, d, over) {
        var o = over || 115;
        AE.keys(AE.gt(S, g, "ADBE Vector Scale"), [[t, [0, 0]], [t + d * 0.6, [o, o]], [t + d, [100, 100]]], "easy");
    };
    AE.shAt = function (S, g, pos) {
        AE.gt(S, g, "ADBE Vector Anchor").setValue([pos[0], pos[1]]);
        AE.gt(S, g, "ADBE Vector Position").setValue([pos[0], pos[1]]);
    };
    // Ok başı: uç noktada, teğete dönük açık "V"; t anında patlar
    AE.shHead = function (B, S, tip, deg, t) {
        var k = B.k, H = 30 * k + B.w * k * 1.3, g = AE.grp(S, "Ok Başı");
        AE.shPoly(S, g, [[-H, -H * 0.78], [0, 0], [-H, H * 0.78]], false);
        AE.shS(B, S, g, 1);
        AE.gt(S, g, "ADBE Vector Position").setValue([tip[0], tip[1]]);
        AE.gt(S, g, "ADBE Vector Rotation").setValue(deg);
        AE.shPop(S, g, t, 0.24 * B.p, 125);
        return g;
    };
    AE.shAng = function (fn) {
        var a = fn(0.999), b = fn(1);
        return Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
    };
    // Gövdesi çizilen ok (düz / kavisli / döngü)
    AE.shArrowPath = function (B, S, fn, n, dDraw) {
        var C = AE.shCurve(fn, n, false), g = AE.grp(S, "Gövde");
        AE.shPathC(S, g, C, false);
        AE.shDraw(S, g, B.t0, B.T(dDraw), "kin");
        AE.shS(B, S, g, 1);
        B.tip = fn(1); B.mid = AE.shMid(C);
        AE.shHead(B, S, B.tip, AE.shAng(fn), B.T(dDraw - 0.08));
        return dDraw + 0.3;
    };
    AE.SH.arrow = function (B, S) {
        var k = B.k;
        return AE.shArrowPath(B, S, function (u) { return [(-190 + 380 * u) * k, (55 - 110 * u) * k]; }, 1, 0.45);
    };
    AE.SH.arrow_curve = function (B, S) {
        var k = B.k;
        return AE.shArrowPath(B, S, function (u) { return [(-220 + 440 * u) * k, (60 - 40 * u - 190 * Math.sin(Math.PI * u)) * k]; }, 8, 0.65);
    };
    AE.SH.arrow_loop = function (B, S) {
        var k = B.k, c = 70, b = 110;
        return AE.shArrowPath(B, S, function (u) {
            var th = u * Math.PI * 2;
            return [(c * th + b * Math.sin(th) - c * Math.PI) * k, (b - b * (1 - Math.cos(th))) * k];
        }, 28, 0.85);
    };
    AE.SH.arrow_point = function (B, S) {
        var k = B.k, g = AE.grp(S, "Ok"), pts = [[-230, -26], [-95, -26], [-95, -72], [0, 0], [-95, 72], [-95, 26], [-230, 26]], v = [], i;
        for (i = 0; i < pts.length; i++) { v.push([pts[i][0] * k, pts[i][1] * k]); }
        AE.shPoly(S, g, v, true);
        AE.shS(B, S, g, 2, 0.45);
        AE.shF(B, S, g, 1);
        AE.shPop(S, g, B.t0, 0.38 * B.p, 118);
        var t1 = B.t0 + 0.4 * B.p, f = 1.6 / B.p;
        AE.gt(S, g, "ADBE Vector Position").expression = "var t = time - " + AE.tstr(t1) + ";\n" +
            "[value[0] - (t < 0 ? 0 : Math.abs(Math.sin(t * Math.PI * " + AE.n(f) + ")) * " + AE.n(34 * k) + "), value[1]]";
        B.tip = [0, 0]; B.mid = [-115 * k, 0];
        return 4 * B.p;
    };
    // Elle çizilmiş gibi daire: ~1.1 tur, yarıçap hafifçe kayar (uçlar üst üste biner)
    AE.shLoopFn = function (rx, ry, turns, a0, wob) {
        return function (u) {
            var a = a0 + u * turns * Math.PI * 2, r = 1 + (wob ? (0.05 * Math.sin(3 * a + 1) + 0.035 * Math.sin(5 * a + 2)) : 0) + 0.05 - 0.09 * u;
            return [Math.cos(a) * rx * r, Math.sin(a) * ry * r];
        };
    };
    AE.SH.circle = function (B, S) {
        var D = AE.shDims(B, 520, 260, 0, 0), rx = D[0] / 2 * (B.tb ? 1.2 : 1) + (B.tb ? 30 * B.k : 0), ry = D[1] / 2 * (B.tb ? 1.35 : 1) + (B.tb ? 30 * B.k : 0);
        var g = AE.grp(S, "Daire");
        AE.shPathC(S, g, AE.shCurve(AE.shLoopFn(rx, ry, 1.08, -2.6, false), 26, false), false);
        AE.shDraw(S, g, B.t0, B.T(0.7), "kin");
        AE.shS(B, S, g, 1);
        return 1;
    };
    AE.SH.scribble = function (B, S) {
        var D = AE.shDims(B, 520, 260, 0, 0), rx = D[0] / 2 * (B.tb ? 1.2 : 1) + (B.tb ? 30 * B.k : 0), ry = D[1] / 2 * (B.tb ? 1.35 : 1) + (B.tb ? 30 * B.k : 0);
        var g = AE.grp(S, "Karalama");
        AE.shPathC(S, g, AE.shCurve(AE.shLoopFn(rx, ry, 1.15, -2.4, true), 32, false), false);
        AE.roughen(S, g, 2.5 * B.k, 3, 3);
        AE.shDraw(S, g, B.t0, B.T(0.85), "easy");
        AE.shS(B, S, g, 1);
        return 1.1;
    };
    AE.SH.box = function (B, S) {
        var D = AE.shDims(B, 600, 220, 60, 44), g = AE.grp(S, "Kutu");
        AE.sRect(S, g, D, [0, 0], 18 * B.k);
        AE.shDraw(S, g, B.t0, B.T(0.7), "kin");
        AE.shS(B, S, g, 1);
        return 1;
    };
    AE.SH.corners = function (B, S) {
        var k = B.k, D = AE.shDims(B, 600, 220, 70, 50), L = clamp(Math.min(D[0], D[1]) * 0.28, 24 * k, 90 * k), i;
        var sx = [-1, 1, 1, -1], sy = [-1, -1, 1, 1], rot = [0, 90, 180, 270], nm = ["Sol Üst", "Sağ Üst", "Sağ Alt", "Sol Alt"];
        for (i = 0; i < 4; i++) {
            var g = AE.grp(S, "Köşe " + nm[i]), cx = sx[i] * D[0] / 2, cy = sy[i] * D[1] / 2, t = B.T(i * 0.05);
            AE.shPoly(S, g, [[0, L], [0, 0], [L, 0]], false);
            AE.shS(B, S, g, 1);
            AE.gt(S, g, "ADBE Vector Rotation").setValue(rot[i]);
            AE.keys(AE.gt(S, g, "ADBE Vector Position"), [[t, [cx + sx[i] * 80 * k, cy + sy[i] * 80 * k]], [t + 0.45 * B.p, [cx, cy]]], "kinStrong");
            AE.keys(AE.gt(S, g, "ADBE Vector Scale"), [[t, [140, 140]], [t + 0.45 * B.p, [100, 100]]], "kinStrong");
            AE.keys(AE.gt(S, g, "ADBE Vector Group Opacity"), [[t, 0], [t + 0.2 * B.p, 100]], "easy");
        }
        return 0.8;
    };
    AE.SH.underline = function (B, S) {
        var k = B.k, W = B.tb ? Math.max(B.tb.w * 1.04, 80 * k) : 560 * k, g = AE.grp(S, "Çizgi");
        if (B.tb) { B.pos = [B.tb.cx, B.tb.y0 + B.tb.h + 18 * k + B.w * k / 2]; }
        AE.shPathC(S, g, AE.shCurve(function (u) { return [-W / 2 + W * u, (-9 * Math.sin(Math.PI * u) + 4 * u) * k]; }, 4, false), false);
        AE.shDraw(S, g, B.t0, B.T(0.45), "decel");
        AE.shS(B, S, g, 1);
        return 0.7;
    };
    AE.SH.cross = function (B, S) {
        var D = B.tb ? AE.shDims(B, 0, 0, 30, 30) : [360 * B.k, 240 * B.k], w = D[0] / 2, h = D[1] / 2;
        var a = AE.grp(S, "Çizgi 1");
        AE.shPoly(S, a, [[-w, -h], [w, h]], false);
        AE.shDraw(S, a, B.t0, B.T(0.3), "kin");
        AE.shS(B, S, a, 1);
        var b = AE.grp(S, "Çizgi 2");
        AE.shPoly(S, b, [[w, -h], [-w, h]], false);
        AE.shDraw(S, b, B.T(0.25), B.T(0.55), "kin");
        AE.shS(B, S, b, 1);
        return 0.8;
    };
    // Fare imleci (ucu 0,0 noktasında) + tıklama dalgası
    AE.shCursor = function (B, S, tIn, tClick, from) {
        var k = B.k, c = 1.3 * k, pts = [[0, 0], [0, 50], [12, 39], [21, 58], [29, 54], [20, 36], [36, 36]], v = [], i;
        for (i = 0; i < pts.length; i++) { v.push([pts[i][0] * c, pts[i][1] * c]); }
        var g = AE.grp(S, "İmleç");
        AE.shPoly(S, g, v, true);
        AE.sStroke(S, g, AE.INK, 3.5 * k);
        AE.shF(B, S, g, 2);
        AE.keys(AE.gt(S, g, "ADBE Vector Position"), [[tIn, from], [tClick - 0.1 * B.p, [0, 0]]], "kinStrong");
        AE.keys(AE.gt(S, g, "ADBE Vector Group Opacity"), [[tIn, 0], [tIn + 0.15 * B.p, 100]], "easy");
        AE.keys(AE.gt(S, g, "ADBE Vector Scale"), [[tClick, [100, 100]], [tClick + 0.08, [85, 85]], [tClick + 0.22, [100, 100]]], "easy");
        var r = AE.grp(S, "Tıklama Dalgası"), ii = AE.sEllipse(S, r, [0, 0]);
        AE.keys(AE.gi(S, r, ii).property("ADBE Vector Ellipse Size"), [[tClick, [0, 0]], [tClick + 0.5 * B.p, [150 * k, 150 * k]]], "decel");
        AE.shS(B, S, r, 1, 0.6);
        AE.keys(AE.gt(S, r, "ADBE Vector Group Opacity"), [[tClick, 0], [tClick + 0.03, 100], [tClick + 0.5 * B.p, 0]], "linear");
    };
    AE.SH.cursor = function (B, S) {
        var k = B.k, tc = B.T(0.8);
        AE.shCursor(B, S, B.t0, tc, [300 * k, 230 * k]);
        return 0.8 * B.p + 0.6;
    };
    AE.SH.subscribe = function (B, S) {
        var k = B.k, comp = B.comp, label = String(B.P.label || "ABONE OL"), done = "ABONE OLUNDU", fs = 44 * k, bh = 100 * k, px = 56 * k;
        var tc = B.T(1.0), n = Math.max(label.length, done.length), bw = Math.max(n * fs * 0.66 + px * 2, 300 * k), grey = [0.227, 0.239, 0.22];
        AE.colorCtl(S, "Renk 3", grey);
        var sw = AE.slider(S, "Tıklama", 0);
        AE.keys(sw, [[tc, 0], [tc + 0.1, 1]], "linear");
        // Yazı (butona bağlı: basılınca birlikte küçülür)
        var X = AE.newText(comp, label, fs, AE.INK, B.name + " Yazı", "body", 700);
        B.made.push(X);
        try { X.parent = S; } catch (e0) { }
        AE.tf(X, "ADBE Anchor Point").expression = "var r = sourceRectAtTime(time, false);\n[r.left + r.width / 2, r.top + r.height / 2]";
        AE.tf(X, "ADBE Position").setValue([0, 0]);
        AE.tf(X, "ADBE Scale").setValue([100, 100]);
        try { AE.tf(X, "ADBE Rotate Z").setValue(0); } catch (e1) { }
        try { X.label = 9; } catch (e2) { }
        var st = X.property("ADBE Text Properties").property("ADBE Text Document"), td = st.value;
        st.setValueAtTime(B.t0, td);
        td = st.value;
        td.text = done;
        try { td.applyFill = true; td.fillColor = [0.86, 0.87, 0.85]; } catch (e3) { }
        st.setValueAtTime(tc + 0.05, td);
        // Buton
        var g = AE.grp(S, "Buton"), ii = AE.sRect(S, g, [bw, bh], [0, 0], bh / 2);
        try {
            AE.gi(S, g, ii).property("ADBE Vector Rect Size").expression = "var r = thisComp.layer(" + AE.q(X.name) + ").sourceRectAtTime(time, false);\n" +
                "[Math.max(r.width + " + AE.n(px * 2) + ", " + AE.n(300 * k) + "), " + AE.n(bh) + "]";
        } catch (e4) { }
        var fi = AE.sFill(S, g, B.col[1]);
        try { AE.gi(S, g, fi).property("ADBE Vector Fill Color").expression = "linear(effect(\"Tıklama\")(1), 0, 1, effect(\"Renk 1\")(1), effect(\"Renk 3\")(1))"; } catch (e5) { }
        AE.keys(AE.tf(S, "ADBE Scale"), [[B.t0, [0, 0]], [B.T(0.28), [108, 108]], [B.T(0.42), [100, 100]], [tc, [100, 100]], [tc + 0.08, [92, 92]], [tc + 0.28, [100, 100]]], "easy");
        // İmleç ayrı katmanda gelir ve tıklar
        var C = AE.shL(comp, B.name + " İmleç", B, [B.cx + Math.min(bw / 2 - 70 * k, 120 * k), B.cy + 20 * k]);
        B.made.push(C);
        AE.shCursor(B, C, B.T(0.35), tc, [280 * k, 220 * k]);
        return 1.0 * B.p + 1.2;
    };
    AE.SH.like = function (B, S) {
        var k = B.k, s = 6.2 * k, g = AE.grp(S, "Kalp");
        AE.shPathC(S, g, AE.shCurve(function (u) {
            var t = u * Math.PI * 2, a = Math.sin(t);
            return [16 * a * a * a * s, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s - 18 * k];
        }, 24, true), true);
        AE.shF(B, S, g, 1);
        AE.keys(AE.gt(S, g, "ADBE Vector Scale"), [[B.t0, [0, 0]], [B.T(0.22), [128, 128]], [B.T(0.36), [90, 90]], [B.T(0.5), [100, 100]]], "easy");
        AE.shRays(B, S, "Işınlar", 8, 135 * k, 190 * k, 22.5, B.T(0.12), 0.45 * B.p, 2, 0.7, false);
        return 0.9;
    };
    // Merkezden dışarı fırlayan çizgiler (trim başı/sonu)
    AE.shRays = function (B, S, nm, n, r1, r2, a0, t, d, col, mult, jitter) {
        var g = AE.grp(S, nm), i;
        for (i = 0; i < n; i++) {
            var a = (a0 + i * 360 / n) * Math.PI / 180, rr = jitter ? r2 * (0.8 + 0.35 * AE.rnd(i, n)) : r2;
            AE.shPoly(S, g, [[Math.cos(a) * r1, Math.sin(a) * r1], [Math.cos(a) * rr, Math.sin(a) * rr]], false);
        }
        var ii = AE.sTrim(S, g);
        AE.keys(AE.trimP(S, g, ii, "end"), [[t, 0], [t + d * 0.55, 100]], "decel");
        AE.keys(AE.trimP(S, g, ii, "start"), [[t + d * 0.25, 0], [t + d, 100]], "kin");
        AE.shS(B, S, g, col, mult);
        return g;
    };
    AE.SH.bell = function (B, S) {
        var k = B.k, g = AE.grp(S, "Zil"), i;
        var V = [[0, -95], [-62, -30], [-72, 45], [-100, 72], [100, 72], [72, 45], [62, -30]];
        var I = [[35, 0], [4, -28], [0, -20], [10, -10], [0, 0], [8, 14], [4, 28]];
        var O = [[-35, 0], [-4, 28], [-8, 14], [0, 0], [-10, -10], [0, -20], [-4, -28]];
        var v = [], ins = [], outs = [];
        for (i = 0; i < V.length; i++) { v.push(mul(V[i], k)); ins.push(mul(I[i], k)); outs.push(mul(O[i], k)); }
        AE.sPath(S, g, v, ins, outs, true);
        AE.sEllipse(S, g, [24 * k, 24 * k], [0, -104 * k]);
        AE.sEllipse(S, g, [40 * k, 26 * k], [0, 88 * k]);
        AE.shF(B, S, g, 1);
        AE.shAt(S, g, [0, -104 * k]);
        AE.shPop(S, g, B.t0, 0.4 * B.p, 112);
        var t1 = B.T(0.3), per = 2.4 * B.p;
        AE.gt(S, g, "ADBE Vector Rotation").expression = "var t = time - " + AE.tstr(t1) + ";\n" +
            "t < 0 ? 0 : 16 * Math.sin((t % " + AE.n(per) + ") * " + AE.n(Math.PI * 2 * 2.4 / B.p) + ") * Math.exp(-(t % " + AE.n(per) + ") * " + AE.n(2.4 / B.p) + ")";
        // Rozet
        AE.colorCtl(S, "Renk 3", [1, 0.231, 0.188]);
        var b = AE.grp(S, "Rozet");
        AE.sEllipse(S, b, [52 * k, 52 * k], [68 * k, -66 * k]);
        AE.sStroke(S, b, [1, 1, 1], 5 * k);
        var fi = AE.sFill(S, b, [1, 0.231, 0.188]);
        try { AE.gi(S, b, fi).property("ADBE Vector Fill Color").expression = AE.shCol(3); } catch (e) { }
        AE.shAt(S, b, [68 * k, -66 * k]);
        AE.shPop(S, b, B.T(0.35), 0.3 * B.p, 125);
        // Rozet en üstte görünsün
        try { AE.rootV(S).property(b).moveTo(1); } catch (e2) { }
        return 4 * B.p;
    };
    AE.SH.check = function (B, S) {
        var k = B.k, m = AE.grp(S, "Onay");
        AE.shPoly(S, m, [[-46 * k, 2 * k], [-14 * k, 34 * k], [50 * k, -32 * k]], false);
        AE.shDraw(S, m, B.T(0.3), B.T(0.6), "kin");
        AE.shS(B, S, m, 2, 1.3);
        var g = AE.grp(S, "Daire");
        AE.sEllipse(S, g, [200 * k, 200 * k]);
        AE.shF(B, S, g, 1);
        AE.shPop(S, g, B.t0, 0.42 * B.p, 112);
        return 0.9;
    };
    AE.SH.line = function (B, S) {
        var W = (B.tb ? Math.max(B.tb.w * 1.1, 200 * B.k) : 700 * B.k) / 2, g = AE.grp(S, "Çizgi");
        AE.shPoly(S, g, [[-W, 0], [W, 0]], false);
        var ii = AE.sTrim(S, g), a = B.T(0.45), b = B.T(1.1), c = B.T(1.5);
        AE.keys(AE.trimP(S, g, ii, "start"), [[B.t0, 50], [a, 0], [b, 0], [c, 50]], "kin");
        AE.keys(AE.trimP(S, g, ii, "end"), [[B.t0, 50], [a, 100], [b, 100], [c, 50]], "kin");
        AE.shS(B, S, g, 1);
        return 1.6;
    };
    AE.SH.burst = function (B, S) {
        var k = B.k;
        AE.shRays(B, S, "Işınlar 1", 5, 70 * k, 200 * k, -90, B.t0, 0.55 * B.p, 1, 1, true);
        AE.shRays(B, S, "Işınlar 2", 5, 60 * k, 150 * k, -54, B.T(0.05), 0.55 * B.p, 2, 0.7, true);
        return 0.8;
    };
    AE.shStar = function (B, S, nm, R, pos, t, col) {
        var g = AE.grp(S, nm), v = [], ins = [], dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]], i;
        for (i = 0; i < 4; i++) { v.push([dirs[i][0] * R, dirs[i][1] * R]); ins.push([-dirs[i][0] * R * 0.62, -dirs[i][1] * R * 0.62]); }
        AE.sPath(S, g, v, ins, ins, true);
        AE.shF(B, S, g, col);
        AE.gt(S, g, "ADBE Vector Position").setValue(pos);
        var p = B.p;
        AE.keys(AE.gt(S, g, "ADBE Vector Scale"), [[t, [0, 0]], [t + 0.22 * p, [120, 120]], [t + 0.38 * p, [100, 100]], [t + 0.9 * p, [100, 100]], [t + 1.2 * p, [0, 0]]], "easy");
        AE.keys(AE.gt(S, g, "ADBE Vector Rotation"), [[t, -45], [t + 1.2 * p, 90]], "decel");
    };
    AE.SH.sparkle = function (B, S) {
        var k = B.k;
        AE.shStar(B, S, "Yıldız 1", 90 * k, [0, 0], B.t0, 1);
        AE.shStar(B, S, "Yıldız 2", 40 * k, [130 * k, -95 * k], B.T(0.15), 2);
        AE.shStar(B, S, "Yıldız 3", 30 * k, [-125 * k, 75 * k], B.T(0.3), 2);
        return 1.6;
    };
    AE.SH.ripple = function (B, S) {
        var k = B.k, D = 320 * k, i;
        for (i = 0; i < 3; i++) {
            var g = AE.grp(S, "Halka " + (i + 1)), t = B.T(i * 0.25), ii = AE.sEllipse(S, g, [0, 0]);
            AE.keys(AE.gi(S, g, ii).property("ADBE Vector Ellipse Size"), [[t, [0, 0]], [t + 0.9 * B.p, [D, D]]], "decel");
            AE.shS(B, S, g, i === 1 ? 2 : 1, 0.8);
            AE.keys(AE.gt(S, g, "ADBE Vector Group Opacity"), [[t, 100], [t + 0.9 * B.p, 0]], "accel");
        }
        return 1.4;
    };
    AE.SH.speed = function (B, S) {
        var k = B.k, W = B.comp.width * 0.45, i, n = 7;
        for (i = 0; i < n; i++) {
            var y = (-150 + 300 * i / (n - 1) + (AE.rnd(i, 3) - 0.5) * 30) * k, x0 = -W + AE.rnd(i, 5) * 120 * k, x1 = W - AE.rnd(i, 7) * 120 * k;
            var g = AE.grp(S, "Çizgi " + (i + 1)), t = B.T(AE.rnd(i, 9) * 0.35), d = (0.4 + AE.rnd(i, 11) * 0.2) * B.p;
            AE.shPoly(S, g, [[x0, y], [x1, y]], false);
            var ii = AE.sTrim(S, g);
            AE.keys(AE.trimP(S, g, ii, "end"), [[t, 0], [t + d, 100]], "decel");
            AE.keys(AE.trimP(S, g, ii, "start"), [[t + d * 0.35, 0], [t + d * 1.25, 100]], "kin");
            AE.shS(B, S, g, i % 3 === 1 ? 2 : 1, i % 2 ? 0.5 : 0.8);
        }
        return 1.2;
    };
    AE.SH.confetti = function (B, S) {
        var k = B.k, p = B.p, n = 24, i, cols = [1, 2, "mix"];
        for (i = 0; i < n; i++) {
            var g = AE.grp(S, "Konfeti " + (i + 1)), r1 = AE.rnd(i, 1), r2 = AE.rnd(i, 2), r3 = AE.rnd(i, 3);
            if (i % 3 === 2) { AE.sEllipse(S, g, [11 * k, 11 * k]); } else { AE.sRect(S, g, [16 * k, 9 * k], [0, 0]); }
            AE.shF(B, S, g, cols[i % 3]);
            // Çoğunlukla yukarı doğru saçılır, sonra yerçekimiyle düşer
            var a = -Math.PI / 2 + (r1 - 0.5) * Math.PI * 1.5, sp = (650 + r2 * 700) * k, vx = Math.cos(a) * sp, vy = Math.sin(a) * sp;
            var T = "var t = Math.max(0, time - " + AE.tstr(B.t0) + ") / " + AE.n(p) + ", e = 1 - Math.exp(-t * 2.8);\n";
            AE.gt(S, g, "ADBE Vector Position").expression = T + "[" + AE.n(vx / 2.8) + " * e, " + AE.n(vy / 2.8) + " * e + " + AE.n(520 * k) + " * t * t]";
            AE.gt(S, g, "ADBE Vector Rotation").expression = T + AE.n(r3 * 360) + " + t * " + AE.n((r3 - 0.5) * 900);
            AE.gt(S, g, "ADBE Vector Scale").expression = T + "var s = t < 0.12 ? t / 0.12 : 1;\n[100 * s * Math.cos(t * " + AE.n(6 + r2 * 8) + "), 100 * s]";
            AE.gt(S, g, "ADBE Vector Group Opacity").expression = T + "t < 1.3 ? 100 : Math.max(0, 100 - (t - 1.3) * 160)";
        }
        return 2.1 * p;
    };
    AE.shape = function (comp, P, warns) {
        var id = String(P.id || "").replace(/^sh_/, "");
        if (!AE.SH[id]) { throw new Fail("UNKNOWN", P.id); }
        var k = Math.min(comp.width, comp.height) / 1080 * clamp(Number(P.size) || 1, 0.1, 6), /* v5.4: dikey kompta taşmasın; v6: boyut */ t0 = comp.time, p = Number(P.pace), w = Number(P.width), i;
        p = p > 0 ? clamp(p, 0.3, 3) : 1;
        w = w > 0 ? clamp(w, 0.5, 200) : 10;
        var tb = AE.shTarget(comp, t0);
        var B = { comp: comp, k: k, p: p, t0: t0, w: w, tb: tb, P: P, made: [], pos: null, tip: null, mid: null,
            col: [null, AE.rgb(P.color, [0.675, 0.859, 0.235]), AE.rgb(P.color2, [1, 1, 1])],
            cx: tb ? tb.cx : comp.width / 2, cy: tb ? tb.cy : comp.height / 2 };
        B.T = function (x) { return t0 + x * p; };
        B.name = "FLUX Şekil · " + (AE.SH_NAMES[id] || id);
        var S = AE.shL(comp, B.name, B);
        B.name = S.name;
        B.made.push(S);
        var dur = AE.SH[id](B, S) || 2;
        // Yerleşim: oklar ucuyla hedefi gösterir (hedef ekranın solundaysa ayna)
        var pos = B.pos || [B.cx, B.cy];
        if (B.tip) {
            if (tb) {
                var gap = 24 * k, left = tb.cx >= comp.width * 0.4;
                if (left) { pos = [tb.x0 - gap - B.tip[0], tb.cy - B.tip[1]]; }
                else { AE.tf(S, "ADBE Scale").setValue([-100, 100]); pos = [tb.x0 + tb.w + gap + B.tip[0], tb.cy - B.tip[1]]; }
            } else { pos = [B.cx - B.mid[0], B.cy - B.mid[1]]; }
        }
        AE.tf(S, "ADBE Position").setValue(pos);
        var out = t0 + Math.max(4 * p, dur + 0.5);
        if (out > comp.duration && comp.duration - t0 > 1) { out = comp.duration; }
        for (i = 0; i < B.made.length; i++) {
            var L = B.made[i];
            L.moveToBeginning();
            try { L.inPoint = t0; L.outPoint = out; } catch (e0) { }
        }
        // cust2: Paket = Prekompoz (varsayılan): öğenin tüm katmanları öğe adını taşıyan TEK prekompa
        if (P.pack !== "layer") {
            var PL = AE.packShape(comp, B, id, t0, out, warns);
            if (PL) { B.made = [PL]; }
        }
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e1) { } }
        for (i = 0; i < B.made.length; i++) { try { B.made[i].selected = true; } catch (e2) { } }
        return B.made.length;
    };
    // Şekil öğesini prekompoze eder (katman sırası / zamanlama / ifadeler korunur; collapse ile vektör netliği)
    AE.packShape = function (comp, B, id, t0, out, warns) {
        var idx = [], i, top = 1e9, pc, nm = "FLUX Şekil · " + (AE.SH_NAMES[id] || id), k = 2, used = true;
        for (i = 0; i < B.made.length; i++) { idx.push(B.made[i].index); if (B.made[i].index < top) { top = B.made[i].index; } }
        try {
            while (used && k < 500) {
                used = false;
                for (i = 1; i <= app.project.numItems; i++) { if (app.project.item(i).name === nm) { used = true; break; } }
                if (used) { nm = "FLUX Şekil · " + (AE.SH_NAMES[id] || id) + " " + (k++); }
            }
        } catch (eN) { }
        try { pc = comp.layers.precompose(idx, nm, true); } catch (eP) { warns.push("SH_PACK_FAIL"); return null; }
        try { pc.comment = "FLUX:sh=" + id; } catch (eC) { }
        var f = AE.fluxFolder(); if (f) { try { pc.parentFolder = f; } catch (eF) { } }
        var PL = comp.layer(top);
        try { PL.inPoint = t0; PL.outPoint = out; } catch (eI) { }
        try { PL.collapseTransformation = true; } catch (eT) { }
        try { PL.label = 9; } catch (eL) { }
        warns.push("SH_PACKED");
        return PL;
    };
    // ==== v3.6: Çizgi animasyonları — yol oluşturma anında bir kez hesaplanır, ifadeye bağlı değildir ====
    // Geçici bir null üzerinde ifade çalıştırıp sonucu okur (AE'nin kendi 3D matematiği), sonra null'ı siler
    AE.probe = function (comp, exprs, t) {
        var out = [], i, N = null;
        try {
            N = comp.layers.addNull();
            N.name = "FLUX Ölçüm";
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
    AE.isMoraj = function (L) { return /^(FLUX|Moraj)/.test(L.name); };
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
            if (AE.isCamLight(L) || (AE.isMoraj(L) && !/^FLUX Çizim Alanı/.test(L.name))) { continue; }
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
            if (sh && sh.vertices && sh.vertices.length >= 2) { return { L: L, sh: sh, g: gx, mask: !gx && L.matchName !== "ADBE Vector Layer" }; }
        }
        return null;
    };
    // Çizilen yolu ekran (comp) koordinatına çevirir: her köşe için [köşe, giriş tutamağı, çıkış tutamağı] (mutlak)
    // Çizilen yolun katman uzayındaki noktaları (grup dönüşümü uygulanmış): [köşe, giriş, çıkış, köşe, ...]
    AE.layPts = function (src) {
        var sh = src.sh, n = sh.vertices.length, pts = [], i;
        var gp = [0, 0], ga = [0, 0], gs = [100, 100];
        var arr2 = function (v, d) { return (v && v.length >= 2 && !isNaN(v[0]) && !isNaN(v[1])) ? v : d; };
        if (src.g) { try { gp = arr2(src.g.property("ADBE Vector Position").value, gp); ga = arr2(src.g.property("ADBE Vector Anchor").value, ga); gs = arr2(src.g.property("ADBE Vector Scale").value, gs); } catch (e0) { } }
        var lay = function (v) { return [(v[0] - ga[0]) * gs[0] / 100 + gp[0], (v[1] - ga[1]) * gs[1] / 100 + gp[1]]; };
        for (i = 0; i < n; i++) {
            var v = sh.vertices[i], a = (sh.inTangents && sh.inTangents[i]) || [0, 0], b = (sh.outTangents && sh.outTangents[i]) || [0, 0];
            pts.push(lay(v), lay([v[0] + a[0], v[1] + a[1]]), lay([v[0] + b[0], v[1] + b[1]]));
        }
        return pts;
    };
    AE.toScreen = function (comp, src, t) {
        var sh = src.sh, L = src.L, n = sh.vertices.length, pts = AE.layPts(src), out = [], i, k;
        var arr2 = function (v, d) { return (v && v.length >= 2 && !isNaN(v[0]) && !isNaN(v[1])) ? v : d; };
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
        var cam = AE.camera(comp), src = AE.drawnPath(list, t0), G = null, i, j;
        // v4.4: 3D katmana (ör. FLUX Çizim Alanı) çizilen yol zaten zeminde: izdüşüm gerekmez
        if (src && src.L.threeDLayer) {
            var lp = AE.layPts(src), R3 = [];
            for (i = 0; i < lp.length; i += 3) { R3.push([lp[i], lp[i + 1], lp[i + 2]]); }
            var F3 = src.L;
            if (/^FLUX Çizim Alanı/.test(src.L.name) && src.L.parent) { F3 = src.L.parent; }
            AE.uniqueTarget(comp, F3);
            if (src.L.matchName === "ADBE Vector Layer" && !/^FLUX Çizim Alanı/.test(src.L.name)) { try { src.L.enabled = false; } catch (eh) { } }
            G = { F: F3, pts: R3, closed: !!src.sh.closed };
            warns.push("LINE_GROUND");
            targets = [];
        }
        var F = G ? G.F : (targets.length ? targets[0] : null);
        // 3D katmanlar arasından çizimin kendisini hedef sayma
        if (!G && src && targets.length && targets[0] === src.L) { targets = targets.slice(1); F = targets.length ? targets[0] : null; }
        if (!G && targets.length >= 2 && !src) {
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
                var q = AE.probe(comp, ex2, t0), R = [], miss = 0;
                for (i = 0; i < scr.pts.length; i++) {
                    var a = q[3 * i], b = q[3 * i + 1], d = q[3 * i + 2];
                    if (!a || !(a[2] > 0)) { miss++; continue; }
                    // tutamak yüzeye inmiyorsa köşeye yapıştır (yumuşaklık kaybolur ama çizgi zeminde kalır)
                    var bb = (b && b[2] > 0) ? [b[0], b[1]] : [a[0], a[1]], dd = (d && d[2] > 0) ? [d[0], d[1]] : [a[0], a[1]];
                    R.push([[a[0], a[1]], bb, dd]);
                }
                // v4.4: ufkun üstünde kalan birkaç nokta yüzünden tüm çizgiyi ekrana düşürme; inen noktalarla devam et
                if (R.length >= 2) { G = { F: F, pts: R, closed: scr.closed && !miss }; if (miss) { warns.push("LINE_CLIPPED"); } } else { warns.push("LINE_2D"); }
                if (G && AE.isFlatNull(F) && F.nullLayer) { warns.push("GROUND_UPRIGHT"); }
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
    // ---- v4.5 Yola yazı / zemin yazısı: ortak yardımcılar ----
    // Yazının kullanıcı kontrolleri (Özelleştir panelinde görünür): renk, boyut, opaklık
    AE.textCtl = function (X, col, scaleName) {
        AE.colorCtl(X, "Yazı Rengi", col);
        AE.slider(X, scaleName, 100);
        AE.slider(X, "Opaklık", 100);
        var fnm = AE.addFx(X, "ADBE Fill", "FLUX Renk");
        try { AE.fxp(X, fnm, "ADBE Fill-0002", /colou?r|renk/i).expression = "effect(\"Yazı Rengi\")(1)"; } catch (e0) { }
        try { AE.tf(X, "ADBE Opacity").expression = "value * effect(\"Opaklık\")(1) / 100"; } catch (e1) { }
    };
    // Harf harf giriş: Range Selector'ün Start'ı 0 -> 100 (anahtarlar düzenlenebilir, panel gerekmez). Dönüş: süre
    AE.charReveal = function (X, t1) {
        var n = Math.max(1, AE.textStr(X).replace(/\s+/g, "").length), T = clamp(0.4 + n * 0.05, 0.6, 2.2);
        AE.centerGlyphs(X);
        var idx = AE.newAnim(X, "FLUX Giriş", [["ADBE Text Opacity", 0], ["ADBE Text Scale 3D", [35, 35, 100]], ["ADBE Text Blur", [6, 6]]]);
        AE.sels(X, idx).addProperty("ADBE Text Selector");
        var k = AE.sels(X, idx).numProperties;
        try { AE.sels(X, idx).property(k).name = "Harf Sırası"; } catch (e0) { }
        AE.keys(AE.sels(X, idx).property(k).property("ADBE Text Percent Start"), [[t1, 0], [t1 + T, 100]], "easy");
        return T;
    };
    // Katman uzayındaki (x, y) noktasının ekran konumu + kameraya göre derinliği (>0: kameranın önünde)
    AE.scrExpr = function (nm, x, y, cam) {
        return "var L = thisComp.layer(" + AE.q(nm) + "), p = L.toComp([" + AE.n(x) + ", " + AE.n(y) + ", 0]);\n" +
            (cam ? "var c = thisComp.activeCamera.fromWorld(L.toWorld([" + AE.n(x) + ", " + AE.n(y) + ", 0]));\n[p[0], p[1], c[2]]" : "[p[0], p[1], 1]");
    };
    // Katman düzleminin (x, y) çevresinde ekrana izdüşümü: birim başına ekran vektörleri e1 (x), e2 (y); det < 0: arkadan (ayna) görünür
    AE.planeJ = function (comp, nm, x, y, t, d) {
        d = d || 10;
        var s = AE.probe(comp, [AE.compExpr(nm, x, y), AE.compExpr(nm, x + d, y), AE.compExpr(nm, x, y + d)], t);
        if (!s[0] || !s[1] || !s[2]) { return null; }
        var e1 = [(s[1][0] - s[0][0]) / d, (s[1][1] - s[0][1]) / d], e2 = [(s[2][0] - s[0][0]) / d, (s[2][1] - s[0][1]) / d];
        return { o: s[0], e1: e1, e2: e2, det: e1[0] * e2[1] - e1[1] * e2[0] };
    };
    // Düzlemde ekranda sağa bakan yön: flip = arkadan görünüyorsa (katman X'te 180° çevrilir). Dönüş: { flip, rz (derece), ppu (birim başına piksel) }
    AE.readDir = function (J, flip) {
        var R = { flip: false, rz: 0, ppu: 0 };
        if (!J) { return R; }
        R.flip = flip === undefined ? J.det < 0 : !!flip;
        var a = J.e1, b = R.flip ? [-J.e2[0], -J.e2[1]] : J.e2, dt = a[0] * b[1] - a[1] * b[0];
        if (!(Math.abs(dt) > 1e-12)) { return R; }
        var ux = b[1] / dt, uy = -a[1] / dt, L = Math.sqrt(ux * ux + uy * uy);
        R.rz = Math.atan2(uy, ux) * 180 / Math.PI;
        R.ppu = L > 1e-12 ? 1 / L : 0;
        return R;
    };
    // Çizilmiş yolun maske ifadesi: "Yazı Boyutu" katmanı büyütürken yol dünyada yerinde kalsın
    AE.maskExpr = function (sp, ctl) {
        var A = function (arr) { var o = []; for (var i = 0; i < arr.length; i++) { o.push("[" + AE.n(arr[i][0]) + ", " + AE.n(arr[i][1]) + "]"); } return "[" + o.join(", ") + "]"; };
        return "var s = Math.max(0.01, effect(" + AE.q(ctl) + ")(1) / 100);\nvar V = " + A(sp.V) + ", I = " + A(sp.I) + ", O = " + A(sp.O) + ";\n" +
            "for (var i = 0; i < V.length; i++) { V[i] = [V[i][0] / s, V[i][1] / s]; I[i] = [I[i][0] / s, I[i][1] / s]; O[i] = [O[i][0] / s, O[i][1] / s]; }\ncreatePath(V, I, O, false)";
    };
    // Yol boyunca akan yazı. G: lineGeom çıktısı (F = zemin null'ı: 3D, zemin düzleminde; F yok: ekranda 2D). widthPx: yazı boyu = bunun ~%80'i
    AE.pathText = function (comp, G, P, c, t1, style, widthPx) {
        var str = String(P.label || "").replace(/^\s+|\s+$/g, "") || "Yol", i;
        var X = AE.newText(comp, str, 100, c.ink, "FLUX Yol Yazısı · " + str);
        AE.textCtl(X, style === "outline" ? c.acc : c.ink, "Yazı Boyutu");
        AE.styleText(X, style || "fill", c);
        var p = X.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value;
        try { td.justification = ParagraphJustification.CENTER_JUSTIFY; } catch (e0) { }
        try { td.baselineShift = -34; } catch (e1) { }
        p.setValue(td);
        AE.inFrame(X, G);
        try { X.autoOrient = AutoOrientType.NO_AUTO_ORIENT; } catch (ea) { }
        var k = Math.max(0.0001, widthPx * G.K * 0.8 / 100);
        var sc = AE.tf(X, "ADBE Scale");
        sc.setValue(G.F ? [k * 100, k * 100, k * 100] : [k * 100, k * 100]);
        try { sc.expression = "value * effect(\"Yazı Boyutu\")(1) / 100"; } catch (es) { }
        var sp = AE.gShape(G, k);
        // Zemin arkadan görünüyorsa (ayna): katmanı X'te çevir, yolu da aynala (dünyada yeri değişmez)
        if (G.F) {
            var m = G.pts[Math.floor(G.pts.length / 2)][0], J = AE.planeJ(comp, G.F.name, m[0], m[1], t1);
            if (J && J.det < 0) {
                try { AE.tf(X, "ADBE Rotate X").setValue(180); } catch (ex) { }
                for (i = 0; i < sp.V.length; i++) { sp.V[i] = [sp.V[i][0], -sp.V[i][1]]; sp.I[i] = [sp.I[i][0], -sp.I[i][1]]; sp.O[i] = [sp.O[i][0], -sp.O[i][1]]; }
            }
        }
        var M = X.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
        try { M.name = "FLUX Yol"; } catch (en) { }
        try { M.maskMode = MaskMode.NONE; } catch (e2) { }
        var sh = new Shape();
        sh.vertices = sp.V; sh.inTangents = sp.I; sh.outTangents = sp.O; sh.closed = false;
        var ms = X.property("ADBE Mask Parade").property(1).property("ADBE Mask Shape");
        ms.setValue(sh);
        try { ms.expression = AE.maskExpr(sp, "Yazı Boyutu"); } catch (em) { }
        var po = X.property("ADBE Text Properties").property("ADBE Text Path Options");
        po.property("ADBE Text Path").setValue(1);
        // Ekranda ters okunmasın: yolun başı sağdaysa yolu ters çevir
        var a = G.pts[0][0], b = G.pts[G.pts.length - 1][0], sa = a, sb = b;
        if (G.F) {
            var s = AE.probe(comp, [AE.compExpr(G.F.name, a[0], a[1]), AE.compExpr(G.F.name, b[0], b[1])], t1);
            sa = s[0]; sb = s[1];
        }
        try { if (sa && sb && sb[0] < sa[0]) { po.property("ADBE Text Reverse Path").setValue(1); } } catch (e3) { }
        AE.charReveal(X, t1);
        try { X.label = 10; } catch (e4) { }
        return [X];
    };
    // Yola yazı: kullanıcının Çizim Alanı'na (ya da başka bir katmana) çizdiği yol boyunca
    AE.roadText = function (comp, list, P, warns, t0) {
        var src = AE.drawnPath(list, t0), srcList = list, i;
        if (!src) {
            // seçimde yol yok: kompozisyondaki Çizim Alanı'na çizilmiş en üstteki yolu kullan
            for (i = 1; i <= comp.numLayers && !src; i++) {
                var L = comp.layer(i);
                if (/^FLUX Çizim Alanı/.test(L.name)) { var s2 = AE.drawnPath([L], t0); if (s2) { src = s2; srcList = [L]; } }
            }
        }
        if (!src) { throw new Fail("ROADTEXT_DRAW"); }
        var G = AE.lineGeom(comp, srcList, [], t0, warns);
        if (!G.F) { warns.push("ROADTEXT_2D"); }
        return AE.pathText(comp, G, P, AE.colors(P), t0, P.dir || "fill", Math.round(comp.height * 0.055) * (P.size || 1));
    };
    // Yazı stilleri: dolu / kontur / parlak
    AE.styleText = function (X, style, c) {
        var p = X.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value;
        try {
            if (style === "outline") { td.applyFill = false; td.applyStroke = true; td.strokeColor = [c.acc[0], c.acc[1], c.acc[2]]; td.strokeWidth = td.fontSize * 0.06; }
            else { td.applyFill = true; td.fillColor = [c.ink[0], c.ink[1], c.ink[2]]; td.applyStroke = false; }
            td.tracking = 40;
        } catch (e) { }
        AE.setFont(p, td, "head", 900);
        if (style === "glow") { AE.glow(X, 30, 1.1); } else if (style !== "outline") { AE.shadow(X); }
    };
    // ---- v4.5 Zemin yazısı: FLUX Zemin düzlemine yatık, kameradan okunur yönde ----
    AE.isGroundZ = function (L) {
        if (!L || L instanceof TextLayer) { return false; }
        var c = "";
        try { c = String(L.comment || ""); } catch (e) { c = ""; }
        if (/Çizim Alanı/.test(L.name)) { return false; }
        return c === "FLUX#zemin" || /^FLUX Zemin( \d+)?$/.test(L.name);
    };
    // L ya da üst katmanlarından biri zemin null'ı mı (Çizim Alanı ya da zemine bağlı öğeler)
    AE.groundOf = function (L) {
        for (var k = 0; L && k < 8; k++) { if (AE.isGroundZ(L)) { return L; } try { L = L.parent; } catch (e) { L = null; } }
        return null;
    };
    AE.findGroundZ = function (comp) {
        for (var i = 1; i <= comp.numLayers; i++) { if (AE.isGroundZ(comp.layer(i))) { return comp.layer(i); } }
        return null;
    };
    AE.groundText = function (comp, list, P, warns, t0) {
        var c = AE.colors(P), str = AE.label(P, "Konum"), style = P.dir || "fill", cam = AE.camera(comp), W = comp.width, H = comp.height;
        var Z = null, pts = [], at = [0, 0], i;
        for (i = 0; i < list.length && !Z; i++) { if (!AE.isCamLight(list[i])) { Z = AE.groundOf(list[i]); } }
        if (!Z) {
            for (i = 0; i < list.length; i++) {
                var L = list[i];
                if (AE.isCamLight(L) || !L.threeDLayer || AE.isMoraj(L)) { continue; }
                pts.push(L);
            }
            Z = AE.findGroundZ(comp);
            if (pts.length && !Z) {
                if (pts.length === 2) { throw new Fail("NEED_POINTS", "3"); }
                Z = AE.makeGround(comp, pts, warns).Z;
                warns.push("GROUND_MADE");
                pts = [];
            }
            if (!Z) { throw new Fail("GROUND_NEED"); }
        }
        var zn = AE.uniqueTarget(comp, Z);
        if (!cam) { warns.push("NO_CAMERA"); }
        // Konum: seçili null'lar varsa zemindeki ortalamaları, yoksa zeminin merkezi
        if (pts.length) {
            var ex = [], n = 0, ax = 0, ay = 0;
            for (i = 0; i < pts.length; i++) { ex.push("var Z = thisComp.layer(" + AE.q(zn) + "), L = thisComp.layer(" + AE.q(AE.uniqueTarget(comp, pts[i])) + ");\nZ.fromWorld(L.toWorld(L.anchorPoint))"); }
            var r = AE.probe(comp, ex, t0);
            for (i = 0; i < r.length; i++) { if (r[i]) { ax += r[i][0]; ay += r[i][1]; n++; } }
            if (n) { at = [ax / n, ay / n]; }
        }
        // ekran dışında / kameranın arkasındaysa: ekranın alt-ortasından zemine inen noktaya al
        if (cam) {
            var v = AE.probe(comp, [AE.scrExpr(zn, at[0], at[1], true)], t0)[0];
            if (!v || !(v[2] > 0) || v[0] < W * 0.08 || v[0] > W * 0.92 || v[1] < H * 0.08 || v[1] > H * 0.95) {
                var q = AE.probe(comp, [AE.projExpr(zn, W / 2, H * 0.62)], t0)[0];
                if (q && q[2] > 0) { at = [q[0], q[1]]; }
            }
        }
        var X = AE.newText(comp, str, 200, c.ink, "FLUX Zemin Yazısı · " + str);
        AE.textCtl(X, style === "outline" ? c.acc : c.ink, "Ölçek");
        AE.styleText(X, style, c);
        var rc = AE.rect(X, t0), an = [rc.left + rc.width / 2, rc.top + rc.height / 2, 0];
        X.threeDLayer = true;
        if (X.setParentWithJump) { X.setParentWithJump(Z); } else { X.parent = Z; }
        try { X.autoOrient = AutoOrientType.NO_AUTO_ORIENT; } catch (e0) { }
        AE.tf(X, "ADBE Anchor Point").setValue(an);
        AE.tf(X, "ADBE Position").setValue([at[0], at[1], 0]);
        try { AE.tf(X, "ADBE Orientation").setValue([0, 0, 0]); AE.tf(X, "ADBE Rotate Y").setValue(0); } catch (e1) { }
        // Yön: düzlemde ekranda sağa bakan eksen (Rotate Z), arkadan görünüyorsa X'te 180°
        var J = AE.planeJ(comp, zn, at[0], at[1], t0), D = AE.readDir(J);
        var setRot = function (fl, rz) {
            try { AE.tf(X, "ADBE Rotate X").setValue(fl ? 180 : 0); } catch (e2) { }
            try { AE.tf(X, "ADBE Rotate Z").setValue(rz); } catch (e3) { }
        };
        // ölçerek doğrula: yazının x ekseni ekranda sağa bakmalı, ayna olmamalı. Dönüş: sapma (derece) ya da null
        var check = function (fl, rz) {
            setRot(fl, rz);
            var s = AE.probe(comp, [AE.compExpr(X.name, an[0], an[1]), AE.compExpr(X.name, an[0] + 100, an[1]), AE.compExpr(X.name, an[0], an[1] + 100)], t0);
            if (!s[0] || !s[1] || !s[2]) { return null; }
            var dx = [s[1][0] - s[0][0], s[1][1] - s[0][1]], dy = [s[2][0] - s[0][0], s[2][1] - s[0][1]];
            if (dx[0] * dy[1] - dx[1] * dy[0] <= 0) { return 999; }
            return Math.abs(Math.atan2(dx[1], dx[0]) * 180 / Math.PI);
        };
        var best = { fl: D.flip, rz: D.rz, e: check(D.flip, D.rz) };
        if (best.e !== null && best.e > 3) {
            var D2 = AE.readDir(J, !D.flip), C = [[D.flip, D.rz + 180], [D.flip, -D.rz], [!D.flip, D2.rz], [!D.flip, -D2.rz]];
            for (i = 0; i < C.length && best.e > 3; i++) {
                var e = check(C[i][0], C[i][1]);
                if (e !== null && e < best.e) { best = { fl: C[i][0], rz: C[i][1], e: e }; }
            }
        }
        setRot(best.fl, best.rz);
        // Boy: ekran genişliğinin ~%35'i
        var k = 100, ppu = best.fl === D.flip ? D.ppu : AE.readDir(J, best.fl).ppu;
        if (ppu > 1e-9 && rc.width > 1) { k = clamp(W * 0.35 * (P.size || 1) / (rc.width * ppu) * 100, 0.01, 100000); }
        AE.tf(X, "ADBE Scale").setValue([k, k, k]);
        try { AE.tf(X, "ADBE Scale").expression = "value * effect(\"Ölçek\")(1) / 100"; } catch (e4) { }
        try { X.collapseTransformation = true; } catch (e5) { }
        AE.charReveal(X, t0);
        try { X.label = 10; } catch (e6) { }
        return [X];
    };
    // Seçim yoksa: imleçte, kameranın baktığı yerde bir konum null'u oluştur
    AE.autoNull = function (comp, t0, warns) {
        var R = comp.layers.addNull(), pos = [comp.width / 2, comp.height / 2, 0];
        R.name = AE.layerName(comp, "FLUX Konum Noktası");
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
        var R = AE.anchorNull(comp, T, "FLUX Dev Yazı", AE.depthScale(comp, T, t0, 200, 0.16) * (P.size || 1));
        var X = AE.newText(comp, str, 200, c.ink, "FLUX Dev 3D · " + str);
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
    // ==== v4.4: Ölçüler — alan, yükseklik, kat, mesafe, m² fiyatı ====
    // Ortak çizici: 2D Sayaç (counter.jsx -> ms_*) ve 3D Konum (ms3_*) aynı kodu kullanır.
    // M = { comp, K (Kontrol katmanı), kon (adı), O: [x, y] çıkış noktası, s: ölçek, three: 3D mi, par: ebeveyn (yalnız yedek 3D yolunda),
    //       t0: zaman kayması, acc / ink / box: renkler, v: { from, to, dec, dur, sep, dp, pre, unit, cap }, len, lw, lenName, ctl: [], edit: [], made: [] }
    // Tüm ifadeler yalnızca aynı kompozisyondaki katmanlara (adıyla) bakar; dış kompozisyona referans yok.
    AE.MS_CAP = 0.358; // büyük harf / rakam yüksekliğinin yarısı (em)
    AE.MS_LIME = [0.675, 0.859, 0.235];
    AE.MS_BOX = [0.043, 0.051, 0.051];
    AE.MS_FMT = "function fmt(v, n, sep, dp) {\n" +
        "    var s = Math.abs(v).toFixed(n), p = s.split(\".\"), i = p[0], o = \"\";\n" +
        "    while (i.length > 3) { o = sep + i.substr(i.length - 3) + o; i = i.substr(0, i.length - 3); }\n" +
        "    o = i + o;\n" +
        "    return (v < 0 && Number(s) !== 0 ? \"-\" : \"\") + o + (n > 0 ? dp + p[1] : \"\");\n" +
        "}\n";
    AE.msFmt = function (v, n, sep, dp) {
        var s = Math.abs(v).toFixed(n), p = s.split("."), i = p[0], o = "";
        while (i.length > 3) { o = sep + i.substr(i.length - 3) + o; i = i.substr(0, i.length - 3); }
        o = i + o;
        return (v < 0 && Number(s) !== 0 ? "-" : "") + o + (n > 0 ? dp + p[1] : "");
    };
    AE.msE = function (M, nm) { return "thisComp.layer(" + AE.q(M.kon) + ").effect(" + AE.q(nm) + ")(1)"; };
    AE.msV = function (M, nm) { return AE.msE(M, nm) + ".value"; };
    AE.msXY = function (M, xs, ys) { return "[" + xs + ", " + ys + (M.three ? ", value[2]" : "") + "]"; };
    AE.msP = function (M, x, y) { return M.three ? [x, y, 0] : [x, y]; };
    // Sayma ilerlemesi (counter.jsx ile aynı eğri): a, b, d, t, e, v
    AE.msCnt = function (M, delay) {
        return "var a = " + AE.msV(M, "Başlangıç") + ", b = " + AE.msV(M, "Bitiş") + ";\n" +
            "var d = Math.max(0.01, " + AE.msV(M, "Süre") + ");\n" +
            "var t = Math.min(Math.max((time - " + AE.n(M.t0 + delay) + ") / d, 0), 1);\n" +
            "var e = t >= 1 ? 1 : (1 - Math.pow(2, -10 * t)) / (1 - Math.pow(2, -10));\n" +
            "var v = a + (b - a) * e;\n";
    };
    // Çizim ilerlemesi q (ease-out cubic)
    AE.msDrw = function (M, at, d) {
        return "var q = Math.min(Math.max((time - " + AE.n(M.t0 + at) + ") / " + AE.n(d) + ", 0), 1);\nq = 1 - Math.pow(1 - q, 3);\n";
    };
    AE.msLW = function (M) { return "var lw = Math.max(0.1, " + AE.msV(M, "Çizgi Kalınlığı") + ");\n"; };
    AE.msLen = function (M) { return "var L = Math.max(0, " + AE.msV(M, M.lenName) + ");\n"; };
    AE.msHook = function (M, L) {
        if (M.three) { L.threeDLayer = true; }
        if (M.par) {
            if (L.setParentWithJump) { L.setParentWithJump(M.par); } else { L.parent = M.par; }
            try { L.autoOrient = AutoOrientType.NO_AUTO_ORIENT; } catch (e0) { }
            try { AE.tf(L, "ADBE Orientation").setValue([0, 0, 0]); } catch (e1) { }
        }
        try { AE.tf(L, "ADBE Scale").setValue(M.three ? [100, 100, 100] : [100, 100]); } catch (e2) { }
        try { L.label = M.three ? 10 : 9; } catch (e3) { }
        M.made.push(L);
    };
    AE.msShape = function (M, nm) {
        var S = M.comp.layers.addShape();
        S.name = AE.layerName(M.comp, nm);
        AE.msHook(M, S);
        AE.tf(S, "ADBE Anchor Point").setValue([0, 0, 0]);
        AE.pos(S).setValue(AE.msP(M, M.O[0], M.O[1]));
        return S;
    };
    // Yazı: font AE.newText'ten gelir (burada font adı yazılmaz). Bağlantı noktası yazının dikey ortası.
    AE.msText = function (M, str, size, nm, o) {
        o = o || {};
        // rakam ve birimler önizlemedeki gibi ZT Hakimi (body); başlık yazıları da Hakimi
        var X = AE.newText(M.comp, str, size, o.acc ? M.acc : M.ink, nm, o.role || (nm === "Sayı" || nm === "Birim" ? "body" : "head"), o.w || (nm === "Sayı" ? 700 : (nm === "Birim" ? 600 : 800)));
        AE.msHook(M, X);
        var p = X.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value;
        try { td.justification = o.center ? ParagraphJustification.CENTER_JUSTIFY : ParagraphJustification.LEFT_JUSTIFY; } catch (e1) { }
        try { td.tracking = o.track || 0; } catch (e2) { }
        try { p.setValue(td); } catch (e3) { }
        AE.tf(X, "ADBE Anchor Point").setValue([0, -AE.MS_CAP * size, 0]);
        AE.pos(X).setValue(AE.msP(M, M.O[0] + (o.x || 0), M.O[1] + (o.y || 0)));
        try {
            var fnm = AE.addFx(X, "ADBE Fill", "Renk");
            AE.fxp(X, fnm, "ADBE Fill-0002", /colou?r|renk/i).expression = AE.msE(M, o.acc ? "Renk 1" : "Yazı Rengi");
        } catch (e4) { }
        if (M.three) { try { AE.shadow(X); } catch (e5) { } }
        X.msSize = size;
        return X;
    };
    AE.msFill = function (M, S, g, which, op) {
        var ii = AE.sFill(S, g, which === "Renk 1" ? M.acc : (which === "Kutu Rengi" ? M.box : M.ink), op);
        AE.gi(S, g, ii).property("ADBE Vector Fill Color").expression = AE.msE(M, which);
        return ii;
    };
    AE.msStroke = function (M, S, g, which, op) {
        var ii = AE.sStroke(S, g, which === "Renk 1" ? M.acc : M.ink, M.lw, op);
        AE.gi(S, g, ii).property("ADBE Vector Stroke Color").expression = AE.msE(M, which);
        AE.gi(S, g, ii).property("ADBE Vector Stroke Width").expression = AE.msLW(M) + "lw";
        return ii;
    };
    // Dolu dikdörtgen çizgi (boyut / konum ifadeyle)
    AE.msBar = function (M, S, nm, sizeX, posX, which, op) {
        var g = AE.grp(S, nm), ii = AE.sRect(S, g, [10, 10]);
        AE.gi(S, g, ii).property("ADBE Vector Rect Size").expression = sizeX;
        if (posX) { AE.gi(S, g, ii).property("ADBE Vector Rect Position").expression = posX; }
        AE.msFill(M, S, g, which || "Renk 1", op);
        return g;
    };
    // Ok başı (açık V): ucu (tx, ty), rot = yön (0 yukarı, 90 sağ, 180 aşağı, -90 sol)
    AE.msHead = function (M, S, nm, a, rot, posX, rotX) {
        var g = AE.grp(S, nm);
        AE.sPath(S, g, [[-a, a], [0, 0], [a, a]], null, null, false);
        AE.msStroke(M, S, g, "Renk 1");
        AE.gt(S, g, "ADBE Vector Rotation").setValue(rot);
        if (posX) { AE.gt(S, g, "ADBE Vector Position").expression = posX; }
        if (rotX) { AE.gt(S, g, "ADBE Vector Rotation").expression = rotX; }
        return g;
    };
    AE.msCtl = function (M, list) {
        for (var i = 0; i < list.length; i++) { AE.slider(M.K, list[i][0], list[i][1]); M.ctl.push(list[i][0]); }
    };
    AE.msColors = function (M, box) {
        AE.colorCtl(M.K, "Renk 1", M.acc); M.ctl.push("Renk 1");
        AE.colorCtl(M.K, "Yazı Rengi", M.ink); M.ctl.push("Yazı Rengi");
        if (box) { AE.colorCtl(M.K, "Kutu Rengi", M.box); M.ctl.push("Kutu Rengi"); }
    };
    AE.msCheck = function (M, nm, on) {
        var e = AE.addFx(M.K, "ADBE Checkbox Control", nm);
        try { AE.fxp(M.K, e, "ADBE Checkbox Control-0001", /check|onay|kutu/i).setValue(on ? 1 : 0); } catch (x) { }
        M.ctl.push(nm);
    };
    AE.msFade = function (M, L, at, d, to) {
        AE.keys(AE.tf(L, "ADBE Opacity"), [[M.t0 + at, 0], [M.t0 + at + d, to === undefined ? 100 : to]], "easy");
    };
    // Sayı + birim: birim sayının sağında, taban çizgisi hizalı. xy: X / Y değişkenlerini tanımlayan ifade; A: 0 sol, 0.5 orta, 1 sağ hizalı
    AE.msPair = function (M, size, uRatio, xy, A, delay) {
        var v = M.v, us = Math.round(size * uRatio * 10) / 10, G = AE.n(Math.round(size * 0.12));
        var N = AE.msText(M, v.pre + AE.msFmt(v.to, v.dec, v.sep, v.dp), size, "Sayı");
        var U = AE.msText(M, v.unit, us, "Birim", { acc: true });
        M.edit.push(U);
        var pre = "var pre = " + AE.q(v.pre) + ";\n";
        if (M.preL) {
            pre += "try { pre = \"\" + thisComp.layer(" + AE.q(M.preL.name) + ").text.sourceText; } catch (err) { }\n" +
                "if (/^\\s*$/.test(pre)) { pre = \"\"; }\n";
        }
        N.property("ADBE Text Properties").property("ADBE Text Document").expression = AE.MS_FMT + AE.msCnt(M, delay) +
            "var n = Math.round(Math.min(Math.max(" + AE.msV(M, "Ondalık") + ", 0), 6));\n" + pre +
            "pre + fmt(v, n, " + AE.q(v.sep) + ", " + AE.q(v.dp) + ")";
        var rr = "var r = thisComp.layer(" + AE.q(N.name) + ").sourceRectAtTime(time, false), u = thisComp.layer(" + AE.q(U.name) + ").sourceRectAtTime(time, false);\n";
        AE.pos(N).expression = xy + rr + "var g = u.width > 0 ? " + G + " : 0, w = r.width + g + u.width;\n" + AE.msXY(M, "X - w * (" + A + ") - r.left", "Y");
        AE.pos(U).expression = "var S = thisComp.layer(" + AE.q(N.name) + "), p = S.transform.position;\n" + rr +
            AE.msXY(M, "p[0] + r.left + r.width + " + G + " - u.left", "p[1] + " + AE.n(AE.MS_CAP * (size - us)));
        return { N: N, U: U };
    };
    // Kutu: verilen yazıların sınırları + dolgu (anchor ofsetleri sabit: -CAP * boyut)
    AE.msBoxExpr = function (M, ls) {
        var q = [], a = [], i;
        for (i = 0; i < ls.length; i++) { q.push(AE.q(ls[i].name)); a.push(AE.n(AE.MS_CAP * ls[i].msSize)); }
        return "var N = [" + q.join(", ") + "], A = [" + a.join(", ") + "], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;\n" +
            "for (var i = 0; i < N.length; i++) { var Q = thisComp.layer(N[i]), r = Q.sourceRectAtTime(time, false), p = Q.transform.position;\n" +
            "if (r.width <= 0) { continue; }\n" +
            "x0 = Math.min(x0, p[0] + r.left); y0 = Math.min(y0, p[1] + r.top + A[i]); x1 = Math.max(x1, p[0] + r.left + r.width); y1 = Math.max(y1, p[1] + r.top + r.height + A[i]); }\n" +
            "if (x1 < x0) { x0 = 0; x1 = 0; y0 = 0; y1 = 0; }\n" +
            "x0 -= " + AE.n(M.O[0]) + "; x1 -= " + AE.n(M.O[0]) + "; y0 -= " + AE.n(M.O[1]) + "; y1 -= " + AE.n(M.O[1]) + ";\n";
    };

    AE.MSB = {};
    // ---- Yükseklik: aşağıdan yukarı çizilen dikey ölçü oku + uçta yükselen değer ----
    AE.MSB.height = function (M) {
        var s = M.s, delay = 0.35, Ox = M.O[0], Oy = M.O[1];
        AE.msColors(M, false);
        AE.msCtl(M, [["Başlangıç", M.v.from], ["Bitiş", M.v.to], ["Süre", M.v.dur], ["Ondalık", M.v.dec], [M.lenName, M.len], ["Çizgi Kalınlığı", M.lw]]);
        var S = AE.msShape(M, M.three ? "Ölçü Oku" : "Yükseklik Oku"), C = AE.msCnt(M, delay), LW = AE.msLW(M), LEN = AE.msLen(M);
        AE.msHead(M, S, "Üst Ok", 15 * s, 0, C + LEN + "[0, -L * e]");
        AE.msHead(M, S, "Alt Ok", 15 * s, 180, null);
        AE.msBar(M, S, "Gövde", C + LW + LEN + "[lw, L * e]", C + LEN + "[0, -L * e / 2]");
        AE.msBar(M, S, "Üst Uç", C + LW + "[" + AE.n(64 * s) + ", lw]", C + LEN + "[0, -L * e]");
        AE.msBar(M, S, "Alt Uç", LW + "[" + AE.n(96 * s) + ", lw]", null);
        if (M.three) {
            var gz = AE.grp(S, "Zemin");
            AE.sEllipse(S, gz, [150 * s, 44 * s]);
            AE.msStroke(M, S, gz, "Renk 1", 60);
            AE.msFill(M, S, gz, "Renk 1", 18);
            AE.keys(AE.gt(S, gz, "ADBE Vector Scale"), [[M.t0, [0, 0]], [M.t0 + 0.45, [100, 100]]], "kin");
        }
        AE.msFade(M, S, 0, 0.2);
        var ns = 110 * s;
        var xy = C + LEN + "var X = " + AE.n(Ox + 46 * s) + ", Y = " + AE.n(Oy) + " - L * e;\n";
        var T = AE.msPair(M, ns, 0.45, xy, "0", delay);
        AE.msFade(M, T.N, 0.1, 0.3);
        AE.msFade(M, T.U, 0.2, 0.3);
        if (M.v.cap) {
            var cs = 30 * s, Cp = AE.msText(M, M.v.cap, cs, "Başlık", { acc: true, track: 200 });
            AE.pos(Cp).expression = "var p = thisComp.layer(" + AE.q(T.N.name) + ").transform.position;\n" +
                AE.msXY(M, "p[0]", "p[1] + " + AE.n(AE.MS_CAP * ns + 26 * s + AE.MS_CAP * cs));
            AE.msFade(M, Cp, 0.25, 0.3);
            M.edit.push(Cp);
        }
        return delay + M.v.dur;
    };
    // ---- Kat sayısı: hedefi gösteren ok + kutulu "32 KAT" + yukarı doğru yanan kat çentikleri ----
    AE.MSB.floors = function (M) {
        var s = M.s, delay = 0.7, Ox = M.O[0], Oy = M.O[1], N0 = 12, G = 24 * s;
        AE.msColors(M, true);
        AE.msCtl(M, [["Başlangıç", M.v.from], ["Bitiş", M.v.to], ["Süre", M.v.dur], ["Ondalık", M.v.dec], ["Ok Açısı", 35], ["Ok Uzunluğu", M.len], ["Çizgi Kalınlığı", M.lw]]);
        AE.msCheck(M, "Kat Çentikleri", true);
        var C = AE.msCnt(M, delay), LW = AE.msLW(M), ANG = "var th = " + AE.msV(M, "Ok Açısı") + " * Math.PI / 180, c = Math.cos(th);\n";
        // Kat çentikleri (en altta)
        var K = AE.msShape(M, "Kat Çentikleri"), i, nm, g, ii;
        for (i = 0; i < 2; i++) {
            nm = i ? "Yanan Katlar" : "Katlar";
            g = AE.grp(K, nm);
            AE.gi(K, g, AE.sRect(K, g, [10, 10])).property("ADBE Vector Rect Size").expression = LW + "[" + AE.n(30 * s) + ", Math.max(lw, " + AE.n(5 * s) + ")]";
            AE.msFill(M, K, g, i ? "Renk 1" : "Yazı Rengi", i ? 100 : 28);
            ii = AE.repeater(K, g, N0, [0, -20 * s]);
            if (i) { AE.gi(K, g, ii).property("ADBE Vector Repeater Copies").expression = C + "Math.floor(e * " + N0 + " + 0.0001)"; }
            AE.gt(K, g, "ADBE Vector Position").expression = ANG + "[(c >= 0 ? -1 : 1) * " + AE.n(58 * s) + ", " + AE.n(110 * s) + "]";
            AE.gt(K, g, "ADBE Vector Group Opacity").expression = AE.msV(M, "Kat Çentikleri") + " ? 100 : 0";
        }
        AE.msFade(M, K, 0.2, 0.3);
        // Kutu (yazılardan önce: altta kalsın)
        var Bx = AE.msShape(M, "Kutu");
        // Ok: nokta + halka + gövde + uç (hepsi açıyla döner, merkez = hedef)
        var S = AE.msShape(M, "Ok"), D = AE.msDrw(M, 0.15, 0.5), LEN = AE.msLen(M), ROT = "-" + AE.msV(M, "Ok Açısı");
        // Uç: hedefe (sola) bakan V, ucu G'de; grup hedef etrafında açıyla döner
        var a = 14 * s;
        g = AE.grp(S, "Uç");
        AE.sPath(S, g, [[G + a, -a], [G, 0], [G + a, a]], null, null, false);
        AE.msStroke(M, S, g, "Renk 1");
        AE.gt(S, g, "ADBE Vector Rotation").expression = ROT;
        g = AE.msBar(M, S, "Gövde", D + LW + LEN + "[Math.max(0, L * q - " + AE.n(G) + "), lw]", D + LEN + "[" + AE.n(G) + " + Math.max(0, L * q - " + AE.n(G) + ") / 2, 0]");
        AE.gt(S, g, "ADBE Vector Rotation").expression = ROT;
        g = AE.grp(S, "Halka");
        AE.sEllipse(S, g, [40 * s, 40 * s]);
        AE.msStroke(M, S, g, "Renk 1", 65);
        AE.keys(AE.gt(S, g, "ADBE Vector Scale"), [[M.t0 + 0.05, [0, 0]], [M.t0 + 0.4, [100, 100]]], "kin");
        g = AE.grp(S, "Nokta");
        AE.sEllipse(S, g, [16 * s, 16 * s]);
        AE.msFill(M, S, g, "Renk 1");
        AE.keys(AE.gt(S, g, "ADBE Vector Scale"), [[M.t0, [0, 0]], [M.t0 + 0.2, [130, 130]], [M.t0 + 0.32, [100, 100]]], "kin");
        AE.msFade(M, S, 0, 0.12);
        // Yazılar: kutunun içi, okun ucunda; ok sola bakıyorsa kutu sağa hizalı
        var ns = 84 * s, PX = 28 * s, PY = 18 * s, P = G * 0.75 + PX;
        var xy = ANG + LEN + "var A = c >= 0 ? 0 : 1;\nvar X = " + AE.n(Ox) + " + c * L + (A ? -" + AE.n(P) + " : " + AE.n(P) + "), Y = " + AE.n(Oy) + " - Math.sin(th) * L;\n";
        var T = AE.msPair(M, ns, 0.42, xy, "A", delay);
        var ls = [T.N, T.U];
        if (M.v.cap) {
            var cs = 26 * s, Cp = AE.msText(M, M.v.cap, cs, "Başlık", { acc: true, track: 200 });
            AE.pos(Cp).expression = "var p = thisComp.layer(" + AE.q(T.N.name) + ").transform.position;\n" +
                AE.msXY(M, "p[0]", "p[1] - " + AE.n(AE.MS_CAP * ns + PY + 16 * s + AE.MS_CAP * cs));
            AE.msFade(M, Cp, 0.6, 0.3);
            M.edit.push(Cp);
        }
        var bb = AE.msBoxExpr(M, ls);
        g = AE.grp(Bx, "Şerit");
        ii = AE.sRect(Bx, g, [10, 10]);
        AE.gi(Bx, g, ii).property("ADBE Vector Rect Size").expression = bb + "[" + AE.n(6 * s) + ", y1 - y0 + " + AE.n(2 * PY) + "]";
        AE.gi(Bx, g, ii).property("ADBE Vector Rect Position").expression = bb + "[x0 - " + AE.n(PX - 3 * s) + ", (y0 + y1) / 2]";
        AE.msFill(M, Bx, g, "Renk 1");
        g = AE.grp(Bx, "Kutu");
        ii = AE.sRect(Bx, g, [10, 10]);
        AE.gi(Bx, g, ii).property("ADBE Vector Rect Size").expression = bb + "[x1 - x0 + " + AE.n(2 * PX) + ", y1 - y0 + " + AE.n(2 * PY) + "]";
        AE.gi(Bx, g, ii).property("ADBE Vector Rect Position").expression = bb + "[(x0 + x1) / 2, (y0 + y1) / 2]";
        AE.msFill(M, Bx, g, "Kutu Rengi", 90);
        AE.msFade(M, Bx, 0.45, 0.25);
        AE.msFade(M, T.N, 0.55, 0.25);
        AE.msFade(M, T.U, 0.6, 0.25);
        return delay + M.v.dur;
    };
    // ---- Alan: köşeli ölçü çerçevesi içinde "1.250 m²" ----
    AE.MSB.area = function (M) {
        var s = M.s, delay = 0.3, HH = 150 * s, c = 46 * s;
        AE.msColors(M, false);
        AE.msCtl(M, [["Başlangıç", M.v.from], ["Bitiş", M.v.to], ["Süre", M.v.dur], ["Ondalık", M.v.dec], ["Çerçeve Genişliği", 600 * s], ["Çizgi Kalınlığı", M.lw]]);
        var S = AE.msShape(M, "Çerçeve"), D = AE.msDrw(M, 0, 0.6), i, g;
        var CR = [[-1, -1, 0], [1, -1, 90], [1, 1, 180], [-1, 1, 270]];
        for (i = 0; i < 4; i++) {
            g = AE.grp(S, "Köşe " + (i + 1));
            AE.sPath(S, g, [[0, c], [0, 0], [c, 0]], null, null, false);
            AE.msStroke(M, S, g, "Renk 1");
            AE.gt(S, g, "ADBE Vector Rotation").setValue(CR[i][2]);
            AE.gt(S, g, "ADBE Vector Position").expression = D + "var w = " + AE.msV(M, "Çerçeve Genişliği") + " / 2, k = 0.55 + 0.45 * q;\n" +
                "[" + CR[i][0] + " * w * k, " + CR[i][1] + " * " + AE.n(HH) + " * k]";
            AE.gt(S, g, "ADBE Vector Group Opacity").expression = D + "q * 100";
        }
        g = AE.grp(S, "Alan");
        AE.gi(S, g, AE.sRect(S, g, [10, 10])).property("ADBE Vector Rect Size").expression = D + "var w = " + AE.msV(M, "Çerçeve Genişliği") + ", k = 0.55 + 0.45 * q;\n[w * k, " + AE.n(2 * HH) + " * k]";
        AE.msFill(M, S, g, "Renk 1", 7);
        var ns = 130 * s, xy = "var X = " + AE.n(M.O[0]) + ", Y = " + AE.n(M.O[1] + 14 * s) + ";\n";
        var T = AE.msPair(M, ns, 0.42, xy, "0.5", delay);
        // Çerçeve genişliği: son değerin gerçek genişliğinden
        var rN = AE.rect(T.N, M.t0), rU = AE.rect(T.U, M.t0);
        AE.slider(M.K, "Çerçeve Genişliği", Math.round(Math.max(560 * s, rN.width + rU.width + ns * 0.12 + 170 * s)));
        AE.msFade(M, T.N, 0.1, 0.3);
        AE.msFade(M, T.U, 0.15, 0.3);
        if (M.v.cap) {
            var Cp = AE.msText(M, M.v.cap, 30 * s, "Başlık", { acc: true, center: true, track: 250, y: -HH * 0.62 });
            AE.msFade(M, Cp, 0.2, 0.3);
            M.edit.push(Cp);
        }
        return delay + M.v.dur;
    };
    // ---- Mesafe: iki nokta arası yatay ölçü çizgisi ----
    AE.MSB.dist = function (M) {
        var s = M.s, delay = 0.35, R = 22 * s;
        AE.msColors(M, false);
        AE.msCtl(M, [["Başlangıç", M.v.from], ["Bitiş", M.v.to], ["Süre", M.v.dur], ["Ondalık", M.v.dec], [M.lenName, M.len], ["Çizgi Kalınlığı", M.lw]]);
        var S = AE.msShape(M, "Mesafe"), C = AE.msCnt(M, delay), LW = AE.msLW(M), LEN = AE.msLen(M), i, g;
        AE.msHead(M, S, "Sol Ok", 14 * s, -90, C + LEN + "[-Math.max(0, L / 2 - " + AE.n(R) + ") * e, 0]");
        AE.msHead(M, S, "Sağ Ok", 14 * s, 90, C + LEN + "[Math.max(0, L / 2 - " + AE.n(R) + ") * e, 0]");
        AE.msBar(M, S, "Çizgi", C + LW + LEN + "[Math.max(0, L - " + AE.n(2 * R) + ") * e, lw]", null);
        for (i = 0; i < 2; i++) {
            var sx = i ? "" : "-";
            g = AE.grp(S, i ? "B Noktası" : "A Noktası");
            AE.sEllipse(S, g, [16 * s, 16 * s]);
            AE.msFill(M, S, g, "Renk 1");
            AE.sEllipse(S, g, [36 * s, 36 * s]);
            AE.msStroke(M, S, g, "Yazı Rengi", 55);
            AE.gt(S, g, "ADBE Vector Position").expression = LEN + "[" + sx + "L / 2, 0]";
            AE.keys(AE.gt(S, g, "ADBE Vector Scale"), [[M.t0 + i * 0.08, [0, 0]], [M.t0 + i * 0.08 + 0.3, [100, 100]]], "kin");
        }
        AE.msFade(M, S, 0, 0.12);
        var ns = 96 * s, xy = "var X = " + AE.n(M.O[0]) + ", Y = " + AE.n(M.O[1] - 66 * s) + ";\n";
        var T = AE.msPair(M, ns, 0.42, xy, "0.5", delay);
        AE.msFade(M, T.N, 0.15, 0.3);
        AE.msFade(M, T.U, 0.2, 0.3);
        if (M.v.cap) {
            var Cp = AE.msText(M, M.v.cap, 28 * s, "Başlık", { acc: true, center: true, track: 250, y: 60 * s });
            AE.msFade(M, Cp, 0.25, 0.3);
            M.edit.push(Cp);
        }
        return delay + M.v.dur;
    };
    // ---- m² fiyatı: başlık + "₺45.000 / m²" + uçları çentikli alt çizgi ----
    AE.MSB.price = function (M) {
        var s = M.s, delay = 0.3, W2 = 150 * s, y = 96 * s;
        AE.msColors(M, false);
        AE.msCtl(M, [["Başlangıç", M.v.from], ["Bitiş", M.v.to], ["Süre", M.v.dur], ["Ondalık", M.v.dec], ["Çizgi Kalınlığı", M.lw]]);
        var S = AE.msShape(M, "Alt Çizgi"), D = AE.msDrw(M, 0.1, 0.6), LW = AE.msLW(M);
        AE.msBar(M, S, "Sol Uç", LW + "[lw, " + AE.n(24 * s) + "]", D + "[-" + AE.n(W2) + " * q, " + AE.n(y) + "]");
        AE.msBar(M, S, "Sağ Uç", LW + "[lw, " + AE.n(24 * s) + "]", D + "[" + AE.n(W2) + " * q, " + AE.n(y) + "]");
        AE.msBar(M, S, "Çizgi", D + LW + "[" + AE.n(2 * W2) + " * q, lw]", "[0, " + AE.n(y) + "]");
        AE.msFade(M, S, 0.1, 0.15);
        var ns = 120 * s, xy = "var X = " + AE.n(M.O[0]) + ", Y = " + AE.n(M.O[1]) + ";\n";
        var T = AE.msPair(M, ns, 0.36, xy, "0.5", delay);
        AE.msFade(M, T.N, 0.05, 0.3);
        AE.msFade(M, T.U, 0.15, 0.3);
        if (M.v.cap) {
            var Cp = AE.msText(M, M.v.cap, 30 * s, "Başlık", { acc: true, center: true, track: 250, y: -y });
            AE.msFade(M, Cp, 0, 0.3);
            M.edit.push(Cp);
        }
        return delay + M.v.dur;
    };
    AE.msBuild = function (M) {
        M.ctl = M.ctl || []; M.edit = M.edit || []; M.made = M.made || [];
        return AE.MSB[M.kind](M);
    };

    // ---- 3D Konum sürümleri: seçili (takip) null'una bağlı tek precomp ----
    // Precomp katmanı: 3D + collapse transformations -> içindeki 3D katmanlar ana kompozisyonun kamerasıyla çizilir,
    // katmanın dönüşümleri (null'a ebeveyn, kameraya dönük) içeriğe uygulanır. Kontroller içerideki "Kontrol" null'unda.
    AE.MS3 = {
        ms3_height: { kind: "height", nm: "Yükseklik", nmEn: "Height", to: 96, unit: "m", unitEn: "m", cap: "YÜKSEKLİK", capEn: "HEIGHT", len: 600, base: 600, frac: 0.45, O: [2000, 2900] },
        ms3_floors: { kind: "floors", nm: "Kat Göstergesi", nmEn: "Floor Pointer", to: 32, unit: "KAT", unitEn: "FLOORS", cap: "", capEn: "", len: 300, base: 520, frac: 0.32, O: [2000, 2000] }
    };
    AE.msCompName = function (base) {
        var nm = base, k = 2, used = true, i;
        try {
            while (used && k < 500) {
                used = false;
                for (i = 1; i <= app.project.numItems; i++) { if (app.project.item(i).name === nm) { used = true; break; } }
                if (used) { nm = base + " " + (k++); }
            }
        } catch (e) { }
        return nm;
    };
    AE.ms3 = function (comp, T, P, t0) {
        var D = AE.MS3[P.id], en = P.lang === "en", i;
        var to = D.to, unit = en ? D.unitEn : D.unit, dec = 0;
        // Etiket bir sayıysa ("120" / "120 m" / "45,5 KAT") değer ve birim olarak kullan
        var m = /^\s*(-?\d+(?:[.,]\d+)?)\s*(.*)$/.exec(String(P.label || ""));
        if (m) {
            to = parseFloat(m[1].replace(",", "."));
            dec = Math.min(3, (m[1].split(/[.,]/)[1] || "").length);
            if (m[2]) { unit = m[2]; }
        }
        var M = {
            kind: D.kind, s: 1, lw: 4, len: D.len, lenName: D.kind === "height" ? "Yükseklik" : "Ok Uzunluğu", three: true, t0: 0,
            acc: AE.rgb(P.color, AE.MS_LIME), ink: AE.rgb(P.ink, [1, 1, 1]), box: AE.rgb(P.box, AE.MS_BOX),
            v: { from: 0, to: to, dec: dec, dur: 2, sep: en ? "," : ".", dp: en ? "." : ",", pre: "", unit: unit, cap: en ? D.capEn : D.cap },
            ctl: [], edit: [], made: []
        };
        var R = AE.anchorNull(comp, T, "FLUX Ölçü", AE.depthScale(comp, T, t0, D.base, D.frac) * (P.size || 1));
        var ra = [0, 0, 0];
        try { var av = AE.tf(R, "ADBE Anchor Point").value; if (av && av.length >= 2) { ra = [av[0], av[1], av.length > 2 ? av[2] : 0]; } } catch (e0) { }
        var made = [R], pc = null, SZ = 4000, fr = 30, len;
        try { fr = comp.frameRate || 30; } catch (e1) { }
        len = Math.max(Number(comp.duration) - t0 || 0, M.v.dur + 2.5, 1);
        len = Math.min(len, 10800);
        try { pc = app.project.items.addComp(AE.msCompName("FLUX Ölçü 3D · " + (en ? D.nmEn : D.nm)), SZ, SZ, 1, len, fr); } catch (e2) { pc = null; }
        if (pc) {
            var fol = AE.fluxFolder();
            if (fol) { try { pc.parentFolder = fol; } catch (e3) { } }
            var K = pc.layers.addNull();
            K.name = "Kontrol";
            try { K.label = 2; } catch (e4) { }
            M.comp = pc; M.K = K; M.kon = K.name; M.O = D.O; M.par = null;
            AE.msBuild(M);
            try { K.moveToBeginning(); } catch (e5) { }
            for (i = 0; i < M.ctl.length; i++) { try { AE.fx(K).property(M.ctl[i]).property(1).addToMotionGraphicsTemplateAs(pc, M.ctl[i]); } catch (e6) { } }
            for (i = 0; i < M.edit.length; i++) { try { M.edit[i].property("ADBE Text Properties").property("ADBE Text Document").addToMotionGraphicsTemplateAs(pc, M.edit[i].name); } catch (e7) { } }
            var X = comp.layers.add(pc);
            try { X.startTime = t0; } catch (e8) { }
            AE.attach(X, R, ra);
            try { X.collapseTransformation = true; } catch (e9) { }
            AE.tf(X, "ADBE Anchor Point").setValue([M.O[0], M.O[1], 0]);
            made.push(X);
        } else {
            // Yedek: precomp oluşturulamazsa ana kompozisyonda, null'a bağlı katmanlar
            var Kn = comp.layers.addNull();
            Kn.name = AE.layerName(comp, "FLUX Ölçü · Kontrol");
            AE.attach(Kn, R, ra);
            try { AE.tf(Kn, "ADBE Anchor Point").setValue([0, 0, 0]); } catch (e10) { }
            M.comp = comp; M.K = Kn; M.kon = Kn.name; M.O = [0, 0]; M.par = Kn; M.t0 = t0;
            AE.msBuild(M);
            made.push(Kn);
            made = made.concat(M.made);
        }
        return made;
    };
    AE.LOC_POINT.ms3_height = function (c, T, P, t) { return AE.ms3(c, T, P, t); };
    AE.LOC_POINT.ms3_floors = AE.LOC_POINT.ms3_height;
    // ==== v3.5: Geçişler = iki klibin arasına konan ayar katmanı (Motion Tile + Transform motion blur) ====
    AE.TRANS_NAMES = { whip_left: "Whip Pan Sola", whip_right: "Whip Pan Sağa", whip_up: "Whip Yukarı", whip_down: "Whip Aşağı", zoom: "Zoom Geçiş",
        spin: "360° Dönüş", spin360_cw: "360° Dönüş", spin360_ccw: "360° Dönüş Ters", whip_zoom: "Whip Zoom", spin_zoom: "Dönerek Zoom",
        blur_punch: "Blur Punch", blur_slide_left: "Blur Kayma Sola", blur_slide_right: "Blur Kayma Sağa", blur_swing: "Blur Salınım", blur_shake: "Blur Sarsıntı" };
    AE.TRANS_DIR = { whip_left: [-1, 0], whip_right: [1, 0], whip_up: [0, -1], whip_down: [0, 1], blur_slide_left: [-1, 0], blur_slide_right: [1, 0] };
    // Ayar katmanı geçişi için gereken Motion Tile çıktı boyu (%): Transform (konum/ölçek/dönüş) sonrasında
    // kadrajın köşeleri döşenmiş (W*tw x H*th) alanın içinde kalmalı. Ölçek için aralığın küçük ucu alınır (güvenli taraf).
    AE.tileNeed = function (W, H, cen, trk, t0, t1, fd) {
        var lin = function (L, t, def, minMode) {
            if (!L.length) { return def; }
            var S = L.slice(0).sort(function (a, b) { return a[0] - b[0]; }), j;
            if (t <= S[0][0]) { return S[0][1]; }
            for (j = 0; j + 1 < S.length; j++) {
                var a = S[j], b = S[j + 1];
                if (t <= b[0] + 1e-9) {
                    if (minMode) { return Math.min(a[1], b[1]); }
                    var u = (b[0] - a[0]) > 1e-9 ? (t - a[0]) / (b[0] - a[0]) : 1;
                    return lerp(a[1], b[1], u);
                }
            }
            return S[S.length - 1][1];
        };
        var n = Math.max(8, Math.ceil((t1 - t0) / (fd / 4))), tw = 1, th = 1, i, k;
        for (i = 0; i <= n; i++) {
            var t = t0 + (t1 - t0) * i / n, p = lin(trk.pos, t, cen, false), s = Math.max(0.01, lin(trk.sc, t, 100, true) / 100), r = lin(trk.rot, t, 0, false) * Math.PI / 180;
            var cs = Math.cos(r), sn = Math.sin(r), C = [[0, 0], [W, 0], [W, H], [0, H]];
            for (k = 0; k < 4; k++) {
                var x = C[k][0] - p[0], y = C[k][1] - p[1];
                tw = Math.max(tw, 2 * Math.abs((x * cs + y * sn) / s) / W);
                th = Math.max(th, 2 * Math.abs((-x * sn + y * cs) / s) / H);
            }
        }
        var f = function (v) { return Math.ceil(v * 108 / 10) * 10; };
        var ow = Math.max(150, f(tw)), oh = Math.max(150, f(th)), over = ow > 1000 || oh > 1000;
        return [Math.min(1000, ow), Math.min(1000, oh), over];
    };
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
        var A = AE.adjust(comp, "FLUX Geçiş · " + AE.TRANS_NAMES[id]);
        try { A.label = 9; } catch (e0) { }
        // Kenarlar boş kalmasın: aynalanmış döşeme (çıktı boyu, hareket bittikten sonra her en-boy oranı için hesaplanır)
        var tile = AE.tryFx(A, "ADBE Tile", "FLUX Kenar Aynası", [["ADBE Tile-0004", /output width|çıktı genişliği/i, 300], ["ADBE Tile-0005", /output height|çıktı yüksekliği/i, 300],
            ["ADBE Tile-0006", /mirror edges|kenarları yansıt|kenarları aynala/i, 1]]);
        var g = AE.addFx(A, "ADBE Geometry2", "FLUX Geçiş Hareketi");
        try { AE.fxp(A, g, "ADBE Geometry2-0009", /use comp|kompozisyon/i).setValue(0); } catch (e1) { }
        try { AE.fxp(A, g, "ADBE Geometry2-0010", /shutter angle|deklanşör açısı/i).setValue(360); } catch (e2) { }
        var pos = AE.fxp(A, g, "ADBE Geometry2-0002", /^(position|konum)/i), sc = AE.fxp(A, g, "ADBE Geometry2-0003", /^(scale|ölçek)/i);
        var rot = AE.fxp(A, g, "ADBE Geometry2-0007", /rotation|döndür/i), cen = pos.valueAtTime(c, false);
        var acc = AE.INF.accel, dec = AE.INF.decel, ca = c - fd, U = resU(W, H);
        var trk = { pos: [], sc: [], rot: [] };
        var tk = function (p) { return p === pos ? trk.pos : (p === sc ? trk.sc : (p === rot ? trk.rot : null)); };
        var two = function (p, a0, a1, b0, b1) {
            AE.tween(p, t0, ca, a0, a1, acc); AE.tween(p, c, t1, b0, b1, dec);
            var r = tk(p); if (r) { r.push([t0, a0], [ca, a1], [c, b0], [t1, b1]); }
        };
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
            var sw = coverK(geoRect(W, H, W / 2, H / 2, W, H), a, 0) * 100 + 4;
            two(sc, 100, sw, sw, 100);
        } else {
            // Sarsıntı: kesmeye doğru artan, sonra sönen titreşim
            // Genlik çözünürlüğe göre: dikey/kare/4K karede de aynı şiddet
            var rr = rng(19), n2 = Math.max(6, Math.round((t1 - t0) / (fd * 2))), amp = 38.4 * U * I;
            for (var q = 0; q <= n2; q++) {
                var u = q / n2, env = Math.sin(Math.PI * u), tt = t0 + (t1 - t0) * u;
                var pv = (q === 0 || q === n2) ? cen : add2(cen, (rr() - 0.5) * 2 * amp * env, (rr() - 0.5) * 1.4 * amp * env);
                pos.setValueAtTime(tt, AE.fix(pos, pv)); trk.pos.push([tt, pv]);
            }
            two(sc, 100, 112, 112, 100);
        }
        // Motion Tile çıktı boyu: her anda kadrajın 4 köşesi döşenmiş alanın içinde kalsın
        var need2 = AE.tileNeed(W, H, cen, trk, t0, t1, fd);
        if (tile) {
            try { AE.fxp(A, tile, "ADBE Tile-0004", /output width|çıktı genişliği/i).setValue(need2[0]); } catch (eT1) { }
            try { AE.fxp(A, tile, "ADBE Tile-0005", /output height|çıktı yüksekliği/i).setValue(need2[1]); } catch (eT2) { }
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
    // ---- v4.2: Yazıyı prekompoza paketleme (kullanıcı konumu/ölçeği serbestçe oynatır, FLUX keyframe'leri içeride kalır) ----
    AE.layerSet = function (comp) { var a = [], i; for (i = 1; i <= comp.numLayers; i++) { a.push(comp.layer(i)); } return a; };
    AE.fluxFolder = function () {
        try {
            for (var i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); if (it instanceof FolderItem && it.name === "FLUX") { return it; } }
            return app.project.items.addFolder("FLUX");
        } catch (e) { return null; }
    };
    // ==================================================================
    //  2D ELEMENTLER: hazır (saydam) .mov dosyaları içe aktarılır
    // ==================================================================
    AE.elFolder = function () {
        try {
            for (var i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); if (it instanceof FolderItem && it.name === "FLUX Elementler") { return it; } }
            var F = app.project.items.addFolder("FLUX Elementler");
            try { var R = AE.fluxFolder(); if (R) { F.parentFolder = R; } } catch (e0) { }
            return F;
        } catch (e) { return null; }
    };
    AE.el = function (comp, P, warns, list) {
        var f = new File(P.file);
        if (!f.exists) { throw new Fail("EL_MISSING", P.file); }
        var it = AE.findItem(f);
        if (!it) {
            it = app.project.importFile(new ImportOptions(f));
            try { var F = AE.elFolder(); if (F) { it.parentFolder = F; } } catch (e1) { }
        }
        var t = comp.time, B = null;
        try { B = AE.shTarget(comp, t); } catch (eB) { B = null; }
        var L = comp.layers.add(it);
        L.startTime = t;
        L.name = AE.layerName(comp, "FLUX Element · " + (P.name || it.name));
        try { L.label = 9; } catch (eL) { }
        var iw = it.width || comp.width, ih = it.height || comp.height, s;
        var mul = { s: 0.6, m: 1, l: 1.45 }[P.size] || 1;
        if (P.full) {
            s = Math.max(comp.width / 1912, comp.height / 1072) * 100;
        } else {
            s = (comp.height / 1080) * 100 * mul;
            if (B && B.w > 1) { s = Math.max(s * 0.5, Math.min(s * 1.6, (B.w * 1.25 / iw) * 100)); }
        }
        var tf = L.property("ADBE Transform Group");
        tf.property("ADBE Scale").setValue([P.flip ? -s : s, s]);
        tf.property("ADBE Position").setValue(P.full || !B ? [comp.width / 2, comp.height / 2] : [B.cx, B.cy]);
        if (P.loop && !P.full) {
            try {
                L.timeRemapEnabled = true;
                L.property("ADBE Time Remapping").expression = 'loopOut("cycle")';
                L.outPoint = Math.max(L.outPoint, Math.min(comp.duration, t + Math.max(4, it.duration * 3)));
            } catch (eT) { warns.push("EL_LOOP"); }
        }
        try { L.moveToBeginning(); } catch (eM) { }
        for (var i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e3) { } }
        L.selected = true;
        return 1;
    };
    AE.packText = function (comp, L, before, warns) {
        var grp = [], i, k, isNew, inP = L.inPoint, outP = L.outPoint, mb = false;
        for (i = 1; i <= comp.numLayers; i++) {
            var X = comp.layer(i); isNew = true;
            for (k = 0; k < before.length; k++) { if (before[k] === X) { isNew = false; break; } }
            if (X === L || isNew) { grp.push(X.index); if (X.inPoint < inP) { inP = X.inPoint; } if (X.outPoint > outP) { outP = X.outPoint; } if (X.motionBlur) { mb = true; } }
        }
        var txt = "";
        try { txt = String(L.property("ADBE Text Properties").property("ADBE Text Document").value.text); } catch (e0) { txt = L.name; }
        txt = txt.replace(/[\r\n]+/g, " ").replace(/^\s+|\s+$/g, "");
        if (txt.length > 28) { txt = txt.substr(0, 28) + "…"; }
        var top = grp[0]; for (i = 1; i < grp.length; i++) { if (grp[i] < top) { top = grp[i]; } }
        var pc;
        try { pc = comp.layers.precompose(grp, "FLUX Yazı · " + (txt || "FLUX"), true); }
        catch (eP) { warns.push("PACK_FAIL"); return L; }
        var f = AE.fluxFolder(); if (f) { try { pc.parentFolder = f; } catch (eF) { } }
        var PL = comp.layer(top);
        try { PL.inPoint = inP; PL.outPoint = outP; } catch (eI) { }
        try { PL.collapseTransformation = true; } catch (eC) { }
        if (mb) { try { PL.motionBlur = true; comp.motionBlur = true; } catch (eM) { } }
        // Essential Properties: yazı dışarıdan değiştirilebilir (AE 2019+)
        for (i = 1; i <= pc.numLayers; i++) {
            if (pc.layer(i) instanceof TextLayer) {
                try { pc.layer(i).property("ADBE Text Properties").property("ADBE Text Document").addToMotionGraphicsTemplateAs(pc, i === 1 ? "Yazı" : "Yazı " + i); } catch (eE) { }
            }
        }
        warns.push("PACKED");
        return PL;
    };
    AE.packedTexts = function (list) {
        var out = [], i, j;
        for (i = 0; i < list.length; i++) {
            var L = list[i], src = null;
            try { src = L.source; } catch (e) { src = null; }
            if (!src || !(src instanceof CompItem) || !/^FLUX Yazı/.test(src.name)) { continue; }
            var texts = [];
            for (j = 1; j <= src.numLayers; j++) { if (src.layer(j) instanceof TextLayer) { texts.push(src.layer(j)); } }
            if (texts.length) { out.push({ L: L, pc: src, texts: texts }); }
        }
        return out;
    };
    AE.TITLE_PX = 55;
    AE.titleSize = function (comp) { return Math.max(8, Math.round(AE.TITLE_PX * Math.min(comp.width, comp.height) / 1080)); };
    AE.newTitle = function (comp, P, warns) {
        var str = String(P.tpl || "").replace(/^\s+|\s+$/g, "") || "FLUX", H = comp.height;
        // cust2: varsayılan boyut eskisinin ~%60'ı (1080p: 55 px); kısa kenara göre ölçeklenir (dikey kompta da makul). js/prv-text.js ile aynı.
        var X = AE.newText(comp, str, AE.titleSize(comp), [1, 1, 1], "FLUX · " + str, "head", 900);
        // v6: eklemeden önce özelleştir (js/aecx.js): yazı tipi, boyut (1080 birimi), renk, harf / satır aralığı
        if (P.tx) {
            var xp = X.property("ADBE Text Properties").property("ADBE Text Document"), q = P.tx, xd = xp.value, kk = Math.min(comp.width, comp.height) / 1080;
            if (Number(q.size) > 0) { AE.CU.setTD(xd, "fs", Number(q.size) * kk); }
            if (q.trk !== undefined) { AE.CU.setTD(xd, "tr", q.trk); }
            if (q.col) { AE.CU.setTD(xd, "fc", q.col); }
            if (Number(q.lh) > 0) { AE.CU.setTD(xd, "ld", xd.fontSize * Number(q.lh) / 100); }
            xp.setValue(xd);
            if (q.font) { AE.CU.writeText(X, "font", q.font, 0, warns || []); }
        }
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
    // Hedef kompozisyon: panel düğmesine basılınca app.project.activeItem boş (null) ya da Proje panelinde seçili
    // başka bir öğe olabilir. Sıra: activeItem -> son etkin görüntüleyicideki komp -> Proje panelinde seçili tek komp
    // -> katmanı seçili komp -> projedeki tek komp. Hiçbiri yoksa null.
    AE.findComp = function () {
        var a = null, i, it, v, hit = [], comps = [];
        try { a = app.project.activeItem; } catch (e0) { a = null; }
        if (a && a instanceof CompItem) { return a; }
        try {
            v = app.activeViewer;
            if (v && v.type === ViewerType.VIEWER_COMPOSITION) {
                try { v.setActive(); } catch (e1) { }
                a = app.project.activeItem;
                if (a && a instanceof CompItem) { return a; }
            }
        } catch (e2) { }
        try {
            var sel = app.project.selection;
            for (i = 0; sel && i < sel.length; i++) { if (sel[i] instanceof CompItem) { hit.push(sel[i]); } }
            if (hit.length === 1) { return hit[0]; }
        } catch (e3) { }
        try {
            for (i = 1; i <= app.project.numItems; i++) {
                it = app.project.item(i);
                if (it instanceof CompItem) { comps.push(it); if (it.selectedLayers && it.selectedLayers.length) { return it; } }
            }
        } catch (e4) { }
        return comps.length === 1 ? comps[0] : null;
    };
    // ==================================================================
    //  HARİTA KLİBİ (mapclip): panel haritayı <canvas>'ta kare kare çizip şeffaf MOV / PNG dizisi yazar,
    //  burada yalnız içe aktarılıp kompozisyona konur. jsx/maps.jsx modülüne HİÇ bağlı değildir.
    // ==================================================================
    AE.CLIP_DIR = "FLUX Klipler";
    AE.clipDir = function () {
        var base = null, d;
        try { if (app.project.file) { base = app.project.file.parent; } } catch (e) { base = null; }
        if (!base || !base.exists) { base = Folder.myDocuments; }
        d = new Folder(base.fsName + "/" + AE.CLIP_DIR);
        if (!d.exists) { try { d.create(); } catch (e1) { } }
        if (!d.exists) { d = new Folder(Folder.temp.fsName + "/" + AE.CLIP_DIR); try { d.create(); } catch (e2) { } }
        return d;
    };
    // Klip boyutu / kare hızı / klasör (komp yoksa içe aktarırken açılacak 1920x1080 30 fps varsayılır)
    AE.clipInfo = function () {
        var comp = AE.findComp(), d = AE.clipDir(), w = 1920, h = 1080, fps = 30, nm = "", ph = 0, cd = 0, dir;
        if (comp) { w = comp.width; h = comp.height; fps = comp.frameRate; nm = comp.name; ph = comp.time; cd = comp.duration; }
        dir = jstr(String(d.fsName).replace(/\\/g, "/"));
        return '{"w":' + Number(w) + ',"h":' + Number(h) + ',"fps":' + Number(fps) + ',"dir":' + dir + ',"cdir":' + dir +
            ',"comp":' + jstr(nm) + ',"newComp":' + (comp ? "false" : "true") + ',"ph":' + Number(ph) + ',"cdur":' + Number(cd) + '}';
    };
    AE.clipFolder = function () {
        var i, it, F;
        try {
            for (i = 1; i <= app.project.numItems; i++) { it = app.project.item(i); if (it instanceof FolderItem && it.name === AE.CLIP_DIR) { return it; } }
            F = app.project.items.addFolder(AE.CLIP_DIR);
            try { var R = AE.fluxFolder(); if (R) { F.parentFolder = R; } } catch (e0) { }
            return F;
        } catch (e) { return null; }
    };
    AE.normPath = function (p) { return String(p || "").replace(/\\/g, "/").toLowerCase(); };
    // Aynı dosya daha önce içe aktarıldıysa (önbellekten gelen klip) yeniden aktarılmaz
    AE.clipFind = function (path) {
        var i, it, f, want = AE.normPath(path);
        try {
            for (i = 1; i <= app.project.numItems; i++) {
                it = app.project.item(i);
                if (!(it instanceof FootageItem)) { continue; }
                f = null;
                try { f = it.file || (it.mainSource ? it.mainSource.file : null); } catch (e0) { f = null; }
                if (f && AE.normPath(f.fsName) === want) { return it; }
            }
        } catch (e) { }
        return null;
    };
    AE.clipImport = function (P, warns) {
        var f = new File(P.clip), path = String(f.fsName), comp = AE.findComp(), it, io, L, top = null, sel, i;
        if (!f.exists) { throw new Fail("CLIP_MISSING", P.clip); }
        var fps = Number(P.fps) || 30, d = Math.max(1 / fps, Number(P.dur) || 5);
        var base = "FLUX Harita" + (P.name ? " · " + String(P.name).substring(0, 60) : "");
        if (P.base) { base = String(P.base).substring(0, 80); } // v5.2: Elementler video klibi (js/prv-fx.js) aynı yolu kullanır
        app.beginUndoGroup(P.base ? "FLUX: " + base : "FLUX: Harita klibi");
        try {
            if (!comp) {
                comp = app.project.items.addComp("FLUX Harita", 1920, 1080, 1, Math.max(10, Math.ceil(d)), fps);
                try { comp.openInViewer(); } catch (eV) { }
                warns.push("MAP_NEWCOMP");
            }
            it = AE.clipFind(path);
            if (!it) {
                io = new ImportOptions(f);
                if (P.seqImg) { try { io.sequence = true; } catch (eS) { } try { io.forceAlphabetical = true; } catch (eA) { } }
                try { it = app.project.importFile(io); } catch (eI) { throw new Fail("CLIP_IMPORT", String(eI)); }
                if (!it) { throw new Fail("CLIP_IMPORT", path); }
                try { var F = AE.clipFolder(); if (F) { it.parentFolder = F; } } catch (eF) { }
                if (P.seqImg) { try { it.mainSource.conformFrameRate = fps; } catch (eR) { } }
                try { it.mainSource.alphaMode = AlphaMode.STRAIGHT; } catch (eM) { }
            }
            // v5.5 Reklam bandı: dikişsiz döngü klibi komp süresince tekrar eder (Yorumla > Döngü)
            if (Number(P.loopTo) > d) { try { it.mainSource.loop = Math.min(9999, Math.max(1, Math.ceil(Number(P.loopTo) / d - 0.001))); } catch (eLp) { } }
            sel = comp.selectedLayers || [];
            for (i = 0; i < sel.length; i++) { if (!top || sel[i].index < top.index) { top = sel[i]; } }
            L = comp.layers.add(it);
            if (top) { try { L.moveBefore(top); } catch (eB) { } L.startTime = top.inPoint; }
            else { try { L.moveToBeginning(); } catch (eT) { } L.startTime = comp.time; }
            L.name = AE.layerName(comp, base);
            if (P.at0) { try { L.moveToBeginning(); } catch (eT0) { } L.startTime = 0; if (Number(P.loopTo) > 0) { try { L.outPoint = Math.min(comp.duration, Number(P.loopTo)); } catch (eO0) { } } }
            for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (eD) { } }
            try { L.selected = true; } catch (eL) { }
            if (L.startTime + d > comp.duration + 0.001 && !P.at0) { warns.push("MAP_LONG"); }
        } finally {
            app.endUndoGroup();
        }
        return 1;
    };
    AE.MODS = ["counter", "fx", "overlay", "device", "carousel", "organize", "expr", "keys", "maps", "typo", "band"];
    AE.run = function (P) {
        // Harita klibi: modül dağıtımından ÖNCE (maps.jsx yüklenmemiş olsa da çalışır)
        if (P.cat === "mapclip") { var wc = []; return { n: AE.clipImport(P, wc), warns: wc }; }
        AE.brand = P.bf ? String(P.bf) : "";
        AE._fok = {}; AE._fchk = false; AE.fontLog = []; // font önbelleği her çalıştırmada tazelenir (Fontlar aracıyla yeni kurulanlar görülsün)
        // Ayrı dosyadaki modül yüklenemediyse (ör. maps.jsx sözdizimi hatası) sessizce "OK" dönme: açık hata ver
        if (inArr(AE.MODS, P.cat) && !AE.MOD[P.cat]) { throw new Fail("NO_MOD", P.cat); }
        var comp = AE.findComp(), made = false;
        if (!comp && P.cat === "maps") {
            // Harita için boş proje / açık komp yok: 1920x1080 yeni kompozisyon
            comp = app.project.items.addComp("FLUX Harita", 1920, 1080, 1, 10, 30);
            try { comp.openInViewer(); } catch (eV) { }
            made = true;
        }
        if (!comp || !(comp instanceof CompItem)) { throw new Fail("NO_COMP"); }
        var layers = comp.selectedLayers;
        if ((!layers || layers.length === 0) && !AE.MOD[P.cat] && P.cat !== "trans" && P.cat !== "sfx" && P.cat !== "bg" && P.cat !== "look" && P.cat !== "text" && P.cat !== "loc" && P.cat !== "shape") { throw new Fail("NO_LAYER"); }
        layers = layers || [];
        var list = [], i;
        for (i = 0; i < layers.length; i++) { list.push(layers[i]); }
        var warns = made ? ["MAP_NEWCOMP"] : [], n = 0, skippedText = 0, sfxDone = false;
        app.beginUndoGroup("FLUX: " + P.id);
        var noReveal = false;
        try {
            if (P.cat === "sfx") {
                n = AE.sfx(comp, P, warns); noReveal = true;
            } else if (P.cat === "track") {
                n = AE.track(comp, list, warns); noReveal = true;
            } else if (AE.MOD[P.cat]) {
                n = AE.MOD[P.cat](comp, P, warns, list); noReveal = true;
            } else if (P.cat === "bg") {
                n = AE.bg(comp, P, warns); noReveal = true;
            } else if (P.cat === "shape") {
                n = AE.shape(comp, P, warns); noReveal = true;
            } else if (P.cat === "look") {
                n = AE.look(comp, list, P, warns); noReveal = true;
            } else if (P.cat === "loc") {
                n = AE.loc(comp, list, P, warns); noReveal = true;
            } else if (P.cat === "trans" && inArr(AE.WIPES, P.id)) {
                var wl = AE.wipe(comp, list, P.id, P, warns);
                n = wl.length; list = wl;
            } else if (P.cat === "trans") {
                n = AE.transFx(comp, list, P.id, P, warns); noReveal = true;
            } else if (P.cat === "text" && P.typo) {
                // v5.3 Tipografi setleri (jsx/typo.jsx): çok satırlı set, seçili katmana değil yeni öğe olarak
                if (!AE.MOD.typo) { throw new Fail("NO_MOD", "typo"); }
                n = AE.MOD.typo(comp, P, warns, list); noReveal = true;
            } else if (P.cat === "text") {
                var tl = [];
                for (i = 0; i < list.length; i++) { if (list[i] instanceof TextLayer) { tl.push(list[i]); } }
                var packed = P.create ? [] : AE.packedTexts(list);
                if (packed.length) { tl = []; }
                else if (P.create || !tl.length) {
                    if (list.length && !tl.length && !P.create) { warns.push("TEXT_CREATED_NONTEXT"); } else { warns.push("TEXT_CREATED"); }
                    tl = [AE.newTitle(comp, P, warns)];
                } else if (tl.length < list.length) { warns.push("SKIPPED_NON_TEXT"); }
                // Daha önce paketlenmiş FLUX yazısı seçiliyse: efekt prekompun içindeki yazıya yeniden uygulanır
                if (packed.length) {
                    for (i = 0; i < packed.length; i++) {
                        var PC = packed[i].pc, inner = packed[i].texts, j;
                        try { PC.time = Math.max(0, comp.time - packed[i].L.startTime); } catch (eT) { }
                        for (j = 0; j < inner.length; j++) { AE.textPreset(PC, inner[j], P.id, P); n++; }
                    }
                    tl = [];
                }
                for (i = 0; i < tl.length; i++) {
                    var before = AE.layerSet(comp);
                    AE.textPreset(comp, tl[i], P.id, P);
                    if (P.boxed) { AE.textBack(comp, tl[i], P); }
                    if (P.pack !== "layer") { tl[i] = AE.packText(comp, tl[i], before, warns); }
                    n++;
                }
                if (!packed.length) { list = tl; }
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
    // Görünen adlar dile göre değişir (Türkçe Premiere: "Konum / Ölçek / Döndürme / Opaklık"): önce dizin + ad
    // doğrulaması, sonra ad listesi, en son belgelenmiş dizin (Motion: 0 Konum, 1 Ölçek(Yükseklik), 2 Ölçek Genişliği,
    // 3 Düzgün Ölçek, 4 Döndürme, 5 Bağlantı Noktası; Opacity: 0 Opaklık)
    PR.N_POS = ["Position", "Konum", "Pozisyon"];
    PR.N_SCALE = ["Scale", "Ölçek", "Ölçekle", "Scale Height", "Ölçek Yüksekliği", "Yükseklik Ölçeği"];
    PR.N_SCALEW = ["Scale Width", "Ölçek Genişliği", "Genişlik Ölçeği"];
    PR.N_UNI = ["Uniform Scale", "Düzgün Ölçek", "Tekdüze Ölçek", "Orantılı Ölçek"];
    PR.N_ROT = ["Rotation", "Döndürme", "Dönüş", "Döndür", "Dönme"];
    PR.N_ANCH = ["Anchor Point", "Bağlantı Noktası", "Çapa Noktası"];
    PR.N_OP = ["Opacity", "Opaklık", "Saydamlık", "Matlık"];
    PR.N_MOTION = /^(motion|hareket)$/i;
    PR.N_OPC = /^(opacity|opakl[ıi]k|saydaml[ıi]k)$/i;
    // setInterpolationTypeAtKey sabitleri (Premiere SDK: 0 doğrusal, 4 sabit/hold, 5 bezier). Örneklenmiş eğrilerde
    // yalnız 0 kullanılır: her iki belge okumasında da aynı anlama gelir ve yoğun anahtarlarda bezier'in
    // her anahtarda yavaşlayıp "kekeleme" riski yoktur.
    PR.KI = { LIN: 0, HOLD: 4, BEZ: 5 };

    PR.fps = function (seq) { try { var tb = parseFloat(seq.timebase); if (tb > 0) { return 254016000000 / tb; } } catch (e) { } return 30; };
    PR.comp = function (clip, mn, re) {
        var n = 0, i, c;
        try { n = clip.components.numItems; } catch (e) { return null; }
        for (i = 0; i < n; i++) { c = clip.components[i]; if (c && c.matchName === mn) { return c; } }
        if (re) { for (i = 0; i < n; i++) { c = clip.components[i]; try { if (c && re.test(String(c.displayName))) { return c; } } catch (e2) { } } }
        return null;
    };
    PR.param = function (comp, names, idx) {
        if (!comp || !comp.properties) { return null; }
        var n = comp.properties.numItems, i, p;
        if (idx !== undefined && idx < n) { p = comp.properties[idx]; if (p && inArr(names, p.displayName)) { return p; } }
        for (i = 0; i < n; i++) { p = comp.properties[i]; if (p && inArr(names, p.displayName)) { return p; } }
        return (idx !== undefined && idx < n) ? (comp.properties[idx] || null) : null;
    };
    // Saniye -> Time nesnesi (addKey / setValueAtKey belgede Time ister; çoğu sürüm sayı da kabul eder)
    PR.T = function (sec) { var t = new Time(); t.seconds = sec; return t; };
    // Önce sayı, olmazsa Time nesnesiyle dene
    // (yerel DOM yöntemlerine fazladan undefined bağımsız değişken geçirilmez)
    PR.call2 = function (o, fn, sec, a1, a2, a3) {
        var n = (a3 !== undefined) ? 4 : (a2 !== undefined ? 3 : (a1 !== undefined ? 2 : 1));
        var go = function (t) {
            if (n === 1) { return o[fn](t); }
            if (n === 2) { return o[fn](t, a1); }
            if (n === 3) { return o[fn](t, a1, a2); }
            return o[fn](t, a1, a2, a3);
        };
        try { return go(sec); } catch (e) { return go(PR.T(sec)); }
    };
    PR.val = function (p, t) {
        var tv = false;
        try { tv = p.isTimeVarying(); } catch (e0) { tv = false; }
        if (tv) { try { return PR.call2(p, "getValueAtTime", t); } catch (e) { } }
        return p.getValue();
    };
    PR.mt = function (clip, seqT) { return clip.inPoint.seconds + (seqT - clip.start.seconds); };
    PR.ph = function (seq) { try { return seq.getPlayerPosition().seconds; } catch (e) { return -1; } };
    // Oynatma imleci klibin içindeyse oradan başla (sekans zamanı)
    PR.startAt = function (seq, clip, fps) { var t = PR.ph(seq); return (t >= clip.start.seconds && t < clip.end.seconds - 2 / fps) ? t : clip.start.seconds; };
    PR.endAt = function (seq, clip, d, fps) { var t = PR.ph(seq); return (t > clip.start.seconds + d && t <= clip.end.seconds) ? t - 1 / fps : clip.end.seconds - 1 / fps; };
    PR.keyFail = 0;
    PR.setKeys = function (p, pts, interp) {
        if (!p || !pts.length) { return; }
        try { if (p.areKeyframesSupported && p.areKeyframesSupported() === false) { throw new Fail("PR_NO_KEYS", String(p.displayName)); } } catch (eS) { if (eS instanceof Fail) { throw eS; } }
        if (!p.isTimeVarying()) { p.setTimeVarying(true); }
        try { var r0 = pts[0][0] - 0.0005, r1 = pts[pts.length - 1][0] + 0.0005; try { p.removeKeyRange(r0, r1, false); } catch (eR) { p.removeKeyRange(PR.T(r0), PR.T(r1), false); } } catch (e) { }
        for (var i = 0; i < pts.length; i++) {
            try {
                PR.call2(p, "addKey", pts[i][0]);
                PR.call2(p, "setValueAtKey", pts[i][0], pts[i][1], i === pts.length - 1);
            } catch (eK) { PR.keyFail++; continue; }
            if (interp !== undefined) { try { PR.call2(p, "setInterpolationTypeAtKey", pts[i][0], interp, false); } catch (e2) { } }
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
        PR.setKeys(p, pts, PR.KI.LIN);
    };
    // Ölçek vekili: "Düzgün Ölçek" kapalıysa Ölçek (Yükseklik) ile Ölçek Genişliği aynı oranla birlikte anahtarlanır
    // (yalnız Yükseklik anahtarlanırsa klip dikeyde ezilirdi). Vekil ComponentParam'ın kullanılan yöntemlerini taşır.
    // mt: oranın okunacağı medya zamanı (anahtarlıysa dinlenme anı; getValue ilk anahtarı verebilir)
    PR.scaleProxy = function (h, w, mt) {
        var r = 1;
        try { var vh = Number(PR.val(h, mt)), vw = Number(PR.val(w, mt)); if (vh > 0.0001 && vw > 0.0001) { r = vw / vh; } } catch (e) { r = 1; }
        var X = { displayName: h.displayName, isProxy: true, h: h, w: w, ratio: r };
        X.isTimeVarying = function () { return h.isTimeVarying(); };
        X.setTimeVarying = function (b) { h.setTimeVarying(b); try { w.setTimeVarying(b); } catch (e1) { } };
        X.areKeyframesSupported = function () { try { return h.areKeyframesSupported(); } catch (e2) { return true; } };
        X.removeKeyRange = function (a0, a1, u) { h.removeKeyRange(a0, a1, u); try { w.removeKeyRange(a0, a1, u); } catch (e3) { } };
        X.addKey = function (t) { h.addKey(t); try { if (!w.isTimeVarying()) { w.setTimeVarying(true); } w.addKey(t); } catch (e4) { } };
        X.setValueAtKey = function (t, v, u) { h.setValueAtKey(t, v, u); try { w.setValueAtKey(t, v * r, u); } catch (e5) { } };
        X.setInterpolationTypeAtKey = function (t, k, u) { h.setInterpolationTypeAtKey(t, k, u); try { w.setInterpolationTypeAtKey(t, k, u); } catch (e6) { } };
        X.getValue = function () { return h.getValue(); };
        X.getValueAtTime = function (t) { return h.getValueAtTime(t); };
        X.setValue = function (v, u) { h.setValue(v, u); try { w.setValue(v * r, u); } catch (e7) { } };
        X.getKeys = function () { return h.getKeys(); };
        return X;
    };
    // Hareket bileşeni: matchName, sonra görünen ad (EN/TR), sonra yapı (0. özellik 2'li dizi, >= 5 özellik)
    PR.motion = function (clip) {
        var m = PR.comp(clip, "AE.ADBE Motion", PR.N_MOTION), i, n = 0;
        if (m) { return m; }
        try { n = clip.components.numItems; } catch (e) { n = 0; }
        for (i = 0; i < n; i++) {
            var c = clip.components[i];
            try { if (c && c.properties.numItems >= 5 && isArr(c.properties[0].getValue()) && typeof c.properties[1].getValue() === "number") { return c; } } catch (e2) { }
        }
        return null;
    };
    // Konum birimi: yeni sürümler 0..1 (kareye oranlı), eski sürümler piksel. 0..1'de 8'den büyük değer olmaz.
    PR.isPix = function (bp) { return Math.abs(bp[0]) > 8 || Math.abs(bp[1]) > 8; };
    // restT: temel (dinlenme) değerlerin okunacağı sekans zamanı (verilmezse klip başı)
    PR.ctx = function (seq, clip, restT) {
        var m = PR.motion(clip), o = PR.comp(clip, "AE.ADBE Opacity", PR.N_OPC);
        if (!m) { throw new Fail("PR_NO_MOTION"); }
        var c = { m: m, pos: PR.param(m, PR.N_POS, 0), sc: PR.param(m, PR.N_SCALE, 1), rot: PR.param(m, PR.N_ROT, 4), anch: PR.param(m, PR.N_ANCH, 5),
            op: o ? PR.param(o, PR.N_OP, 0) : null, cs: clip.start.seconds, ce: clip.end.seconds };
        if (!c.pos || !c.sc || !c.rot) { throw new Fail("PR_NO_MOTION"); }
        var t0 = PR.mt(clip, (restT === undefined) ? c.cs : restT);
        // Düzgün Ölçek kapalı mı? (dizin 3 onay kutusu; okunamazsa açık kabul)
        try {
            var uni = PR.param(m, PR.N_UNI, 3), scw = PR.param(m, PR.N_SCALEW, 2);
            if (uni && scw && scw !== c.sc && (uni.getValue() === false || uni.getValue() === 0)) { c.sc = PR.scaleProxy(c.sc, scw, t0); c.split = true; }
        } catch (eU) { }
        c.bp = PR.val(c.pos, t0); c.bs = Number(PR.val(c.sc, t0)); c.br = Number(PR.val(c.rot, t0)); c.bo = c.op ? Number(PR.val(c.op, t0)) : 100;
        if (!isArr(c.bp) || c.bp.length < 2) { throw new Fail("PR_NO_MOTION"); }
        var pix = PR.isPix(c.bp);
        c.pix = pix;
        c.W = pix ? seq.frameSizeHorizontal : 1; c.H = pix ? seq.frameSizeVertical : 1;
        c.asp = seq.frameSizeHorizontal / seq.frameSizeVertical;
        c.off = function (dx, dy) { return [c.bp[0] + dx * c.W, c.bp[1] + dy * c.H]; };
        // piksel kaydırma -> konum değeri
        c.offPx = function (dx, dy) { return c.off(dx / seq.frameSizeHorizontal, dy / seq.frameSizeVertical); };
        c.U = resU(seq.frameSizeHorizontal, seq.frameSizeVertical);
        c.overlay = PR.isOverlay(clip);
        // Kaplama klibi kadrajı örtmek zorunda değil: kapsama geometrisi boş (ölçek telafisi yok)
        if (c.overlay) { c.G = []; } else { try { c.G = PR.geo(seq, clip, c); } catch (eG) { c.G = null; } }
        return c;
    };
    // Yazı / Essential Graphics / MOGRT / şeffaf görsel (logo) klibi mi? (kapsama büyütmesi gerekmez)
    PR.isOverlay = function (clip) {
        var n = 0, i;
        try { n = clip.components.numItems; } catch (e) { n = 0; }
        for (i = 0; i < n; i++) {
            var c = clip.components[i], mn = "", dn = "";
            try { mn = String(c.matchName || ""); dn = String(c.displayName || ""); } catch (e1) { }
            if (/ADBE (Text|Vector|Capsule|Graphic|Shape)|MOGRT/i.test(mn) || /^(text|metin|shape|şekil|vector motion|vektör hareketi)\b/i.test(dn)) { return true; }
        }
        var mp = "";
        try { mp = clip.projectItem ? String(clip.projectItem.getMediaPath()) : ""; } catch (e2) { mp = ""; }
        try { if (!clip.projectItem) { return true; } } catch (e3) { }
        return /\.(png|psd|ai|svg|eps|tiff?|gif|webp)$/i.test(mp);
    };

    // QE (belgelenmemiş) ile efekt ekleme; olmazsa null
    PR.qeItem = function (seq, clip) {
        try { app.enableQE(); } catch (e) { return null; }
        if (typeof qe === "undefined" || !qe) { return null; }
        var qs = null, fps = PR.fps(seq);
        try { qs = qe.project.getActiveSequence(); } catch (e1) { return null; }
        if (!qs) { return null; }
        for (var t = 0; t < seq.videoTracks.numTracks; t++) {
            var tr = seq.videoTracks[t];
            for (var c = 0; c < tr.clips.numItems; c++) {
                if (tr.clips[c].nodeId === clip.nodeId) {
                    var qt = null;
                    try { qt = qs.getVideoTrackAt(t); } catch (eT) { return null; }
                    if (!qt) { return null; }
                    // Önce tik (birebir), sonra saniye (yarım kare tolerans) ile eşle
                    for (var pass = 0; pass < 2; pass++) {
                        for (var i = 0; i < qt.numItems; i++) {
                            var it = null;
                            try { it = qt.getItemAt(i); } catch (eI) { it = null; }
                            if (!it || it.type === "Empty") { continue; }
                            if (pass === 0) {
                                var st = null;
                                try { st = it.start.ticks; } catch (e2) { }
                                if (st !== null && st !== undefined && String(st) === String(clip.start.ticks)) { return it; }
                            } else {
                                var ss = null;
                                try { ss = Number(it.start.secs); } catch (e3) { }
                                if (ss !== null && !isNaN(ss) && Math.abs(ss - clip.start.seconds) < 0.5 / fps) { return it; }
                            }
                        }
                    }
                }
            }
        }
        return null;
    };
    // QE efekt adları arayüz diline göre değişir: önce İngilizce + bilinen yerel adlar, sonra efekt listesinde desen
    PR.fxByName = function (names, re) {
        var fx = null, i;
        for (i = 0; i < names.length && !fx; i++) { try { fx = qe.project.getVideoEffectByName(names[i]); } catch (e) { fx = null; } }
        if (!fx && re) {
            try {
                var list = qe.project.getVideoEffectList();
                for (i = 0; list && i < list.length && !fx; i++) {
                    var nm = (list[i] && list[i].name) ? list[i].name : String(list[i]);
                    if (re.test(nm)) { try { fx = qe.project.getVideoEffectByName(nm); } catch (e2) { fx = null; } }
                }
            } catch (e3) { }
        }
        return fx;
    };
    PR.addFx = function (seq, clip, spec) {
        var ex = PR.comp(clip, spec[1]);
        if (ex) { return ex; }
        var it = PR.qeItem(seq, clip);
        if (!it) { return null; }
        var n0 = 0;
        try { n0 = clip.components.numItems; } catch (eN) { n0 = 0; }
        var fx = PR.fxByName(spec[0], spec[2]);
        if (!fx) { return null; }
        try { it.addVideoEffect(fx); } catch (e2) { return null; }
        var r = PR.comp(clip, spec[1]);
        // matchName okunamazsa: yeni eklenen bileşen listenin sonundadır
        if (!r) { try { if (clip.components.numItems > n0) { r = clip.components[clip.components.numItems - 1]; } } catch (e3) { r = null; } }
        return r;
    };
    PR.FX_BLUR = [["Gaussian Blur (Legacy)", "Gaussian Blur", "Gauss Bulanıklığı", "Gauss Bulanıklaştırma", "Gaussian Bulanıklığı", "Gauss Bulanıklaştırması"], "AE.ADBE Gaussian Blur 2", /gauss/i];
    PR.FX_TRANSFORM = [["Transform", "Dönüştür", "Dönüşüm", "Dönüştürme"], "AE.ADBE Geometry2", /^(transform|dönüştür(me)?|dönüşüm)$/i];
    PR.FX_OFFSET = [["Offset", "Ofset", "Kaydırma", "Kaydır"], "AE.ADBE Offset", /^(offset|ofset|kaydır(ma)?)$/i];
    PR.FX_DBLUR = [["Directional Blur (Legacy)", "Directional Blur", "Yönlü Bulanıklık", "Yönlü Bulanıklaştırma"], "AE.ADBE Motion Blur", /directional|yönlü/i];

    // Premiere 26+: "Directional Blur" adı artık parametreleri farklı yeni bir efektin; eskisi "(Legacy)" (27'de kaldırıldı)
    PR.dblurOK = function () {
        var v = 0;
        try { v = parseInt(app.version, 10) || 0; } catch (e) { v = 0; }
        return v < 26 || !!PR.fxByName([PR.FX_DBLUR[0][0]]);
    };
    PR.blurTarget = function (seq, clip, c, warns) {
        var t = PR.addFx(seq, clip, PR.FX_TRANSFORM);
        if (!t) { warns.push("NO_MBLUR"); return { sc: c.sc, rot: c.rot, bs: c.bs, br: c.br }; }
        try { PR.param(t, ["Use Composition's Shutter Angle", "Kompozisyonun Deklanşör Açısını Kullan", "Kompozisyon Deklanşör Açısını Kullan"], 9).setValue(false, true); } catch (e1) { }
        try { PR.param(t, ["Shutter Angle", "Deklanşör Açısı"], 10).setValue(270, true); } catch (e2) { }
        var sc = PR.param(t, PR.N_SCALE, 3), rot = PR.param(t, PR.N_ROT, 7);
        if (!sc || !rot) { warns.push("NO_MBLUR"); return { sc: c.sc, rot: c.rot, bs: c.bs, br: c.br }; }
        return { sc: sc, rot: rot, bs: Number(PR.val(sc, 0)), br: Number(PR.val(rot, 0)) };
    };

    PR.PER_CHAR = ["typewriter", "word_slide", "rise_line", "tracking", "random", "mask_reveal", "fade_up", "blur_in", "pop", "drop_in", "spin_in"];

    // ---- v4.9 "Seçili klibime uygula": kullanıcının kendi Premiere klibine (Essential Graphics yazısı, logo,
    // görsel, video) klip düzeyinde giriş / çıkış. Sinematik yazılar panelin K.cine izlerini (P.spec) aynen kullanır;
    // harf harf / blok yazılar aynı biçimde tanımlı klip düzeyi karşılıklarını kullanır (aşağıda).
    // İzler: scale/tscale (çarpan), opacity/topacity (0..1), y/x (yazı yüksekliği ~ karenin %7'si), rot (derece),
    // blur (1080p px -> Gauss Bulanıklığı, QE ile eklenir), glitch (konum titremesi + opaklık, sabit adımlar).
    // tint / flash / sweep Premiere klibinde yok: atlanır (PR_CINE_SIMPLE). o yoksa çıkış = girişin zaman aynası.
    PR.OWN = {
        fade_up: { t: ["ld", 1.25], tracks: [
            { k: "opacity", e: "easy", i: [[0, 0], [0.6, 1]], o: [[0, 1], [0.4, 1], [1, 0]] },
            { k: "y", e: "kin", i: [[0, 0.6], [1, 0]], o: [[0, 0], [1, -0.4]], eo: "accel" }] },
        blur_in: { t: ["ld", 1.25], tracks: [
            { k: "opacity", e: "easy", i: [[0, 0], [0.5, 1]], o: [[0, 1], [0.5, 1], [1, 0]] },
            { k: "blur", e: "easy", i: [[0, 30], [0.8, 0]], o: [[0, 0], [0.2, 0], [1, 30]] },
            { k: "scale", e: "kin", i: [[0, 1.12], [1, 1]], o: [[0, 1], [1, 1.08]], eo: "accel" }] },
        pop: { t: ["ld", 1.1], tracks: [
            { k: "scale", e: "kin", i: [[0, 0], [0.6, 1.12], [0.82, 0.97], [1, 1]], o: [[0, 1], [0.25, 1.08], [1, 0]], eo: "accel" },
            { k: "opacity", e: "easy", i: [[0, 0], [0.25, 1]], o: [[0, 1], [0.8, 1], [1, 0]] }] },
        drop_in: { t: ["ld", 1.2], tracks: [
            { k: "y", e: "decel", i: [[0, -1.6], [0.65, 0.12], [0.85, -0.04], [1, 0]], o: [[0, 0], [0.3, -0.15], [1, 1.4]], eo: "accel" },
            { k: "opacity", e: "easy", i: [[0, 0], [0.3, 1]], o: [[0, 1], [0.7, 1], [1, 0]] }] },
        spin_in: { t: ["ld", 1.3], tracks: [
            { k: "rot", e: "kin", i: [[0, -180], [1, 0]], o: [[0, 0], [1, 180]], eo: "accel" },
            { k: "scale", e: "kin", i: [[0, 0.2], [1, 1]], o: [[0, 1], [1, 0.2]], eo: "accel" },
            { k: "opacity", e: "easy", i: [[0, 0], [0.35, 1]], o: [[0, 1], [0.65, 1], [1, 0]] }] },
        mask_reveal: { t: ["ld", 1.25], tracks: [
            { k: "y", e: "glide", i: [[0, 0.4], [1, 0]], o: [[0, 0], [1, -0.4]], eo: "accel" },
            { k: "opacity", e: "easy", i: [[0, 0], [0.5, 1]], o: [[0, 1], [0.5, 1], [1, 0]] },
            { k: "blur", e: "easy", i: [[0, 8], [0.5, 0]], o: [[0, 0], [0.5, 0], [1, 8]] }] },
        random: { t: ["ld", 1.25], tracks: [
            { k: "opacity", e: "linear", i: [[0, 0], [0.12, 0.7], [0.22, 0.15], [0.38, 0.9], [0.5, 0.4], [0.7, 1]],
                o: [[0, 1], [0.3, 1], [0.5, 0.4], [0.62, 0.9], [0.78, 0.15], [0.88, 0.7], [1, 0]] },
            { k: "blur", e: "easy", i: [[0, 18], [0.8, 0]], o: [[0, 0], [0.2, 0], [1, 18]] }] },
        typewriter: { t: ["ld", 1.25], tracks: [
            { k: "opacity", e: "linear", i: [[0, 0], [1, 1]], o: [[0, 1], [1, 0]] },
            { k: "x", e: "decel", i: [[0, -0.15], [1, 0]], o: [[0, 0], [1, 0.15]], eo: "accel" }] },
        word_slide: { t: ["ld", 1.25], tracks: [
            { k: "x", e: "kin", i: [[0, -0.9], [1, 0]], o: [[0, 0], [1, 0.9]], eo: "accel" },
            { k: "opacity", e: "easy", i: [[0, 0], [0.45, 1]], o: [[0, 1], [0.55, 1], [1, 0]] }] },
        rise_line: { t: ["ld", 1.25], tracks: [
            { k: "y", e: "glide", i: [[0, 0.9], [1, 0]], o: [[0, 0], [1, -0.7]], eo: "accel" },
            { k: "opacity", e: "easy", i: [[0, 0], [0.5, 1]], o: [[0, 1], [0.5, 1], [1, 0]] }] },
        cine_title: { t: ["title", 1], tracks: [
            { k: "scale", e: "glide", i: [[0, 1.18], [1, 1]], o: [[0, 1], [1, 1.1]], eo: "accel" },
            { k: "opacity", e: "easy", i: [[0, 0], [0.5, 1]], o: [[0, 1], [0.5, 1], [1, 0]] },
            { k: "blur", e: "easy", i: [[0, 24], [0.6, 0]], o: [[0, 0], [0.4, 0], [1, 24]] }] },
        cine_zoom: { t: ["ld", 1.25], tracks: [
            { k: "scale", e: "kinStrong", i: [[0, 1.35], [1, 1]], o: [[0, 1], [1, 1.35]], eo: "accel" },
            { k: "opacity", e: "easy", i: [[0, 0], [0.4, 1]], o: [[0, 1], [0.6, 1], [1, 0]] },
            { k: "blur", e: "easy", i: [[0, 20], [0.5, 0]], o: [[0, 0], [0.5, 0], [1, 20]] }] },
        tracking: { t: ["ld", 1.25], tracks: [
            { k: "scale", e: "decel", i: [[0, 1.12], [1, 1]], o: [[0, 1], [1, 1.1]], eo: "accel" },
            { k: "opacity", e: "easy", i: [[0, 0], [0.5, 1]], o: [[0, 1], [0.5, 1], [1, 0]] },
            { k: "blur", e: "easy", i: [[0, 8], [0.6, 0]], o: [[0, 0], [0.4, 0], [1, 8]] }] },
        swift_slide: { t: ["ld", 1.25], tracks: [
            { k: "x", e: "kinStrong", i: [[0, -1.8], [1, 0]], o: [[0, 0], [1, 1.8]], eo: "accel" },
            { k: "opacity", e: "easy", i: [[0, 0], [0.3, 1]], o: [[0, 1], [0.7, 1], [1, 0]] },
            { k: "blur", e: "easy", i: [[0, 14], [0.5, 0]], o: [[0, 0], [0.5, 0], [1, 14]] }] },
        glitch: { t: ["gd", 1], tracks: [{ k: "glitch" }] }
    };
    PR.PACE_DEF = { ld: 0.95, title: 1.8, gd: 0.6, strong: false };
    PR.ownSpec = function (id, P) {
        if (P.spec && P.spec.tracks && P.spec.tracks.length) { return { T: Number(P.spec.T) || 1, tracks: P.spec.tracks, echo: !!P.spec.echo }; }
        var o = PR.OWN[id] || (/^ty_/.test(String(id)) ? PR.OWN.rise_line : null); // v5.3 tipografi seti: kendi klibine satır yükselişi
        if (!o) { return null; }
        var pc = P.pace || PR.PACE_DEF, base = Number(pc[o.t[0]]);
        if (!(base > 0)) { base = PR.PACE_DEF[o.t[0]]; }
        return { T: base * o.t[1], tracks: o.tracks, echo: false };
    };
    // Zaman pencereleri (sekans saniyesi): giriş imleçte (klip içindeyse) ya da klip başında başlar;
    // çıkış imleçte (klip içindeyse) ya da klip sonunda biter; Giriş+Çıkış: giriş başta, çıkış klip sonunda.
    PR.ownWindows = function (seq, clip, T, mode, fps) {
        var fd = 1 / fps, cs = clip.start.seconds, hi = clip.end.seconds - fd, D, s0, e, W = [];
        if (!(hi - cs >= 2 * fd)) { throw new Fail("PR_SHORT"); }
        if (mode === "out") {
            D = Math.max(2 * fd, Math.min(T, hi - cs));
            e = PR.endAt(seq, clip, D, fps);
            if (e - D < cs) { e = cs + D; }
            W.push([e - D, e, true]);
            return { D: D, W: W, rest: e - D };
        }
        s0 = PR.startAt(seq, clip, fps);
        D = Math.min(T, (hi - s0) / (mode === "both" ? 2.05 : 1));
        if (D < 2 * fd) { s0 = cs; D = Math.max(2 * fd, Math.min(T, (hi - cs) / (mode === "both" ? 2.05 : 1))); }
        W.push([s0, s0 + D, false]);
        // Giriş+Çıkış: dinlenme = girişin sonu (bazı izlerde çıkış farklı değerden başlar: ob)
        if (mode === "both") { W.push([hi - D, hi, true]); return { D: D, W: W, rest: s0 + D }; }
        return { D: D, W: W, rest: s0 + D };
    };
    // Parçalı eğriyi kare kare örnekler: pts [[oran, değer]], pencere [w0, w0 + D] (sekans saniyesi) -> [[saniye, değer]]
    PR.ownSample = function (pts, w0, D, ease, mirror, fps, map) {
        var q = [], out = [], j, i, last = -1e9, fd = 1 / fps, step = (D * fps > 45) ? 2 : 1;
        for (j = 0; j < pts.length; j++) { q.push([pts[j][0], pts[j][1]]); }
        if (q[0][0] > 0) { q.unshift([0, q[0][1]]); }
        if (q[q.length - 1][0] < 1) { q.push([1, q[q.length - 1][1]]); }
        var cv = (ease === "linear") ? null : curve(ease, mirror);
        for (j = 0; j + 1 < q.length; j++) {
            var ta = w0 + q[j][0] * D, tb = w0 + q[j + 1][0] * D, n = cv ? Math.max(1, Math.ceil((tb - ta) * fps / step)) : 1;
            for (i = (j === 0 ? 0 : 1); i <= n; i++) {
                var u = i / n, t = ta + (tb - ta) * u;
                if (t - last < 0.5 * fd && out.length) { out[out.length - 1] = [t, map(lerp(q[j][1], q[j + 1][1], cv ? cv(u) : u))]; last = t; continue; }
                out.push([t, map(lerp(q[j][1], q[j + 1][1], cv ? cv(u) : u))]);
                last = t;
            }
        }
        return out;
    };
    // Sabit (hold) adımları doğrusal anahtarlarla taklit eder: her değişimden bir kare önce eski değer tekrarlanır
    // (setInterpolationTypeAtKey sabitlerine bağımlı değil)
    PR.holdPts = function (pts, fps) {
        var r = [], fd = 1 / fps, i;
        for (i = 0; i < pts.length; i++) {
            if (i > 0 && pts[i][0] - fd > pts[i - 1][0] + 0.25 * fd) { r.push([pts[i][0] - fd, pts[i - 1][1]]); }
            r.push(pts[i]);
        }
        return r;
    };
    PR.ownAnim = function (seq, clip, id, P, fps, warns) {
        var S = PR.ownSpec(id, P);
        // prmgt: Premiere karşılığı tanımlanmamış (ör. yeni tipografi) yazı efekti: genel giriş / çıkış (Yukarı Süzül eğrileri)
        if (!S) { S = PR.ownSpec("fade_up", { pace: P.pace }); warns.push("PR_OWN_GENERIC"); }
        var mode = (P.mode === "out" || P.mode === "both") ? P.mode : "in";
        var win = PR.ownWindows(seq, clip, S.T, mode, fps), D = win.D;
        var c = PR.ctx(seq, clip, win.rest);
        // Önceki hatalı / yarım bir uygulamadan kalan sıfır değerler temel alınmasın
        if (c.op && !(c.bo > 0.5)) { c.bo = 100; warns.push("PR_REST_FIX"); }
        if (!(Math.abs(c.bs) > 0.5)) { c.bs = 100; warns.push("PR_REST_FIX"); }
        var H = seq.frameSizeVertical, unitPx = 0.07 * H, kB = H / 1080, pc = P.pace || PR.PACE_DEF;
        var gb = null, simplified = !!S.echo, done = {}, keyed = 0, f0 = PR.keyFail, i, w;
        var tgt = function (k) {
            if (k === "scale" || k === "tscale") { return { key: "scale", p: c.sc, f: function (v) { return c.bs * v; } }; }
            if (k === "opacity" || k === "topacity") {
                if (!c.op) { warns.push("PR_NO_OPACITY"); return null; }
                return { key: "opacity", p: c.op, f: function (v) { return clamp(c.bo * v, 0, 100); } };
            }
            if (k === "y") { return { key: "pos", p: c.pos, f: function (v) { return c.offPx(0, v * unitPx); } }; }
            if (k === "x") { return { key: "pos", p: c.pos, f: function (v) { return c.offPx(v * unitPx, 0); } }; }
            if (k === "rot") { return { key: "rot", p: c.rot, f: function (v) { return c.br + v; } }; }
            if (k === "blur") {
                if (gb === null) {
                    gb = PR.addFx(seq, clip, PR.FX_BLUR);
                    if (!gb) { warns.push("NO_QE_FX"); gb = false; }
                }
                var bp = gb ? PR.param(gb, ["Blurriness", "Bulanıklık", "Bulanıklaştırma", "Bulanıklık Miktarı"], 0) : null;
                return bp ? { key: "blur", p: bp, f: function (v) { return Math.max(0, v * kB); } } : null;
            }
            if (k === "glitch") { return { key: "glitch" }; }
            simplified = true;
            return null;
        };
        var easeOf = function (e) { e = PR.EASE[e] || "easy"; return (pc.strong && e === "kin") ? "kinStrong" : e; };
        for (i = 0; i < S.tracks.length; i++) {
            var tr = S.tracks[i], g = tgt(tr.k);
            if (!g || done[g.key]) { if (g && done[g.key]) { simplified = true; } continue; }
            done[g.key] = true;
            for (w = 0; w < win.W.length; w++) {
                var W = win.W[w], out = W[2];
                if (g.key === "glitch") { PR.ownGlitch(clip, c, W[0], D, out, fps, unitPx); keyed++; continue; }
                var pts = out ? ((mode === "both" && tr.ob) ? tr.ob : tr.o) : tr.i, mir = false, e = out ? (tr.eo || tr.e) : tr.e;
                if (!pts) {
                    // çıkış tanımı yok: girişin zaman aynası
                    pts = [];
                    for (var j = tr.i.length - 1; j >= 0; j--) { pts.push([1 - tr.i[j][0], tr.i[j][1]]); }
                    mir = true; e = tr.e;
                }
                var sm = PR.ownSample(pts, W[0], D, easeOf(e), mir, fps, g.f), mp = [];
                for (var q = 0; q < sm.length; q++) { mp.push([PR.mt(clip, sm[q][0]), sm[q][1]]); }
                if (tr.e === "hold") { mp = PR.holdPts(mp, fps); }
                PR.setKeys(g.p, mp, PR.KI.LIN);
                keyed++;
            }
        }
        if (inArr(PR.PER_CHAR, id) && !(P.spec && P.spec.tracks)) { warns.push("PR_CLIPLEVEL"); }
        if (simplified) { warns.push("PR_CINE_SIMPLE"); }
        if (c.split) { warns.push("PR_SCALE_SPLIT"); }
        if (PR.keyFail > f0) { warns.push("PR_KEYFAIL"); }
        if (!keyed) { throw new Fail("PR_NO_KEYS", id); }
        return { D: D, W: win.W, c: c };
    };
    // Glitch: konum titremesi + opaklık atlaması (GLITCH tablosu, önizlemeyle aynı sıra), sabit adımlar
    PR.ownGlitch = function (clip, c, w0, D, out, fps, unitPx) {
        var pp = [], op = [], last = GLITCH[GLITCH.length - 1][0], i;
        for (i = 0; i < GLITCH.length; i++) {
            var g = GLITCH[i], u = g[0] / last, t = PR.mt(clip, w0 + D * (out ? 1 - u : u));
            pp.push([t, c.offPx(g[2] * unitPx, 0)]);
            op.push([t, clamp(c.bo * g[1], 0, 100)]);
        }
        if (out) { pp.reverse(); op.reverse(); }
        PR.setKeys(c.pos, PR.holdPts(pp, fps), PR.KI.LIN);
        if (c.op) { PR.setKeys(c.op, PR.holdPts(op, fps), PR.KI.LIN); }
    };
    // Eski adlar (Premiere yazı yolu) yeni motora yönlenir
    PR.textPreset = function (seq, clip, id, P, fps, warns) { return PR.ownAnim(seq, clip, id, P, fps, warns); };
    PR.glitch = function (clip, c, G, mode, fps, s0) {
        var unitPx = 0.07 * 1080, fd = 1 / fps;
        if (mode !== "out") { PR.ownGlitch(clip, c, s0, G, false, fps, unitPx); }
        if (mode !== "in") { PR.ownGlitch(clip, c, c.ce - fd - G, G, true, fps, unitPx); }
    };
    // Kaynak klibin piksel boyutu (proje meta verisi: "3840 x 2160 (1.0)"), bilinmiyorsa null
    PR.srcSize = function (clip) {
        try {
            var pi = clip.projectItem, m = pi && pi.getProjectMetadata ? String(pi.getProjectMetadata()) : "";
            var r = /VideoInfo>\s*(\d+)\s*x\s*(\d+)(?:\s*\(([\d.]+)\))?/.exec(m);
            if (r) { var w = parseFloat(r[1]) * (r[3] ? parseFloat(r[3]) || 1 : 1), h = parseFloat(r[2]); if (w > 0 && h > 0) { return [w, h]; } }
        } catch (e) { }
        return null;
    };
    // Klibin sekanstaki ekran dikdörtgen(ler)i. "Kareye ölçekle" ayarı okunamadığı için iki aday birlikte değerlendirilir
    // (kaynak boyut ve kareye sığdırılmış boyut); kapsama ikisinin en kötüsüne göre hesaplanır.
    PR.geo = function (seq, clip, c) {
        var W = seq.frameSizeHorizontal, H = seq.frameSizeVertical, s = Math.abs(isArr(c.bs) ? c.bs[0] : c.bs) / 100;
        if (!(s > 0)) { s = 1; }
        var px = c.W === 1 ? c.bp[0] * W : c.bp[0], py = c.H === 1 ? c.bp[1] * H : c.bp[1];
        var src = PR.srcSize(clip), dims = [], R = [], i;
        if (src) { var f = Math.min(W / src[0], H / src[1]); dims.push(src); dims.push([src[0] * f, src[1] * f]); } else { dims.push([W, H]); }
        for (i = 0; i < dims.length; i++) { R.push(geoRect(W, H, px, py, dims[i][0] * s, dims[i][1] * s, 0, 0)); }
        return R;
    };
    PR.spinKeys = function (c, sc, rot, bs, br, t0, t1, a0, a1, cv, fps, G, z0, z1) {
        var n = Math.max(2, Math.round((t1 - t0) * fps)), rp = [], sp = [], i;
        if (!G) { G = c.G || [geoRect(c.asp, 1, c.asp / 2, 0.5, c.asp, 1, 0, 0)]; }
        var zF = (z0 === undefined) ? null : function (u) { return z0 + (z1 - z0) * cv(u); };
        var plan = rsPlan(G, n, function (u) { return a0 + (a1 - a0) * cv(u); }, zF, br);
        for (i = 0; i <= n; i++) { var t = t0 + (t1 - t0) * i / n; rp.push([t, br + plan[i][0]]); sp.push([t, bs * plan[i][1]]); }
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
        var bump = function (kk) { if (c.overlay) { return true; } if (!c.sc.isTimeVarying()) { c.sc.setValue(c.bs * kk, true); c.bs = c.bs * kk; return true; } return false; };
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
                if (id === "spin_zoom") {
                    // Dönerken köşeler boş kalmasın (Transform efekti klip uzayında: kadraj ∩ klip)
                    var FGz = clipG(c.G || [], Math.abs(c.br % 360) > 0.01);
                    if (!FGz.length) { FGz = null; }
                    if (out) { PR.spinKeys(c, b.sc, b.rot, b.bs, b.br, m0, m0 + d, 0, 20 * I, curve("accel", false), fps, FGz, 1, big); }
                    else { PR.spinKeys(c, b.sc, b.rot, b.bs, b.br, m0, m0 + d, -20 * I, 0, curve("decel", false), fps, FGz, big, 1); }
                } else if (out) { PR.tween(b.sc, m0, m0 + d, b.bs, b.bs * big, "accel", false, fps); } else { PR.tween(b.sc, m0, m0 + d, b.bs * big, b.bs, "decel", false, fps); }
            } else if (spin) {
                var dr = (id === "spin360_cw") ? 1 : -1;
                if (out) { PR.spinKeys(c, c.sc, c.rot, c.bs, c.br, m0, m0 + d, 0, 360 * dr, curve("spin", true), fps); }
                else { PR.spinKeys(c, c.sc, c.rot, c.bs, c.br, m0, m0 + d, -360 * dr, 0, curve("spin", false), fps); }
            } else if (slide) {
                PR.transInClip(seq, clip, id === "blur_slide_left" ? "whip_left" : "whip_right", { dur: d, blur: 70 + 25 * I }, ph[k][0] + d / 2, fps, warns);
            } else if (id === "blur_shake") {
                // Genlik piksel cinsinden çözünürlüğe göre (dikeyde de aynı şiddet); büyütme sarsıntıyı karşılar,
                // büyütülemiyorsa (ölçek keyframe'li) sarsıntı mevcut kapsamayla sınırlanır
                var amp = 34.56 * c.U * I, rr = rng(11 + k), pp = [], nn = Math.max(4, Math.round(d * fps / 2)), Gs = c.G || [];
                if (k === 0) { var kb = Math.max(1.06 + 0.02 * I, coverK(Gs, c.br, c.br, amp, amp * 0.7) * 1.004); if (bump(kb)) { Gs = PR.geo(seq, clip, c); } }
                for (var q2 = 0; q2 <= nn; q2++) {
                    var u = q2 / nn, k2 = (1 - u) * (1 - u), shv = fitShift(Gs, 1, c.br, c.br, (rr() - 0.5) * 2 * amp * k2, (rr() - 0.5) * 2 * amp * k2 * 0.7);
                    pp.push([m0 + d * (out ? 1 - u : u), q2 === nn ? c.bp : c.offPx(shv[0], shv[1])]);
                }
                if (out) { pp.reverse(); }
                PR.setKeys(c.pos, pp, 0);
            } else if (id === "blur_punch") {
                seg(b.sc, [[0, b.bs], [0.3, b.bs * (1 + 0.16 * I)], [1, b.bs]]);
            } else {
                // Salınım: dönüş + ölçek kare kare, ölçek = max(tasarım, kapsama) — her en-boy oranında köşe boşluğu yok
                var a = 5 + 3 * I, FGs = clipG(c.G || [], Math.abs(c.br % 360) > 0.01), cvA = curve("accel", false), cvK = curve("kin", false);
                var pwS = function (pts) { var f1 = pwF(pts.slice(0, 2), cvA), f2 = pwF(pts.slice(1), cvK); return function (u) { return u <= pts[1][0] ? f1(u) : f2(u); }; };
                var angS = pwS([[0, 0], [0.25, -a], [0.55, a * 0.6], [0.8, -a * 0.2], [1, 0]]);
                var zS = pwS([[0, 1], [0.25, coverK(FGs, a, 0) + 0.02], [0.8, 1.04], [1, 1]]);
                var nS = Math.max(2, Math.round(d * fps)), plan = rsPlan(FGs, nS, function (u) { return angS(out ? 1 - u : u); }, function (u) { return zS(out ? 1 - u : u); }, 0), rpS = [], spS = [];
                for (var iS = 0; iS <= nS; iS++) { var tS = m0 + d * iS / nS; rpS.push([tS, b.br + plan[iS][0]]); spS.push([tS, b.bs * plan[iS][1]]); }
                PR.setKeys(b.rot, rpS, 0); PR.setKeys(b.sc, spS, 0);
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
        // Kaplama (yazı / grafik / logo) klipleri kadrajı örtmez: kapsama büyütmesi yapılmaz (kullanıcının ölçeği korunur)
        var bump = function (k) { if (c.overlay) { return true; } if (!c.sc.isTimeVarying()) { c.sc.setValue(c.bs * k, true); c.bs = c.bs * k; return true; } return false; };
        var b, i, n, t, G = c.G || [];
        if (id === "push_in") {
            PR.tween(c.sc, t0, t1, c.bs, c.bs * (1 + 0.08 * I), "easy", false, fps);
        } else if (id === "pull_out") {
            PR.tween(c.sc, t0, t1, c.bs * (1 + 0.08 * I), c.bs, "easy", false, fps);
        } else if (id === "drift_left" || id === "drift_right") {
            // Kayma çözünürlüğe göre piksel (dikeyde de aynı hız); büyütme kaymayı boşluksuz karşılar
            var s = (id === "drift_left") ? 1 : -1, offD = 48 * c.U * I * s;
            if (!bump(Math.max(1.03 + 0.03 * I, coverK(G, c.br, c.br, offD, 0) * 1.004))) { offD = fitShift(G, 1, c.br, c.br, offD, 0)[0]; }
            PR.tween(c.pos, t0, t1, c.offPx(offD, 0), c.offPx(-offD, 0), "easy", false, fps);
        } else if (id === "ken_burns") {
            PR.tween(c.sc, t0, t1, c.bs * 1.04, c.bs * Math.max(1.04 + 0.07 * I, coverK(G, c.br + 1.2 * I, c.br) * 1.004), "easy", false, fps);
            PR.tween(c.rot, t0, t1, c.br, c.br + 1.2 * I, "easy", false, fps);
        } else if (id === "handheld") {
            // nz() genliği <= 1: konum 9.6*U*I piksel, dönüş 0.3*I derece; büyütme ikisini birlikte karşılar
            var hA = 9.6 * c.U * I, hR = 0.3 * I;
            bump(Math.max(1.03 + 0.02 * I, coverK(G, c.br + hR, c.br, hA, hA) * 1.004));
            var step = Math.max(3, Math.ceil((t1 - t0) * fps / 250)) / fps, pp = [], rp = [];
            for (t = t0; t <= t1 + 0.0001; t += step) {
                pp.push([t, c.offPx(nz(t, 0.9, 1.3) * hA, nz(t, 0.8, 4.1) * hA)]);
                rp.push([t, c.br + nz(t, 0.6, 2.2) * hR]);
            }
            PR.setKeys(c.pos, pp, PR.KI.LIN); PR.setKeys(c.rot, rp, PR.KI.LIN);
        } else if (id === "impact") {
            var ts = clamp(s0, c.cs, c.ce - 0.1);
            var m0 = PR.mt(clip, ts), m1 = Math.min(m0 + d, t1);
            b = PR.blurTarget(seq, clip, c, warns);
            // Sarsıntı Motion konumunda: klip kaydıkça kenar açılmasın diye Motion ölçeği de aynı eğriyle kapsama kadar büyür
            // (Transform efekti klip sınırında kırpılır, tek başına yetmez). Sonda kullanıcının ölçeği aynen geri gelir.
            var pts = [], r = rng(9), iA = 38.4 * c.U * I, zD = 1.05 + 0.03 * I, kC = coverK(G, c.br, c.br, iA, iA);
            n = Math.max(4, Math.round((m1 - m0) * fps));
            for (i = 0; i <= n; i++) {
                var u = i / n, a = iA * (1 - u) * (1 - u);
                pts.push([m0 + (m1 - m0) * u, i === n ? c.bp : c.offPx((r() - 0.5) * a * 2, (r() - 0.5) * a * 2)]);
            }
            PR.setKeys(c.pos, pts, 0);
            // "easy" eğrisi sarsıntı zarfından ((1-u)^2) her an daha yavaş söner: kapsama tüm süre boyunca yeterli
            if (b.sc === c.sc) { PR.tween(c.sc, m0, m1, c.bs * Math.max(zD, kC * 1.004), c.bs, "easy", false, fps); }
            else {
                PR.tween(b.sc, m0, m1, b.bs * zD, b.bs, "decel", false, fps);
                if (kC > 1.0001 && !c.sc.isTimeVarying()) { PR.tween(c.sc, m0, m1, c.bs * kC * 1.004, c.bs, "easy", false, fps); }
            }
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
    // Offset efektinin uzayı (klibin kaynak pikseli): w/h = sarmalama boyu, k = bulanıklık ölçeği (kaynak çözünürlüğüne göre)
    PR.whipSpace = function (seq, X, base) {
        var pix = (Math.abs(base[0]) > 2 || Math.abs(base[1]) > 2);
        if (!pix) { return { w: 1, h: 1, k: resU(seq.frameSizeHorizontal, seq.frameSizeVertical) }; }
        var src = PR.srcSize(X);
        // Kaynak boyutu okunamazsa: Offset'in varsayılan merkezi kaynağın ortasıdır (2 x merkez = kaynak boyutu)
        if (!src) { src = (base[0] > 2 && base[1] > 2) ? [base[0] * 2, base[1] * 2] : [seq.frameSizeHorizontal, seq.frameSizeVertical]; }
        return { w: src[0], h: src[1], k: resU(src[0], src[1]) };
    };
    PR.transHalf = function (seq, X, id, P, isOut, cut, fps, warns) {
        var c = PR.ctx(seq, X), h = P.dur / 2;
        var t0 = PR.mt(X, isOut ? cut - h : cut), t1 = PR.mt(X, isOut ? cut : cut + h);
        if (isOut) { t1 -= 1 / fps; }
        var e = isOut ? "accel" : "decel";
        if (PR.WHIP[id]) {
            var v = PR.WHIP[id];
            var off = PR.dblurOK() ? PR.addFx(seq, X, PR.FX_OFFSET) : null, db = off ? PR.addFx(seq, X, PR.FX_DBLUR) : null;
            if (off) {
                var sh = off.properties[0], base = PR.val(sh, t0), ws = PR.whipSpace(seq, X, base);
                var dx = 0.6 * v[0] * ws.w, dy = 0.6 * v[1] * ws.h;
                if (isOut) { PR.tween(sh, t0, t1, base, [base[0] + dx, base[1] + dy], e, false, fps); }
                else { PR.tween(sh, t0, t1, [base[0] - dx, base[1] - dy], base, e, false, fps); }
                if (db) {
                    try { db.properties[0].setValue(v[0] !== 0 ? 90 : 0, true); } catch (e1) { }
                    if (isOut) { PR.tween(db.properties[1], t0, t1, 0, P.blur * ws.k, e, false, fps); }
                    else { PR.tween(db.properties[1], t0, t1, P.blur * ws.k, 0, e, false, fps); }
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
    PR.transInClip = function (seq, X, id, P, t, fps, warns) {
        var c = PR.ctx(seq, X), h = P.dur / 2;
        var m0 = PR.mt(X, Math.max(c.cs, t - h)), m = PR.mt(X, t), m1 = PR.mt(X, Math.min(c.ce - 1 / fps, t + h));
        if (PR.WHIP[id]) {
            var v = PR.WHIP[id], off = PR.dblurOK() ? PR.addFx(seq, X, PR.FX_OFFSET) : null, db = off ? PR.addFx(seq, X, PR.FX_DBLUR) : null;
            if (!off) {
                // Offset eklenemedi: Motion ile kısa kayma + büyütme (kenarlar görünmesin)
                warns.push("PR_WHIP_FALLBACK");
                PR.tween(c.pos, m0, m, c.bp, c.off(v[0] * 0.12, v[1] * 0.12), "accel", false, fps);
                PR.tween(c.pos, m, m1, c.off(v[0] * 0.12, v[1] * 0.12), c.bp, "decel", false, fps);
                PR.tween(c.sc, m0, m, c.bs, c.bs * 1.32, "accel", false, fps);
                PR.tween(c.sc, m, m1, c.bs * 1.32, c.bs, "decel", false, fps);
                return;
            }
            // Tam klip boyu (kaynak piksel) kadar kaydırma: Offset sarmalayıp aynı kareye döner (4K klip / dikey sekans dahil)
            var sh = off.properties[0], base = PR.val(sh, m0), ws = PR.whipSpace(seq, X, base);
            var fx = v[0] * ws.w, fy = v[1] * ws.h;
            PR.tween(sh, m0, m1, base, [base[0] + fx, base[1] + fy], cubic(0.8, 0, 0.2, 1), false, fps);
            if (db) {
                try { db.properties[0].setValue(v[0] !== 0 ? 90 : 0, true); } catch (e1) { }
                PR.tween(db.properties[1], m0, m, 0, P.blur * ws.k, "accel", false, fps);
                PR.tween(db.properties[1], m, m1, P.blur * ws.k, 0, "decel", false, fps);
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
    // ---- Kesme bulma (geçişler + wipe) ----
    // Sıra: (1) seçili klipler: aynı izde (ya da izler arasında) art arda duran her seçili çiftin kesmesi; ikiden çok klip
    // seçiliyse aradaki HER kesmeye uygulanır. (2) imlece en yakın kesme (en çok PR.CUT_TOL sn): tek klip seçiliyse onun izinde,
    // seçim yoksa önce hedeflenen izlerde, sonra tüm izlerde, en son izler arası bitişik kliplerde. (3) tek seçili klibin komşusu
    // olan kenarı (imlece yakın olan). Hiçbiri yoksa hata: geçiş tek klibin içine sessizce uygulanmaz.
    // Ayar katmanları (FLUX geçişleri dahil) kesme sayılmaz; yalnız FLUX geçişi seçiliyse onun ortasındaki kesme kullanılır.
    PR.CUT_TOL = 1.0;   // imleç - kesme uzaklığı (sn)
    PR.CUT_GAP = 0.5;   // iki klip arasında kabul edilen en büyük boşluk (sn)
    PR.fr = function (x, fps) { return Math.round(x * fps) / fps; };
    PR.isAdj = function (it) {
        try { if (typeof it.isAdjustmentLayer === "function" && it.isAdjustmentLayer()) { return true; } } catch (e) { }
        return PR.fx3IsAdj(it);
    };
    PR.trNAME = "FLUX \u00B7 ";
    PR.trMade = {};     // ad yazılamayan sürümler için: bu oturumda eklenen geçiş kliplerinin nodeId'leri
    PR.isTrans = function (it) {
        try { if (PR.trMade[it.nodeId]) { return true; } } catch (e) { }
        try { return PR.isWipe(it) || (String(it.name).indexOf(PR.trNAME) === 0 && PR.isAdj(it)); } catch (e2) { return false; }
    };
    // İki klip -> kesme ya da null. Aynı iz: arka arkaya (küçük boşluk olabilir). Farklı iz: uç uca ya da üst üste binen;
    // üst üste binmede görünen kesme üstteki klibin başı / sonudur.
    PR.cutOf = function (seq, X, Y, fps) {
        var A = X, B = Y, h = 0.5 / fps, ia, ib, t, gap;
        if (B.start.seconds < A.start.seconds) { A = Y; B = X; }
        ia = PR.trackIdx(seq, A); ib = PR.trackIdx(seq, B);
        gap = B.start.seconds - A.end.seconds;
        if (gap > PR.CUT_GAP + h) { return null; }
        if (gap >= -h) { t = (gap <= 1.5 / fps) ? B.start.seconds : (A.end.seconds + B.start.seconds) / 2; }
        else if (ia === ib) { return null; }
        else { t = (ib > ia) ? B.start.seconds : A.end.seconds; }
        t = PR.fr(t, fps);
        if (t - A.start.seconds < h || B.end.seconds - t < h) { return null; }
        return { A: A, B: B, t: t, gap: gap > 1.5 / fps, top: ib > ia ? B : A, ia: ia, ib: ib };
    };
    PR.trClips = function (tr) {
        var r = [], i;
        for (i = 0; i < tr.clips.numItems; i++) { try { if (!PR.isAdj(tr.clips[i]) && !PR.isTrans(tr.clips[i])) { r.push(tr.clips[i]); } } catch (e) { } }
        r.sort(function (a, b) { return a.start.seconds - b.start.seconds; });
        return r;
    };
    PR.chain = function (seq, L, fps) {
        var r = [], i, c;
        for (i = 0; i + 1 < L.length; i++) { c = PR.cutOf(seq, L[i], L[i + 1], fps); if (c) { r.push(c); } }
        return r;
    };
    PR.nearCut = function (L, t, tol) {
        var b = null, bd = 1e9, i, d;
        for (i = 0; i < L.length; i++) { d = Math.abs(L[i].t - t); if (d <= tol + 1e-6 && d < bd - 1e-6) { bd = d; b = L[i]; } }
        return b;
    };
    PR.crossCuts = function (seq, fps) {
        var n = seq.videoTracks.numTracks, T = [], r = [], i, j, a, b, c;
        for (i = 0; i < n; i++) { T.push(PR.trClips(seq.videoTracks[i])); }
        for (i = 0; i < n; i++) { for (j = 0; j < n; j++) {
            if (i === j) { continue; }
            for (a = 0; a < T[i].length; a++) { for (b = 0; b < T[j].length; b++) {
                if (Math.abs(T[i][a].end.seconds - T[j][b].start.seconds) <= 1.5 / fps) { c = PR.cutOf(seq, T[i][a], T[j][b], fps); if (c) { r.push(c); } }
            } }
        } }
        return r;
    };
    PR.cuts = function (seq, clips, fps, warns) {
        var sel = [], own = [], i, k, r = [], c = null, t = PR.ph(seq), nT = seq.videoTracks.numTracks, all = [], tg = [], L;
        for (i = 0; i < clips.length; i++) { if (PR.isTrans(clips[i])) { own.push(clips[i]); } else if (!PR.isAdj(clips[i])) { sel.push(clips[i]); } }
        if (sel.length >= 2) {
            for (k = 0; k < nT; k++) {
                L = [];
                for (i = 0; i < sel.length; i++) { if (PR.trackIdx(seq, sel[i]) === k) { L.push(sel[i]); } }
                L.sort(function (a, b) { return a.start.seconds - b.start.seconds; });
                r = r.concat(PR.chain(seq, L, fps));
            }
            if (!r.length) { sel.sort(function (a, b) { return a.start.seconds - b.start.seconds; }); r = PR.chain(seq, sel, fps); }
            if (!r.length) { throw new Fail("PRT_NOTADJ"); }
        } else {
            for (k = 0; k < nT; k++) {
                L = PR.chain(seq, PR.trClips(seq.videoTracks[k]), fps);
                all = all.concat(L);
                try { if (seq.videoTracks[k].isTargeted()) { tg = tg.concat(L); } } catch (eT) { }
            }
            if (sel.length === 1) {
                var X = sel[0], ti = PR.trackIdx(seq, X), mine = [], edge = [], cr;
                for (i = 0; i < all.length; i++) {
                    if (all[i].ia === ti && all[i].ib === ti) { mine.push(all[i]); }
                    if (all[i].A.nodeId === X.nodeId || all[i].B.nodeId === X.nodeId) { edge.push(all[i]); }
                }
                if (t >= 0) { c = PR.nearCut(mine, t, PR.CUT_TOL); }
                if (!c) {
                    if (!edge.length) { cr = PR.crossCuts(seq, fps); for (i = 0; i < cr.length; i++) { if (cr[i].A.nodeId === X.nodeId || cr[i].B.nodeId === X.nodeId) { edge.push(cr[i]); } } }
                    c = PR.nearCut(edge, t >= 0 ? t : X.end.seconds, 1e8);
                }
            } else {
                var tol = PR.CUT_TOL;
                if (own.length) { t = (own[0].start.seconds + own[0].end.seconds) / 2; tol = Math.max(1.5 / fps, (own[0].end.seconds - own[0].start.seconds) / 2); }
                if (t >= 0) { c = PR.nearCut(own.length ? all : tg, t, tol) || PR.nearCut(all, t, tol) || PR.nearCut(PR.crossCuts(seq, fps), t, tol); }
            }
            if (!c) { throw new Fail("PRT_NOCUT"); }
            r = [c];
        }
        for (i = 0; i < r.length; i++) { if (r[i].gap) { warns.push("PRT_GAP"); } }
        return r;
    };

    // ---- Ayar katmanıyla geçiş (varsayılan; After Effects'teki AE.transFx'in karşılığı) ----
    // Ayar katmanı proje öğesi: 1) projedeki (boyutu / oranı sekansa uyan) ayar katmanı, 2) paketteki assets/flux-adj.prproj (P.adjProj),
    // 3) hata. Premiere betik API'sinde ayar katmanı OLUŞTURAN bir çağrı yok (belgelerde yalnız isAdjustmentLayer okunur).
    PR.ADJ_BIN = "FLUX Ayar Katman\u0131";
    PR.adjScan = function (bin, out, depth) {
        var i, n = 0;
        try { n = bin.children.numItems; } catch (e) { return out; }
        for (i = 0; i < n; i++) {
            var c = bin.children[i], ok = false, api = false;
            if (!c) { continue; }
            try { if (c.type === ProjectItemType.BIN) { if (depth < 20) { PR.adjScan(c, out, depth + 1); } continue; } } catch (e1) { }
            try { if (typeof c.isAdjustmentLayer === "function") { ok = !!c.isAdjustmentLayer(); api = true; } } catch (e2) { api = false; }
            // API yoksa ad; medyası olan dosyalar ("adjustment layer.mp4") sayılmaz
            if (!api) {
                var mp = "";
                try { mp = String(c.getMediaPath() || ""); } catch (e3) { mp = ""; }
                ok = !/[\/\\]/.test(mp) && /adjustment layer|ayar katman/i.test(String(c.name || ""));
            }
            if (ok) { out.push({ pi: c, bin: String(bin.name || ""), flux: String(bin.name || "") === PR.ADJ_BIN || /^FLUX/.test(String(c.name || "")) }); }
        }
        return out;
    };
    // Boyut: FLUX'un ürettiği katmanın adında yazar; yoksa Premiere'in video bilgisi
    PR.ADJ_NM = "FLUX Adjustment Layer ";
    PR.adjSize = function (pi) {
        var m = null;
        try { m = /^FLUX Adjustment Layer (\d+)x(\d+)/.exec(String(pi.name)); } catch (e) { m = null; }
        return m ? [Number(m[1]), Number(m[2])] : PR.srcSize({ projectItem: pi });
    };
    // En uygun öğe: { pi, sz: [w, h] | null, k: bölgeyi sekansa eşitleyen ölçek }. Oranı farklı olan burada alınmaz (PR.adjFit).
    PR.adjBest = function (seq, L) {
        var W = seq.frameSizeHorizontal, H = seq.frameSizeVertical, best = null, bs = -1, i;
        for (i = 0; i < L.length; i++) {
            var sz = PR.adjSize(L[i].pi), s;
            if (!sz) { s = 2; }
            else if (Math.abs(sz[0] - W) < 1.5 && Math.abs(sz[1] - H) < 1.5) { s = 6; }
            else if (Math.abs((sz[0] / sz[1]) / (W / H) - 1) < 0.005) { s = 4; }
            else { continue; }
            if (L[i].flux) { s += 1; }
            if (s > bs) { bs = s; best = { pi: L[i].pi, sz: sz, k: sz ? W / sz[0] : 1 }; if (s >= 6) { best.k = 1; } }
        }
        return best;
    };
    // Oranı tutan yoksa: oranı en yakın ayar katmanı; bölgesi Hareket'te en / boy ayrı ölçeklenerek sekans karesine oturtulur (kx, ky)
    PR.adjFit = function (seq, L) {
        var W = seq.frameSizeHorizontal, H = seq.frameSizeVertical, best = null, bd = 1e9, i;
        for (i = 0; i < L.length; i++) {
            var sz = PR.adjSize(L[i].pi);
            if (!sz) { continue; }
            var d = Math.abs(Math.log((sz[0] / sz[1]) / (W / H)));
            if (d < bd - 1e-9) { bd = d; best = { pi: L[i].pi, sz: sz, k: 1, kx: W / sz[0], ky: H / sz[1] }; }
        }
        return best;
    };
    PR.uuid = function () { return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, function () { return Math.floor(Math.random() * 16).toString(16); }); };
    // Şablondan (P.adjTpl: içinde tek ayar katmanı olan Premiere projesinin XML'i) sekans boyutunda bir proje yazar.
    // Kimlikler yenilenir: aynı kimlikli iki katman Premiere'de tek medya sayılabilir. Dosya yolu ya da null.
    PR.adjWrite = function (P, W, H) {
        try {
            var f = new File(P.adjTpl), x, ids, i, d, o, v = 0;
            if (!P.adjTpl || !f.exists) { return null; }
            f.encoding = "UTF-8"; f.open("r"); x = f.read(); f.close();
            if (x.indexOf("<FrameRect>0,0,1080,1920</FrameRect>") < 0) { return null; }
            x = x.replace("<FrameRect>0,0,1080,1920</FrameRect>", "<FrameRect>0,0," + W + "," + H + "</FrameRect>").split("<Name>Adjustment Layer</Name>").join("<Name>" + PR.ADJ_NM + W + "x" + H + "</Name>");
            ids = x.match(/(ObjectUID="|<ClipID>|<MZ\.Project\.GUID>)[0-9a-f\-]{36}/g) || [];
            for (i = 0; i < ids.length; i++) { x = x.split(ids[i].slice(-36)).join(PR.uuid()); }
            // Dosya Premiere 27 biçiminde: eski sürümler proje sürümü düşük yazılırsa açmayı dener
            try { v = parseInt(app.version, 10) || 0; } catch (eV) { v = 0; }
            if (v && v < 27) { x = x.replace(/(<Project ObjectID="1"[^>]* Version=")\d+"/, function (m0, m1) { return m1 + '1"'; }); }
            d = new Folder(Folder.userData.fsName + "/FLUX"); if (!d.exists) { d.create(); }
            d = new Folder(d.fsName + "/adj"); if (!d.exists) { d.create(); }
            o = new File(d.fsName + "/flux-adj-" + W + "x" + H + ".prproj");
            o.encoding = "UTF-8"; o.lineFeed = "Unix";
            if (!o.open("w")) { return null; }
            var okW = o.write(x); o.close();
            return okW ? o.fsName : null;
        } catch (e) { return null; }
    };
    // Projeyi arayüzsüz içe aktarır; yeni gelen ayar katmanlarını FLUX kutusuna taşır, boş kalan aktarma kutusunu siler
    PR.adjImport = function (path) {
        var root = app.project.rootItem, had = PR.adjScan(root, [], 0), bin = PR.bin(PR.ADJ_BIN), L, i, j, n = 0;
        try { app.project.importFiles([path], true, bin, false); } catch (e1) { }
        L = PR.adjScan(root, [], 0);
        for (i = 0; i < L.length; i++) {
            var old = false;
            for (j = 0; j < had.length; j++) { if (had[j].pi === L[i].pi || (had[j].pi.nodeId !== undefined && had[j].pi.nodeId === L[i].pi.nodeId)) { old = true; } }
            if (old) { continue; }
            n++;
            if (L[i].bin !== PR.ADJ_BIN) { try { L[i].pi.moveBin(bin); } catch (e2) { } }
        }
        var sweep = function (b) {
            for (var k = b.children.numItems - 1; k >= 0; k--) {
                var c = b.children[k];
                try { if (c.type === ProjectItemType.BIN && /^flux-adj/i.test(String(c.name)) && !c.children.numItems) { c.deleteBin(); } } catch (e3) { }
            }
        };
        sweep(root); sweep(bin);
        if (!bin.children.numItems) { try { bin.deleteBin(); } catch (e4) { } }
        return n;
    };
    // Sıra: 1) projede tam boyutta olan, 2) sekans boyutunda üretilip içe aktarılan, 3) projede oranı tutan, 4) paketteki hazır proje,
    // 5) oranı en yakın katman (en / boy ayrı ölçekle oturtulur). Kullanıcının ayar katmanı oluşturması gerekmez.
    PR.adjItem = function (seq, P, warns) {
        var root = app.project.rootItem, W = seq.frameSizeHorizontal, H = seq.frameSizeVertical, all = function () { return PR.adjScan(root, [], 0); };
        var exact = function (b) { return !!(b && b.sz && Math.abs(b.sz[0] - W) < 1.5 && Math.abs(b.sz[1] - H) < 1.5); };
        var b = PR.adjBest(seq, all()), p, f = null;
        if (exact(b)) { return b; }
        p = PR.adjWrite(P, W, H);
        if (p && PR.adjImport(p)) { var g = PR.adjBest(seq, all()); if (g) { return g; } }
        if (b) { return b; }
        b = PR.adjFit(seq, all());
        if (b) { return b; }
        try { f = P.adjProj ? new File(P.adjProj) : null; if (f && !f.exists) { f = null; } } catch (e0) { f = null; }
        if (f && PR.adjImport(f.fsName)) { b = PR.adjBest(seq, all()) || PR.adjFit(seq, all()); if (b) { return b; } }
        throw new Fail(all().length ? "PRT_ADJSIZE" : "PRT_NOADJ", W + " x " + H);
    };

    // Geçişin süresi (yarısı, sn): move -> P.dur / 2; dyn -> AE.transFx ile aynı pay
    PR.trHalfDur = function (id, P) {
        if (id.indexOf("spin360") === 0) { return P.dur * 0.8 + 0.15; }
        if (id.indexOf("blur_slide") === 0) { return P.dur * 0.6 + 0.08; }
        if (id === "blur_shake" || id === "blur_swing") { return P.dur * 0.6 + 0.1; }
        return P.dur / 2;
    };
    // İçerik yönü: whip'ler panel önizlemesi ve eski Premiere yolu gibi (PR.WHIP), kaymalar ok yönünde
    PR.trDir = function (id) {
        if (PR.WHIP[id]) { return PR.WHIP[id]; }
        return id === "blur_slide_left" ? [-1, 0] : (id === "blur_slide_right" ? [1, 0] : null);
    };
    PR.TR_IDS = ["whip_left", "whip_right", "whip_up", "whip_down", "zoom", "spin"].concat(AE.CAM_DYN);
    // Yalnız Dönüştür (Transform): Ofset / Yönlü Bulanıklık Premiere 26-27'de değişti ya da kaldırıldı
    PR.trNeeds = function (id) { return [PR.FX_TRANSFORM]; };
    // Hiçbir şeye dokunmadan önce: QE ve gereken efektler var mı?
    PR.trCheck = function (id) {
        var N = PR.trNeeds(id), i, q = null;
        try { app.enableQE(); q = (typeof qe === "undefined" || !qe) ? null : qe.project.getActiveSequence(); } catch (e) { q = null; }
        if (!q) { throw new Fail("PRT_FX", "QE"); }
        for (i = 0; i < N.length; i++) { if (!PR.fxByName(N[i][0], N[i][2])) { throw new Fail("PRT_FX", N[i][0][0]); } }
    };
    PR.trRemove = function (seq, it) {
        var id = it.nodeId, tr = PR.trackOf(seq, it), i, there = function () { for (i = 0; tr && i < tr.clips.numItems; i++) { if (tr.clips[i].nodeId === id) { return true; } } return false; };
        try { it.remove(false, false); } catch (e) { }
        if (there()) { try { PR.qeItem(seq, it).remove(false, false); } catch (e2) { } }
        return !there();
    };
    // Bu kesmeyi içine alan FLUX geçişleri (yalnız FLUX adlı ayar katmanları)
    PR.trOld = function (seq, t, fps) {
        var r = [], i, k;
        for (i = 0; i < seq.videoTracks.numTracks; i++) {
            var tr = seq.videoTracks[i];
            for (k = 0; k < tr.clips.numItems; k++) {
                var c = tr.clips[k], a = c.start.seconds, b = c.end.seconds;
                if (a < t - 0.5 / fps && b > t + 0.5 / fps && Math.abs((a + b) / 2 - t) <= Math.max(1.5 / fps, (b - a) * 0.3) && PR.isTrans(c)) { r.push(c); }
            }
        }
        return r;
    };
    PR.secs = function (o, fn) { try { var v = o[fn]().seconds; v = Number(v); return isNaN(v) ? null : v; } catch (e) { return null; } };
    // Ayar katmanını [t0, t0 + d) aralığına koyar; proje öğesinin giriş / çıkışı geri yüklenir
    PR.trPut = function (seq, pi, top, t0, d, fps) {
        var in0 = PR.secs(pi, "getInPoint"), out0 = PR.secs(pi, "getOutPoint"), a = in0 === null ? 0 : in0, set = false, L, it = null, i, ids = {}, tr, V;
        try {
            try { if (in0 === null) { pi.setInPoint(0, 4); } pi.setOutPoint(a + d, 4); set = true; } catch (e1) { }
            // Süre ayarlanamadıysa öğe kendi uzunluğuyla düşer: o kadar boş yer aranır ki sonraki klipler ezilmesin
            var o1 = PR.secs(pi, "getOutPoint");
            L = (o1 !== null) ? Math.max(d, o1 - a) : (set ? d : 3600);
            tr = PR.fx3Above(seq, top, t0, L);
            for (i = 0; i < tr.clips.numItems; i++) { ids[tr.clips[i].nodeId] = 1; }
            if (!PR.fx3Put(tr, pi, t0)) { throw new Fail("PRT_PLACE"); }
            for (i = 0; i < tr.clips.numItems; i++) { V = tr.clips[i]; if (!ids[V.nodeId] && Math.abs(V.start.seconds - t0) < 1.5 / fps) { it = V; } }
        } finally {
            try { if (in0 === null) { pi.clearInPoint(); } else { pi.setInPoint(in0, 4); } } catch (e2) { }
            try { if (out0 === null) { pi.clearOutPoint(); } else { pi.setOutPoint(out0, 4); } } catch (e3) { }
        }
        if (!it) { throw new Fail("PRT_PLACE"); }
        if (Math.abs(it.end.seconds - (t0 + d)) > 0.5 / fps) { PR.setDur(it, it.start.seconds, t0 + d - it.start.seconds); }
        return it;
    };
    PR.trMust = function (seq, it, spec) {
        var c = PR.addFx(seq, it, spec);
        if (!c) { throw new Fail("PRT_FX", spec[0][0]); }
        return c;
    };
    PR.trParam = function (c, names, idx) {
        var p = PR.param(c, names, idx);
        if (!p) { throw new Fail("PRT_FX", names[0]); }
        return p;
    };
    // Keyframe'ler yalnız uygulanan Dönüştür (Transform) efektine yazılır: ayar katmanının kendi Hareket'i
    // alttaki görüntüyü değil katmanın bölgesini oynatır. Konum birimi (0..1 ya da piksel) efektin varsayılan merkezinden
    // okunur: merkez x 2 = tam kare boyu. Uçlarda nötr, tepe kesmede.
    // S: { t0, c, t1 (sn, kareye oturmuş), w, h (katman pikseli) }
    PR.trKeys = function (seq, it, id, P, S, fps, warns) {
        var nA = Math.round((S.c - S.t0) * fps), nB = Math.round((S.t1 - S.c) * fps) - 1, n = nA + nB, I = P.power || 2, i;
        var acc = curve("accel", false), dec = curve("decel", false), W = S.w, H = S.h, U = resU(W, H), G = [geoRect(W, H, W / 2, H / 2, W, H, 0, 0)];
        // Oranı farklı katman: efekt katmanın ya da sekansın karesinde çalışabilir; dönüş payı ikisinin en kötüsüne göre
        if (S.sw && Math.abs((S.sw / S.sh) / (W / H) - 1) > 0.005) { G.push(geoRect(S.sw, S.sh, S.sw / 2, S.sh / 2, S.sw, S.sh, 0, 0)); }
        var mt = function (k) { return PR.mt(it, S.t0 + k / fps); };
        // Kesme öncesi 0 -> 1 (hızlanan), sonrası 1 -> 0 (yavaşlayan); x = k / n
        var env = function (x) { var k = x * n; return k <= nA ? acc(k / nA) : 1 - dec((k - nA) / nB); };
        var keys = function (p, f) { var q = [], k; for (k = 0; k <= n; k++) { q.push([mt(k), f(k / n)]); } PR.setKeys(p, q, PR.KI.LIN); };
        var dir = PR.trDir(id), tf, sc, rot;
        tf = PR.trMust(seq, it, PR.FX_TRANSFORM);
        try { PR.param(tf, PR.N_UNI, 2).setValue(true, true); } catch (e0) { }
        sc = PR.trParam(tf, PR.N_SCALE, 3);
        var bs = Number(PR.val(sc, mt(0)));
        if (!(bs > 0)) { bs = 100; }
        var mb = 0;
        try { PR.param(tf, ["Use Composition's Shutter Angle", "Kompozisyonun Deklanşör Açısını Kullan", "Kompozisyon Deklanşör Açısını Kullan"], 9).setValue(false, true); mb++; } catch (e1) { }
        try { PR.param(tf, ["Shutter Angle", "Deklanşör Açısı"], 10).setValue(360, true); mb++; } catch (e2) { }
        if (mb < 2) { warns.push("NO_MBLUR"); }
        if (dir) {
            // Whip / kayma: A yönünde hızlanıp çıkar, kesmede karşı taraftan girip yavaşlar; bulanıklık Dönüştür'ün deklanşöründen.
            // Ölçek kaymayla aynı zarfta büyür: s >= 1 + 2 x kayma, kenar hiçbir anda kadraja girmez
            var slide = id.indexOf("blur_slide") === 0, ps = PR.trParam(tf, PR.N_POS, 1), q0 = PR.val(ps, mt(0)), am = slide ? 0.2 + 0.04 * I : 0.3 + 0.05 * I, pk = [], kk;
            if (!isArr(q0) || !(q0[0] > 0) || !(q0[1] > 0)) { throw new Fail("PRT_FX", "Transform"); }
            var at = function (e) { return [q0[0] + dir[0] * 2 * q0[0] * am * e, q0[1] + dir[1] * 2 * q0[1] * am * e]; };
            for (kk = 0; kk <= n; kk++) {
                // Kesmeden 1 ms önce çıkış tepesi: taraf değişimi iki kare arasına yayılıp ters yönde bulanıklaşmasın
                if (kk === nA) { pk.push([mt(nA) - 0.001, at(1)]); }
                pk.push([mt(kk), at(kk < nA ? env(kk / n) : -env(kk / n))]);
            }
            PR.setKeys(ps, pk, PR.KI.LIN);
            keys(sc, function (x) { return bs * (1 + 2.04 * am * env(x)); });
            return;
        }
        var two = function (angA, angB, z) {
            // Kesmede açı atlaması (A sonda +a, B başta -a): iki yarı ayrı hesaplanır, dönüş yönü sürer
            var K = coverK(G, 90, 0), a, q;
            for (q = 0; q < 90; q++) { if (q <= Math.max(Math.abs(angA), Math.abs(angB))) { K = q ? Math.max(K, coverK(G, q, 0)) : 1; } }
            z = Math.max(z, K + 0.02);
            var pA = rsPlan(G, nA - 1, function (u) { return angA * acc(u); }, function (u) { return 1 + (z - 1) * acc(u); }, 0);
            var pB = rsPlan(G, nB, function (u) { return angB * (1 - dec(u)); }, function (u) { return 1 + (z - 1) * (1 - dec(u)); }, 0);
            a = pA.concat(pB);
            // Tepe tam kesmede: kapsama payı komşu karelerde tasarım ölçeğini aşmış olabilir
            for (q = 0; q < a.length; q++) { a[nA][1] = Math.max(a[nA][1], a[q][1]); }
            keys(rot, function (x) { return br + a[Math.round(x * n)][0]; });
            keys(sc, function (x) { return bs * a[Math.round(x * n)][1]; });
        };
        rot = PR.trParam(tf, PR.N_ROT, 7);
        var br = Number(PR.val(rot, mt(0))) || 0;
        if (id === "zoom" || id === "whip_zoom" || id === "blur_punch") {
            var zp = id === "zoom" ? 2.6 : (id === "whip_zoom" ? 1.8 + 0.4 * I : 1.18 + 0.08 * I);
            keys(sc, function (x) { return bs * (1 + (zp - 1) * env(x)); });
        } else if (id === "spin" || id.indexOf("spin360") === 0) {
            // Kesintisiz 360: köşeler boş kalmasın diye ölçek kesme çevresinde kapsama düzlüğüne (köşegen / kısa kenar) çıkar
            var dr = id === "spin360_ccw" ? -1 : 1, Km = 1, sm = function (u) { u = clamp(u / 0.6, 0, 1); return u * u * (3 - 2 * u); };
            for (i = 0; i <= 90; i++) { Km = Math.max(Km, coverK(G, i, 0)); }
            var pl = rsPlan(G, n, function (x) { var k = x * n; return 360 * dr * (k <= nA ? 0.5 * acc(k / nA) : 0.5 + 0.5 * dec((k - nA) / nB)); },
                function (x) { var k = x * n; return 1 + (Km + 0.01 - 1) * sm(k <= nA ? k / nA : 1 - (k - nA) / nB); }, 0);
            for (i = 0; i <= n; i++) { pl[nA][1] = Math.max(pl[nA][1], pl[i][1]); }
            keys(rot, function (x) { return br + pl[Math.round(x * n)][0]; });
            keys(sc, function (x) { return bs * pl[Math.round(x * n)][1]; });
        } else if (id === "spin_zoom") {
            two(90, -90, 2.6);
        } else if (id === "blur_swing") {
            var as = 8 + 4 * I;
            two(-as, as, coverK(G, as, 0) + 0.04);
        } else if (id === "blur_shake") {
            // Kesmeye doğru artan, sonra sönen titreşim; ölçek aynı zarfla kaymanın gerektirdiği kadar büyür
            var pos = PR.trParam(tf, PR.N_POS, 1), p0 = PR.val(pos, mt(0)), rr = rng(19), amp = 38.4 * U * I;
            if (!isArr(p0) || !(p0[0] > 0) || !(p0[1] > 0)) { throw new Fail("PRT_FX", "Transform"); }
            var zk = Math.max(1.12, coverK(G, 0, 0, amp, amp * 0.7) + 0.01), wave = function (x) { var k = x * n; return Math.sin(Math.PI / 2 * (k <= nA ? k / nA : 1 - (k - nA) / nB)); };
            keys(pos, function (x) {
                var k = Math.round(x * n), e = wave(x), dx = (rr() - 0.5) * 2, dy = (rr() - 0.5) * 1.4;
                if (k === nA) { dx = 1; dy = -0.7; }
                if (k === 0 || k === n) { return [p0[0], p0[1]]; }
                return [p0[0] + dx * amp * e / W * 2 * p0[0], p0[1] + dy * amp * e / H * 2 * p0[1]];
            });
            keys(sc, function (x) { return bs * (1 + (zk - 1) * wave(x)); });
        } else { throw new Fail("UNKNOWN", id); }
    };
    // Yerine yenisi konan geçişin sesi: yalnız FLUX geçiş seslerinin (P.sfxs: [dosya, tepe]) tam o kesmeye hizalı kopyaları silinir
    PR.trOldSfx = function (seq, t, P, fps) {
        var L = P.sfxs || [], i, k, j;
        for (i = 0; i < seq.audioTracks.numTracks; i++) {
            var A = seq.audioTracks[i];
            for (k = A.clips.numItems - 1; k >= 0; k--) {
                var c = A.clips[k], mp = PR.mediaPath(c), hit = false;
                for (j = 0; mp && j < L.length; j++) { if (mp === String(new File(L[j][0]).fsName).replace(/\\/g, "/") && Math.abs(c.start.seconds - Math.max(0, t - L[j][1])) < 1.5 / fps) { hit = true; } }
                if (hit) { try { c.remove(false, false); } catch (e) { } }
            }
        }
    };
    PR.transOne = function (seq, cut, id, P, adj, fps, warns) {
        var fd = 1 / fps, h = Math.max(3, Math.round(PR.trHalfDur(id, P) * fps)), lim = Math.floor(Math.min(cut.t - cut.A.start.seconds, cut.B.end.seconds - cut.t) * fps + 0.01), old, i, it = null, f0;
        if (h > lim) { h = Math.max(3, lim); warns.push("PRT_SHORT"); }
        // Sekansın başında yarı süre sığmıyorsa
        if (cut.t - h * fd < 0) { h = Math.max(2, Math.floor(cut.t * fps + 0.01)); if (cut.t - h * fd < -1e-6) { throw new Fail("PRT_PLACE"); } }
        old = PR.trOld(seq, cut.t, fps);
        for (i = 0; i < old.length; i++) { if (!PR.trRemove(seq, old[i])) { throw new Fail("PRT_LOCKED"); } }
        try {
            it = PR.trPut(seq, adj.pi, cut.top, cut.t - h * fd, 2 * h * fd, fps);
            if (Math.abs(it.start.seconds - (cut.t - h * fd)) > 0.6 * fd || Math.abs(it.end.seconds - (cut.t + h * fd)) > 0.6 * fd) { throw new Fail("PRT_PLACE"); }
            PR.trMade[it.nodeId] = 1;
            try { it.name = PR.trNAME + (P.nm || AE.TRANS_NAMES[id]); } catch (eN) { }
            // Oranı aynı, boyutu farklı ayar katmanı: bölge sabit bir Hareket ölçeğiyle sekans karesine eşitlenir (keyframe yok)
            if (Math.abs(adj.k - 1) > 0.001) { try { PR.param(PR.motion(it), PR.N_SCALE, 1).setValue(100 * adj.k, true); } catch (eM) { throw new Fail("PRT_ADJSIZE", seq.frameSizeHorizontal + " x " + seq.frameSizeVertical); } }
            if (adj.kx) {
                try {
                    var mo = PR.motion(it), sw = PR.param(mo, PR.N_SCALEW, 2), un = PR.param(mo, PR.N_UNI, 3), sh = PR.param(mo, PR.N_SCALE, 1);
                    un.setValue(false, true); sh.setValue(100 * adj.ky, true); sw.setValue(100 * adj.kx, true);
                } catch (eF) { throw new Fail("PRT_ADJSIZE", seq.frameSizeHorizontal + " x " + seq.frameSizeVertical); }
            }
            f0 = PR.keyFail;
            PR.trKeys(seq, it, id, P, { t0: cut.t - h * fd, c: cut.t, t1: cut.t + h * fd, w: adj.sz ? adj.sz[0] : seq.frameSizeHorizontal, h: adj.sz ? adj.sz[1] : seq.frameSizeVertical, sw: seq.frameSizeHorizontal, sh: seq.frameSizeVertical }, fps, warns);
            if (PR.keyFail > f0) { throw new Fail("PRT_KEYS"); }
        } catch (e) {
            if (it && !PR.trRemove(seq, it)) { warns.push("PRT_LEFT"); }
            throw e;
        }
        if (old.length) { PR.trOldSfx(seq, cut.t, P, fps); warns.push("PRT_REPLACED"); }
    };
    PR.transSfx = function (seq, P, t, warns) {
        if (!P.sfx) { return; }
        try { PR.sfx(seq, { file: P.sfx.file, dur: P.sfx.dur }, warns, Math.max(0, t - (P.sfx.pk || 0))); } catch (eS) { warns.push("SFX_SKIP"); }
    };
    // "Kliplere yaz" (P.via "clips", kullanıcının açık seçimi): A klibinin sonuna çıkış, B klibinin başına giriş keyframe'leri
    PR.transClips = function (seq, cut, id, P, fps, warns) {
        var tA = Math.min(cut.A.end.seconds, cut.t), tB = Math.max(cut.B.start.seconds, cut.t);
        if (inArr(AE.CAM_DYN, id)) {
            var Q = { power: P.power || 2, dur: P.dur, spinDur: P.dur * 1.6 + 0.3 };
            Q.mode = "out"; Q.cutT = tA; PR.camDyn(seq, cut.A, id, Q, fps, warns);
            Q.mode = "in"; Q.cutT = tB; PR.camDyn(seq, cut.B, id, Q, fps, warns);
        } else {
            PR.transHalf(seq, cut.A, id, P, true, tA, fps, warns);
            PR.transHalf(seq, cut.B, id, P, false, tB, fps, warns);
        }
    };
    PR.transition = function (seq, clips, id, P, fps, warns) {
        if (!inArr(PR.TR_IDS, id)) { throw new Fail("UNKNOWN", id); }
        var L = PR.cuts(seq, clips, fps, warns), own = P.via === "clips", adj = null, i, n = 0;
        if (!own) { PR.trCheck(id); adj = PR.adjItem(seq, P, warns); }
        for (i = 0; i < L.length; i++) {
            try { if (own) { PR.transClips(seq, L[i], id, P, fps, warns); } else { PR.transOne(seq, L[i], id, P, adj, fps, warns); } }
            catch (e) { if (!n) { throw e; } warns.push("PRT_PARTIAL"); break; }
            PR.transSfx(seq, P, L[i].t, warns);
            n++;
        }
        return n;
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
                mk.name = "FLUX " + pct + "%";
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

    // ---- Premiere: sinematik yazılar (Motion/Opacity + Gaussian Blur) — v4.9: ortak motor (PR.ownAnim) ----
    PR.cine = function (seq, clip, id, P, fps, warns) { return PR.ownAnim(seq, clip, id, P, fps, warns); };
    // AE influence adları -> Premiere örnekleme eğrileri
    PR.EASE = { easy: "easy", kin: "kin", kinStrong: "kinStrong", decel: "decel", accel: "accel", linear: "linear", glide: "glide", spin: "spin", hold: "linear" };

    // ---- Premiere wipe (v5.18): FLUX'un kendi çizdiği wipe klibi (ayar katmanı mantığı) ----
    // Premiere'in hazır geçişleri kullanılmaz. Kesmenin üstündeki boş ize, kesmeye ortalanmış kısa bir klip konur; kliplere dokunulmaz.
    // 1) PR.wipePrep: kesmeleri bulur, her kesme için A'nın son ve B'nin ilk karesini PNG olarak dışa aktarır (kareler panele gider).
    // 2) Panel (js/prv-wipe.js) klibi çizer: kesmeden önce B'nin karesi açılan bölgede (altta A oynar), kesmeden sonra A'nın karesi
    //    henüz silinmemiş bölgede (altta B oynar). Kesme anında iki yarı aynı görüntüdür, sıçrama olmaz; kliplerde fazla görüntü gerekmez.
    // 3) PR.wipe: klipleri içe aktarıp yerlerine koyar, aynı kesmedeki eski FLUX geçişini kaldırır, sesi ekler.
    // GERÇEK PREMIERE'DE DOĞRULANACAK: QE exportFramePNG(CTI.timecode, yol). Kare gelmezse panel renkli FLUX wipe'ı çizer.
    PR.isWipe = function (it) { return /\/FLUX Klipler\/(?:[^\/]+\/)?FLUX_trans_[^\/]*\.(mov|png)$/i.test(PR.mediaPath(it)); };
    // v6.9.1: Premiere 27'de tek yol hata verebiliyor ("Unknown error exception"). Sırayla denenir, çalışan yol hatırlanır:
    // 0 işletim sisteminin yol yazımı, 1 düz bölü, 2 geçici klasör (yolda Türkçe harf olabilir), 3 uzantısız, 4 Premiere'in PNG dışa aktarımı
    PR.shotWay = -1; PR.shotErr = ""; PR.shotDead = false;
    PR.shotWait = function (L, n) {
        var i, k, f;
        for (k = 0; k < n; k++) {
            for (i = 0; i < L.length; i++) { f = new File(L[i]); if (f.exists && f.length > 0) { return f; } }
            $.sleep(100);
        }
        return null;
    };
    PR.pngPreset = function () {
        if (PR.pngEpr !== undefined) { return PR.pngEpr; }
        var a, L, D, E, i, k, q; PR.pngEpr = null;
        try {
            a = new Folder(String(app.path)); L = [a.fsName, a.parent ? a.parent.fsName : "", a.fsName + "/Contents"];
            for (i = 0; i < L.length && !PR.pngEpr; i++) {
                if (!L[i]) { continue; }
                D = new Folder(L[i] + "/MediaIO/systempresets"); if (!D.exists) { continue; }
                D = D.getFiles();
                for (k = 0; k < D.length && !PR.pngEpr; k++) {
                    if (!/_(504E4720|706E6720)$/i.test(String(D[k].name))) { continue; }
                    E = D[k].getFiles("*.epr");
                    for (q = 0; q < E.length; q++) { if (!PR.pngEpr || !/alpha|alfa/i.test(String(E[q].name))) { PR.pngEpr = E[q]; } }
                }
            }
        } catch (e) { }
        return PR.pngEpr;
    };
    // Tek karelik giriş / çıkış aralığı dışa aktarılır, kullanıcının aralığı geri konur
    PR.shotExp = function (seq, t, path) {
        var epr = PR.pngPreset(), a = null, b = null, base = path.replace(/\.png$/i, ""), dir = new File(path).parent, fd = 1 / PR.fps(seq), k, L, i;
        if (!epr || typeof seq.exportAsMediaDirect !== "function") { throw new Error("PNG preset"); }
        try { a = Number(seq.getInPointAsTime().seconds); b = Number(seq.getOutPointAsTime().seconds); } catch (e) { a = null; }
        try {
            t = Math.floor(t / fd + 0.01) * fd; seq.setInPoint(t); seq.setOutPoint(t + fd);
            seq.exportAsMediaDirect(new File(path).fsName, epr.fsName, 1);
        } finally { if (a !== null && !isNaN(a) && b > a) { try { seq.setInPoint(a); seq.setOutPoint(b); } catch (e2) { } } }
        for (k = 0; k < 20; k++) { // PNG dizisi dosya adına sayı ekler
            L = dir.getFiles(decodeURI(new File(base).name) + "*.png");
            for (i = 0; i < L.length; i++) { if (L[i].length > 0) { return L[i]; } }
            $.sleep(100);
        }
        return null;
    };
    PR.shotTry = function (w, seq, qs, t, path) {
        var p = path, f, g;
        if (w === 4) { return PR.shotExp(seq, t, path); }
        if (w === 0) { p = String(new File(path).fsName); }
        if (w === 1) { p = path.replace(/\\/g, "/"); }
        if (w === 2) { p = String(new File(Folder.temp.fsName + "/flux_kare_" + new Date().getTime() + ".png").fsName); }
        if (w === 3) { p = String(new File(path.replace(/\.png$/i, "")).fsName); }
        qs.exportFramePNG(qs.CTI.timecode, p);
        f = PR.shotWait([p, p + ".png"], PR.shotWay === w || w === 0 ? 20 : 8);
        if (f && w === 2) { g = new File(path); if (f.copy(g.fsName)) { try { f.remove(); } catch (e) { } return g; } }
        return f;
    };
    PR.shot = function (seq, qs, t, path) {
        var tm = new Time(), L = PR.shotWay >= 0 ? [PR.shotWay] : [0, 1, 2, 3, 4], i, f, er = [];
        if (PR.shotDead) { return ""; }
        tm.seconds = t; seq.setPlayerPosition(tm.ticks);
        for (i = 0; i < L.length; i++) {
            f = null;
            try { f = PR.shotTry(L[i], seq, qs, t, path); er.push(L[i] + ":" + (f ? "ok" : "dosya yok")); } catch (e) { er.push(L[i] + ":" + String(e).replace(/^Error: /, "")); }
            if (f) { PR.shotWay = L[i]; PR.shotErr = er.join(" / "); return String(f.fsName).replace(/\\/g, "/"); }
        }
        PR.shotErr = er.join(" / "); if (PR.shotWay < 0) { PR.shotDead = true; } PR.shotWay = -1;
        return "";
    };
    // Klibin gireceği izin üstündekiler (yazı, logo) kareye girmesin: geçici kapatılır, sonra geri açılır
    PR.muteFrom = function (seq, k) {
        var r = [], i, tr;
        for (i = Math.max(0, k); i < seq.videoTracks.numTracks; i++) { tr = seq.videoTracks[i]; try { if (!tr.isMuted()) { tr.setMute(1); r.push(tr); } } catch (e) { } }
        return r;
    };
    PR.trSpan = function (cut, half, fps, warns) {
        var fd = 1 / fps, h = Math.max(3, Math.round(half * fps)), lim = Math.floor(Math.min(cut.t - cut.A.start.seconds, cut.B.end.seconds - cut.t) * fps + 0.01);
        if (h > lim) { h = Math.max(2, lim); warns.push("PRT_SHORT"); }
        if (cut.t - h * fd < 0) { h = Math.floor(cut.t * fps + 0.01); if (h < 2) { throw new Fail("PRT_PLACE"); } }
        return h;
    };
    PR.wipePrep = function (seq, clips, P, fps, warns) {
        var L = PR.cuts(seq, clips, fps, warns), dir = PR.clipDir(), ph = PR.ph(seq), qs = null, out = [], i, k, mt = null, c, h, A = "", B = "", old, top, pa, pb, stamp = String(new Date().getTime()), err = "";
        PR.shotDead = false; if (P.shots !== false) { try { app.enableQE(); qs = qe.project.getActiveSequence(); } catch (e) { qs = null; err = String(e); } }
        for (i = 0; i < L.length; i++) {
            c = L[i]; h = PR.trSpan(c, P.dur / 2, fps, warns); A = ""; B = "";
            pa = c.gap ? PR.fr(c.A.end.seconds, fps) : c.t; pb = c.gap ? PR.fr(c.B.start.seconds, fps) : c.t;
            if (qs) {
                top = PR.trackIdx(seq, c.top) + 1;
                old = PR.trOld(seq, c.t, fps);
                for (k = 0; k < old.length; k++) { top = Math.min(top, Math.max(PR.trackIdx(seq, c.top) + 1, PR.trackIdx(seq, old[k]))); }
                while (!old.length && top < seq.videoTracks.numTracks && !PR.trackFree(seq.videoTracks[top], c.t - h / fps, 2 * h / fps)) { top++; }
                try {
                    mt = PR.muteFrom(seq, top);
                    A = PR.shot(seq, qs, pa - 0.9 / fps, dir.fsName + "/flux_kare_" + stamp + "_" + i + "a.png");
                    if (A) { B = PR.shot(seq, qs, pb + 0.1 / fps, dir.fsName + "/flux_kare_" + stamp + "_" + i + "b.png"); }
                } catch (eS) { err = String(eS); B = ""; }
                finally {
                    for (k = 0; mt && k < mt.length; k++) { try { mt[k].setMute(0); } catch (eU) { } }
                    mt = null;
                    if (ph >= 0) { try { var t0 = new Time(); t0.seconds = ph; seq.setPlayerPosition(t0.ticks); } catch (eP) { } }
                }
                if (!A || !B) { qs = null; if (!err) { err = PR.shotErr; } }
            }
            out.push('{"t":' + c.t + ',"h":' + h + ',"top":' + jstr(String(c.top.nodeId)) + ',"ga":' + (pa - c.t) + ',"gb":' + (pb - c.t) + ',"a":' + jstr(A) + ',"b":' + jstr(B) + '}');
        }
        return '{"w":' + Number(seq.frameSizeHorizontal) + ',"h":' + Number(seq.frameSizeVertical) + ',"fps":' + fps + ',"dir":' + jstr(String(dir.fsName).replace(/\\/g, "/")) + ',"err":' + jstr(err) + ',"warns":' + jstr(warns.join(",")) + ',"cuts":[' + out.join(",") + ']}';
    };
    PR.byNode = function (seq, id) {
        var i, k, V;
        for (i = 0; i < seq.videoTracks.numTracks; i++) { V = seq.videoTracks[i]; for (k = 0; k < V.clips.numItems; k++) { if (String(V.clips[k].nodeId) === id) { return V.clips[k]; } } }
        return null;
    };
    PR.wipeOne = function (seq, w, id, P, fps, warns) {
        var f = new File(w.path), top = PR.byNode(seq, w.top), pi, old, i, it = null, fd = 1 / fps, d = 2 * w.h * fd, t0 = w.t - w.h * fd;
        if (!f.exists) { throw new Fail("CLIP_MISSING", w.path); }
        if (!top) { throw new Fail("PRT_NOCUT"); }
        pi = PR.importClip(f, false, fps);
        if (!pi) { throw new Fail("CLIP_IMPORT"); }
        old = PR.trOld(seq, w.t, fps);
        for (i = 0; i < old.length; i++) { if (!PR.trRemove(seq, old[i])) { throw new Fail("PRT_LOCKED"); } }
        try { it = PR.trPut(seq, pi, top, t0, d, fps); } catch (e) { throw (e instanceof Fail && e.code === "FX3_NOTRACK") ? e : new Fail("PR_WIPE_FAIL"); }
        if (Math.abs(it.start.seconds - t0) > 0.6 * fd || Math.abs(it.end.seconds - (t0 + d)) > 0.6 * fd) { PR.trRemove(seq, it); throw new Fail("PR_WIPE_FAIL"); }
        PR.trMade[it.nodeId] = 1;
        try { it.name = PR.trNAME + (P.nm || id); } catch (eN) { }
        if (old.length) { PR.trOldSfx(seq, w.t, P, fps); warns.push("PRT_REPLACED"); }
        PR.transSfx(seq, P, w.t, warns);
    };
    PR.wipe = function (seq, id, P, fps, warns) {
        var L = P.wclips || [], i, n = 0;
        if (!L.length) { throw new Fail("PR_WIPE_FAIL"); }
        for (i = 0; i < L.length; i++) {
            try { PR.wipeOne(seq, L[i], id, P, fps, warns); n++; } catch (e) { if (!n) { throw e; } warns.push("PRT_PARTIAL"); break; }
        }
        return n;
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
            var bin = PR.bin("FLUX SFX");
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
    PR.el = function (seq, P, warns) {
        var f = new File(P.file);
        if (!f.exists) { throw new Fail("EL_MISSING", P.file); }
        var path = String(f.fsName).replace(/\\/g, "/"), pi = PR.findPI(app.project.rootItem, path);
        if (!pi) {
            var bin = PR.bin("FLUX Elementler");
            app.project.importFiles([f.fsName], true, bin, false);
            pi = PR.findPI(app.project.rootItem, path);
        }
        if (!pi) { throw new Fail("EL_IMPORT"); }
        var t = PR.ph(seq), d = P.dur || 1, tr = null, i, k, n = seq.videoTracks.numTracks;
        if (t < 0) { t = 0; }
        for (i = (n > 1 ? 1 : 0); i < n && !tr; i++) {
            var V = seq.videoTracks[i], free = true;
            try { if (V.isLocked && V.isLocked()) { continue; } } catch (eL) { }
            for (k = 0; k < V.clips.numItems; k++) {
                var c = V.clips[k];
                if (c.start.seconds < t + d && c.end.seconds > t) { free = false; break; }
            }
            if (free) { tr = V; }
        }
        if (!tr) { tr = seq.videoTracks[n - 1]; warns.push("EL_OVERWRITE"); }
        var ok = false;
        try { tr.overwriteClip(pi, t); ok = true; } catch (e1) { }
        if (!ok) { try { var tm = new Time(); tm.seconds = t; tr.overwriteClip(pi, tm.ticks); ok = true; } catch (e2) { } }
        if (!ok) { throw new Fail("EL_IMPORT"); }
        return 1;
    };
    // ---- v4.8: Premiere "Konum" — 3D Konum öğelerinin sade 2D sürümü ----
    // Panel öğeyi sekans boyutunda şeffaf PNG olarak çizer; öğenin işaret ettiği nokta (pin ucu,
    // çizgi dibi) karenin tam ortasındadır. Böylece Motion > Konum = işaret edilen yer, Motion > Ölçek
    // de o noktanın çevresinde büyütür. Burada PNG içe aktarılır, oynatma imlecinde seçili klibin
    // üstündeki ilk boş video izine konur; giriş animasyonu Dönüştür (Transform) efektiyle yapılır,
    // Motion anahtarsız kalır (kullanıcı Effect Controls'tan serbestçe taşır / ölçekler).
    // Seçimde daha önce eklenmiş bir FLUX Konum klibi varsa yeni klip eklenmez: klibin görseli
    // yenisiyle değiştirilir (metin düzeltme; konum, ölçek ve animasyon korunur).
    PR.LOC_BIN = "FLUX Konum";
    PR.locDir = function () {
        var base = null, d;
        try { if (app.project.path) { base = new File(app.project.path).parent; } } catch (e) { base = null; }
        if (!base || !base.exists) { base = Folder.myDocuments; }
        d = new Folder(base.fsName + "/FLUX Konum");
        if (!d.exists) { d.create(); }
        if (!d.exists) { d = new Folder(Folder.temp.fsName + "/FLUX Konum"); d.create(); }
        return d;
    };
    PR.info = function () {
        var seq = app.project.activeSequence;
        if (!seq) { throw new Fail("NO_SEQ"); }
        var d = PR.locDir(), cd = null, ph = PR.ph(seq);
        try { cd = PR.clipDir(); } catch (eD) { cd = d; }
        return '{"w":' + Number(seq.frameSizeHorizontal) + ',"h":' + Number(seq.frameSizeVertical) + ',"fps":' + PR.fps(seq) +
            ',"dir":' + jstr(String(d.fsName).replace(/\\/g, "/")) + ',"cdir":' + jstr(String(cd.fsName).replace(/\\/g, "/")) + ',"ph":' + (ph >= 0 ? ph : 0) + ',"sel":' + PR.fx3Span(seq) +
            ',"fsel":' + PR.fluxSel(seq) + '}';
    };
    // v5.5 prcust: seçili FLUX hazır klipleri — medya yolu + yanındaki ayar dosyası (<taban>.json: tür, kimlik, Özelleştir değerleri)
    PR.fluxSel = function (seq) {
        var out = [], sel = [], i, p, m, f, txt;
        try { sel = seq.getSelection() || []; } catch (e) { sel = []; }
        for (i = 0; i < sel.length; i++) {
            try {
                if (!sel[i] || sel[i].mediaType !== "Video" || !PR.isFluxClip(sel[i])) { continue; }
                p = PR.mediaPath(sel[i]); txt = "";
                m = p.replace(/\.mov$/i, ".json");
                if (m === p) { m = p.replace(/\/([^\/]+)\/[^\/]+_\d{5}\.png$/i, "/$1.json"); }
                f = new File(m);
                if (m !== p && f.exists) { f.encoding = "UTF-8"; if (f.open("r")) { txt = f.read(); f.close(); } }
                out.push('{"path":' + jstr(p) + ',"meta":' + jstr(txt) + ',"name":' + jstr(sel[i].name) + '}');
            } catch (e2) { }
        }
        return "[" + out.join(",") + "]";
    };
    PR.mediaPath = function (it) {
        try { return String(it.projectItem.getMediaPath()).replace(/\\/g, "/"); } catch (e) { return ""; }
    };
    PR.isLocClip = function (it) { return /\/FLUX Konum\/FLUX_[^\/]*\.png$/i.test(PR.mediaPath(it)); };
    PR.trackIdx = function (seq, clip) {
        for (var t = 0; t < seq.videoTracks.numTracks; t++) {
            var tr = seq.videoTracks[t];
            for (var c = 0; c < tr.clips.numItems; c++) { if (tr.clips[c].nodeId === clip.nodeId) { return t; } }
        }
        return -1;
    };
    PR.trackFree = function (V, t, d) {
        try { if (V.isLocked && V.isLocked()) { return false; } } catch (eL) { }
        for (var k = 0; k < V.clips.numItems; k++) {
            var c = V.clips[k];
            if (c.start.seconds < t + d && c.end.seconds > t) { return false; }
        }
        return true;
    };
    // Seçili klibin (yoksa imleçteki en alttaki klibin) üstündeki ilk boş video izi; yoksa QE ile iz eklemeyi dener
    PR.locTrack = function (seq, clips, t, d, warns) {
        var base = -1, i, k, n = seq.videoTracks.numTracks;
        for (i = 0; i < clips.length && base < 0; i++) { base = PR.trackIdx(seq, clips[i]); }
        if (base < 0) {
            for (i = 0; i < n && base < 0; i++) {
                var V0 = seq.videoTracks[i];
                for (k = 0; k < V0.clips.numItems; k++) { var c0 = V0.clips[k]; if (c0.start.seconds <= t && c0.end.seconds > t) { base = i; break; } }
            }
        }
        for (i = base + 1; i < n; i++) { if (PR.trackFree(seq.videoTracks[i], t, d)) { return seq.videoTracks[i]; } }
        try {
            app.enableQE();
            var qs = qe.project.getActiveSequence();
            qs.addTracks(1, n, 0);
            if (seq.videoTracks.numTracks > n) { return seq.videoTracks[seq.videoTracks.numTracks - 1]; }
        } catch (eQ) { }
        warns.push("EL_OVERWRITE");
        return seq.videoTracks[n - 1];
    };
    PR.locAnim = function (seq, it, P, fps, warns) {
        var a = it.start.seconds, e = it.end.seconds, L = e - a, D = Math.min(P.inDur || 0.6, L / 3), O = Math.min(0.35, L / 5);
        var mt = function (s) { return PR.mt(it, s); }, anim = P.anim || "pop";
        if (anim === "none" || !(L > 0)) { return; }
        var tf = PR.addFx(seq, it, PR.FX_TRANSFORM), op;
        if (!tf) {
            // Dönüştür eklenemedi (QE kapalı): yalnız Opaklık ile yumuşak giriş / çıkış
            warns.push("LOC_NOFX");
            op = PR.param(PR.comp(it, "AE.ADBE Opacity"), PR.N_OP, 0);
            if (op) {
                PR.tween(op, mt(a), mt(a + D), 0, 100, "decel", false, fps);
                if (P.out) { PR.tween(op, mt(e - O - 1 / fps), mt(e - 1 / fps), 100, 0, "accel", false, fps); }
            }
            return;
        }
        var sc = PR.param(tf, ["Scale", "Scale Height", "Ölçek", "Ölçek Yüksekliği"], 3);
        op = PR.param(tf, PR.N_OP, 8);
        if (anim === "pop" && sc) {
            PR.tween(sc, mt(a), mt(a + D * 0.6), 0, 112, "decel", false, fps);
            PR.tween(sc, mt(a + D * 0.6), mt(a + D), 112, 100, "easy", false, fps);
        } else if (anim === "rise") {
            var pos = PR.param(tf, PR.N_POS, 1), v = pos ? PR.val(pos, mt(a)) : null;
            if (v && isArr(v)) {
                var pix = Math.abs(v[0]) > 2 || Math.abs(v[1]) > 2, dy = 0.05 * (pix ? seq.frameSizeVertical : 1);
                PR.tween(pos, mt(a), mt(a + D), [v[0], v[1] + dy], [v[0], v[1]], "decel", false, fps);
            }
        }
        if (op) {
            PR.tween(op, mt(a), mt(a + D * (anim === "pop" ? 0.4 : 1)), 0, 100, "decel", false, fps);
            if (P.out) { PR.tween(op, mt(e - O - 1 / fps), mt(e - 1 / fps), 100, 0, "accel", false, fps); }
        }
    };
    PR.loc = function (seq, P, warns) {
        var f = new File(P.png), i;
        if (!f.exists) { throw new Fail("LOC_PNG", P.png); }
        var sel = [], clips = [];
        try { sel = seq.getSelection() || []; } catch (eS) { sel = []; }
        for (i = 0; i < sel.length; i++) {
            try { if (sel[i] && sel[i].mediaType === "Video" && sel[i].start && sel[i].end) { clips.push(sel[i]); } } catch (eV) { }
        }
        // Güncelleme: seçili FLUX Konum kliplerinin görselini değiştir
        if (P.replace !== false) {
            var up = 0;
            for (i = 0; i < clips.length; i++) {
                if (!PR.isLocClip(clips[i])) { continue; }
                try { if (clips[i].projectItem.changeMediaPath(f.fsName, true) !== false) { up++; } } catch (eC) { }
            }
            if (up) { warns.push("LOC_UPDATED"); return up; }
        }
        var path = String(f.fsName).replace(/\\/g, "/"), pi = PR.findPI(app.project.rootItem, path);
        if (!pi) {
            app.project.importFiles([f.fsName], true, PR.bin(PR.LOC_BIN), false);
            pi = PR.findPI(app.project.rootItem, path);
        }
        if (!pi) { throw new Fail("LOC_IMPORT"); }
        var fps = PR.fps(seq), d = Math.max(0.5, Number(P.dur) || 5), t = PR.ph(seq);
        if (t < 0) { t = 0; }
        // Durağan görselin zaman çizelgesindeki süresi (giriş / çıkış noktası)
        try { pi.setInPoint(0, 4); } catch (eI) { }
        try { pi.setOutPoint(d, 4); } catch (eO) { try { var to = new Time(); to.seconds = d; pi.setOutPoint(to.ticks, 4); } catch (eO2) { } }
        var tr = PR.locTrack(seq, clips, t, d, warns), ok = false;
        try { tr.overwriteClip(pi, t); ok = true; } catch (e1) { }
        if (!ok) { try { var tm = new Time(); tm.seconds = t; tr.overwriteClip(pi, tm.ticks); ok = true; } catch (e2) { } }
        if (!ok) { throw new Fail("LOC_IMPORT"); }
        var it = null;
        for (i = 0; i < tr.clips.numItems; i++) {
            var c = tr.clips[i];
            try { if (Math.abs(c.start.seconds - t) < 1 / fps && PR.mediaPath(c) === path) { it = c; break; } } catch (eF) { }
        }
        if (!it) { warns.push("LOC_NOANIM"); return 1; }
        try { PR.locAnim(seq, it, P, fps, warns); } catch (eA) { warns.push("LOC_NOANIM"); }
        return 1;
    };
    // ---- v4.9: Premiere "Hazır Klip" — panelin kare kare çizdiği şeffaf MOV (PNG kodek) ya da PNG dizisi ----
    // Panel (js/prclip.js) yazıyı / şekli / sayacı / callout'u <canvas>'ta çizip "FLUX Klipler" klasörüne yazar;
    // burada dosya "FLUX Klipler" kutusuna içe aktarılır ve oynatma imlecinde, oradaki içeriğin üstündeki
    // ilk boş video izine konur (yoksa QE ile iz eklenir). Seçili klip önceki bir FLUX klibiyse yenisi eklenmez:
    // klibin medyası değiştirilir (Motion / efektler korunur) — kullanıcı metni böyle düzenler.
    PR.CLIP_BIN = "FLUX Klipler";
    PR.clipDir = function () {
        var base = null, d;
        try { if (app.project.path) { base = new File(app.project.path).parent; } } catch (e) { base = null; }
        if (!base || !base.exists) { base = Folder.myDocuments; }
        d = new Folder(base.fsName + "/" + PR.CLIP_BIN);
        if (!d.exists) { d.create(); }
        if (!d.exists) { d = new Folder(Folder.temp.fsName + "/" + PR.CLIP_BIN); d.create(); }
        return d;
    };
    // FLUX klibi: medya "FLUX Klipler" klasöründe (PNG dizisinde bir alt klasörde) ve adı FLUX_ ile başlar
    PR.isFluxClip = function (it) { return /\/FLUX Klipler\/(?:[^\/]+\/)?FLUX_[^\/]*\.(mov|png)$/i.test(PR.mediaPath(it)); };
    PR.setDur = function (it, t0, d) {
        try { var te = new Time(); te.seconds = t0 + d; it.end = te; } catch (e) { }
    };
    // Proje öğesinin etkin sekansta kaç kez kullanıldığı (paylaşılan öğe değişirse hepsi değişir)
    PR.uses = function (seq, pi) {
        var n = 0, t, c, id = "";
        try { id = pi.nodeId; } catch (e) { id = ""; }
        for (t = 0; t < seq.videoTracks.numTracks; t++) {
            var V = seq.videoTracks[t];
            for (c = 0; c < V.clips.numItems; c++) {
                try { var q = V.clips[c].projectItem; if (q && (q === pi || (id && q.nodeId === id))) { n++; } } catch (e2) { }
            }
        }
        return n;
    };
    // t..t+d aralığında içerik olan en üst izin üstündeki ilk boş iz; yoksa QE ile yeni iz, o da olmazsa en üst iz (uyarı)
    PR.clipTrack = function (seq, clips, t, d, warns) {
        var top = -1, i, k, n = seq.videoTracks.numTracks;
        for (i = 0; i < clips.length; i++) { top = Math.max(top, PR.trackIdx(seq, clips[i])); }
        for (i = 0; i < n; i++) {
            var V0 = seq.videoTracks[i];
            for (k = 0; k < V0.clips.numItems; k++) { var c0 = V0.clips[k]; if (c0.start.seconds < t + d && c0.end.seconds > t) { top = Math.max(top, i); break; } }
        }
        for (i = top + 1; i < n; i++) { if (PR.trackFree(seq.videoTracks[i], t, d)) { return seq.videoTracks[i]; } }
        try {
            app.enableQE();
            var qs = qe.project.getActiveSequence();
            qs.addTracks(1, n, 0);
            if (seq.videoTracks.numTracks > n) { return seq.videoTracks[seq.videoTracks.numTracks - 1]; }
        } catch (eQ) { }
        warns.push("CLIP_NOTRACK");
        return seq.videoTracks[n - 1];
    };
    PR.importClip = function (f, seqImg, fps) {
        var path = String(f.fsName).replace(/\\/g, "/"), pi = PR.findPI(app.project.rootItem, path), bin;
        if (pi) { return pi; }
        bin = PR.bin(PR.CLIP_BIN);
        var before = bin.children.numItems;
        // PNG dizisi: ilk kare + importAsNumberedStills = true
        try { app.project.importFiles([f.fsName], true, bin, !!seqImg); } catch (eI) { }
        pi = PR.findPI(app.project.rootItem, path);
        if (!pi && bin.children.numItems > before) { pi = bin.children[bin.children.numItems - 1]; }
        if (pi && seqImg) { try { pi.setOverrideFrameRate(fps); } catch (eF) { } }
        return pi;
    };
    PR.clip = function (seq, P, warns) {
        var f = new File(P.clip), i;
        if (!f.exists) { throw new Fail("CLIP_MISSING", P.clip); }
        var fps = PR.fps(seq), d = Math.max(1 / fps, Number(P.clipDur || P.dur) || 5), seqImg = !!P.seqImg;
        var sel = [], clips = [];
        try { sel = seq.getSelection() || []; } catch (eS) { sel = []; }
        for (i = 0; i < sel.length; i++) {
            try { if (sel[i] && sel[i].mediaType === "Video" && sel[i].start && sel[i].end) { clips.push(sel[i]); } } catch (eV) { }
        }
        var pi = null, up = 0;
        // Düzenleme: seçili FLUX kliplerinin medyasını yeni dosyayla değiştir
        if (P.replace !== false) {
            for (i = 0; i < clips.length; i++) {
                var X = clips[i];
                // Yalnız aynı türden FLUX klibi (dosya adı FLUX_<tür>_...) yenisiyle değişir
                if (!PR.isFluxClip(X) || PR.mediaPath(X).split("/").pop().indexOf("FLUX_" + P.cat + "_") !== 0) { continue; }
                if (PR.mediaPath(X) === String(f.fsName).replace(/\\/g, "/")) { up++; continue; } // aynı dosya: değişiklik yok
                var xp = null, t0 = X.start.seconds, done = false;
                try { xp = X.projectItem; } catch (eP) { xp = null; }
                // MOV ve öğe yalnız bu klipte kullanılıyorsa: changeMediaPath (Motion ve efektler korunur)
                if (xp && !seqImg && PR.uses(seq, xp) <= 1) {
                    try {
                        var can = true;
                        try { if (xp.canChangeMediaPath) { can = xp.canChangeMediaPath(); } } catch (eCC) { can = true; }
                        if (can && xp.changeMediaPath(f.fsName, true) !== false) { done = true; try { xp.name = f.name; } catch (eN) { } }
                    } catch (eC) { done = false; }
                    if (done) {
                        try { xp.setInPoint(0, 4); xp.setOutPoint(d, 4); } catch (eIO) { }
                        PR.setDur(X, t0, d);
                    }
                }
                // Aksi hâlde (PNG dizisi / paylaşılan öğe): aynı izde aynı yere üzerine yaz
                if (!done) {
                    if (!pi) { pi = PR.importClip(f, seqImg, fps); }
                    var ti = PR.trackIdx(seq, X);
                    if (pi && ti >= 0) {
                        try { pi.setInPoint(0, 4); pi.setOutPoint(d, 4); } catch (eIO2) { }
                        try { seq.videoTracks[ti].overwriteClip(pi, t0); done = true; } catch (eO) { }
                        if (!done) { try { var tO = new Time(); tO.seconds = t0; seq.videoTracks[ti].overwriteClip(pi, tO.ticks); done = true; } catch (eO2) { } }
                        if (done) { warns.push("CLIP_REPLACED"); }
                    }
                }
                if (done) { up++; }
            }
            if (up) { warns.push("CLIP_UPDATED"); return up; }
        }
        if (!pi) { pi = PR.importClip(f, seqImg, fps); }
        if (!pi) { throw new Fail("CLIP_IMPORT"); }
        var t = PR.ph(seq);
        if (t < 0) { t = 0; }
        try { pi.setInPoint(0, 4); } catch (eI1) { }
        try { pi.setOutPoint(d, 4); } catch (eO1) { try { var to = new Time(); to.seconds = d; pi.setOutPoint(to.ticks, 4); } catch (eO3) { } }
        var tr = PR.clipTrack(seq, clips, t, d, warns), ok = false, path = String(f.fsName).replace(/\\/g, "/");
        try { tr.overwriteClip(pi, t); ok = true; } catch (e1) { }
        if (!ok) { try { var tm = new Time(); tm.seconds = t; tr.overwriteClip(pi, tm.ticks); ok = true; } catch (e2) { } }
        if (!ok) { throw new Fail("CLIP_IMPORT"); }
        // Eklenen klibin süresini düzelt (durağan dizi varsayılan süresi vb.)
        for (i = 0; i < tr.clips.numItems; i++) {
            var c = tr.clips[i];
            try {
                if (Math.abs(c.start.seconds - t) < 1 / fps && PR.mediaPath(c) === path) {
                    if (Math.abs((c.end.seconds - c.start.seconds) - d) > 0.5 / fps) { PR.setDur(c, t, d); }
                    break;
                }
            } catch (eF) { }
        }
        return 1;
    };
    // ==================================================================
    // v5.5 prfx3: Premiere'de Arka planlar / Kaplamalar / Stiller (sözleşme: tools/PRCUST-API.md "prfx3")
    //  - bg / overlay + P.clip: panelin çizdiği hazır klip. P.target "adj": seçili ayar katmanının (yoksa seçili klibin)
    //    üstündeki ilk boş ize, onun giriş / çıkışına hizalı; döngülü klip (P.loop) arka arkaya kopyalarla uzatılır.
    //    Aksi hâlde oynatma imlecine, P.fill saniye boyunca. Sonra Karışım modu (P.cx.blend, "auto" -> P.bm).
    //  - overlay + P.how "fx" (ya da klipsiz): Premiere'in kendi efektleriyle seçili klibe (PR.FX3N).
    //  - look: seçili klip(ler)e Premiere efektleri (PR.FX3L).
    //  - el + P.cx: lisanslı video elementi eklendikten sonra Opaklık / Karışım / Hız / Renk tonu.
    // GERÇEK PREMIERE'DE DOĞRULANACAK: efekt adları / parametre dizinleri (PR.FX3, PR.FX3P), Karışım modu sayıları
    // (PR.FX3_BM, menü sırası varsayıldı), QE setSpeed imzası, ProjectItem.isAdjustmentLayer varlığı.
    // ==================================================================
    // Opaklık > Karışım Modu değerleri: Premiere menüsündeki sıra (0 Normal ... 26 Parlaklık)
    PR.FX3_BM = { normal: 0, dissolve: 1, darken: 2, multiply: 3, colorburn: 4, linearburn: 5, darkercolor: 6, lighten: 7, screen: 8, colordodge: 9,
        add: 10, lineardodge: 10, lightercolor: 11, overlay: 12, softlight: 13, hardlight: 14, vividlight: 15, linearlight: 16, pinlight: 17, hardmix: 18,
        difference: 19, exclusion: 20, subtract: 21, divide: 22, hue: 23, saturation: 24, color: 25, luminosity: 26 };
    PR.N_BM = ["Blend Mode", "Karışım Modu", "Harmanlama Modu", "Karıştırma Modu", "Birleştirme Modu"];
    // QE efekt tanımları: [görünen adlar (EN + TR), matchName, desen]
    PR.FX3 = {
        lumetri: [["Lumetri Color", "Lumetri Rengi", "Lumetri Renk"], "AE.ADBE Lumetri", /lumetri/i],
        noise: [["Noise", "Gürültü", "Parazit", "Kumlanma"], "AE.ADBE Noise", /^(noise|gürültü|parazit|kumlanma)$/i],
        tint: [["Tint", "Renk Tonu", "Ton", "Renklendir"], "AE.ADBE Tint", /^(tint|renk tonu|ton|renklendir)$/i],
        bc: [["Brightness & Contrast", "Parlaklık ve Kontrast", "Parlaklık ve Karşıtlık"], "AE.ADBE Brightness & Contrast 2", /^(brightness|parlakl)/i],
        mosaic: [["Mosaic", "Mozaik"], "AE.ADBE Mosaic", /^(mosaic|mozaik)$/i],
        poster: [["Posterize", "Posterleştir", "Posterize Et"], "AE.ADBE Posterize", /^(posterize|posterleştir|posterize et)$/i],
        ptime: [["Posterize Time", "Zamanı Posterleştir", "Posterize Zamanı", "Zaman Posterleştirme"], "AE.ADBE Posterize Time", /^(posterize time|zaman.*poster.*|poster.*zaman.*)$/i],
        turb: [["Turbulent Displace", "Türbülanslı Yer Değiştirme", "Türbülanslı Değiştirme"], "AE.ADBE Turbulent Displace", /turbulent|türbülans/i]
    };
    // Parametre adları (EN + TR) ve belgelenmiş dizin
    PR.FX3P = {
        nAmt: [["Amount of Noise", "Gürültü Miktarı", "Parazit Miktarı"], 0], nCol: [["Noise Type", "Use Color Noise", "Gürültü Türü", "Renkli Gürültü Kullan"], 1],
        nClip: [["Clipping", "Clip Result Values", "Kırpma", "Sonuç Değerlerini Kırp"], 2],
        tBlack: [["Map Black To", "Siyahı Eşle", "Siyahı Şuna Eşle"], 0], tWhite: [["Map White To", "Beyazı Eşle", "Beyazı Şuna Eşle"], 1], tAmt: [["Amount to Tint", "Renk Tonu Miktarı", "Ton Miktarı"], 2],
        bcB: [["Brightness", "Parlaklık"], 0], bcC: [["Contrast", "Kontrast", "Karşıtlık"], 1],
        mH: [["Horizontal Blocks", "Yatay Bloklar"], 0], mV: [["Vertical Blocks", "Dikey Bloklar"], 1], mS: [["Sharp Colors", "Keskin Renkler"], 2],
        pLv: [["Level", "Düzey", "Seviye"], 0], ptF: [["Frame Rate", "Kare Hızı"], 0],
        bBl: [["Blurriness", "Bulanıklık"], 0], bRep: [["Repeat Edge Pixels", "Kenar Piksellerini Tekrarla"], 2],
        tdAmt: [["Amount", "Miktar"], 1], tdSize: [["Size", "Boyut"], 2], tdCx: [["Complexity", "Karmaşıklık"], 4], tfPos: [PR.N_POS, 1]
    };
    // Lumetri (dizinler sürüme göre değişir: yalnız adla aranır)
    PR.LUM = { expo: ["Exposure", "Pozlama"], con: ["Contrast", "Kontrast"], hi: ["Highlights", "Vurgular", "Açık Tonlar"], sat: ["Saturation", "Doygunluk"],
        fade: ["Faded Film", "Soluk Film", "Solmuş Film"], sharp: ["Sharpen", "Keskinleştir", "Keskinleştirme"], vib: ["Vibrance", "Canlılık"],
        vAmt: ["Amount", "Miktar"], vMid: ["Midpoint", "Orta Nokta"], vRound: ["Roundness", "Yuvarlaklık"], vFeath: ["Feather", "Geçiş Yumuşatma", "Yumuşatma", "Tüy"] };
    PR.fx3Num = function (v, d) { var n = Number(v); return (v === null || v === undefined || v === "" || isNaN(n)) ? d : n; };
    PR.fx3Find = function (comp, names, from) {
        var n = 0, i, p;
        try { n = comp.properties.numItems; } catch (e) { return -1; }
        for (i = from || 0; i < n; i++) { p = comp.properties[i]; try { if (p && inArr(names, String(p.displayName))) { return i; } } catch (e2) { } }
        return -1;
    };
    // Değer yaz: sayı / bool / "#RRGGBB" (setColorValue 0-255)
    PR.fx3Val = function (p, v) {
        if (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v)) {
            var n = parseInt(v.substring(1), 16);
            p.setColorValue(255, (n >> 16) & 255, (n >> 8) & 255, n & 255, true);
        } else { p.setValue(v, true); }
    };
    // Ayarı bulunamayan efekt parametresi: test raporu efektin gerçek parametre adlarını yazar
    PR.fxBad = [];
    PR.fxMiss = function (comp, nm, why, warns) {
        var L = [], i; warns.push("FX3_PARAM"); if (PR.fxBad.length > 12) { return; }
        try { for (i = 0; !why && i < comp.properties.numItems && i < 60; i++) { L.push(i + "=" + comp.properties[i].displayName); } } catch (e) { }
        try { PR.fxBad.push((comp ? comp.displayName : "?") + " > " + nm + (why ? " yazılamadı: " + why : " yok, var olan: " + L.join(", "))); } catch (e2) { }
    };
    PR.fx3Set = function (comp, key, v, warns) {
        var d = PR.FX3P[key], p = comp ? PR.param(comp, d[0], d[1]) : null;
        if (!p) { PR.fxMiss(comp, d[0][0], "", warns); return null; }
        try { PR.fx3Val(p, v); } catch (e) { PR.fxMiss(comp, d[0][0], String(e), warns); return null; }
        return p;
    };
    PR.fx3Lum = function (comp, names, v, warns, from) {
        var i = PR.fx3Find(comp, names, from);
        if (i < 0) { PR.fxMiss(comp, names[0], "", warns); return -1; }
        try { PR.fx3Val(comp.properties[i], v); } catch (e) { PR.fxMiss(comp, names[0], String(e), warns); }
        return i;
    };
    // Lumetri vinyeti: Miktar (-5..5), Orta Nokta, Yuvarlaklık, Geçiş Yumuşatma. Orta Nokta çapa: Miktar hemen önünde.
    PR.fx3Vig = function (L, amt, mid, round, feath, warns) {
        var mi = PR.fx3Find(L, PR.LUM.vMid, 0);
        if (mi < 0) { PR.fxMiss(L, "Midpoint", "", warns); return false; }
        var ai = (mi > 0 && inArr(PR.LUM.vAmt, String(L.properties[mi - 1].displayName))) ? mi - 1 : PR.fx3Find(L, PR.LUM.vAmt, Math.max(0, mi - 4));
        try { if (ai >= 0) { PR.fx3Val(L.properties[ai], amt); } else { warns.push("FX3_PARAM"); } } catch (e1) { warns.push("FX3_PARAM"); }
        try { PR.fx3Val(L.properties[mi], mid); } catch (e2) { warns.push("FX3_PARAM"); }
        PR.fx3Lum(L, PR.LUM.vRound, round, warns, mi);
        PR.fx3Lum(L, PR.LUM.vFeath, feath, warns, mi);
        return true;
    };
    PR.fx3Add = function (seq, clip, key, warns) {
        var c = PR.addFx(seq, clip, PR.FX3[key]);
        if (!c) { warns.push("FX3_NOFX"); }
        return c;
    };
    // Medya zamanında, fps adımlı sabit (hold) anahtarlar; çok uzun kliplerde adım büyür (en çok ~900 anahtar)
    PR.fx3Steps = function (clip, fps) {
        var a = clip.start.seconds, e = clip.end.seconds, L = Math.max(0, e - a), st = 1 / Math.max(1, fps), out = [], i;
        while (L / st > 900) { st *= 2; }
        var m0 = PR.mt(clip, a);
        for (i = 0; i * st < L - 1e-6; i++) { out.push([m0 + i * st, i]); }
        return out;
    };
    // Dönüştür (Transform) konumuna rastgele titreme / kayma anahtarları. fn(i, r) -> [dx, dy] piksel
    PR.fx3Shake = function (seq, clip, fps, fn, warns) {
        var tf = PR.addFx(seq, clip, PR.FX_TRANSFORM);
        if (!tf) { warns.push("FX3_NOFX"); return false; }
        var pos = PR.param(tf, PR.FX3P.tfPos[0], PR.FX3P.tfPos[1]), base = null;
        if (!pos) { warns.push("FX3_PARAM"); return false; }
        try { base = PR.val(pos, PR.mt(clip, clip.start.seconds)); } catch (e) { base = null; }
        if (!base || !isArr(base)) { base = [0.5, 0.5]; }
        var pix = PR.isPix(base), W = seq.frameSizeHorizontal, Hh = seq.frameSizeVertical, S = PR.fx3Steps(clip, fps), pts = [], i;
        for (i = 0; i < S.length; i++) {
            var d = fn(S[i][1]);
            pts.push([S[i][0], [base[0] + (pix ? d[0] : d[0] / W), base[1] + (pix ? d[1] : d[1] / Hh)]]);
        }
        PR.setKeys(pos, pts, PR.KI.HOLD);
        return true;
    };
    // ---- Kaplamaların Premiere-native karşılıkları (seçili ayar katmanına / klibe) ----
    PR.FX3N = {};
    PR.FX3N.ov_vignette = function (seq, c, cx, warns) {
        var L = PR.fx3Add(seq, c, "lumetri", warns);
        if (!L) { return false; }
        var amt = clamp(PR.fx3Num(cx.amt, 60), 0, 100), size = clamp(PR.fx3Num(cx.size, 100), 5, 200);
        var rnd = clamp(PR.fx3Num(cx.round, 25), 0, 100), soft = clamp(PR.fx3Num(cx.soft, 55), 0, 150);
        PR.fx3Vig(L, -amt / 100 * 4, clamp(size / 2, 0, 100), clamp((rnd - 25) * 1.34, -100, 100), clamp(soft / 1.5 * 1.36, 0, 100), warns);
        if (cx.col && !/^#0{6}$/i.test(cx.col)) { warns.push("FX3_VIGCOL"); }
        return true;
    };
    PR.FX3N.ov_tint = function (seq, c, cx, warns) {
        var T = PR.fx3Add(seq, c, "tint", warns);
        if (!T) { return false; }
        var yo = clamp(PR.fx3Num(cx.amt, 60), 0, 100), op = clamp(PR.fx3Num(cx.op, 80), 0, 100);
        PR.fx3Set(T, "tBlack", cx.c2 || "#4C7DFF", warns);
        PR.fx3Set(T, "tWhite", cx.c1 || "#FF8A4C", warns);
        PR.fx3Set(T, "tAmt", clamp(yo * 0.6 * op / 100, 0, 100), warns);
        return true;
    };
    PR.FX3N.ov_grain = function (seq, c, cx, warns) {
        var N = PR.fx3Add(seq, c, "noise", warns);
        if (!N) { return false; }
        var yo = clamp(PR.fx3Num(cx.amt, 60), 0, 100), op = clamp(PR.fx3Num(cx.op, 70), 0, 100);
        PR.fx3Set(N, "nAmt", clamp(yo * 0.3 * op / 100, 0, 100), warns);
        PR.fx3Set(N, "nCol", false, warns);
        PR.fx3Set(N, "nClip", true, warns);
        return true;
    };
    // Işık titremesi: Parlaklık ve Kontrast anahtarları (Hız = kare hızı) + isteğe bağlı kapı sallanması (Dönüştür)
    PR.FX3N.ov_flicker = function (seq, c, cx, warns) {
        var B = PR.fx3Add(seq, c, "bc", warns);
        if (!B) { return false; }
        var y = clamp(PR.fx3Num(cx.amt, 60), 0, 100) * clamp(PR.fx3Num(cx.op, 100), 0, 100) / 100, fps = clamp(PR.fx3Num(cx.spd, 12), 1, 60);
        var S = PR.fx3Steps(c, fps), bp = [], cp = [], i, r = rng(17);
        for (i = 0; i < S.length; i++) {
            var b = (r() * 2 - 1) * y * 0.22;
            if (r() < 0.06) { b -= y * 0.35; }
            bp.push([S[i][0], b]); cp.push([S[i][0], (r() * 2 - 1) * y * 0.08]);
        }
        var p1 = PR.param(B, PR.FX3P.bcB[0], PR.FX3P.bcB[1]), p2 = PR.param(B, PR.FX3P.bcC[0], PR.FX3P.bcC[1]);
        if (!p1 || !p2) { warns.push("FX3_PARAM"); return true; }
        PR.setKeys(p1, bp, PR.KI.HOLD);
        PR.setKeys(p2, cp, PR.KI.HOLD);
        var wv = PR.fx3Num(cx.wv, 3) * seq.frameSizeVertical / 1080, r2 = rng(29);
        if (wv > 0) { PR.fx3Shake(seq, c, fps, function () { return [(r2() - 0.5) * wv, (r2() * 2 - 1) * wv]; }, warns); }
        return true;
    };
    // ---- Stiller: Premiere-native efekt tarifleri (AE AE.look ile aynı fikir) ----
    PR.FX3L = {};
    PR.FX3L.film = function (seq, c, cx, K, warns) {
        var T = PR.fx3Add(seq, c, "tint", warns), N = PR.fx3Add(seq, c, "noise", warns), L = PR.fx3Add(seq, c, "lumetri", warns);
        if (T) { PR.fx3Set(T, "tBlack", cx.shadow || "#211408", warns); PR.fx3Set(T, "tWhite", cx.warm || "#FFF0D1", warns); PR.fx3Set(T, "tAmt", clamp(PR.fx3Num(cx.tone, 20 + 15 * K), 0, 100), warns); }
        if (N) { PR.fx3Set(N, "nAmt", clamp(PR.fx3Num(cx.noise, 4 + 2 * K), 0, 100), warns); PR.fx3Set(N, "nCol", false, warns); }
        if (L) {
            PR.fx3Vig(L, -clamp(PR.fx3Num(cx.vig, 40 + 10 * K), 0, 100) / 100 * 3, 42, 0, 70, warns);
            PR.fx3Lum(L, PR.LUM.fade, clamp(PR.fx3Num(cx.fade, 10 + 5 * K), 0, 100), warns, 0);
        }
        return !!(T || N || L);
    };
    PR.FX3L.vhs = function (seq, c, cx, K, warns) {
        var k = seq.frameSizeVertical / 1080, N = PR.fx3Add(seq, c, "noise", warns), G = PR.fx3Add(seq, c, "blur", warns), L = PR.fx3Add(seq, c, "lumetri", warns);
        if (N) { PR.fx3Set(N, "nAmt", clamp(PR.fx3Num(cx.noise, 6 + 4 * K), 0, 100), warns); PR.fx3Set(N, "nCol", true, warns); }
        if (G) { PR.fx3Set(G, "bBl", clamp(PR.fx3Num(cx.blur, 1.2 * K), 0, 100) * k, warns); PR.fx3Set(G, "bRep", true, warns); }
        if (L) { PR.fx3Lum(L, PR.LUM.sat, clamp(PR.fx3Num(cx.sat, 85), 0, 200), warns, 0); }
        var j = clamp(PR.fx3Num(cx.jit, 6 * K), 0, 100) * k, r = rng(7);
        if (j > 0) { PR.fx3Shake(seq, c, 12, function () { return [r() < 0.18 ? (r() * 2 - 1) * j : 0, 0]; }, warns); }
        return !!(N || G || L);
    };
    PR.FX3L.glitch = function (seq, c, cx, K, warns) {
        var k = seq.frameSizeVertical / 1080, ch = clamp(PR.fx3Num(cx.amt, 20 + 10 * K), 0, 100) / 100, sh = clamp(PR.fx3Num(cx.shift, 20 + 15 * K), 0, 400) * k, r = rng(5);
        var ok = PR.fx3Shake(seq, c, 12, function (i) {
            var on = (Math.floor(i / 3) * 7919 + 13) % 100 < ch * 100;
            return on && r() < 0.8 ? [(r() * 2 - 1) * sh, (r() < 0.2 ? (r() * 2 - 1) * sh * 0.2 : 0)] : [0, 0];
        }, warns);
        var N = PR.fx3Add(seq, c, "noise", warns);
        if (N) { PR.fx3Set(N, "nAmt", clamp(PR.fx3Num(cx.noise, 3 + 2 * K), 0, 100), warns); PR.fx3Set(N, "nCol", true, warns); }
        return !!(ok || N);
    };
    PR.FX3L.pixel = function (seq, c, cx, K, warns) {
        var k = seq.frameSizeVertical / 1080, px = Math.max(2, Math.round(clamp(PR.fx3Num(cx.px, [0, 7, 11, 17][Math.round(clamp(K, 1, 3))]), 2, 200) * k));
        var M = PR.fx3Add(seq, c, "mosaic", warns), L = PR.fx3Add(seq, c, "lumetri", warns), P2 = null;
        if (M) { PR.fx3Set(M, "mH", Math.max(1, Math.round(seq.frameSizeHorizontal / px)), warns); PR.fx3Set(M, "mV", Math.max(1, Math.round(seq.frameSizeVertical / px)), warns); PR.fx3Set(M, "mS", true, warns); }
        if (L) { PR.fx3Lum(L, PR.LUM.vib, clamp(PR.fx3Num(cx.vib, 25), -100, 100), warns, 0); }
        if (cx.f12 === true || (cx.f12 === undefined && K >= 3)) { P2 = PR.fx3Add(seq, c, "ptime", warns); if (P2) { PR.fx3Set(P2, "ptF", 12, warns); } }
        return !!(M || L || P2);
    };
    PR.FX3L.hand = function (seq, c, cx, K, warns) {
        var k = seq.frameSizeVertical / 1080, P1 = PR.fx3Add(seq, c, "poster", warns), D = PR.fx3Add(seq, c, "turb", warns), P2 = null;
        var f = clamp(PR.fx3Num(cx.fps, [0, 15, 12, 10][Math.round(clamp(K, 1, 3))]), 0, 60);
        if (P1) { PR.fx3Set(P1, "pLv", Math.round(clamp(PR.fx3Num(cx.lv, 14 - 2 * K), 2, 64)), warns); }
        if (D) { PR.fx3Set(D, "tdAmt", clamp(PR.fx3Num(cx.wob, 2 + 1.2 * K), 0, 100), warns); PR.fx3Set(D, "tdSize", 22 * k, warns); PR.fx3Set(D, "tdCx", 1.5, warns); }
        if (f > 0) { P2 = PR.fx3Add(seq, c, "ptime", warns); if (P2) { PR.fx3Set(P2, "ptF", f, warns); } }
        return !!(P1 || D || P2);
    };
    PR.FX3L.dream = function (seq, c, cx, K, warns) {
        var L = PR.fx3Add(seq, c, "lumetri", warns);
        if (!L) { return false; }
        var gl = clamp(PR.fx3Num(cx.glow, 30 + 10 * K), 0, 100), so = clamp(PR.fx3Num(cx.soft, 30 + 10 * K), 0, 100);
        PR.fx3Lum(L, PR.LUM.expo, gl / 100 * 0.6, warns, 0);
        PR.fx3Lum(L, PR.LUM.con, -gl * 0.35, warns, 0);
        PR.fx3Lum(L, PR.LUM.hi, gl * 0.5, warns, 0);
        PR.fx3Lum(L, PR.LUM.sat, clamp(PR.fx3Num(cx.sat, 110), 0, 200), warns, 0);
        PR.fx3Lum(L, PR.LUM.sharp, -so, warns, 0);
        return true;
    };
    PR.FX3.blur = PR.FX_BLUR;
    // Ayar katmanı mı? (API varsa isAdjustmentLayer, yoksa ad)
    PR.fx3IsAdj = function (it) {
        var pi = null, nm = "";
        try { pi = it.projectItem; } catch (e) { pi = null; }
        try { if (pi && typeof pi.isAdjustmentLayer === "function" && pi.isAdjustmentLayer()) { return true; } } catch (e1) { }
        try { nm = String((pi && pi.name) || it.name || ""); } catch (e2) { nm = ""; }
        return /adjustment layer|ayar katman/i.test(nm);
    };
    // Hedefler: seçimdeki ayar katmanları; yoksa seçili video klipleri
    PR.fx3Sel = function (seq) {
        var sel = [], all = [], adj = [], i;
        try { sel = seq.getSelection() || []; } catch (e) { sel = []; }
        for (i = 0; i < sel.length; i++) {
            var it = sel[i], mt = "";
            try { if (!it || !it.start || !it.end) { continue; } mt = String(it.mediaType || ""); } catch (e1) { continue; }
            if (mt === "Audio") { continue; }
            all.push(it);
            if (PR.fx3IsAdj(it)) { adj.push(it); }
        }
        return { all: all, adj: adj, use: adj.length ? adj : all };
    };
    PR.fx3Span = function (seq) {
        var S = PR.fx3Sel(seq), t0 = 0, t1 = 0, i;
        for (i = 0; i < S.use.length; i++) {
            var a = S.use[i].start.seconds, b = S.use[i].end.seconds;
            if (!i) { t0 = a; t1 = b; } else { t0 = Math.min(t0, a); t1 = Math.max(t1, b); }
        }
        return '{"n":' + S.use.length + ',"adj":' + S.adj.length + ',"t0":' + t0 + ',"t1":' + t1 + '}';
    };
    PR.fx3Put = function (tr, pi, t) {
        var ok = false;
        try { tr.overwriteClip(pi, t); ok = true; } catch (e1) { }
        if (!ok) { try { var tm = new Time(); tm.seconds = t; tr.overwriteClip(pi, tm.ticks); ok = true; } catch (e2) { } }
        return ok;
    };
    PR.fx3At = function (tr, t, path, fps) {
        for (var i = 0; i < tr.clips.numItems; i++) {
            var c = tr.clips[i];
            try { if (Math.abs(c.start.seconds - t) < 0.5 / fps && PR.mediaPath(c) === path) { return c; } } catch (e) { }
        }
        return null;
    };
    // [t0, t0 + total) aralığını doldurur: döngülü klip L saniyelik kopyalarla (sonuncusu kırpılır); değilse tek klip
    PR.fx3Lay = function (seq, pi, tr, t0, total, L, loop, path, fps, warns) {
        var fr = function (x) { return Math.round(x * fps) / fps; }, t = fr(t0), end = fr(t0 + total), n = 0, made = [];
        if (!loop) { end = Math.min(end, fr(t + L)); }
        while (end - t > 0.5 / fps && n < 400) {
            var d = Math.max(1 / fps, fr(Math.min(L, end - t)));
            try { pi.setInPoint(0, 4); } catch (e1) { }
            try { pi.setOutPoint(d, 4); } catch (e2) { try { var to = new Time(); to.seconds = d; pi.setOutPoint(to.ticks, 4); } catch (e3) { } }
            if (!PR.fx3Put(tr, pi, t)) { if (!n) { throw new Fail("CLIP_IMPORT"); } break; }
            var it = PR.fx3At(tr, t, path, fps);
            if (it) {
                if (Math.abs((it.end.seconds - it.start.seconds) - d) > 0.5 / fps) { PR.setDur(it, t, d); }
                made.push(it);
            }
            n++; t = fr(t + d);
        }
        try { pi.setOutPoint(L, 4); } catch (e4) { }
        if (n > 1) { warns.push("FX3_LOOPED"); }
        return made;
    };
    PR.fx3Above = function (seq, T, t0, d) {
        var ti = PR.trackIdx(seq, T), n = seq.videoTracks.numTracks, i;
        for (i = ti + 1; i < n; i++) { if (PR.trackFree(seq.videoTracks[i], t0, d)) { return seq.videoTracks[i]; } }
        try {
            app.enableQE();
            qe.project.getActiveSequence().addTracks(1, n, 0);
            if (seq.videoTracks.numTracks > n) { return seq.videoTracks[seq.videoTracks.numTracks - 1]; }
        } catch (eQ) { }
        throw new Fail("FX3_NOTRACK");
    };
    // Karışım modu: P.cx.blend ("auto" -> P.bm, öğenin varsayılanı); Normal ise dokunulmaz
    PR.fx3Bm = function (P) {
        var cx = P.cx || {}, b = String(cx.blend || P.blend || "auto");
        if (b === "auto") { b = String(P.bm || "normal"); }
        var v = PR.FX3_BM[b.toLowerCase().replace(/[^a-z]/g, "")];
        return (v === undefined || v === 0) ? null : v;
    };
    PR.fx3Tune = function (seq, it, P, warns, el) {
        var cx = P.cx || {}, o = PR.comp(it, "AE.ADBE Opacity", PR.N_OPC), bm = PR.fx3Bm(P);
        if (el && cx.op !== undefined) {
            var op = o ? PR.param(o, PR.N_OP, 0) : null;
            try { op.setValue(clamp(PR.fx3Num(cx.op, 100), 0, 100), true); } catch (e1) { warns.push("FX3_PARAM"); }
        }
        if (bm !== null) {
            var bp = o ? PR.param(o, PR.N_BM, 1) : null;
            try { bp.setValue(bm, true); } catch (e2) { warns.push("FX3_BLEND"); }
        }
        if (!el) { return; }
        var spd = PR.fx3Num(cx.spd, 100);
        if (Math.abs(spd - 100) > 0.5) {
            var q = PR.qeItem(seq, it), ok = false;
            if (q) {
                try { q.setSpeed(spd / 100, "", false, false, false); ok = true; } catch (e3) { }
                if (!ok) { try { q.setSpeed(spd / 100); ok = true; } catch (e4) { } }
            }
            if (!ok) { warns.push("FX3_SPEED"); }
        }
        var tn = PR.fx3Num(cx.tint, 0);
        if (tn > 0) {
            var T = PR.fx3Add(seq, it, "tint", warns);
            if (T) { PR.fx3Set(T, "tBlack", "#000000", warns); PR.fx3Set(T, "tWhite", cx.tintCol || "#FFFFFF", warns); PR.fx3Set(T, "tAmt", clamp(tn, 0, 100), warns); }
        }
    };
    PR.fx3 = function (seq, P, warns) {
        var fps = PR.fps(seq), cx = P.cx || {}, i, j, n = 0;
        // Lisanslı video element: önce mevcut yol, sonra yeni klibe ayarlar
        if (P.cat === "el") {
            n = PR.el(seq, P, warns);
            var fp = String(new File(P.file).fsName).replace(/\\/g, "/"), t = Math.max(0, PR.ph(seq));
            for (i = 0; i < seq.videoTracks.numTracks; i++) {
                var it0 = PR.fx3At(seq.videoTracks[i], t, fp, fps);
                if (it0) { PR.fx3Tune(seq, it0, P, warns, true); }
            }
            return n;
        }
        if (P.cat === "look") {
            var key = String(P.id).replace(/^look_/, "");
            if (!PR.FX3L[key]) { throw new Fail("PR_NA", P.id); }
            var SL = PR.fx3Sel(seq), Kp = PR.fx3Num(P.power, 2), K = cx.amt !== undefined ? clamp(PR.fx3Num(cx.amt, 60) / 30, 0.2, 3.4) : Kp;
            if (!SL.use.length) { throw new Fail("NO_CLIP"); }
            if (P.target === "adj" && !SL.adj.length) { warns.push("FX3_NOTADJ"); }
            for (i = 0; i < SL.use.length; i++) { if (PR.FX3L[key](seq, SL.use[i], cx, K, warns)) { n++; } }
            if (!n) { throw new Fail("FX3_QE"); }
            return n;
        }
        // Kaplama: Premiere efektiyle (P.how "fx" ya da klip yoksa)
        if (P.cat === "overlay" && !P.clip) {
            if (!PR.FX3N[P.id]) { throw new Fail("PR_NA", P.id); }
            var SN = PR.fx3Sel(seq);
            if (!SN.use.length) { throw new Fail("NO_CLIP"); }
            if (P.target === "adj" && !SN.adj.length) { warns.push("FX3_NOTADJ"); }
            for (i = 0; i < SN.use.length; i++) { if (PR.FX3N[P.id](seq, SN.use[i], cx, warns)) { n++; } }
            if (!n) { throw new Fail("FX3_QE"); }
            return n;
        }
        if (!P.clip) { throw new Fail("AE_ONLY"); }
        var f = new File(P.clip);
        if (!f.exists) { throw new Fail("CLIP_MISSING", P.clip); }
        var path = String(f.fsName).replace(/\\/g, "/"), L = Math.max(1 / fps, PR.fx3Num(P.clipDur, PR.fx3Num(P.dur, 5)));
        var still = !!P.still, loop = !!P.loop && !still;
        var pi = PR.importClip(f, still ? false : !!P.seqImg, fps);
        if (!pi) { throw new Fail("CLIP_IMPORT"); }
        var made = [];
        if (P.target === "adj") {
            var S = PR.fx3Sel(seq);
            if (!S.use.length) { throw new Fail("NO_CLIP"); }
            if (!S.adj.length) { warns.push("FX3_NOTADJ"); }
            for (i = 0; i < S.use.length; i++) {
                var T = S.use[i], a = T.start.seconds, d = T.end.seconds - a;
                var tr = PR.fx3Above(seq, T, a, d), Ld = still ? d : L;
                if (!loop && !still && L < d - 0.5 / fps) { warns.push("FX3_SHORT"); }
                var m = PR.fx3Lay(seq, pi, tr, a, d, Ld, loop || still, path, fps, warns);
                for (j = 0; j < m.length; j++) { made.push(m[j]); }
            }
        } else {
            var sel = PR.fx3Sel(seq).all, t0 = Math.max(0, PR.ph(seq)), tot = Math.max(L, PR.fx3Num(P.fill, L));
            if (!loop && !still) { tot = L; }
            var tr2 = PR.clipTrack(seq, sel, t0, tot, warns);
            made = PR.fx3Lay(seq, pi, tr2, t0, tot, still ? tot : L, loop || still, path, fps, warns);
        }
        for (i = 0; i < made.length; i++) { PR.fx3Tune(seq, made[i], P, warns, false); }
        return made.length || 1;
    };
    // ---- v5.18 Premiere testi (js/selftest.js): öğeler ayrı bir test sekansında tek tek denenir, kareleri dışa aktarılır ----
    // Yalnız burada oluşturulan "FLUX Test" sekansı değiştirilir / kaldırılır; kullanıcının sekanslarına dokunulmaz.
    PR.TEST = { seq: null, prev: null, pa: null, pb: null, d: 3 };
    PR.testOn = function () {
        var s = app.project.activeSequence, T = PR.TEST;
        if (!T.seq || !s || String(s.sequenceID) !== String(T.seq.sequenceID)) { throw new Fail("TEST_SEQ"); }
        return s;
    };
    PR.testLay = function (seq) {
        var T = PR.TEST, i, k, V, A;
        for (i = 0; i < seq.videoTracks.numTracks; i++) { V = seq.videoTracks[i]; for (k = V.clips.numItems - 1; k >= 0; k--) { PR.trRemove(seq, V.clips[k]); } }
        for (i = 0; i < seq.audioTracks.numTracks; i++) { A = seq.audioTracks[i]; for (k = A.clips.numItems - 1; k >= 0; k--) { try { A.clips[k].remove(false, false); } catch (e) { } } }
        seq.videoTracks[0].overwriteClip(T.pa, 0);
        seq.videoTracks[0].overwriteClip(T.pb, T.d);
    };
    PR.testSel = function (seq, mode) {
        var V = seq.videoTracks[0], i, L = [], S;
        for (i = 0; i < V.clips.numItems; i++) { L.push(V.clips[i]); }
        L.sort(function (a, b) { return a.start.seconds - b.start.seconds; });
        try { S = seq.getSelection() || []; for (i = 0; i < S.length; i++) { S[i].setSelected(false, false); } } catch (e) { }
        for (i = 0; i < L.length; i++) { try { L[i].setSelected(mode === "cut" || (mode === "clip" && i === 0), true); } catch (e2) { } }
        var t = new Time(); t.seconds = mode === "cut" ? PR.TEST.d : 0; seq.setPlayerPosition(t.ticks);
    };
    PR.testItems = function (seq) {
        var r = [], i, k, q, c, V, s, n;
        for (i = 0; i < seq.videoTracks.numTracks; i++) {
            V = seq.videoTracks[i];
            for (k = 0; k < V.clips.numItems; k++) {
                c = V.clips[k]; s = ""; n = [];
                try { s = String(PR.param(PR.motion(c), PR.N_SCALE, 1).getValue()); } catch (e) { s = ""; }
                try { for (q = 0; q < c.components.numItems; q++) { n.push(String(c.components[q].displayName)); } } catch (e2) { }
                r.push('{"tr":' + i + ',"name":' + jstr(String(c.name)) + ',"s":' + c.start.seconds + ',"e":' + c.end.seconds + ',"scale":' + jstr(s) + ',"file":' + jstr(PR.mediaPath(c).split("/").pop()) + ',"fx":' + jstr(n.join(", ")) + '}');
            }
        }
        return "[" + r.join(",") + "]";
    };
    PR.test = function (P) {
        var T = PR.TEST, seq, i, p, r = [], f, ok, qs;
        if (P.op === "dir") {
            f = new Folder(String(PR.clipDir().fsName).replace(/\\/g, "/").replace(/\/[^\/]+$/, "") + "/FLUX Test"); if (!f.exists) { f.create(); }
            return jstr(String(f.fsName).replace(/\\/g, "/"));
        }
        if (P.op === "open") { new Folder(P.dir).execute(); return "1"; }
        if (P.op === "begin") {
            PR.shotWay = -1; PR.shotDead = false; PR.fxBad = [];
            T.prev = app.project.activeSequence || null; T.d = Number(P.d) || 3; T.seq = null;
            T.pa = PR.importClip(new File(P.a), false, P.fps); T.pb = PR.importClip(new File(P.b), false, P.fps);
            if (!T.pa || !T.pb) { throw new Fail("CLIP_IMPORT"); }
            f = app.project.createNewSequenceFromClips("FLUX Test", [T.pa, T.pb], PR.bin(PR.CLIP_BIN));
            if (!f || !f.sequenceID) { f = app.project.activeSequence; }
            if (!f || String(f.name) !== "FLUX Test" || (T.prev && String(f.sequenceID) === String(T.prev.sequenceID))) { throw new Fail("TEST_SEQ"); }
            T.seq = f;
            try { app.project.openSequence(f.sequenceID); } catch (e) { }
            try { app.project.activeSequence = f; } catch (e2) { }
            seq = PR.testOn();
            return '{"w":' + Number(seq.frameSizeHorizontal) + ',"h":' + Number(seq.frameSizeVertical) + ',"fps":' + PR.fps(seq) + ',"tracks":' + seq.videoTracks.numTracks + ',"ver":' + jstr(String(app.version)) + '}';
        }
        if (P.op === "end") {
            ok = 0;
            if (T.seq) { try { app.project.deleteSequence(T.seq); ok = 1; } catch (e3) { } }
            if (T.prev) { try { app.project.openSequence(T.prev.sequenceID); } catch (e4) { } try { app.project.activeSequence = T.prev; } catch (e5) { } }
            T.seq = null; T.prev = null;
            return String(ok);
        }
        if (P.op === "back") { if (T.seq) { app.project.openSequence(T.seq.sequenceID); try { app.project.activeSequence = T.seq; } catch (e7) { } } return "1"; }
        seq = PR.testOn();
        if (P.op === "reset") { PR.testLay(seq); PR.testSel(seq, P.sel || ""); return PR.testItems(seq); }
        if (P.op === "items") { return PR.testItems(seq); }
        if (P.op === "fxbad") { p = jstr(PR.fxBad.join(" ; ").substring(0, 900)); PR.fxBad = []; return p; }
        if (P.op === "way") { return jstr(PR.shotErr); }
        // v6.9 araç denemeleri: test sesi A1'e; yalnız testin ürettiği kopya sekans silinir
        if (P.op === "audio") {
            p = PR.importClip(new File(P.file), false, PR.fps(seq)); if (!p) { throw new Fail("CLIP_IMPORT"); }
            seq.audioTracks[0].overwriteClip(p, 0); return String(seq.audioTracks[0].clips.numItems);
        }
        if (P.op === "delcopy") {
            if (String(P.id) === String(seq.sequenceID)) { throw new Fail("TEST_SEQ"); }
            ok = 0; qs = app.project.sequences;
            for (i = qs.numSequences - 1; i >= 0; i--) { if (String(qs[i].sequenceID) === String(P.id) && String(qs[i].name).indexOf("FLUX Test") === 0) { app.project.deleteSequence(qs[i]); ok = 1; break; } }
            return String(ok);
        }
        if (P.op === "shots") {
            app.enableQE(); qs = qe.project.getActiveSequence();
            for (i = 0; i < P.t.length; i++) {
                try { p = PR.shot(seq, qs, P.t[i] + 0.1 / PR.fps(seq), P.base + "_" + i + ".png") || "!" + PR.shotErr; } catch (e6) { p = "!" + String(e6); }
                r.push(jstr(p));
            }
            return "[" + r.join(",") + "]";
        }
        throw new Fail("UNKNOWN", P.op);
    };

    PR.run = function (P) {
        var seq = app.project.activeSequence;
        if (!seq) { throw new Fail("NO_SEQ"); }
        // v4.8: "Konum" — panelin çizdiği PNG ile (P.png); PNG yoksa (alan / yol vb.) eskisi gibi yalnız AE
        if (P.cat === "loc" && P.png) { var wL = []; return { n: PR.loc(seq, P, wL), warns: wL }; }
        // v5.5 prfx3: arka plan / kaplama (hazır klip ya da Premiere efekti) / stil / lisanslı element ayarları
        if (P.cat === "bg" || P.cat === "overlay" || P.cat === "look" || (P.cat === "el" && P.cx)) { var wX = []; return { n: PR.fx3(seq, P, wX), warns: wX }; }
        // v4.9: panelin ürettiği hazır klip (P.clip): yazı / şekil / sayaç / konum
        if (P.clip && (P.cat === "text" || P.cat === "shape" || P.cat === "counter" || P.cat === "loc" || P.cat === "band" || P.cat === "fx")) { var wC = []; return { n: PR.clip(seq, P, wC), warns: wC }; }
        if (P.cat === "counter" || P.cat === "fx" || P.cat === "overlay" || P.cat === "loc" || P.cat === "track" || P.cat === "bg" || P.cat === "look" || P.cat === "shape" || P.cat === "device" || P.cat === "carousel") { throw new Fail("AE_ONLY"); }
        if (P.cat === "sfx") { var w0 = []; return { n: PR.sfx(seq, P, w0), warns: w0 }; }
        if (P.cat === "el") { var w1 = []; return { n: PR.el(seq, P, w1), warns: w1 }; }
        var sel = [], clips = [], i;
        try { sel = seq.getSelection() || []; } catch (eSel) { sel = []; }
        for (i = 0; i < sel.length; i++) {
            var it = sel[i];
            // v4.9: Premiere'de oluşturulan yazı / Essential Graphics klibinin projectItem'ı olmayabilir; şart değil.
            // Ses klipleri (bağlı ses) elenir; mediaType okunamayan ama Hareket bileşeni olan klip kabul edilir.
            try {
                if (!it || !it.components || !it.start || !it.end) { continue; }
                var mt = "";
                try { mt = String(it.mediaType || ""); } catch (eM) { mt = ""; }
                if (mt === "Video" || (mt !== "Audio" && PR.motion(it))) { clips.push(it); }
            } catch (eS) { }
        }
        if (!clips.length && P.cat !== "trans") { throw new Fail("NO_CLIP"); }
        var fps = PR.fps(seq), warns = [], n = 0, sfxDone = false;
        if (P.cat === "trans" && inArr(AE.WIPES, P.id)) { return { n: PR.wipe(seq, P.id, P, fps, warns), warns: warns }; }
        if (P.cat === "trans") { return { n: PR.transition(seq, clips, P.id, P, fps, warns), warns: warns }; }
        for (i = 0; i < clips.length; i++) {
            if (P.cat === "text" && P.boxed) { warns.push("PR_BOX"); }
            // v4.9: yazı -> kendi klibine klip düzeyi giriş / çıkış (P.prOwn; sinematiklerde P.spec izleri)
            if (P.cat === "text") { PR.ownAnim(seq, clips[i], P.id, P, fps, warns); }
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
    // ---- v4.2: Özelleştirici — seçili FLUX öğesinin yazılarını ve kontrol efektlerini okur/yazar ----
    function jstr(v) { return '"' + String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r\n|\r|\n/g, "\\n").replace(/[\u0000-\u001f]/g, " ") + '"'; }
    function hex2(n) { var h = Math.round(clamp(n, 0, 1) * 255).toString(16); return h.length < 2 ? "0" + h : h; }
    AE.custTargets = function () {
        var comp = AE.findComp();
        if (!comp || !(comp instanceof CompItem)) { throw new Fail("NO_COMP"); }
        var sel = comp.selectedLayers;
        if (!sel || sel.length !== 1) { throw new Fail("CUST_ONE"); }
        var L = sel[0], src = null;
        try { src = L.source; } catch (e) { src = null; }
        var out = { name: L.name, ls: [] }, i, tag = "";
        try { tag = String(L.comment || ""); } catch (ec) { tag = ""; }
        if (/^FLUX#/.test(tag) && !/^FLUX#(track|zemin)/.test(tag)) {
            // grup: ilk görünür (shy olmayan) katmanın adı başlık olur
            for (i = 1; i <= comp.numLayers; i++) {
                var X = comp.layer(i), xc = "";
                try { xc = String(X.comment || ""); } catch (ex) { xc = ""; }
                if (xc === tag) { out.ls.push(X); }
            }
            for (i = 0; i < out.ls.length; i++) { if (!out.ls[i].shy) { out.name = out.ls[i].name; break; } }
            return out;
        }
        if (src && src instanceof CompItem) {
            out.name = src.name;
            for (i = 1; i <= src.numLayers; i++) { out.ls.push(src.layer(i)); }
            // v4.6: ön-kompozisyon katmanının kendi kontrolleri (İfade Kütüphanesi bunları dış katmana ekler)
            out.ls.push(L);
        } else { out.ls.push(L); }
        return out;
    };
    AE.custRead = function () {
        var T = AE.custTargets(), f = [], i, j;
        for (i = 0; i < T.ls.length; i++) {
            var X = T.ls[i];
            if (X instanceof TextLayer) {
                try {
                    var sp = X.property("ADBE Text Properties").property("ADBE Text Document");
                    if (!sp.expressionEnabled || !sp.expression) {
                        f.push('{"k":"t","l":' + i + ',"n":' + jstr(X.name) + ',"v":' + jstr(sp.numKeys > 0 ? sp.keyValue(1).text : sp.value.text) + '}');
                    }
                } catch (e1) { }
            }
            var E = null;
            try { E = X.property("ADBE Effect Parade"); } catch (e2) { E = null; }
            if (!E) { continue; }
            for (j = 1; j <= E.numProperties; j++) {
                var fxp = E.property(j), mn = fxp.matchName, v;
                try {
                    if (mn === "ADBE Color Control") {
                        v = fxp.property(1).value;
                        f.push('{"k":"c","l":' + i + ',"e":' + j + ',"n":' + jstr(fxp.name) + ',"v":"#' + hex2(v[0]) + hex2(v[1]) + hex2(v[2]) + '"}');
                    } else if (mn === "ADBE Slider Control" && fxp.property(1).numKeys === 0) {
                        f.push('{"k":"s","l":' + i + ',"e":' + j + ',"n":' + jstr(fxp.name) + ',"v":' + Number(fxp.property(1).value) + '}');
                    } else if (mn === "ADBE Checkbox Control" && fxp.property(1).numKeys === 0) {
                        f.push('{"k":"b","l":' + i + ',"e":' + j + ',"n":' + jstr(fxp.name) + ',"v":' + (fxp.property(1).value ? 1 : 0) + '}');
                    }
                } catch (e3) { }
            }
        }
        return '{"name":' + jstr(T.name) + ',"f":[' + f.join(",") + ']}';
    };
    AE.custWrite = function (W) {
        var T = AE.custTargets(), i, n = 0;
        app.beginUndoGroup("FLUX: Özelleştir");
        try {
            for (i = 0; i < W.length; i++) {
                var w = W[i], X = T.ls[w.l];
                if (!X) { continue; }
                if (w.k === "t") {
                    var sp = X.property("ADBE Text Properties").property("ADBE Text Document");
                    if (sp.numKeys > 0) {
                        for (var q = 1; q <= sp.numKeys; q++) { var dk = sp.keyValue(q); dk.text = w.v; sp.setValueAtKey(q, dk); }
                    } else { var d = sp.value; d.text = w.v; sp.setValue(d); }
                } else {
                    var P1 = X.property("ADBE Effect Parade").property(w.e).property(1);
                    if (w.k === "c") { P1.setValue(AE.c4(AE.rgb(w.v, [1, 1, 1]))); }
                    else if (w.k === "s") { P1.setValue(Number(w.v)); }
                    else if (w.k === "b") { P1.setValue(w.v ? 1 : 0); }
                }
                n++;
            }
        } finally { app.endUndoGroup(); }
        return n;
    };
    // ==================================================================
    //  cust2: AYRINTILI ÖZELLEŞTİR — öğenin tüm yazı / şekil / sayaç / kontrol ayarları prekompa girmeden
    //  Moraj.cust('read2') -> {"v":2,"name","kind","id","fontApi","g":[{n,l,part,ty,f:[{id,k,r,n,v,...}]}]}
    //  Moraj.cust('write2', [{id, v, all}]) -> "n|uyarılar"   Moraj.cust('fonts') -> [[ps, aile, stil], ...]
    //  Alan kimliği (id): T:l:<alan>[:anahtar] yazı, E:l:e efekt, V:l:i.j.k:<c|w|o> vektör, L:l:<op|sp> katman
    // ==================================================================
    AE.CU = {};
    // Öğenin türü / kimliği: proje öğesi notu (FLUX:sh=..., FLUX:ct=...) ya da addan
    AE.CU.kindOf = function (nm, note) {
        var m = /^FLUX:(sh|ct)=([A-Za-z0-9_]+)/.exec(String(note || "")), k, best = "", s;
        if (m) { return { kind: m[1] === "sh" ? "shape" : "counter", id: m[2] }; }
        m = /^FLUX:bd=([A-Za-z0-9_]+)/.exec(String(note || "")); // v5.5 Reklam bandı
        if (m) { return { kind: "band", id: m[1] }; }
        nm = String(nm || "");
        if (/^FLUX Bant · /.test(nm)) { return { kind: "band", id: "" }; }
        if (/^FLUX Şekil · /.test(nm)) {
            s = nm.replace(/^FLUX Şekil · /, "");
            for (k in AE.SH_NAMES) {
                if (AE.SH_NAMES.hasOwnProperty(k) && s.indexOf(AE.SH_NAMES[k]) === 0 && AE.SH_NAMES[k].length > best.length) { best = AE.SH_NAMES[k]; m = k; }
            }
            return { kind: "shape", id: best ? m : "" };
        }
        if (/^FLUX Sayaç · /.test(nm)) { return { kind: "counter", id: "" }; }
        if (/^FLUX (Yazı · |· )/.test(nm)) { return { kind: "text", id: "" }; }
        if (/^(FLUX|Moraj)/.test(nm)) { return { kind: "other", id: "" }; }
        return { kind: "", id: "" };
    };
    AE.CU.note = function (it) { try { return String(it.comment || ""); } catch (e) { return ""; } };
    AE.CU.isItemComp = function (c) { return c && c instanceof CompItem && /^FLUX (Şekil|Sayaç|Yazı|Element|Efekt|Overlay|Kaplama|Cihaz|Bant|Karosel)/.test(c.name); };
    AE.CU.addAll = function (out, c) { for (var i = 1; i <= c.numLayers; i++) { out.ls.push(c.layer(i)); } };
    // Katmanın öğe içindeki rolü (etiketler panelde bununla seçilir)
    AE.CU.part = function (X) {
        var n = String(X.name || "");
        if (/ Yazı( \d+)?$/.test(n) && /^FLUX Şekil/.test(n)) { return "text"; }
        if (/ İmleç( \d+)?$/.test(n)) { return "cursor"; }
        if (/ · Kutu( \d+)?$/.test(n)) { return "box"; }
        if (/^FLUX Şekil/.test(n)) { return "main"; }
        return n.replace(/ \d+$/, "");
    };
    AE.custTargets2 = function () {
        var comp = AE.findComp(), i, X;
        if (!comp || !(comp instanceof CompItem)) { throw new Fail("NO_COMP"); }
        var sel = comp.selectedLayers || [], out = { name: "", ls: [], outer: -1, kind: "", id: "", comp: comp };
        var setK = function (nm, note) { var q = AE.CU.kindOf(nm, note); out.kind = q.kind; out.id = q.id; };
        // Hiçbir şey seçili değil ama FLUX öğesinin prekompu açık: tüm öğe
        if (!sel.length) {
            if (AE.CU.isItemComp(comp)) { out.name = comp.name; AE.CU.addAll(out, comp); setK(comp.name, AE.CU.note(comp)); return out; }
            throw new Fail("CUST_ONE");
        }
        if (sel.length > 1) {
            for (i = 0; i < sel.length && i < 24; i++) { out.ls.push(sel[i]); if (!out.name && /^(FLUX|Moraj)/.test(sel[i].name)) { out.name = sel[i].name; } }
            out.name = out.name || sel[0].name;
            setK(out.name, "");
            return out;
        }
        var L = sel[0], src = null, tag = "";
        try { src = L.source; } catch (e) { src = null; }
        try { tag = String(L.comment || ""); } catch (ec) { tag = ""; }
        if (/^FLUX#/.test(tag) && !/^FLUX#(track|zemin)/.test(tag)) {
            for (i = 1; i <= comp.numLayers; i++) {
                X = comp.layer(i); var xc = "";
                try { xc = String(X.comment || ""); } catch (ex) { xc = ""; }
                if (xc === tag) { out.ls.push(X); }
            }
            for (i = 0; i < out.ls.length; i++) { if (!out.ls[i].shy) { out.name = out.ls[i].name; break; } }
            setK(out.name, ""); out.kind = out.kind || "other";
            return out;
        }
        if (src && src instanceof CompItem) {
            out.name = src.name;
            AE.CU.addAll(out, src);
            out.ls.push(L); out.outer = out.ls.length - 1;
            setK(src.name, AE.CU.note(src));
            return out;
        }
        // Öğenin prekompu içindeki bir katman: tüm öğe (dış katman olmadan)
        if (AE.CU.isItemComp(comp)) { out.name = comp.name; AE.CU.addAll(out, comp); setK(comp.name, AE.CU.note(comp)); return out; }
        // Katman paketi: aynı öğenin kardeş katmanları (Abone Ol: buton + yazı + imleç; yazı + kutu)
        var base = String(L.name).replace(/ (Yazı|İmleç)( \d+)?$/, "").replace(/ · Kutu( \d+)?$/, "");
        out.name = base;
        for (i = 1; i <= comp.numLayers; i++) {
            X = comp.layer(i);
            var xn = String(X.name);
            if (X === L || xn === base || (/^FLUX Şekil/.test(base) && (xn === base + " Yazı" || xn === base + " İmleç")) || xn === base + " · Kutu") { out.ls.push(X); }
        }
        setK(base, "");
        if (!out.kind && L instanceof TextLayer) { out.kind = "text"; }
        return out;
    };
    // ---- okuma yardımcıları ----
    // v5.5 Reklam bandı: görünen bant yazısı (Kaynak Metin ifadesi "FLUX:mirror") ayarlarını gizli Metin katmanından alır: listelenmez
    AE.CU.mirror = function (X) {
        try { if (!(X instanceof TextLayer)) { return false; } var sp = AE.CU.src(X); return !!(sp.expressionEnabled && /FLUX:mirror/.test(String(sp.expression))); } catch (e) { return false; }
    };
    AE.CU.free = function (p) { try { return p && p.numKeys === 0 && !(p.expressionEnabled && p.expression); } catch (e) { return false; } };
    AE.CU.hex = function (v) { return "#" + hex2(v[0]) + hex2(v[1]) + hex2(v[2]); };
    AE.CU.fld = function (o) {
        var a = [], k;
        for (k in o) {
            if (!o.hasOwnProperty(k) || o[k] === undefined || o[k] === null) { continue; }
            var v = o[k];
            if (typeof v === "number") { a.push(jstr(k) + ":" + (isFinite(v) ? Math.round(v * 1000) / 1000 : 0)); }
            else if (typeof v === "boolean") { a.push(jstr(k) + ":" + (v ? "true" : "false")); }
            else if (isArr(v)) { var b = [], i; for (i = 0; i < v.length; i++) { b.push(jstr(v[i])); } a.push(jstr(k) + ":[" + b.join(",") + "]"); }
            else { a.push(jstr(k) + ":" + jstr(v)); }
        }
        return "{" + a.join(",") + "}";
    };
    AE.CU.src = function (X) { return X.property("ADBE Text Properties").property("ADBE Text Document"); };
    // Yazı katmanında Fill efekti rengi ifadeyle sürülüyorsa (sayaçlar) yazı dolgu rengi kontrolden gelir
    AE.CU.fillFx = function (X) {
        var E = null, j, q;
        try { E = X.property("ADBE Effect Parade"); } catch (e) { return false; }
        for (j = 1; E && j <= E.numProperties; j++) {
            try { if (E.property(j).matchName === "ADBE Fill") { q = E.property(j).property("ADBE Fill-0002"); if (q && q.expressionEnabled && q.expression) { return true; } } } catch (e2) { }
        }
        return false;
    };
    AE.CU.just = function (td) {
        var j = null;
        try { j = td.justification; } catch (e) { return "c"; }
        try { if (j === ParagraphJustification.LEFT_JUSTIFY) { return "l"; } if (j === ParagraphJustification.RIGHT_JUSTIFY) { return "r"; } } catch (e2) { }
        return "c";
    };
    AE.CU.textFields = function (X, l, f) {
        var sp = AE.CU.src(X), td, i, nk = 0, P = "T:" + l + ":";
        try { nk = sp.numKeys; } catch (e0) { nk = 0; }
        td = nk > 0 ? sp.keyValue(1) : sp.value;
        var exprOn = false, guide = false;
        try { exprOn = !!(sp.expressionEnabled && sp.expression); } catch (e1) { }
        try { guide = !!X.guideLayer; } catch (e2) { }
        // İçerik: anahtar kareli ve durumlar farklıysa her durum ayrı
        if (!exprOn) {
            var diff = false;
            for (i = 2; i <= nk; i++) { try { if (String(sp.keyValue(i).text) !== String(td.text)) { diff = true; } } catch (e3) { } }
            if (diff) { for (i = 1; i <= nk; i++) { f.push(AE.CU.fld({ id: P + "x:" + i, k: "t", r: "x:" + i, v: String(sp.keyValue(i).text) })); } }
            else { f.push(AE.CU.fld({ id: P + "x", k: "t", r: "x", v: String(td.text) })); }
        }
        if (guide) { return; }
        var font = "", fam = "", sty = "";
        try { font = String(td.font); } catch (e4) { }
        try { if (td.fontFamily) { fam = String(td.fontFamily); } if (td.fontStyle) { sty = String(td.fontStyle); } } catch (e5) { }
        f.push(AE.CU.fld({ id: P + "font", k: "font", r: "font", v: font, fam: fam, sty: sty }));
        var fs = 0, tr = 0, ld = 0, au = true;
        try { fs = Number(td.fontSize); } catch (e6) { }
        try { tr = Number(td.tracking); } catch (e7) { }
        try { au = !!td.autoLeading; ld = Number(td.leading); } catch (e8) { }
        if (au || !(ld > 0)) { ld = Math.round(fs * 1.2); }
        f.push(AE.CU.fld({ id: P + "fs", k: "n", r: "fs", v: fs, min: 1, max: 1296, step: 1, u: "px" }));
        f.push(AE.CU.fld({ id: P + "tr", k: "n", r: "tr", v: tr, min: -1000, max: 10000, step: 5 }));
        f.push(AE.CU.fld({ id: P + "ld", k: "n", r: "ld", v: ld, min: 0, max: 5000, step: 1, u: "px" }));
        if (!AE.CU.fillFx(X)) {
            var fdiff = false, c1 = "";
            try { c1 = AE.CU.hex(td.fillColor); } catch (e9) { c1 = "#FFFFFF"; }
            for (i = 2; i <= nk; i++) { try { if (AE.CU.hex(sp.keyValue(i).fillColor) !== c1) { fdiff = true; } } catch (e10) { } }
            if (fdiff) { for (i = 1; i <= nk; i++) { var ci = "#FFFFFF"; try { ci = AE.CU.hex(sp.keyValue(i).fillColor); } catch (e11) { } f.push(AE.CU.fld({ id: P + "fc:" + i, k: "c", r: "fc:" + i, v: ci })); } }
            else { f.push(AE.CU.fld({ id: P + "fc", k: "c", r: "fc", v: c1 })); }
        }
        var st = false, sc = "#000000", sw = 0;
        try { st = !!td.applyStroke; } catch (e12) { }
        try { sc = AE.CU.hex(td.strokeColor); } catch (e13) { }
        try { sw = st ? Number(td.strokeWidth) : 0; } catch (e14) { }
        f.push(AE.CU.fld({ id: P + "sc", k: "c", r: "sc", v: sc }));
        f.push(AE.CU.fld({ id: P + "sw", k: "n", r: "sw", v: sw, min: 0, max: 200, step: 0.5, u: "px" }));
        var caps = false;
        try { caps = !!td.allCaps; } catch (e15) { }
        f.push(AE.CU.fld({ id: P + "ac", k: "b", r: "ac", v: caps }));
        f.push(AE.CU.fld({ id: P + "ju", k: "j", r: "ju", v: AE.CU.just(td) }));
    };
    // Şekil içeriği: ifadesiz / anahtarsız dolgu ve kontur renkleri, kontur kalınlıkları (en çok 16)
    AE.CU.vecFields = function (X, l, f) {
        var root = null, cnt = { n: 0 };
        try { root = AE.rootV(X); } catch (e) { return; }
        var walk = function (g, path, gname, depth) {
            var i, c, mn, p, nm;
            for (i = 1; i <= g.numProperties && cnt.n < 16; i++) {
                c = g.property(i); mn = c.matchName;
                var pp = path ? path + "." + i : String(i);
                if (mn === "ADBE Vector Group" && depth < 6) {
                    var inner = null;
                    try { inner = c.property("ADBE Vectors Group"); } catch (e1) { inner = null; }
                    if (inner) { walk(inner, pp + "." + inner.propertyIndex, c.name, depth + 1); }
                } else if (mn === "ADBE Vector Graphic - Fill" || mn === "ADBE Vector Graphic - Stroke") {
                    var isF = mn === "ADBE Vector Graphic - Fill";
                    nm = (gname ? gname + " · " : "") + (isF ? "#F" : "#S");
                    try {
                        p = c.property(isF ? "ADBE Vector Fill Color" : "ADBE Vector Stroke Color");
                        if (AE.CU.free(p)) { f.push(AE.CU.fld({ id: "V:" + l + ":" + pp + ":c", k: "c", r: isF ? "vf" : "vs", n: nm, v: AE.CU.hex(p.value) })); cnt.n++; }
                    } catch (e2) { }
                    if (!isF) {
                        try {
                            p = c.property("ADBE Vector Stroke Width");
                            if (AE.CU.free(p)) { f.push(AE.CU.fld({ id: "V:" + l + ":" + pp + ":w", k: "n", r: "vw", n: nm, v: Number(p.value), min: 0, max: 500, step: 0.5, u: "px" })); cnt.n++; }
                        } catch (e3) { }
                    }
                }
            }
        };
        walk(root, "", "", 0);
    };
    AE.CU.fxFields = function (X, l, f) {
        var E = null, j;
        try { E = X.property("ADBE Effect Parade"); } catch (e2) { E = null; }
        for (j = 1; E && j <= E.numProperties; j++) {
            var fxp = E.property(j), mn = fxp.matchName, q;
            try {
                q = fxp.property(1);
                if (mn === "ADBE Color Control" && AE.CU.free(q)) {
                    f.push(AE.CU.fld({ id: "E:" + l + ":" + j, k: "c", r: fxp.name, v: AE.CU.hex(q.value) }));
                } else if (mn === "ADBE Slider Control" && AE.CU.free(q)) {
                    f.push(AE.CU.fld({ id: "E:" + l + ":" + j, k: "n", r: fxp.name, v: Number(q.value), step: 0.1 }));
                } else if (mn === "ADBE Checkbox Control" && AE.CU.free(q)) {
                    f.push(AE.CU.fld({ id: "E:" + l + ":" + j, k: "b", r: fxp.name, v: !!q.value }));
                }
            } catch (e3) { }
        }
    };
    AE.CU.layerFields = function (X, l, f, outer) {
        var op = null;
        try { op = AE.tf(X, "ADBE Opacity"); } catch (e) { op = null; }
        if (AE.CU.free(op)) { f.push(AE.CU.fld({ id: "L:" + l + ":op", k: "n", r: "op", v: Number(op.value), min: 0, max: 100, step: 1, u: "%" })); }
        else {
            // Anahtar kareli opaklık (giriş/çıkış animasyonu): en yüksek değer gösterilir, yazınca tüm anahtarlar orantılı ölçeklenir
            var mx = AE.CU.opMax(op);
            if (mx > 0) { f.push(AE.CU.fld({ id: "L:" + l + ":opk", k: "n", r: "op", v: mx, min: 1, max: 100, step: 1, u: "%" })); }
        }
        if (outer) {
            var st = 100;
            try { st = Number(X.stretch) || 100; } catch (e2) { }
            f.push(AE.CU.fld({ id: "L:" + l + ":sp", k: "n", r: "sp", v: Math.round(10000 / st), min: 10, max: 1000, step: 5, u: "%" }));
        }
    };
    AE.CU.opMax = function (op) {
        var mx = 0, i;
        try {
            if (!op || op.numKeys < 1 || (op.expressionEnabled && op.expression)) { return 0; }
            for (i = 1; i <= op.numKeys; i++) { mx = Math.max(mx, Number(op.keyValue(i)) || 0); }
        } catch (e) { return 0; }
        return Math.round(mx * 10) / 10;
    };
    AE.custRead2 = function () {
        var T = AE.custTargets2(), G = [], i, X, f, ty;
        var grp = function (n, l, part, ty, f) { if (f.length) { G.push('{"n":' + jstr(n) + ',"l":' + l + ',"part":' + jstr(part) + ',"ty":' + jstr(ty) + ',"f":[' + f.join(",") + ']}'); } };
        // Sayaç: Kontrol efektleri + kılavuz yazılar (ön ek / son ek / binlik ayracı) tek "Sayaç" grubunda, en üstte
        var used = {};
        if (T.kind === "counter") {
            f = [];
            for (i = 0; i < T.ls.length; i++) {
                X = T.ls[i];
                if (X.name === "Kontrol" && i !== T.outer) { AE.CU.fxFields(X, i, f); used[i] = 1; }
            }
            for (i = 0; i < T.ls.length; i++) {
                X = T.ls[i];
                var gd = false;
                try { gd = !!X.guideLayer; } catch (eg) { }
                if (X instanceof TextLayer && gd) {
                    try { var g0 = AE.CU.src(X), v0 = g0.value.text; f.push(AE.CU.fld({ id: "T:" + i + ":x", k: "t", r: "g:" + X.name, v: String(v0), one: true })); } catch (et) { }
                    used[i] = 1;
                }
            }
            grp("Sayaç", -1, "counter", "counter", f);
        }
        for (i = 0; i < T.ls.length; i++) {
            if (used[i] || i === T.outer || AE.CU.mirror(T.ls[i])) { continue; }
            X = T.ls[i]; f = [];
            ty = X instanceof TextLayer ? "text" : (X instanceof ShapeLayer ? "shape" : "layer");
            if (X instanceof TextLayer) { try { AE.CU.textFields(X, i, f); } catch (e1) { } }
            AE.CU.fxFields(X, i, f);
            if (X instanceof ShapeLayer) { AE.CU.vecFields(X, i, f); }
            if (f.length) { AE.CU.layerFields(X, i, f, false); }
            grp(X.name, i, AE.CU.part(X), ty, f);
        }
        if (T.outer >= 0) {
            f = [];
            X = T.ls[T.outer];
            AE.CU.layerFields(X, T.outer, f, true);
            AE.CU.fxFields(X, T.outer, f);
            grp(X.name, T.outer, "outer", "outer", f);
        }
        var api = false;
        try { api = !!(app.fonts && app.fonts.allFonts); } catch (ea) { }
        return '{"v":2,"name":' + jstr(T.name) + ',"kind":' + jstr(T.kind) + ',"id":' + jstr(T.id) + ',"fontApi":' + (api ? "true" : "false") + ',"g":[' + G.join(",") + ']}';
    };
    // ---- yazma ----
    AE.CU.setTD = function (td, a, v) {
        if (a === "x") { td.text = String(v); }
        else if (a === "font") { td.font = String(v); }
        else if (a === "fs") { td.fontSize = clamp(Number(v) || 1, 0.1, 1296); }
        else if (a === "tr") { td.tracking = Number(v) || 0; }
        else if (a === "ld") { try { td.autoLeading = false; } catch (e0) { } td.leading = Math.max(0, Number(v) || 0); }
        else if (a === "fc") { try { td.applyFill = true; } catch (e1) { } td.fillColor = AE.rgb(v, [1, 1, 1]); }
        else if (a === "sc") { td.strokeColor = AE.rgb(v, [0, 0, 0]); }
        else if (a === "sw") {
            var w = Math.max(0, Number(v) || 0);
            td.applyStroke = w > 0;
            if (w > 0) { td.strokeWidth = w; try { td.strokeOverFill = false; } catch (e2) { } }
        }
        else if (a === "ac") { td.allCaps = !!v; }
        else if (a === "ju") { td.justification = v === "l" ? ParagraphJustification.LEFT_JUSTIFY : (v === "r" ? ParagraphJustification.RIGHT_JUSTIFY : ParagraphJustification.CENTER_JUSTIFY); }
    };
    // Kaynak Metin: anahtar kareli ise tüm anahtarlar (ya da yalnız q.), yoksa değer
    AE.CU.writeText = function (X, a, v, q, warns) {
        var sp = AE.CU.src(X), i, d;
        if (sp.numKeys > 0) {
            for (i = 1; i <= sp.numKeys; i++) {
                if (q && i !== q) { continue; }
                d = sp.keyValue(i); AE.CU.setTD(d, a, v); sp.setValueAtKey(i, d);
            }
        } else { d = sp.value; AE.CU.setTD(d, a, v); sp.setValue(d); }
        if (a === "font") {
            var back = "";
            try { back = String((sp.numKeys > 0 ? sp.keyValue(q || 1) : sp.value).font); } catch (eb) { back = String(v); }
            if (back !== String(v)) { warns.push("FONT_MISSING"); }
        }
        if (a === "ac") {
            var bc = null;
            try { bc = (sp.numKeys > 0 ? sp.keyValue(q || 1) : sp.value).allCaps; } catch (ec) { bc = null; }
            if (bc !== null && bc !== undefined && !!bc !== !!v) { warns.push("CAPS_RO"); }
        }
    };
    AE.CU.prop = function (X, path) {
        var p = AE.rootV(X), a = String(path).split("."), i;
        for (i = 0; i < a.length; i++) { p = p.property(Number(a[i])); if (!p) { return null; } }
        return p;
    };
    AE.custWrite2 = function (W) {
        var T = AE.custTargets2(), i, j, n = 0, warns = [];
        app.beginUndoGroup("FLUX: Özelleştir");
        try {
            for (i = 0; i < W.length; i++) {
                var w = W[i], a = String(w.id || "").split(":"), X = T.ls[Number(a[1])];
                if (!X) { continue; }
                try {
                    if (a[0] === "T") {
                        var q = a.length > 3 ? Number(a[3]) : 0, style = a[2] !== "x";
                        if (w.all && style && !q) {
                            for (j = 0; j < T.ls.length; j++) {
                                var Y = T.ls[j], gd = false;
                                try { gd = !!Y.guideLayer; } catch (eg) { }
                                if (Y instanceof TextLayer && !gd) { AE.CU.writeText(Y, a[2], w.v, 0, warns); }
                            }
                        } else { AE.CU.writeText(X, a[2], w.v, q, warns); }
                    } else if (a[0] === "E") {
                        var P1 = X.property("ADBE Effect Parade").property(Number(a[2])).property(1);
                        if (P1.propertyValueType === PropertyValueType.COLOR) { P1.setValue(AE.c4(AE.rgb(w.v, [1, 1, 1]))); }
                        else if (typeof w.v === "boolean") { P1.setValue(w.v ? 1 : 0); }
                        else { P1.setValue(Number(w.v) || 0); }
                    } else if (a[0] === "V") {
                        var G = AE.CU.prop(X, a[2]);
                        if (!G) { continue; }
                        var isF = G.matchName === "ADBE Vector Graphic - Fill";
                        if (a[3] === "c") { G.property(isF ? "ADBE Vector Fill Color" : "ADBE Vector Stroke Color").setValue(AE.c4(AE.rgb(w.v, [1, 1, 1]))); }
                        else if (a[3] === "w") { G.property("ADBE Vector Stroke Width").setValue(Math.max(0, Number(w.v) || 0)); }
                    } else if (a[0] === "L") {
                        if (a[2] === "op") { AE.tf(X, "ADBE Opacity").setValue(clamp(Number(w.v), 0, 100)); }
                        else if (a[2] === "opk") {
                            var O = AE.tf(X, "ADBE Opacity"), m0 = AE.CU.opMax(O), qk;
                            if (m0 > 0) { for (qk = 1; qk <= O.numKeys; qk++) { O.setValueAtKey(qk, clamp(O.keyValue(qk) * clamp(Number(w.v), 0, 100) / m0, 0, 100)); } }
                        }
                        else if (a[2] === "sp") { X.stretch = 10000 / clamp(Number(w.v) || 100, 10, 1000); }
                    }
                    n++;
                } catch (eW) { warns.push("CUST_FAIL"); }
            }
        } finally { app.endUndoGroup(); }
        return n + "|" + uniq(warns).join(",");
    };
    // Kurulu fontlar (AE 24+ app.fonts.allFonts: aileye göre gruplu Font dizileri). API yoksa boş dizi.
    AE.custFonts = function () {
        var out = [], all = null, i, j, F;
        try { all = app.fonts.allFonts; } catch (e) { all = null; }
        if (!all) { return "[]"; }
        for (i = 0; i < all.length && out.length < 8000; i++) {
            var grp = all[i];
            if (grp && grp.postScriptName !== undefined) { grp = [grp]; }
            for (j = 0; grp && j < grp.length; j++) {
                F = grp[j];
                try { out.push("[" + jstr(F.postScriptName) + "," + jstr(F.familyName) + "," + jstr(F.styleName) + "]"); } catch (e2) { }
            }
        }
        return "[" + out.join(",") + "]";
    };
    // Eklenti modülleri (ayrı dosyalar: counter.jsx, fx.jsx): Moraj.ext("counter", function (AE, H) { return function (comp, P, warns, list) {...}; })
    AE.MOD = {};
    AE.MOD.el = function (comp, P, warns, list) { return AE.el(comp, P, warns, list); };
    // prmgt: modüllerin host'a bağlandığı noktalar (mogrt.jsx: HOOK.mgt, HOOK.prCust)
    var HOOK = {}, VERSION = "6.11.0";
    function ext(name, make) {
        AE.MOD[name] = make(AE, { Fail: Fail, inArr: inArr, clamp: clamp, lerp: lerp, isArr: isArr, cubic: cubic, PR: PR, app: APP, jstr: jstr, uniq: uniq, hook: HOOK, version: VERSION });
        return true;
    }
    // prmgt: Premiere şablonları (jsx/mogrt.jsx) — modül yüklenmediyse açık hata
    function mgt(op, A) {
        if (!HOOK.mgt) { return "ERR|NO_MOD|mogrt"; }
        return HOOK.mgt(op, A);
    }
    function cust(op, W) {
        try {
            if (APP === "premierepro" && HOOK.prCust) { return HOOK.prCust(op, W); } // prmgt: seçili şablon klibi
            if (APP !== "aftereffects") { return "ERR|AE_ONLY|"; }
            if (op === "read") { return "OK|" + AE.custRead(); }
            if (op === "read2") { return "OK|" + AE.custRead2(); }
            if (op === "write2") { return "OK|" + AE.custWrite2(W || []); }
            if (op === "fonts") { return "OK|" + AE.custFonts(); }
            return "OK|" + AE.custWrite(W || []);
        } catch (e) {
            if (e instanceof Fail) { return "ERR|" + e.code + "|" + e.detail; }
            return "ERR|EX|" + String(e) + (e.line ? " (line " + e.line + ")" : "");
        }
    }
    // v4.8: Premiere Konum için sekans boyutu ve görsel klasörü
    function info() {
        try {
            // mapclip: After Effects'te etkin komp boyutu / kare hızı / "FLUX Klipler" klasörü
            if (APP === "aftereffects") { return "OK|" + AE.clipInfo(); }
            if (APP !== "premierepro") { return "ERR|PR_ONLY|"; }
            return "OK|" + PR.info();
        } catch (e) {
            if (e instanceof Fail) { return "ERR|" + e.code + "|" + e.detail; }
            return "ERR|EX|" + String(e);
        }
    }
    // v5.18: Premiere wipe hazırlığı (kesmeler + dondurulmuş kareler)
    function wipePrep(P) {
        try {
            if (APP !== "premierepro") { return "ERR|PR_ONLY|"; }
            var seq = app.project.activeSequence, sel = [], clips = [], i;
            if (!seq) { throw new Fail("NO_SEQ"); }
            try { sel = seq.getSelection() || []; } catch (eS) { sel = []; }
            for (i = 0; i < sel.length; i++) { try { if (sel[i] && sel[i].mediaType === "Video" && sel[i].start && sel[i].end) { clips.push(sel[i]); } } catch (eV) { } }
            return "OK|" + PR.wipePrep(seq, clips, P || {}, PR.fps(seq), []);
        } catch (e) {
            if (e instanceof Fail) { return "ERR|" + e.code + "|" + e.detail; }
            return "ERR|EX|" + String(e) + (e && e.line ? " @" + e.line : "");
        }
    }
    function test(P) {
        try {
            if (APP !== "premierepro") { return "ERR|PR_ONLY|"; }
            return "OK|" + PR.test(P);
        } catch (e) {
            if (e instanceof Fail) { return "ERR|" + e.code + "|" + e.detail; }
            return "ERR|EX|" + String(e) + (e && e.line ? " @" + e.line : "");
        }
    }
    return { run: run, wipePrep: wipePrep, test: test, cust: cust, ext: ext, info: info, mgt: mgt, ping: function () { return APP; }, has: function (nm) { return AE.MOD[nm] ? "1" : "0"; }, mods: function () { var k, r = []; for (k in AE.MOD) { if (AE.MOD.hasOwnProperty(k)) { r.push(k); } } return r.join(","); }, feats: "mapclip,fxclip,mogrt", version: VERSION };
})();
