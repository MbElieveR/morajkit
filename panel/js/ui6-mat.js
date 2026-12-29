/* FLUX v6 - dönen amblem: her kategori ambleme kendi malzemesini giydirir. Saf canvas; Chromium 74 uyumlu. */
window.FluxRotor = (function () {
  "use strict";
  var TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, floor = Math.floor;
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function out(x) { x = cl(x); return 1 - Math.pow(1 - x, 4); }
  function io(x) { x = cl(x); return x < .5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2; }
  function back(x) { x = cl(x); var c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function rnd(n) { var x = sin(n * 127.1 + 311.7) * 43758.5453; return x - floor(x); }
  function seg(u, a, b) { return cl((u - a) / (b - a)); }
  var HEAD = '"Menda","Hakimi","Segoe UI",sans-serif', BODY = '"Hakimi","Segoe UI",sans-serif';

  // Amblemin 24 köşesi, merkezi 0,0 ve yarıçapı 1 olacak şekilde
  var RAW = [217.79,80.61,217.79,46.87,160.94,103.72,160.94,23.86,137.08,0,137.08,80.39,80.61,23.92,46.87,23.92,103.72,80.77,23.86,80.77,0,104.62,80.39,104.62,23.92,161.09,23.92,194.83,80.77,137.99,80.77,217.85,104.62,241.71,104.62,161.32,161.09,217.79,194.83,217.79,137.99,160.94,217.85,160.94,241.71,137.08,161.32,137.08];
  var PTS = []; for (var i = 0; i < RAW.length; i += 2) PTS.push([(RAW[i] - 120.855) / 120.855, (RAW[i + 1] - 120.855) / 120.855]);
  var HUB = 17.46 / 120.855;
  function rot(p, a) { var c = cos(a), s = sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; }
  function blades(g, R, a, hole) {
    g.beginPath();
    for (var i = 0; i < 24; i++) { var p = rot(PTS[i], a); if (i) g.lineTo(p[0] * R, p[1] * R); else g.moveTo(p[0] * R, p[1] * R); }
    g.closePath();
    if (hole !== false) { g.moveTo(HUB * R, 0); g.arc(0, 0, HUB * R, 0, TAU); }
  }
  function clipB(g, R, a) { blades(g, R, a); g.clip("evenodd"); }
  function fillB(g, R, a, col) { blades(g, R, a); g.fillStyle = col; g.fill("evenodd"); }
  function lineB(g, R, a, col, w) { blades(g, R, a); g.strokeStyle = col; g.lineWidth = w; g.stroke(); }

  /* ---------- Malzemeler: amblem, kategorinin malzemesine bürünür ---------- */
  var MAT = {
    text: function (g, R, t, a, c) {
      g.save(); clipB(g, R, a); g.fillStyle = c.main;
      var fs = R * .19, rows = ["YazıFLUX", "AaĞğŞş", "Başlık", "ÇçİıÖö", "Harf", "AaBbCc", "Tipografi", "Yazı"];
      g.font = "900 " + fs + "px " + HEAD; g.textBaseline = "middle";
      for (var i = 0; i < 13; i++) { var s = rows[i % 8], w = g.measureText(s).width + fs * .12, x = -R * 1.2 - ((t * R * .11 * (i % 2 ? 1 : -1)) % w + w) % w; for (; x < R * 1.2; x += w) g.fillText(s, x, -R + (i + .15) * fs * .88); }
      g.restore(); lineB(g, R, a, c.main, 1);
    },
    band: function (g, R, t, a, c) {
      g.save(); clipB(g, R, a);
      for (var i = 0; i < 7; i++) { var y = -R + i * R * .29; g.fillStyle = i % 2 ? c.soft : c.main; g.fillRect(-R, y, R * 2, R * .29);
        g.fillStyle = c.bg; var x = -R * 1.3 + ((t * .22 * (i % 2 ? -1 : 1) + rnd(i) * 3) % 1 + 1) % 1 * R * .5; for (; x < R * 1.2; x += R * .5) g.fillRect(x, y + R * .115, R * .3, R * .06); }
      g.restore();
    },
    camera: function (g, R, t, a, c) {
      for (var i = 0; i < 7; i++) { var k = ((i / 7 + t * .09) % 1), s = Math.pow(k, 1.7) * 1.35; g.globalAlpha = cl(k * 5) * cl((1 - k) * 4); lineB(g, R * s, a + (1 - k) * .5, c.main, 1 + k * 2.2); }
      g.globalAlpha = 1; fillB(g, R * .3, a, c.main);
    },
    trans: function (g, R, t, a, c) {
      var x = sin(t * .8) * R * .8, sk = R * .55;
      g.save(); g.beginPath(); g.moveTo(-R * 2, -R * 1.2); g.lineTo(x + sk, -R * 1.2); g.lineTo(x - sk, R * 1.2); g.lineTo(-R * 2, R * 1.2); g.clip(); fillB(g, R, a, c.main); g.restore();
      g.save(); g.beginPath(); g.moveTo(R * 2, -R * 1.2); g.lineTo(x + sk, -R * 1.2); g.lineTo(x - sk, R * 1.2); g.lineTo(R * 2, R * 1.2); g.clip(); lineB(g, R, a, c.main, 1.5); g.save(); clipB(g, R, a); g.strokeStyle = c.main; g.lineWidth = 1; for (var i = -14; i < 15; i++) { g.beginPath(); g.moveTo(i * R * .08 + R * .5, -R); g.lineTo(i * R * .08 - R * .5, R); g.stroke(); } g.restore(); g.restore();
      g.strokeStyle = c.fg; g.lineWidth = 2; g.beginPath(); g.moveTo(x + sk, -R * 1.2); g.lineTo(x - sk, R * 1.2); g.stroke();
    },
    loc: function (g, R, t, a, c) {
      g.save(); g.translate(0, R * .3); 
      g.save(); g.scale(1, .5); for (var i = 1; i < 5; i++) { g.beginPath(); g.arc(0, 0, R * (.35 + i * .2), 0, TAU); g.strokeStyle = c.soft; g.lineWidth = 1; g.stroke(); } g.restore();
      for (var k = 0; k <= 12; k++) { g.save(); g.translate(0, -k * R * .022); g.scale(1, .5); if (k === 12) fillB(g, R * .95, a, c.main); else fillB(g, R * .95, a, k % 12 ? c.deep : c.deep); g.restore(); }
      var y = -R * .27 - abs(sin(t * 1.6)) * R * .07, r = R * .2; g.translate(0, y);
      g.fillStyle = c.fg; g.beginPath(); g.arc(0, -r * 2, r, Math.PI * .85, Math.PI * .15); g.lineTo(0, 0); g.closePath(); g.fill(); g.fillStyle = c.bg; g.beginPath(); g.arc(0, -r * 2, r * .4, 0, TAU); g.fill();
      g.restore();
    },
    maps: function (g, R, t, a, c) {
      g.save(); clipB(g, R, a); g.lineWidth = 1.5; g.strokeStyle = c.main;
      for (var i = 1; i < 19; i++) { g.beginPath(); for (var j = 0; j <= 72; j++) { var q = j / 72 * TAU, r = R * i * .075 * (1 + .2 * sin(q * 3 + t * .25 + i * .13) + .12 * cos(q * 5 - t * .2)); g.lineTo(cos(q) * r + R * .2, sin(q) * r - R * .15); } g.stroke(); }
      g.restore(); lineB(g, R, a, c.main, 1.5);
      var P = [[-.62, .4], [-.3, .12], [.02, .3], [.28, -.1], [.62, -.3]], u = (t * .22) % 1.3; g.strokeStyle = c.fg; g.lineWidth = R * .035; g.lineJoin = "round"; g.beginPath(); path(g, P, R, cl(u)); g.stroke();
    },
    shape: function (g, R, t, a, c) {
      lineB(g, R, a, c.main, 1.6); g.fillStyle = c.bg; g.strokeStyle = c.main; g.lineWidth = 1.6;
      var n = floor(t * 3) % 24, s = max(5, R * .042);
      for (var i = 0; i < 24; i++) { var p = rot(PTS[i], a), x = p[0] * R, y = p[1] * R; g.fillStyle = i === n ? c.fg : c.bg; g.fillRect(x - s / 2, y - s / 2, s, s); g.strokeRect(x - s / 2, y - s / 2, s, s);
        if (i === n) { var d = rot([p[1], -p[0]], .2), l = R * .22; g.strokeStyle = c.fg; g.beginPath(); g.moveTo(x - d[0] * l, y - d[1] * l); g.lineTo(x + d[0] * l, y + d[1] * l); g.stroke(); [-1, 1].forEach(function (m) { g.beginPath(); g.arc(x + d[0] * l * m, y + d[1] * l * m, 3, 0, TAU); g.fill(); }); g.strokeStyle = c.main; } }
    },
    counter: function (g, R, t, a, c) {
      var v = (t * .16) % 1.25, k = io(cl(v)); fillB(g, R, a, c.soft);
      g.save(); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 1.2, -Math.PI / 2, -Math.PI / 2 + TAU * k + .0001); g.closePath(); g.clip(); fillB(g, R, a, c.main); g.restore();
      g.fillStyle = c.bg; g.beginPath(); g.arc(0, 0, R * .37, 0, TAU); g.fill(); g.fillStyle = c.fg; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "800 " + R * .3 + "px " + HEAD; g.fillText(Math.round(k * 100), 0, R * .02);
    },
    fx: function (g, R, t, a, c) {
      var f = floor(t * 12);
      for (var l = 0; l < 3; l++) { g.beginPath(); for (var i = 0; i < 24; i++) { var p = rot(PTS[i], a), q = rot(PTS[(i + 1) % 24], a); for (var j = 0; j < 5; j++) { var u = j / 5, n = (j ? 1 : .3) * R * .055 * (1 + l * .6), x = lerp(p[0], q[0], u) * R + (rnd(i * 9 + j + f * 3.1 + l * 50) - .5) * n * 2, y = lerp(p[1], q[1], u) * R + (rnd(i * 7 + j + f * 5.7 + l * 80) - .5) * n * 2; if (i || j) g.lineTo(x, y); else g.moveTo(x, y); } } g.closePath(); if (!l) { g.fillStyle = c.main; g.globalAlpha = .16 + .1 * rnd(f); g.fill(); g.globalAlpha = 1; } g.strokeStyle = l === 1 ? c.fg : c.main; g.lineWidth = l === 1 ? 1 : 2.2 - l * .7; g.stroke(); }
    },
    el: function (g, R, t, a, c) {
      var f = floor(t * 8); [[1, c.deep, .07], [.86, c.main, .05], [.6, c.fg, .035]].forEach(function (L, l) {
        g.beginPath(); for (var i = 0; i <= 24; i++) { var p = rot(PTS[i % 24], a + l * .03), n = rnd(i % 24 + f * 13 + l * 31) - .5, r = R * L[0] * (1 + n * L[2] * 3); var q = rot(PTS[(i + 1) % 24], a + l * .03), x = p[0] * r, y = p[1] * r, mx = (p[0] + q[0]) / 2 * R * L[0], my = (p[1] + q[1]) / 2 * R * L[0]; if (i) g.quadraticCurveTo(x, y, mx, my); else g.moveTo(mx, my); } g.fillStyle = L[1]; g.fill(); });
    },
    overlay: function (g, R, t, a, c) {
      g.save(); clipB(g, R, a); g.fillStyle = c.main; g.beginPath(); var s = R * .085; for (var y = -13; y < 14; y++) for (var x = -13; x < 14; x++) { var X = (x + (y & 1) / 2) * s, Y = y * s * .87, r = s * (.36 + .3 * sin(X / R * 2.4 + Y / R * 1.6 + t)); if (r > .3) { g.moveTo(X + r, Y); g.arc(X, Y, r, 0, TAU); } } g.fill(); g.restore();
    },
    device: function (g, R, t, a, c) {
      function dev(x, y, w, h, r) { g.save(); rr(g, x, y, w, h, r); g.fillStyle = c.bg; g.fill(); g.clip(); fillB(g, R, a, c.main); g.restore(); rr(g, x, y, w, h, r); g.strokeStyle = c.fg; g.lineWidth = 2.5; g.stroke(); }
      lineB(g, R, a, c.soft, 1.2); dev(-R * .95, -R * .62, R * 1.5, R * .98, 8); g.fillStyle = c.fg; g.fillRect(-R * 1.08, R * .4, R * 1.76, R * .05); dev(R * .38, -R * .28 + sin(t) * R * .03, R * .5, R * .98, 11);
    },
    carousel: function (g, R, t, a, c) {
      var n = 7, k = floor(t * .8), f = io(cl((t * .8 - k) * 1.6)), L = []; lineB(g, R, a, c.soft, 1.2);
      for (var i = 0; i < n; i++) { var q = (i - k - f) / n * TAU; L.push([cos(q), sin(q), i]); }
      L.sort(function (x, y) { return x[0] - y[0]; }).forEach(function (o) { var s = .62 + .38 * (o[0] + 1) / 2, w = R * .62 * s * max(.12, abs(o[0])), h = R * .98 * s; rr(g, o[1] * R * .8 - w / 2, -h / 2 - (1 - o[0]) * R * .13, w, h, 6); g.fillStyle = o[0] > .8 ? c.main : o[2] % 2 ? c.soft : c.deep; g.fill(); g.strokeStyle = c.fg; g.lineWidth = 1.6; g.stroke(); });
    },
    bg: function (g, R, t, a, c) {
      g.save(); clipB(g, R, a); g.fillStyle = c.deep; g.fillRect(-R, -R, R * 2, R * 2); [c.main, c.soft, c.fg, c.main, c.deep].forEach(function (col, i) { g.fillStyle = col; g.beginPath(); g.moveTo(-R, R); for (var x = -20; x <= 20; x++) g.lineTo(x / 20 * R, -R * .75 + i * R * .36 + sin(x * .2 + t * .9 + i * 1.3) * R * .16); g.lineTo(R, R); g.fill(); }); g.restore();
    },
    look: function (g, R, t, a, c) {
      var n = [11, 15, 21, 15][floor(t * .7) % 4], s = R * 2.05 / n; for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) { var X = -R * 1.025 + (x + .5) * s, Y = -R * 1.025 + (y + .5) * s, h = 0; for (var k = 0; k < 4; k++) if (inB((X + (k & 1 ? .25 : -.25) * s) / R, (Y + (k & 2 ? .25 : -.25) * s) / R, a)) h++; if (h) { g.globalAlpha = h / 4; g.fillStyle = c.main; g.fillRect(X - s / 2, Y - s / 2, s - 1.5, s - 1.5); } } g.globalAlpha = 1;
    },
    sfx: function (g, R, t, a, c) {
      g.save(); clipB(g, R * 1.04, a); var n = 45, s = R * 2.1 / n; for (var q = 0; q < 2; q++) { g.beginPath(); for (var i = 0; i < n; i++) { var h = q ? R * (.25 + .85 * abs(sin(i * .5 + t * 2.2) * cos(i * .21 - t * 1.3))) : R; g.rect(-R * 1.05 + i * s, -h, s * .55, h * 2); } g.fillStyle = q ? c.main : c.soft; g.fill(); } g.restore();
    },
    tools: function (g, R, t, a, c) {
      lineB(g, R, a, c.main, 1.4); g.save(); clipB(g, R, a); g.strokeStyle = c.main; g.lineWidth = 1;
      for (var i = 1; i < 7; i++) { g.beginPath(); g.arc(0, 0, R * i * .16, 0, TAU); g.stroke(); }
      for (var j = 0; j < 72; j++) { var q = j / 72 * TAU + t * .12, r = j % 6 ? .9 : .7; g.beginPath(); g.moveTo(cos(q) * R * r, sin(q) * R * r); g.lineTo(cos(q) * R, sin(q) * R); g.stroke(); }
      g.restore(); g.save(); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 1.1, t * .9, t * .9 + .9); g.closePath(); g.clip(); fillB(g, R, a, c.main); g.restore();
    }
  };
  function inB(x, y, a) { var p = rot([x, y], -a), r = false; if (p[0] * p[0] + p[1] * p[1] < HUB * HUB) return false; for (var i = 0, j = 23; i < 24; j = i++) { var A = PTS[i], B = PTS[j]; if ((A[1] > p[1]) !== (B[1] > p[1]) && p[0] < (B[0] - A[0]) * (p[1] - A[1]) / (B[1] - A[1]) + A[0]) r = !r; } return r; }
  function rr(g, x, y, w, h, r) { r = min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  // P noktalarından geçen çizginin ilk u kadarı
  function path(g, P, S, u) {
    var L = 0, i, d = []; for (i = 1; i < P.length; i++) { d[i] = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); L += d[i]; } L *= u; g.moveTo(P[0][0] * S, P[0][1] * S); var e = P[0];
    for (i = 1; i < P.length && L > 0; i++) { var k = min(1, L / d[i]); e = [lerp(P[i - 1][0], P[i][0], k), lerp(P[i - 1][1], P[i][1], k)]; g.lineTo(e[0] * S, e[1] * S); L -= d[i]; } return e;
  }

  // Yeni malzeme, eskisini yelpaze gibi süpürerek açılır
  function rotor(g, R, t, a, c, from, to, k) {
    if (k >= 1 || !from) { MAT[to](g, R, t, a, c); g.globalAlpha = 1; g.textAlign = "left"; return; }
    var s = -Math.PI / 2, e = s + TAU * io(k);
    g.save(); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 1.6, e, s + TAU); g.closePath(); g.clip(); MAT[from](g, R, t, a, c); g.restore(); g.globalAlpha = 1; g.textAlign = "left";
    g.save(); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 1.6, s, e); g.closePath(); g.clip(); MAT[to](g, R, t, a, c); g.restore(); g.globalAlpha = 1; g.textAlign = "left";
  }

  function iris(x, y, w, h, a0, rev) { // amblem biçimli açılış için clip-path kareleri
    var mx = Math.hypot(max(x, w - x), max(y, h - y)) / .34, K = [];
    for (var i = 0; i <= 16; i++) { var u = i / 16, q = rev ? 1 - u : u, s = max(.5, mx * Math.pow(q, 2.4)), a = a0 + q * 1.5; K.push({ clipPath: "polygon(" + PTS.map(function (p) { p = rot(p, a); return (x + p[0] * s).toFixed(1) + "px " + (y + p[1] * s).toFixed(1) + "px"; }).join(",") + ")" }); }
    return K;
  }
  return { MAT: MAT, PTS: PTS, HUB: HUB, rotor: rotor, blades: blades, iris: iris, out: out };
})();
