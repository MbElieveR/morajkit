/* FLUX v6.4 — Premiere araçları (Sessizlik Kesici). Moraj.mgt üzerinden "sc*" işlemleri; mogrt.jsx'ten sonra yüklenir. ES3.
 * Aslına dokunulmaz: sekansın KOPYASINDA çalışılır (sequence.clone). Premiere'in resmî betik arayüzünde kesme yoktur; QE'nin
 * razor'u kullanılır ve bazı sürümlerde sessizce hiçbir şey yapmaz. Bu yüzden her kesim, klip sınırı gerçekten oluştu mu diye
 * denetlenir; birkaç çağrı biçimi denenir, tutan biçim sonrakilerde ilk denenir. Hiçbiri tutmazsa SC_RAZOR (panel kopyayı siler).
 */
Moraj.ext("prtools", function (AE, H) {
    var Fail = H.Fail, PR = H.PR, MG = H.hook.MG, wrap = MG.wrap, SC = { how: -1, tcf: -1 };
    SC.find = function (id) {
        var S = app.project.sequences, i;
        for (i = 0; i < S.numSequences; i++) { if (String(S[i].sequenceID) === String(id)) { return S[i]; } }
        return null;
    };
    SC.seq = function (id) {
        var s = MG.sbSeq(); if (String(s.sequenceID) === String(id)) { return s; }
        throw new Fail("SC_SEQ");
    };
    SC.half = function (seq) { return 0.5 / PR.fps(seq); };
    // Kullanılan izler: bütün görüntü izleri + seçilen ses izleri. {t iz, v görüntü mü, i sıra}
    SC.tracks = function (seq, a) {
        var L = [], i, k, on = {};
        for (i = 0; i < a.length; i++) { on[a[i]] = 1; }
        for (k = 0; k < 2; k++) {
            var G = k ? seq.audioTracks : seq.videoTracks;
            for (i = 0; i < G.numTracks; i++) { if ((k === 0 || on[i]) && G[i].clips.numItems) { L.push({ t: G[i], v: k === 0, i: i }); } }
        }
        return L;
    };
    // Ses izleri: ad, klip sayısı, ilk klibin adı, görüntüye bağlı mı (aynı dosyadan ve aynı yerde)
    SC.info = function () {
        var o = MG.sbInfo(), seq = MG.sbSeq(), i, j, v, k, tr, c, d, h = SC.half(seq), V = [];
        for (i = 0; i < seq.videoTracks.numTracks; i++) { tr = seq.videoTracks[i]; for (j = 0; j < tr.clips.numItems; j++) { try { V.push([tr.clips[j].start.seconds, String(tr.clips[j].projectItem.nodeId)]); } catch (e) { } } }
        o.tr = [];
        for (i = 0; i < seq.audioTracks.numTracks; i++) {
            tr = seq.audioTracks[i]; if (!tr.clips.numItems) { continue; }
            d = { i: i, n: tr.clips.numItems, nm: "", cam: 0 };
            try { d.nm = String(tr.clips[0].name || ""); } catch (e1) { }
            for (j = 0; j < tr.clips.numItems && !d.cam; j++) {
                c = tr.clips[j];
                for (k = 0; k < V.length && !d.cam; k++) { v = V[k]; try { if (Math.abs(v[0] - c.start.seconds) < h && v[1] === String(c.projectItem.nodeId)) { d.cam = 1; } } catch (e2) { } }
            }
            o.tr.push(d);
        }
        return o;
    };
    SC.begin = function (A) {
        var seq = SC.seq(A.id), had = {}, S = app.project.sequences, i, n = null, r;
        for (i = 0; i < S.numSequences; i++) { had[String(S[i].sequenceID)] = 1; }
        if (typeof seq.clone !== "function") { throw new Fail("SC_CLONE", "API"); }
        r = seq.clone();
        S = app.project.sequences;
        for (i = 0; i < S.numSequences; i++) { if (!had[String(S[i].sequenceID)]) { n = S[i]; break; } }
        if (!n) { throw new Fail("SC_CLONE", String(r)); }
        try { n.name = String(A.name); } catch (e) { }
        try { app.project.openSequence(n.sequenceID); } catch (e1) { }
        if (String(app.project.activeSequence.sequenceID) !== String(n.sequenceID)) { try { app.project.activeSequence = n; } catch (e2) { } }
        if (!app.project.activeSequence || String(app.project.activeSequence.sequenceID) !== String(n.sequenceID)) {
            try { app.project.deleteSequence(n); } catch (e3) { }
            throw new Fail("SC_CLONE", "open");
        }
        SC.how = -1; SC.tcf = -1;
        // Kilitli iz kesilmezse kayar: kopyada kilitler açılır
        for (i = 0; i < n.videoTracks.numTracks; i++) { try { if (n.videoTracks[i].isLocked()) { n.videoTracks[i].setLocked(0); } } catch (e4) { } }
        for (i = 0; i < n.audioTracks.numTracks; i++) { try { if (n.audioTracks[i].isLocked()) { n.audioTracks[i].setLocked(0); } } catch (e5) { } }
        return { id: String(n.sequenceID), nm: String(n.name) };
    };
    // t anını içinde barındıran klip (sınırda değil)
    SC.over = function (tr, t, h) {
        var i, c, n = tr.clips.numItems;
        for (i = 0; i < n; i++) { c = tr.clips[i]; if (c.start.seconds < t - h && c.end.seconds > t + h) { return c; } }
        return null;
    };
    // Zaman kodu yazımları: imlecin QE karşılığı (sekansın kendi biçimi), Time.getFormatted, sıfır noktası eklenmiş hali
    SC.tc = function (seq, qs, t, k) {
        var T = PR.T(t), S, f, d;
        if (k === 0) { seq.setPlayerPosition(String(T.ticks)); return String(qs.CTI.timecode); }
        S = seq.getSettings(); f = S.videoFrameRate; d = S.videoDisplayFormat;
        if (k === 2) { var z = Number(seq.zeroPoint) / 254016000000; if (!(z > 0)) { return ""; } T = PR.T(t + z); }
        return String(T.getFormatted(f, d));
    };
    SC.razor = function (seq, qs, X, t, h) {
        var a, b, k, tc, q, order = [], i;
        for (a = 0; a < 3; a++) { for (b = 0; b < 3; b++) { if (a === SC.tcf && b === SC.how) { order.unshift([a, b]); } else { order.push([a, b]); } } }
        for (i = 0; i < order.length; i++) {
            a = order[i][0]; b = order[i][1];
            try { tc = SC.tc(seq, qs, t, a); } catch (e) { tc = ""; }
            if (!tc || tc === "undefined") { continue; }
            try {
                q = X.v ? qs.getVideoTrackAt(X.i) : qs.getAudioTrackAt(X.i);
                if (b === 0) { q.razor(tc); } else if (b === 1) { q.razor(tc, true, true); } else { qs.razor(tc); }
            } catch (e1) { continue; }
            if (!SC.over(X.t, t, h)) { SC.tcf = a; SC.how = b; return true; }
        }
        return false;
    };
    // A: {id, a: ses izleri, T: [zamanlar]}
    SC.cut = function (A) {
        var seq = SC.seq(A.id), qs = null, h = SC.half(seq), L = SC.tracks(seq, A.a), i, k, n = 0, t;
        try { app.enableQE(); qs = qe.project.getActiveSequence(); } catch (e) { qs = null; }
        if (!qs) { throw new Fail("SC_RAZOR", "QE"); }
        for (i = 0; i < A.T.length; i++) {
            t = Number(A.T[i]);
            for (k = 0; k < L.length; k++) {
                if (!SC.over(L[k].t, t, h)) { continue; }
                if (!SC.razor(seq, qs, L[k], t, h)) { throw new Fail("SC_RAZOR", (L[k].v ? "V" : "A") + (L[k].i + 1) + " " + t.toFixed(2)); }
                n++;
            }
        }
        return n;
    };
    // Sessiz aralıkların içinde kalan parçaları sil (sondan başa). A.R: [[s, e]]
    SC.rem = function (A) {
        var seq = SC.seq(A.id), h = SC.half(seq), L = SC.tracks(seq, A.a), k, i, j, c, s, e, n = 0;
        for (k = 0; k < L.length; k++) {
            for (i = L[k].t.clips.numItems - 1; i >= 0; i--) {
                c = L[k].t.clips[i]; if (!c) { continue; } s = c.start.seconds; e = c.end.seconds;
                for (j = 0; j < A.R.length; j++) {
                    if (s >= A.R[j][0] - h && e <= A.R[j][1] + h) { c.remove(false, false); n++; break; }
                }
            }
            // bağlı parça öteki izle birlikte gitmiş olabilir: yalnız sonuç denetlenir
            for (i = 0; i < L[k].t.clips.numItems; i++) {
                c = L[k].t.clips[i];
                for (j = 0; j < A.R.length; j++) { if (c.start.seconds >= A.R[j][0] - h && c.end.seconds <= A.R[j][1] + h) { throw new Fail("SC_REM", String(c.name)); } }
            }
        }
        return n;
    };
    // Kalan aralıkları sola yanaştır, soldan sağa. A.K: [[s, e, kaydırma]] (özgün zamanla). Daha önce kayan her şey s'den önce biter.
    SC.pack = function (A) {
        var seq = SC.seq(A.id), h = SC.half(seq), L = SC.tracks(seq, A.a), q, k, i, c, m, W, d, n = 0, hit;
        for (q = 0; q < A.K.length; q++) {
            if (!(A.K[q][2] > h)) { continue; }
            W = [];
            for (k = 0; k < L.length; k++) {
                for (i = 0; i < L[k].t.clips.numItems; i++) {
                    c = L[k].t.clips[i]; m = (c.start.seconds + c.end.seconds) / 2;
                    if (m > A.K[q][0] && m < A.K[q][1]) { W.push({ c: c, t: L[k].t, w: c.start.seconds - A.K[q][2], d: c.end.seconds - c.start.seconds }); }
                }
            }
            W.sort(function (x, y) { return x.w - y.w; });
            for (i = 0; i < W.length; i++) {
                d = W[i].w - W[i].c.start.seconds; // bağlı eşiyle birlikte kaymışsa 0
                if (Math.abs(d) > h) { W[i].c.move(PR.T(d)); n++; }
            }
            for (i = 0; i < W.length; i++) {
                hit = false;
                for (k = 0; k < W[i].t.clips.numItems && !hit; k++) { c = W[i].t.clips[k]; hit = Math.abs(c.start.seconds - W[i].w) <= h && Math.abs(c.end.seconds - c.start.seconds - W[i].d) <= h * 2; }
                if (!hit) { throw new Fail("SC_MOVE", W[i].w.toFixed(2)); }
            }
        }
        return n;
    };
    // Bitir: kesilmeyen izler (müzik) yeni sona göre kısalır; ekran tazelensin diye sekans kapatılıp açılır
    SC.end = function (A) {
        var seq = SC.seq(A.id), h = SC.half(seq), on = {}, i, j, tr, c, end = 0, n = 0, L = SC.tracks(seq, A.a), id = seq.sequenceID;
        for (i = 0; i < A.a.length; i++) { on[A.a[i]] = 1; }
        for (i = 0; i < L.length; i++) { for (j = 0; j < L[i].t.clips.numItems; j++) { end = Math.max(end, L[i].t.clips[j].end.seconds); } }
        for (i = 0; i < seq.audioTracks.numTracks; i++) {
            if (on[i]) { continue; }
            tr = seq.audioTracks[i];
            for (j = tr.clips.numItems - 1; j >= 0; j--) {
                c = tr.clips[j];
                try { if (c.start.seconds >= end - h) { c.remove(false, false); n++; } else if (c.end.seconds > end + h) { c.end = PR.T(end); n++; } } catch (e) { }
            }
        }
        try { seq.setPlayerPosition("0"); } catch (e1) { }
        try { seq.close(); } catch (e2) { }
        try { app.project.openSequence(id); } catch (e3) { }
        return { end: end, trim: n };
    };
    // Vazgeçilen kopyayı sil, asıl sekansa dön. Yalnız bu aracın açtığı kopyanın kimliğiyle çağrılır.
    SC.del = function (A) {
        var s = SC.find(A.id), o = SC.find(A.src);
        if (String(A.id) === String(A.src)) { throw new Fail("SC_SEQ"); }
        if (o) { try { app.project.openSequence(o.sequenceID); } catch (e) { } }
        if (s) { app.project.deleteSequence(s); }
        return SC.find(A.id) ? 0 : 1;
    };
    // Kesmeden göster: her boşluğa süreli işaretçi (resmî arayüz). Önceki FLUX işaretçileri kalkar.
    SC.NM = "FLUX Sessizlik";
    SC.mark = function (A) {
        var seq = SC.seq(A.id), M = seq.markers, m, nx, i, k, L = [];
        try { m = M.getFirstMarker(); while (m) { nx = M.getNextMarker(m); if (String(m.name) === SC.NM) { L.push(m); } m = nx; } } catch (e) { }
        for (i = 0; i < L.length; i++) { try { M.deleteMarker(L[i]); } catch (e1) { } }
        for (i = 0; i < A.R.length; i++) {
            m = M.createMarker(Number(A.R[i][0])); m.name = SC.NM;
            try { m.end = Number(A.R[i][1]); } catch (e2) { }
            try { k = m.end.seconds; if (Math.abs(k - A.R[i][1]) > 0.1) { m.end = PR.T(A.R[i][1]); } } catch (e3) { }
            try { m.setColorByIndex(1); } catch (e4) { }
        }
        return A.R.length;
    };
    SC.go = function (A) { SC.seq(A.id).setPlayerPosition(String(PR.T(Number(A.t)).ticks)); return 1; };
    var OPS = { scinfo: "info", scbegin: "begin", sccut: "cut", screm: "rem", scpack: "pack", scend: "end", scdel: "del", scmark: "mark", scgo: "go" }, prev = H.hook.mgt;
    H.hook.mgt = function (op, A) {
        if (!OPS[op]) { return prev(op, A); }
        return wrap(function () { return "OK|" + MG.str(SC[OPS[op]](A || {})); });
    };
    return function () { throw new Fail("UNKNOWN", "prtools"); };
});
