/* FLUX: Karosel modülü (After Effects)
 * Etkinlik fotoğraf ve videolarını sırayla ekrana getiren kart dizisi (atlıkarınca, şerit, kapak akışı, deste, yelpaze ...).
 *  - Her öğe tek prekomp: "FLUX Karosel · <ad>". İçinde "Kontrol" null'ı (ayarlar), "Sahne" null'ı (sığdırma ölçeği)
 *    ve her kart için bir 3D katman. Her medya kendi "Kart" prekompundadır: sonradan içine girip değiştirilebilir.
 *  - Medya: zaman çizelgesinde seçili katmanlar; yoksa Proje panelinde seçili dosyalar / klasör; o da yoksa numaralı boş kartlar.
 *  - Az medya varsa kartlar aynı prekompu yineleyerek çoğalır (tur boş görünmesin diye). Videolar kendi içinde döner.
 *  - Hareketin tamamı ifadelerle "İlerleme" değerine bağlıdır; "İlerleme"nin ifadesi kapatılırsa elle anahtar kare verilebilir.
 *  - Geometri kartın kendi piksellerindedir; Sahne ölçeği kompozisyonun genişlik / yüksekliğinden hesaplanır (her boyuta uyar).
 * Aynı geometri panelde js/prv-carousel.js içinde çizilir; ikisi tests/carousel ile karşılaştırılır.
 * Moraj.ext("carousel", ...): host.jsx'ten sonra yüklenir. ES3.
 */
