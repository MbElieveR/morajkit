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
    // Ölçü (em): satır üstü, satır altı, maske üstü, maske altı (v6.3: font başına it.mx)
    function met(it, i) { return it.mx ? num(it.mx[i], 0) : [C.ASC, C.DSC, C.MT, C.MB][i]; }
    // rw 1 olan öğe öncekiyle aynı satırda durur (js/prv-typo.js layout ile aynı yığın)
    function layExpr(B) {
        var i, N = [], KD = [], F = [], G = [], U = [], D = [], R = [], Q = [], it;
        for (i = 0; i < B.items.length; i++) {
            it = B.items[i];
            N.push(AE.q(it.L.name)); KD.push(it.k === "t" ? "1" : "0");
            F.push(n(it.k === "t" ? it.fs * B.k : it.th * B.k)); G.push(n(num(it.g, 0) * B.k));
            U.push(n(it.k === "t" ? met(it, 0) : 0.5)); D.push(n(it.k === "t" ? met(it, 1) : 0.5)); R.push(it.rw ? "1" : "0"); Q.push(n(num(it.rg, 0) * B.k));
        }
        return "var N = [" + N.join(", ") + "], KD = [" + KD.join(", ") + "], F = [" + F.join(", ") + "], G = [" + G.join(", ") + "], UP = [" + U.join(", ") + "], DN = [" + D.join(", ") + "], RW = [" + R.join(", ") + "], RG = [" + Q.join(", ") + "];\n" +
            "function fz(i) { if (!KD[i]) { return F[i]; } try { var s = thisComp.layer(N[i]).text.sourceText.style.fontSize; return s > 0 ? s : F[i]; } catch (e) { return F[i]; } }\n" +
            "function up(i) { return fz(i) * UP[i]; }\n" +
            "function dn(i) { return fz(i) * DN[i]; }\n" +
            "function rs(i) { while (i > 0 && RW[i]) { i--; } return i; }\n" +
            "function re(i) { while (i + 1 < N.length && RW[i + 1]) { i++; } return i; }\n" +
            "var Y = [], y = 0, pd = 0, pg = 0, j = 0, e, k, a, b;\n" +
            "while (j < N.length) { e = re(j); a = 0; b = 0; for (k = j; k <= e; k++) { a = Math.max(a, up(k)); b = Math.max(b, dn(k)); } y += (j > 0 ? pd + pg : 0) + a; for (k = j; k <= e; k++) { Y.push(y); } pd = b; pg = G[e]; j = e + 1; }\n" +
            "var tot = y + pd;\n" +
            "function wd(j) { if (!KD[j]) { return 0; } try { return Math.max(0, thisComp.layer(N[j]).sourceRectAtTime(thisComp.layer(N[j]).inPoint + " + n(B.hold) + ", false).width); } catch (e) { return 0; } }\n" +
            "function rw(i) { var w = 0, a = rs(i), b = re(i), j; for (j = a; j <= b; j++) { w += wd(j) + (j < b ? RG[j] : 0); } return w; }\n" +
            "function pre(i) { var w = 0, j; for (j = rs(i); j < i; j++) { w += wd(j) + RG[j]; } return w; }\n" +
            "function mw() { var m = 1, j; for (j = 0; j < N.length; j++) { if (KD[j] && !RW[j]) { m = Math.max(m, rw(j)); } } return m; }\n";
    }
    function xExpr(B, i) {
        var it = i === undefined ? {} : B.items[i], dx = it.dx ? " + " + n(it.dx * B.k) : "", row = it.rw || (i !== undefined && i + 1 < B.items.length && B.items[i + 1].rw);
        if (B.S.al === "l") { return "-mw() / 2" + (row ? " + pre(" + i + ")" : "") + dx; }
        return (row ? "-rw(" + i + ") / 2 + pre(" + i + ") + wd(" + i + ") / 2" : "0") + dx;
    }
    function fzSelf(fs) { return "var fs = " + n(fs) + "; try { var q = text.sourceText.style.fontSize; if (q > 0) { fs = q; } } catch (e) { }\n"; }
    var KON = function (B) { return "thisComp.layer(" + AE.q(B.K.name) + ")"; };

    // ---- Font: setin PostScript adı (ZTHakimi-Thin …), yoksa en yakın Hakimi ağırlığı, yoksa sistem fontu ----
    function cands(ps, w, alt) { var L = [], i, c = AE.fontCands("body", w); if (ps) { L.push(String(ps)); } if (alt) { L.push(String(alt)); } for (i = 0; i < c.length; i++) { if (c[i] !== ps) { L.push(c[i]); } } return L; }
    function setFont(p, td, ps, w, alt) {
        var L = cands(ps, w, alt), i, ok, nm = null, back;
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
        plain(td);
        try { td.tracking = num(it.trk, 0); } catch (e3) { }
        try { td.justification = B.S.al === "l" ? ParagraphJustification.LEFT_JUSTIFY : ParagraphJustification.CENTER_JUSTIFY; } catch (e4) { }
        if (AE.noCaps) { AE.noCaps(td); } else { try { td.allCaps = false; } catch (e5) { } }
        if (it.st > 0) { try { td.applyFill = false; td.applyStroke = true; td.strokeColor = AE.rgb(it.c, [1, 1, 1]); td.strokeWidth = it.st * B.k; } catch (e6) { } }
        var f = setFont(p, td, it.ps, num(it.w, 700), it.alt);
        if (it.ps && f !== it.ps && !(it.alt && f === it.alt)) { if (/^ZTHakimi/.test(it.ps)) { B.fontMiss = true; } else { B.fontMiss2 = true; } }
        if (it.rt) { try { AE.tf(X, "ADBE Rotate Z").setValue(it.rt); } catch (e7) { } }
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
    function local0(X) {
        var L = [["ADBE Position", [0, 0]], ["ADBE Scale", [100, 100]], ["ADBE Rotate Z", 0]], i, p;
        for (i = 0; i < L.length; i++) { try { p = AE.tf(X, L[i][0]); p.setValue(AE.fix(p, L[i][1])); } catch (e) { } }
    }
    // Yeni yazı katmanı Karakter panelindeki son ayarları devralır: yerleşimi bozanları sıfırla
    function plain(td) {
        var L = [["horizontalScale", 1], ["verticalScale", 1], ["baselineShift", 0], ["tsume", 0], ["fauxBold", false], ["fauxItalic", false]], i;
        for (i = 0; i < L.length; i++) { try { if (td[L[i][0]] !== undefined && td[L[i][0]] !== L[i][1]) { td[L[i][0]] = L[i][1]; } } catch (e) { } }
    }
    function par(X, N) { try { if (X.setParentWithJump) { X.setParentWithJump(N); } else { X.parent = N; } } catch (e) { X.parent = N; } }

    // ---- İfadeler ----
    function wire(B) {
        var S = B.S, mode = B.mode, lay = layExpr(B), i, it, X, base, ki, p;
        // Kontrol: sığdırma (en geniş satır kompun %86'sı) x Boyut
        AE.tf(B.K, "ADBE Scale").expression = lay + "var b = effect(\"Boyut\")(1) / 100, f = Math.min(1, thisComp.width * " + C.FIT + " / mw()" + (S.big ? ", thisComp.height * 0.9 / Math.max(1, tot)" : "") + ");\n[100 * f * b, 100 * f * b]";
        for (i = 0; i < B.items.length; i++) {
            it = B.items[i]; X = it.L; base = phase(S, num(it.dl, 0), num(it.du, 0.9), i, mode);
            AE.tf(X, "ADBE Anchor Point").setValue([0, 0]);
            AE.tf(X, "ADBE Position").expression = lay + "[" + xExpr(B, i) + ", Y[" + i + "] - tot / 2]";
            var op = "var op = pin * pout;\n";
            if (it.a === "rise") { op = "var op = cl(pin * 4) * cl(pout * 4);\n"; }
            if (it.a === "chars") { op = "var op = pout;\n"; }
            if (it.a === "wipe") { op = "var op = 1;\n"; }
            if (it.a === "write") { op = "var op = pout;\n"; }
            if (it.a === "pop") { op = "var op = cl(pin * 3) * pout;\n"; AE.tf(X, "ADBE Scale").expression = base + "var s = 100 * (1 + 0.45 * (1 - pin));\n[s, s]"; }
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
            else if (it.a !== "track" && it.a !== "write" && it.a !== "pop") { dy = C.UP_I + " * (1 - pin) - " + C.UP_O + " * (1 - pout)"; }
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
                        "createPath([[-w, -fs * " + met(it, 2) + "], [w, -fs * " + met(it, 2) + "], [w, fs * " + met(it, 3) + "], [-w, fs * " + met(it, 3) + "]], [], [], true)";
                } catch (eM) { B.warns.push("TY_MASK"); }
            }
            if (it.a === "write" && mode !== "out") {
                // Yazma: yumuşak kenarlı maske soldan sağa açılır (js/prv-typo.js whole ile aynı ölçüler)
                try {
                    var Mw = X.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
                    try { Mw.name = "FLUX Yazma"; } catch (eN2) { }
                    var ff = Mw.property("ADBE Mask Feather"); if (ff) { ff.setValue([0.5 * it.fs * B.k, 0]); }
                    Mw.property("ADBE Mask Shape").expression = base + fzSelf(it.fs * B.k) + "var u = cl((t - " + n(num(it.dl, 0) * S.sp) + ") / " + n(Math.max(0.01, num(it.du, 0.9) * S.sp)) + "), p = u * u * (3 - 2 * u);\n" +
                        "var r = sourceRectAtTime(inPoint + " + n(B.hold) + ", false), l = r.left - 0.6 * fs, w = r.width + 1.2 * fs, x = l + (w + 0.5 * fs) * p - 0.25 * fs;\n" +
                        "var a = l - 0.5 * fs;\nx = Math.max(a, x);\ncreatePath([[a, -1.6 * fs], [x, -1.6 * fs], [x, fs], [a, fs]], [], [], true)";
                } catch (eW) { B.warns.push("TY_MASK"); }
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
    // ==================================================================
    //  v6.3 Tipografik arka planlar (js/prv-typobg.js ile aynı formüller): prekompoz içinde
    //  Kontrol null'ı + Zemin + "Metin" (kaynak yazı, gizli) + ölçü katmanları + yazı katmanları
    // ==================================================================
    var TG = { SEP: "   ", RSEP: "  \u2022  ", PL: 1.2, LX: 1.35, VX: 1.2, STG: 0.37, FI: 0.5, FS: 0.05, HP: 6, HW: 0.35 };
    function tgeo(S, W, H) {
        var k = Math.min(W, H) / 1080, fs = S.fs * k * S.sz / 100, cap = fs * S.cp, hyp = Math.sqrt(W * W + H * H), g = { k: k, fs: fs, cap: cap, L: hyp * TG.LX }, a;
        if (S.k === "rows" || S.k === "wall") {
            a = Math.max(Math.abs(S.ang), 12) * Math.PI / 180;
            g.pitch = cap * S.lh * TG.PL;
            g.n = Math.max(1, Math.min(26, Math.ceil((Math.abs(W * Math.sin(a)) + Math.abs(H * Math.cos(a))) * TG.VX / g.pitch)));
        }
        if (S.k === "wave") { g.n = S.n || 7; g.gap = Math.min(W, H) * 0.014; }
        if (S.k === "ring") { g.r0 = fs * 1.9; g.dr = fs * 1.35; g.n = Math.max(2, Math.min(9, Math.ceil((hyp / 2 - g.r0) / g.dr) + 1)); }
        return g;
    }
    function tbg(comp, S, P, warns) {
        var W = comp.width, H = comp.height, i, below = null;
        for (i = 1; i <= comp.numLayers; i++) { if (comp.layer(i).selected) { below = comp.layer(i); } }
        var pc = app.project.items.addComp(uniqItemName("FLUX Yazı Zemini · " + (S.name || P.id)), W, H, comp.pixelAspect || 1, comp.duration, comp.frameRate || 30);
        try { pc.comment = "FLUX:tb=" + P.id; } catch (e0) { }
        var fo = AE.fluxFolder(); if (fo) { try { pc.parentFolder = fo; } catch (e1) { } }
        var Q = tgeo(S, W, H), miss = false, KN = "Kontrol", CT = "thisComp.layer(\"Kontrol\")", MT = "thisComp.layer(\"Metin\")";
        function sl(nm) { return CT + ".effect(" + AE.q(nm) + ")(1)"; }
        // Zemin
        var Z = pc.layers.addSolid(AE.rgb(S.bg, [0.06, 0.07, 0.07]), "Zemin", W, H, 1);
        function txt(name, str, expr) {
            var X = pc.layers.addText(str || " "); X.name = name;
            var p = X.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value;
            td.fontSize = Math.max(1, Math.min(1290, Q.fs));
            try { td.applyFill = true; td.fillColor = AE.rgb(S.c1, [1, 1, 1]); } catch (a1) { }
            try { td.applyStroke = false; } catch (a2) { }
            plain(td);
            try { td.tracking = 0; } catch (a3) { }
            try { td.justification = ParagraphJustification.LEFT_JUSTIFY; } catch (a4) { }
            if (AE.noCaps) { AE.noCaps(td); }
            var f = setFont(p, td, S.ps, num(S.w, 700), S.alt);
            if (S.ps && f !== S.ps && !(S.alt && f === S.alt)) { miss = true; }
            if (expr) { X.property("ADBE Text Properties").property("ADBE Text Document").expression = expr; }
            return X;
        }
        var made = [], src = txt("Metin", S.tx), sep = S.k === "ring" ? TG.RSEP : TG.SEP, U = "var u = \"\" + " + MT + ".text.sourceText + " + AE.q(sep) + ";\n", M1 = null, M2 = null;
        made.push(src);
        var UN = "function ww(q) { return thisComp.layer(q).sourceRectAtTime(0, false).width; }\nvar un = Math.max(1, ww(\"Ölçü 2\") - ww(\"Ölçü 1\"));\nfunction md(a, b) { return ((a % b) + b) % b; }\nfunction cl(x) { return x > 0 ? (x < 1 ? x : 1) : 0; }\n";
        if (S.k === "rows" || S.k === "wall" || S.k === "ring") {
            M1 = txt("Ölçü 1", S.tx + sep + "H", U + "u + \"H\""); made.push(M1);
            if (S.k !== "ring") { M2 = txt("Ölçü 2", S.tx + sep + S.tx + sep + "H", U + "u + u + \"H\""); made.push(M2); }
        }
        function paint(X, colName, stroke) {
            var ki;
            if (stroke) {
                var p = X.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value;
                try { td.applyFill = false; td.applyStroke = true; td.strokeColor = AE.rgb(S.c1, [1, 1, 1]); td.strokeWidth = stroke; p.setValue(td); } catch (b1) { }
                ki = AE.newAnim(X, "FLUX Renk", [["ADBE Text Stroke Color", AE.c4(AE.rgb(S.c1, [1, 1, 1]))]]);
                AE.aprop(X, ki, "ADBE Text Stroke Color").expression = sl(colName);
            } else {
                ki = AE.newAnim(X, "FLUX Renk", [["ADBE Text Fill Color", AE.c4(AE.rgb(S.c1, [1, 1, 1]))]]);
                AE.aprop(X, ki, "ADBE Text Fill Color").expression = sl(colName);
            }
        }
        function fade(X, i, extra) {
            AE.tf(X, "ADBE Opacity").expression = "function cl(x) { return x > 0 ? (x < 1 ? x : 1) : 0; }\n" + (extra || "var e = 1;\n") + sl("Yazı Opaklığı") + " * cl((time - " + n(i * TG.FS) + ") / " + TG.FI + ") * e";
        }
        // Kontrol en sonda eklenir ama ifadeler adıyla bağlanır: önce kur
        var KL = pc.layers.addNull(); KL.name = KN;
        try { KL.label = 9; } catch (e2) { }
        AE.tf(KL, "ADBE Anchor Point").setValue([0, 0]); AE.tf(KL, "ADBE Position").setValue([W / 2, H / 2]);
        function ccol(nm, hex) { var c = AE.addFx(KL, "ADBE Color Control", nm); try { AE.fxp(KL, c, "ADBE Color Control-0001", /colou?r|renk/i).setValue(AE.c4(AE.rgb(hex, [1, 1, 1]))); } catch (c1) { } }
        ccol("Yazı Rengi", S.c1); if (S.k !== "rows") { ccol("Vurgu Rengi", S.c2); } ccol("Zemin Rengi", S.bg);
        AE.slider(KL, "Zemin Opaklığı", S.bgo); AE.slider(KL, "Yazı Opaklığı", S.op); AE.slider(KL, "Hız", S.spd);
        if (S.k !== "wave") { AE.slider(KL, "Boyut", 100); }
        if (S.k !== "wave" && S.k !== "ring") { AE.slider(KL, "Açı", S.ang); }
        // Zemin rengi
        try { var fl = AE.addFx(Z, "ADBE Fill", "FLUX Zemin"); AE.fxp(Z, fl, "ADBE Fill-0002", /colou?r|renk/i).expression = sl("Zemin Rengi"); } catch (e3) { }
        AE.tf(Z, "ADBE Opacity").expression = sl("Zemin Opaklığı");
        var X, j, body, q;
        if (S.k !== "wave") { AE.tf(KL, "ADBE Scale").expression = "var b = effect(\"Boyut\")(1);\n[b, b]"; }
        if (S.k === "rows" || S.k === "wall") {
            AE.tf(KL, "ADBE Rotate Z").expression = "effect(\"Açı\")(1)";
            body = U + UN + "var s = \"\", c = Math.min(60, Math.ceil(" + n(Q.L) + " / un) + 2);\nfor (var j = 0; j < c; j++) { s += u; }\ns";
            for (q = 0; q < (S.k === "wall" ? 2 : 1); q++) {
                for (i = 0; i < Q.n; i++) {
                    X = txt((q ? "Dolu " : "Satır ") + (i + 1), S.tx, body);
                    paint(X, q ? "Vurgu Rengi" : "Yazı Rengi", S.k === "wall" && !q ? S.st * Q.k : 0);
                    AE.tf(X, "ADBE Anchor Point").setValue([0, 0]);
                    AE.tf(X, "ADBE Position").expression = UN + "[" + n(-Q.L / 2) + " - md(" + (i % 2 ? "-1" : "1") + " * " + sl("Hız") + " * " + n(Q.k) + " * time + " + n(i * TG.STG) + " * un, un), " + n((i - (Q.n - 1) / 2) * Q.pitch + Q.cap / 2) + "]";
                    fade(X, i, q ? "var q = (time / " + TG.HP + " + " + n(i * 0.618) + ") % 1, e = q < " + TG.HW + " ? Math.pow(Math.max(0, Math.sin(Math.PI * q / " + TG.HW + ")), 0.6) : 0;\n" : "");
                    made.push(X);
                }
            }
        } else if (S.k === "giant") {
            for (i = 3; i >= 0; i--) {
                X = txt(i ? "Yankı " + i : "Harf", S.tx.charAt(0), "var s = (\"\" + " + MT + ".text.sourceText).replace(/^\\s+/, \"\").charAt(0);\ns === \"i\" ? \"İ\" : (s === \"ı\" ? \"I\" : (s ? s.toUpperCase() : \"A\"))");
                // kontur kalınlığı ölçekle büyür: önizlemedeki piksel kalınlığa getir (harf yüksekliği ~ büyük harf)
                paint(X, i ? "Vurgu Rengi" : "Yazı Rengi", i ? Math.max(0.1, S.st * Q.k / (1.15 * Math.max(H, W * 0.62) / Math.max(1, Math.min(1290, Q.fs) * S.cp))) : 0);
                AE.tf(X, "ADBE Anchor Point").expression = "var r = sourceRectAtTime(0, false);\n[r.left + r.width / 2, r.top + r.height / 2]";
                body = "var a = 2 * Math.PI * (time - " + n(i * 0.6) + ") * " + sl("Hız") + " / 1400;\n";
                AE.tf(X, "ADBE Position").expression = body + "[Math.sin(a) * " + n(W * 0.06) + " + " + n(i * W * 0.035) + ", Math.cos(a * 0.8) * " + n(H * 0.05) + " - " + n(i * H * 0.025) + "]";
                AE.tf(X, "ADBE Rotate Z").expression = body + sl("Açı") + " + 5 * Math.sin(a)";
                AE.tf(X, "ADBE Scale").expression = "var h = Math.max(1, sourceRectAtTime(0, false).height), s = " + n(115 * Math.max(H, W * 0.62) * S.sz / 100) + " / h;\n[s, s]";
                fade(X, i * 3);
                made.push(X);
            }
        } else if (S.k === "wave") {
            var WE = "var T = 500 / Math.max(1, " + sl("Hız") + "), tt = " + sl("Hız") + " > 0 ? time : 0, sum = 0, w = [], y = " + n(-H / 2 + Q.gap) + ", av = " + n(H - Q.gap * (Q.n + 1)) + ", j;\n" +
                "for (j = 0; j < " + Q.n + "; j++) { w.push(0.22 + Math.pow((1 + Math.sin(2 * Math.PI * (tt / T - j / " + Q.n + "))) / 2, 2.2) * 1.9); sum += w[j]; }\n";
            for (i = 0; i < Q.n; i++) {
                X = txt("Satır " + (i + 1), S.tx, "\"\" + " + MT + ".text.sourceText");
                paint(X, i === Math.floor(Q.n / 2) ? "Vurgu Rengi" : "Yazı Rengi", 0);
                AE.tf(X, "ADBE Anchor Point").expression = "var r = sourceRectAtTime(0, false);\n[r.left, r.top]";
                AE.tf(X, "ADBE Position").expression = WE + "for (j = 0; j < " + i + "; j++) { y += av * w[j] / sum + " + n(Q.gap) + "; }\n[" + n(-W / 2 + Q.gap) + ", y]";
                AE.tf(X, "ADBE Scale").expression = WE + "var r = sourceRectAtTime(0, false);\n[100 * " + n(W - 2 * Q.gap) + " / Math.max(1, r.width), 100 * av * w[" + i + "] / sum / Math.max(1, r.height)]";
                fade(X, i);
                made.push(X);
            }
        } else if (S.k === "ring") {
            // v6.15: harfler "yola yazı + harf aralığı" ile DEĞİL, tek tek yerleştirilir (After Effects kapalı yolda harf aralığını
            // önizlemeden farklı uyguluyor, iç halkalarda harfler üst üste biniyordu). Her harfin genişliği burada gerçek fontla
            // ölçülür; konum ve açı js/prv-typobg.js ile aynı formül. Yazı sonradan değişirse harfler eşit aralıkla dizilir.
            var base = S.tx + sep, cw = [], c0 = 0, c1, mp = M1.property("ADBE Text Properties").property("ADBE Text Document");
            var wd = function (str) { var v = mp.value; v.text = str; mp.setValue(v); return Number(M1.sourceRectAtTime(0, false).width) || 0; };
            try { mp.expression = ""; } catch (w0) { }
            var HH = wd("HH");
            for (i = 1; i <= base.length; i++) { c1 = Math.max(c0, wd("H" + base.substr(0, i) + "H") - HH); cw.push(Math.round((c1 - c0) * 100) / 100); c0 = c1; }
            made.pop(); try { M1.remove(); } catch (w1) { }
            M1 = null;
            if (!(c0 > 1)) { cw = []; c0 = 0; for (i = 0; i < base.length; i++) { cw.push(Math.round(Q.fs * 45) / 100); } }
            var BIG = 1000 * Math.ceil((Q.r0 + Q.n * Q.dr) * 8 / 1000), CWX = U + "var B0 = " + AE.q(base) + ", cw = [" + cw.join(",") + "], un = 0, j, av;\nfor (j = 0; j < cw.length; j++) { un += cw[j]; }\n" +
                "if (u !== B0) { av = un / Math.max(1, cw.length); cw = []; for (j = 0; j < u.length; j++) { cw.push(av); } un = av * u.length; }\nun = Math.max(1, un);\n";
            for (j = 0; j < Q.n; j++) {
                var r = Q.r0 + j * Q.dr, Cc = 2 * Math.PI * r, RE = CWX + "var r = " + n(r) + ", C = " + n(Cc) + ", R = Math.max(1, Math.round(C / un));\n", ki;
                X = txt("Halka " + (j + 1), S.tx, RE + "var s = \"\";\nfor (var j = 0; j < R; j++) { s += u; }\ns");
                paint(X, j % 3 === 1 ? "Vurgu Rengi" : "Yazı Rengi", 0);
                // x: harfin düz satırdaki orta noktası, th: halkadaki açısı
                var PLC = RE + "var L = Math.max(1, u.length), i = textIndex - 1, q = Math.floor(i / L), m = i - q * L, x = 0;\nfor (j = 0; j < m; j++) { x += cw[j]; }\n" +
                    "var w = cw[m] || 0, th = (q * C / R + x + m * (C / R - un) / L + w / 2) / r;\nx += q * un + w / 2;\n";
                ki = AE.newAnim(X, "FLUX Halka X", [["ADBE Text Position 3D", [BIG, 0, 0]]]);
                AE.exprSel(X, ki, 0, PLC + "(r * Math.sin(th) - x) / " + (BIG / 100));
                ki = AE.newAnim(X, "FLUX Halka Y", [["ADBE Text Position 3D", [0, BIG, 0]]]);
                AE.exprSel(X, ki, 0, PLC + "-r * Math.cos(th) / " + (BIG / 100));
                ki = AE.newAnim(X, "FLUX Halka Açısı", [["ADBE Text Rotation", 360]]);
                AE.exprSel(X, ki, 0, PLC + "th / (2 * Math.PI) * 100");
                AE.tf(X, "ADBE Anchor Point").setValue([0, 0]);
                AE.tf(X, "ADBE Position").setValue([0, 0]);
                AE.tf(X, "ADBE Rotate Z").expression = sl("Hız") + " * " + n((j % 2 ? -1 : 1) * (1 - j * 0.07)) + " * time";
                fade(X, j * 2, CWX + "var e = " + n(Cc) + " < un * 0.85 ? 0 : 1;\n");
                made.push(X);
            }
        }
        for (i = 0; i < made.length; i++) {
            X = made[i];
            if (X === src || X === M1 || X === M2) { try { X.enabled = false; } catch (f1) { } }
            else {
                // "parent =" katmanı yerinde tutmak için ters dönüş / ölçek yazar (Açı -8 iken satırlar düz kalıp üst üste biniyordu):
                // sıçramalı bağla, ifadesiz değerleri elle sıfırla
                par(X, KL);
                local0(X);
            }
            try { X.inPoint = 0; X.outPoint = pc.duration; X.label = 9; } catch (f3) { }
        }
        try { KL.inPoint = 0; KL.outPoint = pc.duration; KL.moveToBeginning(); } catch (f4) { }
        try { src.moveAfter(KL); } catch (f5) { }
        if (miss) { warns.push("TY_FONT2"); }
        var PL = comp.layers.add(pc); PL.startTime = 0;
        try { PL.inPoint = 0; PL.outPoint = comp.duration; } catch (e5) { }
        try { PL.label = 9; } catch (e6) { }
        // Seçili katman varsa altına, yoksa en üste
        try { if (below) { PL.moveAfter(below); } else { PL.moveToBeginning(); } } catch (e7) { }
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e8) { } }
        try { PL.selected = true; } catch (e9) { }
        warns.push("TB_PACKED");
        return 1;
    }
    return function (comp, P, warns) {
        var S = P.typo;
        if (S && S.tbg) { return tbg(comp, S, P, warns); }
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
        var B = { comp: host, S: S, k: Math.min(comp.width, comp.height) / 1080 * num(S.big, 1), mode: mode, items: [], warns: warns, acc: acc, fontMiss: false };
        B.hold = mode === "out" ? 0 : inEnd(S) + 0.02;
        var made = [];
        // Alttan üste: önce çubuk / satırlar, en üstte Kontrol
        if (S.bar) { B.bar = barLayer(B); made.push(B.bar); }
        var ord = [], zz;
        for (zz = 0; zz < 2; zz++) { for (i = S.items.length - 1; i >= 0; i--) { if ((S.items[i].z ? 1 : 0) === zz) { ord.push(i); } } }
        for (var oi = 0; oi < ord.length; oi++) {
            i = ord[oi]; it = S.items[i];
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
        if (B.fontMiss2) { warns.push("TY_FONT2"); }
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
