/* FLUX — Sayaç modülü (After Effects)
 * Sayı sayaçları, kronometre, geri sayım, reklam süre çubuğu.
 * Her öğe tek bir ön-kompozisyon (precomp) olarak eklenir; içindeki "Kontrol" null'ındaki
 * Expression Control'ler (Başlangıç, Bitiş, Süre, Ondalık, Renk 1, Yazı Rengi) her şeyi ifadeyle sürer.
 */
Moraj.ext("counter", function (AE, H) {
    var Fail = H.Fail, clamp = H.clamp;
    var NAMES = { ct_basic: "Sayaç", ct_label: "Etiketli Sayaç", ct_price: "Fiyat", ct_percent: "Yüzde Halkası", ct_rating: "Puan",
        ct_timer: "Kronometre", ct_countdown: "Geri Sayım", ct_progress: "Reklam Süre Çubuğu",
        ms_area: "Alan", ms_height: "Yükseklik", ms_floors: "Kat Sayısı", ms_dist: "Mesafe", ms_price: "m² Fiyatı" };
    // presets.js -> counter ile aynı varsayılanlar
    var DEF = {
        ct_basic: { from: 0, to: 38535 },
        ct_label: { from: 0, to: 576, label: "GÖRÜNTÜLENME", labelEn: "VIEWS" },
        ct_price: { from: 0, to: 99, label: "Temel Paket", labelEn: "Basic Plan", pre: "₺", preEn: "$" },
        ct_percent: { from: 0, to: 87, suf: "%" },
        ct_rating: { from: 0, to: 4.6, dec: 1 },
        ct_timer: { from: 0, to: 5 },
        ct_countdown: { from: 10, to: 0 },
        ct_progress: { from: 0, to: 5, label: "Sponsorlu bölüm", labelEn: "Sponsored segment" },
        // Ölçüler: label = başlık, unit = birim (yazı katmanı "Birim", Özelleştir'den değişir)
        ms_area: { from: 0, to: 1250, label: "TOPLAM ALAN", labelEn: "TOTAL AREA", unit: "m²" },
        ms_height: { from: 0, to: 96, label: "YÜKSEKLİK", labelEn: "HEIGHT", unit: "m" },
        ms_floors: { from: 0, to: 32, label: "", unit: "KAT", unitEn: "FLOORS" },
        ms_dist: { from: 0, to: 2.4, dec: 1, label: "MESAFE", labelEn: "DISTANCE", unit: "km" },
        ms_price: { from: 0, to: 45000, label: "BAŞLANGIÇ FİYATI", labelEn: "STARTING FROM", pre: "₺", preEn: "$", unit: "/ m²" }
    };
    var KON = "thisComp.layer(\"Kontrol\")";
    var CAP = 0.358; // varsayılan: büyük harf / rakam yüksekliğinin yarısı (em); gerçek değer seçilen fonttan (AE.fontCap)

    function num(v, d) { var n = Number(v); return (v === null || v === undefined || v === "" || isNaN(n)) ? d : n; }
    function str(v, d) { return (v === null || v === undefined) ? d : String(v); }
    function eff(nm) { return KON + ".effect(" + AE.q(nm) + ")(1)"; }
    function effV(nm) { return eff(nm) + ".value"; }

    // ES3 tarafında da aynı biçimlendirme (ilk metin değeri için)
    function fmt(v, n, sep, dp) {
        var s = Math.abs(v).toFixed(n), p = s.split("."), i = p[0], o = "";
        while (i.length > 3) { o = sep + i.substr(i.length - 3) + o; i = i.substr(0, i.length - 3); }
        o = i + o;
        return (v < 0 && Number(s) !== 0 ? "-" : "") + o + (n > 0 ? dp + p[1] : "");
    }
    function pad2(n) { return (n < 10 ? "0" : "") + n; }

    // ---- İfade parçaları ----
    var FMT_FN = "function fmt(v, n, sep, dp) {\n" +
        "    var s = Math.abs(v).toFixed(n), p = s.split(\".\"), i = p[0], o = \"\";\n" +
        "    while (i.length > 3) { o = sep + i.substr(i.length - 3) + o; i = i.substr(0, i.length - 3); }\n" +
        "    o = i + o;\n" +
        "    return (v < 0 && Number(s) !== 0 ? \"-\" : \"\") + o + (n > 0 ? dp + p[1] : \"\");\n" +
        "}\n";
    // Sayma değeri: ease-out expo, gecikme sonrası başlar, sonda sabit kalır
    function valExpr(delay) {
        return "var a = " + effV("Başlangıç") + ", b = " + effV("Bitiş") + ";\n" +
            "var d = Math.max(0.01, " + effV("Süre") + ");\n" +
            "var t = Math.min(Math.max((time - " + AE.n(delay) + ") / d, 0), 1);\n" +
            "var e = t >= 1 ? 1 : (1 - Math.pow(2, -10 * t)) / (1 - Math.pow(2, -10));\n" +
            "var v = a + (b - a) * e;\n";
    }
    function guideText(nm, lit) {
        return "var " + nm + " = " + AE.q(lit) + ";\n" +
            "try { " + nm + " = \"\" + thisComp.layer(" + AE.q(nm === "pre" ? "Ön Ek" : "Son Ek") + ").text.sourceText; } catch (err) { }\n" +
            "if (/^\\s*$/.test(" + nm + ")) { " + nm + " = \"\"; }\n";
    }
    // cust2: binlik ayracı da kılavuz yazı katmanından ("Binlik Ayracı"; boş = ayraç yok). Ondalık işareti ayraçtan türetilir.
    function sepText(B) {
        return "var sep = " + AE.q(B.sep) + ";\n" +
            "try { sep = \"\" + thisComp.layer(\"Binlik Ayracı\").text.sourceText; } catch (err) { }\n" +
            "if (sep.length > 3) { sep = sep.substr(0, 3); }\n" +
            "var dp = sep === \",\" ? \".\" : (sep === \".\" ? \",\" : " + AE.q(B.dp) + ");\n";
    }
    function numberExpr(B, delay) {
        return FMT_FN + valExpr(delay) +
            "var n = Math.round(Math.min(Math.max(" + effV("Ondalık") + ", 0), 6));\n" +
            guideText("pre", B.pre) + guideText("suf", B.suf) + sepText(B) +
            "pre + fmt(v, n, sep, dp) + suf";
    }
    // Süre sayaçları için doğrusal (gerçek zamanlı) ilerleme
    function linExpr(delay) {
        return "var a = " + effV("Başlangıç") + ", b = " + effV("Bitiş") + ";\n" +
            "var d = Math.max(0.01, " + effV("Süre") + ");\n" +
            "var t = Math.min(Math.max((time - " + AE.n(delay) + ") / d, 0), 1);\n" +
            "var r = a + (b - a) * t;\n";
    }
    var PAD_FN = "function p2(x) { return (x < 10 ? \"0\" : \"\") + x; }\n";

    // ---- Katman yardımcıları ----
    function txt(B, str0, size, nm, o) {
        o = o || {};
        // Font: rakamlar ve gövde ZT Hakimi (body); başlık Menda → Hakimi (head). Arial yok.
        var role = o.role || "body", wt = o.w || (o.light ? 500 : 700);
        var X = AE.newText(B.pc, str0, size, B.ink, nm, role, wt), p = X.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value;
        try { td.tracking = o.track || 0; } catch (e3) { }
        try { td.justification = o.left ? ParagraphJustification.LEFT_JUSTIFY : ParagraphJustification.CENTER_JUSTIFY; } catch (e4) { }
        try { td.applyFill = true; td.fillColor = o.acc ? B.acc : B.ink; } catch (e5) { }
        var fontNm = "";
        try { p.setValue(td); fontNm = p.value.font; } catch (e6) { }
        var cap = AE.fontCap ? AE.fontCap(fontNm) : CAP;
        // Bağlantı noktası: yazının dikey ortası (ölçek ortadan olsun)
        AE.tf(X, "ADBE Anchor Point").setValue([0, -cap * size, 0]);
        AE.pos(X).setValue([o.x === undefined ? B.cx : o.x, o.y === undefined ? (o.base === undefined ? B.cy : o.base - cap * size) : o.y]);
        // Renk Kontrol'den: Fill efekti
        try {
            var fnm = AE.addFx(X, "ADBE Fill", "Renk");
            AE.fxp(X, fnm, "ADBE Fill-0002", /colou?r|renk/i).expression = o.colExpr || eff(o.acc ? "Renk 1" : "Yazı Rengi");
        } catch (e7) { }
        try { X.label = 9; } catch (e8) { }
        B.texts.push(X);
        return X;
    }
    function srcText(X) { return X.property("ADBE Text Properties").property("ADBE Text Document"); }
    function shapeL(B, nm, pos) {
        var S = B.pc.layers.addShape();
        S.name = AE.layerName(B.pc, nm);
        AE.tf(S, "ADBE Anchor Point").setValue([0, 0, 0]);
        AE.pos(S).setValue(pos || [B.cx, B.cy]);
        try { S.label = 9; } catch (e) { }
        return S;
    }
    // n: 1 = vurgu (Renk 1), 2 = yazı rengi
    function colFill(B, S, g, n, op) {
        var ii = AE.sFill(S, g, n === 1 ? B.acc : B.ink, op);
        AE.gi(S, g, ii).property("ADBE Vector Fill Color").expression = eff(n === 1 ? "Renk 1" : "Yazı Rengi");
        return ii;
    }
    function colStroke(B, S, g, n, w, op) {
        var ii = AE.sStroke(S, g, n === 1 ? B.acc : B.ink, w, op);
        AE.gi(S, g, ii).property("ADBE Vector Stroke Color").expression = eff(n === 1 ? "Renk 1" : "Yazı Rengi");
        return ii;
    }
    // Giriş animasyonları (anahtarlar precomp içinde, 0'dan başlar)
    function pop(L, t, d, from) {
        AE.keys(AE.tf(L, "ADBE Scale"), [[t, [from, from, 100]], [t + d, [100, 100, 100]]], "kin");
        AE.keys(AE.tf(L, "ADBE Opacity"), [[t, 0], [t + d * 0.6, 100]], "easy");
    }
    function fadeUp(L, t, d, dy) {
        var p = AE.pos(L), v = p.value;
        AE.keys(p, [[t, [v[0], v[1] + dy]], [t + d, [v[0], v[1]]]], "kin");
        AE.keys(AE.tf(L, "ADBE Opacity"), [[t, 0], [t + d * 0.7, 100]], "easy");
    }
    // Ön ek / son ek: görünmeyen (kılavuz) yazı katmanları, sayaç ifadesi bunları okur
    function guides(B) {
        var k = B.k;
        var A = txt(B, B.pre, 40 * k, "Ön Ek", { left: true, light: true, x: 40 * k, y: 60 * k });
        var Z = txt(B, B.suf, 40 * k, "Son Ek", { left: true, light: true, x: 40 * k, y: 115 * k });
        var Y = txt(B, B.sep, 40 * k, "Binlik Ayracı", { left: true, light: true, x: 40 * k, y: 170 * k });
        try { A.guideLayer = true; } catch (e1) { }
        try { Z.guideLayer = true; } catch (e2) { }
        try { Y.guideLayer = true; } catch (e3) { }
        B.edit.push(A, Z, Y);
    }
    // cust2: zemin (arka halka / boş çubuk) rengi ayrı kontrol
    function zemin(B, col) {
        AE.colorCtl(B.K, "Zemin Rengi", col); B.ctl.push("Zemin Rengi");
        return eff("Zemin Rengi");
    }
    // cust2: zaman biçimi (Biçim sürgüsü: 0 / 1 / 2)
    function bicim(B, def) { AE.slider(B.K, "Biçim", def || 0); B.ctl.push("Biçim"); }
    function sliders(B, list) {
        for (var i = 0; i < list.length; i++) { AE.slider(B.K, list[i][0], list[i][1]); B.ctl.push(list[i][0]); }
    }
    function colors(B, acc) {
        if (acc) { AE.colorCtl(B.K, "Renk 1", B.acc); B.ctl.push("Renk 1"); }
        AE.colorCtl(B.K, "Yazı Rengi", B.ink); B.ctl.push("Yazı Rengi");
    }
    function bigNumber(B, size, y, delay, o) {
        o = o || {};
        o.y = y;
        var X = txt(B, B.pre + fmt(B.to, B.dec, B.sep, B.dp) + B.suf, size, "Sayı", o);
        srcText(X).expression = numberExpr(B, delay);
        return X;
    }
    function numCtl(B, dec) {
        sliders(B, [["Başlangıç", B.from], ["Bitiş", B.to], ["Süre", B.dur], ["Ondalık", dec]]);
    }
    // Halka (arka halka + ilerleyen ön halka); trimExpr ön halkanın Trim End'i
    function ring(B, D, w, trimExpr) {
        var S = shapeL(B, "Halka");
        var g0 = AE.grp(S, "Arka Halka");
        AE.sEllipse(S, g0, [D, D]);
        var zi = colStroke(B, S, g0, 1, w, 20);
        try { AE.gi(S, g0, zi).property("ADBE Vector Stroke Color").expression = zemin(B, B.acc); } catch (eZ) { }
        var g1 = AE.grp(S, "Halka");
        AE.sEllipse(S, g1, [D, D]);
        colStroke(B, S, g1, 1, w);
        var ti = AE.sTrim(S, g1);
        AE.trimP(S, g1, ti, "end").expression = trimExpr;
        return S;
    }

    // ==================================================================
    var IT = {};
    IT.ct_basic = function (B) {
        colors(B, false);
        numCtl(B, B.dec);
        guides(B);
        var X = bigNumber(B, 0.11 * B.H, B.cy, 0.3);
        pop(X, 0, 0.35 * B.p, 92);
        return 0.3 + B.dur;
    };
    IT.ct_label = function (B) {
        var k = B.k;
        colors(B, true);
        numCtl(B, B.dec);
        guides(B);
        var X = bigNumber(B, 0.11 * B.H, B.cy - 25 * k, 0.3);
        pop(X, 0, 0.35 * B.p, 85);
        var S = shapeL(B, "Çizgi", [B.cx, B.cy + 40 * k]), g = AE.grp(S, "Çizgi");
        AE.sRect(S, g, [70 * k, 5 * k], [0, 0], 2.5 * k);
        colFill(B, S, g, 1);
        AE.keys(AE.tf(S, "ADBE Scale"), [[0.12 * B.p, [0, 100, 100]], [0.5 * B.p, [100, 100, 100]]], "kin");
        var L = txt(B, B.label, 30 * k, "Etiket", { y: B.cy + 75 * k, track: 300, light: true });
        pop(L, 0.15 * B.p, 0.4 * B.p, 85);
        B.edit.push(L);
        return 0.3 + B.dur;
    };
    IT.ct_price = function (B) {
        var k = B.k, p = B.p;
        colors(B, true);
        numCtl(B, B.dec);
        guides(B);
        var T = txt(B, B.label, 44 * k, "Başlık", { y: B.cy - 130 * k, acc: true, track: 20, role: "head", w: 800 });
        var O = txt(B, B.lang === "en" ? "Only" : "Sadece", 30 * k, "Alt Yazı", { y: B.cy - 72 * k, light: true, track: 60 });
        try { AE.tf(O, "ADBE Opacity").setValue(75); } catch (e) { }
        var X = bigNumber(B, 0.13 * B.H, B.cy + 30 * k, 0.4);
        fadeUp(T, 0, 0.4 * p, 30 * k);
        fadeUp(O, 0.12 * p, 0.4 * p, 30 * k);
        fadeUp(X, 0.24 * p, 0.45 * p, 30 * k);
        // Alt yazı %75 opaklıkta kalsın
        AE.keys(AE.tf(O, "ADBE Opacity"), [[0.12 * p, 0], [0.12 * p + 0.28 * p, 75]], "easy");
        B.edit.push(T, O);
        return 0.4 + B.dur;
    };
    IT.ct_percent = function (B) {
        var k = B.k, D = 380 * k;
        colors(B, true);
        numCtl(B, B.dec);
        guides(B);
        var S = ring(B, D, 22 * k, valExpr(0.3) + "Math.min(Math.max(v, 0), 100)");
        pop(S, 0, 0.4 * B.p, 80);
        var X = bigNumber(B, 0.09 * B.H, B.cy, 0.3);
        pop(X, 0.08 * B.p, 0.35 * B.p, 85);
        return 0.3 + B.dur;
    };
    IT.ct_rating = function (B) {
        var k = B.k, R = 72 * k;
        colors(B, true);
        numCtl(B, B.dec);
        guides(B);
        var S = shapeL(B, "Yıldız", [B.cx - 105 * k, B.cy]), g = AE.grp(S, "Yıldız");
        var ii = AE.gadd(S, g, "ADBE Vector Shape - Star"), st = AE.gi(S, g, ii);
        try { st.property("ADBE Vector Star Type").setValue(1); } catch (e1) { }
        try { st.property("ADBE Vector Star Points").setValue(5); } catch (e2) { }
        try { st.property("ADBE Vector Star Outer Radius").setValue(R); } catch (e3) { }
        try { st.property("ADBE Vector Star Inner Radius").setValue(R * 0.48); } catch (e4) { }
        try { st.property("ADBE Vector Star Outer Roundess").setValue(12); } catch (e5) { }
        try { st.property("ADBE Vector Star Inner Roundess").setValue(8); } catch (e6) { }
        AE.gt(S, g, "ADBE Vector Position").setValue([0, 6 * k]);
        colFill(B, S, g, 1);
        var p = B.p;
        // Fırlayarak gelir (overshoot)
        AE.keys(AE.tf(S, "ADBE Scale"), [[0, [0, 0, 100]], [0.25 * p, [125, 125, 100]], [0.42 * p, [94, 94, 100]], [0.55 * p, [100, 100, 100]]], "easy");
        AE.keys(AE.tf(S, "ADBE Rotate Z"), [[0, -40], [0.45 * p, 0]], "kin");
        var X = bigNumber(B, 0.12 * B.H, B.cy, 0.3, { left: true, x: B.cx - 15 * k });
        pop(X, 0.1 * p, 0.35 * p, 90);
        return 0.3 + B.dur;
    };
    IT.ct_timer = function (B) {
        var k = B.k, W = 420 * k, delay = 0.3;
        colors(B, true);
        sliders(B, [["Başlangıç", B.from], ["Bitiş", B.to], ["Süre", B.tdur]]);
        bicim(B, 0);
        var X = txt(B, timeStr(B.to, true), 0.11 * B.H, "Süre Metni", { y: B.cy - 15 * k });
        // Biçim: 0 = dd:ss.cc, 1 = dd:ss, 2 = ss:dd:ss
        srcText(X).expression = PAD_FN + linExpr(delay) +
            "var c = Math.floor(Math.max(r, 0) * 100 + 0.000001), f = Math.round(" + effV("Biçim") + ");\n" +
            "var m = Math.floor(c / 6000), s = Math.floor(c / 100) % 60, cs = c % 100;\n" +
            "f === 1 ? p2(m) + \":\" + p2(s) : (f === 2 ? p2(Math.floor(m / 60)) + \":\" + p2(m % 60) + \":\" + p2(s) : p2(m) + \":\" + p2(s) + \".\" + p2(cs))";
        pop(X, 0, 0.35 * B.p, 92);
        var S = shapeL(B, "Çubuk", [B.cx - W / 2, B.cy + 85 * k]);
        var g0 = AE.grp(S, "Zemin");
        AE.sRect(S, g0, [W, 6 * k], [W / 2, 0], 3 * k);
        var zf = colFill(B, S, g0, 2, 18);
        try { AE.gi(S, g0, zf).property("ADBE Vector Fill Color").expression = zemin(B, B.ink); } catch (eZ) { }
        var g1 = AE.grp(S, "Dolgu");
        AE.sRect(S, g1, [W, 6 * k], [W / 2, 0], 3 * k);
        colFill(B, S, g1, 1);
        AE.gt(S, g1, "ADBE Vector Scale").expression = linExpr(delay) + "[t * 100, 100]";
        AE.keys(AE.tf(S, "ADBE Opacity"), [[0.1 * B.p, 0], [0.4 * B.p, 100]], "easy");
        return delay + B.tdur;
    };
    IT.ct_countdown = function (B) {
        var k = B.k, delay = 0.3, D = 420 * k;
        colors(B, true);
        sliders(B, [["Başlangıç", B.from], ["Bitiş", B.to], ["Süre", B.tdur]]);
        bicim(B, 0);
        var S = ring(B, D, 14 * k, linExpr(delay) + "(1 - t) * 100");
        pop(S, 0, 0.4 * B.p, 85);
        var cur = "var u = a > b ? Math.ceil(r - 0.0001) : Math.floor(r + 0.0001);\n";
        var X = txt(B, timeStr(B.from, false), 0.11 * B.H, "Süre Metni", {
            colExpr: linExpr(delay) + "Math.abs(r - b) <= 3 ? " + eff("Renk 1") + " : " + eff("Yazı Rengi")
        });
        srcText(X).expression = PAD_FN + linExpr(delay) + cur +
            "var q = Math.max(Math.abs(u), 0), f = Math.round(" + effV("Biçim") + ");\n" +
            "(u < 0 ? \"-\" : \"\") + (f === 1 ? \"\" + q : (f === 2 ? p2(Math.floor(q / 3600)) + \":\" + p2(Math.floor(q / 60) % 60) + \":\" + p2(q % 60) : p2(Math.floor(q / 60)) + \":\" + p2(q % 60)))";
        // Her saniyede küçük nabız
        AE.tf(X, "ADBE Scale").expression = linExpr(delay) +
            "var el = (time - " + AE.n(delay) + ") * Math.abs(b - a) / d, s = 100;\n" +
            "if (el >= 0 && el <= Math.abs(b - a) + 0.5) { s = 100 + 7 * Math.exp(-(el - Math.floor(el)) * 9); }\n" +
            "[s, s]";
        AE.keys(AE.tf(X, "ADBE Opacity"), [[0, 0], [0.25 * B.p, 100]], "easy");
        return delay + B.tdur;
    };
    IT.ct_progress = function (B) {
        var k = B.k, W = B.W, y = B.H - 14 * k, h = 8 * k, delay = 0.3;
        colors(B, true);
        sliders(B, [["Süre", B.tdur]]);
        var S = shapeL(B, "Süre Çubuğu", [0, y]);
        var g0 = AE.grp(S, "Zemin");
        AE.sRect(S, g0, [W, h], [W / 2, 0]);
        var zp = AE.sFill(S, g0, [0.55, 0.55, 0.55], 55);
        try { AE.gi(S, g0, zp).property("ADBE Vector Fill Color").expression = zemin(B, [0.55, 0.55, 0.55]); } catch (eZ) { }
        var g1 = AE.grp(S, "Dolgu");
        AE.sRect(S, g1, [W, h], [W / 2, 0]);
        colFill(B, S, g1, 1);
        var T = "var d = Math.max(0.01, " + effV("Süre") + ");\nvar t = Math.min(Math.max((time - " + AE.n(delay) + ") / d, 0), 1);\n";
        AE.gt(S, g1, "ADBE Vector Scale").expression = T + "[t * 100, 100]";
        var fs = 30 * k, base = y - h / 2 - 22 * k;
        var X = txt(B, timeStr(B.tdur, false), fs, "Süre Metni", { left: true, x: 24 * k, base: base });
        srcText(X).expression = PAD_FN + T + "var q = Math.max(0, Math.ceil(d * (1 - t) - 0.0001));\np2(Math.floor(q / 60)) + \":\" + p2(q % 60)";
        var L = txt(B, B.label, fs, "Etiket", { left: true, light: true, x: 24 * k + 95 * k, base: base });
        AE.pos(L).expression = "var T = thisComp.layer(\"Süre Metni\"), r = T.sourceRectAtTime(time, false);\n" +
            "[T.transform.position[0] + r.left + r.width + " + AE.n(14 * k) + ", value[1]]";
        try { AE.shadow(X); AE.shadow(L); } catch (e) { }
        AE.keys(AE.tf(S, "ADBE Opacity"), [[0, 0], [0.2 * B.p, 100]], "easy");
        AE.keys(AE.tf(X, "ADBE Opacity"), [[0, 0], [0.2 * B.p, 100]], "easy");
        AE.keys(AE.tf(L, "ADBE Opacity"), [[0.05 * B.p, 0], [0.25 * B.p, 85]], "easy");
        B.edit.push(L);
        return delay + B.tdur;
    };
    // ---- Ölçüler (çizici host.jsx AE.MSB; burada yalnız yerleşim) ----
    function ms(B, kind, id, place, len) {
        var W = B.W, H = B.H, s = Math.min(W / 1200, H / 1080), D = DEF[id], en = B.lang === "en";
        var M = {
            kind: kind, s: s, lw: Math.max(1, Math.round(30 * Math.min(H / 1080, s * 1.4)) / 10), len: len ? Math.round(len(s)) : 0, lenName: "Ok Uzunluğu",
            three: false, t0: 0, par: null, comp: B.pc, K: B.K, kon: B.K.name, O: place(s),
            acc: B.acc, ink: B.ink, box: AE.rgb(B.P.box, AE.MS_BOX),
            v: { from: B.from, to: B.to, dec: B.dec, dur: B.dur, sep: B.sep, dp: B.dp, pre: B.pre,
                unit: str(B.P.unit, en && D.unitEn !== undefined ? D.unitEn : D.unit), cap: B.label },
            ctl: B.ctl, edit: B.edit, made: []
        };
        // v6.15: ön ek ve binlik ayracı her ölçüde düzenlenebilir; başlık boş da olsa katmanı var (sonradan yazılabilsin)
        var A = txt(B, B.pre, 40 * B.k, "Ön Ek", { left: true, light: true, x: 40 * B.k, y: 60 * B.k });
        var Y = txt(B, B.sep, 40 * B.k, "Binlik Ayracı", { left: true, light: true, x: 40 * B.k, y: 115 * B.k });
        try { A.guideLayer = true; } catch (e1) { }
        try { Y.guideLayer = true; } catch (e2) { }
        B.edit.push(A, Y);
        M.preL = A; M.sepL = Y; M.capOn = true;
        return AE.msBuild(M);
    }
    IT.ms_area = function (B) { return ms(B, "area", "ms_area", function () { return [B.cx, B.cy]; }); };
    IT.ms_height = function (B) {
        return ms(B, "height", "ms_height", function (s) { return [B.cx - 150 * s, B.cy + Math.round(0.56 * B.H) / 2]; }, function () { return 0.56 * B.H; });
    };
    IT.ms_floors = function (B) {
        return ms(B, "floors", "ms_floors", function (s) { return [B.cx - 250 * s, B.cy + 80 * s]; }, function (s) { return 260 * s; });
    };
    IT.ms_dist = function (B) {
        return ms(B, "dist", "ms_dist", function (s) { return [B.cx, B.cy + 20 * s]; }, function (s) { return Math.min(0.66 * B.W, 1000 * s); });
    };
    IT.ms_price = function (B) { return ms(B, "price", "ms_price", function () { return [B.cx, B.cy]; }); };
    function timeStr(sec, cent) {
        var s = Math.max(0, sec), c = Math.floor(s * 100 + 0.000001), q = Math.ceil(s - 0.0001);
        if (cent) { return pad2(Math.floor(c / 6000)) + ":" + pad2(Math.floor(c / 100) % 60) + "." + pad2(c % 100); }
        return pad2(Math.floor(q / 60)) + ":" + pad2(q % 60);
    }

    // ---- Proje klasörü "FLUX" ----
    function fluxFolder() {
        try {
            var pr = app.project, i;
            for (i = 1; i <= pr.numItems; i++) {
                var it = pr.item(i);
                if (it instanceof FolderItem && it.name === "FLUX") { return it; }
            }
            return pr.items.addFolder("FLUX");
        } catch (e) { return null; }
    }
    function compName(base) {
        var nm = base, k = 2, used = true, i;
        try {
            while (used && k < 500) {
                used = false;
                for (i = 1; i <= app.project.numItems; i++) { if (app.project.item(i).name === nm) { used = true; break; } }
                if (used) { nm = base + " " + (k++); }
            }
        } catch (e) { }
        return nm;
    }

    return function (comp, P, warns, list) {
        var id = String(P.id || "");
        if (!IT[id]) { throw new Fail("UNKNOWN", P.id); }
        var D = DEF[id], en = P.lang === "en", t0 = comp.time, i;
        var p = Number(P.pace);
        p = p > 0 ? clamp(p, 0.3, 3) : 1;
        var W = comp.width, Hh = comp.height, k = Math.min(W, Hh) / 1080; // v5.4: kısa kenar (dikey kompta taşmaz)
        var sep = str(P.sep, en ? "," : ".");
        var dp = en ? "." : ",";
        if (dp === sep) { dp = sep === "." ? "," : "."; }
        var from = num(P.from, D.from), to = num(P.to, D.to);
        var dec = Math.round(clamp(num(P.dec, D.dec || 0), 0, 6));
        var lbl = (P.label === undefined || P.label === null || P.label === "") ? (en && D.labelEn ? D.labelEn : (D.label || "")) : String(P.label);
        var B = {
            comp: comp, P: P, k: k, p: p, W: W, H: Hh, cx: W / 2, cy: Hh / 2, lang: en ? "en" : "tr",
            acc: AE.rgb(P.color, [0.675, 0.859, 0.235]), ink: AE.rgb(P.ink, [1, 1, 1]),
            from: from, to: to, dec: dec, sep: sep, dp: dp,
            pre: str(P.pre, en && D.preEn !== undefined ? D.preEn : (D.pre || "")),
            suf: str(P.suf, D.suf || ""),
            label: lbl,
            dur: clamp(num(P.dur, 2 * p), 0.1, 600),
            texts: [], edit: [], ctl: []
        };
        // Süre öğeleri gerçek zamanlı sayar: Süre = |Bitiş - Başlangıç| (çubukta Bitiş - Başlangıç, yoksa dur)
        B.tdur = Math.abs(to - from);
        if (!(B.tdur > 0)) { B.tdur = B.dur; }
        B.tdur = clamp(B.tdur, 0.1, 3600);

        // Precomp boyunu kabaca önceden kestir (içerik süresi + bekleme)
        var est = (id === "ct_timer" || id === "ct_countdown" || id === "ct_progress") ? 0.3 + B.tdur : 0.4 + B.dur;
        var len = Math.max(est + 1.5, 4 * p, num(P.tlen, 0)); // tlen: Premiere şablonunun en kısa süresi (jsx/mogrt.jsx)
        var fr = 30;
        try { fr = comp.frameRate || 30; } catch (e0) { }
        var pc = app.project.items.addComp(compName("FLUX Sayaç · " + NAMES[id]), W, Hh, comp.pixelAspect || 1, len, fr);
        var fol = fluxFolder();
        if (fol) { try { pc.parentFolder = fol; } catch (e1) { } }
        B.pc = pc;
        try { pc.comment = "FLUX:ct=" + id; } catch (eC) { }
        var K = pc.layers.addNull();
        K.name = "Kontrol";
        try { K.label = 2; } catch (e2) { }
        B.K = K;

        IT[id](B);

        try { K.moveToBeginning(); } catch (e3) { }

        // Essential Properties (AE 2019+)
        for (i = 0; i < B.ctl.length; i++) {
            try { AE.fx(K).property(B.ctl[i]).property(1).addToMotionGraphicsTemplateAs(pc, B.ctl[i]); } catch (e4) { }
        }
        for (i = 0; i < B.edit.length; i++) {
            try { srcText(B.edit[i]).addToMotionGraphicsTemplateAs(pc, B.edit[i].name); } catch (e5) { }
        }

        // Etkin kompozisyona ekle
        var tb = id === "ct_progress" ? null : AE.shTarget(comp, t0);
        var L = comp.layers.add(pc);
        try { L.startTime = t0; } catch (e6) { }
        L.moveToBeginning();
        try { L.collapseTransformation = true; } catch (e7) { }
        try { AE.tf(L, "ADBE Anchor Point").setValue([W / 2, Hh / 2, 0]); } catch (e8) { }
        AE.pos(L).setValue(tb ? [tb.cx, tb.cy] : [W / 2, Hh / 2]);
        try { L.label = 9; } catch (e9) { }
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e10) { } }
        try { L.selected = true; } catch (e11) { }
        return 1;
    };
});
