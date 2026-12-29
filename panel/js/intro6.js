/* FLUX v6 - açılış. Tek çizgi yatık çizilir, dönerek doğrulur; amblem kategorilerin malzemelerine bürünür, doğal logoya döner,
 * sonra kanatlarının içinden panele girilir. Tıklama kısaltır. Çizim js/ui6-mat.js'teki amblem ve malzemelerle yapılır. */
window.FluxIntro = (function () {
  "use strict";
  var R = window.FluxRotor, TAU = Math.PI * 2, PTS = R.PTS, HUB = R.HUB;
  var CUM = [0], PER; PTS.forEach(function (p, i) { var q = PTS[(i + 1) % 24]; CUM.push(CUM[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); }); PER = CUM[24];
  var RMIN = Math.min.apply(null, PTS.map(function (p) { return Math.hypot(p[0], p[1]); }));
  function cl(t, a, b) { return Math.max(0, Math.min(1, (t - a) / (b - a))); }
  function eo(p) { return 1 - Math.pow(1 - p, 4); }
  function io(p) { return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function at(d) { var i = 0; while (i < 23 && CUM[i + 1] < d) i++; var p = PTS[i], q = PTS[(i + 1) % 24], u = (d - CUM[i]) / (CUM[i + 1] - CUM[i]); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; }
  // eğilip dönen tek çizgi; p: sekiz kanadın çizilme oranı
  function line(g, S, a, rx, ry, p, col, lw) {
    var c = Math.cos(a), n = Math.sin(a), cX = Math.cos(rx), sX = Math.sin(rx), cY = Math.cos(ry), sY = Math.sin(ry), k, i;
    function pt(q, m) { var X = q[0] * c - q[1] * n, Y = q[0] * n + q[1] * c, Z1 = Y * sX; Y *= cX; var Z = Z1 * cY - X * sY; X = X * cY + Z1 * sY; var f = S / (1 + Z * .29); g[m ? "lineTo" : "moveTo"](X * f, Y * f); }
    g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = "miter"; g.beginPath();
    for (k = 0; k < 8; k++) { var A = k * PER / 8, B = A + PER / 8 * Math.min(p, .9999); pt(at(A), 0); for (i = 0; i < 24; i++) if (CUM[i] > A + 1e-6 && CUM[i] < B) pt(PTS[i], 1); pt(at(B), 1); }
    for (i = 0; i <= Math.round(48 * p); i++) pt([Math.cos(i / 48 * TAU) * HUB, Math.sin(i / 48 * TAU) * HUB], i); g.stroke();
  }
  // Zaman çizelgesi (sn)
  var LINE = 1.0, STEP = .25, SEQ = ["text", "shape", "counter", "maps", "trans", "overlay", "look", "bg", "sfx"], CYC = LINE + SEQ.length * STEP, HOLD = CYC + .62, END = HOLD + .85;
  function colors(light) { return light ? { main: "#0A0C0C", fg: "#0A0C0C", soft: "#B9C2AC", deep: "#5F6A52", bg: "#F2F5EC" } : { main: "#ACDB3C", fg: "#F2F5EC", soft: "#4E6320", deep: "#2C3A10", bg: "#0A0C0C" }; }
  function draw(g, w, h, t, light) {
    var C = colors(light), S = Math.min(w, h) * .25, D = Math.hypot(w, h) / 2;
    var up = eo(cl(t, .05, 1.05)), a = -4.2 * (1 - eo(cl(t, 0, HOLD))) - .45 * Math.max(0, HOLD - t) + (t > HOLD ? (t - HOLD) * (t - HOLD) * 1.5 : 0);
    var z = cl(t, HOLD, END), s = S * Math.pow(D * 1.08 / RMIN / S, z * z * (1.6 - .6 * z)); if (!z) s = S * (1 - .1 * Math.sin(Math.PI * cl(t, HOLD - .26, HOLD + .16)));
    else s *= 1 - .1 * Math.sin(Math.PI * cl(t, HOLD - .26, HOLD + .16));
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.fillStyle = C.bg; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2);
    if (z) { // logonun kanatları pencere olur, içinden panel görünür
      g.globalCompositeOperation = "destination-out"; R.blades(g, s, a, false); g.fill(); g.globalCompositeOperation = "source-over";
      var f = 1 - cl(z, .06, .5); if (f > 0) { g.globalAlpha = f; R.blades(g, s, a); g.fillStyle = C.main; g.fill("evenodd"); g.globalAlpha = 1; }
      R.blades(g, s, a, false); g.strokeStyle = C.main; g.lineWidth = 2; g.stroke();
    } else if (t < LINE) line(g, s, a, (1 - up) * 1.32, (1 - up) * .5, eo(cl(t, .02, .92)), C.main, 2);
    else {
      var i = Math.min(SEQ.length, Math.floor((t - LINE) / STEP)), u = cl((t - LINE - i * STEP) / (i === SEQ.length ? .3 : STEP * .5), 0, 1), k = io(u), s0 = -Math.PI / 2 + a, sp = s0 + TAU * k;
      var mat = function (j) { g.save(); if (j < 0) line(g, s, a, 0, 0, 1, C.main, 2); else if (j >= SEQ.length) { R.blades(g, s, a); g.fillStyle = C.main; g.fill("evenodd"); } else R.MAT[SEQ[j]](g, s, SEQ[j] === "counter" ? 2.4 + u * 1.6 : 2 + t, a, C); g.restore(); g.globalAlpha = 1; };
      if (u < 1) { g.save(); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, s * 1.6, sp, s0 + TAU); g.closePath(); g.clip(); mat(i - 1); g.restore(); g.save(); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, s * 1.6, s0, sp); g.closePath(); g.clip(); mat(i); g.restore(); } else mat(i);
    }
    g.restore();
  }
  function play(box, done) {
    var c = box.querySelector("canvas"), t = 0, last = 0, over = false, d = Math.min(1.5, window.devicePixelRatio || 1), light = document.documentElement.dataset.theme === "light";
    function end() { if (over) return; over = true; done(); }
    function skip() { if (t < HOLD) t = HOLD; }
    box.addEventListener("click", skip); setTimeout(end, 9000);
    (function fr(now) {
      if (over) return; now = now || performance.now(); t += last ? Math.min(.05, (now - last) / 1000) : 0; last = now; // panel yüklenirken takılan kareler animasyonu atlatmaz
      if (t >= END) return end();
      var w = c.clientWidth, h = c.clientHeight, W = Math.round(w * d), H = Math.round(h * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      var g = c.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); if (t >= HOLD) box.style.background = "none"; draw(g, w, h, t, light); requestAnimationFrame(fr);
    })();
  }
  return { play: play, draw: draw, line: line, HOLD: HOLD, END: END };
})();
