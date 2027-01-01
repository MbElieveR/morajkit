/* FLUX v5.1 - panel (eski adı Moraj) */
(function () {
  "use strict";
  const cep = window.__adobe_cep__;
  const K = window.MORAJ, CFG = window.MORAJ_CONFIG || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  // ---------------- Durum ----------------
  const DEF = { lang: "tr", theme: "dark", tab: "start", textPace: "soft", mode: "in", camMode: "in", camSfx: "on", camPace: "soft", transPace: "medium",
    locColor: "mint", locSize: "m", locLabel: "", locSub: "", locAcc: "", locBox: "#111212", locInk: "#F4F7EC", vars: {},
    bgA: "#ACDB3C", bgB: "#3F5A12", bgC: "#0B0D0D", lookPace: "medium", uiScale: "m", txtBoxed: "off", txtBox: "#111212", txtAcc: "#ACDB3C", tpl: "", transSfx: "on",
    shA: "#ACDB3C", shB: "#FFFFFF", shW: "mid", shPace: "medium", shLabel: "", shPack: "pre", favs: [],
    txtPack: "pre", ctA: "#ACDB3C", ctInk: "#FFFFFF", ctTo: "", ctDur: "2", ctLabel: "", fxCol: "auto", fxA: "#7FD8FF", fxB: "#FFFFFF", fxSize: "m", fxPace: "medium",
    elSize: "m", elFlip: "off", elLoop: "off", ovAmt: "mid", ovBlend: "auto", ovFps: "12", dvColor: "night", dvPace: "med", dvSize: "m", crFmt: "four", crPace: "med", crBg: "none", clickMode: "sel", seen: [], prTextMode: "clip" };
  const TABS = ["start", "home", "lib", "tools", "fav", "text", "band", "subs", "camera", "trans", "loc", "shape", "counter", "fx", "el", "overlay", "device", "carousel", "bg", "look", "sfx", "maps"];
  const PR0 = (() => { try { return JSON.parse(cep.getHostEnvironment()).appName === "PPRO"; } catch (e) { return false; } })(); // v5.5 prcust: Cihazlar yalnız AE
  const MODS = ["text", "camera", "trans", "loc", "shape", "counter", "fx", "el", "overlay", "device", "carousel", "bg", "look", "sfx"].filter((m) => ((m !== "overlay" && m !== "device" && m !== "carousel") || (window.MORAJ && window.MORAJ[m])) && !((m === "device" || m === "carousel") && PR0));
  const SFX = window.MORAJ_SFX || [];
  let S = Object.assign({}, DEF);
  try { Object.assign(S, JSON.parse(localStorage.getItem("moraj.v3") || "{}")); } catch (e) { }
  if (TABS.indexOf(S.tab) < 0) S.tab = "start";
  if ((S.tab === "device" || S.tab === "carousel") && PR0) S.tab = "start";
  if (S.tab === "subs" && !PR0) S.tab = "start"; // v5.11: Otomatik altyazı yalnız Premiere
  if (S.tab === "maps" && /PPRO/.test((() => { try { return JSON.parse(cep.getHostEnvironment()).appName; } catch (e) { return ""; } })())) S.tab = "start"; // Haritalar yalnız AE
  // v4.1: stüdyo yerleşimi Keşfet ile açılır
  if (!S.flux41) { S.tab = "start"; S.flux41 = 1; }
  // v4.3: açık tema varsayılan; Ana Sayfa ile açılır (koyu tema Ayarlar'dan)
  if (!S.flux43) { S.theme = "light"; S.tab = "start"; S.flux43 = 1; }
  // v6: yeni arayüz bir kez koyu tema ve ana dizinle açılır; tema üst çubuktan değişir
  if (!S.flux60) { S.theme = "dark"; S.tab = "start"; S.flux60 = 1; }
  if (!Array.isArray(S.favs)) S.favs = [];
  { const R = {'lic_shutter_1': 'sx_foto_1', 'lic_shutter_2': 'sx_foto_2', 'lic_pop_spray': 'sx_pop_sprey', 'lic_deep_whoosh': 'sx_whoosh_derin', 'lic_whoosh_rise': 'sx_whoosh_yukselen', 'lic_swipe_1': 'sx_swipe_sol', 'lic_swipe_2': 'sx_swipe_sag', 'lic_swipe_3': 'sx_swipe_cift', 'lic_keyboard': 'sx_klavye', 'lic_typewriter_1': 'sx_daktilo_1', 'lic_typewriter_2': 'sx_daktilo_2'}; S.favs = S.favs.map((f) => (/^sfx:lic_/.test(f) ? 'sfx:' + (R[f.slice(4)] || f.slice(4)) : f)); } // 6.14: yenilenen seslerin favorileri taşınır
  if (!Array.isArray(S.seen)) S.seen = [];
  // v4.0 FLUX: eski Moraj varsayılan renklerini yeni kimliğe taşı (kullanıcının kendi seçtikleri kalır)
  if (!S.flux40) {
    const OLD = { locBox: "#0E1030", locInk: "#F4F2FF", bgA: "#7B5CFF", bgB: "#35D6C8", bgC: "#0E1030", txtBox: "#0E1030", txtAcc: "#35D6C8", locAcc: "#35D6C8" };
    for (const k in OLD) if (String(S[k] || "").toUpperCase() === OLD[k].toUpperCase()) S[k] = DEF[k] || "#ACDB3C";
    delete S.acc; delete S.skin; S.flux40 = 1;
  }
  if (!S.locAcc) S.locAcc = "#ACDB3C";
  S.prClipDur = S.prClipDur || "auto"; S.prClipFmt = S.prClipFmt === "png" ? "png" : "mov"; // v4.9 Premiere hazır klip
  // v5.5 prcust: Premiere varsayılanı her kategoride Hazır klip (MOV); düzenlenebilir şablon (MOGRT) gelişmiş seçenek olarak kalır.
  // Kayıtlı eski seçim (v5.4'te şablona taşınmıştı) bir kez Hazır klibe döner; "Seçili klibime uygula" korunur.
  S.prOutMode = S.prOutMode === "mgt" ? "mgt" : "clip";
  if (["mgt", "clip", "own"].indexOf(S.prTextMode) < 0) S.prTextMode = "clip";
  if (!S.prcust1) { if (S.prTextMode !== "own") S.prTextMode = "clip"; S.prOutMode = "clip"; S.prcust1 = 1; S.prmgt1 = 1; }
  S.prTransMode = S.prTransMode === "clips" ? "clips" : "adj"; // Premiere geçişleri: varsayılan ayar katmanı
  S.prLocIn = S.prLocIn || "pop"; S.prLocDur = S.prLocDur || "5"; S.prLocOut = S.prLocOut || "on"; S.prLocSize = S.prLocSize || "m"; // v4.8 Premiere Konum
  if (!S.vars || typeof S.vars !== "object") S.vars = {};
  const save = () => localStorage.setItem("moraj.v3", JSON.stringify(S));
  if (S.prcust1 === 1 && !/"prcust1"/.test(localStorage.getItem("moraj.v3") || "")) { try { save(); } catch (e) { } } // v5.5 prcust: taşıma hemen kalıcı
  const T = () => window.I18N[S.lang];

  let host = null;
  try { host = cep ? JSON.parse(cep.getHostEnvironment()).appName : null; } catch (e) { host = null; }
  const isPR = host === "PPRO";
  if (isPR && K.overlay) K.overlay = K.overlay.filter((p) => !p.aeOnly); // v6.9.1: RGB Ayrışma yalnız AE
  if (isPR && K.text.some((p) => p.aeOnly)) K.text = K.text.filter((p) => !p.aeOnly); // v6.3: font birleşimleri + tipografik arka planlar yalnız AE

  // v6 arayüz kabuğu (js/ui6.js) olayları: yüklü değilse sessiz
  const ui = (k, a, b) => { if (window.FluxUI) { try { window.FluxUI.on(k, a, b); } catch (e) { if (window.console) console.error(e); } } };

  // ---------------- Adobe köprüsü ----------------
  const evalScript = (src) => new Promise((res) => { if (!cep) return res("ERR|NOHOST|"); cep.evalScript(src, res); });
  let modsOK = false;
  // v5.0.1: evalFile sonucu fonksiyon dönüşüyle alınır (try deyiminin "tamamlanma değeri" ExtendScript'te güvenilir değil),
  // hata mesajı + satır + dosya yolu geri gelir. Yol JSON ile kaçışlanır (Windows ters bölü, tırnak).
  const loadSrc = (p) => `(function () { try { var f = new File(${JSON.stringify(p)}); if (f.exists === false) { return "0|dosya yok: " + f.fsName; } $.evalFile(${JSON.stringify(p)}); return "1"; } catch (e) { return "0|" + e + (e.line ? " (satır " + e.line + ")" : ""); } })()`;
  async function ensureHost() {
    if (!cep || (window.FluxSwitch && window.FluxSwitch.guest)) return;
    // v5.0.1: AE'nin betik motoru panel kapanınca sıfırlanmaz. Güncellemeden sonra AE yeniden başlatılmadıysa bellekte ESKİ
    // Moraj (eski sürüm, yeni işlevler yok) kalır. Sürüm panelinkiyle aynı değilse host.jsx ve modüller yeniden yüklenir.
    const want = String((window.MORAJ_CONFIG && window.MORAJ_CONFIG.version) || "");
    const hv = String(await evalScript("(typeof Moraj === 'object' && Moraj && typeof Moraj.ext === 'function') ? String(Moraj.version) : 'none'") || "");
    if (hv !== want) {
      const r0 = String(await evalScript(loadSrc(extPath() + "/jsx/host.jsx")) || "");
      window.FluxHost.hostErr = r0 === "1" ? "" : r0.replace(/^0\|/, "");
      modsOK = false;
    }
    if (modsOK) return;
    // Yüklenemeyen modül sessizce yutulmaz: hata FluxHost.modErr'e yazılır, bir sonraki çağrıda yeniden denenir
    const err = {};
    for (const m of ["counter", "fx", "overlay", "device", "carousel", "organize", "expr", "keys", "maps", "typo", "mogrt", "band", "prtools", "brand", "resize"]) {
      const r = String(await evalScript(loadSrc(extPath() + "/jsx/" + m + ".jsx")) || "");
      if (r !== "1") err[m] = r.replace(/^0\|/, "");
    }
    window.FluxHost.modErr = err;
    modsOK = !Object.keys(err).length;
  }
  // İfade Kütüphanesi / Akıllı Keyframe (js/expr.js, js/keys.js) aynı köprüyü kullanır
  window.FluxHost = { cep: !!cep, evalScript: (s) => evalScript(s), ensureHost: () => ensureHost(), loadSrc: (p) => loadSrc(p), extPath: () => extPath(), resetMods: () => { modsOK = false; },
    payload: (c, i) => payload(c, i), prMode: (c) => (c === "text" ? S.prTextMode : S.prOutMode), // prmgt: js/prmgt.js
    pcOpts: (c, I2) => pcOpts(c, I2), status: (m, k) => status(m, k), isPR: () => isPR,
    // v5.18 Premiere testi (js/selftest.js): karta tıklamakla aynı yol; sonuç = ham yanıt + görünen metin
    pcxOn: (c, i) => pcxOn(c, i), state: () => S, save: () => save(), recolor: () => { save(); applyVars(); renderLists(); }, go: (tab) => goTab(tab), picked: () => PICK, pick: (c) => pick(c), find: (c, i) => find(c, i), // js/ui6.js
    list: (cat) => $$('[data-list="' + cat + '"] .card').map((c) => c.dataset.id).filter((x, i, a) => x && a.indexOf(x) === i),
    prefs: () => ({ text: S.prTextMode, out: S.prOutMode, trans: S.prTransMode, fmt: S.prClipFmt }),
    tpl: (v) => { const o = S.tpl; S.tpl = v; return o; },
    apply: async (cat, id) => { const c = document.createElement("div"); c.dataset.cat = cat; c.dataset.id = id; lastRes = ""; await apply(c); return { res: lastRes, msg: $("#statusText").textContent }; } }; // v5.5 prcust: js/prcust.js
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
        if (v.skew != null) tf.push(`skewX(${(-v.skew).toFixed(2)}deg)`);
        tf.push(`scale(${sc.toFixed(4)})`);
        if (v.blur != null) f.push(`blur(${(v.blur * 0.075).toFixed(2)}px)`);
        if (v.tint != null) f.push(`brightness(${(1 - v.tint / 100).toFixed(3)})`);
        if (v.flash != null && v.flash > 0.01) f.push(`brightness(${(1 + v.flash * 1.6).toFixed(3)})`, `drop-shadow(0 0 ${(v.flash * 10).toFixed(1)}px rgba(255,255,255,${(v.flash * 0.9).toFixed(2)}))`);
        k += `${(u * 100).toFixed(2)}%{transform:${tf.join(" ")};opacity:${op.toFixed(3)};filter:${f.length ? f.join(" ") : "none"}${v.trk != null ? `;letter-spacing:${(v.trk / 1000).toFixed(3)}em` : ""}}`;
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
    prTransMode: [["adj", "prTrAdj"], ["clips", "prTrClips"]], // Premiere geçişi: ayar katmanı / kliplere yaz
    txtBoxed: [["off", "boxOff"], ["on", "boxOn"]],
    lookPace: [["soft", "soft"], ["medium", "medium"], ["strong", "strong"]],
    locColor: [["mint", "cMint"], ["lav", "cLav"], ["white", "cWhite"], ["indigo", "cIndigo"]],
    locSize: [["s", "sizeS"], ["m", "sizeM"], ["l", "sizeL"]],
    shW: [["thin", "thin"], ["mid", "mid"], ["bold", "bold"]],
    shPace: [["soft", "soft"], ["medium", "medium"], ["strong", "strong"]],
    txtPack: [["pre", "packPre"], ["layer", "packLayer"]],
    shPack: [["pre", "packPre"], ["layer", "packLayer"]], // cust2: şekil paketi
    ctDur: [["1", "d1"], ["2", "d2"], ["3", "d3"], ["5", "d5"]],
    fxCol: [["auto", "fxAuto"], ["own", "fxOwn"]],
    fxSize: [["s", "sizeS"], ["m", "sizeM"], ["l", "sizeL"]],
    fxPace: [["soft", "soft"], ["medium", "medium"], ["strong", "strong"]],
    elSize: [["s", "sizeS"], ["m", "sizeM"], ["l", "sizeL"]],
    elFlip: [["off", "flipOff"], ["on", "flipOn"]],
    elLoop: [["off", "loopOff"], ["on", "loopOn"]],
    ovAmt: [["low", "amtLow"], ["mid", "amtMid"], ["high", "amtHigh"]],
    ovBlend: [["auto", "blAuto"], ["screen", "blScreen"], ["overlay", "blOverlay"], ["multiply", "blMultiply"]],
    ovFps: [["8", "f8"], ["12", "f12"], ["24", "f24"]],
    dvColor: [["night", "dvNight"], ["silver", "dvSilver"], ["white", "dvWhite"]],
    dvPace: [["slow", "dvSlow"], ["med", "dvMed"], ["fast", "dvFast"]],
    dvSize: [["s", "sizeS"], ["m", "sizeM"], ["l", "sizeL"]],
    crFmt: [["port", "crPort"], ["land", "crLand"], ["four", "crFour"], ["sq", "crSq"]], crPace: [["slow", "dvSlow"], ["med", "dvMed"], ["fast", "dvFast"]], crBg: [["none", "crBgNo"], ["blur", "crBgBlur"]],
    prLocIn: [["none", "plNone"], ["fade", "plFade"], ["rise", "plRise"], ["pop", "plPop"]], prLocDur: [["3", "d3"], ["5", "d5"], ["8", "d8"]],
    prLocOut: [["on", "plOutOn"], ["off", "plOutOff"]], prLocSize: [["s", "sizeS"], ["m", "sizeM"], ["l", "sizeL"]],
    prClipDur: [["auto", "pcAuto"], ["3", "d3"], ["5", "d5"], ["8", "d8"], ["10", "d10"]], // v4.9
    prTextMode: [["clip", "prtClip"], ["own", "prtOwn"]] // v4.9 Premiere yazı: hazır klip / seçili klibime uygula
  };
  // prmgt: Premiere çıktısı — düzenlenebilir şablon (MOGRT) / hazır klip (/ yazıda seçili klibime uygula)
  OPTS.prTextMode = OPTS.prTextMode.concat([["mgt", "prtMgt"]]); OPTS.prOutMode = [["clip", "prtClip"], ["mgt", "prtMgt"]]; // v5.5: şablon sonda (gelişmiş)
  // v4.9: Premiere yazı modu — "own" iken seçili klibe uygulama ipucu görünür
  function prTxtSync() { const h = $("#prOwnHint"); if (h) h.hidden = !(isPR && S.prTextMode === "own"); if (window.FluxMGT) window.FluxMGT.sync(); }
  const SW = { mint: "#35D6C8", lav: "#B9A9E8", white: "#F4F2FF", indigo: "#4b51c4" };
  const DVSW = { night: "#2E3036", silver: "#C9CDD3", white: "#F1F2F4" };
  function renderOpts() {
    $$(".seg[data-opt]").forEach((el) => {
      const key = el.dataset.opt, multi = el.classList.contains("multi");
      el.innerHTML = OPTS[key].map(([v, t]) => {
        const on = multi ? S[v] : String(S[key]) === v;
        const sw = key === "locColor" ? `<i class="swd" style="background:${SW[v]}"></i>` : key === "dvColor" ? `<i class="swd" style="background:${DVSW[v]}"></i>` : "";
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
    if (key === "shPace" || key === "fxPace" || key === "fxCol" || key === "ctDur") renderLists();
    if (key === "prTextMode" || key === "prOutMode") { prTxtSync(); renderLists(); }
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
    $$(".cpick:not([data-k^='map.']):not([data-k^='cust.']):not([data-k^='pc.']):not([data-k^='old.'])").forEach((b) => { $("i", b).style.background = S[b.dataset.k]; });
    r.setProperty("--sa", S.shA); r.setProperty("--sb", S.shB);
    r.setProperty("--sw", { thin: 2, mid: 3, bold: 4.6 }[S.shW] || 3); r.setProperty("--shp", K.shapePace[S.shPace] || 1);
    r.setProperty("--cta", S.ctA); r.setProperty("--cti", S.ctInk); r.setProperty("--fxp", K.shapePace[S.fxPace] || 1);
    r.setProperty("--fxs", { s: .72, m: 1, l: 1.22 }[S.fxSize] || 1);
    document.body.classList.toggle("fxown", S.fxCol === "own");
    document.body.dataset.dvc = S.dvColor; document.body.dataset.dvp = S.dvPace;
    ui("vars");
  }

  // ---------------- Kartlar ----------------
  const SAMPLE = "FLUX";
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
    if (cat === "text" && p.typo && window.FluxTypo) return window.FluxTypo.loopMs(p);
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
    if (cat === "shape") return Math.round(2700 * (K.shapePace[S.shPace] || 1)) + 500;
    if (cat === "counter") return (+S.ctDur || 2) * 1000 + 1600;
    if (cat === "fx") return Math.round(2300 * (K.shapePace[S.fxPace] || 1)) + 400;
    if (cat === "band") return 999999; // v5.5 Reklam bandı: kart sürekli kayar (js/prv-band.js)
    if (cat === "device") return 3400;
    if (cat === "carousel") return 999999; // kart kanvasta akar (js/prv-carousel.js)
    return 2600;
  }
  function card(cat, p) {
    const t = T(), main = S.lang === "tr" ? p.tr : p.en, sub = S.lang === "tr" && p.tr !== p.en ? p.en : "";
    let pv = "";
    const dur = Math.max(300, loopMs(cat, p) - 900);
    if (cat === "text" && p.typo && window.FluxTypo) pv = window.FluxTypo.pvHTML(p); // v5.3 tipografi seti: canlı Hakimi önizleme (js/prv-typo.js)
    else if (cat === "text") pv = `<div class="pv txt ${p.cine ? "cine cine-" + p.cine : p.pv}">${textPV(p)}${timeline(cat, p)}</div>`;
    if (cat === "camera") pv = `<div class="pv cam ${camPV(p)}">${scene("a")}${timeline(cat, p)}</div>`;
    if (cat === "trans" && p.wipe) pv = `<div class="pv wpe" data-w="${p.id}">${scene("b")}${scene("a")}</div>`;
    else if (cat === "trans" && p.sec === "dyn") pv = `<div class="pv cam ${/^s360/.test(p.pv) ? p.pv + " out both" : /bSlide/.test(p.pv) ? p.pv : p.pv + " both"}">${scene("a")}</div>`;
    else if (cat === "trans") pv = `<div class="pv trn ${p.pv}">${scene("a strip")}${scene("b strip")}</div>`;
    if (cat === "loc") pv = locPV(p);
    if (cat === "sfx") pv = sfxPV(p);
    if (cat === "bg") pv = bgPV(p);
    if (cat === "look") pv = lookPV(p);
    if (cat === "shape") pv = shapePV(p);
    if (cat === "counter") pv = counterPV(p);
    if (cat === "fx") pv = fxPV(p);
    if (cat === "el") pv = elPV(p);
    if (cat === "band") pv = window.FluxBand ? window.FluxBand.pvHTML(p) : `<div class="pv band"></div>`; // v5.5 Reklam bandı
    if (cat === "carousel") pv = window.FluxCarousel ? window.FluxCarousel.pvHTML(p) : `<div class="pv"></div>`;
    if (cat === "device") pv = window.dvPV ? window.dvPV(p) : `<div class="pv dvc"></div>`;
    if (cat === "overlay") pv = (window.ovInner ? `<div class="pv ovl" data-id="${p.id}">${window.ovInner(p.id)}</div>` : `<div class="pv ovl gen"></div>`);
    const tags = [];
    if (p.isNew) tags.push(`<em class="tag new">${t.newTag}</em>`);
    if (cat === "text" && p.sec === "char" && isPR && !pcHas("text")) tags.push(`<em class="tag">${t.clipTag}</em>`);
    if (cat === "loc" && p.min) tags.push(`<em class="tag">${t.minPts(p.min)}</em>`);
    if (cat === "loc" && p.area) tags.push(`<em class="tag">${t.areaPts(p.area)}</em>`);
    if (cat === "sfx") tags.push(`<em class="tag">${p.dur.toFixed(1)} s</em>`);
    if (cat === "sfx" && p.lic) tags.push(`<em class="tag lic">${t.licTag}</em>`);
    if (cat === "trans" && p.snd && S.transSfx === "on") tags.push(`<em class="tag snd" title="${t.sndTag}">♪</em>`);
    if (cat === "camera" && p.snd && S.camSfx === "on") tags.push(`<em class="tag snd" title="${t.sndTag}">♪</em>`);
    const v = p.vars ? (S.vars[p.id] || p.def) : "";
    const desc = p.vars ? `<div class="vars">${p.vars.map((x) => `<button data-var="${x}" class="${x === v ? "on" : ""}">${t.vars[x]}</button>`).join("")}</div>` : "", hay = [p.tr, p.en].join(" ").toLocaleLowerCase("tr");
    const pcd = pcOK(cat, p.id); // v4.9: Premiere'de hazır klip kartları zaman çizelgesine sürüklenir
    return `<div class="card" data-q="${hay}" role="button" tabindex="0"${pcd ? ` draggable="true" title="${t.pcDrag}"` : cat === "text" || cat === "loc" ? ` draggable="true" title="${cat === "loc" ? t.dragLoc : t.dragHint}"` : ""} data-cat="${cat}" data-id="${p.id}"${v ? ` data-var="${v}"` : ""} style="--loop:${loopMs(cat, p)};--dur:${dur}ms;--n:${cardN++}">
      <div class="pvw">${pv}<button class="qa" tabindex="-1" aria-label="${isPR ? t.ctaPR : t.ctaAE}" title="${isPR ? t.ctaPR : t.ctaAE}"><svg viewBox="0 0 20 20"><path d="M10 4v12M4 10h12"/></svg></button></div><i class="pvi">${MI[cat] || ""}</i><div class="meta"><i class="mi">${MI[cat] || ""}</i><div class="nm"><b>${main}</b>${sub ? `<small>${sub}</small>` : ""}</div>${tags.join("")}<button class="fav${isFav(cat, p.id) ? " on" : ""}" aria-label="${isFav(cat, p.id) ? t.favDel : t.favAdd}" title="${isFav(cat, p.id) ? t.favDel : t.favAdd}"><svg viewBox="0 0 20 20"><path d="M10 16.6s-6.4-3.8-6.4-8.4A3.4 3.4 0 0 1 10 6.3a3.4 3.4 0 0 1 6.4 1.9c0 4.6-6.4 8.4-6.4 8.4Z"/></svg></button></div>${desc}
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
  // v4.5: harf harf giriş (AE'deki "FLUX Giriş" animatörü gibi)
  const perChar = (raw) => [...raw].map((ch, i) => `<tspan class="ch" style="--i:${i}">${esc(ch)}</tspan>`).join("");
  function roadWords(st, chars) {
    const id = "rw" + (rwN++), raw = (S.locLabel || "").trim().slice(0, 26) || T().defRoad, str = chars ? perChar(raw) : esc(raw);
    return `<defs><path id="${id}" d="${ROAD}"/></defs><text class="rword ${st}${chars ? " chars" : ""}" dy="2.2"><textPath href="#${id}" xlink:href="#${id}" startOffset="50%" text-anchor="middle">${str}</textPath></text>`;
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
    if (p.ms && window.msLocPV) ov = window.msLocPV(p, { lang: S.lang, label: (S.locLabel || "").trim() });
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
      case "roadtext": ov = `<path class="rd faint" d="${ROAD}"/><path class="rd pen" pathLength="100" d="${ROAD}"/>` + roadWords(S.vars[p.id] || p.def, true); break;
      case "groundtext": {
        // v4.5: FLUX Zemin üzerinde düz yatan yazı, harf harf belirir
        const raw = (S.locLabel || "").trim().slice(0, 18) || T().defLabel, st = S.vars[p.id] || p.def;
        ov = `<path class="zgrid" d="${path(poly)}Z"/>` +
          `<g class="gtx ${st}" transform="translate(${cen[0]},${cen[1] + 2}) scale(1,0.42) skewX(-28)"><text text-anchor="middle" y="5">${perChar(raw)}</text></g>`;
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
    return window.bgInner2 ? window.bgInner2(k) : ""; // v5.2 ovl3: yeni arka planlar js/overlay-pv.js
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
  // v6.1.2: içeriği değişmeyen liste yeniden kurulmaz. Sekme değişince 500 kart baştan çizilmez, panel takılmaz.
  // Yalnız benzersiz olsun diye artan SVG kimlikleri (rw12, ovRay3) karşılaştırmaya girmez.
  const LC = {};
  // Kaydırınca görünmeyen kartların animasyonu durur (css/ui6.css .oov)
  const VIS = window.IntersectionObserver ? new IntersectionObserver((L) => L.forEach((x) => x.target.classList.toggle("oov", !x.isIntersecting)), { rootMargin: "80px" }) : null;
  function put(sel, html) {
    const el = $(sel), key = html.replace(/((?:id="|#|url\(#)(?:rw|ov[A-Za-z]*))\d+/g, "$1");
    if (!el || (LC[sel] === key && el.firstChild)) return;
    LC[sel] = key; el.innerHTML = html;
  }
  function renderLists() {
    const t = T(); cardN = 0;
    const by = (list, sec) => list.filter((p) => p.sec === sec);
    put("[data-list=text]", (cardN = 0, "") + section(t.secs.typo, by(K.text, "typo").map((p) => card("text", p)).join("")) + ["combo", "tbg"].map((q) => { const L = by(K.text, q); return L.length ? section(t.secs[q], L.map((p) => card("text", p)).join("")) : ""; }).join("") + section(t.secs.blade, by(K.text, "blade").map((p) => card("text", p)).join("")) + section(t.secs.cine, by(K.text, "cine").map((p) => card("text", p)).join("")) +
      section(t.secs.block, by(K.text, "block").map((p) => card("text", p)).join("")) +
      section(t.secs.char, by(K.text, "char").map((p) => card("text", p)).join("")));
    if (K.band && $("[data-list=band]")) { cardN = 0; put("[data-list=band]", section(t.secs.band, (K.band || []).map((p) => card("band", p)).join(""))); } // v5.5 Reklam bandı
    cardN = 0; put("[data-list=camera]", ["move"].map((s) => section(t.secs[s], by(K.camera, s).map((p) => card("camera", p)).join(""))).join(""));
    cardN = 0; put("[data-list=trans]", section(t.secs.dyn, by(K.trans, "dyn").map((p) => card("trans", p)).join("")) + section(t.secs.wipe, by(K.trans, "wipe").map((p) => card("trans", p)).join("")) +
      section(t.secs.tmove, by(K.trans, "move").map((p) => card("trans", p)).join("")));
    const locOk = (p) => (isPR ? !!(window.PRLOC && window.PRLOC.ok(p)) : !p.prOnly); // v4.8: Premiere'de alan / yol yok, AE'de PR'ye özel öğe yok
    cardN = 0; put("[data-list=loc]", ["point", "measure", "text3d", "road", "line"].map((s) => [s, by(K.loc, s).filter(locOk)]).filter((x) => x[1].length).map(([s, L]) => section(t.secs[s], L.map((p) => card("loc", p)).join(""))).join(""));
    cardN = 0; put("[data-list=bg]", ["soft", "toon", "digi"].map((s) => section(t.secs["b_" + s], by(K.bg, s).map((p) => card("bg", p)).join(""))).join(""));
    cardN = 0; put("[data-list=look]", ["retro", "art"].map((s) => section(t.secs["l_" + s], by(K.look, s).map((p) => card("look", p)).join(""))).join(""));
    $$("[data-pals]").forEach((el) => { el.innerHTML = K.palettes.map((q) => `<button data-pal="${q.id}" title="${S.lang === "tr" ? q.tr : q.en}">${q.c.map((c) => `<i style="background:${c}"></i>`).join("")}</button>`).join(""); });
    applyVars();
    cardN = 0; put("[data-list=sfx]", ["hit", "load", "fuse", "trans", "cine", "note", "camera", "type", "cartoon", "flow"].map((s) => section(t.secs["s_" + s], by(SFX, s).map((p) => card("sfx", p)).join(""))).join(""));
    cardN = 0; put("[data-list=counter]", ["num", "measure", "time"].map((s) => section(t.secs["ct_" + s], by(K.counter, s).map((p) => card("counter", p)).join(""))).join(""));
    cardN = 0; put("[data-list=fx]", ["energy", "fire", "air"].map((s) => section(t.secs["fx_" + s], by(K.fx, s).map((p) => card("fx", p)).join(""))).join(""));
    cardN = 0; put("[data-list=el]", ["fire", "energy", "smoke", "fun"].map((s) => section(t.secs["el_" + s], by(K.el || [], s).map((p) => card("el", p)).join(""))).join(""));
    if (K.overlay) { cardN = 0; put("[data-list=overlay]", ["film", "frame", "light", "grunge", "digital"].map((s) => section(t.secs["ov_" + s] || s, by(K.overlay, s).map((p) => card("overlay", p)).join(""))).join("")); }
    if (K.carousel && !isPR) { cardN = 0; put("[data-list=carousel]", ["one", "many"].map((s) => section(t.secs["cr_" + s] || s, by(K.carousel, s).map((p) => card("carousel", p)).join(""))).join("")); }
    if (K.device && !isPR) { cardN = 0; put("[data-list=device]", ["phone", "tablet", "laptop", "combo"].map((s) => section(t.secs["dv_" + s] || s, by(K.device, s).map((p) => card("device", p)).join(""))).join("")); }
    cardN = 0; put("[data-list=shape]", ["arrow", "mark", "ui", "burst"].map((s) => section(t.secs["sh_" + s], by(K.shape, s).map((p) => card("shape", p)).join(""))).join(""));
    // Favoriler + öne çıkanlar + genel arama (Keşfet'te yazınca tüm kütüphane)
    cardN = 0; put("[data-list=fav]", S.favs.length ? section("", S.favs.map((f) => { const q = f.split(":"), it = find(q[0], q[1]); return it ? card(q[0], it) : ""; }).join("")) : `<p class="fempty">${t.favEmpty}</p>`);
    if (!Array.isArray(S.rec)) S.rec = [];
    if ($("[data-list=rec]")) { const R = S.rec.map((f) => { const q = f.split(":"), it = find(q[0], q[1]); return it ? card(q[0], it) : ""; }).join(""); put("[data-list=rec]", R ? section("", R) : ""); }
    if ($("[data-list=feat]")) put("[data-list=feat]", section("", FEAT.map((f) => { const it = find(f[0], f[1]); return it ? card(f[0], it) : ""; }).join("")));
    // Genel arama listesi bütün kartların ikinci kopyasıdır: yalnız arama sayfası açılınca kurulur
    if (S.tab === "lib") { cardN = 0; put("[data-list=all]", MODS.map((m) => `<div class="msec" data-m="${m}">` + section(t.tabs[m], LIB[m]().map((p) => card(m, p)).join("")) + `</div>`).join("")); }
    const total = MODS.reduce((a, m) => a + LIB[m]().length, 0);
    const counts = { text: K.text.length, camera: K.camera.length, trans: K.trans.length, loc: K.loc.filter((p) => (isPR ? !window.PRLOC || window.PRLOC.ok(p) : !p.prOnly)).length, shape: K.shape.length, counter: K.counter.length, fx: K.fx.length, el: (K.el || []).length, overlay: (K.overlay || []).length, device: (K.device || []).length, carousel: (K.carousel || []).length, bg: K.bg.length, look: K.look.length, sfx: SFX.length, maps: "", home: "", lib: "", tools: "", fav: S.favs.length || "" };
    counts.band = (K.band || []).length; // v5.5
    counts.subs = ""; // v5.11
    $("#lcTitle").textContent = t.lcTitle; $("#lcSub").textContent = t.lcSub(total, MODS.length);
    $("#lcFill").style.width = Math.min(100, Math.round(total / 2.4)) + "%";
    renderHome();
    $$(".nv").forEach((n) => { $(".cnt", n).textContent = counts[n.dataset.tab]; });
    filter();
    $$(".card").forEach((c) => {
      c.classList.toggle("picked", !!PICK && PICK.cat === c.dataset.cat && PICK.id === c.dataset.id);
      if (c._on) return; if (VIS && !c.classList.contains("u6clone")) VIS.observe(c); c._on = 1; // olaylar yalnız yeni kurulan kartlara bağlanır
      c.addEventListener("mouseenter", (e) => { play(c, true); splash(c, e, false); });
      c.addEventListener("mouseleave", () => play(c, false));
      $$(".vars button", c).forEach((b) => {
        b.addEventListener("click", (e) => { e.stopPropagation(); S.vars[c.dataset.id] = b.dataset.var; save(); c.dataset.var = b.dataset.var; $$(".vars button", c).forEach((x) => x.classList.toggle("on", x === b)); refreshLoc(c); });
        b.addEventListener("mouseenter", () => { const keep = S.vars[c.dataset.id]; S.vars[c.dataset.id] = b.dataset.var; refreshLoc(c); S.vars[c.dataset.id] = keep; });
        b.addEventListener("mouseleave", () => refreshLoc(c));
      });
      c.addEventListener("click", (e) => {
        const fb = e.target.closest(".fav");
        if (fb) { e.stopPropagation(); toggleFav(c.dataset.cat, c.dataset.id); return; }
        if (e.target.closest(".qa")) { e.stopPropagation(); pick(c, e); splash(c, e, true); apply(c); return; } // v6: köşedeki artı
        if (pcxOn(c.dataset.cat, c.dataset.id) && !e.target.closest(".vars")) { pick(c, e); window.FluxPrCust.open(c.dataset.cat, c.dataset.id, c); return; } // v5.5 prcust: Premiere'de Özelleştir çekmecesi
        if (S.clickMode === "now") { splash(c, e, true); apply(c); } else pick(c, e);
      });
      c.addEventListener("dblclick", (e) => { if (e.target.closest(".fav, .vars")) return; if (S.clickMode !== "now" || pcxOn(c.dataset.cat, c.dataset.id)) { /* v5.5 prcust: PR çift tık = son ayarlarla ekle */ splash(c, e, true); apply(c); } });
      if (isPR && pcOK(c.dataset.cat, c.dataset.id)) pcDnD(c);
      else if (c.dataset.cat === "text" || c.dataset.cat === "loc") {
        c.addEventListener("dragstart", (e) => { try { e.dataTransfer.setData("text/plain", c.dataset.cat === "loc" ? (S.locLabel || "FLUX") : (S.tpl || T().tplPh)); e.dataTransfer.effectAllowed = "copy"; } catch (x) { } c.classList.add("dragging"); });
        c.addEventListener("dragend", (e) => {
          c.classList.remove("dragging");
          // Panelin dışına bırakıldıysa: şablon olarak yeni yazı katmanı
          const out = e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight || (e.dataTransfer && e.dataTransfer.dropEffect === "none");
          if (out) apply(c, c.dataset.cat === "text" ? { create: true } : {});
        });
      }
      c.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const r = c.getBoundingClientRect(); splash(c, { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }, true); apply(c); } });
    });
    if (window.FluxMGT) window.FluxMGT.mark(); // prmgt: "Şablon" rozeti
    if (window.FluxTypo && window.FluxTypo.refresh) window.FluxTypo.refresh();
    if (window.FluxBand && window.FluxBand.kick) window.FluxBand.kick();
    ui("lists");
  }


  // ---------------- Kütüphane (tüm modüller) ----------------
  const LIB = { text: () => K.text, camera: () => K.camera, trans: () => K.trans, loc: () => K.loc, shape: () => K.shape, counter: () => K.counter, fx: () => K.fx, el: () => K.el || [], overlay: () => K.overlay || [], device: () => (isPR ? [] : K.device || []), carousel: () => (isPR ? [] : K.carousel || []), bg: () => K.bg, look: () => K.look, sfx: () => SFX };
  const find = (cat, id) => (LIB[cat] ? LIB[cat]().find((x) => x.id === id) : null);
  const FEAT = K.text.filter((x) => x.sec === "blade").map((x) => ["text", x.id]).concat([["el", "el_fireball"], ["overlay", "ov_dust"], ["counter", "ct_label"], ["shape", "sh_subscribe"]]); // v6 Ana Sayfa
  // Kart üstü küçük kategori ikonları (Lucide çizgi stili)
  const nvIcon = (tab) => { const n = document.querySelector(`.nv[data-tab="${tab}"] svg`); return n ? n.outerHTML : ""; };
  const MI = {};
  const fillMI = () => { MODS.forEach((m) => { MI[m] = nvIcon(m); }); };
  const isFav = (cat, id) => S.favs.indexOf(cat + ":" + id) >= 0;
  function toggleFav(cat, id) {
    const k = cat + ":" + id, i = S.favs.indexOf(k);
    if (i >= 0) S.favs.splice(i, 1); else S.favs.unshift(k);
    save(); const t = T(), on = i < 0;
    $$(`.card[data-cat="${cat}"][data-id="${id}"] .fav`).forEach((b) => { b.classList.toggle("on", on); b.title = on ? t.favDel : t.favAdd; b.setAttribute("aria-label", b.title); b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); });
    const nv = $('.nv[data-tab="fav"] .cnt'); if (nv) nv.textContent = S.favs.length || "";
    if (S.tab === "fav") renderLists();
  }

  // ---------------- Çizgi Efektler: panelde çizilir (js/prv-el.js) ----------------
  const elPV = (p) => window.FluxEl.pvHTML(p.id);

  // ---------------- Seç + Ekle: kart seçilir, alttaki çubuktan eklenir ----------------
  let PICK = null;
  function pick(c, e) {
    $$(".card.picked").forEach((x) => x.classList.remove("picked"));
    PICK = { cat: c.dataset.cat, id: c.dataset.id };
    $$(`.card[data-cat="${PICK.cat}"][data-id="${PICK.id}"]`).forEach((x) => x.classList.add("picked"));
    renderCTA(c);
  }
  function renderCTA(from) {
    const t = T(), bar = $("#cta"), it = PICK ? find(PICK.cat, PICK.id) : null;
    document.body.classList.toggle("selmode", S.clickMode !== "now");
    document.body.classList.toggle("tabsubs", S.tab === "subs"); // v5.11: altyazıda seçim çubuğu gereksiz
    bar.classList.toggle("on", !!it);
    $("#ctaL").textContent = it && PICK.cat === "camera" ? t.ctaSel : isPR ? t.ctaPR : t.ctaAE;
    $("#ctaBtn").disabled = !it;
    $("#ctaK").textContent = it ? t.tabs[PICK.cat] : t.ctaPick;
    $("#ctaN").textContent = it ? (S.lang === "tr" ? it.tr : it.en) : t.ctaNone;
    $("#ctaIc").innerHTML = it ? (MI[PICK.cat] || "") : "";
    ui("pick", !!from);
  }
  $("#ctaBtn").addEventListener("click", () => {
    if (!PICK) return;
    const c = $(`.pane.on .card[data-cat="${PICK.cat}"][data-id="${PICK.id}"]`) || $(`.card[data-cat="${PICK.cat}"][data-id="${PICK.id}"]`);
    const b = $("#ctaBtn"); b.classList.remove("go"); void b.offsetWidth; b.classList.add("go");
    if (c) apply(c);
  });

  // ---------------- Üst gezinme (Ana Sayfa / Varlıklar / Araçlar / Favoriler) ----------------
  const topOf = (tab) => (tab === "start" || tab === "tools" || tab === "fav") ? tab : tab === "subs" ? "tools" : "home"; // "home" = dizin (Varlıklar)
  function moveTopInk() {
    const on = $(`#topnav [data-top="${topOf(S.tab)}"]`), ink = $("#tnInk"); if (!on || !ink) return;
    $$("#topnav button").forEach((b) => { b.classList.toggle("on", b === on); b.setAttribute("aria-selected", b === on); });
    ink.style.left = on.offsetLeft + "px"; ink.style.width = on.offsetWidth + "px";
  }
  $$(".app-r").forEach((r) => { r.classList.toggle("on", r.dataset.app === host); });

  // ---------------- Bildirimler (zil) ----------------
  function news() {
    const t = T(), L = [["v6", t.news43], ["el", t.newsEl]]; if (window.FluxNews) L.unshift(["wn" + CFG.version, t.newsWn(CFG.version)]);
    if (K.overlay) L.push(["ov", t.newsOv]);
    if (window.FLUX_UPD && window.FLUX_UPD.version) L.unshift(["upd" + window.FLUX_UPD.version, t.newsUpd(window.FLUX_UPD.version), "update"]);
    return L;
  }
  function renderBell() {
    const t = T(), L = news(), unseen = L.filter((x) => S.seen.indexOf(x[0]) < 0);
    $("#bellDot").hidden = !unseen.length;
    $("#bpTitle").textContent = t.notif; $("#bpClear").textContent = t.notifClear;
    $("#bpList").innerHTML = L.length ? L.map((x) => `<button class="bp-i${S.seen.indexOf(x[0]) < 0 ? " new" : ""}" data-nk="${x[0]}"${x[2] ? ` data-tool="${x[2]}"` : ""}><i></i><div><b>${x[1][0]}</b><small>${x[1][1]}</small></div></button>`).join("") : `<p class="bp-e">${t.notifEmpty}</p>`;
  }
  const bellOpen = () => { renderBell(); const p = $("#bellPop"), r = $("#bellBtn").getBoundingClientRect(), z = parseFloat(document.body.style.zoom) || 1; p.style.top = (r.bottom / z + 8) + "px"; p.style.right = Math.max(8, (window.innerWidth / z) - r.right / z) + "px"; p.hidden = false; };
  $("#bellBtn").addEventListener("click", (e) => { e.stopPropagation(); if ($("#bellPop").hidden) bellOpen(); else $("#bellPop").hidden = true; });
  $("#bpClear").addEventListener("click", (e) => { e.stopPropagation(); news().forEach((x) => { if (S.seen.indexOf(x[0]) < 0) S.seen.push(x[0]); }); save(); renderBell(); });
  document.addEventListener("click", (e) => {
    const hb = e.target.closest("[data-bell]"); if (hb) { e.stopPropagation(); bellOpen(); return; }
    const it = e.target.closest(".bp-i"); if (it) { if (S.seen.indexOf(it.dataset.nk) < 0) { S.seen.push(it.dataset.nk); save(); } renderBell(); if (!it.dataset.tool) { const k = it.dataset.nk; if (/^wn/.test(k) && window.FluxNews) { $("#bellPop").hidden = true; window.FluxNews.open(); return; } goTab(k === "el" ? "el" : k === "ov" ? "overlay" : "home"); $("#bellPop").hidden = true; } return; }
    if (!e.target.closest("#bellPop")) $("#bellPop").hidden = true;
  });
  window.addEventListener("flux-update", renderBell);

  // ---------------- Keşfet: vitrin, hızlı erişim, araçlar ----------------
  let heroI = 0, heroT = 0;
  function heroArt(k) {
    if (k === "shape") return `<svg class="ha ha-shape" viewBox="0 0 320 200" aria-hidden="true">
      <text class="hs-t" x="160" y="113" text-anchor="middle">FLUX</text>
      <path class="hs-c" pathLength="1" d="${scribble(160, 102, 92, 44, 1.12, 7)}"/>
      <path class="hs-a" pathLength="1" d="M30,178 C40,140 60,128 88,124"/><path class="hs-ah" d="M76,114 L90,124 L76,134"/>
      <g class="hs-cur"><path d="M0,0 L0,22 L6,16 L10.5,25 L14,23.5 L9.6,14.6 L17.5,14.6 Z"/></g><circle class="hs-rip" cx="246" cy="150" r="10"/>
      ${many(8, (i) => `<path class="hs-b" style="--i:${i}" pathLength="1" d="M${(270 + 14 * Math.cos(i * Math.PI / 4)).toFixed(1)},${(46 + 14 * Math.sin(i * Math.PI / 4)).toFixed(1)} L${(270 + 30 * Math.cos(i * Math.PI / 4)).toFixed(1)},${(46 + 30 * Math.sin(i * Math.PI / 4)).toFixed(1)}"/>`)}
    </svg>`;
    if (k === "el") return `<div class="ha ha-el">${window.FluxEl.art()}</div>`;
    if (k === "fx") return `<div class="ha ha-fx">${["fire", "lightning", "explosion"].map((v) => fxPV(K.fx.find((x) => x.pv === v)).replace('class="pv efx', 'class="pv efx play')).join("")}</div>`;
    if (k === "text") return `<div class="ha ha-text"><div class="pv txt cine cine-${(K.text.find((x) => x.cine) || {}).cine} play">${textPV(K.text.find((x) => x.cine) || K.text[0])}</div></div>`;
    return `<div class="ha ha-loc">${locPV(K.loc.find((x) => x.pv === "callout") || K.loc[0]).replace('class="pv loc', 'class="pv loc play')}</div>`;
  }
  function renderHero() {
    const t = T(), H = t.hero, h = H[heroI % H.length];
    $("#hero").innerHTML = `<div class="hcopy"><em class="eye">${h.eye}</em><h2>${h.t}</h2><p>${h.d}</p>
      <div class="hbtns"><button class="btn lime hcta" data-go="${h.k}">${h.cta}<svg viewBox="0 0 20 20"><path d="M6 14 14 6M7.5 6H14v6.5"/></svg></button><button class="btn dk" data-bell="1">${t.heroNew}</button></div></div>
      <div class="hart">${heroRibbon()}${heroArt(h.k)}</div>
      <div class="hnav"><div class="hdots">${H.map((_, i) => `<i class="${i === heroI % H.length ? "on" : ""}" data-hi="${i}"></i>`).join("")}</div>
      <button class="icon hprev" aria-label="‹"><svg viewBox="0 0 20 20"><path d="m12 5-5 5 5 5"/></svg></button><button class="icon hnext" aria-label="›"><svg viewBox="0 0 20 20"><path d="m8 5 5 5-5 5"/></svg></button></div>`;
    clearTimeout(heroT); heroT = setTimeout(() => { if (S.tab === "home" && !document.hidden) { heroI++; renderHero(); } else heroT = setTimeout(renderHero, 4000); }, 8000);
  }
  // Vitrin zemini: lime kurdele (SVG, yavaşça nefes alır)
  function heroRibbon() {
    return `<svg class="ribbon" viewBox="0 0 600 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
      <linearGradient id="rbA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2d2b"/><stop offset=".45" stop-color="#0d0f0f"/><stop offset="1" stop-color="#3a3d3b"/></linearGradient>
      <linearGradient id="rbB" x1="0" y1="0" x2="1" y2=".4"><stop offset="0" stop-color="#ACDB3C" stop-opacity="0"/><stop offset=".55" stop-color="#ACDB3C"/><stop offset="1" stop-color="#E4F7A6"/></linearGradient>
      <filter id="rbG"><feGaussianBlur stdDeviation="18"/></filter></defs>
      <ellipse class="rb-glow" cx="420" cy="170" rx="140" ry="70" fill="#ACDB3C" opacity=".22" filter="url(#rbG)"/>
      <path class="rb-1" d="M120,330 C220,250 260,90 380,40 C470,5 560,40 640,10 L640,90 C560,110 500,80 430,120 C330,180 300,300 230,340 Z" fill="url(#rbA)"/>
      <path class="rb-2" d="M250,340 C320,260 360,140 450,110 C520,88 580,110 640,90 L640,140 C590,150 540,140 490,170 C410,220 390,300 340,340 Z" fill="url(#rbB)"/>
      <path class="rb-3" d="M330,340 C380,280 420,210 500,190 C560,176 600,190 640,180 L640,210 C600,214 560,210 520,226 C460,250 430,300 400,340 Z" fill="url(#rbA)" opacity=".9"/></svg>`;
  }
  function tileHTML(m, on) {
    const t = T(), n = LIB[m]().length;
    return `<button class="tile${on ? " on" : ""}" data-go="${m}">${nvIcon(m)}<b>${t.tabs[m]}</b><small>${n} ${t.tileSub[m] || ""}</small></button>`;
  }
  let featCat = "all";
  const FEATG = [["all", null], ["text", ["text"]], ["fx", ["fx", "el"]], ["shape", ["shape", "counter"]], ["overlay", ["overlay", "look", "bg"]], ["sfx", ["sfx"]]];
  function renderHome() {
    const t = T();
    if (!$("#hero")) { renderTools(t); return; } // v6: vitrin yerine ana dizin (js/ui6.js)
    renderHero();
    const first = MODS.indexOf("el") >= 0 ? "el" : MODS[0];
    const order = [first].concat(MODS.filter((m) => m !== first));
    $("#tiles").innerHTML = order.map((m, i) => tileHTML(m, i === 0) + `<button class="row" data-go="${m}">${nvIcon(m)}<b>${t.tabs[m]}</b><small>${LIB[m]().length}</small><svg class="chev" viewBox="0 0 20 20"><path d="m8 5 5 5-5 5"/></svg></button>`).join("");
    $("#libTiles").innerHTML = MODS.map((m) => tileHTML(m, false)).join("");
    $("#featChips").innerHTML = FEATG.filter((g) => !g[1] || g[1].some((m) => MODS.indexOf(m) >= 0)).map((g) => `<button class="chip${featCat === g[0] ? " on" : ""}" data-fc="${g[0]}">${g[0] === "all" ? t.all : t.tabs[g[0]]}</button>`).join("");
    $("#libChips").innerHTML = [["all"]].concat(MODS.map((m) => [m])).map((g) => `<button class="chip${libCat === g[0] ? " on" : ""}" data-lc="${g[0]}">${g[0] === "all" ? t.all : t.tabs[g[0]]}</button>`).join("");
    renderTools(t);
  }
  function renderTools(t) {
    const T2 = t.toolT, AE_ONLY = ["resize", "track", "organize", "deepdup", "expr", "keys", "maps"], PR_ONLY = ["subs", "emph", "silence", "seqcopy", "projorg"], ic = {
      emph: '<svg viewBox="0 0 20 20"><path d="M6.500 12.500 10 5l3.500 7.500M7.700 10h4.600M4 9c.5-4 4-6 7-5.500 4 .6 6 3.500 5.500 7-.5 4-4 6-7.500 5.500-3.500-.4-5.500-3-5-6.500"/></svg>',
      resize: '<svg viewBox="0 0 20 20"><path d="M2.500 5.500h9v7h-9zM13.500 7.500h4v9h-6v-2"/></svg>',
      seqcopy: '<svg viewBox="0 0 20 20"><path d="M2.500 5h10v6h-10zM14.500 8h3v7.500h-5V13M5.500 13.500v2h4"/></svg>',
      projorg: '<svg viewBox="0 0 20 20"><path d="M3 5.500h5l1.500 2H17v8H3zM6 10.500h8M6 13h5"/></svg>',
      brand: '<svg viewBox="0 0 20 20"><path d="M10 2.800 16.500 6v8L10 17.200 3.500 14V6z"/><path d="M7.500 12.800V7.500h3a1.600 1.600 0 0 1 0 3.200h-3 3.300a1.600 1.600 0 0 1 0 2.100z"/></svg>',
      silence: '<svg viewBox="0 0 20 20"><path d="M2.500 8v4M4.800 5.500v9M7.100 7.500v5M12.900 7.500v5M15.200 5.500v9M17.500 8v4"/><path d="M10 3v2M10 7.500v1.800M10 11.200v1.800M10 15.500v2"/></svg>',
      subs: '<svg viewBox="0 0 20 20"><rect x="2.5" y="4" width="15" height="12" rx="2"/><path d="M5.5 10h4M12 10h2.5M5.5 13h2M10 13h4.5"/></svg>',
      cust: '<svg viewBox="0 0 20 20"><path d="M4 5h7M15 5h1M4 10h2M10 10h6M4 15h9M17 15h-1"/><circle cx="13" cy="5" r="1.8"/><circle cx="8" cy="10" r="1.8"/><circle cx="15" cy="15" r="1.8"/></svg>',
      track: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.5"/><circle cx="10" cy="10" r="1.6"/><path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3"/></svg>',
      newText: '<svg viewBox="0 0 20 20"><path d="M4 5h9M8.5 5v11M13 12h5M15.5 9.5v5"/></svg>',
      organize: '<svg viewBox="0 0 20 20"><rect x="3" y="3.5" width="14" height="3.4" rx="1"/><rect x="3" y="8.3" width="14" height="3.4" rx="1"/><rect x="3" y="13.1" width="14" height="3.4" rx="1"/><path d="M5.6 3.5v3.4M5.6 8.3v3.4M5.6 13.1v3.4"/></svg>',
      deepdup: '<svg viewBox="0 0 20 20"><rect x="2.5" y="6.5" width="9" height="9" rx="1.8"/><path d="M6.5 6.5V4.3c0-1 .8-1.8 1.8-1.8h7.4c1 0 1.8.8 1.8 1.8v7.4c0 1-.8 1.8-1.8 1.8h-4.2"/><rect x="5" y="10" width="4" height="3" rx=".6"/></svg>',
      expr: '<svg viewBox="0 0 20 20"><path d="M7 4.5c-2 0-2 1.2-2 2.7s-.6 2.3-2 2.8c1.4.5 2 1.3 2 2.8s0 2.7 2 2.7M13 4.5c2 0 2 1.2 2 2.7s.6 2.3 2 2.8c-1.4.5-2 1.3-2 2.8s0 2.7-2 2.7"/><circle cx="10" cy="10" r="1"/></svg>',
      keys: '<svg viewBox="0 0 20 20"><path d="M3 15.5c4.5 0 5-11 14-11"/><path d="m5.5 13 2 2-2 2-2-2zM14.5 2.5l2 2-2 2-2-2z"/></svg>',
      maps: '<svg viewBox="0 0 20 20"><path d="m2.5 5 5-2 5 2 5-2v12l-5 2-5-2-5 2z"/><path d="M7.5 3v12M12.5 5v12"/></svg>',
      fonts: '<svg viewBox="0 0 20 20"><path d="M3 16 7.5 4h1L13 16M4.8 11.5h6.4M13.5 16v-5.2a2.3 2.3 0 0 1 4.5 0V16M13.5 13.2h4.5"/></svg>',
      pal: '<svg viewBox="0 0 20 20"><path d="M10 2.8a7.2 7.2 0 1 0 0 14.4c1.300 0 1.700-.8 1.300-1.800-.5-1.200.3-2.200 1.600-2.200H15a2.300 2.300 0 0 0 2.300-2.400C17.200 6.200 14 2.800 10 2.800Z"/><circle cx="6.600" cy="10" r=".9"/><circle cx="8.400" cy="6.500" r=".9"/><circle cx="12.300" cy="6.700" r=".9"/></svg>',
      update: '<svg viewBox="0 0 20 20"><path d="M16 10a6 6 0 1 1-1.8-4.3M16 3.5v3.2h-3.2"/></svg>',
      settings: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="2.6"/><path d="M10 2.2v2.2M10 15.6v2.2M2.2 10h2.2M15.6 10h2.2M4.5 4.5l1.6 1.6M13.9 13.9l1.6 1.6M4.5 15.5l1.6-1.6M13.9 6.1l1.6-1.6"/><circle cx="10" cy="10" r="5.4"/></svg>',
      feedback: '<svg viewBox="0 0 20 20"><path d="M4 4.5h12a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H9l-3.5 2.8V14.5H4A1.5 1.5 0 0 1 2.5 13V6A1.5 1.5 0 0 1 4 4.5Z"/></svg>' };
    $("#toolGrid").innerHTML = Object.keys(ic).filter((k) => (isPR ? AE_ONLY : PR_ONLY).indexOf(k) < 0).map((k) => `<button class="tool" data-tool="${k}"><i class="ti">${ic[k]}</i><div><b>${T2[k][0]}</b><small>${T2[k][1]}</small></div><svg class="chev" viewBox="0 0 20 20"><path d="m8 5 5 5-5 5"/></svg></button>`).join("");
    if (window.FluxHomeTools) window.FluxHomeTools.render(t); // v4.6: ana sayfa Araçlar vitrini (js/home-tools.js)
    if ($("#hero")) featFilter();
    libFilter();
  }
  function featFilter() {
    const g = (FEATG.find((x) => x[0] === featCat) || FEATG[0])[1];
    $$("[data-list=feat] .card").forEach((c) => { c.hidden = !!g && g.indexOf(c.dataset.cat) < 0; });
  }
  let libCat = "all";
  function libFilter() {
    if (document.body.classList.contains("searching")) return;
    $$("[data-list=all] .msec").forEach((m) => { m.hidden = libCat !== "all" && m.dataset.m !== libCat; });
  }
  document.addEventListener("click", (e) => {
    const f = e.target.closest("[data-fc]"); if (f) { featCat = f.dataset.fc; $$("#featChips .chip").forEach((x) => x.classList.toggle("on", x === f)); featFilter(); return; }
    const l = e.target.closest("[data-lc]"); if (l) { libCat = l.dataset.lc; $$("#libChips .chip").forEach((x) => x.classList.toggle("on", x === l)); libFilter(); return; }
  });
  const goTab = (tab) => { const n = $(`.nv[data-tab="${tab}"]`); if (n) { n.click(); return; } if (TABS.indexOf(tab) >= 0 && S.tab !== tab) { S.tab = tab; save(); render(true); moveInk(true); $("#main").scrollTop = 0; } };
  document.addEventListener("click", (e) => {
    const g = e.target.closest("[data-go]"); if (g) { goTab(g.dataset.go); return; }
    const d = e.target.closest("[data-hi]"); if (d) { heroI = +d.dataset.hi; renderHero(); return; }
    if (e.target.closest(".hprev")) { heroI = (heroI + T().hero.length - 1) % T().hero.length; renderHero(); return; }
    if (e.target.closest(".hnext")) { heroI++; renderHero(); return; }
    const tl = e.target.closest("[data-tool]"); if (!tl) return;
    const k = tl.dataset.tool;
    if (k === "track") { tl.dataset.cat = "track"; tl.dataset.id = "track_camera"; apply(tl); }
    else if (k === "newText") { tl.dataset.cat = "text"; tl.dataset.id = (K.text.find((x) => x.cine) || K.text[0]).id; apply(tl, { create: true }); }
    else if (k === "update") { const b = $("#updCheck"); openSet(); if (b) b.click(); }
    else if (k === "settings") openSet();
    else if (k === "pal") { tl.dataset.k = "pal.cur"; openPop(tl); }
    else if (k === "fonts") { if (window.FluxFonts) window.FluxFonts.open(); }
    else if (k === "organize" || k === "deepdup") { if (window.FluxOrganize) window.FluxOrganize.open(k); }
    else if (k === "expr") { if (window.FluxExpr) window.FluxExpr.open(); }
    else if (k === "keys") { if (window.FluxKeys) window.FluxKeys.open(); }
    else if (k === "emph") { if (window.FluxEmph) window.FluxEmph.open(); }
    else if (k === "seqcopy" || k === "projorg" || k === "resize") { if (window.FluxPrKit) window.FluxPrKit.open(k); }
    else if (k === "brand") { if (window.FluxBrand) window.FluxBrand.open(); }
    else if (k === "silence") { if (window.FluxSilence) window.FluxSilence.open(); }
    else if (k === "maps" || k === "subs") goTab(k);
    else if (k === "feedback") openFb();
    else if (k === "cust") $("#custBtn").click();
  });

  // ---------------- Şekil önizlemeleri (160x90; varsayılan hâl = son kare, üstüne gelince baştan oynar) ----------------
  function scribble(cx, cy, rx, ry, turns, seed) {
    const N = Math.round(64 * turns), pts = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = -2.2 + u * turns * Math.PI * 2, w = 1 + 0.07 * Math.sin(u * 9 + seed) + 0.05 * Math.sin(u * 23 + seed * 2) + 0.06 * u;
      pts.push([cx + rx * w * Math.cos(a), cy + ry * w * Math.sin(a) + (u - 0.5) * 3]);
    }
    return "M" + pts.map((q) => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" L");
  }
  const SUBJ = `<text class="sj" x="80" y="51" text-anchor="middle">FLUX</text>`;
  const CUR = (x, y, cls) => `<g class="${cls || "cur"}" style="--cx:${x}px;--cy:${y}px"><path d="M0,0 L0,15 L4.2,11 L7.2,17 L9.6,16 L6.7,10 L12,10 Z"/></g>`;
  function shapeInner(p) {
    const lab = esc(((S.shLabel || "").trim() || T().btnPh).slice(0, 16));
    switch (p.pv) {
      case "arrow": return `<g transform="rotate(-14 80 45)"><path class="dr" pathLength="1" d="M36,45 H118"/><path class="hd" d="M108,36 L121,45 L108,54"/></g>`;
      case "arrowCurve": return `<path class="dr" pathLength="1" d="M30,66 C52,20 104,18 126,54"/><g transform="translate(126,54) rotate(59)"><path class="hd" d="M-10,-7 L0,0 L-10,7"/></g>`;
      case "arrowLoop": return `<path class="dr" pathLength="1" d="M22,62 C46,62 60,24 80,30 C98,36 90,60 74,53 C58,46 84,26 110,40 L130,48"/><g transform="translate(130,48) rotate(22)"><path class="hd" d="M-10,-7 L0,0 L-10,7"/></g>`;
      case "arrowPoint": return `${SUBJ.replace('x="80"', 'x="48"')}<g class="nud"><path class="fl" d="M78,45 L96,30 V39 H128 V51 H96 V60 Z"/></g>`;
      case "circle": return `${SUBJ}<ellipse class="dr" pathLength="1" cx="80" cy="45" rx="42" ry="22" transform="rotate(-6 80 45)"/>`;
      case "scribble": return `${SUBJ}<path class="dr" pathLength="1" d="${scribble(80, 45, 42, 21, 1.15, 3)}"/>`;
      case "box": return `${SUBJ}<rect class="dr" pathLength="1" x="36" y="26" width="88" height="38" rx="4"/>`;
      case "corners": return `${SUBJ}${[[36, 26, 1, 1], [124, 26, -1, 1], [36, 64, 1, -1], [124, 64, -1, -1]].map((c, i) => `<path class="cn" style="--dx:${-c[2] * 8}px;--dy:${-c[3] * 6}px;--i:${i}" d="M${c[0]},${c[1] + c[3] * 10} V${c[1]} H${c[0] + c[2] * 12}"/>`).join("")}`;
      case "underline": return `${SUBJ}<path class="dr" pathLength="1" d="M48,58 Q80,63 113,56"/>`;
      case "cross": return `${SUBJ}<path class="dr" pathLength="1" d="M52,30 L108,60"/><path class="dr d2" pathLength="1" d="M108,30 L52,60"/>`;
      case "cursor": return `<rect class="ghost" x="44" y="30" width="72" height="30" rx="4"/><circle class="rip" cx="86" cy="48" r="9"/>${CUR(86, 48)}`;
      case "subscribe": return `<g class="btnw"><rect class="bt" x="40" y="33" width="80" height="22" rx="4"/><rect class="bt2" x="40" y="33" width="80" height="22" rx="4"/>
        <text class="bl1" x="80" y="47.5" text-anchor="middle">${lab}</text><text class="bl2" x="80" y="47.5" text-anchor="middle">${S.lang === "tr" ? "ABONE OLUNDU" : "SUBSCRIBED"}</text></g><circle class="rip" cx="96" cy="47" r="9"/>${CUR(96, 47)}`;
      case "like": return `<g class="pop"><path class="fl" d="M80,62 C64,52 56,44 56,35 C56,27 62,23 68,23 C73,23 77,26 80,30 C83,26 87,23 92,23 C98,23 104,27 104,35 C104,44 96,52 80,62 Z"/></g>${many(6, (i) => { const a = -Math.PI / 2 + (i - 2.5) * 0.55; return `<path class="bs" pathLength="1" style="--i:${i}" d="M${(80 + 30 * Math.cos(a)).toFixed(1)},${(42 + 26 * Math.sin(a)).toFixed(1)} L${(80 + 38 * Math.cos(a)).toFixed(1)},${(42 + 33 * Math.sin(a)).toFixed(1)}"/>`; })}`;
      case "bell": return `<g class="pop"><g class="swing"><path class="fl" d="M80,22 C69,22 64,31 64,40 V49 L59,56 H101 L96,49 V40 C96,31 91,22 80,22 Z"/><circle class="fl" cx="80" cy="60" r="4"/></g><circle class="badge" cx="95" cy="27" r="5"/></g>`;
      case "check": return `<g class="pop"><circle class="fl" cx="80" cy="45" r="21"/></g><path class="dr ink" pathLength="1" d="M70,45.5 L77,52.5 L91,38"/>`;
      case "line": return `<path class="dr ln-l" pathLength="1" d="M80,45 H28"/><path class="dr ln-r" pathLength="1" d="M80,45 H132"/>`;
      case "burst": return many(10, (i) => { const a = i * Math.PI / 5; return `<path class="ray" pathLength="1" style="--i:${i}" d="M${(80 + 10 * Math.cos(a)).toFixed(1)},${(45 + 10 * Math.sin(a)).toFixed(1)} L${(80 + 34 * Math.cos(a)).toFixed(1)},${(45 + 34 * Math.sin(a)).toFixed(1)}"/>`; });
      case "sparkle": { const st = (x, y, r, i) => `<g class="spk" style="--i:${i};transform-origin:${x}px ${y}px"><path class="fl" d="M${x},${y - r} Q${x + r * 0.18},${y - r * 0.18} ${x + r},${y} Q${x + r * 0.18},${y + r * 0.18} ${x},${y + r} Q${x - r * 0.18},${y + r * 0.18} ${x - r},${y} Q${x - r * 0.18},${y - r * 0.18} ${x},${y - r} Z"/></g>`; return st(80, 45, 20, 0) + st(108, 28, 8, 1) + st(56, 62, 6, 2); }
      case "ripple": return many(3, (i) => `<circle class="rg" style="--i:${i}" cx="80" cy="45" r="30"/>`) + `<circle class="fl" cx="80" cy="45" r="4"/>`;
      case "speed": return many(7, (i) => `<path class="sp" style="--i:${i}" pathLength="1" d="M${20 + (i * 23) % 40},${18 + i * 9} H${96 + (i * 31) % 44}"/>`);
      case "confetti": return many(24, (i) => { const a = i * 2.399, r = 18 + (i * 7) % 26, x = (Math.cos(a) * r * 1.5).toFixed(1), y = (Math.sin(a) * r - 6).toFixed(1); return `<rect class="cf c${i % 3}" style="--x:${x}px;--y:${y}px;--r:${(i * 47) % 360}deg;--i:${i}" x="-2.5" y="-1.5" width="${i % 4 ? 5 : 3.5}" height="${i % 4 ? 3 : 3.5}" rx="${i % 4 ? 0.6 : 1.8}"/>`; });
    }
    return "";
  }
  function shapePV(p) { return `<div class="pv shp ${p.pv}"><svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid meet">${shapeInner(p)}</svg></div>`; }
  function refreshShape(c) {
    const p = K.shape.find((x) => x.id === c.dataset.id); if (!p) return;
    const old = $(".pv", c), tmp = document.createElement("div"); tmp.innerHTML = shapePV(p); old.parentNode.replaceChild(tmp.firstElementChild, old);
  }

  // ---------------- Sayaç önizlemeleri ----------------
  const fmtN = (v, dec, sep) => { const s0 = Math.abs(v).toFixed(dec), pr = s0.split("."), ip = pr[0].replace(/\B(?=(\d{3})+(?!\d))/g, sep); return (v < 0 ? "-" : "") + ip + (pr[1] ? (sep === "." ? "," : ".") + pr[1] : ""); };
  const fmtT = (sec, cs) => { sec = Math.max(0, sec); const m = Math.floor(sec / 60), s1 = Math.floor(sec % 60), c2 = Math.floor((sec * 100) % 100); return String(m).padStart(2, "0") + ":" + String(s1).padStart(2, "0") + (cs ? "." + String(c2).padStart(2, "0") : ""); };
  function ctVals(p) {
    const en = S.lang === "en", to = parseFloat(String(S.ctTo || "").replace(",", "."));
    return { from: p.from, to: isNaN(to) ? p.to : to, dec: p.dec || (isNaN(to) ? 0 : (String(to).split(".")[1] || "").length), sep: en ? "," : ".",
      pre: (en ? p.preEn : p.pre) || "", suf: p.suf || "", label: esc((S.ctLabel || "").trim() || (en ? p.labelEn : p.label) || "") };
  }
  function ctText(p, u) {
    const v = ctVals(p), x = v.from + (v.to - v.from) * u;
    if (p.pv === "timer") return fmtT(x, true);
    if (p.pv === "countdown") return fmtT(Math.ceil(x - 1e-6), false);
    if (p.pv === "progress") return fmtT(Math.ceil(v.to - x - 1e-6), false);
    return v.pre + fmtN(x, v.dec, v.sep) + v.suf;
  }
  function counterPV(p) {
    const v = ctVals(p), N = `<b class="cn">${ctText(p, 1)}</b>`;
    if (p.ms && window.msPV) return window.msPV(p, { N, v, dur: +S.ctDur || 2, lang: S.lang });
    let in_ = "";
    switch (p.pv) {
      case "label": in_ = `<div class="cst">${N}<small class="clab">${v.label}</small></div>`; break;
      case "price": in_ = `<div class="cst"><span class="ctit">${v.label}</span><small class="conly">${S.lang === "en" ? "Only" : "Sadece"}</small>${N}</div>`; break;
      case "percent": in_ = `<div class="cst row"><svg class="cring" viewBox="0 0 40 40"><circle class="tr" cx="20" cy="20" r="16"/><circle class="fg" cx="20" cy="20" r="16" pathLength="100" style="stroke-dashoffset:${100 - Math.min(100, v.to)}"/></svg>${N}</div>`; break;
      case "rating": in_ = `<div class="cst row"><svg class="cstar" viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>${N}</div>`; break;
      case "progress": in_ = `<div class="cbar"><span class="cbt"><b class="cn">${ctText(p, 1)}</b> ${v.label}</span><i class="trk"><i class="fil" style="width:100%"></i></i></div>`; break;
      default: in_ = `<div class="cst">${N}</div>`;
    }
    return `<div class="pv ctr ${p.pv}">${in_}</div>`;
  }
  const ctRuns = new WeakMap();
  function countRun(c) {
    const p = K.counter.find((x) => x.id === c.dataset.id); if (!p) return;
    cancelAnimationFrame(ctRuns.get(c));
    const D = (+S.ctDur || 2) * 1000, t0 = performance.now() + 250, v = ctVals(p), lin = /timer|countdown|progress/.test(p.pv);
    const n = $(".cn", c), ring = $(".cring .fg", c), bar = $(".fil", c);
    const step = (now) => {
      const u0 = Math.min(1, Math.max(0, (now - t0) / D)), u = lin ? u0 : 1 - Math.pow(1 - u0, 3);
      if (n) n.textContent = ctText(p, u);
      if (ring) ring.style.strokeDashoffset = 100 - Math.min(100, (v.from + (v.to - v.from) * u));
      if (bar) bar.style.width = (u * 100).toFixed(1) + "%";
      if (u0 < 1 && c.matches(":hover")) ctRuns.set(c, requestAnimationFrame(step));
      else if (!c.matches(":hover")) { if (n) n.textContent = ctText(p, 1); if (ring) ring.style.strokeDashoffset = 100 - Math.min(100, v.to); if (bar) bar.style.width = "100%"; }
    };
    ctRuns.set(c, requestAnimationFrame(step));
  }

  // ---------------- 2D element önizlemeleri (160x90) ----------------
  function jag(x0, y0, x1, y1, n, amp, seed) {
    const pts = [];
    for (let i = 0; i <= n; i++) { const u = i / n, r = i === 0 || i === n ? 0 : (Math.sin(seed * 12.9 + i * 78.2) * 43758.5 % 1); pts.push([x0 + (x1 - x0) * u + (y1 - y0 ? r * amp : 0), y0 + (y1 - y0) * u + (y1 - y0 ? 0 : r * amp)]); }
    return "M" + pts.map((q) => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" L");
  }
  function fxInner(p) {
    switch (p.pv) {
      case "lightning": return [1, 2, 3].map((k) => `<g class="fl${k}"><path class="glw" d="${jag(30, 45, 130, 45, 16, 12, k)}"/><path class="core" d="${jag(30, 45, 130, 45, 16, 12, k)}"/></g>`).join("");
      case "bolt": return `<rect class="flash" x="-20" y="-20" width="200" height="130"/><g class="blt"><path class="glw" pathLength="1" d="M88,4 L74,30 L90,33 L68,62 L84,64 L62,88"/><path class="core" pathLength="1" d="M88,4 L74,30 L90,33 L68,62 L84,64 L62,88"/><path class="glw br" pathLength="1" d="M90,33 L104,46 L100,56"/><path class="core br" pathLength="1" d="M90,33 L104,46 L100,56"/></g>`;
      case "arc": return `<g class="arcg"><path class="fil glwf" d="M34,62 C46,24 104,14 132,40 C104,26 58,32 34,62 Z"/><path class="fil2" d="M40,58 C54,30 100,22 124,40 C100,32 62,36 40,58 Z"/></g>`;
      case "dash": return many(6, (i) => `<rect class="dsh glwf" style="--i:${i}" x="${30 + (i * 17) % 50}" y="${30 + i * 6}" width="${24 + (i * 13) % 26}" height="3.2" rx="1.6"/>`);
      case "charge": return many(14, (i) => { const a = i * 2.4, r = 30 + (i * 7) % 12; return `<circle class="pt glwf" style="--x:${(Math.cos(a) * r).toFixed(1)}px;--y:${(Math.sin(a) * r * .8).toFixed(1)}px;--i:${i}" cx="80" cy="45" r="${1 + (i % 3) * .5}"/>`; }) + `<circle class="cring2" cx="80" cy="45" r="12"/><circle class="ccore glwf" cx="80" cy="45" r="6"/>`;
      case "fire": return `<g class="fire"><path class="f1" d="M80,82 C58,82 54,62 62,50 C64,58 70,58 70,58 C64,40 76,26 86,14 C84,30 100,36 100,54 C104,50 104,44 104,44 C112,58 106,82 80,82 Z"/><path class="f2" d="M80,82 C66,82 64,68 70,60 C72,66 76,66 76,66 C74,54 82,46 88,38 C88,50 98,56 96,66 C100,64 100,60 100,60 C102,72 94,82 80,82 Z"/><path class="f3" d="M80,82 C72,82 72,74 76,70 C78,72 80,72 80,72 C80,66 84,62 86,58 C88,66 92,70 90,76 C90,80 86,82 80,82 Z"/></g>`;
      case "explosion": return `<g class="exp">${[[80, 48, 18], [64, 52, 13], [96, 52, 13], [72, 36, 12], [90, 36, 12], [80, 28, 10], [58, 40, 9], [102, 40, 9]].map((c, i) => `<circle class="eo" style="--i:${i}" cx="${c[0]}" cy="${c[1]}" r="${c[2] + 3}"/>`).join("")}${[[80, 48, 15], [66, 51, 10], [94, 51, 10], [74, 37, 9], [88, 37, 9]].map((c, i) => `<circle class="ei" style="--i:${i}" cx="${c[0]}" cy="${c[1]}" r="${c[2]}"/>`).join("")}</g>` + many(6, (i) => `<circle class="deb" style="--x:${(Math.cos(i * 1.1) * 40).toFixed(0)}px;--y:${(Math.sin(i * 1.1) * 30 - 6).toFixed(0)}px" cx="80" cy="45" r="1.6"/>`);
      case "spark": return `<g class="spk2 glwf">${many(10, (i) => { const a = i * Math.PI / 5 + (i % 2) * .15, L = i % 2 ? 22 : 34; return `<path class="ray2" d="M80,45 L${(80 + Math.cos(a - .05) * 6).toFixed(1)},${(45 + Math.sin(a - .05) * 6).toFixed(1)} L${(80 + Math.cos(a) * L).toFixed(1)},${(45 + Math.sin(a) * L).toFixed(1)} L${(80 + Math.cos(a + .05) * 6).toFixed(1)},${(45 + Math.sin(a + .05) * 6).toFixed(1)}Z"/>`; })}</g><circle class="ccore" cx="80" cy="45" r="4"/>`;
      case "impact": { let d = ""; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 14 : 30 + (i % 4) * 3; d += (i ? "L" : "M") + (80 + Math.cos(a) * r * 1.3).toFixed(1) + "," + (45 + Math.sin(a) * r).toFixed(1); } return `<g class="imp"><path class="io" d="${d}Z"/><path class="ii" d="${d}Z" transform="translate(80 45) scale(.62) translate(-80 -45)"/></g>`; }
      case "smoke": return `<g class="smk">${[[80, 54, 14], [66, 58, 10], [94, 58, 10], [72, 44, 10], [90, 46, 9], [82, 36, 8]].map((c, i) => `<circle class="sm" style="--i:${i}" cx="${c[0]}" cy="${c[1]}" r="${c[2]}"/><circle class="sms" style="--i:${i}" cx="${c[0] + c[2] * .3}" cy="${c[1] + c[2] * .3}" r="${c[2] * .6}"/>`).join("")}</g>`;
      case "dust": return many(8, (i) => { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2); return `<circle class="ds" style="--x:${s * (14 + k * 14)}px;--i:${k}" cx="80" cy="${70 - k * 2}" r="${10 - k * 1.5}"/>`; });
      case "splash": return `<path class="crown" d="M56,74 C60,62 64,70 68,56 C72,68 76,58 80,50 C84,58 88,68 92,56 C96,70 100,62 104,74 Z"/>` + many(9, (i) => { const a = -Math.PI / 2 + (i - 4) * .3; return `<circle class="drp" style="--x:${(Math.cos(a) * 46).toFixed(0)}px;--y:${(Math.sin(a) * 38).toFixed(0)}px;--i:${i}" cx="80" cy="66" r="${2 + (i % 3) * .7}"/>`; });
      case "slash": return `<g class="sl"><path class="slo glwf" d="M26,70 C54,30 108,18 140,26 C106,30 62,44 26,70 Z"/><path class="slt" d="M26,70 C54,30 108,18 140,26 C106,30 62,44 26,70 Z"/></g>`;
    }
    return "";
  }
  function fxPV(p) {
    const a = S.fxCol === "own" ? S.fxA : p.c, b = S.fxCol === "own" ? S.fxB : (p.pv === "fire" || p.pv === "explosion" ? "#FFE58A" : "#FFFFFF");
    if (window.fx2dPV) return window.fx2dPV(p, a, b);
    return `<div class="pv efx ${p.pv}" style="--fa:${a};--fb:${b}"><svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid meet"><g class="fxsz">${fxInner(p)}</g></svg></div>`;
  }

  // ---------------- Özelleştir: seçili FLUX katmanının yazıları, renkleri, değerleri ----------------
  let custData = null; const custT = {};
  const custOpen = async () => {
    if (isPR && window.FluxPrCust && await window.FluxPrCust.openSelected()) return; // v5.5 prcust: seçili FLUX hazır klibi -> çekmece
    $("#cust").hidden = false; document.body.classList.add("custon"); custLoad();
  };
  const custClose = () => { $("#cust").hidden = true; document.body.classList.remove("custon"); };
  async function custLoad() {
    const t = T(), body = $("#custBody");
    if (window.FluxCust && await window.FluxCust.load()) return; // cust2: ayrıntılı Özelleştir (js/cust.js); eski host ise düz liste
    if (window.FluxCust) window.FluxCust.reset();
    $("#custTitle").textContent = t.custNone; $("#custMsg").textContent = "";
    if (!cep) { body.innerHTML = `<p class="dhelp">${t.custHelp}</p>`; return; }
    await ensureHost();
    const r = String(await evalScript("Moraj.cust('read')") || ""), q = r.split("|");
    if (q[0] !== "OK") { let m = t.errors[q[1]] || q[1] || r; if (typeof m === "function") m = m(q[2]); body.innerHTML = `<p class="dhelp">${esc(m)}</p><p class="dhelp">${t.custHelp}</p>`; return; }
    try { custData = JSON.parse(r.slice(3)); } catch (e) { body.innerHTML = `<p class="dhelp">${esc(r)}</p>`; return; }
    $("#custTitle").textContent = custData.name.replace(/^FLUX\s*/, "") || custData.name;
    custRender();
  }
  function custRender() {
    const t = T(), F = custData.f, body = $("#custBody");
    if (!F.length) { body.innerHTML = `<p class="dhelp">${t.custEmpty}</p>`; return; }
    const grp = (k, title, f) => { const L = F.map((x, i) => [x, i]).filter((z) => z[0].k === k || (k === "s" && z[0].k === "b")); return L.length ? `<h4>${title}</h4>` + L.map((z) => f(z[0], z[1])).join("") : ""; };
    body.innerHTML = grp("t", t.custTexts, (x, i) => `<label class="cf"><span>${esc(x.n)}</span><textarea data-ci="${i}" rows="${Math.min(4, String(x.v).split("\n").length)}">${esc(x.v)}</textarea></label>`) +
      grp("c", t.custColors, (x, i) => `<label class="cf row"><span>${esc(x.n)}</span><button class="cpick cu-cp" type="button" data-k="old.${i}"><i style="background:${x.v}"></i><span></span></button><code>${x.v.toUpperCase()}</code></label>`) +
      grp("s", t.custValues, (x, i) => x.k === "b" ? `<label class="cf row"><span>${esc(x.n)}</span><input type="checkbox" data-ci="${i}" ${x.v ? "checked" : ""}></label>` : `<label class="cf row"><span>${esc(x.n)}</span><input class="inp num" type="number" step="any" data-ci="${i}" value="${x.v}"></label>`);
  }
  function custPush(el) {
    const i = +el.dataset.ci, x = custData && custData.f[i]; if (!x) return;
    x.v = x.k === "b" ? (el.checked ? 1 : 0) : x.k === "s" ? parseFloat(el.value) || 0 : el.value;
    if (x.k === "c") { const cd = el.parentNode.querySelector("code"); if (cd) cd.textContent = x.v.toUpperCase(); }
    clearTimeout(custT[i]);
    custT[i] = setTimeout(async () => {
      const W = [{ k: x.k, l: x.l, e: x.e, v: x.v }];
      const r = String(await evalScript(`Moraj.cust('write', ${JSON.stringify(W)})`) || "");
      $("#custMsg").textContent = r.indexOf("OK") === 0 ? T().custSaved : r;
    }, x.k === "t" ? 450 : 120);
  }
  $("#custBtn").addEventListener("click", () => { if ($("#cust").hidden) custOpen(); else custClose(); });
  $("#custClose").addEventListener("click", custClose);
  $("#custRead").addEventListener("click", custLoad);
  $("#custBody").addEventListener("input", (e) => { if (e.target.dataset.ci) custPush(e.target); });
  $("#custBody").addEventListener("change", (e) => { if (e.target.type === "checkbox") custPush(e.target); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") custClose(); });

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
    const go = () => { pv.classList.remove("play"); void pv.offsetWidth; pv.classList.add("play"); if (c.dataset.cat === "counter") countRun(c); };
    go();
    timers.set(c, setInterval(() => { if (!(window.FluxPerf && window.FluxPerf.idle)) go(); }, +c.style.getPropertyValue("--loop") || 2500));
  }

  // ---------------- Uygula ----------------
  // v5.5 prcust: Premiere'de öğenin son Özelleştir ayarları (P.cx) her yola (tık, Ekle, sürükle-bırak) eklenir
  function payload(cat, id) {
    const P = payload0(cat, id);
    if (window.FluxPrCust && (isPR || window.FluxAeCx) && P && typeof P === "object") window.FluxPrCust.attach(cat, id, P); // v6: After Effects de
    return P;
  }
  function payload0(cat, id) {
    if (cat === "text") {
      const p = K.text.find((x) => x.id === id), P = { cat, id, pack: S.txtPack, mode: S.mode, pace: K.textPace[S.textPace], tpl: (S.tpl || "").trim() || T().tplPh, boxed: S.txtBoxed === "on", boxColor: S.txtBox, boxAcc: S.txtAcc };
      if (p && p.cine) { const c = K.cine[p.cine]; P.spec = { T: +c.T(P.pace).toFixed(3), tracks: c.tracks, echo: !!c.echo, mblur: !!c.mblur }; }
      if (p && p.typo && window.FluxTypo) { P.typo = window.FluxTypo.payload(id, { lang: S.lang, tpl: S.tpl, txtAcc: S.txtAcc, pace: P.pace }); P.lang = S.lang; } // v5.3
      if (!P.typo && isPR && S.prTextMode === "own") P.prOwn = true; // v4.9: kendi klibine Hareket/Opaklık anahtarlarıyla (PR.ownAnim)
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
      if (isPR) { // ayar katmanı yolu: klip adı, paketteki ayar katmanı projesi, yenilenen geçişin eski sesini bulmak için ses listesi
        P.via = p.wipe ? "clip" : S.prTransMode; P.nm = S.lang === "tr" ? p.tr : p.en; P.adjProj = extPath() + "/assets/flux-adj.prproj"; P.adjTpl = extPath() + "/assets/flux-adj.xml";
        P.sfxs = [...new Set(K.trans.map((x) => x.snd).filter(Boolean))].map((k) => SFX.find((x) => x.id === k)).filter(Boolean).map((x) => [extPath() + "/sfx/" + x.file, x.pt || 0]);
      }
      if (f) P.sfx = { file: extPath() + "/sfx/" + f.file, pk: f.pt || 0, dur: f.dur, name: S.lang === "tr" ? f.tr : f.en };
      return P;
    }
    if (cat === "track") return { cat, id: "track_camera" };
    if (cat === "band") return window.FluxBand ? window.FluxBand.payload(id, { lang: S.lang }) : { cat, id }; // v5.5 Reklam bandı (js/prv-band.js)
    if (cat === "bg") return { cat, id, c1: S.bgA, c2: S.bgB, c3: S.bgC };
    if (cat === "counter") {
      const p = K.counter.find((x) => x.id === id) || {}, en = S.lang === "en", to = parseFloat(String(S.ctTo || "").replace(",", "."));
      return { cat, id, color: S.ctA, ink: S.ctInk, from: p.from, to: isNaN(to) ? p.to : to, dur: +S.ctDur || 2, dec: p.dec || (isNaN(to) ? 0 : (String(to).split(".")[1] || "").length),
        pre: (en ? p.preEn : p.pre) || "", suf: p.suf || "", label: (S.ctLabel || "").trim() || (en ? p.labelEn : p.label) || "", sep: en ? "," : ".", lang: S.lang, pace: 1 };
    }
    if (cat === "fx") return { cat, id, color: S.fxCol === "own" ? S.fxA : null, color2: S.fxCol === "own" ? S.fxB : null, size: { s: .6, m: 1, l: 1.6 }[S.fxSize] || 1, pace: K.shapePace[S.fxPace] || 1 };
    if (cat === "shape") return { cat, id, color: S.shA, color2: S.shB, width: K.shapeWidth[S.shW] || 10, pace: K.shapePace[S.shPace] || 1, label: (S.shLabel || "").trim() || T().btnPh, pack: S.shPack };
    if (cat === "look") return { cat, id, power: K.lookPace[S.lookPace] || 2 };
    if (cat === "el") {
      const p = (K.el || []).find((x) => x.id === id) || {};
      return { cat, id, ae: !isPR, lang: S.lang, full: !!p.full, name: S.lang === "tr" ? p.tr : p.en, size: S.elSize, flip: S.elFlip === "on", loop: S.elLoop === "on" };
    }
    if (cat === "overlay") return { cat, id, amt: S.ovAmt, blend: S.ovBlend, fps: +S.ovFps || 12, bm: ((K.overlay || []).find((x) => x.id === id) || {}).bm }; // bm: Premiere karışım modu varsayılanı (v5.5 prfx3)
    if (cat === "carousel") { const D = window.FluxCarousel ? window.FluxCarousel.base(id, { fmt: S.crFmt, pace: S.crPace, bg: S.crBg }) : {}; return { cat, id, car: D, lang: S.lang }; }
    if (cat === "device") { const p = (K.device || []).find((x) => x.id === id) || {}; return { cat, id, color: S.dvColor, pace: S.dvPace, size: S.dvSize, orient: p.vars ? (S.vars[id] || p.def) : "port", lang: S.lang }; }
    if (cat === "sfx") {
      const f = SFX.find((x) => x.id === id) || {};
      return { cat, id, file: extPath() + "/sfx/" + f.file, dur: f.dur, name: S.lang === "tr" ? f.tr : f.en };
    }
    const p = K.loc.find((x) => x.id === id) || {};
    let label = S.locLabel.trim();
    if (!label && p.sec !== "line" && p.sec !== "road" && !/^pin/.test(id)) label = T().defLabel;
    const P = { cat: "loc", id, label, sub: S.locSub.trim(), color: S.locAcc, box: S.locBox, ink: S.locInk, dir: p.vars ? (S.vars[id] || p.def) : "", size: 1, lang: S.lang };
    if (isPR) Object.assign(P, { anim: S.prLocIn, dur: +S.prLocDur || 5, out: S.prLocOut !== "off", prSize: K.locSize[S.prLocSize] || 1 }); // v4.8
    return P;
  }
  function status(msg, kind) { $("#statusText").textContent = msg; $("#status").className = "status " + (kind || ""); }
  let lastRes = "";
  async function apply(c, extra) {
    const t = T(), cat = c.dataset.cat, id = c.dataset.id;
    if (c.classList.contains("busy")) return;
    c._ap = (c._ap || 0) + 1; c.classList.add("busy"); status(t.working, "busy");
    await ensureHost();
    let res, mgtNote = "";
    // prmgt: düzenlenebilir şablon (js/prmgt.js); şablon yoksa not + aşağıdaki hazır klip yolu
    if (mgtOn(cat)) {
      const m = await window.FluxMGT.place(cat, id, payload(cat, id), (msg) => status(msg, "busy"));
      if (m.res) { res = m.res; if (m.pre) mgtNote = m.pre; } else if (m.note) mgtNote = m.note; // v5.4: şablon eklenemeyip iç içe yedek kullanıldıysa hata notu
    } else if (isPR && window.FluxMGT && window.FluxMGT.auto && await window.FluxMGT.auto(cat, id)) {
      // v5.6 mgtlib: "Şablon varsa şablon" — hazır .mogrt + Özelleştir değerleri (P.cx); eklenemezse aşağıdaki hazır klip yolu
      const m = await window.FluxMGT.placeCx(cat, id, payload(cat, id), null, (msg) => status(msg || t.working, "busy"));
      if (m.res) res = m.res; else if (m.note) mgtNote = m.note;
    }
    if (res !== undefined) { /* şablon eklendi ya da hata */ }
    else if (isPR && cat === "trans" && window.FluxWipe && window.FluxWipe.IDS.indexOf(id) >= 0) {
      // v5.18 Premiere wipe: kesmenin iki karesi host'tan gelir, klip panelde çizilir (js/prv-wipe.js)
      res = await window.FluxWipe.run(id, payload(cat, id), evalScript, (u) => status(t.pcProg(Math.round(u * 100)), "busy"));
    }
    else if (isPR && pcOK(cat, id)) {
      // v4.9 Premiere hazır klip: kareler panelde çizilir, şeffaf MOV / PNG dizisi olarak yazılır, host içe aktarır
      const P0 = payload(cat, id), I2 = await pcSeq(true);
      if (I2.err) res = I2.err;
      else {
        const r = await window.PRCLIP.render(cat, id, P0, pcOpts(cat, I2), (u) => status(t.pcProg(Math.round(u * 100)), "busy"));
        res = r.err ? r.err : String(await evalScript(`Moraj.run(${JSON.stringify(Object.assign({}, P0, extra || {}, { clip: r.path, seqImg: !!r.seqImg, dur: r.dur, clipDur: r.dur }))})`) || "");
      }
    } else if (isPR && cat === "loc" && window.PRLOC && !pcHas("loc")) {
      // v4.8 Premiere Konum: öğe panelde PNG'ye çizilir, host içe aktarır (js/prloc.js)
      const P0 = Object.assign(payload(cat, id), extra || {}), pp = await window.PRLOC.prep(P0, evalScript);
      res = pp.err ? pp.err : String(await evalScript(`Moraj.run(${JSON.stringify(Object.assign(P0, pp))})`) || "");
    } else if (!isPR && cat === "band" && window.FluxBand && window.FluxBand.wantClip()) {
      // v5.5 Reklam bandı: After Effects'te "Video klip (.mov)" çıktısı (dikişsiz döngü, komp süresince tekrar)
      res = await window.FluxBand.aeClip(id, payload(cat, id), (u) => status(t.pcProg(Math.round(u * 100)), "busy"));
    } else if (!isPR && cat === "el") {
      res = await window.FluxEl.run(id, payload(cat, id), (u) => status(t.pcProg(Math.round(u * 100)), "busy")); // 6.13: panelde çizilen şeffaf klip
    } else if (!isPR && cat === "fx" && window.FluxFxClip && await fxNoMod()) {
      // v5.2: fx.jsx AE'ye yüklenemediyse Elementler yine eklenir: panelde çizilen şeffaf video klip (js/prv-fx.js)
      res = await window.FluxFxClip.run(id, window.FluxAeCx ? window.FluxAeCx.view(payload(cat, id)) : payload(cat, id), (u) => status(t.pcProg(Math.round(u * 100)), "busy"));
      if (/^OK\|/.test(res)) { const q = res.split("|"); q[2] = (q[2] ? q[2] + "," : "") + "FX_CLIP"; res = q.join("|"); }
    } else {
      const P0 = payload(cat, id), ax = !isPR && P0 && P0.cx ? window.FluxAeCx : null; // v6: eklemeden önce özelleştir (js/aecx.js)
      res = String(await evalScript(`Moraj.run(${JSON.stringify(Object.assign(ax ? ax.merge(Object.assign({}, P0)) : P0, extra || {}))})`) || "");
      if (ax && /^OK\|/.test(res)) { const miss = await ax.post(P0, evalScript); if (miss.length) mgtNote = (T().pcx || {}).cxMiss || ""; }
    }
    c.classList.remove("busy"); lastRes = String(res) + (mgtNote ? "|NOT:" + mgtNote : "");
    const parts = res.split("|");
    if (parts[0] === "OK") {
      const w = (parts[2] || "").split(",").filter(Boolean).map((x) => t.warns[x] || (window.FluxMGT && window.FluxMGT.warnText ? window.FluxMGT.warnText(x) : x)); // v5.6: "KOD:sayı"
      if (mgtNote) w.unshift(mgtNote);
      status([t.done(+parts[1])].concat(w).join("  ·  "), w.length ? "warn" : "ok");
      c.classList.add("done"); setTimeout(() => c.classList.remove("done"), 1100);
      S.rec = [cat + ":" + id].concat((S.rec || []).filter((x) => x !== cat + ":" + id)).slice(0, 6); save(); // v6 Ana Sayfa: son kullanılanlar
      ui("added", cat, id);
    } else if (parts[1] === "NOHOST") {
      status(t.noHost, "warn");
    } else {
      let m = t.errors[parts[1]] || parts[1] || res;
      // v5.2: NO_MOD -> modülün tam yükleme hatası (dosya / satır) da gösterilir
      if (parts[1] === "NO_MOD") { const me = (window.FluxHost.modErr || {})[parts[2]] || window.FluxHost.hostErr || ""; parts[2] = parts[2] + ".jsx" + (me ? " — " + me : ""); }
      if (typeof m === "function") m = m(parts[2]);
      status((mgtNote ? mgtNote + "  ·  " : "") + (parts[1] === "EX" || parts[1] === "FX_PARAM" ? `${m} ${parts.slice(2).join("|")}` : m), "err");
    }
  }

  // v5.2: fx.jsx kayıtlı mı (yüklenemediyse Elementler video klip yoluna düşer)
  async function fxNoMod() {
    if (!cep || !window.PRCLIP || !window.PRCLIP.supports("fx", "fx_fire", {})) return false;
    return String(await evalScript("(typeof Moraj === 'object' && Moraj && Moraj.has) ? Moraj.has('fx') : '0'") || "") !== "1";
  }

  // ---------------- v4.9 Premiere hazır klip (js/prclip.js + js/prv-*.js) ----------------
  // Renderer dosyası olmayan tür / öğe eski yolda kalır (yazı: seçili klibe animasyon; konum: PRLOC PNG; şekil/sayaç: AE_ONLY).
  const PC_CATS = ["text", "shape", "counter", "loc", "bg", "overlay", "fx", "el"]; // v5.5 prfx3: arka plan / kaplama hazır klibi (js/prv-bg.js, js/prv-ovl.js)
  const mgtOn = (cat) => isPR && !!window.FluxMGT && window.FluxMGT.cats().indexOf(cat) >= 0 && (cat === "text" ? S.prTextMode : S.prOutMode) === "mgt"; // prmgt
  const pcxOn = (cat, id) => isPR && !!window.FluxPrCust && !mgtOn(cat) && window.FluxPrCust.can(cat, id) && (PC_CATS.indexOf(cat) < 0 || pcOK(cat, id)); // v5.5 prcust
  const pcHas = (cat) => isPR && !!window.PRCLIP && !!window.PRV_R && typeof window.PRV_R[cat] === "function";
  const pcOK = (cat, id) => { if (!pcHas(cat) || PC_CATS.indexOf(cat) < 0) return false; if (cat === "text" && S.prTextMode === "own" && !(window.FluxTypo && window.FluxTypo.isTypo(id))) return false; /* v4.9: seçili klibime uygula */ try { return window.PRCLIP.supports(cat, id, payload(cat, id)); } catch (e) { return false; } };
  let pcInfo = null, pcInfoT = 0;
  async function pcSeq(fresh) {
    if (!fresh && pcInfo && Date.now() - pcInfoT < 5000) return pcInfo;
    await ensureHost();
    const r = String(await evalScript("Moraj.info()") || "");
    if (!/^OK\|/.test(r)) return { err: r || "ERR|NOHOST|" };
    try { pcInfo = JSON.parse(r.slice(3)); pcInfoT = Date.now(); return pcInfo; } catch (e) { return { err: "ERR|EX|" + r }; }
  }
  // Klip süresi: "Oto" = renderer'ın önerdiği; Konum sekmesinde kendi Süre seçimi
  const pcOpts = (cat, I2) => {
    const d = cat === "band" || cat === "fx" || cat === "el" ? 0 : cat === "loc" ? +S.prLocDur || 0 : (S.prClipDur === "auto" ? 0 : +S.prClipDur || 0); // band: süre renderer'da (metin turunun katı)
    return { W: I2.w, H: I2.h, fps: I2.fps, dur: d || undefined, dir: I2.cdir || I2.dir, fmt: S.prClipFmt };
  };
  const fileURL = (p) => "file://" + (p[0] === "/" ? "" : "/") + encodeURI(String(p).replace(/\\/g, "/")).replace(/#/g, "%23").replace(/\?/g, "%3F");
  // Sürükle-bırak: dragstart veriyi EŞZAMANLI ister. Bu yüzden karta basılınca (pointerdown) klip arka planda
  // üretilmeye başlar; dragstart anında dosya hazırsa yolu verilir, değilse kullanıcıdan önce bir kez tıklaması istenir.
  // GERÇEK PREMIERE'DE DOĞRULANACAK: (1) CEP panelinden zaman çizelgesine/proje paneline "com.adobe.cep.dnd.file.0"
  // ile bırakılan dosyanın içe aktarılıp aktarılmadığı (Premiere 15+); (2) Windows'ta text/uri-list biçimi;
  // (3) bırakılan klibin "FLUX Klipler" kutusu yerine kök kutuya düşmesi (beklenen: Premiere'in kendi davranışı).
  function pcReady(c) {
    if (mgtOn(c.dataset.cat)) { const p = window.FluxMGT.pathSync(c.dataset.cat, c.dataset.id); if (p) return { path: p, mgt: true }; } // prmgt: şablon dosyası
    // v5.6 mgtlib: "Şablon varsa şablon" ve özelleştirme yoksa sürüklenen dosya da şablon (.mogrt; değerler Premiere'de yazılamaz)
    if (isPR && window.FluxMGT && window.FluxMGT.decideSync && pcInfo && !payload(c.dataset.cat, c.dataset.id).cx && window.FluxMGT.decideSync(c.dataset.cat, c.dataset.id, pcInfo.w, pcInfo.h) === "mgt") {
      const p = window.FluxMGT.pathSync(c.dataset.cat, c.dataset.id); if (p) return { path: p, mgt: true };
    }
    if (!pcInfo || !window.PRCLIP) return null;
    try { return window.PRCLIP.cached(c.dataset.cat, c.dataset.id, payload(c.dataset.cat, c.dataset.id), pcOpts(c.dataset.cat, pcInfo)); } catch (e) { return null; }
  }
  async function pcPrep(c) {
    if (pcReady(c)) { c.classList.add("pcready"); return; }
    const ap = c._ap, mute = () => c.classList.contains("busy") || c._ap !== ap; // kart bu arada uygulandıysa "eklendi" mesajının üstüne yazılmaz
    const cat = c.dataset.cat, id = c.dataset.id, P = payload(cat, id), I2 = await pcSeq(false);
    if (I2.err) return;
    const t = T();
    const r = await window.PRCLIP.render(cat, id, P, pcOpts(cat, I2), (u) => { if (!mute()) status(t.pcProg(Math.round(u * 100)), "busy"); });
    if (!r.err) { c.classList.add("pcready"); if (!mute()) status(t.pcReady, "ok"); }
    else if (!mute() && !/CLIP_CANCEL/.test(r.err)) {
      const q = r.err.split("|"); let m = t.errors[q[1]] || r.err;
      status(typeof m === "function" ? m(q.slice(2).join("|")) : m, "err");
    }
  }
  function pcDnD(c) {
    c.addEventListener("pointerdown", (e) => { if (e.button !== 0 || e.target.closest(".fav, .vars")) return; pcPrep(c); });
    c.addEventListener("dragstart", (e) => {
      const r = pcReady(c);
      if (!r) { e.preventDefault(); status(T().pcDragFirst, "warn"); return; }
      try {
        e.dataTransfer.effectAllowed = "copy";
        e.dataTransfer.setData("com.adobe.cep.dnd.file.0", r.path);
        e.dataTransfer.setData("text/uri-list", fileURL(r.path));
        e.dataTransfer.setData("text/plain", r.path);
      } catch (x) { }
      c.classList.add("dragging");
    });
    c.addEventListener("dragend", () => c.classList.remove("dragging"));
  }
  // Esc: üretilen klibi iptal et
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && window.PRCLIP && window.PRCLIP.busy()) window.PRCLIP.cancel(); });

  // ---------------- Tık: teknik tarama efekti ----------------
  const drop = (el) => { if (el.parentNode) el.parentNode.removeChild(el); };
  function splash(c, e, strong) {
    if (!strong) return;
    const d = document.createElement("i"); d.className = "scan-fx"; c.appendChild(d); setTimeout(() => drop(d), 800);
  }

  // ---------------- Logo (FLUX: dönence halkası + yazı) ----------------
  const LG = window.FLUX_LOGO;
  // Amblem TEK yol olarak doldurulur (evenodd): ortadaki daire boşluk olarak görünür.
  // Çizgi (stroke) animasyonu için alt yollar ayrı ayrı çizilir.
  const markFill = () => `<path class="mkf" fill-rule="evenodd" d="${LG.mark.d.join(" ")}"/>`;
  const markStroke = (cls) => LG.mark.d.filter((d) => d.length > 30).map((d) => `<path class="${cls || "mks"}" d="${d}" pathLength="1"/>`).join("");
  function logoSVG() {
    if (!LG) return '<span class="wm">FLUX</span>';
    // Amblem 241.71 birim kare, yazı 523.27 x 106.63 (dikeyde ortalı), arada 16.55 boşluk
    const wx = 241.71 + LG.gap, wy = (241.71 - 106.63) / 2;
    return `<svg class="logo" viewBox="0 0 ${(wx + 523.27).toFixed(2)} 241.71" role="img" aria-label="FLUX"><g class="lmark"><g class="spin">${markFill()}</g></g><g transform="translate(${wx.toFixed(2)},${wy.toFixed(2)})"><g class="lword"><path d="${LG.word.d}"/></g></g></svg>`;
  }
  function iconSVG() {
    if (!LG) return "";
    return `<svg class="micon" viewBox="${LG.mark.vb}" aria-hidden="true"><g class="spin">${markFill()}</g></svg>`;
  }
  function renderLogo() {
    const h = logoSVG(), ic = iconSVG(); $$(".logo-slot").forEach((el) => { el.innerHTML = h; }); $$(".icon-slot").forEach((el) => { el.innerHTML = ic; });
  }

  // ---------------- Tema ----------------
  function applyTheme() { document.documentElement.dataset.theme = S.theme; if (window.FluxTone) window.FluxTone.apply(S); ui("theme"); }
  $("#themeBtn").addEventListener("click", () => { S.theme = S.theme === "dark" ? "light" : "dark"; save(); applyTheme(); applySettings(); renderChrome(); });

  // ---------------- Sekme mürekkebi (akışkan gösterge) ----------------
  function moveInk(squish) {
    const on = $(".nv.on"), ink = $("#navInk"); if (!on) return;
    ink.style.top = on.offsetTop + "px"; ink.style.height = on.offsetHeight + "px";
    ink.style.left = on.offsetLeft + "px"; ink.style.width = on.offsetWidth + "px";
    if (squish) { ink.classList.remove("squish"); void ink.offsetWidth; ink.classList.add("squish"); }
  }
  window.addEventListener("resize", () => moveInk(false));

  // ---------------- Ayarlar: arayüz boyutu + tema (renk tek: FLUX lime) ----------------
  const SCALES = { s: 0.85, m: 1, l: 1.15, xl: 1.3 };
  function applySettings() {
    document.body.style.zoom = SCALES[S.uiScale] || 1; ui("size");
    requestAnimationFrame(() => moveInk(false));
  }
  function renderSet() {
    const u = T().ui;
    $("#setTitle").textContent = u.setTitle; $("#setSub").textContent = u.setSub;
    $("#setL1").textContent = u.setScale; $("#setL2").textContent = u.theme;
    $("#setReset").textContent = u.setReset; $("#setClose").textContent = u.setClose;
    $("#setScale").innerHTML = Object.keys(SCALES).map((k) => `<button data-sc="${k}" class="${S.uiScale === k ? "on" : ""}">${u.scales[k]}</button>`).join("");
    $("#setTheme").innerHTML = ["light", "dark"].map((k) => `<button data-th="${k}" class="${S.theme === k ? "on" : ""}">${u[k]}</button>`).join("");
    if (window.FluxTone && $("#setTone")) window.FluxTone.row($("#setTone"), $("#setL12"), S, save);
    const t = T();
    $("#setL3").textContent = t.setLang; $("#setL4").textContent = t.setClick; $("#setL5").textContent = t.setFbL; $("#setFb").textContent = t.setFbB;
    $("#setLang").innerHTML = [["tr", "Türkçe"], ["en", "English"]].map((k) => `<button data-lg="${k[0]}" class="${S.lang === k[0] ? "on" : ""}">${k[1]}</button>`).join("");
    $("#setClick").innerHTML = [["sel", t.clickSel], ["now", t.clickNow]].map((k) => `<button data-cm="${k[0]}" class="${S.clickMode === k[0] ? "on" : ""}">${k[1]}</button>`).join("");
    if ($("#setClipFmt")) { $("#setL6").textContent = t.pcFmt; $("#setClipFmt").innerHTML = [["mov", t.pcMov], ["png", t.pcPng]].map((k) => `<button data-cf="${k[0]}" class="${S.prClipFmt === k[0] ? "on" : ""}">${k[1]}</button>`).join(""); }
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
    else if (b.dataset.lg) { S.lang = b.dataset.lg; save(); render(false); }
    else if (b.dataset.cf) S.prClipFmt = b.dataset.cf === "png" ? "png" : "mov";
    else if (b.dataset.cm) { S.clickMode = b.dataset.cm; if (S.clickMode === "now") { PICK = null; $$(".card.picked").forEach((x) => x.classList.remove("picked")); } renderCTA(); }
    else if (b.id === "setFb") { closeSet(); openFb(); return; }
    else if (b.id === "setReset") { S.uiScale = "m"; S.theme = "dark"; S.clickMode = "sel"; delete S.toneD; delete S.toneL; applyTheme(); renderChrome(); renderCTA(); }
    else return;
    save(); applySettings(); renderSet();
  });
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
    const subject = `FLUX ${CFG.version || ""} · ${u.fbKinds[fbKind]}`;
    const body = `${txt}\n\n---\nFLUX ${CFG.version || ""} · ${host || "Preview"} · ${navigator.platform}`;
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
    $("#pageHead").hidden = S.tab === "home" || S.tab === "start"; $("#navSec").textContent = t.navSec;
    $$("#topnav [data-top]").forEach((b) => { b.textContent = t.tabs[b.dataset.top]; });
    $$(".nv").forEach((b) => { if (MODS.indexOf(b.dataset.tab) < 0 && b.dataset.tab !== "home" && b.dataset.tab !== "fav" && b.dataset.tab !== "maps" && b.dataset.tab !== "tools") b.hidden = true; });
    $$('.nv[data-tab="maps"]').forEach((b) => { b.hidden = isPR; }); // Haritalar yalnız AE
    $$(".app-r em").forEach((x) => { x.textContent = x.parentNode.classList.contains("on") ? t.appOn : t.appOff; });
    $("#shLabel").placeholder = t.btnPh; $("#shLabel").value = S.shLabel || "";
    $("#ctTo").placeholder = t.ctToPh; $("#ctTo").value = S.ctTo || ""; $("#ctLabel").placeholder = t.lblTextPh; $("#ctLabel").value = S.ctLabel || "";
    $("#custLbl").textContent = t.cust; $("#custRead").textContent = t.custRead; $("#custEye").textContent = t.custEye;
    $("#q").placeholder = t.search; $("#empty").textContent = t.noResult;
    $("#locLabel").placeholder = t.lblTextPh; $("#locSub").placeholder = t.lblSubPh;
    $("#locLabel").value = S.locLabel; $("#locSub").value = S.locSub;
    $("#tplText").placeholder = t.tplPh; $("#tplText").value = S.tpl || "";
    $$(".cpick:not([data-k^='map.']):not([data-k^='cust.']):not([data-k^='pc.']):not([data-k^='old.'])").forEach((b) => { $("span", b).textContent = t[b.dataset.lbl]; b.title = t.custom; });
    $("#steps").innerHTML = t.steps.map((s, i) => `<li><em>${i + 1}</em><div><b>${s[0]}</b><p>${s[1]}</p>${i === 0 ? `<button class="btn primary track" id="trackBtn" data-cat="track" data-id="track_camera"><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.5"/><circle cx="10" cy="10" r="1.6"/><path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3"/></svg>${t.trackBtn}</button>` : i === 1 ? `<button class="btn track gnd" id="groundBtn" data-cat="loc" data-id="ground"><svg viewBox="0 0 20 20"><path d="M2 14.5 8 11l10 3.5-6 3.5z"/><path d="M8 11V3.5M8 3.5l3 1.6-3 1.6"/></svg>${t.groundBtn}</button>` : ""}</div></li>`).join("");
    $$(".pane").forEach((p) => { p.classList.toggle("on", p.dataset.pane === S.tab); p.classList.toggle("stagger", !!stagger); });
    $$("[data-t]").forEach((el) => { el.textContent = t[el.dataset.t]; });
    $$("[data-hint]").forEach((el) => { const k = el.dataset.hint; el.innerHTML = (k === "text" && isPR ? (pcHas("text") ? t.pcHintText : t.hint.textPR) : k === "trans" && isPR ? t.hint.transPR : pcHas(k) && t.pcHint && t.pcHint[k] ? t.pcHint[k] : t.hint[k]); });
    const n = $("#prLoc"); n.hidden = !isPR; n.textContent = t.prLoc; $("#steps").hidden = isPR; // v4.8: PR'de kamera takibi adımları yok
    $$(".prOnly").forEach((x) => { x.hidden = !isPR; });
    // v4.9: hazır klip renderer'ı olan sekmelerde "yalnız AE" notu gizlenir, PR klip satırı görünür
    ["shape", "counter", "fx"].forEach((k) => { $$(`[data-pane="${k}"] .notice.prOnly`).forEach((x) => { x.hidden = !isPR || pcHas(k); }); });
    if (window.PRFX3) ["bg", "look", "overlay"].forEach((k) => { $$(`[data-pane="${k}"] .notice.prOnly`).forEach((x) => { x.hidden = true; }); }); // v5.5: Premiere'de çalışıyor (prfx3)
    $$(".pcbar").forEach((x) => { x.hidden = !pcHas(x.dataset.pc); });
    if ($("#pcTpl")) { $("#pcTpl").placeholder = t.tplPh; $("#pcTpl").value = S.tpl || ""; const tc = $("#tplText").closest(".ctl"); if (tc) tc.hidden = pcHas("text"); }
    prTxtSync();
    renderOpts(); renderLists(); renderCTA(); renderBell();
    requestAnimationFrame(moveTopInk);
    if (!$("#fb").hidden) renderFb();
    status(host ? t.ready : t.noHost, host ? "" : "warn");
    requestAnimationFrame(() => moveInk(false));
    if (window.FluxMaps) window.FluxMaps.render(t); // Haritalar (js/maps.js)
    ui("render");
  }
  document.addEventListener("keydown", (e) => { const el = e.target; if ((e.key === "Enter" || e.key === " ") && el && el.matches && el.matches(".nv, #langBtn")) { e.preventDefault(); el.click(); } });
  $("#langBtn").addEventListener("click", () => { S.lang = S.lang === "tr" ? "en" : "tr"; save(); render(false); });
  $$(".nv").forEach((b) => b.addEventListener("click", () => {
    if (S.tab === b.dataset.tab) return;
    S.tab = b.dataset.tab; save(); render(true); moveInk(true); $("#main").scrollTop = 0;
  }));
  // Takip butonu
  document.addEventListener("click", (e) => { const b = e.target.closest("#trackBtn, #groundBtn"); if (b) apply(b); });
  // Etiket alanları (önizlemeler canlı güncellenir)
  $("#tplText").addEventListener("input", (e) => { S.tpl = e.target.value; save(); });
  if ($("#pcTpl")) $("#pcTpl").addEventListener("input", (e) => { S.tpl = e.target.value; $("#tplText").value = S.tpl; save(); });
  ["ctTo", "ctLabel"].forEach((k) => $("#" + k).addEventListener("input", (e) => { S[k] = e.target.value; save(); clearTimeout(lblT); lblT = setTimeout(renderLists, 250); }));
  $("#shLabel").addEventListener("input", (e) => { S.shLabel = e.target.value; save(); clearTimeout(lblT); lblT = setTimeout(() => $$('.card[data-cat="shape"][data-id="sh_subscribe"]').forEach(refreshShape), 120); });
  ["locLabel", "locSub"].forEach((k) => $("#" + k).addEventListener("input", (e) => {
    S[k] = e.target.value; save();
    clearTimeout(lblT); lblT = setTimeout(() => $$('.card[data-cat="loc"]').forEach(refreshLoc), 120);
  }));
  let lblT = 0;
  // Renk seçici (vurgu / kutu / yazı): hazır palet + hex + sistem seçicisi
  let popK = null;
  // Haritalar "Özel" renkleri aynı seçiciyi kullanır: anahtar "map.<renk>" -> window.FluxMaps.getCol / setCol
  const isMapK = (k) => /^map\./.test(k || "") && !!window.FluxMaps;
  const isCustK = (k) => /^cust\./.test(k || "") && !!window.FluxCust; // cust2: Özelleştir renkleri
  const isPcK = (k) => /^pc\./.test(k || "") && !!window.FluxPrCust; // v5.5 prcust: Premiere Özelleştir çekmecesi
  const isOldK = (k) => /^old\./.test(k || ''), oldF = (k) => (custData && custData.f[+k.slice(4)]) || {}; // eski düz Özelleştir listesi
  const colGet = (k) => String((isOldK(k) ? oldF(k).v : isPcK(k) ? window.FluxPrCust.getCol(k) : isCustK(k) ? window.FluxCust.getCol(k) : isMapK(k) ? window.FluxMaps.getCol(k.slice(4)) : k === "pal.cur" ? S.palCur || "#ACDB3C" : S[k]) || "#000000");
  function openPop(btn) {
    const pop = $("#cpop"); if (!pop.hidden) popClose(); popK = btn.dataset.k;
    const cur = colGet(popK), z = parseFloat(document.body.style.zoom) || 1, VW = window.innerWidth / z, VH = window.innerHeight / z;
    pop.innerHTML = window.FluxPick.html(cur, S, popK);
    const r0 = window.FluxPick.rectOf(btn), r = { left: r0.left / z, top: r0.top / z, bottom: r0.bottom / z }; pop.hidden = false;
    const W = pop.offsetWidth, Hh = pop.offsetHeight; let y = r.bottom + 6; if (y + Hh > VH - 6) y = r.top - 6 - Hh >= 6 ? r.top - 6 - Hh : Math.max(6, VH - Hh - 6); // altta yer yoksa üste, orada da yoksa sığdığı yere
    pop.style.left = Math.max(6, Math.min(VW - W - 6, r.left)) + "px"; pop.style.top = y + "px";
    window.FluxPick.open(cur, { S, save, set: setCol, all: palAll });
  }
  function popClose() { const p = $("#cpop"); if (p.hidden) return; p.hidden = true; window.FluxPick.used(colGet(popK).toUpperCase()); }
  // v6 "Renk paletim": seçilen renk bütün kategorilerin vurgu rengi olur
  function palAll(c) { ["txtAcc", "locAcc", "shA", "ctA", "bgA"].forEach((k) => { S[k] = c; }); S.palCur = c; save(); applyVars(); renderLists(); popClose(); status((T().pick6 || {}).done || "", "ok"); }
  let locT = 0;
  const setCol = (c) => {
    if (!/^#[0-9a-fA-F]{6}$/.test(c)) return;
    if (isOldK(popK)) { const b = $(`.cpick[data-k="${popK}"]`); if (b) { $("i", b).style.background = c; b.parentNode.querySelector("code").textContent = c.toUpperCase(); custPush({ dataset: { ci: popK.slice(4) }, value: c, parentNode: b.parentNode }); } return; }
    if (isPcK(popK)) { window.FluxPrCust.setCol(popK, c.toUpperCase()); $$("#cpop .pal button").forEach((b) => b.classList.toggle("on", b.dataset.c === colGet(popK))); return; }
    if (isCustK(popK)) { window.FluxCust.setCol(popK, c.toUpperCase()); $$("#cpop .pal button").forEach((b) => b.classList.toggle("on", b.dataset.c === colGet(popK))); return; }
    if (isMapK(popK)) { window.FluxMaps.setCol(popK.slice(4), c.toUpperCase()); $$("#cpop .pal button").forEach((b) => b.classList.toggle("on", b.dataset.c === colGet(popK))); return; }
    if (popK === "pal.cur") { S.palCur = c.toUpperCase(); save(); return; }
    S[popK] = c.toUpperCase(); save(); applyVars(); if (/^loc/.test(popK)) { clearTimeout(locT); locT = setTimeout(() => $$('.card[data-cat="loc"]').forEach(refreshLoc), 120); } if (window.fx2dRecolor && S.fxCol === "own" && (popK === "fxA" || popK === "fxB")) window.fx2dRecolor(S.fxA, S.fxB); $$("#cpop .pal button").forEach((b) => b.classList.toggle("on", b.dataset.c === S[popK])); };
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".cpick"); if (b) { e.stopPropagation(); if (!$("#cpop").hidden && popK === b.dataset.k) popClose(); else openPop(b); return; }
    const sw = e.target.closest("#cpop .pal button"); if (sw) { setCol(sw.dataset.c); window.FluxPick.sync(sw.dataset.c); return; }
    if (e.target.isConnected && !e.target.closest("#cpop") && !e.target.closest("[data-tool=pal]")) popClose();
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pals] button"); if (!b) return;
    const c = K.palettes.find((x) => x.id === b.dataset.pal).c; S.bgA = c[0]; S.bgB = c[1]; S.bgC = c[2]; save(); applyVars(); b.classList.add("pop");
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "hexIn") { let v = e.target.value.trim(); if (v[0] !== "#") v = "#" + v; setCol(v); if (/^#[0-9a-f]{6}$/i.test(v)) window.FluxPick.sync(v.toUpperCase(), "hex"); }
  });
  // Arama: kartları süz, boş bölümleri gizle
  let backTab = "";
  function filter() {
    const q = ($("#q").value || "").trim().toLocaleLowerCase("tr");
    if (!q && S.tab === "lib" && backTab) { const b = backTab; backTab = ""; goTab(b); return; } // v6: arama silinince gelinen yere dön
    if (q && S.tab !== "lib") backTab = S.tab;
    if (q && S.tab !== "lib") { S.tab = "lib"; libCat = "all"; render(false); }
    document.body.classList.toggle("gsearch", !!q && S.tab === "lib");
    if (q && S.tab === "lib") $$("[data-list=all] .msec").forEach((m) => { m.hidden = false; });
    const pane = S.tab === "home" || S.tab === "start" ? $("[data-list=feat]") : $(`.pane[data-pane="${S.tab}"]`); if (!pane) return;
    let any = false;
    $$(".grid", pane).forEach((g) => {
      let n = 0;
      $$(".card", g).forEach((c) => { const hit = !q || c.dataset.q.indexOf(q) >= 0; c.hidden = !hit; if (hit) n++; });
      g.hidden = !n; const h = g.previousElementSibling; if (h && h.classList.contains("sec")) h.hidden = !n;
      if (n) any = true;
    });
    $("#empty").hidden = any || S.tab === "tools" || S.tab === "maps" || S.tab === "subs";
    document.body.classList.toggle("searching", !!q);
    if (!q && S.tab === "lib") libFilter();
    ui("filter");
  }
  $("#q").addEventListener("input", filter);
  $("#q").addEventListener("keydown", (e) => { if (e.key === "Escape") { e.target.value = ""; filter(); e.target.blur(); } });
  document.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName) || "";
    if (e.key === "/" && !/INPUT|TEXTAREA/.test(tag) && $("#fb").hidden) { e.preventDefault(); $("#q").focus(); }
    if (/INPUT|TEXTAREA/.test(tag)) return;
    const i = "123456789".indexOf(e.key); if (i >= 0 && !e.ctrlKey && !e.metaKey && $("#fb").hidden) $$(".nv").filter((n) => !n.hidden)[i].click();
  });

  // ---------------- Arka plan: aurora + dönen amblem ----------------
  function jField() {
    const el = $("#jfield"); if (!el || !LG) return;
    // v4.4: ızgara yok — yumuşak aurora + sağa sola dönen kontur amblem (gecikmeli kopyalarla hareket bulanıklığı)
    const mk = (k) => `<svg class="fbig fb${k}" viewBox="${LG.mark.vb}" aria-hidden="true">${markStroke("fb")}</svg>`;
    el.innerHTML = `<div class="aur"><i></i><i></i><i></i></div><div class="fspin">${mk(3)}${mk(2)}${mk(1)}${mk(0)}</div>`;
  }

  // ---------------- v5.5 Reklam bandı (js/prv-band.js): kendi sekmesi Yazı'nın ardından, Premiere hazır klip türü ----------------
  if (K.band) {
    LIB.band = () => K.band || [];
    if (TABS.indexOf("band") < 0) TABS.push("band");
    if (MODS.indexOf("band") < 0) MODS.splice(MODS.indexOf("text") + 1, 0, "band");
    if (PC_CATS.indexOf("band") < 0) PC_CATS.push("band");
    try { if (JSON.parse(localStorage.getItem("moraj.v3") || "{}").tab === "band" && S.tab === "start" && S.flux43) S.tab = "band"; } catch (e) { }
  }

  // ---------------- Başlat ----------------
  const hb = $("#hostBadge");
  hb.textContent = { AEFT: "After Effects", PPRO: "Premiere Pro" }[host] || "Preview";
  hb.classList.add(host ? host.toLowerCase() : "none");
  $("#appAbbr").textContent = { AEFT: "Ae", PPRO: "Pr" }[host] || "Fx"; $("#appChip").classList.add(host ? host.toLowerCase() : "none");
  $("#ver").textContent = "v" + (CFG.version || "");
  applyTheme(); applySettings(); renderLogo(); jField(); fillMI(); applyVars(); buildKeyframes(); render(true); ensureHost();
  const sp = $("#splash");
  const hideSplash = () => { if (sp) drop(sp); moveInk(false); };
  if (sp) {
    const fast = (window.FluxSwitch && window.FluxSwitch.fast) || /[?&]nosplash/.test(location.search) || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (fast || !window.FluxIntro) setTimeout(hideSplash, 0); else window.FluxIntro.play(sp, hideSplash);
  }
})();