Moraj.ext("carousel", function (AE, H) {
    var Fail = H.Fail, clamp = H.clamp;
    var N = function (v) { return AE.n(v); };
    function q(s) { return "\"" + String(s).replace(/\\/g, "\\\\").replace(/"/g, "\\\"") + "\""; }
    var KAPPA = 0.5523, MAXM = 40;
    // fit: kartın kompozisyona sığacağı oran [genişlik, yükseklik]
    var ITEMS = {
        cr_ring:  { nm: "Atlıkarınca",    fit: [0.62, 0.6] },
        cr_strip: { nm: "Yatay Şerit",    fit: [0.78, 0.74] },
        cr_vert:  { nm: "Dikey Şerit",    fit: [0.8, 0.62] },
        cr_cover: { nm: "Kapak Akışı",    fit: [0.62, 0.7] },
        cr_stack: { nm: "Deste",          fit: [0.74, 0.7] },
        cr_fan:   { nm: "Yelpaze",        fit: [0.6, 0.62] },
        cr_full:  { nm: "Tam Ekran",      fit: [1, 1] },
        cr_wall:  { nm: "Fotoğraf Duvarı", fit: [0.62, 0.3] }
    };
    var FMT = { port: [1080, 1920], land: [1920, 1080], four: [1080, 1350], sq: [1080, 1080] };
    var EASE = { soft: 1, spring: 2, sharp: 3, flow: 4 };

    // ------------------------------------------------------------------ İfadeler
    var K0 = "var K = thisComp.layer(\"Kontrol\");\nfunction c(n) { return K.effect(n)(1); }\n";
    // İlerleme: kaç kart geçildi (tam sayı = kart ortada bekliyor)
    function progExpr(id) {
        return "var h = Math.max(0, effect(\"Bekleme\")(1)), T = Math.max(0.05, effect(\"Geçiş Süresi\")(1)), sp = Math.max(0, effect(\"Hız\")(1)) / 100;\n" +
            "var A = Math.max(0, effect(\"Giriş Süresi\")(1)), t = Math.max(0, time - effect(\"Gecikme\")(1) - A * 0.6) * sp;\n" +
            "var k = Math.floor(t / (h + T)), f = Math.min(1, Math.max(0, (t - k * (h + T) - h) / T)), m = Math.round(effect(\"Geçiş Tipi\")(1)), e = f;\n" +
            (id === "cr_wall" ? "m = 4;\n" : "") +
            "if (m >= 4) { k = 0; e = t / (h + T); }\n" +
            "else if (f <= 0) { e = 0; } else if (f >= 1) { e = 1; }\n" +
            "else if (m === 2) { var g = function (x) { return 1 - Math.exp(-7 * x) * (Math.cos(8 * x) + 0.875 * Math.sin(8 * x)); }; e = g(f) / g(1); }\n" +
            "else if (m === 3) { e = f < 0.5 ? Math.pow(2, 20 * f - 10) / 2 : (2 - Math.pow(2, 10 - 20 * f)) / 2; }\n" +
            "else { e = f < 0.5 ? 4 * f * f * f : 1 - Math.pow(2 - 2 * f, 3) / 2; }\n" +
            (id === "cr_full" || id === "cr_wall" ? "k + e" :
                "var u = A > 0 ? Math.min(1, Math.max(0, (time - effect(\"Gecikme\")(1)) / (A * 1.4))) : 1;\nk + e - Math.pow(1 - u, 3)");
    }
    // Kart başına ortak: d = kartın ortaya uzaklığı (kart sayısı biriminde), sarmalı
    function headExpr(B, o) {
        var s = K0 + "var p = c(\"İlerleme\"), n = " + B.n + ", i = " + o.i + ", W = " + N(B.cw) + ", H = " + N(B.ch) + ";\n" +
            "var F = thisComp.layer(\"Sahne\").transform.scale[0] / 100, R = c(\"Ters Yön\") > 0.5 ? -1 : 1, G = c(\"Boşluk\") / 100 * Math.min(W, H);\n";
        if (B.id === "cr_wall") {
            s += "var rw = " + o.r + ", per = " + B.per + ", d = i - p * (rw % 2 ? -1 : 1) * R + (rw % 2 ? 0.5 : 0) + per / 2;\nd = d - per * Math.floor(d / per) - per / 2;\n";
        } else if (B.id === "cr_stack") {
            s += "var d = i - p + 1;\nd = d - n * Math.floor(d / n) - 1;\n";
        } else {
            s += "var d = i - p + n / 2;\nd = d - n * Math.floor(d / n) - n / 2;\n";
        }
        s += "var a = Math.abs(d), g = d < 0 ? -1 : 1, one = Math.min(1, a), rest = Math.max(0, a - 1);\n";
        // Giriş: kartlar ortadan dışa doğru sırayla gelir; Çıkış: sonda aynı yoldan gider
        s += "var A = Math.max(0, c(\"Giriş Süresi\")), Z = Math.max(0, c(\"Çıkış Süresi\"));\n" +
            "var u = A > 0 ? Math.min(1, Math.max(0, (time - c(\"Gecikme\") - Math.min(4, a) * 0.07) / A)) : (time >= c(\"Gecikme\") ? 1 : 0), E = 1 - Math.pow(1 - u, 3);\n" +
            "var v = Z > 0 ? Math.min(1, Math.max(0, (thisComp.duration - time - Math.min(4, a) * 0.05) / Z)) : 1; E = Math.min(E, 1 - Math.pow(1 - v, 3));\n";
        if (B.id === "cr_full") { s += "var fr = p - Math.floor(p), M = 4 * fr * (1 - fr);\n"; }
        return s;
    }
    var GEO = {
        cr_ring: { pos: "var b = d * Math.PI * 2 / n, Q = (W + G) / (2 * Math.tan(Math.PI / n));\nvar X = Math.sin(b) * Q * R, Y = 0, S = (1 - Math.cos(b)) * Q;\n",
            ry: "var b = d * 360 / n;\nif (Math.abs(b) > 90) { b += 180; }\n-b * R", dim: "(1 - Math.cos(d * Math.PI * 2 / n)) / 2" },
        cr_strip: { pos: "var X = g * R * (one * (W * 0.92 + G) + rest * (W * 0.84 + G)), Y = 0, S = 0;\n", sc: "1 - 0.16 * one", dim: "one" },
        cr_vert: { pos: "var X = 0, Y = g * R * (one * (H * 0.92 + G) + rest * (H * 0.84 + G)), S = 0;\n", sc: "1 - 0.16 * one", dim: "one" },
        cr_cover: { pos: "var X = g * R * (one * W * 0.6 + rest * W * 0.3 + a * G), Y = 0, S = one * W * 0.45 + rest * W * 0.12;\n",
            ry: "g * one * 52 * R", op: "Math.min(1, Math.max(0, 3.4 - a))", dim: "one * 0.8" },
        cr_stack: { pos: "var X, Y, S;\nif (d < 0) { X = -R * a * (thisComp.width / (2 * F) + W * 0.8); Y = a * H * 0.05; S = -a * W * 0.05; } else { X = 0; Y = -d * (H * 0.07 + G * 0.3); S = d * W * 0.18; }\n",
            rz: "d < 0 ? -R * a * 14 : 0", op: "d < 0 ? 1 : Math.min(1, Math.max(0, 3.6 - d))", dim: "d < 0 ? 0 : Math.min(1, d / 3)" },
        cr_fan: { pos: "var b = d * 13 * Math.PI / 180, Q = Math.max(H * 1.6, W * 2.6) + G * 2;\nvar X = Math.sin(b) * Q * R, Y = (1 - Math.cos(b)) * Q, S = a * W * 0.06;\n",
            rz: "d * 13 * R", sc: "1 - 0.1 * one", op: "Math.min(1, Math.max(0, 3.4 - a))", dim: "one" },
        cr_full: { pos: "var X = d * R * (W * (1 - 0.12 * M) + G * M), Y = 0, S = 0;\n", sc: "1 - 0.12 * M", dim: "one * M" },
        cr_wall: { pos: "var X = d * (W + G), Y = 0, S = 0;\n", dim: "0" }
    };
    function posExpr(B, o) {
        var ent = B.id === "cr_full" ? "" : "Y += (1 - E) * thisComp.height * 0.75 / F;\n";
        if (B.id === "cr_wall") { ent = "Y = " + N(o.r - (B.rows - 1) / 2) + " * (H + G) + (1 - E) * thisComp.height * 0.4 / F;\n"; }
        return headExpr(B, o) + GEO[B.id].pos + ent + "[X, Y, S + a * 0.5]";
    }

    // ------------------------------------------------------------------ Yardımcılar
    function ex(L, mn, e) { try { AE.tf(L, mn).expression = e; } catch (x) { } }
    function compName(base) {
        var nm = base, k = 2, used = true, i;
        while (used && k < 500) {
            used = false;
            for (i = 1; i <= app.project.numItems; i++) { if (app.project.item(i).name === nm) { used = true; break; } }
            if (used) { nm = base + " " + (k++); }
        }
        return nm;
    }
    function folder(nm, par) {
        try {
            var i, it;
            for (i = 1; !par && i <= app.project.numItems; i++) { it = app.project.item(i); if (it instanceof FolderItem && it.name === nm) { return it; } }
            it = app.project.items.addFolder(nm);
            if (par) { it.parentFolder = par; }
            return it;
        } catch (e) { return null; }
    }
    function clean(p, v) {
        try { if (p.expression) { p.expression = ""; } } catch (e0) { }
        try { while (p.numKeys > 0) { p.removeKey(1); } } catch (e1) { }
        try { p.setValue(v); } catch (e2) { }
    }
    function solidSrc(s) { try { return typeof SolidSource !== "undefined" && s.mainSource instanceof SolidSource; } catch (e) { return false; } }
    function okItem(s) {
        try {
            if (!s || (!(s instanceof FootageItem) && !(s instanceof CompItem))) { return false; }
            if (s instanceof CompItem && /^FLUX (Karosel|Kart)/.test(s.name)) { return false; }
            return !solidSrc(s) && s.hasVideo !== false && s.width > 0 && s.height > 0;
        } catch (e) { return false; }
    }
    function okLayer(L) {
        try {
            if (!L || L instanceof TextLayer || L instanceof ShapeLayer || AE.isCamLight(L) || L.nullLayer || L.adjustmentLayer || L.guideLayer || L.hasVideo === false) { return false; }
            return okItem(L.source);
        } catch (e) { return false; }
    }
    // Ad sırası: "foto 2" < "foto 10"
    function natural(a, b) {
        function key(s) { return String(s).toLowerCase().replace(/\d+/g, function (m) { while (m.length < 12) { m = "0" + m; } return m; }); }
        var x = key(a.name), y = key(b.name);
        return x < y ? -1 : x > y ? 1 : 0;
    }
    // Proje panelinde seçili dosyalar; klasör seçiliyse içindekiler
    function fromProject(comp) {
        var out = [], i, sel = [];
        function add(it, depth) {
            var j;
            if (!it || it === comp || depth > 6) { return; }
            if (it instanceof FolderItem) { for (j = 1; j <= it.numItems; j++) { add(it.item(j), depth + 1); } return; }
            if (!okItem(it) || (depth > 0 && it instanceof CompItem)) { return; }
            for (j = 0; j < out.length; j++) { if (out[j] === it) { return; } }
            out.push(it);
        }
        try { sel = app.project.selection || []; } catch (e) { sel = []; }
        for (i = 0; i < sel.length; i++) { add(sel[i], 0); }
        out.sort(natural);
        return out;
    }

    // ------------------------------------------------------------------ Kart prekompu
    var PAL = [[[0.67, 0.86, 0.24], [0.14, 0.34, 0.2]], [[0.98, 0.62, 0.36], [0.5, 0.13, 0.3]], [[0.45, 0.72, 1], [0.13, 0.2, 0.52]], [[0.96, 0.8, 0.42], [0.55, 0.3, 0.1]], [[0.72, 0.62, 1], [0.24, 0.14, 0.46]], [[0.42, 0.88, 0.78], [0.06, 0.3, 0.36]]];
    function placeholder(B, C, i) {
        var w = B.cw, h = B.ch, m = Math.min(w, h), c = PAL[i % PAL.length], nm, X;
        var bg = C.layers.addSolid(c[1], "Zemin", w, h, 1, C.duration);
        try {
            nm = AE.addFx(bg, "ADBE Ramp", "FLUX Gradyan");
            var S = [["ADBE Ramp-0001", /start of ramp/i, [w * 0.15, 0]], ["ADBE Ramp-0002", /start colou?r/i, AE.c4(c[0])], ["ADBE Ramp-0003", /end of ramp/i, [w * 0.85, h]], ["ADBE Ramp-0004", /end colou?r/i, AE.c4(c[1])]];
            for (var k = 0; k < S.length; k++) { var p = AE.fxq(bg, nm, S[k][0], S[k][1]); if (p) { p.setValue(S[k][2]); } }
        } catch (e) { }
        X = AE.newText(C, String(i + 1), Math.round(m * 0.34), [1, 1, 1], "Numara");
        try { AE.tf(X, "ADBE Position").setValue([w / 2, h / 2 + m * 0.06]); } catch (e1) { }
        X = AE.newText(C, B.en ? "Drop a photo or video here" : "Buraya foto ya da video koy", Math.round(m * 0.05), [1, 1, 1], "Yer Tutucu");
        try { AE.tf(X, "ADBE Position").setValue([w / 2, h / 2 + m * 0.2]); AE.tf(X, "ADBE Opacity").setValue(80); } catch (e2) { }
        try { bg.moveToEnd(); } catch (e3) { }
    }
    // Medyayı karta yerleştir: kartı doldurur (taşan kısım kırpılır), video ise kendi içinde döner, sesi kapalıdır
    function fill(B, C, M) {
        var X = null, F = M.layer, src = M.item, a = 0, b = 0, own = false;
        if (F) {
            try { F.copyToComp(C); X = C.layer(1); } catch (e0) { X = null; }
            own = !!X;
        }
        if (!X) { X = C.layers.add(src); }
        try { X.parent = null; } catch (e1) { }
        try { if (X.threeDLayer) { X.threeDLayer = false; } } catch (e2) { }
        try { X.enabled = true; } catch (e3) { }
        try { if (X.hasAudio && X.audioEnabled) { X.audioEnabled = false; B.mute = true; } } catch (e4) { }
        var sw = src.width, sh = src.height, pa = 1;
        try { pa = src.pixelAspect || 1; } catch (e5) { }
        var s = Math.max(B.cw / (sw * pa), B.ch / sh) * 100;
        clean(AE.tf(X, "ADBE Anchor Point"), [sw / 2, sh / 2]);
        clean(AE.tf(X, "ADBE Position"), [B.cw / 2, B.ch / 2]);
        clean(AE.tf(X, "ADBE Scale"), [s, s]);
        clean(AE.tf(X, "ADBE Rotate Z"), 0);
        clean(AE.tf(X, "ADBE Opacity"), 100);
        // Zamanlama
        var still = false, sd = 0;
        try { sd = Number(src.duration) || 0; } catch (e6) { }
        try { still = src instanceof FootageItem && src.mainSource.isStill === true; } catch (e7) { }
        if (!(sd > 0)) { still = true; }
        if (still) {
            try { X.startTime = 0; X.inPoint = 0; X.outPoint = C.duration; } catch (e8) { }
            return X;
        }
        try {
            if (own) { a = clamp(X.inPoint - X.startTime, 0, sd); b = clamp(X.outPoint - X.startTime, 0, sd); }
            if (!(b - a > 0.1)) { a = 0; b = sd; }
            var plain = !X.timeRemapEnabled && (!own || Math.abs((X.stretch || 100) - 100) < 0.01);
            if (plain && b - a < C.duration - 0.02 && X.canSetTimeRemapEnabled !== false) {
                X.startTime = 0;
                X.timeRemapEnabled = true;
                X.property("ADBE Time Remapping").expression = "var a = " + N(a) + ", b = " + N(Math.max(a + 0.05, b - 1 / B.fr)) + ";\na + (time % (b - a))";
                X.inPoint = 0; X.outPoint = C.duration;
            } else { X.startTime = X.startTime - X.inPoint; }
        } catch (e9) { B.warns.push("CR_LOOP"); }
        return X;
    }

    // ------------------------------------------------------------------ Kart katmanı: köşe maskesi, çerçeve, karartma, gölge
    function rrShape(w, h, r) {
        var c = r * KAPPA, sh = new Shape();
        sh.vertices = [[r, 0], [w - r, 0], [w, r], [w, h - r], [w - r, h], [r, h], [0, h - r], [0, r]];
        sh.inTangents = [[-c, 0], [0, 0], [0, -c], [0, 0], [c, 0], [0, 0], [0, c], [0, 0]];
        sh.outTangents = [[0, 0], [c, 0], [0, 0], [0, c], [0, 0], [-c, 0], [0, 0], [0, -c]];
        sh.closed = true;
        return sh;
    }
    function fxSet(L, nm, list) {
        for (var i = 0; i < list.length; i++) {
            try {
                var p = AE.fxq(L, nm, list[i][0], list[i][1]);
                if (!p) { continue; }
                if (list[i][2] === "max") { if (p.hasMax) { p.setValue(p.maxValue); } } else if (list[i][2] !== null) { p.setValue(list[i][2]); }
                if (list[i][3]) { p.expression = list[i][3]; }
            } catch (e) { }
        }
    }
    function cardLayer(B, src, o) {
        var L = B.C.layers.add(src), g = GEO[B.id], hd = headExpr(B, o), full = B.id === "cr_full";
        L.name = "Kart " + (o.no + 1);
        L.threeDLayer = true;
        L.parent = B.Sahne;
        AE.tf(L, "ADBE Anchor Point").setValue([B.cw / 2, B.ch / 2, 0]);
        AE.tf(L, "ADBE Position").setValue([0, 0, 0]);
        AE.tf(L, "ADBE Scale").setValue([100, 100, 100]);
        try { AE.tf(L, "ADBE Orientation").setValue([0, 0, 0]); } catch (e0) { }
        ex(L, "ADBE Position", posExpr(B, o));
        if (g.sc) { ex(L, "ADBE Scale", hd + "var s = 100 * (" + g.sc + ");\n[s, s, s]"); }
        if (g.ry) { ex(L, "ADBE Rotate Y", hd + g.ry); }
        if (g.rz) { ex(L, "ADBE Rotate Z", hd + g.rz); }
        ex(L, "ADBE Opacity", hd + "100 * Math.min(1, E * " + (full ? "1" : "2.5") + ") * (" + (g.op || "1") + ")");
        try { L.motionBlur = true; L.label = 9; } catch (e1) { }
        // Köşe
        try {
            var m = L.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
            m.name = "Köşe";
            var mp = m.property("ADBE Mask Shape");
            mp.setValue(rrShape(B.cw, B.ch, Math.min(B.cw, B.ch) * B.S.rad / 100));
            mp.expression = (full ? hd : K0) + "var w = " + N(B.cw) + ", h = " + N(B.ch) + ", r = Math.min(w, h) * Math.min(50, Math.max(0, c(\"Köşe\"))) / 100" + (full ? " * Math.min(1, M * 3)" : "") + ", k = r * " + KAPPA + ";\n" +
                "createPath([[r, 0], [w - r, 0], [w, r], [w, h - r], [w - r, h], [r, h], [0, h - r], [0, r]], [[-k, 0], [0, 0], [0, -k], [0, 0], [k, 0], [0, 0], [0, k], [0, 0]], [[0, 0], [k, 0], [0, 0], [0, k], [0, 0], [-k, 0], [0, 0], [0, -k]], true)";
        } catch (e2) { B.warns.push("CR_MASK"); }
        // Çerçeve (maske boyunca çizgi)
        try {
            var st = AE.addFx(L, "ADBE Stroke", "FLUX Çerçeve");
            fxSet(L, st, [["ADBE Stroke-0010", /^all masks$/i, 1], ["ADBE Stroke-0002", /^(colou?r|renk)$/i, null, K0 + "c(\"Çerçeve Rengi\")"],
                ["ADBE Stroke-0003", /^brush size$/i, null, K0 + "Math.min(50, Math.max(0, c(\"Çerçeve\")) * 2)"], ["ADBE Stroke-0004", /^brush hardness$/i, "max"],
                ["ADBE Stroke-0005", /^(opacity|opaklık)$/i, null, (full ? hd : K0) + "c(\"Çerçeve\") > 0 ? " + (full ? "value * Math.min(1, M * 3)" : "value") + " : 0"]]);
        } catch (e3) { }
        // Yan kartların karartması
        try {
            var tn = AE.addFx(L, "ADBE Tint", "FLUX Karartma");
            fxSet(L, tn, [["ADBE Tint-0001", /^map black to$/i, [0, 0, 0, 1]], ["ADBE Tint-0002", /^map white to$/i, [0, 0, 0, 1]],
                ["ADBE Tint-0003", /^amount to tint$/i, 0, hd + "Math.min(100, Math.max(0, c(\"Yan Karartma\"))) * (" + g.dim + ")"]]);
        } catch (e4) { }
        // Gölge
        try {
            var ds = AE.addFx(L, "ADBE Drop Shadow", "FLUX Gölge"), mm = Math.min(B.cw, B.ch);
            fxSet(L, ds, [["ADBE Drop Shadow-0002", /^(opacity|opaklık)$/i, 0, K0 + "Math.min(100, Math.max(0, c(\"Gölge\"))) * 2.55"], ["ADBE Drop Shadow-0003", /^direction$/i, 180],
                ["ADBE Drop Shadow-0004", /^distance$/i, Math.round(mm * 0.025)], ["ADBE Drop Shadow-0005", /^softness$/i, Math.round(mm * 0.11)]]);
        } catch (e5) { }
        return L;
    }
    // Bulanık arka plan: ortadaki kartın büyütülmüş bulanık hâli
    function backdrop(B, src, i, m) {
        var L = B.C.layers.add(src), nm, s;
        L.name = "Arka Plan " + (i + 1);
        s = Math.max(B.W / B.cw, B.H / B.ch) * 118;
        AE.tf(L, "ADBE Position").setValue([B.W / 2, B.H / 2]);
        AE.tf(L, "ADBE Scale").setValue([s, s]);
        ex(L, "ADBE Position", "[thisComp.width / 2, thisComp.height / 2]");
        ex(L, "ADBE Scale", "var s = Math.max(thisComp.width / " + N(B.cw) + ", thisComp.height / " + N(B.ch) + ") * 118;\n[s, s]");
        ex(L, "ADBE Opacity", K0 + "var m = " + m + ", d = " + i + " - c(\"İlerleme\") + m / 2;\nd = Math.abs(d - m * Math.floor(d / m) - m / 2);\n" +
            "100 * " + (m < 2 ? "1" : "Math.min(1, Math.max(0, (1 - d) * 2))") + " * Math.min(1, Math.max(0, (time - c(\"Gecikme\")) / 0.6))");
        try {
            nm = AE.addFx(L, "ADBE Tint", "FLUX Karartma");
            fxSet(L, nm, [["ADBE Tint-0001", /^map black to$/i, [0, 0, 0, 1]], ["ADBE Tint-0002", /^map white to$/i, [0, 0, 0, 1]], ["ADBE Tint-0003", /^amount to tint$/i, 42]]);
        } catch (e) { }
        try {
            nm = AE.addFx(L, "ADBE Gaussian Blur 2", "FLUX Yumuşatma");
            fxSet(L, nm, [["ADBE Gaussian Blur 2-0003", /repeat edge/i, 1], ["ADBE Gaussian Blur 2-0001", /^blurriness$/i, Math.round(Math.min(B.cw, B.ch) * 0.07)]]);
        } catch (e1) { }
        try { L.label = 0; } catch (e2) { }
        L.moveToEnd();
        return L;
    }

    // ------------------------------------------------------------------ Ayarlar
    function num(v, d, a, b) { v = Number(v); return isFinite(v) && v !== null ? clamp(v, a, b) : d; }
    function spec(P) {
        var C = P.car || {};
        return { fmt: FMT[String(C.fmt)] ? String(C.fmt) : "four", cnt: Math.round(num(C.cnt, 6, 2, 20)), size: num(C.size, 100, 20, 200), gap: num(C.gap, 6, -40, 100), rad: num(C.rad, 5, 0, 50),
            bw: num(C.bw, 0, 0, 25), bc: String(C.bc || "#FFFFFF"), sh: num(C.sh, 40, 0, 100), ease: EASE[String(C.ease)] || 1, hold: num(C.hold, 1.4, 0, 20), tr: num(C.tr, 0.9, 0.1, 10),
            spd: num(C.spd, 100, 10, 400), delay: num(C.delay, 0, 0, 30), intro: num(C.intro, 0.9, 0, 5), out: num(C.out, 0, 0, 5), rev: String(C.dir) === "ltr", dim: num(C.dim, 35, 0, 100),
            tilt: num(C.tilt, 0, -60, 60), ang: num(C.ang, 0, -90, 90), bg: String(C.bg) === "blur" };
    }
    function controls(L, S) {
        var names = [];
        function sl(nm, v) { AE.slider(L, nm, v); names.push(nm); }
        sl("Hız", S.spd); sl("Bekleme", S.hold); sl("Geçiş Süresi", S.tr); sl("Gecikme", S.delay);
        sl("Geçiş Tipi", S.ease); sl("Giriş Süresi", S.intro); sl("Çıkış Süresi", S.out);
        var e = AE.fx(L).addProperty("ADBE Checkbox Control");
        e.name = "Ters Yön";
        AE.fxp(L, "Ters Yön", "ADBE Checkbox Control-0001", /checkbox|onay/i).setValue(S.rev ? 1 : 0);
        names.push("Ters Yön");
        sl("Ölçek", S.size); sl("Boşluk", S.gap); sl("Köşe", S.rad); sl("Çerçeve", S.bw);
        AE.colorCtl(L, "Çerçeve Rengi", AE.rgb(S.bc, [1, 1, 1])); names.push("Çerçeve Rengi");
        sl("Gölge", S.sh); sl("Yan Karartma", S.dim); sl("Eğim", S.tilt); sl("Açı", S.ang);
        return names;
    }

    return function (comp, P, warns, list) {
        var id = String(P.id || ""), it = ITEMS[id], i, r;
        if (!it) { throw new Fail("UNKNOWN", P.id); }
        var W = comp.width, Hh = comp.height, fr = 30, S = spec(P);
        try { fr = comp.frameRate || 30; } catch (e0) { }
        // Medya
        var med = [], feet = [], locked = 0, all;
        for (i = 0; list && i < list.length; i++) {
            if (!okLayer(list[i])) { continue; }
            if (list[i].locked) { locked++; continue; }
            feet.push(list[i]);
        }
        feet.sort(function (a, b) { return a.index - b.index; });
        for (i = 0; i < feet.length; i++) { med.push({ layer: feet[i], item: feet[i].source, name: feet[i].name }); }
        if (locked) { warns.push("CR_LOCKED"); }
        if (!med.length) {
            all = fromProject(comp);
            for (i = 0; i < all.length; i++) { med.push({ layer: null, item: all[i], name: all[i].name }); }
        }
        if (med.length > MAXM) { med = med.slice(0, MAXM); feet = feet.slice(0, MAXM); warns.push("CR_MAX"); }
        var empty = !med.length, m = empty ? S.cnt : med.length;
        // Zaman: seçili katmanların başı ya da zaman imleci; kompozisyonun sonuna kadar
        var t0 = 0;
        if (feet.length) { t0 = comp.duration; for (i = 0; i < feet.length; i++) { t0 = Math.min(t0, feet[i].inPoint, feet[i].outPoint); } }
        else { t0 = Number(comp.time) || 0; }
        t0 = clamp(t0, 0, comp.duration);
        if (comp.duration - t0 < Math.min(1, comp.duration)) { t0 = 0; }
        var dur = Math.max(1 / fr, comp.duration - t0);

        var B = { id: id, S: S, W: W, H: Hh, fr: fr, warns: warns, en: String(P.lang) === "en" };
        var f = id === "cr_full" ? [W, Hh] : FMT[S.fmt], hi = id !== "cr_full" && id !== "cr_wall" && Math.max(W, Hh) > 2600 ? 2 : 1;
        B.cw = f[0] * hi; B.ch = f[1] * hi;
        var F = id === "cr_full" ? 1 : Math.min(W * it.fit[0] / B.cw, Hh * it.fit[1] / B.ch) * Math.max(0.05, S.size / 100);
        var g = S.gap / 100 * Math.min(B.cw, B.ch), need;
        // Sarma ekran dışında olsun diye gereken en az kart
        if (id === "cr_ring") { need = 8; }
        else if (id === "cr_strip") { need = 2 * Math.ceil((W / (2 * F) + B.cw / 2) / Math.max(B.cw * 0.2, B.cw * 0.84 + g)) + 2; }
        else if (id === "cr_vert") { need = 2 * Math.ceil((Hh / (2 * F) + B.ch / 2) / Math.max(B.ch * 0.2, B.ch * 0.84 + g)) + 2; }
        else if (id === "cr_stack") { need = 5; }
        else if (id === "cr_full") { need = 3; }
        else if (id === "cr_wall") {
            B.rows = Math.min(7, Math.max(3, Math.ceil(Hh * 1.18 / ((B.ch + g) * F))));
            B.per = Math.min(16, Math.max(4, Math.ceil(W * 1.3 / ((B.cw + g) * F)) + 2));
            need = 1;
        } else { need = 8; }
        need = Math.min(need, 24);
        var reps = Math.max(1, Math.ceil(need / m));
        B.n = m * reps;

        var fol = folder("FLUX", null), sub = folder(compName("Karosel · " + it.nm), fol) || fol;
        var pc = app.project.items.addComp(compName("FLUX Karosel · " + it.nm), W, Hh, comp.pixelAspect || 1, dur, fr);
        if (fol) { try { pc.parentFolder = fol; } catch (e1) { } }
        try { pc.motionBlur = true; } catch (e2) { }
        B.C = pc;
        // Kart prekompları
        var cards = [], c;
        for (i = 0; i < m; i++) {
            c = app.project.items.addComp(compName("FLUX Kart " + (i + 1) + (empty ? "" : " · " + String(med[i].name).substr(0, 40))), B.cw, B.ch, 1, dur, fr);
            if (sub) { try { c.parentFolder = sub; } catch (e3) { } }
            if (empty) { placeholder(B, c, i); } else { fill(B, c, med[i]); }
            cards.push(c);
        }
        var K = pc.layers.addNull();
        K.name = "Kontrol";
        try { K.label = 2; } catch (e4) { }
        AE.tf(K, "ADBE Position").setValue([W / 2, Hh / 2]);
        var ctl = controls(K, S);
        AE.slider(K, "İlerleme", 0);
        AE.fxp(K, "İlerleme", "ADBE Slider Control-0001", /slider|kaydırıcı/i).expression = progExpr(id);

        var Sa = pc.layers.addNull();
        Sa.name = "Sahne"; Sa.threeDLayer = true;
        try { Sa.label = 2; } catch (e5) { }
        AE.tf(Sa, "ADBE Anchor Point").setValue([0, 0, 0]);
        AE.tf(Sa, "ADBE Position").setValue([W / 2, Hh / 2, 0]);
        ex(Sa, "ADBE Position", "[thisComp.width / 2, thisComp.height / 2" + (id === "cr_stack" ? " + thisComp.height * 0.04" : "") + ", 0]");
        ex(Sa, "ADBE Scale", K0 + "var s = 100 * " + (id === "cr_full" ? "Math.max(thisComp.width / " + N(B.cw) + ", thisComp.height / " + N(B.ch) + ")" :
            "Math.min(thisComp.width * " + N(it.fit[0]) + " / " + N(B.cw) + ", thisComp.height * " + N(it.fit[1]) + " / " + N(B.ch) + ")") + " * Math.max(0.05, c(\"Ölçek\") / 100);\n[s, s, s]");
        ex(Sa, "ADBE Rotate X", K0 + "c(\"Eğim\")");
        ex(Sa, "ADBE Rotate Z", K0 + "c(\"Açı\")");
        B.Sahne = Sa;

        var no = 0;
        if (id === "cr_wall") {
            for (r = 0; r < B.rows; r++) {
                for (i = 0; i < B.per; i++) { cardLayer(B, cards[(i + r * Math.max(1, Math.round(m / B.rows + 0.5))) % m], { i: i, r: r, no: no++ }); }
            }
        } else {
            for (i = B.n - 1; i >= 0; i--) { cardLayer(B, cards[i % m], { i: i, no: i }); }
            if (S.bg && id !== "cr_full") { for (i = 0; i < m; i++) { backdrop(B, cards[i], i, m); } }
        }
        try { Sa.moveToBeginning(); K.moveToBeginning(); } catch (e6) { }
        for (i = 0; i < ctl.length; i++) { try { AE.fx(K).property(ctl[i]).property(1).addToMotionGraphicsTemplateAs(pc, ctl[i]); } catch (e7) { } }

        // Ana kompozisyon
        var L = comp.layers.add(pc);
        try { L.startTime = t0; } catch (e8) { }
        if (feet.length) {
            try { L.moveBefore(feet[0]); } catch (e9) { L.moveToBeginning(); }
            for (i = 0; i < feet.length; i++) { try { feet[i].remove(); } catch (e10) { try { feet[i].enabled = false; } catch (e11) { } } }
            warns.push("CR_MOVED");
        } else {
            L.moveToBeginning();
            if (empty) { warns.push("CR_EMPTY"); }
        }
        try { L.label = 9; L.motionBlur = true; } catch (e12) { }
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e13) { } }
        try { L.selected = true; } catch (e14) { }
        if (B.mute) { warns.push("CR_MUTE"); }
        // Bir tur kompozisyona sığmıyorsa söyle
        if (!empty && id !== "cr_wall" && S.delay + S.intro * 0.6 + (m * (S.hold + S.tr) - S.tr) / (S.spd / 100) > dur + 0.05) { warns.push("CR_LONG"); }
        return m;
    };
});
