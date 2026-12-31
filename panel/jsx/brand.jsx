/* FLUX v6.7 — Reklam Kiti (After Effects + Premiere Pro). js/brand.js -> Moraj.mgt('brkit', A). ES3.
 * A: {file, w, h, name, anim fade|none, len all|five}. Dosya sekansın / kompozisyonun tam boyunda, saydam tek PNG'dir: %100 ölçekle ortaya konur.
 * Aynı sekansta kit varsa yenisi eklenmez, yerinde değişir (dönüş 2; yeni ekleme 1).
 */
Moraj.ext("brand", function (AE, H) {
    var Fail = H.Fail, PR = H.PR, MG = H.hook.MG, isArr = H.isArr, BR = { TAG: "FLUX Reklam" };
    // Tam kare: dosya sekans boyunda üretilir; boy farklıysa kareye sığar
    BR.box = function (W, Hh, A) { return { s: Math.min(W / (Number(A.w) || W), Hh / (Number(A.h) || Hh)) * 100, x: W / 2, y: Hh / 2 }; };
    BR.file = function (A) { var f = new File(A.file); if (!f.exists) { throw new Fail("BR_FILE", A.file); } return f; };
    BR.ae = function (A) {
        var comp = AE.findComp(), f = BR.file(A), it, L = null, i, X, n = 1, tf, op, sc, B, a, b, d;
        if (!comp) { throw new Fail("NO_COMP"); }
        app.beginUndoGroup("FLUX Reklam Kiti");
        try {
            it = AE.findItem(f);
            if (!it) { try { it = app.project.importFile(new ImportOptions(f)); } catch (e) { throw new Fail("BR_IMPORT", String(e)); } try { X = AE.fluxFolder(); if (X) { it.parentFolder = X; } } catch (e0) { } }
            for (i = 1; i <= comp.numLayers && !L; i++) { X = comp.layer(i); if (String(X.name).indexOf(BR.TAG) === 0) { L = X; } }
            if (L) { n = 2; try { if (L.source !== it) { L.replaceSource(it, false); } } catch (e1) { } } else { L = comp.layers.add(it); L.name = BR.TAG + (A.name ? " · " + A.name : ""); try { L.label = 9; } catch (e2) { } L.moveToBeginning(); }
            if (n === 1) { L.startTime = 0; if (A.len === "five") { L.inPoint = comp.time; L.outPoint = Math.min(comp.duration, comp.time + 5); } else { L.inPoint = 0; L.outPoint = comp.duration; } }
            B = BR.box(comp.width, comp.height, { w: it.width, h: it.height });
            tf = L.property("ADBE Transform Group"); op = tf.property("ADBE Opacity"); sc = tf.property("ADBE Scale");
            for (i = op.numKeys; i > 0; i--) { op.removeKey(i); } for (i = sc.numKeys; i > 0; i--) { sc.removeKey(i); }
            tf.property("ADBE Anchor Point").setValue([it.width / 2, it.height / 2]); tf.property("ADBE Position").setValue([B.x, B.y]); sc.setValue([B.s, B.s]); op.setValue(100);
            a = L.inPoint; b = L.outPoint; d = Math.min(0.5, (b - a) / 4);
            if (A.anim !== "none") { BR.keys(op, [a, a + d, b - d, b], [0, 100, 100, 0]); }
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
    BR.item = function (f, path) {
        var pi = PR.findPI(app.project.rootItem, path);
        if (!pi) { app.project.importFiles([f.fsName], true, PR.bin("FLUX Reklam"), false); pi = PR.findPI(app.project.rootItem, path); }
        if (!pi) { throw new Fail("BR_IMPORT"); }
        return pi;
    };
    BR.put = function (seq, tr, pi, path, t, d, A) {
        var k, v, it = null;
        try { tr.overwriteClip(pi, t); } catch (e) { tr.overwriteClip(pi, PR.T(t).ticks); }
        for (k = 0; k < tr.clips.numItems; k++) { v = tr.clips[k]; if (Math.abs(v.start.seconds - t) < 1 / PR.fps(seq) && PR.mediaPath(v) === path) { it = v; } }
        if (!it) { throw new Fail("BR_IMPORT"); }
        PR.setDur(it, t, d); try { it.name = BR.TAG + (A.name ? " · " + A.name : ""); } catch (e1) { }
        return it;
    };
    BR.pr = function (A) {
        var seq = app.project.activeSequence, f = BR.file(A), path, pi, W, Hh, B, i, k, it = null, n = 1, tr, w = [], end, t, d, m, pos, sc, v;
        if (!seq) { throw new Fail("NO_SEQ"); }
        path = String(f.fsName).replace(/\\/g, "/"); W = Number(seq.frameSizeHorizontal); Hh = Number(seq.frameSizeVertical); B = BR.box(W, Hh, A);
        for (i = seq.videoTracks.numTracks - 1; i >= 0 && !it; i--) { for (k = 0; k < seq.videoTracks[i].clips.numItems && !it; k++) { v = seq.videoTracks[i].clips[k]; if (PR.mediaPath(v) === path || String(v.name).indexOf(BR.TAG) === 0) { it = v; n = 2; } } }
        if (!it) {
            pi = BR.item(f, path);
            end = Number(seq.end) / 254016000000; if (isNaN(end)) { end = 0; } t = A.len === "five" ? Math.max(0, PR.ph(seq)) : 0; d = A.len === "five" || !(end > 0) ? 5 : end;
            // logo üstteki içeriğin üzerine yazmasın: boş iz yoksa eklenir, o da olmazsa durulur
            tr = PR.clipTrack(seq, [], t, d, w); if (w.length) { throw new Fail("BR_TRACK"); }
            it = BR.put(seq, tr, pi, path, t, d, A);
        } else { // yerinde değiştir: aynı iz, aynı zaman. Proje öğesinin dosyası değiştirilmez, başka sekans da kullanıyor olabilir
            n = 2; t = it.start.seconds; d = it.end.seconds - t; tr = seq.videoTracks[PR.trackIdx(seq, it)]; pi = BR.item(f, path); it.remove(false, false); it = BR.put(seq, tr, pi, path, t, d, A);
        }
        m = PR.motion(it); pos = m && PR.param(m, PR.N_POS, 0); sc = m && PR.param(m, PR.N_SCALE, 1); if (!pos || !sc) { throw new Fail("PR_NO_MOTION"); }
        v = pos.getValue(); pos.setValue(isArr(v) && PR.isPix(v) ? [B.x, B.y] : [B.x / W, B.y / Hh], true); sc.setValue(B.s, true);
        if (A.anim !== "none") { try { PR.locAnim(seq, it, { anim: "fade", out: true, inDur: 0.5 }, PR.fps(seq), w); } catch (e3) { } }
        return n;
    };
    var prev = H.hook.mgt;
    H.hook.mgt = function (op, A) { if (op !== "brkit") { return prev(op, A); } return MG.wrap(function () { return "OK|" + (H.app === "premierepro" ? BR.pr(A) : BR.ae(A)); }); };
    H.hook.brbox = BR.box;
    return function () { throw new Fail("UNKNOWN", "brand"); };
});
