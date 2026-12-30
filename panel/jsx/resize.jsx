/* FLUX v6.6 — Boyut Uyarlayıcı (After Effects): açık kompozisyonun dikey / kare / yatay kopyası. js/prkit.js -> Moraj.mgt('azinfo' / 'azmake'). ES3.
 * Yalnız ölçeklemez, yeniden dizer:
 *  - zemin (kareyi kaplayan video, renk, ayar katmanı): yeni kareyi doldurur (ya da sığar);
 *  - diğerleri: üst üste / yan yana duranlar bir küme sayılır, küme kendi içinde bozulmadan aynı oranlı yere gider, taşarsa küçülür,
 *    kenar payının içinde kalır; üst katmana bağlı olanlar onunla gider;
 *  - 3B katman, kamera, ışık: birlikte ortaya kayar, kamera yakınlığı kadraja göre artar.
 * Anahtar kareler ve yumuşatmalar korunur (yalnız değerleri değişir). Aslına dokunulmaz.
 */
Moraj.ext("resize", function (AE, H) {
    var Fail = H.Fail, isArr = H.isArr, MG = H.hook.MG, RZ = { COVER: 0.92, PAD: 0.06 };
    RZ.comp = function () { if (H.app === "premierepro") { throw new Fail("AE_ONLY"); } var c = AE.findComp(); if (!c) { throw new Fail("NO_COMP"); } return c; };
    RZ.info = function () { var c = RZ.comp(); return { id: String(c.id), nm: String(c.name), w: c.width, h: c.height, auto: 0 }; };
    RZ.tf = function (L, m) { try { return L.property("ADBE Transform Group").property(m); } catch (e) { return null; } };
    RZ.light = function (L) { return AE.isCamLight(L); };
    RZ.is3 = function (L) { try { return RZ.light(L) || L.threeDLayer === true; } catch (e) { return false; } };
    // Katmanın kompozisyondaki kutusu [sol, üst, sağ, alt] (t anında); ölçülemezse null. Saydam ön kompozisyonda içindeki öğeler ölçülür.
    RZ.box = function (L, t, d) {
        var r, P, i, p, b = null, q;
        try { if (L.nullLayer || RZ.light(L) || L.hasVideo === false) { return null; } r = L.sourceRectAtTime(t, false); } catch (e) { return null; }
        if (!r || !(r.width > 0) || !(r.height > 0)) { return null; }
        r = [r.left, r.top, r.left + r.width, r.top + r.height];
        try { if (L.source instanceof CompItem && (d || 0) < 4 && !RZ.solid(L.source, 0)) { q = RZ.inner(L.source, (d || 0) + 1); if (q) { r = q; } } } catch (e1) { }
        P = [[r[0], r[1]], [r[2], r[1]], [r[0], r[3]], [r[2], r[3]]];
        for (i = 0; i < 4; i++) {
            p = P[i]; q = L; while (q) { p = RZ.map(q, p, t); q = q.parent; }
            if (!b) { b = [p[0], p[1], p[0], p[1]]; } else { b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])]; }
        }
        return b;
    };
    RZ.inner = function (c, d) {
        var i, L, b = null;
        for (i = 1; i <= c.numLayers; i++) { L = c.layer(i); try { if (L.enabled && !L.guideLayer && !L.adjustmentLayer && !RZ.is3(L)) { b = RZ.uni(b, RZ.rest(L, c.duration, d)); } } catch (e) { } }
        if (!b) { return null; }
        b = [Math.max(0, b[0]), Math.max(0, b[1]), Math.min(c.width, b[2]), Math.min(c.height, b[3])];
        return b[2] - b[0] > 1 && b[3] - b[1] > 1 ? b : null;
    };
    RZ.map = function (L, p, t) {
        var a = RZ.tf(L, "ADBE Anchor Point"), s = RZ.tf(L, "ADBE Scale"), q = RZ.tf(L, "ADBE Position"), A = a.valueAtTime(t, false), S = s.valueAtTime(t, false), Q = q.valueAtTime(t, false), r = 0, x, y;
        try { r = Number(RZ.tf(L, "ADBE Rotate Z").valueAtTime(t, false)) * Math.PI / 180 || 0; } catch (e) { r = 0; }
        x = (p[0] - A[0]) * S[0] / 100; y = (p[1] - A[1]) * S[1] / 100;
        return [Q[0] + x * Math.cos(r) - y * Math.sin(r), Q[1] + x * Math.sin(r) + y * Math.cos(r)];
    };
    RZ.uni = function (a, b) { return !a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; };
    // Animasyonlu öğe girişte küçük / dışarıda olabilir: birkaç anın içindeki en büyük kutu
    RZ.rest = function (L, D, d) {
        var a = Math.max(0, L.inPoint), b = Math.min(D, L.outPoint), i, best = null, x, ar = -1, T = [0.5, 0.3, 0.7];
        if (!(b > a)) { a = 0; b = D; }
        for (i = 0; i < 3; i++) { x = RZ.box(L, a + (b - a) * T[i], d); if (x && (x[2] - x[0]) * (x[3] - x[1]) > ar * 1.02) { best = x; ar = (x[2] - x[0]) * (x[3] - x[1]); } }
        return best;
    };
    // Kareyi kaplayan ön kompozisyon gerçekten dolu mu (içinde kareyi kaplayan video / renk var mı); yoksa saydam yazı kompudur
    RZ.solid = function (it, d) {
        var i, L, s;
        try { if (!(it instanceof CompItem)) { return !/\.(png|psd|ai|svg|eps|mov)$/i.test(it.file ? it.file.name : "") || /\.mov$/i.test(it.file ? it.file.name : "") && it.hasAlpha !== true; } } catch (e) { return true; }
        if (d > 3) { return false; }
        for (i = 1; i <= it.numLayers; i++) {
            L = it.layer(i); try { s = L.source; if (L.enabled && !L.nullLayer && !L.adjustmentLayer && s && s.width >= it.width * RZ.COVER && s.height >= it.height * RZ.COVER && RZ.solid(s, d + 1)) { return true; } } catch (e1) { }
        }
        return false;
    };
    RZ.each = function (p, f, tan) {
        var i, n = p.numKeys, a, b;
        if (!n) { p.setValue(f(p.value)); return; }
        for (i = 1; i <= n; i++) {
            a = null; if (tan !== undefined) { try { a = p.keyInSpatialTangent(i); b = p.keyOutSpatialTangent(i); } catch (e) { a = null; } }
            p.setValueAtKey(i, f(p.keyValue(i)));
            if (a) { try { p.setSpatialTangentsAtKey(i, RZ.sc(a, tan), RZ.sc(b, tan)); } catch (e1) { } }
        }
    };
    RZ.sc = function (v, k) { var o = [], i; for (i = 0; i < v.length; i++) { o.push(v[i] * k); } return o; };
    // Konumu (c -> d çevresinde k ile) ve ölçeği uygula
    RZ.move = function (L, c, d, k, noScale) {
        var p = RZ.tf(L, "ADBE Position"), s = RZ.tf(L, "ADBE Scale"), sep = false, x, y;
        var F = function (v) { var o = [d[0] + (v[0] - c[0]) * k, d[1] + (v[1] - c[1]) * k]; if (v.length > 2) { o.push(v[2] * (noScale ? 1 : k)); } return o; };
        try { sep = p.dimensionsSeparated; } catch (e) { sep = false; }
        if (sep) {
            x = RZ.tf(L, "ADBE Position_0"); y = RZ.tf(L, "ADBE Position_1");
            RZ.each(x, function (v) { return d[0] + (v - c[0]) * k; }); RZ.each(y, function (v) { return d[1] + (v - c[1]) * k; });
        } else { RZ.each(p, F, k); }
        if (!noScale && s && k !== 1) { RZ.each(s, function (v) { return RZ.sc(v, k); }); }
    };
    RZ.expr = function (L) { var N = ["ADBE Position", "ADBE Scale"], i, p; for (i = 0; i < 2; i++) { p = RZ.tf(L, N[i]); try { if (p && p.expressionEnabled && p.expression) { return true; } } catch (e) { } } return false; };
    RZ.make = function (A) {
        var src = RZ.comp(), c, W = src.width, Hh = src.height, w = Number(A.w), h = Number(A.h), i, j, L, R, G = [], b, miss = 0, n = 0, bg = 0, D = src.duration, kc = A.how === "fit" ? Math.min(w / W, h / Hh) : Math.max(w / W, h / Hh), m, k, cx, cy, nx, ny, bw, bh, lk = [], ch, any;
        app.beginUndoGroup("FLUX Boyut Uyarlayıcı");
        try {
            c = src.duplicate(); c.name = String(A.name);
            for (i = 1; i <= c.numLayers; i++) { L = c.layer(i); try { lk[i] = L.locked; if (L.locked) { L.locked = false; } } catch (e) { lk[i] = false; } }
            // kök katmanlar + altlarındakilerin ortak kutusu (boyut değişmeden önce ölçülür)
            for (i = 1; i <= c.numLayers; i++) { L = c.layer(i); if (!L.parent) { G.push({ L: L, b: RZ.is3(L) ? null : RZ.rest(L, D), d3: RZ.is3(L), i: i }); } }
            for (i = 1; i <= c.numLayers; i++) {
                L = c.layer(i); if (!L.parent) { continue; } R = L; while (R.parent) { R = R.parent; }
                for (j = 0; j < G.length; j++) { if (G[j].i === R.index && !G[j].d3) { G[j].b = RZ.uni(G[j].b, RZ.rest(L, D)); } }
            }
            c.width = w; c.height = h;
            for (j = 0; j < G.length; j++) {
                R = G[j]; b = R.b; R.g = j; R.bg = false; R.full = false; if (R.d3 || !b) { continue; }
                if (b[2] - b[0] >= W * RZ.COVER && b[3] - b[1] >= Hh * RZ.COVER) {
                    any = true; try { if (R.L.adjustmentLayer !== true && R.L.source) { any = RZ.solid(R.L.source, 0); } } catch (e2) { any = true; }
                    if (any) { R.bg = true; } else { R.full = true; }
                }
            }
            // birbirine değen küçük öğeler tek küme
            for (ch = true; ch;) {
                ch = false;
                for (i = 0; i < G.length; i++) { for (j = i + 1; j < G.length; j++) {
                    if (G[i].g === G[j].g || !G[i].b || !G[j].b || G[i].bg || G[j].bg || G[i].full || G[j].full) { continue; }
                    if (!(G[i].L.inPoint < G[j].L.outPoint && G[j].L.inPoint < G[i].L.outPoint)) { continue; }
                    m = Math.min(W, Hh) * 0.02; if (G[i].b[0] - m < G[j].b[2] && G[j].b[0] - m < G[i].b[2] && G[i].b[1] - m < G[j].b[3] && G[j].b[1] - m < G[i].b[3]) { k = Math.max(G[i].g, G[j].g); bw = Math.min(G[i].g, G[j].g); for (cx = 0; cx < G.length; cx++) { if (G[cx].g === k) { G[cx].g = bw; } } ch = true; }
                } }
            }
            for (j = 0; j < G.length; j++) {
                R = G[j]; L = R.L;
                try {
                    if (R.d3) {
                        RZ.move(L, [0, 0], [(w - W) / 2, (h - Hh) / 2], 1, true);
                        if (L instanceof CameraLayer) { RZ.each(L.property("ADBE Camera Options Group").property("ADBE Camera Zoom"), function (v) { return v * kc; }); }
                        try { m = L.property("ADBE Transform Group").property("ADBE Anchor Point"); if (RZ.light(L) && m && isArr(m.value)) { RZ.each(m, function (v) { return [v[0] + (w - W) / 2, v[1] + (h - Hh) / 2, v[2]]; }); } } catch (e3) { }
                        n++; continue;
                    }
                    if (RZ.expr(L)) { miss++; }
                    if (!R.b) { RZ.move(L, [W / 2, Hh / 2], [w / 2, h / 2], 1, true); n++; continue; }
                    if (R.bg) { RZ.move(L, [W / 2, Hh / 2], [w / 2, h / 2], kc); bg++; n++; continue; }
                    if (R.full) { RZ.move(L, [W / 2, Hh / 2], [w / 2, h / 2], Math.min(w / W, h / Hh)); n++; continue; }
                    b = null; for (i = 0; i < G.length; i++) { if (G[i].g === R.g && G[i].b) { b = RZ.uni(b, G[i].b); } }
                    bw = b[2] - b[0]; bh = b[3] - b[1]; m = Math.min(w, h) * RZ.PAD; cx = (b[0] + b[2]) / 2; cy = (b[1] + b[3]) / 2;
                    // çözünürlük oranı (kısa kenar) kadar; taşıyorsa sığacak kadar
                    k = Math.min(Math.min(w, h) / Math.min(W, Hh), (w - 2 * m) / bw, (h - 2 * m) / bh);
                    nx = cx / W * w; ny = cy / Hh * h; bw = bw * k / 2; bh = bh * k / 2;
                    // kare dışında bekleyen öğe dışarıda kalsın
                    if (b[2] > 0 && b[0] < W && b[3] > 0 && b[1] < Hh) { nx = Math.max(m + bw, Math.min(w - m - bw, nx)); ny = Math.max(m + bh, Math.min(h - m - bh, ny)); }
                    RZ.move(L, [cx, cy], [nx, ny], k); n++;
                } catch (eL) { miss++; }
            }
            for (i = 1; i <= c.numLayers; i++) { if (lk[i]) { try { c.layer(i).locked = true; } catch (e4) { } } }
            if (A.open) { try { c.openInViewer(); } catch (e5) { } }
        } catch (eA) { if (c) { try { c.remove(); } catch (eR) { } } throw eA; } finally { app.endUndoGroup(); }
        return { nm: String(c.name), id: String(c.id), n: n, miss: miss, bg: bg };
    };
    RZ.open = function (A) { var i, it; for (i = 1; i <= app.project.numItems; i++) { it = app.project.item(i); if (it instanceof CompItem && String(it.id) === String(A.id)) { it.openInViewer(); return 1; } } return 0; };
    var OPS = { azinfo: "info", azmake: "make", azopen: "open" }, prev = H.hook.mgt;
    H.hook.mgt = function (op, A) { if (!OPS[op]) { return prev(op, A); } return MG.wrap(function () { return "OK|" + MG.str(RZ[OPS[op]](A || {})); }); };
    return function () { throw new Fail("UNKNOWN", "resize"); };
});
