/* FLUX v5.3 — Tipografi setleri (After Effects)
 * Panel çözülmüş tanımı P.typo olarak gönderir (js/prv-typo.js FluxTypo.resolve; presets.js MORAJ.typo).
 * Her satır ayrı yazı katmanı (Kaynak Metin, font, boyut, renk Özelleştir'den ayrı ayrı), çizgiler şekil katmanı.
 * Hepsi "FLUX Yazı · <set>" Kontrol null'ına bağlı: Boyut / Vurgu Rengi / Vurgu Kelime Expression Control'leri.
 * Yerleşim ve animasyon ifadedir: satır boyu ya da metin değişince blok yeniden dizilir, kompa sığar; zaman katmanın
 * giriş / çıkış noktasına göredir (katman taşınınca / kırpılınca animasyon da gelir). Formüller js/prv-typo.js ile aynı.
 * Paket: Prekompoz (varsayılan; Essential Graphics'e Kaynak Metin + kontroller eklenir) ya da Katman (FLUX# etiketiyle).
 */
Moraj.ext("typo", function (AE, H) {
    var Fail = H.Fail, clamp = H.clamp;
    // js/prv-typo.js C ile AYNI
    var C = { RISE: 1.35, MT: 1.02, MB: 0.32, UP_I: 0.5, UP_O: 0.35, FADE: 0.18, TRK_I: 450, TRK_O: 250, CH_I: 0.55, CH_ST: 0.035,
        ASC: 0.74, DSC: 0.26, FIT: 0.86, ODU: 0.55, OST: 0.08 };
    var n = function (v) { return AE.n(Number(v) || 0); };
    function num(v, d) { var x = Number(v); return (v === null || v === undefined || v === "" || isNaN(x)) ? d : x; }

    // ---- Zamanlama (sn) ----
    function inEnd(S) {
        var e = 0, i, it;
        for (i = 0; i < S.items.length; i++) { it = S.items[i]; e = Math.max(e, (num(it.dl, 0) + num(it.du, 0.9)) * S.sp); }
        if (S.bar) { e = Math.max(e, (num(S.bar.dl, 0) + num(S.bar.du, 0.8)) * S.sp); }
        return e;
    }
    function outLen(S) { return ((S.items.length - 1) * C.OST + C.ODU) * S.sp; }
    // pin / pout ifade başlığı (t, T katmanın kendi giriş / çıkış noktasına göre)
    function phase(S, dl, du, idx, mode) {
        var s = "var t = time - inPoint, T = outPoint - inPoint;\n" +
            "function cl(x) { return x > 0 ? (x < 1 ? x : 1) : 0; }\n" +
            "function eo(u) { return 1 - Math.pow(1 - cl(u), 5); }\n" +
            "function ei(u) { u = cl(u); return u * u * u; }\n";
        s += "var pin = " + (mode === "out" ? "1" : "eo((t - " + n(dl * S.sp) + ") / " + n(Math.max(0.01, du * S.sp)) + ")") + ";\n";
        s += "var pout = " + (mode === "in" ? "1" : "1 - ei((t - (T - " + n(outLen(S) - idx * C.OST * S.sp) + ")) / " + n(C.ODU * S.sp) + ")") + ";\n";
        return s;
    }
    // ---- Yerleşim ifadesi: tüm öğelerin dikey yığını, en geniş satır (ölçüm anında) ----
    function layExpr(B) {
        var i, N = [], KD = [], F = [], G = [];
        for (i = 0; i < B.items.length; i++) {
            N.push(AE.q(B.items[i].L.name)); KD.push(B.items[i].k === "t" ? "1" : "0");
            F.push(n(B.items[i].k === "t" ? B.items[i].fs * B.k : B.items[i].th * B.k)); G.push(n(num(B.items[i].g, 0) * B.k));
        }
        return "var N = [" + N.join(", ") + "], KD = [" + KD.join(", ") + "], F = [" + F.join(", ") + "], G = [" + G.join(", ") + "];\n" +
            "function fz(i) { if (!KD[i]) { return F[i]; } try { var s = thisComp.layer(N[i]).text.sourceText.style.fontSize; return s > 0 ? s : F[i]; } catch (e) { return F[i]; } }\n" +
            "function up(i) { return KD[i] ? fz(i) * " + C.ASC + " : F[i] / 2; }\n" +
            "function dn(i) { return KD[i] ? fz(i) * " + C.DSC + " : F[i] / 2; }\n" +
            "var Y = [], y = up(0); Y.push(y);\n" +
            "for (var j = 1; j < N.length; j++) { y += dn(j - 1) + G[j - 1] + up(j); Y.push(y); }\n" +
            "var tot = y + dn(N.length - 1);\n" +
            "function mw() { var m = 1, r; for (var j = 0; j < N.length; j++) { if (!KD[j]) { continue; } try { r = thisComp.layer(N[j]).sourceRectAtTime(thisComp.layer(N[j]).inPoint + " + n(B.hold) + ", false); if (r.width > m) { m = r.width; } } catch (e) { } } return m; }\n";
    }
    function xExpr(B) { return B.S.al === "l" ? "-mw() / 2" : "0"; }
    function fzSelf(fs) { return "var fs = " + n(fs) + "; try { var q = text.sourceText.style.fontSize; if (q > 0) { fs = q; } } catch (e) { }\n"; }
    var KON = function (B) { return "thisComp.layer(" + AE.q(B.K.name) + ")"; };

    // ---- Font: setin PostScript adı (ZTHakimi-Thin …), yoksa en yakın Hakimi ağırlığı, yoksa sistem fontu ----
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
            AE.fontLog.push("typo:" + (nm || "-"));
            return nm;
        }
        // Eski AE (app.fonts yok): ata, geri oku
        AE.fontFiles();
        for (i = 0; i < L.length; i++) {
            if (AE._fok[L[i]] === false) { continue; }
            try {
                td.font = L[i]; p.setValue(td); back = "";
                try { back = p.value.font; } catch (e3) { back = L[i]; }
                if (back === L[i]) { AE._fok[L[i]] = true; AE.fontLog.push("typo:" + L[i]); return L[i]; }
            } catch (e4) { }
            AE._fok[L[i]] = false;
        }
        try { p.setValue(td); } catch (e5) { }
        AE.fontLog.push("typo:-");
        return "";
    }

    // ---- Katmanlar ----
    function textLayer(B, it, idx) {
        var X = B.comp.layers.addText(String(it.x || " "));
        X.name = AE.layerName(B.comp, it.n || ("Satır " + (idx + 1)));
        var p = X.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value, fs = Math.max(1, it.fs * B.k);
        td.fontSize = fs;
        try { td.applyFill = true; td.fillColor = AE.rgb(it.c, [1, 1, 1]); } catch (e1) { }
        try { td.applyStroke = false; } catch (e2) { }
        try { td.tracking = num(it.trk, 0); } catch (e3) { }
        try { td.justification = B.S.al === "l" ? ParagraphJustification.LEFT_JUSTIFY : ParagraphJustification.CENTER_JUSTIFY; } catch (e4) { }
        if (AE.noCaps) { AE.noCaps(td); } else { try { td.allCaps = false; } catch (e5) { } }
        var f = setFont(p, td, it.ps, num(it.w, 700));
        if (it.ps && f !== it.ps) { B.fontMiss = true; }
        return X;
    }
    function ruleLayer(B, it, idx) {
        var S = B.comp.layers.addShape();
        S.name = AE.layerName(B.comp, it.n || ("Çizgi " + (idx + 1)));
        var g = AE.grp(S, "Çizgi"), len = Math.max(1, num(it.len, 80) * B.k), th = Math.max(0.5, num(it.th, 2) * B.k);
        var ri = AE.sRect(S, g, [len, th], [B.S.al === "l" ? len / 2 : 0, 0]);
        var fi = AE.sFill(S, g, AE.rgb(it.c, [1, 1, 1]));
        it._g = g; it._ri = ri; it._fi = fi;
        return S;
    }
    function barLayer(B) {
        var S = B.comp.layers.addShape(), b = B.S.bar;
        S.name = AE.layerName(B.comp, "Çubuk");
        var g = AE.grp(S, "Çubuk"), th = Math.max(0.5, num(b.th, 6) * B.k);
        var ri = AE.sRect(S, g, [th, 100], [0, 50]);
        var fi = AE.sFill(S, g, AE.rgb(b.c, [1, 1, 1]));
        b._g = g; b._ri = ri; b._fi = fi;
        return S;
    }
    function ctrl(B, name) {
        var N = B.comp.layers.addNull();
        N.name = AE.layerName(B.comp, name);
        try { N.label = 9; } catch (e0) { }
        AE.tf(N, "ADBE Anchor Point").setValue([0, 0]);
        AE.tf(N, "ADBE Position").setValue([B.comp.width / 2, B.comp.height / 2]);
        AE.slider(N, "Boyut", 100);
        var c = AE.addFx(N, "ADBE Color Control", "Vurgu Rengi");
        try { AE.fxp(N, c, "ADBE Color Control-0001", /colou?r|renk/i).setValue(AE.c4(AE.rgb(B.S.acc, [0.675, 0.859, 0.235]))); } catch (e1) { }
        if (B.acc) { AE.slider(N, "Vurgu Kelime", B.acc); }
        return N;
    }
    function par(X, N) { try { if (X.setParentWithJump) { X.setParentWithJump(N); } else { X.parent = N; } } catch (e) { X.parent = N; } }

    // ---- İfadeler ----
    function wire(B) {
        var S = B.S, mode = B.mode, lay = layExpr(B), i, it, X, base, ki, p;
        // Kontrol: sığdırma (en geniş satır kompun %86'sı) x Boyut
        AE.tf(B.K, "ADBE Scale").expression = lay + "var b = effect(\"Boyut\")(1) / 100, f = Math.min(1, thisComp.width * " + C.FIT + " / mw());\n[100 * f * b, 100 * f * b]";
        for (i = 0; i < B.items.length; i++) {
            it = B.items[i]; X = it.L; base = phase(S, num(it.dl, 0), num(it.du, 0.9), i, mode);
            AE.tf(X, "ADBE Anchor Point").setValue([0, 0]);
            AE.tf(X, "ADBE Position").expression = lay + "[" + xExpr(B) + ", Y[" + i + "] - tot / 2]";
            var op = "var op = pin * pout;\n";
            if (it.a === "rise") { op = "var op = cl(pin * 4) * cl(pout * 4);\n"; }
            if (it.a === "chars") { op = "var op = pout;\n"; }
            if (it.a === "wipe") { op = "var op = 1;\n"; }
            AE.tf(X, "ADBE Opacity").expression = base + op + "100 * " + n(num(it.o, 1)) + " * op";
            if (it.k === "r") {
                AE.tf(X, "ADBE Scale").expression = base + "[100 * pin * pout, 100]";
                if (it.full) {
                    AE.gi(X, it._g, it._ri).property("ADBE Vector Rect Size").expression = lay + "var w = mw() * " + n(it.full) + ";\n[w, " + n(Math.max(0.5, it.th * B.k)) + "]";
                    if (S.al === "l") { AE.gi(X, it._g, it._ri).property("ADBE Vector Rect Position").expression = lay + "[mw() * " + n(it.full) + " / 2, 0]"; }
                }
                if (it.ck === "acc") { AE.gi(X, it._g, it._fi).property("ADBE Vector Fill Color").expression = KON(B) + ".effect(\"Vurgu Rengi\")(1)"; }
                continue;
            }
            // Hareket (dikey kayma, yazı boyuna oranlı): metin animatörü -> maske sabit kalır, yazı maskenin içinden yükselir
            var dy = "0";
            if (it.a === "rise") { dy = C.RISE + " * (1 - pin) - " + C.RISE + " * (1 - pout)"; }
            else if (it.a === "fade") { dy = C.FADE + " * (1 - pin) - " + C.FADE + " * (1 - pout)"; }
            else if (it.a === "chars") { dy = "-" + C.UP_O + " * (1 - pout)"; }
            else if (it.a !== "track") { dy = C.UP_I + " * (1 - pin) - " + C.UP_O + " * (1 - pout)"; }
            if (dy !== "0") {
                ki = AE.newAnim(X, "FLUX Hareket", [["ADBE Text Position 3D", [0, 0, 0]]]);
                AE.aprop(X, ki, "ADBE Text Position 3D").expression = base + fzSelf(it.fs * B.k) + "[0, (" + dy + ") * fs, 0]";
            }
            if (it.a === "track") {
                ki = AE.newAnim(X, "FLUX Harf Aralığı", [["ADBE Text Tracking Amount", 0]]);
                AE.aprop(X, ki, "ADBE Text Tracking Amount").expression = base + C.TRK_I + " * (1 - pin) + " + C.TRK_O + " * (1 - pout)";
            }
            if (it.a === "chars" && mode !== "out") {
                var fs0 = it.fs * B.k;
                ki = AE.newAnim(X, "FLUX Harf Harf", [["ADBE Text Position 3D", [0, C.CH_I * fs0, 0]], ["ADBE Text Opacity", 0]]);
                AE.exprSel(X, ki, 0, "function cl(x) { return x > 0 ? (x < 1 ? x : 1) : 0; }\nfunction eo(u) { return 1 - Math.pow(1 - cl(u), 5); }\n" +
                    "var t = time - inPoint, i = textIndex - 1;\n100 * (1 - eo((t - (" + n(num(it.dl, 0)) + " + i * " + C.CH_ST + ") * " + n(S.sp) + ") / " + n(Math.max(0.01, num(it.du, 0.9) * S.sp)) + "))");
            }
            if (it.a === "rise") {
                try {
                    var M = X.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
                    try { M.name = "FLUX Maske"; } catch (eN) { }
                    M.property("ADBE Mask Shape").expression = fzSelf(it.fs * B.k) + "var w = Math.max(thisComp.width, thisComp.height) * 4;\n" +
                        "createPath([[-w, -fs * " + C.MT + "], [w, -fs * " + C.MT + "], [w, fs * " + C.MB + "], [-w, fs * " + C.MB + "]], [], [], true)";
                } catch (eM) { B.warns.push("TY_MASK"); }
            }
            if (it.ac > 0) {
                // Vurgulu kelime: kelime sırası Kontrol'deki "Vurgu Kelime", rengi "Vurgu Rengi"
                ki = AE.newAnim(X, "FLUX Vurgu", [["ADBE Text Fill Color", AE.c4(AE.rgb(S.acc, [0.675, 0.859, 0.235]))]]);
                AE.aprop(X, ki, "ADBE Text Fill Color").expression = KON(B) + ".effect(\"Vurgu Rengi\")(1)";
                try {
                    AE.sels(X, ki).addProperty("ADBE Text Selector");
                    var sl = AE.sels(X, ki).property(AE.sels(X, ki).numProperties);
                    try { sl.name = "Vurgu Kelimesi"; } catch (eS) { }
                    var adv = sl.property("ADBE Text Range Advanced");
                    try { adv.property("ADBE Text Range Units").setValue(2); } catch (eU) { }
                    try { adv.property("ADBE Text Range Type2").setValue(3); } catch (eT) { }
                    sl.property("ADBE Text Index Start").expression = "Math.max(0, " + KON(B) + ".effect(\"Vurgu Kelime\")(1) - 1)";
                    sl.property("ADBE Text Index End").expression = "Math.max(0, " + KON(B) + ".effect(\"Vurgu Kelime\")(1))";
                } catch (eA) { B.warns.push("TY_ACC"); }
            }
        }
        if (B.bar) {
            var b = S.bar, Lb = B.bar, bb = phase(S, num(b.dl, 0), num(b.du, 0.8), 0, mode), th = Math.max(0.5, num(b.th, 6) * B.k);
            AE.tf(Lb, "ADBE Anchor Point").setValue([0, 0]);
            AE.tf(Lb, "ADBE Position").expression = lay + "[" + xExpr(B) + " - " + n(num(b.gap, 30) * B.k + th / 2) + ", -tot / 2]";
            AE.gi(Lb, b._g, b._ri).property("ADBE Vector Rect Size").expression = lay + "[" + n(th) + ", tot]";
            AE.gi(Lb, b._g, b._ri).property("ADBE Vector Rect Position").expression = lay + "[0, tot / 2]";
            AE.tf(Lb, "ADBE Scale").expression = bb + "[100, 100 * pin * pout]";
            if (b.ck === "acc") { AE.gi(Lb, b._g, b._fi).property("ADBE Vector Fill Color").expression = KON(B) + ".effect(\"Vurgu Rengi\")(1)"; }
        }
    }

    // ---- Ana giriş ----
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
        var S = P.typo;
        if (!S || !S.items || !S.items.length) { throw new Fail("UNKNOWN", P.id); }
        S.sp = clamp(num(S.sp, 1), 0.3, 3);
        var mode = (P.mode === "out" || P.mode === "both") ? P.mode : "in";
        var D = Math.max(1, num(S.D, 5)), fd = comp.frameDuration, t0 = comp.time;
        var d = Math.max(fd * 10, Math.min(D, comp.duration - t0));
        if (t0 >= comp.duration - fd || comp.duration - t0 < Math.min(D, 2)) { t0 = Math.max(0, comp.duration - D); d = Math.min(D, comp.duration); }
        var pack = P.pack !== "layer", title = "FLUX Yazı · " + (S.name || P.id), pc = null, host = comp, i, it;
        if (pack) {
            pc = app.project.items.addComp(uniqItemName(title), comp.width, comp.height, comp.pixelAspect || 1, d, comp.frameRate || 30);
            try { pc.comment = "FLUX:ty=" + P.id; } catch (eC) { }
            var fo = AE.fluxFolder(); if (fo) { try { pc.parentFolder = fo; } catch (eF) { } }
            host = pc;
        }
        var acc = 0;
        for (i = 0; i < S.items.length; i++) { if (S.items[i].ac > 0) { acc = S.items[i].ac; } }
        var B = { comp: host, S: S, k: Math.min(comp.width, comp.height) / 1080, mode: mode, items: [], warns: warns, acc: acc, fontMiss: false };
        B.hold = mode === "out" ? 0 : inEnd(S) + 0.02;
        var made = [];
        // Alttan üste: önce çubuk / satırlar, en üstte Kontrol
        if (S.bar) { B.bar = barLayer(B); made.push(B.bar); }
        for (i = S.items.length - 1; i >= 0; i--) {
            it = S.items[i];
            it.L = it.k === "r" ? ruleLayer(B, it, i) : textLayer(B, it, i);
            made.push(it.L);
        }
        for (i = 0; i < S.items.length; i++) { B.items.push(S.items[i]); }
        B.K = ctrl(B, pack ? "Kontrol" : title);
        made.push(B.K);
        var st = pack ? 0 : t0, en = pack ? d : t0 + d;
        for (i = 0; i < made.length; i++) {
            try { made[i].startTime = st; made[i].inPoint = st; made[i].outPoint = en; } catch (eT) { }
            if (made[i] !== B.K) { par(made[i], B.K); }
            try { made[i].label = 9; } catch (eL) { }
        }
        wire(B);
        if (B.fontMiss) { warns.push("TY_FONT"); }
        var out = [];
        if (pack) {
            // Essential Graphics (Premiere MOGRT): satır metinleri + kontroller
            for (i = 0; i < S.items.length; i++) {
                if (S.items[i].k !== "t") { continue; }
                try { S.items[i].L.property("ADBE Text Properties").property("ADBE Text Document").addToMotionGraphicsTemplateAs(pc, S.items[i].L.name); } catch (eE) { }
            }
            try { AE.fx(B.K).property("Vurgu Rengi").property(1).addToMotionGraphicsTemplateAs(pc, "Vurgu Rengi"); } catch (eE2) { }
            try { AE.fx(B.K).property("Boyut").property(1).addToMotionGraphicsTemplateAs(pc, "Boyut"); } catch (eE3) { }
            try { pc.motionGraphicsTemplateName = pc.name; } catch (eE4) { }
            var PL = comp.layers.add(pc);
            PL.startTime = t0;
            try { PL.inPoint = t0; PL.outPoint = t0 + d; } catch (eI) { }
            try { PL.collapseTransformation = true; } catch (eCT) { }
            try { PL.label = 9; } catch (eL2) { }
            try { PL.moveToBeginning(); } catch (eM) { }
            out.push(PL);
            warns.push("TY_PACKED");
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
