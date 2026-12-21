/* FLUX — Cihazlar modülü (After Effects)
 * Hareketli telefon, tablet, saat, laptop, monitör ve laptop + telefon mock-up'ları (marka/logo yok, jenerik).
 * Tamamen shape katmanlarıyla prosedürel çizilir; görüntü dosyası yok.
 *  - Her öğe tek prekomp: "FLUX Cihaz · <ad>". İçinde: "Kontrol" null'ı (Expression Control'ler),
 *    "Sahne" (sığdırma ölçeği) > "Yerleşim" (giriş hareketi) > "Eğim" (3D eğim / yüzme) null zinciri,
 *    3D shape katmanları (Arka, Kenar ×4, Gövde, Ön Detay) ve "Ekran" adlı iç prekomp (yuvarlak köşe maskeli).
 *  - Ekran prekompu cihazın gerçek ekran çözünürlüğündedir (ör. telefon 1080×2340): içine kendi videonu koy.
 *    Ekleme anında seçili bir video/görsel katmanı varsa o katman ekranın içine taşınır ve ekranı dolduracak
 *    şekilde ölçeklenir (Kaydırma öğesinde genişliğe oturur ve yukarı kayar).
 *  - 3D: prekomp içindeki 3D katmanlar varsayılan kompozisyon kamerasıyla çizilir (kamera katmanı yok);
 *    cihaz boyutu kompozisyonun genişlik / yüksekliğine göre sığdırılır (16:9, 9:16, 1:1).
 *  - Tüm hareket ifadelerle (expression) Kontrol'deki değerlere bağlı: anahtar kare yok.
 * Kontroller: Gövde Rengi, Çerçeve Rengi, (Kayış Rengi), Ölçek, Eğim, Açı, Salınım, Hız, Animasyon Süresi,
 *   Gölge Opaklığı, Yansıma (onay kutusu), (Kapak Açısı).
 * Moraj.ext("device", ...) — host.jsx'ten sonra yüklenir. ES3.
 */
