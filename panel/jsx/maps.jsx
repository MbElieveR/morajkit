/* FLUX Maps — harita sahneleri (yalnız After Effects). 1. aşama: çevrimdışı, Natural Earth (public domain) verisi.
 * Panel (js/maps.js) aranan konumları ve gereken bölgenin ülke halkalarını (enlem/boylam, kodlu) gönderir; projeksiyon,
 * görünür alana kırpma ve piksel toleransıyla sadeleştirme burada, kompozisyonun boyutuna ve en-boy oranına göre yapılır.
 * Kod js/maps-lib.js ile aynıdır (aşağıdaki MAPLIB bloğu tools/maps-sync.js ile kopyalanır): önizleme = AE çıktısı.
 *
 * Çıktı: tek prekomp "FLUX Harita · <sahne> · <konum>". İçinde:
 *  - "Kontrol" null'ı: renkler (Arka Plan, Deniz, Kara, Sınır, Izgara, Vurgu, Pin, Rota, Yazı, Etiket Kutusu),
 *    kaydırıcılar (Animasyon Süresi, Sınır / Vurgu / Rota kalınlığı, Pin Boyu, Etiket Boyutu, Izgara Opaklığı, Yakınlaşma,
 *    kamera eğimi / uzaklığı) ve onay kutuları (Izgara, Etiketler, Mesafe). Özelleştir panelinde görünür.
 *  - Deniz, Ülkeler (her ülke bir grup; sınır + dolgu tek yerde), Izgara, Vurgu, Rota, Pin, Dalga, Uçak, Etiket katmanları:
 *    hepsi ayrı, taşınabilir; tüm hareket ifadelerle Kontrol'e bağlı (anahtar kare yok, panel kapalıyken çalışır).
 *  - Dünya Yakınlaşma: ortografik küre (ifadeli yollar, "Küre Sürücü" null'ı) hedefe döner + yaklaşır, düz haritaya geçer.
 *  - Kamera Uçuşu: 3D harita katmanları + AE kamerası noktalar arasında gezer.
 * Yerleşim: seçili katman varsa harita onun hemen üstüne, giriş / çıkış noktası eşlenerek; yoksa oynatma imlecinde en üste.
 * Stil "custom": P.cust renkleri (FMAP.style) Kontrol'deki Color Control'lere yazılır.
 * Dosya UTF-8 BOM'lu ve kod ASCII-güvenli: BOM'suz okunursa (Windows 1254) bile derlenir (tools/maps-sync.js).
 * Moraj.ext("maps", ...) — host.jsx'ten sonra yüklenir. ES3.
 */
