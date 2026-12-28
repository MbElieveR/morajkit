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
    // Kisa mesafe (sokak olcegi, metre): 850 m / 1,2 km / 12 km (tr ondalik virgul); mil: 0.5 mi / 850 ft
    M.fmtM = function (m, unit, lang) {
        var dec = lang === "en" ? "." : ",", r, k;
        m = Math.abs(Number(m) || 0);
        if (unit === "mi") {
            k = m / 1609.344;
            if (k < 0.1) { return M.fmtNum(Math.round(m * 3.28084 / 10) * 10, lang) + " ft"; }
            return (k < 10 ? String(Math.round(k * 10) / 10).replace(".", dec) : M.fmtNum(k, lang)) + " mi";
        }
        r = m < 100 ? Math.round(m) : Math.round(m / 10) * 10;
        if (r < 1000) { return r + " m"; }
        k = m / 1000;
        return (k < 10 ? String(Math.round(k * 10) / 10).replace(".", dec) : M.fmtNum(k, lang)) + " km";
    };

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
        fly:     { A: 2.2, pad: 0.22, min: 260 },
        street:  { A: 2.4, pad: 0, min: 0 }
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
        // v5.4 Dünya Yakınlaşma hedefi: P.zb (sığdırılacak kutu) / P.zm (en dar görünen km) sahnenin varsayılanını ezer
        if (P.zb && P.zb.length === 4) { bb = [P.zb[0], P.zb[1], P.zb[2], P.zb[3]]; }
        // tek nokta (şehir) çerçevesi sahnenin en dar km'sine göre; ülke kendi kutusuyla
        return { bb: bb, min: P.zm > 0 ? P.zm : S.min, pad: S.pad, arc: arc };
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
        h = h * (P.id === "fly" ? 3.4 : (P.zx > 0 ? P.zx : 1.9));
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
        if (P.id === "street") { return P.len || M.streetLen(A); }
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

    // ================= Sokak / Yer (OpenStreetMap) =================
    // Panel: Overpass yanitini (out geom) yerel duzleme (metre, x dogu, y GUNEY = ekran yonu) cevirir, kutuya kirpar,
    // sadelestirir, ayni siniftaki yollari uc uca birlestirir ve kodlar (osmParse + osmPack). AE ve onizleme ayni
    // M.street ile metreyi kompozisyon pikseline cevirir, nokta butcesini uygular ve etiketleri yerlestirir.
    // Kod ASCII: Turkce harfler \\u kacisli (BOM'suz okunsa da derlenir).
    var MLAT = 110540, MLON = 111320;
    M.OSM_R = [500, 1000, 2000, 5000];
    M.OSM_L = ["roads", "rail", "water", "parks", "adm", "bldg"];
    // sade altlik: otomatik yapi / istasyon / durak isaretleri yok (kullanici pin ekler); kod duruyor (st, uni, hosp, stops)
    M.osmDef = function () { return { roads: true, rail: true, stops: false, st: false, uni: false, hosp: false, adm: false, water: true, parks: true, bldg: false }; };
    // gorunur yari genislik / yukseklik (metre): kisa kenarin yarisi = R
    M.osmExt = function (R, asp) { asp = asp > 0 ? asp : 16 / 9; return asp >= 1 ? [R * asp, R] : [R, R / asp]; };
    function r5(v) { return Math.round(v * 1e5) / 1e5; }
    // indirme kutusu [guney, bati, kuzey, dogu]: gorunur alan + %15 pay (kamera / kirpma)
    M.osmBox = function (lat, lon, hx, hy) {
        var a = hy * 1.15 / MLAT, b = hx * 1.15 / (MLON * Math.cos(lat * D2R));
        return [r5(lat - a), r5(lon - b), r5(lat + a), r5(lon + b)];
    };
    // Overpass sorgusu. set: "base" (yollar, rayli, yapilar, sinirlar, su, park), "stops" (otobus duraklari), "bldg" (binalar)
    M.osmQuery = function (bb, set, R, poi) {
        var B = "(" + bb.join(",") + ")", q = "[out:json][timeout:25][maxsize:67108864];", u = "";
        if (set === "stops") { u = "node[\"highway\"=\"bus_stop\"]" + B + ";"; }
        else if (set === "bldg") { u = "way[\"building\"]" + B + ";"; }
        else {
            var hw = "motorway|trunk|primary|secondary|motorway_link|trunk_link|primary_link|secondary_link";
            if (R <= 2600) { hw += "|tertiary|tertiary_link|residential|unclassified|living_street"; }
            else { hw += "|tertiary"; }
            q += "rel[\"boundary\"=\"administrative\"][\"admin_level\"=\"6\"]" + B + "->.a;";
            u = "way[\"highway\"~\"^(" + hw + ")$\"]" + B + ";" +
                "way[\"railway\"~\"^(rail|subway|light_rail|tram|narrow_gauge|monorail|funicular)$\"]" + B + ";" +
                (poi ? "node[\"railway\"~\"^(station|halt|tram_stop)$\"]" + B + ";" +
                "node[\"public_transport\"=\"station\"]" + B + ";" +
                "node[\"amenity\"=\"ferry_terminal\"]" + B + ";" +
                "nwr[\"amenity\"~\"^(university|college|hospital)$\"]" + B + ";" +
                "nwr[\"healthcare\"=\"hospital\"]" + B + ";" : "") +
                "node[\"place\"~\"^(suburb|quarter|neighbourhood|town)$\"]" + B + ";" +
                "way(r.a)" + B + ";" +
                "way[\"natural\"~\"^(water|coastline|wood)$\"]" + B + ";" +
                "rel[\"natural\"=\"water\"]" + B + ";" +
                "way[\"waterway\"~\"^(river|canal|stream|riverbank)$\"]" + B + ";" +
                "way[\"leisure\"~\"^(park|garden|nature_reserve)$\"]" + B + ";" +
                "rel[\"leisure\"=\"park\"]" + B + ";" +
                "way[\"landuse\"~\"^(grass|forest|recreation_ground|village_green|cemetery|reservoir)$\"]" + B + ";";
        }
        q += "(" + u + ");out geom qt;";
        if (set === "base") { q += "rel[\"route\"~\"^(train|subway|light_rail|tram|monorail)$\"]" + B + ";out body qt;"; }
        return q;
    };

    // ---------------- yardimcilar (metre duzlemi) ----------------
    // Cizgiyi dikdortgene kirp (Liang-Barsky, parca parca): parca listesi
    M.clipLine = function (p, x0, y0, x1, y1) {
        var out = [], cur = [], i, a, b, t0, t1, dx, dy, ok, P, Q, k, r;
        function ins(q) { return q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1; }
        for (i = 1; i < p.length; i++) {
            a = p[i - 1]; b = p[i];
            if (ins(a) && ins(b)) { if (!cur.length) { cur.push(a); } cur.push(b); continue; }
            t0 = 0; t1 = 1; dx = b[0] - a[0]; dy = b[1] - a[1]; ok = true;
            P = [-dx, dx, -dy, dy]; Q = [a[0] - x0, x1 - a[0], a[1] - y0, y1 - a[1]];
            for (k = 0; k < 4 && ok; k++) {
                if (P[k] === 0) { if (Q[k] < 0) { ok = false; } }
                else { r = Q[k] / P[k]; if (P[k] < 0) { if (r > t1) { ok = false; } else if (r > t0) { t0 = r; } } else { if (r < t0) { ok = false; } else if (r < t1) { t1 = r; } } }
            }
            if (!ok) { if (cur.length > 1) { out.push(cur); } cur = []; continue; }
            var A2 = t0 > 0 ? [a[0] + dx * t0, a[1] + dy * t0] : a, B2 = t1 < 1 ? [a[0] + dx * t1, a[1] + dy * t1] : b;
            if (!cur.length) { cur.push(A2); }
            cur.push(B2);
            if (t1 < 1) { if (cur.length > 1) { out.push(cur); } cur = []; }
        }
        if (cur.length > 1) { out.push(cur); }
        return out;
    };
    // Ayni uc noktayi paylasan cizgileri birlestir (yol / ray agi: daha az yol, daha az katman agirligi)
    M.merge = function (L) {
        var ends = {}, used = [], out = [], i, s, e, ln, k;
        function key(q) { return Math.round(q[0] * 10) + "," + Math.round(q[1] * 10); }
        function add(k2, i2) { if (!ends[k2]) { ends[k2] = []; } ends[k2].push(i2); }
        for (i = 0; i < L.length; i++) { used.push(false); add(key(L[i][0]), i); add(key(L[i][L[i].length - 1]), i); }
        function next(q) { var a = ends[key(q)], j; if (!a) { return -1; } for (j = 0; j < a.length; j++) { if (!used[a[j]]) { return a[j]; } } return -1; }
        for (i = 0; i < L.length; i++) {
            if (used[i]) { continue; }
            used[i] = true; ln = L[i].slice(0);
            for (s = 0; s < 2; s++) {
                while (true) {
                    e = ln[ln.length - 1]; k = next(e);
                    if (k < 0) { break; }
                    used[k] = true;
                    var w = L[k];
                    if (key(w[0]) === key(e)) { ln = ln.concat(w.slice(1)); } else { ln = ln.concat(w.slice(0, w.length - 1).reverse()); }
                }
                ln.reverse();
            }
            out.push(ln);
        }
        return out;
    };
    // Kapali halka mi?
    function closedW(g) { return g.length > 3 && g[0][0] === g[g.length - 1][0] && g[0][1] === g[g.length - 1][1]; }
    // Uye cizgilerinden halkalar (multipolygon outer): ucu uca ekle, kapananlari dondur
    M.rings = function (L) {
        var m = M.merge(L), out = [], i, a, b;
        for (i = 0; i < m.length; i++) {
            a = m[i][0]; b = m[i][m[i].length - 1];
            if (m[i].length > 3 && Math.abs(a[0] - b[0]) < 0.2 && Math.abs(a[1] - b[1]) < 0.2) { out.push(m[i]); }
        }
        return out;
    };
    M.centroid = function (p) {
        var a = 0, x = 0, y = 0, i, j, c;
        for (i = 0, j = p.length - 1; i < p.length; j = i++) { c = p[j][0] * p[i][1] - p[i][0] * p[j][1]; a += c; x += (p[j][0] + p[i][0]) * c; y += (p[j][1] + p[i][1]) * c; }
        if (Math.abs(a) < 1e-9) { var b = M.bounds(p); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }
        return [x / (3 * a), y / (3 * a)];
    };
    M.inPoly = function (r, x, y) {
        var c = false, i, j;
        for (i = 0, j = r.length - 1; i < r.length; j = i++) { if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) { c = !c; } }
        return c;
    };
    // Kiyi cizgilerinden deniz cokgenleri. OSM kurali: kiyi yonunde kara SOLDA, deniz SAGDA (kuzey yukari; y asagi
    // duzlem yalniz sayisal: gorsel olarak yine kuzey yukari). Kutuya giren / cikan zincirler, cikistan sonra kutu kenari
    // boyunca saat yonunde (gorsel) bir sonraki girise baglanir. Kutunun icinde kapanan halkalar (adalar) yok sayilir.
    M.sea = function (L, x0, y0, x1, y1) {
        var segs = [], i, j, out = [], W = x1 - x0, H = y1 - y0, PER = 2 * (W + H), CS = [0, W, W + H, 2 * W + H];
        var CP = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
        function per(q) { // en yakin kenar; ust (sol->sag), sag (ust->alt), alt (sag->sol), sol (alt->ust)
            var d = [Math.abs(q[1] - y0), Math.abs(q[0] - x1), Math.abs(q[1] - y1), Math.abs(q[0] - x0)], b = 0, e;
            for (e = 1; e < 4; e++) { if (d[e] < d[b]) { b = e; } }
            if (b === 0) { return clamp(q[0] - x0, 0, W); }
            if (b === 1) { return W + clamp(q[1] - y0, 0, H); }
            if (b === 2) { return W + H + clamp(x1 - q[0], 0, W); }
            return 2 * W + H + clamp(y1 - q[1], 0, H);
        }
        var ch = M.merge(L), k, g2;
        // ayni noktada bitmeyen (birkac metre kayik) kiyi parcalarini birlestir: kutu icinde biten zincir yanlis kapanir
        for (g2 = 0; g2 < 40; g2++) {
            var jn = false;
            for (i = 0; i < ch.length && !jn; i++) {
                if (!ch[i] || closedW(ch[i])) { continue; }
                var ce = ch[i][ch[i].length - 1];
                for (k = 0; k < ch.length; k++) {
                    if (k === i || !ch[k] || closedW(ch[k])) { continue; }
                    var cb = ch[k][0];
                    if (Math.abs(ce[0] - cb[0]) + Math.abs(ce[1] - cb[1]) < 30) { ch[i] = ch[i].concat(ch[k].slice(1)); ch[k] = null; jn = true; break; }
                }
            }
            if (!jn) { break; }
        }
        for (i = 0; i < ch.length; i++) {
            if (!ch[i] || closedW(ch[i])) { continue; }
            var parts = M.clipLine(ch[i], x0, y0, x1, y1);
            for (j = 0; j < parts.length; j++) { segs.push({ p: parts[j], a: per(parts[j][0]), b: per(parts[j][parts[j].length - 1]), u: false }); }
        }
        for (i = 0; i < segs.length; i++) {
            if (segs[i].u) { continue; }
            var ring = [], s = segs[i], guard = 0;
            while (s && guard++ < 400) {
                s.u = true;
                ring = ring.concat(s.p);
                var best = null, bd = 1e18, d;
                for (j = 0; j < segs.length; j++) {
                    if (segs[j].u && segs[j] !== segs[i]) { continue; }
                    d = (segs[j].a - s.b + PER) % PER;
                    if (d < bd) { bd = d; best = segs[j]; }
                }
                var cs = [], c;
                for (c = 0; c < 4; c++) { d = (CS[c] - s.b + PER) % PER; if (d > 1e-9 && d < bd) { cs.push([d, c]); } }
                cs.sort(function (p1, p2) { return p1[0] - p2[0]; });
                for (c = 0; c < cs.length; c++) { ring.push(CP[cs[c][1]]); }
                if (!best || best === segs[i]) { break; }
                s = best;
            }
            if (ring.length >= 3) { out.push(ring); }
        }
        return out;
    };

    // ---------------- Overpass -> metre deposu ----------------
    var KIND_P = { metro: 5, commuter: 4, train: 3, tram: 2, ferry: 1 };
    function commuterRe(t) {
        var s = M.norm((t.network || "") + " " + (t.name || "") + " " + (t.operator || "") + " " + (t.service || ""));
        return /izban|marmaray|banliyo|baskentray|gaziray|commuter|suburban|egeray/.test(s);
    }
    M.railKind = function (t) {
        var r = t.route || t.railway || "";
        if (r === "subway" || r === "light_rail" || r === "monorail") { return "metro"; }
        if (r === "tram" || r === "funicular") { return "tram"; }
        if (r === "train" || r === "rail" || r === "narrow_gauge") { return commuterRe(t) ? "commuter" : "train"; }
        return "";
    };
    M.stationKind = function (t) {
        if (t.amenity === "ferry_terminal") { return "ferry"; }
        if (t.station === "subway" || t.station === "light_rail" || t.subway === "yes" || t.light_rail === "yes" || t.station === "monorail") { return "metro"; }
        if (t.railway === "tram_stop" || t.tram === "yes") { return "tram"; }
        if (t.railway === "station" || t.railway === "halt" || t.train === "yes") { return commuterRe(t) ? "commuter" : "train"; }
        return "";
    };
    var RCLS = { motorway: "mw", motorway_link: "mw", trunk: "pr", trunk_link: "pr", primary: "pr", primary_link: "pr", secondary: "se", secondary_link: "se",
        tertiary: "se", tertiary_link: "se", residential: "re", unclassified: "re", living_street: "re" };
    M.ROADS = ["re", "se", "pr", "mw"];
    // ExtendScript (ES3) dizilerde indexOf YOK: her zaman M.idx kullan
    M.idx = function (a, v) { if (!a) { return -1; } for (var q = 0; q < a.length; q++) { if (a[q] === v) { return q; } } return -1; };
    // J: Overpass JSON (bir ya da birden cok yanit .elements birlestirilmis), merkez, gorunur yari olculer (metre)
    M.osmParse = function (J, lon0, lat0, hx, hy) {
        var el = (J && J.elements) || [], i, j, e, t, kc = Math.cos(lat0 * D2R) * MLON;
        var bx = hx * 1.15, by = hy * 1.15, tol = Math.max(0.4, Math.min(hx, hy) / 2200);
        var O = { v: 1, c: [lon0, lat0], hx: hx, hy: hy, roads: { re: [], se: [], pr: [], mw: [] }, rn: [], rail: [], st: [], poi: [], pl: [], adm: [], wat: [], riv: [], prk: [], bld: [], stp: [] };
        function P(g) { var o = [], k; for (k = 0; g && k < g.length; k++) { if (g[k]) { o.push([(g[k].lon - lon0) * kc, -(g[k].lat - lat0) * MLAT]); } } return o; }
        function PT(e2) { if (e2.lat !== undefined) { return [(e2.lon - lon0) * kc, -(e2.lat - lat0) * MLAT]; } if (e2.center) { return [(e2.center.lon - lon0) * kc, -(e2.center.lat - lat0) * MLAT]; } return null; }
        function inB(q, m) { return q && Math.abs(q[0]) <= bx * (m || 1) && Math.abs(q[1]) <= by * (m || 1); }
        function lines(g) { var a = M.clipLine(g, -bx, -by, bx, by), o = [], k; for (k = 0; k < a.length; k++) { var d = M.dp(a[k], tol, false); if (d.length > 1) { o.push(d); } } return o; }
        function poly(g, mn) { var q = g; if (closedW(q)) { q = q.slice(0, q.length - 1); } var b = M.bounds(q); if (b[2] < -bx || b[0] > bx || b[3] < -by || b[1] > by) { return null; } q = M.clip(q, -bx, -by, bx, by); if (q.length < 3) { return null; } q = M.dp(q, tol, true); if (q.length < 3 || M.area(q) < (mn || 1)) { return null; } return q; }
        function outers(e2) { var L = [], k; for (k = 0; e2.members && k < e2.members.length; k++) { var mb = e2.members[k]; if (mb.type === "way" && mb.role !== "inner" && mb.geometry) { var g = P(mb.geometry); if (g.length > 1) { L.push(g); } } } return M.rings(L); }
        function polys(e2) { var rs = e2.type === "way" ? (closedW(P(e2.geometry)) ? [P(e2.geometry)] : []) : outers(e2), o = [], k, q; for (k = 0; k < rs.length; k++) { q = poly(rs[k]); if (q) { o.push(q); } } return o; }
        // ray hatti: way id -> rota iliskisi (renk / tur / ad)
        var wr = {}, seenW = {}, coast = [], rails = {}, rlist = [];
        for (i = 0; i < el.length; i++) {
            e = el[i]; t = e.tags || {};
            if (e.type === "relation" && t.route && !(e.members && e.members.length && e.members[0].geometry)) {
                var rk = M.railKind(t);
                if (!rk) { continue; }
                for (j = 0; e.members && j < e.members.length; j++) {
                    var mm = e.members[j];
                    if (mm.type !== "way") { continue; }
                    var old = wr[mm.ref];
                    if (!old || KIND_P[rk] > KIND_P[old.k] || (KIND_P[rk] === KIND_P[old.k] && !old.c && t.colour)) { wr[mm.ref] = { k: rk, c: M.hex(t.colour) || (old && old.k === rk ? old.c : ""), n: t.ref || t.name || "" }; }
                }
            }
        }
        for (i = 0; i < el.length; i++) {
            e = el[i]; t = e.tags || {};
            if (e.type === "way" && e.geometry) { if (seenW[e.id]) { continue; } seenW[e.id] = 1; }
            var g = e.type === "way" ? P(e.geometry) : null, k2, a, q;
            if (e.type === "way" && t.highway && RCLS[t.highway]) {
                if (t.area === "yes") { continue; }
                a = lines(g);
                for (k2 = 0; k2 < a.length; k2++) { O.roads[RCLS[t.highway]].push(a[k2]); if (t.name && RCLS[t.highway] !== "re") { O.rn.push({ n: t.name, c: RCLS[t.highway], p: a[k2] }); } }
            } else if (e.type === "way" && t.railway && M.railKind(t)) {
                if (t.service || t.railway === "abandoned" || t.usage === "industrial" || t.usage === "military") { continue; }
                var ri = wr[e.id], kind = ri ? ri.k : M.railKind(t), col = (ri && ri.c) || M.hex(t.colour), gk = kind + "|" + col;
                if (kind === "commuter" && !ri) { kind = "train"; }
                gk = kind + "|" + col;
                if (!rails[gk]) { rails[gk] = { k: kind, col: col, n: ri ? ri.n : "", p: [] }; rlist.push(rails[gk]); }
                else if (!rails[gk].n && ri && ri.n) { rails[gk].n = ri.n; }
                a = lines(g);
                for (k2 = 0; k2 < a.length; k2++) { rails[gk].p.push(a[k2]); }
            } else if (e.type === "node" && (t.railway === "station" || t.railway === "halt" || t.railway === "tram_stop" || t.public_transport === "station" || t.amenity === "ferry_terminal")) {
                var sk = M.stationKind(t), sp = PT(e);
                if (!sk || !t.name || !inB(sp)) { continue; }
                O.st.push({ n: t.name, k: sk, x: sp[0], y: sp[1] });
            } else if (t.amenity === "university" || t.amenity === "college" || t.amenity === "hospital" || t.healthcare === "hospital") {
                var pk = (t.amenity === "university" || t.amenity === "college") ? "uni" : "hosp", rs = e.type === "node" ? [] : polys(e), c0 = e.type === "node" ? PT(e) : null, ar = 0;
                for (k2 = 0; k2 < rs.length; k2++) { var ak = M.area(rs[k2]); if (ak > ar) { ar = ak; c0 = M.centroid(rs[k2]); } }
                if (!c0 || !inB(c0, 0.98)) { continue; }
                O.poi.push({ k: pk, n: t.name || "", x: c0[0], y: c0[1], a: ar, r: rs });
            } else if (e.type === "node" && t.place && t.name) {
                q = PT(e); if (inB(q)) { O.pl.push({ n: t.name, k: t.place, x: q[0], y: q[1] }); }
            } else if (e.type === "way" && t.natural === "coastline") {
                if (g.length > 1) { coast.push(g); }
            } else if (t.natural === "water" || t.landuse === "reservoir" || t.waterway === "riverbank") {
                a = polys(e); for (k2 = 0; k2 < a.length; k2++) { O.wat.push(a[k2]); }
            } else if (e.type === "way" && (t.waterway === "river" || t.waterway === "canal" || t.waterway === "stream")) {
                a = lines(g); for (k2 = 0; k2 < a.length; k2++) { O.riv.push({ w: t.waterway === "stream" ? 0 : 1, p: a[k2] }); }
            } else if (t.leisure === "park" || t.leisure === "garden" || t.leisure === "nature_reserve" || t.natural === "wood" || t.landuse === "grass" || t.landuse === "forest" || t.landuse === "recreation_ground" || t.landuse === "village_green" || t.landuse === "cemetery") {
                a = polys(e); for (k2 = 0; k2 < a.length; k2++) { if (M.area(a[k2]) > 150) { O.prk.push(a[k2]); } }
            } else if (e.type === "way" && t.building) {
                if (closedW(g)) { q = poly(g, 12); if (q) { O.bld.push(q); } }
            } else if (e.type === "node" && t.highway === "bus_stop") {
                q = PT(e); if (inB(q)) { O.stp.push([Math.round(q[0]), Math.round(q[1])]); }
            } else if (e.type === "way" && t.boundary === "administrative") {
                a = lines(g); for (k2 = 0; k2 < a.length; k2++) { O.adm.push(a[k2]); }
            } else if (e.type === "way" && g && g.length > 1 && !t.highway && !t.railway && !t.building) {
                // admin iliskisinin uye yollari etiketsiz gelebilir (way(r.a))
                if (!t.natural && !t.landuse && !t.leisure && !t.waterway && !t.amenity) { a = lines(g); for (k2 = 0; k2 < a.length; k2++) { O.adm.push(a[k2]); } }
            }
        }
        // birlestir
        for (j = 0; j < M.ROADS.length; j++) { O.roads[M.ROADS[j]] = M.merge(O.roads[M.ROADS[j]]); }
        for (i = 0; i < rlist.length; i++) { rlist[i].p = M.merge(rlist[i].p); if (rlist[i].p.length) { O.rail.push(rlist[i]); } }
        O.rail.sort(function (x, y) { return KIND_P[x.k] - KIND_P[y.k]; });
        O.adm = M.merge(O.adm);
        var riv = [[], []];
        for (i = 0; i < O.riv.length; i++) { riv[O.riv[i].w].push(O.riv[i].p); }
        O.riv = []; for (i = 0; i < 2; i++) { var mr = M.merge(riv[i]); for (j = 0; j < mr.length; j++) { O.riv.push({ w: i, p: mr[j] }); } }
        // ayni adli yollar (etiket icin)
        var byN = {}, rn = [];
        for (i = 0; i < O.rn.length; i++) { var nk = O.rn[i].n; if (!byN[nk]) { byN[nk] = { n: nk, c: O.rn[i].c, L: [] }; rn.push(byN[nk]); } byN[nk].L.push(O.rn[i].p); if (M.idx(M.ROADS, O.rn[i].c) > M.idx(M.ROADS, byN[nk].c)) { byN[nk].c = O.rn[i].c; } }
        O.rn = [];
        for (i = 0; i < rn.length; i++) { var ml = M.merge(rn[i].L); ml.sort(function (x, y) { return M.plen(y) - M.plen(x); }); if (ml.length && M.plen(ml[0]) > 120) { O.rn.push({ n: rn[i].n, c: rn[i].c, p: ml[0] }); } }
        // deniz
        if (coast.length) { var sea = M.sea(coast, -bx, -by, bx, by); for (i = 0; i < sea.length; i++) { var sq = M.dp(sea[i], tol, true); if (sq.length > 2) { O.wat.push(sq); } } }
        // istasyonlar: ayni ad + yakin (300 m) -> tek; en onemli tur
        var st = [];
        for (i = 0; i < O.st.length; i++) {
            var s = O.st[i], hit = -1, ns = M.norm(s.n);
            for (j = 0; j < st.length; j++) { if (st[j].nn === ns && Math.abs(st[j].x - s.x) < 300 && Math.abs(st[j].y - s.y) < 300) { hit = j; break; } }
            if (hit < 0) { st.push({ n: s.n, nn: ns, k: s.k, x: s.x, y: s.y, ks: [s.k] }); }
            else { if (KIND_P[s.k] > KIND_P[st[hit].k]) { st[hit].k = s.k; st[hit].x = s.x; st[hit].y = s.y; } if (("|" + st[hit].ks.join("|") + "|").indexOf("|" + s.k + "|") < 0) { st[hit].ks.push(s.k); } }
        }
        O.st = [];
        for (i = 0; i < st.length; i++) { O.st.push({ n: st[i].n, k: st[i].k, x: st[i].x, y: st[i].y, x2: st[i].ks.length > 1 ? 1 : 0 }); }
        // POI: buyuk alanin icindeki ayni turden kucuk / nokta POI'ler atilir (fakulteler, ayni hastanenin noktasi)
        O.poi.sort(function (x, y) { return y.a - x.a; });
        var poi = [];
        for (i = 0; i < O.poi.length; i++) {
            var p0 = O.poi[i], inside = false;
            for (j = 0; j < poi.length && !inside; j++) {
                if (poi[j].k !== p0.k) { continue; }
                for (k2 = 0; k2 < poi[j].r.length; k2++) { if (M.inPoly(poi[j].r[k2], p0.x, p0.y)) { inside = true; break; } }
                if (!inside && p0.n && M.norm(p0.n) === M.norm(poi[j].n) && Math.abs(p0.x - poi[j].x) < 400 && Math.abs(p0.y - poi[j].y) < 400) { inside = true; }
            }
            if (!inside) { poi.push(p0); }
        }
        O.poi = poi;
        return O;
    };
    // Kodla (payload) / coz: metreler 0,5 m hassasiyetle
    var OSC = 2;
    function encL(L) { var o = [], i; for (i = 0; i < L.length; i++) { o.push(M.enc(L[i], OSC)); } return o; }
    function decL(L, max) { var o = [], i; for (i = 0; L && i < L.length && i < max; i++) { if (typeof L[i] === "string" && L[i].length > 1) { var d = M.dec(L[i], OSC); if (d.length > 1) { o.push(d); } } } return o; }
    function rnd(v) { return Math.round(v * 10) / 10; }
    M.osmPack = function (O) {
        var o = { v: 1, c: [r5(O.c[0]), r5(O.c[1])], hx: Math.round(O.hx), hy: Math.round(O.hy), roads: {}, rn: [], rail: [], st: [], poi: [], pl: [], adm: encL(O.adm), wat: encL(O.wat), riv: [], prk: encL(O.prk), bld: encL(O.bld), stp: O.stp }, i, k;
        for (i = 0; i < M.ROADS.length; i++) { k = M.ROADS[i]; o.roads[k] = encL(O.roads[k]); }
        for (i = 0; i < O.rn.length; i++) { o.rn.push([O.rn[i].n, O.rn[i].c, M.enc(O.rn[i].p, OSC)]); }
        for (i = 0; i < O.rail.length; i++) { o.rail.push([O.rail[i].k, O.rail[i].col || "", O.rail[i].n || "", encL(O.rail[i].p)]); }
        for (i = 0; i < O.st.length; i++) { o.st.push([O.st[i].n, O.st[i].k, rnd(O.st[i].x), rnd(O.st[i].y), O.st[i].x2 || 0]); }
        for (i = 0; i < O.poi.length; i++) { o.poi.push([O.poi[i].k, O.poi[i].n, rnd(O.poi[i].x), rnd(O.poi[i].y), Math.round(O.poi[i].a), encL(O.poi[i].r)]); }
        for (i = 0; i < O.pl.length; i++) { o.pl.push([O.pl[i].n, O.pl[i].k, rnd(O.pl[i].x), rnd(O.pl[i].y)]); }
        for (i = 0; i < O.riv.length; i++) { o.riv.push([O.riv[i].w, M.enc(O.riv[i].p, OSC)]); }
        return o;
    };
    function num2(v, d) { v = Number(v); return isFinite(v) ? v : d; }
    function str(v, n) { return String(v === undefined || v === null ? "" : v).slice(0, n || 80); }
    // yukten (AE dogrulamasi dahil) deponun cozulmesi; sinirlar: kotu / buyuk yuk AE'yi kilitlemesin
    M.osmUnpack = function (o, lim) { // lim: yol siniri (FLUX Motion eklentisi; AE yok)
        var O = { c: [0, 0], hx: 1000, hy: 1000, roads: { re: [], se: [], pr: [], mw: [] }, rn: [], rail: [], st: [], poi: [], pl: [], adm: [], wat: [], riv: [], prk: [], bld: [], stp: [] }, i, k, a;
        if (!o || typeof o !== "object") { return O; }
        O.c = [num2(o.c && o.c[0], 0), num2(o.c && o.c[1], 0)];
        O.hx = clamp(num2(o.hx, 1000), 50, 20000); O.hy = clamp(num2(o.hy, 1000), 50, 20000);
        for (i = 0; i < M.ROADS.length; i++) { k = M.ROADS[i]; O.roads[k] = decL(o.roads && o.roads[k], lim || 6000); }
        for (i = 0; o.rn && i < o.rn.length && i < 400; i++) { a = o.rn[i]; if (a && typeof a[2] === "string") { O.rn.push({ n: str(a[0], 60), c: M.idx(M.ROADS, a[1]) >= 0 ? a[1] : "se", p: M.dec(a[2], OSC) }); } }
        for (i = 0; o.rail && i < o.rail.length && i < 40; i++) { a = o.rail[i]; if (a && KIND_P[a[0]]) { O.rail.push({ k: a[0], col: M.hex(a[1]), n: str(a[2], 40), p: decL(a[3], 2000) }); } }
        for (i = 0; o.st && i < o.st.length && i < 400; i++) { a = o.st[i]; if (a && KIND_P[a[1]]) { O.st.push({ n: str(a[0], 60), k: a[1], x: num2(a[2], 0), y: num2(a[3], 0), x2: a[4] ? 1 : 0 }); } }
        for (i = 0; o.poi && i < o.poi.length && i < 300; i++) { a = o.poi[i]; if (a && (a[0] === "uni" || a[0] === "hosp")) { O.poi.push({ k: a[0], n: str(a[1], 70), x: num2(a[2], 0), y: num2(a[3], 0), a: num2(a[4], 0), r: decL(a[5], 40) }); } }
        for (i = 0; o.pl && i < o.pl.length && i < 300; i++) { a = o.pl[i]; if (a) { O.pl.push({ n: str(a[0], 50), k: str(a[1], 20), x: num2(a[2], 0), y: num2(a[3], 0) }); } }
        O.adm = decL(o.adm, 400); O.wat = decL(o.wat, 1500); O.prk = decL(o.prk, 3000); O.bld = decL(o.bld, 12000);
        for (i = 0; o.riv && i < o.riv.length && i < 400; i++) { a = o.riv[i]; if (a && typeof a[1] === "string") { O.riv.push({ w: a[0] ? 1 : 0, p: M.dec(a[1], OSC) }); } }
        for (i = 0; o.stp && i < o.stp.length && i < 3000; i++) { a = o.stp[i]; if (a) { O.stp.push([num2(a[0], 0), num2(a[1], 0)]); } }
        return O;
    };

    // ---------------- Renkler ----------------
    M.mix = function (a, b, t) {
        var x = parseInt(String(a).slice(1), 16), y = parseInt(String(b).slice(1), 16), o = "#", i, u, v, s;
        for (i = 16; i >= 0; i -= 8) { u = (x >> i) & 255; v = (y >> i) & 255; s = Math.round(u + (v - u) * t).toString(16); o += (s.length < 2 ? "0" : "") + s; }
        return o.toUpperCase();
    };
    M.lum = function (h) { var n = parseInt(String(h).slice(1), 16); return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };
    // Sokak paleti: stilin (ya da Ozel renklerin) 7 temel renginden turetilir. AE'de her biri Kontrol'de Color Control.
    M.streetPal = function (S) {
        var dk = M.lum(S.land) < 0.45, g = S.land;
        return {
            ground: g, water: S.sea, bg: S.bg,
            park: M.mix(g, dk ? "#3DA86A" : "#59B36B", dk ? 0.17 : 0.24),
            bldg: M.mix(g, S.ink, dk ? 0.07 : 0.07),
            re: M.mix(g, S.ink, dk ? 0.13 : 0.15),
            se: M.mix(g, S.ink, dk ? 0.27 : 0.3),
            pr: M.mix(S.route, g, dk ? 0.42 : 0.35),
            mw: S.route,
            adm: S.line,
            hosp: M.mix("#FF4D5E", g, dk ? 0.1 : 0.05),
            uni: M.mix("#8C7CFF", g, dk ? 0.1 : 0.05),
            metro: "#E5484D", commuter: "#2F80ED", train: M.mix(S.ink, g, 0.35), tram: "#F5A524", ferry: "#2BB3E8",
            ink: S.ink, box: S.box, pin: S.pin, acc: S.acc
        };
    };

    // ---------------- Ekran modeli (onizleme = AE) ----------------
    // o: { lay: katman acik/kapali, max: nokta butcesi, labels } -> { k, f, z, ...px geometri, lab: etiketler }
    M.STREET_MAX = 16000;
    var RW = { re: 1.7, se: 3.0, pr: 4.6, mw: 6.4 };
    M.street = function (O, W, H, o) {
        o = o || {};
        var V = o.view || { x: 0, y: 0, hx: O.hx, hy: O.hy }, ox = V.x || 0, oy = V.y || 0;
        // o.f: olcek birimi (genisletilmis sanal tuval icin cikis boyutundan), o.zr: yol kalinligi icin yaricap (m)
        var lay = o.lay || M.osmDef(), f = o.f || Math.min(W, H) / 1080, k = Math.max(W / (2 * V.hx), H / (2 * V.hy)), cx = W / 2, cy = H / 2;
        var R = Math.min(V.hx, V.hy), z = clamp(Math.pow(1000 / (o.zr || R), 0.3), 0.75, 1.3), pad = 24 * f, i, j;
        var m = { W: W, H: H, f: f, k: k, z: z, R: R, ox: ox, oy: oy, pins: [], roads: {}, rail: [], st: [], poi: [], adm: [], wat: [], riv: [], prk: [], bld: [], stp: [], lab: [], rw: {} };
        for (i = 0; i < M.ROADS.length; i++) { m.rw[M.ROADS[i]] = Math.round(RW[M.ROADS[i]] * f * z * 100) / 100; }
        function T(p) { var o2 = [], q; for (q = 0; q < p.length; q++) { o2.push([cx + (p[q][0] - ox) * k, cy + (p[q][1] - oy) * k]); } return o2; }
        function L(list, tol, minLen) {
            var out = [], a, b, q;
            for (a = 0; a < list.length; a++) {
                var cl = M.clipLine(T(list[a]), -pad, -pad, W + pad, H + pad);
                for (b = 0; b < cl.length; b++) { q = M.dp(cl[b], tol, false); if (q.length > 1 && (!minLen || M.plen(q) >= minLen)) { out.push(q); } }
            }
            return out;
        }
        function PG(list, tol, minA) {
            var out = [], a, q, bb;
            for (a = 0; a < list.length; a++) {
                q = T(list[a]); bb = M.bounds(q);
                if (bb[2] < -pad || bb[0] > W + pad || bb[3] < -pad || bb[1] > H + pad) { continue; }
                if (bb[0] < -pad || bb[2] > W + pad || bb[1] < -pad || bb[3] > H + pad) { q = M.clip(q, -pad, -pad, W + pad, H + pad); }
                if (q.length < 3) { continue; }
                q = M.dp(q, tol, true);
                if (q.length >= 3 && M.area(q) >= minA) { out.push(q); }
            }
            return out;
        }
        var tol = 0.6 * Math.max(1, f), tries = 0, tot, useB = !!lay.bldg;
        do {
            tot = 0;
            m.roads = {}; m.rail = []; m.wat = []; m.riv = []; m.prk = []; m.bld = []; m.adm = [];
            if (lay.roads) {
                for (i = 0; i < M.ROADS.length; i++) {
                    var rc = M.ROADS[i], tl = rc === "re" ? tol * (1 + tries * 0.6) : tol;
                    m.roads[rc] = L(O.roads[rc] || [], tl, rc === "re" ? 6 * f : 2);
                    tot += M.count(m.roads[rc]);
                }
            }
            if (lay.rail) { for (i = 0; i < O.rail.length; i++) { var rl = L(O.rail[i].p, tol, 4); if (rl.length) { m.rail.push({ k: O.rail[i].k, col: O.rail[i].col, n: O.rail[i].n, p: rl }); tot += M.count(rl); } } }
            if (lay.water) { m.wat = PG(O.wat, tol * (1 + tries * 0.5), 20 * f * f); m.riv = []; for (i = 0; i < O.riv.length; i++) { var rv = L([O.riv[i].p], tol, 8); for (j = 0; j < rv.length; j++) { m.riv.push({ w: O.riv[i].w, p: rv[j] }); } } tot += M.count(m.wat); }
            if (lay.parks) { m.prk = PG(O.prk, tol * (1 + tries * 0.6), 30 * f * f * (1 + tries)); tot += M.count(m.prk); }
            if (lay.adm) { m.adm = L(O.adm, tol, 10); tot += M.count(m.adm); }
            if (useB) { m.bld = PG(O.bld, tol * 1.2 * (1 + tries * 0.5), 6 * f * f * (1 + tries)); tot += M.count(m.bld); }
            if (tot > (o.max || M.STREET_MAX)) { if (useB && tries >= 1) { useB = false; m.dropB = true; } tries++; }
        } while (tot > (o.max || M.STREET_MAX) && tries < 7);
        m.simple = tries > 0; m.pts = tot;
        for (i = 0; i < m.riv.length; i++) { m.riv[i].sw = Math.round((m.riv[i].w ? 3.2 : 1.6) * f * z * 100) / 100; }
        // noktalar
        // son karede itme (Yakinlasma %8): gorunen alan merkez etrafinda 1/zm kadar daralir
        var zm = 1 + (o.zoom === undefined ? 8 : o.zoom) / 100, vx = W / 2 / zm, vy = H / 2 / zm;
        m.zm = zm;
        function inF(x, y, mg) { return x >= cx - vx + mg && x <= cx + vx - mg && y >= cy - vy + mg && y <= cy + vy - mg; }
        var dist = function (x, y) { return Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)); };
        if (lay.rail && lay.st) {
            for (i = 0; i < O.st.length; i++) { var s = O.st[i], sx = cx + (s.x - ox) * k, sy = cy + (s.y - oy) * k; if (inF(sx, sy, 30 * f)) { m.st.push({ n: s.n, k: s.k, x: sx, y: sy, x2: s.x2, d: dist(sx, sy) }); } }
            m.st.sort(function (a, b) { return a.d - b.d; });
            if (m.st.length > 60) { m.st = m.st.slice(0, 60); }
        }
        for (i = 0; i < O.poi.length; i++) {
            var p = O.poi[i]; if ((p.k === "uni" && !lay.uni) || (p.k === "hosp" && !lay.hosp)) { continue; }
            var px = cx + (p.x - ox) * k, py = cy + (p.y - oy) * k, pr = PG(p.r, tol, 40 * f * f);
            if (!inF(px, py, 44 * f) && pr.length) { // merkez gorunmuyor: alanin gorunen parcasinin merkezi
                var big = pr[0], bq; for (j = 1; j < pr.length; j++) { if (M.area(pr[j]) > M.area(big)) { big = pr[j]; } }
                bq = M.clip(big, cx - vx + 60 * f, cy - vy + 60 * f, cx + vx - 60 * f, cy + vy - 60 * f);
                if (bq.length > 2 && M.area(bq) > 900 * f * f) { var cc = M.centroid(bq); px = cc[0]; py = cc[1]; }
            }
            if (!inF(px, py, 18 * f) && !pr.length) { continue; }
            var dd = dist(px, py), tg = !o.pins && dd < 70 * f && !m.tgt;
            if (tg) { m.tgt = 1; }
            // hedefin kendisi (merkezdeki yapi): simge / etiket yok, alani vurgu renginde
            m.poi.push({ k: p.k, n: p.n, x: px, y: py, a: p.a, r: pr, d: dd, ic: !tg && inF(px, py, 44 * f), tg: tg });
        }
        m.poi.sort(function (a, b) { return a.d - b.d; });
        if (m.poi.length > 40) { m.poi = m.poi.slice(0, 40); }
        if (lay.stops) { for (i = 0; i < O.stp.length && m.stp.length < 600; i++) { var bx2 = cx + (O.stp[i][0] - ox) * k, by2 = cy + (O.stp[i][1] - oy) * k; if (inF(bx2, by2, 4 * f)) { m.stp.push([bx2, by2]); } } }
        if (o.pins) { M.pinLayout(m, o.pins); }
        m.lab = o.labels === false ? [] : M.streetLabels(m, O, o);
        return m;
    };
    // ---------------- Etiketler: aday + oncelik + carpisma ----------------
    // Yazi genisligi tahmini (AE ile ayni; olcum yok): ortalama harf genisligi
    M.textW = function (s, sz, caps) {
        var w = 0, i, c;
        s = String(s);
        for (i = 0; i < s.length; i++) {
            c = s.charAt(i);
            if (c === " ") { w += 0.28; } else if (/[iIl1\.,:;'\|!]/.test(c) || c === "\u0131" || c === "\u0130") { w += 0.27; } else if (/[mwMW]/.test(c)) { w += 0.86; }
            else if (caps || /[A-Z0-9]/.test(c)) { w += caps ? 0.72 : 0.66; } else { w += 0.56; }
        }
        return w * sz + (caps ? s.length * sz * 0.13 : 0);
    };
    M.trunc = function (s, n) { s = String(s || ""); return s.length > n ? s.slice(0, n - 1).replace(/\s+$/, "") + "\u2026" : s; };
    M.upTR = function (s) { return String(s).replace(/i/g, "\u0130").replace(/\u0131/g, "I").toUpperCase(); };
    M.streetLabels = function (m, O, o) {
        var f = m.f, W = m.W, H = m.H, cx = W / 2, cy = H / 2, taken = [], out = [], i, j, c;
        var MAXL = o.maxLab || 22, mg = 30 * f;
        var zm = m.zm || 1, vx = W / 2 / zm, vy = H / 2 / zm;
        function hitR(r) { var q; if (r[0] < cx - vx + mg || r[1] < cy - vy + mg || r[2] > cx + vx - mg || r[3] > cy + vy - mg) { return true; } for (q = 0; q < taken.length; q++) { var t = taken[q]; if (r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]) { return true; } } return false; }
        // hedef: pin + etiket kutusu alani (AE'de ayri katmanlar)
        // (AE: pin ucu merkezde, kutu merkezi pinin 100 px ustunde; yazi 40 px)
        if (o.pins) {
            for (i = 0; i < m.pins.length; i++) { c = m.pins[i]; taken.push(c.rp); if (c.lb) { taken.push([c.x + c.lb.x - c.lb.w / 2 - 6 * f, c.y + c.lb.y - c.lb.h / 2 - 4 * f, c.x + c.lb.x + c.lb.w / 2 + 6 * f, c.y + c.lb.y + c.lb.h / 2 + 4 * f]); } }
        } else {
            var tsz = 40 * f, tw = M.textW(o.name || "", tsz) * 1.05 + tsz * 1.3, ly = cy - 100 * f;
            taken.push([cx - 28 * f, cy - 82 * f, cx + 28 * f, cy + 12 * f]);
            taken.push([cx - tw / 2, ly - tsz * 0.85, cx + tw / 2, ly + tsz * 0.85]);
        }
        // simgeler / istasyon noktalari da yer kaplar
        for (i = 0; i < m.poi.length; i++) { if (m.poi[i].ic) { taken.push([m.poi[i].x - 13 * f, m.poi[i].y - 13 * f, m.poi[i].x + 13 * f, m.poi[i].y + 13 * f]); } }
        for (i = 0; i < m.st.length; i++) { taken.push([m.st[i].x - 8 * f, m.st[i].y - 8 * f, m.st[i].x + 8 * f, m.st[i].y + 8 * f]); }
        var C = [];
        for (i = 0; i < m.poi.length; i++) { c = m.poi[i]; if (c.n && c.ic && !c.tg) { C.push({ t: M.trunc(c.n, 34), k: c.k, x: c.x, y: c.y, r0: 15 * f, pr: (c.k === "hosp" ? 92 : 88) + Math.min(6, Math.log(1 + c.a) * 0.5) - c.d / Math.max(W, H) * 30, sz: 25 * f, w: 650 }); } }
        for (i = 0; i < m.st.length; i++) { c = m.st[i]; C.push({ t: M.trunc(c.n, 30), k: "st", sk: c.k, x: c.x, y: c.y, r0: 11 * f, pr: { metro: 84, commuter: 82, train: 76, ferry: 74, tram: 62 }[c.k] + (c.x2 ? 4 : 0) - c.d / Math.max(W, H) * 30, sz: 23 * f, w: 600 }); }
        for (i = 0; i < O.pl.length; i++) {
            if (o.lay && !o.lay.adm) { break; }
            c = O.pl[i]; var px = cx + (c.x - m.ox) * m.k, py = cy + (c.y - m.oy) * m.k;
            var pp = { town: 60, suburb: 52, quarter: 44, neighbourhood: 40 }[c.k] || 38;
            C.push({ t: M.upTR(M.trunc(c.n, 26)), k: "pl", x: px, y: py, pr: pp - Math.sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy)) / Math.max(W, H) * 20, sz: 17 * f, caps: true, w: 700 });
        }
        if (o.lay && o.lay.roads !== false) {
            for (i = 0; i < O.rn.length; i++) {
                c = O.rn[i];
                if (o.names && M.idx(o.names, c.c) < 0) { continue; }
                var rp = []; for (j = 0; j < c.p.length; j++) { rp.push([cx + (c.p[j][0] - m.ox) * m.k, cy + (c.p[j][1] - m.oy) * m.k]); }
                var cl = M.clipLine(rp, cx - vx + mg, cy - vy + mg, cx + vx - mg, cy + vy - mg), best = null;
                for (j = 0; j < cl.length; j++) { if (!best || M.plen(cl[j]) > M.plen(best)) { best = cl[j]; } }
                if (!best) { continue; }
                C.push({ t: M.trunc(c.n, 30), k: "rd", c: c.c, p: best, pr: { mw: 58, pr: 54, se: 42 }[c.c] || 40, sz: (c.c === "se" ? 17 : 19) * f, w: 650 });
            }
        }
        C.sort(function (a, b) { return b.pr - a.pr; });
        var seen = {};
        for (i = 0; i < C.length && out.length < MAXL; i++) {
            c = C[i];
            var key = c.k + ":" + M.norm(c.t);
            if (seen[key]) { continue; }
            var tw2 = M.textW(c.t, c.sz, c.caps), th = c.sz * 1.25, r, L = null;
            if (c.k === "rd") {
                // yolun yay uzunlugunun ortasinda, yonune gore dondurulmus; uzunluk yetmiyorsa atla
                var len = M.plen(c.p);
                if (len < tw2 * 1.4) { continue; }
                var tries2 = [0.5, 0.35, 0.65, 0.25, 0.75], ti;
                for (ti = 0; ti < tries2.length && !L; ti++) {
                    var u = tries2[ti], a0 = M.along(c.p, u - tw2 / 2 / len), a1 = M.along(c.p, u + tw2 / 2 / len), am = M.along(c.p, u);
                    var ang = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]) * R2D, chord = Math.sqrt(Math.pow(a1[0] - a0[0], 2) + Math.pow(a1[1] - a0[1], 2));
                    if (chord < tw2 * 0.92) { continue; } // kivrimli
                    if (ang > 90) { ang -= 180; } else if (ang < -90) { ang += 180; }
                    var ca = Math.abs(Math.cos(ang * D2R)), sa = Math.abs(Math.sin(ang * D2R)), hw = (tw2 * ca + th * sa) / 2, hh = (tw2 * sa + th * ca) / 2;
                    r = [am[0] - hw, am[1] - hh, am[0] + hw, am[1] + hh];
                    if (!hitR(r)) { L = { t: c.t, k: "rd", c: c.c, x: am[0], y: am[1], a: Math.round(ang * 10) / 10, al: 0, sz: c.sz, w: c.w, r: r }; }
                }
            } else if (c.k === "pl") {
                r = [c.x - tw2 / 2, c.y - th / 2, c.x + tw2 / 2, c.y + th / 2];
                if (!hitR(r)) { L = { t: c.t, k: "pl", x: c.x, y: c.y, a: 0, al: 0, sz: c.sz, w: c.w, caps: true, r: r }; }
            } else {
                // sag, sol, ust, alt
                var gap = c.r0 + 5 * f, opts = [[1, 0], [-1, 0], [0, -1], [0, 1]], oi;
                for (oi = 0; oi < 4 && !L; oi++) {
                    var dx = opts[oi][0], dy = opts[oi][1], x0, y0;
                    if (dx === 1) { x0 = c.x + gap; r = [x0, c.y - th / 2, x0 + tw2, c.y + th / 2]; }
                    else if (dx === -1) { x0 = c.x - gap; r = [x0 - tw2, c.y - th / 2, x0, c.y + th / 2]; }
                    else { x0 = c.x; y0 = c.y + dy * (gap + th / 2); r = [x0 - tw2 / 2, y0 - th / 2, x0 + tw2 / 2, y0 + th / 2]; }
                    if (!hitR(r)) { L = { t: c.t, k: c.k, sk: c.sk, x: x0, y: dy ? y0 : c.y, a: 0, al: dx, sz: c.sz, w: c.w, r: r }; }
                }
            }
            if (L) { seen[key] = 1; taken.push([L.r[0] - 4 * f, L.r[1] - 3 * f, L.r[2] + 4 * f, L.r[3] + 3 * f]); out.push(L); }
        }
        // sira: once yapilar / istasyonlar, sonra yollar ve semtler (belirme sirasi)
        var ord = { hosp: 0, uni: 1, st: 2, rd: 3, pl: 4 };
        out.sort(function (a, b) { return (ord[a.k] - ord[b.k]) || (Math.abs(a.x - cx) + Math.abs(a.y - cy)) - (Math.abs(b.x - cx) + Math.abs(b.y - cy)); });
        return out;
    };
    // ---------------- Zamanlama (sn): A = Animasyon Suresi ----------------
    // ifadelerde ayni sayilar kullanilir (jsx/maps.jsx street)
    M.ST = { land: [0, 0.5], water: [0.1, 0.7], bld: [0.55, 0.8], camp: [0.7, 0.6], adm: [0.4, 0.9],
        road: { re: 0.15, se: 0.35, pr: 0.55, mw: 0.7 }, roadD: 0.75, rail: 0.95, railD: 0.6, stops: 1.3,
        st: 1.25, poi: 1.35, step: 0.05, lab: 1.75, labStep: 0.045, pin: 0.95, attr: 0.6 };
    M.streetLen = function (A) { return Math.round((1.75 + A + 2.6) * 100) / 100; };

    // ================= Pinler (kullanicinin ekledigi yerler) =================
    // enlem/boylam -> veri merkezine gore metre (x dogu, y guney)
    M.ll2m = function (lat, lon, lat0, lon0) { return [(lon - lon0) * Math.cos(lat0 * D2R) * MLON, -(lat - lat0) * MLAT]; };
    M.m2ll = function (x, y, lat0, lon0) { return [lat0 - y / MLAT, lon0 + x / (Math.cos(lat0 * D2R) * MLON)]; };
    // OSM sinif / tur (+ Nominatim extratags, ad) -> pin simgesi
    M.PIN_K = ["gen", "hosp", "uni", "metro", "tram", "train", "bus", "school", "mall"];
    M.pinKind = function (k, v, ex, n) {
        ex = ex || {}; k = String(k || ""); v = String(v || "");
        var nm = M.norm(n || "");
        if (v === "hospital" || v === "clinic" || k === "healthcare" || ex.healthcare === "hospital") { return "hosp"; }
        if (v === "university" || v === "college") { return "uni"; }
        if (v === "school" || v === "kindergarten") { return "school"; }
        if (v === "mall" || v === "department_store") { return "mall"; }
        if (v === "subway_entrance" || ex.station === "subway" || ex.station === "light_rail" || ex.subway === "yes" || ex.light_rail === "yes") { return "metro"; }
        if (v === "tram_stop" || ex.tram === "yes" || ex.station === "tram") { return "tram"; }
        if (v === "bus_stop" || v === "bus_station" || ex.bus === "yes") { return "bus"; }
        if ((k === "railway" && /^(station|halt|stop|platform)$/.test(v)) || (k === "public_transport" && /^(station|stop_position|platform|stop_area)$/.test(v)) || (k === "building" && v === "train_station")) {
            if (/(^| )(metro|m[0-9]+)( |$)/.test(nm)) { return "metro"; }
            if (/(^| )(tramvay|tram|t[0-9]+)( |$)/.test(nm)) { return "tram"; }
            if (k === "public_transport" && v === "platform") { return "bus"; }
            return "train";
        }
        // v5.4: etiket yoksa (Photon / elle) addan: hastane, universite, okul / lise, AVM, IZBAN, metro, otobus duragi
        if (k === "highway" || k === "place" || k === "boundary" || k === "landuse") { return "gen"; }
        if (/(^| )(hastane|hastanesi|hospital|klinik|clinic)( |$)/.test(nm)) { return "hosp"; }
        if (/(^| )(universite|universitesi|university|fakultesi|kampus|kampusu|campus)( |$)/.test(nm)) { return "uni"; }
        if (/(^| )(okul|okulu|lise|lisesi|ilkokulu|ortaokulu|koleji|school)( |$)/.test(nm)) { return "school"; }
        if (/(^| )(avm|mall|alisveris merkezi)( |$)/.test(nm)) { return "mall"; }
        if (/(^| )izban( |$)/.test(nm)) { return "train"; }
        if (/(^| )(metro|metrosu)( |$)/.test(nm)) { return "metro"; }
        if (/(^| )(otobus duragi|bus stop)( |$)/.test(nm)) { return "bus"; }
        return "gen";
    };
    // pin basindaki isaret: [renk ("p" pin / "b" kutu), kapali cokgen] (birim: f; +-8)
    function circ(x, y, r) { var o = [], i; for (i = 0; i < 12; i++) { o.push([Math.round((x + r * Math.cos(i * PI / 6)) * 100) / 100, Math.round((y + r * Math.sin(i * PI / 6)) * 100) / 100]); } return o; }
    function rc(a, b, c, d) { return [[a, b], [c, b], [c, d], [a, d]]; }
    M.GLYPH = {
        gen: [["p", circ(0, 0, 4.4)]],
        hosp: [["p", [[-2.6, -7], [2.6, -7], [2.6, -2.6], [7, -2.6], [7, 2.6], [2.6, 2.6], [2.6, 7], [-2.6, 7], [-2.6, 2.6], [-7, 2.6], [-7, -2.6], [-2.6, -2.6]]]],
        uni: [["p", [[0, -6.5], [8, -2.3], [0, 1.9], [-8, -2.3]]], ["p", [[-4.6, 0], [0, 2.6], [4.6, 0], [4.6, 4.4], [0, 6.6], [-4.6, 4.4]]]],
        metro: [["p", [[-7, 6], [-7, -6], [-3.8, -6], [0, -0.8], [3.8, -6], [7, -6], [7, 6], [4.2, 6], [4.2, -1.6], [0, 3.6], [-4.2, -1.6], [-4.2, 6]]]],
        train: [["p", [[-5, -7.5], [5, -7.5], [6, -6.5], [6, 3], [5, 4], [-5, 4], [-6, 3], [-6, -6.5]]], ["p", [[-4.6, 4.6], [-2.2, 4.6], [-3.6, 7.6], [-6, 7.6]]], ["p", [[4.6, 4.6], [2.2, 4.6], [3.6, 7.6], [6, 7.6]]],
            ["b", rc(-4, -5.8, 4, -1.4)], ["b", rc(-4.2, 0.4, -2.4, 2.2)], ["b", rc(2.4, 0.4, 4.2, 2.2)]],
        tram: [["p", [[-5.2, -4], [5.2, -4], [5.8, -3], [5.8, 4.6], [-5.8, 4.6], [-5.8, -3]]], ["p", [[-0.7, -4], [0.7, -4], [0.7, -6.4], [3.6, -6.4], [3.6, -7.8], [-3.6, -7.8], [-3.6, -6.4], [-0.7, -6.4]]],
            ["p", [[-4.2, 5.2], [-2, 5.2], [-3.2, 7.8], [-5.4, 7.8]]], ["p", [[4.2, 5.2], [2, 5.2], [3.2, 7.8], [5.4, 7.8]]], ["b", rc(-3.8, -2.4, 3.8, 1.2)]],
        bus: [["p", [[-6, -7], [6, -7], [6.8, -6], [6.8, 4.2], [-6.8, 4.2], [-6.8, -6]]], ["p", rc(-5.8, 4.2, -2.8, 7.4)], ["p", rc(2.8, 4.2, 5.8, 7.4)],
            ["b", rc(-5.2, -5.4, 5.2, -0.8)], ["b", rc(-5.2, 1, -3, 2.6)], ["b", rc(3, 1, 5.2, 2.6)]],
        school: [["p", [[0, -7.6], [7.4, -2.6], [-7.4, -2.6]]], ["p", rc(-6.2, -2.6, 6.2, 7)], ["b", rc(-1.6, 2.2, 1.6, 7)], ["b", rc(-4.8, -0.8, -2.4, 1.4)], ["b", rc(2.4, -0.8, 4.8, 1.4)]],
        mall: [["p", [[-6.4, -3.6], [6.4, -3.6], [7.2, 7.2], [-7.2, 7.2]]], ["p", [[-3.6, -3.6], [-3.6, -5.4], [-2.2, -7.4], [2.2, -7.4], [3.6, -5.4], [3.6, -3.6], [2.2, -3.6], [2.2, -5], [1.4, -6], [-1.4, -6], [-2.2, -5], [-2.2, -3.6]]],
            ["b", [[-2.6, -1.4], [2.6, -1.4], [2.6, -0.2], [-2.6, -0.2]]]]
    };
    // pin olculeri (f): govde yaricapi, bas merkezinin yuksekligi, goz yaricapi, isaret olcegi
    M.PINS = { r: 20, h: 50, eye: 14.5, gs: 1.05, sz: 30, drop: 0.55, gap: 0.6, tr: 1.1, hold: 1.4, z: 1.8 };
    // gorunum: tum pinler + pay ya da ilk pin cevresinde yaricap (hangisi buyukse); merkez = pinlerin kutusunun ortasi
    M.pinView = function (pins, R, asp) {
        asp = asp > 0 ? asp : 16 / 9;
        var e = M.osmExt(R, asp), p0 = pins[0], kc = Math.cos(p0.lat * D2R) * MLON, i, x, y, a = 0, b = 0, c = 0, d = 0;
        for (i = 1; i < pins.length; i++) {
            x = (pins[i].lon - p0.lon) * kc; y = -(pins[i].lat - p0.lat) * MLAT;
            if (x < a) { a = x; } if (x > b) { b = x; } if (y < c) { c = y; } if (y > d) { d = y; }
        }
        // pinler yatayda %74, dikeyde %62 icinde (etiketler pinin ustunde)
        // ilk pin merkezde kalabiliyorsa (tum pinler yaricap kadrajinda) merkez = ilk pin; yoksa pinlerin kutusuna sigdir
        var h0 = Math.max(Math.max(-a, b) / 0.74, Math.max(-c, d) / 0.62 * asp);
        if (h0 <= e[0]) { return { lat: r5(p0.lat), lon: r5(p0.lon), hx: Math.round(e[0]), hy: Math.round(e[1]), fit: false }; }
        var hx = Math.max((b - a) / 2 / 0.74, (d - c) / 2 / 0.62 * asp, e[0]), mx = (a + b) / 2, my = (c + d) / 2 - (d - c) * 0.04;
        return { lat: r5(p0.lat - my / MLAT), lon: r5(p0.lon + mx / kc), hx: Math.round(hx), hy: Math.round(hx / asp), fit: true };
    };
    // pin konumlari (px, genel gorunum) + etiket yerlesimi (ust, sag, sol, alt; cakisma / kadraj)
    M.pinLayout = function (m, pins) {
        var f = m.f, W = m.W, H = m.H, cx = W / 2, cy = H / 2, zm = m.zm || 1.08, vx = W / 2 / zm, vy = H / 2 / zm, mg = 14 * f, i, j, out = [], boxes = [];
        var PS = M.PINS, sz = Math.round(PS.sz * f * 10) / 10;
        for (i = 0; i < pins.length && i < 20; i++) {
            var p = pins[i], x = cx + (p.x - m.ox) * m.k, y = cy + (p.y - m.oy) * m.k;
            var q = { n: String(p.n || "").slice(0, 70), kind: M.GLYPH[p.kind] ? p.kind : "gen", x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, sz: sz, rp: [x - (PS.r + 2) * f, y - (PS.h + PS.r + 2) * f, x + (PS.r + 2) * f, y + 3 * f] };
            out.push(q); boxes.push(q.rp);
        }
        function inF(r) { return r[0] >= cx - vx + mg && r[2] <= cx + vx - mg && r[1] >= cy - vy + mg && r[3] <= cy + vy - mg; }
        function over(r) { var s = 0, k2, t; for (k2 = 0; k2 < boxes.length; k2++) { t = boxes[k2]; if (r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]) { s += (Math.min(r[2], t[2]) - Math.max(r[0], t[0])) * (Math.min(r[3], t[3]) - Math.max(r[1], t[1])); } } return s; }
        for (i = 0; i < out.length; i++) {
            var c = out[i];
            if (!c.n) { c.lb = null; continue; }
            var t = M.trunc(c.n, 40), w = M.textW(t, sz) * 1.16 + sz * 1.2, h = sz * 1.3, top = (PS.h + PS.r + 10) * f, side = (PS.r + 12) * f;
            var C = [[0, -top - h / 2], [side + w / 2, -PS.h * f], [-side - w / 2, -PS.h * f], [0, 12 * f + h / 2]], best = -1, bs = 1e18, r;
            for (j = 0; j < C.length; j++) {
                // ust / alt: kenara yakin pinde kutu kadraja kaydirilir (pinin ustunde kalir)
                if (j === 0 || j === 3) { C[j][0] = clamp(c.x + C[j][0], cx - vx + mg + w / 2, cx + vx - mg - w / 2) - c.x; C[j][0] = clamp(C[j][0], -w / 2 + 16 * f, w / 2 - 16 * f); }
                r = [c.x + C[j][0] - w / 2, c.y + C[j][1] - h / 2, c.x + C[j][0] + w / 2, c.y + C[j][1] + h / 2];
                var sc = over(r) + (inF(r) ? 0 : 1e9) + j;
                if (sc < bs) { bs = sc; best = j; }
                if (sc < 4) { break; }
            }
            c.t = t; c.lb = { x: Math.round(C[best][0] * 10) / 10, y: Math.round(C[best][1] * 10) / 10, w: w, h: h, s: best };
            boxes.push([c.x + c.lb.x - w / 2 - 4 * f, c.y + c.lb.y - h / 2 - 3 * f, c.x + c.lb.x + w / 2 + 4 * f, c.y + c.lb.y + h / 2 + 3 * f]);
        }
        m.pins = out;
    };
    // zamanlama: pin i'nin belirme ani T[i] (AE: katmanin giris noktasi), kamera anahtarlari [t, x, y, z], toplam sure
    M.pinPlan = function (m, A, cam) {
        var PS = M.PINS, n = m.pins.length, P0 = 0.85 + 0.55 * A, T = [], K = [[0, m.W / 2, m.H / 2, 1]], i, a, c, len;
        function r2(v) { return Math.round(v * 100) / 100; }
        if (!cam || !n) {
            for (i = 0; i < n; i++) { T.push(r2(P0 + i * PS.gap)); }
            len = (n ? T[n - 1] : P0) + 2.6;
        } else {
            a = P0 + PS.tr;
            for (i = 0; i < n; i++) {
                c = m.pins[i];
                K.push([r2(a - PS.tr), K[K.length - 1][1], K[K.length - 1][2], K[K.length - 1][3]]);
                K.push([r2(a), Math.round(c.x), Math.round(c.y - 40 * m.f), PS.z]);
                T.push(r2(a - (i ? 0.35 : 0.25)));
                a += PS.tr + PS.hold;
            }
            K.push([r2(a - PS.tr), K[K.length - 1][1], K[K.length - 1][2], K[K.length - 1][3]]);
            K.push([r2(a + 0.2), m.W / 2, m.H / 2, 1]);
            len = a + 2;
        }
        return { T: T, K: K, len: r2(Math.max(len, M.streetLen(A) * 0.8)), cam: !!(cam && n) };
    };
    // kamera: anahtarlar arasi "easy ease" (AE varsayilani: hiz 0, etki %33 = smoothstep) + itme; odak kadrajda tutulur
    M.camAt = function (K, t, W, H, push) {
        var i = 0, a, b, u;
        while (i < K.length - 1 && t > K[i + 1][0]) { i++; }
        a = K[i]; b = K[Math.min(i + 1, K.length - 1)];
        u = b[0] > a[0] ? clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : 1;
        if (t <= K[0][0]) { u = 0; b = a; }
        u = u * u * (3 - 2 * u);
        var x = a[1] + (b[1] - a[1]) * u, y = a[2] + (b[2] - a[2]) * u, z = Math.max(1, a[3] + (b[3] - a[3]) * u) * (push || 1), hw = W / 2 / z, hh = H / 2 / z;
        return [clamp(x, hw, W - hw), clamp(y, hh, H - hh), z];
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
    // Derece-dakika-saniye: 38\u00b030'05.6"N 27\u00b003'09.5"E / 38 30 5.6 K 27 3 9.5 D / N 38 30.09 E 27 3.16 -> [lon, lat] ya da null
    M.parseDMS = function (s) {
        s = String(s || "").toUpperCase().replace(/[\u2032\u2019\u00b4`]/g, "'").replace(/[\u2033\u201d\u201c]/g, "\"").replace(/\u00ba/g, "\u00b0");
        if (!/^[\s\d.,\u00b0'":;\/NSKGEWDB+-]+$/.test(s)) { return null; }
        var tk = s.match(/-?\d+(?:[.,]\d+)?|[NSKGEWDB]/g), nums = 0, i, g = [], cur = { n: [], h: "" }, pre = "";
        if (!tk) { return null; }
        for (i = 0; i < tk.length; i++) { if (/\d/.test(tk[i])) { nums++; } }
        if (nums < 3 && !/['"]/.test(s) && !/^\s*[NSKG]/.test(s)) { return null; }
        for (i = 0; i < tk.length; i++) {
            var t = tk[i];
            if (/\d/.test(t)) {
                if (cur.n.length >= 3) { g.push(cur); cur = { n: [], h: "" }; }
                if (pre && !cur.n.length) { cur.h = pre; pre = ""; }
                cur.n.push(parseFloat(t.replace(",", ".")));
            } else if (cur.n.length && !cur.h) { cur.h = t; g.push(cur); cur = { n: [], h: "" }; }
            else if (cur.n.length) { g.push(cur); cur = { n: [], h: "" }; pre = t; }
            else { pre = t; }
        }
        if (cur.n.length) { g.push(cur); }
        if (g.length === 1 && g[0].n.length >= 4 && g[0].n.length % 2 === 0) { var h2 = g[0].n.length / 2; g = [{ n: g[0].n.slice(0, h2), h: "" }, { n: g[0].n.slice(h2), h: g[0].h }]; }
        if (g.length !== 2) { return null; }
        function val(x) {
            var d = x.n[0], neg = d < 0 || x.h === "S" || x.h === "G" || x.h === "W" || x.h === "B";
            if ((x.n[1] !== undefined && (x.n[1] < 0 || x.n[1] >= 60)) || (x.n[2] !== undefined && (x.n[2] < 0 || x.n[2] >= 60))) { return NaN; }
            var v = Math.abs(d) + (x.n[1] || 0) / 60 + (x.n[2] || 0) / 3600;
            return neg ? -v : v;
        }
        var a = g[0], b = g[1];
        if (/[EWDB]/.test(a.h) && !/[EWDB]/.test(b.h)) { var tt = a; a = b; b = tt; }
        var lat = val(a), lon = val(b);
        if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180)) { return null; }
        return [Math.round(lon * 1e7) / 1e7, Math.round(lat * 1e7) / 1e7];
    };
    M.parseLL = function (s) {
        var nn = String(s || "").match(/\d+(?:[.,]\d+)?/g), dms = /['"\u2032\u2033]|\d\s*\u00b0\s*\d/.test(String(s || "")) || (nn && nn.length >= 4) || /^\s*[NSKGnskg]\s*\d/.test(String(s || "")) ? M.parseDMS(s) : null;
        if (dms) { return dms; }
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
