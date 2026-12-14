/* FLUX — Efekt modülü (After Effects): "Elementler" sekmesi
 * 2D efekt animasyonu (çizgi film / anime FX) dilinde, tamamen shape katmanlarıyla prosedürel öğeler.
 * Çizim js/fx2d-lib.js'te (panel önizlemesiyle aynı kod; aşağıdaki FZPARTS dizisi tools/fx2d-sync.js ile kopyalanır):
 *  - 12 fps kare kare çizim ("boil"): her yol ifadesi zamanı 1/12 sn adımlarına yuvarlar, her karede yeni çizim
 *  - sivrilen (tapered) formlar dolgu çokgeni olarak; 3 tonlu cel gölge: Gölge / Ana / Çekirdek grupları
 *  - hazırlık -> patlama -> dağılma zamanlaması, smear kareleri, ikincil parçacıklar, parçalanarak kaybolma
 * Her öğe tek ön-kompozisyon; içindeki "Kontrol" null'ında Renk 1 (ana), Renk 2 (çekirdek), Gölge Rengi,
 * Parlaklık, Boyut, Hız. Hız dış katmanın Time Remap ifadesiyle uygulanır (ateş döngüsü uzatılabilir).
 * Moraj.ext("fx", ...) — host.jsx'ten sonra yüklenir. ES3.
 */
