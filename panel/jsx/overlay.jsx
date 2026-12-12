/* FLUX — Kaplama modülü (After Effects)
 * Film / grunge / ışık / dijital doku kaplamaları (toz, gren, çizik, grunge vuruşu, ışık sızıntısı,
 * VHS, parazit...). Hazır stok video yerine After Effects'in kendi efektleriyle prosedürel üretilir.
 * Kaplamalar tam kare ve kompozisyonun tamamını (katman seçiliyse o katmanın giriş-çıkış aralığını) kaplar.
 *  - Doku kaplamaları: tek bir prekomp ("FLUX Kaplama · <ad>"), içinde "Kontrol" null'ı; karışım modu hazır.
 *  - Görüntüyü değiştirenler (Işık Titremesi, RGB Ayrışma): doğrudan ayar katmanı, kontroller kendi üzerinde.
 * Kontroller: Opaklık, Yoğunluk, Hız (fps; ışık kaplamalarında akış hızı %), Ölçek, Renk 1/2 (+ öğeye özel).
 * Moraj.ext("overlay", ...) — host.jsx'ten sonra yüklenir. ES3.
 */
Moraj.ext("overlay", function (AE, H) {
    var Fail = H.Fail, clamp = H.clamp;
    var N = function (v) { return AE.n(v); };
    function q(s) { return "\"" + String(s).replace(/\\/g, "\\\\").replace(/"/g, "\\\"") + "\""; }

    var NAMES = {
        ov_grain: "Film Greni", ov_dust: "Toz ve Kıl", ov_scratch: "Film Çizikleri", ov_flicker: "Işık Titremesi", ov_burn: "Kenar Yanığı",
        ov_grunge: "Grunge Vuruş", ov_paper: "Kağıt Dokusu", ov_ink: "Mürekkep Kenar",
        ov_leak: "Işık Sızıntısı", ov_flare: "Işık Süzmesi",
        ov_vhs: "VHS Bant", ov_static: "TV Paraziti", ov_rgb: "RGB Ayrışma"
    };
    // kind: "pc" prekomp | "adj" ayar katmanı; bm: otomatik karışım modu; op: varsayılan Opaklık
    // spd: Hız = akış hızı (%) (yumuşak ışıklar); yoksa Hız = kare hızı (fps, titrek film hissi)
    // ex: öğeye özel ek kaydırıcılar [ad, değer]
    var DEF = {
        ov_grain:   { kind: "pc", bm: "OVERLAY", op: 70 },
        ov_dust:    { kind: "pc", bm: "SCREEN", op: 100, c1: "#F4EFE4" },
        ov_scratch: { kind: "pc", bm: "SCREEN", op: 85, c1: "#F7F3EA" },
        ov_flicker: { kind: "adj", op: 100, ex: [["Sallanma", 3]] },
        ov_burn:    { kind: "pc", bm: "MULTIPLY", op: 100, c1: "#7A2E0E", c2: "#FF8A2A" },
        ov_grunge:  { kind: "pc", bm: "OVERLAY", op: 85, ex: [["Vuruş", 120]] },
        ov_paper:   { kind: "pc", bm: "MULTIPLY", op: 80, c1: "#F1E6CF" },
        ov_ink:     { kind: "pc", bm: "MULTIPLY", op: 100, c1: "#15130F" },
        ov_leak:    { kind: "pc", bm: "SCREEN", op: 100, spd: true, c1: "#FF7A2E", c2: "#FF2E63" },
        ov_flare:   { kind: "pc", bm: "SCREEN", op: 90, spd: true, c1: "#FFE2B8" },
        ov_vhs:     { kind: "pc", bm: "SCREEN", op: 100 },
        ov_static:  { kind: "pc", bm: "OVERLAY", op: 100 },
        ov_rgb:     { kind: "adj", op: 100, ex: [["Titreşim", 30]] }
    };
    var AMT = { low: 35, mid: 60, high: 85 };
    var BMS = { screen: "SCREEN", overlay: "OVERLAY", multiply: "MULTIPLY", add: "ADD", soft: "SOFT_LIGHT", softlight: "SOFT_LIGHT", soft_light: "SOFT_LIGHT", lighten: "LIGHTEN" };

    // ------------------------------------------------------------------
    // Yardımcılar
    // ------------------------------------------------------------------
    // Efekt ekle; sets: [matchName, ad regex (TR/EN), statik değer, ifade]
    function addFx(L, mn, name, sets) {
        var nm, i;
        try { nm = AE.addFx(L, mn, name); } catch (e) { return null; }
        for (i = 0; sets && i < sets.length; i++) {
            var s = sets[i], p = null;
            try { p = AE.fxq(L, nm, s[0], s[1]); } catch (e0) { p = null; }
            if (!p) { continue; }
            if (s[2] !== null && s[2] !== undefined) { try { p.setValue(s[2]); } catch (e1) { } }
            if (s[3]) { try { p.expression = s[3]; } catch (e2) { } }
        }
        return nm;
    }
    function solid(B, nm, col) {
        var S = B.C.layers.addSolid(col, AE.layerName(B.C, nm), B.W, B.H, B.pa, B.C.duration);
        try { S.label = 5; } catch (e) { }
        return S;
    }
    function flat(B, nm) {
        var S = AE.flat(B.C, nm);
        try { S.label = 5; } catch (e) { }
        return S;
    }
    // İçerik katmanının karışım modu; main: paneldeki "Karışım" seçimi bunu ezer
    function mode(B, L, m, main) {
        var mm = main && B.over ? B.over : m;
        AE.blend(L, mm);
        if (main) { B.mainLs.push(L); }
        return L;
    }
    function opac(L, ex) { try { AE.tf(L, "ADBE Opacity").expression = ex; } catch (e) { } }
    function fillX(S, g, col, ex, op) {
        var ii = AE.sFill(S, g, col, op);
        if (ex) { try { AE.gi(S, g, ii).property("ADBE Vector Fill Color").expression = ex; } catch (e) { } }
        return ii;
    }
    function strokeX(S, g, col, w, ex, op) {
        var ii = AE.sStroke(S, g, col, w, op);
        if (ex) { try { AE.gi(S, g, ii).property("ADBE Vector Stroke Color").expression = ex; } catch (e) { } }
        return ii;
    }
    function gx(S, g, mn, ex) { try { AE.gt(S, g, mn).expression = ex; } catch (e) { } }

    // Ortak ifade parçaları (B.R(ad) -> kontrol değeri)
    function X(B) {
        var R = B.R;
        return {
            R: R,
            // Kare hızına göre basamaklama + kare sayacı f
            PT: "var fps = Math.max(1, " + R("Hız") + ");\nposterizeTime(fps);\nvar f = Math.floor(time * fps + 0.001);\n",
            // Akış hızı (%) ile yumuşak zaman s
            ST: "var s = time * " + R("Hız") + " / 100;\n",
            YO: "(" + R("Yoğunluk") + " / 100)",
            SC: "(Math.max(1, " + R("Ölçek") + ") / 100)",
            OP: function (f) { return "Math.max(0, Math.min(100, " + R("Opaklık") + " * " + f + "))"; }
        };
    }
    var RE = {
        nAmt: /^(amount of noise|amount|gürültü miktarı|miktar)/i, nCol: /colou?r noise|renkli gürültü|renk gürültüsü/i, nClip: /^(clipping|kırpma)/i,
        type: /^(fractal type|fraktal türü)$/i, ntype: /^(noise type|gürültü türü)$/i, contrast: /^(contrast|kontrast)$/i, bright: /^(brightness|parlaklık)$/i,
        overflow: /^(overflow|taşma)$/i, uni: /^(uniform scaling|tekdüze ölçekleme)$/i, scale: /^(scale|ölçek)$/i, scaleW: /^(scale width|ölçek genişliği)$/i,
        scaleH: /^(scale height|ölçek yüksekliği)$/i, offT: /^(offset turbulence|türbülans ofseti|kaydırma türbülansı)$/i, cplx: /^(complexity|karmaşıklık)$/i,
        subI: /^(sub influence.*|alt etki.*)$/i, subS: /^(sub scaling|alt ölçekleme)$/i, evo: /^(evolution|evrim|gelişim)$/i, seed: /^(random seed|rastgele çekirdek|rastgele tohum)$/i,
        blur: /^(blurriness|bulanıklık)$/i, rep: /repeat edge|kenar piksel/i, bRad: /^(blur radius|bulanıklık yarıçapı)$/i, iter: /^(iterations|yinelemeler|yineleme)$/i,
        bDim: /^(blur dimensions|bulanıklık boyutları)$/i, amount: /^(amount|miktar)$/i, size: /^(size|boyut)$/i, displ: /^(displacement|yer değiştirme)$/i,
        tBlack: /black|siyah/i, tWhite: /white|beyaz/i, tAmt: /amount|miktar/i, legacy: /legacy|eski/i,
        fps: /frame|kare/i, pos: /^(position|konum)$/i, tScale: /^(scale|scale height|ölçek|ölçek yüksekliği)$/i
    };
    function posterize(L, B) {
        addFx(L, "ADBE Posterize Time", "FLUX Kare Hızı", [["ADBE Posterize Time-0001", RE.fps, B.fps, "Math.max(1, " + B.R("Hız") + ")"]]);
    }
    function noise(L, nm, amt, amtEx, color) {
        return addFx(L, "ADBE Noise", nm, [["ADBE Noise-0001", RE.nAmt, amt, amtEx], ["ADBE Noise-0002", RE.nCol, color ? 1 : 0], ["ADBE Noise-0003", RE.nClip, 1]]);
    }
    function gblur(L, nm, v, ex) {
        return addFx(L, "ADBE Gaussian Blur 2", nm, [["ADBE Gaussian Blur 2-0003", RE.rep, 0], ["ADBE Gaussian Blur 2-0001", RE.blur, Math.min(v, 2500), ex]]);
    }
    function boxH(L, nm, v, ex) {
        return addFx(L, "ADBE Box Blur2", nm, [["ADBE Box Blur2-0001", RE.bRad, v, ex], ["ADBE Box Blur2-0002", RE.iter, 1],
            ["ADBE Box Blur2-0003", RE.bDim, 2], ["ADBE Box Blur2-0004", RE.rep, 1]]);
    }
    function turb(L, nm, amt, amtEx, size, sizeEx, cplx, evoEx) {
        return addFx(L, "ADBE Turbulent Displace", nm, [["ADBE Turbulent Displace-0002", RE.amount, amt, amtEx], ["ADBE Turbulent Displace-0003", RE.size, size, sizeEx],
            ["ADBE Turbulent Displace-0005", RE.cplx, cplx], ["ADBE Turbulent Displace-0006", RE.evo, 0, evoEx]]);
    }
    function tintTo(L, nm, black, white, blackEx, whiteEx) {
        return addFx(L, "ADBE Tint", nm, [["ADBE Tint-0001", RE.tBlack, AE.c4(black), blackEx], ["ADBE Tint-0002", RE.tWhite, AE.c4(white), whiteEx], ["ADBE Tint-0003", RE.tAmt, 100]]);
    }
    // Fractal Noise; o: {type, ntype, contrast, bright(+Ex), scale(+Ex), cplx, subI, subS, seedEx, evoEx, uni, sw, sh(+Ex)}
    function fractal(L, nm, o) {
        var s = [["ADBE Fractal Noise-0006", RE.overflow, 1]];
        if (o.type) { s.push(["ADBE Fractal Noise-0001", RE.type, o.type]); }
        if (o.ntype) { s.push(["ADBE Fractal Noise-0002", RE.ntype, o.ntype]); }
        s.push(["ADBE Fractal Noise-0004", RE.contrast, o.contrast, o.contrastEx]);
        s.push(["ADBE Fractal Noise-0005", RE.bright, o.bright || 0, o.brightEx]);
        if (o.uni === 0) {
            s.push(["ADBE Fractal Noise-0009", RE.uni, 0]);
            s.push(["ADBE Fractal Noise-0011", RE.scaleW, o.sw, o.swEx]);
            s.push(["ADBE Fractal Noise-0012", RE.scaleH, o.sh, o.shEx]);
        } else {
            s.push(["ADBE Fractal Noise-0010", RE.scale, o.scale, o.scaleEx]);
        }
        if (o.offEx) { s.push(["ADBE Fractal Noise-0013", RE.offT, null, o.offEx]); }
        s.push(["ADBE Fractal Noise-0016", RE.cplx, o.cplx || 1]);
        if (o.subI !== undefined) { s.push(["ADBE Fractal Noise-0018", RE.subI, o.subI]); }
        if (o.subS !== undefined) { s.push(["ADBE Fractal Noise-0019", RE.subS, o.subS]); }
        if (o.evoEx) { s.push(["ADBE Fractal Noise-0024", RE.evo, 0, o.evoEx]); }
        if (o.seedEx) { s.push(["ADBE Fractal Noise-0028", RE.seed, 0, o.seedEx]); }
        return addFx(L, "ADBE Fractal Noise", nm, s);
    }

    // ------------------------------------------------------------------
    // Öğeler. B: {C (içerik kompu), W, H, k, R, ...}; döndürdükleri = ana kompa eklenen ek katmanlar (yalnızca ayar katmanları)
    // ------------------------------------------------------------------
    var BUILD = {};

    // ---- Film greni: orta gri + piksel gürültüsü, Bindirme ----
    BUILD.ov_grain = function (B) {
        var x = X(B), R = x.R, k = B.k;
        var S = solid(B, "Gren", [0.5, 0.5, 0.5]);
        noise(S, "FLUX Gren", 50, "Math.min(100, " + R("Yoğunluk") + " * 0.85)", false);
        boxH(S, "FLUX Gren Boyutu", 0.7 * k, "Math.max(0, (" + R("Ölçek") + " / 100 - 0.35) * " + N(1.1 * k) + ")");
        try { AE.fxq(S, "FLUX Gren Boyutu", "ADBE Box Blur2-0003", RE.bDim).setValue(1); } catch (e0) { }
        addFx(S, "ADBE Brightness & Contrast 2", "FLUX Gren Kontrastı", [["ADBE Brightness & Contrast 2-0003", RE.legacy, 0],
            ["ADBE Brightness & Contrast 2-0002", RE.contrast, 30, "Math.max(0, Math.min(100, (" + R("Ölçek") + " - 40) * 0.55))"]]);
        posterize(S, B);
        opac(S, x.OP("1"));
        mode(B, S, "OVERLAY", true);
    };

    // ---- Toz ve kıl: eşiklenmiş fraktal benekler + kıvrık kıllar, 12 fps titrek ----
    BUILD.ov_dust = function (B) {
        var x = X(B), R = x.R, k = B.k, i;
        var S = solid(B, "Toz", [0, 0, 0]);
        fractal(S, "FLUX Toz", { ntype: 4, contrast: 600, bright: -175, brightEx: "-205 + " + R("Yoğunluk") + " * 0.5",
            scale: 70 * k, scaleEx: "Math.max(10, " + N(70 * k) + " * " + x.SC + ")", cplx: 2, seedEx: x.PT + "f * 7 + 3" });
        gblur(S, "FLUX Yumuşatma", 0.8 * k, N(0.8 * k) + " * " + x.SC);
        tintTo(S, "FLUX Renk", [0, 0, 0], B.c1, null, R("Renk 1"));
        opac(S, x.OP("1"));
        mode(B, S, "SCREEN", true);

        var T = flat(B, "Kıllar");
        for (i = 0; i < 4; i++) {
            var g = AE.grp(T, "Kıl " + (i + 1)), sd = 11 + i * 17;
            AE.sPath(T, g, [[B.W * 0.3, B.H * 0.3], [B.W * 0.32, B.H * 0.34]], null, null, false,
                x.PT + "var hold = Math.floor(f / 3);\nseedRandom(hold * 17 + " + sd + ", true);\n" +
                "var sc = " + x.SC + ", x0 = random(0, thisComp.width), y0 = random(0, thisComp.height);\n" +
                "var a = random(0, Math.PI * 2), len = random(40, 150) * " + N(k) + " * sc, bend = random(-2.4, 2.4);\n" +
                "seedRandom(f * 5 + " + sd + ", true);\nx0 += random(-1.5, 1.5); y0 += random(-1.5, 1.5);\n" +
                "var p = [[x0, y0]], j, u, an;\n" +
                "for (j = 1; j <= 6; j++) { u = j / 6; an = a + bend * u * u; x0 += Math.cos(an) * len / 6; y0 += Math.sin(an) * len / 6; p.push([x0, y0]); }\n" +
                "createPath(p, [], [], false)");
            var si = strokeX(T, g, B.c1, (1.3 + 0.4 * i) * k, R("Renk 1"));
            try { AE.gi(T, g, si).property("ADBE Vector Stroke Width").expression = N((1.3 + 0.4 * i) * k) + " * " + x.SC; } catch (e1) { }
            gx(T, g, "ADBE Vector Group Opacity", x.PT + "seedRandom(Math.floor(f / 3) * 31 + " + sd + ", true);\n" +
                "var on = random() < 0.12 + " + x.YO + " * 0.35;\nseedRandom(f * 3 + " + sd + ", true);\non ? random(55, 100) : 0");
        }
        gblur(T, "FLUX Yumuşatma", 0.6 * k, N(0.6 * k) + " * " + x.SC);
        opac(T, x.OP("1"));
        mode(B, T, "SCREEN", true);
    };

    // ---- Film çizikleri: ince dikey çizgiler (yaşar, kayar, titrer) + ara sıra ışık patlaması ----
    BUILD.ov_scratch = function (B) {
        var x = X(B), R = x.R, k = B.k, W = B.W, Hh = B.H, i;
        var S = flat(B, "Çizikler");
        for (i = 0; i < 7; i++) {
            var g = AE.grp(S, "Çizik " + (i + 1)), sd = 7 + i * 13, rate = 0.35 + AE.rnd(i, 3) * 0.6, off = AE.rnd(i, 5) * 3;
            var seg = "var u = time * " + N(rate) + " + " + N(off) + ", seg = Math.floor(u);\n";
            var ri = AE.sRect(S, g, [1.5 * k, Hh * 1.3], [0, 0]);
            try {
                AE.gi(S, g, ri).property("ADBE Vector Rect Size").expression = x.PT + "seedRandom(f * 11 + " + sd + ", true);\n" +
                    "[Math.max(0.5, random(0.6, 2.6) * " + N(k) + " * " + x.SC + "), thisComp.height * random(0.7, 1.4)]";
            } catch (e0) { }
            fillX(S, g, B.c1, R("Renk 1"));
            gx(S, g, "ADBE Vector Position", x.PT + seg + "seedRandom(seg * 7 + " + sd + ", true);\n" +
                "var x0 = random(0.04, 0.96) * thisComp.width, dr = random(-40, 40) * " + N(k) + ";\n" +
                "seedRandom(f * 13 + " + sd + ", true);\n" +
                "[x0 + dr * (u - seg) + random(-1.5, 1.5) * " + N(k) + ", thisComp.height / 2 + random(-0.2, 0.2) * thisComp.height]");
            gx(S, g, "ADBE Vector Group Opacity", x.PT + seg + "seedRandom(seg * 7 + " + sd + " + 1000, true);\n" +
                "var on = random() < 0.2 + " + x.YO + " * 0.6;\nseedRandom(f * 29 + " + sd + ", true);\n" +
                "on ? (random() < 0.15 ? 0 : random(30, 100)) : 0");
        }
        var gf = AE.grp(S, "Parlama");
        AE.sRect(S, gf, [W * 1.2, Hh * 1.2], [W / 2, Hh / 2]);
        fillX(S, gf, B.c1, R("Renk 1"));
        gx(S, gf, "ADBE Vector Group Opacity", x.PT + "seedRandom(f * 3 + 5, true);\n" +
            "random() < 0.05 + " + x.YO + " * 0.08 ? random(3, 10) * " + x.YO + " * 1.6 : random(0, 1.5)");
        turb(S, "FLUX Kıvrım", 5 * k, null, 140 * k, N(140 * k) + " * " + x.SC, 1, x.PT + "f * 23");
        opac(S, x.OP("1"));
        mode(B, S, "SCREEN", true);
    };

    // ---- Kenar yanığı: sıcak renkli, kenarları dalgalanan vinyet + kor parıltısı ----
    BUILD.ov_burn = function (B) {
        var x = X(B), R = x.R, k = B.k, W = B.W, Hh = B.H;
        function ring(nm, sw, sx, col, ref, blurF) {
            var S = flat(B, nm), g = AE.grp(S, "Halka");
            var ei = AE.sEllipse(S, g, [W * 1.2, Hh * 1.3], [W / 2, Hh / 2]);
            try {
                AE.gi(S, g, ei).property("ADBE Vector Ellipse Size").expression = "var y = " + x.YO + ";\n[" + N(W) + " * (" + N(sx) + " - y * 0.5), " + N(Hh) + " * (" + N(sx + 0.1) + " - y * 0.5)]";
            } catch (e0) { }
            strokeX(S, g, col, sw, R(ref));
            gblur(S, "FLUX Yumuşatma", blurF * Hh, N(blurF * Hh) + " * " + x.SC);
            turb(S, "FLUX Dalgalanma", 80 * k, N(80 * k) + " * (0.5 + " + x.YO + ")", 300 * k, N(300 * k) + " * " + x.SC, 2, x.PT + "time * 40");
            return S;
        }
        var A = ring("Yanık", W * 0.5, 1.5, B.c1, "Renk 1", 0.12);
        noise(A, "FLUX Kumlanma", 5, null, false);
        opac(A, x.OP("1"));
        mode(B, A, "MULTIPLY", true);
        var E = ring("Kor", W * 0.06, 1.34, B.c2, "Renk 2", 0.05);
        opac(E, x.PT + "seedRandom(f * 5 + 9, true);\n" + x.OP("(0.35 + random(0, 0.35)) * (0.4 + " + x.YO + ")"));
        mode(B, E, "SCREEN", false);
    };

    // ---- Grunge vuruş: kirli doku vuruşla (BPM) parlayıp söner, her vuruşta yeni doku ----
    BUILD.ov_grunge = function (B) {
        var x = X(B), R = x.R, k = B.k;
        var beat = "var bt = 60 / Math.max(20, " + R("Vuruş") + "), b = Math.floor(time / bt);\n";
        var S = solid(B, "Grunge", [0.5, 0.5, 0.5]);
        fractal(S, "FLUX Doku", { contrast: 260, bright: 0, scale: 320 * k, scaleEx: "Math.max(10, " + N(320 * k) + " * " + x.SC + ")", cplx: 8, subI: 85, subS: 55,
            seedEx: x.PT + beat + "b * 13 + Math.floor(f / 4)",
            offEx: beat + "seedRandom(b * 3 + 1, true);\n[random(0, thisComp.width), random(0, thisComp.height)]" });
        turb(S, "FLUX Pürüz", 30 * k, null, 26 * k, N(26 * k) + " * " + x.SC, 2, x.PT + "f * 31");
        noise(S, "FLUX Kumlanma", 14, null, false);
        opac(S, x.PT + beat + "var ph = (time - b * bt) / bt;\nseedRandom(b * 11 + 3, true);\n" +
            "var hit = random() < 0.35 + " + x.YO + " * 0.6;\nvar env = hit ? Math.exp(-ph * 5) : 0;\n" +
            x.OP("(0.18 + 0.82 * env)"));
        mode(B, S, "OVERLAY", true);
    };

    // ---- Kağıt dokusu: krem renkli lifli doku, yavaş kaynama, Çarp ----
    BUILD.ov_paper = function (B) {
        var x = X(B), R = x.R, k = B.k;
        var S = solid(B, "Kağıt", [1, 1, 1]);
        fractal(S, "FLUX Lif", { contrast: 110, contrastEx: "40 + " + R("Yoğunluk") + " * 1.2", bright: 30, scale: 140 * k,
            scaleEx: "Math.max(10, " + N(140 * k) + " * " + x.SC + ")", cplx: 6, subI: 70, evoEx: x.PT + "f * 4" });
        noise(S, "FLUX Baskı Greni", 9, R("Yoğunluk") + " * 0.15", false);
        posterize(S, B);
        tintTo(S, "FLUX Renk", [0.55, 0.5, 0.42], B.c1, "var c = " + R("Renk 1") + ";\n[c[0] * 0.55, c[1] * 0.55, c[2] * 0.55, 1]", R("Renk 1"));
        opac(S, x.OP("1"));
        mode(B, S, "MULTIPLY", true);
    };

    // ---- Mürekkep kenar: pürüzlü, kaynayan koyu çerçeve + lekeler ----
    BUILD.ov_ink = function (B) {
        var x = X(B), R = x.R, k = B.k, W = B.W, Hh = B.H, i;
        var S = flat(B, "Mürekkep");
        var g = AE.grp(S, "Çerçeve");
        AE.sRect(S, g, [W, Hh], [W / 2, Hh / 2]);
        var si = strokeX(S, g, B.c1, 140 * k, R("Renk 1"));
        try { AE.gi(S, g, si).property("ADBE Vector Stroke Width").expression = "2 * (14 + " + R("Yoğunluk") + " * 0.9) * " + N(k) + " * " + x.SC; } catch (e0) { }
        for (i = 0; i < 12; i++) {
            var b = AE.grp(S, "Leke " + (i + 1)), t = AE.rnd(i, 71), side = i % 4, p;
            var d = (40 + AE.rnd(i, 73) * 110) * k;
            if (side === 0) { p = [t * W, 0]; } else if (side === 1) { p = [W, t * Hh]; } else if (side === 2) { p = [t * W, Hh]; } else { p = [0, t * Hh]; }
            AE.sEllipse(S, b, [d, d * (0.6 + AE.rnd(i, 75) * 0.6)]);
            fillX(S, b, B.c1, R("Renk 1"));
            AE.gt(S, b, "ADBE Vector Position").setValue(p);
            try { AE.gt(S, b, "ADBE Vector Rotation").setValue(AE.rnd(i, 77) * 180); } catch (e1) { }
            gx(S, b, "ADBE Vector Scale", "var s = (0.3 + " + x.YO + ") * 100 * " + x.SC + ";\n[s, s]");
        }
        turb(S, "FLUX Dalgalanma", 35 * k, null, 70 * k, N(70 * k) + " * " + x.SC, 3, x.PT + "f * 9");
        addFx(S, "ADBE Roughen Edges", "FLUX Pürüz", [["x", /^(border|kenarlık|sınır)$/i, 28 * k, N(28 * k) + " * " + x.SC],
            ["x", /^(edge sharpness|kenar keskinliği)$/i, 1.2], ["x", /^(scale|ölçek)$/i, 45], ["x", /^(complexity|karmaşıklık)$/i, 4],
            ["x", RE.evo, 0, x.PT + "f * 11"]]);
        gblur(S, "FLUX Mürekkep Yayılması", 0.8 * k, N(0.8 * k) + " * " + x.SC);
        opac(S, x.OP("1"));
        mode(B, S, "MULTIPLY", true);
    };

    // ---- Işık sızıntısı: kenarlardan süzülen sıcak, yumuşak ışık lekeleri ----
    BUILD.ov_leak = function (B) {
        var x = X(B), R = x.R, k = B.k, W = B.W, Hh = B.H, i;
        var S = flat(B, "Işık Sızıntısı");
        var BL = [
            { c: 1, x: 0.02, y: 0.3, r: 0.62, ax: 0.08, ay: 0.2, f1: 0.37, f2: 0.29, ph: 0.3 },
            { c: 2, x: 0.97, y: 0.78, r: 0.7, ax: 0.07, ay: 0.16, f1: 0.31, f2: 0.41, ph: 2.1 },
            { c: 3, x: 0.12, y: 0.96, r: 0.46, ax: 0.12, ay: 0.06, f1: 0.47, f2: 0.23, ph: 4.2 },
            { c: 1, x: 0.86, y: 0.04, r: 0.42, ax: 0.1, ay: 0.08, f1: 0.27, f2: 0.53, ph: 5.4 }
        ];
        for (i = 0; i < BL.length; i++) {
            var o = BL[i], g = AE.grp(S, "Işık " + (i + 1));
            AE.sEllipse(S, g, [W * o.r, W * o.r * 0.78]);
            var col = o.c === 3 ? H.lerp(B.c1, B.c2, 0.5) : (o.c === 1 ? B.c1 : B.c2);
            var cx = o.c === 3 ? "var a = " + R("Renk 1") + ", b = " + R("Renk 2") + ";\n[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1]" : R("Renk " + o.c);
            fillX(S, g, col, cx);
            AE.gt(S, g, "ADBE Vector Position").setValue([W * o.x, Hh * o.y]);
            gx(S, g, "ADBE Vector Position", x.ST + "[" + N(W * o.x) + " + Math.sin(s * " + N(o.f1) + " + " + N(o.ph) + ") * " + N(W * o.ax) + ", " +
                N(Hh * o.y) + " + Math.sin(s * " + N(o.f2) + " + " + N(o.ph * 1.7) + ") * " + N(Hh * o.ay) + "]");
            gx(S, g, "ADBE Vector Scale", x.ST + "var m = (0.85 + 0.18 * Math.sin(s * " + N(o.f2 * 1.9) + " + " + N(o.ph) + ")) * 100 * " + x.SC + ";\n[m, m]");
            gx(S, g, "ADBE Vector Group Opacity", x.ST + "var a = 0.55 + 0.27 * Math.sin(s * " + N(0.8 + o.f1) + " + " + N(o.ph) + ") + 0.18 * Math.sin(s * " + N(2.1 + o.f2) + " + " + N(o.ph * 2) + ");\n" +
                "Math.max(0, Math.min(100, a * " + x.YO + " * 150))");
        }
        gblur(S, "FLUX Yumuşatma", 0.2 * Hh, N(0.2 * Hh) + " * " + x.SC);
        turb(S, "FLUX Akış", 140 * k, null, 420 * k, N(420 * k) + " * " + x.SC, 1.5, x.ST + "s * 25");
        opac(S, x.OP("1"));
        mode(B, S, "SCREEN", true);
    };

    // ---- Işık süzmesi: kadrajdan geçen yumuşak çapraz ışık huzmesi + hale ----
    BUILD.ov_flare = function (B) {
        var x = X(B), R = x.R, W = B.W, Hh = B.H;
        var cyc = x.ST + "var per = 3.4, u = (s % per) / per, v = Math.min(1, u / 0.8), e = 0.5 - 0.5 * Math.cos(Math.PI * v);\n";
        var S = flat(B, "Işık Süzmesi");
        var g = AE.grp(S, "Huzme");
        var ri = AE.sRect(S, g, [W * 0.16, Hh * 2.4], [0, 0]);
        try { AE.gi(S, g, ri).property("ADBE Vector Rect Size").expression = "[" + N(W * 0.16) + " * " + x.SC + ", " + N(Hh * 2.4) + "]"; } catch (e0) { }
        fillX(S, g, B.c1, R("Renk 1"));
        try { AE.gt(S, g, "ADBE Vector Rotation").setValue(22); } catch (e1) { }
        gx(S, g, "ADBE Vector Position", cyc + "[" + N(-0.35 * W) + " + " + N(1.7 * W) + " * e, " + N(Hh / 2) + "]");
        gx(S, g, "ADBE Vector Group Opacity", cyc + "Math.max(0, Math.min(100, Math.sin(Math.PI * v) * " + x.YO + " * 110))");
        var h = AE.grp(S, "Hale");
        AE.sEllipse(S, h, [W * 0.55, W * 0.4]);
        fillX(S, h, B.c1, R("Renk 1"));
        gx(S, h, "ADBE Vector Position", cyc + "[" + N(-0.1 * W) + " + " + N(1.2 * W) + " * e, " + N(Hh * 0.22) + " + " + N(Hh * 0.18) + " * e]");
        gx(S, h, "ADBE Vector Group Opacity", cyc + "Math.max(0, Math.min(100, (0.25 + 0.45 * Math.sin(Math.PI * v)) * " + x.YO + " * 80))");
        gx(S, h, "ADBE Vector Scale", "var m = 100 * " + x.SC + ";\n[m, m]");
        gblur(S, "FLUX Yumuşatma", 0.07 * W, N(0.07 * W) + " * " + x.SC);
        opac(S, x.OP("1"));
        mode(B, S, "SCREEN", true);
    };

    // ---- VHS bant: tarama çizgileri + kayan izleme bandı + renkli parazit ----
    BUILD.ov_vhs = function (B) {
        var x = X(B), R = x.R, k = B.k, W = B.W, Hh = B.H;
        // Renkli bant paraziti (Bindirme)
        var Z = solid(B, "Parazit", [0.5, 0.5, 0.5]);
        noise(Z, "FLUX Parazit", 30, "Math.min(100, " + R("Yoğunluk") + " * 0.5)", true);
        boxH(Z, "FLUX Yatay Akma", 2 * k, N(2 * k) + " * " + x.SC);
        posterize(Z, B);
        opac(Z, x.OP("0.6"));
        mode(B, Z, "OVERLAY", false);
        // İzleme bandı (Ekran)
        var T = solid(B, "İzleme Bandı", [0, 0, 0]);
        fractal(T, "FLUX Bant Gürültüsü", { contrast: 260, bright: -20, uni: 0, sw: 1200 * k, sh: Math.max(10, 12 * k),
            shEx: "Math.max(10, " + N(12 * k) + " * " + x.SC + ")", cplx: 2, seedEx: x.PT + "f * 5 + 1" });
        noise(T, "FLUX Renk Kumu", 35, null, true);
        try {
            var M = T.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
            M.property("ADBE Mask Shape").expression = x.PT + "var Hc = thisComp.height, Wc = thisComp.width;\n" +
                "var y = (time * Hc * 0.09) % (Hc * 1.5) - Hc * 0.25;\nseedRandom(Math.floor(time * 1.5) * 5 + 2, true);\n" +
                "if (random() < 0.25) { y = random(0, Hc); }\nvar h = Hc * (0.03 + " + x.YO + " * 0.05) * " + x.SC + ";\n" +
                "createPath([[-60, y - h], [Wc + 60, y - h], [Wc + 60, y + h], [-60, y + h]], [], [], true)";
            try { M.property("ADBE Mask Feather").setValue([0, 26 * k]); } catch (e1) { }
        } catch (e0) { }
        opac(T, x.OP("(0.45 + " + x.YO + " * 0.55)"));
        mode(B, T, "SCREEN", true);
        // Tarama çizgileri (Çarp)
        var S = flat(B, "Tarama Çizgileri"), g = AE.grp(S, "Çizgiler");
        var ri = AE.sRect(S, g, [W * 1.3, 1.6 * k], [W / 2, 0]);
        try { AE.gi(S, g, ri).property("ADBE Vector Rect Size").expression = "[thisComp.width * 1.3, Math.max(1, " + N(1.6 * k) + " * " + x.SC + ")]"; } catch (e2) { }
        AE.sFill(S, g, [0, 0, 0]);
        var rp = AE.repeater(S, g, Math.ceil(Hh / (4 * k)) + 3, [0, 4 * k]), rr = AE.gi(S, g, rp);
        try { rr.property("ADBE Vector Repeater Copies").expression = "Math.ceil(thisComp.height / Math.max(1, " + N(4 * k) + " * " + x.SC + ")) + 3"; } catch (e3) { }
        try { rr.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").expression = "[0, " + N(4 * k) + " * " + x.SC + "]"; } catch (e4) { }
        gx(S, g, "ADBE Vector Position", "[0, (time * " + N(14 * k) + ") % Math.max(1, " + N(4 * k) + " * " + x.SC + ") - " + N(4 * k) + "]");
        opac(S, x.OP("(0.2 + " + x.YO + " * 0.45)"));
        mode(B, S, "MULTIPLY", false);
    };

    // ---- TV paraziti: sürekli hafif parazit + rastgele tam parazit patlamaları ----
    BUILD.ov_static = function (B) {
        var x = X(B), k = B.k;
        function snow(nm) {
            var S = solid(B, nm, [0.5, 0.5, 0.5]);
            noise(S, "FLUX Parazit", 100, null, false);
            boxH(S, "FLUX Yatay Akma", 1.5 * k, N(1.5 * k) + " * " + x.SC);
            addFx(S, "ADBE Brightness & Contrast 2", "FLUX Kontrast", [["ADBE Brightness & Contrast 2-0003", RE.legacy, 0], ["ADBE Brightness & Contrast 2-0002", RE.contrast, 40]]);
            posterize(S, B);
            return S;
        }
        var P1 = snow("Patlama");
        opac(P1, x.PT + "seedRandom(Math.floor(time * 2.5) * 7 + 11, true);\nvar on = random() < 0.08 + " + x.YO + " * 0.3;\n" +
            "seedRandom(f * 3 + 5, true);\n" + x.OP("(on ? random(0.55, 0.95) : 0)"));
        mode(B, P1, "NORMAL", false);
        var P0 = snow("Parazit");
        opac(P0, x.OP("(0.15 + " + x.YO + " * 0.5)"));
        mode(B, P0, "OVERLAY", true);
        try { P1.moveToBeginning(); } catch (e0) { }
    };

    // ---- Ayar katmanları ----
    // Işık titremesi: kare kare parlaklık oynaması + film kapısı sallanması
    BUILD.ov_flicker = function (B, A) {
        var x = X(B), R = x.R;
        addFx(A, "ADBE Brightness & Contrast 2", "FLUX Titreme", [["ADBE Brightness & Contrast 2-0003", RE.legacy, 0],
            ["ADBE Brightness & Contrast 2-0001", RE.bright, 0, x.PT + "seedRandom(f * 7 + 1, true);\nvar y = " + R("Yoğunluk") + ";\n" +
                "var b = random(-1, 1) * y * 0.22;\nif (random() < 0.06) { b -= y * 0.35; }\nb"],
            ["ADBE Brightness & Contrast 2-0002", RE.contrast, 0, x.PT + "seedRandom(f * 7 + 2, true);\nrandom(-1, 1) * " + R("Yoğunluk") + " * 0.08"]]);
        addFx(A, "ADBE Geometry2", "FLUX Kapı Sallanması", [["ADBE Geometry2-0002", RE.pos, null,
            x.PT + "seedRandom(f * 3 + 4, true);\nvar a = " + R("Sallanma") + " * thisComp.height / 1080;\n[value[0] + random(-0.5, 0.5) * a, value[1] + random(-1, 1) * a]"]]);
        opac(A, x.OP("1"));
        return [];
    };
    // RGB ayrışma: kırmızı ve camgöbeği kanalları zıt yönlere (kenarlara doğru büyüyerek) kayar
    BUILD.ov_rgb = function (B, A) {
        var R = B.R, comp = B.comp;
        function chan(L, sgn, offs, R2) {
            var d = X({ R: R2 }).PT + "seedRandom(f * 5 + 3, true);\nvar j = 1 + random(-1, 1) * " + R2("Titreşim") + " / 100;\n" +
                "var d = " + R2("Yoğunluk") + " / 100 * 14 * thisComp.height / 1080 * j;\n";
            addFx(L, "ADBE Shift Channels", "FLUX Kanal", offs);
            addFx(L, "ADBE Geometry2", "FLUX Kayma", [["ADBE Geometry2-0002", RE.pos, null, d + "[value[0] + " + sgn + " * d * 0.6, value[1]]"],
                ["ADBE Geometry2-0004", RE.tScale, null, d + "value + " + sgn + " * d * 0.4 * 200 / thisComp.width"]]);
            AE.blend(L, "LIGHTEN");
            opac(L, "Math.max(0, Math.min(100, " + R2("Opaklık") + "))");
        }
        chan(A, -1, [["ADBE Shift Channels-0003", /green|yeşil/i, 11], ["ADBE Shift Channels-0004", /blue|mavi/i, 11]], R);
        var C = comp.layers.addSolid([1, 1, 1], AE.layerName(comp, A.name + " Camgöbeği"), comp.width, comp.height, B.pa, comp.duration);
        C.adjustmentLayer = true;
        try { C.label = 5; } catch (e0) { }
        B.span(C);
        var ref = "thisComp.layer(" + q(A.name) + ")";
        chan(C, 1, [["ADBE Shift Channels-0002", /red|kırmızı/i, 11]], function (nm) { return ref + ".effect(" + q(nm) + ")(1)"; });
        return [C];
    };

    // ---- Proje klasörü "FLUX" / benzersiz öğe adı ----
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
    // Kontroller (Expression Controls) — sıra: Opaklık, Yoğunluk, Hız, Ölçek, Renk 1/2, ek
    function controls(L, B) {
        var D = B.D, names = [], i;
        function sl(nm, v) { AE.slider(L, nm, v); names.push(nm); }
        sl("Opaklık", D.op);
        sl("Yoğunluk", B.yo);
        sl("Hız", D.spd ? 100 : B.fps);
        if (D.kind !== "adj") { sl("Ölçek", 100); }
        if (D.c1) { AE.colorCtl(L, "Renk 1", B.c1); names.push("Renk 1"); }
        if (D.c2) { AE.colorCtl(L, "Renk 2", B.c2); names.push("Renk 2"); }
        for (i = 0; D.ex && i < D.ex.length; i++) { sl(D.ex[i][0], D.ex[i][1]); }
        return names;
    }

    return function (comp, P, warns, list) {
        var id = String(P.id || "");
        if (!BUILD[id] || !DEF[id]) { throw new Fail("UNKNOWN", P.id); }
        var D = DEF[id], i, W = comp.width, Hh = comp.height, k = Hh / 1080;
        var fr = 30, pa = 1, fd;
        try { fr = comp.frameRate || (1 / comp.frameDuration) || 30; } catch (e0) { }
        try { pa = comp.pixelAspect || 1; } catch (e1) { }
        fd = 1 / fr;
        // Süre: tüm kompozisyon; katman seçiliyse seçili katmanların giriş-çıkış aralığı
        var t0 = 0, t1 = comp.duration, got = false;
        for (i = 0; list && i < list.length; i++) {
            try {
                var a = Number(list[i].inPoint), b = Number(list[i].outPoint);
                if (isNaN(a) || isNaN(b)) { continue; }
                if (b < a) { var tmp = a; a = b; b = tmp; }
                if (!got) { t0 = a; t1 = b; got = true; } else { t0 = Math.min(t0, a); t1 = Math.max(t1, b); }
            } catch (e2) { }
        }
        t0 = Math.max(0, t0); t1 = Math.min(comp.duration, t1);
        if (!(t1 - t0 >= fd)) { t0 = 0; t1 = comp.duration; }
        var dur = Math.max(fd, t1 - t0);

        var yo = AMT[String(P.amt)] || AMT.mid;
        var fps = Number(P.fps);
        fps = fps > 0 ? clamp(Math.round(fps), 1, 60) : 12;
        var over = BMS[String(P.blend || "auto").toLowerCase()] || null;
        var B = { comp: comp, P: P, D: D, W: W, H: Hh, k: k, pa: pa, fr: fr, yo: yo, fps: fps, over: over, warns: warns, mainLs: [],
            c1: AE.rgb(P.color, AE.rgb(D.c1, [1, 1, 1])), c2: AE.rgb(P.color2, AE.rgb(D.c2, [1, 1, 1])) };
        B.span = function (L) {
            try { L.outPoint = t1; } catch (e) { }
            try { L.inPoint = t0; } catch (e3) { }
        };
        var top = [], L;

        if (D.kind === "adj") {
            // ---- Ayar katmanı: doğrudan etkin kompozisyonda ----
            L = comp.layers.addSolid([1, 1, 1], AE.layerName(comp, "FLUX Kaplama · " + NAMES[id]), W, Hh, pa, comp.duration);
            L.adjustmentLayer = true;
            try { L.label = 5; } catch (e4) { }
            B.span(L);
            controls(L, B);
            B.R = function (nm) { return "effect(" + q(nm) + ")(1)"; };
            var extra = BUILD[id](B, L) || [];
            for (i = extra.length - 1; i >= 0; i--) { try { extra[i].moveToBeginning(); } catch (e5) { } top.push(extra[i]); }
            L.moveToBeginning();
            top.push(L);
        } else {
            // ---- Prekomp: içerik + Kontrol null'ı ----
            var pc = app.project.items.addComp(compName("FLUX Kaplama · " + NAMES[id]), W, Hh, pa, dur, fr);
            var fol = fluxFolder();
            if (fol) { try { pc.parentFolder = fol; } catch (e6) { } }
            B.C = pc;
            var K = pc.layers.addNull();
            K.name = "Kontrol";
            try { K.label = 2; } catch (e7) { }
            try { AE.tf(K, "ADBE Position").setValue([W / 2, Hh / 2]); } catch (e8) { }
            var ctl = controls(K, B);
            B.R = function (nm) { return "thisComp.layer(\"Kontrol\").effect(" + q(nm) + ")(1)"; };
            BUILD[id](B);
            try { K.moveToBeginning(); } catch (e9) { }
            // Essential Properties (AE 2019+)
            for (i = 0; i < ctl.length; i++) {
                try { AE.fx(K).property(ctl[i]).property(1).addToMotionGraphicsTemplateAs(pc, ctl[i]); } catch (e10) { }
            }
            L = comp.layers.add(pc);
            try { L.startTime = t0; } catch (e11) { }
            L.moveToBeginning();
            try { L.collapseTransformation = true; } catch (e12) { }
            AE.blend(L, over || D.bm);
            try { AE.tf(L, "ADBE Anchor Point").setValue([W / 2, Hh / 2, 0]); } catch (e13) { }
            try { AE.pos(L).setValue([W / 2, Hh / 2]); } catch (e14) { }
            try { L.label = 5; } catch (e15) { }
            top.push(L);
        }
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e16) { } }
        try { L.selected = true; } catch (e17) { }
        return top.length;
    };
});
