/* FLUX v6 - renk seçici: renk alanı + ton çubuğu + HEX / RGB + hazır renkler + kullanıcının kendi paleti + son kullanılanlar.
 * main.js openPop içeriği buradan alır; renk her zaman main.js setCol ile yazılır. */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s), cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const PAL = ["#ACDB3C", "#35D6C8", "#3DA5FF", "#4B51C4", "#B9A9E8", "#FF5D7A", "#FF8A3D", "#FFC83D", "#7CE36B", "#FFFFFF", "#F4F2FF", "#E6E0D2", "#292D70", "#0E1030", "#111111", "#000000"];
  const rgb = (h) => { const n = parseInt(String(h).slice(1), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const hex = (r) => "#" + r.map((v) => ("0" + Math.round(cl(v, 0, 255)).toString(16)).slice(-2)).join("").toUpperCase();
  function hsv(c) { const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, M = Math.max(r, g, b), d = M - Math.min(r, g, b); let h = 0; if (d) h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, M ? d / M : 0, M]; }
  function unhsv(q) { const f = (n) => { const k = (n + q[0] / 60) % 6; return (q[2] - q[2] * q[1] * Math.max(0, Math.min(k, 4 - k, 1))) * 255; }; return [f(5), f(3), f(1)]; }
  let A = null, q = [0, 0, 0], raf = 0;
  const T = () => (window.I18N[A.S.lang] || {}).pick6 || {};
  const sw = (L, cur, cls) => L.map((c) => `<button data-c="${c}" style="background:${c}" class="${cur === c ? "on" : ""}" title="${c}">${cls ? "<i></i>" : ""}</button>`).join("");
  const A0 = () => (window.FluxHost && window.FluxHost.cep ? `<button type="button" class="cp-sys" id="cpSys">${T().sys}</button>` : "");
  function html(cur, S, key) {
    A = { S }; const t = T(), H = String(cur).toUpperCase(), r = rgb(H), all = key === "pal.cur";
    return `<div class="cp-sv" id="cpSV"><i></i></div>${[["cpH", 359, t.hue], ["cpS", 100, t.sat], ["cpV", 100, t.val]].map((x, i) => `<div class="cp-h" id="${x[0]}" title="${x[2]}"><i></i><input type="range" min="0" max="${x[1]}" step="1" data-cr="${i}" aria-label="${x[2]}"></div>`).join("")}
      <div class="hexrow"><b class="cp-now" id="cpNow" style="background:${H}"></b><input id="hexIn" maxlength="7" spellcheck="false" aria-label="HEX" value="${H}"><span class="cp-rgb">${["R", "G", "B"].map((n, i) => `<label><em>${n}</em><input data-rgb="${i}" type="number" min="0" max="255" value="${r[i]}"></label>`).join("")}</span></div>${A0()}
      <div class="cp-l"><span>${t.mine}</span><button type="button" id="cpAdd">${t.add}</button></div><div class="pal mine">${sw(S.pal || [], H, 1) || `<small>${t.none}</small>`}</div>
      ${window.FluxBrand && window.FluxBrand.cols().length ? `<div class="cp-l"><span>${t.brand}</span></div><div class="pal">${sw(window.FluxBrand.cols(), H)}</div>` : ""}
      <div class="cp-l"><span>${t.ready}</span></div><div class="pal">${sw(PAL, H)}</div>
      ${(S.palRec || []).length ? `<div class="cp-l"><span>${t.rec}</span></div><div class="pal rec">${sw(S.palRec, H)}</div>` : ""}
      ${all ? `<button type="button" class="cp-all" id="cpAll">${t.all}</button><small class="cp-n">${t.allN}</small>` : ""}`;
  }
  function open(cur, o) { A = o; q = hsv(rgb(cur)); marks(); }
  function marks() {
    const sv = $("#cpSV"); if (!sv) return; sv.style.backgroundColor = hex(unhsv([q[0], 1, 1])); const k = $("i", sv).style; k.left = q[1] * 100 + "%"; k.top = (1 - q[2]) * 100 + "%"; const bar = (id, u, v, g) => { const e = $(id); $("i", e).style.left = u * 100 + "%"; $("input", e).value = v; if (g) e.style.background = "linear-gradient(to right," + g + ")"; };
    bar("#cpH", q[0] / 360, Math.round(q[0])); bar("#cpS", q[1], Math.round(q[1] * 100), hex(unhsv([q[0], 0, q[2]])) + "," + hex(unhsv([q[0], 1, q[2]]))); bar("#cpV", q[2], Math.round(q[2] * 100), "#000," + hex(unhsv([q[0], q[1], 1])));
  }
  // renk dışarıdan değişti (palet, HEX): işaretler + alanlar
  function sync(c, from) {
    if (!$("#cpSV")) return; const r = rgb(c); if (from !== "sv") { const n = hsv(r); q = [n[1] && n[2] ? n[0] : q[0], n[1], n[2]]; } marks();
    $("#cpNow").style.background = c; if (from !== "hex") $("#hexIn").value = c; if (from !== "rgb") document.querySelectorAll("#cpop [data-rgb]").forEach((x) => { x.value = r[+x.dataset.rgb]; });
    document.querySelectorAll("#cpop .pal button").forEach((b) => b.classList.toggle("on", b.dataset.c === c));
  }
  let want = "";
  const push = (from) => { const c = hex(unhsv(q)); sync(c, from); want = c; if (!raf) raf = requestAnimationFrame(() => { raf = 0; A.set(want); }); };
  let drag = "", box = null, upAt = 0;
  // Arayüz boyutu yakınlaştırması: eski Chromium kutu ölçüsünü yakınlaştırmasız, fareyi yakınlaştırmalı verir; ikisi aynı birime çevrilir
  function rectOf(el) {
    const r = el.getBoundingClientRect(), z = parseFloat(document.body.style.zoom) || 1, k = el.offsetWidth ? z / (r.width / el.offsetWidth) : 1, f = Math.abs(k - 1) < .02 ? 1 : k;
    return { left: r.left * f, top: r.top * f, bottom: r.bottom * f, width: r.width * f, height: r.height * f };
  }
  const hue = (h) => { q = [Math.max(0, Math.min(359.9, h)), q[1] < .08 || q[2] < .12 ? 1 : q[1], q[2] < .12 ? 1 : q[2]]; }; // siyah / beyaz / gri: ton çubuğu canlı renge geçer
  function move(e) {
    if (!box || !box.isConnected) { drag = ""; return; } const r = rectOf(box), x = cl((e.clientX - r.left) / r.width, 0, 1); jsAt = performance.now();
    if (drag === "cpSV") q = [q[0], x, 1 - cl((e.clientY - r.top) / r.height, 0, 1)]; else if (drag === "cpH") hue(x * 360); else if (drag === "cpS") q = [q[0], x, q[2]]; else q = [q[0], q[1], x];
    push("sv");
  }
  // Adobe paneli fare olaylarını her sürümde aynı iletmiyor: işaretçi, fare ve dokunma olaylarının hangisi gelirse o sürükler.
  // Hiçbiri gelmezse çubukların üstündeki gerçek kaydırıcı (input range) ve düz tık yine çalışır.
  let jsAt = 0, held = false, downAt = 0;
  const hit = (e) => e.target.closest && e.target.closest("#cpSV, .cp-h"), pt = (e) => (e.touches && e.touches[0]) || e;
  function begin(e) {
    const s = hit(e); if (!s || e.button > 0) return; if (s.id === "cpSV" && e.type !== "pointerdown") e.preventDefault(); // pointerdown engellenirse fare olayları da kesilir
    drag = s.id; box = s; held = false; downAt = performance.now(); move(pt(e));
  }
  function drags(e) { if (!drag) return; if (e.buttons) held = true; else if (held && e.buttons === 0 && e.pointerType !== "touch") { end(); return; } move(pt(e)); }
  ["pointerdown", "mousedown", "touchstart"].forEach((k) => window.addEventListener(k, begin, { capture: true, passive: false }));
  ["pointermove", "mousemove", "touchmove"].forEach((k) => window.addEventListener(k, drags, true));
  window.addEventListener("dragstart", (e) => { if (drag) e.preventDefault(); }, true);
  const end = () => { if (drag) upAt = performance.now(); drag = ""; };
  ["pointerup", "mouseup", "touchend"].forEach((k) => window.addEventListener(k, end, true));
  // Sürükleme dışarıda bırakılınca gelen tık pencereyi kapatmasın
  window.addEventListener("click", (e) => { const h = hit(e); if (h && performance.now() - downAt > 1500 && e.detail && !upAt) { drag = h.id; box = h; move(e); drag = ""; }
    if (upAt && performance.now() - upAt < 80 && !(e.target.closest && e.target.closest(".cpop button"))) e.stopPropagation(); upAt = 0; }, true);
  document.addEventListener("input", (e) => {
    const k = e.target.dataset && e.target.dataset.cr; if (k === undefined || !A || performance.now() - jsAt < 120) return; const v = +e.target.value; // fare yolu çalışıyorsa kaydırıcı karışmaz
    if (k === "0") hue(v); else if (k === "1") q = [q[0], v / 100, q[2]]; else q = [q[0], q[1], v / 100]; push("sv");
  });
  // Adobe'nin kendi renk penceresi
  async function sys() { const b = A, c = ($("#hexIn") || {}).value || "#000000"; let r = ""; try { r = String(await window.FluxHost.evalScript("(function(){try{return String($.colorPicker(" + parseInt(c.slice(1), 16) + "))}catch(e){return 'ERR'}})()")); } catch (e) { } const n = parseInt(r, 10); if (!(n >= 0) || n > 0xffffff || A !== b) return; const x = "#" + ("00000" + n.toString(16)).slice(-6).toUpperCase(); sync(x); A.set(x); }
  document.addEventListener("input", (e) => { if (!e.target.dataset || e.target.dataset.rgb === undefined || !e.target.closest("#cpop")) return; const c = hex(Array.from(document.querySelectorAll("#cpop [data-rgb]")).map((x) => +x.value || 0)); sync(c, "rgb"); A.set(c); });
  document.addEventListener("click", (e) => {
    const x = e.target.closest && e.target.closest("#cpop"); if (!x || !A) return; const S = A.S, c = $("#hexIn") ? $("#hexIn").value.toUpperCase() : "";
    const redraw = () => { $(".pal.mine", x).innerHTML = sw(S.pal, c, 1) || `<small>${T().none}</small>`; A.save(); };
    if (e.target.id === "cpAdd") { S.pal = (S.pal || []).filter((v) => v !== c); if (/^#[0-9A-F]{6}$/.test(c)) S.pal.push(c); S.pal = S.pal.slice(-32); redraw(); }
    else if (e.target.matches(".pal.mine button > i")) { e.stopPropagation(); S.pal = S.pal.filter((v) => v !== e.target.parentNode.dataset.c); redraw(); }
    else if (e.target.id === "cpAll") A.all(c); else if (e.target.id === "cpSys") sys();
  }, true);
  // kapanınca: kullanılan renk "son kullanılanlar"a
  function used(c) { if (!A || !/^#[0-9A-F]{6}$/.test(c)) return; const S = A.S; if (PAL.indexOf(c) >= 0 || (S.pal || []).indexOf(c) >= 0) return; S.palRec = [c].concat((S.palRec || []).filter((v) => v !== c)).slice(0, 8); A.save(); }
  window.FluxPick = { rectOf, html, open, sync, used, PAL };
})();