Moraj.ext("maps", function (AE, H) {
    var Fail = H.Fail, clamp = H.clamp;
    // @MAPLIB-BEGIN (tools/maps-sync.js üretir — elle değiştirmeyin; kaynak: js/maps-lib.js)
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
    // @MAPLIB-END

    var NAMES = {
        globe: ["Dünya Yakınlaşma", "Globe Zoom"], country: ["Ülke Vurgusu", "Country Highlight"], pin: ["Konum Pini", "Location Pin"],
        route: ["Rota", "Route"], fly: ["Kamera Uçuşu", "Flyover"]
    };
    var MAXPTS = 16000, MAXRINGS = 1400;

    function q(s) { return "\"" + String(s).replace(/\\/g, "\\\\").replace(/"/g, "\\\"").replace(/[\r\n]+/g, " ") + "\""; }
    function N(v) { return String(Math.round(v * 100) / 100); }
    function K(nm) { return "thisComp.layer(\"Kontrol\").effect(" + q(nm) + ")(1)"; }
    var HDR = "var A=Math.max(0.1," + K("Animasyon Süresi") + ");";
    function TX(ab) { return "(" + N(ab[0]) + "+" + N(ab[1]) + "*A)"; }
    function ptsX(p) { var a = [], i; for (i = 0; i < p.length; i++) { a.push("[" + N(p[i][0]) + "," + N(p[i][1]) + "]"); } return "[" + a.join(",") + "]"; }
    function arrX(a) { var o = [], i; for (i = 0; i < a.length; i++) { o.push(String(Math.round(a[i] * 1e4) / 1e4)); } return "[" + o.join(",") + "]"; }

    function fluxFolder() {
        try {
            var pr = app.project, i;
            for (i = 1; i <= pr.numItems; i++) { var it = pr.item(i); if (it instanceof FolderItem && it.name === "FLUX") { return it; } }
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

    // ---------------- Şekil yardımcıları (kap zinciri: AE özellik nesneleri addProperty sonrası geçersizleşebilir) ----------------
    function node(S, ch) {
        var C = S.property("ADBE Root Vectors Group"), i;
        for (i = 0; ch && i < ch.length; i++) { C = C.property(ch[i]).property("ADBE Vectors Group"); }
        return C;
    }
    function gT(S, ch) { // ch: grubun zinciri (son eleman grubun kendisi)
        var C = node(S, ch.slice(0, ch.length - 1));
        return C.property(ch[ch.length - 1]).property("ADBE Vector Transform Group");
    }
    function grp(S, ch, nm) { var G = node(S, ch).addProperty("ADBE Vector Group"); G.name = nm; return (ch || []).concat([G.propertyIndex]); }
    function path(S, ch, pts, closed, ex) {
        var p = node(S, ch).addProperty("ADBE Vector Shape - Group"), sh;
        if (pts) {
            sh = new Shape(); sh.vertices = pts; sh.closed = !!closed;
            p.property("ADBE Vector Shape").setValue(sh);
        }
        if (ex) { p.property("ADBE Vector Shape").expression = ex; }
        return p.propertyIndex;
    }
    function bez(S, ch, v, ins, outs) {
        var p = node(S, ch).addProperty("ADBE Vector Shape - Group"), sh = new Shape();
        sh.vertices = v; sh.inTangents = ins; sh.outTangents = outs; sh.closed = true;
        p.property("ADBE Vector Shape").setValue(sh);
    }
    function ell(S, ch, d, pos, sizeX) {
        var e = node(S, ch).addProperty("ADBE Vector Shape - Ellipse");
        e.property("ADBE Vector Ellipse Size").setValue([d, d]);
        if (pos) { e.property("ADBE Vector Ellipse Position").setValue(pos); }
        if (sizeX) { e.property("ADBE Vector Ellipse Size").expression = sizeX; }
    }
    function setX(p, v) { if (typeof v === "string") { p.expression = v; } else if (v !== undefined && v !== null) { p.setValue(v); } }
    function fill(S, ch, colX, opX) {
        var f = node(S, ch).addProperty("ADBE Vector Graphic - Fill");
        f.property("ADBE Vector Fill Color").setValue([1, 1, 1, 1]);
        f.property("ADBE Vector Fill Color").expression = colX;
        setX(f.property("ADBE Vector Fill Opacity"), opX);
        return f.propertyIndex;
    }
    function stroke(S, ch, colX, wX, opX) {
        var s = node(S, ch).addProperty("ADBE Vector Graphic - Stroke");
        s.property("ADBE Vector Stroke Color").setValue([1, 1, 1, 1]);
        s.property("ADBE Vector Stroke Color").expression = colX;
        setX(s.property("ADBE Vector Stroke Width"), wX);
        setX(s.property("ADBE Vector Stroke Opacity"), opX);
        try { s.property("ADBE Vector Stroke Line Cap").setValue(2); } catch (e1) { }
        try { s.property("ADBE Vector Stroke Line Join").setValue(2); } catch (e2) { }
        return s.propertyIndex;
    }
    function trim(S, ch, endX) {
        var t = node(S, ch).addProperty("ADBE Vector Filter - Trim");
        t.property("ADBE Vector Trim End").expression = endX;
    }

    // ---------------- Katmanlar ----------------
    function layer(B, nm, three) {
        var S = B.pc.layers.addShape();
        S.name = AE.layerName(B.pc, nm);
        if (three) { try { S.threeDLayer = true; } catch (e0) { } }
        var z = three ? [0, 0, 0] : [0, 0];
        AE.tf(S, "ADBE Anchor Point").setValue(z);
        AE.tf(S, "ADBE Position").setValue(z);
        try { S.label = 13; } catch (e1) { }
        B.made.push(S);
        return S;
    }
    function parent(B, X) { if (B.Hn) { try { X.parent = B.Hn; } catch (e) { } } }
    function opX(B, L, ex) { AE.tf(L, "ADBE Opacity").expression = ex; }
    function orient(X) { try { X.autoOrient = AutoOrientType.CAMERA_OR_POINT_OF_INTEREST; } catch (e) { } }

    // Kontrol null'ı ve Expression Control'leri
    function controls(B) {
        var L = B.pc.layers.addNull(), S = B.S, id = B.id, names = [];
        L.name = "Kontrol";
        try { L.label = 2; } catch (e0) { }
        try { AE.tf(L, "ADBE Position").setValue([B.W / 2, B.H / 2]); } catch (e1) { }
        function col(nm, hex) { AE.colorCtl(L, nm, AE.rgb(hex, [1, 1, 1])); names.push(nm); }
        function sl(nm, v) { AE.slider(L, nm, v); names.push(nm); }
        function cb(nm, v) {
            try {
                var e = AE.fx(L).addProperty("ADBE Checkbox Control"); e.name = nm;
                AE.fxp(L, nm, "ADBE Checkbox Control-0001", /checkbox|onay/i).setValue(v ? 1 : 0);
                names.push(nm);
            } catch (x) { }
        }
        if (id === "globe") { col("Arka Plan", S.bg); }
        col("Deniz Rengi", S.sea);
        col("Kara Rengi", S.land);
        if (B.bands[1]) { col("Kara Rengi 2", S.land2); }
        if (B.bands[2]) { col("Kara Rengi 3", S.land3); }
        col("Sınır Rengi", S.line);
        col("Izgara Rengi", S.grid);
        col("Vurgu Rengi", S.acc);
        col("Pin Rengi", S.pin);
        if (id === "route" || id === "fly") { col("Rota Rengi", S.route); }
        col("Yazı Rengi", S.ink);
        col("Etiket Kutusu", S.box);
        sl("Animasyon Süresi", B.A);
        sl("Sınır Kalınlığı", N(1.1 * B.f) * 1);
        if (id === "country" || id === "globe") { sl("Vurgu Kalınlığı", N(3 * B.f) * 1); }
        sl("Pin Boyu", 100);
        if (id === "route" || id === "fly") { sl("Rota Kalınlığı", N(5 * B.f) * 1); }
        sl("Etiket Boyutu", 100);
        sl("Izgara Opaklığı", 40);
        if (id !== "globe" && id !== "fly") { sl("Yakınlaşma", 8); }
        if (id === "fly") { sl("Kamera Eğimi", 50); sl("Kamera Uzaklığı", 100); }
        cb("Izgara", B.grid);
        cb("Etiketler", B.labels);
        if (id === "route") { cb("Mesafe", B.dist); }
        return { L: L, names: names };
    }

    // Tam ekran dolgu (Arka Plan / Deniz)
    function fullRect(B, nm, colNm) {
        var S = layer(B, nm, false), ch = grp(S, null, nm);
        var r = node(S, ch).addProperty("ADBE Vector Shape - Rect");
        r.property("ADBE Vector Rect Size").setValue([B.W * 1.4, B.H * 1.4]);
        r.property("ADBE Vector Rect Position").setValue([B.W / 2, B.H / 2]);
        fill(S, ch, K(colNm));
        return S;
    }

    // Ülkeler: her ülke bir grup (yalnız yollar), kökte tek Sınır + Dolgu
    function lands(B, list, nm, colNm) {
        if (!list.length) { return null; }
        var S = layer(B, nm, B.fly), i, j;
        for (i = 0; i < list.length; i++) {
            var ch = grp(S, null, list[i].n);
            for (j = 0; j < list[i].r.length; j++) { path(S, ch, list[i].r[j], true); }
        }
        stroke(S, null, K("Sınır Rengi"), K("Sınır Kalınlığı"));
        fill(S, null, K(colNm));
        return S;
    }
    // Izgara (Mercator: düz çizgiler)
    function grid(B) {
        var lines = FMAP.grid(B.v, B.fly ? B.ext : 20), S, i, ch;
        if (!lines.length) { return null; }
        S = layer(B, "Izgara", B.fly);
        ch = grp(S, null, "Çizgiler");
        for (i = 0; i < lines.length; i++) { path(S, ch, lines[i], false); }
        stroke(S, ch, K("Izgara Rengi"), N(1.2 * B.f));
        opX(B, S, "var g=" + K("Izgara") + "*" + K("Izgara Opaklığı") + ";" + (B.id === "globe" ? FMAP.globeMixExpr(false) + "*g/100" : "g"));
        return S;
    }
    // Ülke vurgusu: kontur çizilerek belirir, dolgu sonra
    function highlight(B, rings, nm, t0) {
        if (!rings.length) { return null; }
        var S = layer(B, "Vurgu · " + nm, B.fly), i, ck, cd;
        ck = grp(S, null, "Kontur");
        for (i = 0; i < rings.length; i++) { path(S, ck, rings[i], true); }
        cd = grp(S, null, "Dolgu");
        for (i = 0; i < rings.length; i++) { path(S, cd, rings[i], true); }
        if (B.id === "globe") {
            stroke(S, ck, K("Vurgu Rengi"), K("Vurgu Kalınlığı"));
            fill(S, cd, K("Vurgu Rengi"), 70);
        } else {
            trim(S, ck, FMAP.EZ + HDR + "E((time-" + N(t0) + ")/A)*100");
            stroke(S, ck, K("Vurgu Rengi"), K("Vurgu Kalınlığı"));
            fill(S, cd, K("Vurgu Rengi"), FMAP.EZ + HDR + "E((time-" + N(t0) + "-A*0.5)/(A*0.5))*70");
        }
        return S;
    }

    // ---------------- Pin, nokta, dalga, etiket ----------------
    var PIN_R = 20, PIN_H = 50;
    function pinShape(S, ch, f) {
        var r = PIN_R * f, h = PIN_H * f, k = r * 0.5523;
        bez(S, ch, [[0, 0], [-r, -h], [0, -h - r], [r, -h]],
            [[r * 0.35, -r * 0.6], [0, r * 0.75], [-k, 0], [0, -k]],
            [[-r * 0.35, -r * 0.6], [0, -k], [k, 0], [0, r * 0.75]]);
    }
    // Pin: ucu konumda; düşüp hafifçe sekerek oturur (B: back-out)
    function pin(B, P, nm, ab, dropDur) {
        var S = layer(B, "Pin · " + nm, B.fly), f = B.f, ch;
        AE.tf(S, "ADBE Position").setValue(B.fly ? [P[0], P[1], 0] : [P[0], P[1]]);
        if (B.fly) { orient(S); }
        ch = grp(S, null, "Pin");
        pinShape(S, ch, f);
        fill(S, ch, K("Pin Rengi"));
        ch = grp(S, null, "Göz");
        ell(S, ch, PIN_R * f * 0.84, [0, -PIN_H * f]);
        fill(S, ch, K("Etiket Kutusu"));
        var T = TX(ab), D = dropDur;
        AE.tf(S, "ADBE Position").expression = FMAP.EZ + HDR + "var T=" + T + ",u=(time-T)/" + D + ",s=" + K("Pin Boyu") + "/100;" +
            (B.fly ? "[value[0],value[1]-(1-B(u))*" + N(160 * f) + "*s,value[2]]" : "[value[0],value[1]-(1-B(u))*" + N(160 * f) + "*s]");
        AE.tf(S, "ADBE Scale").expression = "var s=" + K("Pin Boyu") + ";" + (B.fly ? "[s,s,s]" : "[s,s]");
        opX(B, S, FMAP.EZ + HDR + "var T=" + T + ";time<T?0:Math.min(100,(time-T)*800)");
        parent(B, S);
        return S;
    }
    // Rota uç noktası: küçük dolu daire + halka, zamanında belirir
    function dot(B, P, nm, ab) {
        var S = layer(B, "Nokta · " + nm, B.fly), ch;
        AE.tf(S, "ADBE Position").setValue(B.fly ? [P[0], P[1], 0] : [P[0], P[1]]);
        if (B.fly) { orient(S); }
        ch = grp(S, null, "Halka");
        ell(S, ch, 30 * B.f);
        fill(S, ch, K("Etiket Kutusu"));
        stroke(S, ch, K("Pin Rengi"), N(4 * B.f));
        ch = grp(S, null, "Nokta");
        ell(S, ch, 12 * B.f);
        fill(S, ch, K("Pin Rengi"));
        AE.tf(S, "ADBE Scale").expression = FMAP.EZ + HDR + "var T=" + TX(ab) + ",s=B((time-T)/0.45)*" + K("Pin Boyu") + ";" + (B.fly ? "[s,s,s]" : "[s,s]");
        parent(B, S);
        return S;
    }
    // Radar dalgaları + yer gölgesi
    function waves(B, P, nm, ab, n, period) {
        var S = layer(B, "Dalga · " + nm, B.fly), i, ch, f = B.f;
        AE.tf(S, "ADBE Position").setValue(B.fly ? [P[0], P[1], 0] : [P[0], P[1]]);
        var T = TX(ab);
        for (i = 0; i < n; i++) {
            ch = grp(S, null, "Dalga " + (i + 1));
            ell(S, ch, 240 * f);
            stroke(S, ch, K("Pin Rengi"), N(3 * f));
            fill(S, ch, K("Pin Rengi"), 10);
            var x = HDR + "var x=(time-" + T + ")/" + N(period) + "-" + N(i / n) + ";";
            gT(S, ch).property("ADBE Vector Scale").expression = x + "var ph=x<0?0:x-Math.floor(x),s=ph*" + K("Pin Boyu") + ";[s,s]";
            gT(S, ch).property("ADBE Vector Group Opacity").expression = x + "x<0?0:(1-(x-Math.floor(x)))*100";
        }
        ch = grp(S, null, "Gölge");
        ell(S, ch, 34 * f);
        fill(S, ch, "[0,0,0,1]", 35);
        gT(S, ch).property("ADBE Vector Scale").expression = FMAP.EZ + HDR + "var s=O((time-" + T + ")/0.3)*" + K("Pin Boyu") + ";[s,s*0.42]";
        parent(B, S);
        return S;
    }
    // Etiket: yazı (FLUX font rolü) + arkasında yazıya göre büyüyen hap kutu
    function label(B, str, P, nm, ab, lift, size, role, w) {
        var f = B.f, sz = Math.round((size || 34) * f);
        var X = AE.newText(B.pc, str, sz, AE.rgb(B.S.ink, [1, 1, 1]), "Etiket · " + nm, role || "body", w || 700);
        B.made.push(X);
        var fontNm = "";
        try { fontNm = X.property("ADBE Text Properties").property("ADBE Text Document").value.font; } catch (e0) { }
        var cap = AE.fontCap ? AE.fontCap(fontNm) : 0.36;
        if (B.fly) { try { X.threeDLayer = true; } catch (e1) { } orient(X); }
        AE.tf(X, "ADBE Anchor Point").setValue(B.fly ? [0, -cap * sz, 0] : [0, -cap * sz]);
        AE.tf(X, "ADBE Position").setValue(B.fly ? [P[0], P[1], 0] : [P[0], P[1]]);
        try { var fn = AE.addFx(X, "ADBE Fill", "Renk"); AE.fxp(X, fn, "ADBE Fill-0002", /colou?r|renk/i).expression = K("Yazı Rengi"); } catch (e2) { }
        var T = TX(ab), up = lift || "0";
        AE.tf(X, "ADBE Position").expression = FMAP.EZ + HDR + "var T=" + T + ",u=O((time-T)/0.45);" +
            (B.fly ? "[value[0],value[1]-(" + up + ")-(1-u)*" + N(14 * f) + ",value[2]]" : "[value[0],value[1]-(" + up + ")-(1-u)*" + N(14 * f) + "]");
        AE.tf(X, "ADBE Scale").expression = "var s=" + K("Etiket Boyutu") + ";" + (B.fly ? "[s,s,s]" : "[s,s]");
        opX(B, X, FMAP.EZ + HDR + "var T=" + T + ";" + K("Etiketler") + "*O((time-T)/0.35)*100");
        try { X.label = 9; } catch (e3) { }
        // kutu: yazının dönüşümünü izler (ebeveyn yok; ifadeyle)
        var S = layer(B, "Kutu · " + nm, B.fly), ch = grp(S, null, "Kutu"), Lr = "thisComp.layer(" + q(X.name) + ")";
        var r = node(S, ch).addProperty("ADBE Vector Shape - Rect"), rx = "var r=" + Lr + ".sourceRectAtTime(time,false);";
        r.property("ADBE Vector Rect Size").expression = rx + "[r.width+" + N(sz * 1.1) + ",r.height+" + N(sz * 0.7) + "]";
        r.property("ADBE Vector Rect Position").expression = rx + "[r.left+r.width/2,r.top+r.height/2]";
        r.property("ADBE Vector Rect Roundness").setValue(sz * 2);
        fill(S, ch, K("Etiket Kutusu"), 92);
        if (B.fly) { orient(S); }
        AE.tf(S, "ADBE Anchor Point").expression = Lr + ".transform.anchorPoint";
        AE.tf(S, "ADBE Position").expression = Lr + ".transform.position";
        AE.tf(S, "ADBE Scale").expression = Lr + ".transform.scale";
        opX(B, S, Lr + ".transform.opacity");
        parent(B, X); parent(B, S);
        try { S.moveAfter(X); } catch (e4) { }
        return X;
    }

    // ---------------- Küre (ortografik, ifadeli yollar) ----------------
    function ringInts(r) { var a = [], i; for (i = 0; i < r.length; i++) { a.push(Math.round(r[i][0] * 100)); a.push(Math.round(r[i][1] * 100)); } return a.join(","); }
    // FMAP.ortho ile aynı formül
    function globePath(r) {
        return "var D=thisComp.layer(\"Küre Sürücü\").transform.position,a=[" + ringInts(r) + "],q=[],k=Math.PI/18000,l0=D[0]*Math.PI/180,p0=D[1]*Math.PI/180,R=D[2]," +
            "cx=thisComp.width/2,cy=thisComp.height/2,sp=Math.sin(p0),cp=Math.cos(p0),i,l,p,cl,x,y,z,m;" +
            "for(i=0;i<a.length;i+=2){l=a[i]*k-l0;p=a[i+1]*k;cl=Math.cos(p);x=cl*Math.sin(l);y=cp*Math.sin(p)-sp*cl*Math.cos(l);z=sp*Math.sin(p)+cp*cl*Math.cos(l);" +
            "if(z<0){m=Math.sqrt(x*x+y*y)||1;x/=m;y/=m;}q.push([cx+R*x,cy-R*y]);}createPath(q,[],[],true);";
    }
    function globe(B, G, land, tgt, tnm) {
        var pc = B.pc, W = B.W, Hh = B.H, i, S, ch, inv = FMAP.globeMixExpr(true);
        var D = pc.layers.addNull();
        D.name = AE.layerName(pc, "Küre Sürücü");
        try { D.threeDLayer = true; } catch (e0) { }
        AE.tf(D, "ADBE Position").setValue([G.l1, G.p1, G.R1]);
        AE.tf(D, "ADBE Position").expression = FMAP.globeExpr(G);
        try { D.enabled = false; } catch (e1) { }
        try { D.shy = true; } catch (e2) { }
        B.made.push(D);
        var RX = "thisComp.layer(\"Küre Sürücü\").transform.position[2]";
        // atmosfer (yumuşak hale)
        S = layer(B, "Küre · Atmosfer", false);
        ch = grp(S, null, "Hale");
        ell(S, ch, 100, [W / 2, Hh / 2], "var d=2*(" + RX + "+" + N(26 * B.f) + ");[d,d]");
        fill(S, ch, K("Vurgu Rengi"), 30);
        AE.blur(S, 40 * B.f);
        opX(B, S, "var R=" + RX + ";Math.max(0,Math.min(1," + N(Math.min(W, Hh) * 0.6) + "/R))*(" + inv + ")");
        // okyanus
        S = layer(B, "Küre · Okyanus", false);
        ch = grp(S, null, "Okyanus");
        ell(S, ch, 100, [W / 2, Hh / 2], "var d=2*" + RX + ";[d,d]");
        fill(S, ch, K("Deniz Rengi"));
        opX(B, S, inv);
        // kara
        S = layer(B, "Küre · Kara", false);
        for (i = 0; i < land.length; i++) { ch = grp(S, null, "Kara " + (i + 1)); path(S, ch, null, true, globePath(land[i])); }
        fill(S, null, K("Kara Rengi"));
        opX(B, S, inv);
        // hedef ülke
        if (tgt.length) {
            S = layer(B, "Küre · " + tnm, false);
            ch = grp(S, null, tnm);
            for (i = 0; i < tgt.length; i++) { path(S, ch, null, true, globePath(tgt[i])); }
            fill(S, ch, K("Vurgu Rengi"));
            opX(B, S, FMAP.EZ + HDR + "E((time-A*0.35)/(A*0.3))*(" + inv + ")");
        }
        // kenar
        S = layer(B, "Küre · Kenar", false);
        ch = grp(S, null, "Kenar");
        ell(S, ch, 100, [W / 2, Hh / 2], "var d=2*" + RX + ";[d,d]");
        stroke(S, ch, K("Sınır Rengi"), N(1.5 * B.f));
        opX(B, S, inv);
    }

    // ---------------- Rota ----------------
    function routeLayer(B, pts, uX) {
        var S = layer(B, "Rota", B.fly), ch;
        ch = grp(S, null, "İz");
        path(S, ch, pts, false);
        stroke(S, ch, K("Rota Rengi"), K("Rota Kalınlığı") + "*0.5", 28);
        ch = grp(S, null, "Çizgi");
        path(S, ch, pts, false);
        trim(S, ch, uX + "*100");
        stroke(S, ch, K("Rota Rengi"), K("Rota Kalınlığı"));
        parent(B, S);
        return S;
    }
    // Uçak (üstten görünüş, +x yönüne bakar) yol boyunca gider
    function plane(B, pts, uX) {
        var S = layer(B, "Uçak", false), ch, s = 1.7 * B.f;
        ch = grp(S, null, "Uçak");
        var P = [[16, 0], [6, 2.2], [-2, 13], [-6, 13], [-1, 2.2], [-10, 2], [-14, 6], [-16, 6], [-13, 0], [-16, -6], [-14, -6], [-10, -2], [-1, -2.2], [-6, -13], [-2, -13], [6, -2.2]], i;
        for (i = 0; i < P.length; i++) { P[i] = [P[i][0] * s, P[i][1] * s]; }
        path(S, ch, P, true);
        fill(S, ch, K("Rota Rengi"));
        stroke(S, ch, K("Etiket Kutusu"), N(1.5 * B.f));
        var head = FMAP.EZ + FMAP.ALX + HDR + "var u=" + uX + ",p=" + ptsX(pts) + ",a=AL(p,u);";
        AE.tf(S, "ADBE Position").expression = head + "[a[0],a[1]]";
        AE.tf(S, "ADBE Rotation").expression = head + "a[2]";
        AE.tf(S, "ADBE Scale").expression = "var s=" + K("Pin Boyu") + ";[s,s]";
        opX(B, S, FMAP.EZ + HDR + "var u=" + uX + ";Math.min(1,u/0.04,(1-u)/0.04)*100");
        try { AE.shadow(S); } catch (e) { }
        parent(B, S);
        return S;
    }

    // ---------------- Kamera uçuşu ----------------
    function camera(B, pts) {
        var C = null, W = B.W, Hh = B.H, Z = W * 1.3889;
        try { C = B.pc.layers.addCamera("Kamera", [W / 2, Hh / 2]); } catch (e0) { return null; }
        C.name = AE.layerName(B.pc, "Kamera");
        try { C.property("ADBE Camera Options Group").property("ADBE Camera Zoom").setValue(Z); } catch (e1) { }
        try { C.autoOrient = AutoOrientType.CAMERA_OR_POINT_OF_INTEREST; } catch (e2) { }
        var head = FMAP.EZ + HDR + "var p=" + ptsX(pts) + ",T0=" + N(FMAP.FLY_IN) + ",H0=" + N(FMAP.FLY_HOLD) + ",n=p.length,c;" +
            "if(n<2||time<=T0){c=p[0];}else{var x=(time-T0)/(A+H0),i=Math.floor(x);if(i>=n-1){c=p[n-1];}else{var f=(x-i)*(A+H0)-H0,u=f<0?0:E(f/A);" +
            "c=[p[i][0]+(p[i+1][0]-p[i][0])*u,p[i][1]+(p[i+1][1]-p[i][1])*u];}}";
        AE.tf(C, "ADBE Anchor Point").expression = head + "[c[0],c[1],0]";
        AE.tf(C, "ADBE Position").expression = head + "var g=E(time/T0),tl=(" + K("Kamera Eğimi") + "-(" + K("Kamera Eğimi") + "-12)*(1-g))*Math.PI/180," +
            "D=" + N(Z) + "*" + K("Kamera Uzaklığı") + "/100*(1+1.8*(1-g));[c[0],c[1]+D*Math.sin(tl),-D*Math.cos(tl)]";
        B.made.push(C);
        return C;
    }
    // ufuk sisi: uzak kenarı denizle yumuşatır (2D)
    function haze(B) {
        var S = layer(B, "Ufuk", false), ch = grp(S, null, "Sis");
        var r = node(S, ch).addProperty("ADBE Vector Shape - Rect");
        r.property("ADBE Vector Rect Size").setValue([B.W * 1.6, B.H * 0.5]);
        r.property("ADBE Vector Rect Position").setValue([B.W / 2, -B.H * 0.06]);
        fill(S, ch, K("Deniz Rengi"));
        AE.blur(S, B.H * 0.12);
        return S;
    }

    // ---------------- Yük (panelden gelen) doğrulama ----------------
    function num(v, a, b) { v = Number(v); return isFinite(v) ? clamp(v, a, b) : null; }
    function locsOf(P) {
        var L = [], src = P.locs || [], i, o, bb;
        for (i = 0; i < src.length && L.length < 12; i++) {
            o = src[i] || {};
            var lon = num(o.lon, -540, 540), lat = num(o.lat, -85, 85);
            if (lon === null || lat === null) { continue; }
            bb = null;
            if (o.bb && o.bb.length === 4) { bb = [num(o.bb[0], -540, 540), num(o.bb[1], -85, 85), num(o.bb[2], -540, 720), num(o.bb[3], -85, 85)]; if (bb[0] === null || bb[1] === null || bb[2] === null || bb[3] === null || bb[2] < bb[0]) { bb = null; } }
            L.push({ n: String(o.n || "").slice(0, 60) || (N(lat) + ", " + N(lon)), lon: lon, lat: lat, bb: bb, k: String(o.k || "pt") });
        }
        return L;
    }
    function decList(a, max) {
        var out = [], i;
        if (!a || !a.length) { return out; }
        for (i = 0; i < a.length && out.length < max; i++) { if (typeof a[i] === "string" && a[i].length > 3) { var r = FMAP.dec(a[i], 100); if (r.length >= 3) { out.push(r); } } }
        return out;
    }
    function geoOf(P) {
        var out = [], c = (P.geo && P.geo.c) || [], i;
        for (i = 0; i < c.length && i < 400; i++) {
            var e = c[i];
            if (!e || !e.length) { continue; }
            var r = decList(e[3], 400);
            if (r.length) { out.push({ iso: String(e[0] || ""), n: String(e[1] || e[0] || "?").slice(0, 60), b: Number(e[2]) || 0, ll: r }); }
        }
        return out;
    }

    // ---------------- yardımcılar ----------------
    // E(x) = y tersi (FMAP.E küpik ease in-out)
    function einv(y) {
        y = clamp(y, 0, 1);
        if (y < 0.5) { return Math.pow(y / 4, 1 / 3); }
        return 1 - Math.pow(2 * (1 - y), 1 / 3) / 2;
    }
    // nokta dizisinde her noktanın yay oranı
    function legFr(p) {
        var L = [0], t = 0, i;
        for (i = 1; i < p.length; i++) { t += Math.sqrt(Math.pow(p[i][0] - p[i - 1][0], 2) + Math.pow(p[i][1] - p[i - 1][1], 2)); L.push(t); }
        for (i = 0; i < L.length; i++) { L[i] = t > 0 ? L[i] / t : 0; }
        return L;
    }
    // Mesafe etiketi: yay üzerinde, sayarak artar
    function distLabel(B, rp, rs, n) {
        var f = B.f, mid = FMAP.along(rp, 0.5), unit = B.P_unit, sep = B.en ? "," : ".";
        var km = rs.km[rs.km.length - 1], F = unit === "mi" ? 0.621371192 : 1, txt = FMAP.fmtDist(km, unit, B.en ? "en" : "tr");
        var pos = [clamp(mid[0], B.W * 0.12, B.W * 0.88), clamp(mid[1] - 64 * f, B.H * 0.1, B.H * 0.9)];
        var X = label(B, txt, pos, B.en ? "Distance" : "Mesafe", [0.4, 0], "0", 40, "head", 800);
        X.property("ADBE Text Properties").property("ADBE Text Document").expression = FMAP.EZ + FMAP.KMX + HDR +
            "var u=E((time-0.4)/A),d=KM(" + arrX(rs.fr) + "," + arrX(rs.km) + ",u)*" + F + ";NUM(d," + q(sep) + ")+" + q(unit === "mi" ? " mi" : " km");
        AE.tf(X, "ADBE Opacity").expression = FMAP.EZ + HDR + "var T=0.4;" + K("Etiketler") + "*" + K("Mesafe") + "*O((time-T)/0.35)*100";
        return X;
    }

    return function (comp, P, warns, list) {
        var id = String(P.id || "");
        if (!FMAP.SCN[id]) { throw new Fail("UNKNOWN", P.id); }
        var locs = locsOf(P);
        if (!locs.length) { throw new Fail("MAP_NOLOC"); }
        if (id === "route" && locs.length < 2) { throw new Fail("MAP_ROUTE2"); }
        if ((id === "globe" || id === "country") && locs.length > 1) { warns.push("MAP_FIRST"); locs = [locs[0]]; }
        var W = comp.width, Hh = comp.height, i, j, fr = 30, fd;
        try { fr = comp.frameRate || (1 / comp.frameDuration) || 30; } catch (e0) { }
        fd = 1 / fr;
        // Yerleşim: seçili katman varsa (en üstteki) haritayı hemen üstüne koy, giriş / çıkış noktasını eşle;
        // yoksa oynatma imlecinden başlat, en üste koy.
        var anchor = null, t0 = 0, span = 0;
        for (i = 0; list && i < list.length; i++) {
            try { if (list[i] && list[i].containingComp === comp && (!anchor || list[i].index < anchor.index)) { anchor = list[i]; } } catch (eA) { }
        }
        if (anchor) {
            try { t0 = Number(anchor.inPoint) || 0; span = Number(anchor.outPoint) - t0; } catch (eB) { anchor = null; t0 = 0; }
            if (!(span > fd)) { anchor = null; t0 = 0; }
        }
        if (!anchor) {
            try { t0 = clamp(Number(comp.time) || 0, 0, comp.duration); } catch (e1) { t0 = 0; }
            if (comp.duration - t0 < 1) { t0 = 0; }
        }
        var A = num(P.dur, 0.3, 30);
        if (A === null) { A = FMAP.SCN[id].A; }
        var Pn = { id: id, locs: locs };
        var len = FMAP.length(Pn, A), dur = Math.max(len, anchor ? span : comp.duration - t0);
        if (anchor) { if (span + fd < len) { warns.push("MAP_CUT"); } }
        else if (t0 + len > comp.duration + fd) { warns.push("MAP_LONG"); }
        // stil: hazır (dark/light/flux/paper/sat) ya da "custom" (P.cust renkleri; Kontrol'deki Color Control'lere yazılır)
        var sty = String(P.style) === "custom" || FMAP.STY[String(P.style)] ? String(P.style) : "dark", SO = FMAP.style(sty, P.cust), BND = FMAP.bands(SO);
        var B = { id: id, W: W, H: Hh, f: Math.min(W, Hh) / 1080, A: A, fly: id === "fly", S: SO, made: [], warns: warns,
            grid: P.grid !== false, labels: P.labels !== false, dist: P.dist !== false, en: String(P.lang) === "en", bands: [true, false, false],
            P_unit: String(P.unit) === "mi" ? "mi" : "km" };
        var v = FMAP.frame(Pn, W, Hh);
        B.v = v;
        B.ext = B.fly ? Math.max(W, Hh) * 2.4 : 40 * B.f;

        // ---- ülke halkaları: ekrana yansıt, kırp, sadeleştir; nokta bütçesi ----
        var geo = geoOf(P), tol = (B.fly ? 0.5 : 0.7) * Math.max(1, B.f), C = [], tot = 0, tries = 0;
        if (!geo.length) { warns.push("MAP_NOGEO"); }
        do {
            C = []; tot = 0;
            for (i = 0; i < geo.length; i++) {
                var sr = FMAP.screen(v, geo[i].ll, { pad: B.ext, tol: tol, min: 4 * B.f * B.f });
                if (sr.length) { C.push({ n: geo[i].n, iso: geo[i].iso, b: BND ? geo[i].b : 0, r: sr }); tot += FMAP.count(sr); }
            }
            if (tot > MAXPTS) { tol *= 1.6; tries++; }
        } while (tot > MAXPTS && tries < 6);
        if (tries) { warns.push("MAP_SIMPLE"); }
        var nr = 0;
        for (i = 0; i < C.length; i++) { nr += C[i].r.length; }
        if (nr > MAXRINGS) { // en küçük halkaları at
            var areas = [];
            for (i = 0; i < C.length; i++) { for (j = 0; j < C[i].r.length; j++) { areas.push(FMAP.area(C[i].r[j])); } }
            areas.sort(function (a, b) { return b - a; });
            var lim = areas[MAXRINGS - 1];
            for (i = 0; i < C.length; i++) { var keep = []; for (j = 0; j < C[i].r.length; j++) { if (FMAP.area(C[i].r[j]) >= lim) { keep.push(C[i].r[j]); } } C[i].r = keep; }
            warns.push("MAP_SIMPLE");
        }
        var band = [[], [], []];
        for (i = 0; i < C.length; i++) { if (C[i].r.length) { band[C[i].b].push(C[i]); } }
        B.bands = [true, band[1].length > 0, band[2].length > 0];

        // ---- prekomp ----
        var tnm = locs[0].n, scn = NAMES[id][B.en ? 1 : 0];
        var pc = app.project.items.addComp(compName("FLUX Harita · " + scn + " · " + tnm), W, Hh, comp.pixelAspect || 1, dur, fr);
        var fol = fluxFolder();
        if (fol) { try { pc.parentFolder = fol; } catch (e2) { } }
        try { pc.motionBlur = true; } catch (e3) { }
        B.pc = pc;
        if (id !== "globe" && id !== "fly") {
            var Hn = pc.layers.addNull();
            Hn.name = "Harita";
            AE.tf(Hn, "ADBE Anchor Point").setValue([W / 2, Hh / 2]);
            AE.tf(Hn, "ADBE Position").setValue([W / 2, Hh / 2]);
            B.Hn = Hn;
        }
        // ---- katmanlar (alttan üste) ----
        if (id === "globe") { fullRect(B, "Arka Plan", "Arka Plan"); }
        var sea = fullRect(B, "Deniz", "Deniz Rengi");
        var LN = ["Ülkeler", "Ülkeler · Kurak", "Ülkeler · Kutup"], LC = ["Kara Rengi", "Kara Rengi 2", "Kara Rengi 3"], flat = [sea];
        for (i = 0; i < 3; i++) { var Ls = lands(B, band[i], LN[i], LC[i]); if (Ls) { flat.push(Ls); parent(B, Ls); } }
        var G = grid(B);
        if (G) { parent(B, G); }
        // hedef ülke (ülke vurgusu / küre)
        if (id === "country" || id === "globe") {
            var hi = [];
            for (i = 0; i < C.length; i++) { if (locs[0].k === "country" && C[i].n === tnm) { hi = C[i].r; } }
            if (!hi.length && P.hiIso) { for (i = 0; i < C.length; i++) { if (C[i].iso === String(P.hiIso)) { hi = C[i].r; } } }
            var hnm = String(P.hiName || "").slice(0, 60) || tnm;
            var V = highlight(B, hi, hnm, 0.2);
            if (V) { flat.push(V); parent(B, V); }
        }
        if (id === "globe") {
            for (i = 0; i < flat.length; i++) { opX(B, flat[i], FMAP.globeMixExpr(false)); }
            var GS = FMAP.globeSetup(v, W, Hh);
            globe(B, GS, decList(P.globe && P.globe.land, 160), decList(P.globe && P.globe.tgt, 40), String(P.hiName || "").slice(0, 60) || tnm);
        }
        // ---- konum ekran noktaları ----
        var pts = [];
        for (i = 0; i < locs.length; i++) { pts.push(FMAP.pt(v, locs[i].lon, locs[i].lat)); }
        var f = B.f, lift = "(" + N((PIN_H + PIN_R + 30) * f) + "*" + K("Pin Boyu") + "/100)", n = locs.length;
        if (id === "route") {
            var r = FMAP.route(locs), rs = FMAP.routeScreen(v, r), rp = FMAP.dp(rs.pts, 0.35, false);
            var uX = "(function(){" + FMAP.EZ + HDR + "return E((time-0.4)/A);})()";
            routeLayer(B, rp, uX);
            for (i = 0; i < n; i++) {
                var ab = i === 0 ? [0.15, 0] : [0.4, Math.round(einv(rs.fr[i]) * 1e4) / 1e4];
                dot(B, rp.length ? FMAP.along(rp, rs.fr[i]) : pts[i], locs[i].n, ab);
            }
            plane(B, rp, uX);
            for (i = 0; i < n; i++) {
                var abl = i === 0 ? [0.25, 0] : [0.5, Math.round(einv(rs.fr[i]) * 1e4) / 1e4], pp = FMAP.along(rp, rs.fr[i]);
                label(B, locs[i].n, [pp[0], pp[1]], locs[i].n, abl, N(34 * f));
            }
            if (B.dist) { distLabel(B, rp, rs, n); }
        } else if (id === "fly") {
            var fp = pts;
            if (n > 1) {
                var rr = FMAP.route(locs), gfull = [];
                // kamera uçuşunda kavissiz yer çizgisi (büyük daire)
                for (i = 0; i < rr.ll.length; i++) { gfull.push(FMAP.px(v, rr.ll[i][0], rr.ll[i][1])); }
                var gL = legFr(gfull), frs = [];
                fp = [];
                for (i = 0; i < rr.idx.length; i++) { fp.push(gfull[rr.idx[i]]); frs.push(gL[rr.idx[i]]); }
                var gpts = FMAP.dp(gfull, 0.35, false);
                // rota: i. bacak [varış(i)+bekleme, varış(i+1)] aralığında çizilir
                var fx = HDR + FMAP.EZ + "var fr=" + arrX(frs) + ",T0=" + N(FMAP.FLY_IN) + ",H0=" + N(FMAP.FLY_HOLD) + ",x=(time-T0)/(A+H0),i=Math.floor(x),u;" +
                    "if(time<=T0){u=0;}else if(i>=fr.length-1){u=1;}else{var g=(x-i)*(A+H0)-H0;u=fr[i]+(fr[i+1]-fr[i])*(g<0?0:E(g/A));}";
                routeLayer(B, gpts, "(function(){" + fx + "return u;})()");
            }
            for (i = 0; i < n; i++) {
                var abf = [FMAP.FLY_IN + i * FMAP.FLY_HOLD - 0.2, i];
                waves(B, fp[i], locs[i].n, abf, 2, 1.8);
                pin(B, fp[i], locs[i].n, abf, 0.5);
                label(B, locs[i].n, fp[i], locs[i].n, [abf[0] + 0.15, abf[1]], lift, 40);
            }
            haze(B);
            camera(B, fp);
        } else {
            for (i = 0; i < n; i++) {
                var ap = id === "pin" ? [0.3 + i * 0.45, 0] : (id === "globe" ? [0, 1] : [0.2, 0.7]);
                if (id === "country") {
                    label(B, locs[0].n, pts[0], locs[0].n, [0.2, 0.75], "0", 58, "head", 800);
                } else {
                    var dd = id === "pin" ? "Math.max(0.2,A*0.65)" : "0.55";
                    waves(B, pts[i], locs[i].n, [ap[0] + (id === "pin" ? 0.25 : 0.3), ap[1] + (id === "pin" ? 0.4 : 0)], id === "pin" ? 3 : 2, 1.8);
                    pin(B, pts[i], locs[i].n, ap, dd);
                    label(B, locs[i].n, pts[i], locs[i].n, [ap[0] + 0.2, ap[1] + (id === "pin" ? 0.4 : 0)], lift);
                }
            }
        }
        // ---- Kontrol + yakınlaşma ----
        var ctl = controls(B);
        if (B.Hn) {
            AE.tf(B.Hn, "ADBE Scale").expression = FMAP.EZ + HDR + "var s=100+" + K("Yakınlaşma") + "*(1-O(time/(A+1.6)));[s,s]";
            try { B.Hn.moveToBeginning(); } catch (e4) { }
        }
        try { ctl.L.moveToBeginning(); } catch (e5) { }
        for (i = 0; i < ctl.names.length; i++) {
            try { AE.fx(ctl.L).property(ctl.names[i]).property(1).addToMotionGraphicsTemplateAs(pc, ctl.names[i]); } catch (e6) { }
        }
        // ---- ana kompozisyona ekle ----
        var L = comp.layers.add(pc);
        try { L.startTime = t0; } catch (e7) { }
        if (anchor) {
            try { L.moveBefore(anchor); } catch (e7b) { L.moveToBeginning(); }
            try { L.inPoint = t0; L.outPoint = t0 + span; } catch (e7c) { }
        } else { L.moveToBeginning(); }
        try { AE.tf(L, "ADBE Anchor Point").setValue([W / 2, Hh / 2]); } catch (e8) { }
        try { AE.pos(L).setValue([W / 2, Hh / 2]); } catch (e9) { }
        try { L.label = 9; } catch (e10) { }
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e11) { } }
        try { L.selected = true; } catch (e12) { }
        return 1;
    };

});