Moraj.ext("device", function (AE, H) {
    var Fail = H.Fail, clamp = H.clamp;
    var N = function (v) { return AE.n(v); };
    function q(s) { return "\"" + String(s).replace(/\\/g, "\\\\").replace(/"/g, "\\\"") + "\""; }
    var KAPPA = 0.5523;

    var DEVN = { phone: "Telefon", tablet: "Tablet", watch: "Saat", laptop: "Laptop", monitor: "Monitör", screen: "Ekran", tv: "TV" };
    // dev: cihaz(lar); mo: giriş hareketi (rise: alttan yükselme, spin: Y ekseninde dönerek); amp: Salınım (yüzme, derece);
    // yaw: Eğim (Y açısı, derece); scroll: ekran içeriği yukarı kayar; lid: laptop kapağı açılır; rot: dikey/yatay seçilebilir
    var ITEMS = {
        dv_phone:        { nm: "Telefon",            dev: "phone",   mo: "rise", amp: 0, yaw: 0, rot: true },
        dv_phone_float:  { nm: "Yüzen Telefon",      dev: "phone",   mo: "rise", amp: 6, yaw: -14, rot: true },
        dv_phone_spin:   { nm: "Dönen Telefon",      dev: "phone",   mo: "spin", amp: 0, yaw: -8, rot: true },
        dv_phone_scroll: { nm: "Kayan Ekran",        dev: "phone",   mo: "rise", amp: 0, yaw: 0, scroll: true },
        dv_tablet:       { nm: "Tablet",             dev: "tablet",  mo: "rise", amp: 0, yaw: 0, rot: true },
        dv_tablet_float: { nm: "Yüzen Tablet",       dev: "tablet",  mo: "rise", amp: 5, yaw: -12, rot: true },
        dv_watch:        { nm: "Akıllı Saat",        dev: "watch",   mo: "rise", amp: 5, yaw: -10 },
        dv_laptop:       { nm: "Laptop",             dev: "laptop",  mo: "rise", amp: 0, yaw: 0 },
        dv_laptop_open:  { nm: "Açılan Laptop",      dev: "laptop",  mo: "rise", amp: 0, yaw: 0, lid: true },
        dv_monitor:      { nm: "Monitör",            dev: "monitor", mo: "rise", amp: 0, yaw: 0 },
        dv_duo:          { nm: "Laptop ve Telefon",  dev: "duo",     mo: "rise", amp: 2.5, yaw: 0 },
        dv_screen:       { nm: "Düz Ekran",          dev: "screen",  mo: "none", amp: 0, yaw: 0 },
        dv_tv:           { nm: "TV Ekranı",          dev: "tv",      mo: "rise", amp: 0, yaw: 0 }
    };
    // Renk seçenekleri: gövde, çerçeve (ön cam), kayış
    var COLS = {
        night:  { body: "#2E3036", bezel: "#08090B", strap: "#24262B" },
        silver: { body: "#C9CDD3", bezel: "#0A0B0D", strap: "#AEB3BB" },
        white:  { body: "#F1F2F4", bezel: "#0A0B0D", strap: "#ECEBE7" }
    };
    var PACE = { slow: { A: 1.6, hz: 70 }, med: { A: 1.2, hz: 100 }, fast: { A: 0.85, hz: 140 } };
    var SIZE = { s: 82, m: 100, l: 115 };
    // Giriş hareketinin başlangıç açıları (Y, X, Z)
    var ENTRY = { rise: [-16, -10, 3], spin: [-200, 0, 0], slide: [-36, 0, -4], none: [0, 0, 0] };

    // ------------------------------------------------------------------
    // Cihaz geometrisi (birim: dikey cihazın yerel pikselleri; 0,0 = gövde merkezi)
    // bw/bh gövde, br köşe, rim metal kenar, T kalınlık, sw/sh/sr ekran, sx/sy ekran merkezi, ew/eh Ekran prekomp çözünürlüğü
    // ------------------------------------------------------------------
    function spec(dev) {
        if (dev === "phone") {
            return { dev: dev, bw: 470, bh: 986, br: 76, rim: 4.5, T: 50, sw: 442, sh: 957.7, sr: 62, sx: 0, sy: 0, ew: 1080, eh: 2340,
                cam: { k: "hole", x: 0, y: -450.8, d: 22 },
                btn: [{ x: 236.5, y: -190, w: 7, h: 96, r: 3 }, { x: -236.5, y: -270, w: 7, h: 70, r: 3 }, { x: -236.5, y: -180, w: 7, h: 70, r: 3 }],
                back: [{ k: "rr", x: 128, y: -355, w: 112, h: 230, r: 56, c: "mod" }, { k: "el", x: 128, y: -405, w: 72, h: 72, c: "lens" },
                    { k: "el", x: 128, y: -305, w: 72, h: 72, c: "lens" }, { k: "el", x: 60, y: -420, w: 22, h: 22, c: "flash" }],
                fit: [0.8, 0.76] };
        }
        if (dev === "tablet") {
            return { dev: dev, bw: 768, bh: 1075, br: 52, rim: 4, T: 30, sw: 700, sh: 1007.3, sr: 22, sx: 0, sy: 0, ew: 1640, eh: 2360,
                cam: { k: "dot", x: 0, y: -520.5, d: 9 },
                btn: [{ x: 250, y: -538.5, w: 84, h: 6, r: 3 }, { x: 385.5, y: -360, w: 6, h: 64, r: 3 }, { x: 385.5, y: -285, w: 6, h: 64, r: 3 }],
                back: [{ k: "rr", x: 300, y: -455, w: 96, h: 96, r: 28, c: "mod" }, { k: "el", x: 300, y: -455, w: 58, h: 58, c: "lens" }],
                fit: [0.8, 0.78] };
        }
        if (dev === "watch") {
            return { dev: dev, bw: 360, bh: 430, br: 100, rim: 6, T: 44, sw: 316, sh: 386.2, sr: 76, sx: 0, sy: 0, ew: 396, eh: 484,
                cam: null,
                btn: [{ x: 189, y: -50, w: 22, h: 66, r: 7 }, { x: 183, y: 70, w: 10, h: 74, r: 4 }],
                back: [{ k: "el", x: 0, y: 0, w: 210, h: 210, c: "mod" }, { k: "el", x: 0, y: 0, w: 120, h: 120, c: "lens" }],
                strap: { w: 250, h: 230, r: 34 },
                fit: [0.8, 0.82], box: [400, 900] };
        }
        if (dev === "monitor") {
            return { dev: dev, bw: 1040, bh: 640, br: 16, rim: 3, T: 22, sw: 1000, sh: 562.5, sr: 4, sx: 0, sy: -18.75, ew: 1920, eh: 1080,
                cam: { k: "dot", x: 0, y: -310, d: 7 }, btn: [], back: [{ k: "rr", x: 0, y: 40, w: 300, h: 300, r: 40, c: "mod" }],
                fit: [0.8, 0.78] };
        }
        // Düz ekran: ince çerçeveli 16:9 panel, ayaksız, durağan
        if (dev === "screen") {
            return { dev: dev, bw: 1016, bh: 578.5, br: 5, rim: 1, T: 5, sw: 1000, sh: 562.5, sr: 2, sx: 0, sy: 0, ew: 1920, eh: 1080,
                cam: null, btn: [], back: [], fit: [0.86, 0.86] };
        }
        // TV: ince üst/yan çerçeve, kalın alt çerçeve, iki ayak
        if (dev === "tv") {
            return { dev: dev, bw: 1100, bh: 640, br: 6, rim: 2, T: 16, sw: 1080, sh: 607.5, sr: 2, sx: 0, sy: -6, ew: 1920, eh: 1080,
                cam: null, btn: [], back: [{ k: "rr", x: 0, y: 30, w: 620, h: 380, r: 24, c: "mod" }], fit: [0.84, 0.8] };
        }
        // laptop kapağı (lid): 0,0 = kapak merkezi; menteşe kapağın alt kenarında
        return { dev: "laptop", bw: 1000, bh: 640, br: 22, rim: 3, T: 12, sw: 920, sh: 575, sr: 7, sx: 0, sy: -0.5, ew: 1920, eh: 1200,
            cam: { k: "dot", x: 0, y: -304, d: 8 }, btn: [], back: [],
            fit: [0.8, 0.72], deck: { top: 1000, bot: 1150, h: 30 } };
    }
    // Dikey -> yatay: (x, y) -> (y, -x); üst kenar sola döner
    function landscape(o) {
        function rp(a) { var i, r = []; for (i = 0; i < a.length; i++) { var p = a[i]; r.push({ k: p.k, x: p.y, y: -p.x, w: p.h, h: p.w, r: p.r, c: p.c }); } return r; }
        var t = o.bw; o.bw = o.bh; o.bh = t;
        t = o.sw; o.sw = o.sh; o.sh = t;
        t = o.ew; o.ew = o.eh; o.eh = t;
        t = o.sx; o.sx = o.sy; o.sy = -t;
        if (o.cam) { o.cam = { k: o.cam.k, x: o.cam.y, y: -o.cam.x, d: o.cam.d }; }
        o.btn = rp(o.btn); o.back = rp(o.back);
        o.fit = [0.8, 0.72];
        o.land = true;
        return o;
    }

    // ------------------------------------------------------------------
    // Yardımcılar
    // ------------------------------------------------------------------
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
    function tone(ref, k) { return "var c = " + ref + ";\n[c[0] * " + k + ", c[1] * " + k + ", c[2] * " + k + ", 1]"; }
    function rr(S, g, x, y, w, h, r) { return AE.sRect(S, g, [w, h], [x, y], Math.max(0, Math.min(r || 0, w / 2, h / 2))); }
    function el(S, g, x, y, w, h) { return AE.sEllipse(S, g, [w, h], [x, y]); }
    // Yuvarlak köşeli dikdörtgen Shape (maske için)
    function rrShape(x0, y0, w, h, r) {
        var c = r * KAPPA, sh = new Shape();
        sh.vertices = [[x0 + r, y0], [x0 + w - r, y0], [x0 + w, y0 + r], [x0 + w, y0 + h - r], [x0 + w - r, y0 + h], [x0 + r, y0 + h], [x0, y0 + h - r], [x0, y0 + r]];
        sh.inTangents = [[-c, 0], [0, 0], [0, -c], [0, 0], [c, 0], [0, 0], [0, c], [0, 0]];
        sh.outTangents = [[0, 0], [c, 0], [0, 0], [0, c], [0, 0], [-c, 0], [0, 0], [0, -c]];
        sh.closed = true;
        return sh;
    }
    // Çokgeni eksen hizalı dikdörtgene kırp (Sutherland–Hodgman)
    function clipRect(poly, x0, y0, x1, y1) {
        var edges = [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]], e, i, out = poly;
        for (e = 0; e < 4; e++) {
            var ax = edges[e][0], lim = edges[e][1], sg = edges[e][2], inp = out;
            out = [];
            if (!inp.length) { break; }
            var prev = inp[inp.length - 1];
            for (i = 0; i < inp.length; i++) {
                var cur = inp[i], ci = (cur[ax] - lim) * sg >= 0, pi = (prev[ax] - lim) * sg >= 0;
                if (ci !== pi) {
                    var t = (lim - prev[ax]) / (cur[ax] - prev[ax]);
                    out.push([prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t]);
                }
                if (ci) { out.push([cur[0], cur[1]]); }
                prev = cur;
            }
        }
        return out;
    }
    function nul(B, nm, par, pos) {
        var L = B.C.layers.addNull();
        L.name = AE.layerName(B.C, nm);
        L.threeDLayer = true;
        if (par) { L.parent = par; }
        place(L, pos);
        try { L.label = 2; } catch (e) { }
        return L;
    }
    // 3D katmanı ebeveyne göre yerleştir (ebeveyn atanınca AE'nin telafi ettiği ölçek/dönüş sıfırlanır)
    function place(L, pos, rot) {
        try { AE.tf(L, "ADBE Anchor Point").setValue([0, 0, 0]); } catch (e0) { }
        AE.tf(L, "ADBE Position").setValue(pos || [0, 0, 0]);
        try { AE.tf(L, "ADBE Scale").setValue([100, 100, 100]); } catch (e1) { }
        try { AE.tf(L, "ADBE Orientation").setValue([0, 0, 0]); } catch (e2) { }
        try { AE.tf(L, "ADBE Rotate X").setValue(rot && rot[0] || 0); } catch (e3) { }
        try { AE.tf(L, "ADBE Rotate Y").setValue(rot && rot[1] || 0); } catch (e4) { }
        try { AE.tf(L, "ADBE Rotate Z").setValue(rot && rot[2] || 0); } catch (e5) { }
    }
    function shp(B, nm, par, pos, rot) {
        var S = B.C.layers.addShape();
        S.name = AE.layerName(B.C, nm);
        S.threeDLayer = true;
        S.parent = par;
        place(S, pos, rot);
        try { S.motionBlur = true; } catch (e) { }
        try { S.label = 9; } catch (e1) { }
        return S;
    }
    function ex(L, mn, e) { try { AE.tf(L, mn).expression = e; } catch (x) { } }

    // ------------------------------------------------------------------
    // Ekran prekompu: yer tutucu / taşınan görüntü / kayan uzun ekran
    // ------------------------------------------------------------------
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
    function newComp(B, nm, w, h) {
        var c = app.project.items.addComp(compName(nm), Math.round(w), Math.round(h), 1, B.dur, B.fr);
        if (B.fol) { try { c.parentFolder = B.fol; } catch (e) { } }
        return c;
    }
    function ramp(L, c0, c1, p0, p1) {
        var nm;
        try { nm = AE.addFx(L, "ADBE Ramp", "FLUX Gradyan"); } catch (e) { return; }
        var S = [["ADBE Ramp-0001", /start of ramp|rampa başlangıcı|başlangıç/i, p0], ["ADBE Ramp-0002", /start colou?r|başlangıç rengi/i, AE.c4(c0)],
            ["ADBE Ramp-0003", /end of ramp|rampa sonu|bitiş/i, p1], ["ADBE Ramp-0004", /end colou?r|bitiş rengi/i, AE.c4(c1)], ["ADBE Ramp-0005", /ramp shape|rampa şekli/i, 1]];
        for (var i = 0; i < S.length; i++) { try { var p = AE.fxq(L, nm, S[i][0], S[i][1]); if (p) { p.setValue(S[i][2]); } } catch (e1) { } }
    }
    function blurFx(L, v) {
        var nm;
        try { nm = AE.addFx(L, "ADBE Gaussian Blur 2", "FLUX Yumuşatma"); } catch (e) { return null; }
        try { var r = AE.fxq(L, nm, "ADBE Gaussian Blur 2-0003", /repeat edge|kenar piksel/i); if (r) { r.setValue(1); } } catch (e1) { }
        try { var b = AE.fxq(L, nm, "ADBE Gaussian Blur 2-0001", /^(blurriness|bulanıklık)$/i); if (b) { b.setValue(Math.min(v, 2500)); } } catch (e2) { }
        return nm;
    }
    function txt(C, s, size, col, nm, x, y, op) {
        var X = AE.newText(C, s, Math.max(6, Math.round(size)), col, nm);
        try { AE.tf(X, "ADBE Position").setValue([x, y]); } catch (e) { }
        if (op !== undefined) { try { AE.tf(X, "ADBE Opacity").setValue(op); } catch (e1) { } }
        return X;
    }
    function placeholder(B, C, o) {
        var ew = o.ew, eh = o.eh, m = Math.min(ew, eh), en = B.en;
        var bg = C.layers.addSolid([0.56, 0.64, 1], AE.layerName(C, "Arka Plan"), ew, eh, 1, C.duration);
        ramp(bg, [0.53, 0.6, 1], [0.97, 0.72, 0.84], [ew * 0.1, 0], [ew * 0.9, eh]);
        var G = AE.flat(C, "Işık");
        var g = AE.grp(G, "Işık 1");
        el(G, g, ew * 0.22, eh * 0.2, m * 1.05, m * 1.05);
        AE.sFill(G, g, [1, 1, 1], 38);
        g = AE.grp(G, "Işık 2");
        el(G, g, ew * 0.85, eh * 0.86, m * 0.95, m * 0.95);
        AE.sFill(G, g, [0.44, 0.89, 0.78], 50);
        blurFx(G, m * 0.16);
        // Simge: yuvarlak kare içinde dağ + güneş (görsel yer tutucu)
        var Sg = AE.flat(C, "Simge"), s = m * 0.2, cx = ew / 2, cy = eh / 2 - m * 0.1;
        g = AE.grp(Sg, "Çerçeve");
        rr(Sg, g, cx, cy, s, s * 0.8, s * 0.16);
        AE.sStroke(Sg, g, [1, 1, 1], s * 0.055, 92);
        g = AE.grp(Sg, "Dağ");
        AE.sPath(Sg, g, [[cx - s * 0.36, cy + s * 0.26], [cx - s * 0.1, cy - s * 0.04], [cx + s * 0.06, cy + s * 0.12], [cx + s * 0.18, cy + s * 0.02], [cx + s * 0.36, cy + s * 0.26]], null, null, false);
        AE.sStroke(Sg, g, [1, 1, 1], s * 0.055, 92);
        g = AE.grp(Sg, "Güneş");
        el(Sg, g, cx + s * 0.18, cy - s * 0.16, s * 0.14, s * 0.14);
        AE.sFill(Sg, g, [1, 1, 1], 92);
        txt(C, en ? "Drop your content here" : "Buraya içeriğini koy", m * 0.066, [1, 1, 1], "Yer Tutucu", ew / 2, cy + s * 0.5 + m * 0.11);
        txt(C, Math.round(ew) + " × " + Math.round(eh) + " px", m * 0.036, [1, 1, 1], "Ekran Boyutu", ew / 2, cy + s * 0.5 + m * 0.18, 72);
    }
    // Kaydırma ifadesi: içerik genişliğe oturur, Animasyon Süresi'nden sonra 3 adımda yukarı kayar (Hız ile)
    function scrollExpr(B) {
        var K = "comp(" + q(B.pcName) + ").layer(\"Kontrol\")";
        return "var A = 1.2, hz = 100;\n" +
            "try { A = " + K + ".effect(\"Animasyon Süresi\")(1); hz = " + K + ".effect(\"Hız\")(1); } catch (err) { }\n" +
            "var sc = scale[1] / 100, r = sourceRectAtTime(0, false);\n" +
            "var S = Math.max(0, r.height * sc - thisComp.height), y0 = (anchorPoint[1] - r.top) * sc;\n" +
            "var sp = Math.max(0.05, hz / 100), t = (time - Math.max(0, A) - 0.5) * sp;\n" +
            "var n = 3, mv = 1.1, per = mv + 0.9, k = Math.floor(t / per), f = t - k * per, u = 0;\n" +
            "if (t <= 0) { u = 0; } else if (k >= n) { u = 1; } else { var g = Math.min(1, f / mv); g = g * g * (3 - 2 * g); u = (k + g) / n; }\n" +
            "[value[0], y0 - u * S]";
    }
    function longScreen(B, C, o) {
        var ew = o.ew, eh = o.eh, m = Math.min(ew, eh), en = B.en;
        var S = AE.flat(C, "Uzun Ekran"), g, i;
        var cw = ew * 0.88, x0 = ew / 2, hero = m * 0.62, rowH = m * 0.26, gap = m * 0.05;
        var top = m * 0.2, rows = Math.max(6, Math.ceil((eh * 3 - top - hero - gap * 2) / (rowH + gap)));
        var total = top + hero + gap * 2 + rows * (rowH + gap) + gap;
        g = AE.grp(S, "Başlık Yazısı");
        rr(S, g, ew * 0.3, m * 0.1, ew * 0.3, m * 0.035, m * 0.018);
        AE.sFill(S, g, [0.12, 0.13, 0.19], 90);
        g = AE.grp(S, "Başlık Simgesi");
        el(S, g, ew * 0.84, m * 0.1, m * 0.08, m * 0.08);
        AE.sFill(S, g, [0.56, 0.64, 1]);
        var pal = [[0.56, 0.64, 1], [0.97, 0.66, 0.8], [0.44, 0.86, 0.75], [1, 0.8, 0.45]], y = top + hero + gap * 2;
        for (i = 0; i < rows; i++) {
            var cy = y + rowH / 2;
            g = AE.grp(S, "Satır " + (i + 1));
            rr(S, g, x0 - cw * 0.5 + cw * 0.62, cy - rowH * 0.12, cw * 0.5, rowH * 0.13, rowH * 0.065);
            AE.sFill(S, g, [0.16, 0.18, 0.25], 85);
            rr(S, g, x0 - cw * 0.5 + cw * 0.55, cy + rowH * 0.14, cw * 0.36, rowH * 0.1, rowH * 0.05);
            AE.sFill(S, g, [0.6, 0.63, 0.72], 90);
            g = AE.grp(S, "Avatar " + (i + 1));
            el(S, g, x0 - cw * 0.5 + rowH * 0.55, cy, rowH * 0.6, rowH * 0.6);
            AE.sFill(S, g, pal[i % pal.length]);
            g = AE.grp(S, "Kart " + (i + 1));
            rr(S, g, x0, cy, cw, rowH, m * 0.045);
            AE.sFill(S, g, [1, 1, 1]);
            y += rowH + gap;
        }
        g = AE.grp(S, "Vitrin Işığı");
        el(S, g, x0 + cw * 0.3, top + hero * 0.3, cw * 0.6, cw * 0.6);
        AE.sFill(S, g, [0.97, 0.72, 0.84], 70);
        g = AE.grp(S, "Vitrin");
        rr(S, g, x0, top + gap + hero / 2, cw, hero, m * 0.06);
        AE.sFill(S, g, [0.53, 0.6, 1]);
        g = AE.grp(S, "Zemin");
        rr(S, g, ew / 2, total / 2, ew, total, 0);
        AE.sFill(S, g, [0.95, 0.96, 0.98]);
        ex(S, "ADBE Position", scrollExpr(B));
        var T1 = txt(C, en ? "Drop your content here" : "Buraya içeriğini koy", m * 0.066, [1, 1, 1], "Yer Tutucu", x0, top + gap + hero / 2 + m * 0.02);
        var T2 = txt(C, en ? "a long screenshot scrolls up" : "uzun ekran görüntüsü yukarı kayar", m * 0.036, [1, 1, 1], "Ekran Boyutu", x0, top + gap + hero / 2 + m * 0.09, 80);
        try { T1.parent = S; T2.parent = S; } catch (e) { }
        try { S.moveToEnd(); } catch (e1) { }
    }
    // Seçili görüntüyü Ekran prekompuna taşı ve ekranı dolduracak şekilde ölçekle
    function clean(p, v) {
        try { if (p.expression) { p.expression = ""; } } catch (e0) { }
        try { while (p.numKeys > 0) { p.removeKey(1); } } catch (e1) { }
        try { p.setValue(v); } catch (e2) { }
    }
    function moveFoot(B, C, o, F, scroll) {
        var X = null, st = F.startTime, inP = F.inPoint, outP = F.outPoint;
        try { if (F.copyToComp) { F.copyToComp(C); X = C.layer(1); } } catch (e0) { X = null; }
        if (!X || X === F) {
            X = C.layers.add(F.source);
            try { X.startTime = st; } catch (e1) { }
            try { X.inPoint = inP; X.outPoint = outP; } catch (e2) { }
        }
        try { X.startTime = st - B.t0; } catch (e3) { }
        try { X.parent = null; } catch (e4) { }
        try { if (X.threeDLayer) { X.threeDLayer = false; } } catch (e5) { }
        var sw = 0, sh = 0, pa = 1;
        try { sw = X.source.width; sh = X.source.height; pa = X.source.pixelAspect || 1; } catch (e6) { }
        if (!(sw > 0 && sh > 0)) { sw = X.width; sh = X.height; }
        if (!(sw > 0 && sh > 0)) { sw = o.ew; sh = o.eh; }
        var fw = sw * pa, s = Math.max(o.ew / fw, o.eh / sh);
        if (scroll && sh * (o.ew / fw) >= o.eh) { s = o.ew / fw; }
        clean(AE.tf(X, "ADBE Anchor Point"), [sw / 2, sh / 2]);
        clean(AE.tf(X, "ADBE Position"), [o.ew / 2, o.eh / 2]);
        clean(AE.tf(X, "ADBE Scale"), [s * 100, s * 100]);
        clean(AE.tf(X, "ADBE Rotate Z"), 0);
        if (scroll) { ex(X, "ADBE Position", scrollExpr(B)); }
        try { X.moveToBeginning(); } catch (e7) { }
        return X;
    }
    function screenComp(B, o, label, F, scroll) {
        var C = newComp(B, "Ekran · " + label, o.ew, o.eh);
        var bk = C.layers.addSolid([0, 0, 0], "Siyah", Math.round(o.ew), Math.round(o.eh), 1, C.duration);
        try { bk.label = 0; } catch (e) { }
        if (F) { moveFoot(B, C, o, F, scroll); }
        else if (scroll) { longScreen(B, C, o); }
        else { placeholder(B, C, o); }
        try { bk.moveToEnd(); } catch (e1) { }
        return C;
    }

    // ------------------------------------------------------------------
    // Cihaz gövdesi (cam ön yüz + ekran + kalınlık): telefon, tablet, saat, monitör paneli, laptop kapağı
    // ------------------------------------------------------------------
    function panel(B, o, par, pos, sfx, ekranComp) {
        var R = B.R, body = R("Gövde Rengi"), bezel = R("Çerçeve Rengi");
        var bw = o.bw, bh = o.bh, br = o.br, T = o.T, i, g;
        var px = pos[0], py = pos[1];
        // Arka yüz (z = T): gövde rengi + kamera modülü (arkadan bakınca aynalı görünür)
        var A = shp(B, "Arka" + sfx, par, [px, py, T]);
        for (i = 0; i < o.back.length; i++) {
            var d = o.back[i];
            g = AE.grp(A, "Arka Detay " + (i + 1));
            if (d.k === "el") { el(A, g, d.x, d.y, d.w, d.h); } else { rr(A, g, d.x, d.y, d.w, d.h, d.r); }
            if (d.c === "lens") { fillX(A, g, [0.06, 0.07, 0.08], null); strokeX(A, g, [0.3, 0.32, 0.36], 3, null, 80); }
            else if (d.c === "flash") { fillX(A, g, [0.95, 0.92, 0.8], null); }
            else { fillX(A, g, [0.2, 0.2, 0.22], tone(body, 0.86)); }
        }
        g = AE.grp(A, "Arka Yüz");
        rr(A, g, 0, 0, bw, bh, br);
        fillX(A, g, [0.2, 0.2, 0.22], body);
        // Kenarlar (kalınlık): 4 şerit, yan yüzler 90° döndürülmüş
        var lv = Math.max(4, bh - 1.4 * br), lh = Math.max(4, bw - 1.4 * br);
        var sides = [["Kenar Sol", [px - bw / 2, py, T / 2], [0, 90, 0], T, lv], ["Kenar Sağ", [px + bw / 2, py, T / 2], [0, 90, 0], T, lv],
            ["Kenar Üst", [px, py - bh / 2, T / 2], [90, 0, 0], lh, T], ["Kenar Alt", [px, py + bh / 2, T / 2], [90, 0, 0], lh, T]];
        for (i = 0; i < sides.length; i++) {
            var K = shp(B, sides[i][0] + sfx, par, sides[i][1], sides[i][2]);
            g = AE.grp(K, "Kenar");
            rr(K, g, 0, 0, sides[i][3], sides[i][4], Math.min(sides[i][3], sides[i][4]) * 0.45);
            fillX(K, g, [0.2, 0.2, 0.22], tone(body, 0.72));
        }
        // Saat kayışı (gövdenin arkasında)
        if (o.strap) {
            var Ks = shp(B, "Kayış" + sfx, par, [px, py, T * 0.5]), sp = o.strap, sy = bh / 2 + sp.h / 2 - 50;
            g = AE.grp(Ks, "Toka");
            rr(Ks, g, 0, sy + sp.h * 0.12, sp.w * 1.04, sp.h * 0.1, sp.h * 0.04);
            fillX(Ks, g, [0.2, 0.2, 0.22], tone(R("Kayış Rengi"), 0.8));
            g = AE.grp(Ks, "Kayış Üst");
            rr(Ks, g, 0, -sy, sp.w, sp.h, sp.r);
            fillX(Ks, g, [0.2, 0.2, 0.22], R("Kayış Rengi"));
            g = AE.grp(Ks, "Kayış Alt");
            rr(Ks, g, 0, sy, sp.w, sp.h, sp.r);
            fillX(Ks, g, [0.2, 0.2, 0.22], R("Kayış Rengi"));
        }
        // Ön gövde (z = 0): cam çerçeve + metal kenar parlaması + gövde + tuşlar
        var G = shp(B, "Gövde" + sfx, par, [px, py, 0]);
        g = AE.grp(G, "Çerçeve");
        rr(G, g, 0, 0, bw - 2 * o.rim, bh - 2 * o.rim, br - o.rim);
        fillX(G, g, [0.03, 0.03, 0.04], bezel);
        g = AE.grp(G, "Kenar Parlaması");
        rr(G, g, 0, 0, bw - 1.2, bh - 1.2, br - 0.6);
        strokeX(G, g, [1, 1, 1], 1.6, AE.lighter(body, 0.55), 70);
        g = AE.grp(G, "Gövde");
        rr(G, g, 0, 0, bw, bh, br);
        fillX(G, g, [0.2, 0.2, 0.22], body);
        if (o.btn.length) {
            g = AE.grp(G, "Tuşlar");
            for (i = 0; i < o.btn.length; i++) { var b = o.btn[i]; rr(G, g, b.x, b.y, b.w, b.h, b.r); }
            fillX(G, g, [0.2, 0.2, 0.22], tone(body, 0.8));
        }
        // Ekran: iç prekomp, ekran boyutuna ölçekli, köşe yuvarlaklığına göre maskeli
        var E = B.C.layers.add(ekranComp);
        E.name = AE.layerName(B.C, "Ekran" + sfx);
        E.threeDLayer = true;
        E.parent = par;
        AE.tf(E, "ADBE Anchor Point").setValue([o.ew / 2, o.eh / 2, 0]);
        AE.tf(E, "ADBE Position").setValue([px + o.sx, py + o.sy, -0.4]);
        var es = o.sw / o.ew * 100;
        AE.tf(E, "ADBE Scale").setValue([es, o.sh / o.eh * 100, 100]);
        try { AE.tf(E, "ADBE Orientation").setValue([0, 0, 0]); AE.tf(E, "ADBE Rotate X").setValue(0); AE.tf(E, "ADBE Rotate Y").setValue(0); AE.tf(E, "ADBE Rotate Z").setValue(0); } catch (e0) { }
        try {
            var M = E.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
            M.name = "Ekran Köşeleri";
            try { M.maskMode = MaskMode.ADD; } catch (e1) { }
            M.property("ADBE Mask Shape").setValue(rrShape(0, 0, o.ew, o.eh, o.sr * o.ew / o.sw));
        } catch (e2) { B.warns.push("DV_MASK"); }
        try { E.motionBlur = true; } catch (e3) { }
        try { E.label = 11; } catch (e4) { }
        // Ön detay (z = -0.8): ekran yansıması + kamera deliği
        var D = shp(B, "Ön Detay" + sfx, par, [px, py, -0.8]);
        if (o.cam) {
            g = AE.grp(D, "Kamera");
            el(D, g, o.cam.x - o.cam.d * 0.12, o.cam.y - o.cam.d * 0.12, o.cam.d * 0.22, o.cam.d * 0.22);
            fillX(D, g, [0.55, 0.62, 0.85], null, 70);
            el(D, g, o.cam.x, o.cam.y, o.cam.d * 0.5, o.cam.d * 0.5);
            fillX(D, g, [0.1, 0.12, 0.18], null);
            el(D, g, o.cam.x, o.cam.y, o.cam.d, o.cam.d);
            fillX(D, g, [0.015, 0.015, 0.02], null);
        }
        var x0 = o.sx - o.sw / 2, y0 = o.sy - o.sh / 2, x1 = x0 + o.sw, y1 = y0 + o.sh, L = Math.max(o.sw, o.sh) * 3;
        var bands = [[0.34, 0.6, 8], [0.68, 0.76, 6]];
        for (i = 0; i < bands.length; i++) {
            var a = bands[i][0] * o.sw, c = bands[i][1] * o.sw;
            var poly = clipRect([[x0 + a, y0], [x0 + c, y0], [x0 + c - L, y0 + L * 1.25], [x0 + a - L, y0 + L * 1.25]], x0, y0, x1, y1);
            if (poly.length < 3) { continue; }
            var sg = AE.grp(D, "Şerit Yansıma " + (i + 1));
            AE.sPath(D, sg, poly, null, null, true);
            AE.sFill(D, sg, [1, 1, 1], bands[i][2]);
        }
        // Yansıma şeritleri: "Yansıma" onay kutusuna bağlı
        for (i = 1; i <= AE.rootV(D).numProperties; i++) {
            try { if (/^Şerit/.test(AE.rootV(D).property(i).name)) { AE.gt(D, i, "ADBE Vector Group Opacity").expression = "Math.max(0, Math.min(1, " + R("Yansıma") + ")) * 100"; } } catch (e6) { }
        }
        return { E: E, G: G, D: D };
    }
    // Laptop tabanı (2.5D: menteşe, üst yüzey, ön yüz, başparmak çentiği)
    function deck(B, o, par, pos, sfx) {
        var R = B.R, body = R("Gövde Rengi"), d = o.deck, g;
        var S = shp(B, "Taban" + sfx, par, pos);
        var tw = d.top / 2, bw = d.bot / 2, h = d.h, ft = h * 0.44;
        g = AE.grp(S, "Menteşe");
        rr(S, g, 0, 2.5, d.top * 0.86, 5, 2.5);
        fillX(S, g, [0.1, 0.1, 0.11], tone(body, 0.4));
        g = AE.grp(S, "Çentik");
        rr(S, g, 0, ft + 2.5, 150, 5, 2.5);
        fillX(S, g, [0.2, 0.2, 0.22], tone(body, 0.7));
        g = AE.grp(S, "Üst Yüzey");
        AE.sPath(S, g, [[-tw, 0], [tw, 0], [bw, ft], [-bw, ft]], null, null, true);
        fillX(S, g, [0.3, 0.3, 0.33], AE.lighter(body, 0.18));
        g = AE.grp(S, "Ön Yüz");
        AE.sPath(S, g, [[-bw, ft], [bw, ft], [bw, h - 9], [bw - 9, h], [-bw + 9, h], [-bw, h - 9]],
            [[0, 0], [0, 0], [0, 0], [5, 0], [0, 0], [0, 5]], [[0, 0], [0, 0], [0, 5], [0, 0], [-5, 0], [0, 0]], true);
        fillX(S, g, [0.2, 0.2, 0.22], tone(body, 0.82));
        return S;
    }
    // Monitör ayağı (2.5D, panelin arkasında)
    function stand(B, o, par, pos, sfx) {
        var R = B.R, body = R("Gövde Rengi"), g;
        var S = shp(B, "Ayak" + sfx, par, pos);
        g = AE.grp(S, "Taban Parlaması");
        rr(S, g, 0, 172, 360, 4, 2);
        fillX(S, g, [1, 1, 1], AE.lighter(body, 0.3));
        g = AE.grp(S, "Taban");
        rr(S, g, 0, 182, 400, 26, 12);
        fillX(S, g, [0.2, 0.2, 0.22], tone(body, 0.9));
        g = AE.grp(S, "Boyun");
        AE.sPath(S, g, [[-62, -40], [62, -40], [74, 172], [-74, 172]], null, null, true);
        fillX(S, g, [0.2, 0.2, 0.22], tone(body, 0.76));
        return S;
    }
    // TV ayakları: panelin iki ucunda eğik ayaklar
    function tvFeet(B, o, par, pos, sfx) {
        var R = B.R, body = R("Gövde Rengi"), g, k, xs = [-o.bw * 0.36, o.bw * 0.36];
        var S = shp(B, "Ayaklar" + sfx, par, pos);
        for (k = 0; k < 2; k++) {
            var x = xs[k], d = k ? 1 : -1;
            g = AE.grp(S, "Ayak " + (k + 1));
            AE.sPath(S, g, [[x - 10, 0], [x + 10, 0], [x + 10 + d * 46, 74], [x - 10 + d * 46, 74]], null, null, true);
            fillX(S, g, [0.2, 0.2, 0.22], tone(body, 0.8));
            g = AE.grp(S, "Taban " + (k + 1));
            rr(S, g, x + d * 46, 76, 110, 8, 4);
            fillX(S, g, [0.2, 0.2, 0.22], tone(body, 0.9));
        }
        return S;
    }
    // Zemin gölgesi: 2D, en altta; cihazın taban noktasını izler
    function shadow(B, rig, floorY, w) {
        var R = B.R, S = AE.flat(B.C, "Gölge" + rig.sfx), g;
        g = AE.grp(S, "Temas");
        el(S, g, 0, 0, w * 0.62, w * 0.035);
        AE.sFill(S, g, [0, 0, 0], 70);
        g = AE.grp(S, "Yumuşak Gölge");
        el(S, g, 0, 0, w * 0.95, w * 0.09);
        AE.sFill(S, g, [0, 0, 0], 55);
        var Y = "thisComp.layer(" + q(rig.Y) + ")", E = "thisComp.layer(" + q(rig.E) + ")";
        var bob = "var b = " + E + ".transform.position[1] / " + N(Math.max(1, rig.bh * 0.02)) + ";\n";
        var kk = "var k = thisComp.layer(\"Sahne\").transform.scale[0] / 100 * " + Y + ".transform.scale[0] / 100;\n";
        ex(S, "ADBE Position", "var p = " + Y + ".toComp([0, " + N(floorY) + ", 0]);\n[p[0], p[1]]");
        ex(S, "ADBE Scale", kk + bob + "var s = 100 * k * (1 + 0.06 * Math.max(-1.5, Math.min(1.5, b)));\n[s, s]");
        ex(S, "ADBE Opacity", bob + "Math.max(0, Math.min(100, " + R("Gölge Opaklığı") + " * (1 + 0.12 * Math.max(-1.5, Math.min(1.5, b)))))");
        var bn = blurFx(S, w * 0.04);
        if (bn) { try { AE.fxq(S, bn, "ADBE Gaussian Blur 2-0001", /^(blurriness|bulanıklık)$/i).expression = kk + "Math.max(0.5, " + N(w * 0.035) + " * k)"; } catch (e) { } }
        try { S.label = 0; } catch (e1) { }
        return S;
    }

    // ------------------------------------------------------------------
    // Hareket ifadeleri
    // ------------------------------------------------------------------
    function timing(B, mo, dl) {
        var R = B.R, s = "var A = Math.max(0, " + R("Animasyon Süresi") + "), t0 = " + N(dl) + " * A;\n";
        if (mo === "none") { s += "var d = 0, u = 1, e = 1;\n"; }
        else if (mo === "spin") { s += "var d = A * 1.5;\nvar u = d > 0 ? Math.min(1, Math.max(0, (time - t0) / d)) : 1;\nvar e = 1 - Math.pow(1 - u, 4);\n"; }
        else { s += "var d = A;\nvar u = d > 0 ? Math.min(1, Math.max(0, (time - t0) / d)) : 1;\nvar e = 1 - Math.pow(1 - u, 3);\n"; }
        return s + "var P = 6 / Math.max(0.05, " + R("Hız") + " / 100), w = 2 * Math.PI * time / P, am = " + R("Salınım") + ";\n";
    }
    // rig: {sfx, mo, dl, bw, bh, sc (Sahne'ye göre ölçek), pos (Sahne'deki yeri), yaw0}
    function motion(B, rig) {
        var R = B.R, T = timing(B, rig.mo, rig.dl), en = ENTRY[rig.mo] || ENTRY.rise;
        var kk = "var k = Math.max(0.0001, thisComp.layer(\"Sahne\").transform.scale[0] / 100);\n";
        if (rig.mo === "slide") {
            ex(rig.YL, "ADBE Position", T + kk + "[value[0] + (thisComp.width / 2 / k - value[0] + " + N(rig.bw * rig.sc / 2 + 40) + ") * (1 - e), value[1], value[2]]");
        } else if (rig.mo === "spin") {
            ex(rig.YL, "ADBE Position", T + "[value[0], value[1] + " + N(rig.bh * rig.sc * 0.16) + " * (1 - e), value[2]]");
            ex(rig.YL, "ADBE Scale", T + "var f = 0.82 + 0.18 * e;\n[value[0] * f, value[1] * f, value[2] * f]");
        } else {
            ex(rig.YL, "ADBE Position", T + kk + "[value[0], value[1] + (thisComp.height / 2 / k - value[1] + " + N(rig.bh * rig.sc / 2 + 40) + ") * (1 - e), value[2]]");
        }
        ex(rig.EL, "ADBE Rotate Y", T + N(rig.yaw0 || 0) + " + " + R("Eğim") + " + " + N(en[0]) + " * (1 - e) + am * Math.sin(w) * e");
        ex(rig.EL, "ADBE Rotate X", T + N(en[1]) + " * (1 - e) + am * 0.45 * Math.sin(w * 0.8 + 1.3) * e");
        ex(rig.EL, "ADBE Rotate Z", T + R("Açı") + " + " + N(en[2]) + " * (1 - e) + am * 0.18 * Math.sin(w * 0.6 + 2.1) * e");
        ex(rig.EL, "ADBE Position", T + "[value[0], value[1] + am / 6 * " + N(rig.bh * 0.02) + " * Math.sin(w + 0.6) * e, value[2]]");
    }

    // Tek cihaz kurulumu: Yerleşim + Eğim null'ları, gövde, ekran, gölge
    function device(B, dev, opt) {
        var o = spec(dev);
        if (opt.land && (dev === "phone" || dev === "tablet")) { o = landscape(o); }
        var sfx = opt.sfx || "", label = opt.label || DEVN[dev];
        var EC = screenComp(B, o, label + (o.land ? " Yatay" : ""), opt.foot, opt.scroll);
        var rig = { sfx: sfx, mo: opt.mo, dl: opt.dl || 0, sc: (opt.sc || 100) / 100, yaw0: opt.yaw0 || 0 };
        var YL = nul(B, "Yerleşim" + sfx, B.Sahne, opt.pos || [0, 0, 0]);
        if (opt.sc && opt.sc !== 100) { AE.tf(YL, "ADBE Scale").setValue([opt.sc, opt.sc, opt.sc]); }
        var EL = nul(B, "Eğim" + sfx, YL, [0, 0, 0]);
        rig.YL = YL; rig.EL = EL; rig.Y = YL.name; rig.E = EL.name;
        var floorY, sw;
        if (dev === "laptop") {
            var lh = o.bh, dh = o.deck.h, hy = (lh + dh) / 2 - dh;   // menteşe: kutu merkezine göre
            rig.bw = o.deck.bot; rig.bh = lh + dh;
            deck(B, o, EL, [0, hy, 0], sfx);
            var KL = nul(B, "Kapak" + sfx, EL, [0, hy, 0]);
            panel(B, o, KL, [0, -lh / 2], sfx, EC);
            var close = "var fin = -" + B.R("Kapak Açısı") + ";\n";
            if (opt.lid) {
                ex(KL, "ADBE Rotate X", close + "var A = Math.max(0, " + B.R("Animasyon Süresi") + "), t0 = " + N(rig.dl) + " * A + A * 0.55, d = Math.max(0.25, A * 1.1);\n" +
                    "var u = A > 0 ? Math.min(1, Math.max(0, (time - t0) / d)) : 1;\nvar e = u * u * (3 - 2 * u);\nfin + (90 - fin) * (1 - e)");
            } else {
                ex(KL, "ADBE Rotate X", close + "fin");
            }
            floorY = rig.bh / 2; sw = o.deck.bot;
        } else if (dev === "monitor") {
            var tot = o.bh + 208, py = -tot / 2 + o.bh / 2;
            rig.bw = o.bw; rig.bh = tot;
            stand(B, o, EL, [0, py + o.bh / 2, o.T + 6], sfx);
            panel(B, o, EL, [0, py], sfx, EC);
            floorY = tot / 2 - 4; sw = 420;
        } else if (dev === "tv") {
            var tt = o.bh + 80, ty = -tt / 2 + o.bh / 2;
            rig.bw = o.bw; rig.bh = tt;
            tvFeet(B, o, EL, [0, ty + o.bh / 2 - 4, o.T / 2], sfx);
            panel(B, o, EL, [0, ty], sfx, EC);
            floorY = tt / 2 - 4; sw = o.bw * 0.9;
        } else {
            rig.bw = o.box ? o.box[0] : o.bw; rig.bh = o.box ? o.box[1] : o.bh;
            panel(B, o, EL, [0, 0], sfx, EC);
            floorY = rig.bh / 2 + (o.box ? -10 : 8); sw = o.bw * (o.land ? 0.9 : 1.05);
        }
        motion(B, rig);
        rig.floorY = floorY; rig.sw = sw;
        rig.o = o;
        return rig;
    }

    // Kontroller (Expression Controls)
    function controls(L, B, it, hasStrap, hasLid) {
        var names = [];
        function col(nm, v) { AE.colorCtl(L, nm, v); names.push(nm); }
        function sl(nm, v) { AE.slider(L, nm, v); names.push(nm); }
        col("Gövde Rengi", B.col.body);
        col("Çerçeve Rengi", B.col.bezel);
        if (hasStrap) { col("Kayış Rengi", B.col.strap); }
        sl("Ölçek", B.size);
        sl("Eğim", it.yaw);
        sl("Açı", 0);
        sl("Salınım", it.amp);
        sl("Hız", B.pace.hz);
        sl("Animasyon Süresi", B.pace.A);
        sl("Gölge Opaklığı", 45);
        try {
            var e = AE.fx(L).addProperty("ADBE Checkbox Control");
            e.name = "Yansıma";
            AE.fxp(L, "Yansıma", "ADBE Checkbox Control-0001", /checkbox|onay/i).setValue(1);
            names.push("Yansıma");
        } catch (x) { }
        if (hasLid) { sl("Kapak Açısı", 6); }
        return names;
    }

    // Ekrana taşınabilecek görüntü katmanı mı? (video / görsel / prekomp; düz renk, yazı, şekil, null, kamera hariç)
    function isFootage(L) {
        try {
            if (!L || L instanceof TextLayer || L instanceof ShapeLayer || AE.isCamLight(L)) { return false; }
            if (L.nullLayer || L.adjustmentLayer || L.guideLayer) { return false; }
            var s = L.source;
            if (!s) { return false; }
            if (!(s instanceof FootageItem) && !(s instanceof CompItem)) { return false; }
            if (s instanceof CompItem && /^FLUX (Cihaz|Ekran)/.test(s.name)) { return false; }
            try { if (typeof SolidSource !== "undefined" && s.mainSource instanceof SolidSource) { return false; } } catch (e1) { }
            if (L.hasVideo === false) { return false; }
            return s.width > 0 && s.height > 0;
        } catch (e) { return false; }
    }

    return function (comp, P, warns, list) {
        var id = String(P.id || "");
        var it = ITEMS[id];
        if (!it) { throw new Fail("UNKNOWN", P.id); }
        var W = comp.width, Hh = comp.height, i;
        var fr = 30, fd;
        try { fr = comp.frameRate || (1 / comp.frameDuration) || 30; } catch (e0) { }
        fd = 1 / fr;
        // Seçili görüntü katmanları (en üstteki önce)
        var feet = [], locked = 0;
        for (i = 0; list && i < list.length; i++) {
            if (!isFootage(list[i])) { continue; }
            if (list[i].locked) { locked++; continue; }
            feet.push(list[i]);
        }
        feet.sort(function (a, b) { return a.index - b.index; });
        if (locked) { warns.push("DV_LOCKED"); }
        var want = it.dev === "duo" ? 2 : 1;
        if (feet.length > want) { warns.push("DV_MULTI"); }
        feet = feet.slice(0, want);
        // Süre: görüntü taşınıyorsa onun aralığı; yoksa zaman imlecinden kompozisyon sonuna
        var t0, t1;
        if (feet.length) {
            t0 = comp.duration; t1 = 0;
            for (i = 0; i < feet.length; i++) {
                var a = Number(feet[i].inPoint), b = Number(feet[i].outPoint);
                if (b < a) { var tmp = a; a = b; b = tmp; }
                t0 = Math.min(t0, a); t1 = Math.max(t1, b);
            }
            t0 = clamp(t0, 0, Math.max(0, comp.duration - fd)); t1 = Math.min(comp.duration, t1);
            if (!(t1 - t0 >= fd)) { t1 = comp.duration; }
        } else {
            t0 = 0;
            try { t0 = clamp(Number(comp.time) || 0, 0, comp.duration); } catch (e1) { t0 = 0; }
            if (comp.duration - t0 < Math.min(1, comp.duration)) { t0 = 0; }
            t1 = comp.duration;
        }
        var dur = Math.max(fd, t1 - t0);

        var B = { comp: comp, P: P, W: W, H: Hh, fr: fr, dur: dur, t0: t0, warns: warns, en: String(P.lang) === "en",
            col: {}, pace: PACE[String(P.pace)] || PACE.med, size: SIZE[String(P.size)] || SIZE.m };
        var cs = COLS[String(P.color)] || COLS.night;
        B.col = { body: AE.rgb(cs.body, [0.18, 0.19, 0.21]), bezel: AE.rgb(cs.bezel, [0.03, 0.03, 0.04]), strap: AE.rgb(cs.strap, [0.14, 0.15, 0.17]) };
        B.fol = fluxFolder();

        var pc = app.project.items.addComp(compName("FLUX Cihaz · " + it.nm), W, Hh, comp.pixelAspect || 1, dur, fr);
        if (B.fol) { try { pc.parentFolder = B.fol; } catch (e2) { } }
        try { pc.motionBlur = true; } catch (e3) { }
        B.C = pc; B.pcName = pc.name;
        var K = pc.layers.addNull();
        K.name = "Kontrol";
        try { K.label = 2; } catch (e4) { }
        try { AE.tf(K, "ADBE Position").setValue([W / 2, Hh / 2]); } catch (e5) { }
        var ctl = controls(K, B, it, it.dev === "watch", it.dev === "laptop" || it.dev === "duo");
        B.R = function (nm) { return "thisComp.layer(\"Kontrol\").effect(" + q(nm) + ")(1)"; };

        // Sahne: kompozisyon merkezinde; ölçek = cihaz kutusunu kompozisyona sığdır (kısa kenara göre) × Ölçek
        var Sahne = nul(B, "Sahne", null, [W / 2, Hh / 2, 0]);
        B.Sahne = Sahne;
        ex(Sahne, "ADBE Position", "[thisComp.width / 2, thisComp.height / 2, 0]");
        var rigs = [], land = String(P.orient) === "land" && it.rot, box, fit;
        if (it.dev === "duo") {
            // Laptop solda-arkada, telefon sağda-önde; telefon gecikmeyle sağdan kayarak gelir
            var ph = 986 * 0.47;
            rigs.push(device(B, "laptop", { sfx: " · Laptop", label: "Laptop", mo: "rise", foot: feet[0], pos: [-38, 0, 0] }));
            rigs.push(device(B, "phone", { sfx: " · Telefon", label: "Telefon", mo: "slide", dl: 0.45, sc: 47, foot: feet[1], pos: [502, 335 - ph / 2, -90], yaw0: -14 }));
            box = [1226, 670]; fit = [0.84, 0.74];
        } else {
            var r0 = device(B, it.dev, { mo: it.mo, foot: feet[0], scroll: it.scroll, lid: it.lid, land: land });
            rigs.push(r0);
            box = [r0.bw, r0.bh]; fit = r0.o.fit;
        }
        ex(Sahne, "ADBE Scale", "var f = Math.min(thisComp.width * " + N(fit[0]) + " / " + N(box[0]) + ", thisComp.height * " + N(fit[1]) + " / " + N(box[1]) + ") * Math.max(1, " + B.R("Ölçek") + ");\n[f, f, f]");
        // Gölgeler en altta (2D)
        for (i = 0; i < rigs.length; i++) {
            if (it.dev === "screen") { continue; }
            var Sh = shadow(B, rigs[i], rigs[i].floorY, rigs[i].sw);
            try { Sh.moveToEnd(); } catch (e6) { }
        }
        try { K.moveToBeginning(); } catch (e7) { }
        // Essential Properties (AE 2019+)
        for (i = 0; i < ctl.length; i++) {
            try { AE.fx(K).property(ctl[i]).property(1).addToMotionGraphicsTemplateAs(pc, ctl[i]); } catch (e8) { }
        }

        // Ana kompozisyona ekle; görüntü taşındıysa onun yerine geçer
        var L = comp.layers.add(pc);
        try { L.startTime = t0; } catch (e9) { }
        if (feet.length) {
            try { L.moveBefore(feet[0]); } catch (e10) { L.moveToBeginning(); }
            var moved = 0;
            for (i = 0; i < feet.length; i++) { try { feet[i].remove(); moved++; } catch (e11) { try { feet[i].enabled = false; } catch (e12) { } } }
            warns.push(moved === feet.length ? "DV_MOVED" : "DV_KEPT");
        } else {
            L.moveToBeginning();
        }
        try { AE.tf(L, "ADBE Anchor Point").setValue([W / 2, Hh / 2]); } catch (e13) { }
        try { AE.pos(L).setValue([W / 2, Hh / 2]); } catch (e14) { }
        try { L.label = 9; } catch (e15) { }
        try { L.motionBlur = true; } catch (e16) { }
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e17) { } }
        try { L.selected = true; } catch (e18) { }
        return 1;
    };
});
