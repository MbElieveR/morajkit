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

    // ------------------------------------------------------------------
    //  v6.6 Sekans Kopyalayıcı: yatay sekanstan dikey / kare kopyalar. auto: Premiere'in kendi Otomatik Yeniden Çerçevele'si;
    //  fill / fit: kopya + sekans boyutu + klip klip ölçek (anahtar kareler dahil). Aslına dokunulmaz.
    // ------------------------------------------------------------------
    var SQ = {};
    SQ.info = function () {
        var s = MG.sbSeq(); return { id: String(s.sequenceID), nm: String(s.name), w: Number(s.frameSizeHorizontal), h: Number(s.frameSizeVertical), auto: typeof s.autoReframeSequence === "function" ? 1 : 0 };
    };
    SQ.fresh = function (had) { var S = app.project.sequences, i; for (i = 0; i < S.numSequences; i++) { if (!had[String(S[i].sequenceID)]) { return S[i]; } } return null; };
    SQ.had = function () { var S = app.project.sequences, i, o = {}; for (i = 0; i < S.numSequences; i++) { o[String(S[i].sequenceID)] = 1; } return o; };
    SQ.mul = function (p, k) {
        var K, i, v = false, n = 0;
        try { v = p.isTimeVarying(); } catch (e) { v = false; }
        if (v) { K = p.getKeys() || []; for (i = 0; i < K.length; i++) { p.setValueAtKey(K[i], Number(p.getValueAtKey(K[i])) * k, true); n++; } if (n) { return; } }
        p.setValue(Number(p.getValue()) * k, true);
    };
    // Konum: merkeze uzaklık görüntüyle birlikte büyür (oranlı ya da eski piksel birimi)
    SQ.pos = function (p, f) {
        var K, i, v = false;
        try { v = p.isTimeVarying(); } catch (e) { v = false; }
        if (v) { K = p.getKeys() || []; for (i = 0; i < K.length; i++) { p.setValueAtKey(K[i], f(p.getValueAtKey(K[i])), true); } if (K.length) { return; } }
        p.setValue(f(p.getValue()), true);
    };
    // v6.8 Uyarla: her klip yeni kareye göre kendi türünce ölçeklenir, oranı hiç bozulmaz.
    //  - kareyi kaplayan video / arka plan: yeni kareyi tam kaplar ("fit": tamamı görünür); kullanıcının yakınlaştırması ve kadraj noktası korunur
    //  - logo, görsel, küçük video: boyu kısa kenara göre büyür / küçülür, en yakın kenara uzaklığı korunur, taşmaz
    //  - yazılar: genişliğe sığar; üst üste duran satırlar aralığını korur. Dönüş: klibin yeni durumu {k, f(konum)} (px)
    SQ.kind = function (c, W, Hh) {
        var p = PR.mediaPath(c), src = PR.srcSize(c), adj = false, m = /\/FLUX_([a-z0-9]+)_[^\/]*_[0-9a-f]{16}(\.mov$|\/)/i.exec(p), kit = String(c.name).indexOf("FLUX Reklam") === 0;
        try { adj = PR.fx3IsAdj(c) || (typeof c.isAdjustmentLayer === "function" && c.isAdjustmentLayer()); } catch (e) { adj = false; }
        if (adj) { return { t: "cover", d: [W, Hh] }; }
        if (kit) { return { t: "frame", d: src, kit: 1 }; }
        if (m) { return m[1].toLowerCase() === "bg" || m[1].toLowerCase() === "overlay" ? { t: "cover", d: src || [W, Hh] } : { t: src && (src[0] < W * 0.98 || src[1] < Hh * 0.98) ? "part" : "frame", d: src }; }
        if (!p || !c.projectItem || /\.(mogrt|aegraphic|prgraphic)$/i.test(p)) { return { t: "text", d: null }; }
        if (/\/el\/[^\/]*\.mov$/i.test(p)) { return { t: "cover", d: src || [W, Hh] }; }
        if (PR.isOverlay(c) && !src) { return { t: "text", d: null }; }
        return { t: src ? "media" : "blind", d: src, img: PR.isOverlay(c) };
    };
    SQ.rest = function (p, low) { var K, i, v, r = null; try { if (p.isTimeVarying()) { K = p.getKeys() || []; for (i = 0; i < K.length; i++) { v = Number(p.getValueAtKey(K[i])); if (r === null || (low ? v < r : v > r)) { r = v; } } } } catch (e) { r = null; } return r === null ? Number(p.getValue()) : r; };
    SQ.mid = function (p, W, Hh) { var v = null, K; try { if (p.isTimeVarying()) { K = p.getKeys() || []; if (K.length) { v = p.getValueAtKey(K[K.length - 1]); } } } catch (e) { v = null; } if (!v) { v = p.getValue(); } return PR.isPix(v) ? [Number(v[0]), Number(v[1])] : [v[0] * W, v[1] * Hh]; };
    // Bir eksende logo yeri: ortadaysa ortada, değilse yakın kenara uzaklık r ile taşınır; kare dışına çıkmaz
    SQ.edge = function (c, d, D, d2, D2, r, midBand) {
        var a = c - d / 2, b = D - c - d / 2, x, mg;
        if (Math.abs(c - D / 2) < D * 0.04) { x = D2 / 2; } else if (midBand && c > D * 0.3 && c < D * 0.7) { x = c / D * D2; } else if (a <= b) { x = a * r + d2 / 2; } else { x = D2 - b * r - d2 / 2; }
        if (a >= 0 && b >= 0 && d2 <= D2) { mg = Math.min(a, b, 0.03 * D2, (D2 - d2) / 2); x = Math.max(mg + d2 / 2, Math.min(D2 - mg - d2 / 2, x)); }
        return x;
    };
    SQ.plan = function (q, W, Hh, w, h, how) {
        var r = Math.min(w, h) / Math.min(W, Hh), k, p = q.p, d = q.d, dw, dh, n, f, cx, cy, x, y, full, tall, wide, mn = Math.min(w / W, h / Hh), mx = Math.max(w / W, h / Hh);
        if (q.t === "cover") { return { k: mx, x: w / 2 + (p[0] - W / 2) * mx, y: h / 2 + (p[1] - Hh / 2) * mx }; }
        if (q.t === "frame") { return { k: mn, x: w / 2 + (p[0] - W / 2) * mn, y: h / 2 + (p[1] - Hh / 2) * mn }; }
        if (q.t === "blind") { k = how === "fit" ? mn : mx; return { k: k, x: w / 2 + (p[0] - W / 2) * k, y: h / 2 + (p[1] - Hh / 2) * k }; }
        if (q.t === "text") {
            if (Math.abs(p[0] - W / 2) < 1.5 && Math.abs(p[1] - Hh / 2) < 1.5) { return { k: mn, x: w / 2, y: h / 2 }; } // yazının kare içindeki yeri bilinmiyor: tamamı içeride kalsın
            k = Math.min(r, w / W); f = q.g || p; return { k: k, x: f[0] / W * w + (p[0] - f[0]) * k, y: f[1] / Hh * h + (p[1] - f[1]) * k };
        }
        dw = d[0] * q.sw / 100; dh = d[1] * q.s / 100; wide = dw >= W * 0.96; tall = dh >= Hh * 0.96; full = wide && tall;
        if (q.t === "media" && (full || (!q.img && (wide || tall)) || (q.img && (wide && dh > Hh * 0.6 || tall && dw > W * 0.6)))) {
            n = full ? Math.max(W / d[0], Hh / d[1]) : Math.min(W / d[0], Hh / d[1]); f = full && how !== "fit" ? Math.max(w / d[0], h / d[1]) : Math.min(w / d[0], h / d[1]);
            k = f / n; dw *= k; dh *= k; // görüntünün kare ortasına denk gelen noktası yine ortada; boşluk açılmaz
            cx = w / 2 + (p[0] - W / 2) * k; cy = h / 2 + (p[1] - Hh / 2) * k;
            x = dw >= w ? Math.max(w - dw / 2, Math.min(dw / 2, cx)) : w / 2; y = dh >= h ? Math.max(h - dh / 2, Math.min(dh / 2, cy)) : h / 2;
            return { k: k, x: x, y: y };
        }
        k = Math.min(r, Math.max(0.92, Math.min(1, dw / W)) * w / dw, Math.max(0.5, Math.min(0.92, dh / Hh)) * h / dh);
        return { k: k, x: SQ.edge(p[0], dw, W, dw * k, w, r, false), y: SQ.edge(p[1], dh, Hh, dh * k, h, r, true) };
    };
    // Aynı anda görünen, birbirine yakın yazı satırları bir öbektir: öbeğin ortası orantılı taşınır, araları korunur
    SQ.group = function (Q, W, Hh) {
        var T = [], i, j, k, L, near = 0.2 * Math.min(W, Hh), a, b, y;
        for (i = 0; i < Q.length; i++) { if (Q[i].t === "text" && !(Math.abs(Q[i].p[0] - W / 2) < 1.5 && Math.abs(Q[i].p[1] - Hh / 2) < 1.5)) { T.push(Q[i]); Q[i].gi = T.length - 1; } }
        for (i = 0; i < T.length; i++) { for (j = 0; j < i; j++) { a = T[i]; b = T[j]; if (a.gi !== b.gi && a.a < b.b - 0.05 && b.a < a.b - 0.05 && Math.abs(a.p[0] - b.p[0]) < near && Math.abs(a.p[1] - b.p[1]) < near) { L = a.gi; for (k = 0; k < T.length; k++) { if (T[k].gi === L) { T[k].gi = b.gi; } } } } }
        for (i = 0; i < T.length; i++) { a = 1e9; b = -1e9; y = 0; L = 0; for (j = 0; j < T.length; j++) { if (T[j].gi === T[i].gi) { a = Math.min(a, T[j].p[1]); b = Math.max(b, T[j].p[1]); y += T[j].p[0]; L++; } } T[i].g = [y / L, (a + b) / 2]; }
    };
    SQ.read = function (c, W, Hh) {
        var m = PR.motion(c), sc = m && PR.param(m, PR.N_SCALE, 1), pos = m && PR.param(m, PR.N_POS, 0), uni, scw, an, v, q;
        if (!sc || !pos) { return null; }
        q = SQ.kind(c, W, Hh); uni = PR.param(m, PR.N_UNI, 3); scw = PR.param(m, PR.N_SCALEW, 2);
        q.sc = sc; q.pos = pos; q.scw = uni && scw && scw !== sc && (uni.getValue() === false || uni.getValue() === 0) ? scw : null; q.c = c;
        q.s = SQ.rest(sc, true); q.sw = q.scw ? SQ.rest(q.scw, true) : q.s; q.p = SQ.mid(pos, W, Hh); q.a = c.start.seconds; q.b = c.end.seconds;
        if (q.t === "media") { // kaydırılmış bağlantı noktası: görüntünün gerçek ortası bilinmez, kare oranıyla taşınır
            an = PR.param(m, PR.N_ANCH, 5); try { v = an && an.getValue(); if (H.isArr(v) && !(PR.isPix(v) ? Math.abs(v[0] - q.d[0] / 2) < 2 && Math.abs(v[1] - q.d[1] / 2) < 2 : Math.abs(v[0] - 0.5) < 0.01 && Math.abs(v[1] - 0.5) < 0.01)) { q.t = q.img ? "text" : "blind"; } } catch (e) { }
            if (!(q.s > 0) || !(q.sw > 0)) { q.t = "blind"; }
        }
        return q;
    };
    SQ.apply = function (q, P, W, Hh, w, h) {
        SQ.mul(q.sc, P.k); if (q.scw) { SQ.mul(q.scw, P.k); }
        SQ.pos(q.pos, function (v) { var px = PR.isPix(v), x = px ? v[0] : v[0] * W, y = px ? v[1] : v[1] * Hh; x = P.x + (x - q.p[0]) * P.k; y = P.y + (y - q.p[1]) * P.k; return px ? [x, y] : [x / w, y / h]; });
    };
    // Premiere'in yeniden çerçevelediği klibe dokunulmaz
    SQ.framed = function (c) { var i, n = 0, x; try { n = c.components.numItems; } catch (e) { n = 0; } for (i = 0; i < n; i++) { x = c.components[i]; if (/reframe|çerçevele/i.test(String(x.matchName) + " " + String(x.displayName))) { return true; } } return false; };
    /** n: kopya, W x Hh -> w x h. src (yalnız "auto"): asıl sekans; Premiere'in değiştirdiği klipler atlanır */
    SQ.adapt = function (n, W, Hh, w, h, how, src) {
        var Q = [], o = { miss: 0, done: 0, kit: "" }, i, j, tr, c, q, z, s;
        for (i = 0; i < n.videoTracks.numTracks; i++) {
            tr = n.videoTracks[i];
            for (j = 0; j < tr.clips.numItems; j++) {
                c = tr.clips[j]; if (src && SQ.framed(c)) { continue; }
                q = null; try { q = SQ.read(c, W, Hh); } catch (e) { q = null; } if (!q) { o.miss++; continue; }
                if (src) { try { z = src.videoTracks[i].clips[j]; s = z && SQ.read(z, W, Hh); } catch (eS) { s = null; } if (!s || Math.abs(s.s - q.s) > 0.05 || Math.abs(s.a - q.a) > 0.05) { continue; } q.p = s.p; }
                if (q.kit) { o.kit = String(c.name).replace(/^FLUX Reklam( · )?/, ""); if (!o.kit) { o.kit = " "; } }
                Q.push(q);
            }
        }
        SQ.group(Q, W, Hh);
        for (i = 0; i < Q.length; i++) { try { SQ.apply(Q[i], SQ.plan(Q[i], W, Hh, w, h, how), W, Hh, w, h); o.done++; } catch (e2) { o.miss++; } }
        return o;
    };
    // A: {id, w, h, name, how: auto|fill|fit, num, den}. Aynı boyut: olduğu gibi kopya
    SQ.make = function (A) {
        var seq = SC.seq(A.id), had = SQ.had(), n, S, W = Number(seq.frameSizeHorizontal), Hh = Number(seq.frameSizeVertical), w = Number(A.w), h = Number(A.h), o, same = w === W && h === Hh;
        if (A.how === "auto" && !same) {
            if (typeof seq.autoReframeSequence !== "function") { throw new Fail("SQ_AUTO", "API"); }
            seq.autoReframeSequence(Number(A.num), Number(A.den), "default", String(A.name), false);
            n = SQ.fresh(had); if (!n) { throw new Fail("SQ_AUTO"); }
            o = SQ.adapt(n, W, Hh, Number(n.frameSizeHorizontal), Number(n.frameSizeVertical), "fill", seq);
            return { nm: String(n.name), id: String(n.sequenceID), miss: o.miss, n: o.done, kit: o.kit };
        }
        seq.clone(); n = SQ.fresh(had); if (!n) { throw new Fail("SC_CLONE"); }
        try {
            n.name = String(A.name); if (same) { return { nm: String(n.name), id: String(n.sequenceID), miss: 0, n: 0, kit: "" }; }
            S = n.getSettings(); S.videoFrameWidth = w; S.videoFrameHeight = h; n.setSettings(S);
            if (Number(n.frameSizeHorizontal) !== w || Number(n.frameSizeVertical) !== h) { throw new Fail("SQ_SIZE", n.frameSizeHorizontal + "x" + n.frameSizeVertical); }
            o = SQ.adapt(n, W, Hh, w, h, A.how, null);
        } catch (eA) { try { app.project.openSequence(seq.sequenceID); } catch (eO) { } try { app.project.deleteSequence(n); } catch (eD) { } throw eA; }
        return { nm: String(n.name), id: String(n.sequenceID), miss: o.miss, n: o.done, kit: o.kit };
    };
    SQ.open = function (A) { app.project.openSequence(String(A.id)); return 1; };

    // ------------------------------------------------------------------
    //  v6.6 Proje Düzenleyici: Proje panelindeki dağınık öğeler türüne göre klasörlenir, renklenir; kullanılmayanlar ayrılır.
    //  Hiçbir şey silinmez. Son düzenleme "pjundo" ile geri alınır (bu oturum boyunca).
    // ------------------------------------------------------------------
    var PJ = { log: null };
    PJ.kind = function (it) {
        var p = "", e;
        try { if (it.isSequence && it.isSequence()) { return "seq"; } } catch (e0) { }
        try { p = String(it.getMediaPath() || ""); } catch (e1) { p = ""; }
        e = /\.([a-z0-9]+)$/i.exec(p); e = e ? e[1].toLowerCase() : "";
        if (/^(wav|mp3|aac|m4a|aif|aiff|flac|ogg|wma|bwf)$/.test(e)) { return "aud"; }
        if (/^(png|jpe?g|tiff?|psd|ai|eps|svg|gif|webp|bmp|heic|dng|cr2|cr3|nef|arw|exr|tga|dpx)$/.test(e)) { return "img"; }
        if (/^(mogrt|aep|aegraphic|prproj|prtl|srt|vtt|stl)$/.test(e)) { return "gfx"; }
        return e ? "vid" : "gfx";
    };
    PJ.walk = function (bin, depth, out) {
        var i, c;
        for (i = 0; i < bin.children.numItems; i++) { c = bin.children[i]; if (c.type === ProjectItemType.BIN) { PJ.walk(c, depth + 1, out); } else { out.push({ it: c, bin: bin, d: depth }); } }
        return out;
    };
    // Bütün sekanslarda kullanılan öğeler; açık sekans ve adı geçen iç içe sekanslar da
    PJ.used = function () {
        var S = app.project.sequences, o = {}, i, k, t, j, G;
        for (i = 0; i < S.numSequences; i++) {
            for (k = 0; k < 2; k++) { G = k ? S[i].audioTracks : S[i].videoTracks; for (t = 0; t < G.numTracks; t++) { for (j = 0; j < G[t].clips.numItems; j++) { try { o[String(G[t].clips[j].projectItem.nodeId)] = 1; } catch (e) { } } } }
        }
        return o;
    };
    PJ.scan = function () {
        var L = PJ.walk(app.project.rootItem, 0, []), U = PJ.used(), i, k, x, o = { n: L.length, root: 0, un: 0, off: 0, undo: PJ.log ? PJ.log.length : 0, k: { vid: 0, aud: 0, img: 0, seq: 0, gfx: 0 }, ul: [] };
        for (i = 0; i < L.length; i++) {
            x = L[i]; k = PJ.kind(x.it); o.k[k]++; if (x.d === 0) { o.root++; }
            if (k !== "seq" && !U[String(x.it.nodeId)]) { o.un++; if (o.ul.length < 200) { o.ul.push(String(x.it.name)); } }
            try { if (k !== "seq" && x.it.isOffline()) { o.off++; } } catch (e) { }
        }
        return o;
    };
    // A: {all 0|1 (klasörlerin içindekiler de), col 0|1, un 0|1, nm {vid,aud,img,seq,gfx,un}}
    PJ.LAB = { vid: 0, aud: 3, img: 4, seq: 6, gfx: 5, un: 14 };
    PJ.go = function (A) {
        var L = PJ.walk(app.project.rootItem, 0, []), U = A.un ? PJ.used() : {}, B = {}, i, x, k, b, n = 0, c = 0, fail = 0, log = [], old;
        for (i = 0; i < L.length; i++) {
            x = L[i]; k = PJ.kind(x.it); if (A.un && k !== "seq" && !U[String(x.it.nodeId)]) { k = "un"; }
            old = null; b = null;
            if (x.d === 0 || A.all || k === "un") {
                if (!B[k]) { B[k] = PR.bin(String(A.nm[k])); }
                if (String(B[k].nodeId) !== String(x.bin.nodeId)) { try { x.it.moveBin(B[k]); b = x.bin; n++; } catch (e) { fail++; } }
            }
            if (A.col) { try { old = x.it.getColorLabel(); if (old !== PJ.LAB[k]) { x.it.setColorLabel(PJ.LAB[k]); c++; } else { old = null; } } catch (e1) { old = null; } }
            if (b || old !== null) { log.push({ it: x.it, bin: b, col: old }); }
        }
        if (log.length) { PJ.log = log; }
        return { n: n, c: c, fail: fail };
    };
    PJ.undo = function () {
        var i, x, n = 0; if (!PJ.log) { return 0; }
        for (i = PJ.log.length - 1; i >= 0; i--) { x = PJ.log[i]; try { if (x.bin) { x.it.moveBin(x.bin); } if (x.col !== null) { x.it.setColorLabel(x.col); } n++; } catch (e) { } }
        PJ.log = null; return n;
    };
    SC.sqinfo = SQ.info; SC.sqmake = SQ.make; SC.sqopen = SQ.open;
    SC.pjscan = function () { if (H.app !== "premierepro") { throw new Fail("PR_ONLY"); } return PJ.scan(); }; SC.pjgo = PJ.go; SC.pjundo = PJ.undo;

    // ------------------------------------------------------------------
    //  v6.6 Otomatik Vurgu: yazı şablonu (kütüphaneden) söz anına, seçilen boyda; işaret klibi üst ize. Silme: sbclear.
    // ------------------------------------------------------------------
    // A: {id, key, vi, s, e, x, y (yazı ortası 0-1), m (boy çarpanı), writes}
    SC.emput = function (A) {
        var seq = MG.sbSeq(A.id), r, ti, fps = PR.fps(seq);
        A.fx = A.anim === "rise" ? "rise" : "";
        MG.lastTi = null; r = MG.sbPlace(A); ti = MG.lastTi;
        if (ti && (A.anim === "pop" || A.anim === "slam")) { SC.emin(ti, A.anim, fps, r.w); }
        if (ti && A.anim === "write") { SC.emwrite(ti, seq, A, fps, r.w); }
        if (ti && A.out) { SC.emout(ti, fps); }
        return r;
    };
    // Hızlı giriş: ilk 0,22 sn'de ölçek + opaklık. Yarım kalırsa yazı olduğu gibi durur
    SC.emin = function (ti, kind, fps, warns) {
        var m = PR.motion(ti), sc = m && PR.param(m, PR.N_SCALE, 1), op = PR.param(PR.comp(ti, "AE.ADBE Opacity"), PR.N_OP, 0), a = ti.start.seconds, d = Math.min(0.22, (ti.end.seconds - a) / 3), k = PR.keyFail, v, mt = function (x) { return PR.mt(ti, a + x); };
        if (!sc) { return; } v = Number(sc.getValue());
        try {
            if (kind === "slam") { PR.tween(sc, mt(0), mt(d), v * 1.6, v, "decel", false, fps); }
            else { PR.tween(sc, mt(0), mt(d * 0.65), v * 0.7, v * 1.06, "decel", false, fps); PR.tween(sc, mt(d * 0.65), mt(d), v * 1.06, v, "easy", false, fps); }
            if (op) { PR.tween(op, mt(0), mt(d * 0.5), 0, 100, "decel", false, fps); }
            if (PR.keyFail > k) { throw new Error("key"); }
        } catch (e) {
            try { sc.setTimeVarying(false); sc.setValue(v, true); } catch (e1) { }
            try { if (op) { op.setTimeVarying(false); op.setValue(100, true); } } catch (e2) { }
            warns.push("SB_FX");
        }
    };
    // El yazısı: yazı soldan sağa yazılarak açılır (Kırp efekti, sağ kenar keyframe'li). Efekt eklenemezse yumuşak giriş
    SC.FX_CROP = [["Crop", "Kırp", "Kırpma"], "AE.ADBE AECrop", /^(crop|kırp(ma)?)$/i];
    SC.emwrite = function (ti, seq, A, fps, warns) {
        var M = MG.man(String(A.key)), a = ti.start.seconds, L = ti.end.seconds - a, d = Math.min(0.55, L * 0.6), cw = Number(M && M.W) || 1920, half = Math.min(0.5, Number(A.tw) * 0.62 / cw), c = null, rt = null, fe, k = PR.keyFail;
        try {
            c = PR.addFx(seq, ti, SC.FX_CROP); rt = c && PR.param(c, ["Right", "Sağ"], 2); if (!rt) { throw new Error("crop"); }
            fe = PR.param(c, ["Edge Feather", "Kenar Yumuşatma", "Kenar Geçiş Yumuşatması", "Kenar Tüyü"], 5); if (fe) { try { fe.setValue(12, true); } catch (e0) { } }
            PR.tween(rt, PR.mt(ti, a), PR.mt(ti, a + d), (0.5 + half) * 100, (0.5 - half) * 100, "easy", false, fps); // yazının sol kenarından sağ kenarına
            PR.setKeys(rt, [[PR.mt(ti, a + d) + 1 / fps, 0]], PR.KI.LIN);
            if (PR.keyFail > k) { throw new Error("key"); }
        } catch (e) {
            if (rt) { try { rt.setTimeVarying(false); } catch (e1) { } try { rt.setValue(0, true); } catch (e2) { warns.push("SB_FX"); } }
            SC.emin(ti, "pop", fps, warns);
        }
    };
    // Son 0,2 sn'de sönme
    SC.emout = function (ti, fps) {
        var op = PR.param(PR.comp(ti, "AE.ADBE Opacity"), PR.N_OP, 0), b = ti.end.seconds, k = PR.keyFail; if (!op) { return; }
        try { PR.tween(op, PR.mt(ti, b - 0.2), PR.mt(ti, b), 100, 0, "decel", false, fps); if (PR.keyFail > k) { throw new Error("key"); } } catch (e) { try { op.setTimeVarying(false); op.setValue(100, true); } catch (e1) { } }
    };
    // İşaret klibi: yazının üstünde, aynı zamanda, ayrı izde. A: {id, path, vi, not, s, e, x, y (0-1), out}
    SC.emclip = function (A) {
        var seq = MG.sbSeq(A.id), f = new File(A.path), s = MG.sbSnap(seq, A.s), e = MG.sbSnap(seq, A.e), vi = Number(A.vi), tr, pi, i, c = null, nid = "", m, p, q, o;
        if (!f.exists) { throw new Fail("CLIP_MISSING", A.path); }
        tr = seq.videoTracks[vi]; if (!tr || vi === Number(A.not) || !PR.trackFree(tr, s + 0.001, e - s - 0.002)) { throw new Fail("SB_TRACK"); }
        pi = PR.importClip(f, false, PR.fps(seq)); if (!pi) { throw new Fail("CLIP_IMPORT", A.path); }
        try { tr.overwriteClip(pi, s); } catch (eO) { tr.overwriteClip(pi, PR.T(s).ticks); }
        for (i = 0; i < tr.clips.numItems; i++) { if (Math.abs(tr.clips[i].start.seconds - s) < 1.5 / PR.fps(seq)) { c = tr.clips[i]; } }
        if (!c) { throw new Fail("CLIP_IMPORT", A.path); }
        try { if (c.end.seconds > e + 0.001) { c.end = PR.T(e); } nid = String(c.nodeId); } catch (eE) { }
        m = PR.motion(c); p = m && PR.param(m, PR.N_POS, 0); q = m && PR.param(m, PR.N_SCALE, 1);
        if (!p) { throw new Fail("PR_NO_MOTION"); }
        o = p.getValue(); p.setValue(H.isArr(o) && PR.isPix(o) ? [Number(A.x) * Number(seq.frameSizeHorizontal), Number(A.y) * Number(seq.frameSizeVertical)] : [Number(A.x), Number(A.y)], true);
        if (q) { q.setValue(100, true); }
        if (A.out) { SC.emout(c, PR.fps(seq)); }
        return { id: nid };
    };
    var OPS = { emput: "emput", emclip: "emclip", sqinfo: "sqinfo", sqmake: "sqmake", sqopen: "sqopen", pjscan: "pjscan", pjgo: "pjgo", pjundo: "pjundo", scinfo: "info", scbegin: "begin", sccut: "cut", screm: "rem", scpack: "pack", scend: "end", scdel: "del", scmark: "mark", scgo: "go" }, prev = H.hook.mgt;
    H.hook.mgt = function (op, A) {
        if (!OPS[op]) { return prev(op, A); }
        return wrap(function () { return "OK|" + MG.str(SC[OPS[op]](A || {})); });
    };
    return function () { throw new Fail("UNKNOWN", "prtools"); };
});
