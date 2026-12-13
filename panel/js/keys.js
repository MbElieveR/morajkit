/* FLUX — Akıllı Keyframe Stüdyosu (yalnız After Effects)
 * Seçili keyframe'lere hız eğrisi (temporal ease: influence + speed), hareket karakteri (yumuşak / aşma / elastik / sekme),
 * ters çevirme, aralık ölçekleme / eşit dağıtma, oynatma kafasına hizalama ve katmanları kademeli kaydırma.
 * Host: jsx/expr.jsx (P.cat "expr", P.op ...). Çalıştırıcı ve ifade kataloğu: js/expr.js (window.FluxExpr).
 */
(function (root) {
  "use strict";

  // Hazır eğriler: cubic-bezier(x1, y1, x2, y2). y dışarı taşarsa (geri çekilme / aşma) AE'de negatif hız olur.
  const CURVES = [
    ["soft", [0.33, 0, 0.67, 1]],
    ["strong", [0.75, 0, 0.25, 1]],
    ["out", [0.1, 0.6, 0.25, 1]],
    ["in", [0.7, 0, 0.9, 0.4]],
    ["glide", [0.15, 0, 0, 1]],
    ["snap", [0.9, 0, 0.1, 1]],
    ["back", [0.4, -0.35, 0.6, 1]],
    ["over", [0.3, 0, 0.35, 1.35]]
  ];
  const KINDS = ["smooth", "overshoot", "elastic", "bounce"];

  // Eğri örnekleme (önizleme için): t -> [x, y]
  function bez(b, t) {
    const u = 1 - t;
    return [3 * u * u * t * b[0] + 3 * u * t * t * b[2] + t * t * t, 3 * u * u * t * b[1] + 3 * u * t * t * b[3] + t * t * t];
  }
  // Hareket karakteri önizlemesi: değer (0..1+) zamanın fonksiyonu; host'taki TAIL ile aynı şekil
  const TAIL = {
    overshoot: [[0.42, 1], [1, 0]],
    elastic: [[0.2, 1], [0.42, -0.55], [0.63, 0.28], [0.82, -0.12], [1, 0]],
    bounce: [[0.28, -1], [0.52, 0], [0.7, -0.38], [0.84, 0], [0.93, -0.12], [1, 0]]
  };
  function charPts(kind, amt) {
    const A = Math.max(0, Math.min(100, amt)) / 100 * 0.35, inf = 0.15 + 0.7 * amt / 100, pts = [];
    const main = kind === "smooth" ? 1 : 0.62;
    const b = kind === "smooth" ? [inf, 0, 1 - inf, 1] : [inf, 0, 0.85, 1];
    for (let i = 0; i <= 40; i++) { const q = bez(b, i / 40); pts.push([q[0] * main, q[1]]); }
    if (kind !== "smooth") {
      const tl = [[0, 0]].concat(TAIL[kind]);
      for (let j = 1; j < tl.length; j++) {
        const a = tl[j - 1], c = tl[j];
        for (let s = 1; s <= 10; s++) {
          const u = s / 10, e = kind === "bounce" && c[1] === 0 ? u * u : (1 - Math.cos(u * Math.PI)) / 2;
          const v = a[1] + (c[1] - a[1]) * e;
          pts.push([main + (1 - main) * (a[0] + (c[0] - a[0]) * u), 1 + v * A]);
        }
      }
    }
    return pts;
  }
  function payload(op, S, lang) {
    const P = { cat: "expr", id: "keys_" + op, op };
    if (op === "ease") { if (S.interp) P.interp = S.interp; else P.bez = S.bez.slice(); }
    if (op === "char") {
      Object.assign(P, { kind: S.kind, amt: S.amt, dur: S.dur, delay: S.delay, method: S.method });
      // İfade yöntemi: kataloğun "overshoot" / "bounce" ifadesi, karakter ayarlarıyla
      if (S.kind !== "smooth" && S.method === "expr" && root.FluxExpr) {
        const X = root.FluxExpr, it = X.LIB.find((x) => x.id === (S.kind === "bounce" ? "bounce" : "overshoot"));
        const a = S.amt;
        const vals = S.kind === "bounce" ? { elast: Math.round(30 + a * 0.5), count: 5 } :
          S.kind === "elastic" ? { amp: Math.round(40 + a * 0.8), freq: +(2.2 + 2.6 / Math.max(0.15, S.dur)).toFixed(2), decay: +(3 / Math.max(0.15, S.dur)).toFixed(2) } :
            { amp: Math.round(30 + a * 0.7), freq: +(1 / Math.max(0.15, S.dur)).toFixed(2), decay: +(5 / Math.max(0.15, S.dur)).toFixed(2) };
        const E = (root.I18N && root.I18N[lang] && root.I18N[lang].expr) || {};
        Object.assign(P, X.payload(it, vals, E, lang), { op: "char", id: "keys_char", kind: S.kind, amt: S.amt, dur: S.dur, delay: S.delay, method: "expr" });
      }
    }
    if (op === "scale") { if (S.scaleDur !== undefined) P.dur = S.scaleDur; else P.factor = S.factor; }
    if (op === "stagger") { P.frames = S.frames; P.order = S.order; }
    return P;
  }
  const api = { CURVES, KINDS, bez, charPts, payload, TAIL };
  if (typeof window === "undefined" && typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  // ---------------- Panel arayüzü ----------------
  const doc = root.document;
  const $ = (s, r) => (r || doc).querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const lang = () => { try { return JSON.parse(localStorage.getItem("moraj.v3") || "{}").lang === "en" ? "en" : "tr"; } catch (e) { return "tr"; } };
  const L = () => ((root.I18N && root.I18N[lang()] && root.I18N[lang()].keys) || (root.I18N && root.I18N.tr && root.I18N.tr.keys) || { curves: {}, kinds: {} });
  const S = { bez: CURVES[0][1].slice(), curve: "soft", kind: "overshoot", amt: 50, dur: 0.6, delay: 0, method: "expr", factor: 1.5, frames: 3, order: "sel" };

  // SVG: 0..1 kutusu, taşmalar için pay bırakılır
  const W = 220, Hh = 150, PADX = 18, PADY = 34;
  const sx = (x) => PADX + x * (W - 2 * PADX), sy = (y) => Hh - PADY - y * (Hh - 2 * PADY);
  function curveSVG() {
    const b = S.bez, d = [];
    for (let i = 0; i <= 48; i++) { const q = bez(b, i / 48); d.push((i ? "L" : "M") + sx(q[0]).toFixed(1) + "," + sy(q[1]).toFixed(1)); }
    return `<svg class="kf-svg" id="kfSvg" viewBox="0 0 ${W} ${Hh}">
      <rect class="kf-box" x="${sx(0)}" y="${sy(1)}" width="${sx(1) - sx(0)}" height="${sy(0) - sy(1)}"/>
      <path class="kf-hl" d="M${sx(0)},${sy(0)} L${sx(b[0])},${sy(b[1])} M${sx(1)},${sy(1)} L${sx(b[2])},${sy(b[3])}"/>
      <path class="kf-cv" d="${d.join(" ")}"/>
      <circle class="kf-end" cx="${sx(0)}" cy="${sy(0)}" r="3"/><circle class="kf-end" cx="${sx(1)}" cy="${sy(1)}" r="3"/>
      <circle class="kf-h" data-h="0" cx="${sx(b[0])}" cy="${sy(b[1])}" r="6"/><circle class="kf-h" data-h="1" cx="${sx(b[2])}" cy="${sy(b[3])}" r="6"/>
      <circle class="kf-dot" r="4" cx="${sx(0)}" cy="${sy(0)}"/>
    </svg>`;
  }
  function miniSVG(b) {
    const d = [];
    for (let i = 0; i <= 24; i++) { const q = bez(b, i / 24); d.push((i ? "L" : "M") + (3 + q[0] * 30).toFixed(1) + "," + (27 - q[1] * 18).toFixed(1)); }
    return `<svg viewBox="0 0 36 32"><path d="${d.join(" ")}"/></svg>`;
  }
  function charSVG() {
    const pts = charPts(S.kind, S.amt), w = 220, h = 92, ys = (y) => h - 14 - y * (h - 40);
    const d = pts.map((p, i) => (i ? "L" : "M") + (10 + p[0] * (w - 20)).toFixed(1) + "," + ys(p[1]).toFixed(1)).join(" ");
    return `<svg class="kf-svg kf-char" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path class="kf-base" d="M10,${ys(1)} H${w - 10}"/><path class="kf-cv" d="${d}"/></svg>`;
  }
  function seg(name, opts, cur) { return `<div class="kf-seg" data-seg="${name}">${opts.map((o) => `<button type="button" class="${o[0] === cur ? "on" : ""}" data-v="${o[0]}">${esc(o[1])}</button>`).join("")}</div>`; }
  function render() {
    const M = $("#kfModal"); if (!M) return;
    const T = L(), b = S.bez;
    $("#kfTitle", M).textContent = T.title || "Keyframes";
    $("#kfSub", M).textContent = T.sub || "";
    $("#kfBody", M).innerHTML = `
      <section class="kf-sec">
        <h4>${esc(T.curve)}</h4>
        <div class="kf-curve">
          <div class="kf-pv">${curveSVG()}</div>
          <div class="kf-side">
            <div class="kf-presets">${CURVES.map((c) => `<button type="button" class="kf-pre${S.curve === c[0] ? " on" : ""}" data-cv="${c[0]}" title="${esc((T.curves[c[0]] || c[0]))}">${miniSVG(c[1])}<small>${esc(T.curves[c[0]] || c[0])}</small></button>`).join("")}</div>
            <div class="kf-num">${["x1", "y1", "x2", "y2"].map((k, i) => `<label><span>${k}</span><input class="inp" type="number" step="0.05" data-bz="${i}" value="${(+b[i]).toFixed(2)}"></label>`).join("")}</div>
          </div>
        </div>
        <p class="kf-inf">${esc(T.influence || "")}: <b>${Math.round(b[0] * 100)}%</b> / <b>${Math.round((1 - b[2]) * 100)}%</b></p>
        <div class="kf-row"><button type="button" class="btn ghost" data-op="linear">${esc(T.linear)}</button><button type="button" class="btn ghost" data-op="hold">${esc(T.hold)}</button><button type="button" class="btn primary" data-op="ease">${esc(T.applyEase)}</button></div>
      </section>
      <section class="kf-sec">
        <h4>${esc(T.character)}</h4>
        ${seg("kind", KINDS.map((k) => [k, T.kinds[k] || k]), S.kind)}
        <div class="kf-pv kf-pv2">${charSVG()}</div>
        <div class="kf-sl">
          <label><span>${esc(T.amt)}</span><input type="range" min="0" max="100" step="1" data-k="amt" value="${S.amt}"><b>${S.amt}</b></label>
          <label${S.kind === "smooth" ? " class=\"off\"" : ""}><span>${esc(T.dur)}</span><input type="range" min="0.15" max="2" step="0.05" data-k="dur" value="${S.dur}"><b>${S.dur.toFixed(2)}s</b></label>
          <label><span>${esc(T.delay)}</span><input type="range" min="0" max="2" step="0.05" data-k="delay" value="${S.delay}"><b>${S.delay.toFixed(2)}s</b></label>
        </div>
        <div class="kf-row">${S.kind === "smooth" ? "<span></span>" : seg("method", [["expr", T.mExpr], ["keys", T.mKeys]], S.method)}<button type="button" class="btn primary" data-op="char">${esc(T.applyChar)}</button></div>
        <p class="kf-note">${esc(S.kind === "smooth" ? T.noteSmooth : S.method === "expr" ? T.noteExpr : T.noteKeys)}</p>
      </section>
      <section class="kf-sec">
        <h4>${esc(T.timing)}</h4>
        <div class="kf-grid">
          <button type="button" class="kf-tool" data-op="reverse"><svg viewBox="0 0 20 20"><path d="M4 7h11l-3-3M16 13H5l3 3"/></svg><span>${esc(T.reverse)}</span></button>
          <button type="button" class="kf-tool" data-op="spread"><svg viewBox="0 0 20 20"><path d="M3 10h14"/><path d="M4 7v6M10 7v6M16 7v6"/></svg><span>${esc(T.spread)}</span></button>
          <button type="button" class="kf-tool" data-op="align"><svg viewBox="0 0 20 20"><path d="M7 3v14"/><path d="m10 7 3 3-3 3M13 10H7"/></svg><span>${esc(T.align)}</span></button>
        </div>
        <div class="kf-row kf-scale"><span>${esc(T.scale)}</span>${[0.5, 0.75, 1.5, 2].map((f) => `<button type="button" class="btn ghost" data-sc="${f}">×${f}</button>`).join("")}</div>
        <div class="kf-row kf-stag"><span>${esc(T.stagger)}</span><input class="inp" type="number" min="0" step="1" data-k="frames" value="${S.frames}"><small>${esc(T.frames)}</small>${seg("order", [["sel", T.oSel], ["top", T.oTop], ["rev", T.oRev]], S.order)}<button type="button" class="btn primary" data-op="stagger">${esc(T.go)}</button></div>
      </section>`;
    $("#kfHint", M).textContent = T.hint || "";
    animDot();
  }
  let raf = 0;
  function animDot() {
    cancelAnimationFrame(raf);
    const t0 = performance.now();
    const step = (now) => {
      const dot = $("#kfSvg .kf-dot"); if (!dot || $("#kfModal").hidden) return;
      const u = ((now - t0) % 1600) / 1600, k = Math.min(1, u / 0.8), q = bez(S.bez, k);
      dot.setAttribute("cx", sx(q[0]).toFixed(1)); dot.setAttribute("cy", sy(q[1]).toFixed(1));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  function status(r) { const s = $("#kfMsg"); if (!s) return; s.textContent = r ? r.msg : ""; s.className = "xp-msg" + (r ? " " + r.kind : ""); }
  async function go(op, extra) {
    if (!root.FluxExpr) return;
    status({ msg: (root.I18N[lang()] || {}).working || "…", kind: "busy" });
    const st = Object.assign({}, S, extra || {});
    status(await root.FluxExpr.run(payload(op, st, lang())));
  }
  function build() {
    if ($("#kfModal")) return;
    const M = doc.createElement("div");
    M.className = "modal xp kf"; M.id = "kfModal"; M.hidden = true;
    M.innerHTML = `<div class="sheet xp-sheet kf-sheet" role="dialog" aria-modal="true" aria-labelledby="kfTitle">
      <div class="xp-head"><h2 id="kfTitle"></h2><button class="xp-x" id="kfX" aria-label="close"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div>
      <p class="sub" id="kfSub"></p>
      <div class="xp-list" id="kfBody"></div>
      <p class="xp-msg" id="kfMsg" aria-live="polite"></p>
      <div class="xp-foot"><small id="kfHint"></small></div>
    </div>`;
    doc.body.appendChild(M);
    M.addEventListener("click", (e) => {
      if (e.target === M || e.target.closest("#kfX")) { close(); return; }
      const cv = e.target.closest("[data-cv]");
      if (cv) { const c = CURVES.find((x) => x[0] === cv.dataset.cv); if (c) { S.bez = c[1].slice(); S.curve = c[0]; render(); } return; }
      const sg = e.target.closest(".kf-seg button");
      if (sg) { S[sg.parentNode.dataset.seg] = sg.dataset.v; render(); return; }
      const sc = e.target.closest("[data-sc]"); if (sc) { go("scale", { factor: +sc.dataset.sc }); return; }
      const op = e.target.closest("[data-op]"); if (!op) return;
      const o = op.dataset.op;
      if (o === "linear" || o === "hold") go("ease", { interp: o });
      else go(o);
    });
    M.addEventListener("input", (e) => {
      const el = e.target;
      if (el.dataset.bz !== undefined) {
        const i = +el.dataset.bz, v = parseFloat(el.value); if (isNaN(v)) return;
        S.bez[i] = i % 2 === 0 ? Math.max(0, Math.min(1, v)) : Math.max(-1, Math.min(2, v)); S.curve = "";
        redrawCurve(); return;
      }
      const k = el.dataset.k; if (!k) return;
      S[k] = parseFloat(el.value) || 0;
      if (k === "frames") return;
      const b = el.parentNode.querySelector("b"); if (b) b.textContent = k === "amt" ? S.amt : S[k].toFixed(2) + "s";
      const pv = $(".kf-pv2", M); if (pv) pv.innerHTML = charSVG();
    });
    // Tutamaçları sürükleyerek eğri düzenleme
    let drag = -1;
    M.addEventListener("pointerdown", (e) => { const h = e.target.closest(".kf-h"); if (!h) return; drag = +h.dataset.h; e.preventDefault(); try { h.setPointerCapture(e.pointerId); } catch (x) { } });
    M.addEventListener("pointermove", (e) => {
      if (drag < 0) return;
      const svg = $("#kfSvg"); if (!svg) return;
      const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * Hh;
      S.bez[drag * 2] = Math.max(0, Math.min(1, (x - PADX) / (W - 2 * PADX)));
      S.bez[drag * 2 + 1] = Math.max(-1, Math.min(2, (Hh - PADY - y) / (Hh - 2 * PADY)));
      S.curve = ""; redrawCurve(true);
    });
    M.addEventListener("pointerup", () => { if (drag >= 0) { drag = -1; render(); } });
  }
  function redrawCurve(fromDrag) {
    const pv = $("#kfModal .kf-pv"); if (!pv) return;
    pv.innerHTML = curveSVG();
    if (!fromDrag) { document.querySelectorAll("#kfModal [data-bz]").forEach((el) => { if (el !== document.activeElement) el.value = (+S.bez[+el.dataset.bz]).toFixed(2); }); }
    else document.querySelectorAll("#kfModal [data-bz]").forEach((el) => { el.value = (+S.bez[+el.dataset.bz]).toFixed(2); });
    document.querySelectorAll("#kfModal .kf-pre").forEach((el) => el.classList.remove("on"));
    const inf = $("#kfModal .kf-inf"); if (inf) inf.innerHTML = `${esc(L().influence || "")}: <b>${Math.round(S.bez[0] * 100)}%</b> / <b>${Math.round((1 - S.bez[2]) * 100)}%</b>`;
    animDot();
  }
  function open() { build(); status(null); render(); $("#kfModal").hidden = false; animDot(); }
  function close() { const M = $("#kfModal"); if (M) M.hidden = true; cancelAnimationFrame(raf); }
  doc.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

  root.FluxKeys = Object.assign(api, { open, close, render });
})(typeof window !== "undefined" ? window : this);
