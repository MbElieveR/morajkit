/* FLUX v5.5 — Reklam bandı (After Effects)
 * Videonun en altında kenarlara tam yaslı dümdüz bant (shape) + üstünde düz yazı; yazı ifadeyle yatay kayar, metin + boşluk
 * tekrarlanır: komp süresi ne olursa olsun dikişsiz sonsuz döngü (t ile t + periyot aynı konum).
 * Panel çözülmüş tanımı P.band olarak gönderir (js/prv-band.js FluxBand.payload; ölçüler 1080 kısa kenara göre, burada k ile ölçeklenir).
 * Katmanlar (üstten): Kontrol (null: Hız, Tur Süresi, Bant Yüksekliği, Alt Boşluk, Bant Rengi, Bant Opaklığı, Boşluk, Soldan Sağa,
 *   Giriş Animasyonu) · Bant Yazısı (görünen yazı: Kaynak Metin ifadesi Metin'i boşlukla c kez tekrarlar, stilini Metin'den alır)
 *   · Metin (gizli kaynak + ölçü: metin, font, boyut, renk Özelleştir'de) · Bant (shape: komp genişliğinde dikdörtgen).
 * Periyot L (bir tekrarın genişliği) sourceRectAtTime ile ölçülür: L = (genişlik(c kopya) - genişlik(1 kopya)) / (c - 1)
 * (mürekkep kutusu; font / boyut / metin değişince kendiliğinden doğru kalır). Nokta metin (paragraf kutusu sınırı yok).
 * Paket: Prekompoz "FLUX Bant · <ad>" (varsayılan) ya da Katman (FLUX# etiketiyle). Formüller js/prv-band.js ile aynı.
 */
