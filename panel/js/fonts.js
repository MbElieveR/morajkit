/* FLUX — Fontlar aracı
 * Paneldeki önizlemeler FLUX fontlarıyla (başlık: Menda, metin: ZT Hakimi) çizilir; AE'de aynı görünüm için
 * bu fontların sisteme kurulu olması gerekir. Bu araç fonts/desktop/lic_*.ttf|otf dosyalarını kullanıcının sistemine kurar:
 *   Windows: kullanıcı başına, yönetici izni gerekmeden: %LOCALAPPDATA%\Microsoft\Windows\Fonts\ + HKCU kayıt girdisi (reg.exe)
 *   macOS:   ~/Library/Fonts/
 * Font dosyaları lisanslıdır (lic_ ön eki): herkese açık depoda yoktur, kurulum paketiyle gelir.
 * Bir ailenin dosyası yoksa kartı "Font dosyası eklenmedi" der; dosya eklenince kendiliğinden kurulabilir olur.
 * Çekirdek (makeCore) saf Node koduyla yazıldı; testte sahte fs / child_process verilebilir.
 */
(function (root) {
  "use strict";

  // ---------------- Aileler ----------------
  // web: panelin webfont ağırlıkları (dosya yokken örnek satırlar bunlardan çizilir)
  const FAMILIES = [
    { id: "menda", name: "Menda", role: "head", css: "Menda", match: /^lic_menda[-_ ]/i, web: [500, 600, 700, 800, 900] },
    { id: "hakimi", name: "ZT Hakimi", role: "body", css: "Hakimi", match: /^lic_zt ?hakimi[-_ ]/i, web: [300, 400, 500, 600, 700, 800] },
    // v6.3: font birleşimlerinin açık lisanslı (OFL) fontları; ayrı aileler, tek kartta
    { id: "ofl", name: "Tipografi fontları", role: "combo", css: "Hakimi", match: /^ofl_/i, web: [], mixed: true }
  ];
  const FONT_RE = /\.(ttf|otf)$/i;
  // Stil adı -> ağırlık (uzun adlar önce: "ExtraBold" "Bold"dan önce yakalansın)
  const STYLES = [
    ["extrablack", 950, "Extra Black"], ["ultrablack", 950, "Ultra Black"], ["hairline", 100, "Hairline"], ["thin", 100, "Thin"],
    ["extralight", 200, "Extra Light"], ["ultralight", 200, "Ultra Light"], ["semilight", 350, "Semi Light"], ["light", 300, "Light"],
    ["regular", 400, "Regular"], ["book", 400, "Book"], ["normal", 400, "Regular"], ["medium", 500, "Medium"],
    ["demibold", 600, "Demi Bold"], ["semibold", 600, "Semi Bold"], ["extrabold", 800, "Extra Bold"], ["ultrabold", 800, "Ultra Bold"],
    ["bold", 700, "Bold"], ["black", 900, "Black"], ["heavy", 900, "Heavy"]
  ];
  const W_NAME = { 100: "Thin", 200: "Extra Light", 300: "Light", 400: "Regular", 500: "Medium", 600: "Semi Bold", 700: "Bold", 800: "Extra Bold", 900: "Black", 950: "Extra Black" };

  // "lic_ZTHakimi-ExtraBoldItalic.ttf" -> { weight: 800, italic: true, style: "Extra Bold Italic" }
  function parseStyle(file) {
    const base = String(file).replace(FONT_RE, "").replace(/^(?:lic|ofl)_/i, "");
    let s = (base.split(/[-_]/).slice(1).join("") || "regular").toLowerCase().replace(/\s+/g, "");
    let italic = false;
    if (/italic|oblique/.test(s)) { italic = true; s = s.replace(/italic|oblique/g, ""); }
    let weight = 400, label = "Regular";
    for (const st of STYLES) { if (s === st[0] || (s && s.indexOf(st[0]) === 0)) { weight = st[1]; label = st[2]; break; } }
    if (/^\d{3}$/.test(s)) { weight = Number(s); label = W_NAME[weight] || s; }
    if (!s && italic) label = "";
    return { weight, italic, style: ((label ? label + " " : "") + (italic ? "Italic" : "")).trim() || "Regular" };
  }

  // TTF / OTF ad tablosundan tam ad (nameID 4) ve PostScript adı (nameID 6)
  function readNames(buf) {
    const out = { full: "", ps: "" };
    try {
      const n = buf.readUInt16BE(4);
      let off = -1;
      for (let i = 0; i < n; i++) { const r = 12 + i * 16; if (buf.toString("latin1", r, r + 4) === "name") { off = buf.readUInt32BE(r + 8); break; } }
      if (off < 0) return out;
      const cnt = buf.readUInt16BE(off + 2), so = off + buf.readUInt16BE(off + 4);
      const best = {};
      for (let i = 0; i < cnt; i++) {
        const r = off + 6 + i * 12, pid = buf.readUInt16BE(r), lid = buf.readUInt16BE(r + 4), nid = buf.readUInt16BE(r + 6), len = buf.readUInt16BE(r + 8), o = so + buf.readUInt16BE(r + 10);
        if (nid !== 4 && nid !== 6) continue;
        let s = "", score = 0;
        if (pid === 3 || pid === 0) { for (let j = 0; j + 1 < len; j += 2) s += String.fromCharCode(buf.readUInt16BE(o + j)); score = pid === 3 && lid === 0x409 ? 3 : 2; }
        else if (pid === 1) { s = buf.toString("latin1", o, o + len); score = 1; }
        if (s && (!best[nid] || score > best[nid].score)) best[nid] = { s, score };
      }
      out.full = best[4] ? best[4].s : ""; out.ps = best[6] ? best[6].s : "";
    } catch (e) { }
    return out;
  }

  // ---------------- Çekirdek ----------------
  // env: { fs, path, cp, platform ("win32" | "darwin"), home, localAppData, winDir }
  function makeCore(env) {
    const fs = env.fs, path = env.path, isWin = env.platform === "win32", isMac = env.platform === "darwin";
    const REG_KEY = "HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Fonts";
    const P = isWin ? (path.win32 || path) : (path.posix || path);
    const join = (...a) => P.join(...a);
    const exists = (p) => { try { return fs.existsSync(p); } catch (e) { return false; } };
    const supported = isWin || isMac;
    const userDir = () => isWin ? join(env.localAppData || join(env.home, "AppData", "Local"), "Microsoft", "Windows", "Fonts")
      : isMac ? join(env.home, "Library", "Fonts") : "";
    const sysDirs = () => isWin ? [join(env.winDir || "C:\\Windows", "Fonts")] : isMac ? ["/Library/Fonts", "/System/Library/Fonts"] : [];
    const destName = (file) => String(file).replace(/^(?:lic|ofl)_/i, "");
    const destPath = (file) => join(userDir(), destName(file));

    // fonts/desktop klasöründeki dosyalar, ailelere göre
    function scan(srcDir) {
      let files = [];
      try { files = fs.readdirSync(srcDir).filter((f) => FONT_RE.test(f) && /^(?:lic|ofl)_/i.test(f)); } catch (e) { files = []; }
      return FAMILIES.map((F) => {
        const fl = files.filter((f) => F.match.test(f)).map((f) => Object.assign({ file: f, src: join(srcDir, f), dest: destPath(f), installed: isInstalled(f) }, parseStyle(f), F.mixed ? { style: destName(f).replace(FONT_RE, "").replace(/-Regular$/, "").replace("-", " ").replace(/([a-z])([A-Z])/g, "$1 $2") } : {}))
          .sort((a, b) => (a.weight - b.weight) || a.style.replace(/\s*Italic$/, "").localeCompare(b.style.replace(/\s*Italic$/, "")) || (a.italic - b.italic));
        return { id: F.id, name: F.name, role: F.role, css: F.css, web: F.web, files: fl, has: fl.length > 0, installed: fl.length > 0 && fl.every((x) => x.installed) };
      });
    }
    function isInstalled(file) {
      const n = destName(file);
      if (exists(destPath(file))) return true;
      return sysDirs().some((d) => exists(join(d, n)));
    }
    function regArgs(file, full) {
      const kind = /\.otf$/i.test(file) ? "OpenType" : "TrueType";
      return ["add", REG_KEY, "/v", `${full || destName(file).replace(FONT_RE, "")} (${kind})`, "/t", "REG_SZ", "/d", destPath(file), "/f"];
    }
    function execReg(args) {
      return new Promise((res, rej) => {
        try { env.cp.execFile("reg", args, { windowsHide: true }, (err) => err ? rej(err) : res()); } catch (e) { rej(e); }
      });
    }
    // Tek dosya kurulumu. Zaten kuruluysa kopyalamaz (Windows'ta kayıt girdisini yine de tazeler: zararsız, /f).
    async function install(srcDir, file) {
      if (!supported) return { file, status: "error", code: "OS" };
      const src = join(srcDir, file), dest = destPath(file);
      try {
        const already = isInstalled(file);
        if (!already) {
          const dir = userDir();
          if (!exists(dir)) fs.mkdirSync(dir, { recursive: true });
          fs.copyFileSync(src, dest);
        }
        if (isWin && exists(dest)) {
          let full = "";
          try { full = readNames(fs.readFileSync(src)).full; } catch (e) { }
          await execReg(regArgs(file, full));
        }
        return { file, dest, status: already ? "already" : "installed" };
      } catch (e) {
        return { file, dest, status: "error", code: (e && e.code) || "IO", msg: String((e && e.message) || e) };
      }
    }
    async function installFamily(srcDir, fam) {
      const out = [];
      for (const f of fam.files) out.push(await install(srcDir, f.file));
      return out;
    }
    return { supported, isWin, isMac, userDir, dirs: () => (supported ? [userDir()].concat(sysDirs()) : []), destPath, destName, scan, isInstalled, install, installFamily, regArgs, REG_KEY };
  }

  const api = { FAMILIES, parseStyle, readNames, makeCore };
  if (typeof window === "undefined" && typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  // ---------------- Panel arayüzü ----------------
  const doc = root.document;
  const nreq = (root.cep_node && root.cep_node.require) || (typeof root.require === "function" ? root.require : null);
  const $ = (s, r) => (r || doc).querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const lang = () => { try { return JSON.parse(localStorage.getItem("moraj.v3") || "{}").lang === "en" ? "en" : "tr"; } catch (e) { return "tr"; } };
  const t = () => ((root.I18N && root.I18N[lang()] && root.I18N[lang()].fonts) || (root.I18N && root.I18N.tr && root.I18N.tr.fonts) || {});

  function extPath() {
    try {
      const cep = root.__adobe_cep__;
      if (cep && cep.getSystemPath) {
        let p = decodeURIComponent(cep.getSystemPath("extension") || "").replace(/^file:\/{2,3}/, "");
        if (!/^[A-Za-z]:/.test(p) && p[0] !== "/") p = "/" + p;
        if (p.length > 1) return p.replace(/\\/g, "/");
      }
    } catch (e) { }
    let p = decodeURIComponent(root.location.pathname || "").replace(/\/[^/]*$/, "");
    if (/^\/[A-Za-z]:/.test(p)) p = p.slice(1);
    return p;
  }
  let core = null, srcDir = "";
  function getCore() {
    if (core || !nreq) return core;
    try {
      const os = nreq("os"), proc = (root.cep_node && root.cep_node.process) || root.process || {}, envv = proc.env || {};
      const platform = os.platform();
      core = makeCore({ fs: nreq("fs"), path: nreq("path"), cp: nreq("child_process"), platform, home: os.homedir(),
        localAppData: envv.LOCALAPPDATA, winDir: envv.WINDIR || envv.SystemRoot });
      srcDir = extPath() + "/fonts/desktop";
    } catch (e) { core = null; }
    return core;
  }

  // fonts/desktop/<dosya> için @font-face (bir kez)
  const faces = {};
  function faceFor(file) {
    if (faces[file]) return faces[file];
    const fam = "ffx-" + file.replace(FONT_RE, "").replace(/[^A-Za-z0-9_-]/g, "");
    let st = $("#ffFaces");
    if (!st) { st = doc.createElement("style"); st.id = "ffFaces"; doc.head.appendChild(st); }
    st.appendChild(doc.createTextNode(`@font-face{font-family:'${fam}';src:url("fonts/desktop/${encodeURIComponent(file)}");font-display:swap}\n`));
    faces[file] = fam;
    return fam;
  }
  // v6.7 Kendi fontların: kullanıcının seçtiği dosyalar kendi bilgisayarına kurulur; FLUX dosyaları saklamaz ve dağıtmaz
  const MKEY = "flux.myfonts"; let mine = []; try { mine = JSON.parse(localStorage.getItem(MKEY) || "[]").filter((x) => x && x.f); } catch (e) { mine = []; }
  function mineHTML(L, C) {
    return `<section class="ff-fam" data-fam="mine"><header><div class="ff-ti"><h3>${esc(L.mine)}</h3><small>${esc(L.mineT)}</small></div><button class="btn primary" id="ffAdd"${!C || !C.supported || busy ? " disabled" : ""}>${esc(busy === "mine" ? L.installing : L.mineAdd)}</button></header>
      ${mine.length ? `<div class="ff-rows">${mine.map((x) => { const ok = C && C.isInstalled(x.f); return `<div class="ff-row${ok ? " is-ok" : ""}"><span class="ff-st"><b>${esc(x.n || x.f)}</b></span><span class="ff-smp" style="font-family:'${esc(String(x.n || "").replace(/['"\\]/g, ""))}','${esc(String(x.p || "").replace(/['"\\]/g, ""))}'">${esc(L.sampleBody || "Hareket ığşçöü 0123")}</span><i class="ff-dot" title="${esc(ok ? L.installed : L.notInstalled)}"></i></div>`; }).join("")}</div>` : ""}</section>`;
  }
  async function addMine() { // dönüş: {n, bad} ya da null (vazgeçildi)
    const C = getCore(), L = t(), N = nreq; if (!C || !N) throw new Error("node"); let F = [];
    try { const c = root.cep.fs, a = [true, false, L.mineAdd, "", ["ttf", "otf"]], r = c.showOpenDialogEx ? c.showOpenDialogEx(...a) : c.showOpenDialog(...a); F = (r && r.data) || []; } catch (e) { msg.mine = { k: "is-err", s: L.noDlg }; if ($("#ffModal")) render(); throw e; }
    F = F.map((u) => { let p = decodeURIComponent(String(u)).replace(/^file:\/{2,3}/, ""); if (!/^[A-Za-z]:/.test(p) && p[0] !== "/") p = "/" + p; return p; }).filter((p) => FONT_RE.test(p)); if (!F.length) return null;
    const draw = () => { if ($("#ffModal")) render(); }; busy = "mine"; msg.mine = null; draw(); let bad = 0, code = "";
    for (const p of F) { const P = N("path"), f = P.basename(p), r = await C.install(P.dirname(p), f); if (r.status === "error") { bad++; code = code || r.code; continue; } let nm = {}; try { nm = readNames(N("fs").readFileSync(p)); } catch (e) { } mine = mine.filter((x) => x.f !== f).concat([{ f, n: nm.full, p: nm.ps }]); }
    try { localStorage.setItem(MKEY, JSON.stringify(mine)); } catch (e) { } busy = ""; msg.mine = bad ? { k: "is-err", s: L.failed(bad, code) } : { k: "is-ok", s: L.restart }; draw(); return { n: F.length, bad };
  }
  async function installFiles(L) { const C = getCore(); if (!C || !C.supported) throw new Error("node"); let bad = 0; for (const f of L) if ((await C.install(srcDir, f)).status === "error") bad++; return { n: L.length, bad }; }
  /* v6.9: kutuyla gelen fontlar kendiliğinden kurulur; kimse Fontlar aracını açmak zorunda kalmaz. Yeni font dosyası gelince bir kez daha bakılır,
   * kullanıcının sonradan sildiği font geri kurulmaz. Yalnız kullanıcının kendi font klasörüne yazılır (yönetici izni istemez). */
  const AKEY = "flux.fonts.auto", NKEY = "flux.fonts.new";
  async function autoInstall() {
    const C = getCore(); if (!C || !C.supported) return 0; let F = [], old = []; try { F = nreq("fs").readdirSync(srcDir).filter((f) => FONT_RE.test(f) && /^(ofl_|lic_ZTHakimi)/i.test(f)); old = JSON.parse(localStorage.getItem(AKEY) || "[]") || []; } catch (e) { return 0; }
    const L = F.filter((f) => old.indexOf(f) < 0), done = []; let n = 0;
    for (const f of L) { if (C.isInstalled(f)) { done.push(f); continue; } const x = await C.install(srcDir, f); if (x.status !== "error") { n++; done.push(f); } await new Promise((q) => setTimeout(q, 30)); }
    try { if (done.length) localStorage.setItem(AKEY, JSON.stringify(old.concat(done))); if (n) sessionStorage.setItem(NKEY, "1"); } catch (e) { } return n;
  }
  /** Kutuda olup bilgisayarda kurulu olmayan fontların adı */
  const missing = () => { const C = getCore(); if (!C || !C.supported) return []; try { return nreq("fs").readdirSync(srcDir).filter((f) => FONT_RE.test(f) && /^(ofl_|lic_)/i.test(f) && !C.isInstalled(f)).map((f) => C.destName(f).replace(FONT_RE, "")); } catch (e) { return []; } };
  const fresh = () => { try { return sessionStorage.getItem(NKEY) === "1"; } catch (e) { return false; } };
  /** Font klasörlerinde adı kalıba uyan dosyalar: {PostScript adı: () => ArrayBuffer} */
  function locate(RE) {
    const C = getCore(), o = {}; if (!C) return o; const fs = nreq("fs"), P = nreq("path");
    C.dirs().forEach((d) => { let F = []; try { F = fs.readdirSync(d); } catch (e) { } F.filter((f) => FONT_RE.test(f) && RE.some((x) => x.test(f))).forEach((f) => { try { const b = fs.readFileSync(P.join(d, f)), ps = readNames(b).ps; if (ps && !o[ps]) o[ps] = () => new Uint8Array(b).buffer; } catch (e) { } }); });
    return o;
  }
  const ROLE_T = (r, L) => r === "head" ? L.roleHead : r === "combo" ? (lang() === "en" ? "Font pairings" : "Font birleşimleri") : L.roleBody;
  let busy = "", msg = {};

  function rowsHTML(F, L) {
    const sample = esc(F.role === "head" ? (L.sampleHead || "FLUX Hareket") : (L.sampleBody || "Hareket 0123456789"));
    // Dosya varsa örnek satır o dosyanın kendisiyle çizilir (gerçek ağırlık / italik); yoksa panel webfont'u
    const rows = F.files.length
      ? F.files.map((f) => ({ w: f.weight, it: f.italic, st: f.style, ok: f.installed, fam: faceFor(f.file) }))
      : F.web.map((w) => ({ w, it: false, st: W_NAME[w] || String(w), ok: null, fam: "" }));
    return rows.map((r) => `<div class="ff-row${r.ok ? " is-ok" : ""}">
        <span class="ff-st"><b>${esc(r.st)}</b><em>${r.w}</em></span>
        <span class="ff-smp" style="font-family:${r.fam ? `'${r.fam}',` : ""}'${F.css}';font-weight:${Math.min(900, r.w)};font-style:${r.it ? "italic" : "normal"}">${sample}</span>
        ${r.ok === null ? "" : `<i class="ff-dot" title="${esc(r.ok ? L.installed : L.notInstalled)}"></i>`}
      </div>`).join("");
  }
  function famHTML(F, L, C) {
    let state, btn;
    if (F.has === null) { state = ""; btn = ""; }   // CEP dışı: klasör okunamaz, durum bilinmez
    else if (!F.has) { state = `<span class="ff-pill miss">${esc(L.noFile)}</span>`; btn = ""; }
    else if (F.installed) { state = `<span class="ff-pill is-ok">${esc(L.installed)}</span>`; btn = `<button class="btn ghost ff-go" data-ff="${F.id}">${esc(L.reinstall)}</button>`; }
    else {
      const n = F.files.filter((x) => x.installed).length;
      state = `<span class="ff-pill">${esc(n ? L.partial(n, F.files.length) : L.notInstalled)}</span>`;
      btn = `<button class="btn primary ff-go" data-ff="${F.id}"${!C || !C.supported || busy ? " disabled" : ""}>${esc(busy === F.id ? L.installing : L.install)}</button>`;
    }
    const hint = F.has === false ? `<p class="ff-hint">${esc(L.noFileHint(F.id === "menda" ? "lic_menda-*.ttf / .otf" : "lic_" + F.name.replace(/\s+/g, "") + "-*.ttf"))}</p>` : "";
    return `<section class="ff-fam" data-fam="${F.id}">
      <header><div class="ff-ti"><h3 style="font-family:'${F.css}'">${esc(F.name)}</h3><small>${esc(ROLE_T(F.role, L))} · ${F.has ? L.styles(F.files.length) : L.webOnly}</small></div>${state}${btn}</header>
      <div class="ff-rows">${rowsHTML(F, L)}</div>${hint}
    </section>`;
  }
  function families(C) {
    if (C) return C.scan(srcDir);
    return FAMILIES.map((F) => ({ id: F.id, name: F.name, role: F.role, css: F.css, web: F.web, files: [], has: null, installed: false }));
  }
  function render() {
    const M = $("#ffModal"); if (!M) return;
    const L = t(), C = getCore();
    $("#ffTitle", M).textContent = L.title || "Fonts";
    $("#ffSub", M).textContent = L.sub || "";
    $("#ffLic", M).textContent = L.license || "";
    $("#ffClose", M).textContent = L.close || "OK";
    const env = !C ? L.noNode : !C.supported ? L.noOS : "";
    $("#ffEnv", M).textContent = env || "";
    $("#ffEnv", M).hidden = !env;
    $("#ffList", M).innerHTML = families(C).map((F) => famHTML(F, L, C)).join("") + mineHTML(L, C);
    const ms = Object.keys(msg).map((k) => msg[k]).filter(Boolean);
    $("#ffNote", M).innerHTML = ms.map((m) => `<p class="ff-msg ${m.k}">${esc(m.s)}</p>`).join("");
  }
  function build() {
    if ($("#ffModal")) return;
    const M = doc.createElement("div");
    M.className = "modal ff"; M.id = "ffModal"; M.hidden = true;
    M.innerHTML = `<div class="sheet ff-sheet" role="dialog" aria-modal="true" aria-labelledby="ffTitle">
      <div class="ff-head"><h2 id="ffTitle"></h2><button class="ff-x" id="ffX" aria-label="close"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div>
      <p class="sub" id="ffSub"></p>
      <p class="ff-env" id="ffEnv" hidden></p>
      <div class="ff-list" id="ffList"></div>
      <div class="ff-note" id="ffNote" aria-live="polite"></div>
      <p class="ff-lic" id="ffLic"></p>
      <div class="row"><span class="fbmsg"></span><button class="btn primary" id="ffClose"></button></div>
    </div>`;
    doc.body.appendChild(M);
    M.addEventListener("click", async (e) => {
      if (e.target === M || e.target.closest("#ffClose") || e.target.closest("#ffX")) { close(); return; }
      if (e.target.closest("#ffAdd")) { if (!busy) addMine().catch(() => 0); return; }
      const b = e.target.closest(".ff-go"); if (!b || busy) return;
      const C = getCore(); if (!C) return;
      const F = C.scan(srcDir).find((x) => x.id === b.dataset.ff); if (!F || !F.has) return;
      const L = t();
      busy = F.id; msg[F.id] = null; render();
      const res = await C.installFamily(srcDir, F);
      busy = "";
      const errs = res.filter((r) => r.status === "error");
      msg[F.id] = errs.length ? { k: "is-err", s: L.failed(errs.length, errs[0].code || "") } : { k: "is-ok", s: L.restart };
      render();
    });
  }
  function open() { build(); msg = {}; render(); $("#ffModal").hidden = false; }
  function close() { const M = $("#ffModal"); if (M) M.hidden = true; }
  doc.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

  root.FluxFonts = Object.assign(api, { open, close, render, locate, installFiles, autoInstall, fresh, missing, mine: () => mine.slice(), pickMine: addMine });
  setTimeout(() => { autoInstall().catch(() => 0); }, 4000);
})(typeof window !== "undefined" ? window : this);
