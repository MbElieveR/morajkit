/* FLUX v5.5 prcust — Premiere "Eklemeden önce özelleştir" çekmecesi (sözleşme: tools/PRCUST-API.md)
 * Premiere'de kart tıklanınca açılır: sekans oranında büyük canlı önizleme (js/prclip.js ile MOV'un AYNI çizimi),
 * PRV_PARAMS[cat](id, P) alanları (AE Özelleştir — js/cust.js — ile aynı görünüm ve gruplar), "Varsayılana dön",
 * "Sekansa ekle" (PR.clip, oynatma imlecine) ve seçili FLUX klibi aynı öğeyse "Seçili klibi güncelle".
 * Değerler P.cx olarak payload'a girer (yalnız varsayılandan farklı olanlar); öğe başına son ayarlar localStorage'da
 * ("flux.prcust"), main.js payload() her yola (tık, Ekle, sürükle-bırak) ekler (FluxPrCust.attach).
 * Kategoriler geneldir: PRV_PARAMS[cat] tanımlı ve PRCLIP.supports(cat, id) olan her tür (bg / look / overlay: ajan prfx3).
 * Klibin yanındaki <taban>.json (PRCLIP render yazar) id + cx'i taşır; host Moraj.info() -> fsel ile okur.
 */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (x) => String(x === undefined || x === null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const en = () => document.documentElement.lang === "en";
  const L = () => window.I18N[en() ? "en" : "tr"];
  const U = () => L().pcx || {};
  const H = () => window.FluxHost || {};
  const PC = () => window.PRCLIP;
  const SK = "flux.prcust";
  const st = { open: false, cat: "", id: "", P0: null, F: [], val: {}, def: null, seq: { w: 1920, h: 1080, fps: 30 }, t0: 0, raf: 0, play: true, scrub: -1,
    dur: 3, sel: null, busy: false, msg: "", bg: "dark", fonts: null, fontsP: null, tm: 0, from: "",
    msel: null, live: true, dirty: new Set(), mbusy: false, mpend: null }; // v5.9.4 mgtq: seçili FLUX şablon (MOGRT) klibi + canlı uygula

  // ---------------- Kayıt (öğe başına son ayarlar) ----------------
  const store = () => { try { return JSON.parse(localStorage.getItem(SK) || "{}") || {}; } catch (e) { return {}; } };
  const saved = (cat, id) => { const o = store()[cat + ":" + id]; return o && typeof o === "object" ? o : {}; };
  function persist() {
    const o = store(), k = st.cat + ":" + st.id;
    if (Object.keys(st.val).length) o[k] = st.val; else delete o[k];
    try { localStorage.setItem(SK, JSON.stringify(o)); } catch (e) { }
  }
  // main.js payload(): son ayarları ekle (çekmece açık değilken de: sürükle-bırak / çift tık)
  // v6.5 Marka Kiti: yazı tipi varsayılanı Hakimi olan alanlar markanın yazı tipini alır; öğeye elle seçilen önce gelir
  const BR = () => (window.FluxBrand && window.FluxBrand.font()) || "";
  const brandF = (F) => { const b = BR(); return b && F ? F.map((f) => (f.t === "font" && /^(?:ZT)?Hakimi/i.test(String(f.def)) ? Object.assign({}, f, { def: b, brand: 1 }) : f)) : F; };
  const withB = (F, v) => { const o = {}; (F || []).forEach((f) => { if (f.brand) o[f.k] = f.def; }); return Object.assign(o, v); };
  function attach(cat, id, P) {
    const v = BR() ? withB(fieldsOf(cat, id, P), saved(cat, id)) : saved(cat, id);
    if (BR() && AE()) P.bf = window.FluxBrand.ps(); // alanı olmayan yazılar da (konum etiketi ...)
    if (Object.keys(v).length) P.cx = Object.assign({}, v); else delete P.cx;
    return P;
  }

  // ---------------- Şema ----------------
  const AE = () => !(H().isPR && H().isPR()) && !!window.FluxAeCx; // v6: After Effects'te alanlar js/aecx.js'ten
  const fieldsOf = (cat, id, P) => {
    if (AE()) return brandF(window.FluxAeCx.fields(cat, id, P || {}));
    const f = window.PRV_PARAMS && window.PRV_PARAMS[cat];
    if (typeof f !== "function") return null;
    try { const a = f(id, P || {}); return Array.isArray(a) && a.length ? brandF(a.filter((x) => x && x.k && x.t)) : null; } catch (e) { return null; }
  };
  // prfx3 eki (PRCUST-API.md): PRV_PARAMS[cat].actions / .note / .video — bg / overlay / look / el (+ yeni türler)
  const spec = (cat) => (window.PRV_PARAMS && window.PRV_PARAMS[cat]) || null;
  const FX3 = () => window.PRFX3 || null;
  function acts(cat, id, P) { // null = klasik yol (Sekansa ekle + Seçili klibi güncelle, PRCLIP.render + Moraj.run)
    const S = spec(cat); if (!S || S.actions === undefined) return null;
    if (FX3() && FX3().actions) return FX3().actions(cat, id, P);
    try { const a = typeof S.actions === "function" ? S.actions(id, P || {}) : S.actions; return Array.isArray(a) ? a.slice() : []; } catch (e) { return []; }
  }
  function noteOf(cat, id, P) {
    const S = spec(cat); if (!S || typeof S.note !== "function") return "";
    try { return String(S.note(id, P || {}, en() ? "en" : "tr") || ""); } catch (e) { return ""; }
  }
  const OVER = ["bg", "overlay", "look"]; // PRFX3.previewOver ile önizlenir
  function can(cat, id) {
    if (AE()) return !!fieldsOf(cat, id, rawP(cat, id));
    if (!PC() || !fieldsOf(cat, id, rawP(cat, id))) return false;
    if (acts(cat, id, rawP(cat, id)) !== null) return !!FX3(); // eylemli türler: boş liste de açılır (not gösterilir)
    try { return PC().supports(cat, id, rawP(cat, id)); } catch (e) { return false; }
  }
  // payload (son ayarlar olmadan): varsayılanlar bundan hesaplanır
  function rawP(cat, id) {
    let P = {};
    try { P = H().payload ? H().payload(cat, id) : { cat, id }; } catch (e) { P = { cat, id }; }
    P = Object.assign({}, P); delete P.cx;
    return P;
  }
  const same = (a, b) => (typeof a === "number" || typeof b === "number") ? Math.abs(Number(a) - Number(b)) < 1e-9 : String(a).toUpperCase() === String(b).toUpperCase();
  const fdef = (f) => (f.def === undefined || f.def === null ? (f.t === "bool" ? false : f.t === "num" ? 0 : "") : f.def);
  const cur = (f) => (Object.prototype.hasOwnProperty.call(st.val, f.k) ? st.val[f.k] : fdef(f));
  const lab = (f) => (en() ? f.en || f.tr : f.tr || f.en) || f.k;
  const grp = (f) => (en() ? f.ge || f.g : f.g) || (en() ? "General" : "Genel");
  const P1 = () => { const P = Object.assign({}, st.P0), v = withB(st.F, st.val); if (Object.keys(v).length) P.cx = v; return P; };

  // ---------------- Çekmece ----------------
  const ICON = {
    play: '<svg viewBox="0 0 20 20"><path d="M7 5.2v9.6l7.6-4.8z"/></svg>', pause: '<svg viewBox="0 0 20 20"><path d="M7 5v10M13 5v10"/></svg>',
    x: '<svg viewBox="0 0 20 20"><path d="m5 5 10 10M15 5 5 15"/></svg>', add: '<svg viewBox="0 0 20 20"><path d="M10 4.5v11M4.5 10h11"/></svg>',
    upd: '<svg viewBox="0 0 20 20"><path d="M15.5 8.5A5.6 5.6 0 0 0 5.2 7M4.5 11.5A5.6 5.6 0 0 0 14.8 13"/><path d="M5 3.8V7h3.2M15 16.2V13h-3.2"/></svg>',
    rst: '<svg viewBox="0 0 20 20"><path d="M4.8 9.6a5.4 5.4 0 1 0 1.7-3.9"/><path d="M4.5 3.6v3.2h3.2"/></svg>',
    bg: '<svg viewBox="0 0 20 20"><rect x="3.5" y="3.5" width="13" height="13" rx="2"/><path d="M3.5 10h13M10 3.5v13"/></svg>',
    adj: '<svg viewBox="0 0 20 20"><rect x="3.5" y="5" width="13" height="10" rx="1.6"/><path d="M3.5 9h13"/></svg>'
  };
  function ensureDom() {
    let d = $("#pcx");
    if (d) return d;
    d = document.createElement("aside");
    d.className = "drawer pcx"; d.id = "pcx"; d.hidden = true; d.setAttribute("aria-labelledby", "pcxTitle");
    d.innerHTML = `<div class="dh"><div><em class="eye" id="pcxEye"></em><h2 id="pcxTitle"></h2></div><button class="icon" id="pcxClose" type="button">${ICON.x}</button></div>
      <div class="pcx-stage"><div class="pcx-pv" id="pcxPv"><canvas id="pcxCv" width="640" height="360"></canvas><img class="pcx-vid" id="pcxVid" alt="" hidden><span class="pcx-dim" id="pcxDim"></span></div>
        <div class="pcx-tl"><button class="pcx-play" id="pcxPlay" type="button"></button><input class="pcx-scrub" id="pcxScrub" type="range" min="0" max="1000" value="0" step="1"><span class="pcx-time" id="pcxTime"></span><button class="pcx-bgb" id="pcxBg" type="button">${ICON.bg}</button></div></div>
      <div class="pcx-sel" id="pcxSel" hidden></div>
      <div class="dbody pcx-body" id="pcxBody"></div>
      <div class="dfoot pcx-foot"><p class="pcx-msg" id="pcxMsg" aria-live="polite"></p>
        <div class="pcx-btns"><button class="btn ghost pcx-rst" id="pcxReset" type="button">${ICON.rst}<span></span></button><button class="btn ghost pcx-upd" id="pcxUpd" type="button" hidden>${ICON.upd}<span></span></button><button class="btn ghost pcx-adj" id="pcxAdj" type="button" hidden>${ICON.adj}<span></span></button><button class="btn lime pcx-add" id="pcxAdd" type="button">${ICON.add}<span></span></button></div></div>`;
    document.body.appendChild(d);
    return d;
  }
  async function open(cat, id, card, cx, from) {
    const d = ensureDom(), it = itemOf(cat, id);
    const P0 = rawP(cat, id), F = fieldsOf(cat, id, P0);
    if (!F) return false;
    if (st.open && (st.cat !== cat || st.id !== id)) markCard(false);
    st.inl = false; d.insertBefore($("#pcxBody"), $(".pcx-foot", d)); // v6: gövde bölmedeyse çekmeceye döner
    Object.assign(st, { open: true, cat, id, P0, F, val: cx ? clean(cx, F) : clean(saved(cat, id), F), def: null, play: true, scrub: -1, msg: "", sel: null, from: cx ? (from || "clip") : "", msel: null, dirty: new Set() });
    if (cx) persist();
    d.hidden = false; document.body.classList.add("pcxon");
    const custD = $("#cust"); if (custD && !custD.hidden) { custD.hidden = true; document.body.classList.remove("custon"); }
    $("#pcxEye").textContent = ((L().tabs || {})[cat] || cat) + " · " + (U().eye || "");
    $("#pcxTitle").textContent = it ? (en() ? it.en || it.tr : it.tr || it.en) : id;
    markCard(true, card);
    labels(); renderBody(); rebuild(); start();
    info().then(() => { size(); rebuild(); }); // sekans boyutu + seçili FLUX klibi
    return true;
  }
  function close() {
    const d = $("#pcx"); if (d) d.hidden = true;
    st.open = false; cancelAnimationFrame(st.raf); st.raf = 0; fontClose(); markCard(false);
    document.body.classList.remove("pcxon");
    if (window.FluxUI) window.FluxUI.on("det");
  }
  // v6: aynı alanlar çekmece açılmadan seçili öğe bölmesinde (js/ui6.js #u6det). Kayıt, renk seçici ve yazı tipi listesi ortaktır.
  function inline(cat, id, box) {
    if (st.open) return true;
    fontClose(); ensureDom(); const P0 = cat ? rawP(cat, id) : null, F = cat && can(cat, id) ? fieldsOf(cat, id, P0) : null;
    if (!F || !F.length) { st.inl = false; box.hidden = true; return false; }
    Object.assign(st, { inl: true, cat, id, P0, F, val: clean(saved(cat, id), F), sel: null, msel: null, from: "", acts: null, dirty: new Set() });
    box.hidden = false; const body = $("#pcxBody"); if (body.parentNode !== box) box.appendChild(body);
    renderBody(); inlMark(); return true;
  }
  const inlMark = () => { const b = $("#u6rst"); if (b) b.hidden = !st.inl || !Object.keys(st.val).length; };
  function markCard(on, card) {
    $$(".card.pcx-on").forEach((c) => c.classList.remove("pcx-on"));
    if (on) $$(`.card[data-cat="${st.cat}"][data-id="${st.id}"]`).forEach((c) => c.classList.add("pcx-on"));
    void card;
  }
  const itemOf = (cat, id) => { const K = window.MORAJ || {}; return (K[cat] || []).find((x) => x.id === id) || null; };
  // yalnız şemada olan + varsayılandan farklı değerler kalır
  function clean(v, F) {
    const o = {};
    (F || []).forEach((f) => { if (v && Object.prototype.hasOwnProperty.call(v, f.k) && v[f.k] !== null && v[f.k] !== undefined && !same(v[f.k], fdef(f))) o[f.k] = v[f.k]; });
    return o;
  }
  function labels() {
    const u = U();
    $("#pcxClose").setAttribute("aria-label", u.close || "Kapat"); $("#pcxClose").title = u.close || "";
    $("span", $("#pcxReset")).textContent = u.reset; $("#pcxReset").title = u.reset; $("span", $("#pcxAdd")).textContent = u.add; $("span", $("#pcxUpd")).textContent = u.upd;
    $("#pcxAdd").title = u.addT || ""; $("#pcxUpd").title = u.updT || "";
    const LB = (a) => { const x = FX3() && FX3().LABEL && FX3().LABEL[a]; return x ? (en() ? x.en : x.tr) : (a === "applyAdj" ? u.adj : u.add); };
    $("span", $("#pcxAdj")).textContent = LB("applyAdj"); $("#pcxAdj").title = u.adjT || "";
    actButtons();
    $("#pcxBg").title = u.bg; $("#pcxBg").setAttribute("aria-label", u.bg);
    $("#pcxScrub").setAttribute("aria-label", u.scrub || "");
    $("#pcxPv").dataset.bg = st.bg;
    playIcon();
  }
  // eylem düğmeleri: klasik (null) -> Sekansa ekle (+ güncelle); eylemli tür -> yalnız listedekiler, en sondaki ana düğme
  function actButtons() {
    const A = st.open ? acts(st.cat, st.id, st.P0) : null, add = $("#pcxAdd"), adj = $("#pcxAdj"); if (!add) return;
    st.acts = A;
    if (A === null) { add.hidden = false; adj.hidden = true; adj.parentElement.classList.remove("two"); return; }
    add.hidden = A.indexOf("insert") < 0; adj.hidden = A.indexOf("applyAdj") < 0;
    adj.className = "btn " + (add.hidden ? "lime" : "ghost") + " pcx-adj";
    adj.parentElement.classList.toggle("two", !add.hidden && !adj.hidden);
    $("#pcxUpd").hidden = true;
  }
  const playIcon = () => { const b = $("#pcxPlay"); if (!b) return; b.innerHTML = st.play ? ICON.pause : ICON.play; b.title = st.play ? U().pause : U().play; b.setAttribute("aria-label", b.title); };

  // ---------------- Alanlar (js/cust.js ile aynı sınıflar: css/cust.css) ----------------
  const GI = (f, gname) => {
    if (/renk|color/i.test(gname)) return "shape";
    if (/genel|general/i.test(gname)) return "outer";
    if (/sayaç|counter/i.test(gname)) return "counter";
    return f.t === "color" ? "shape" : "text";
  };
  function renderBody() {
    const body = $("#pcxBody"), groups = [], by = {};
    st.F.forEach((f) => { const g = grp(f); if (!by[g]) { by[g] = []; groups.push(g); } by[g].push(f); });
    // "Genel" en sonda
    groups.sort((a, b) => (/^(genel|general)$/i.test(a) ? 1 : 0) - (/^(genel|general)$/i.test(b) ? 1 : 0));
    const nt = noteOf(st.cat, st.id, st.P0);
    body.innerHTML = (nt ? `<p class="cu-note pcx-note">${esc(nt)}</p>` : "") + (st.from === "clip" ? `<p class="cu-note pcx-from">${esc(U().fromClip)}</p>` : st.from === "mclip" ? `<p class="cu-note pcx-from">${esc(U().fromMgt || U().fromClip)}</p>` : "") + groups.map((g, gi) => {
      const ff = by[g];
      return `<section class="cu-g pcx-g" data-gi="${gi}"><header class="cu-gh" role="button" tabindex="0"><i class="cu-ic ${GI(ff[0], g)}"></i><b>${esc(g)}</b><small>${ff.some(mod) ? esc(U().changed) : ""}</small><svg class="cu-chev" viewBox="0 0 20 20"><path d="m6 8 4 4 4-4"/></svg></header>
        <div class="cu-fs">${ff.map(fieldHTML).join("")}</div></section>`;
    }).join("");
  }
  const mod = (f) => Object.prototype.hasOwnProperty.call(st.val, f.k);
  const fmtN = (v) => { const n = Number(v); return isFinite(n) ? String(Math.round(n * 1000) / 1000) : "0"; };
  function fieldHTML(f) {
    const k = esc(f.k), v = cur(f), l = esc(lab(f)), m = mod(f) ? " pcx-mod" : "", u = U();
    const rst = `<i class="pcx-r" role="button" tabindex="0" data-rk="${k}" title="${esc(u.fieldReset)}" aria-label="${esc(u.fieldReset)}">${ICON.rst}</i>`; // düğme değil: <label> içinde etiket tıklaması onu tetiklemesin
    if (f.t === "text") {
      if (f.multi) return `<label class="cu-f cu-col${m}" data-fk="${k}"><span class="cu-l">${l}${rst}</span><textarea class="cu-in" data-k="${k}" rows="${Math.min(4, Math.max(1, String(v).split("\n").length))}" spellcheck="false"${f.max ? ` maxlength="${f.max}"` : ""}>${esc(v)}</textarea></label>`;
      return `<label class="cu-f cu-row${m}" data-fk="${k}"><span class="cu-l">${l}${rst}</span><input class="cu-in cu-txt1 pcx-txt" data-k="${k}" type="text" spellcheck="false" value="${esc(v)}"${f.ph ? ` placeholder="${esc(f.ph)}"` : ""}${f.max ? ` maxlength="${f.max}"` : ""}></label>`;
    }
    if (f.t === "font") return `<div class="cu-f cu-col${m}" data-fk="${k}"><span class="cu-l">${l}${rst}</span><button class="cu-font pcx-font" data-k="${k}" type="button" title="${esc(v)}"><span style="${esc(fontStyle(v))}">${esc(fontName(v))}</span><svg viewBox="0 0 20 20"><path d="m6 8 4 4 4-4"/></svg></button></div>`;
    if (f.t === "color") {
      const hx = String(v || "#000000").toUpperCase();
      return `<div class="cu-f cu-row${m}" data-fk="${k}"><span class="cu-l">${l}${rst}</span><button class="cpick cu-cp" type="button" data-k="pc.${k}"><i style="background:${esc(hx)}"></i><span>${esc(hx)}</span></button></div>`;
    }
    if (f.t === "bool") return `<label class="cu-f cu-row${m}" data-fk="${k}"><span class="cu-l">${l}${rst}</span><span class="cu-sw"><input type="checkbox" data-k="${k}" ${v === true || v === "on" || v === 1 ? "checked" : ""}><i></i></span></label>`;
    if (f.t === "select") {
      const o = f.opts || [];
      return `<div class="cu-f cu-row pcx-selr${m}" data-fk="${k}"><span class="cu-l">${l}${rst}</span><div class="cu-seg pcx-seg" data-k="${k}">${o.map((x) => { const val = Array.isArray(x) ? x[0] : x, tx = Array.isArray(x) ? (en() ? x[2] || x[1] : x[1]) : x; return `<button type="button" data-v="${esc(val)}" class="${String(val) === String(v) ? "on" : ""}">${esc(tx)}</button>`; }).join("")}</div></div>`;
    }
    // num
    const step = f.step || 1;
    return `<div class="cu-f cu-row cu-numf${m}" data-fk="${k}"><span class="cu-l cu-drag pcx-drag" data-k="${k}" title="${esc(L().cu ? L().cu.drag : "")}">${l}${rst}</span><span class="cu-num"><input class="cu-in" type="number" data-k="${k}" step="${step}"${f.min !== undefined ? ` min="${f.min}"` : ""}${f.max !== undefined ? ` max="${f.max}"` : ""} value="${fmtN(v)}">${f.unit ? `<em>${esc(f.unit === "sn" && en() ? "s" : f.unit)}</em>` : ""}</span></div>`;
  }
  const fByK = (k) => st.F.find((f) => f.k === k);
  function clampN(f, v) {
    let x = Number(v); if (!isFinite(x)) x = Number(fdef(f)) || 0;
    if (f.min !== undefined) x = Math.max(f.min, x); if (f.max !== undefined) x = Math.min(f.max, x);
    const s = f.step || 1; x = s >= 1 ? Math.round(x / s) * s : Math.round(x / s) * s;
    return Math.round(x * 10000) / 10000;
  }
  // değer yaz: varsayılana eşitse silinir; önizleme + kayıt + görünüm
  function set(k, v, opt) {
    const f = fByK(k); if (!f) return;
    if (f.t === "num") v = clampN(f, v);
    if (f.t === "bool") v = !!v;
    if (same(v, fdef(f))) delete st.val[k]; else st.val[k] = v;
    persist(); rebuild(); liveKick(k);
    const el = $(`#pcxBody [data-fk="${k}"]`);
    if (el) { el.classList.toggle("pcx-mod", mod(f)); if (!(opt && opt.keepView)) show(f, el); }
    groupMarks();
  }
  function show(f, el) {
    const v = cur(f);
    if (f.t === "color") { const b = $(".cu-cp", el); $("i", b).style.background = v; $("span", b).textContent = String(v).toUpperCase(); }
    else if (f.t === "select") $$(".pcx-seg button", el).forEach((b) => b.classList.toggle("on", b.dataset.v === String(v)));
    else if (f.t === "font") { const b = $(".pcx-font", el); $("span", b).textContent = fontName(v); $("span", b).setAttribute("style", fontStyle(v)); b.title = v; }
    else if (f.t === "bool") $("input", el).checked = !!v;
    else if (f.t === "num") $("input", el).value = fmtN(v);
    else { const i = $("input, textarea", el); if (i && i.value !== String(v)) i.value = v; }
  }
  function groupMarks() { $$("#pcxBody .pcx-g").forEach((g) => { $(".cu-gh small", g).textContent = $(".pcx-mod", g) ? U().changed : ""; }); }
  function fieldReset(k) {
    const f = fByK(k); if (!f) return;
    delete st.val[f.k]; persist(); rebuild(); liveKick(f.k);
    const el = $(`#pcxBody [data-fk="${f.k}"]`); if (el) { el.classList.remove("pcx-mod"); show(f, el); }
    groupMarks();
  }
  function resetAll() {
    st.val = {}; st.from = ""; persist(); renderBody(); rebuild();
    st.F.forEach((f) => liveKick(f.k));
    say(U().resetDone, "ok");
  }

  // ---------------- Önizleme (PRCLIP.frame: MOV ile aynı çizim + zamanlama) ----------------
  function clipDur() {
    try { const o = H().pcOpts ? H().pcOpts(st.cat, { w: st.seq.w, h: st.seq.h, fps: st.seq.fps }) : {}; return Number(o.dur) || 0; } catch (e) { return 0; }
  }
  function rebuild() {
    if (st.inl && !st.open) { inlMark(); if (window.FluxUI) window.FluxUI.on("cx"); return; }
    if (!st.open || !PC()) return;
    st.P = P1();
    vidSetup();
    st.def = PC().defOf(st.cat, st.id, st.P) || (spec(st.cat) && spec(st.cat).video ? { dur: Number((itemOf(st.cat, st.id) || {}).dur) || 3, draw() { } } : null);
    st.dur = Math.max(0.2, clipDur() || (st.def ? Number(st.def.dur) : 3) || 3);
    if (!st.play) paint();
  }
  function size() {
    const pv = $("#pcxPv"), cv = $("#pcxCv"); if (!pv || !cv) return;
    const W = st.seq.w || 1920, Hh = st.seq.h || 1080, box = (() => { const pe = pv.parentElement, cs = getComputedStyle(pe); return (pe.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)) || 352; })(), maxH = Math.max(110, Math.round(window.innerHeight * 0.22)); // v5.9.4 mgtq: önizleme küçük, özellikler alanı geniş
    let w = box, h = Math.round(box * Hh / W);
    if (h > maxH) { h = maxH; w = Math.round(maxH * W / Hh); }
    pv.style.width = w + "px"; pv.style.height = h + "px";
    const dpr = Math.min(2, window.devicePixelRatio || 1) * (parseFloat(document.body.style.zoom) || 1);
    const cw = Math.max(2, Math.round(w * dpr)), ch = Math.max(2, Math.round(h * dpr));
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    $("#pcxDim").textContent = W + "×" + Hh + (st.seq.fps ? " · " + (+st.seq.fps).toFixed(st.seq.fps % 1 ? 2 : 0) + " fps" : "");
  }
  // video önizlemeli tür (el): örnek sahne + kartın kendi animasyonlu önizlemesi; Opaklık / Karışım / Hız CSS ile
  function vidPaint(cv, t) {
    const g = cv.getContext("2d"), U3 = FX3() && FX3().U;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    if (U3 && U3.scene) U3.scene(g, cv.width, cv.height, t || 0);
  }
  function vidSetup() {
    const im = $("#pcxVid"), S = spec(st.cat), on = !!(S && S.video); if (!im) return;
    im.hidden = !on; if (!on) { im.removeAttribute("src"); return; }
    const it = itemOf(st.cat, st.id), file = it && it.file ? String(it.file).replace(/\.mov$/, "") : "";
    const src = file ? "el/pv/" + file + ".webp" : "";
    if (src && im.getAttribute("src") !== src) im.setAttribute("src", src);
    const v = (k, d) => (Object.prototype.hasOwnProperty.call(st.val, k) ? st.val[k] : d);
    im.style.opacity = String(Math.max(0, Math.min(100, Number(v("op", 100)))) / 100);
    const bm = String(v("blend", "normal")).toLowerCase().replace(/[^a-z]/g, "");
    im.style.mixBlendMode = { softlight: "soft-light", hardlight: "hard-light", add: "plus-lighter", lineardodge: "plus-lighter", colordodge: "color-dodge", colorburn: "color-burn" }[bm] || (["normal", "screen", "overlay", "multiply", "lighten", "darken", "difference"].indexOf(bm) >= 0 ? bm : "normal");
    const tn = Number(v("tint", 0)) || 0;
    im.style.filter = tn > 0 ? `sepia(${tn / 100}) saturate(${1 + tn / 50}) hue-rotate(0deg)` : "";
    im.classList.toggle("full", !!(it && it.full));
  }
  let lastT = 0;
  function paint(t) {
    const cv = $("#pcxCv"); if (!cv || !st.def) { if (cv) cv.getContext("2d").clearRect(0, 0, cv.width, cv.height); return; }
    if (t === undefined) t = lastT;
    lastT = t;
    const S = spec(st.cat);
    if (S && S.video) vidPaint(cv, t);
    else if (OVER.indexOf(st.cat) >= 0 && FX3() && FX3().previewOver) FX3().previewOver(cv, st.cat, st.id, st.P, t);
    else PC().frame(cv, st.def, st.P, t, { dur: st.dur, fps: st.seq.fps || 30 });
    const sc = $("#pcxScrub"); if (sc && st.scrub < 0) sc.value = String(Math.round(t / st.dur * 1000));
    const tm = $("#pcxTime"); if (tm) tm.textContent = t.toFixed(1) + " / " + st.dur.toFixed(1) + " " + (en() ? "s" : "sn");
  }
  function start() {
    cancelAnimationFrame(st.raf); size();
    st.t0 = performance.now() - lastT * 1000;
    const step = (now) => {
      if (!st.open) return;
      // klip üretilirken önizleme durur (aynı iş parçacığı: MOV kodlamasını yavaşlatmasın); en fazla ~30 kare/sn
      const idle = !(PC().busy && PC().busy()) && now - (st.lastPaint || 0) > 31;
      if (st.play && st.scrub < 0 && idle) {
        st.lastPaint = now;
        const loop = st.dur + 0.6; // sonda kısa bekleme
        const t = ((now - st.t0) / 1000) % loop;
        paint(Math.min(t, st.dur - 1e-3));
      }
      st.raf = requestAnimationFrame(step);
    };
    st.raf = requestAnimationFrame(step);
  }
  function togglePlay() { st.play = !st.play; if (st.play) st.t0 = performance.now() - lastT * 1000; playIcon(); }

  // ---------------- Host: sekans + seçili FLUX klibi ----------------
  async function info() {
    const h = H(); if (!h.cep || !h.evalScript) return null;
    try { if (h.ensureHost) await h.ensureHost(); } catch (e) { }
    const r = String(await h.evalScript("Moraj.info()") || "");
    if (!/^OK\|/.test(r)) { st.sel = null; selBar(); return { err: r || "ERR|NOHOST|" }; }
    let o = null; try { o = JSON.parse(r.slice(3)); } catch (e) { o = null; }
    if (!o) return { err: "ERR|EX|" + r };
    if (o.w > 0 && o.h > 0) st.seq = { w: o.w, h: o.h, fps: o.fps || 30, cdir: o.cdir, dir: o.dir };
    st.sel = pickSel(o.fsel || []);
    await mselInfo();
    selBar();
    return o;
  }
  // fsel: [{ path, meta (yan .json metni), name }] -> { cat, id, cx, path, name, same }
  function parseSel(x) {
    const q = PC() && PC().parseClip ? PC().parseClip(x.path) : null;
    let m = null;
    try { m = x.meta ? JSON.parse(x.meta) : null; } catch (e) { m = null; }
    if (!q && !(m && m.cat && m.id)) return null;
    return { cat: (m && m.cat) || q.cat, id: (m && m.id) || q.id, cx: (m && m.cx && typeof m.cx === "object") ? m.cx : {}, path: x.path, name: x.name || (q ? q.base : "") };
  }
  function pickSel(list) {
    const a = list.map(parseSel).filter(Boolean);
    return a.find((s) => s.cat === st.cat && s.id === st.id) || a.find((s) => s.cat === st.cat) || null;
  }
  function selBar() {
    const bar = $("#pcxSel"), up = $("#pcxUpd"); if (!bar) return;
    if (!st.sel && st.msel) return mselBar(bar, up);
    $("span", up).textContent = U().upd; up.title = U().updT || "";
    const s = st.sel, u = U(), it = s ? itemOf(s.cat, s.id) : null;
    const same = !!(s && s.cat === st.cat && s.id === st.id);
    up.hidden = !same || st.acts !== null && st.acts !== undefined;
    bar.hidden = !s;
    if (!s) { bar.innerHTML = ""; return; }
    const nm = it ? (en() ? it.en || it.tr : it.tr || it.en) : s.id;
    bar.className = "pcx-sel" + (same ? " same" : "");
    bar.innerHTML = `<i class="pcx-dot"></i><div><b>${esc(same ? u.selSame : u.selOther)}</b><small>${esc(nm)}${s.name ? " · " + esc(s.name) : ""}</small></div>` +
      (same ? `<button class="link" type="button" data-pcx="load">${esc(u.selLoad)}</button>` : `<button class="link" type="button" data-pcx="openSel">${esc(u.selOpen)}</button>`);
  }
  // Özelleştir düğmesi (Premiere): seçili klip FLUX hazır klibiyse çekmece o öğe + ayarlarıyla açılır
  async function openSelected() {
    const h = H(); if (!h.cep || !h.evalScript) return false;
    try { if (h.ensureHost) await h.ensureHost(); } catch (e) { }
    const r = String(await h.evalScript("Moraj.info()") || "");
    if (!/^OK\|/.test(r)) return false;
    let o = null; try { o = JSON.parse(r.slice(3)); } catch (e) { return false; }
    const s = (o.fsel || []).map(parseSel).filter(Boolean).find((x) => can(x.cat, x.id));
    if (o.w > 0) st.seq = { w: o.w, h: o.h, fps: o.fps || 30, cdir: o.cdir, dir: o.dir };
    if (!s) return false; // seçili şablon (MOGRT) klibi: Özelleştir düğmesi Temel Grafikler düzenleyicisini açar (js/cust.js); bu çekmece aynı öğenin kartından açılınca o klibe canlı uygular
    return open(s.cat, s.id, null, s.cx);
  }

  // ---------------- v5.9.4 mgtq: seçili FLUX şablon (MOGRT) klibi — "Seçili klibe uygula" + canlı eşitleme ----------------
  // Premiere'de MOV gibi: çekmecedeki her değişiklik (yazı, yazı tipi, boyut, renk, harf / satır aralığı, opaklık) seçili şablon
  // klibinin Temel Grafikler özelliklerine yazılır (js/mgtlib.js mapCx -> Moraj.mgt('mapply')). Canlıda yalnız değiştirilen alanlar.
  const MGT = () => window.FluxMGT || null;
  async function mselInfo() {
    const G = MGT(); if (!G || !G.selMgt) { st.msel = null; return null; }
    let a = [];
    try { a = await G.selMgt(); } catch (e) { a = []; }
    a = (a || []).filter((x) => x && x.key && x.cat && x.id);
    st.msel = a.find((x) => x.cat === st.cat && x.id === st.id) || a[0] || null;
    return st.msel;
  }
  const sameM = () => !!(st.msel && st.msel.cat === st.cat && st.msel.id === st.id);
  function mselBar(bar, up) {
    const m = st.msel, u = U(), it = itemOf(m.cat, m.id), same = sameM();
    const nm = it ? (en() ? it.en || it.tr : it.tr || it.en) : m.id;
    up.hidden = !same || (st.acts !== null && st.acts !== undefined);
    $("span", up).textContent = u.updM || u.upd; up.title = u.updMT || "";
    bar.hidden = false;
    bar.className = "pcx-sel mgt" + (same ? " same" : "");
    bar.innerHTML = `<i class="pcx-dot"></i><div><b>${esc(same ? (u.mselSame || u.selSame) : (u.mselOther || u.selOther))}</b><small>${esc(nm)}${m.tpl ? " · " + esc(m.tpl) : ""}</small></div>` +
      (same && st.from === "mclip" ? `<label class="pcx-live" title="${esc(u.liveT || "")}"><input type="checkbox" data-pcx="live"${st.live ? " checked" : ""}><i></i><span>${esc(u.live || "Canlı")}</span></label>`
        : `<button class="link" type="button" data-pcx="openM">${esc(same ? u.selLoad : u.selOpen)}</button>`);
  }
  // Klibin gerçek değerleri -> cx (mapCx'in eşlemesi tersine: her alan anahtarı hangi Temel Grafikler özelliğine yazılıyorsa o okunur)
  async function cxFromClip(m, F) {
    const G = MGT(), lib = window.FluxMgtLib;
    if (!G || !lib || !G.readSel || !G.manOf) return null;
    const man = await G.manOf(m.key), R = await G.readSel(m.key);
    if (!man || !R || !R.vals) return null;
    const sent = {};
    F.forEach((f) => { if (f.t === "text" || f.t === "color" || f.t === "font") sent[f.k] = f.t === "color" ? "#000000" : "\u00a7" + f.k; });
    let mp = null;
    try { mp = lib.mapCx({ cat: m.cat, id: m.id, cx: sent, fields: F, man }); } catch (e) { return null; }
    const cx = {};
    mp.w.forEach((w) => {
      if (!w.key || cx[w.key] !== undefined) return;
      const v = R.vals[w.n], f = F.find((x) => x.k === w.key);
      if (v === undefined || v === null || !f) return;
      if (f.t === "text" && w.a === "x" && typeof v === "object") cx[w.key] = String(v.x || "");
      else if (f.t === "font" && w.a === "font" && typeof v === "object" && v.font) cx[w.key] = fontVal(v.font);
      else if (f.t === "color" && w.a === "c" && typeof v === "string") cx[w.key] = v.toUpperCase();
    });
    return cx;
  }
  async function openMgt() {
    const m = await mselInfo();
    if (!m || !can(m.cat, m.id)) return false;
    const F = fieldsOf(m.cat, m.id, rawP(m.cat, m.id)) || [];
    let cx = null;
    try { cx = await cxFromClip(m, F); } catch (e) { cx = null; }
    const bx = m.cat === "text" && F.some((f) => f.k === "boxed") ? { boxed: /_box(_\d+x\d+)?$/.test(m.key) } : {}; // klibin şablonu kutulu mu
    const ok = await open(m.cat, m.id, null, Object.assign({}, saved(m.cat, m.id), cx || {}, bx), "mclip");
    st.msel = m; selBar();
    return ok;
  }
  let liveT = 0;
  function liveKick(k) {
    if (!sameM() || !k || st.from !== "mclip") return; // canlı: yalnız çekmece klipten açıldıysa ("Klibin ayarlarını yükle" / openMgt)
    st.dirty.add(k);
    // Eklenmiş şablona sonradan kutu eklenemez / kaldırılamaz: söyle, yazmaya çalışma
    if (k === "boxed") { const f = st.F.find((x) => x.k === "boxed"), want = !!(f && cur(f)), hb = /_box(_\d+x\d+)?$/.test(st.msel.key); if (want !== hb) { const u = U(); say(want ? u.boxOn : u.boxOff, "warn"); return; } }
    if (!st.live) return;
    clearTimeout(liveT);
    liveT = setTimeout(() => applyM(Array.from(st.dirty), true), 220);
  }
  const sysFont = (v) => !!v && !/^(?:ZT)?Hakimi/i.test(String(v));
  async function applyM(keys, quiet) {
    const G = MGT(), u = U(), t = L();
    if (!G || !G.applySel || !st.msel) return;
    if (st.mbusy) { st.mpend = keys || st.F.map((f) => f.k); return; }
    st.mbusy = true;
    try {
      const all = keys || st.F.map((f) => f.k), cx = {};
      st.F.forEach((f) => { if (all.indexOf(f.k) >= 0) cx[f.k] = cur(f); });
      if (st.F.some((f) => f.t === "font" && sysFont(cx[f.k]))) await fonts();
      const r = String(await G.applySel(st.msel.key, st.msel.cat, st.msel.id, cx, st.F, all) || ""), q = r.split("|");
      if (q[0] === "OK") {
        const cf = q.slice(3).find((x) => /^cxfail=/.test(x)), w = (q[2] || "").split(",").filter(Boolean).map((x) => (t.warns && t.warns[x]) || x);
        if (cf) w.push((u.mFail || "Uygulanamayan") + ": " + cf.slice(7));
        if (!quiet || w.length) say([u.mApplied || u.updated].concat(w).join("  ·  "), w.length ? "warn" : "ok");
      } else say(errText(r), "err");
    } catch (e) { say(String((e && e.message) || e), "err"); }
    finally {
      st.mbusy = false;
      if (st.mpend) { const k = st.mpend; st.mpend = null; applyM(k, quiet); }
    }
  }

  // ---------------- Ekle / güncelle ----------------
  function errText(r) {
    const q = String(r || "").split("|"), t = L();
    let m = (t.errors && t.errors[q[1]]) || q[1] || r;
    if (typeof m === "function") m = m(q.slice(2).join("|"));
    return q[1] === "EX" ? m + " " + q.slice(2).join("|") : m;
  }
  function say(m, kind) {
    const el = $("#pcxMsg"); if (el) { el.textContent = m || ""; el.className = "pcx-msg " + (kind || ""); }
    if (H().status && m) H().status(m, kind || "");
  }
  async function place(replace, action) {
    if (st.busy) return;
    const h = H(), u = U(), t = L();
    if (!h.cep || !h.evalScript) { say(t.noHost, "warn"); return; }
    st.busy = true; $("#pcx").classList.add("busy");
    try {
      if (st.acts !== null && st.acts !== undefined) { // prfx3 eki: tek çağrı PRFX3.act
        say(t.working, "busy");
        const P = Object.assign(rawP(st.cat, st.id), { cx: withB(st.F, st.val) });
        const res = String(await FX3().act(action || "insert", st.cat, st.id, P, (x) => say(t.pcProg ? t.pcProg(Math.round(x * 100)) : Math.round(x * 100) + "%", "busy")) || "");
        const q = res.split("|");
        if (q[0] === "OK") {
          const w = (q[2] || "").split(",").filter(Boolean).map((x) => (t.warns && t.warns[x]) || x);
          say([action === "applyAdj" ? u.applied : u.added].concat(w).join("  ·  "), w.length ? "warn" : "ok");
        } else say(errText(res), "err");
        return;
      }
      say(t.working, "busy");
      const I = await info();
      if (!I || I.err) { say(errText((I && I.err) || "ERR|NOHOST|"), "err"); return; }
      const P = Object.assign(rawP(st.cat, st.id), ((v) => (Object.keys(v).length ? { cx: v } : {}))(withB(st.F, st.val)));
      // v5.6 mgtlib: "Şablon varsa şablon" — hazır .mogrt eklenir, bu çekmecedeki değerler Temel Grafikler özelliklerine yazılır;
      // şablon yoksa / eklenemezse aşağıdaki hazır klip (MOV) yolu. "Seçili klibi güncelle" her zaman hazır klip.
      let pre = "";
      const MG = window.FluxMGT;
      if (!replace && MG && MG.auto && await MG.auto(st.cat, st.id)) {
        if (st.F.some((f) => f.t === "font" && sysFont(cur(f)))) await fonts(); // v5.9.4 mgtq: PS adı için
        const m = await MG.placeCx(st.cat, st.id, P, st.F, () => say(t.working, "busy"));
        if (m.res) {
          const q = String(m.res).split("|");
          if (q[0] === "OK") {
            const w = (q[2] || "").split(",").filter(Boolean).map((x) => (t.warns && t.warns[x]) || (MG.warnText ? MG.warnText(x) : x));
            say([u.addedTpl || u.added].concat(w).join("  ·  "), w.length ? "warn" : "ok");
            $$(`.card[data-cat="${st.cat}"][data-id="${st.id}"]`).forEach((c) => { c.classList.add("done"); setTimeout(() => c.classList.remove("done"), 1100); });
          } else say(errText(m.res), "err");
          return;
        }
        if (m.note) pre = m.note;
      }
      const r = await PC().render(st.cat, st.id, P, h.pcOpts(st.cat, I), (x) => say(t.pcProg ? t.pcProg(Math.round(x * 100)) : Math.round(x * 100) + "%", "busy"));
      if (r.err) { say(errText(r.err), "err"); return; }
      const run = Object.assign({}, P, { clip: r.path, seqImg: !!r.seqImg, dur: r.dur, clipDur: r.dur, replace: !!replace });
      const res = String(await h.evalScript(`Moraj.run(${JSON.stringify(run)})`) || "");
      const q = res.split("|");
      if (q[0] === "OK") {
        const w = (q[2] || "").split(",").filter(Boolean).filter((x) => !(replace && x === "CLIP_UPDATED")).map((x) => (t.warns && t.warns[x]) || x);
        if (pre) w.unshift(pre); // v5.6: şablon eklenemedi notu
        say([replace ? u.updated : u.added].concat(w).join("  ·  "), w.length ? "warn" : "ok");
        $$(`.card[data-cat="${st.cat}"][data-id="${st.id}"]`).forEach((c) => { c.classList.add("done"); setTimeout(() => c.classList.remove("done"), 1100); });
        if (replace) info();
      } else say((pre ? pre + "  ·  " : "") + errText(res), "err");
    } finally { st.busy = false; const d = $("#pcx"); if (d) d.classList.remove("busy"); }
  }

  // ---------------- Yazı tipleri: Hakimi ağırlıkları + sistem fontları (CEP: Node ile font klasörleri) + serbest ad ----------------
  const HAK = [["Hairline", 100], ["Thin", 100], ["ExtraLight", 200], ["Light", 300], ["Regular", 400], ["Medium", 500], ["DemiBold", 600], ["Bold", 700], ["ExtraBold", 800], ["Black", 900], ["ExtraBlack", 900]];
  const CX = () => window.PRV_CX;
  function fontName(v) {
    const s = String(v || "");
    const h = /^(?:ZT)?Hakimi[-\s]?([A-Za-z]*)$/i.exec(s);
    if (h) return "Hakimi · " + (h[1] || "Regular");
    const f = (st.fonts || []).find((x) => x[0] === s);
    if (f) return f[1] + " · " + f[2];
    return s || "—";
  }
  function fontStyle(v) {
    const c = CX(); if (!c) return "";
    const F = c.font(v, "var(--fb)", 400);
    return `font-family:${F.fam.replace(/"/g, "'")};font-weight:${F.w};font-style:${F.it ? "italic" : "normal"}`;
  }
  function nodeReq() {
    try { if (window.require) return window.require; } catch (e) { }
    try { if (window.cep_node && window.cep_node.require) return window.cep_node.require; } catch (e) { }
    return null;
  }
  // OpenType 'name' tablosu: aile (16 / 1), stil (17 / 2), PostScript (6)
  function nameTable(buf, off) {
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), n = dv.getUint16(off + 4);
    let name = null;
    for (let i = 0; i < n; i++) { const r = off + 12 + i * 16; if (r + 16 > buf.length) break; if (dv.getUint32(r) === 0x6E616D65) { name = [dv.getUint32(r + 8), dv.getUint32(r + 12)]; break; } }
    return name;
  }
  function readNames(fs, Buffer, fd, size) {
    const out = [], head = Buffer.alloc(Math.min(size, 4096));
    fs.readSync(fd, head, 0, head.length, 0);
    const offs = head.toString("latin1", 0, 4) === "ttcf" ? (() => { const k = Math.min(head.readUInt32BE(8), 16), a = []; for (let i = 0; i < k; i++) a.push(head.readUInt32BE(12 + i * 4)); return a; })() : [0];
    offs.forEach((o) => {
      try {
        const hb = Buffer.alloc(12 + 16 * 64); fs.readSync(fd, hb, 0, hb.length, o);
        const nt = nameTable(hb, 0); if (!nt || nt[1] > 200000) return;
        const b = Buffer.alloc(nt[1]); fs.readSync(fd, b, 0, b.length, nt[0]);
        const cnt = b.readUInt16BE(2), so = b.readUInt16BE(4), got = {};
        for (let i = 0; i < cnt; i++) {
          const r = 6 + i * 12; if (r + 12 > b.length) break;
          const pid = b.readUInt16BE(r), eid = b.readUInt16BE(r + 2), lid = b.readUInt16BE(r + 4), nid = b.readUInt16BE(r + 6), ln = b.readUInt16BE(r + 8), of = b.readUInt16BE(r + 10);
          if ([1, 2, 4, 6, 16, 17].indexOf(nid) < 0) continue;
          let s = "";
          if (pid === 3 || pid === 0) { if (pid === 3 && eid !== 1 && eid !== 0 && eid !== 10) continue; const sl = b.slice(so + of, so + of + ln); for (let j = 0; j + 1 < sl.length; j += 2) s += String.fromCharCode(sl.readUInt16BE(j)); if (pid === 3 && lid !== 0x409 && got[nid]) continue; }
          else if (pid === 1 && eid === 0) { if (got[nid]) continue; s = b.toString("latin1", so + of, so + of + ln); }
          else continue;
          if (s) got[nid] = s;
        }
        const fam = got[16] || got[1], sty = got[17] || got[2] || "Regular";
        if (fam) out.push([fam, sty, got[6] || ""]);
      } catch (e) { }
    });
    return out;
  }
  async function sysFonts() {
    const req = nodeReq(); if (!req) return [];
    let fs, P, os, B;
    try { fs = req("fs"); P = req("path"); os = req("os"); B = req("buffer").Buffer; } catch (e) { return []; }
    let env = {}; try { env = req("process").env || {}; } catch (e) { env = {}; }
    const home = (() => { try { return os.homedir(); } catch (e) { return ""; } })(), plat = (() => { try { return os.platform(); } catch (e) { return ""; } })();
    const dirs = plat === "win32"
      ? [(env.WINDIR || "C:\\Windows") + "\\Fonts", (env.LOCALAPPDATA || (home + "\\AppData\\Local")) + "\\Microsoft\\Windows\\Fonts"]
      : plat === "darwin" ? ["/System/Library/Fonts", "/Library/Fonts", home + "/Library/Fonts", "/System/Library/Fonts/Supplemental"]
        : ["/usr/share/fonts", "/usr/local/share/fonts", home + "/.fonts", home + "/.local/share/fonts"];
    const files = [];
    const walk = (d, depth) => {
      let a = []; try { a = fs.readdirSync(d); } catch (e) { return; }
      a.forEach((n) => {
        const p = P.join(d, n);
        if (/\.(ttf|otf|ttc)$/i.test(n)) files.push(p);
        else if (depth < 3 && !/\./.test(n)) { try { if (fs.statSync(p).isDirectory()) walk(p, depth + 1); } catch (e) { } }
      });
    };
    // v5.9.6 mgtfont: Adobe Fonts (Creative Cloud ile etkinleştirilen) yazı tipleri de listelenir (gizli ".r" / "r" klasörü)
    if (plat === "win32") dirs.push((env.APPDATA || (home + "\\AppData\\Roaming")) + "\\Adobe\\CoreSync\\plugins\\livetype\\r");
    else if (plat === "darwin") dirs.push(home + "/Library/Application Support/Adobe/CoreSync/plugins/livetype/.r");
    dirs.forEach((d) => walk(d, 0));
    const seen = {}, out = [];
    for (let i = 0; i < files.length && i < 4000; i++) {
      let fd = null;
      try { const sz = fs.statSync(files[i]).size; fd = fs.openSync(files[i], "r"); readNames(fs, B, fd, sz).forEach((x) => { const v = x[0] + "-" + x[1].replace(/\s+/g, " "); if (seen[v]) return; seen[v] = 1; const F = CX() ? CX().font(v, "", 400) : { w: 400, it: false }; out.push([v, x[0], x[1], F.w, F.it, x[2] || ""]); }); } catch (e) { }
      if (fd !== null) { try { fs.closeSync(fd); } catch (e) { } }
      if (i % 60 === 59) await new Promise((r) => setTimeout(r, 0));
    }
    out.sort((a, b) => (a[1] + " " + a[3]).localeCompare(b[1] + " " + b[3], "tr"));
    return out;
  }
  // v5.9.4 mgtq: çekmece değeri ("Aile-Stil") -> PostScript adı (Premiere şablonu yazı tipini yalnız PS adıyla uygular)
  // v5.9.6 mgtfont: listede PS adı yoksa (ad tablosunda 6 yok) aile + stilden tahmin ("Open Sans" + "Semibold Italic" ->
  //   "OpenSans-SemiboldItalic"); liste henüz yüklenmediyse ve değer boşluk içeren "Aile-Stil" ise aynı tahmin. Boşluksuz değer
  //   (zaten PS adı / elle yazılmış) olduğu gibi kalır (mapCx boş dönüşte değeri kullanır).
  const psGuess = (fam, sty) => { const a = String(fam || "").replace(/\s+/g, ""), b = String(sty || "").replace(/\s+/g, ""); return a ? a + (b ? "-" + b : "") : ""; };
  function psOf(v) {
    const s = String(v || ""); if (!s || /^(?:ZT)?Hakimi/i.test(s)) return "";
    if (s === BR() && window.FluxBrand.ps()) return window.FluxBrand.ps(); // liste henüz okunmamış olabilir
    const f = (st.fonts || []).find((x) => x[0] === s) || (st.fonts || []).find((x) => x[5] === s);
    if (f) return f[5] || psGuess(f[1], f[2]);
    if (!/\s/.test(s)) return "";
    const i = s.indexOf("-");
    return i > 0 ? psGuess(s.slice(0, i), s.slice(i + 1)) : s.replace(/\s+/g, "");
  }
  // Yazı tipi bu bilgisayarda var mı: true / false; liste yüklenmediyse ya da boşsa undefined (uyarı verilmez)
  function fontKnown(v) {
    const s = String(v || ""); if (!s) return undefined;
    if (/^(?:ZT)?Hakimi/i.test(s)) return true;
    if (!st.fonts || !st.fonts.length) return undefined;
    return st.fonts.some((x) => x[0] === s || x[5] === s);
  }
  // tersi: klipteki PS adı -> çekmece değeri
  function fontVal(ps) {
    const s = String(ps || ""); if (!s || /^(?:ZT)?Hakimi/i.test(s)) return s;
    const f = (st.fonts || []).find((x) => x[5] === s);
    return f ? f[0] : s;
  }
  function fonts() {
    if (st.fonts) return Promise.resolve(st.fonts);
    if (!st.fontsP) st.fontsP = sysFonts().catch(() => []).then((a) => { st.fonts = a; return a; });
    return st.fontsP;
  }
  let fdd = null;
  const fontPick = (btn, cv, put) => fontOpen(btn, { cv, put }); // js/brand.js
  async function fontOpen(btn, X) {
    fontClose();
    const u = U(), k = X ? "brand" : btn.dataset.k, c = L().cu || {};
    fdd = document.createElement("div"); fdd.id = "pcxFdd"; fdd.className = "cu-fdd pcx-fdd";
    fdd.innerHTML = `<input class="cu-in" type="search" placeholder="${esc(u.fontSearch || c.fontSearch)}" spellcheck="false"><div class="cu-fl"></div>`;
    document.body.appendChild(fdd);
    const r = btn.getBoundingClientRect(), Hh = Math.min(340, window.innerHeight - 20);
    fdd.style.left = Math.max(8, Math.min(window.innerWidth - 288, r.left)) + "px"; fdd.style.width = Math.max(260, r.width) + "px";
    fdd.style.top = (r.bottom + 4 + Hh > window.innerHeight ? Math.max(8, r.top - 4 - Hh) : r.bottom + 4) + "px"; fdd.style.height = Hh + "px";
    fdd.dataset.k = k;
    const inp = $("input", fdd), list = $(".cu-fl", fdd), curV = X ? X.cv : String(cur(fByK(k)) || "");
    const hak = HAK.map((x) => ["ZTHakimi-" + x[0], "Hakimi", x[0], x[1], false]);
    let sys = st.fonts || null;
    const row = (x) => `<button type="button" data-ps="${esc(x[0])}" class="${x[0] === curV ? "on" : ""}"><b style="${esc(fontStyle(x[0]))}">${esc(x[1])}</b><small>${esc(x[2])}</small></button>`;
    const draw = () => {
      const q = inp.value.trim().toLocaleLowerCase("tr"), hit = (a) => (q ? a.filter((x) => (x[1] + " " + x[2] + " " + x[0]).toLocaleLowerCase("tr").indexOf(q) >= 0) : a);
      const h1 = hit(hak), h2 = sys ? hit(sys).slice(0, 300) : [];
      let h = "";
      if (h1.length) h += `<p class="pcx-fh">${esc(u.fontFlux)}</p>` + h1.map(row).join("");
      h += `<p class="pcx-fh">${esc(u.fontSys)}</p>` + (sys === null ? `<p class="cu-note">${esc(u.fontLoading || c.fontLoading || "…")}</p>` : h2.length ? h2.map(row).join("") : `<p class="cu-note">${esc(sys.length ? (u.fontNone || c.fontNone || "") : u.fontNoSys)}</p>`);
      const typed = inp.value.trim();
      if (typed) h += `<button type="button" class="pcx-free" data-ps="${esc(typed)}"><b>${esc(u.fontUse(typed))}</b><small>${esc(u.fontFree)}</small></button>`;
      list.innerHTML = h;
      const on = $("button.on", list); if (on && !q) on.scrollIntoView({ block: "center" });
    };
    draw();
    inp.focus();
    inp.addEventListener("input", draw);
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.stopPropagation(); fontClose(); btn.focus(); }
      if (e.key === "Enter") { const b = $("button", list); if (b) b.click(); }
    });
    list.addEventListener("click", (e) => { const b = e.target.closest("button[data-ps]"); if (!b) return; fontClose(); if (X) X.put(b.dataset.ps); else set(k, b.dataset.ps); });
    fonts().then((a) => { sys = a; if (fdd && fdd.dataset.k === k) draw(); });
  }
  function fontClose() { if (fdd) { fdd.remove(); fdd = null; } }

  // ---------------- Renk seçici köprüsü (main.js #cpop, anahtar "pc.<alan>") ----------------
  const kOf = (key) => String(key || "").replace(/^pc\./, "");
  function getCol(key) { const f = fByK(kOf(key)); return String(f ? cur(f) : "#000000").toUpperCase(); }
  function setCol(key, c) { set(kOf(key), String(c).toUpperCase()); }

  // ---------------- Olaylar ----------------
  const inBody = (el) => el && el.closest && el.closest("#pcxBody");
  document.addEventListener("input", (e) => {
    const el = e.target; if (!inBody(el) || !el.dataset.k || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    const f = fByK(el.dataset.k); if (!f) return;
    if (el.type === "number") { if (el.value === "" || isNaN(+el.value)) return; set(f.k, +el.value, { keepView: true }); }
    else if (el.type === "checkbox") set(f.k, el.checked);
    else { clearTimeout(st.tm); const v = el.value; st.tm = setTimeout(() => set(f.k, v, { keepView: true }), 90); }
  });
  document.addEventListener("change", (e) => {
    if (e.target && e.target.dataset && e.target.dataset.pcx === "live") { st.live = !!e.target.checked; try { localStorage.setItem(SK + ".live", st.live ? "1" : "0"); } catch (x) { } if (st.live && st.dirty.size) applyM(Array.from(st.dirty), true); return; }
    const el = e.target; if (!inBody(el) || !el.dataset.k || el.type !== "number") return;
    const f = fByK(el.dataset.k); if (f) set(f.k, +el.value || 0);
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest) return;
    if (!e.target.closest("#pcxFdd") && !e.target.closest(".pcx-font")) fontClose();
    const d = e.target.closest("#pcx, #u6det, #u6dh"); if (!d) return;
    const rk = e.target.closest("[data-rk]");
    if (rk) { e.preventDefault(); e.stopPropagation(); fieldReset(rk.dataset.rk); return; }
    const b = e.target.closest("button");
    if (!b) return;
    if (b.id === "pcxClose") return close();
    if (b.id === "pcxPlay") return togglePlay();
    if (b.id === "pcxBg") { st.bg = st.bg === "dark" ? "check" : st.bg === "check" ? "light" : "dark"; $("#pcxPv").dataset.bg = st.bg; try { localStorage.setItem(SK + ".bg", st.bg); } catch (x) { } return; }
    if (b.id === "pcxReset" || b.id === "u6rst") return resetAll();
    if (b.id === "pcxAdd") return place(false, "insert");
    if (b.id === "pcxAdj") return place(false, "applyAdj");
    if (b.id === "pcxUpd") return !st.sel && sameM() ? applyM(null, false) : place(true);
    if (b.dataset.pcx === "openM" && st.msel) { openMgt(); return; }
    if (b.dataset.pcx === "load" && st.sel) { st.val = clean(st.sel.cx, st.F); st.from = "clip"; persist(); renderBody(); rebuild(); say(U().loaded, "ok"); return; }
    if (b.dataset.pcx === "openSel" && st.sel && can(st.sel.cat, st.sel.id)) { open(st.sel.cat, st.sel.id, null, st.sel.cx); return; }
    const sb = b.closest(".pcx-seg");
    if (sb) { set(sb.dataset.k, b.dataset.v); return; }
    if (b.classList.contains("pcx-font")) { e.stopPropagation(); fontOpen(b); return; }
    const gh = b.closest(".cu-gh"); if (gh) gh.parentElement.classList.toggle("shut");
  });
  document.addEventListener("click", (e) => { const gh = e.target.closest && e.target.closest("#pcxBody .cu-gh"); if (gh && !e.target.closest("button")) gh.parentElement.classList.toggle("shut"); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && st.open && !fdd && $("#cpop") && $("#cpop").hidden && !(document.activeElement && inBody(document.activeElement))) close();
    if (e.target.closest && e.target.closest("#pcxBody [data-rk]") && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); fieldReset(e.target.closest("[data-rk]").dataset.rk); return; }
    if (e.target.closest && e.target.closest("#pcxBody .cu-gh") && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.target.closest(".cu-gh").parentElement.classList.toggle("shut"); }
  });
  // zaman çubuğu
  document.addEventListener("input", (e) => { if (e.target.id !== "pcxScrub") return; st.scrub = +e.target.value; paint(st.scrub / 1000 * st.dur); });
  document.addEventListener("change", (e) => { if (e.target.id !== "pcxScrub") return; lastT = +e.target.value / 1000 * st.dur; st.scrub = -1; st.t0 = performance.now() - lastT * 1000; if (!st.play) paint(lastT); });
  // sürükleyerek sayı (etiketten)
  let drag = null;
  document.addEventListener("pointerdown", (e) => {
    const l = e.target.closest && e.target.closest("#pcxBody .pcx-drag"); if (!l || e.target.closest(".pcx-r")) return;
    const f = fByK(l.dataset.k), inp = $(`#pcxBody input[type=number][data-k="${l.dataset.k}"]`); if (!f || !inp) return;
    e.preventDefault();
    drag = { f, x: e.clientX, v0: Number(cur(f)) || 0, inp, moved: false };
    try { l.setPointerCapture(e.pointerId); } catch (x) { }
    document.body.classList.add("cu-dragging");
  });
  document.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x; if (Math.abs(dx) < 2 && !drag.moved) return;
    drag.moved = true;
    const s = drag.f.step || 1, k = (e.shiftKey ? 10 : 1) * s;
    const v = clampN(drag.f, drag.v0 + Math.round(dx / 3) * k);
    drag.inp.value = fmtN(v); set(drag.f.k, v, { keepView: true });
  });
  const endDrag = () => { if (!drag) return; if (!drag.moved) drag.inp.focus(); drag = null; document.body.classList.remove("cu-dragging"); };
  document.addEventListener("pointerup", endDrag); document.addEventListener("pointercancel", endDrag);
  window.addEventListener("resize", () => { if (st.open) { size(); if (!st.play) paint(); } });
  window.addEventListener("focus", () => { if (st.open) info(); }); // Premiere'de klip seçimi değişmiş olabilir
  try { st.bg = localStorage.getItem(SK + ".bg") || "dark"; } catch (e) { st.bg = "dark"; }
  try { st.live = localStorage.getItem(SK + ".live") !== "0"; } catch (e) { st.live = true; }

  window.FluxPrCust = { inline, open, close, can, attach, openSelected, getCol, setCol, refresh: info, isOpen: () => st.open, _st: st, _fieldsOf: fieldsOf, _sysFonts: sysFonts,
    psOf, fontVal, fontPick, applyM, openMgt, _cxFromClip: cxFromClip, // v5.9.4 mgtq
    fonts, fontKnown, HAK }; // v5.9.6 mgtfont
})();
