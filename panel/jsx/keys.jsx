/* FLUX — Keyframe Animasyonları (yalnız After Effects)
 * Panel: Moraj.run({ cat: "keys", op: "...", ... })   (arayüz ve ön ayar tanımları: js/keys.js)
 *
 *   op "anim"  : seçili katman(lar)a hazır giriş / çıkış / vurgu animasyonu. Keyframe'leri FLUX kendisi oluşturur.
 *                P.mode "in" | "out" | "both" | "em", P.dur (sn), P.amt (mesafe % ya da şiddet %), P.unit "dist" | "pow",
 *                P.tin / P.tout / P.tem: izler [{ p: "op|pos|sc|rot|blur|wipe", ax: "x|y", k: [[t 0-1, v]...], b: [[x1,y1,x2,y2]...] }]
 *                (b: her parça için hız eğrisi; panel kullanıcının eğrisini ve çıkış aynalamasını önceden çözer).
 *                P.pre: önce precompose (her katman ayrı), P.group: hepsi tek precomp, P.stag: kademe (kare), P.anchor "c|t|b".
 *                Tekrar uygulama: katman yorumundaki FLUXANIM kaydına göre önceki FLUX keyframe'leri (aynı bölüm aralığında)
 *                silinir; kullanıcının diğer keyframe'lerine dokunulmaz.
 *   op "ease"  : seçili keyframe'lere hız eğrisi (P.bez) ya da P.interp "linear" | "hold".
 *   op "reverse", "spread" (eşit dağıt), "stagger" (katmanları P.frames kare kademelendir).
 */
