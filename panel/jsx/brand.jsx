/* FLUX v6.5 — Marka Kiti: köşe logosu (After Effects + Premiere Pro). js/brand.js -> Moraj.mgt('brlogo', A). ES3.
 * A: {file, w, h, name, pos 0-8 (sol üst .. sağ alt), size (kare genişliğinin %'si), anim fade|pop|none, len all|five}
 * Aynı logo bu kompozisyonda / sekansta varsa yenisi eklenmez, yeri ve boyu güncellenir (dönüş 2; yeni ekleme 1).
 */
Moraj.ext("brand", function (AE, H) {
    var Fail = H.Fail, PR = H.PR, MG = H.hook.MG, isArr = H.isArr, BR = { TAG: "FLUX Logo", MARGIN: 0.045 };
    // Kare içindeki yer: ölçek (kaynak pikseline oran) + merkez (px)
    BR.box = function (W, Hh, A) {
        var w = Number(A.w) || 400, h = Number(A.h) || 400, want = Math.max(1, Math.min(100, Number(A.size) || 14)) / 100 * W, s = Math.min(want / w, want / h, Hh * 0.8 / h);
        var m = Math.min(W, Hh) * BR.MARGIN, p = Number(A.pos) || 0, cx = p % 3, cy = Math.floor(p / 3), lw = w * s, lh = h * s;
        return { s: s * 100, x: cx === 0 ? m + lw / 2 : (cx === 1 ? W / 2 : W - m - lw / 2), y: cy === 0 ? m + lh / 2 : (cy === 1 ? Hh / 2 : Hh - m - lh / 2) };
    };
    BR.file = function (A) { var f = new File(A.file); if (!f.exists) { throw new Fail("BR_FILE", A.file); } return f; };
    BR.ae = function (A) {
        var comp = AE.findComp(), f = BR.file(A), it, L = null, i, X, n = 1, tf, op, sc, B, a, b, d;
        if (!comp) { throw new Fail("NO_COMP"); }
        app.beginUndoGroup("FLUX Logo");
        try {
            it = AE.findItem(f);
            if (!it) { try { it = app.project.importFile(new ImportOptions(f)); } catch (e) { throw new Fail("BR_IMPORT", String(e)); } try { X = AE.fluxFolder(); if (X) { it.parentFolder = X; } } catch (e0) { } }
            for (i = 1; i <= comp.numLayers && !L; i++) { X = comp.layer(i); if (String(X.name).indexOf(BR.TAG) === 0) { L = X; } }
            if (L) { n = 2; try { if (L.source !== it) { L.replaceSource(it, false); } } catch (e1) { } } else { L = comp.layers.add(it); L.name = BR.TAG + (A.name ? " · " + A.name : ""); try { L.label = 9; } catch (e2) { } L.moveToBeginning(); }
            if (n === 1) { L.startTime = 0; if (A.len === "five") { L.inPoint = comp.time; L.outPoint = Math.min(comp.duration, comp.time + 5); } else { L.inPoint = 0; L.outPoint = comp.duration; } }
            B = BR.box(comp.width, comp.height, { w: it.width, h: it.height, size: A.size, pos: A.pos });
            tf = L.property("ADBE Transform Group"); op = tf.property("ADBE Opacity"); sc = tf.property("ADBE Scale");
            for (i = op.numKeys; i > 0; i--) { op.removeKey(i); } for (i = sc.numKeys; i > 0; i--) { sc.removeKey(i); }
            tf.property("ADBE Anchor Point").setValue([it.width / 2, it.height / 2]); tf.property("ADBE Position").setValue([B.x, B.y]); sc.setValue([B.s, B.s]); op.setValue(100);
            a = L.inPoint; b = L.outPoint; d = Math.min(0.5, (b - a) / 4);
            if (A.anim !== "none") { BR.keys(op, [a, a + d * (A.anim === "pop" ? 0.4 : 1), b - d, b], [0, 100, 100, 0]); }
            if (A.anim === "pop") { BR.keys(sc, [a, a + d * 0.6, a + d], [[0, 0], [B.s * 1.12, B.s * 1.12], [B.s, B.s]]); BR.ease(sc); }
            BR.ease(op);
            for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e3) { } } L.selected = true;
        } finally { app.endUndoGroup(); }
        return n;
    };
    BR.keys = function (p, T, V) { for (var i = 0; i < T.length; i++) { p.setValueAtTime(T[i], V[i]); } };
    BR.ease = function (p) {
        var i, k, E, dim = isArr(p.value) ? p.value.length : 1;
        for (i = 1; i <= p.numKeys; i++) { E = []; for (k = 0; k < dim; k++) { E.push(new KeyframeEase(0, 60)); } try { p.setTemporalEaseAtKey(i, E, E); } catch (e) { try { p.setTemporalEaseAtKey(i, [E[0]], [E[0]]); } catch (e1) { } } }
    };
    BR.pr = function (A) {
        var seq = app.project.activeSequence, f = BR.file(A), path, pi, W, Hh, B, i, k, it = null, n = 1, tr, w = [], end, t, d, m, pos, sc, v;
        if (!seq) { throw new Fail("NO_SEQ"); }
        path = String(f.fsName).replace(/\\/g, "/"); W = Number(seq.frameSizeHorizontal); Hh = Number(seq.frameSizeVertical); B = BR.box(W, Hh, A);
        for (i = seq.videoTracks.numTracks - 1; i >= 0 && !it; i--) { for (k = 0; k < seq.videoTracks[i].clips.numItems && !it; k++) { v = seq.videoTracks[i].clips[k]; if (PR.mediaPath(v) === path || String(v.name).indexOf(BR.TAG) === 0) { it = v; n = 2; } } }
        if (!it) {
            pi = PR.findPI(app.project.rootItem, path);
            if (!pi) { app.project.importFiles([f.fsName], true, PR.bin("FLUX Marka"), false); pi = PR.findPI(app.project.rootItem, path); }
            if (!pi) { throw new Fail("BR_IMPORT"); }
            end = Number(seq.end) / 254016000000; if (isNaN(end)) { end = 0; } t = A.len === "five" ? Math.max(0, PR.ph(seq)) : 0; d = A.len === "five" || !(end > 0) ? 5 : end;
            // logo üstteki içeriğin üzerine yazmasın: boş iz yoksa eklenir, o da olmazsa durulur
            tr = PR.clipTrack(seq, [], t, d, w); if (w.length) { throw new Fail("BR_TRACK"); }
            try { tr.overwriteClip(pi, t); } catch (e) { tr.overwriteClip(pi, PR.T(t).ticks); }
            for (k = 0; k < tr.clips.numItems; k++) { v = tr.clips[k]; if (Math.abs(v.start.seconds - t) < 1 / PR.fps(seq) && PR.mediaPath(v) === path) { it = v; } }
            if (!it) { throw new Fail("BR_IMPORT"); }
            PR.setDur(it, t, d); try { it.name = BR.TAG + (A.name ? " · " + A.name : ""); } catch (e1) { }
        } else if (PR.mediaPath(it) !== path) { try { it.projectItem.changeMediaPath(f.fsName, true); } catch (e2) { } }
        m = PR.motion(it); pos = m && PR.param(m, PR.N_POS, 0); sc = m && PR.param(m, PR.N_SCALE, 1); if (!pos || !sc) { throw new Fail("PR_NO_MOTION"); }
        v = pos.getValue(); pos.setValue(isArr(v) && PR.isPix(v) ? [B.x, B.y] : [B.x / W, B.y / Hh], true); sc.setValue(B.s, true);
        if (n === 1 && A.anim !== "none") { try { PR.locAnim(seq, it, { anim: A.anim === "pop" ? "pop" : "fade", out: true, inDur: 0.5 }, PR.fps(seq), w); } catch (e3) { } }
        return n;
    };
    var prev = H.hook.mgt;
    H.hook.mgt = function (op, A) { if (op !== "brlogo") { return prev(op, A); } return MG.wrap(function () { return "OK|" + (H.app === "premierepro" ? BR.pr(A) : BR.ae(A)); }); };
    H.hook.brbox = BR.box;
    return function () { throw new Fail("UNKNOWN", "brand"); };
});
