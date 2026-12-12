/* FLUX — Efekt modülü (After Effects)
 * 2D çizgi film / anime tarzı efekt elementleri (yeşil ekran elementleri gibi), tamamen
 * shape katmanlarıyla prosedürel üretilir. Her öğe tek bir ön-kompozisyon (precomp)
 * olarak eklenir; içindeki "Kontrol" null'ında: Renk 1, Renk 2, Parlaklık, Boyut.
 * Moraj.ext("fx", ...) — host.jsx'ten sonra yüklenir. ES3.
 */
Moraj.ext("fx", function (AE, H) {
    var Fail = H.Fail, clamp = H.clamp;
    var KX = "thisComp.layer(\"Kontrol\")";
    var N = function (v) { return AE.n(v); };

    var NAMES = { fx_lightning: "Elektrik", fx_bolt: "Şimşek", fx_arc: "Enerji Yayı", fx_dash: "Enerji Çizgileri", fx_charge: "Enerji Toplama",
        fx_fire: "Ateş", fx_explosion: "Patlama", fx_spark: "Kıvılcım", fx_impact: "Darbe",
        fx_smoke: "Duman Pufu", fx_dust: "Toz Bulutu", fx_splash: "Sıvı Sıçrama", fx_slash: "Kılıç İzi" };
    // c1: ana renk (presets.js "c"), c2: çekirdek / ikincil renk, gc: parlamanın rengi (1/2),
    // gr: parlama yarıçapı (1080p px), gi: parlama yoğunluğu, hm: kutu yüksekliği çarpanı
    var DEF = {
        fx_lightning: { c1: "#7FD8FF", c2: "#FFFFFF", gc: 1, gr: 46, gi: 1.4 },
        fx_bolt:      { c1: "#BFEFFF", c2: "#FFFFFF", gc: 1, gr: 50, gi: 1.3 },
        fx_arc:       { c1: "#7FD8FF", c2: "#FFFFFF", gc: 1, gr: 44, gi: 1.1 },
        fx_dash:      { c1: "#7FD8FF", c2: "#FFFFFF", gc: 1, gr: 36, gi: 1.2 },
        fx_charge:    { c1: "#ACDB3C", c2: "#F4FFD9", gc: 1, gr: 40, gi: 1.1 },
        fx_fire:      { c1: "#FFB21E", c2: "#FFE14D", gc: 1, gr: 50, gi: 0.7, hm: 1.3 },
        fx_explosion: { c1: "#FF6A1E", c2: "#FFE14D", gc: 1, gr: 44, gi: 0.55, hm: 1.2 },
        fx_spark:     { c1: "#FF9A2E", c2: "#FFF6C9", gc: 1, gr: 38, gi: 1.2 },
        fx_impact:    { c1: "#FFE14D", c2: "#FFFFFF", gc: 1, gr: 30, gi: 0.4 },
        fx_smoke:     { c1: "#E6E8E3", c2: "#FFFFFF", gc: 1, gr: 24, gi: 0.15 },
        fx_dust:      { c1: "#D9D3C7", c2: "#F3EEE4", gc: 1, gr: 22, gi: 0.12 },
        fx_splash:    { c1: "#4FB6FF", c2: "#D6F0FF", gc: 1, gr: 26, gi: 0.35 },
        fx_slash:     { c1: "#FFFFFF", c2: "#BFEFFF", gc: 2, gr: 40, gi: 1.2 }
    };

    // ------------------------------------------------------------------
    // Renk: n = 1 | 2 | "mix"; m > 0 beyaza doğru açar, m < 0 koyulaştırır
    // ------------------------------------------------------------------
    function cRef(n) { return KX + ".effect(\"Renk " + n + "\")(1)"; }
    function colExpr(n, m) {
        var base = n === "mix" ? "var a = " + cRef(1) + ", b = " + cRef(2) + ";\nvar c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];\n"
            : "var c = " + cRef(n) + ";\n";
        if (!m && n !== "mix") { return cRef(n); }
        if (!m) { return base + "[c[0], c[1], c[2], 1]"; }
        if (m > 0) { return base + "[c[0] + (1 - c[0]) * " + N(m) + ", c[1] + (1 - c[1]) * " + N(m) + ", c[2] + (1 - c[2]) * " + N(m) + ", 1]"; }
        return base + "[c[0] * " + N(1 + m) + ", c[1] * " + N(1 + m) + ", c[2] * " + N(1 + m) + ", 1]";
    }
    function colVal(B, n, m) {
        var c = n === "mix" ? H.lerp(B.col[1], B.col[2], 0.5) : B.col[n], r = [], i;
        for (i = 0; i < 3; i++) {
            var v = c[i];
            if (m > 0) { v = v + (1 - v) * m; } else if (m < 0) { v = v * (1 + m); }
            r.push(clamp(v, 0, 1));
        }
        return r;
    }
    function fillC(B, g, n, m, op) {
        var S = B.S, ii = AE.sFill(S, g, colVal(B, n, m), op);
        try { AE.gi(S, g, ii).property("ADBE Vector Fill Color").expression = colExpr(n, m); } catch (e) { }
        return ii;
    }
    function strokeC(B, g, n, m, w, op) {
        var S = B.S, ii = AE.sStroke(S, g, colVal(B, n, m), w, op);
        try { AE.gi(S, g, ii).property("ADBE Vector Stroke Color").expression = colExpr(n, m); } catch (e) { }
        return ii;
    }

    // ------------------------------------------------------------------
    // Şekil yardımcıları
    // ------------------------------------------------------------------
    function grp(B, nm) { return AE.grp(B.S, nm); }
    function gt(B, g, mn) { return AE.gt(B.S, g, mn); }
    function keysAll(B, gs, mn, pts, e) { for (var i = 0; i < gs.length; i++) { AE.keys(gt(B, gs[i], mn), pts, e); } }
    function exprAll(B, gs, mn, ex) { for (var i = 0; i < gs.length; i++) { try { gt(B, gs[i], mn).expression = ex; } catch (e) { } } }
    function poly(B, g, pts, closed) { return AE.shPoly(B.S, g, pts, closed); }
    function at(B, g, anchor, pos) {
        gt(B, g, "ADBE Vector Anchor").setValue(anchor);
        gt(B, g, "ADBE Vector Position").setValue(pos);
    }
    // Yol ifadesiyle (statik yedek yol + ifade)
    function exprPath(B, g, ex, closed) {
        return AE.sPath(B.S, g, [[0, 0], [1, 0], [1, 1]], null, null, closed, ex);
    }
    // Wiggle Paths ("ADBE Vector Filter - Roughen"); pts: 1 köşe, 2 yumuşak
    function wiggle(B, g, size, detail, freq, pts) {
        try {
            var ii = AE.gadd(B.S, g, "ADBE Vector Filter - Roughen"), w = AE.gi(B.S, g, ii);
            try { w.property("ADBE Vector Roughen Size").setValue(size); } catch (e1) { }
            try { w.property("ADBE Vector Roughen Detail").setValue(detail); } catch (e2) { }
            try { w.property("ADBE Vector Roughen Points").setValue(pts || 2); } catch (e3) { }
            try { w.property("ADBE Vector Temporal Freq").setValue(freq); } catch (e4) { }
            return ii;
        } catch (e) { return 0; }
    }
    // Offset Paths; anahtarlar [[t, miktar], ...]
    function offsetP(B, g, pts, e) {
        try {
            var ii = AE.gadd(B.S, g, "ADBE Vector Filter - Offset"), o = AE.gi(B.S, g, ii);
            try { o.property("ADBE Vector Offset Line Join").setValue(2); } catch (e1) { }
            AE.keys(o.property("ADBE Vector Offset Amount"), pts, e || "kin");
            return ii;
        } catch (x) { return 0; }
    }
    function trim(B, g, end, start, e1, e2) {
        var ii = AE.sTrim(B.S, g);
        if (end) { AE.keys(AE.trimP(B.S, g, ii, "end"), end, e1 || "decel"); }
        if (start) { AE.keys(AE.trimP(B.S, g, ii, "start"), start, e2 || "kin"); }
        return ii;
    }
    function ell(B, g, d, pos) { return AE.sEllipse(B.S, g, [d[0], d[1]], pos); }
    // Kare kare titreyen opaklık: zarf (giriş, bitiş) * rastgele
    function flickerExpr(seed, a0, a1, f0, f1, lo, chance) {
        return "var f = Math.floor(time / thisComp.frameDuration);\nseedRandom(f * 3 + " + seed + ", true);\n" +
            "var env = linear(time, " + N(a0) + ", " + N(a1) + ", 0, 1) * linear(time, " + N(f0) + ", " + N(f1) + ", 1, 0);\n" +
            "100 * env * (random() < " + N(chance) + " ? " + N(lo) + " : random(0.8, 1))";
    }
    // Balistik hareket (sürtünme dr, yerçekimi g): konum, dönüş vb. için ortak giriş
    function balT(t0, p) { return "var tau = Math.max(0, time - " + N(t0) + ") / " + N(p) + ";\n"; }
    function balPos(o) {
        var e = o.dr > 0 ? "var e = (1 - Math.exp(-tau * " + N(o.dr) + ")) / " + N(o.dr) + ";\n" : "var e = tau;\n";
        return balT(o.t0, o.p) + e + "[" + N(o.x) + " + " + N(o.vx) + " * e, " + N(o.y) + " + " + N(o.vy) + " * e + " + N(o.g / 2) + " * tau * tau]";
    }

    // Damla / alev biçimi (uç yukarıda (0,-h), alt (0,b))
    function flame(B, g, w, h, b) {
        var v = [[0, -h], [w / 2, 0], [0, b], [-w / 2, 0]];
        var I = [[-w * 0.06, h * 0.3], [0, -h * 0.42], [w * 0.3, 0], [0, b * 0.58]];
        var O = [[w * 0.06, h * 0.3], [0, b * 0.58], [-w * 0.3, 0], [0, -h * 0.42]];
        return AE.sPath(B.S, g, v, I, O, true);
    }
    // Hilal: tail..head açı aralığı yay boyunca büyür (ifade); uç tarafı kalın
    function crescentExpr(o) {
        return "function eo(x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); }\n" +
            "var t = time - " + N(o.lag || 0) + ";\n" +
            "var h = eo((t - " + N(o.h0) + ") / " + N(o.h1 - o.h0) + "), s = eo((t - " + N(o.s0) + ") / " + N(o.s1 - o.s0) + ");\n" +
            "var A0 = " + N(o.a0 * Math.PI / 180) + ", A1 = " + N(o.a1 * Math.PI / 180) + ";\n" +
            "var ha = A0 + (A1 - A0) * h, ta = A0 + (A1 - A0) * s, th = " + N(o.th) + " * Math.min(1, Math.max(0, h - s) / 0.35);\n" +
            "var n = " + (o.n || 30) + ", R = " + N(o.R) + ", p = [], i, u, a, r;\n" +
            "for (i = 0; i <= n; i++) { u = i / n; a = ta + (ha - ta) * u; p.push([Math.cos(a) * R, Math.sin(a) * R]); }\n" +
            "for (i = n - 1; i >= 1; i--) { u = i / n; a = ta + (ha - ta) * u; r = R - th * Math.sin(Math.PI * Math.pow(u, 1.7)); p.push([Math.cos(a) * r, Math.sin(a) * r]); }\n" +
            "createPath(p, [], [], true)";
    }
    // Zikzak elektrik çizgisi: her 2 karede yeniden rastgele; br verilirse ana çizginin j. noktasından dal çıkar
    function jagExpr(o) {
        var s = "posterizeTime(1 / thisComp.frameDuration / 2);\n" +
            "var f = Math.floor(time / thisComp.frameDuration / 2);\nseedRandom(f * 7 + " + o.seed + ", true);\n" +
            "var n = " + o.n + ", p = [], i, u, e;\n" +
            "for (i = 0; i < n; i++) { u = i / (n - 1); e = Math.sin(Math.PI * u);\n" +
            "  p.push([" + N(o.x0) + " + " + N(o.x1 - o.x0) + " * u + random(-1, 1) * " + N(o.jx) + " * e, random(-1, 1) * " + N(o.amp) + " * e]); }\n";
        if (!o.br) { return s + "createPath(p, [], [], false)"; }
        var b = o.br;
        return s + "var s0 = p[" + b.j + "], q = [s0];\nseedRandom(f * 13 + " + b.seed + ", true);\n" +
            "for (i = 1; i < " + b.n + "; i++) { u = i / " + (b.n - 1) + ";\n" +
            "  q.push([s0[0] + " + N(b.dx) + " * u + random(-1, 1) * " + N(b.amp) + ", s0[1] + " + N(b.dy) + " * u + random(-1, 1) * " + N(b.amp) + "]); }\n" +
            "createPath(q, [], [], false)";
    }

    // ------------------------------------------------------------------
    // Öğeler: FX[id](B) -> öğe süresi (saniye, tempo dahil). Koordinatlar 1080p * k.
    // ------------------------------------------------------------------
    var FX = {};

    FX.fx_lightning = function (B) {
        var u = B.k, p = B.p, i, end = 1.2 * p;
        var main = { seed: 1, n: 16, x0: -300 * u, x1: 300 * u, jx: 10 * u, amp: 62 * u };
        var brs = [{ j: 5, seed: 3, n: 6, dx: 120 * u, dy: 95 * u, amp: 18 * u }, { j: 10, seed: 5, n: 5, dx: 110 * u, dy: -85 * u, amp: 16 * u }];
        var defs = [], gs = [];
        for (i = 0; i < brs.length; i++) { defs.push({ nm: "Dal " + (i + 1), o: { seed: 1, n: 16, x0: main.x0, x1: main.x1, jx: main.jx, amp: main.amp, br: brs[i] }, w: 0.55, fs: 21 + i * 4 }); }
        defs.push({ nm: "Elektrik", o: main, w: 1, fs: 11 });
        for (i = 0; i < defs.length; i++) {
            var g = grp(B, defs[i].nm);
            exprPath(B, g, jagExpr(defs[i].o), false);
            strokeC(B, g, 2, 0, 5 * u * defs[i].w);              // çekirdek (üstte)
            strokeC(B, g, 1, 0, 17 * u * defs[i].w, 85);          // renkli dış
            gt(B, g, "ADBE Vector Group Opacity").expression = flickerExpr(defs[i].fs, 0, 0.05 * p, 0.85 * p, end, i < brs.length ? 0 : 0.3, i < brs.length ? 0.45 : 0.18);
            gs.push(g);
        }
        // Uçlarda küçük parlama noktaları
        var d = grp(B, "Uç Işıkları");
        ell(B, d, [34 * u, 34 * u], [main.x0, 0]);
        ell(B, d, [34 * u, 34 * u], [main.x1, 0]);
        fillC(B, d, 2, 0);
        gt(B, d, "ADBE Vector Group Opacity").expression = flickerExpr(17, 0, 0.05 * p, 0.85 * p, end, 0.4, 0.3);
        return end;
    };

    FX.fx_bolt = function (B) {
        var u = B.k, p = B.p, i, pts = [], n = 9, y0 = -430 * u, y1 = 400 * u;
        for (i = 0; i <= n; i++) {
            var x = (i === 0 || i === n) ? 0 : (i % 2 ? 1 : -1) * (35 + 55 * AE.rnd(i, 4)) * u;
            pts.push([x + (i === n ? 10 * u : 0), y0 + (y1 - y0) * i / n + (AE.rnd(i, 6) - 0.5) * 30 * u]);
        }
        var tip = pts[n], strike = 0.1 * p;
        // Flaş (çarpma noktasında)
        var f = grp(B, "Flaş");
        ell(B, f, [100 * u, 100 * u], [0, 0]);
        fillC(B, f, 2, 0);
        at(B, f, [0, 0], tip);
        AE.keys(gt(B, f, "ADBE Vector Scale"), [[strike, [0, 0]], [strike + 0.08 * p, [300, 300]], [strike + 0.5 * p, [380, 260]]], "decel");
        AE.keys(gt(B, f, "ADBE Vector Group Opacity"), [[strike, 0], [strike + 0.03 * p, 100], [strike + 0.5 * p, 0]], "decel");
        var defs = [{ nm: "Şimşek", pts: pts, w: 1, t: 0, d: strike }];
        var bj = [3, 6], bs = [1, -1];
        for (i = 0; i < bj.length; i++) {
            var s0 = pts[bj[i]], q = [s0], j;
            for (j = 1; j <= 3; j++) { q.push([s0[0] + bs[i] * (45 + 10 * j) * j * u, s0[1] + (55 + 20 * AE.rnd(j, i + 9)) * j * u]); }
            defs.unshift({ nm: "Dal " + (i + 1), pts: q, w: 0.5, t: strike * bj[i] / n, d: 0.08 * p });
        }
        var gs = [];
        for (i = 0; i < defs.length; i++) {
            var g = grp(B, defs[i].nm);
            poly(B, g, defs[i].pts, false);
            trim(B, g, [[defs[i].t, 0], [defs[i].t + defs[i].d, 100]], null, "decel");
            wiggle(B, g, 5 * u, 3, 14, 1);
            strokeC(B, g, 2, 0, 8 * u * defs[i].w);
            strokeC(B, g, 1, 0, 24 * u * defs[i].w, 90);
            gs.push(g);
        }
        // Çift çakma, sonra sönme
        keysAll(B, gs, "ADBE Vector Group Opacity", [[0, 100], [0.2 * p, 100], [0.24 * p, 20], [0.29 * p, 100], [0.55 * p, 100], [0.9 * p, 0]], "linear");
        return 0.9 * p;
    };

    FX.fx_arc = function (B) {
        var u = B.k, p = B.p;
        var base = { R: 330 * u, th: 96 * u, a0: 165, a1: 375, h0: 0, h1: 0.32 * p, s0: 0.1 * p, s1: 0.62 * p, n: 34 };
        var c = grp(B, "Çekirdek");
        exprPath(B, c, crescentExpr({ R: base.R - 14 * u, th: base.th * 0.42, a0: base.a0, a1: base.a1, h0: base.h0, h1: base.h1, s0: base.s0 + 0.03 * p, s1: base.s1, n: base.n }), true);
        fillC(B, c, 2, 0);
        var g = grp(B, "Yay");
        exprPath(B, g, crescentExpr(base), true);
        fillC(B, g, 1, 0);
        var o = grp(B, "Dış Yay");
        exprPath(B, o, crescentExpr({ R: base.R + 16 * u, th: base.th + 30 * u, a0: base.a0, a1: base.a1, h0: base.h0, h1: base.h1, s0: base.s0 - 0.04 * p, s1: base.s1, n: base.n, lag: 0.02 * p }), true);
        fillC(B, o, 1, -0.25, 45);
        keysAll(B, [c, g, o], "ADBE Vector Scale", [[0, [82, 82]], [0.4 * p, [104, 104]], [0.75 * p, [108, 108]]], "decel");
        AE.keys(AE.tf(B.S, "ADBE Rotate Z"), [[0, -28], [0.75 * p, 12]], "decel");
        return 0.75 * p;
    };

    FX.fx_dash = function (B) {
        var u = B.k, p = B.p, n = 6, i, last = 0;
        var order = [2, 0, 4, 1, 5, 3];
        for (i = 0; i < n; i++) {
            var y = (-230 + 460 * i / (n - 1) + (AE.rnd(i, 3) - 0.5) * 50) * u, x0 = (-470 + AE.rnd(i, 5) * 90) * u, x1 = (470 - AE.rnd(i, 7) * 90) * u;
            var t = order[i] * 0.06 * p, d = (0.26 + AE.rnd(i, 11) * 0.08) * p, w = 0.7 + AE.rnd(i, 13) * 0.55;
            var g = grp(B, "Çizgi " + (i + 1));
            poly(B, g, [[x0, y], [x1, y]], false);
            trim(B, g, [[t, 0], [t + d, 100]], [[t + d * 0.3, 0], [t + d * 1.3, 100]], "decel", "kin");
            strokeC(B, g, 2, 0, 8 * u * w);
            strokeC(B, g, 1, 0, 24 * u * w, 90);
            last = Math.max(last, t + d * 1.3);
        }
        return last;
    };

    FX.fx_charge = function (B) {
        var u = B.k, p = B.p, i, pop = 0.8 * p;
        var fl = grp(B, "Flaş");
        ell(B, fl, [460 * u, 460 * u]);
        fillC(B, fl, 2, 0);
        AE.keys(gt(B, fl, "ADBE Vector Scale"), [[pop, [0, 0]], [pop + 0.12 * p, [100, 100]]], "decel");
        AE.keys(gt(B, fl, "ADBE Vector Group Opacity"), [[pop, 100], [pop + 0.28 * p, 0]], "decel");
        var r = grp(B, "Halka"), ri = ell(B, r, [0, 0]);
        AE.keys(AE.gi(B.S, r, ri).property("ADBE Vector Ellipse Size"), [[pop, [0, 0]], [pop + 0.38 * p, [760 * u, 760 * u]]], "decel");
        var si = strokeC(B, r, 1, 0, 44 * u);
        AE.keys(AE.gi(B.S, r, si).property("ADBE Vector Stroke Width"), [[pop, 44 * u], [pop + 0.38 * p, 2 * u]], "decel");
        AE.keys(gt(B, r, "ADBE Vector Group Opacity"), [[pop, 100], [pop + 0.38 * p, 0]], "easy");
        var c = grp(B, "Çekirdek");
        ell(B, c, [80 * u, 80 * u]);
        fillC(B, c, 2, 0);
        ell(B, c, [130 * u, 130 * u]);
        fillC(B, c, 1, 0, 70);
        AE.keys(gt(B, c, "ADBE Vector Scale"), [[0.1 * p, [0, 0]], [0.74 * p, [100, 100]], [pop, [160, 160]], [pop + 0.2 * p, [0, 0]]], "easy");
        gt(B, c, "ADBE Vector Rotation").setValue(0);
        // Merkeze toplanan parçacıklar
        for (i = 0; i < 18; i++) {
            var a = AE.rnd(i, 1) * Math.PI * 2, R0 = (360 + AE.rnd(i, 2) * 110) * u, t = AE.rnd(i, 3) * 0.34 * p, d = 0.42 * p, sz = (12 + AE.rnd(i, 4) * 14) * u;
            var g = grp(B, "Parçacık " + (i + 1));
            ell(B, g, [sz, sz]);
            fillC(B, g, i % 3 ? 1 : 2, 0);
            AE.keys(gt(B, g, "ADBE Vector Position"), [[t, [Math.cos(a) * R0, Math.sin(a) * R0]], [t + d, [0, 0]]], "accel");
            AE.keys(gt(B, g, "ADBE Vector Scale"), [[t, [40, 40]], [t + 0.12 * p, [110, 110]], [t + d, [50, 50]]], "easy");
            AE.keys(gt(B, g, "ADBE Vector Group Opacity"), [[t, 0], [t + 0.08 * p, 100], [t + d * 0.9, 100], [t + d, 0]], "linear");
        }
        return pop + 0.5 * p;
    };

    FX.fx_fire = function (B) {
        var u = B.k, p = B.p, i, gin = "Math.min(1, time / " + N(0.3 * p) + ")";
        // Kıvılcımlar ve yükselen alev dilleri (döngü)
        for (i = 0; i < 6; i++) {
            var e = grp(B, "Kor " + (i + 1)), per = (0.9 + AE.rnd(i, 21) * 0.5) * p, off = AE.rnd(i, 22) * per, x0 = (AE.rnd(i, 23) - 0.5) * 220 * u;
            ell(B, e, [(9 + AE.rnd(i, 24) * 8) * u, (9 + AE.rnd(i, 24) * 8) * u]);
            fillC(B, e, 2, 0.3);
            var C = "var c = ((time + " + N(off) + ") % " + N(per) + ") / " + N(per) + ";\n";
            gt(B, e, "ADBE Vector Position").expression = C + "[" + N(x0) + " + Math.sin(c * 9 + " + N(i * 1.7) + ") * " + N(30 * u) + ", " + N(60 * u) + " - c * " + N(560 * u) + "]";
            gt(B, e, "ADBE Vector Group Opacity").expression = C + "100 * " + gin + " * (1 - c) * (Math.sin(time * 40 + " + i + ") > -0.6 ? 1 : 0.3)";
        }
        for (i = 0; i < 4; i++) {
            var t = grp(B, "Alev Dili " + (i + 1)), pr = (0.7 + AE.rnd(i, 31) * 0.3) * p, of = AE.rnd(i, 32) * pr, tx = (AE.rnd(i, 33) - 0.5) * 160 * u;
            flame(B, t, 70 * u, 110 * u, 40 * u);
            fillC(B, t, i % 2 ? 2 : 1, 0);
            var D = "var c = ((time + " + N(of) + ") % " + N(pr) + ") / " + N(pr) + ";\n";
            gt(B, t, "ADBE Vector Position").expression = D + "[" + N(tx) + " + Math.sin(c * 5 + " + i + ") * " + N(25 * u) + ", " + N(-60 * u) + " - c * " + N(330 * u) + "]";
            gt(B, t, "ADBE Vector Scale").expression = D + "var s = 100 * (1 - c) * " + gin + ";\n[s * 0.9, s]";
        }
        // 3 katman alev: iç (soluk), orta (Renk 2), dış (Renk 1)
        var L = [{ nm: "İç Alev", w: 170, h: 230, b: 120, n: 2, m: 0.65, wg: 9, f: 3.6 },
                 { nm: "Orta Alev", w: 290, h: 390, b: 165, n: 2, m: 0, wg: 14, f: 3.0 },
                 { nm: "Dış Alev", w: 410, h: 540, b: 200, n: 1, m: 0, wg: 20, f: 2.4 }];
        for (i = 0; i < L.length; i++) {
            var g = grp(B, L[i].nm), bb = L[i].b * u;
            flame(B, g, L[i].w * u, L[i].h * u, bb);
            wiggle(B, g, L[i].wg * u, 3, L[i].f, 2);
            fillC(B, g, L[i].n, L[i].m);
            at(B, g, [0, bb], [0, 230 * u]);
            gt(B, g, "ADBE Vector Scale").expression = "var g = " + gin + ", s = Math.sin(time * " + N(11 + i * 3) + " + " + i + ") * 4 + Math.sin(time * " + N(23 - i * 2) + " + " + N(i * 0.7) + ") * 3;\n" +
                "[(100 - s * 0.5) * g, (100 + s) * g]";
            gt(B, g, "ADBE Vector Skew").expression = "Math.sin(time * " + N(3.1 + i) + " + " + i + ") * 6";
            gt(B, g, "ADBE Vector Skew Axis").setValue(90);
        }
        // Turbulent Displace: yükselen dalgalanma
        try {
            var nm = AE.addFx(B.S, "ADBE Turbulent Displace", "FLUX Dalgalanma");
            try { AE.fxp(B.S, nm, "ADBE Turbulent Displace-0002", /amount|miktar/i).setValue(28); } catch (e1) { }
            var sz = null;
            try { sz = AE.fxp(B.S, nm, "ADBE Turbulent Displace-0003", /size|boyut/i); sz.setValue(60 * u * B.size); sz.expression = N(60 * u) + " * " + KX + ".effect(\"Boyut\")(1) / 100"; } catch (e2) { }
            try { AE.fxp(B.S, nm, "ADBE Turbulent Displace-0005", /complexity|karmaşıklık/i).setValue(1.5); } catch (e3) { }
            try { AE.fxp(B.S, nm, "ADBE Turbulent Displace-0006", /evolution|evrim/i).expression = "time * 220"; } catch (e4) { }
            try { AE.fxp(B.S, nm, "ADBE Turbulent Displace-0004", /offset|kaydır|ofset/i).expression = "[thisComp.width / 2, thisComp.height / 2 + time * " + N(300 * u) + " * " + KX + ".effect(\"Boyut\")(1) / 100]"; } catch (e5) { }
        } catch (x) { B.warns.push("FX_TURB"); }
        return B.len;
    };

    FX.fx_explosion = function (B) {
        var u = B.k, p = B.p, i, n = 9, C = [];
        for (i = 0; i < n; i++) {
            var a = AE.rnd(i, 41) * Math.PI * 2, r = (i === 0 ? 0 : 60 + AE.rnd(i, 42) * 110) * u;
            C.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.85, d: (210 + AE.rnd(i, 43) * 120 - (i === 0 ? 0 : r / u * 0.4)) * u, t: (i === 0 ? 0 : AE.rnd(i, 44) * 0.12) * p });
        }
        var fl = grp(B, "Flaş");
        ell(B, fl, [440 * u, 440 * u]);
        fillC(B, fl, 2, 0.6);
        AE.keys(gt(B, fl, "ADBE Vector Scale"), [[0, [0, 0]], [0.08 * p, [100, 100]]], "decel");
        AE.keys(gt(B, fl, "ADBE Vector Group Opacity"), [[0, 100], [0.2 * p, 0]], "decel");
        // Çekirdek (sarı), Ateş (Renk 1), Kenar (koyu turuncu): önce çekirdek aşınır
        var layers = [{ nm: "Çekirdek", n: 2, m: 0, sc: 0.6, sh: 0.5, er: [[0.32 * p, 0], [0.8 * p, -140 * u]] },
                      { nm: "Ateş", n: 1, m: 0, sc: 1, sh: 0, er: [[0.5 * p, 0], [1.15 * p, -180 * u]] },
                      { nm: "Kenar", n: 1, m: -0.45, sc: 1.16, sh: 0, er: [[0.68 * p, 0], [1.4 * p, -210 * u]] }];
        var gs = [], j;
        for (j = 0; j < layers.length; j++) {
            var g = grp(B, layers[j].nm), Ly = layers[j];
            for (i = 0; i < n; i++) {
                var ii = ell(B, g, [0, 0], [C[i].x * (1 - Ly.sh), C[i].y * (1 - Ly.sh) - (Ly.sh ? 30 * u : 0)]), D = C[i].d * Ly.sc;
                AE.keys(AE.gi(B.S, g, ii).property("ADBE Vector Ellipse Size"), [[C[i].t, [0, 0]], [C[i].t + 0.2 * p, [D * 1.08, D * 1.08]], [C[i].t + 0.42 * p, [D, D]]], "decel");
            }
            wiggle(B, g, 9 * u, 2, 1.5, 2);
            offsetP(B, g, Ly.er, "accel");
            fillC(B, g, Ly.n, Ly.m);
            gs.push(g);
        }
        keysAll(B, gs, "ADBE Vector Position", [[0, [0, 0]], [1.45 * p, [0, -110 * u]]], "decel");
        keysAll(B, gs, "ADBE Vector Group Opacity", [[1.1 * p, 100], [1.45 * p, 0]], "easy");
        // Kıymıklar
        for (i = 0; i < 8; i++) {
            var b = grp(B, "Kıymık " + (i + 1)), an = -Math.PI / 2 + (AE.rnd(i, 51) - 0.5) * Math.PI * 1.7, sp = (900 + AE.rnd(i, 52) * 700) * u, s = (10 + AE.rnd(i, 53) * 10) * u;
            poly(B, b, [[-s, -s * 0.6], [s, -s * 0.2], [-s * 0.2, s]], true);
            fillC(B, b, 1, -0.55);
            var o = { t0: 0.03 * p, p: p, x: 0, y: 0, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, dr: 2.6, g: 900 * u };
            gt(B, b, "ADBE Vector Position").expression = balPos(o);
            gt(B, b, "ADBE Vector Rotation").expression = balT(o.t0, p) + "tau * " + N((AE.rnd(i, 54) - 0.5) * 1400);
            gt(B, b, "ADBE Vector Group Opacity").expression = balT(o.t0, p) + "time < " + N(o.t0) + " ? 0 : linear(tau, 0.75, 1.1, 100, 0)";
        }
        return 1.45 * p;
    };

    FX.fx_spark = function (B) {
        var u = B.k, p = B.p, i, n = 12, rays = [];
        for (i = 0; i < n; i++) {
            var a = (i * 360 / n + (AE.rnd(i, 61) - 0.5) * 14) * Math.PI / 180, r2 = (230 + AE.rnd(i, 62) * 110) * (i % 2 ? 0.72 : 1) * u, w = 15 * u;
            rays.push({ a: a, r2: r2, w: w });
        }
        function kite(g, R, sc, wm) {
            for (var q = 0; q < R.length; q++) {
                var c = Math.cos(R[q].a), s = Math.sin(R[q].a), r1 = 26 * u, L = R[q].r2 * sc, m = r1 + (L - r1) * 0.22, w = R[q].w * wm;
                poly(B, g, [[c * r1, s * r1], [c * m - s * w, s * m + c * w], [c * L, s * L], [c * m + s * w, s * m - c * w]], true);
            }
        }
        var c = grp(B, "Çekirdek");
        kite(c, rays, 0.62, 0.45);
        ell(B, c, [84 * u, 84 * u]);
        fillC(B, c, 2, 0);
        var g = grp(B, "Işınlar");
        kite(g, rays, 1, 1);
        ell(B, g, [120 * u, 120 * u]);
        fillC(B, g, 1, 0);
        keysAll(B, [c, g], "ADBE Vector Scale", [[0, [0, 0]], [0.1 * p, [118, 118]], [0.22 * p, [94, 94]], [0.5 * p, [100, 100]], [0.72 * p, [0, 0]]], "easy");
        keysAll(B, [c, g], "ADBE Vector Rotation", [[0, -12], [0.72 * p, 22]], "decel");
        exprAll(B, [c, g], "ADBE Vector Group Opacity", "seedRandom(Math.floor(time / thisComp.frameDuration) + 5, true);\ntime < " + N(0.14 * p) + " ? 100 : (random() < 0.3 ? 35 : 100)");
        // Korlar
        for (i = 0; i < 12; i++) {
            var e = grp(B, "Kor " + (i + 1)), an = AE.rnd(i, 63) * Math.PI * 2, sp = (700 + AE.rnd(i, 64) * 900) * u, d = (10 + AE.rnd(i, 65) * 10) * u;
            ell(B, e, [d, d]);
            fillC(B, e, i % 2 ? 2 : 1, 0);
            var o = { t0: 0.02 * p, p: p, x: 0, y: 0, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, dr: 4, g: 500 * u };
            gt(B, e, "ADBE Vector Position").expression = balPos(o);
            gt(B, e, "ADBE Vector Scale").expression = balT(o.t0, p) + "var s = linear(tau, 0, 1, 100, 20);\n[s, s]";
            gt(B, e, "ADBE Vector Group Opacity").expression = balT(o.t0, p) + "seedRandom(Math.floor(time / thisComp.frameDuration) + " + (i * 7) + ", true);\n" +
                "time < " + N(o.t0) + " ? 0 : linear(tau, 0.6, 1, 100, 0) * (random() < 0.25 ? 0.3 : 1)";
        }
        return p;
    };

    FX.fx_impact = function (B) {
        var u = B.k, p = B.p, i, n = 14, pts = [], inner = [];
        for (i = 0; i < n * 2; i++) {
            var a = (i * 180 / n + (AE.rnd(i, 71) - 0.5) * 8 - 90) * Math.PI / 180;
            var r = (i % 2 ? 150 + AE.rnd(i, 72) * 45 : 290 + AE.rnd(i, 73) * 100) * u;
            pts.push([Math.cos(a) * r, Math.sin(a) * r]);
            inner.push([Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55]);
        }
        var shake = "var t = time - " + N(0.1 * p) + ", a = t < 0 ? 0 : Math.max(0, 1 - t / " + N(0.45 * p) + ");\n" +
            "seedRandom(Math.floor(time / thisComp.frameDuration), true);\n[value[0] + random(-1, 1) * " + N(22 * u) + " * a, value[1] + random(-1, 1) * " + N(22 * u) + " * a]";
        var ic = grp(B, "İç Yıldız");
        poly(B, ic, inner, true);
        fillC(B, ic, 2, 0);
        var g = grp(B, "Patlama");
        poly(B, g, pts, true);
        strokeC(B, g, 1, -0.55, 12 * u);
        fillC(B, g, 1, 0);
        AE.keys(gt(B, ic, "ADBE Vector Scale"), [[0.03 * p, [0, 0]], [0.14 * p, [130, 130]], [0.24 * p, [92, 92]], [0.34 * p, [100, 100]], [0.8 * p, [100, 100]], [0.98 * p, [0, 0]]], "easy");
        AE.keys(gt(B, g, "ADBE Vector Scale"), [[0, [0, 0]], [0.1 * p, [125, 125]], [0.2 * p, [95, 95]], [0.3 * p, [100, 100]], [0.82 * p, [100, 100]], [1.0 * p, [0, 0]]], "easy");
        exprAll(B, [ic, g], "ADBE Vector Position", shake);
        // Hız ışınları
        var r = grp(B, "Hız Işınları");
        for (i = 0; i < 16; i++) {
            var b = (i * 22.5 + (AE.rnd(i, 74) - 0.5) * 10) * Math.PI / 180, r1 = (370 + AE.rnd(i, 75) * 40) * u, r2 = r1 + (70 + AE.rnd(i, 76) * 70) * u;
            poly(B, r, [[Math.cos(b) * r1, Math.sin(b) * r1], [Math.cos(b) * r2, Math.sin(b) * r2]], false);
        }
        trim(B, r, [[0.06 * p, 0], [0.26 * p, 100]], [[0.18 * p, 0], [0.5 * p, 100]], "decel", "kin");
        strokeC(B, r, 1, 0, 10 * u);
        AE.keys(gt(B, r, "ADBE Vector Scale"), [[0.06 * p, [80, 80]], [0.5 * p, [115, 115]]], "decel");
        return 1.05 * p;
    };

    // İki tonlu çizgi film pufları: alt gölge (koyu), üstte açık ton, bazılarında Renk 2 parlak nokta
    function puffs(B, P) {
        var u = B.k, i, j, hl = [], lt = [];
        for (i = 0; i < P.length; i++) { if (P[i].hl) { hl.push(i); } }
        var mk = function (i, kind) {
            var q = P[i], d = q.d, g = grp(B, (kind === 2 ? "Parlak " : kind === 1 ? "Puf Işık " : "Puf ") + (i + 1));
            if (kind === 2) { ell(B, g, [d * 0.22, d * 0.16], [-d * 0.2, -d * 0.24]); fillC(B, g, 2, 0, 80); }
            else if (kind === 1) { ell(B, g, [d * 0.84, d * 0.84], [-d * 0.07, -d * 0.08]); wiggle(B, g, 5 * u, 2, 0.8, 2); fillC(B, g, 1, 0); }
            else { ell(B, g, [d, d]); wiggle(B, g, 6 * u, 2, 0.8, 2); fillC(B, g, 1, -0.2); }
            return g;
        };
        for (j = 0; j < hl.length; j++) { lt.push([hl[j], mk(hl[j], 2)]); }
        for (i = 0; i < P.length; i++) { lt.push([i, mk(i, 1)]); }
        for (i = 0; i < P.length; i++) { lt.push([i, mk(i, 0)]); }
        for (j = 0; j < lt.length; j++) {
            var q = P[lt[j][0]], g = lt[j][1];
            AE.keys(gt(B, g, "ADBE Vector Position"), [[q.t, q.p0], [q.t + q.d1, q.p1], [q.end, q.p2]], "decel");
            AE.keys(gt(B, g, "ADBE Vector Scale"), [[q.t, [q.s0, q.s0]], [q.t + q.d1 * 0.6, [110, 110]], [q.t + q.d1, [100, 100]], [q.t + q.d1 + (q.end - q.t - q.d1) * 0.5, [92, 92]], [q.end, [q.s1, q.s1]]], "easy");
            AE.keys(gt(B, g, "ADBE Vector Group Opacity"), [[q.f0, 100], [q.end, 0]], "easy");
        }
        return lt.length;
    }

    FX.fx_smoke = function (B) {
        var u = B.k, p = B.p, P = [], i, n = 7, end = 1.7 * p;
        for (i = 0; i < n; i++) {
            var a = -Math.PI / 2 + (i - (n - 1) / 2) / ((n - 1) / 2) * 1.6 + (AE.rnd(i, 81) - 0.5) * 0.3, R = (i === 3 ? 30 : 120 + AE.rnd(i, 82) * 130) * u;
            var d = (i === 3 ? 300 : 170 + AE.rnd(i, 83) * 90) * u, t = AE.rnd(i, 84) * 0.12 * p;
            var p1 = [Math.cos(a) * R, Math.sin(a) * R * 0.7 + 40 * u];
            P.push({ d: d, t: t, d1: 0.38 * p, end: end - (AE.rnd(i, 85) * 0.2 * p), f0: 1.15 * p, s0: 0, s1: 10, hl: d > 230 * u || i === 1,
                p0: [p1[0] * 0.15, p1[1] * 0.15 + 60 * u], p1: p1, p2: [p1[0] * 1.15, p1[1] - 150 * u] });
        }
        puffs(B, P);
        return end;
    };

    FX.fx_dust = function (B) {
        var u = B.k, p = B.p, P = [], i, n = 10, end = 1.6 * p, by = 260 * u;
        for (i = 0; i < n; i++) {
            var s = i % 2 ? 1 : -1, rank = Math.floor(i / 2), X = (60 + rank * 85 + AE.rnd(i, 91) * 40) * u, d = (230 - rank * 30 + AE.rnd(i, 92) * 40) * u;
            var t = rank * 0.04 * p, p1 = [s * X, by - d * 0.35 - AE.rnd(i, 93) * 40 * u];
            P.push({ d: d, t: t, d1: 0.5 * p, end: end - rank * 0.05 * p, f0: 0.85 * p, s0: 20, s1: 45, hl: rank < 2,
                p0: [s * 20 * u, by], p1: p1, p2: [p1[0] + s * 50 * u, p1[1] - 50 * u] });
        }
        puffs(B, P);
        return end;
    };

    FX.fx_splash = function (B) {
        var u = B.k, p = B.p, i, by = 210 * u;
        // Damlalar (yerçekimiyle yay çizer)
        for (i = 0; i < 14; i++) {
            var g = grp(B, "Damla " + (i + 1)), an = -Math.PI / 2 + (AE.rnd(i, 101) - 0.5) * 2.1, sp = (1050 + AE.rnd(i, 102) * 450) * u, w = (18 + AE.rnd(i, 103) * 18) * u;
            var o = { t0: AE.rnd(i, 104) * 0.08 * p, p: p, x: (AE.rnd(i, 105) - 0.5) * 120 * u, y: by - 20 * u, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, dr: 0, g: 2800 * u };
            ell(B, g, [w * 0.36, w * 0.5], [-w * 0.18, -w * 0.3]);
            fillC(B, g, 2, 0.4);
            ell(B, g, [w, w * 1.6]);
            fillC(B, g, i % 3 ? 1 : "mix", 0);
            gt(B, g, "ADBE Vector Position").expression = balPos(o);
            gt(B, g, "ADBE Vector Rotation").expression = balT(o.t0, p) + "Math.atan2(" + N(o.vy) + " + " + N(o.g) + " * tau, " + N(o.vx) + ") * 180 / Math.PI - 90";
            gt(B, g, "ADBE Vector Scale").expression = balT(o.t0, p) + "var s = time < " + N(o.t0) + " ? 0 : Math.min(1, tau / 0.06) * linear(tau, 0.3, 1, 100, 55);\n[s, s]";
            gt(B, g, "ADBE Vector Group Opacity").expression = balT(o.t0, p) + "linear(tau, 0.75, 0.95, 100, 0)";
        }
        // Taç
        var cr = [[-210, 0]], k, K = 7;
        for (k = 0; k < K; k++) {
            var x = -180 + 360 * (k + 0.5) / K, hgt = 120 + AE.rnd(k, 106) * 110 * Math.sin(Math.PI * (k + 0.5) / K);
            cr.push([x - 22, -40 - AE.rnd(k, 107) * 10]);
            cr.push([x, -hgt]);
            cr.push([x + 22, -40 - AE.rnd(k, 108) * 10]);
        }
        cr.push([210, 0]); cr.push([120, 34]); cr.push([0, 42]); cr.push([-120, 34]);
        var cp = [];
        for (k = 0; k < cr.length; k++) { cp.push([cr[k][0] * u, cr[k][1] * u]); }
        var ci = grp(B, "Taç İç");
        poly(B, ci, cp, true);
        fillC(B, ci, 2, 0);
        at(B, ci, [0, 40 * u], [0, by + 6 * u]);
        AE.keys(gt(B, ci, "ADBE Vector Scale"), [[0.04 * p, [30, 0]], [0.2 * p, [62, 70]], [0.45 * p, [72, 55]], [0.78 * p, [80, 0]]], "easy");
        var c = grp(B, "Taç");
        poly(B, c, cp, true);
        wiggle(B, c, 6 * u, 2, 2, 1);
        fillC(B, c, 1, 0);
        at(B, c, [0, 40 * u], [0, by + 40 * u]);
        AE.keys(gt(B, c, "ADBE Vector Scale"), [[0, [40, 0]], [0.18 * p, [100, 112]], [0.45 * p, [116, 88]], [0.8 * p, [126, 0]]], "easy");
        keysAll(B, [ci, c], "ADBE Vector Group Opacity", [[0.62 * p, 100], [0.82 * p, 0]], "easy");
        // Zemin halkası
        var r = grp(B, "Halka"), ri = ell(B, r, [0, 0], [0, by + 40 * u]);
        AE.keys(AE.gi(B.S, r, ri).property("ADBE Vector Ellipse Size"), [[0, [0, 0]], [0.65 * p, [620 * u, 120 * u]]], "decel");
        var si = strokeC(B, r, 1, 0, 18 * u);
        AE.keys(AE.gi(B.S, r, si).property("ADBE Vector Stroke Width"), [[0, 18 * u], [0.65 * p, 2 * u]], "decel");
        AE.keys(gt(B, r, "ADBE Vector Group Opacity"), [[0, 100], [0.65 * p, 0]], "easy");
        return 1.3 * p;
    };

    FX.fx_slash = function (B) {
        var u = B.k, p = B.p, i;
        var base = { R: 390 * u, th: 40 * u, a0: 195, a1: 352, h0: 0, h1: 0.13 * p, s0: 0.05 * p, s1: 0.32 * p, n: 34 };
        var g = grp(B, "Kılıç İzi");
        exprPath(B, g, crescentExpr(base), true);
        fillC(B, g, 1, 0);
        var tr = [[0.03, 0.965, 0.75, 55], [0.06, 0.93, 0.55, 28]];
        for (i = 0; i < tr.length; i++) {
            var t = grp(B, "İz " + (i + 1));
            exprPath(B, t, crescentExpr({ R: base.R * tr[i][1], th: base.th * tr[i][2], a0: base.a0, a1: base.a1, h0: base.h0, h1: base.h1, s0: base.s0, s1: base.s1, n: base.n, lag: tr[i][0] * p }), true);
            fillC(B, t, 2, 0, tr[i][3]);
        }
        AE.keys(AE.tf(B.S, "ADBE Rotate Z"), [[0, -32], [0.45 * p, -18]], "decel");
        return 0.6 * p;
    };

    // ------------------------------------------------------------------
    // Parlama (Glow): yoğunluk "Parlaklık"tan, yarıçap "Boyut"tan, renk A/B Renk n'den
    // ------------------------------------------------------------------
    function glow(B, D) {
        var L = B.S, rad = D.gr * B.k * B.size, nm;
        try { nm = AE.glow(L, rad, D.gi); } catch (e) { B.warns.push("FX_GLOW"); return; }
        try { AE.fxp(L, nm, "ADBE Glo2-0003", /radius|yarıçap/i).expression = N(D.gr * B.k) + " * " + KX + ".effect(\"Boyut\")(1) / 100"; } catch (e1) { }
        try { AE.fxp(L, nm, "ADBE Glo2-0004", /intensity|yoğunluk/i).expression = N(D.gi) + " * " + KX + ".effect(\"Parlaklık\")(1) / 100"; } catch (e2) { }
        try { AE.fxp(L, nm, "ADBE Glo2-0007", /glow colou?rs|parlama renk/i).setValue(2); } catch (e3) { }
        try { var A = AE.fxp(L, nm, "ADBE Glo2-0012", /colou?r a|renk a/i); A.setValue(AE.c4(colVal(B, D.gc, 0.5))); A.expression = colExpr(D.gc, 0.5); } catch (e4) { }
        try { var C = AE.fxp(L, nm, "ADBE Glo2-0013", /colou?r b|renk b/i); C.setValue(AE.c4(colVal(B, D.gc, 0))); C.expression = colExpr(D.gc, 0); } catch (e5) { }
    }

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

    return function (comp, P, warns, list) {
        var id = String(P.id || "");
        if (!FX[id]) { throw new Fail("UNKNOWN", P.id); }
        var D = DEF[id], t0 = comp.time, i;
        var p = Number(P.pace), size = Number(P.size);
        p = p > 0 ? clamp(p, 0.3, 3) : 1;
        size = size > 0 ? clamp(size, 0.3, 3) : 1;
        var k = comp.height / 1080;
        var col = [null, AE.rgb(P.color, AE.rgb(D.c1, [1, 1, 1])), AE.rgb(P.color2, AE.rgb(D.c2, [1, 1, 1]))];
        var W = Math.max(16, Math.round(1000 * k * size)), Hh = Math.max(16, Math.round(1000 * k * size * (D.hm || 1)));
        var B = { comp: comp, P: P, k: k, p: p, size: size, col: col, warns: warns, len: 4 * p };
        // Öğe süresi: ateş döngüsü 4 sn * tempo, diğerleri öğe uzunluğu + 0.2 sn (önce tahmin, sonra düzeltilir)
        var est = id === "fx_fire" ? 4 * p : 2.2 * p + 0.2;
        var fr = 30;
        try { fr = comp.frameRate || (1 / comp.frameDuration) || 30; } catch (e0) { }
        var tb = AE.shTarget(comp, t0);

        var pc = app.project.items.addComp(compName("FLUX Efekt · " + NAMES[id]), W, Hh, comp.pixelAspect || 1, est, fr);
        var fol = fluxFolder();
        if (fol) { try { pc.parentFolder = fol; } catch (e1) { } }
        B.pc = pc;

        // Efekt katmanı
        var S = pc.layers.addShape();
        S.name = AE.layerName(pc, NAMES[id]);
        try { S.label = 9; } catch (e2) { }
        B.S = S;
        AE.tf(S, "ADBE Anchor Point").setValue([0, 0]);
        AE.tf(S, "ADBE Position").setValue([W / 2, Hh / 2]);
        AE.tf(S, "ADBE Scale").setValue([100 * size, 100 * size]);

        // Kontrol null'ı
        var K = pc.layers.addNull();
        K.name = "Kontrol";
        try { K.label = 2; } catch (e3) { }
        try { AE.tf(K, "ADBE Position").setValue([W / 2, Hh / 2]); } catch (e4) { }
        AE.colorCtl(K, "Renk 1", col[1]);
        AE.colorCtl(K, "Renk 2", col[2]);
        AE.slider(K, "Parlaklık", 100);
        AE.slider(K, "Boyut", Math.round(100 * size * 100) / 100);
        var ctl = ["Renk 1", "Renk 2", "Parlaklık", "Boyut"];

        AE.tf(S, "ADBE Scale").expression = "var s = " + KX + ".effect(\"Boyut\")(1);\n[s, s]";
        var len = FX[id](B) || 2 * p;
        glow(B, D);
        var dur = id === "fx_fire" ? 4 * p : len + 0.2;
        try { pc.duration = dur; } catch (e5) { }
        try { S.inPoint = 0; S.outPoint = dur; } catch (e6) { }
        try { K.inPoint = 0; K.outPoint = dur; } catch (e7) { }
        try { K.moveToBeginning(); } catch (e8) { }

        // Essential Properties (AE 2019+)
        for (i = 0; i < ctl.length; i++) {
            try { AE.fx(K).property(ctl[i]).property(1).addToMotionGraphicsTemplateAs(pc, ctl[i]); } catch (e9) { }
        }

        // Etkin kompozisyona ekle
        var L = comp.layers.add(pc);
        try { L.startTime = t0; } catch (e10) { }
        L.moveToBeginning();
        try { L.collapseTransformation = true; } catch (e11) { }
        try { AE.tf(L, "ADBE Anchor Point").setValue([W / 2, Hh / 2, 0]); } catch (e12) { }
        AE.pos(L).setValue(tb ? [tb.cx, tb.cy] : [comp.width / 2, comp.height / 2]);
        try { L.label = 9; } catch (e13) { }
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e14) { } }
        try { L.selected = true; } catch (e15) { }
        return 1;
    };
});