Moraj.ext("keys", function (AE, H) {
    var Fail = H.Fail, clamp = H.clamp;
    var PVT = (typeof PropertyValueType !== "undefined") ? PropertyValueType : {};
    var KIT = (typeof KeyframeInterpolationType !== "undefined") ? KeyframeInterpolationType : { LINEAR: 6612, BEZIER: 6613, HOLD: 6614 };
    var REC = "FLUXANIM";
    var PRE = "FLUX Anim · ";
    var FXN = { blur: "FLUX Anim Blur", wipe: "FLUX Anim Wipe" };
    var FXM = { blur: ["ADBE Gaussian Blur 2", "ADBE Fast Box Blur", "ADBE Box Blur2"], wipe: ["ADBE Linear Wipe"] };

    function num(v, d) { var n = Number(v); return (v === null || v === undefined || v === "" || isNaN(n)) ? d : n; }
    function isArrLike(v) { return v && typeof v === "object" && typeof v.length === "number"; }
    function copy(v) { if (!isArrLike(v)) { return v; } var r = []; for (var i = 0; i < v.length; i++) { r.push(v[i]); } return r; }

    // ---------------- Özellik yardımcıları ----------------
    function tg(L, mn) { try { return L.property("ADBE Transform Group").property(mn); } catch (e) { return null; } }
    function isSpatial(p) { try { return p.propertyValueType === PVT.TwoD_SPATIAL || p.propertyValueType === PVT.ThreeD_SPATIAL; } catch (e) { return false; } }
    function dimOf(p) {
        var v;
        try { v = p.value; } catch (e) { return 0; }
        if (typeof v === "number") { return 1; }
        if (isArrLike(v)) { return v.length; }
        return 0;
    }
    function sepd(p) { try { return !!p.dimensionsSeparated; } catch (e) { return false; } }
    function posProp(L, ax) {
        var p = tg(L, "ADBE Position");
        if (!p) { return null; }
        if (sepd(p)) { try { return p.getSeparationFollower(ax === "y" ? 1 : 0); } catch (e) { return p; } }
        return p;
    }
    function posAll(L) {
        var p = tg(L, "ADBE Position"), out = [], i;
        if (!p) { return out; }
        if (!sepd(p)) { out.push(p); return out; }
        for (i = 0; i < 3; i++) { try { var f = p.getSeparationFollower(i); if (f) { out.push(f); } } catch (e) { } }
        return out;
    }
    function fxParade(L) { try { return L.property("ADBE Effect Parade"); } catch (e) { return null; } }
    function fxByName(L, nm) {
        var E = fxParade(L), j;
        if (!E) { return null; }
        for (j = 1; j <= E.numProperties; j++) { try { if (E.property(j).name === nm) { return E.property(j); } } catch (e) { } }
        return null;
    }
    function fxEnsure(L, kind) {
        var fx = fxByName(L, FXN[kind]);
        if (fx) { return fx; }
        var E = fxParade(L), i;
        if (!E) { throw new Fail("EX_NOFX"); }
        for (i = 0; i < FXM[kind].length; i++) {
            try { fx = E.addProperty(FXM[kind][i]); } catch (e) { fx = null; }
            if (fx) { break; }
        }
        if (!fx) { throw new Fail("EX_NOFX"); }
        try { fx.name = FXN[kind]; } catch (eN) { }
        fx = fxByName(L, FXN[kind]) || fx;
        if (kind === "blur") { try { fx.property(3).setValue(1); } catch (eR) { } } // Kenar piksellerini tekrarla (Gaussian)
        if (kind === "wipe") { try { fx.property(2).setValue(270); fx.property(3).setValue(0); } catch (eW) { } } // soldan sağa açılır
        return fx;
    }
    function fxParam(L, kind) { var fx = fxByName(L, FXN[kind]); if (!fx) { return null; } try { return fx.property(1); } catch (e) { return null; } }
    // FLUX'un animasyon verdiği tüm özellikler (temizlik için)
    function animProps(L) {
        var out = posAll(L), extra = [tg(L, "ADBE Scale"), tg(L, "ADBE Rotate Z"), tg(L, "ADBE Opacity"), fxParam(L, "blur"), fxParam(L, "wipe")], i;
        for (i = 0; i < extra.length; i++) { if (extra[i]) { out.push(extra[i]); } }
        return out;
    }
    function propFor(L, tr) {
        if (tr.p === "pos") { return posProp(L, tr.ax); }
        if (tr.p === "sc") { return tg(L, "ADBE Scale"); }
        if (tr.p === "rot") { return tg(L, "ADBE Rotate Z"); }
        if (tr.p === "op") { return tg(L, "ADBE Opacity"); }
        if (tr.p === "blur" || tr.p === "wipe") { fxEnsure(L, tr.p); return fxParam(L, tr.p); }
        return null;
    }
    function vat(p, t) { try { return p.valueAtTime(t, true); } catch (e) { try { return p.valueAtTime(t, false); } catch (e2) { return p.value; } } }

    // ---------------- FLUXANIM kaydı (katman yorumu) ----------------
    // "FLUXANIM in:a:b:r;out:a:b:r;em:a:b:r"  (a-b: aralık, r: dinlenme değerinin okunduğu an)
    function getComment(L) { try { return String(L.comment || ""); } catch (e) { return ""; } }
    function recOk(L) { var c = getComment(L); return c === "" || c.indexOf(REC) === 0; }
    function readRec(L) {
        var c = getComment(L), out = [], i;
        if (c.indexOf(REC) !== 0) { return out; }
        var parts = c.substr(REC.length).replace(/^\s+/, "").split(";");
        for (i = 0; i < parts.length; i++) {
            var q = parts[i].split(":");
            if (q.length < 4) { continue; }
            var w = { s: q[0], a: Number(q[1]), b: Number(q[2]), r: Number(q[3]) };
            if (!isNaN(w.a) && !isNaN(w.b) && !isNaN(w.r)) { out.push(w); }
        }
        return out;
    }
    function writeRec(L, ws) {
        if (!recOk(L)) { return false; }
        var s = [], i;
        for (i = 0; i < ws.length; i++) { s.push(ws[i].s + ":" + ws[i].a.toFixed(4) + ":" + ws[i].b.toFixed(4) + ":" + ws[i].r.toFixed(4)); }
        try { L.comment = s.length ? REC + " " + s.join(";") : ""; } catch (e) { return false; }
        return true;
    }
    function inWin(t, w, eps) { return t >= w.a - eps && t <= w.b + eps; }
    // Eski FLUX keyframe'lerini sil. Tüm keyframe'leri silinen özellik dinlenme değerinde kalır; boşalan FLUX efekti kaldırılır.
    function clearWins(L, wins, eps) {
        if (!wins.length) { return 0; }
        var P = animProps(L), n = 0, i, k, w;
        for (i = 0; i < P.length; i++) {
            var p = P[i], nk = 0;
            try { nk = p.numKeys || 0; } catch (e) { nk = 0; }
            if (!nk) { continue; }
            var all = true, first = null;
            for (k = 1; k <= nk; k++) {
                var t = p.keyTime(k), hit = null;
                for (w = 0; w < wins.length; w++) { if (inWin(t, wins[w], eps)) { hit = wins[w]; break; } }
                if (!hit) { all = false; } else if (!first) { first = hit; }
            }
            if (!first) { continue; }
            var rest = all ? vat(p, first.r) : null;
            for (k = nk; k >= 1; k--) {
                var tk = p.keyTime(k);
                for (w = 0; w < wins.length; w++) { if (inWin(tk, wins[w], eps)) { try { p.removeKey(k); n++; } catch (eR) { } break; } }
            }
            if (all && rest !== null) { try { if (!p.numKeys) { p.setValue(rest); } } catch (eS) { } }
        }
        var kinds = ["blur", "wipe"];
        for (i = 0; i < kinds.length; i++) {
            var fp = fxParam(L, kinds[i]);
            if (fp) { var fk = 0; try { fk = fp.numKeys; } catch (eK) { fk = 0; } if (!fk) { try { fxByName(L, FXN[kinds[i]]).remove(); } catch (eX) { } } }
        }
        return n;
    }

    // ---------------- İçerik sınırları / bağlantı noktası ----------------
    function isCamLight(L) {
        try { if (typeof CameraLayer !== "undefined" && L instanceof CameraLayer) { return true; } } catch (e) { }
        try { if (typeof LightLayer !== "undefined" && L instanceof LightLayer) { return true; } } catch (e2) { }
        return false;
    }
    function hasVid(L) { try { return L.hasVideo !== false; } catch (e) { return true; } }
    function isFluxPre(L) {
        try { return !!(L.source && L.source instanceof CompItem && String(L.source.name).indexOf(PRE) === 0); } catch (e) { return false; }
    }
    // Katmanın kompozisyondaki kutusu (ebeveyn ve 3B yok sayılır)
    function layerBox(X, t) {
        var r;
        try { r = X.sourceRectAtTime(t, false); } catch (e) { return null; }
        if (!r || !(r.width > 0) || !(r.height > 0)) { return null; }
        var a = [0, 0], p = [0, 0], s = [100, 100], rot = 0;
        try { a = vat(tg(X, "ADBE Anchor Point"), t); } catch (e1) { }
        try {
            var pp = tg(X, "ADBE Position");
            if (sepd(pp)) { p = [vat(pp.getSeparationFollower(0), t), vat(pp.getSeparationFollower(1), t)]; } else { p = vat(pp, t); }
        } catch (e2) { }
        try { s = vat(tg(X, "ADBE Scale"), t); } catch (e3) { }
        try { rot = vat(tg(X, "ADBE Rotate Z"), t) || 0; } catch (e4) { }
        if (!isArrLike(a)) { a = [0, 0]; }
        if (!isArrLike(p)) { p = [0, 0]; }
        if (!isArrLike(s)) { s = [100, 100]; }
        var c = Math.cos(rot * Math.PI / 180), sn = Math.sin(rot * Math.PI / 180);
        var xs = [r.left, r.left + r.width], ys = [r.top, r.top + r.height], B = [1e9, 1e9, -1e9, -1e9], i, j;
        for (i = 0; i < 2; i++) {
            for (j = 0; j < 2; j++) {
                var dx = (xs[i] - a[0]) * s[0] / 100, dy = (ys[j] - a[1]) * s[1] / 100;
                var X2 = p[0] + dx * c - dy * sn, Y2 = p[1] + dx * sn + dy * c;
                if (X2 < B[0]) { B[0] = X2; } if (Y2 < B[1]) { B[1] = Y2; } if (X2 > B[2]) { B[2] = X2; } if (Y2 > B[3]) { B[3] = Y2; }
            }
        }
        return B;
    }
    function compBox(C, t) {
        var B = [1e9, 1e9, -1e9, -1e9], any = false, i;
        for (i = 1; i <= C.numLayers; i++) {
            var X = C.layer(i);
            try { if (X.enabled === false || X.guideLayer || isCamLight(X) || !hasVid(X)) { continue; } } catch (e) { continue; }
            var b = layerBox(X, t);
            if (!b) { continue; }
            any = true;
            if (b[0] < B[0]) { B[0] = b[0]; } if (b[1] < B[1]) { B[1] = b[1]; } if (b[2] > B[2]) { B[2] = b[2]; } if (b[3] > B[3]) { B[3] = b[3]; }
        }
        if (!any) { return [0, 0, C.width, C.height]; }
        return B;
    }
    // Katman uzayındaki içerik kutusu + genişlik (Doğrusal Silme eşlemesi için)
    function ownBox(L, t) {
        if (isFluxPre(L)) { return { B: compBox(L.source, t - L.startTime), W: L.source.width }; }
        var r = null, W = 0;
        try { r = L.sourceRectAtTime(t, false); W = L.width; } catch (e) { r = null; }
        if (!r || !(W > 0) || r.left < -0.5 || r.left + r.width > W + 0.5) { return { B: [0, 0, W || 1, 1], W: W || 1 }; }
        return { B: [r.left, r.top, r.left + r.width, r.top + r.height], W: W };
    }
    function shiftProp(p, d) {
        var nk = 0, k;
        try { nk = p.numKeys || 0; } catch (e) { nk = 0; }
        var add = function (v) { if (typeof v === "number") { return v + d[0]; } var r = copy(v); r[0] += d[0]; r[1] += d[1]; return r; };
        if (!nk) { p.setValue(add(p.value)); return; }
        for (k = 1; k <= nk; k++) { p.setValueAtKey(k, add(p.keyValue(k))); }
    }
    // Bağlantı noktasını taşı, konumu dengele (görüntü yerinde kalır)
    function moveAnchor(L, na) {
        var A = tg(L, "ADBE Anchor Point");
        if (!A) { return; }
        try { if (A.numKeys > 0) { return; } } catch (e) { return; }
        var oa = A.value, dx = na[0] - oa[0], dy = na[1] - oa[1];
        if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) { return; }
        var s = [100, 100], r = 0, t = 0;
        try { t = L.inPoint; } catch (eT) { }
        try { s = vat(tg(L, "ADBE Scale"), t); } catch (e1) { }
        try { r = vat(tg(L, "ADBE Rotate Z"), t) || 0; } catch (e2) { }
        var sx = dx * s[0] / 100, sy = dy * s[1] / 100, c = Math.cos(r * Math.PI / 180), sn = Math.sin(r * Math.PI / 180);
        var d = [sx * c - sy * sn, sx * sn + sy * c];
        var pp = tg(L, "ADBE Position");
        try {
            if (sepd(pp)) { shiftProp(pp.getSeparationFollower(0), [d[0], 0]); shiftProp(pp.getSeparationFollower(1), [d[1], 0]); }
            else { shiftProp(pp, d); }
            var nv = copy(oa); nv[0] = na[0]; nv[1] = na[1];
            A.setValue(nv);
        } catch (e3) { }
    }

    // ---------------- Precompose ----------------
    function precompOne(comp, L, warns) {
        var idx = L.index, inP = L.inPoint, outP = L.outPoint, nm = PRE + L.name, mb = false;
        try { mb = !!L.motionBlur; } catch (e0) { }
        var C = comp.layers.precompose([idx], nm, true);
        var f = AE.fluxFolder ? AE.fluxFolder() : null;
        if (f) { try { C.parentFolder = f; } catch (eF) { } }
        var PL = comp.layer(idx);
        try { PL.inPoint = inP; PL.outPoint = outP; } catch (eI) { }
        if (mb) { try { PL.motionBlur = true; } catch (eM) { } }
        return PL;
    }
    function precompGroup(comp, list) {
        var idx = [], top = 1e9, inP = 1e9, outP = -1e9, i;
        for (i = 0; i < list.length; i++) {
            idx.push(list[i].index);
            if (list[i].index < top) { top = list[i].index; }
            if (list[i].inPoint < inP) { inP = list[i].inPoint; }
            if (list[i].outPoint > outP) { outP = list[i].outPoint; }
        }
        idx.sort(function (a, b) { return a - b; });
        var nm = PRE + list[0].name + (list.length > 1 ? " +" + (list.length - 1) : "");
        var C = comp.layers.precompose(idx, nm, true);
        var f = AE.fluxFolder ? AE.fluxFolder() : null;
        if (f) { try { C.parentFolder = f; } catch (eF) { } }
        var PL = comp.layer(top);
        try { PL.inPoint = inP; PL.outPoint = outP; } catch (eI) { }
        return PL;
    }

    // ---------------- Hız eğrisi -> temporal ease ----------------
    function easeLen(p) { return (isSpatial(p) || dimOf(p) <= 1) ? 1 : dimOf(p); }
    function mkEase(sp, inf) { return new KeyframeEase(sp, clamp(inf, 0.1, 100)); }
    function speedsOf(p, a, b, dt) {
        var out = [], i;
        if (dt <= 0) { dt = 1e-3; }
        if (typeof a === "number") { return [(b - a) / dt]; }
        if (isSpatial(p)) { var s = 0; for (i = 0; i < a.length; i++) { s += (b[i] - a[i]) * (b[i] - a[i]); } return [Math.sqrt(s) / dt]; }
        for (i = 0; i < a.length; i++) { out.push((b[i] - a[i]) / dt); }
        return out;
    }
    function bezRatio(dy, dx) { if (Math.abs(dy) < 1e-9) { return 0; } return clamp(dy / Math.max(dx, 1e-3), -20, 20); }
    function easeArr(p, speeds, ratio, inf, warns) {
        var out = [], sp = isSpatial(p), i;
        for (i = 0; i < easeLen(p); i++) {
            var s = (speeds[i] !== undefined ? speeds[i] : speeds[0]) * ratio;
            if (sp && s < 0) { s = 0; warns.push("KEY_SPATIAL"); }
            out.push(mkEase(s, inf));
        }
        return out;
    }
    function bzOf(b) {
        if (!isArrLike(b) || b.length < 4) { return [0.33, 0, 0.67, 1]; }
        return [clamp(num(b[0], 0.33), 0, 1), clamp(num(b[1], 0), -2, 3), clamp(num(b[2], 0.67), 0, 1), clamp(num(b[3], 1), -2, 3)];
    }
    function zeroTan(p, k) {
        if (!isSpatial(p)) { return; }
        var z = []; for (var i = 0; i < dimOf(p); i++) { z.push(0); }
        try { p.setSpatialContinuousAtKey(k, false); p.setSpatialAutoBezierAtKey(k, false); } catch (e1) { }
        try { p.setSpatialTangentsAtKey(k, z, z); } catch (e2) { }
    }

    // ---------------- İz -> keyframe ----------------
    function mapVal(tr, rest, v, X) {
        var r, i;
        if (tr.p === "op") { return rest * clamp(v, 0, 1); }
        if (tr.p === "rot") { return rest + v * X.A; }
        if (tr.p === "blur") { return Math.max(0, v * X.A * X.k); }
        if (tr.p === "wipe") { return clamp(X.cH + (X.cV - X.cH) * clamp(v, 0, 1), 0, 100); }
        if (tr.p === "sc") {
            var f = Math.max(0, 1 + (v - 1) * X.A);
            if (typeof rest === "number") { return rest * f; }
            r = []; for (i = 0; i < rest.length; i++) { r.push(rest[i] * f); } return r;
        }
        if (tr.p === "pos") {
            var off = X.unit === "dist" ? v * (tr.ax === "y" ? X.Dy : X.Dx) : v * X.A * X.k;
            if (typeof rest === "number") { return rest + off; }
            r = copy(rest); r[tr.ax === "y" ? 1 : 0] += off; return r;
        }
        return rest;
    }
    // Bir bölümü (giriş / çıkış / vurgu) uygular; oluşan keyframe aralığını döndürür
    function section(L, tracks, t0, dur, kind, X, warns) {
        var lo = 1e9, hi = -1e9, ti, j;
        var fd = X.fd;
        var restT = kind === "in" ? t0 + dur : t0;
        for (ti = 0; ti < tracks.length; ti++) {
            var tr = tracks[ti];
            if (!tr || !isArrLike(tr.k) || tr.k.length < 2) { continue; }
            var p = propFor(L, tr);
            if (!p) { continue; }
            var canKey = true;
            try { canKey = p.canVaryOverTime !== false; } catch (eC) { }
            if (!canKey) { continue; }
            var rest = vat(p, restT);
            if (tr.p === "pos" && dimOf(p) < 1) { continue; }
            // zamanlar: kareye otur, çakışırsa bir kare kaydır
            var T = [], V = [], last = -1e9;
            for (j = 0; j < tr.k.length; j++) {
                var tt = Math.round((t0 + clamp(num(tr.k[j][0], 0), 0, 1) * dur) / fd) * fd;
                if (tt <= last + fd * 0.5) { tt = last + fd; }
                T.push(tt); V.push(mapVal(tr, rest, num(tr.k[j][1], 0), X)); last = tt;
            }
            for (j = 0; j < T.length; j++) { p.setValueAtTime(T[j], V[j]); }
            var n = T.length;
            for (j = 0; j < n; j++) {
                var k = p.nearestKeyIndex(T[j]);
                try {
                    var inE = p.keyInTemporalEase(k), outE = p.keyOutTemporalEase(k), inT = KIT.BEZIER, outT = KIT.BEZIER;
                    try { inT = p.keyInInterpolationType(k); outT = p.keyOutInterpolationType(k); } catch (eI) { }
                    if (j > 0) {
                        var b1 = bzOf(tr.b && tr.b[j - 1]);
                        inE = easeArr(p, speedsOf(p, V[j - 1], V[j], T[j] - T[j - 1]), bezRatio(1 - b1[3], 1 - b1[2]), (1 - b1[2]) * 100, warns);
                        inT = KIT.BEZIER;
                    }
                    if (j < n - 1) {
                        var b2 = bzOf(tr.b && tr.b[j]);
                        outE = easeArr(p, speedsOf(p, V[j], V[j + 1], T[j + 1] - T[j]), bezRatio(b2[1], b2[0]), b2[0] * 100, warns);
                        outT = KIT.BEZIER;
                    }
                    p.setInterpolationTypeAtKey(k, inT, outT);
                    try { p.setTemporalContinuousAtKey(k, false); p.setTemporalAutoBezierAtKey(k, false); } catch (eA) { }
                    p.setTemporalEaseAtKey(k, inE, outE);
                } catch (eE) { warns.push("KEY_SKIP"); }
                zeroTan(p, k);
            }
            if (T[0] < lo) { lo = T[0]; }
            if (T[n - 1] > hi) { hi = T[n - 1]; }
            // Perde: içerik tümüyle göründükten sonra silme %0'a (sabit) iner; görüntü aynı kalır, içerik sonradan taşınsa da kesilmez
            if (tr.p === "wipe" && X.cV > 0.01 && kind !== "em") {
                var tx = kind === "in" ? T[n - 1] + fd : T[0] - fd;
                try {
                    p.setValueAtTime(tx, 0);
                    var kh = kind === "in" ? p.nearestKeyIndex(T[n - 1]) : p.nearestKeyIndex(tx);
                    p.setInterpolationTypeAtKey(kh, p.keyInInterpolationType(kh), KIT.HOLD);
                    if (tx < lo) { lo = tx; }
                    if (tx > hi) { hi = tx; }
                } catch (eH) { }
            }
        }
        if (hi < lo) { return null; }
        return { s: kind, a: lo, b: hi, r: kind === "in" ? hi : lo };
    }
    function moves(P) {
        var all = [].concat(P.tin || [], P.tout || [], P.tem || []), i;
        for (i = 0; i < all.length; i++) { if (all[i] && (all[i].p === "pos" || all[i].p === "rot" || all[i].p === "sc")) { return true; } }
        return false;
    }
    function needsWipe(P) {
        var all = [].concat(P.tin || [], P.tout || [], P.tem || []), i;
        for (i = 0; i < all.length; i++) { if (all[i] && all[i].p === "wipe") { return true; } }
        return false;
    }

    // ---------------- Hazır animasyon ----------------
    function anim(comp, list, P, warns) {
        if (!list.length) { throw new Fail("ANIM_NOSEL"); }
        var fd = comp.frameDuration || (1 / 30), mode = String(P.mode || "in"), i;
        var hasIn = mode === "in" || mode === "both", hasOut = mode === "out" || mode === "both", hasEm = mode === "em";
        var L0 = [];
        for (i = 0; i < list.length; i++) {
            var L = list[i];
            if (L.locked) { warns.push("KEY_LOCKED"); continue; }
            if (isCamLight(L) || !hasVid(L)) { warns.push("ANIM_SKIP"); continue; }
            L0.push(L);
        }
        if (!L0.length) { throw new Fail("ANIM_NONE"); }
        L0.sort(function (a, b) { return a.index - b.index; });
        // Precompose: her katman ayrı (varsayılan) ya da hepsi tek precomp
        var T = [], made = {};
        if (P.pre && P.group && L0.length > 1) {
            T.push(precompGroup(comp, L0)); made[T[0].index] = true; warns.push("ANIM_PRECOMP");
        } else {
            for (i = 0; i < L0.length; i++) {
                if (P.pre && !isFluxPre(L0[i])) {
                    var idx = L0[i].index;
                    try { T.push(precompOne(comp, L0[i], warns)); made[idx] = true; warns.push("ANIM_PRECOMP"); }
                    catch (eP) { warns.push("ANIM_PRE_FAIL"); T.push(L0[i]); }
                } else { T.push(L0[i]); }
            }
        }
        var n = 0, N = T.length, st = Math.max(0, num(P.stag, 0)) * fd;
        var X = { fd: fd, unit: P.unit === "dist" ? "dist" : "pow", k: comp.height / 1080, A: 1, Dx: 0, Dy: 0, cH: 100, cV: 0 };
        var amt = num(P.amt, 100);
        if (X.unit === "dist") { X.Dx = clamp(amt, 0, 300) / 100 * comp.width; X.Dy = clamp(amt, 0, 300) / 100 * comp.height; }
        else { X.A = clamp(amt, 0, 400) / 100; }
        for (i = 0; i < N; i++) {
            var Lx = T[i], inP = Lx.inPoint, oe = Lx.outPoint - fd, len = oe - inP;
            var dur = clamp(num(P.dur, 0.6), fd * 2, 20);
            if (len < fd * 2) { warns.push("ANIM_SHORT"); continue; }
            var need = mode === "both" ? dur * 2 + fd : dur;
            if (need > len) { dur = Math.max(fd * 2, mode === "both" ? (len - fd) / 2 : len); warns.push("ANIM_SHORT"); }
            // kademeli başlangıç
            var offIn = st * i, offOut = st * (N - 1 - i), offEm = st * i;
            var room = mode === "both" ? len - dur * 2 - fd : len - dur;
            if (offIn > room || offOut > room) { offIn = Math.min(offIn, Math.max(0, room)); offOut = Math.min(offOut, Math.max(0, room)); warns.push("ANIM_STAG"); }
            // önceki FLUX keyframe'leri: aynı bölümler
            var rec = readRec(Lx), keep = [], clr = [], w;
            var emA = 0;
            if (hasEm) {
                var ct = comp.time;
                emA = (ct >= inP && ct + dur <= oe) ? ct : inP + (len - dur) / 2;
                emA = Math.min(Math.max(inP, emA + offEm), oe - dur);
            }
            for (w = 0; w < rec.length; w++) {
                var R = rec[w], drop = (R.s === "in" && hasIn) || (R.s === "out" && hasOut) || (R.s === "em" && hasEm && R.a <= emA + dur + fd && R.b >= emA - fd);
                if (drop) { clr.push(R); } else { keep.push(R); }
            }
            if (clr.length) { clearWins(Lx, clr, fd * 0.25); warns.push("ANIM_REPLACED"); }
            // FLUX precomp: bağlantı noktası içeriğin ortasına (salınım için üst kenara)
            var flux = isFluxPre(Lx);
            if (flux) {
                var cb = compBox(Lx.source, (inP + Lx.outPoint) / 2 - Lx.startTime);
                var ay = P.anchor === "t" ? cb[1] : P.anchor === "b" ? cb[3] : (cb[1] + cb[3]) / 2;
                moveAnchor(Lx, [(cb[0] + cb[2]) / 2, ay]);
            }
            if (needsWipe(P)) {
                var ob = ownBox(Lx, (inP + Lx.outPoint) / 2);
                X.cV = clamp((1 - ob.B[2] / ob.W) * 100, 0, 100); X.cH = clamp((1 - ob.B[0] / ob.W) * 100, 0, 100);
                if (X.cH - X.cV < 1) { X.cV = 0; X.cH = 100; }
            }
            var wins = [];
            if (hasIn) { w = section(Lx, P.tin || [], inP + offIn, dur, "in", X, warns); if (w) { wins.push(w); } }
            if (hasOut) { w = section(Lx, P.tout || [], oe - offOut - dur, dur, "out", X, warns); if (w) { wins.push(w); } }
            if (hasEm) { w = section(Lx, P.tem || [], emA, dur, "em", X, warns); if (w) { wins.push(w); } }
            if (!wins.length) { continue; }
            if (!writeRec(Lx, keep.concat(wins))) { warns.push("ANIM_NOREC"); }
            if (moves(P) && P.mb !== false) { try { Lx.motionBlur = true; comp.motionBlur = true; } catch (eM) { } }
            n++;
        }
        // Sonuç katmanları seçili kalsın: farklı bir ön ayarı denemek için yeniden Uygula yeter (tekrar precompose edilmez)
        try {
            var sl = comp.selectedLayers || [];
            for (i = 0; i < sl.length; i++) { try { sl[i].selected = false; } catch (eD) { } }
            for (i = 0; i < T.length; i++) { try { T[i].selected = true; } catch (eS) { } }
        } catch (eSel) { }
        if (!n) { throw new Fail("ANIM_NONE"); }
        return n;
    }

    // ---------------- Gelişmiş: seçili keyframe'ler ----------------
    function isLeaf(p) {
        if (!p) { return false; }
        try { if (typeof PropertyType !== "undefined" && p.propertyType !== undefined) { return p.propertyType === PropertyType.PROPERTY; } } catch (e) { }
        try { return typeof p.setValue === "function" && !(p.numProperties > 0); } catch (e2) { return false; }
    }
    function expand(p) {
        if (!sepd(p)) { return [p]; }
        var out = [], d = dimOf(p) || 2, i;
        for (i = 0; i < d; i++) { try { var f = p.getSeparationFollower(i); if (f) { out.push(f); } } catch (e) { } }
        return out.length ? out : [p];
    }
    function keyTargets(list) {
        var out = [], i, j, k, e;
        for (i = 0; i < list.length; i++) {
            var L = list[i], sp = [];
            try { sp = L.selectedProperties || []; } catch (eP) { sp = []; }
            for (j = 0; j < sp.length; j++) {
                if (!isLeaf(sp[j])) { continue; }
                var ex = expand(sp[j]);
                for (e = 0; e < ex.length; e++) {
                    var p = ex[e], nk = 0;
                    try { nk = p.numKeys || 0; } catch (eK) { nk = 0; }
                    if (!nk) { continue; }
                    var ks = [], c = [];
                    try { ks = p.selectedKeys || []; } catch (eS) { ks = []; }
                    for (k = 0; k < ks.length; k++) { c.push(ks[k]); }
                    if (!c.length) { for (k = 1; k <= nk; k++) { c.push(k); } }
                    c.sort(function (a, b) { return a - b; });
                    out.push({ L: L, p: p, ks: c });
                }
            }
        }
        return out;
    }
    function needKeys(list) {
        if (!list.length) { throw new Fail("NO_LAYER"); }
        var T = keyTargets(list);
        if (!T.length) { throw new Fail("KEY_NONE"); }
        return T;
    }
    function easeKeys(T, P, warns) {
        var n = 0, t, j, bz = bzOf(P.bez);
        for (t = 0; t < T.length; t++) {
            var p = T[t].p, ks = T[t].ks, nk = p.numKeys;
            for (j = 0; j < ks.length; j++) {
                var k = ks[j];
                try {
                    if (P.interp === "linear" || P.interp === "hold") {
                        var it = P.interp === "linear" ? KIT.LINEAR : KIT.HOLD;
                        p.setInterpolationTypeAtKey(k, P.interp === "hold" ? p.keyInInterpolationType(k) : it, it);
                        n++; continue;
                    }
                    var inE = p.keyInTemporalEase(k), outE = p.keyOutTemporalEase(k);
                    var inT = p.keyInInterpolationType(k), outT = p.keyOutInterpolationType(k);
                    if (k > 1) { inE = easeArr(p, speedsOf(p, p.keyValue(k - 1), p.keyValue(k), p.keyTime(k) - p.keyTime(k - 1)), bezRatio(1 - bz[3], 1 - bz[2]), (1 - bz[2]) * 100, warns); inT = KIT.BEZIER; }
                    if (k < nk) { outE = easeArr(p, speedsOf(p, p.keyValue(k), p.keyValue(k + 1), p.keyTime(k + 1) - p.keyTime(k)), bezRatio(bz[1], bz[0]), bz[0] * 100, warns); outT = KIT.BEZIER; }
                    p.setInterpolationTypeAtKey(k, inT, outT);
                    try { p.setTemporalContinuousAtKey(k, false); p.setTemporalAutoBezierAtKey(k, false); } catch (eC) { }
                    p.setTemporalEaseAtKey(k, inE, outE);
                    n++;
                } catch (e) { warns.push("KEY_SKIP"); }
            }
        }
        if (!n) { throw new Fail("KEY_NONE"); }
        return n;
    }
    function snap(p, k) {
        var o = { t: p.keyTime(k), v: p.keyValue(k) };
        try { o.ii = p.keyInInterpolationType(k); o.oi = p.keyOutInterpolationType(k); } catch (e1) { }
        try { o.ie = p.keyInTemporalEase(k); o.oe = p.keyOutTemporalEase(k); } catch (e2) { }
        try { o.tc = p.keyTemporalContinuous(k); o.ta = p.keyTemporalAutoBezier(k); } catch (e3) { }
        if (isSpatial(p)) {
            try { o.si = p.keyInSpatialTangent(k); o.so = p.keyOutSpatialTangent(k); } catch (e4) { }
            try { o.sc = p.keySpatialContinuous(k); o.sa = p.keySpatialAutoBezier(k); } catch (e5) { }
            try { o.rv = p.keyRoving(k); } catch (e6) { }
        }
        return o;
    }
    function put(p, o, t, swap) {
        p.setValueAtTime(t, o.v);
        var k = p.nearestKeyIndex(t);
        try { if (o.ii !== undefined) { p.setInterpolationTypeAtKey(k, swap ? o.oi : o.ii, swap ? o.ii : o.oi); } } catch (e1) { }
        try { if (o.tc !== undefined) { p.setTemporalContinuousAtKey(k, o.tc); p.setTemporalAutoBezierAtKey(k, o.ta); } } catch (e2) { }
        try { if (o.ie) { p.setTemporalEaseAtKey(k, swap ? o.oe : o.ie, swap ? o.ie : o.oe); } } catch (e3) { }
        try { if (o.si) { p.setSpatialTangentsAtKey(k, swap ? o.so : o.si, swap ? o.si : o.so); } } catch (e4) { }
        try { if (o.sc !== undefined) { p.setSpatialContinuousAtKey(k, o.sc); p.setSpatialAutoBezierAtKey(k, o.sa); } } catch (e5) { }
        try { if (o.rv) { p.setRovingAtKey(k, true); } } catch (e6) { }
        try { p.setSelectedAtKey(k, true); } catch (e7) { }
        return k;
    }
    function remap(p, ks, fn, swap) {
        var S = [], i;
        for (i = 0; i < ks.length; i++) { S.push(snap(p, ks[i])); }
        for (i = ks.length - 1; i >= 0; i--) { p.removeKey(ks[i]); }
        for (i = 0; i < S.length; i++) { put(p, S[i], fn(S[i].t), swap); }
        return S.length;
    }
    function reverseKeys(T, warns) {
        var n = 0, i;
        for (i = 0; i < T.length; i++) {
            var ks = T[i].ks;
            if (ks.length < 2) { warns.push("KEY_SHORT"); continue; }
            var p = T[i].p, a = p.keyTime(ks[0]), b = p.keyTime(ks[ks.length - 1]);
            n += remap(p, ks, function (t) { return a + b - t; }, true) > 0 ? 1 : 0;
        }
        if (!n) { throw new Fail("KEY_TWO"); }
        return n;
    }
    function spreadKeys(T, warns) {
        var n = 0, i;
        for (i = 0; i < T.length; i++) {
            var ks = T[i].ks;
            if (ks.length < 3) { warns.push("KEY_SHORT"); continue; }
            var p = T[i].p, a = p.keyTime(ks[0]), b = p.keyTime(ks[ks.length - 1]), m = ks.length - 1, c = 0;
            n += remap(p, ks, function () { var t = a + (b - a) * c / m; c++; return t; }, false) > 0 ? 1 : 0;
        }
        if (!n) { throw new Fail("KEY_THREE"); }
        return n;
    }
    function staggerLayers(comp, list, P, warns) {
        if (list.length < 2) { throw new Fail("KEY_LAYERS"); }
        var L = list.slice(0), fr = num(P.frames, 2), fd = comp.frameDuration || (1 / 30), i, n = 0;
        L.sort(function (a, b) { return a.index - b.index; });
        var base = L[0].inPoint;
        for (i = 0; i < L.length; i++) {
            if (L[i].locked) { warns.push("KEY_LOCKED"); continue; }
            var d = base + i * fr * fd - L[i].inPoint;
            try { L[i].startTime = L[i].startTime + d; n++; } catch (e) { warns.push("KEY_SKIP"); }
        }
        return n;
    }

    return function (comp, P, warns, list) {
        var op = P.op || "anim";
        if (op === "anim") { return anim(comp, list, P, warns); }
        if (op === "stagger") { return staggerLayers(comp, list, P, warns); }
        var T = needKeys(list);
        if (op === "ease") { return easeKeys(T, P, warns); }
        if (op === "reverse") { return reverseKeys(T, warns); }
        if (op === "spread") { return spreadKeys(T, warns); }
        throw new Fail("EX_OP", op);
    };
});
