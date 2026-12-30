/* FLUX v6.5 — Marka Kiti (After Effects + Premiere Pro). Logo, dört renk ve yazı tipi bir kez girilir:
 *  - renkler: main.js durumundaki kategori renklerine yazılır (kartlar, önizleme ve eklenen öğeler aynı yerden okur); kapatınca eskisi döner.
 *  - yazı tipi: js/prcust.js alan varsayılanı olur (P.cx) + After Effects'te P.bf (host.jsx AE.fontCands). Kendi yazı tipi olan birleşim setleri değişmez.
 *  - logo: jsx/brand.jsx "brlogo" ile sekansa / kompozisyona köşe logosu olarak eklenir; seçiliyse / varsa yerinde güncellenir.
 * Kitler localStorage "flux.brand" içinde, yalnız bu bilgisayarda. */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s), esc = (x) => String(x === undefined || x === null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const T = () => window.I18N[document.documentElement.lang === "en" ? "en" : "tr"], B = () => T().brand, H = () => window.FluxHost || {};
  const KEY = "flux.brand", HEX = /^#[0-9A-F]{6}$/, MAX = 24;
  const NEW = (n) => ({ id: "k" + Date.now().toString(36) + Math.floor(Math.random() * 999), n: n || "", c: ["#ACDB3C", "#FFFFFF", "#111212", "#F4F7EC"], font: "", ps: "", logo: null, pos: 2, size: 14, anim: "fade", len: "all" });
  const D = { on: false, cur: 0, kits: [], back: null };
  try { const o = JSON.parse(localStorage.getItem(KEY) || "{}"); if (Array.isArray(o.kits)) Object.assign(D, o); } catch (e) { }
  D.kits = D.kits.filter((k) => k && Array.isArray(k.c)).map((k) => Object.assign(NEW(), k)); if (!D.kits.length) D.kits.push(NEW()); D.cur = Math.min(Math.max(0, D.cur | 0), D.kits.length - 1);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { say(B().full, "err"); } };
  const K = () => D.kits[D.cur];
  // Kit rengi -> main.js durum anahtarları
  const MAP = { txtAcc: 0, locAcc: 0, shA: 0, ctA: 0, bgA: 0, bgB: 1, bgC: 2, txtBox: 2, locBox: 2, shB: 3, ctInk: 3, locInk: 3 };
  const S = () => (H().state ? H().state() : null), subs = () => window.FluxSubs && window.FluxSubs.O;
  function push() { // renkleri + altyazı yazı tipini uygula (açıkken) ya da eskisini geri ver
    const s = S(); if (!s) return;
    if (D.on) {
      if (!D.back) { D.back = { c: {}, sf: subs() ? subs().font : "" }; Object.keys(MAP).forEach((k) => { D.back.c[k] = s[k]; }); }
      Object.keys(MAP).forEach((k) => { s[k] = K().c[MAP[k]]; });
      if (subs()) subs().font = K().font || D.back.sf || subs().font;
    } else if (D.back) { Object.keys(D.back.c).forEach((k) => { if (D.back.c[k] !== undefined) s[k] = D.back.c[k]; }); if (subs() && D.back.sf) subs().font = D.back.sf; D.back = null; }
    save(); if (H().recolor) H().recolor(); if (window.FluxSubs && window.FluxSubs.render && $("#subsBox")) window.FluxSubs.render(); badge();
  }
  let pt = 0; const later = () => { save(); clearTimeout(pt); if (D.on) pt = setTimeout(push, 160); };
  const badge = () => { document.body.classList.toggle("brand-on", D.on); };
  const font = () => (D.on && K().font ? K().font : ""), ps = () => (D.on ? K().ps || "" : "");

  // ---------------- Logo ----------------
  const st = { msg: "", kind: "", busy: false };
  const say = (m, k) => { st.msg = m || ""; st.kind = k || ""; const e = $("#brMsg"); if (e) { e.textContent = st.msg; e.className = "sil-msg " + st.kind; if (st.msg) e.scrollIntoView({ block: "nearest" }); } };
  const image = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("img")); i.src = url; });
  function colors(img) { // logodaki baskın renkler: 4 bit'lik kovalar, birbirine yakın olanlar elenir
    const c = document.createElement("canvas"), n = 72, k = n / Math.max(img.width, img.height); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    const g = c.getContext("2d"); g.drawImage(img, 0, 0, c.width, c.height); const p = g.getImageData(0, 0, c.width, c.height).data, M = {}; let all = 0;
    for (let i = 0; i < p.length; i += 4) { if (p[i + 3] < 200) continue; all++; const b = (p[i] >> 4) + "," + (p[i + 1] >> 4) + "," + (p[i + 2] >> 4), q = M[b] = M[b] || [0, 0, 0, 0]; q[0]++; q[1] += p[i]; q[2] += p[i + 1]; q[3] += p[i + 2]; }
    const out = []; Object.values(M).sort((a, b) => b[0] - a[0]).forEach((q) => { const r = [q[1] / q[0], q[2] / q[0], q[3] / q[0]]; if (q[0] / all > 0.02 && out.length < 6 && !out.some((o) => Math.abs(o[0] - r[0]) + Math.abs(o[1] - r[1]) + Math.abs(o[2] - r[2]) < 70)) out.push(r); });
    return out.map((r) => "#" + r.map((v) => ("0" + Math.round(v).toString(16)).slice(-2)).join("").toUpperCase());
  }
  // Logo renklerinden kit: en canlı -> ana, ikinci canlı -> ikinci; en koyu nötr -> zemin, en açık -> yazı (yoksa eskisi kalır)
  function suggest(L, old) {
    const f = L.map((h) => { const n = parseInt(h.slice(1), 16), r = [n >> 16, n >> 8 & 255, n & 255], M = Math.max(...r), m = Math.min(...r); return { h, sat: M ? (M - m) / M * (M / 255) : 0, l: (r[0] * .3 + r[1] * .59 + r[2] * .11) / 255 }; });
    const v = f.filter((x) => x.sat > .22).sort((a, b) => b.sat - a.sat), d = f.filter((x) => x.l < .2).sort((a, b) => a.l - b.l)[0], w = f.filter((x) => x.l > .88 && x.sat < .12)[0];
    const c = old.slice(); if (v[0]) c[0] = v[0].h; if (v[1]) c[1] = v[1].h; if (d) c[2] = d.h; if (w) c[3] = w.h; return c;
  }
  const toFs = (u) => { let p = decodeURIComponent(String(u || "")).replace(/^file:\/{2,3}/, ""); if (!/^[A-Za-z]:/.test(p) && p[0] !== "/") p = "/" + p; return p.replace(/\\/g, "/"); };
  async function pick() {
    let f = ""; try { const c = window.cep.fs, a = [false, false, B().logo, "", ["png", "jpg", "jpeg"]], r = c.showOpenDialogEx ? c.showOpenDialogEx(...a) : c.showOpenDialog(...a); f = r && r.data && r.data[0]; } catch (e) { say(B().noPick, "err"); return; }
    if (f) await setLogo(toFs(f));
  }
  async function setLogo(p) {
    try {
      const b = window.cep.fs.readFile(p, "Base64"); if (b.err) throw new Error("read"); const url = "data:image/" + (/png$/i.test(p) ? "png" : "jpeg") + ";base64," + b.data, im = await image(url);
      const k = Math.min(1, 240 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      K().logo = { p, w: im.width, h: im.height, t: c.toDataURL("image/png"), c: colors(im) }; save();
      if (/png$/i.test(p) && window.FluxMapsPlus && window.FluxMapsPlus.setLogoUrl) window.FluxMapsPlus.setLogoUrl(url).catch(() => 0); // Haritalar pin logosu
      say(""); render();
    } catch (e) { say(B().badLogo, "err"); }
  }
  async function place() {
    const k = K(); if (!k.logo || st.busy) return; st.busy = true; say(B().working); render();
    try {
      if (H().ensureHost) await H().ensureHost();
      const r = String(await H().evalScript(`Moraj.mgt('brlogo', ${JSON.stringify({ file: k.logo.p, w: k.logo.w, h: k.logo.h, name: k.n, pos: k.pos, size: k.size, anim: k.anim, len: k.len })})`) || ""), q = r.split("|");
      if (q[0] === "OK") say(q[1] === "2" ? B().upd : B().added, "ok"); else say(B().err[q[1]] || (T().errors && typeof T().errors[q[1]] === "string" && T().errors[q[1]]) || r || T().noHost, "err");
    } catch (e) { say(String(e.message || e), "err"); }
    st.busy = false; render(); say(st.msg, st.kind);
  }

  // ---------------- Pencere ----------------
  const css = (f) => { const c = window.PRV_CX && f ? window.PRV_CX.font(f, '"Hakimi", sans-serif', 700) : null; return c ? `font-family:${c.fam || '"Hakimi", sans-serif'};font-weight:${c.w || 700}` : 'font-family:"Hakimi", sans-serif;font-weight:700'; };
  function render() {
    const M = $("#brModal"); if (!M) return; const t = B(), k = K(), sg = (n, L) => `<div class="sil-row"><span>${esc(t[n])}</span><div class="seg">${L.map((x) => `<button data-o="${n}:${x}" class="${k[n] === x ? "on" : ""}">${esc(t.o[x])}</button>`).join("")}</div></div>`;
    $("#brT").textContent = t.t; $("#brSub").textContent = t.sub;
    $("#brBody").innerHTML = `<div class="br-kits">${D.kits.map((x, i) => `<button data-kit="${i}" class="${i === D.cur ? "on" : ""}"><i style="background:${esc(x.c[0])}"></i>${esc(x.n || t.noName + " " + (i + 1))}</button>`).join("")}${D.kits.length < MAX ? `<button data-new="1" title="${esc(t.add)}">+</button>` : ""}</div>
      <label class="br-on"><span><b>${esc(t.use)}</b><small>${esc(t.useT)}</small></span><input type="checkbox" id="brOn" ${D.on ? "checked" : ""}><i></i></label>
      <div class="br-pv" style="background:${esc(k.c[2])};color:${esc(k.c[3])}">${k.logo ? `<img src="${k.logo.t}" alt="">` : ""}<strong style="${esc(css(k.font))}">${esc(k.n || t.sample)}</strong><span style="background:${esc(k.c[0])};color:${esc(ink(k.c[0]))};${esc(css(k.font))}">${esc(t.btn)}</span><u style="background:${esc(k.c[1])}"></u></div>
      <div class="sil-row"><span>${esc(t.name)}</span><input class="inp" id="brName" maxlength="40" value="${esc(k.n)}" placeholder="${esc(t.nameP)}"></div>
      <div class="sil-row"><span>${esc(t.logo)}</span><button class="btn" id="brPick">${esc(k.logo ? t.change : t.choose)}</button></div>
      <div class="br-cols">${k.c.map((c, i) => `<button class="cpick" type="button" data-k="brand.${i}"><i style="background:${esc(c)}"></i><span>${esc(t.c[i])}</span></button>`).join("")}</div>
      ${k.logo && (k.logo.c || []).length ? `<div class="sil-row"><span class="br-lc">${k.logo.c.map((c) => `<i style="background:${esc(c)}"></i>`).join("")}</span><button class="btn" id="brAuto">${esc(t.auto)}</button></div>` : ""}
      <div class="sil-row"><span>${esc(t.font)}</span><button class="cu-font pcx-font br-font" id="brFont" type="button"><span style="${esc(css(k.font))}">${esc(k.font ? k.font.replace(/^ZT/, "").replace("-", " ") : t.fontDef)}</span></button></div>
      ${k.logo ? `<h3 class="br-h">${esc(t.corner)}</h3><div class="br-place"><div class="br-grid">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<button data-pos="${i}" class="${k.pos === i ? "on" : ""}" aria-label="${i + 1}"></button>`).join("")}</div><div>${sg("anim", ["fade", "pop", "none"])}${sg("len", ["all", "five"])}<label class="sil-r"><span>${esc(t.size)}</span><input type="range" id="brSize" min="4" max="60" step="1" value="${k.size}"><output>${pc(k.size)}</output></label></div></div>
      <div class="sil-foot"><button class="btn primary" id="brAdd" ${st.busy ? "disabled" : ""}>${esc(t.place)}</button></div>` : ""}
      ${D.kits.length > 1 ? `<button class="link br-del" id="brDel">${esc(M.dataset.del ? t.delSure : t.del)}</button>` : ""}<p id="brMsg" class="sil-msg ${st.kind}" role="status">${esc(st.msg)}</p>`;
  }
  const pc = (v) => (document.documentElement.lang === "en" ? v + "%" : "%" + v);
  const ink = (h) => { const n = parseInt(h.slice(1), 16) || 0; return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 140 ? "#111212" : "#FFFFFF"; };
  function build() {
    if ($("#brModal")) return;
    const M = document.createElement("div"); M.className = "modal og sil br"; M.id = "brModal"; M.hidden = true;
    M.innerHTML = `<div class="sheet og-sheet" role="dialog" aria-modal="true" aria-labelledby="brT"><div class="og-head"><h2 id="brT"></h2><button class="og-x" id="brX" aria-label="close"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div><p class="sub" id="brSub"></p><div class="og-body" id="brBody"></div></div>`;
    document.body.appendChild(M);
    M.addEventListener("click", (e) => {
      const b = e.target.closest("button"), k = K(); if (e.target === M || (b && b.id === "brX")) { close(); return; } if (!b) return;
      if (b.id !== "brDel") delete M.dataset.del;
      if (b.dataset.kit !== undefined) { D.cur = +b.dataset.kit; say(""); push(); render(); }
      else if (b.dataset.new) { D.kits.push(NEW()); D.cur = D.kits.length - 1; push(); render(); $("#brName").focus(); }
      else if (b.dataset.pos !== undefined) { k.pos = +b.dataset.pos; save(); render(); }
      else if (b.dataset.o) { const q = b.dataset.o.split(":"); k[q[0]] = q[1]; save(); render(); }
      else if (b.id === "brPick") pick(); else if (b.id === "brAdd") place();
      else if (b.id === "brAuto") { k.c = suggest(k.logo.c, k.c); later(); render(); }
      else if (b.id === "brFont") { e.stopPropagation(); window.FluxPrCust.fontPick(b, k.font, (v) => { k.font = v; k.ps = /^ZTHakimi/.test(v) ? v : window.FluxPrCust.psOf(v) || v; later(); render(); }); }
      else if (b.id === "brDel") { if (!M.dataset.del) { M.dataset.del = 1; render(); return; } delete M.dataset.del; D.kits.splice(D.cur, 1); D.cur = Math.max(0, D.cur - 1); push(); render(); }
    });
    M.addEventListener("input", (e) => { if (e.target.id === "brName") { K().n = e.target.value; save(); $(".br-pv strong").textContent = K().n || B().sample; $(".br-kits .on").lastChild.textContent = K().n || B().noName + " " + (D.cur + 1); } if (e.target.id === "brSize") { K().size = +e.target.value; save(); e.target.nextElementSibling.textContent = pc(K().size); } });
    M.addEventListener("change", (e) => { if (e.target.id === "brOn") { D.on = e.target.checked; push(); say(D.on ? B().onMsg : B().offMsg, "ok"); } });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !M.hidden && $("#cpop").hidden && !$("#pcxFdd")) close(); });
  }
  const getCol = (i) => K().c[i];
  function setCol(i, c) { if (!HEX.test(c)) return; K().c[i] = c; later(); const e = $(`#brModal .cpick[data-k="brand.${i}"] i`), v = $(".br-pv"); if (e) e.style.background = c; if (v) { if (i === 2) v.style.background = c; if (i === 3) v.style.color = c; if (i === 0) { const s = $("span", v); s.style.background = c; s.style.color = ink(c); } if (i === 1) $("u", v).style.background = c; } }
  function open() { build(); say(""); render(); $("#brModal").hidden = false; }
  function close() { const M = $("#brModal"); if (M) { M.hidden = true; delete M.dataset.del; } }
  window.FluxBrand = { open, close, font, ps, getCol, setCol, colors, suggest, setLogo, D, cols: () => (D.on ? K().c.slice() : []), push };
  badge();
})();
