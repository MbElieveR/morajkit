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
        ov_grain: "Film Greni", ov_dust: "Toz ve Kıl", ov_scratch: "Film Çizikleri", ov_flicker: "Işık Titremesi",
        ov_grunge: "Grunge Vuruş", ov_paper: "Kağıt Dokusu", ov_ink: "Mürekkep Kenar",
        ov_leak: "Işık Sızıntısı", ov_flare: "Işık Süzmesi",
        ov_vhs: "VHS Bant", ov_static: "TV Paraziti", ov_rgb: "RGB Ayrışma",
        ov_anam: "Anamorfik Flare", ov_prism: "Prizma Işığı", ov_bokeh: "Bokeh Süzülmesi", ov_rays: "Işık Huzmeleri", ov_sparkle: "Işıltı",
        ov_vignette: "Vinyet", ov_letterbox: "Sinema Şeridi", ov_gate: "Film Kapısı", ov_rec: "Vizör REC",
        ov_motes: "Işık Zerreleri", ov_tint: "Renk Işıması"
    };
    // kind: "pc" prekomp | "adj" ayar katmanı; bm: otomatik karışım modu; op: varsayılan Opaklık
    // spd: Hız = akış hızı (%) (yumuşak ışıklar); yoksa Hız = kare hızı (fps, titrek film hissi)
    // ex: öğeye özel ek kaydırıcılar [ad, değer]
    // ctl (v5.2 çerçeveler): standart kontroller yerine öğeye özel liste [tür ("s" kaydırıcı | "c" renk | "b" onay kutusu), ad, değer];
    //   değer "YO" = paneldeki Yoğunluk. fix: paneldeki Karışım seçimi uygulanmaz (çerçeve / karartma her zaman Normal).
    var DEF = {
        ov_grain:   { kind: "pc", bm: "OVERLAY", op: 70 },
        ov_dust:    { kind: "pc", bm: "SCREEN", op: 100, c1: "#F4EFE4" },
        ov_scratch: { kind: "pc", bm: "SCREEN", op: 85, c1: "#F7F3EA" },
        ov_flicker: { kind: "adj", op: 100, ex: [["Sallanma", 3]] },
        ov_grunge:  { kind: "pc", bm: "OVERLAY", op: 85, ex: [["Vuruş", 120]] },
        ov_paper:   { kind: "pc", bm: "MULTIPLY", op: 80, c1: "#F1E6CF" },
        ov_ink:     { kind: "pc", bm: "MULTIPLY", op: 100, c1: "#15130F" },
        ov_leak:    { kind: "pc", bm: "SCREEN", op: 100, spd: true, c1: "#FF7A2E", c2: "#FF2E63" },
        ov_flare:   { kind: "pc", bm: "SCREEN", op: 90, spd: true, c1: "#FFE2B8" },
        ov_vhs:     { kind: "pc", bm: "SCREEN", op: 100 },
        ov_static:  { kind: "pc", bm: "OVERLAY", op: 100 },
        ov_rgb:     { kind: "adj", op: 100, ex: [["Titreşim", 30]] },
        ov_anam:    { kind: "pc", bm: "SCREEN", op: 100, spd: true, c1: "#4FB6FF", c2: "#EAF6FF" },
        ov_prism:   { kind: "pc", bm: "SCREEN", op: 90, spd: true, c1: "#FF4F7B", c2: "#3FD0FF", c3: "#FFE066" },
        ov_bokeh:   { kind: "pc", bm: "SCREEN", op: 100, spd: true, c1: "#FFC46B", c2: "#8FD8FF" },
        ov_rays:    { kind: "pc", bm: "SCREEN", op: 90, spd: true, c1: "#FFE6B0" },
        ov_sparkle: { kind: "pc", bm: "SCREEN", op: 100, spd: true, c1: "#FFFFFF", c2: "#FFD58A" },
        ov_vignette:  { kind: "pc", bm: "NORMAL", fix: true, ctl: [["s", "Miktar", "YO"], ["s", "Boyut", 100], ["s", "Yumuşaklık", 55], ["s", "Yuvarlaklık", 25], ["c", "Renk", "#000000"]] },
        ov_letterbox: { kind: "pc", bm: "NORMAL", fix: true, ctl: [["s", "Opaklık", 100], ["s", "Oran", 2.39], ["s", "Giriş Süresi", 0.8], ["b", "Çıkış Animasyonu", 1],
            ["c", "Renk", "#000000"], ["s", "Çizgi Opaklığı", 0], ["c", "Çizgi Rengi", "#FFFFFF"]] },
        ov_gate:      { kind: "pc", bm: "NORMAL", fix: true, ctl: [["s", "Opaklık", 100], ["s", "Kenar Payı", 3.5], ["s", "Köşe Yuvarlaklığı", 7], ["s", "Yumuşaklık", 1.2],
            ["s", "Sallanma", 1.5], ["s", "Işık Düşüşü", 35], ["c", "Renk", "#050505"]] },
        ov_rec:       { kind: "pc", bm: "NORMAL", fix: true, ctl: [["s", "Opaklık", 90], ["s", "Kenar Payı", 6], ["s", "Köşe Uzunluğu", 9], ["s", "Kalınlık", 4],
            ["s", "Yanıp Sönme", 1], ["c", "Çerçeve Rengi", "#FFFFFF"], ["c", "REC Rengi", "#FF3B30"]] },
        ov_motes:     { kind: "pc", bm: "SCREEN", op: 90, spd: true, c1: "#FFF1D2" },
        ov_tint:      { kind: "pc", bm: "SOFT_LIGHT", op: 80, spd: true, c1: "#FF8A4C", c2: "#4C7DFF" }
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
        fps: /frame|kare/i, pos: /^(position|konum)$/i, tScale: /^(scale|scale height|ölçek|ölçek yüksekliği)$/i,
        rShape: /^(ramp shape|rampa şekli|degrade şekli)$/i, rStart: /^(start of ramp|rampa başlangıcı|degrade başlangıcı)$/i,
        rStartC: /^(start colou?r|başlangıç rengi)$/i, rEnd: /^(end of ramp|rampa sonu|degrade sonu)$/i, rEndC: /^(end colou?r|bitiş rengi)$/i,
        rScatter: /^(ramp scatter|rampa dağılımı|degrade dağılımı)$/i, fCol: /^(colou?r|renk)$/i,
        hi: /^(highlights|vurgular|parlak alanlar)$/i, mid: /^(midtones|orta tonlar)$/i, sh: /^(shadows|gölgeler)$/i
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
    // Tam kare katmanlar için bulanıklık (kenar pikselleri tekrarlanır: kadraj kenarı kararmaz)
    function gblurR(L, nm, v, ex) {
        return addFx(L, "ADBE Gaussian Blur 2", nm, [["ADBE Gaussian Blur 2-0003", RE.rep, 1], ["ADBE Gaussian Blur 2-0001", RE.blur, Math.min(v, 2500), ex]]);
    }
    // İki rengin karışımı (ifade); t: 0 = a, 1 = b. b yoksa beyaza doğru açar.
    function mixEx(a, b, t) {
        return "var a = " + a + ", b = " + (b || "[1, 1, 1, 1]") + ";\n[a[0] + (b[0] - a[0]) * " + N(t) + ", a[1] + (b[1] - a[1]) * " + N(t) + ", a[2] + (b[2] - a[2]) * " + N(t) + ", 1]";
    }
    function mixV(a, b, t) { b = b || [1, 1, 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
    // Yumuşak ışık lekesi: siyah katı + radyal Gradient Ramp (merkez renk -> siyah). Ekran / Topla modunda siyah tamamen
    // görünmez: kenarı olmayan, yalnız ışığın kendisi. code: P (merkez [x, y]) ve r (yarıçap) değişkenlerini tanımlayan ifade.
    function glowSolid(B, nm, col, colEx, code, opEx, main) {
        var S = solid(B, nm, [0, 0, 0]), c0 = [B.W / 2, B.H / 2];
        addFx(S, "ADBE Ramp", "FLUX Işık", [["ADBE Ramp-0005", RE.rShape, 2],
            ["ADBE Ramp-0001", RE.rStart, c0, code + "P"],
            ["ADBE Ramp-0002", RE.rStartC, AE.c4(col), colEx],
            ["ADBE Ramp-0003", RE.rEnd, [c0[0] + B.H * 0.4, c0[1]], code + "[P[0] + Math.max(1, r), P[1]]"],
            ["ADBE Ramp-0004", RE.rEndC, [0, 0, 0, 1]],
            ["ADBE Ramp-0006", RE.rScatter, 0]]);
        // doğrusal düşüşün tepesini ve dış kenarını yuvarlar
        gblurR(S, "FLUX Yumuşatma", 0.06 * B.H, N(0.06 * B.H) + " * " + X(B).SC);
        opac(S, opEx);
        mode(B, S, "SCREEN", main);
        return S;
    }
    // Elips ifadesi (createPath, 4 nokta + teğet): cx, cy, rx, ry değişkenleri tanımlı olmalı
    var ELL = "var q = 0.5523;\ncreatePath([[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]], " +
        "[[-rx * q, 0], [0, -ry * q], [rx * q, 0], [0, ry * q]], [[rx * q, 0], [0, ry * q], [-rx * q, 0], [0, -ry * q]], true)";
    // Yumuşak kenarlı elips maske. sub: true -> çıkar (ortası boşalır, yalnız kenarlar kalır). code: cx, cy, rx, ry tanımlar.
    function softMask(L, B, code, fth, sub) {
        try {
            var M = L.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
            try { M.maskMode = sub ? MaskMode.SUBTRACT : MaskMode.ADD; } catch (e1) { }
            M.property("ADBE Mask Shape").expression = code + ELL;
            try { M.property("ADBE Mask Feather").setValue([fth * B.H, fth * B.H]); } catch (e2) { }
            try { M.property("ADBE Mask Feather").expression = "var f = thisComp.height * " + N(fth) + " * " + X(B).SC + ";\n[f, f]"; } catch (e3) { }
        } catch (e0) { }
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

    // ---- Işık sızıntısı: kenarlardan süzülen sıcak, yumuşak ışık lekeleri. Her leke radyal ışık (renk -> siyah),
    // Ekran modunda: siyah alan ya da keskin kenar (yumurta biçimli maske) yok, yalnız ışık kayar.
    BUILD.ov_leak = function (B) {
        var x = X(B), R = x.R, W = B.W, Hh = B.H, i;
        var BL = [
            { c: 1, x: 0.02, y: 0.3, r: 0.62, ax: 0.08, ay: 0.2, f1: 0.37, f2: 0.29, ph: 0.3 },
            { c: 2, x: 0.97, y: 0.78, r: 0.7, ax: 0.07, ay: 0.16, f1: 0.31, f2: 0.41, ph: 2.1 },
            { c: 3, x: 0.12, y: 0.96, r: 0.46, ax: 0.12, ay: 0.06, f1: 0.47, f2: 0.23, ph: 4.2 },
            { c: 1, x: 0.86, y: 0.04, r: 0.42, ax: 0.1, ay: 0.08, f1: 0.27, f2: 0.53, ph: 5.4 }
        ];
        for (i = 0; i < BL.length; i++) {
            var o = BL[i];
            var col = o.c === 3 ? H.lerp(B.c1, B.c2, 0.5) : (o.c === 1 ? B.c1 : B.c2);
            var cx = o.c === 3 ? mixEx(R("Renk 1"), R("Renk 2"), 0.5) : R("Renk " + o.c);
            var code = x.ST + "var P = [" + N(W * o.x) + " + Math.sin(s * " + N(o.f1) + " + " + N(o.ph) + ") * " + N(W * o.ax) + ", " +
                N(Hh * o.y) + " + Math.sin(s * " + N(o.f2) + " + " + N(o.ph * 1.7) + ") * " + N(Hh * o.ay) + "];\n" +
                "var r = " + N(W * o.r * 0.6) + " * (0.85 + 0.18 * Math.sin(s * " + N(o.f2 * 1.9) + " + " + N(o.ph) + ")) * " + x.SC + ";\n";
            glowSolid(B, "Işık " + (i + 1), col, cx, code,
                x.ST + "var a = 0.55 + 0.27 * Math.sin(s * " + N(0.8 + o.f1) + " + " + N(o.ph) + ") + 0.18 * Math.sin(s * " + N(2.1 + o.f2) + " + " + N(o.ph * 2) + ");\n" +
                x.OP("a * " + x.YO + " * 1.5"), true);
        }
    };

    // ---- Işık süzmesi: kadrajdan geçen yumuşak çapraz ışık huzmesi + radyal hale (siyah/keskin kenar yok) ----
    BUILD.ov_flare = function (B) {
        var x = X(B), R = x.R, W = B.W, Hh = B.H;
        var cyc = x.ST + "var per = 3.4, u = ((s % per) + per) % per / per, v = Math.min(1, u / 0.8), e = 0.5 - 0.5 * Math.cos(Math.PI * v);\n";
        var S = flat(B, "Işık Süzmesi");
        var g = AE.grp(S, "Huzme");
        var ri = AE.sRect(S, g, [W * 0.14, Hh * 2.4], [0, 0]);
        try { AE.gi(S, g, ri).property("ADBE Vector Rect Size").expression = "[" + N(W * 0.14) + " * " + x.SC + ", " + N(Hh * 2.4) + "]"; } catch (e0) { }
        fillX(S, g, B.c1, R("Renk 1"));
        try { AE.gt(S, g, "ADBE Vector Rotation").setValue(22); } catch (e1) { }
        gx(S, g, "ADBE Vector Position", cyc + "[" + N(-0.35 * W) + " + " + N(1.7 * W) + " * e, " + N(Hh / 2) + "]");
        gx(S, g, "ADBE Vector Group Opacity", cyc + "Math.max(0, Math.min(100, Math.sin(Math.PI * v) * " + x.YO + " * 110))");
        gblurR(S, "FLUX Yumuşatma", 0.09 * W, N(0.09 * W) + " * " + x.SC);
        opac(S, x.OP("1"));
        mode(B, S, "SCREEN", true);
        glowSolid(B, "Hale", B.c1, R("Renk 1"),
            cyc + "var P = [" + N(-0.1 * W) + " + " + N(1.2 * W) + " * e, " + N(Hh * 0.22) + " + " + N(Hh * 0.18) + " * e], r = " + N(W * 0.36) + " * " + x.SC + ";\n",
            cyc + x.OP("(0.25 + 0.45 * Math.sin(Math.PI * v)) * " + x.YO + " * 0.9"), true);
    };

    // ---- Anamorfik flare: yatayda süzülen ışık kaynağı, uzun mavi yatay çizgi + çekirdek + hayalet halkalar ----
    BUILD.ov_anam = function (B) {
        var x = X(B), R = x.R, k = B.k, W = B.W, Hh = B.H, i;
        var src = x.ST + "var per = 5.5, u = ((s % per) + per) % per / per, e = 0.5 - 0.5 * Math.cos(Math.PI * u);\n" +
            "var env = Math.pow(Math.sin(Math.PI * u), 1.5);\nvar P = [thisComp.width * (-0.12 + 1.24 * e), thisComp.height * (0.36 + 0.06 * Math.sin(s * 0.8))];\n";
        var S = flat(B, "Anamorfik Çizgi");
        var LN = [["Çizgi", 5, 100], ["Çizgi Halesi", 44, 35]];
        for (i = 0; i < LN.length; i++) {
            var g = AE.grp(S, LN[i][0]);
            var ri = AE.sRect(S, g, [W * 2.2, LN[i][1] * k], [0, 0]);
            try { AE.gi(S, g, ri).property("ADBE Vector Rect Size").expression = "[thisComp.width * 2.2, Math.max(1, " + N(LN[i][1] * k) + " * " + x.SC + ")]"; } catch (e0) { }
            fillX(S, g, B.c1, R("Renk 1"), LN[i][2]);
            gx(S, g, "ADBE Vector Position", src + "P");
            gx(S, g, "ADBE Vector Group Opacity", src + "Math.max(0, Math.min(100, env * 100))");
        }
        gblurR(S, "FLUX Yumuşatma", 8 * k, N(8 * k) + " * " + x.SC);
        opac(S, x.OP("Math.min(1, 0.35 + " + x.YO + ")"));
        mode(B, S, "SCREEN", true);
        // Hayaletler: kaynağın kadraj merkezine göre aynası boyunca dizilen yumuşak diskler
        var G = flat(B, "Hayaletler"), GH = [[0.35, 70, 40], [0.8, 150, 26], [1.25, 46, 45], [-0.45, 110, 22]];
        for (i = 0; i < GH.length; i++) {
            var h = AE.grp(G, "Hayalet " + (i + 1));
            AE.sEllipse(G, h, [GH[i][1] * k, GH[i][1] * k]);
            fillX(G, h, i % 2 ? B.c2 : B.c1, R(i % 2 ? "Renk 2" : "Renk 1"), GH[i][2]);
            gx(G, h, "ADBE Vector Position", src + "var Cc = [thisComp.width / 2, thisComp.height / 2];\n[Cc[0] + (Cc[0] - P[0]) * " + N(GH[i][0]) + ", Cc[1] + (Cc[1] - P[1]) * " + N(GH[i][0]) + "]");
            gx(G, h, "ADBE Vector Scale", "var m = 100 * " + x.SC + ";\n[m, m]");
            gx(G, h, "ADBE Vector Group Opacity", src + "Math.max(0, Math.min(100, env * 100))");
        }
        gblurR(G, "FLUX Yumuşatma", 3 * k, N(3 * k) + " * " + x.SC);
        opac(G, x.OP(x.YO + " * 0.9"));
        mode(B, G, "SCREEN", false);
        glowSolid(B, "Çekirdek", B.c2, R("Renk 2"), src + "var r = thisComp.height * 0.3 * " + x.SC + " * (0.6 + 0.4 * env);\n",
            src + x.OP("env * (0.45 + " + x.YO + " * 0.7)"), true);
    };

    // ---- Prizma ışığı: üç renkli, kromatik ayrışmış çapraz ışık bantları; yavaşça kayar ve nefes alır ----
    BUILD.ov_prism = function (B) {
        var x = X(B), R = x.R, W = B.W, Hh = B.H, i;
        var mv = x.ST + "var cx = thisComp.width * (0.5 + 0.34 * Math.sin(s * 0.33)), cy = thisComp.height / 2, sp = thisComp.width * 0.05 * (0.6 + " + x.YO + ") * " + x.SC + ";\n";
        var S = flat(B, "Prizma"), cols = [B.c1, B.c3, B.c2], refs = ["Renk 1", "Renk 3", "Renk 2"];
        for (i = 0; i < 3; i++) {
            var g = AE.grp(S, "Bant " + (i + 1));
            var ri = AE.sRect(S, g, [W * 0.075, Hh * 2.8], [0, 0]);
            try { AE.gi(S, g, ri).property("ADBE Vector Rect Size").expression = "[" + N(W * 0.075) + " * " + x.SC + ", thisComp.height * 2.8]"; } catch (e0) { }
            fillX(S, g, cols[i], R(refs[i]));
            try { AE.gt(S, g, "ADBE Vector Rotation").setValue(-24); } catch (e1) { }
            gx(S, g, "ADBE Vector Position", mv + "[cx + " + (i - 1) + " * sp * 0.9135, cy - " + (i - 1) + " * sp * 0.4067]");
            gx(S, g, "ADBE Vector Group Opacity", x.ST + "var a = 0.55 + 0.25 * Math.sin(s * 1.3 + " + N(i * 1.7) + ") + 0.2 * Math.sin(s * 2.9 + " + N(i * 2.3) + ");\n" +
                "Math.max(0, Math.min(100, a * " + x.YO + " * 140))");
        }
        gblurR(S, "FLUX Yumuşatma", 0.03 * W, N(0.03 * W) + " * " + x.SC);
        opac(S, x.OP("1"));
        mode(B, S, "SCREEN", true);
        var avg = "var a = " + R("Renk 1") + ", b = " + R("Renk 2") + ", c = " + R("Renk 3") + ";\n[(a[0] + b[0] + c[0]) / 3 * 0.5 + 0.5, (a[1] + b[1] + c[1]) / 3 * 0.5 + 0.5, (a[2] + b[2] + c[2]) / 3 * 0.5 + 0.5, 1]";
        glowSolid(B, "Parıltı", [1, 0.95, 0.9], avg, mv + "var P = [cx + thisComp.height * 0.2, thisComp.height * 0.12], r = thisComp.height * 0.5 * " + x.SC + ";\n",
            x.ST + x.OP("(0.4 + 0.2 * Math.sin(s * 0.9)) * " + x.YO), false);
    };

    // ---- Bokeh süzülmesi: odak dışı ışık diskleri (parlak kenarlı) yavaşça yükselir, salınır, nefes alır; iki derinlik ----
    BUILD.ov_bokeh = function (B) {
        var x = X(B), R = x.R, k = B.k, i, j;
        var LY = [{ nm: "Bokeh Uzak", n: 12, d0: 40, d1: 110, v0: 0.025, bl: 2, sd: 3 }, { nm: "Bokeh Yakın", n: 6, d0: 130, d1: 260, v0: 0.05, bl: 9, sd: 41 }];
        for (j = 0; j < LY.length; j++) {
            var o = LY[j], S = flat(B, o.nm);
            for (i = 0; i < o.n; i++) {
                var r1 = AE.rnd(i, o.sd), r2 = AE.rnd(i, o.sd + 1), r3 = AE.rnd(i, o.sd + 2), r4 = AE.rnd(i, o.sd + 3);
                var d = (o.d0 + (o.d1 - o.d0) * r3) * k, warm = AE.rnd(i, o.sd + 4) < 0.62, idx = j ? i * 2 + 1 : i;
                var g = AE.grp(S, "Disk " + (i + 1));
                AE.sEllipse(S, g, [d, d]);
                fillX(S, g, warm ? B.c1 : B.c2, R(warm ? "Renk 1" : "Renk 2"), 34);
                strokeX(S, g, warm ? B.c1 : B.c2, 2.5 * k, R(warm ? "Renk 1" : "Renk 2"), 70);
                gx(S, g, "ADBE Vector Position", x.ST + "var Wc = thisComp.width, Hc = thisComp.height, m = Hc * 1.4;\n" +
                    "var y = ((" + N(r2) + " * m - s * " + N(o.v0 + r4 * o.v0) + " * Hc) % m + m) % m - Hc * 0.2;\n" +
                    "[" + N(r1) + " * Wc + Math.sin(s * " + N(0.3 + r4 * 0.4) + " + " + N(r1 * 6) + ") * Wc * 0.025, y]");
                gx(S, g, "ADBE Vector Scale", x.ST + "var m = (0.92 + 0.08 * Math.sin(s * " + N(0.5 + r3) + " + " + N(r2 * 6) + ")) * 100 * " + x.SC + ";\n[m, m]");
                gx(S, g, "ADBE Vector Group Opacity", x.ST + "var on = Math.max(0, Math.min(1, 4 + " + x.YO + " * 15 - " + idx + "));\n" +
                    "Math.max(0, Math.min(100, on * (0.55 + 0.45 * Math.sin(s * " + N(0.6 + r1 * 0.8) + " + " + N(r4 * 6) + ")) * 100))");
            }
            gblurR(S, "FLUX Yumuşatma", o.bl * k, N(o.bl * k) + " * " + x.SC);
            opac(S, x.OP("Math.min(1, 0.4 + " + x.YO + ")"));
            mode(B, S, "SCREEN", true);
        }
    };

    // ---- Işık huzmeleri: üst köşedeki kaynaktan yelpaze gibi açılan, salınan, uzaklaştıkça sönen ışık şeritleri ----
    BUILD.ov_rays = function (B) {
        var x = X(B), R = x.R, k = B.k, i;
        var src = x.ST + "var Wc = thisComp.width, Hc = thisComp.height, P = [Wc * (0.2 + 0.08 * Math.sin(s * 0.21)), -Hc * 0.12];\n";
        var S = flat(B, "Huzmeler");
        for (i = 0; i < 7; i++) {
            var r1 = AE.rnd(i, 91), r2 = AE.rnd(i, 93), g = AE.grp(S, "Huzme " + (i + 1));
            var a0 = 30 + i * 13 + r1 * 6, w = 1.1 + r2 * 2.2;
            AE.sPath(S, g, null, null, null, true, src + "var a = (" + N(a0) + " + 4 * Math.sin(s * " + N(0.35 + r2 * 0.3) + " + " + N(i * 1.9) + ")) * Math.PI / 180;\n" +
                "var w = " + N(w) + " * (0.7 + " + x.YO + " * 0.6) * Math.PI / 180, L = Math.sqrt(Wc * Wc + Hc * Hc) * 1.4;\n" +
                "createPath([P, [P[0] + Math.cos(a - w) * L, P[1] + Math.sin(a - w) * L], [P[0] + Math.cos(a + w) * L, P[1] + Math.sin(a + w) * L]], [], [], true)");
            fillX(S, g, B.c1, R("Renk 1"));
            gx(S, g, "ADBE Vector Group Opacity", x.ST + "var a = 0.4 + 0.35 * Math.sin(s * " + N(0.5 + r1 * 0.6) + " + " + N(i * 2.1) + ") + 0.25 * Math.sin(s * " + N(1.3 + r2) + " + " + N(i * 0.7) + ");\n" +
                "Math.max(0, Math.min(100, a * " + N(55 + r2 * 40) + "))");
        }
        // kaynaktan uzaklaştıkça sönsün: büyük, çok yumuşak elips maske
        softMask(S, B, src + "var cx = P[0], cy = P[1], rx = Hc * 1.05, ry = Hc * 1.05;\n", 0.6, false);
        gblurR(S, "FLUX Yumuşatma", 14 * k, N(14 * k) + " * " + x.SC);
        opac(S, x.OP("Math.min(1, " + x.YO + " * 1.3)"));
        mode(B, S, "SCREEN", true);
        glowSolid(B, "Kaynak", B.c1, R("Renk 1"), src + "var r = Hc * 0.75 * " + x.SC + ";\n",
            x.ST + x.OP("(0.5 + 0.15 * Math.sin(s * 0.8)) * " + x.YO + " * 1.2"), false);
    };

    // ---- Işıltı: rastgele yerlerde doğup dönerek sönen dört köşeli yıldız parıltıları (yumuşak çevrim, parlama ile) ----
    BUILD.ov_sparkle = function (B) {
        var x = X(B), R = x.R, k = B.k, i, Rr = 34 * k, r = Rr * 0.14;
        var S = flat(B, "Işıltılar");
        var star = [[0, -Rr], [r, -r], [Rr, 0], [r, r], [0, Rr], [-r, r], [-Rr, 0], [-r, -r]];
        for (i = 0; i < 14; i++) {
            var r1 = AE.rnd(i, 51), r2 = AE.rnd(i, 53), sd = 7 + i * 19, g = AE.grp(S, "Işıltı " + (i + 1)), c2 = i % 3 === 1;
            AE.sPath(S, g, star, null, null, true);
            fillX(S, g, c2 ? B.c2 : B.c1, R(c2 ? "Renk 2" : "Renk 1"));
            AE.sEllipse(S, g, [Rr * 0.55, Rr * 0.55]);
            fillX(S, g, c2 ? B.c2 : B.c1, R(c2 ? "Renk 2" : "Renk 1"), 22);
            var cyc = x.ST + "var per = " + N(1.5 + r1 * 1.3) + ", v = s + " + N(r2 * 3) + ", c = Math.floor(v / per), u = v / per - c;\nseedRandom(c * 37 + " + sd + ", true);\n" +
                "var env = Math.pow(Math.sin(Math.PI * u), 2);\n";
            gx(S, g, "ADBE Vector Position", cyc + "[random(0.05, 0.95) * thisComp.width, random(0.05, 0.95) * thisComp.height]");
            gx(S, g, "ADBE Vector Scale", cyc + "random(); random();\nvar m = env * random(0.45, 1.25) * 100 * " + x.SC + ";\n[m, m]");
            gx(S, g, "ADBE Vector Rotation", cyc + "u * 70 - 35");
            gx(S, g, "ADBE Vector Group Opacity", cyc + "var on = Math.max(0, Math.min(1, 4 + " + x.YO + " * 12 - " + i + "));\nMath.max(0, Math.min(100, env * on * 100))");
        }
        try { AE.glow(S, 22 * k, 1.2); } catch (e0) { }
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

    // ==================================================================
    // v5.2 (ovl3): çerçeve kaplamaları + yumuşak ışık kaplamaları
    // Çerçeveler (Vinyet, Sinema Şeridi, Film Kapısı, Vizör REC) öğeye özel kontrollerle gelir (DEF.ctl): Özelleştir panelinde
    // Türkçe adlarıyla görünür. Karışım her zaman Normal (DEF.fix).
    // ==================================================================
    // DEF.ctl varsayılanı (renk -> [r, g, b])
    function cv(B, nm) {
        var c = B.D.ctl || [], i;
        for (i = 0; i < c.length; i++) {
            if (c[i][1] === nm) { return c[i][0] === "c" ? AE.rgb(c[i][2], [0, 0, 0]) : (c[i][2] === "YO" ? B.yo : c[i][2]); }
        }
        return null;
    }
    function fillFx(L, B, nm) {
        return addFx(L, "ADBE Fill", "FLUX Renk", [["ADBE Fill-0002", RE.fCol, AE.c4(cv(B, nm) || [0, 0, 0]), B.R(nm)]]);
    }
    // Yuvarlak köşeli dikdörtgen yolu (ifade): x0, y0, x1, y1, r tanımlı olmalı
    var RRECT = "var q = r * 0.5523;\ncreatePath([[x0 + r, y0], [x1 - r, y0], [x1, y0 + r], [x1, y1 - r], [x1 - r, y1], [x0 + r, y1], [x0, y1 - r], [x0, y0 + r]], " +
        "[[-q, 0], [0, 0], [0, -q], [0, 0], [q, 0], [0, 0], [0, q], [0, 0]], [[0, 0], [q, 0], [0, 0], [0, q], [0, 0], [-q, 0], [0, 0], [0, -q]], true)";
    // Vinyet maskesi (çıkarma): ortası açık elips, kenarlar yumuşak koyulaşır. gEx boyut (1 = kadraj), uEx yuvarlaklık 0..1, fEx yumuşaklık 0..1
    function vigMask(L, gEx, uEx, fEx) {
        try {
            var M = L.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
            try { M.maskMode = MaskMode.SUBTRACT; } catch (e1) { }
            M.property("ADBE Mask Shape").expression = "var Wc = thisComp.width, Hc = thisComp.height, cx = Wc / 2, cy = Hc / 2;\n" +
                "var g = Math.max(0.05, " + gEx + "), u = clamp(" + uEx + ", 0, 1);\n" +
                "var ax = Wc * 0.52 * g, ay = Hc * 0.52 * g, rc = Math.sqrt(ax * ay);\nvar rx = ax + (rc - ax) * u, ry = ay + (rc - ay) * u;\n" + ELL;
            try { M.property("ADBE Mask Feather").setValue([500, 500]); } catch (e2) { }
            try { M.property("ADBE Mask Feather").expression = "var f = thisComp.height * (0.04 + 0.96 * clamp(" + fEx + ", 0, 1.5));\n[f, f]"; } catch (e3) { }
        } catch (e0) { }
    }
    function shadowFx(L, k) {
        addFx(L, "ADBE Drop Shadow", "FLUX Gölge", [["ADBE Drop Shadow-0002", /^(opacity|opaklık|saydamlık)$/i, 90],
            ["ADBE Drop Shadow-0004", /^(distance|uzaklık|mesafe)$/i, 0], ["ADBE Drop Shadow-0005", /^(softness|yumuşaklık)$/i, 8 * k]]);
    }

    // ---- Vinyet: kadraj kenarlarını yumuşakça koyulaştırır (Miktar, Boyut, Yumuşaklık, Yuvarlaklık, Renk) ----
    BUILD.ov_vignette = function (B) {
        var R = B.R, S = solid(B, "Vinyet", [0, 0, 0]);
        fillFx(S, B, "Renk");
        vigMask(S, R("Boyut") + " / 100", R("Yuvarlaklık") + " / 100", R("Yumuşaklık") + " / 100");
        opac(S, "clamp(" + R("Miktar") + ", 0, 100)");
        mode(B, S, "NORMAL", false);
    };

    // ---- Sinema şeridi: üst / alt siyah bantlar (Oran = en-boy oranı, ör. 2.39) içeri kayar; isteğe bağlı çıkış + ince kenar çizgisi ----
    BUILD.ov_letterbox = function (B) {
        var R = B.R, k = B.k, W = B.W, Hh = B.H, i;
        var an = "var Wc = thisComp.width, Hc = thisComp.height, D = thisComp.duration;\n" +
            "var h = Math.max(0, (Hc - Wc / Math.max(0.1, " + R("Oran") + ")) / 2);\n" +
            "var d = Math.max(0.01, " + R("Giriş Süresi") + "), u = clamp(time / d, 0, 1), e = 1 - Math.pow(1 - u, 3);\n" +
            "if (" + R("Çıkış Animasyonu") + " > 0) { var v = clamp((D - thisComp.frameDuration - time) / d, 0, 1); e = e * (1 - Math.pow(1 - v, 3)); }\n";
        var S = flat(B, "Sinema Şeridi");
        // önce çizgiler (şekil katmanında ilk grup en üstte çizilir)
        var LN = [["Çizgi Üst", "h * e"], ["Çizgi Alt", "Hc - h * e"]];
        for (i = 0; i < 2; i++) {
            var gl = AE.grp(S, LN[i][0]);
            var rl = AE.sRect(S, gl, [W + 40 * k, 2 * k], [0, 0]);
            try { AE.gi(S, gl, rl).property("ADBE Vector Rect Size").expression = "[thisComp.width + 40, Math.max(1, 2 * thisComp.height / 1080)]"; } catch (e0) { }
            fillX(S, gl, cv(B, "Çizgi Rengi"), R("Çizgi Rengi"));
            gx(S, gl, "ADBE Vector Position", an + "[Wc / 2, " + LN[i][1] + "]");
            gx(S, gl, "ADBE Vector Group Opacity", an + "h * e > 0.5 ? clamp(" + R("Çizgi Opaklığı") + ", 0, 100) : 0");
        }
        var BN = [["Üst Bant", "h * e - h / 2 - 1"], ["Alt Bant", "Hc - h * e + h / 2 + 1"]];
        for (i = 0; i < 2; i++) {
            var g = AE.grp(S, BN[i][0]);
            var ri = AE.sRect(S, g, [W + 40 * k, Hh * 0.12], [0, 0]);
            try { AE.gi(S, g, ri).property("ADBE Vector Rect Size").expression = an + "[Wc + 40, h + 2]"; } catch (e1) { }
            fillX(S, g, cv(B, "Renk"), R("Renk"));
            gx(S, g, "ADBE Vector Position", an + "[Wc / 2, " + BN[i][1] + "]");
        }
        opac(S, "clamp(" + R("Opaklık") + ", 0, 100)");
        mode(B, S, "NORMAL", false);
    };

    // ---- Film kapısı: yuvarlak köşeli projeksiyon penceresi, yumuşak kenar, hafif kapı sallanması + içte ışık düşüşü ----
    BUILD.ov_gate = function (B) {
        var R = B.R, k = B.k, W = B.W, Hh = B.H, pad = Math.round(120 * k);
        // İçte ışık düşüşü (pencerenin içinde hafif vinyet)
        var V = solid(B, "Işık Düşüşü", [0, 0, 0]);
        fillFx(V, B, "Renk");
        vigMask(V, "1.08", "0.15", "0.7");
        opac(V, "clamp(" + R("Işık Düşüşü") + ", 0, 100) * clamp(" + R("Opaklık") + ", 0, 100) / 100");
        mode(B, V, "NORMAL", false);
        // Kapı: kadrajdan büyük katı (sallanınca kenar açılmasın), ortası yuvarlak dikdörtgen maskeyle boşaltılmış
        var S = B.C.layers.addSolid([0, 0, 0], AE.layerName(B.C, "Film Kapısı"), W + 2 * pad, Hh + 2 * pad, B.pa, B.C.duration);
        try { S.label = 5; } catch (e0) { }
        fillFx(S, B, "Renk");
        try {
            var M = S.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
            try { M.maskMode = MaskMode.SUBTRACT; } catch (e1) { }
            M.property("ADBE Mask Shape").expression = "var Wc = thisComp.width, Hc = thisComp.height, ox = (width - Wc) / 2, oy = (height - Hc) / 2;\n" +
                "var m = Hc * Math.max(0, " + R("Kenar Payı") + ") / 100;\nm = Math.min(m, Hc * 0.45);\n" +
                "var r = clamp(Hc * " + R("Köşe Yuvarlaklığı") + " / 100, 0, (Hc - 2 * m) / 2 - 1);\n" +
                "var x0 = ox + m, y0 = oy + m, x1 = ox + Wc - m, y1 = oy + Hc - m;\n" + RRECT;
            try { M.property("ADBE Mask Feather").setValue([12 * k, 12 * k]); } catch (e2) { }
            try { M.property("ADBE Mask Feather").expression = "var f = thisComp.height * Math.max(0, " + R("Yumuşaklık") + ") / 100;\n[f, f]"; } catch (e3) { }
        } catch (e4) { }
        try {
            AE.tf(S, "ADBE Position").expression = "posterizeTime(12);\nvar a = " + R("Sallanma") + " * thisComp.height / 1080;\n" +
                "seedRandom(Math.floor(time * 12) * 3 + 7, true);\nvar w = [random(-0.35, 0.35) * a, random(-1, 1) * a];\n" +
                "[value[0] + w[0] + Math.sin(time * 1.7) * a * 0.3, value[1] + w[1] + Math.sin(time * 2.3 + 1) * a * 0.5]";
        } catch (e5) { }
        opac(S, "clamp(" + R("Opaklık") + ", 0, 100)");
        mode(B, S, "NORMAL", false);
    };

    // ---- Vizör REC: köşe çerçeveleri, merkez artısı, yanıp sönen REC noktası, zaman kodu, pil ve çekim bilgisi ----
    BUILD.ov_rec = function (B) {
        var R = B.R, k = B.k, W = B.W, Hh = B.H, i, fr = Math.round(B.fr || 25);
        var fc = cv(B, "Çerçeve Rengi"), rc = cv(B, "REC Rengi");
        var M0 = "var Wc = thisComp.width, Hc = thisComp.height, m = Hc * clamp(" + R("Kenar Payı") + ", 0, 40) / 100;\n";
        var S = flat(B, "Vizör");
        // REC noktası
        var gd = AE.grp(S, "REC Noktası");
        AE.sEllipse(S, gd, [22 * k, 22 * k]);
        fillX(S, gd, rc, R("REC Rengi"));
        gx(S, gd, "ADBE Vector Position", M0 + "[m + Hc * 0.045, m + Hc * 0.05]");
        gx(S, gd, "ADBE Vector Group Opacity", "var f = " + R("Yanıp Sönme") + ";\nf > 0 ? (Math.floor(time * f * 2) % 2 ? 0 : 100) : 100");
        // Köşeler
        var CN = [["Köşe Sol Üst", "[[m, m + L], [m, m], [m + L, m]]"], ["Köşe Sağ Üst", "[[Wc - m - L, m], [Wc - m, m], [Wc - m, m + L]]"],
            ["Köşe Sağ Alt", "[[Wc - m, Hc - m - L], [Wc - m, Hc - m], [Wc - m - L, Hc - m]]"], ["Köşe Sol Alt", "[[m + L, Hc - m], [m, Hc - m], [m, Hc - m - L]]"]];
        var SW = "Math.max(0.5, " + R("Kalınlık") + ") * thisComp.height / 1080";
        function strokeOf(g, mult) {
            var si = strokeX(S, g, fc, 4 * k * mult, R("Çerçeve Rengi"));
            try { AE.gi(S, g, si).property("ADBE Vector Stroke Width").expression = SW + (mult !== 1 ? " * " + N(mult) : ""); } catch (e0) { }
            try { AE.gi(S, g, si).property("ADBE Vector Stroke Line Cap").setValue(1); } catch (e1) { }
            try { AE.gi(S, g, si).property("ADBE Vector Stroke Line Join").setValue(1); } catch (e2) { }
        }
        for (i = 0; i < CN.length; i++) {
            var g = AE.grp(S, CN[i][0]);
            AE.sPath(S, g, [[0, 0], [0, 1]], null, null, false, M0 + "var L = Hc * Math.max(0, " + R("Köşe Uzunluğu") + ") / 100;\ncreatePath(" + CN[i][1] + ", [], [], false)");
            strokeOf(g, 1);
        }
        // Merkez artısı
        var gc = AE.grp(S, "Artı");
        AE.sPath(S, gc, [[0, 0], [1, 0]], null, null, false, "var c = [thisComp.width / 2, thisComp.height / 2], a = thisComp.height * 0.022;\ncreatePath([[c[0] - a, c[1]], [c[0] + a, c[1]]], [], [], false)");
        AE.sPath(S, gc, [[0, 0], [0, 1]], null, null, false, "var c = [thisComp.width / 2, thisComp.height / 2], a = thisComp.height * 0.022;\ncreatePath([[c[0], c[1] - a], [c[0], c[1] + a]], [], [], false)");
        strokeOf(gc, 0.6);
        // Pil (sağ alt)
        var gb = AE.grp(S, "Pil");
        var bw = 46 * k, bh = 22 * k;
        AE.sRect(S, gb, [bw * 0.62, bh * 0.56], [-bw * 0.13, 0]);
        fillX(S, gb, fc, R("Çerçeve Rengi"));
        AE.sRect(S, gb, [4 * k, bh * 0.42], [bw / 2 + 3 * k, 0]);
        fillX(S, gb, fc, R("Çerçeve Rengi"));
        var gbo = AE.grp(S, "Pil Çerçevesi");
        AE.sRect(S, gbo, [bw, bh], [0, 0], 3 * k);
        var so = strokeX(S, gbo, fc, 2.5 * k, R("Çerçeve Rengi"));
        try { AE.gi(S, gbo, so).property("ADBE Vector Stroke Width").expression = N(2.5) + " * thisComp.height / 1080"; } catch (e3) { }
        var PB = M0 + "[Wc - m - Hc * 0.055, Hc - m - Hc * 0.048]";
        gx(S, gb, "ADBE Vector Position", PB);
        gx(S, gbo, "ADBE Vector Position", PB);
        shadowFx(S, k);
        opac(S, "clamp(" + R("Opaklık") + ", 0, 100)");
        mode(B, S, "NORMAL", false);
        // Yazılar: REC ve çekim bilgisi düzenlenebilir (Özelleştir), zaman kodu ifadeyle akar
        var TX = [["REC", "REC", 34, "left", "[m + Hc * 0.075, m + Hc * 0.05 + Hc * 0.0115]", ""],
            ["Zaman Kodu", "00:00:00:00", 34, "right", "[Wc - m - Hc * 0.035, m + Hc * 0.05 + Hc * 0.0115]", "timeToTimecode(time)"],
            ["Çekim Bilgisi", "ISO 400    F2.8    1/" + (fr * 2) + "    " + fr + "p", 26, "left", "[m + Hc * 0.035, Hc - m - Hc * 0.048 + Hc * 0.009]", ""]];
        for (i = 0; i < TX.length; i++) {
            var T = AE.newText(B.C, TX[i][1], TX[i][2] * k, fc, TX[i][0], "body", 600);
            try { T.name = TX[i][0]; } catch (e8) { } // yeni prekomp: ad benzersiz (addText katmanı yazıyla adlandırır: "REC" -> "REC 2" olmasın)
            AE.just(T, TX[i][3]);
            try { T.label = 5; } catch (e4) { }
            if (TX[i][5]) { try { T.property("ADBE Text Properties").property("ADBE Text Document").expression = TX[i][5]; } catch (e5) { } }
            try { AE.tf(T, "ADBE Position").expression = M0 + TX[i][4]; } catch (e6) { }
            fillFx(T, B, "Çerçeve Rengi");
            shadowFx(T, k);
            opac(T, "clamp(" + R("Opaklık") + ", 0, 100)");
        }
    };

    // ---- Işık zerreleri: havada asılı, ışıkta parlayan ince toz zerrecikleri; yavaşça süzülür, yanıp söner (iki derinlik) ----
    BUILD.ov_motes = function (B) {
        var x = X(B), R = x.R, k = B.k, i, j;
        var LY = [{ nm: "Zerreler", n: 30, d0: 2.5, d1: 6, bl: 0.5, v: 0.02, sd: 11 }, { nm: "Yakın Zerreler", n: 8, d0: 9, d1: 17, bl: 4, v: 0.04, sd: 57 }];
        for (j = 0; j < LY.length; j++) {
            var o = LY[j], S = flat(B, o.nm);
            for (i = 0; i < o.n; i++) {
                var r1 = AE.rnd(i, o.sd), r2 = AE.rnd(i, o.sd + 1), r3 = AE.rnd(i, o.sd + 2), r4 = AE.rnd(i, o.sd + 3), r5 = AE.rnd(i, o.sd + 4);
                var d = (o.d0 + (o.d1 - o.d0) * r3) * k, mg = d * 3;
                var g = AE.grp(S, "Zerre " + (i + 1));
                AE.sEllipse(S, g, [d, d]);
                fillX(S, g, B.c1, R("Renk 1"));
                gx(S, g, "ADBE Vector Position", x.ST + "var Wc = thisComp.width, Hc = thisComp.height, mg = " + N(mg) + ", A = Wc + 2 * mg, Bh = Hc + 2 * mg;\n" +
                    "var px = " + N(r1) + " * A + s * " + N((r4 - 0.5) * o.v) + " * Hc + Math.sin(s * " + N(0.3 + r5 * 0.5) + " + " + N(r2 * 6.28) + ") * Hc * 0.03;\n" +
                    "var py = " + N(r2) + " * Bh - s * " + N(o.v * (0.35 + r4 * 0.65)) + " * Hc + Math.sin(s * " + N(0.25 + r3 * 0.4) + " + " + N(r1 * 6.28) + ") * Hc * 0.02;\n" +
                    "[(px % A + A) % A - mg, (py % Bh + Bh) % Bh - mg]");
                gx(S, g, "ADBE Vector Scale", "var m = 100 * " + x.SC + ";\n[m, m]");
                gx(S, g, "ADBE Vector Group Opacity", x.ST + "var on = clamp(" + N(o.n * 0.3) + " + " + x.YO + " * " + N(o.n) + " - " + i + ", 0, 1);\n" +
                    "var tw = 0.5 + 0.5 * Math.sin(s * " + N(0.8 + r5 * 1.9) + " + " + N(r3 * 6.28) + ");\nclamp(on * (0.3 + 0.7 * tw * tw) * 100, 0, 100)");
            }
            gblurR(S, "FLUX Yumuşatma", o.bl * k, N(o.bl * k) + " * " + x.SC);
            if (j === 0) { try { AE.glow(S, 8 * k, 0.9); } catch (e0) { } }
            opac(S, x.OP("Math.min(1, 0.45 + " + x.YO + ")"));
            mode(B, S, "SCREEN", true);
        }
    };

    // ---- Renk ışıması: iki renkli, yavaşça dönen yumuşak gradyan yıkama (Yumuşak Işık) + köşeden hafif ışıma ----
    BUILD.ov_tint = function (B) {
        var x = X(B), R = x.R;
        var ang = x.ST + "var Wc = thisComp.width, Hc = thisComp.height, a = 0.55 + 0.45 * Math.sin(s * 0.6283), L = Hc * 0.75 * " + x.SC + ";\n" +
            "var dx = Math.cos(a) * L, dy = Math.sin(a) * L;\n";
        var S = solid(B, "Renk Yıkaması", [0, 0, 0]);
        addFx(S, "ADBE Ramp", "FLUX Gradyan", [["ADBE Ramp-0005", RE.rShape, 1],
            ["ADBE Ramp-0001", RE.rStart, [0, 0], ang + "[Wc / 2 - dx, Hc / 2 - dy]"],
            ["ADBE Ramp-0002", RE.rStartC, AE.c4(B.c1), R("Renk 1")],
            ["ADBE Ramp-0003", RE.rEnd, [B.W, B.H], ang + "[Wc / 2 + dx, Hc / 2 + dy]"],
            ["ADBE Ramp-0004", RE.rEndC, AE.c4(B.c2), R("Renk 2")],
            ["ADBE Ramp-0006", RE.rScatter, 12]]);
        opac(S, x.OP("Math.min(1, " + x.YO + " * 1.35)"));
        mode(B, S, "NORMAL", false);
        glowSolid(B, "Işıma", mixV(B.c1, null, 0.35), mixEx(R("Renk 1"), null, 0.35),
            ang + "var P = [Wc / 2 - dx * 1.1, Hc / 2 - dy * 1.1], r = Hc * 0.8 * " + x.SC + ";\n",
            x.ST + x.OP("(0.35 + 0.15 * Math.sin(s * 1.2566)) * " + x.YO), false);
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
    function checkbox(L, nm, v) {
        try {
            var e = AE.fx(L).addProperty("ADBE Checkbox Control");
            e.name = nm;
            AE.fxp(L, nm, "ADBE Checkbox Control-0001", /checkbox|onay/i).setValue(v ? 1 : 0);
        } catch (x) { }
    }
    // Kontroller (Expression Controls) — sıra: Opaklık, Yoğunluk, Hız, Ölçek, Renk 1/2, ek
    function controls(L, B) {
        var D = B.D, names = [], i;
        function sl(nm, v) { AE.slider(L, nm, v); names.push(nm); }
        if (D.ctl) {
            for (i = 0; i < D.ctl.length; i++) {
                var c = D.ctl[i], v = c[2] === "YO" ? B.yo : c[2];
                if (c[0] === "c") { AE.colorCtl(L, c[1], AE.rgb(v, [1, 1, 1])); names.push(c[1]); }
                else if (c[0] === "b") { checkbox(L, c[1], v); names.push(c[1]); }
                else { sl(c[1], v); }
            }
            return names;
        }
        sl("Opaklık", D.op);
        sl("Yoğunluk", B.yo);
        sl("Hız", D.spd ? 100 : B.fps);
        if (D.kind !== "adj") { sl("Ölçek", 100); }
        if (D.c1) { AE.colorCtl(L, "Renk 1", B.c1); names.push("Renk 1"); }
        if (D.c2) { AE.colorCtl(L, "Renk 2", B.c2); names.push("Renk 2"); }
        if (D.c3) { AE.colorCtl(L, "Renk 3", B.c3); names.push("Renk 3"); }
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
        var over = D.fix ? null : (BMS[String(P.blend || "auto").toLowerCase()] || null);
        var B = { comp: comp, P: P, D: D, W: W, H: Hh, k: k, pa: pa, fr: fr, yo: yo, fps: fps, over: over, warns: warns, mainLs: [],
            c1: AE.rgb(P.color, AE.rgb(D.c1, [1, 1, 1])), c2: AE.rgb(P.color2, AE.rgb(D.c2, [1, 1, 1])), c3: AE.rgb(P.color3, AE.rgb(D.c3, [1, 1, 1])) };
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
