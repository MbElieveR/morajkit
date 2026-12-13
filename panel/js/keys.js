/* FLUX — Keyframe Animasyonları (yalnız After Effects)
 * Hazır giriş / çıkış / vurgu animasyonları: kullanıcı keyframe seçmez; katmanı seçer, efekti seçer, Uygula'ya basar.
 * FLUX keyframe'leri kendisi oluşturur (host: jsx/keys.jsx, P.cat "keys"). Kart önizlemeleri AYNI iz verisinden
 * CSS @keyframes olarak üretilir: önizleme = AE'deki hareket.
 * Gelişmiş bölüm: seçili keyframe'lere yalnız hız eğrisi (sürüklenebilir bezier), ters çevir, eşit dağıt, kademelendir.
 */
(function (root) {
  "use strict";

  // ---------------- Hız eğrileri: cubic-bezier(x1, y1, x2, y2) ----------------
  const CURVES = [
    ["soft", [0.33, 0, 0.67, 1]],
    ["strong", [0.75, 0, 0.25, 1]],
    ["out", [0.1, 0.6, 0.25, 1]],
    ["in", [0.7, 0, 0.9, 0.4]],
    ["glide", [0.15, 0, 0, 1]],
    ["snap", [0.9, 0, 0.1, 1]],
    ["back", [0.4, -0.35, 0.6, 1]],
    ["over", [0.3, 0, 0.35, 1.35]],
    ["lin", [1 / 3, 1 / 3, 2 / 3, 2 / 3]]
  ];
  const CV = {}; CURVES.forEach((c) => { CV[c[0]] = c[1]; });
  // Ön ayarların iç parçaları için sabit eğriler ("C" = kullanıcının seçtiği eğri)
  const BZ = {
    S: [0.37, 0, 0.63, 1],          // tepe noktası: yumuşak dur-dön
    O: [0.2, 0.6, 0.35, 1],         // hızlı başla, yavaşla (opaklık)
    G1: [1 / 3, 0, 2 / 3, 1 / 3],   // yerçekimi: hızlanarak düş (t²)
    G2: [1 / 3, 2 / 3, 2 / 3, 1],   // yerçekimi: yavaşlayarak yüksel
    L: [1 / 3, 1 / 3, 2 / 3, 2 / 3] // doğrusal
  };

  // ---------------- Ön ayar kütüphanesi ----------------
  // İz: { p: op|pos|sc|rot|blur|wipe, ax: x|y, k: [[zaman 0-1, değer]...], e: [parça eğrisi...] }
  //  op: opaklık çarpanı · pos: unit "dist" iken kare oranı (Mesafe %), "pow" iken 1080p piksel × Şiddet
  //  sc: ölçek çarpanı (1 = dinlenme; Şiddet farkı büyütür) · rot: derece × Şiddet · blur: 1080p piksel × Şiddet · wipe: 0 gizli → 1 açık
  // Giriş izleri "dinlenme" (1) hâline varır. Çıkış: zaman aynalanır (flip: yön korunur, hareket aynı yöne devam eder) ya da "out" ile özel.
  const op = (t, e) => ({ p: "op", k: [[0, 0], [t, 1]], e: [e || "O"] });
  const PRESETS = [
    { id: "fade", g: "io", dur: 0.6, curve: "soft", tr: [{ p: "op", k: [[0, 0], [1, 1]], e: ["C"] }] },
    { id: "up", g: "io", dur: 0.7, curve: "glide", unit: "dist", amt: 12, flip: true, tr: [{ p: "pos", ax: "y", k: [[0, 1], [1, 0]], e: ["C"] }, op(0.45)] },
    { id: "down", g: "io", dur: 0.7, curve: "glide", unit: "dist", amt: 12, flip: true, tr: [{ p: "pos", ax: "y", k: [[0, -1], [1, 0]], e: ["C"] }, op(0.45)] },
    { id: "left", g: "io", dur: 0.7, curve: "glide", unit: "dist", amt: 15, flip: true, tr: [{ p: "pos", ax: "x", k: [[0, -1], [1, 0]], e: ["C"] }, op(0.45)] },
    { id: "right", g: "io", dur: 0.7, curve: "glide", unit: "dist", amt: 15, flip: true, tr: [{ p: "pos", ax: "x", k: [[0, 1], [1, 0]], e: ["C"] }, op(0.45)] },
    { id: "pop", g: "io", dur: 0.6, curve: "out", unit: "pow", amt: 100, tr: [{ p: "sc", k: [[0, 0], [0.55, 1.12], [0.8, 0.97], [1, 1]], e: ["C", "S", "S"] }, op(0.25)] },
    { id: "shrink", g: "io", dur: 0.7, curve: "glide", unit: "pow", amt: 100, tr: [{ p: "sc", k: [[0, 1.6], [1, 1]], e: ["C"] }, op(0.5)] },
    { id: "bounce", g: "io", dur: 0.9, curve: "soft", unit: "pow", amt: 100, tr: [{ p: "sc", k: [[0, 0.3], [0.35, 1.1], [0.55, 0.9], [0.72, 1.04], [0.87, 0.98], [1, 1]], e: ["C", "S", "S", "S", "S"] }, op(0.25)] },
    { id: "elastic", g: "io", dur: 1.1, curve: "out", unit: "pow", amt: 100, tr: [{ p: "sc", k: [[0, 0], [0.28, 1.22], [0.46, 0.88], [0.62, 1.07], [0.77, 0.96], [0.9, 1.015], [1, 1]], e: ["C", "S", "S", "S", "S", "S"] }, op(0.15)] },
    { id: "spin", g: "io", dur: 0.8, curve: "out", unit: "pow", amt: 100, tr: [{ p: "rot", k: [[0, -180], [1, 0]], e: ["C"] }, { p: "sc", k: [[0, 0.2], [1, 1]], e: ["C"] }, op(0.4)] },
    { id: "blur", g: "io", dur: 0.7, curve: "soft", unit: "pow", amt: 100, tr: [{ p: "blur", k: [[0, 40], [1, 0]], e: ["C"] }, { p: "sc", k: [[0, 1.06], [1, 1]], e: ["C"] }, op(0.6)] },
    {
      id: "drop", g: "io", dur: 1.0, curve: "in", unit: "dist", amt: 35,
      tr: [{ p: "pos", ax: "y", k: [[0, -1], [0.45, 0], [0.62, -0.14], [0.78, 0], [0.88, -0.04], [1, 0]], e: ["C", "G2", "G1", "G2", "G1"] }, op(0.12)],
      out: [{ p: "pos", ax: "y", k: [[0, 0], [0.22, -0.05], [1, 1]], e: ["S", "C"] }, { p: "op", k: [[0.75, 1], [1, 0]], e: ["L"] }]
    },
    { id: "swing", g: "io", dur: 1.2, curve: "soft", unit: "pow", amt: 100, anchor: "t", tr: [{ p: "rot", k: [[0, 70], [0.3, -35], [0.5, 18], [0.68, -8], [0.84, 3], [1, 0]], e: ["C", "S", "S", "S", "S"] }, op(0.15)] },
    { id: "wipe", g: "io", dur: 0.8, curve: "strong", tr: [{ p: "wipe", k: [[0, 0], [1, 1]], e: ["C"] }] },
    // Vurgu: dinlenmeden başlar, dinlenmeye döner
    { id: "pulse", g: "em", dur: 0.8, curve: "soft", unit: "pow", amt: 100, tr: [{ p: "sc", k: [[0, 1], [0.25, 1.12], [0.5, 1], [0.75, 1.08], [1, 1]], e: ["C", "S", "C", "S"] }] },
    { id: "shake", g: "em", dur: 0.9, curve: "soft", unit: "pow", amt: 100, tr: [{ p: "rot", k: [[0, 0], [0.14, -8], [0.28, 7], [0.42, -5], [0.56, 3.5], [0.7, -2], [0.85, 1], [1, 0]], e: ["C", "S", "S", "S", "S", "S", "S"] }] },
    { id: "jump", g: "em", dur: 0.8, curve: "out", unit: "pow", amt: 100, tr: [{ p: "pos", ax: "y", k: [[0, 0], [0.4, -90], [0.7, 0], [0.85, -18], [1, 0]], e: ["C", "G1", "G2", "G1"] }] },
    { id: "jitter", g: "em", dur: 0.6, curve: "lin", unit: "pow", amt: 100, tr: [{ p: "pos", ax: "x", k: [[0, 0], [0.1, -14], [0.2, 12], [0.3, -12], [0.4, 10], [0.5, -8], [0.6, 6], [0.7, -4], [0.8, 3], [0.9, -1], [1, 0]], e: ["C", "C", "C", "C", "C", "C", "C", "C", "C", "C"] }] }
  ];
  const byId = (id) => PRESETS.find((p) => p.id === id);
  const AMT = { dist: [2, 100, 1, "%"], pow: [20, 200, 5, "%"] };

  // ---------------- İz çözümleme (önizleme ve host aynı veriyi kullanır) ----------------
  const mirB = (b) => [1 - b[2], 1 - b[3], 1 - b[0], 1 - b[1]];
  const segB = (name, user) => (name === "C" ? user : BZ[name] || BZ.L).slice();
  // mode: "in" | "out" | "em"; user: kullanıcının bezier'i
  function tracksFor(P, mode, user) {
    const u = user || CV[P.curve] || CV.soft;
    if (mode === "out" && P.out) return P.out.map((t) => ({ p: t.p, ax: t.ax, k: t.k.map((q) => q.slice()), b: t.e.map((n) => segB(n, u)) }));
    if (mode === "out") {
      return P.tr.map((t) => ({
        p: t.p, ax: t.ax,
        k: t.k.slice().reverse().map((q) => [+(1 - q[0]).toFixed(4), t.p === "pos" && P.flip ? -q[1] : q[1]]),
        b: t.e.slice().reverse().map((n) => mirB(segB(n, u)))
      }));
    }
    return P.tr.map((t) => ({ p: t.p, ax: t.ax, k: t.k.map((q) => q.slice()), b: t.e.map((n) => segB(n, u)) }));
  }
  // Eski Akıllı Keyframe işlemleri (jsx/expr.jsx, cat "expr"): yalnız geriye uyumluluk / eski testler için.
  // expr.jsx'teki eski keyframe kodu temizlenince bu da kaldırılacak.
  const LEGACY = ["ease", "char", "reverse", "scale", "spread", "align", "stagger"];
  function legacy(op, S) {
    const P = { cat: "expr", id: "keys_" + op, op };
    if (op === "ease") { if (S.interp) P.interp = S.interp; else P.bez = (S.bez || CV.soft).slice(); }
    if (op === "char") Object.assign(P, { kind: S.kind, amt: S.amt, dur: S.dur, delay: S.delay, method: S.method });
    if (op === "scale") { if (S.scaleDur !== undefined) P.dur = S.scaleDur; else P.factor = S.factor; }
    if (op === "stagger") { P.frames = S.frames; P.order = S.order; }
    return P;
  }
  function payload(id, st) {
    const P = byId(id);
    if (!P) return LEGACY.indexOf(id) >= 0 ? legacy(id, st || {}) : null;
    const user = (st.curve && CV[st.curve]) || CV[P.curve];
    const mode = P.g === "em" ? "em" : (st.mode || "in");
    const out = {
      cat: "keys", id: "anim_" + id, op: "anim", mode, dur: +st.dur || P.dur, unit: P.unit || "pow", amt: P.unit ? +st.amt : 100,
      anchor: P.anchor || "c", pre: st.pre !== false, group: !!st.group, stag: Math.max(0, Math.round(+st.stag || 0)), mb: true
    };
    if (mode === "em") out.tem = tracksFor(P, "em", user);
    if (mode === "in" || mode === "both") out.tin = tracksFor(P, "in", user);
    if (mode === "out" || mode === "both") out.tout = tracksFor(P, "out", user);
    return out;
  }
  function advPayload(op, S) {
    const P = { cat: "keys", id: "keys_" + op, op };
    if (op === "ease") { if (S.interp) P.interp = S.interp; else P.bez = S.bez.slice(); }
    if (op === "stagger") P.frames = S.frames;
    return P;
  }

  // ---------------- Örnekleme ----------------
  function bez(b, t) {
    const u = 1 - t;
    return [3 * u * u * t * b[0] + 3 * u * t * t * b[2] + t * t * t, 3 * u * u * t * b[1] + 3 * u * t * t * b[3] + t * t * t];
  }
  // x -> y (Newton + ikiye bölme)
  function bezY(b, x) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const q = bez(b, t), u = 1 - t, dx = 3 * u * u * b[0] + 6 * u * t * (b[2] - b[0]) + 3 * t * t * (1 - b[2]);
      if (Math.abs(q[0] - x) < 1e-5) return q[1];
      if (Math.abs(dx) < 1e-6) break;
      t = Math.min(1, Math.max(0, t - (q[0] - x) / dx));
    }
    let lo = 0, hi = 1;
    for (let i = 0; i < 30; i++) { t = (lo + hi) / 2; if (bez(b, t)[0] < x) lo = t; else hi = t; }
    return bez(b, t)[1];
  }
  function trackAt(tr, u) {
    const k = tr.k;
    if (u <= k[0][0]) return k[0][1];
    for (let i = 0; i + 1 < k.length; i++) {
      if (u <= k[i + 1][0]) { const x = (u - k[i][0]) / Math.max(1e-6, k[i + 1][0] - k[i][0]); return k[i][1] + (k[i + 1][1] - k[i][1]) * bezY(tr.b[i], x); }
    }
    return k[k.length - 1][1];
  }
  // Önizleme durumu: sahne = 1920×1080 kare; nesne ortada (x %30-70)
  function stateAt(tracks, u, P, amt) {
    const s = { x: 0, y: 0, sc: 1, rot: 0, op: 1, blur: 0, wipe: 1 };
    const A = P.unit === "pow" ? amt / 100 : 1;
    for (const tr of tracks) {
      const v = trackAt(tr, u);
      if (tr.p === "op") s.op = Math.max(0, Math.min(1, v));
      else if (tr.p === "sc") s.sc = Math.max(0, 1 + (v - 1) * A);
      else if (tr.p === "rot") s.rot = v * A;
      else if (tr.p === "blur") s.blur = Math.max(0, v * A);
      else if (tr.p === "wipe") s.wipe = Math.max(0, Math.min(1, v));
      else if (tr.p === "pos") {
        const f = P.unit === "dist" ? v * amt / 100 : v * A / 1080 * 2;
        if (tr.ax === "y") s.y = f; else s.x = f;
      }
    }
    return s;
  }
  function css(s, blurK) {
    const R = 100 - (30 + 40 * s.wipe);
    return `transform:translate(${(s.x * 100).toFixed(2)}%,${(s.y * 100).toFixed(2)}%) rotate(${s.rot.toFixed(2)}deg) scale(${s.sc.toFixed(4)});opacity:${s.op.toFixed(3)};filter:blur(${(s.blur * blurK).toFixed(2)}px);clip-path:inset(0 ${R.toFixed(2)}% 0 0)`;
  }
  // Döngü: giriş → bekle → (çıkış) → boşluk. Dönüş: @keyframes gövdesi + toplam süre
  function loopCSS(P, mode, user, dur, amt, blurK) {
    const parts = [], HOLD = 0.9, GAP = 0.35;
    const tin = tracksFor(P, "in", user), tout = tracksFor(P, "out", user), tem = tracksFor(P, "em", user);
    const anim = (tracks) => ({ d: dur, a: true, f: (u) => stateAt(tracks, u, P, amt) });
    const still = (d, tracks, u) => ({ d, f: () => stateAt(tracks, u, P, amt) });
    if (mode === "em") parts.push(still(0.45, tem, 0), anim(tem), still(0.45, tem, 1));
    else if (mode === "out") parts.push(still(0.7, tout, 0), anim(tout), still(GAP + 0.15, tout, 1));
    else if (mode === "both") parts.push(anim(tin), still(HOLD * 0.7, tin, 1), anim(tout), still(GAP, tout, 1));
    else parts.push(anim(tin), still(HOLD, tin, 1), still(GAP, tin, 0));
    const tot = parts.reduce((a, p) => a + p.d, 0);
    let t = 0, body = "";
    for (const p of parts) {
      const n = p.a ? Math.max(12, Math.round(p.d * 50)) : 1;
      for (let i = 0; i <= n; i++) {
        const u = i / n, pc = ((t + u * p.d) / tot) * 100;
        body += `${(i === 0 && t > 0 ? pc + 0.01 : pc).toFixed(3)}%{${css(p.f(u), blurK)}}`;
      }
      t += p.d;
    }
    return { body, tot };
  }
  // Eski "Hareket karakteri" önizleme yardımcıları: arayüzde kullanılmaz; eski testler için (expr.jsx temizliğiyle kaldırılacak)
  const KINDS = ["smooth", "overshoot", "elastic", "bounce"];
  const TAIL = {
    overshoot: [[0.42, 1], [1, 0]],
    elastic: [[0.2, 1], [0.42, -0.55], [0.63, 0.28], [0.82, -0.12], [1, 0]],
    bounce: [[0.28, -1], [0.52, 0], [0.7, -0.38], [0.84, 0], [0.93, -0.12], [1, 0]]
  };
  function charPts(kind, amt) {
    const A = Math.max(0, Math.min(100, amt)) / 100 * 0.35, inf = 0.15 + 0.7 * amt / 100, pts = [];
    const main = kind === "smooth" ? 1 : 0.62, b = kind === "smooth" ? [inf, 0, 1 - inf, 1] : [inf, 0, 0.85, 1];
    for (let i = 0; i <= 40; i++) { const q = bez(b, i / 40); pts.push([q[0] * main, q[1]]); }
    if (kind !== "smooth") {
      const tl = [[0, 0]].concat(TAIL[kind]);
      for (let j = 1; j < tl.length; j++) {
        const a = tl[j - 1], c = tl[j];
        for (let s = 1; s <= 10; s++) { const u = s / 10, e = (1 - Math.cos(u * Math.PI)) / 2; pts.push([main + (1 - main) * (a[0] + (c[0] - a[0]) * u), 1 + (a[1] + (c[1] - a[1]) * e) * A]); }
      }
    }
    return pts;
  }
  const api = { CURVES, BZ, PRESETS, KINDS, TAIL, charPts, tracksFor, payload, advPayload, bez, bezY, trackAt, stateAt, loopCSS };
  if (typeof window === "undefined" && typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  // ---------------- Panel arayüzü ----------------
  const doc = root.document;
  const $ = (s, r) => (r || doc).querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const lang = () => { try { return JSON.parse(localStorage.getItem("moraj.v3") || "{}").lang === "en" ? "en" : "tr"; } catch (e) { return "tr"; } };
  const L = () => ((root.I18N && root.I18N[lang()] && root.I18N[lang()].keys2) || (root.I18N && root.I18N.tr && root.I18N.tr.keys2) || { names: {}, curves: {}, tabs: {}, modes: {} });
  const SKEY = "flux.keys2";
  const S = Object.assign({ tab: "in", mode: "in", io: "up", em: "pulse", dur: 0.7, amt: 12, curve: "glide", pre: true, group: false, stag: 0, adv: false, bez: CV.soft.slice(), bcurve: "soft", frames: 3 },
    (() => { try { return JSON.parse(localStorage.getItem(SKEY) || "{}"); } catch (e) { return {}; } })());
  const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { } };
  const cur = () => byId(S.tab === "em" ? S.em : S.io) || PRESETS[0];
  const nameOf = (P, mode) => { const n = L().names[P.id]; return Array.isArray(n) ? n[mode === "out" ? 1 : 0] : (n || P.id); };
  function pick(id) {
    const P = byId(id); if (!P) return;
    if (P.g === "em") S.em = id; else S.io = id;
    S.dur = P.dur; S.curve = P.curve; if (P.unit) S.amt = P.amt;
    save();
  }

  // Kart önizlemeleri: tek <style>, her ön ayar × yön
  function cardCSS() {
    let out = "";
    for (const P of PRESETS) {
      const modes = P.g === "em" ? ["em"] : ["in", "out"];
      for (const m of modes) {
        const r = loopCSS(P, m, CV[P.curve], P.dur, P.amt || 100, 0.06);
        // durağan kart: hareketin ortasından bir poz (kartlar birbirinden ayırt edilsin); üzerine gelince tüm döngü oynar
        const pose = m === "em" ? 0.45 + P.dur * 0.3 : m === "out" ? 0.7 + P.dur * 0.5 : P.dur * 0.42;
        out += `@keyframes ka-${P.id}-${m}{${r.body}}.ka-card[data-id="${P.id}"][data-m="${m}"]{--kad:${r.tot.toFixed(2)}s;--kpd:-${pose.toFixed(3)}s}`;
      }
    }
    return out;
  }
  let liveN = 0;
  function liveCSS() {
    const P = cur(), m = P.g === "em" ? "em" : S.mode, user = CV[S.curve] || CV[P.curve];
    const r = loopCSS(P, m, user, +S.dur, P.unit ? +S.amt : 100, 0.11);
    liveN = (liveN + 1) % 2;
    const st = $("#kaLive"); if (st) st.textContent = `@keyframes ka-live${liveN}{${r.body}}`;
    const w = $("#kaStage .ka-w"); if (w) { w.style.animation = `ka-live${liveN} ${r.tot.toFixed(2)}s linear infinite`; w.style.transformOrigin = P.anchor === "t" ? "50% 32%" : "50% 50%"; }
  }
  function miniSVG(b) {
    const d = [];
    for (let i = 0; i <= 24; i++) { const q = bez(b, i / 24); d.push((i ? "L" : "M") + (3 + q[0] * 30).toFixed(1) + "," + (27 - q[1] * 18).toFixed(1)); }
    return `<svg viewBox="0 0 36 32"><path d="${d.join(" ")}"/></svg>`;
  }
  const obj = () => `<i class="ka-obj"><b></b><s></s></i>`;
  function card(P, m) {
    const on = (P.g === "em" ? S.em : S.io) === P.id;
    return `<button type="button" class="ka-card${on ? " on" : ""}" data-id="${P.id}" data-m="${m}" style="--kan:ka-${P.id}-${m}" title="${esc(nameOf(P, m))}">
      <span class="ka-pv"><span class="ka-w"${P.anchor === "t" ? ' style="transform-origin:50% 32%"' : ""}>${obj()}</span></span><span class="ka-nm">${esc(nameOf(P, m))}</span></button>`;
  }
  function seg(name, opts, curV) { return `<div class="ka-seg" data-seg="${name}">${opts.map((o) => `<button type="button" class="${o[0] === curV ? "on" : ""}" data-v="${o[0]}">${esc(o[1])}</button>`).join("")}</div>`; }
  function amtLabel(P) { return P.unit ? `${Math.round(S.amt)}${AMT[P.unit][3]}` : ""; }

  // ---------------- Gelişmiş: sürüklenebilir eğri ----------------
  const W = 220, Hh = 150, PADX = 18, PADY = 34;
  const sx = (x) => PADX + x * (W - 2 * PADX), sy = (y) => Hh - PADY - y * (Hh - 2 * PADY);
  function curveSVG() {
    const b = S.bez, d = [];
    for (let i = 0; i <= 48; i++) { const q = bez(b, i / 48); d.push((i ? "L" : "M") + sx(q[0]).toFixed(1) + "," + sy(q[1]).toFixed(1)); }
    return `<svg class="ka-svg" id="kaSvg" viewBox="0 0 ${W} ${Hh}">
      <rect class="ka-box" x="${sx(0)}" y="${sy(1)}" width="${sx(1) - sx(0)}" height="${sy(0) - sy(1)}"/>
      <path class="ka-hl" d="M${sx(0)},${sy(0)} L${sx(b[0])},${sy(b[1])} M${sx(1)},${sy(1)} L${sx(b[2])},${sy(b[3])}"/>
      <path class="ka-cv" d="${d.join(" ")}"/>
      <circle class="ka-end" cx="${sx(0)}" cy="${sy(0)}" r="3"/><circle class="ka-end" cx="${sx(1)}" cy="${sy(1)}" r="3"/>
      <circle class="ka-h" data-h="0" cx="${sx(b[0])}" cy="${sy(b[1])}" r="6"/><circle class="ka-h" data-h="1" cx="${sx(b[2])}" cy="${sy(b[3])}" r="6"/>
    </svg>`;
  }
  function advHTML(T) {
    const b = S.bez;
    return `<details class="ka-adv" id="kaAdv"${S.adv ? " open" : ""}><summary><svg viewBox="0 0 20 20"><path d="m8 5 5 5-5 5"/></svg>${esc(T.adv)}</summary>
      <p class="ka-note">${esc(T.advSub)}</p>
      <div class="ka-curve">
        <div class="ka-cvbox">${curveSVG()}</div>
        <div class="ka-side">
          <div class="ka-presets">${CURVES.map((c) => `<button type="button" class="ka-pre${S.bcurve === c[0] ? " on" : ""}" data-bc="${c[0]}" title="${esc(T.curves[c[0]] || c[0])}">${miniSVG(c[1])}<small>${esc(T.curves[c[0]] || c[0])}</small></button>`).join("")}</div>
          <div class="ka-num">${["x1", "y1", "x2", "y2"].map((k, i) => `<label><span>${k}</span><input class="inp" type="number" step="0.05" data-bz="${i}" value="${(+b[i]).toFixed(2)}"></label>`).join("")}</div>
        </div>
      </div>
      <p class="ka-inf">${esc(T.influence)}: <b>${Math.round(b[0] * 100)}%</b> / <b>${Math.round((1 - b[2]) * 100)}%</b></p>
      <div class="ka-row"><button type="button" class="btn ghost" data-adv="linear">${esc(T.linear)}</button><button type="button" class="btn ghost" data-adv="hold">${esc(T.hold)}</button><button type="button" class="btn primary" data-adv="ease">${esc(T.applyEase)}</button></div>
      <div class="ka-row ka-tools">
        <button type="button" class="ka-tool" data-adv="reverse"><svg viewBox="0 0 20 20"><path d="M4 7h11l-3-3M16 13H5l3 3"/></svg><span>${esc(T.reverse)}</span></button>
        <button type="button" class="ka-tool" data-adv="spread"><svg viewBox="0 0 20 20"><path d="M3 10h14"/><path d="M4 7v6M10 7v6M16 7v6"/></svg><span>${esc(T.spread)}</span></button>
      </div>
      <div class="ka-row ka-stag2"><span>${esc(T.stagger)}</span><input class="inp" type="number" min="0" step="1" data-k="frames" value="${S.frames}"><small>${esc(T.frames)}</small><button type="button" class="btn ghost" data-adv="stagger">${esc(T.go)}</button></div>
    </details>`;
  }

  function render() {
    const M = $("#kaModal"); if (!M) return;
    const T = L(), P = cur(), em = P.g === "em", m = em ? "em" : (S.tab === "out" ? "out" : "in");
    $("#kaTitle", M).textContent = T.title || "Keyframe";
    $("#kaSub", M).textContent = T.sub || "";
    $("#kaTabs", M).innerHTML = ["in", "em", "out"].map((t) => `<button type="button" role="tab" class="${S.tab === t ? "on" : ""}" data-tab="${t}"><svg viewBox="0 0 20 20">${t === "in" ? '<path d="M3 10h10m-4-4 4 4-4 4"/><path d="M16 4v12"/>' : t === "out" ? '<path d="M4 4v12"/><path d="M7 10h10m-4-4 4 4-4 4"/>' : '<path d="M10 3v3M10 14v3M3 10h3M14 10h3"/><circle cx="10" cy="10" r="2.4"/>'}</svg>${esc(T.tabs[t] || t)}</button>`).join("");
    const list = PRESETS.filter((p) => (S.tab === "em" ? p.g === "em" : p.g === "io"));
    const amtRow = P.unit ? `<label class="ka-sl"><span>${esc(P.unit === "dist" ? T.dist : T.pow)}</span><input type="range" min="${AMT[P.unit][0]}" max="${AMT[P.unit][1]}" step="${AMT[P.unit][2]}" data-k="amt" value="${S.amt}"><b data-o="amt">${amtLabel(P)}</b></label>` : "";
    $("#kaBody", M).innerHTML = `
      <div class="ka-main">
        <div class="ka-grid" role="listbox">${list.map((p) => card(p, m)).join("")}</div>
        <aside class="ka-opts">
          <div class="ka-stage" id="kaStage"><span class="ka-w">${obj()}</span></div>
          <h3 class="ka-pn">${esc(nameOf(P, em ? "in" : S.mode === "out" ? "out" : "in"))}${!em && S.mode === "both" ? ` <small>+ ${esc(nameOf(P, "out"))}</small>` : ""}</h3>
          ${em ? `<p class="ka-note">${esc(T.emHint)}</p>` : `<div class="ka-f"><span>${esc(T.mode)}</span>${seg("mode", [["in", T.modes.in], ["both", T.modes.both], ["out", T.modes.out]], S.mode)}</div>`}
          <label class="ka-sl"><span>${esc(T.dur)}</span><input type="range" min="0.2" max="3" step="0.05" data-k="dur" value="${S.dur}"><b data-o="dur">${(+S.dur).toFixed(2)} s</b></label>
          ${amtRow}
          <div class="ka-f ka-cvs"><span>${esc(T.curve)}</span><div class="ka-chips">${CURVES.map((c) => `<button type="button" class="ka-chip${S.curve === c[0] ? " on" : ""}" data-cv="${c[0]}" title="${esc(T.curves[c[0]] || c[0])}">${miniSVG(c[1])}<small>${esc(T.curves[c[0]] || c[0])}</small>${P.curve === c[0] ? `<i class="ka-def" title="${esc(T.def)}"></i>` : ""}</button>`).join("")}</div></div>
          <div class="ka-chk">
            <label><input type="checkbox" data-c="pre"${S.pre ? " checked" : ""}><span>${esc(T.pre)}</span></label>
            <small>${esc(T.preHint)}</small>
            <label class="${S.pre ? "" : "off"}"><input type="checkbox" data-c="group"${S.group ? " checked" : ""}${S.pre ? "" : " disabled"}><span>${esc(T.group)}</span></label>
            <label class="ka-stg${S.pre && S.group ? " off" : ""}"><span>${esc(T.stag)}</span><input class="inp" type="number" min="0" max="60" step="1" data-k="stag" value="${S.stag}"><small>${esc(T.frames)}</small></label>
          </div>
        </aside>
      </div>
      ${advHTML(T)}`;
    $("#kaGoTx", M).textContent = T.apply || "Apply";
    $("#kaHint", M).textContent = em ? T.hint : T.ioHint;
    liveCSS();
  }

  // ---------------- Çalıştırıcı (main.js köprüsü: window.FluxHost) ----------------
  async function run(P) {
    const Hh = root.FluxHost, t = (root.I18N && root.I18N[lang()]) || {};
    if (!Hh || !Hh.cep) return { ok: false, kind: "warn", msg: L().noHost || t.noHost || "After Effects" };
    await Hh.ensureHost();
    const res = String(await Hh.evalScript(`Moraj.run(${JSON.stringify(P)})`) || ""), parts = res.split("|");
    if (parts[0] === "OK") {
      const w = (parts[2] || "").split(",").filter(Boolean).map((x) => (t.warns && t.warns[x]) || x);
      return { ok: true, kind: w.length ? "warn" : "ok", msg: [t.done ? t.done(+parts[1]) : "OK"].concat(w).join("  ·  ") };
    }
    let m = (t.errors && t.errors[parts[1]]) || parts[1] || res;
    if (typeof m === "function") m = m(parts[2]);
    if (parts[1] === "EX") m = `${m} ${parts.slice(2).join("|")}`;
    return { ok: false, kind: "err", msg: m };
  }
  function status(r) { const s = $("#kaMsg"); if (!s) return; s.textContent = r ? r.msg : ""; s.className = "ka-msg" + (r ? " " + r.kind : ""); }
  let busy = false;
  async function go(P) {
    if (busy) return; busy = true;
    const b = $("#kaGo"); if (b) b.classList.add("busy");
    status({ msg: (root.I18N && root.I18N[lang()] || {}).working || "…", kind: "busy" });
    try { status(await run(P)); } finally { busy = false; if (b) b.classList.remove("busy"); }
  }

  function build() {
    if ($("#kaModal")) return;
    const st = doc.createElement("style"); st.id = "kaCards"; st.textContent = cardCSS(); doc.head.appendChild(st);
    const lv = doc.createElement("style"); lv.id = "kaLive"; doc.head.appendChild(lv);
    const M = doc.createElement("div");
    M.className = "modal ka"; M.id = "kaModal"; M.hidden = true;
    M.innerHTML = `<div class="sheet ka-sheet" role="dialog" aria-modal="true" aria-labelledby="kaTitle">
      <div class="ka-head"><h2 id="kaTitle"></h2><button class="ka-x" id="kaX" aria-label="close"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div>
      <p class="ka-sub" id="kaSub"></p>
      <div class="ka-tabs" id="kaTabs" role="tablist"></div>
      <div class="ka-scroll" id="kaBody"></div>
      <div class="ka-foot">
        <p class="ka-msg" id="kaMsg" aria-live="polite"></p>
        <div class="ka-gorow"><small id="kaHint"></small><button type="button" class="btn primary ka-go" id="kaGo"><svg viewBox="0 0 20 20"><path d="M6 4.5v11l9-5.5z"/></svg><span id="kaGoTx"></span></button></div>
      </div>
    </div>`;
    doc.body.appendChild(M);
    M.addEventListener("click", (e) => {
      if (e.target === M || e.target.closest("#kaX")) { close(); return; }
      if (e.target.closest("#kaGo")) { go(payload(cur().id, S)); return; }
      const tb = e.target.closest("[data-tab]");
      if (tb) {
        const was = S.tab === "em"; S.tab = tb.dataset.tab;
        if (S.tab !== "em" && S.mode !== "both") S.mode = S.tab;
        if (was !== (S.tab === "em")) pick(cur().id); // giriş/çıkış <-> vurgu: seçili efektin kendi ayarları
        save(); render(); return;
      }
      const cd = e.target.closest(".ka-card");
      if (cd) { pick(cd.dataset.id); render(); return; }
      const sg = e.target.closest(".ka-seg button");
      if (sg) { S.mode = sg.dataset.v; if (S.mode !== "both") S.tab = S.mode; save(); render(); return; }
      const cv = e.target.closest("[data-cv]");
      if (cv) { S.curve = cv.dataset.cv; save(); render(); return; }
      const bc = e.target.closest("[data-bc]");
      if (bc) { S.bez = CV[bc.dataset.bc].slice(); S.bcurve = bc.dataset.bc; save(); render(); return; }
      const ad = e.target.closest("[data-adv]");
      if (ad) {
        const o = ad.dataset.adv;
        if (o === "linear" || o === "hold") go(advPayload("ease", Object.assign({}, S, { interp: o })));
        else go(advPayload(o, S));
      }
    });
    M.addEventListener("toggle", (e) => { if (e.target.id === "kaAdv") { S.adv = e.target.open; save(); } }, true);
    M.addEventListener("change", (e) => {
      const c = e.target.dataset.c; if (!c) return;
      S[c] = e.target.checked; save(); render();
    });
    M.addEventListener("input", (e) => {
      const el = e.target;
      if (el.dataset.bz !== undefined) {
        const i = +el.dataset.bz, v = parseFloat(el.value); if (isNaN(v)) return;
        S.bez[i] = i % 2 === 0 ? Math.max(0, Math.min(1, v)) : Math.max(-1, Math.min(2, v)); S.bcurve = ""; save();
        redrawCurve(); return;
      }
      const k = el.dataset.k; if (!k) return;
      const v = parseFloat(el.value); if (isNaN(v)) return;
      S[k] = v; save();
      if (k === "dur") $("[data-o=dur]", M).textContent = v.toFixed(2) + " s";
      if (k === "amt") $("[data-o=amt]", M).textContent = amtLabel(cur());
      if (k === "dur" || k === "amt") liveCSS();
    });
    // Gelişmiş eğri: tutamaçları sürükle
    let drag = -1;
    M.addEventListener("pointerdown", (e) => { const h = e.target.closest(".ka-h"); if (!h) return; drag = +h.dataset.h; e.preventDefault(); try { h.setPointerCapture(e.pointerId); } catch (x) { } });
    M.addEventListener("pointermove", (e) => {
      if (drag < 0) return;
      const svg = $("#kaSvg"); if (!svg) return;
      const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * Hh;
      S.bez[drag * 2] = Math.max(0, Math.min(1, (x - PADX) / (W - 2 * PADX)));
      S.bez[drag * 2 + 1] = Math.max(-1, Math.min(2, (Hh - PADY - y) / (Hh - 2 * PADY)));
      S.bcurve = ""; redrawCurve();
    });
    M.addEventListener("pointerup", () => { if (drag >= 0) { drag = -1; save(); render(); } });
  }
  function redrawCurve() {
    const box = $("#kaModal .ka-cvbox"); if (!box) return;
    box.innerHTML = curveSVG();
    doc.querySelectorAll("#kaModal [data-bz]").forEach((el) => { if (el !== doc.activeElement) el.value = (+S.bez[+el.dataset.bz]).toFixed(2); });
    doc.querySelectorAll("#kaModal .ka-pre").forEach((el) => el.classList.toggle("on", el.dataset.bc === S.bcurve));
    const inf = $("#kaModal .ka-inf"); if (inf) inf.innerHTML = `${esc(L().influence || "")}: <b>${Math.round(S.bez[0] * 100)}%</b> / <b>${Math.round((1 - S.bez[2]) * 100)}%</b>`;
  }
  function open() { build(); status(null); render(); $("#kaModal").hidden = false; }
  function close() { const M = $("#kaModal"); if (M) M.hidden = true; }
  doc.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

  root.FluxKeys = Object.assign(api, { open, close, render, run });
})(typeof window !== "undefined" ? window : this);
