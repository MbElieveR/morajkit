/* Moraj v3.5 - panel */
(function () {
  "use strict";
  const cep = window.__adobe_cep__;
  const K = window.MORAJ, CFG = window.MORAJ_CONFIG || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  // ---------------- Durum ----------------
  const DEF = { lang: "tr", theme: "dark", tab: "text", textPace: "soft", mode: "in", camMode: "in", camSfx: "on", camPace: "soft", transPace: "medium",
    locColor: "mint", locSize: "m", locLabel: "", locSub: "", locAcc: "", locBox: "#0E1030", locInk: "#F4F2FF", vars: {},
    bgA: "#7B5CFF", bgB: "#35D6C8", bgC: "#0E1030", lookPace: "medium", uiScale: "m", acc: "", skin: "moraj", txtBoxed: "off", txtBox: "#0E1030", txtAcc: "#35D6C8", tpl: "", transSfx: "on" };
  const TABS = ["text", "camera", "trans", "loc", "bg", "look", "sfx"];
  const SFX = window.MORAJ_SFX || [];
  let S = Object.assign({}, DEF);
  try { Object.assign(S, JSON.parse(localStorage.getItem("moraj.v3") || "{}")); } catch (e) { }
  if (TABS.indexOf(S.tab) < 0) S.tab = "text";
  if (!S.locAcc) S.locAcc = ({ mint: "#35D6C8", lav: "#B9A9E8", white: "#F4F2FF", indigo: "#4B51C4" })[S.locColor] || "#35D6C8";
  if (!S.vars || typeof S.vars !== "object") S.vars = {};
  const save = () => localStorage.setItem("moraj.v3", JSON.stringify(S));
  const T = () => window.I18N[S.lang];

  let host = null;
  try { host = cep ? JSON.parse(cep.getHostEnvironment()).appName : null; } catch (e) { host = null; }
  const isPR = host === "PPRO";

  // ---------------- Adobe köprüsü ----------------
  const evalScript = (src) => new Promise((res) => { if (!cep) return res("ERR|NOHOST|"); cep.evalScript(src, res); });
  async function ensureHost() {
    if (!cep) return;
    if ((await evalScript("typeof Moraj")) === "object") return;
    await evalScript(`$.evalFile("${extPath() + "/jsx/host.jsx"}")`);
  }
  function extPath() {
    if (!cep) return "";
    let p = decodeURIComponent(cep.getSystemPath("extension") || "").replace(/^file:\/{2,3}/, "");
    if (!/^[A-Za-z]:/.test(p) && p[0] !== "/") p = "/" + p;
    return p.replace(/\\/g, "/");
  }

  // ---------------- Matematik (host.jsx ile aynı) ----------------
  function cubic(x1, y1, x2, y2) {
    const A = (a, b) => 1 - 3 * b + 3 * a, B = (a, b) => 3 * b - 6 * a, C = (a) => 3 * a;
    const calc = (t, a, b) => ((A(a, b) * t + B(a, b)) * t + C(a)) * t;
    return (x) => {
      if (x <= 0) return 0; if (x >= 1) return 1;
      let lo = 0, hi = 1, t = x;
      for (let j = 0; j < 30; j++) { t = (lo + hi) / 2; if (calc(t, x1, x2) < x) lo = t; else hi = t; }
      return calc(t, y1, y2);
    };
  }
  const CV = { spin: cubic(.16, 1, .3, 1), spinOut: cubic(.7, 0, .84, 0), accel: cubic(.8, 0, 1, 1), decel: cubic(0, 0, .2, 1) };
  const cover = (deg, asp) => { const r = deg * Math.PI / 180; return Math.abs(Math.cos(r)) + asp * Math.abs(Math.sin(r)); };
  const GLITCH = [[0, 0, 0, 0, 0], [0.1, 1, 0.45, 0, 1], [0.2, 0.2, -0.35, 0, 1], [0.3, 1, 0.25, 10, 1], [0.45, 1, -0.12, 0, 1], [0.6, 0.5, -0.12, 0, 1], [0.7, 1, 0, 0, 0]];

  // AE etki değerlerinden (influence) CSS eğrisi: host.jsx'teki keyframe'lerle aynı hız eğrisi
  const infCurve = (name) => {
    const e = K.inf[name] || K.inf.easy, a = e[0] === null ? 0 : e[0] / 100, b = e[1] === null ? 0 : e[1] / 100;
    return cubic(a, 0, 1 - b, 1);
  };
  function sampleTrack(pts, ease, u) {
    if (u <= pts[0][0]) return pts[0][1];
    for (let j = 0; j + 1 < pts.length; j++) {
      const a = pts[j], b = pts[j + 1];
      if (u <= b[0]) { const x = (u - a[0]) / Math.max(1e-6, b[0] - a[0]); return a[1] + (b[1] - a[1]) * infCurve(ease)(x); }
    }
    return pts[pts.length - 1][1];
  }
  const cineT = (p) => K.cine[p.cine].T(K.textPace[S.textPace]);

  // ---------------- Dinamik keyframe'ler (önizleme = gerçek eğri) ----------------
  function buildKeyframes() {
    const css = [];
    const asp = 16 / 9;
    // 360 dönüş
    for (const dir of [1, -1]) {
      for (const inn of [true, false]) {
        const name = `s360-${inn ? "in" : "out"}-${dir > 0 ? "cw" : "ccw"}`;
        let k = "";
        for (let i = 0; i <= 48; i++) {
          const u = i / 48;
          const ang = inn ? -360 * dir * (1 - CV.spin(u)) : 360 * dir * CV.spinOut(u);
          k += `${(u * 100).toFixed(2)}%{transform:rotate(${ang.toFixed(2)}deg) scale(${cover(ang, asp).toFixed(3)})}`;
        }
        css.push(`@keyframes ${name}{${k}}`);
      }
    }
    // Glitch
    let g = "";
    GLITCH.forEach((f) => {
      g += `${(f[0] * 100).toFixed(1)}%{opacity:${f[1]};transform:translateX(${f[2]}em) skewX(${-f[3]}deg);text-shadow:${f[4] ? ".12em 0 #35D6C8, -.06em 0 #B9A9E8" : "none"};animation-timing-function:steps(1,end)}`;
    });
    css.push(`@keyframes glitchK{${g}100%{opacity:1;transform:none;text-shadow:none}}`);
    // Geçişler
    const tp = K.transPace[S.transPace], hold = 0.55, tot = hold * 2 + tp.dur;
    const pc = (t) => ((t / tot) * 100).toFixed(2) + "%";
    const half = tp.dur / 2, cut = hold + half;
    const TR = {
      wl: (u, out) => `translateX(${(out ? u : u - 1) * 20}%)`,
      wr: (u, out) => `translateX(${-(out ? u : u - 1) * 20}%)`,
      wu: (u, out) => `translateY(${(out ? u : u - 1) * 20}%)`,
      wd: (u, out) => `translateY(${-(out ? u : u - 1) * 20}%)`,
      zm: (u, out) => `scale(${out ? 1 + 1.6 * u : 2.6 - 1.6 * u})`,
      sp: (u, out) => { const a = out ? 180 * u : -180 * (1 - u); return `rotate(${a}deg) scale(${cover(a, asp).toFixed(3)})`; }
    };
    Object.keys(TR).forEach((id) => {
      const strip = id[0] === "w";
      let ka = `0%{transform:${TR[id](0, true)};filter:none;opacity:1}${pc(hold)}{transform:${TR[id](0, true)};filter:none}`;
      let kb = `0%,${pc(cut - 0.0001)}{opacity:0}`;
      for (let i = 1; i <= 12; i++) {
        const v = i / 12, ua = CV.accel(v), ub = CV.decel(v);
        const blurA = (strip ? 7 : 4) * ua, blurB = (strip ? 7 : 4) * (1 - ub);
        ka += `${pc(hold + half * v)}{transform:${TR[id](ua, true)};filter:blur(${blurA.toFixed(2)}px);opacity:1}`;
        kb += `${pc(cut + half * v)}{transform:${TR[id](ub, false)};filter:blur(${blurB.toFixed(2)}px);opacity:1}`;
      }
      ka += `${pc(cut + 0.0001)},100%{opacity:0}`;
      kb += `100%{transform:none;filter:none;opacity:1}`;
      css.push(`@keyframes tA-${id}{${ka}}@keyframes tB-${id}{${kb}}`);
    });
    document.documentElement.style.setProperty("--tcycle", tot + "s");
    // Sinematik yazılar (host ile aynı tanım)
    Object.keys(K.cine).forEach((key) => {
      const spec = K.cine[key], N = 48;
      let k = "", ks = "";
      for (let i = 0; i <= N; i++) {
        const u = i / N, v = {};
        spec.tracks.forEach((tr) => { v[tr.k] = sampleTrack(tr.i, tr.e, u); });
        const sc = v.scale != null ? v.scale : (v.tscale != null ? v.tscale : 1);
        const op = v.opacity != null ? v.opacity : (v.topacity != null ? v.topacity : 1);
        const f = [], tf = [];
        if (v.y != null) tf.push(`translateY(${(v.y * 1.1).toFixed(3)}em)`);
        if (v.x != null) tf.push(`translateX(${(v.x * 1.1).toFixed(3)}em)`);
        if (v.rot != null) tf.push(`rotate(${v.rot.toFixed(2)}deg)`);
        tf.push(`scale(${sc.toFixed(4)})`);
        if (v.blur != null) f.push(`blur(${(v.blur * 0.075).toFixed(2)}px)`);
        if (v.tint != null) f.push(`brightness(${(1 - v.tint / 100).toFixed(3)})`);
        if (v.flash != null && v.flash > 0.01) f.push(`brightness(${(1 + v.flash * 1.6).toFixed(3)})`, `drop-shadow(0 0 ${(v.flash * 10).toFixed(1)}px rgba(255,255,255,${(v.flash * 0.9).toFixed(2)}))`);
        k += `${(u * 100).toFixed(2)}%{transform:${tf.join(" ")};opacity:${op.toFixed(3)};filter:${f.length ? f.join(" ") : "none"}}`;
        if (v.sweep != null) ks += `${(u * 100).toFixed(2)}%{background-position:${(((1.5 - v.sweep) / 2) * 100).toFixed(2)}% 0}`;
      }
      css.push(`@keyframes cine-${key}{${k}}`);
      if (ks) css.push(`@keyframes shine-${key}{${ks}}`);
    });
    // Wipe geçişleri (A katmanı kırpılır, altta B)
    {
      const ttp = K.transPace[S.transPace], hold = 0.55, tot = hold * 2 + ttp.dur, ez = cubic(.7, 0, .3, 1);
      const pc = (t) => ((t / tot) * 100).toFixed(2) + "%";
      const poly = (pts) => `polygon(${pts.map((q) => `${q[0].toFixed(2)}% ${q[1].toFixed(2)}%`).join(",")})`;
      const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
      const shapes = {
        wipe_left: (u) => poly([[0, 0], [100 - 100 * u, 0], [100 - 100 * u, 100], [0, 100]]),
        wipe_right: (u) => poly([[100 * u, 0], [100, 0], [100, 100], [100 * u, 100]]),
        fluid_wipe: (u, r) => {
          const amp = 9 * Math.sin(Math.PI * u), X = -12 + 124 * u, pts = [];
          for (let i = 0; i <= 20; i++) { const y = i * 5; pts.push([X + amp * Math.sin(y / 100 * 6.28 * 1.3 + r * 9), y]); }
          return poly(pts.concat([[112, 100], [112, 0]]));
        },
        grunge_wipe: (u, r) => {
          const amp = 7 * Math.sin(Math.PI * u), X = -10 + 120 * u, pts = [], step = Math.floor(r * 30);
          for (let i = 0; i <= 28; i++) { const y = i * 100 / 28; pts.push([X + amp * (hash(i * 7.3 + step) - 0.5) * 2 + amp * 0.5 * (hash(i * 3.1) - 0.5), y]); }
          return poly(pts.concat([[112, 100], [112, 0]]));
        },
        clock_wipe: (u) => {
          const th = 360 * u, pts = [[50, 50]];
          for (let a = th; a <= 360.001; a += 10) { const r = a * Math.PI / 180; pts.push([50 + 150 * Math.sin(r), 50 - 150 * Math.cos(r)]); }
          if (u >= 0.999) return poly([[50, 50], [50, 50], [50, 50]]);
          return poly(pts);
        },
        blinds: (u) => {
          const n = 8, w = 100 / n, pts = [];
          for (let i = 0; i < n; i++) { const x0 = i * w + u * w, x1 = (i + 1) * w; pts.push([x0, 0], [x0, 100], [x1, 100], [x1, 0]); }
          return poly(pts);
        }
      };
      Object.keys(shapes).forEach((id) => {
        const f = shapes[id];
        let k = `0%,${pc(hold)}{clip-path:${f(0, 0)};-webkit-clip-path:${f(0, 0)}}`;
        for (let i = 1; i <= 24; i++) { const v = i / 24, c = f(ez(v), v); k += `${pc(hold + ttp.dur * v)}{clip-path:${c};-webkit-clip-path:${c}}`; }
        k += `100%{clip-path:${f(1, 1)};-webkit-clip-path:${f(1, 1)}}`;
        css.push(`@keyframes wp-${id}{${k}}`);
      });
    }
    $("#dyn").textContent = css.join("\n");
  }

  // ---------------- Seçenekler ----------------
  const OPTS = {
    textPace: [["soft", "soft"], ["medium", "medium"], ["strong", "strong"]],
    camPace: [["soft", "soft"], ["medium", "medium"], ["strong", "strong"]],
    transPace: [["soft", "soft"], ["medium", "medium"], ["strong", "strong"]],
    mode: [["in", "modeIn"], ["out", "modeOut"], ["both", "modeBoth"]],
    camMode: [["in", "modeIn"], ["out", "modeOut"], ["both", "modeBoth"]],
    camSfx: [["on", "sfxOn"], ["off", "sfxOff"]],
    transSfx: [["on", "sfxOn"], ["off", "sfxOff"]],
    txtBoxed: [["off", "boxOff"], ["on", "boxOn"]],
    lookPace: [["soft", "soft"], ["medium", "medium"], ["strong", "strong"]],
    locColor: [["mint", "cMint"], ["lav", "cLav"], ["white", "cWhite"], ["indigo", "cIndigo"]],
    locSize: [["s", "sizeS"], ["m", "sizeM"], ["l", "sizeL"]]
  };
  const SW = { mint: "#35D6C8", lav: "#B9A9E8", white: "#F4F2FF", indigo: "#4b51c4" };
  function renderOpts() {
    $$(".seg[data-opt]").forEach((el) => {
      const key = el.dataset.opt, multi = el.classList.contains("multi");
      el.innerHTML = OPTS[key].map(([v, t]) => {
        const on = multi ? S[v] : String(S[key]) === v;
        const sw = key === "locColor" ? `<i class="swd" style="background:${SW[v]}"></i>` : "";
        return `<button data-v="${v}" class="${on ? "on" : ""}" aria-pressed="${on}" title="${T()[t]}">${sw}<span>${T()[t]}</span></button>`;
      }).join("");
    });
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".seg[data-opt] button"); if (!b) return;
    const el = b.parentElement, key = el.dataset.opt;
    if (el.classList.contains("multi")) S[b.dataset.v] = !S[b.dataset.v]; else S[key] = b.dataset.v;
    save(); renderOpts(); applyVars();
    const nb = el.querySelector(`button[data-v="${b.dataset.v}"]`); if (nb) nb.classList.add("pop");
    if (key === "locColor") applyVars();
    if (["transPace", "textPace", "camMode", "camSfx", "transSfx", "txtBoxed"].includes(key)) { buildKeyframes(); renderLists(); }
  });

  function applyVars() {
    const r = document.documentElement.style, p = K.textPace[S.textPace], c = K.camPace[S.camPace];
    r.setProperty("--cd", p.cd + "s"); r.setProperty("--st", p.st + "s"); r.setProperty("--ld", p.ld + "s");
    r.setProperty("--td", p.td + "s"); r.setProperty("--title", p.title + "s"); r.setProperty("--gd", p.gd + "s");
    r.setProperty("--kin", K.ease[S.textPace]);
    r.setProperty("--cdur", c.dur + "s"); r.setProperty("--sdur", c.spinDur + "s");
    r.setProperty("--loc", S.locAcc); r.setProperty("--lbox", S.locBox); r.setProperty("--link", S.locInk);
    r.setProperty("--tbox", S.txtBox); r.setProperty("--tacc", S.txtAcc);
    document.body.classList.toggle("boxed", S.txtBoxed === "on");
    r.setProperty("--g1", S.bgA); r.setProperty("--g2", S.bgB); r.setProperty("--g3", S.bgC);
    $$("[data-pals] button").forEach((b) => { const c = K.palettes.find((x) => x.id === b.dataset.pal).c; b.classList.toggle("on", c[0] === S.bgA && c[1] === S.bgB && c[2] === S.bgC); });
    $$(".cpick").forEach((b) => { $("i", b).style.background = S[b.dataset.k]; });
  }

  // ---------------- Kartlar ----------------
  const SAMPLE = "Moraj";
  function textPV(p) {
    if (p.cine) {
      const ghosts = p.cine === "echo" ? [4, 3, 2, 1].map((g) => `<div class="tx ghost" style="--g:${g}">${SAMPLE}</div>`).join("") : "";
      const shine = p.cine === "sweep" ? `<div class="tx shine">${SAMPLE}</div>` : "";
      if (p.cine === "rise") return `<div class="stage"><div class="clip"><div class="tx">${SAMPLE}</div></div></div>`;
      return `<div class="stage">${ghosts}<div class="tx">${SAMPLE}</div>${shine}</div>`;
    }
    return `<div class="stage">${textPVinner(p)}</div>`;
  }
  function textPVinner(p) {
    const txt = p.text || SAMPLE;
    if (p.pv === "word") return `<div class="tx">${txt.split(" ").map((w, i) => `<span class="ch" style="--i:${i}">${w}</span>`).join(" ")}</div>`;
    if (p.pv === "line") return `<div class="tx ml">${txt.split("|").map((w, i) => `<span class="ln"><span class="ch" style="--i:${i}">${w}</span></span>`).join("")}</div>`;
    const order = [...txt].map((_, i) => i).sort(() => Math.random() - 0.5);
    return `<div class="tx">${[...txt].map((c, i) => `<span class="ch" style="--i:${i};--r:${order[i]}">${c}</span>`).join("")}</div>`;
  }
  const scene = (k) => `<div class="scene ${k}"><i class="sun"></i><i class="m1"></i><i class="m2"></i><i class="gr"></i></div>`;
  function loopMs(cat, p) {
    const tp = K.textPace[S.textPace], n = (p.text || SAMPLE).length;
    if (cat === "text" && p.cine) return cineT(p) * 1000 + 900;
    if (cat === "text") {
      const m = { fadeUp: tp.cd + (n - 1) * tp.st, blurIn: tp.cd + (n - 1) * tp.st, pop: tp.cd * 0.95 + (n - 1) * tp.st, drop: tp.cd + (n - 1) * tp.st,
        spin: tp.cd + (n - 1) * tp.st, mask: tp.cd + (n - 1) * tp.st * 0.8, random: tp.cd * 0.6 + (n - 1) * tp.st * 1.4, type: n * tp.td,
        word: tp.cd + tp.st * 4, line: tp.cd + tp.st * 6, title: tp.title, cineZoom: tp.ld, tracking: tp.ld * 1.3, swift: tp.ld, glitch: tp.gd };
      return (m[p.pv] || 1.5) * 1000 + 900;
    }
    if (cat === "camera") { const c = K.camPace[S.camPace], k = p.dyn && S.camMode === "both" ? 2 : 1; return (p.sec === "spin" ? c.spinDur : p.sec === "blur" ? c.dur * 1.3 : p.sec === "edge" || p.id === "impact" ? c.dur : 2.6) * 1000 * k + 900; }
    if (cat === "trans" && p.sec === "dyn") { const c = K.camPace[S.camPace]; return (p.pv.indexOf("s360") === 0 ? c.spinDur : c.dur * 1.3) * 2000 + 900; }
    if (cat === "trans") return (0.55 * 2 + K.transPace[S.transPace].dur) * 1000 + 300;
    if (cat === "loc") return 3600;
    if (cat === "bg" || cat === "look") return 999999;
    if (cat === "sfx") return 999999;
    return 2600;
  }
  function card(cat, p) {
    const t = T(), main = S.lang === "tr" ? p.tr : p.en, sub = S.lang === "tr" && p.tr !== p.en ? p.en : "";
    let pv = "";
    const dur = Math.max(300, loopMs(cat, p) - 900);
    if (cat === "text") pv = `<div class="pv txt ${p.cine ? "cine cine-" + p.cine : p.pv}">${textPV(p)}${timeline(cat, p)}</div>`;
    if (cat === "camera") pv = `<div class="pv cam ${camPV(p)}">${scene("a")}${timeline(cat, p)}</div>`;
    if (cat === "trans" && p.wipe) pv = `<div class="pv wpe" data-w="${p.id}">${scene("b")}${scene("a")}</div>`;
    else if (cat === "trans" && p.sec === "dyn") pv = `<div class="pv cam ${/^s360/.test(p.pv) ? p.pv + " out both" : /bSlide/.test(p.pv) ? p.pv : p.pv + " both"}">${scene("a")}</div>`;
    else if (cat === "trans") pv = `<div class="pv trn ${p.pv}">${scene("a strip")}${scene("b strip")}</div>`;
    if (cat === "loc") pv = locPV(p);
    if (cat === "sfx") pv = sfxPV(p);
    if (cat === "bg") pv = bgPV(p);
    if (cat === "look") pv = lookPV(p);
    const tags = [];
    if (p.isNew) tags.push(`<em class="tag new">${t.newTag}</em>`);
    if (cat === "text" && p.sec === "char" && isPR) tags.push(`<em class="tag">${t.clipTag}</em>`);
    if (cat === "loc" && p.min) tags.push(`<em class="tag">${t.minPts(p.min)}</em>`);
    if (cat === "loc" && p.area) tags.push(`<em class="tag">${t.areaPts(p.area)}</em>`);
    if (cat === "sfx") tags.push(`<em class="tag">${p.dur.toFixed(1)} s</em>`);
    if (cat === "sfx" && p.lic) tags.push(`<em class="tag lic">${t.licTag}</em>`);
    if (cat === "trans" && p.snd && S.transSfx === "on") tags.push(`<em class="tag snd" title="${t.sndTag}">♪</em>`);
    if (cat === "camera" && p.snd && S.camSfx === "on") tags.push(`<em class="tag snd" title="${t.sndTag}">♪</em>`);
    const v = p.vars ? (S.vars[p.id] || p.def) : "";
    const desc = p.vars ? `<div class="vars">${p.vars.map((x) => `<button data-var="${x}" class="${x === v ? "on" : ""}">${t.vars[x]}</button>`).join("")}</div>` : "", hay = [p.tr, p.en, p.id].join(" ").toLocaleLowerCase("tr");
    return `<div class="card" data-q="${hay}" role="button" tabindex="0"${cat === "text" || cat === "loc" ? ` draggable="true" title="${cat === "loc" ? t.dragLoc : t.dragHint}"` : ""} data-cat="${cat}" data-id="${p.id}"${v ? ` data-var="${v}"` : ""} style="--loop:${loopMs(cat, p)};--dur:${dur}ms;--n:${cardN++}">
      ${pv}<div class="meta"><div class="nm"><b>${main}</b>${sub ? `<small>${sub}</small>` : ""}</div>${tags.join("")}</div>${desc}
      <span class="ok"><svg viewBox="0 0 20 20"><path d="m5 10.5 3 3 7-7"/></svg></span></div>`;
  }
  // Kamera: Giriş / Çıkış / Giriş+Çıkış seçimine göre önizleme
  function camPV(p) {
    if (!p.dyn) return p.pv;
    const m = S.camMode;
    if (/^s360/.test(p.pv)) return `${p.pv} ${m === "out" ? "out" : "in"}${m === "both" ? " both" : ""}`;
    if (/bSlide/.test(p.pv)) return p.pv;
    return `${p.pv}${m === "out" ? " rev" : m === "both" ? " both" : ""}`;
  }
  // Video aracı görünümü: mini zaman çizelgesi, keyframe elmasları ve oynatma imleci
  function timeline(cat, p) {
    let fr = [0, 1];
    if (p.cine) {
      const set = {};
      K.cine[p.cine].tracks.forEach((tr) => tr.i.forEach((q) => { set[q[0].toFixed(2)] = 1; }));
      fr = Object.keys(set).map(Number);
    }
    return `<div class="tl"><div class="tli"><i class="trk"></i>${fr.map((f) => `<i class="kf" style="left:${(f * 100).toFixed(1)}%"></i>`).join("")}<i class="phd"></i></div></div>`;
  }
  // 3D konum önizlemesi: paralaks "dünya" + noktaya yapışık SVG katmanı
  const PTS = { a: [46, 60], b: [82, 50], c: [120, 61], d: [78, 75] };
  // Yol önizlemesi: arazide kıvrılan yol
  const ROAD = "M4,86 C30,80 44,66 70,66 S108,74 126,64 S148,52 160,50", RA = [4, 86], RB = [158, 50.5], RM = [84, 68];
  // Yol boyunca kıvrılarak zemine yatan yazı (önizleme: SVG textPath)
  let rwN = 0;
  function roadWords(st) {
    const id = "rw" + (rwN++), str = esc((S.locLabel || "").trim().slice(0, 26) || T().defRoad);
    return `<defs><path id="${id}" d="${ROAD}"/></defs><text class="rword ${st}" dy="2.2"><textPath href="#${id}" xlink:href="#${id}" startOffset="50%" text-anchor="middle">${str}</textPath></text>`;
  }
  const tw = (str, fs) => Math.max(10, str.length * fs * 0.58);
  function box(x, y, str, fs, o) {
    // x,y: kutu merkezi
    const w = tw(str, fs) + (o.px || 8), h = fs + (o.py || 5), r = o.pill ? h / 2 : (o.r || 2);
    let g = `<rect class="${o.cls || "bxr"}" x="${(x - w / 2).toFixed(1)}" y="${(y - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${r}"/>`;
    if (o.bar === "bottom") g += `<rect class="bar" x="${(x - w / 2).toFixed(1)}" y="${(y + h / 2 - 1.4).toFixed(1)}" width="${w.toFixed(1)}" height="1.4"/>`;
    g += `<text class="${o.tcls || ""}" x="${x.toFixed(1)}" y="${(y + fs * 0.36).toFixed(1)}" text-anchor="middle" style="font-size:${fs}px">${esc(str)}</text>`;
    return { svg: `<g class="bx">${g}</g>`, w, h };
  }
  function locPV(p) {
    const P = PTS, poly = [P.a, P.b, P.c, P.d], path = (arr) => "M" + arr.map((q) => q.join(",")).join("L");
    const L = lbl(), Sb = (S.locSub || "").trim().slice(0, 16), anc = (q, inner, cls) => `<g class="anc ${cls || ""}" style="--x:${q[0]}px;--y:${q[1]}px">${inner}</g>`;
    const halo = `<ellipse class="halo" cx="0" cy="0" rx="9" ry="3"/><ellipse class="halo wave" cx="0" cy="0" rx="9" ry="3"/>`;
    const lbAbove = (top) => L && S.locLabel ? `<text class="lb" x="0" y="${top - 3}" text-anchor="middle">${esc(L)}</text>` : "";
    let ov = "";
    const cen = poly.reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4], [0, 0]);
    switch (p.pv) {
      case "pin": ov = anc(P.b, `${halo}<g class="head"><path class="pinb" d="M0,0C-6,-9 -8,-12 -8,-17A8,8 0 0 1 8,-17C8,-12 6,-9 0,0Z"/><circle class="pind" cx="0" cy="-17" r="3"/></g>${lbAbove(-26)}`); break;
      case "radar": ov = anc(P.b, `<ellipse class="rw r1" rx="8" ry="2.7"/><ellipse class="rw r2" rx="8" ry="2.7"/><ellipse class="rw r3" rx="8" ry="2.7"/>${halo}<g class="head"><circle class="rdot" cx="0" cy="-3" r="3.2"/></g>${lbAbove(-9)}`); break;
      case "flag": ov = anc(P.b, `${halo}<path class="pole" d="M0,0V-28"/><path class="flg" d="M0.5,-28L17,-24.5L0.5,-18.5Z"/>${lbAbove(-31)}`); break;
      case "round": ov = anc(P.b, `${halo}<path class="pole" d="M0,-1V-15"/><g class="head"><circle class="rhead" cx="0" cy="-23" r="8.5"/><circle class="pind" cx="0" cy="-23" r="3.4"/></g>${lbAbove(-33)}`); break;
      case "callout": {
        const dir = S.vars.callout || p.def, m = box(0, 0, L, 7, { px: 9, py: 5, cls: "bxr st" });
        const sb = Sb ? box(0, 0, Sb, 5.5, { px: 7, py: 4, cls: "bxr acc", tcls: "dk" }) : null;
        let ln, mx, my, sx, sy;
        if (dir === "center") {
          const bottom = -28; ln = `M0,-2V${bottom}`;
          if (sb) { sy = bottom - sb.h / 2; my = sy - sb.h / 2 - 2.5 - m.h / 2; } else { my = bottom - m.h / 2; }
          mx = 0; sx = 0;
        } else {
          const s = dir === "left" ? -1 : 1, ex = 26 * s; ln = `M${2 * s},-2L${16 * s},-20H${ex}`;
          mx = ex + s * m.w / 2; my = -20; sx = ex + s * (sb ? sb.w / 2 : 0); sy = my + m.h / 2 + 2.5 + (sb ? sb.h / 2 : 0);
        }
        const mb = box(mx, my, L, 7, { px: 9, py: 5, cls: "bxr st" }), sbb = sb ? box(sx, sy, Sb, 5.5, { px: 7, py: 4, cls: "bxr acc", tcls: "dk" }) : null;
        const q = dir === "center" ? P.b : (dir === "left" ? P.c : P.a);
        ov = anc(q, `<circle class="ring" r="4.5"/><circle class="dot" r="2.4"/><path class="ld" pathLength="100" d="${ln}"/>${mb.svg}${sbb ? `<g class="sub">${sbb.svg}</g>` : ""}`);
        break;
      }
      case "label3d": ov = anc(P.b, `<circle class="dot" r="2"/><path class="ld" pathLength="100" d="M0,-1V-16"/>${Sb ? `<text class="sb" x="0" y="-19" text-anchor="middle">${esc(Sb)}</text>` : ""}<text class="big" x="0" y="${Sb ? -26 : -20}" text-anchor="middle">${esc(L)}</text>`); break;
      case "box3d": case "pill3d": {
        const pill = p.pv === "pill3d";
        const sb = Sb ? box(0, -18 - 3.5, Sb, 5.5, { px: 7, py: 3, cls: "bxr acc", tcls: "dk", pill }) : null;
        const top = sb ? -18 - sb.h - 2 : -18, mb = box(0, top - 6.5, L, 8, { px: pill ? 12 : 9, py: 5, cls: pill ? "bxr st" : "bxr", bar: pill ? "" : "bottom", pill });
        ov = anc(P.b, `<circle class="dot" r="2"/><path class="ld" pathLength="100" d="M0,-1V-17"/>${mb.svg}${sb ? `<g class="sub">${sb.svg}</g>` : ""}`); break;
      }
      case "title3d": {
        const w = Math.max(tw(L, 7.5), tw(Sb || L, 5)) + 14, h = Sb ? 22 : 15, y0 = -18 - h;
        ov = anc(P.b, `<circle class="dot" r="2"/><path class="ld" pathLength="100" d="M0,-1V-17"/><g class="bx"><rect class="bxr" x="${-w / 2}" y="${y0}" width="${w}" height="${h}" rx="1.5"/><rect class="bar" x="${-w / 2}" y="${y0}" width="2" height="${h}"/>
          <text x="${-w / 2 + 6}" y="${y0 + 9.5}" style="font-size:7.5px">${esc(L)}</text>${Sb ? `<text class="ac" x="${-w / 2 + 6}" y="${y0 + 17.5}" style="font-size:5px">${esc(Sb)}</text>` : ""}</g>`); break;
      }
      case "plot": ov = `<path class="ar" d="${path(poly)}Z"/><path class="ln dash" pathLength="100" d="${path(poly)}Z"/>${poly.map((q) => `<circle class="vx" cx="${q[0]}" cy="${q[1]}" r="1.8"/>`).join("")}`; break;
      case "dashed": ov = `<path class="ar" d="${path(poly)}Z"/><path class="ln march" d="${path(poly)}Z"/>${poly.map((q) => `<circle class="vx" cx="${q[0]}" cy="${q[1]}" r="1.8"/>`).join("")}`; break;
      case "fill": ov = `<path class="ar grow" style="transform-origin:${cen[0]}px ${cen[1]}px" d="${path(poly)}Z"/><path class="ln dash" pathLength="100" d="${path(poly)}Z"/>${poly.map((q) => `<circle class="vx" cx="${q[0]}" cy="${q[1]}" r="1.8"/>`).join("")}`; break;
      case "circle": {
        const r = Math.max(...poly.map((q) => Math.hypot(q[0] - cen[0], (q[1] - cen[1]) * 2.4))) * 1.05;
        ov = `<ellipse class="ar grow" style="transform-origin:${cen[0]}px ${cen[1]}px" cx="${cen[0]}" cy="${cen[1]}" rx="${r}" ry="${r / 2.4}"/><ellipse class="ln dash" pathLength="100" cx="${cen[0]}" cy="${cen[1]}" rx="${r}" ry="${r / 2.4}"/>${poly.map((q) => `<circle class="vx sm" cx="${q[0]}" cy="${q[1]}" r="1.3"/>`).join("")}`; break;
      }
      case "rglow": case "rnav": case "rhwy": case "rtraf": case "saber": case "flow": {
        const d = ROAD, nm = (S.vars[p.id] || p.def) === "named";
        const lane = (cls) => `<path class="rd ${cls}" pathLength="100" d="${d}"/>`;
        if (p.pv === "rglow") ov = lane("band") + lane("core") + lane("ctr");
        else if (p.pv === "rnav") ov = lane("shd") + lane("out") + lane("in") + lane("car") + `<circle class="vx st" cx="${RA[0]}" cy="${RA[1]}" r="2.2"/><circle class="vx end" cx="${RB[0]}" cy="${RB[1]}" r="3"/>`;
        else if (p.pv === "rhwy") ov = lane("edge") + lane("asph") + lane("lane");
        else if (p.pv === "rtraf") ov = lane("tb") + lane("tc") + lane("cars");
        else if (p.pv === "saber") ov = lane("saber glow") + lane("saber core");
        else ov = lane("faint") + lane("flw");
        if (nm) ov += roadWords("fill");
        break;
      }
      case "roadtext": ov = `<path class="rd faint" d="${ROAD}"/>` + roadWords(S.vars[p.id] || p.def); break;
      case "groundtext": {
        const str = esc((S.locLabel || "").trim().slice(0, 18) || T().defLabel), st = S.vars[p.id] || p.def;
        ov = poly.map((q) => `<circle class="vx sm" cx="${q[0]}" cy="${q[1]}" r="1.3"/>`).join("") +
          `<g class="gtx ${st}" transform="translate(${cen[0]},${cen[1] + 2}) scale(1,0.42) skewX(-28)"><text text-anchor="middle" y="5">${str}</text></g>`;
        break;
      }
      case "standtext": {
        const str = esc((S.locLabel || "").trim().slice(0, 14) || T().defLabel), st = S.vars[p.id] || p.def;
        ov = anc(P.b, `${halo}<g class="stx ${st}" transform="skewY(-6)"><text text-anchor="middle" y="-6">${str}</text></g>`);
        break;
      }
    }
    return `<div class="pv loc ${p.pv}"><div class="world"><i class="sky"></i><i class="hz"></i><i class="fld"></i><i class="bld b1"></i><i class="bld b2"></i><i class="bld b3"></i>
      <svg class="ov" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice">${ov}</svg></div><i class="trk"></i></div>`;
  }
  // Arka plan önizlemeleri (renkler --b1 / --b2 / --b3)
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
  function bgInner(k) {
    switch (k) {
      case "mood": return many(5, (i) => `<i class="bl" style="--i:${i}"></i>`);
      case "aurora": return many(4, (i) => `<i class="ab" style="--i:${i}"></i>`);
      case "pastel": return `<i class="pg"></i>${many(3, (i) => `<i class="bl soft" style="--i:${i}"></i>`)}`;
      case "bokeh": return `<i class="glowc"></i>` + many(14, (i) => `<i class="bk" style="--i:${i};--x:${(i * 37) % 100}%;--s:${6 + (i * 13) % 16}px;--d:${3 + (i % 5)}s"></i>`);
      case "rays": return `<svg viewBox="-80 -45 160 90" preserveAspectRatio="xMidYMid slice"><g class="ry">${many(12, (i) => `<path d="M0,0L130,-17L130,17Z" transform="rotate(${i * 30})"/>`)}</g><circle class="ctr" r="14"/></svg>`;
      case "dots": return `<i class="dt"></i>`;
      case "stripes": return `<i class="st"></i>`;
      case "hand": return `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice"><g class="hd">${[[30, 25, 16], [118, 22, 13], [60, 66, 14], [138, 68, 11]].map((c) => `<circle class="blob" cx="${c[0]}" cy="${c[1]}" r="${c[2] + 5}"/><ellipse class="scr" cx="${c[0] + 6}" cy="${c[1] - 2}" rx="${c[2]}" ry="${c[2] * 0.8}"/>`).join("")}<path class="wave" d="M-5,48 L18,38 L40,52 L62,36 L84,50 L106,36 L128,50 L150,38 L170,48"/></g></svg>`;
      case "glitch": return `<i class="scan"></i>` + many(9, (i) => `<i class="gb" style="--i:${i}"></i>`);
      case "vhs": return many(3, (i) => `<i class="bl" style="--i:${i}"></i>`) + `<i class="scan"></i><i class="roll"></i><b class="play">PLAY ▶<br><small>00:00:12:07</small></b>`;
      case "retrogrid": return `<i class="sun"></i><i class="haze"></i><i class="floor"></i>`;
    }
    return "";
  }
  function bgPV(p) { return `<div class="pv bgp ${p.pv}"><div class="bgv">${bgInner(p.pv)}</div></div>`; }
  function lookPV(p) {
    const ov = { vhs: `<i class="scan"></i><i class="roll"></i><b class="play">PLAY ▶</b>`, film: `<i class="vig"></i><i class="grain"></i>`, glitch: "",
      pixel: `<i class="pgrid"></i>`, hand: `<i class="paper"></i>`, dream: `<i class="rays"></i><i class="leak l1"></i>` }[p.pv] || "";
    const ghosts = p.pv === "glitch" ? `<div class="ghost g1">${scene("a")}</div><div class="ghost g2">${scene("a")}</div>` : "";
    return `<div class="pv lk ${p.pv}"><div class="lkv">${scene("a")}${ghosts}</div>${ov}</div>`;
  }
  // Ses önizlemesi: dalga formu + süre çizgisi
  function sfxPV(p) {
    const n = p.pk.length, bw = 100 / n;
    const bars = p.pk.map((v, i) => { const h = Math.max(1.5, v * 34); return `<rect x="${(i * bw + bw * 0.18).toFixed(2)}" y="${(20 - h / 2).toFixed(2)}" width="${(bw * 0.64).toFixed(2)}" height="${h.toFixed(2)}" rx="0.6"/>`; }).join("");
    return `<div class="pv snd" style="--sd:${p.dur}s"><svg viewBox="0 0 100 40" preserveAspectRatio="none">${bars}</svg><i class="sph"></i><span class="spk"><svg viewBox="0 0 20 20"><path d="M3.5 8v4h3l4 3.5v-11L6.5 8z"/><path class="w" d="M13.5 7.2a4 4 0 0 1 0 5.6M15.8 5a7 7 0 0 1 0 10"/></svg></span></div>`;
  }
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const lbl = () => (S.locLabel || T().defLabel).slice(0, 18);
  function section(title, html) { return (title ? `<h3 class="sec"><span>${title}</span></h3>` : "") + `<div class="grid">${html}</div>`; }
  let cardN = 0;
  function renderLists() {
    const t = T(); cardN = 0;
    const by = (list, sec) => list.filter((p) => p.sec === sec);
    $("[data-list=text]").innerHTML = (cardN = 0, "") + section(t.secs.cine, by(K.text, "cine").map((p) => card("text", p)).join("")) +
      section(t.secs.block, by(K.text, "block").map((p) => card("text", p)).join("")) +
      section(t.secs.char, by(K.text, "char").map((p) => card("text", p)).join(""));
    cardN = 0; $("[data-list=camera]").innerHTML = ["move"].map((s) => section(t.secs[s], by(K.camera, s).map((p) => card("camera", p)).join(""))).join("");
    cardN = 0; $("[data-list=trans]").innerHTML = section(t.secs.dyn, by(K.trans, "dyn").map((p) => card("trans", p)).join("")) + section(t.secs.wipe, by(K.trans, "wipe").map((p) => card("trans", p)).join("")) +
      section(t.secs.tmove, by(K.trans, "move").map((p) => card("trans", p)).join(""));
    cardN = 0; $("[data-list=loc]").innerHTML = ["point", "text3d", "road", "line"].map((s) => section(t.secs[s], by(K.loc, s).map((p) => card("loc", p)).join(""))).join("");
    cardN = 0; $("[data-list=bg]").innerHTML = ["soft", "toon", "digi"].map((s) => section(t.secs["b_" + s], by(K.bg, s).map((p) => card("bg", p)).join(""))).join("");
    cardN = 0; $("[data-list=look]").innerHTML = ["retro", "art"].map((s) => section(t.secs["l_" + s], by(K.look, s).map((p) => card("look", p)).join(""))).join("");
    $$("[data-pals]").forEach((el) => { el.innerHTML = K.palettes.map((q) => `<button data-pal="${q.id}" title="${S.lang === "tr" ? q.tr : q.en}">${q.c.map((c) => `<i style="background:${c}"></i>`).join("")}</button>`).join(""); });
    applyVars();
    cardN = 0; $("[data-list=sfx]").innerHTML = ["camera", "type", "cartoon", "flow", "trans"].map((s) => section(t.secs["s_" + s], by(SFX, s).map((p) => card("sfx", p)).join(""))).join("");
    const counts = { text: K.text.length, camera: K.camera.length, trans: K.trans.length, loc: K.loc.length, bg: K.bg.length, look: K.look.length, sfx: SFX.length };
    $$(".nv").forEach((n) => { $(".cnt", n).textContent = counts[n.dataset.tab]; });
    filter();
    $$(".card").forEach((c) => {
      c.addEventListener("mouseenter", (e) => { play(c, true); splash(c, e, false); });
      c.addEventListener("mouseleave", () => play(c, false));
      $$(".vars button", c).forEach((b) => {
        b.addEventListener("click", (e) => { e.stopPropagation(); S.vars[c.dataset.id] = b.dataset.var; save(); c.dataset.var = b.dataset.var; $$(".vars button", c).forEach((x) => x.classList.toggle("on", x === b)); refreshLoc(c); });
        b.addEventListener("mouseenter", () => { const keep = S.vars[c.dataset.id]; S.vars[c.dataset.id] = b.dataset.var; refreshLoc(c); S.vars[c.dataset.id] = keep; });
        b.addEventListener("mouseleave", () => refreshLoc(c));
      });
      c.addEventListener("mousemove", (e) => { const r = c.getBoundingClientRect(); c.style.setProperty("--mx", (e.clientX - r.left) + "px"); c.style.setProperty("--my", (e.clientY - r.top) + "px"); });
      c.addEventListener("click", (e) => { splash(c, e, true); apply(c); });
      if (c.dataset.cat === "text" || c.dataset.cat === "loc") {
        c.addEventListener("dragstart", (e) => { try { e.dataTransfer.setData("text/plain", c.dataset.cat === "loc" ? (S.locLabel || "Moraj") : (S.tpl || T().tplPh)); e.dataTransfer.effectAllowed = "copy"; } catch (x) { } c.classList.add("dragging"); });
        c.addEventListener("dragend", (e) => {
          c.classList.remove("dragging");
          // Panelin dışına bırakıldıysa: şablon olarak yeni yazı katmanı
          const out = e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight || (e.dataTransfer && e.dataTransfer.dropEffect === "none");
          if (out) apply(c, c.dataset.cat === "text" ? { create: true } : {});
        });
      }
      c.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const r = c.getBoundingClientRect(); splash(c, { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }, true); apply(c); } });
    });
  }

  const timers = new WeakMap();
  // Ses: üstüne gelince çal
  let audio = null, audioCard = null, hoverT = 0;
  const stopAudio = () => { clearTimeout(hoverT); if (audio) { try { audio.pause(); } catch (e) { } } if (audioCard) audioCard.classList.remove("sounding"); audio = null; audioCard = null; };
  function playSfx(c) {
    stopAudio();
    const p = SFX.find((x) => x.id === c.dataset.id); if (!p) return;
    audio = new Audio("sfx/" + p.file); audio.volume = 0.85; audioCard = c;
    const pv = $(".pv", c); pv.classList.remove("play"); void pv.offsetWidth; pv.classList.add("play");
    c.classList.add("sounding");
    audio.addEventListener("ended", () => { if (audioCard === c) { c.classList.remove("sounding"); pv.classList.remove("play"); } });
    try { const pr = audio.play(); if (pr && pr.catch) pr.catch(() => { }); } catch (e) { }
  }
  function refreshLoc(c) {
    const p = K.loc.find((x) => x.id === c.dataset.id); if (!p) return;
    const old = $(".pv", c), was = old.classList.contains("play"), tmp = document.createElement("div");
    tmp.innerHTML = locPV(p); const nw = tmp.firstElementChild; if (was) nw.classList.add("play"); old.parentNode.replaceChild(nw, old);
  }
  function play(c, on) {
    if (c.dataset.cat === "sfx") { if (on) { clearTimeout(hoverT); hoverT = setTimeout(() => playSfx(c), 140); } else if (audioCard === c || !audioCard) { stopAudio(); $(".pv", c).classList.remove("play"); } return; }
    const pv = $(".pv", c);
    clearInterval(timers.get(c));
    pv.classList.remove("play");
    if (!on) return;
    const go = () => { pv.classList.remove("play"); void pv.offsetWidth; pv.classList.add("play"); };
    go();
    timers.set(c, setInterval(go, +c.style.getPropertyValue("--loop") || 2500));
  }

  // ---------------- Uygula ----------------
  function payload(cat, id) {
    if (cat === "text") {
      const p = K.text.find((x) => x.id === id), P = { cat, id, mode: S.mode, pace: K.textPace[S.textPace], tpl: (S.tpl || "").trim() || T().tplPh, boxed: S.txtBoxed === "on", boxColor: S.txtBox, boxAcc: S.txtAcc };
      if (p && p.cine) { const c = K.cine[p.cine]; P.spec = { T: +c.T(P.pace).toFixed(3), tracks: c.tracks, echo: !!c.echo, mblur: !!c.mblur }; }
      return P;
    }
    if (cat === "camera") {
      const p = K.camera.find((x) => x.id === id) || {}, P = Object.assign({ cat, id, mode: S.camMode }, K.camPace[S.camPace]);
      const f = p.snd && S.camSfx === "on" ? SFX.find((x) => x.id === p.snd) : null;
      if (f) P.sfx = { file: extPath() + "/sfx/" + f.file, pk: f.pt || 0, dur: f.dur, name: S.lang === "tr" ? f.tr : f.en };
      return P;
    }
    if (cat === "trans") {
      const p = K.trans.find((x) => x.id === id) || {}, P = Object.assign({ cat, id, power: { soft: 1, medium: 2, strong: 3 }[S.transPace] || 2 }, K.transPace[S.transPace]);
      const f = p.snd && S.transSfx === "on" ? SFX.find((x) => x.id === p.snd) : null;
      if (f) P.sfx = { file: extPath() + "/sfx/" + f.file, pk: f.pt || 0, dur: f.dur, name: S.lang === "tr" ? f.tr : f.en };
      return P;
    }
    if (cat === "track") return { cat, id: "track_camera" };
    if (cat === "bg") return { cat, id, c1: S.bgA, c2: S.bgB, c3: S.bgC };
    if (cat === "look") return { cat, id, power: K.lookPace[S.lookPace] || 2 };
    if (cat === "sfx") {
      const f = SFX.find((x) => x.id === id) || {};
      return { cat, id, file: extPath() + "/sfx/" + f.file, dur: f.dur, name: S.lang === "tr" ? f.tr : f.en };
    }
    const p = K.loc.find((x) => x.id === id) || {};
    let label = S.locLabel.trim();
    if (!label && p.sec !== "line" && p.sec !== "road" && !/^pin/.test(id)) label = T().defLabel;
    return { cat: "loc", id, label, sub: S.locSub.trim(), color: S.locAcc, box: S.locBox, ink: S.locInk, dir: p.vars ? (S.vars[id] || p.def) : "", size: K.locSize[S.locSize] || 1 };
  }
  function status(msg, kind) { $("#statusText").textContent = msg; $("#status").className = "status " + (kind || ""); }
  async function apply(c, extra) {
    const t = T(), cat = c.dataset.cat, id = c.dataset.id;
    if (c.classList.contains("busy")) return;
    c.classList.add("busy"); status(t.working, "busy");
    await ensureHost();
    const res = String(await evalScript(`Moraj.run(${JSON.stringify(Object.assign(payload(cat, id), extra || {}))})`) || "");
    c.classList.remove("busy");
    const parts = res.split("|");
    if (parts[0] === "OK") {
      const w = (parts[2] || "").split(",").filter(Boolean).map((x) => t.warns[x] || x);
      status([t.done(+parts[1])].concat(w).join("  ·  "), w.length ? "warn" : "ok");
      c.classList.add("done"); setTimeout(() => c.classList.remove("done"), 1100);
    } else if (parts[1] === "NOHOST") {
      status(t.noHost, "warn");
    } else {
      let m = t.errors[parts[1]] || parts[1] || res;
      if (typeof m === "function") m = m(parts[2]);
      status(parts[1] === "EX" || parts[1] === "FX_PARAM" ? `${m} ${parts.slice(2).join("|")}` : m, "err");
    }
  }

  // ---------------- Sıvı sıçrama ----------------
  const drop = (el) => { if (el.parentNode) el.parentNode.removeChild(el); };
  function splash(c, e, strong) {
    const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const add = (cls, css) => { const d = document.createElement("i"); d.className = "splash-fx " + cls; d.style.left = x + "px"; d.style.top = y + "px"; if (css) for (const k in css) d.style.setProperty(k, css[k]); c.appendChild(d); setTimeout(() => drop(d), 950); };
    add("", null); add("ring", null);
    const n = strong ? 9 : 5;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = (strong ? 34 : 22) + Math.random() * 26;
      add("drop", { "--dx": (Math.cos(a) * d).toFixed(1) + "px", "--dy": (Math.sin(a) * d).toFixed(1) + "px", "animation-delay": Math.round(Math.random() * 60) + "ms" });
    }
  }

  // ---------------- Logo ----------------
  function logoSVG() {
    const L = window.MORAJ_LOGO; if (!L) return '<span class="wm">moraj.</span>';
    const e = L.dotEllipse;
    const g = ["m", "o", "r", "a", "j"].map((k, i) => `<g class="lp l-${k}" style="--i:${i}"><path d="${L.parts[k]}"/></g>`).join("");
    return `<svg class="logo" viewBox="${L.viewBox}" role="img" aria-label="moraj.">${g}<g class="lp l-dot" style="--i:5"><path d="${L.parts.dot}"/><ellipse cx="${e[0]}" cy="${e[1]}" rx="${e[2]}" ry="${e[3]}"/></g></svg>`;
  }
  function iconSVG() {
    const I = window.MORAJ_ICON; if (!I) return "";
    return `<svg class="micon" viewBox="${I.viewBox}" aria-hidden="true"><path class="mj" d="${I.j}"/><path class="md" d="${I.dot}"/></svg>`;
  }
  function renderLogo() { const h = logoSVG(), ic = iconSVG(); $$(".logo-slot").forEach((el) => { el.innerHTML = h; }); $$(".icon-slot").forEach((el) => { el.innerHTML = ic; }); }

  // ---------------- Tema ----------------
  function applyTheme() { document.documentElement.dataset.theme = S.theme; }
  $("#themeBtn").addEventListener("click", () => { S.theme = S.theme === "dark" ? "light" : "dark"; save(); applyTheme(); applySettings(); renderChrome(); });

  // ---------------- Sekme mürekkebi (akışkan gösterge) ----------------
  function moveInk(squish) {
    const on = $(".nv.on"), ink = $("#navInk"); if (!on) return;
    ink.style.top = on.offsetTop + "px"; ink.style.height = on.offsetHeight + "px";
    ink.style.left = on.offsetLeft + "px"; ink.style.width = on.offsetWidth + "px";
    if (squish) { ink.classList.remove("squish"); void ink.offsetWidth; ink.classList.add("squish"); }
  }
  window.addEventListener("resize", () => moveInk(false));

  // ---------------- Ayarlar: arayüz boyutu, vurgu rengi, panel renk skalası ----------------
  const SCALES = { s: 0.85, m: 1, l: 1.15, xl: 1.3 };
  const ACCS = ["#35D6C8", "#B9A9E8", "#FF5D7A", "#FFC83D", "#3DA5FF", "#7CE36B", "#FF3DF0", "#FF8A3D"];
  const SKINS = [
    { id: "moraj", tr: "Moraj", en: "Moraj", c: ["#3b40a8", "#7b67d6", "#1fa79c"] },
    { id: "night", tr: "Gece", en: "Night", c: ["#1e3a8a", "#3b82f6", "#0e7490"] },
    { id: "sunset", tr: "Gün Batımı", en: "Sunset", c: ["#9d174d", "#f97316", "#7c3aed"] },
    { id: "forest", tr: "Orman", en: "Forest", c: ["#14532d", "#16a34a", "#0f766e"] },
    { id: "neon", tr: "Neon", en: "Neon", c: ["#a21caf", "#06b6d4", "#5b21b6"] },
    { id: "mono", tr: "Gri", en: "Mono", c: ["#3a3a4a", "#5a5a6a", "#2a2a36"] }
  ];
  const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
  function applySettings() {
    const r = document.documentElement.style;
    document.body.style.zoom = SCALES[S.uiScale] || 1;
    if (S.acc && /^#[0-9a-fA-F]{6}$/.test(S.acc)) {
      const c = hexRgb(S.acc), lum = (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
      r.setProperty("--mint", S.acc); r.setProperty("--acc", S.acc); r.setProperty("--accrgb", c.join(", "));
      r.setProperty("--mintink", lum > 0.55 ? "#0E1030" : "#FFFFFF"); r.setProperty("--acc-ink", lum > 0.55 ? "#0E1030" : "#FFFFFF");
    } else { ["--mint", "--acc", "--accrgb", "--mintink", "--acc-ink"].forEach((k) => r.removeProperty(k)); }
    const sk = SKINS.find((x) => x.id === S.skin);
    if (sk && sk.id !== "moraj" && S.theme === "dark") { sk.c.forEach((c, i) => r.setProperty("--b" + (i + 1), c)); }
    else { ["--b1", "--b2", "--b3"].forEach((k) => r.removeProperty(k)); }
    requestAnimationFrame(() => moveInk(false));
  }
  function renderSet() {
    const u = T().ui, tr = S.lang === "tr";
    $("#setTitle").textContent = u.setTitle; $("#setSub").textContent = u.setSub;
    $("#setL1").textContent = u.setScale; $("#setL2").textContent = u.theme; $("#setL3").textContent = u.setAcc; $("#setL4").textContent = u.setSkin;
    $("#setReset").textContent = u.setReset; $("#setClose").textContent = u.setClose;
    $("#setScale").innerHTML = Object.keys(SCALES).map((k) => `<button data-sc="${k}" class="${S.uiScale === k ? "on" : ""}">${u.scales[k]}</button>`).join("");
    $("#setTheme").innerHTML = ["dark", "light"].map((k) => `<button data-th="${k}" class="${S.theme === k ? "on" : ""}">${u[k]}</button>`).join("");
    const custom = S.acc && ACCS.indexOf(S.acc.toUpperCase()) < 0;
    $("#setAcc").innerHTML = `<button data-ac="" class="${!S.acc ? "on" : ""}" title="${u.setDefault}" style="background:linear-gradient(135deg,#35D6C8 50%,#292D70 50%)"></button>` +
      ACCS.map((c) => `<button data-ac="${c}" class="${(S.acc || "").toUpperCase() === c ? "on" : ""}" style="background:${c}" title="${c}"></button>`).join("") +
      `<label class="sys ${custom ? "on" : ""}" title="${T().custom}"><input type="color" id="accIn" value="${S.acc || "#35D6C8"}"></label>`;
    $("#setSkin").innerHTML = SKINS.map((q) => `<button data-skin="${q.id}" class="${S.skin === q.id ? "on" : ""}" title="${tr ? q.tr : q.en}">${q.c.map((c) => `<i style="background:${c}"></i>`).join("")}</button>`).join("");
  }
  const openSet = () => { renderSet(); $("#set").hidden = false; };
  const closeSet = () => { $("#set").hidden = true; };
  $("#setBtn").addEventListener("click", openSet);
  $("#setClose").addEventListener("click", closeSet);
  $("#set").addEventListener("click", (e) => {
    if (e.target.id === "set") return closeSet();
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.sc) S.uiScale = b.dataset.sc;
    else if (b.dataset.th) { S.theme = b.dataset.th; applyTheme(); renderChrome(); }
    else if (b.dataset.ac !== undefined) S.acc = b.dataset.ac;
    else if (b.dataset.skin) S.skin = b.dataset.skin;
    else if (b.id === "setReset") { S.uiScale = "m"; S.acc = ""; S.skin = "moraj"; }
    else return;
    save(); applySettings(); renderSet();
  });
  $("#set").addEventListener("input", (e) => { if (e.target.id === "accIn") { S.acc = e.target.value.toUpperCase(); save(); applySettings(); $$("#setAcc button").forEach((x) => x.classList.remove("on")); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSet(); });

  // ---------------- Geri bildirim ----------------
  let fbKind = "idea";
  function renderFb() {
    const u = T().ui;
    $("#fbTitle").textContent = u.fbTitle; $("#fbSub").textContent = u.fbSub;
    $("#fbText").placeholder = u.fbPlaceholder; $("#fbSend").textContent = u.fbSend; $("#fbCancel").textContent = u.fbCancel;
    $("#fbKinds").innerHTML = Object.keys(u.fbKinds).map((k) => `<button data-k="${k}" class="${k === fbKind ? "on" : ""}">${u.fbKinds[k]}</button>`).join("");
  }
  const openFb = () => { renderFb(); $("#fbMsg").textContent = ""; $("#fb").hidden = false; setTimeout(() => $("#fbText").focus(), 50); };
  const closeFb = () => { $("#fb").hidden = true; };
  $("#fbBtn").addEventListener("click", openFb);
  $("#fbCancel").addEventListener("click", closeFb);
  $("#fb").addEventListener("click", (e) => { if (e.target.id === "fb") closeFb(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeFb(); });
  $("#fbKinds").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; fbKind = b.dataset.k; renderFb(); });
  $("#fbSend").addEventListener("click", () => {
    const u = T().ui, txt = $("#fbText").value.trim();
    if (!txt) { $("#fbMsg").textContent = u.fbEmpty; return; }
    const subject = `Moraj ${CFG.version || ""} · ${u.fbKinds[fbKind]}`;
    const body = `${txt}\n\n---\nMoraj ${CFG.version || ""} · ${host || "Preview"} · ${navigator.platform}`;
    if (CFG.feedbackEmail) {
      const url = `mailto:${CFG.feedbackEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      try { if (window.cep && window.cep.util && window.cep.util.openURLInDefaultBrowser) window.cep.util.openURLInDefaultBrowser(url); else window.open(url); } catch (e) { window.open(url); }
      $("#fbMsg").textContent = u.fbSent;
    } else {
      const ta = document.createElement("textarea"); ta.value = subject + "\n\n" + body; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (e) { }
      drop(ta); $("#fbMsg").textContent = u.fbCopied;
    }
    $("#fbText").value = ""; setTimeout(closeFb, 1600);
  });

  // ---------------- Dil / sekme ----------------
  function renderChrome() {
    const u = T().ui;
    $("#langBtn").className = "pill lang " + S.lang;
    $("#fbBtn").title = u.feedback; $("#setBtn").title = u.setTitle; $("#langBtn").title = u.lang;
    $("#themeBtn").title = `${u.theme}: ${S.theme === "dark" ? u.dark : u.light}`;
  }
  function render(stagger) {
    const t = T();
    document.documentElement.lang = S.lang;
    renderChrome();
    $$(".nv").forEach((b) => { $("span", b).textContent = t.tabs[b.dataset.tab]; b.title = t.tabs[b.dataset.tab]; b.classList.toggle("on", b.dataset.tab === S.tab); b.setAttribute("aria-selected", b.dataset.tab === S.tab); });
    $("#paneTitle").textContent = t.tabs[S.tab]; $("#paneSub").textContent = t.tabSub[S.tab];
    $("#q").placeholder = t.search; $("#empty").textContent = t.noResult;
    $("#locLabel").placeholder = t.lblTextPh; $("#locSub").placeholder = t.lblSubPh;
    $("#locLabel").value = S.locLabel; $("#locSub").value = S.locSub;
    $("#tplText").placeholder = t.tplPh; $("#tplText").value = S.tpl || "";
    $$(".cpick").forEach((b) => { $("span", b).textContent = t[b.dataset.lbl]; b.title = t.custom; });
    $("#steps").innerHTML = t.steps.map((s, i) => `<li><em>${i + 1}</em><div><b>${s[0]}</b><p>${s[1]}</p>${i === 0 ? `<button class="btn primary track" id="trackBtn" data-cat="track" data-id="track_camera"><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.5"/><circle cx="10" cy="10" r="1.6"/><path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3"/></svg>${t.trackBtn}</button>` : ""}</div></li>`).join("");
    $$(".pane").forEach((p) => { p.classList.toggle("on", p.dataset.pane === S.tab); p.classList.toggle("stagger", !!stagger); });
    $$("[data-t]").forEach((el) => { el.textContent = t[el.dataset.t]; });
    $$("[data-hint]").forEach((el) => { const k = el.dataset.hint; el.innerHTML = (k === "text" && isPR ? t.hint.textPR : t.hint[k]); });
    const n = $("#prLoc"); n.hidden = !isPR; n.textContent = t.prLoc;
    $$(".prOnly").forEach((x) => { x.hidden = !isPR; });
    renderOpts(); renderLists();
    if (!$("#fb").hidden) renderFb();
    status(host ? t.ready : t.noHost, host ? "" : "warn");
    requestAnimationFrame(() => moveInk(false));
  }
  document.addEventListener("keydown", (e) => { const el = e.target; if ((e.key === "Enter" || e.key === " ") && el && el.matches && el.matches(".nv, #langBtn")) { e.preventDefault(); el.click(); } });
  $("#langBtn").addEventListener("click", () => { S.lang = S.lang === "tr" ? "en" : "tr"; save(); render(false); });
  $$(".nv").forEach((b) => b.addEventListener("click", () => {
    if (S.tab === b.dataset.tab) return;
    S.tab = b.dataset.tab; save(); render(true); moveInk(true); $("#main").scrollTop = 0;
  }));
  // Takip butonu
  document.addEventListener("click", (e) => { const b = e.target.closest("#trackBtn"); if (b) apply(b); });
  // Etiket alanları (önizlemeler canlı güncellenir)
  $("#tplText").addEventListener("input", (e) => { S.tpl = e.target.value; save(); });
  ["locLabel", "locSub"].forEach((k) => $("#" + k).addEventListener("input", (e) => {
    S[k] = e.target.value; save();
    clearTimeout(lblT); lblT = setTimeout(() => $$('.card[data-cat="loc"]').forEach(refreshLoc), 120);
  }));
  let lblT = 0;
  // Renk seçici (vurgu / kutu / yazı): hazır palet + hex + sistem seçicisi
  const PAL = ["#35D6C8", "#B9A9E8", "#F4F2FF", "#FFFFFF", "#0E1030", "#292D70", "#4B51C4", "#FF5D7A", "#FF8A3D", "#FFC83D", "#7CE36B", "#3DA5FF", "#111111", "#E6E0D2"];
  let popK = null;
  function openPop(btn) {
    const pop = $("#cpop"); popK = btn.dataset.k;
    pop.innerHTML = `<div class="pal">${PAL.map((c) => `<button data-c="${c}" style="background:${c}" class="${S[popK].toUpperCase() === c ? "on" : ""}" title="${c}"></button>`).join("")}</div>
      <div class="hexrow"><span>${T().hex}</span><input id="hexIn" maxlength="7" spellcheck="false" value="${S[popK]}"><label class="sys" title="${T().custom}"><input type="color" id="sysIn" value="${S[popK]}"><i></i></label></div>`;
    const r = btn.getBoundingClientRect();
    pop.style.left = Math.min(window.innerWidth - 196, r.left) + "px"; pop.style.top = (r.bottom + 6) + "px"; pop.hidden = false;
  }
  const setCol = (c) => { if (!/^#[0-9a-fA-F]{6}$/.test(c)) return; S[popK] = c.toUpperCase(); save(); applyVars(); $$('.card[data-cat="loc"]').forEach(refreshLoc); $$("#cpop .pal button").forEach((b) => b.classList.toggle("on", b.dataset.c === S[popK])); };
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".cpick"); if (b) { e.stopPropagation(); if (!$("#cpop").hidden && popK === b.dataset.k) $("#cpop").hidden = true; else openPop(b); return; }
    const sw = e.target.closest("#cpop .pal button"); if (sw) { setCol(sw.dataset.c); $("#hexIn").value = S[popK]; return; }
    if (!e.target.closest("#cpop")) $("#cpop").hidden = true;
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pals] button"); if (!b) return;
    const c = K.palettes.find((x) => x.id === b.dataset.pal).c; S.bgA = c[0]; S.bgB = c[1]; S.bgC = c[2]; save(); applyVars(); b.classList.add("pop");
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "hexIn") { let v = e.target.value.trim(); if (v[0] !== "#") v = "#" + v; setCol(v); }
    if (e.target.id === "sysIn") { setCol(e.target.value); $("#hexIn").value = S[popK]; }
  });
  // Arama: kartları süz, boş bölümleri gizle
  function filter() {
    const q = ($("#q").value || "").trim().toLocaleLowerCase("tr");
    const pane = $(`.pane[data-pane="${S.tab}"]`); if (!pane) return;
    let any = false;
    $$(".grid", pane).forEach((g) => {
      let n = 0;
      $$(".card", g).forEach((c) => { const hit = !q || c.dataset.q.indexOf(q) >= 0; c.hidden = !hit; if (hit) n++; });
      g.hidden = !n; const h = g.previousElementSibling; if (h && h.classList.contains("sec")) h.hidden = !n;
      if (n) any = true;
    });
    $("#empty").hidden = any;
    document.body.classList.toggle("searching", !!q);
  }
  $("#q").addEventListener("input", filter);
  $("#q").addEventListener("keydown", (e) => { if (e.key === "Escape") { e.target.value = ""; filter(); e.target.blur(); } });
  document.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName) || "";
    if (e.key === "/" && !/INPUT|TEXTAREA/.test(tag) && $("#fb").hidden) { e.preventDefault(); $("#q").focus(); }
    if (/INPUT|TEXTAREA/.test(tag)) return;
    const i = "1234567".indexOf(e.key); if (i >= 0 && !e.ctrlKey && !e.metaKey && $("#fb").hidden) $$(".nv")[i].click();
  });

  // ---------------- Hareketli J arka planı ----------------
  function jField() {
    const I = window.MORAJ_ICON, el = $("#jfield"); if (!I || !el) return;
    const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute"><defs><symbol id="mj" viewBox="${I.viewBox}"><path d="${I.j}"/><path class="d" d="${I.dot}"/></symbol></defs></svg>`;
    let cells = "";
    const cols = 9, rows = 7;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const odd = r % 2, d = ((r * 3 + c * 5) % 11) / 11;
      cells += `<svg class="jc" style="left:${(c + (odd ? 0.5 : 0)) / cols * 100}%;top:${r / rows * 100}%;--d:${d.toFixed(2)}"><use href="#mj" xlink:href="#mj"/></svg>`;
    }
    el.innerHTML = tile + `<div class="jgrid">${cells}</div><svg class="jbig" viewBox="${I.viewBox}"><path d="${I.j}"/><path d="${I.dot}"/></svg>`;
  }

  // ---------------- Başlat ----------------
  const hb = $("#hostBadge");
  hb.textContent = { AEFT: "After Effects", PPRO: "Premiere Pro" }[host] || "Preview";
  hb.classList.add(host ? host.toLowerCase() : "none");
  $("#ver").textContent = "v" + (CFG.version || "");
  applyTheme(); applySettings(); renderLogo(); jField(); applyVars(); buildKeyframes(); render(true); ensureHost();
  const sp = $("#splash");
  const hideSplash = () => { if (!sp || sp.classList.contains("out")) return; sp.classList.add("out"); setTimeout(() => drop(sp), 750); moveInk(false); };
  if (sp) {
    const fast = /[?&]nosplash/.test(location.search) || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    setTimeout(hideSplash, fast ? 0 : 3400);
    sp.addEventListener("click", hideSplash);
  }
})();