Moraj.ext("band", function (AE, H) {
    var Fail = H.Fail, clamp = H.clamp;
    // js/prv-band.js C ile AYNI (LE: boşluk genişliği alt sınırı / fs, kopya sayısı tahmini için; CMAX: en çok kopya)
    var C = { PAD: 0.6, INTRO: 0.6, CAP: 0.7, LE: 0.2, CMAX: 80 };
    var n = function (v) { return AE.n(Number(v) || 0); };
    function num(v, d) { var x = Number(v); return (v === null || v === undefined || v === "" || isNaN(x)) ? d : x; }

    // ---- Font: PostScript adı (ZTHakimi-Medium), yoksa en yakın Hakimi ağırlığı, yoksa sistem fontu (typo.jsx ile aynı yol) ----
    function cands(ps, w) { var L = [], i, c = AE.fontCands("body", w); if (ps) { L.push(String(ps)); } for (i = 0; i < c.length; i++) { if (c[i] !== ps) { L.push(c[i]); } } return L; }
    function setFont(p, td, ps, w) {
        var L = cands(ps, w), i, ok, nm = null, back;
        for (i = 0; i < L.length; i++) {
            if (AE._fok[L[i]] === true) { nm = L[i]; break; }
            if (AE._fok[L[i]] === false) { continue; }
            ok = AE.fontApi(L[i]);
            if (ok === null) { nm = null; break; }
            AE._fok[L[i]] = ok;
            if (ok) { nm = L[i]; break; }
            nm = "";
        }
        if (i >= L.length) { nm = ""; }
        if (nm !== null) {
            if (nm) { try { td.font = nm; } catch (e1) { nm = ""; } }
            try { p.setValue(td); } catch (e2) { }
            AE.fontLog.push("band:" + (nm || "-"));
            return nm;
        }
        AE.fontFiles();
        for (i = 0; i < L.length; i++) {
            if (AE._fok[L[i]] === false) { continue; }
            try {
                td.font = L[i]; p.setValue(td); back = "";
                try { back = p.value.font; } catch (e3) { back = L[i]; }
                if (back === L[i]) { AE._fok[L[i]] = true; AE.fontLog.push("band:" + L[i]); return L[i]; }
            } catch (e4) { }
            AE._fok[L[i]] = false;
        }
        try { p.setValue(td); } catch (e5) { }
        AE.fontLog.push("band:-");
        return "";
    }

    // ---- İfadeler (B.KN / B.MN / B.YN: katman adları) ----
    function head(B) {
        return "var K = thisComp.layer(" + AE.q(B.KN) + "), M = thisComp.layer(" + AE.q(B.MN) + ");\n" +
            "function fx(nm, d) { try { var v = K.effect(nm)(1); return (typeof v === \"number\" && isFinite(v)) ? v : d; } catch (e) { return d; } }\n";
    }
    function measure(B) {
        return "var fs = " + n(B.fs) + "; try { var q = M.text.sourceText.style.fontSize; if (q > 0) { fs = q; } } catch (e) { }\n" +
            "var nsp = Math.max(0, Math.min(60, Math.round(fx(\"Boşluk\", " + n(B.gap) + "))));\n" +
            "var w1 = 0; try { w1 = M.sourceRectAtTime(time, false).width; } catch (e) { w1 = 0; }\n" +
            "var Le = Math.max(1, w1 + nsp * fs * " + C.LE + ");\n" +
            "var c = Math.max(2, Math.min(" + C.CMAX + ", Math.ceil((thisComp.width + Le) / Le) + 1));\n";
    }
    function introE(B) {
        return "var tt = time - inPoint, io = fx(\"Giriş Animasyonu\", 0);\n" +
            "var e = io > 0 ? 1 - Math.pow(1 - Math.min(1, Math.max(0, tt / " + C.INTRO + ")), 3) : 1;\n" +
            "var h = Math.max(0, fx(\"Bant Yüksekliği\", " + n(B.h) + ")), b = Math.max(0, fx(\"Alt Boşluk\", " + n(B.bot) + "));\n";
    }
    // Bant Yazısı · Kaynak Metin: Metin + boşluk, c kopya; stil Metin'den (AE 17+ style.setText), eski AE'de düz yazı
    function srcExpr(B) {
        return "/* FLUX:mirror */\n" + head(B) + measure(B) +
            "var s = \"\"; try { s = \"\" + M.text.sourceText.value; } catch (e) { s = \"\" + M.text.sourceText; }\n" +
            "s = s.replace(/[\\r\\n\\u0003]+/g, \" \");\n" +
            "var sp = \"\"; for (var i = 0; i < nsp; i++) { sp += \" \"; }\n" +
            "var out = \"\"; for (var j = 0; j < c; j++) { out += s + sp; }\n" +
            "var r = out; try { r = M.text.sourceText.style.setText(out); } catch (e) { r = out; }\nr";
    }
    // Bant Yazısı · Konum: ilk kopyanın mürekkep solu x0 = ((pad ± v t) mod L) - L, taban çizgisi bant ortasında
    function posExpr(B) {
        return head(B) + measure(B) + introE(B) +
            "var r = sourceRectAtTime(time, false);\n" +
            "var L = (r.width - w1) / (c - 1); if (!(L > 1)) { L = Le; }\n" +
            "var cyc = fx(\"Tur Süresi\", 0), v = cyc > 0 ? L / cyc : fx(\"Hız\", " + n(B.spd) + ");\n" +
            "var u = fx(\"Soldan Sağa\", 0) > 0 ? v * tt : -v * tt;\n" +
            "var ph = (fs * " + C.PAD + " + u) % L; if (ph < 0) { ph += L; }\n" +
            "var cap = fs * " + C.CAP + ";\n" +
            "[ph - L - r.left, thisComp.height - b - h / 2 + cap / 2 + (1 - e) * (h + b)]";
    }
    function rectSize(B) { return head(B) + "[thisComp.width + 4, Math.max(0, fx(\"Bant Yüksekliği\", " + n(B.h) + "))]"; }
    function rectPos(B) { return head(B) + introE(B) + "[thisComp.width / 2, thisComp.height - b - h / 2 + (1 - e) * (h + b)]"; }

    // ---- Katmanlar ----
    function ctrl(B, name) {
        var N = B.comp.layers.addNull(), c;
        N.name = AE.layerName(B.comp, name);
        try { N.label = 9; } catch (e0) { }
        AE.tf(N, "ADBE Anchor Point").setValue([0, 0]);
        AE.tf(N, "ADBE Position").setValue([B.comp.width / 2, B.comp.height / 2]);
        AE.slider(N, "Hız", Math.round(B.spd * 10) / 10);
        AE.slider(N, "Tur Süresi", B.cyc);
        AE.slider(N, "Bant Yüksekliği", Math.round(B.h * 10) / 10);
        AE.slider(N, "Alt Boşluk", Math.round(B.bot * 10) / 10);
        c = AE.addFx(N, "ADBE Color Control", "Bant Rengi");
        try { AE.fxp(N, c, "ADBE Color Control-0001", /colou?r|renk/i).setValue(AE.c4(AE.rgb(B.S.bcol, [0, 0, 0]))); } catch (e1) { }
        AE.slider(N, "Bant Opaklığı", B.bop);
        AE.slider(N, "Boşluk", B.gap);
        c = AE.addFx(N, "ADBE Checkbox Control", "Soldan Sağa");
        try { AE.fxp(N, c, "ADBE Checkbox Control-0001", /checkbox|onay/i).setValue(B.S.dir === "ltr" ? 1 : 0); } catch (e2) { }
        c = AE.addFx(N, "ADBE Checkbox Control", "Giriş Animasyonu");
        try { AE.fxp(N, c, "ADBE Checkbox Control-0001", /checkbox|onay/i).setValue(B.S.intro ? 1 : 0); } catch (e3) { }
        // Null'ın kendi opaklığı Özelleştir'de gösterilmez (ifade)
        try { AE.tf(N, "ADBE Opacity").expression = "100"; } catch (e4) { }
        return N;
    }
    function textLayer(B, name, txt) {
        var X = B.comp.layers.addText(String(txt || " "));
        X.name = AE.layerName(B.comp, name);
        var p = X.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value;
        td.fontSize = Math.max(1, B.fs);
        try { td.applyFill = true; td.fillColor = AE.rgb(B.S.col, [1, 1, 1]); } catch (e1) { }
        try { td.applyStroke = false; } catch (e2) { }
        try { td.tracking = 0; } catch (e3) { }
        try { td.justification = ParagraphJustification.LEFT_JUSTIFY; } catch (e4) { }
        try { td.allCaps = false; } catch (e5) { }
        var f = setFont(p, td, B.S.ps, num(B.S.w, 500));
        if (B.S.ps && f !== B.S.ps) { B.fontMiss = true; }
        AE.tf(X, "ADBE Anchor Point").setValue([0, 0]);
        return X;
    }
    function bandLayer(B) {
        var S = B.comp.layers.addShape();
        S.name = AE.layerName(B.comp, "Bant");
        AE.tf(S, "ADBE Anchor Point").setValue([0, 0]);
        AE.tf(S, "ADBE Position").setValue([0, 0]);
        var g = AE.grp(S, "Bant");
        var ri = AE.sRect(S, g, [B.comp.width + 4, Math.max(0, B.h)], [B.comp.width / 2, B.comp.height - B.bot - B.h / 2]);
        var fi = AE.sFill(S, g, AE.rgb(B.S.bcol, [0, 0, 0]));
        B._g = g; B._ri = ri; B._fi = fi;
        return S;
    }
    function wire(B) {
        var r = AE.gi(B.BL, B._g, B._ri), f = AE.gi(B.BL, B._g, B._fi);
        r.property("ADBE Vector Rect Size").expression = rectSize(B);
        r.property("ADBE Vector Rect Position").expression = rectPos(B);
        f.property("ADBE Vector Fill Color").expression = head(B) + "K.effect(\"Bant Rengi\")(1)";
        f.property("ADBE Vector Fill Opacity").expression = head(B) + "clamp(fx(\"Bant Opaklığı\", 100), 0, 100)";
        // Metin: gizli kaynak (ölçü için kompun içinde, opaklık 0)
        AE.tf(B.ML, "ADBE Position").setValue([0, B.comp.height / 2]);
        AE.tf(B.ML, "ADBE Opacity").expression = "0";
        B.YL.property("ADBE Text Properties").property("ADBE Text Document").expression = srcExpr(B);
        AE.tf(B.YL, "ADBE Position").expression = posExpr(B);
    }

    function uniqItemName(base) {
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

    return function (comp, P, warns) {
        var S = P.band;
        if (!S || S.txt === undefined) { throw new Fail("UNKNOWN", P.id); }
        var k = Math.min(comp.width, comp.height) / 1080, d = Math.max(comp.frameDuration || (1 / 30), comp.duration);
        var pack = P.pack !== "layer", title = "FLUX Bant · " + String(S.name || P.id), pc = null, host = comp, i;
        if (pack) {
            pc = app.project.items.addComp(uniqItemName(title), comp.width, comp.height, comp.pixelAspect || 1, d, comp.frameRate || 30);
            try { pc.comment = "FLUX:bd=" + P.id; } catch (eC) { }
            var fo = AE.fluxFolder(); if (fo) { try { pc.parentFolder = fo; } catch (eF) { } }
            host = pc;
        }
        var B = { comp: host, S: S, k: k, warns: warns, fontMiss: false,
            fs: Math.max(1, num(S.fs, 32) * k), h: Math.max(0, num(S.h, 60) * k), bot: Math.max(0, num(S.bot, 0) * k), spd: Math.max(0, num(S.spd, 140) * k),
            cyc: Math.max(0, num(S.cyc, 0)), bop: clamp(num(S.bop, 100), 0, 100), gap: Math.round(clamp(num(S.gap, 8), 0, 60)) };
        // Alttan üste: Bant, Metin, Bant Yazısı, Kontrol
        B.BL = bandLayer(B);
        B.ML = textLayer(B, "Metin", S.txt);
        B.YL = textLayer(B, "Bant Yazısı", S.txt);
        B.K = ctrl(B, pack ? "Kontrol" : title);
        B.KN = B.K.name; B.MN = B.ML.name; B.YN = B.YL.name;
        var made = [B.BL, B.ML, B.YL, B.K];
        for (i = 0; i < made.length; i++) {
            try { made[i].startTime = 0; made[i].inPoint = 0; made[i].outPoint = d; } catch (eT) { }
            try { made[i].label = 9; } catch (eL) { }
        }
        wire(B);
        if (B.fontMiss) { warns.push("BD_FONT"); }
        var out = [];
        if (pack) {
            // Essential Graphics: metin + kontroller
            try { B.ML.property("ADBE Text Properties").property("ADBE Text Document").addToMotionGraphicsTemplateAs(pc, "Metin"); } catch (eE) { }
            var EG = ["Hız", "Bant Rengi", "Bant Yüksekliği"];
            for (i = 0; i < EG.length; i++) { try { AE.fx(B.K).property(EG[i]).property(1).addToMotionGraphicsTemplateAs(pc, EG[i]); } catch (eE2) { } }
            try { pc.motionGraphicsTemplateName = pc.name; } catch (eE4) { }
            var PL = comp.layers.add(pc);
            PL.startTime = 0;
            try { PL.inPoint = 0; PL.outPoint = d; } catch (eI) { }
            try { PL.collapseTransformation = true; } catch (eCT) { }
            try { PL.label = 9; } catch (eL2) { }
            try { PL.moveToBeginning(); } catch (eM) { }
            out.push(PL);
            warns.push("BD_PACKED");
        } else {
            var tag = "FLUX#" + P.id + "-" + (new Date().getTime()) + "-" + Math.floor(Math.random() * 1000);
            for (i = 0; i < made.length; i++) { try { made[i].comment = tag; } catch (eG) { } }
            out.push(B.K);
        }
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (eS) { } }
        for (i = 0; i < out.length; i++) { try { out[i].selected = true; } catch (eS2) { } }
        return 1;
    };
});
