/* FLUX cust2 — ayrıntılı Özelleştir paneli (After Effects)
 * Host: Moraj.cust('read2') -> öğenin parçalara göre gruplanmış alanları; Moraj.cust('write2', [{id, v, all}]); Moraj.cust('fonts').
 * main.js custLoad() önce window.FluxCust.load()'u dener; eski host (read2 yok) ise false döner, eski düz liste kullanılır.
 * Renk seçici: panelin .cpick / #cpop'u (anahtar "cust.<alan kimliği>", main.js colGet / setCol bu modüle sorar).
 */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (x) => String(x === undefined || x === null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const L = () => window.I18N[document.documentElement.lang === "en" ? "en" : "tr"];
  const U = () => L().cu;
  const host = () => window.FluxHost || {};
  const st = { d: null, val: {}, all: true, fonts: null, fontsP: null, tm: {}, seq: 0 };
  const COUNTER_ORDER = ["Başlangıç", "Bitiş", "Süre", "Ondalık", "g:Ön Ek", "g:Son Ek", "g:Binlik Ayracı", "Biçim", "Renk 1", "Yazı Rengi", "Zemin Rengi"];
  const STYLE = /^T:\d+:(font|fs|tr|ld|fc|sc|sw|ac|ju)$/;
  const INT = { "Ondalık": [0, 6], "Biçim": [0, 2] };

  // ---------------- Etiketler ----------------
  const itemKey = () => (st.d ? st.d.kind + ":" + st.d.id : ":");
  function ctxGet(k) { const c = U().ctx; return Object.prototype.hasOwnProperty.call(c, k) ? c[k] : undefined; }
  function groupTitle(g) {
    const u = U(), c = ctxGet(itemKey() + "|" + g.part);
    if (c) return c;
    if (u.groups[g.part]) return u.groups[g.part];
    return short(g.n) || g.n;
  }
  // "FLUX Şekil · Abone Ol Butonu" -> "Abone Ol Butonu"
  const short = (n) => String(n || "").replace(/^(FLUX|Moraj)\s*((Şekil|Sayaç|Yazı|Element|Efekt)\s*)?(·\s*)?/, "");
  // Grup alt başlığı: katmanın gerçek adı, öğe adı önekinden arındırılmış; başlıkla aynıysa gösterilmez
  function subName(n, title) {
    let s = String(n || "");
    const it = st.d ? String(st.d.name || "") : "";
    if (it && s.indexOf(it) === 0) s = s.slice(it.length).trim();
    s = short(s);
    return s && s !== title ? s : "";
  }
  const PRI = { counter: 0, main: 1, text: 2, box: 4, cursor: 5, outer: 9 };
  // undefined = varsayılan, null = gizle
  function fieldLabel(g, f) {
    const u = U(), r = f.r;
    let c = ctxGet(itemKey() + "|" + g.part + "|" + r);
    if (c === undefined) c = ctxGet(g.part + "|" + r);
    if (c !== undefined) return c;
    const m = /^(x|fc):(\d+)$/.exec(r);
    if (m) return u.f[m[1]] + " (" + u.f.key(m[2]) + ")";
    if (r === "vf" || r === "vs" || r === "vw") {
      const gn = String(f.n || "").replace(/ · #[FS]$/, "");
      return (gn ? gn + " · " : "") + u.f[r];
    }
    const oc = L().ovCtl || {}; // Kaplamalar / arka planların kontrol adları (ovl3)
    return u.f[r] || u.e[r] || oc[r] || r;
  }
  function optsOf(f) { return f.r === "Biçim" ? (U().opts[itemKey() + "|Biçim"] || null) : null; }

  // ---------------- Okuma ----------------
  async function load() {
    const H = host(), body = $("#custBody");
    if (!H.cep || !H.evalScript) return false;
    try { if (H.ensureHost) await H.ensureHost(); } catch (e) { }
    const r = String(await H.evalScript("Moraj.cust('read2')") || ""), q = r.split("|");
    if (q[0] !== "OK") {
      if (q[1] === "AE_ONLY" || q[1] === "NOHOST") return false;
      const t = L(); let m = t.errors[q[1]] || q[1] || r; if (typeof m === "function") m = m(q[2]);
      $("#custTitle").textContent = t.custNone; $("#custMsg").textContent = "";
      body.innerHTML = `<p class="dhelp">${esc(m)}</p><p class="dhelp">${t.custHelp}</p>`;
      return true;
    }
    let d = null;
    try { d = JSON.parse(r.slice(3)); } catch (e) { d = null; }
    if (!d || d.v !== 2) return false; // eski host: düz liste
    st.d = d; st.val = {};
    d.g.forEach((g) => g.f.forEach((f) => { st.val[f.id] = f.v; }));
    if (d.kind === "counter") d.g.forEach((g) => { if (g.part === "counter") g.f.sort((a, b) => ord(a.r) - ord(b.r)); });
    $("#cust").classList.add("cu2");
    render();
    return true;
  }
  const ord = (r) => { const i = COUNTER_ORDER.indexOf(r); return i < 0 ? 99 : i; };

  // ---------------- Çizim ----------------
  function render() {
    const d = st.d, t = L(), u = U(), body = $("#custBody");
    $("#custTitle").textContent = short(d.name) || d.name;
    $("#custMsg").textContent = "";
    const groups = d.g.map((g, gi) => ({ g, gi, f: g.f.filter((f) => fieldLabel(g, f) !== null) })).filter((x) => x.f.length)
      .sort((a, b) => (PRI[a.g.part] !== undefined ? PRI[a.g.part] : 3) - (PRI[b.g.part] !== undefined ? PRI[b.g.part] : 3) || a.gi - b.gi);
    if (!groups.length) { body.innerHTML = `<p class="dhelp">${t.custEmpty}</p>`; return; }
    const nText = d.g.filter((g) => g.ty === "text" && g.f.some((f) => f.r === "font")).length;
    let h = `<div class="cu-top"><em class="cu-kind">${esc(u.kind[d.kind] || u.kind[""])}</em>`;
    if (nText > 1 && !d.pr) h += `<label class="cu-all"><input type="checkbox" id="cuAll" ${st.all ? "checked" : ""}><i></i><span>${esc(u.all)}</span></label>`;
    h += `</div>`;
    if (d.pr) h += `<p class="cu-note cu-prn">${esc(d.kind === "prtext" ? u.prText : u.prMgt)}</p>`; // prmgt: Premiere şablon klibi / Premiere yazısı
    h += groups.map(({ g, gi, f }) => {
      const title = groupTitle(g), sub = g.part === "counter" ? "" : subName(g.n, title);
      return `<section class="cu-g" data-gi="${gi}" data-ty="${esc(g.ty)}"><header class="cu-gh" role="button" tabindex="0"><i class="cu-ic ${esc(g.ty)}"></i><b>${esc(title)}</b>${sub && sub !== title ? `<small>${esc(sub)}</small>` : ""}<svg class="cu-chev" viewBox="0 0 20 20"><path d="m6 8 4 4 4-4"/></svg></header>
        <div class="cu-fs">${f.map((x) => fieldHTML(g, x)).join("")}</div></section>`;
    }).join("");
    body.innerHTML = h;
  }
  function fieldHTML(g, f) {
    const lab = esc(fieldLabel(g, f)), id = esc(f.id), v = st.val[f.id], u = U();
    if (f.k === "t") {
      const lines = String(v).split("\n").length;
      if (f.one) return `<label class="cu-f cu-row"><span class="cu-l">${lab}</span><input class="cu-in cu-txt1" data-fid="${id}" data-r="${esc(f.r)}" type="text" spellcheck="false" value="${esc(v)}"></label>`;
      return `<label class="cu-f cu-col"><span class="cu-l">${lab}</span><textarea class="cu-in" data-fid="${id}" data-r="${esc(f.r)}" rows="${Math.min(4, Math.max(1, lines))}" spellcheck="false">${esc(v)}</textarea></label>`;
    }
    if (f.k === "ro") return `<div class="cu-f cu-col"><span class="cu-l">${lab}</span><p class="cu-ro">${esc(v)}</p></div>`; // prmgt: salt okunur
    if (f.k === "font") {
      const nm = fontName(f);
      const lk = f.lock ? `<small class="cu-note cu-lock">${esc(u.fontLock || "")}</small>` : ""; // v5.9.6 mgtfont
      if (!st.d.fontApi && !prFonts()) return `<label class="cu-f cu-col"><span class="cu-l">${lab}</span><input class="cu-in cu-ps" data-fid="${id}" data-r="font" type="text" spellcheck="false" placeholder="${esc(u.fontPs)}" value="${esc(v)}"><small class="cu-note">${esc(st.d.pr ? u.fontPr : u.fontApi)}</small></label>`;
      return `<div class="cu-f cu-col"><span class="cu-l">${lab}</span><button class="cu-font" data-fid="${id}" data-r="font" type="button" title="${esc(v)}"><span style="font-family:${esc(cssFam(f.fam))}">${esc(nm)}</span><svg viewBox="0 0 20 20"><path d="m6 8 4 4 4-4"/></svg></button>${lk}</div>`;
    }
    if (f.k === "c") {
      const hx = String(v || "#000000").toUpperCase();
      return `<div class="cu-f cu-row"><span class="cu-l">${lab}</span><button class="cpick cu-cp" type="button" data-k="cust.${id}" data-fid="${id}" data-r="${esc(f.r)}"><i style="background:${esc(hx)}"></i><span>${esc(hx)}</span></button></div>`;
    }
    if (f.k === "b") {
      return `<label class="cu-f cu-row"><span class="cu-l">${lab}</span><span class="cu-sw"><input type="checkbox" data-fid="${id}" data-r="${esc(f.r)}" ${v ? "checked" : ""}><i></i></span></label>`;
    }
    if (f.k === "j") {
      const ic = { l: "M4 5h12M4 9h8M4 13h12M4 17h8", c: "M4 5h12M6 9h8M4 13h12M6 17h8", r: "M4 5h12M8 9h8M4 13h12M8 17h8" };
      return `<div class="cu-f cu-row"><span class="cu-l">${lab}</span><div class="cu-seg" data-fid="${id}" data-r="ju">${["l", "c", "r"].map((k) => `<button type="button" data-v="${k}" class="${v === k ? "on" : ""}" title="${esc(u.ju[k])}" aria-label="${esc(u.ju[k])}"><svg viewBox="0 0 20 20"><path d="${ic[k]}"/></svg></button>`).join("")}</div></div>`;
    }
    // sayı (k: "n")
    const o = optsOf(f);
    if (o) return `<div class="cu-f cu-row"><span class="cu-l">${lab}</span><div class="cu-seg cu-opt" data-fid="${id}" data-r="${esc(f.r)}">${o.map((x, i) => `<button type="button" data-v="${i}" class="${Math.round(v) === i ? "on" : ""}">${esc(x)}</button>`).join("")}</div></div>`;
    const lim = INT[f.r], step = lim ? 1 : (f.step || 1);
    return `<div class="cu-f cu-row cu-numf"><span class="cu-l cu-drag" data-fid="${id}" title="${esc(u.drag)}">${lab}</span><span class="cu-num"><input class="cu-in" type="number" data-fid="${id}" data-r="${esc(f.r)}" step="${step}"${attr("min", lim && lim[0], f.min)}${attr("max", lim && lim[1], f.max)} value="${fmt(v)}">${f.u ? `<em>${esc(f.u)}</em>` : ""}</span></div>`;
  }
  const attr = (n, a, b) => { const x = a !== undefined && a !== null ? a : b; return x !== undefined && x !== null ? ` ${n}="${x}"` : ""; };
  const fmt = (v) => { const n = Number(v); return isFinite(n) ? String(Math.round(n * 1000) / 1000) : "0"; };
  function fontName(f) {
    const v = String((f.v !== undefined && f.v !== null ? f.v : st.val[f.id]) || "");
    if (st.fonts) { const hit = st.fonts.find((x) => x[0] === v); if (hit) return hit[1] + " · " + hit[2]; }
    if (f.fam) return f.fam + (f.sty ? " · " + f.sty : "");
    return v || "—";
  }
  const cssFam = (fam) => fam ? `'${String(fam).replace(/'/g, "")}', var(--fb)` : "var(--fb)";

  // ---------------- Yazma ----------------
  function push(fid, v, now) {
    st.val[fid] = v;
    const all = !!(st.all && STYLE.test(fid));
    if (all) mirror(fid, v);
    clearTimeout(st.tm[fid]);
    const go = async () => {
      const H = host(); if (!H.evalScript) return;
      $("#custMsg").textContent = U().saving;
      const r = String(await H.evalScript(`Moraj.cust('write2', ${JSON.stringify([{ id: fid, v, all }])})`) || "");
      const q = r.split("|");
      if (q[0] !== "OK") { $("#custMsg").textContent = r; return; }
      const w = (q[2] || "").split(",").filter(Boolean).map((x) => U().warn[x] || x);
      $("#custMsg").textContent = w.length ? w.join(" · ") : L().custSaved;
      $("#custMsg").classList.toggle("warn", !!w.length);
    };
    if (now) go(); else st.tm[fid] = setTimeout(go, 160);
  }
  // "Tüm yazılara uygula": diğer yazı gruplarındaki aynı alanın görünen değeri de güncellenir
  function mirror(fid, v) {
    const r = fid.split(":")[2];
    $$(`#custBody [data-fid^="T:"][data-r="${r}"]`).forEach((el) => {
      const id = el.dataset.fid; if (id === fid || id.split(":").length !== 3) return;
      st.val[id] = v; show(el, v);
    });
  }
  function show(el, v) {
    if (el.classList.contains("cu-cp")) { $("i", el).style.background = v; $("span", el).textContent = String(v).toUpperCase(); }
    else if (el.classList.contains("cu-seg")) $$("button", el).forEach((b) => b.classList.toggle("on", b.dataset.v === String(v)));
    else if (el.classList.contains("cu-font")) { const f = { id: el.dataset.fid, v }; $("span", el).textContent = fontName(f); const h = st.fonts && st.fonts.find((x) => x[0] === v); $("span", el).style.fontFamily = cssFam(h && h[1]); el.title = v; }
    else if (el.type === "checkbox") el.checked = !!v;
    else if (el.type === "number") el.value = fmt(v);
    else if ("value" in el) el.value = v;
  }
  const clampF = (fid, v) => {
    const el = $(`#custBody input[type=number][data-fid="${fid}"]`); if (!el) return v;
    const lo = el.min !== "" ? +el.min : -Infinity, hi = el.max !== "" ? +el.max : Infinity, s = +el.step || 1;
    let x = Math.min(hi, Math.max(lo, v)); if (s >= 1) x = Math.round(x); else x = Math.round(x / s) * s;
    return Math.round(x * 1000) / 1000;
  };

  // ---------------- Olaylar ----------------
  document.addEventListener("input", (e) => {
    const el = e.target; if (!el.closest || !el.closest("#custBody")) return;
    if (el.id === "cuAll") { st.all = el.checked; return; }
    const fid = el.dataset.fid; if (!fid) return;
    if (el.type === "number") { if (el.value === "" || isNaN(+el.value)) return; push(fid, clampF(fid, +el.value)); }
    else if (el.type === "checkbox") push(fid, el.checked, true);
    else if (el.classList.contains("cu-ps")) { clearTimeout(st.tm.ps); st.tm.ps = setTimeout(() => { if (el.value.trim()) push(fid, el.value.trim(), true); }, 600); }
    else push(fid, el.value);
  });
  document.addEventListener("change", (e) => {
    const el = e.target; if (!el.closest || !el.closest("#custBody")) return;
    if (el.id === "cuAll") { st.all = el.checked; return; }
    if (el.type === "number" && el.dataset.fid) { const v = clampF(el.dataset.fid, +el.value || 0); el.value = fmt(v); push(el.dataset.fid, v); }
    if (el.type === "checkbox" && el.dataset.fid) push(el.dataset.fid, el.checked, true);
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest) return;
    const sb = e.target.closest("#custBody .cu-seg button");
    if (sb) { const seg = sb.parentElement, fid = seg.dataset.fid, v = seg.classList.contains("cu-opt") ? +sb.dataset.v : sb.dataset.v; show(seg, String(v)); push(fid, v, true); return; }
    const gh = e.target.closest("#custBody .cu-gh");
    if (gh) { gh.parentElement.classList.toggle("shut"); return; }
    const fb = e.target.closest("#custBody .cu-font");
    if (fb) { e.stopPropagation(); fontOpen(fb); return; }
    if (!e.target.closest("#cuFdd")) fontClose();
  });
  document.addEventListener("keydown", (e) => { if (e.target.closest && e.target.closest("#custBody .cu-gh") && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.target.closest(".cu-gh").parentElement.classList.toggle("shut"); } });
  // Sürükleyerek sayı değiştirme (etiketten)
  let drag = null;
  document.addEventListener("pointerdown", (e) => {
    const lab = e.target.closest && e.target.closest("#custBody .cu-drag"); if (!lab) return;
    const inp = $(`#custBody input[type=number][data-fid="${lab.dataset.fid}"]`); if (!inp) return;
    e.preventDefault();
    drag = { fid: lab.dataset.fid, x: e.clientX, v0: +inp.value || 0, step: +inp.step || 1, inp, moved: false };
    try { lab.setPointerCapture(e.pointerId); } catch (x) { }
    document.body.classList.add("cu-dragging");
  });
  document.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x; if (Math.abs(dx) < 2 && !drag.moved) return;
    drag.moved = true;
    const k = (e.shiftKey ? 10 : 1) * (drag.step >= 1 ? drag.step : drag.step * 2);
    const v = clampF(drag.fid, drag.v0 + Math.round(dx / 3) * k);
    drag.inp.value = fmt(v); push(drag.fid, v);
  });
  const endDrag = () => { if (!drag) return; if (!drag.moved) drag.inp.focus(); drag = null; document.body.classList.remove("cu-dragging"); };
  document.addEventListener("pointerup", endDrag); document.addEventListener("pointercancel", endDrag);

  // ---------------- Font listesi (aramalı) ----------------
  // v5.9.6 mgtfont: Premiere'de ExtendScript font listesi yok -> Premiere Özelleştir'in (js/prcust.js) sistem font listesi
  //   (Node ile font dosyalarının ad tablosu). Değer PostScript adı (Premiere şablon yazısı yalnız PS adını uygular).
  const prFonts = () => { try { const C = window.FluxPrCust; return !!(st.d && st.d.pr && C && typeof C.fonts === "function"); } catch (e) { return false; } };
  async function prFontList() {
    const C = window.FluxPrCust, out = [], seen = {};
    const add = (ps, fam, sty) => { if (!ps || seen[ps]) return; seen[ps] = 1; out.push([ps, fam, sty]); };
    (C.HAK || []).forEach((x) => add("ZTHakimi-" + x[0], "ZT Hakimi", x[0]));
    let sys = [];
    try { sys = (await C.fonts()) || []; } catch (e) { sys = []; }
    sys.forEach((x) => add(x[5] || (C.psOf ? C.psOf(x[0]) : "") || x[0], x[1], x[2]));
    return out;
  }
  async function fonts() {
    if (st.fonts) return st.fonts;
    if (!st.fontsP) st.fontsP = (async () => {
      const H = host(); let a = [];
      if (prFonts()) { try { a = await prFontList(); } catch (e) { a = []; } st.fonts = a; return a; }
      try { const r = String(await H.evalScript("Moraj.cust('fonts')") || ""); if (r.indexOf("OK|") === 0) a = JSON.parse(r.slice(3)); } catch (e) { a = []; }
      a.sort((x, y) => (x[1] + " " + x[2]).localeCompare(y[1] + " " + y[2], "tr"));
      st.fonts = a; return a;
    })();
    return st.fontsP;
  }
  let fdd = null;
  async function fontOpen(btn) {
    fontClose();
    const u = U(), fid = btn.dataset.fid;
    fdd = document.createElement("div"); fdd.id = "cuFdd"; fdd.className = "cu-fdd";
    fdd.innerHTML = `<input class="cu-in" type="search" placeholder="${esc(u.fontSearch)}" spellcheck="false"><div class="cu-fl"><p class="cu-note">${esc(u.fontLoading)}</p></div>`;
    document.body.appendChild(fdd);
    const r = btn.getBoundingClientRect(), H = Math.min(320, window.innerHeight - 20);
    fdd.style.left = Math.max(8, Math.min(window.innerWidth - 268, r.left)) + "px"; fdd.style.width = Math.max(240, r.width) + "px";
    fdd.style.top = (r.bottom + 4 + H > window.innerHeight ? Math.max(8, r.top - 4 - H) : r.bottom + 4) + "px"; fdd.style.height = H + "px";
    fdd.dataset.fid = fid;
    const inp = $("input", fdd), list = $(".cu-fl", fdd);
    inp.focus();
    const all = await fonts();
    if (!fdd || fdd.dataset.fid !== fid) return;
    const cur = String(st.val[fid] || "");
    const draw = () => {
      const q = inp.value.trim().toLocaleLowerCase("tr");
      const hit = (q ? all.filter((x) => (x[1] + " " + x[2] + " " + x[0]).toLocaleLowerCase("tr").indexOf(q) >= 0) : all).slice(0, 250);
      list.innerHTML = hit.length ? hit.map((x) => `<button type="button" data-ps="${esc(x[0])}" class="${x[0] === cur ? "on" : ""}"><b style="font-family:${esc(cssFam(x[1]))}">${esc(x[1])}</b><small>${esc(x[2])}</small></button>`).join("") : `<p class="cu-note">${esc(all.length ? u.fontNone : u.fontApi)}</p>`;
      // v5.9.6 mgtfont: Premiere'de listede olmayan font (ör. yeni etkinleştirilmiş) PostScript adıyla elle yazılabilir
      const typed = inp.value.trim();
      if (st.d && st.d.pr && typed && !/\s/.test(typed) && !all.some((x) => x[0] === typed)) list.innerHTML += `<button type="button" data-ps="${esc(typed)}"><b>${esc(typed)}</b><small>${esc(u.fontPs || "PostScript")}</small></button>`;
      const on = $("button.on", list); if (on && !q) on.scrollIntoView({ block: "center" });
    };
    draw();
    inp.addEventListener("input", draw);
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.stopPropagation(); fontClose(); btn.focus(); }
      if (e.key === "Enter") { const b = $("button", list); if (b) b.click(); }
    });
    list.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-ps]"); if (!b) return;
      const ps = b.dataset.ps; fontClose();
      $$(`#custBody .cu-font[data-fid="${fid}"]`).forEach((el) => show(el, ps));
      push(fid, ps, true);
    });
  }
  function fontClose() { if (fdd) { fdd.remove(); fdd = null; } }

  // ---------------- Renk seçici köprüsü (main.js) ----------------
  const fidOf = (k) => String(k || "").replace(/^cust\./, "");
  function getCol(k) { return String(st.val[fidOf(k)] || "#000000").toUpperCase(); }
  function setCol(k, c) {
    const fid = fidOf(k);
    $$(`#custBody .cu-cp[data-fid="${fid}"]`).forEach((el) => show(el, c));
    push(fid, c);
  }
  function reset() { st.d = null; fontClose(); const d = $("#cust"); if (d) d.classList.remove("cu2"); }
  window.FluxCust = { load, getCol, setCol, reset, _st: st };
})();
