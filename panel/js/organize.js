/* FLUX — Katman Düzenleyici + Derin Kompozisyon Kopyası (yalnız After Effects)
 * Araçlar ızgarasından açılan iki modal. Asıl iş jsx/organize.jsx'te (Moraj.org): sonuçlar normal AE nesneleridir,
 * panel kapatılınca da olduğu gibi kalır. Bu dosya yalnız seçenekleri toplar, önizleme (tarama) gösterir, sonucu özetler.
 *   FluxOrganize.open("organize" | "deepdup")
 */
(function (root) {
  "use strict";
  const doc = root.document;
  const $ = (s, r) => (r || doc).querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const lang = () => { try { return JSON.parse(localStorage.getItem("moraj.v3") || "{}").lang === "en" ? "en" : "tr"; } catch (e) { return "tr"; } };
  const I = () => (root.I18N && root.I18N[lang()]) || (root.I18N && root.I18N.tr) || {};
  const L = () => I().org || {};

  // AE varsayılan etiket renkleri (Tercihler > Etiketler) ve türe göre etiket (organize.jsx LABEL ile aynı)
  const LABEL_HEX = ["", "#B53838", "#E4D84C", "#A9CBC7", "#E5BCC9", "#A9A9CA", "#E7C19E", "#B3C7B3", "#677DE0", "#4AA44C", "#8E2C9A", "#E8920D", "#7F452A", "#F46DD6", "#3DA2A5", "#A89677", "#1E401E"];
  const KIND_LABEL = { text: 2, shape: 8, solid: 15, null: 10, camera: 14, light: 6, audio: 9, precomp: 11, video: 3, image: 7, adjust: 5, other: 0 };
  const KIND_ORDER = ["text", "shape", "precomp", "video", "image", "solid", "audio", "null", "camera", "light", "adjust", "other"];

  // ---------------- AE köprüsü ----------------
  const cep = root.__adobe_cep__ || null;
  const ev = (src) => new Promise((res) => { if (!cep) return res(""); try { cep.evalScript(src, (r) => res(String(r == null ? "" : r))); } catch (e) { res(""); } });
  function extPath() {
    try {
      let p = decodeURIComponent(cep.getSystemPath("extension") || "").replace(/^file:\/{2,3}/, "");
      if (!/^[A-Za-z]:/.test(p) && p[0] !== "/") p = "/" + p;
      return p.replace(/\\/g, "/");
    } catch (e) { return ""; }
  }
  async function ensure() {
    if ((await ev("typeof Moraj === 'object' && typeof Moraj.org === 'function' ? 'y' : 'n'")) === "y") return;
    if ((await ev("typeof Moraj")) !== "object") await ev(`$.evalFile("${extPath()}/jsx/host.jsx")`);
    await ev(`try { $.evalFile("${extPath()}/jsx/organize.jsx"); "1"; } catch (e) { "0"; }`);
  }
  // "OK|{json}" -> {ok, r} ; "ERR|KOD|detay" -> {ok:false, code, msg}
  async function call(P) {
    if (!cep) return { ok: false, code: "NOHOST", msg: L().noHost };
    await ensure();
    const raw = await ev(`Moraj.org(${JSON.stringify(P)})`);
    if (raw.indexOf("OK|") === 0) { try { return { ok: true, r: JSON.parse(raw.slice(3)) }; } catch (e) { return { ok: false, code: "EX", msg: raw }; } }
    const q = raw.split("|"), t = I();
    let m = (t.errors && t.errors[q[1]]) || q[1] || raw;
    if (typeof m === "function") m = m(q[2]);
    if (q[1] === "EX") m += " " + q.slice(2).join("|");
    return { ok: false, code: q[1] || "EX", msg: m };
  }
  const warnText = (w) => (w || []).map((x) => (I().warns && I().warns[x]) || x);
  // Ana panelin durum satırı (main.js status() ile aynı öğeler)
  function status(msg, kind) {
    const s = $("#statusText"), b = $("#status");
    if (s) s.textContent = msg;
    if (b) b.className = "status " + (kind || "");
  }

  // ---------------- durum ----------------
  const KEY = "flux.org";
  const DEF = { label: 1, prefix: 0, pre: "", suf: "", sort: "none", shy: 0, unused: 0, flux: 0, folders: 0, dmode: "suffix", dprefix: "" };
  let O = Object.assign({}, DEF);
  try { Object.assign(O, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { }
  const saveO = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch (e) { } };
  let mode = "organize", scan = null, scanErr = "", note = null, busy = false;

  // ---------------- çizim ----------------
  const chk = (k, title, desc, extra) => `<label class="og-opt${O[k] ? " on" : ""}"><input type="checkbox" data-o="${k}"${O[k] ? " checked" : ""}><i class="og-box"></i><span class="og-tx"><b>${esc(title)}</b><small>${esc(desc)}</small></span>${extra || ""}</label>`;
  const badge = (s, k, tip) => s ? `<em class="og-badge${k ? " " + k : ""}"${tip ? ` title="${esc(tip)}"` : ""}>${esc(s)}</em>` : "";

  function kindsHTML(T) {
    const K = (scan && scan.kinds) || {}, ks = KIND_ORDER.filter((k) => K[k]);
    const list = ks.length ? ks : KIND_ORDER.filter((k) => k !== "other" && k !== "adjust");
    return `<div class="og-kinds${ks.length ? "" : " demo"}">` + list.map((k) => `<span class="og-kind"><i style="background:${LABEL_HEX[KIND_LABEL[k]] || "transparent"}"></i>${esc(T.kinds[k] || k)}${K[k] ? `<b>${K[k]}</b>` : ""}</span>`).join("") + `</div>`;
  }
  function orgHTML(T) {
    const s = scan || {}, hasComp = !!s.comp;
    const scope = !cep ? T.noHost : scanErr ? scanErr : !scan ? "" : hasComp ? (s.sel ? T.scopeSel(s.comp, s.sel) : T.scopeAll(s.comp, s.total)) : T.noComp;
    const why = s.why ? Object.keys(s.why).map((k) => (T.why[k] || k) + " " + s.why[k]).join(" · ") : "";
    const groups = (s.groups || []);
    const seg = ["none", "safe", "full"].map((v) => `<button class="${O.sort === v ? "on" : ""}" data-sort="${v}">${esc(v === "none" ? T.sortNone : v === "safe" ? T.sortSafe : T.sortFull)}</button>`).join("");
    return `<div class="og-scope${hasComp ? "" : " off"}"><svg viewBox="0 0 20 20"><rect x="3" y="4" width="14" height="12" rx="2"/><path d="M3 8h14M7 4v4"/></svg><span>${esc(scope)}</span><button class="og-ref" data-act="refresh">${esc(T.refresh)}</button></div>
      ${kindsHTML(T)}
      <h4 class="og-h">${esc(T.secTidy)}</h4>
      ${chk("label", T.label, T.labelD)}
      ${chk("prefix", T.prefix, T.prefixD)}
      <div class="og-fix"><label><span>${esc(T.pre)}</span><input class="inp" data-t="pre" value="${esc(O.pre)}" placeholder="${esc(T.prePh)}" spellcheck="false"></label><label><span>${esc(T.suf)}</span><input class="inp" data-t="suf" value="${esc(O.suf)}" placeholder="${esc(T.sufPh)}" spellcheck="false"></label></div>
      <div class="og-sort"><span>${esc(T.sort)}</span><div class="seg">${seg}</div></div>
      ${O.sort !== "none" ? `<p class="og-hint${O.sort === "full" ? " warn" : ""}">${esc(O.sort === "full" ? T.sortFullD : T.sortSafeD)}</p>` : ""}
      ${chk("shy", T.shy, T.shyD)}
      <h4 class="og-h">${esc(T.secFind)}</h4>
      ${chk("unused", T.unused, T.unusedD, hasComp ? badge(T.found(s.unused || 0), s.unused ? "hot" : "", why) : "")}
      ${chk("flux", T.flux, T.fluxD, hasComp ? badge(T.groups(groups.length), groups.length ? "hot" : "") : "")}
      ${groups.length ? `<div class="og-groups">${groups.slice(0, 24).map((g) => `<button class="og-grp" data-tag="${esc(g.tag)}" title="${esc(g.tag)}"><b>${esc(g.name)}</b><small>${esc(g.kind)} · ${g.n}</small></button>`).join("")}</div>` : ""}
      <h4 class="og-h">${esc(T.secProj)}</h4>
      ${chk("folders", T.folders, T.foldersD, scan ? badge(T.rootItems(s.rootItems || 0)) : "")}`;
  }
  function dupHTML(T) {
    const D = scan && scan.dup;
    let plan;
    if (!cep) plan = `<p class="og-empty">${esc(T.noHost)}</p>`;
    else if (scanErr) plan = `<p class="og-empty">${esc(scanErr)}</p>`;
    else if (!D) plan = `<p class="og-empty">${esc(T.dupEmpty)}</p>`;
    else {
      const rows = D.list.map((x) => `<li style="--d:${Math.min(x.d, 6)}" class="${x.d ? "" : "root"}"><i></i><span>${esc(x.n)}</span>${x.d ? "" : `<em>${esc(T.dupRoot)}</em>`}</li>`).join("");
      plan = `<ul class="og-tree">${rows}${D.comps > D.list.length ? `<li class="more">${esc(T.dupMore(D.comps - D.list.length))}</li>` : ""}</ul>
        <p class="og-stats">${esc(T.dupStats(D.comps, D.footage, D.shared))}${D.cycles ? ` · <b>${esc(T.dupCycle(D.cycles))}</b>` : ""}</p>`;
    }
    const seg = `<button class="${O.dmode !== "prefix" ? "on" : ""}" data-dmode="suffix">${esc(T.nameSuffix)}</button><button class="${O.dmode === "prefix" ? "on" : ""}" data-dmode="prefix">${esc(T.namePrefix)}</button>`;
    return `<div class="og-scope"><svg viewBox="0 0 20 20"><rect x="2.5" y="5.5" width="10" height="10" rx="2"/><path d="M7.5 5.5V4a1.5 1.5 0 0 1 1.5-1.5h7A1.5 1.5 0 0 1 17.5 4v7a1.5 1.5 0 0 1-1.5 1.5h-3.5"/></svg><span>${esc(D ? D.list.filter((x) => !x.d).map((x) => x.n).join(", ") : T.dupRoot)}</span><button class="og-ref" data-act="refresh">${esc(T.refresh)}</button></div>
      <div class="og-plan">${plan}</div>
      <div class="og-sort"><span>${esc(T.naming)}</span><div class="seg">${seg}</div></div>
      ${O.dmode === "prefix" ? `<div class="og-fix one"><label><span>${esc(T.namePrefix)}</span><input class="inp" data-t="dprefix" value="${esc(O.dprefix)}" placeholder="${esc(T.prefixPh)}" spellcheck="false"></label></div>` : ""}
      <p class="og-hint">${esc(T.dupFolder)}</p>`;
  }
  function render() {
    const M = $("#ogModal"); if (!M) return;
    const T = L(), dup = mode === "deepdup";
    $("#ogTitle", M).textContent = dup ? T.dupTitle : T.title;
    $("#ogSub", M).textContent = dup ? T.dupSub : T.sub;
    $("#ogBody", M).innerHTML = dup ? dupHTML(T) : orgHTML(T);
    $("#ogNote", M).innerHTML = note ? `<div class="og-msg ${note.k}">${note.lines.map((x) => `<p>${esc(x)}</p>`).join("")}</div>` : "";
    $("#ogClose", M).textContent = T.close;
    const go = $("#ogGo", M);
    go.textContent = busy ? T.working : dup ? T.dupGo : T.apply;
    go.disabled = busy || !cep || (dup && !(scan && scan.dup));
    M.classList.toggle("is-dup", dup);
  }

  // ---------------- işlemler ----------------
  async function refresh() {
    scanErr = "";
    if (!cep) { scan = null; render(); return; }
    const r = await call({ op: "scan" });
    if (r.ok) scan = r.r; else { scan = null; scanErr = r.msg; }
    render();
  }
  function summary(r, T) {
    const a = [];
    if (r.labeled) a.push(T.rLabeled(r.labeled));
    if (r.renamed) a.push(T.rRenamed(r.renamed));
    if (r.exprFixed) a.push(T.rExpr(r.exprFixed));
    if (r.moved) a.push(T.rMoved(r.moved));
    if (r.shy) a.push(T.rShy(r.shy));
    if (r.unused) a.push(T.rUnused(r.unused));
    if (r.flux) a.push(T.rFlux(r.flux, r.fluxGroups));
    if (r.folders) a.push(T.rFolders(r.folders));
    return a;
  }
  async function run() {
    if (busy) return;
    const T = L(), dup = mode === "deepdup";
    busy = true; note = null; render();
    const P = dup ? { op: "dup", mode: O.dmode, prefix: O.dprefix, lang: lang() }
      : { op: "layers", label: O.label ? 1 : 0, prefix: O.prefix ? 1 : 0, pre: O.pre || "", suf: O.suf || "", sort: O.sort, shy: O.shy ? 1 : 0, unused: O.unused ? 1 : 0, flux: O.flux ? 1 : 0, folders: O.folders ? 1 : 0 };
    const r = await call(P);
    busy = false;
    if (!r.ok) { note = { k: "is-err", lines: [r.msg] }; status(r.msg, "err"); render(); return; }
    const w = warnText(r.r.warns);
    let lines;
    if (dup) lines = [T.rDup(r.r.comps, (r.r.names || []).join(", "))].concat(r.r.folder ? [T.rDupFolder(r.r.folder)] : []);
    else { lines = summary(r.r, T); if (!lines.length) lines = [T.rNone]; }
    note = { k: w.length ? "is-warn" : "is-ok", lines: lines.concat(w).concat([T.undo]) };
    status(lines.concat(w).join("  ·  "), w.length ? "warn" : "ok");
    await refresh();
  }

  function build() {
    if ($("#ogModal")) return;
    const M = doc.createElement("div");
    M.className = "modal og"; M.id = "ogModal"; M.hidden = true;
    M.innerHTML = `<div class="sheet og-sheet" role="dialog" aria-modal="true" aria-labelledby="ogTitle">
      <div class="og-head"><h2 id="ogTitle"></h2><button class="og-x" id="ogX" aria-label="close"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div>
      <p class="sub" id="ogSub"></p>
      <div class="og-body" id="ogBody"></div>
      <div class="og-note" id="ogNote" aria-live="polite"></div>
      <div class="row"><button class="btn ghost" id="ogClose"></button><button class="btn primary" id="ogGo"></button></div>
    </div>`;
    doc.body.appendChild(M);
    M.addEventListener("click", async (e) => {
      if (e.target === M || e.target.closest("#ogClose") || e.target.closest("#ogX")) { close(); return; }
      if (e.target.closest("#ogGo")) { run(); return; }
      if (e.target.closest("[data-act=refresh]")) { note = null; refresh(); return; }
      const s = e.target.closest("[data-sort]"); if (s) { O.sort = s.dataset.sort; saveO(); render(); return; }
      const d = e.target.closest("[data-dmode]"); if (d) { O.dmode = d.dataset.dmode; saveO(); render(); return; }
      const g = e.target.closest("[data-tag]");
      if (g) {
        const r = await call({ op: "group", tag: g.dataset.tag });
        if (!r.ok) status(r.msg, "err"); else status(r.r.name + " · " + r.r.n, "ok");
      }
    });
    M.addEventListener("change", (e) => {
      const k = e.target.dataset.o; if (!k) return;
      O[k] = e.target.checked ? 1 : 0; saveO();
      const lb = e.target.closest(".og-opt"); if (lb) lb.classList.toggle("on", !!O[k]);
    });
    M.addEventListener("input", (e) => { const k = e.target.dataset.t; if (k) { O[k] = e.target.value; saveO(); } });
  }
  function open(m) {
    build(); mode = m === "deepdup" ? "deepdup" : "organize"; note = null; scan = null; scanErr = "";
    render(); $("#ogModal").hidden = false; refresh();
  }
  function close() { const M = $("#ogModal"); if (M) M.hidden = true; }
  doc.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

  root.FluxOrganize = { open, close, render, KIND_LABEL, LABEL_HEX };
})(window);
