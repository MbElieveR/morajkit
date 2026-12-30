/* FLUX v5.2 — Ayarlar → "Modül tanısı"
 * host.jsx'i ve her modülü panelin kendi yükleyicisiyle (main.js loadSrc: $.evalFile + hata/satır) yeniden yükler ve tablo gösterir:
 * modül | dosya yüklendi mi | Moraj'a kayıtlı mı (Moraj.has / Moraj.mods) | tam hata (satır). Ayrıca panel tarafında dosyayı
 * statik denetler (UTF-8 BOM, ExtendScript önişlemci direktifine benzeyen "// @..." / "#..." satırları).
 * "Kopyala" düz metin raporu panoya yazar (kullanıcı destek için yapıştırır). Sonuç FluxHost.modErr'e de yazılır.
 */
(function () {
  "use strict";
  const MODS = ["counter", "fx", "overlay", "device", "carousel", "organize", "expr", "keys", "maps", "typo", "band", "mogrt", "prtools", "brand", "resize"];
  const TX = {
    tr: {
      row: "Modül tanısı", btn: "Tanıyı çalıştır", title: "Modül tanısı", sub: "After Effects / Premiere betik modülleri yeniden yüklenir; sonucu kopyalayıp bize gönderebilirsin.",
      run: "Yeniden çalıştır", copy: "Kopyala", close: "Kapat", copied: "Rapor panoya kopyalandı", working: "Modüller yükleniyor…",
      cols: ["Modül", "Yüklendi", "Kayıtlı", "Hata / not"], yes: "evet", no: "HAYIR", noHost: "Adobe uygulaması yok (tarayıcı önizlemesi): tanı yalnız After Effects / Premiere içinde çalışır.",
      env: "Ortam", mem: "Bellekteki host (önce)", hostRow: "host.jsx", allOk: "Tüm modüller yüklendi ve kayıtlı.", bad: (n) => `${n} modülde sorun var.`,
      bom: "UTF-8 BOM yok", dir: (l) => `satır ${l}: önişlemci direktifine benzeyen yorum`
    },
    en: {
      row: "Module diagnostics", btn: "Run diagnostics", title: "Module diagnostics", sub: "Reloads the After Effects / Premiere script modules; copy the result and send it to us.",
      run: "Run again", copy: "Copy", close: "Close", copied: "Report copied to the clipboard", working: "Loading modules…",
      cols: ["Module", "Loaded", "Registered", "Error / note"], yes: "yes", no: "NO", noHost: "No Adobe host (browser preview): diagnostics only run inside After Effects / Premiere.",
      env: "Environment", mem: "Host in memory (before)", hostRow: "host.jsx", allOk: "All modules loaded and registered.", bad: (n) => `${n} module(s) have problems.`,
      bom: "no UTF-8 BOM", dir: (l) => `line ${l}: comment looks like a preprocessor directive`
    }
  };
  const lang = () => { try { return JSON.parse(localStorage.getItem("moraj.v3") || "{}").lang === "en" ? "en" : "tr"; } catch (e) { return "tr"; } };
  const L = () => TX[lang()];
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // Panel tarafı statik denetim (CEP Node fs varsa)
  function staticCheck(file) {
    let fs = null;
    try { const r = window.require || (window.cep_node && window.cep_node.require); fs = r ? r("fs") : null; } catch (e) { fs = null; }
    if (!fs) return [];
    let buf; try { buf = fs.readFileSync(file); } catch (e) { return []; }
    const out = [], t = L();
    if (!(buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF)) out.push(t.bom);
    String(buf).split(/\r?\n/).forEach((ln, i) => { if (/^\s*\/\/\s*@|^\s*\/\*\s*@|^\s*#/.test(ln)) out.push(t.dir(i + 1)); });
    return out;
  }

  let last = null;
  async function run() {
    const H = window.FluxHost, t = L(), CFG = window.MORAJ_CONFIG || {};
    const R = { when: new Date().toISOString(), panel: CFG.version || "?", env: "", mem: "", host: null, mods: [], reg: "" };
    let he = {}; try { he = JSON.parse(window.__adobe_cep__.getHostEnvironment()); } catch (e) { }
    R.env = [he.appName || "-", he.appVersion || "", navigator.platform || "", (H && H.extPath && H.extPath()) || ""].join(" · ");
    if (!H || !H.cep) { R.noHost = true; return (last = R); }
    const ev = async (s) => String(await H.evalScript(s) || "");
    R.es = await ev("(function () { try { return 'ExtendScript ' + $.version + ' · ' + (typeof app !== 'undefined' && app.version ? app.version : '') + ' · ' + $.os; } catch (e) { return 'ERR ' + e; } })()");
    R.mem = await ev("(function () { try { return (typeof Moraj === 'object' && Moraj) ? 'v' + Moraj.version + ' feats=' + (Moraj.feats || '') + ' mods=' + (Moraj.mods ? Moraj.mods() : '?') : 'yok'; } catch (e) { return 'ERR ' + e; } })()");
    const base = H.extPath();
    const hr = await ev(H.loadSrc(base + "/jsx/host.jsx"));
    R.host = { ok: hr === "1", err: hr === "1" ? "" : hr.replace(/^0\|/, ""), ver: await ev("(typeof Moraj === 'object' && Moraj) ? String(Moraj.version) : ''"), st: staticCheck(base + "/jsx/host.jsx") };
    if (H.resetMods) H.resetMods();
    const err = {};
    for (const m of MODS) {
      const r = await ev(H.loadSrc(base + "/jsx/" + m + ".jsx"));
      const reg = await ev("(typeof Moraj === 'object' && Moraj && Moraj.has) ? Moraj.has(" + JSON.stringify(m) + ") : '?'");
      const row = { m, ok: r === "1", reg: reg === "1", err: r === "1" ? "" : r.replace(/^0\|/, ""), st: staticCheck(base + "/jsx/" + m + ".jsx") };
      if (!row.ok) err[m] = row.err || "?";
      R.mods.push(row);
    }
    R.reg = await ev("(typeof Moraj === 'object' && Moraj && Moraj.mods) ? Moraj.mods() : ''");
    H.modErr = err; H.hostErr = R.host.ok ? "" : R.host.err;
    return (last = R);
  }
  function text(R) {
    const t = L(), Y = (b) => (b ? t.yes : t.no);
    const lines = ["FLUX " + R.panel + " — " + t.title + " — " + R.when, t.env + ": " + R.env];
    if (R.noHost) return lines.concat([t.noHost]).join("\n");
    lines.push(R.es, t.mem + ": " + R.mem, "host.jsx: " + (R.host.ok ? "OK v" + R.host.ver : "HATA " + R.host.err) + (R.host.st.length ? " [" + R.host.st.join("; ") + "]" : ""));
    for (const r of R.mods) lines.push(`${r.m}.jsx: ${t.cols[1]}=${Y(r.ok)} ${t.cols[2]}=${Y(r.reg)}${r.err ? " — " + r.err : ""}${r.st.length ? " [" + r.st.join("; ") + "]" : ""}`);
    lines.push("Moraj.mods(): " + R.reg);
    return lines.join("\n");
  }
  function html(R) {
    const t = L();
    if (!R) return `<p class="dg-sum">${esc(t.working)}</p>`;
    if (R.noHost) return `<p class="dg-env">${esc(t.env)}: ${esc(R.env)}</p><p class="dg-sum warn">${esc(t.noHost)}</p>`;
    const bad = R.mods.filter((r) => !r.ok || !r.reg).length + (R.host.ok ? 0 : 1);
    const cell = (b) => `<td class="${b ? "y" : "n"}">${esc(b ? t.yes : t.no)}</td>`;
    const note = (r) => esc([r.err].concat(r.st).filter(Boolean).join(" · ")) || "—";
    return `<p class="dg-env">${esc(t.env)}: ${esc(R.env)}<br>${esc(R.es)}<br>${esc(t.mem)}: ${esc(R.mem)}</p>
      <p class="dg-sum ${bad ? "err" : "ok"}">${esc(bad ? t.bad(bad) : t.allOk)}</p>
      <div class="dg-wrap"><table class="dg-t"><thead><tr>${t.cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>
      <tr class="${R.host.ok ? "" : "bad"}"><td><b>host.jsx</b> <small>v${esc(R.host.ver || "?")}</small></td>${cell(R.host.ok)}<td>—</td><td class="e">${note(R.host)}</td></tr>
      ${R.mods.map((r) => `<tr class="${r.ok && r.reg ? "" : "bad"}"><td><b>${esc(r.m)}.jsx</b></td>${cell(r.ok)}${cell(r.reg)}<td class="e">${note(r)}</td></tr>`).join("")}
      </tbody></table></div><p class="dg-reg">Moraj.mods(): <code>${esc(R.reg || "—")}</code></p>`;
  }

  function ensureModal() {
    if ($("#diag")) return;
    const d = document.createElement("div");
    d.className = "modal"; d.id = "diag"; d.hidden = true;
    d.innerHTML = `<div class="sheet diag" role="dialog" aria-modal="true" aria-labelledby="dgTitle"><h2 id="dgTitle"></h2><p class="sub" id="dgSub"></p>
      <div id="dgBody"></div><div class="row"><span class="fbmsg" id="dgMsg"></span><button class="btn ghost" id="dgRun"></button><button class="btn ghost" id="dgCopy"></button><button class="btn primary" id="dgClose"></button></div></div>`;
    document.body.appendChild(d);
    d.addEventListener("click", (e) => { if (e.target === d) close(); });
    $("#dgClose").addEventListener("click", close);
    $("#dgRun").addEventListener("click", go);
    $("#dgCopy").addEventListener("click", () => {
      if (!last) return;
      const ta = document.createElement("textarea"); ta.value = text(last); document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (e) { }
      try { if (navigator.clipboard) navigator.clipboard.writeText(ta.value).catch(() => { }); } catch (e) { }
      ta.remove(); $("#dgMsg").textContent = L().copied;
    });
  }
  // Yalnız değişince yazılır (MutationObserver kendini tetiklemesin)
  const put = (s, v) => { const el = $(s); if (el && el.textContent !== v) el.textContent = v; };
  function labels() {
    const t = L();
    put("#setL7", t.row); put("#setDiag", t.btn);
    put("#dgTitle", t.title); put("#dgSub", t.sub); put("#dgRun", t.run); put("#dgCopy", t.copy); put("#dgClose", t.close);
  }
  let busy = false;
  async function go() {
    if (busy) return; busy = true;
    $("#dgMsg").textContent = ""; $("#dgBody").innerHTML = html(null); $("#dgCopy").disabled = true;
    try { await run(); } catch (e) { last = { panel: "?", when: "", env: String(e), noHost: true }; }
    $("#dgBody").innerHTML = html(last); $("#dgCopy").disabled = false; busy = false;
  }
  function open() { ensureModal(); labels(); const s = $("#set"); if (s) s.hidden = true; $("#diag").hidden = false; go(); }
  function close() { if ($("#diag")) $("#diag").hidden = true; }

  labels();
  const sb = $("#setDiag"); if (sb) sb.addEventListener("click", open);
  // Ayarlar her açılışta / dil değişince yeniden çizilir: etiketleri tazele
  const set = $("#set");
  if (set) new MutationObserver(labels).observe(set, { attributes: true, subtree: true, childList: true });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  window.FluxDiag = { run, text, open, last: () => last };
})();
