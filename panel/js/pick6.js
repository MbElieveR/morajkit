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
  function html(cur, S, key) {
    A = { S }; const t = T(), H = String(cur).toUpperCase(), r = rgb(H), all = key === "pal.cur";
    return `<div class="cp-sv" id="cpSV"><i></i></div><div class="cp-h" id="cpH"><i></i></div>
      <div class="hexrow"><b class="cp-now" id="cpNow" style="background:${H}"></b><input id="hexIn" maxlength="7" spellcheck="false" aria-label="HEX" value="${H}"><span class="cp-rgb">${["R", "G", "B"].map((n, i) => `<label><em>${n}</em><input data-rgb="${i}" type="number" min="0" max="255" value="${r[i]}"></label>`).join("")}</span></div>
      <div class="cp-l"><span>${t.mine}</span><button type="button" id="cpAdd">${t.add}</button></div><div class="pal mine">${sw(S.pal || [], H, 1) || `<small>${t.none}</small>`}</div>
      <div class="cp-l"><span>${t.ready}</span></div><div class="pal">${sw(PAL, H)}</div>
      ${(S.palRec || []).length ? `<div class="cp-l"><span>${t.rec}</span></div><div class="pal rec">${sw(S.palRec, H)}</div>` : ""}
      ${all ? `<button type="button" class="cp-all" id="cpAll">${t.all}</button><small class="cp-n">${t.allN}</small>` : ""}`;
  }
  function open(cur, o) { A = o; q = hsv(rgb(cur)); marks(); }
  function marks() {
    const sv = $("#cpSV"); if (!sv) return; sv.style.backgroundColor = hex(unhsv([q[0], 1, 1])); const k = $("i", sv).style; k.left = q[1] * 100 + "%"; k.top = (1 - q[2]) * 100 + "%"; $("#cpH i").style.left = q[0] / 360 * 100 + "%";
  }
  // renk dışarıdan değişti (palet, HEX): işaretler + alanlar
  function sync(c, from) {
    if (!$("#cpSV")) return; const r = rgb(c); if (from !== "sv") { const n = hsv(r); q = [n[1] && n[2] ? n[0] : q[0], n[1], n[2]]; } marks();
    $("#cpNow").style.background = c; if (from !== "hex") $("#hexIn").value = c; if (from !== "rgb") document.querySelectorAll("#cpop [data-rgb]").forEach((x) => { x.value = r[+x.dataset.rgb]; });
    document.querySelectorAll("#cpop .pal button").forEach((b) => b.classList.toggle("on", b.dataset.c === c));
  }
  const push = (from) => { cancelAnimationFrame(raf); const c = hex(unhsv(q)); sync(c, from); raf = requestAnimationFrame(() => A.set(c)); };
  let drag = "", box = null, upAt = 0;
  // Arayüz boyutu yakınlaştırması: eski Chromium kutu ölçüsünü yakınlaştırmasız, fareyi yakınlaştırmalı verir; ikisi aynı birime çevrilir
  function rectOf(el) {
    const r = el.getBoundingClientRect(), z = parseFloat(document.body.style.zoom) || 1, k = el.offsetWidth ? z / (r.width / el.offsetWidth) : 1, f = Math.abs(k - 1) < .02 ? 1 : k;
    return { left: r.left * f, top: r.top * f, bottom: r.bottom * f, width: r.width * f, height: r.height * f };
  }
  function move(e) {
    if (!box || !box.isConnected) { drag = ""; return; } const r = rectOf(box), x = cl((e.clientX - r.left) / r.width, 0, 1);
    if (drag === "sv") q = [q[0], x, 1 - cl((e.clientY - r.top) / r.height, 0, 1)];
    else q = [Math.min(359.9, x * 360), q[1] < .08 || q[2] < .12 ? 1 : q[1], q[2] < .12 ? 1 : q[2]]; // siyah / beyaz / gri: ton çubuğu canlı renge geçer, yoksa hiçbir şey değişmez
    push("sv");
  }
  document.addEventListener("pointerdown", (e) => {
    const s = e.target.closest && e.target.closest("#cpSV, #cpH"); if (!s || e.button) return; e.preventDefault(); drag = s.id === "cpSV" ? "sv" : "h"; box = s;
    try { s.setPointerCapture(e.pointerId); } catch (x) { } move(e); // fare kutudan ya da panelden çıksa da sürükleme sürer
  });
  document.addEventListener("pointermove", (e) => { if (!drag) return; if (e.pointerType === "mouse" && !(e.buttons & 1)) { drag = ""; return; } move(e); });
  const end = () => { if (drag) upAt = performance.now(); drag = ""; };
  document.addEventListener("pointerup", end); document.addEventListener("pointercancel", end);
  // Sürükleme dışarıda bırakılınca gelen tık pencereyi kapatmasın
  window.addEventListener("click", (e) => { if (upAt && performance.now() - upAt < 80 && !(e.target.closest && e.target.closest(".cpop button"))) e.stopPropagation(); upAt = 0; }, true);
  document.addEventListener("input", (e) => { if (!e.target.dataset || e.target.dataset.rgb === undefined || !e.target.closest("#cpop")) return; const c = hex(Array.from(document.querySelectorAll("#cpop [data-rgb]")).map((x) => +x.value || 0)); sync(c, "rgb"); A.set(c); });
  document.addEventListener("click", (e) => {
    const x = e.target.closest && e.target.closest("#cpop"); if (!x || !A) return; const S = A.S, c = $("#hexIn") ? $("#hexIn").value.toUpperCase() : "";
    const redraw = () => { $(".pal.mine", x).innerHTML = sw(S.pal, c, 1) || `<small>${T().none}</small>`; A.save(); };
    if (e.target.id === "cpAdd") { S.pal = (S.pal || []).filter((v) => v !== c); if (/^#[0-9A-F]{6}$/.test(c)) S.pal.push(c); S.pal = S.pal.slice(-32); redraw(); }
    else if (e.target.matches(".pal.mine button > i")) { e.stopPropagation(); S.pal = S.pal.filter((v) => v !== e.target.parentNode.dataset.c); redraw(); }
    else if (e.target.id === "cpAll") A.all(c);
  }, true);
  // kapanınca: kullanılan renk "son kullanılanlar"a
  function used(c) { if (!A || !/^#[0-9A-F]{6}$/.test(c)) return; const S = A.S; if (PAL.indexOf(c) >= 0 || (S.pal || []).indexOf(c) >= 0) return; S.palRec = [c].concat((S.palRec || []).filter((v) => v !== c)).slice(0, 8); A.save(); }
  window.FluxPick = { rectOf, html, open, sync, used, PAL };
})();
