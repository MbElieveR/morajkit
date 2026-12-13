/* FLUX — Katman Düzenleyici + Derin Kopya (yalnız After Effects)
 * Araçlar ızgarasından açılan iki sade modal. Asıl iş jsx/organize.jsx'te (Moraj.org).
 *   Katman Düzenleyici: her eylem kendi düğmesi, anında uygulanır, sonuç tek satır.
 *   Derin Kopya: hedef (Proje paneli seçimi / komptaki seçili precomp / açık komp) otomatik algılanır,
 *   tek alan (yeni ad) + tek düğme.
 * Modal açıkken AE'deki seçim hafifçe yoklanır (op "peek", 1.5 sn; panel odağı gelince hemen).
 *   FluxOrganize.open("organize" | "deepdup")
 */
(function (root) {
  "use strict";
  const doc = root.document;
  const $ = (s, r) => (r || doc).querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const lang = () => { try { return JSON.parse(localStorage.getItem("moraj.v3") || "{}").lang === "en" ? "en" : "tr"; } catch (e) { return "tr"; } };
  const I = () => (root.I18N && root.I18N[lang()]) || (root.I18N && root.I18N.tr) || {};
  const L = () => I().org || {};
  const POLL_MS = 1500;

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
  const LOADED = "typeof Moraj === 'object' && typeof Moraj.org === 'function' ? 'y' : 'n'";
  // ExtendScript'te dosyayı yükle; hata olursa mesaj + satır döner
  const load = (f) => ev(`try { $.evalFile("${extPath()}/jsx/${f}"); "1"; } catch (e) { "0|" + e.message + (e.line ? " (line " + e.line + ")" : ""); }`);
  let loadErr = null;   // { file, detail } — yükleme başarısızsa yeniden denemeyi odak / açılışa bırak
  async function ensure(force) {
    if ((await ev(LOADED)) === "y") { loadErr = null; return null; }
    if (loadErr && !force) return loadErr;
    if ((await ev("typeof Moraj")) !== "object") {
      const h = await load("host.jsx");
      if ((await ev("typeof Moraj")) !== "object") return (loadErr = { file: "jsx/host.jsx", detail: h.indexOf("0|") === 0 ? h.slice(2) : h });
    }
    const r = await load("organize.jsx");
    if ((await ev(LOADED)) === "y") { loadErr = null; return null; }
    return (loadErr = { file: "jsx/organize.jsx", detail: r.indexOf("0|") === 0 ? r.slice(2) : r });
  }
  // "OK|{json}" -> {ok, r} ; aksi halde {ok:false, code, msg, detail}  (msg: anlaşılır Türkçe / İngilizce; detail: ham metin)
  async function call(P, force) {
    const T = L(), E = T.err || {};
    if (!cep) return { ok: false, code: "NOHOST", msg: T.noHost, detail: "" };
    const le = await ensure(force);
    if (le) return { ok: false, code: "LOAD", msg: E.load + " (" + le.file + ")", hint: E.loadHint, detail: le.detail };
    const raw = await ev(`Moraj.org(${JSON.stringify(P)})`);
    if (raw.indexOf("OK|") === 0) {
      try { return { ok: true, r: JSON.parse(raw.slice(3)) }; } catch (e) { return { ok: false, code: "EX", msg: E.ex, detail: raw }; }
    }
    if (raw.indexOf("ERR|") !== 0) return { ok: false, code: "EMPTY", msg: E.empty, detail: raw };
    const q = raw.split("|"), code = q[1] || "EX", rest = q.slice(2).join("|"), errs = I().errors || {};
    if (code === "EX") return { ok: false, code, msg: E.ex, detail: rest };
    let m = errs[code];
    if (typeof m === "function") m = m(rest);
    return m ? { ok: false, code, msg: m, detail: "" } : { ok: false, code, msg: E.unknown, detail: code + (rest ? ": " + rest : "") };
  }
  const warnText = (w, skip) => (w || []).filter((x) => !(skip || []).includes(x)).map((x) => (I().warns && I().warns[x]) || x);
  // Ana panelin durum satırı (main.js status() ile aynı öğeler)
  function status(msg, kind) {
    const s = $("#statusText"), b = $("#status");
    if (s) s.textContent = msg;
    if (b) b.className = "status " + (kind || "");
  }

  // ---------------- durum ----------------
  const KEY = "flux.org";
  const O = { pre: "", suf: "" };
  try { const s = JSON.parse(localStorage.getItem(KEY) || "{}"); O.pre = s.pre || ""; O.suf = s.suf || ""; } catch (e) { }
  const saveO = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch (e) { } };
  let mode = "organize", peek = null, plan = null, err = null, note = null, busy = "", advOpen = false;
  let timer = 0, inflight = false, nameKey = "", nameVal = "";

  // ---------------- simgeler ----------------
  const IC = {
    label: '<svg viewBox="0 0 20 20"><path d="M3.5 10.2V4.5a1 1 0 0 1 1-1h5.7l6.3 6.3a1 1 0 0 1 0 1.4l-5.3 5.3a1 1 0 0 1-1.4 0z"/><circle cx="7.3" cy="7.3" r="1.2"/></svg>',
    name: '<svg viewBox="0 0 20 20"><path d="M4 5.5h8M8 5.5v10M12.5 11h4M14.5 11v4.5"/></svg>',
    sort: '<svg viewBox="0 0 20 20"><path d="M4 5h8M4 10h6M4 15h4M15 4v12M12.5 13.5 15 16l2.5-2.5"/></svg>',
    clean: '<svg viewBox="0 0 20 20"><path d="M11.5 3.5 8 10M4.5 10.5h7l1 6h-9z"/><path d="M7 13.5v3M9.5 13.5v3"/></svg>',
    folders: '<svg viewBox="0 0 20 20"><path d="M3 6a1.5 1.5 0 0 1 1.5-1.5h3l1.5 1.6h6.5A1.5 1.5 0 0 1 17 7.6v7A1.5 1.5 0 0 1 15.5 16h-11A1.5 1.5 0 0 1 3 14.5z"/></svg>',
    comp: '<svg viewBox="0 0 20 20"><rect x="3" y="4" width="14" height="12" rx="2"/><path d="M3 8h14M7 4v4"/></svg>',
    copy: '<svg viewBox="0 0 20 20"><rect x="2.5" y="6.5" width="9" height="9" rx="1.8"/><path d="M6.5 6.5V4.3c0-1 .8-1.8 1.8-1.8h7.4c1 0 1.8.8 1.8 1.8v7.4c0 1-.8 1.8-1.8 1.8h-4.2"/></svg>',
    flux: '<svg viewBox="0 0 20 20"><path d="M10 3v3.2M10 13.8V17M3 10h3.2M13.8 10H17M5.1 5.1l2.2 2.2M12.7 12.7l2.2 2.2M5.1 14.9l2.2-2.2M12.7 7.3l2.2-2.2"/></svg>',
    ok: '<svg viewBox="0 0 20 20"><path d="M5 10.5 8.3 14 15 6.5"/></svg>',
    warn: '<svg viewBox="0 0 20 20"><path d="M10 3.5 17 16H3z"/><path d="M10 8.5v3.2M10 13.9v.1"/></svg>',
    x: '<svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg>'
  };

  // ---------------- çizim ----------------
  const noteHTML = (n) => {
    if (!n) return "";
    const k = n.k === "err" ? "err" : n.k === "warn" ? "warn" : "ok";
    return `<div class="og-res is-${k}" role="status"><i>${k === "ok" ? IC.ok : IC.warn}</i><div><p>${esc(n.text)}</p>${(n.more || []).map((x) => `<p class="m">${esc(x)}</p>`).join("")}${n.detail ? `<p class="d">${esc((L().err || {}).detail || "")}: ${esc(n.detail)}</p>` : ""}</div></div>`;
  };
  const errNote = (r) => ({ k: "err", text: r.msg, more: r.hint ? [r.hint] : [], detail: r.detail || "" });

  function targetHTML(T) {
    if (!cep) return `<div class="og-target off">${IC.comp}<span>${esc(T.noHost)}</span></div>`;
    if (err) return `<div class="og-target off">${IC.comp}<span>—</span></div>`;
    if (!peek) return `<div class="og-target off">${IC.comp}<span>…</span></div>`;
    if (!peek.comp) return `<div class="og-target off">${IC.comp}<span>${esc(T.noComp)}</span><em class="og-live" title="${esc(T.live)}"></em></div>`;
    return `<div class="og-target">${IC.comp}<span>${esc(T.target(peek.comp, peek.total, peek.sel))}</span><em class="og-live" title="${esc(T.live)}"></em></div>` +
      (peek.sel ? `<p class="og-selnote">${esc(T.selNote)}</p>` : "");
  }
  const act = (id, t, needComp, cls) => {
    const dis = !cep || !!busy || !!err || (needComp && !(peek && peek.comp));
    const isNote = note && note.act === id;
    return `<button class="og-act${cls ? " " + cls : ""}${busy === id ? " busy" : ""}" data-act="${id}"${dis ? " disabled" : ""}>
      <i class="og-ic">${IC[id] || IC.sort}</i><span class="og-tx"><b>${esc(t[0])}</b><small>${esc(busy === id ? L().working : t[1])}</small></span></button>` +
      (isNote ? noteHTML(note) : "");
  };
  function orgHTML(T) {
    const A = T.acts;
    return `${targetHTML(T)}
      <div class="og-acts">
        ${act("label", A.label, true)}${act("name", A.name, true)}${act("sort", A.sort, true)}${act("clean", A.clean, true)}${act("folders", A.folders, false)}
      </div>
      ${note && !note.act ? noteHTML(note) : ""}
      <details class="og-adv"${advOpen ? " open" : ""}><summary>${esc(T.adv)}</summary>
        <div class="og-acts sm">
          ${act("sortAll", T.sortAll, true, "sm")}${act("flux", T.flux, true, "sm")}
          <div class="og-affix">
            <span class="og-affix-h">${esc(T.affix)}</span>
            <div class="og-affix-r">
              <input class="inp" data-t="pre" value="${esc(O.pre)}" placeholder="${esc(T.prePh)}" aria-label="${esc(T.pre)}" spellcheck="false">
              <input class="inp" data-t="suf" value="${esc(O.suf)}" placeholder="${esc(T.sufPh)}" aria-label="${esc(T.suf)}" spellcheck="false">
              <button class="btn ghost" data-act="affix"${!cep || busy || err || !(peek && peek.comp) ? " disabled" : ""}>${esc(T.add)}</button>
            </div>
          </div>
          ${note && note.act === "affix" ? noteHTML(note) : ""}
        </div>
      </details>`;
  }

  function planHTML(T) {
    if (!cep) return `<div class="dd-empty">${esc(T.noHost)}</div>`;
    if (err) return "";
    if (!plan) return `<div class="dd-empty">${IC.copy}<span>${esc(T.dupEmpty)}</span></div>`;
    const rows = plan.list.slice(0, 6), more = plan.comps - rows.length;
    return `<div class="dd-src">
        <div class="dd-h"><span>${esc(T.source)}</span><em>${esc((T.src || {})[plan.src] || "")}</em><i class="og-live" title="${esc(T.live)}"></i></div>
        <ul class="dd-tree">${rows.map((x) => `<li class="${x.d ? "" : "root"}" style="--d:${Math.min(x.d, 4)}"><i></i><span>${esc(x.n)}</span></li>`).join("")}${more > 0 ? `<li class="more">${esc(T.dupMore(more))}</li>` : ""}</ul>
        <p class="dd-stats">${esc(T.dupStats(plan.comps, plan.footage))}${plan.cycles ? " · " + esc(T.dupCycle(plan.cycles)) : ""}</p>
      </div>`;
  }
  function dupHTML(T) {
    const multi = plan && plan.roots > 1, dis = !cep || !plan || !!busy;
    return `<div id="ddPlan">${planHTML(T)}</div>
      <label class="dd-field"><span>${esc(T.newName)}</span>
        <input class="inp" id="ddName" spellcheck="false" value="${esc(multi ? "" : nameVal)}" placeholder="${esc(multi ? T.autoNames : (plan && plan.sug) || "")}"${multi || !plan ? " disabled" : ""}></label>
      <button class="btn primary dd-go" id="ddGo"${dis ? " disabled" : ""}>${IC.copy}<span>${esc(busy ? T.working : T.dupGo)}</span></button>
      <div id="ddNote">${note ? noteHTML(note) : ""}</div>`;
  }
  function render() {
    const M = $("#ogModal"); if (!M) return;
    const T = L(), dup = mode === "deepdup";
    $("#ogTitle", M).textContent = dup ? T.dupTitle : T.title;
    $("#ogSub", M).textContent = dup ? T.dupSub : T.sub;
    const B = $("#ogBody", M), st = B.scrollTop;
    // yazarken giriş kutusu yeniden çizilip odağı kaybetmesin
    const f = doc.activeElement && B.contains(doc.activeElement) && doc.activeElement.tagName === "INPUT" ? doc.activeElement : null;
    const fk = f ? (f.id || f.dataset.t) : "", fs = f ? f.selectionStart : 0;
    B.innerHTML = dup ? dupHTML(T) : orgHTML(T);
    B.scrollTop = st;
    if (fk) { const g = $("#" + fk, B) || $(`[data-t="${fk}"]`, B); if (g && !g.disabled) { g.focus(); try { g.setSelectionRange(fs, fs); } catch (e) { } } }
    $("#ogErr", M).innerHTML = err ? noteHTML(errNote(err)) : "";
    M.classList.toggle("is-dup", dup);
  }

  // ---------------- yoklama ----------------
  const sameJSON = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  async function poll(force) {
    const M = $("#ogModal");
    if (!cep || !M || M.hidden || inflight || busy) return;
    if (!force && doc.visibilityState === "hidden") return;
    inflight = true;
    try {
      const r = await call({ op: "peek" }, force);
      if (!r.ok) { if (!sameJSON(err, r)) { err = r; peek = null; plan = null; render(); } return; }
      let changed = !!err || !sameJSON(peek, r.r);
      err = null; peek = r.r;
      if (mode === "deepdup") {
        const k = peek.dup ? peek.dup.key : "";
        if (k !== (plan ? plan.pkey : "")) {
          if (!k) plan = null;
          else {
            const d = await call({ op: "dupScan" });
            if (d.ok) { plan = d.r; plan.pkey = k; } else if (d.code === "DD_NONE") plan = null; else { err = d; plan = null; }
          }
          if (plan && plan.key !== nameKey) { nameKey = plan.key; nameVal = plan.sug || ""; }
          changed = true;
        }
      }
      if (changed) render();
    } finally { inflight = false; }
  }
  function startPoll() { stopPoll(); timer = setInterval(() => poll(false), POLL_MS); }
  function stopPoll() { if (timer) clearInterval(timer); timer = 0; }
  root.addEventListener("focus", () => poll(true));
  doc.addEventListener("visibilitychange", () => { if (doc.visibilityState === "visible") poll(false); });

  // ---------------- eylemler ----------------
  const P_OF = {
    label: { label: 1 }, name: { prefix: 1 }, sort: { sort: "safe" }, clean: { shy: 1, unused: 1 }, folders: { folders: 1 },
    sortAll: { sort: "full" }, flux: { flux: 1 }
  };
  function summary(id, r, T) {
    const a = [];
    if (r.labeled) a.push(T.rLabeled(r.labeled));
    if (r.renamed) a.push(T.rRenamed(r.renamed));
    if (r.exprFixed) a.push(T.rExpr(r.exprFixed));
    if (r.moved) a.push(T.rMoved(r.moved));
    if (r.shy) a.push(T.rShy(r.shy));
    if (r.unused) a.push(T.rUnused(r.unused));
    if (r.flux) a.push(T.rFlux(r.flux, r.fluxGroups));
    if (r.folders) a.push(T.rFolders(r.folders));
    return a.length ? a.join(" · ") : id === "clean" ? T.rCleanNone : T.rNone;
  }
  async function runAct(id) {
    if (busy) return;
    const T = L();
    const P = Object.assign({ op: "layers" }, id === "affix" ? { pre: O.pre || "", suf: O.suf || "" } : P_OF[id]);
    if (id === "affix" && !P.pre && !P.suf) return;
    busy = id; note = null; render();
    const r = await call(P, true);
    busy = "";
    if (!r.ok) { note = Object.assign(errNote(r), { act: id }); status(r.msg, "err"); }
    else {
      // "bulunamadı" uyarıları özet satırında zaten söyleniyor
      const w = warnText(r.r.warns, ["ORG_NO_UNUSED", "ORG_NO_FLUX"]), text = summary(id, r.r, T);
      note = { act: id, k: w.length ? "warn" : "ok", text, more: w };
      status([text].concat(w).join("  ·  "), w.length ? "warn" : "ok");
    }
    render();
    poll(true);
  }
  async function runDup() {
    if (busy || !plan) return;
    const T = L();
    busy = "dup"; note = null; render();
    const P = { op: "dup", lang: lang() };
    if (plan.roots === 1 && nameVal.trim()) P.name = nameVal.trim();
    const r = await call(P, true);
    busy = "";
    if (!r.ok) { note = errNote(r); status(r.msg, "err"); }
    else {
      const w = warnText(r.r.warns), text = T.rDup(r.r.comps, r.r.footage);
      note = { k: w.length ? "warn" : "ok", text, more: (r.r.opened ? [T.rOpened(r.r.opened)] : []).concat(w) };
      status(text + (r.r.opened ? " → " + r.r.opened : ""), w.length ? "warn" : "ok");
    }
    render();
    poll(true);
  }

  function build() {
    if ($("#ogModal")) return;
    const M = doc.createElement("div");
    M.className = "modal og"; M.id = "ogModal"; M.hidden = true;
    M.innerHTML = `<div class="sheet og-sheet" role="dialog" aria-modal="true" aria-labelledby="ogTitle">
      <div class="og-head"><h2 id="ogTitle"></h2><button class="og-x" id="ogX" aria-label="close">${IC.x}</button></div>
      <p class="sub" id="ogSub"></p>
      <div id="ogErr" aria-live="polite"></div>
      <div class="og-body" id="ogBody"></div>
    </div>`;
    doc.body.appendChild(M);
    M.addEventListener("click", (e) => {
      if (e.target === M || e.target.closest("#ogX")) { close(); return; }
      if (e.target.closest("#ddGo")) { runDup(); return; }
      const a = e.target.closest("[data-act]");
      if (a && !a.disabled) { runAct(a.dataset.act); return; }
    });
    M.addEventListener("toggle", (e) => { if (e.target.classList && e.target.classList.contains("og-adv")) advOpen = e.target.open; }, true);
    M.addEventListener("input", (e) => {
      const k = e.target.dataset.t;
      if (k) { O[k] = e.target.value; saveO(); return; }
      if (e.target.id === "ddName") nameVal = e.target.value;
    });
    M.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      if (e.target.id === "ddName") { e.preventDefault(); runDup(); }
      else if (e.target.dataset.t) { e.preventDefault(); runAct("affix"); }
    });
  }
  function open(m) {
    build();
    mode = m === "deepdup" ? "deepdup" : "organize";
    note = null; err = null; peek = null; plan = null; busy = ""; nameKey = ""; nameVal = "";
    render(); $("#ogModal").hidden = false;
    poll(true); startPoll();
  }
  function close() { const M = $("#ogModal"); if (M) M.hidden = true; stopPoll(); }
  doc.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("#ogModal") && !$("#ogModal").hidden) close(); });

  root.FluxOrganize = { open, close, render, poll };
})(window);