Moraj.ext("fx", function (AE, H) {
    var Fail = H.Fail, clamp = H.clamp;
    var KX = "thisComp.layer(\"Kontrol\")";
    var N = function (v) { return AE.n(v); };

    // @FZLIB-BEGIN (tools/fx2d-sync.js üretir — elle değiştirmeyin; kaynak: js/fx2d-lib.js)
    var FZPARTS = [
        ["",
            "function fzH(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }"],
        ["",
            "function fzS(n) { return fzH(n) * 2 - 1; }"],
        ["",
            "function fzN(x, s) { var i = Math.floor(x), f = x - i; f = f * f * (3 - 2 * f); return fzH(i + s * 57.31) * (1 - f) + fzH(i + 1 + s * 57.31) * f; }"],
        ["",
            "function fzC(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }"],
        ["",
            "function fzEo(x) { x = fzC(x); return 1 - (1 - x) * (1 - x) * (1 - x); }"],
        ["",
            "function fzEi(x) { x = fzC(x); return x * x * x; }"],
        ["",
            "function fzSg(t, a, b) { return fzC((t - a) / (b - a)); }"],
        ["",
            "function fzL(a, b, u) { return a + (b - a) * u; }"],
        ["",
            "function fzP(v, k, c) { return { v: v, k: k || null, c: c !== false }; }"],
        ["",
            "function fzTan(g) {",
            "var v = g.v, n = v.length, I = [], O = [], i, p, q, tx, ty;",
            "for (i = 0; i < n; i++) {",
            "if ((g.k && g.k[i]) || (!g.c && (i === 0 || i === n - 1))) { I.push([0, 0]); O.push([0, 0]); continue; }",
            "p = v[(i - 1 + n) % n]; q = v[(i + 1) % n];",
            "tx = (q[0] - p[0]) * 0.2; ty = (q[1] - p[1]) * 0.2;",
            "I.push([-tx, -ty]); O.push([tx, ty]);",
            "}",
            "return [I, O];",
            "}"],
        ["",
            "function fzBlob(cx, cy, r, sd, F, lump, n, sq) {",
            "var v = [], i, a, rr;",
            "for (i = 0; i < n; i++) {",
            "a = (i + fzS(sd + i) * 0.2) / n * 6.2832;",
            "rr = r * (1 + lump * fzS(sd * 3 + i * 7) + 0.04 * fzS(sd + i * 13 + F * 31));",
            "v.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * (sq || 1)]);",
            "}",
            "return fzP(v, null, true);",
            "}"],
        ["",
            "function fzPuff(cx, cy, r, sd, F, m, sq) {",
            "var v = [], k = [], j, a, b, w, pr;",
            "for (j = 0; j < m; j++) {",
            "w = 0.035 * fzS(sd + j * 5 + F * 17);",
            "a = (j + fzS(sd + j) * 0.15) / m * 6.2832;",
            "b = (j + 0.5 + fzS(sd + j * 3) * 0.15) / m * 6.2832;",
            "v.push([cx + Math.cos(a) * r * (0.82 + w), cy + Math.sin(a) * r * (0.82 + w) * (sq || 1)]); k.push(1);",
            "pr = r * (1.02 + 0.14 * fzH(sd * 7 + j) + w);",
            "v.push([cx + Math.cos(b) * pr, cy + Math.sin(b) * pr * (sq || 1)]); k.push(0);",
            "}",
            "return fzP(v, k, true);",
            "}"],
        ["",
            "function fzStar(cx, cy, r, n, sd, F, inr, sx, sy, rot) {",
            "var v = [], k = [], i, a, rr;",
            "for (i = 0; i < n * 2; i++) {",
            "a = (i + fzS(sd + i * 3 + F * 0.37) * 0.22) / (n * 2) * 6.2832 + (rot || 0);",
            "rr = i % 2 ? r * inr * (0.85 + 0.3 * fzH(sd + i)) : r * (0.55 + 0.45 * fzH(sd * 5 + i * 11)) * (1 + 0.05 * fzS(F * 13 + i));",
            "v.push([cx + Math.cos(a) * rr * (sx || 1), cy + Math.sin(a) * rr * (sy || 1)]); k.push(i % 2 ? 0 : 1);",
            "}",
            "return fzP(v, k, true);",
            "}"],
        ["",
            "function fzDrop(cx, cy, r, a, L) {",
            "var v = [], k = [], i, b, ca = Math.cos(a), sa = Math.sin(a);",
            "v.push([cx + ca * (r + L), cy + sa * (r + L)]); k.push(1);",
            "for (i = 1; i < 7; i++) { b = a + 0.9 + i / 7 * 4.5; v.push([cx + Math.cos(b) * r, cy + Math.sin(b) * r]); k.push(0); }",
            "return fzP(v, k, true);",
            "}"],
        ["",
            "function fzTaper(C, W, sharp) {",
            "var n = C.length, L = [], R = [], i, a, b, dx, dy, d, v = [], k = [];",
            "if (n < 2) { return null; }",
            "for (i = 0; i < n; i++) {",
            "a = C[i > 0 ? i - 1 : 0]; b = C[i < n - 1 ? i + 1 : n - 1];",
            "dx = b[0] - a[0]; dy = b[1] - a[1]; d = Math.sqrt(dx * dx + dy * dy) || 1;",
            "L.push([C[i][0] - dy / d * W[i], C[i][1] + dx / d * W[i]]);",
            "R.push([C[i][0] + dy / d * W[i], C[i][1] - dx / d * W[i]]);",
            "}",
            "for (i = 0; i < n; i++) { v.push(R[i]); k.push(sharp || i === 0 || i === n - 1 ? 1 : 0); }",
            "for (i = n - 1; i >= 0; i--) { v.push(L[i]); k.push(sharp || i === 0 || i === n - 1 ? 1 : 0); }",
            "return fzP(v, k, true);",
            "}"],
        ["",
            "function fzWp(n, w, a, b) {",
            "var W = [], i, u, m = Math.pow(a / (a + b), a) * Math.pow(b / (a + b), b);",
            "for (i = 0; i < n; i++) { u = i / (n - 1); W.push(w * Math.pow(u, a) * Math.pow(1 - u, b) / m); }",
            "return W;",
            "}"],
        ["",
            "function fzMulW(W, m) { var r = [], i; for (i = 0; i < W.length; i++) { r.push(W[i] * m); } return r; }"],
        ["",
            "function fzMove(C, dx, dy) { var r = [], i; for (i = 0; i < C.length; i++) { r.push([C[i][0] + dx, C[i][1] + dy]); } return r; }"],
        ["",
            "function fzPieces(Z, tone, C, W, nch, drop, sd, sharp) {",
            "var n = C.length, per = Math.max(2, Math.ceil(n / nch)), c, i, s, e, CC, WW, u;",
            "for (c = 0; c * per < n - 1; c++) {",
            "if (drop > 0 && fzH(sd + c * 7.7) < drop) { continue; }",
            "s = c * per; e = Math.min(n - 1, s + per); CC = []; WW = [];",
            "for (i = s; i <= e; i++) { u = (i - s) / (e - s); CC.push(C[i]); WW.push(W[i] * (drop > 0 ? Math.pow(Math.sin(Math.PI * u), 0.5) * (1 - drop * 0.5) : 1)); }",
            "if (CC.length > 1) { Z[tone].push(fzTaper(CC, WW, sharp)); }",
            "}",
            "}"],
        ["",
            "function fzArcC(R, a0, a1, n, wob, sd, F) {",
            "var C = [], i, a, r;",
            "for (i = 0; i < n; i++) { a = fzL(a0, a1, i / (n - 1)); r = R + wob * fzS(sd + i * 3 + F * 7); C.push([Math.cos(a) * r, Math.sin(a) * r]); }",
            "return C;",
            "}"],
        ["",
            "function fzBal(tau, x, y, vx, vy, g, dr) {",
            "var e = dr > 0 ? (1 - Math.exp(-tau * dr)) / dr : tau;",
            "return [x + vx * e, y + vy * e + g * 0.5 * tau * tau];",
            "}"],
        ["",
            "function fzStreak(Z, t0, t, x, y, vx, vy, g, dr, len, w, life, sd) {",
            "var tau = t - t0, C = [], i, q, W, age;",
            "if (tau <= 0 || tau > life) { return; }",
            "age = tau / life;",
            "for (i = 0; i < 5; i++) { q = fzBal(Math.max(0, tau - len * (1 - i / 4)), x, y, vx, vy, g, dr); C.push(q); }",
            "W = [0, w * 0.35, w * 0.7, w, 0];",
            "W = fzMulW(W, 1 - age * 0.7);",
            "Z[age > 0.72 ? 0 : 1].push(fzTaper(C, W, false));",
            "if (age < 0.55) { Z[2].push(fzTaper(C, fzMulW(W, 0.42), false)); }",
            "}"],
        ["",
            "function fzCel(Z, cx, cy, r, sd, F, m, sq, hl) {",
            "if (r < 2) { return; }",
            "Z[0].push(fzPuff(cx + r * 0.1, cy + r * 0.14, r, sd, F, m, sq));",
            "Z[1].push(fzPuff(cx - r * 0.05, cy - r * 0.07, r * 0.88, sd + 1, F, m, sq));",
            "if (hl) { Z[2].push(fzBlob(cx - r * 0.34, cy - r * 0.36 * (sq || 1), r * 0.3 * hl, sd + 2, F, 0.18, 7, 0.8)); }",
            "}"],
        ["",
            "var fzDur = { fx_lightning: 1.3, fx_bolt: 1.0, fx_arc: 0.85, fx_dash: 1.0, fx_charge: 1.45, fx_fire: 4, fx_explosion: 1.6, fx_spark: 0.8,",
            "fx_impact: 1.0, fx_smoke: 1.6, fx_dust: 1.5, fx_splash: 1.4, fx_slash: 0.65 };"],
        ["",
            "var fzPoster = { fx_lightning: 0.5, fx_bolt: 0.28, fx_arc: 0.2, fx_dash: 0.34, fx_charge: 0.7, fx_fire: 1.25, fx_explosion: 0.24, fx_spark: 0.13,",
            "fx_impact: 0.3, fx_smoke: 0.42, fx_dust: 0.4, fx_splash: 0.3, fx_slash: 0.12 };"],
        ["",
            "var fzE = {};"],
        ["fx_lightning",
            "fzE.fx_lightning = function (t, F, Z) {",
            "var x0 = -410, x1 = 410, n = 17, i, u, C = [], W = [], pr = fzEo(fzSg(t, 0.06, 0.2)), br = fzSg(t, 0.95, 1.3), m, fl, j, s;",
            "if (t < 0.1) { Z[1].push(fzStar(x0, 0, 70 * fzEo(t / 0.06), 4, 3, F, 0.3)); Z[2].push(fzStar(x0, 0, 34 * fzEo(t / 0.06), 4, 4, F, 0.3)); }",
            "if (t < 0.06 || br >= 1) { return; }",
            "var bend = fzS(F * 0.7 + 3) * 70;",
            "for (i = 0; i < n; i++) {",
            "u = i / (n - 1); if (u > pr + 0.001) { break; }",
            "var e = Math.pow(Math.sin(Math.PI * u), 0.7);",
            "C.push([fzL(x0, x1, u) + fzS(F * 11 + i * 5) * 16 * e, (fzS(F * 7.3 + i * 2.1) * 120 + bend) * e]);",
            "W.push((12 + 34 * e) * (0.75 + 0.5 * fzH(F * 3 + i)));",
            "}",
            "if (C.length < 2) { return; }",
            "fl = t > 0.25 && fzH(F * 3.1 + 1) < 0.16 ? 0.45 : 1;",
            "m = (1 - br * 0.6) * fl;",
            "fzPieces(Z, 0, C, fzMulW(W, 1.0 * m), br > 0 ? 6 : 1, br, F * 0.1 + 9, true);",
            "fzPieces(Z, 1, C, fzMulW(W, 0.62 * m), br > 0 ? 6 : 1, br, F * 0.1 + 9, true);",
            "fzPieces(Z, 2, C, fzMulW(W, 0.24 * m), br > 0 ? 6 : 1, br, F * 0.1 + 9, true);",
            "for (j = 0; j < 2; j++) {",
            "s = 2 + Math.floor(fzH(F * 5 + j * 9) * (C.length - 4)); if (s >= C.length - 1 || br > 0.5) { continue; }",
            "var D = [C[s]], dd = j ? 1 : -1, k;",
            "for (k = 1; k < 5; k++) { D.push([C[s][0] + k * 30 + fzS(F + k * 3 + j) * 14, C[s][1] + dd * k * (22 + fzH(F * 2 + k) * 16)]); }",
            "var BW = fzWp(5, 16, 0.2, 1.1);",
            "Z[0].push(fzTaper(D, BW, true)); Z[1].push(fzTaper(D, fzMulW(BW, 0.55), true));",
            "}",
            "if (br < 0.4) {",
            "Z[1].push(fzStar(x0, 0, 58, 5, 11 + (F % 3), F, 0.35)); Z[2].push(fzStar(x0, 0, 26, 4, 12, F, 0.4));",
            "if (pr >= 1) { Z[1].push(fzStar(x1, 0, 64, 5, 13 + (F % 3), F, 0.35)); Z[2].push(fzStar(x1, 0, 28, 4, 14, F, 0.4)); }",
            "}",
            "for (j = 0; j < 3; j++) {",
            "var b0 = Math.floor((F + j * 2) / 4), age = ((F + j * 2) % 4) / 4, q = C[Math.floor(fzH(b0 * 3 + j) * (C.length - 1))], an = fzH(b0 * 7 + j) * 6.28;",
            "if (!q || br > 0.6) { continue; }",
            "var P0 = [q[0] + Math.cos(an) * (20 + age * 120), q[1] + Math.sin(an) * (20 + age * 120)], P1 = [q[0] + Math.cos(an) * (60 + age * 150), q[1] + Math.sin(an) * (60 + age * 150)];",
            "Z[2].push(fzTaper([P0, [(P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2], P1], [0, 6 * (1 - age), 0], true));",
            "}",
            "};"],
        ["fx_bolt",
            "fzE.fx_bolt = function (t, F, Z) {",
            "var y0 = -470, y1 = 420, n = 8, i, C = [], W = [], b2 = Math.floor(F / 2) % 2, j;",
            "for (i = 0; i <= n; i++) {",
            "var u = i / n, x = i === 0 ? -20 : (i === n ? 30 : (i % 2 ? 1 : -1) * (55 + 55 * fzH(i * 4.1)) + fzS(b2 * 9 + i) * 10);",
            "C.push([x, fzL(y0, y1, u) + fzS(i * 6.3) * 22]);",
            "W.push(i === n ? 0 : 48 * Math.pow(1 - u, 0.55) + 6);",
            "}",
            "var tip = C[n];",
            "if (t < 0.14) {",
            "var a = fzEo(t / 0.1), pl = [];",
            "for (i = 0; i <= 3; i++) { pl.push([C[i][0] * 0.6 + fzS(F * 3 + i) * 18, fzL(y0, fzL(y0, C[3][1], a), i / 3)]); }",
            "if (F % 2 === 0) { Z[1].push(fzTaper(pl, [8, 6, 4, 0], true)); Z[2].push(fzTaper(pl, [3, 2.5, 1.5, 0], true)); }",
            "Z[1].push(fzStar(C[0][0], y0, 60 + 40 * a, 5, 21 + F % 2, F, 0.35));",
            "return;",
            "}",
            "var br = fzSg(t, 0.55, 0.88);",
            "if (t < 0.2) {",
            "var S = [C[0], [C[n][0] * 0.5, 0], tip];",
            "Z[1].push(fzTaper(S, [10, 16, 0], true)); Z[2].push(fzTaper(S, [4, 7, 0], true));",
            "} else if (br < 1) {",
            "var fl = t > 0.3 && t < 0.36 ? 0.35 : 1, cut = Math.floor(br * n), CC = [], WW = [];",
            "for (i = cut; i <= n; i++) { CC.push(C[i]); WW.push(W[i] * (1 - br * 0.5) * fl); }",
            "if (CC.length > 1) {",
            "fzPieces(Z, 0, fzMove(CC, 6, 6), fzMulW(WW, 1.28), br > 0 ? 4 : 1, br * 0.6, 31, true);",
            "fzPieces(Z, 1, CC, WW, br > 0 ? 4 : 1, br * 0.6, 31, true);",
            "fzPieces(Z, 2, fzMove(CC, -5, -3), fzMulW(WW, 0.4), br > 0 ? 4 : 1, br * 0.6, 31, true);",
            "}",
            "for (j = 0; j < 2; j++) {",
            "var s0 = C[2 + j * 3]; if (br > 0.3) { continue; }",
            "var D = [s0, [s0[0] + (j ? -1 : 1) * 70, s0[1] + 60], [s0[0] + (j ? -1 : 1) * 95, s0[1] + 140]];",
            "Z[1].push(fzTaper(D, [14, 8, 0], true)); Z[2].push(fzTaper(D, [5, 3, 0], true));",
            "}",
            "}",
            "var hi = fzSg(t, 0.16, 0.26), ho = fzSg(t, 0.3, 0.62);",
            "if (hi > 0 && ho < 1) {",
            "var R = 230 * fzEo(hi) * (1 - fzEi(ho));",
            "Z[0].push(fzStar(tip[0], tip[1], R * 1.12, 7, 41 + b2, F, 0.42, 1.25, 0.7));",
            "Z[1].push(fzStar(tip[0], tip[1], R, 7, 41 + b2, F, 0.42, 1.25, 0.7));",
            "Z[2].push(fzStar(tip[0], tip[1], R * 0.5, 6, 43 + b2, F, 0.45, 1.2, 0.7));",
            "}",
            "for (j = 0; j < 7; j++) {",
            "var an = -Math.PI / 2 + fzS(j * 3.3) * 1.3, sp = 900 + fzH(j * 5.1) * 700;",
            "fzStreak(Z, 0.18 + fzH(j) * 0.05, t, tip[0], tip[1] - 10, Math.cos(an) * sp, Math.sin(an) * sp, 2400, 1.5, 0.05, 11, 0.55, j);",
            "}",
            "};"],
        ["fx_arc",
            "fzE.fx_arc = function (t, F, Z) { fzArc(t, F, Z); fzShift(Z, 0, 140); };"],
        ["fx_arc",
            "function fzArc(t, F, Z) {",
            "var A0 = 2.75, A1 = 6.4, rot = -0.35 + 0.5 * fzEo(t / 0.85), h = fzEo(fzSg(t, 0, 0.22)), s = fzEo(fzSg(t, 0.2, 0.72));",
            "var ha = fzL(A0, A1, h) + rot, ta = fzL(A0, A1, s) + rot, n = 22, i, R = 360, j;",
            "if (t > 0.8 || ha - ta < 0.04) { return; }",
            "var sm = t < 0.09 ? 1 : 0, C = fzArcC(R + (sm ? 30 : 0), ta - (sm ? 0.7 : 0), ha, n, 7, 3, Math.floor(F / 2)), W = fzWp(n, sm ? 50 : 100, 1.6, 0.35);",
            "var br = fzSg(t, 0.45, 0.8);",
            "fzPieces(Z, 0, C, fzMulW(W, 1.22), br > 0 ? 5 : 1, br * 0.7, 51, false);",
            "fzPieces(Z, 1, fzArcC(R - 8, ta - (sm ? 0.7 : 0), ha, n, 6, 4, Math.floor(F / 2)), fzMulW(W, 0.92), br > 0 ? 5 : 1, br * 0.7, 51, false);",
            "fzPieces(Z, 2, fzArcC(R - 30, ta + (ha - ta) * 0.15, ha - 0.02, n, 4, 5, F), fzMulW(W, 0.38), br > 0 ? 5 : 1, br * 0.7, 51, false);",
            "if (sm) {",
            "for (j = 1; j <= 2; j++) { var S = fzArcC(R - 60 * j, ta - 0.4, ha - 0.25 * j, 8, 0, 0, 0); Z[1].push(fzTaper(S, fzWp(8, 9 - j * 2, 1.2, 0.6), false)); }",
            "}",
            "for (j = 0; j < 6; j++) {",
            "var t0 = 0.08 + j * 0.06, a = fzL(A0, A1, fzEo(fzSg(t0, 0, 0.2))) + rot, px = Math.cos(a) * R, py = Math.sin(a) * R;",
            "fzStreak(Z, t0, t, px, py, -Math.sin(a) * 700 + Math.cos(a) * 300, Math.cos(a) * 700 + Math.sin(a) * 300, 0, 3, 0.05, 9, 0.35, j);",
            "}",
            "};"],
        ["fx_dash",
            "fzE.fx_dash = function (t, F, Z) {",
            "var i, j;",
            "for (i = 0; i < 6; i++) {",
            "var y = -230 + i * 92 + fzS(i * 3) * 24, ti = [0.12, 0, 0.2, 0.06, 0.26, 0.1][i], d = 0.3 + fzH(i * 5) * 0.08, wm = 0.65 + fzH(i * 7) * 0.55;",
            "var hd = fzL(-560, 560, fzEo(fzSg(t, ti, ti + d))), tl = fzL(-560, 560, Math.pow(fzSg(t, ti + 0.05, ti + d + 0.3), 0.8));",
            "if (hd - tl < 8) { continue; }",
            "var n = 10, C = [], k;",
            "for (k = 0; k < n; k++) { var x = fzL(tl, hd, k / (n - 1)); C.push([x, y + Math.sin(x * 0.012 + i) * 8 + fzS(F * 3 + k + i * 9) * 3]); }",
            "var W = fzWp(n, 17 * wm, 2.2, 0.25), br = fzSg(t, ti + d + 0.05, ti + d + 0.3);",
            "fzPieces(Z, 0, fzMove(C, 0, 5), fzMulW(W, 1.3), br > 0 ? 4 : 1, br * 0.8, i * 13, false);",
            "fzPieces(Z, 1, C, W, br > 0 ? 4 : 1, br * 0.8, i * 13, false);",
            "fzPieces(Z, 2, fzMove(C, 6, -3), fzMulW(W, 0.38), br > 0 ? 4 : 1, br * 0.8, i * 13, false);",
            "if (br > 0 && br < 0.8) { for (j = 0; j < 2; j++) { Z[2].push(fzBlob(tl - 30 - j * 50 - br * 60, y + fzS(i + j) * 20, 7 * (1 - br), i + j, F, 0.2, 5, 1)); } }",
            "}",
            "};"],
        ["fx_charge",
            "fzE.fx_charge = function (t, F, Z) {",
            "var i, pop = 0.86, R = 18 + 74 * fzEo(fzSg(t, 0.05, 0.8));",
            "if (t > pop - 0.08 && t < pop) { R *= 0.72; }",
            "for (i = 0; i < 16; i++) {",
            "var a = fzH(i * 2.3) * 6.28 + fzS(i) * 0.2, t0 = fzH(i * 3.7) * 0.4, u = fzEi(fzSg(t, t0, t0 + 0.42));",
            "if (t < t0 || u >= 1) { continue; }",
            "var r0 = fzL(470 + fzH(i) * 80, 40, u), L = 40 + 150 * u, ca = Math.cos(a), sa = Math.sin(a);",
            "var C = [[ca * (r0 + L), sa * (r0 + L)], [ca * (r0 + L * 0.5), sa * (r0 + L * 0.5)], [ca * r0, sa * r0]];",
            "Z[1].push(fzTaper(C, [0, 7, 12], false)); Z[2].push(fzTaper(C, [0, 3, 5], false));",
            "}",
            "if (t < pop) {",
            "Z[0].push(fzBlob(7, 9, R * 1.2, 61, F, 0.1, 9));",
            "Z[1].push(fzBlob(0, 0, R, 62, F, 0.08, 9));",
            "Z[2].push(fzBlob(-R * 0.2, -R * 0.22, R * 0.5, 63, F, 0.12, 7));",
            "for (i = 0; i < 2; i++) {",
            "var b = t * 9 + i * 3.14, C2 = fzArcC(R * 1.55, b, b + 1.6, 9, 3, i, F);",
            "Z[1].push(fzTaper(C2, fzWp(9, 7, 0.8, 0.8), false));",
            "}",
            "return;",
            "}",
            "var e = fzEo(fzSg(t, pop, pop + 0.36)), o = fzSg(t, pop + 0.15, 1.45);",
            "if (t < pop + 0.09) { Z[2].push(fzStar(0, 0, 330, 8, 71 + F % 2, F, 0.35)); Z[1].push(fzStar(0, 0, 420, 8, 72, F, 0.3)); }",
            "var rr = 100 + 380 * e;",
            "for (i = 0; i < 7; i++) {",
            "var a0 = i / 7 * 6.28 + 0.3, C3 = fzArcC(rr, a0, a0 + 0.7 * (1 - o * 0.6), 7, 6, i * 3, F);",
            "if (fzH(i * 9.1) < o) { continue; }",
            "Z[1].push(fzTaper(C3, fzWp(7, 26 * (1 - e * 0.7), 0.9, 0.9), false)); Z[2].push(fzTaper(C3, fzWp(7, 9 * (1 - e * 0.7), 0.9, 0.9), false));",
            "}",
            "if (o < 0.6) { Z[0].push(fzBlob(0, 0, 70 * (1 - fzEo(o / 0.6)), 64, F, 0.2, 7)); Z[2].push(fzBlob(0, 0, 40 * (1 - fzEo(o / 0.6)), 65, F, 0.2, 6)); }",
            "for (i = 0; i < 9; i++) { var an = i / 9 * 6.28 + fzS(i) * 0.3, sp = 1300 + fzH(i * 4) * 600; fzStreak(Z, pop + 0.02, t, Math.cos(an) * 60, Math.sin(an) * 60, Math.cos(an) * sp, Math.sin(an) * sp, 0, 3.5, 0.06, 13, 0.5, i); }",
            "};"],
        ["fx_fire",
            "function fzFlame(W, H, base, t, F, sd, m) {",
            "var v = [], k = [], j, x, h, hv, sw, b2 = Math.floor(F / 2);",
            "v.push([W * 0.5, base - W * 0.12]); k.push(0);",
            "v.push([W * 0.2, base + W * 0.08]); k.push(0);",
            "v.push([-W * 0.2, base + W * 0.08]); k.push(0);",
            "v.push([-W * 0.5, base - W * 0.12]); k.push(0);",
            "for (j = 0; j < m; j++) {",
            "x = fzL(-W * 0.42, W * 0.42, j / (m - 1));",
            "h = H * (1 - 0.6 * Math.abs(x) / (W * 0.5)) * (0.62 + 0.5 * fzN(t * 3.4 + j * 1.7, sd + j));",
            "sw = (fzN(t * 2.3 + j * 3.1, sd + 9) - 0.5) * W * 0.35;",
            "if (j > 0) { hv = H * (0.22 + 0.18 * fzN(t * 4 + j, sd + 20)) * (1 - 0.5 * Math.abs(x) / W); v.push([x - W * 0.42 / (m - 1) + fzS(b2 + j) * 6, base - hv]); k.push(0); }",
            "v.push([x + sw + fzS(b2 * 3 + j) * 8, base - h]); k.push(1);",
            "}",
            "return fzP(v, k, true);",
            "}"],
        ["fx_fire",
            "fzE.fx_fire = function (t, F, Z) {",
            "var g = fzEo(t / 0.45), i, base = 400;",
            "if (g <= 0) { return; }",
            "Z[0].push(fzFlame(540 * (0.6 + 0.4 * g), 720 * g, base, t, F, 1, 5));",
            "Z[1].push(fzFlame(420 * (0.6 + 0.4 * g), 540 * g, base + 8, t + 0.37, F, 2, 4));",
            "Z[2].push(fzFlame(260 * (0.6 + 0.4 * g), 320 * g, base + 14, t + 0.71, F, 3, 3));",
            "for (i = 0; i < 6; i++) {",
            "var per = 0.6 + fzH(i * 2.7) * 0.45, c = ((t + fzH(i * 4.1) * per) % per) / per, x = fzS(i * 3.3) * 120 + Math.sin(c * 5 + i) * 40;",
            "var y = base - 330 - c * 330 * (0.8 + fzH(i) * 0.5), r = (26 + fzH(i * 5) * 16) * (1 - c * 0.85) * g;",
            "if (r < 3) { continue; }",
            "var d = fzDrop(x, y, r, -Math.PI / 2 + Math.sin(c * 6 + i) * 0.3, r * 1.6);",
            "Z[c > 0.55 ? 0 : 1].push(d);",
            "if (c < 0.3) { Z[2].push(fzDrop(x, y + r * 0.15, r * 0.5, -Math.PI / 2, r * 0.8)); }",
            "}",
            "for (i = 0; i < 7; i++) {",
            "var p2 = 0.9 + fzH(i * 6.1) * 0.6, c2 = ((t + fzH(i * 1.3) * p2) % p2) / p2;",
            "Z[c2 > 0.6 ? 0 : 2].push(fzBlob(fzS(i * 2.2) * 170 + Math.sin(c2 * 9 + i) * 34, base - 120 - c2 * 640, (6 + fzH(i) * 6) * (1 - c2 * 0.6) * g, i * 7, F, 0.25, 5));",
            "}",
            "};"],
        ["fx_explosion",
            "fzE.fx_explosion = function (t, F, Z) {",
            "var i, b2 = Math.floor(F / 2);",
            "if (t < 0.05) { Z[2].push(fzBlob(0, 0, 60 - 600 * t, 1, F, 0.15, 6)); return; }",
            "if (t < 0.13) { Z[1].push(fzStar(0, 0, 430, 9, 2 + F % 2, F, 0.4)); Z[2].push(fzStar(0, 0, 300, 8, 3 + F % 2, F, 0.45)); }",
            "var rise = 170 * fzEo(fzSg(t, 0.25, 1.6)), core = 1 - fzSg(t, 0.22, 0.6), smk = t > 0.62;",
            "for (i = 0; i < 8; i++) {",
            "var a = fzH(i * 3.1) * 6.28, d = i === 0 ? 0 : 90 + fzH(i * 1.7) * 110, t0 = 0.05 + (i === 0 ? 0 : fzH(i * 2.9) * 0.08);",
            "var grow = fzEo(fzSg(t, t0, t0 + 0.22)), die = fzEi(fzSg(t, 0.62 + fzH(i * 5) * 0.4, 1.55));",
            "var r = (i === 0 ? 210 : 120 + fzH(i * 4.4) * 70) * (0.25 + 0.75 * grow) * (1 - die);",
            "var cx = Math.cos(a) * d * (0.5 + 0.6 * grow), cy = Math.sin(a) * d * 0.8 * (0.5 + 0.6 * grow) - rise * (0.7 + 0.5 * fzH(i));",
            "if (r < 4) { continue; }",
            "if (smk) { Z[0].push(fzPuff(cx, cy, r, i * 11 + 5, b2, 6, 1)); if (die < 0.3 && i % 3 === 0) { Z[1].push(fzBlob(cx - r * 0.3, cy - r * 0.3, r * 0.3, i, b2, 0.2, 6)); } }",
            "else { fzCel(Z, cx, cy, r, i * 11 + 5, b2, 6, 1, 0); if (core > 0) { Z[2].push(fzPuff(cx - r * 0.12, cy - r * 0.16, r * 0.62 * core, i * 11 + 7, b2, 5, 1)); } }",
            "}",
            "for (i = 0; i < 9; i++) {",
            "var an = -Math.PI / 2 + fzS(i * 3.7) * 2.6, sp = 1100 + fzH(i * 6.1) * 900;",
            "fzStreak(Z, 0.07, t, 0, 0, Math.cos(an) * sp, Math.sin(an) * sp, 1500, 2.2, 0.06, 14, 0.75 + fzH(i) * 0.2, i);",
            "}",
            "};"],
        ["fx_spark",
            "fzE.fx_spark = function (t, F, Z) {",
            "var i;",
            "if (t < 0.04) { Z[2].push(fzBlob(0, 0, 18, 1, F, 0.2, 5)); return; }",
            "var e = fzEo(fzSg(t, 0.04, 0.12)), o = fzSg(t, 0.18, 0.4);",
            "if (o < 1) {",
            "var R = 330 * e * (1 - fzEi(o)), rot = F * 0.13;",
            "Z[1].push(fzStar(0, 0, R, 5, 7 + F % 3, F, 0.22, 1.15, 0.9, rot));",
            "Z[2].push(fzStar(0, 0, R * 0.5, 4, 9 + F % 3, F, 0.25, 1.1, 0.9, rot + 0.4));",
            "}",
            "for (i = 0; i < 11; i++) {",
            "var an = fzH(i * 2.9) * 6.28, sp = 1300 + fzH(i * 4.3) * 1300;",
            "fzStreak(Z, 0.04, t, 0, 0, Math.cos(an) * sp, Math.sin(an) * sp, 900, 5, 0.07, 16 + fzH(i) * 8, 0.45 + fzH(i * 7) * 0.3, i);",
            "}",
            "for (i = 0; i < 6; i++) {",
            "var a2 = fzH(i * 8.1) * 6.28, tau = t - 0.08, q;",
            "if (tau < 0 || tau > 0.6) { continue; }",
            "q = fzBal(tau, 0, 0, Math.cos(a2) * 700, Math.sin(a2) * 700, 1200, 3);",
            "Z[tau > 0.4 ? 0 : 2].push(fzBlob(q[0], q[1], 8 * (1 - tau), i * 5, F, 0.3, 5));",
            "}",
            "};"],
        ["fx_impact",
            "fzE.fx_impact = function (t, F, Z) {",
            "var i, b2 = Math.floor(F / 2) % 2, s, sx = 1, sy = 1;",
            "if (t < 0.05) { s = 0.3 * t / 0.05; }",
            "else if (t < 0.1) { s = 1.2; sx = 1.3; sy = 0.82; }",
            "else { s = fzL(0.92, 1, fzEo(fzSg(t, 0.1, 0.22))); }",
            "var br = fzSg(t, 0.55, 0.85), shk = t > 0.08 && t < 0.4 ? 14 * (1 - fzSg(t, 0.08, 0.4)) : 0;",
            "var ox = fzS(F * 3.3) * shk, oy = fzS(F * 4.1) * shk, R = 380 * s;",
            "if (br <= 0) {",
            "Z[0].push(fzStar(ox + 8, oy + 10, R * 1.08, 11, 5 + b2, 0, 0.52, sx, sy));",
            "Z[1].push(fzStar(ox, oy, R, 11, 5 + b2, 0, 0.52, sx, sy));",
            "Z[2].push(fzStar(ox - 6, oy - 8, R * 0.52, 8, 9 + b2, 0, 0.55, sx, sy));",
            "} else {",
            "var st = fzStar(0, 0, R, 11, 5, 0, 0.52, 1, 1), v = st.v, n = v.length;",
            "for (i = 0; i < n; i += 2) {",
            "var a = v[(i - 1 + n) % n], tp = v[i], b = v[(i + 1) % n], d = Math.sqrt(tp[0] * tp[0] + tp[1] * tp[1]) || 1;",
            "var mv = 260 * fzEi(br) + 120 * br, k2 = (1 - br) * (0.85 + 0.3 * fzH(i)), dx = tp[0] / d * mv, dy = tp[1] / d * mv + 300 * br * br;",
            "var cxx = (a[0] + tp[0] + b[0]) / 3, cyy = (a[1] + tp[1] + b[1]) / 3;",
            "var tri = [[cxx + (a[0] - cxx) * k2 + dx, cyy + (a[1] - cyy) * k2 + dy], [cxx + (tp[0] - cxx) * k2 + dx, cyy + (tp[1] - cyy) * k2 + dy], [cxx + (b[0] - cxx) * k2 + dx, cyy + (b[1] - cyy) * k2 + dy]];",
            "Z[i % 4 ? 0 : 1].push(fzP(tri, [1, 1, 1], true));",
            "}",
            "if (br < 0.5) { Z[2].push(fzStar(0, 0, R * 0.5 * (1 - br * 2), 8, 9, F, 0.55)); }",
            "}",
            "if (t > 0.05 && t < 0.4) {",
            "var u = fzEo(fzSg(t, 0.05, 0.4));",
            "for (i = 0; i < 12; i++) {",
            "var an = i / 12 * 6.28 + fzS(i * 2) * 0.18, r1 = 430 + 120 * u + fzH(i) * 40, r2 = r1 + (150 - 110 * u) * (0.6 + fzH(i * 3) * 0.6);",
            "var C = [[Math.cos(an) * r1, Math.sin(an) * r1], [Math.cos(an) * (r1 + r2) / 2, Math.sin(an) * (r1 + r2) / 2], [Math.cos(an) * r2, Math.sin(an) * r2]];",
            "Z[2].push(fzTaper(C, [0, 11 * (1 - u * 0.6), 0], true));",
            "}",
            "}",
            "};"],
        ["fx_smoke",
            "fzE.fx_smoke = function (t, F, Z) {",
            "var i, j, b2 = Math.floor(F / 2), n = 7;",
            "for (i = 0; i < n; i++) {",
            "var a = -Math.PI / 2 + (i - 3) / 3 * 1.5 + fzS(i * 8) * 0.2, R = i === 3 ? 20 : 130 + fzH(i * 2) * 120, r0 = i === 3 ? 190 : 110 + fzH(i * 3) * 60;",
            "var t0 = fzH(i * 4) * 0.08, out = fzEo(fzSg(t, t0, t0 + 0.38)), up = 160 * fzSg(t, 0.2, 1.6), die = fzSg(t, 0.75 + fzH(i * 6) * 0.2, 1.55);",
            "var cx = Math.cos(a) * R * (0.2 + 0.8 * out) * (1 + 0.15 * die), cy = Math.sin(a) * R * 0.7 * (0.2 + 0.8 * out) + 70 - up;",
            "var r = r0 * fzEo(fzSg(t, t0, t0 + 0.24)) * (1 - 0.25 * fzSg(t, 0.4, 0.8));",
            "if (die <= 0) { fzCel(Z, cx, cy, r, i * 9 + 1, b2, 6, 1, r > 150 || i === 1 ? 1 : 0); continue; }",
            "for (j = 0; j < 3; j++) {",
            "var aj = j * 2.1 + i, rr = r * 0.62 * (1 - fzEi(die)) * (0.8 + 0.3 * fzH(i * 3 + j)), sep = r * 0.45 * (0.6 + die);",
            "fzCel(Z, cx + Math.cos(aj) * sep, cy + Math.sin(aj) * sep * 0.8 - die * 40, rr, i * 9 + j * 3 + 2, b2, 5, 1, 0);",
            "}",
            "}",
            "for (i = 0; i < 3; i++) {",
            "var u0 = fzSg(t, 0.12 + i * 0.08, 0.8 + i * 0.1), u1 = fzSg(t, 0.3 + i * 0.08, 1.0 + i * 0.1);",
            "if (u0 <= 0 || u1 >= 1) { continue; }",
            "var C = [], k, sgn = i === 1 ? 1 : -1;",
            "for (k = 0; k < 7; k++) { var uu = fzL(u1, u0, k / 6); C.push([sgn * (160 + 140 * uu) + Math.sin(uu * 7 + i) * 40, 40 - 420 * uu + (i - 1) * 60]); }",
            "Z[1].push(fzTaper(C, fzWp(7, 14, 1, 1), false));",
            "}",
            "};"],
        ["fx_dust",
            "fzE.fx_dust = function (t, F, Z) {",
            "var i, b2 = Math.floor(F / 2), by = 300;",
            "for (i = 0; i < 10; i++) {",
            "var s = i % 2 ? 1 : -1, rk = Math.floor(i / 2), t0 = rk * 0.035, out = fzEo(fzSg(t, t0, t0 + 0.55)), die = fzSg(t, 0.75 + rk * 0.04, 1.45);",
            "var r = (150 - rk * 18 + fzH(i * 3) * 30) * fzEo(fzSg(t, t0, t0 + 0.25)) * (1 - fzEi(die)), x = s * (30 + (60 + rk * 95) * out + 60 * die), y = by - r * 0.55 - 70 * fzSg(t, 0.15, 1.4) - rk * 10;",
            "if (die > 0.4 && fzH(i * 7.7) < die - 0.3) { r *= 0.6; fzCel(Z, x + s * r * 0.8, y - r * 0.4, r * 0.6, i * 5 + 3, b2, 5, 0.85, 0); }",
            "fzCel(Z, x, y, r, i * 5 + 1, b2, 6, 0.82, rk < 2 ? 0.9 : 0);",
            "}",
            "for (i = 0; i < 8; i++) {",
            "var a = -Math.PI / 2 + fzS(i * 2.1) * 1.2, sp = 600 + fzH(i * 5) * 500, tau = t - 0.04, q;",
            "if (tau < 0 || tau > 0.9) { continue; }",
            "q = fzBal(tau, fzS(i) * 60, by - 20, Math.cos(a) * sp, Math.sin(a) * sp, 2600, 0.5);",
            "if (q[1] > by + 10) { continue; }",
            "var rr = 9 + fzH(i * 3) * 9, pts = [], k;",
            "for (k = 0; k < 4; k++) { var an = k * 1.57 + fzH(i + k) * 0.8 + tau * 9; pts.push([q[0] + Math.cos(an) * rr, q[1] + Math.sin(an) * rr]); }",
            "Z[0].push(fzP(pts, [1, 1, 1, 1], true));",
            "}",
            "for (i = 0; i < 4; i++) {",
            "var u = fzEo(fzSg(t, 0.02, 0.4)), sg = i % 2 ? 1 : -1, w = fzSg(t, 0.25, 0.5);",
            "if (w >= 1) { continue; }",
            "var x1 = sg * (80 + 420 * u + i * 20), x0 = sg * (60 + 420 * Math.max(0, u - 0.35) + i * 20), yy = by + 18 + i * 10;",
            "Z[2].push(fzTaper([[x0, yy], [(x0 + x1) / 2, yy], [x1, yy]], [0, 6 * (1 - w), 0], true));",
            "}",
            "};"],
        ["fx_splash",
            "fzE.fx_splash = function (t, F, Z) {",
            "var i, by = 270, b2 = Math.floor(F / 2);",
            "var pr = fzEo(fzSg(t, 0, 0.35)), pd = fzSg(t, 0.75, 1.35), rx = (120 + 260 * pr) * (1 - fzEi(pd));",
            "if (rx > 6) {",
            "Z[0].push(fzBlob(0, by + 8, rx * 1.04, 3, b2, 0.06, 12, 0.26));",
            "Z[1].push(fzBlob(0, by, rx * 0.92, 4, b2, 0.06, 12, 0.22));",
            "Z[2].push(fzTaper([[-rx * 0.55, by - rx * 0.08], [-rx * 0.2, by - rx * 0.13], [rx * 0.2, by - rx * 0.12]], [0, rx * 0.035, 0], false));",
            "}",
            "var up = fzEo(fzSg(t, 0.03, 0.24)), dn = fzEi(fzSg(t, 0.26, 0.62));",
            "for (i = 0; i < 7; i++) {",
            "var u = (i - 3) / 3, H = (170 + fzH(i * 3.3) * 150) * (1 - Math.abs(u) * 0.45) * up * (1 - dn), lean = u * 0.55;",
            "if (H < 8) { continue; }",
            "var x0 = u * 150, C = [[x0, by], [x0 + lean * H * 0.4, by - H * 0.5], [x0 + lean * H, by - H]];",
            "var W = [26 - Math.abs(u) * 6, 13, 3];",
            "Z[0].push(fzTaper(fzMove(C, 5, 4), fzMulW(W, 1.15), false));",
            "Z[1].push(fzTaper(C, W, false));",
            "Z[2].push(fzTaper(fzMove(C, -5, -2), fzMulW(W, 0.32), false));",
            "}",
            "for (i = 0; i < 12; i++) {",
            "var uu = (i % 7 - 3) / 3, a = -Math.PI / 2 + uu * 0.75 + fzS(i * 2) * 0.2, sp = 1100 + fzH(i * 5.5) * 600, t0 = 0.16 + fzH(i * 4) * 0.12, tau = t - t0;",
            "if (tau < 0 || tau > 0.95) { continue; }",
            "var vx = Math.cos(a) * sp, vy = Math.sin(a) * sp, q = fzBal(tau, uu * 150, by - 220, vx, vy, 2900, 0), vy2 = vy + 2900 * tau;",
            "if (q[1] > by + 30) { continue; }",
            "var r = (14 + fzH(i * 9) * 14) * (1 - 0.4 * fzSg(tau, 0.5, 0.95)), sv = Math.min(2.4, Math.sqrt(vx * vx + vy2 * vy2) / 700);",
            "var ang = Math.atan2(vy2, vx) + Math.PI;",
            "Z[0].push(fzDrop(q[0] + 3, q[1] + 4, r, ang, r * sv));",
            "Z[1].push(fzDrop(q[0], q[1], r * 0.86, ang, r * sv * 0.9));",
            "Z[2].push(fzBlob(q[0] - r * 0.3, q[1] - r * 0.3, r * 0.24, i, 0, 0.1, 5));",
            "}",
            "var rg = fzSg(t, 0.35, 1.3);",
            "if (rg > 0 && rg < 1) {",
            "var C2 = [], k, RX = 200 + 300 * fzEo(rg);",
            "for (k = 0; k < 9; k++) { var aa = fzL(0.25, 2.9, k / 8); C2.push([Math.cos(aa) * RX, by + 30 + Math.sin(aa) * RX * 0.18]); }",
            "fzPieces(Z, 1, C2, fzWp(9, 9 * (1 - rg), 0.8, 0.8), 3, rg * 0.6, 77, false);",
            "}",
            "};"],
        ["fx_slash",
            "fzE.fx_slash = function (t, F, Z) { fzSlash(t, F, Z); fzShift(Z, 0, 280); };"],
        ["fx_slash",
            "function fzSlash(t, F, Z) {",
            "var A0 = 3.45, A1 = 6.0, h = fzEo(fzSg(t, 0, 0.1)), s = fzEo(fzSg(t, 0.12, 0.48)), ha = fzL(A0, A1, h), ta = fzL(A0, A1, s), R = 420, n = 22, j;",
            "if (t < 0.58 && ha - ta > 0.03) {",
            "var sm = t < 0.07, br = fzSg(t, 0.3, 0.58), C = fzArcC(R, ta - (sm ? 0.5 : 0), ha, n, 3, 1, F), W = fzWp(n, sm ? 30 : 56, 1.8, 0.3);",
            "fzPieces(Z, 0, fzArcC(R + 10, ta - (sm ? 0.5 : 0), ha, n, 3, 1, F), fzMulW(W, 1.3), br > 0 ? 5 : 1, br * 0.7, 3, false);",
            "fzPieces(Z, 1, C, W, br > 0 ? 5 : 1, br * 0.7, 3, false);",
            "fzPieces(Z, 2, fzArcC(R - 12, ta + (ha - ta) * 0.2, ha, n, 2, 2, F), fzMulW(W, 0.35), br > 0 ? 5 : 1, br * 0.7, 3, false);",
            "if (t < 0.16) {",
            "for (j = 1; j <= 3; j++) { var S = fzArcC(R - 45 * j, ta - 0.3 + j * 0.1, ha - 0.2 * j, 8, 0, 0, 0); Z[1].push(fzTaper(S, fzWp(8, 8 - j * 2, 1.4, 0.5), false)); }",
            "}",
            "}",
            "if (t > 0.06 && t < 0.32) {",
            "var k = fzSg(t, 0.06, 0.32), hx = Math.cos(A1) * R, hy = Math.sin(A1) * R, r2 = 90 * Math.sin(Math.PI * k);",
            "Z[1].push(fzStar(hx, hy, r2, 4, 3 + F % 2, F, 0.18)); Z[2].push(fzStar(hx, hy, r2 * 0.5, 4, 5, F, 0.2));",
            "}",
            "for (j = 0; j < 6; j++) {",
            "var a = fzL(A0, A1, 0.3 + j * 0.12), t0 = 0.05 + j * 0.025;",
            "fzStreak(Z, t0, t, Math.cos(a) * R, Math.sin(a) * R, -Math.sin(a) * 600 + Math.cos(a) * 250, Math.cos(a) * 600 + Math.sin(a) * 250, 600, 3, 0.04, 7, 0.32, j);",
            "}",
            "};"],
        ["",
            "function fzShift(Z, dx, dy) {",
            "var i, j, k, g;",
            "for (i = 0; i < 3; i++) { for (j = 0; j < Z[i].length; j++) { g = Z[i][j]; if (!g) { continue; } for (k = 0; k < g.v.length; k++) { g.v[k] = [g.v[k][0] + dx, g.v[k][1] + dy]; } } }",
            "}"],
        ["",
            "function fzEl(id, t, F) {",
            "var Z = [[], [], []], i, j, R = [[], [], []];",
            "if (fzE[id] && t >= 0) { fzE[id](t, F, Z); }",
            "for (i = 0; i < 3; i++) { for (j = 0; j < Z[i].length; j++) { if (Z[i][j] && Z[i][j].v.length > 1) { R[i].push(Z[i][j]); } } }",
            "return R;",
            "}"]
    ];
    // @FZLIB-END

    var NAMES = { fx_lightning: "Elektrik", fx_bolt: "Şimşek", fx_arc: "Enerji Yayı", fx_dash: "Enerji Çizgileri", fx_charge: "Enerji Toplama",
        fx_fire: "Ateş", fx_explosion: "Patlama", fx_spark: "Kıvılcım", fx_impact: "Darbe",
        fx_smoke: "Duman Pufu", fx_dust: "Toz Bulutu", fx_splash: "Sıvı Sıçrama", fx_slash: "Kılıç İzi" };
    // c1: ana renk (presets.js "c"), c2: çekirdek, dk: gölge tonu hedefi (gölge = Renk 1 -> Gölge Rengi %62),
    // gr: parlama yarıçapı (1080p px, 0 = parlama yok), gi: parlama yoğunluğu, hm: kutu yüksekliği çarpanı
    // (dk değerleri js/fx2d-pv.js DK ile aynı)
    var DEF = {
        fx_lightning: { c1: "#7FD8FF", c2: "#FFFFFF", dk: "#4B2BB0", gr: 30, gi: 0.7 },
        fx_bolt:      { c1: "#BFEFFF", c2: "#FFFFFF", dk: "#4B2BB0", gr: 34, gi: 0.7 },
        fx_arc:       { c1: "#7FD8FF", c2: "#FFFFFF", dk: "#3F2FA8", gr: 28, gi: 0.55 },
        fx_dash:      { c1: "#7FD8FF", c2: "#FFFFFF", dk: "#3A3AA6", gr: 24, gi: 0.55 },
        fx_charge:    { c1: "#ACDB3C", c2: "#FFFFFF", dk: "#1F6B2A", gr: 30, gi: 0.6 },
        fx_fire:      { c1: "#FFB21E", c2: "#FFE58A", dk: "#B0160C", gr: 36, gi: 0.3, hm: 1.3 },
        fx_explosion: { c1: "#FF6A1E", c2: "#FFE58A", dk: "#7A1208", gr: 30, gi: 0.25, hm: 1.2 },
        fx_spark:     { c1: "#FF9A2E", c2: "#FFFFFF", dk: "#B3260A", gr: 26, gi: 0.6 },
        fx_impact:    { c1: "#FFE14D", c2: "#FFFFFF", dk: "#C2410C", gr: 0, gi: 0 },
        fx_smoke:     { c1: "#E6E8E3", c2: "#FFFFFF", dk: "#5F5A78", gr: 0, gi: 0 },
        fx_dust:      { c1: "#D9D3C7", c2: "#FFFFFF", dk: "#6B5A45", gr: 0, gi: 0 },
        fx_splash:    { c1: "#4FB6FF", c2: "#FFFFFF", dk: "#0D3A8A", gr: 0, gi: 0 },
        fx_slash:     { c1: "#FFFFFF", c2: "#FFFFFF", dk: "#3B4FA8", gr: 26, gi: 0.6 }
    };
    var DKMIX = 0.62;
    // Ton grupları: üstten alta (AE'de üstteki grup önde çizilir)
    var TONES = [{ k: 2, nm: "Çekirdek" }, { k: 1, nm: "Ana" }, { k: 0, nm: "Gölge" }];

    // ------------------------------------------------------------------
    // Renk: 1 = Renk 1, 2 = Renk 2, "dk" = Renk 1 -> Gölge Rengi karışımı
    // ------------------------------------------------------------------
    function cRef(nm) { return KX + ".effect(\"" + nm + "\")(1)"; }
    function colExpr(n) {
        if (n === "dk") {
            return "var a = " + cRef("Renk 1") + ", b = " + cRef("Gölge Rengi") + ", m = " + N(DKMIX) + ";\n" +
                "[a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m, a[2] + (b[2] - a[2]) * m, 1]";
        }
        return cRef("Renk " + n);
    }
    function colVal(B, n) {
        return n === "dk" ? H.lerp(B.col[1], B.col[3], DKMIX) : B.col[n];
    }
    function fillC(B, g, n) {
        var S = B.S, ii = AE.sFill(S, g, colVal(B, n));
        try { AE.gi(S, g, ii).property("ADBE Vector Fill Color").expression = colExpr(n); } catch (e) { }
        try { AE.gi(S, g, ii).property("ADBE Vector Fill Rule").setValue(1); } catch (e2) { } // Non-Zero: aynı yönlü çokgenler birleşir
        return ii;
    }

    // ------------------------------------------------------------------
    // Kütüphane (ExtendScript içinde de çalışır: çokgen sayılarını önceden ölçmek için)
    // ------------------------------------------------------------------
    // libSrc(id): ortak parçalar + yalnız o öğenin parçaları (ifade metni kısa kalsın); id yoksa tümü
    function libSrc(id) {
        var out = [], i, pt;
        for (i = 0; i < FZPARTS.length; i++) {
            pt = FZPARTS[i];
            if (!id || pt[0] === "" || pt[0] === id) { out.push(pt.slice(1).join("\n")); }
        }
        return out.join("\n");
    }
    var LIB = null;
    function lib() {
        if (!LIB) { LIB = (new Function(libSrc("") + "\nreturn { el: fzEl, dur: fzDur };"))(); }
        return LIB;
    }
    // Öğenin her tonunda aynı anda en çok kaç çokgen olur (12 fps örnekleme + pay)
    function maxCounts(id, dur, p) {
        var L = lib(), mx = [0, 0, 0], f, t, R, k, n = Math.ceil(dur * 12) + 2, off;
        for (off = 0; off < 2; off++) {
            for (f = 0; f <= n; f++) {
                t = f / 12;
                R = L.el(id, t, Math.round(t * p * 12) + off);
                for (k = 0; k < 3; k++) { mx[k] = Math.max(mx[k], R[k].length); }
            }
        }
        for (k = 0; k < 3; k++) { if (mx[k] > 0) { mx[k] += 2; } }
        return mx;
    }
    // Yol ifadesi: ton k'nin j. çokgeni. Zaman 12 fps'e yuvarlanır (Hız'dan bağımsız olarak gerçek 12 kare/sn)
    function pathExpr(id, k, j, p, u) {
        return libSrc(id) + "\n" +
            "var c = 1;\ntry { c = Math.max(0.1, " + cRef("Hız") + " / 100); } catch (err) { c = 1; }\n" +
            "var F = Math.floor(time / c * 12 + 0.001), tq = F * c / 12, U = " + N(u) + ";\n" +
            "var G = fzEl(\"" + id + "\", tq / " + N(p) + ", F)[" + k + "][" + j + "], out;\n" +
            "if (G) {\n" +
            "  var T = fzTan(G), v = [], I = [], O = [], i;\n" +
            "  for (i = 0; i < G.v.length; i++) { v.push([G.v[i][0] * U, G.v[i][1] * U]); I.push([T[0][i][0] * U, T[0][i][1] * U]); O.push([T[1][i][0] * U, T[1][i][1] * U]); }\n" +
            "  out = createPath(v, I, O, G.c);\n" +
            "} else { out = createPath([[0, 0], [0, 0.01]], [], [], false); }\n" +
            "out";
    }
    function build(B, id) {
        var L = lib(), dur = L.dur[id], cnt = maxCounts(id, id === "fx_fire" ? 4 : dur, B.p), q, j, g;
        for (q = 0; q < TONES.length; q++) {
            var k = TONES[q].k;
            if (!cnt[k]) { continue; }
            g = AE.grp(B.S, TONES[q].nm);
            for (j = 0; j < cnt[k]; j++) {
                AE.sPath(B.S, g, [[0, 0], [0, 0.01]], null, null, false, pathExpr(id, k, j, B.p, B.k));
            }
            fillC(B, g, k === 0 ? "dk" : (k === 1 ? 1 : 2));
        }
        return id === "fx_fire" ? 4 * B.p : dur * B.p;
    }

    // ------------------------------------------------------------------
    // Parlama (Glow): yoğunluk "Parlaklık"tan, yarıçap "Boyut"tan, renk A/B Renk 1'den
    // ------------------------------------------------------------------
    function glow(B, D) {
        if (!(D.gr > 0)) { return; }
        var L = B.S, rad = D.gr * B.k * B.size, nm;
        try { nm = AE.glow(L, rad, D.gi); } catch (e) { B.warns.push("FX_GLOW"); return; }
        try { AE.fxp(L, nm, "ADBE Glo2-0002", /threshold|eşik/i).setValue(55); } catch (e0) { }
        try { AE.fxp(L, nm, "ADBE Glo2-0003", /radius|yarıçap/i).expression = N(D.gr * B.k) + " * " + KX + ".effect(\"Boyut\")(1) / 100"; } catch (e1) { }
        try { AE.fxp(L, nm, "ADBE Glo2-0004", /intensity|yoğunluk/i).expression = N(D.gi) + " * " + KX + ".effect(\"Parlaklık\")(1) / 100"; } catch (e2) { }
        try { AE.fxp(L, nm, "ADBE Glo2-0007", /glow colou?rs|parlama renk/i).setValue(2); } catch (e3) { }
        try { var A = AE.fxp(L, nm, "ADBE Glo2-0012", /colou?r a|renk a/i); A.setValue(AE.c4(colVal(B, 1))); A.expression = colExpr(1); } catch (e4) { }
        try { var C = AE.fxp(L, nm, "ADBE Glo2-0013", /colou?r b|renk b/i); C.setValue(AE.c4(colVal(B, "dk"))); C.expression = colExpr("dk"); } catch (e5) { }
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
    // Dış katman: Hız (Kontrol) -> Time Remap. Ateş döngüdür: katman uzatılınca dönmeye devam eder.
    function remapExpr(loop) {
        return "var c = 1;\ntry { c = Math.max(0.1, thisLayer.source.layer(\"Kontrol\").effect(\"Hız\")(1) / 100); } catch (err) { c = 1; }\n" +
            "var t = Math.max(0, (time - thisLayer.startTime) * c), D = Math.max(0.1, thisLayer.source.duration - thisLayer.source.frameDuration);\n" +
            (loop ? "t < D ? t : 0.5 + (t - 0.5) % (D - 0.5)" : "Math.min(t, D)");
    }

    return function (comp, P, warns, list) {
        var id = String(P.id || "");
        if (!DEF[id] || !lib().dur[id]) { throw new Fail("UNKNOWN", P.id); }
        var D = DEF[id], t0 = comp.time, i;
        var p = Number(P.pace), size = Number(P.size);
        p = p > 0 ? clamp(p, 0.3, 3) : 1;
        size = size > 0 ? clamp(size, 0.3, 3) : 1;
        var k = comp.height / 1080;
        var col = [null, AE.rgb(P.color, AE.rgb(D.c1, [1, 1, 1])), AE.rgb(P.color2, AE.rgb(D.c2, [1, 1, 1])), null];
        col[3] = AE.rgb(P.color3, AE.rgb(D.dk, [0, 0, 0]));
        var W = Math.max(16, Math.round(1000 * k * size)), Hh = Math.max(16, Math.round(1000 * k * size * (D.hm || 1)));
        var B = { comp: comp, P: P, k: k, p: p, size: size, col: col, warns: warns };
        var est = id === "fx_fire" ? 4 * p : lib().dur[id] * p + 0.2;
        var fr = 30;
        try { fr = comp.frameRate || (1 / comp.frameDuration) || 30; } catch (e0) { }
        var tb = AE.shTarget(comp, t0);

        var pc = app.project.items.addComp(compName("FLUX Efekt · " + NAMES[id]), W, Hh, comp.pixelAspect || 1, est, fr);
        var fol = fluxFolder();
        if (fol) { try { pc.parentFolder = fol; } catch (e1) { } }
        B.pc = pc;

        // Efekt katmanı (koordinatlar 1000 birimlik kutu * k; Boyut katman ölçeğiyle)
        var S = pc.layers.addShape();
        S.name = AE.layerName(pc, NAMES[id]);
        try { S.label = 9; } catch (e2) { }
        B.S = S;
        AE.tf(S, "ADBE Anchor Point").setValue([0, 0]);
        AE.tf(S, "ADBE Position").setValue([W / 2, Hh / 2]);
        AE.tf(S, "ADBE Scale").setValue([100 * size, 100 * size]);

        // Kontrol null'ı (Özelleştir paneli ve Essential Properties bunları gösterir)
        var K = pc.layers.addNull();
        K.name = "Kontrol";
        try { K.label = 2; } catch (e3) { }
        try { AE.tf(K, "ADBE Position").setValue([W / 2, Hh / 2]); } catch (e4) { }
        AE.colorCtl(K, "Renk 1", col[1]);
        AE.colorCtl(K, "Renk 2", col[2]);
        AE.colorCtl(K, "Gölge Rengi", col[3]);
        AE.slider(K, "Parlaklık", 100);
        AE.slider(K, "Boyut", Math.round(100 * size * 100) / 100);
        AE.slider(K, "Hız", 100);
        var ctl = ["Renk 1", "Renk 2", "Gölge Rengi", "Parlaklık", "Boyut", "Hız"];

        AE.tf(S, "ADBE Scale").expression = "var s = " + KX + ".effect(\"Boyut\")(1);\n[s, s]";
        var len = build(B, id);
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
        try {
            L.timeRemapEnabled = true;
            L.property("ADBE Time Remapping").expression = remapExpr(id === "fx_fire");
            L.outPoint = t0 + dur;
        } catch (e13) { warns.push("FX_SPEED"); }
        try { L.label = 9; } catch (e14) { }
        for (i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e15) { } }
        try { L.selected = true; } catch (e16) { }
        return 1;
    };
});
