/* FLUX v6.10 — Font listesi: her satır kendi fontuyla yazılır, kullanıcının sözü örnek metindir. Otomatik Vurgu ve Otomatik Altyazı kullanır.
 * open(düğme, {groups: [{h, L: [{ps, n, file, url}]}], cur, sample, auto: "Kendiliğinden" yazısı, mine: {t, go}, on(ps)}). Font yalnız satır görünürken yüklenir, liste kapanınca bırakılır. */
(function () {
  "use strict";
  const esc = (x) => String(x === undefined || x === null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const TX = { tr: { s: "Font ara", smp: "Örnek yazı", none: "Bu adla font yok.", no: "önizleme yok", wait: "Bilgisayardaki fontlar okunuyor…" }, en: { s: "Search fonts", smp: "Sample text", none: "No font with this name.", no: "no preview", wait: "Reading the fonts on this computer…" } };
  const T = () => TX[document.documentElement.lang === "en" ? "en" : "tr"], req = (m) => { try { const r = (window.cep_node && window.cep_node.require) || window.require; return typeof r === "function" ? r(m) : null; } catch (e) { return null; } };
  let box = null, btn0 = null, io = null, FF = [], N = 0, opt = null, Q = [], run = 0;
  /** Önce sistemdeki ad, olmazsa font dosyasının kendisi (yeni kurulan fontu Chromium görmeyebilir). Dönüş: FontFace ya da null */
  async function face(fam, x) {
    const src = [() => (x.ps ? `local("${x.ps.replace(/["\\]/g, "")}")` : null), () => (x.url ? `url("${x.url}")` : null), () => { if (!x.file || /\.ttc$/i.test(x.file)) return null; const f = req("fs"); if (!f || f.statSync(x.file).size > 3e7) return null; const b = f.readFileSync(x.file); return new Uint8Array(b).buffer; }];
    for (const s of src) { try { const v = s(); if (!v) continue; const f = new FontFace(fam, v); await f.load(); document.fonts.add(f); return f; } catch (e) { } }
    return null;
  }
  const items = () => opt.groups.reduce((a, g) => a.concat(g.L), []);
  async function pump() { // aynı anda en çok 3 font okunur
    if (run >= 3) return; const r = Q.shift(); if (!r) return; run++; const b = box, x = r._x;
    if (b && document.contains(r)) { const fam = "fpk" + (++N), f = await face(fam, x); if (box !== b) { if (f) try { document.fonts.delete(f); } catch (e) { } } else if (f) { FF.push(f); x.fam = fam; paint(r, x); } else { x.bad = 1; paint(r, x); } }
    run--; pump();
  }
  function paint(r, x) { const s = r.firstElementChild; r.classList.remove("wait"); if (x.css) s.style.cssText = x.css; if (x.fam) s.style.fontFamily = `"${x.fam}"`; if (x.bad) { r.classList.add("bad"); r.lastElementChild.textContent = x.n + " · " + T().no; } }
  function draw() {
    const l = box.querySelector(".fpk-l"), q = box.querySelector("[type=search]").value.trim().toLocaleLowerCase("tr"), smp = box.querySelector(".fpk-s").value.trim() || opt.sample; if (io) io.disconnect(); Q = []; l.innerHTML = "";
    io = window.IntersectionObserver ? new IntersectionObserver((E) => E.forEach((e) => { if (!e.isIntersecting) { const i = Q.indexOf(e.target); if (i >= 0) Q.splice(i, 1); return; } const x = e.target._x; if (x && !x.fam && !x.bad && Q.indexOf(e.target) < 0) { Q.push(e.target); pump(); } }), { root: l, rootMargin: "120px" }) : null;
    const F = document.createDocumentFragment(), row = (x) => { const b = document.createElement("button"); b.type = "button"; b.dataset.ps = x.ps; b._x = x; b.className = (x.ps === opt.cur ? "on " : "") + ""; b.innerHTML = `<b>${esc(x.ps ? smp : x.n)}</b><small>${esc(x.ps ? x.n : "")}</small>`; if (x.ps) { paint(b, x); if (!x.fam && !x.bad && !x.css) { b.classList.add("wait"); if (io) io.observe(b); } } F.appendChild(b); };
    if (opt.auto && !q) row({ ps: "", n: opt.auto }); let n = 0;
    opt.groups.forEach((g) => { const H = q ? g.L.filter((x) => (x.n + " " + x.ps).toLocaleLowerCase("tr").indexOf(q) >= 0) : g.L; if (!H.length) return; const p = document.createElement("p"); p.textContent = g.h; F.appendChild(p); H.forEach(row); n += H.length; });
    if (opt.wait || (!n && q)) { const p = document.createElement("p"); p.textContent = opt.wait ? T().wait : T().none; F.appendChild(p); }
    l.appendChild(F); const on = l.querySelector("button.on"); if (on && !q) l.scrollTop = on.offsetTop - l.clientHeight / 2 + 20;
  }
  function close(back) { if (!box) return; if (io) io.disconnect(); io = null; Q = []; box.remove(); box = null; FF.forEach((f) => { try { document.fonts.delete(f); } catch (e) { } }); FF = []; if (opt) items().forEach((x) => { delete x.fam; }); if (back && btn0 && document.contains(btn0)) btn0.focus(); }
  function open(b, o) {
    if (box) { const same = btn0 === b; close(); if (same) return; } opt = Object.assign({ groups: [], sample: "FLUX" }, o); btn0 = b; const t = T();
    box = document.createElement("div"); box.className = "fpk"; box.id = "fontPick"; box.innerHTML = `<div class="fpk-h"><input type="search" placeholder="${esc(t.s)}" aria-label="${esc(t.s)}" spellcheck="false"><input class="fpk-s" type="text" value="${esc(opt.sample)}" placeholder="${esc(t.smp)}" aria-label="${esc(t.smp)}" title="${esc(t.smp)}" maxlength="40" spellcheck="false"></div><div class="fpk-l"></div>${opt.mine ? `<button type="button" class="link fpk-m">${esc(opt.mine.t)}</button>` : ""}`;
    document.body.appendChild(box);
    const z = parseFloat(document.body.style.zoom) || 1, r = b.getBoundingClientRect(), W = window.innerWidth / z, H = window.innerHeight / z, w = Math.min(380, W - 16), h = Math.min(420, H - 16), x = Math.max(8, Math.min(W - w - 8, r.right / z - w)), dn = r.bottom / z + 4; box.style.cssText = `left:${x}px;width:${w}px;height:${h}px;top:${Math.max(8, dn + h > H - 8 ? (r.top / z - 4 - h > 8 ? r.top / z - 4 - h : H - 8 - h) : dn)}px`;
    draw(); const s = box.querySelector("[type=search]"); s.focus({ preventScroll: true });
    box.addEventListener("input", (e) => { if (e.target.type === "search") draw(); else { const v = e.target.value.trim() || opt.sample; box.querySelectorAll(".fpk-l button").forEach((k) => { if (k.dataset.ps) k.firstElementChild.textContent = v; }); } });
    box.addEventListener("click", (e) => { const k = e.target.closest("button"); if (!k) return; const f = opt; if (k.classList.contains("fpk-m")) { close(); f.mine.go(); return; } close(true); f.on(k.dataset.ps); });
    box.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.stopPropagation(); close(true); return; } if (e.key === "Enter" && e.target.tagName === "INPUT") { const q = s.value.trim() && box.querySelector(".fpk-l button"); if (q) q.click(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return; e.preventDefault(); const L = [...box.querySelectorAll(".fpk-l button")], i = L.indexOf(document.activeElement), k = L[e.key === "ArrowDown" ? i + 1 : i - 1]; if (k) k.focus(); else if (i === 0) s.focus();
    });
  }
  /** Fontlar okunup bitince açık liste yenilenir */
  function update(groups) { if (!box) return; items().forEach((x) => { const y = x.fam && groups.reduce((a, g) => a || g.L.find((k) => k.ps === x.ps), null); if (y) y.fam = x.fam; }); opt.groups = groups; opt.wait = false; draw(); }
  document.addEventListener("mousedown", (e) => { if (box && !box.contains(e.target) && !(btn0 && btn0.contains(e.target))) close(); }); window.addEventListener("resize", () => close());
  window.FluxFontPick = { open, close, update, isOpen: () => !!box, _face: face };
})();
