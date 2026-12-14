/* FLUX Maps — paylaşılan harita kütüphanesi (ES3).
 * Hem panel önizlemesi (js/maps.js, canvas) hem de After Effects tarafı (jsx/maps.jsx içine tools/maps-sync.js ile
 * AYNEN kopyalanır) bu kodu çalıştırır: projeksiyon, çerçeveleme, kırpma, sadeleştirme, mesafe ve zamanlama aynıdır,
 * böylece önizleme = AE çıktısı. BU DOSYAYI DEĞİŞTİRİNCE: node tools/maps-sync.js
 *
 * Veri: Natural Earth (public domain, naturalearthdata.com) — js/maps-data/*.js, tools/maps-build.js üretir.
 * Koordinatlar: [boylam, enlem] derece. Halkalar "polyline" kodlu (0.01° tamsayı farkları, ASCII 63–126).
 * Düz harita: Mercator (y aşağı, piksel). Küre: ortografik (arka yüzdeki noktalar kenar çemberine katlanır).
 * Kural: ES3 — let/const/ok fonksiyon yok, rezerve kelime özellik adı yok (ExtendScript).
 */
var FMAP = (function () {
    var PI = Math.PI, D2R = PI / 180, R2D = 180 / PI, RE = 6371.0088, MI = 0.621371192;
    var M = {};
    M.RE = RE;
    M.D2R = D2R;

    function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function wrap(d) { d = (d + 180) % 360; if (d < 0) { d += 360; } return d - 180; }
    M.clamp = clamp;
    M.wrap = wrap;

    // ---------------- Kodlama (Google polyline benzeri, tamsayı farkları) ----------------
    function encN(v) {
        v = v < 0 ? ~(v << 1) : (v << 1);
        var s = "";
        while (v >= 32) { s += String.fromCharCode((32 | (v & 31)) + 63); v = v >> 5; }
        return s + String.fromCharCode(v + 63);
    }
    M.enc = function (pts, sc) {
        var s = "", px = 0, py = 0, i, x, y;
        sc = sc || 100;
        for (i = 0; i < pts.length; i++) {
            x = Math.round(pts[i][0] * sc); y = Math.round(pts[i][1] * sc);
            if (i > 0 && x === px && y === py) { continue; }
            s += encN(x - px) + encN(y - py); px = x; py = y;
        }
        return s;
    };
    M.dec = function (s, sc) {
        var out = [], i = 0, n = s.length, x = 0, y = 0, k, c, sh, r, v;
        sc = sc || 100;
        while (i < n) {
            for (k = 0; k < 2; k++) {
                sh = 0; r = 0;
                do { c = s.charCodeAt(i++) - 63; r = r | ((c & 31) << sh); sh += 5; } while (c >= 32 && i < n);
                v = (r & 1) ? ~(r >> 1) : (r >> 1);
                if (k === 0) { x += v; } else { y += v; }
            }
            out.push([x / sc, y / sc]);
        }
        return out;
    };

    // ---------------- Küre: mesafe ve büyük daire ----------------
    M.hav = function (a, b) {
        var p1 = a[1] * D2R, p2 = b[1] * D2R, dp = p2 - p1, dl = (b[0] - a[0]) * D2R;
        var h = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
        return 2 * RE * Math.asin(Math.min(1, Math.sqrt(h)));
    };
    function xyz(p) { var l = p[0] * D2R, f = p[1] * D2R; return [Math.cos(f) * Math.cos(l), Math.cos(f) * Math.sin(l), Math.sin(f)]; }
    // Boylamları ardışık yap (±180 geçişinde sıçrama olmasın)
    M.unwrap = function (pts) {
        var out = [], i, lon;
        for (i = 0; i < pts.length; i++) {
            lon = pts[i][0];
            if (i > 0) { lon = out[i - 1][0] + wrap(lon - out[i - 1][0]); }
            out.push([lon, pts[i][1]]);
        }
        return out;
    };
    // a -> b büyük daire yayı, n parça (n + 1 nokta), boylamlar ardışık
    M.gc = function (a, b, n) {
        var A = xyz(a), B = xyz(b), d = A[0] * B[0] + A[1] * B[1] + A[2] * B[2], w = Math.acos(clamp(d, -1, 1)), out = [], i, f, s0, s1, x, y, z;
        if (w < 1e-9) { return M.unwrap([a, b]); }
        for (i = 0; i <= n; i++) {
            f = i / n; s0 = Math.sin((1 - f) * w) / Math.sin(w); s1 = Math.sin(f * w) / Math.sin(w);
            x = s0 * A[0] + s1 * B[0]; y = s0 * A[1] + s1 * B[1]; z = s0 * A[2] + s1 * B[2];
            out.push([Math.atan2(y, x) * R2D, Math.atan2(z, Math.sqrt(x * x + y * y)) * R2D]);
        }
        out[0] = [a[0], a[1]]; out[n] = [b[0], b[1]];
        return M.unwrap(out);
    };
    // Mesafe yazısı: 8.060 km (tr) / 8,060 km (en); mil seçilirse mi
    M.fmtNum = function (v, lang) {
        var s = String(Math.round(Math.abs(v))), o = "", i, sep = lang === "en" ? "," : ".";
        for (i = 0; i < s.length; i++) { if (i > 0 && (s.length - i) % 3 === 0) { o += sep; } o += s.charAt(i); }
        return (v < 0 ? "-" : "") + o;
    };
    M.dist = function (km, unit) { return unit === "mi" ? km * MI : km; };
    M.fmtDist = function (km, unit, lang) { return M.fmtNum(M.dist(km, unit), lang) + (unit === "mi" ? " mi" : " km"); };

    // ---------------- Mercator ----------------
    function mY(lat) { lat = clamp(lat, -85, 85) * D2R; return Math.log(Math.tan(PI / 4 + lat / 2)); }
    function mLat(y) { return (2 * Math.atan(Math.exp(y)) - PI / 2) * R2D; }
    M.mY = mY;
    M.mLat = mLat;
    // v: { l0: merkez boylam, y0: merkez Mercator y, k: piksel / radyan, cx, cy }
    M.view = function (l0, y0, k, W, H) { return { l0: l0, y0: y0, k: k, W: W, H: H, cx: W / 2, cy: H / 2, lat0: mLat(y0) }; };
    // lon zaten görünümün çerçevesinde (ardışık) olmalı
    M.px = function (v, lon, lat) { return [v.cx + v.k * (lon - v.l0) * D2R, v.cy - v.k * (mY(lat) - v.y0)]; };
    // tek nokta: en yakın kopyaya sar
    M.pt = function (v, lon, lat) { return M.px(v, v.l0 + wrap(lon - v.l0), lat); };
    M.inv = function (v, x, y) { return [wrap(v.l0 + (x - v.cx) / v.k * R2D), mLat(v.y0 - (y - v.cy) / v.k)]; };
    // Görünümün km ölçeği (merkezde, km / piksel)
    M.kmPx = function (v) { return RE * Math.cos(v.lat0 * D2R) / v.k; };

    // Boylam listesinin en dar dairesel aralığı: [batı, doğu] (doğu > batı olabilir, ör. 170..190)
    M.lonRange = function (lons) {
        var a = [], i, gap = -1, gi = 0, d;
        for (i = 0; i < lons.length; i++) { a.push(wrap(lons[i])); }
        if (!a.length) { return [0, 0]; }
        a.sort(function (x, y) { return x - y; });
        for (i = 0; i < a.length; i++) {
            d = (i === a.length - 1) ? a[0] + 360 - a[i] : a[i + 1] - a[i];
            if (d > gap) { gap = d; gi = i; }
        }
        var w = a[(gi + 1) % a.length], e = a[gi];
        if (e < w) { e += 360; }
        return [w, e];
    };
    // bb = [batı, güney, doğu, kuzey] (doğu >= batı, ardışık); minKm: en dar kenarın en az kaç km görüneceği
    M.fit = function (bb, W, H, pad, minKm) {
        var lc = (bb[0] + bb[2]) / 2, yS = mY(bb[1]), yN = mY(bb[3]), yc = (yS + yN) / 2;
        var dx = Math.max((bb[2] - bb[0]) * D2R, 1e-6), dy = Math.max(yN - yS, 1e-6);
        var mk = (minKm || 0) / RE / Math.max(0.05, Math.cos(mLat(yc) * D2R));
        dx = Math.max(dx, mk); dy = Math.max(dy, mk);
        // en uzak hâl: dünya ekranın genişliğini doldurur (daha küçük görünmesin)
        var k = Math.max(Math.min(W * (1 - 2 * pad) / dx, H * (1 - 2 * pad) / dy), W / (2 * PI));
        if (k * (mY(85) - yc) < H / 2) { yc = mY(85) - H / 2 / k; }
        if (k * (yc - mY(-85)) < H / 2) { yc = mY(-85) + H / 2 / k; }
        return M.view(lc, yc, k, W, H);
    };

    // ---------------- Geometri ----------------
    // Sutherland–Hodgman: çokgeni eksen hizalı dikdörtgene kırp
    M.clip = function (poly, x0, y0, x1, y1) {
        var E = [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]], e, i, out = poly, inp, prev, cur, ci, pi, ax, lim, sg, t;
        for (e = 0; e < 4; e++) {
            ax = E[e][0]; lim = E[e][1]; sg = E[e][2]; inp = out; out = [];
            if (!inp.length) { break; }
            prev = inp[inp.length - 1];
            for (i = 0; i < inp.length; i++) {
                cur = inp[i]; ci = (cur[ax] - lim) * sg >= 0; pi = (prev[ax] - lim) * sg >= 0;
                if (ci !== pi) {
                    t = (lim - prev[ax]) / (cur[ax] - prev[ax]);
                    out.push([prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t]);
                }
                if (ci) { out.push(cur); }
                prev = cur;
            }
        }
        return out;
    };
    // Douglas–Peucker (yığınla; ExtendScript'te derin özyineleme yok). closed: halka
    M.dp = function (pts, tol, closed) {
        var n = pts.length, keep = [], st = [], i, a, b, dmax, idx, dx, dy, L, d, out = [];
        if (n < 3 || tol <= 0) { return pts.slice(0); }
        for (i = 0; i < n; i++) { keep.push(false); }
        var last = n - 1;
        if (closed) {
            // halkayı en uzak iki noktadan böl
            var far = 0, fd = -1;
            for (i = 1; i < n; i++) { dx = pts[i][0] - pts[0][0]; dy = pts[i][1] - pts[0][1]; d = dx * dx + dy * dy; if (d > fd) { fd = d; far = i; } }
            keep[0] = true; keep[far] = true;
            st.push([0, far]); st.push([far, last]);
            keep[last] = true;
        } else { keep[0] = true; keep[last] = true; st.push([0, last]); }
        var t2 = tol * tol;
        while (st.length) {
            var s = st.pop(); a = s[0]; b = s[1];
            if (b - a < 2) { continue; }
            dx = pts[b][0] - pts[a][0]; dy = pts[b][1] - pts[a][1]; L = dx * dx + dy * dy; dmax = -1; idx = -1;
            for (i = a + 1; i < b; i++) {
                var ex = pts[i][0] - pts[a][0], ey = pts[i][1] - pts[a][1];
                if (L > 0) {
                    var u = (ex * dx + ey * dy) / L;
                    if (u < 0) { u = 0; } else if (u > 1) { u = 1; }
                    var qx = ex - u * dx, qy = ey - u * dy;
                    d = qx * qx + qy * qy;
                } else { d = ex * ex + ey * ey; }
                if (d > dmax) { dmax = d; idx = i; }
            }
            if (dmax > t2) { keep[idx] = true; st.push([a, idx]); st.push([idx, b]); }
        }
        for (i = 0; i < n; i++) { if (keep[i]) { out.push(pts[i]); } }
        if (closed && out.length > 2 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) { out.pop(); }
        return out;
    };
    M.area = function (p) {
        var a = 0, i, j;
        for (i = 0, j = p.length - 1; i < p.length; j = i++) { a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]); }
        return Math.abs(a / 2);
    };
    M.bounds = function (p) {
        var b = [1e18, 1e18, -1e18, -1e18], i;
        for (i = 0; i < p.length; i++) {
            if (p[i][0] < b[0]) { b[0] = p[i][0]; } if (p[i][0] > b[2]) { b[2] = p[i][0]; }
            if (p[i][1] < b[1]) { b[1] = p[i][1]; } if (p[i][1] > b[3]) { b[3] = p[i][1]; }
        }
        return b;
    };
    function hit(a, b) { return a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1]; }

    // Panel: halkaları gereken bölgeye (boylam/enlem kutusu, doğu > 180 olabilir) kopyala + kırp + sadeleştir.
    // rings: [[lon,lat]...] listesi; dönen halkalar kutunun çerçevesinde (ardışık boylam)
    M.cut = function (rings, nb, tol) {
        var out = [], r, s, ring, b, j, q, sh;
        for (r = 0; r < rings.length; r++) {
            ring = M.unwrap(rings[r]);
            b = M.bounds(ring);
            for (s = -1; s <= 1; s++) {
                sh = s * 360;
                if (!hit([b[0] + sh, b[1], b[2] + sh, b[3]], nb)) { continue; }
                q = [];
                for (j = 0; j < ring.length; j++) { q.push([ring[j][0] + sh, ring[j][1]]); }
                if (b[0] + sh < nb[0] || b[2] + sh > nb[2] || b[1] < nb[1] || b[3] > nb[3]) { q = M.clip(q, nb[0], nb[1], nb[2], nb[3]); }
                if (tol > 0) { q = M.dp(q, tol, true); }
                if (q.length >= 3) { out.push(q); }
            }
        }
        return out;
    };
    // AE / önizleme: lon/lat halkalarını ekrana yansıt, görünür alana kırp, piksel toleransıyla sadeleştir
    // o: { pad: kenar payı px, tol: px, min: en küçük alan px² }  -> [[x,y]...] listesi
    M.screen = function (v, rings, o) {
        var pad = o.pad === undefined ? 40 : o.pad, tol = o.tol === undefined ? 0.7 : o.tol, mn = o.min === undefined ? 2 : o.min;
        var x0 = -pad, y0 = -pad, x1 = v.W + pad, y1 = v.H + pad, out = [], r, j, q, b;
        for (r = 0; r < rings.length; r++) {
            q = [];
            for (j = 0; j < rings[r].length; j++) { q.push(M.px(v, rings[r][j][0], rings[r][j][1])); }
            b = M.bounds(q);
            if (!hit(b, [x0, y0, x1, y1])) { continue; }
            if (b[0] < x0 || b[2] > x1 || b[1] < y0 || b[3] > y1) { q = M.clip(q, x0, y0, x1, y1); }
            if (q.length < 3) { continue; }
            q = M.dp(q, tol, true);
            if (q.length < 3 || M.area(q) < mn) { continue; }
            out.push(q);
        }
        return out;
    };
    M.count = function (rings) { var n = 0, i; for (i = 0; i < rings.length; i++) { n += rings[i].length; } return n; };

    // ---------------- Ortografik küre ----------------
    // g: { l: merkez boylam, p: merkez enlem, R: yarıçap px }, cx, cy -> [x, y, z]; z < 0 arka yüz (kenara katlanır)
    M.ortho = function (g, cx, cy, lon, lat) {
        var l = (lon - g.l) * D2R, p = lat * D2R, p0 = g.p * D2R, cl = Math.cos(p), sp = Math.sin(p0), cp = Math.cos(p0);
        var x = cl * Math.sin(l), y = cp * Math.sin(p) - sp * cl * Math.cos(l), z = sp * Math.sin(p) + cp * cl * Math.cos(l);
        if (z < 0) { var m = Math.sqrt(x * x + y * y) || 1; x = x / m; y = y / m; }
        return [cx + g.R * x, cy - g.R * y, z];
    };

    // ---------------- Yumuşatma (ifadelerle birebir aynı) ----------------
    M.EZ = "function E(u){u=Math.min(1,Math.max(0,u));return u<0.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;}" +
        "function O(u){u=Math.min(1,Math.max(0,u));return 1-Math.pow(1-u,3);}" +
        "function B(u){u=Math.min(1,Math.max(0,u));var c=1.70158;return 1+(c+1)*Math.pow(u-1,3)+c*Math.pow(u-1,2);}";
    M.E = function (u) { u = clamp(u, 0, 1); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
    M.O = function (u) { u = clamp(u, 0, 1); return 1 - Math.pow(1 - u, 3); };
    M.B = function (u) { u = clamp(u, 0, 1); var c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };

    // ---------------- Stiller ----------------
    // bg: arka plan / uzay, sea: deniz, land(2,3): kara (uydu benzeri stilde kurak / kutup tonları), line: sınır,
    // grid: ızgara, acc: ülke vurgusu, pin, route: rota, ink: yazı, box: etiket kutusu
    M.STY = {
        dark:  { bg: "#07090C", sea: "#0F151C", land: "#222B35", land2: "#222B35", land3: "#222B35", line: "#3D4A5A", grid: "#1A232D", acc: "#5AC8FA", pin: "#FF5A5F", route: "#5AC8FA", ink: "#F2F5F8", box: "#141A21" },
        light: { bg: "#E6ECF2", sea: "#D6E2EC", land: "#FFFFFF", land2: "#FFFFFF", land3: "#FFFFFF", line: "#B3C0CC", grid: "#C7D3DE", acc: "#2F6BFF", pin: "#E8414A", route: "#2F6BFF", ink: "#14181D", box: "#FFFFFF" },
        flux:  { bg: "#050606", sea: "#0B0D0D", land: "#1A1E1B", land2: "#1A1E1B", land3: "#1A1E1B", line: "#3B4530", grid: "#141814", acc: "#ACDB3C", pin: "#ACDB3C", route: "#ACDB3C", ink: "#F4F7EC", box: "#111212" },
        paper: { bg: "#E2D4B5", sea: "#D3C49F", land: "#F2E8CF", land2: "#F2E8CF", land3: "#F2E8CF", line: "#8C7A5B", grid: "#BFAE88", acc: "#B5452B", pin: "#B5452B", route: "#7A2E1D", ink: "#3B2F22", box: "#F7EFDA" },
        sat:   { bg: "#02050A", sea: "#0A2340", land: "#3E5B33", land2: "#9C8A5C", land3: "#C9D3D6", line: "#5E7650", grid: "#12304F", acc: "#FFD24A", pin: "#FF4B3E", route: "#FFD24A", ink: "#FFFFFF", box: "#0B1622" }
    };
    M.STYLES = ["dark", "light", "flux", "paper", "sat"];
    // Özel stil: bir hazır stilin kopyası + kullanıcının seçtiği renkler (panel "Özel"; AE'de Kontrol'deki Color Control'ler)
    // c: { base, bg, sea, land, line, route, ink, acc, pin } (#RRGGBB). Geçersiz/eksik renk: taban stilinki.
    M.CUST = ["land", "sea", "line", "route", "ink", "acc", "bg"];
    M.hex = function (v) { var s = String(v || ""); return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : ""; };
    M.style = function (key, c) {
        var k, base, o = {}, i, v;
        if (key !== "custom" || !c || typeof c !== "object") { return M.STY[key] || M.STY.dark; }
        base = M.STY[c.base] || M.STY.dark;
        for (k in base) { if (base.hasOwnProperty(k)) { o[k] = base[k]; } }
        for (i = 0; i < M.CUST.length; i++) { v = M.hex(c[M.CUST[i]]); if (v) { o[M.CUST[i]] = v; } }
        v = M.hex(c.pin); o.pin = v || o.acc;
        // kara rengi değiştiyse bantlar (kurak / kutup) da aynı renge iner
        if (o.land !== base.land) { o.land2 = o.land; o.land3 = o.land; }
        return o;
    };
    // stil kurak / kutup bantlarını ayrı renklendiriyor mu (uydu-benzeri)
    M.bands = function (s) { return !!s && (s.land2 !== s.land || s.land3 !== s.land); };
    // Uydu benzeri stil: kurak (1) ve kutup (2) bant ülkeleri; diğerleri 0
    var ARID = " SAU EGY LBY DZA MRT MLI NER TCD SDN ESH OMN YEM ARE QAT KWT IRQ JOR IRN AFG TKM UZB MNG AUS NAM BWA SYR ISR PSE BHR DJI SOM ERI TUN MAR KAZ ";
    var POLAR = " ATA GRL ISL SJM ATF HMD SGS FLK ";
    M.band = function (iso) { iso = " " + iso + " "; if (POLAR.indexOf(iso) >= 0) { return 2; } if (ARID.indexOf(iso) >= 0) { return 1; } return 0; };

    // ---------------- Sahneler ----------------
    // A: varsayılan "Animasyon Süresi" (sn); pad: kenar payı; min: en dar görünür km
    M.SCN = {
        globe:   { A: 3.6, pad: 0.16, min: 1400 },
        country: { A: 1.8, pad: 0.12, min: 350 },
        pin:     { A: 0.9, pad: 0.24, min: 1100 },
        route:   { A: 2.6, pad: 0.16, min: 450 },
        fly:     { A: 2.2, pad: 0.22, min: 260 }
    };
    M.SCENES = ["globe", "country", "pin", "route", "fly"];
    function locBB(L) {
        if (L.bb) { return [L.bb[0], L.bb[1], L.bb[2], L.bb[3]]; }
        return [L.lon, L.lat, L.lon, L.lat];
    }
    // Sahnenin kapsadığı bölge (en-boy oranından bağımsız): { bb, min, pad, arc }
    M.region = function (P) {
        var id = P.id, S = M.SCN[id] || M.SCN.pin, L = P.locs || [], i, bb, arc = null, lons = [], s = 90, n = -90, b;
        if (!L.length) { return { bb: [-180, -60, 180, 75], min: 0, pad: 0.02, arc: null }; }
        if (id === "globe" || id === "country") {
            bb = locBB(L[0]);
        } else if (id === "route" && L.length > 1) {
            arc = M.route(L);
            b = M.bounds(arc.ll);
            bb = b;
        } else {
            for (i = 0; i < L.length; i++) {
                b = locBB(L[i]);
                lons.push(b[0]); lons.push(b[2]);
                if (b[1] < s) { s = b[1]; } if (b[3] > n) { n = b[3]; }
            }
            var lr = M.lonRange(lons);
            bb = [lr[0], s, lr[1], n];
        }
        // tek nokta (şehir) çerçevesi sahnenin en dar km'sine göre; ülke kendi kutusuyla
        return { bb: bb, min: S.min, pad: S.pad, arc: arc };
    };
    // Rota: ardışık konumlar arası büyük daire, kısa bacaklarda hafif kavis (ekranda) -> { ll: [[lon,lat]], legs: [km], idx: [bacak başı nokta no] }
    M.route = function (L) {
        var ll = [], legs = [], idx = [0], i, seg, j, n;
        for (i = 0; i < L.length - 1; i++) {
            var a = [L[i].lon, L[i].lat], b = [L[i + 1].lon, L[i + 1].lat];
            if (ll.length) { a[0] = ll[ll.length - 1][0]; b[0] = a[0] + wrap(b[0] - a[0]); }
            var km = M.hav(a, b);
            n = Math.max(8, Math.min(96, Math.round(km / 60)));
            seg = M.gc(a, b, n);
            if (ll.length) { var off = ll[ll.length - 1][0] - seg[0][0]; for (j = 0; j < seg.length; j++) { seg[j][0] += off; } }
            for (j = ll.length ? 1 : 0; j < seg.length; j++) { ll.push(seg[j]); }
            legs.push(km);
            idx.push(ll.length - 1);
        }
        return { ll: ll, legs: legs, idx: idx };
    };
    // Görünüm (komp boyutu W x H): sahne bölgesini sığdır
    M.frame = function (P, W, H) {
        var g = M.region(P);
        return M.fit(g.bb, W, H, g.pad, g.min);
    };
    // Panelin AE'ye göndereceği kutu: bölgenin kare genişletilmişi (9:16 ile 16:9 arasındaki her oranı kapsar)
    M.need = function (P) {
        var g = M.region(P), bb = g.bb, lc = (bb[0] + bb[2]) / 2, yS = mY(bb[1]), yN = mY(bb[3]), yc = (yS + yN) / 2;
        var mk = (g.min || 0) / RE / Math.max(0.05, Math.cos(mLat(yc) * D2R));
        var h = Math.max((bb[2] - bb[0]) * D2R, yN - yS, mk) / (1 - 2 * g.pad) / 2;
        h = h * (P.id === "fly" ? 3.4 : 1.9);
        h = Math.min(h, PI * 1.05);
        var hd = h * R2D;
        return { bb: [lc - hd, mLat(yc - h), lc + hd, mLat(yc + h)], lod: hd > 40 ? "110" : "50", span: hd * 2 };
    };
    // Ekran halkalarının sadeleştirme toleransı (derece) — kutunun genişliğine göre
    M.tolDeg = function (span) { return Math.max(0.004, span / 2600); };

    // ---------------- Zamanlama (önizleme + AE ifadeleri) ----------------
    // Küre: sürücü [boylam, enlem, yarıçap] -> zaman t, süre A. G: { l0, p0, R0, l1, p1, R1 }
    M.globeAt = function (G, t, A) {
        var u = M.E(t / (A * 0.72)), w = M.E((t - A * 0.12) / (A * 0.88));
        return { l: G.l0 + (G.l1 - G.l0) * u, p: G.p0 + (G.p1 - G.p0) * u, R: G.R0 * Math.pow(G.R1 / G.R0, w) };
    };
    // ifade metni (aynı formül): Kontrol'deki Animasyon Süresi'ni okur
    M.globeExpr = function (G) {
        return M.EZ + "var A=Math.max(0.1,thisComp.layer(\"Kontrol\").effect(\"Animasyon Süresi\")(1));" +
            "var u=E(time/(A*0.72)),w=E((time-A*0.12)/(A*0.88));" +
            "[" + G.l0 + "+(" + G.l1 + "-(" + G.l0 + "))*u," + G.p0 + "+(" + G.p1 + "-(" + G.p0 + "))*u," + G.R0 + "*Math.pow(" + (G.R1 / G.R0) + ",w)]";
    };
    // küre -> düz harita geçişi (0..1); ifade metni kendi kendine yeten bir çağrıdır (başka ifadenin içine gömülebilir)
    M.globeMix = function (t, A) { return M.E((t - A * 0.86) / (A * 0.14)); };
    M.globeMixExpr = function (inv) {
        return "(function(){" + M.EZ + "var A=Math.max(0.1,thisComp.layer(\"Kontrol\").effect(\"Animasyon Süresi\")(1));var m=E((time-A*0.86)/(A*0.14));return " + (inv ? "(1-m)*100" : "m*100") + ";})()";
    };
    // Küre başlangıcı (hedef çerçeveden geriye)
    M.globeSetup = function (v, W, H) {
        var p1 = v.lat0, R1 = v.k / Math.max(0.05, Math.cos(p1 * D2R)), R0 = Math.min(W, H) * 0.4;
        if (R1 < R0) { R0 = R1 * 0.8; }
        return { l0: Math.round((v.l0 - 75) * 100) / 100, p0: Math.round(clamp(p1 * 0.35, -25, 25) * 100) / 100, R0: Math.round(R0 * 100) / 100,
            l1: Math.round(v.l0 * 1e4) / 1e4, p1: Math.round(p1 * 1e4) / 1e4, R1: Math.round(R1 * 100) / 100 };
    };
    // Konum pinleri / etiketlerin başlama zamanları (sn)
    M.pinT = function (id, i, A, n, legT) {
        if (id === "globe") { return A; }
        if (id === "country") { return 0.2 + A * 0.7; }
        if (id === "pin") { return 0.3 + i * 0.45; }
        if (id === "route") { return i === 0 ? 0.15 : 0.4 + A * (legT ? legT[i] : i / Math.max(1, n - 1)); }
        if (id === "fly") { return M.flyT(i, A) - 0.15; }
        return 0;
    };
    // Kamera uçuşu: i. noktaya varış zamanı (0. nokta: giriş sonu)
    M.FLY_IN = 1.2;
    M.FLY_HOLD = 0.7;
    M.flyT = function (i, A) { return M.FLY_IN + i * (A + M.FLY_HOLD); };
    // Sahne uzunluğu (sn)
    M.length = function (P, A) {
        var n = (P.locs || []).length;
        if (P.id === "globe") { return A + 2.6; }
        if (P.id === "country") { return A + 3; }
        if (P.id === "pin") { return 0.3 + Math.max(0, n - 1) * 0.45 + A + 3.2; }
        if (P.id === "route") { return 0.4 + A + 2.8; }
        if (P.id === "fly") { return M.flyT(Math.max(0, n - 1), A) + 2.2; }
        return 6;
    };
    // Rota ilerlemesi: zaman -> 0..1 (yay uzunluğu)
    M.routeU = function (t, A) { return M.E((t - 0.4) / A); };
    // Polyline üzerinde yay uzunluğu oranına göre nokta + açı. pts ekran noktaları
    M.along = function (pts, u) {
        var L = [0], i, tot = 0, dx, dy;
        for (i = 1; i < pts.length; i++) { dx = pts[i][0] - pts[i - 1][0]; dy = pts[i][1] - pts[i - 1][1]; tot += Math.sqrt(dx * dx + dy * dy); L.push(tot); }
        var d = clamp(u, 0, 1) * tot;
        for (i = 1; i < pts.length; i++) {
            if (L[i] >= d || i === pts.length - 1) {
                var f = L[i] > L[i - 1] ? (d - L[i - 1]) / (L[i] - L[i - 1]) : 0;
                dx = pts[i][0] - pts[i - 1][0]; dy = pts[i][1] - pts[i - 1][1];
                return [pts[i - 1][0] + dx * f, pts[i - 1][1] + dy * f, Math.atan2(dy, dx) * R2D, tot];
            }
        }
        return [pts[0][0], pts[0][1], 0, tot];
    };
    M.plen = function (pts) { return M.along(pts, 1)[3]; };
    // ifade metinleri (M.along / M.kmAt ile aynı algoritma)
    M.ALX = "function AL(p,u){var L=[0],t=0,i,dx,dy;for(i=1;i<p.length;i++){dx=p[i][0]-p[i-1][0];dy=p[i][1]-p[i-1][1];t+=Math.sqrt(dx*dx+dy*dy);L.push(t);}" +
        "var d=Math.min(1,Math.max(0,u))*t;for(i=1;i<p.length;i++){if(L[i]>=d||i==p.length-1){var f=L[i]>L[i-1]?(d-L[i-1])/(L[i]-L[i-1]):0;dx=p[i][0]-p[i-1][0];dy=p[i][1]-p[i-1][1];" +
        "return [p[i-1][0]+dx*f,p[i-1][1]+dy*f,Math.atan2(dy,dx)*180/Math.PI];}}return [p[0][0],p[0][1],0];}";
    M.KMX = "function KM(fr,km,u){for(var i=1;i<fr.length;i++){if(u<=fr[i]||i==fr.length-1){var f=fr[i]>fr[i-1]?(u-fr[i-1])/(fr[i]-fr[i-1]):1;f=Math.min(1,Math.max(0,f));return km[i-1]+(km[i]-km[i-1])*f;}}return 0;}" +
        "function NUM(v,sep){var s=String(Math.round(Math.abs(v))),o='',i;for(i=0;i<s.length;i++){if(i>0&&(s.length-i)%3==0){o+=sep;}o+=s.charAt(i);}return o;}";
    // Kısa rotalarda ekranda kavis: büyük daire yayı neredeyse düzse dik yönde sinüs kabartma ekle
    M.bulge = function (pts) {
        var n = pts.length, a = pts[0], b = pts[n - 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy), i, dev = 0, sgn = 0, out = [];
        if (L < 1 || n < 3) { return pts; }
        var nx = -dy / L, ny = dx / L;
        for (i = 0; i < n; i++) { var d = (pts[i][0] - a[0]) * nx + (pts[i][1] - a[1]) * ny; if (Math.abs(d) > Math.abs(dev)) { dev = d; } }
        var want = L * 0.12;
        if (Math.abs(dev) >= want) { return pts; }
        sgn = dev !== 0 ? (dev > 0 ? 1 : -1) : (ny < 0 ? 1 : -1); // düz ise yukarı doğru
        var add = (want - Math.abs(dev)) * sgn, L0 = [0], tot = 0;
        for (i = 1; i < n; i++) { tot += Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2)); L0.push(tot); }
        for (i = 0; i < n; i++) { var s = Math.sin(PI * (tot > 0 ? L0[i] / tot : 0)) * add; out.push([pts[i][0] + nx * s, pts[i][1] + ny * s]); }
        return out;
    };
    // Rota ekran yolu: bacak bacak kavis; dönüş: { pts, fr: [her konumun yay oranı], km: [birikimli km] }
    M.routeScreen = function (v, r) {
        var pts = [], fr = [0], km = [0], i, j, a, b, seg, acc = 0;
        for (i = 0; i < r.legs.length; i++) {
            seg = [];
            for (j = r.idx[i]; j <= r.idx[i + 1]; j++) { seg.push(M.px(v, r.ll[j][0], r.ll[j][1])); }
            seg = M.bulge(seg);
            for (j = pts.length ? 1 : 0; j < seg.length; j++) { pts.push(seg[j]); }
            fr.push(pts.length - 1);
            acc += r.legs[i]; km.push(acc);
        }
        var L = [0], tot = 0;
        for (i = 1; i < pts.length; i++) { tot += Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2)); L.push(tot); }
        for (i = 0; i < fr.length; i++) { fr[i] = tot > 0 ? L[fr[i]] / tot : 0; }
        return { pts: pts, fr: fr, km: km };
    };
    // yay oranı -> km (bacak içinde doğrusal)
    M.kmAt = function (fr, km, u) {
        var i;
        for (i = 1; i < fr.length; i++) { if (u <= fr[i] || i === fr.length - 1) { var f = fr[i] > fr[i - 1] ? (u - fr[i - 1]) / (fr[i] - fr[i - 1]) : 1; return km[i - 1] + (km[i] - km[i - 1]) * clamp(f, 0, 1); } }
        return 0;
    };
    // Izgara adımı (derece): görünür boylam genişliğine göre
    M.gridStep = function (v) {
        var span = v.W / v.k * R2D, S = [1, 2, 5, 10, 15, 30], i;
        for (i = 0; i < S.length; i++) { if (span / S[i] <= 9) { return S[i]; } }
        return 30;
    };
    // Mercator ızgarası: düz çizgiler [[x0,y0],[x1,y1]] (pad dahil kırpılmış)
    M.grid = function (v, pad) {
        var st = M.gridStep(v), out = [], lonL = v.l0 + (-pad - v.cx) / v.k * R2D, lonR = v.l0 + (v.W + pad - v.cx) / v.k * R2D, l, la, y;
        var latT = clamp(mLat(v.y0 + (v.cy + pad) / v.k), -85, 85), latB = clamp(mLat(v.y0 - (v.H + pad - v.cy) / v.k), -85, 85);
        for (l = Math.ceil(lonL / st) * st; l <= lonR; l += st) { var x = v.cx + v.k * (l - v.l0) * D2R; out.push([[x, Math.max(-pad, v.cy - v.k * (mY(latT) - v.y0))], [x, Math.min(v.H + pad, v.cy - v.k * (mY(latB) - v.y0))]]); }
        for (la = Math.ceil(latB / st) * st; la <= latT; la += st) { y = v.cy - v.k * (mY(la) - v.y0); out.push([[-pad, y], [v.W + pad, y]]); }
        return out;
    };

    // ---------------- Arama (yalnız panel kullanır; ES3 olduğu için burada) ----------------
    // Türkçe + aksan duyarsız: İ/I/ı -> i, ş -> s, ğ -> g, ü -> u, ö -> o, ç -> c, diğer aksanlar atılır
    var FOLD = { "ı": "i", "İ": "i", "I": "i", "ş": "s", "Ş": "s", "ğ": "g", "Ğ": "g", "ü": "u", "Ü": "u", "ö": "o", "Ö": "o", "ç": "c", "Ç": "c",
        "â": "a", "à": "a", "á": "a", "ä": "a", "ã": "a", "å": "a", "ā": "a", "ą": "a", "æ": "ae", "é": "e", "è": "e", "ê": "e", "ë": "e", "ę": "e", "ė": "e", "ě": "e",
        "î": "i", "ï": "i", "í": "i", "ì": "i", "ī": "i", "ó": "o", "ò": "o", "ô": "o", "õ": "o", "ø": "o", "ő": "o", "œ": "oe", "ú": "u", "ù": "u", "û": "u", "ū": "u", "ű": "u", "ů": "u",
        "ñ": "n", "ń": "n", "ň": "n", "ć": "c", "č": "c", "ś": "s", "š": "s", "ș": "s", "ž": "z", "ź": "z", "ż": "z", "ł": "l", "ď": "d", "đ": "d", "ť": "t", "ț": "t", "ř": "r", "ý": "y", "ÿ": "y", "ß": "ss", "ð": "d", "þ": "th" };
    M.norm = function (s) {
        s = String(s || "");
        var o = "", i, c, f;
        for (i = 0; i < s.length; i++) {
            c = s.charAt(i);
            f = FOLD[c];
            if (f === undefined) { f = FOLD[c.toLowerCase()]; }
            o += f !== undefined ? f : c.toLowerCase();
        }
        // ASCII kaçış: ExtendScript BOM'suz dosyayı Windows kod sayfasıyla (1252/1254) okursa ham birleşik işaretler
        // "[Ì€-Í¯]" olur, aralık ters düşer ve tüm maps.jsx SyntaxError ile hiç yüklenmez.
        return o.replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").replace(/^ +| +$/g, "");
    };
    // "41.01, 28.97" / "41.01 28.97" / "41°N 29°E" / "41K 29D" -> [lon, lat] ya da null (ilk sayı enlem)
    M.parseLL = function (s) {
        s = String(s || "").toUpperCase();
        // ondalık virgül ("41,01 28,97"): sayılar boşlukla ayrılmışsa virgül ondalıktır
        if (/\d,\d+\s+-?\d/.test(s) && s.indexOf(".") < 0) { s = s.replace(/(\d),(\d)/g, "$1.$2"); }
        var m = s.match(/(-?\d+(?:\.\d+)?)\s*°?\s*([NSKGEWDB]?)[\s;,\/]+(-?\d+(?:\.\d+)?)\s*°?\s*([NSKGEWDB]?)/);
        if (!m) { return null; }
        var a = parseFloat(m[1]), b = parseFloat(m[3]), ha = m[2], hb = m[4];
        if ((ha === "E" || ha === "W" || ha === "D" || ha === "B") && (hb === "N" || hb === "S" || hb === "K" || hb === "G" || !hb)) { var t = a; a = b; b = t; var th = ha; ha = hb; hb = th; }
        if (ha === "S" || ha === "G") { a = -Math.abs(a); }
        if (hb === "W" || hb === "B") { b = -Math.abs(b); }
        if (!(a >= -90 && a <= 90 && b >= -180 && b <= 180)) { return null; }
        return [b, a];
    };
    return M;
})();
