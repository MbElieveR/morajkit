/* FLUX v6.6 — Premiere: Sekans Kopyalayıcı + Proje Düzenleyici, After Effects: Boyut Uyarlayıcı (arayüz). İş jsx/prtools.jsx (sq*, pj*) ve jsx/resize.jsx (az*). Biçim: css/organize.css + css/silence.css */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s), esc = (x) => String(x === undefined || x === null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const L = () => window.I18N[document.documentElement.lang === "en" ? "en" : "tr"], T = () => L().prkit, H = () => window.FluxHost;
  async function h(op, a) {
    if (H().ensureHost) await H().ensureHost(); const r = String(await H().evalScript(`Moraj.mgt(${JSON.stringify(op)}, ${JSON.stringify(a || {})})`) || ""); if (/^OK\|/.test(r)) return r.slice(3);
    const q = r.split("|"), e = new Error(r); e.code = q[1] || "EX"; e.detail = q.slice(2).join("|"); throw e;
  }
  const copy = () => st.w !== "projorg", op = (k) => (st.w === "resize" ? "az" : "sq") + k;
  const FM = [["9x16", 9, 16, 1080, 1920], ["4x5", 4, 5, 1080, 1350], ["1x1", 1, 1, 1080, 1080], ["16x9", 16, 9, 1920, 1080]];
  const KEY = "flux.prkit", O = { fm: ["9x16"], how: "fill", all: false, col: true, unb: false }; try { Object.assign(O, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { }
  if (O.v !== 2) { O.v = 2; O.how = "fill"; } // v6.8: varsayılan kadraj "Uyarla"
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch (e) { } };
  const st = { w: "", I: null, busy: false, msg: "", kind: "", list: false };
  const say = (m, k) => { st.msg = m || ""; st.kind = k || ""; const e = $("#pkMsg"); if (e) { e.textContent = st.msg; e.className = "sil-msg " + st.kind; } };
  const errT = (e) => { const m = T().err[e.code] || (L().errors || {})[e.code]; return typeof m === "function" ? m(e.detail) : m || (L().noHost && !H().cep ? L().noHost : String(e.detail || e.message || e.code)); }, rest = () => new Promise((r) => setTimeout(r, 40));
  const chk = (k, t) => `<label class="sil-tr"><input type="checkbox" data-c="${k}" ${O[k] ? "checked" : ""}>${esc(t)}</label>`;
  const same = (f) => st.I && Math.abs(st.I.w / st.I.h - f[1] / f[2]) < 0.01, picked = () => FM.filter((f) => O.fm.indexOf(f[0]) >= 0 && (st.w === "seqcopy" || !same(f)));
  // hedef boyut: kısa kenar sekansınkiyle aynı (4K sekans -> 2160 genişlik), çift sayı
  const size = (f) => { if (same(f)) return [st.I.w, st.I.h]; const s = Math.min(st.I.w, st.I.h), k = s / Math.min(f[1], f[2]); return [f[1], f[2]].map((v) => Math.round(v * k / 2) * 2); };
  function body() {
    const t = T()[st.w], I = st.I, dis = st.busy ? "disabled" : "";
    if (copy()) {
      if (!I) return ""; const how = O.how === "auto" && !I.auto ? "fill" : O.how, P = picked();
      return `<div class="sil-row"><span>${esc(t.cur)}</span><b>${esc(I.nm)} · ${I.w}×${I.h}</b></div><p class="pk-h">${esc(t.fmt)}</p><div class="pk-fm">${FM.map((f) => `<button data-f="${f[0]}" class="${P.indexOf(f) >= 0 ? "on" : ""}" ${(st.w !== "seqcopy" && same(f)) || st.busy ? "disabled" : ""}><i style="width:${Math.round(34 * f[1] / Math.max(f[1], f[2]))}px;height:${Math.round(34 * f[2] / Math.max(f[1], f[2]))}px"></i><b>${f[1]}:${f[2]}</b>${st.w === "seqcopy" && same(f) ? `<small>${esc(t.same)}</small>` : ""}</button>`).join("")}</div>
        <div class="sil-row"><span>${esc(t.how)}</span><div class="seg">${(st.w === "seqcopy" ? ["fill", "auto", "fit"] : ["auto", "fill", "fit"]).filter((k) => k !== "auto" || I.auto).map((k) => `<button data-h="${k}" class="${how === k ? "on" : ""}" ${dis}>${esc(t.o[k])}</button>`).join("")}</div></div><small>${esc(t.d[how])}</small>
        <div class="sil-foot"><button class="btn primary" id="pkGo" ${st.busy || !P.length ? "disabled" : ""}>${esc(P.length ? t.go(P.length) : t.none)}</button></div>`;
    }
    if (!I) return "";
    return `<div class="pk-k">${["vid", "aud", "img", "seq", "gfx"].map((k) => `<div><b>${I.k[k]}</b><span>${esc(t.k[k])}</span></div>`).join("")}</div><p class="sil-stat">${esc(t.loose(I.root))}</p>
      ${I.off ? `<div class="sil-row"><span>${esc(t.off)}</span><b>${I.off}</b></div>` : ""}<div class="sil-row"><span>${esc(t.un)}</span><b>${I.un}</b></div>${I.un ? `<button class="link pk-l" id="pkList">${esc(t.list)}</button>${st.list ? `<ul class="pk-ul">${I.ul.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}` : ""}
      ${chk("col", t.col)}${chk("unb", t.unb)}${chk("all", t.all)}<div class="sil-foot"><button class="btn primary" id="pkGo" ${st.busy || !I.n ? "disabled" : ""}>${esc(t.go)}</button>${I.undo ? `<button class="btn" id="pkUndo" ${dis}>${esc(t.undo)}</button>` : ""}</div>`;
  }
  function render() { if (!$("#pkModal")) return; const t = T()[st.w]; $("#pkT").textContent = t.t; $("#pkSub").textContent = t.sub; $("#pkBody").innerHTML = body() + `<p id="pkMsg" class="sil-msg ${st.kind}" role="status">${esc(st.msg)}</p>`; }
  const load = async () => { st.I = JSON.parse(await h(copy() ? op("info") : "pjscan")); };
  async function run(f) { if (st.busy) return; st.busy = true; say(L().working); render(); await rest(); try { await f(); } catch (e) { say(errT(e), "err"); } st.busy = false; render(); }
  async function copies() {
    const t = T()[st.w], P = picked(), how = O.how === "auto" && !st.I.auto ? "fill" : O.how, src = st.I.id; let miss = 0, n = 0;
    try {
      for (const f of P) { say(t.work(n + 1, P.length)); const z = size(f), r = JSON.parse(await h(op("make"), { id: src, w: z[0], h: z[1], num: f[1], den: f[2], how, name: st.I.nm + " · " + (same(f) ? t.copy : f[0]) })); miss += r.miss || 0; n++; if (r.kit && window.FluxBrand && window.FluxBrand.refit) { try { await h("sqopen", { id: r.id }); await window.FluxBrand.refit(r.kit.trim(), z[0], z[1]); } catch (e) { miss++; } } if (n < P.length) await h(op("open"), { id: src }); } // sonraki kopya için asıl sekansa dön
    } catch (e) { if (!n) throw e; say(t.done(n) + " " + errT(e), "err"); return; }
    say(t.done(n) + (miss ? t.miss(miss) : ""), miss ? "err" : "ok");
  }
  async function tidy() { const t = T().projorg, r = JSON.parse(await h("pjgo", { all: O.all ? 1 : 0, col: O.col ? 1 : 0, un: O.unb ? 1 : 0, nm: t.nm })); await load(); say(t.done(r), r.fail ? "err" : "ok"); }
  function build() {
    if ($("#pkModal")) return; const M = document.createElement("div"); M.className = "modal og sil pk"; M.id = "pkModal"; M.hidden = true;
    M.innerHTML = `<div class="sheet og-sheet" role="dialog" aria-modal="true" aria-labelledby="pkT"><div class="og-head"><h2 id="pkT"></h2><button class="og-x" id="pkX" aria-label="close"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div><p class="sub" id="pkSub"></p><div class="og-body" id="pkBody"></div></div>`; document.body.appendChild(M);
    M.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (e.target === M || (b && b.id === "pkX")) { close(); return; } if (!b || st.busy) return;
      if (b.dataset.f) { const i = O.fm.indexOf(b.dataset.f); if (i < 0) O.fm.push(b.dataset.f); else O.fm.splice(i, 1); save(); render(); } else if (b.dataset.h) { O.how = b.dataset.h; save(); render(); }
      else if (b.id === "pkList") { st.list = !st.list; render(); } else if (b.id === "pkGo") run(copy() ? copies : tidy); else if (b.id === "pkUndo") run(async () => { const n = await h("pjundo"); await load(); say(T().projorg.undone(n), "ok"); });
    });
    M.addEventListener("change", (e) => { const k = e.target.dataset.c; if (k) { O[k] = e.target.checked; save(); } });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !M.hidden) close(); });
  }
  function close() { if (!st.busy) $("#pkModal").hidden = true; }
  function open(w) { build(); if (st.busy) { $("#pkModal").hidden = false; return; } st.w = w; st.I = null; st.list = false; say(L().working); $("#pkModal").hidden = false; render(); load().then(() => { say(""); render(); }).catch((e) => { say(errT(e), "err"); render(); }); }
  window.FluxPrKit = { open, close, st, O };
})();
