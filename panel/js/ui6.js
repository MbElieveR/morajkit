/* FLUX v6 - arayüz kabuğu: ana dizin + dönen amblem, kategori şeridi, seçili öğe bölmesi (büyük önizleme + seçenekler).
 * Motor js/main.js'tedir; bu dosya yalnız görünüm ve gezinmeyi yönetir. main.js olayları FluxUI.on(...) ile gelir.
 * Büyük önizleme mümkün olduğunda gerçek klip çizicisini (PRCLIP) kullanır: görünen kare eklenen kareyle aynıdır.
 * Chromium 74 sınırı: ?. ve ?? yok, :is / inset / aspect-ratio yok. */
(function () {
  "use strict";
  const H = window.FluxHost, R = window.FluxRotor; if (!H || !R) return;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const S = H.state(), root = document.documentElement, body = document.body, isPR = H.isPR();
  const still = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const T = () => window.I18N[S.lang], zoom = () => parseFloat(body.style.zoom) || 1;
  const dprOf = () => Math.min(2, window.devicePixelRatio || 1) * zoom();
  const NOINSP = ["start", "home", "tools", "subs", "maps"]; // seçili öğe bölmesi olmayan sayfalar
  const MATKEY = (tab) => (R.MAT[tab] ? tab : tab === "subs" ? "tools" : "");
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ---------------- Ölçü sınıfları (arayüz boyutu yakınlaştırması dahil) ----------------
  let VW = 0, VH = 0;
  function measure() {
    VW = window.innerWidth / zoom(); VH = window.innerHeight / zoom();
    const c = body.classList, low = VH <= 520;
    c.toggle("w-nar", VW < 620); c.toggle("w-sm", VW >= 620 && VW < 760); c.toggle("w-lab", VW >= 880 && !low); c.toggle("w-xl", VW >= 1200);
    c.toggle("w-tn", VW < 980 && !(low && VW >= 760)); c.toggle("w-set", VW >= 640); c.toggle("w-tall", VH >= 700); c.toggle("w-low", low); c.toggle("w-lowwide", low && VW >= 760);
  }
  // v6.1.2 akıcılık: hareketli çizimin yoğunluğu ve kare aralığı makineye uyar. Yazılar ve düğmeler hep tam keskin kalır;
  // önizleme durdurulunca o kare tam çözünürlükte yeniden çizilir. Kademe 0 = tam, 1 ve 2 = yavaş makine.
  const FL = { q: 0, gap: 17, n: 0, good: 0, ups: 0, hold: 0 }, DENS = [1.5, 1.1, .8], AREA = [1100000, 500000, 150000];
  const live = () => Math.min(dprOf(), DENS[FL.q] * zoom());
  const PF = window.FluxPerf, every = () => PF.ms() - 4; let want = 17; // want: istenen kare aralığı
  function flow(now, gap) {
    gap = gap - want + 17; if (gap > 400 || now < FL.hold) return; // sekme değişimi / uyku: ölçüme girmez
    FL.gap += (Math.min(gap, 120) - FL.gap) * .06; FL.n++;
    if (FL.gap > 25 && FL.n > 45 && FL.q < 2) { FL.q++; FL.n = 0; FL.good = 0; FL.gap = 17; FL.hold = now + 900; body.classList.add("lite"); if (halo) halo.pause(); }
    else if (FL.q && FL.gap < 18.5) { if (++FL.good > 1500 && FL.ups < 2) { FL.q--; FL.ups++; FL.good = 0; FL.n = 0; FL.hold = now + 900; body.classList.toggle("lite", FL.q > 0); } }
    else FL.good = 0;
  }
  function fit(c, mv) {
    const w = c.clientWidth, h = c.clientHeight, d = mv ? live() : dprOf(), W = Math.round(w * d), Hh = Math.round(h * d);
    if (c.width !== W || c.height !== Hh) { c.width = W; c.height = Hh; }
    const g = c.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h };
  }
  const css = (n) => getComputedStyle(root).getPropertyValue(n).trim();
  function pal() {
    const d = S.theme === "dark";
    return d ? { bg: "#0A0C0C", fg: "#F2F5EC", acc: "#ACDB3C", accInk: "#0A0C0C", main: "#ACDB3C", soft: "#2E3A22", deep: "#3F5627", mid: "#4A544B" }
      : { bg: "#F2F5EC", fg: "#6E9A1C", acc: "#ACDB3C", accInk: "#0A0C0C", main: "#0A0C0C", soft: "#C9D2B4", deep: "#8FA761", mid: "#9AA38C" };
  }

  // ---------------- Tek zamanlayıcı: çizilecek bir şey yoksa ya da panel boştaysa tamamen durur ----------------
  // Klip üretilirken ya da düzenleme çekmecesi üstündeyken arkadaki önizleme çizilmez (üretim yavaşlamasın)
  const covered = () => !!(window.PRCLIP && PRCLIP.busy && PRCLIP.busy()) || !!(window.FluxPrCust && window.FluxPrCust.isOpen()) || (VW < 620 && !$("#u6insp").classList.contains("open")) || modal();
  const modal = () => !!document.querySelector(".modal:not([hidden])"); // pencere açıkken arkası çizilmez
  const covered0 = () => !!(PC() && PC().busy && PC().busy()) || $("#main").scrollTop > 260 || modal();
  let raf = 0, last = 0, wake = performance.now(), autoAt = wake;
  const rot = { a: 0, v: .16, from: null, to: "text", k: 1, t: 0 };
  function kick() { wake = performance.now(); if (halo && halo.playState === "paused" && !FL.q && PF.mode() === "full" && S.tab !== "start") halo.play(); if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0; const dt = Math.min(.1, (now - last) / 1000); flow(now, now - last); last = now; let more = false;
    if (S.tab === "start") { if (!covered0()) heroStep(dt); more = !still; }
    else if (S.tab === "home") {
      rot.t += dt; rot.v += ((rot.k < 1 ? 2.2 : .16) - rot.v) * Math.min(1, dt * 6); rot.a += rot.v * dt; rot.k = Math.min(1, rot.k + dt / .6);
      if (still || now - rot.at > every() || !rot.at) { rot.at = now; drawRotor(); } more = !still; if (!still && now - autoAt > 4200 && now - wake > 3500) step();
    } else {
      if (rot.k < 1) { rot.k = Math.min(1, rot.k + dt / .6); rot.t += dt; rot.a += dt; drawEmb(); more = true; }
      if (big.on && big.play && !drag && NOINSP.indexOf(S.tab) < 0) { if (!covered()) stepBig(dt); more = true; }
    }
    if (document.hidden || PF.idle) { if (halo) halo.pause(); if (big.kind === "dom") domPlay(false); return; }
    if (more) { const fast = rot.k < 1 && S.tab !== "start"; want = fast ? 17 : PF.ms(); raf = PF.next(tick, fast); }
  }
  ["mousemove", "mousedown", "keydown", "wheel"].forEach((e) => window.addEventListener(e, () => { const slept = !raf && big.kind === "dom" && big.play && !domRun; kick(); if (slept) domPlay(true); }, { passive: true }));
  document.addEventListener("visibilitychange", kick); window.addEventListener("flux-perf", () => { body.classList.toggle("lite", PF.mode() === "eco" || FL.q > 0); if (PF.mode() !== "full" && halo) halo.pause(); kick(); }); if (PF.mode() === "eco") { FL.q = 1; FL.ups = 9; body.classList.add("lite"); }

  // ---------------- Ana dizin ----------------
  const hub = () => { const m = $("#u6mat"), n = VW < 620; return n ? [m.clientWidth * .72, m.offsetTop + m.clientHeight * .52] : [m.offsetLeft + m.clientWidth * .52, m.offsetTop + m.clientHeight * .42]; };
  function drawRotor() {
    const c = fit($("#u6rotor"), !still); if (!c.w || !c.h) return;
    const nar = VW < 620, r = nar ? c.h * .62 : Math.min(c.w * .5, c.h * .43), g = c.g;
    g.translate(nar ? c.w * .72 : c.w * .52, nar ? c.h * .52 : c.h * .42);
    g.strokeStyle = S.theme === "dark" ? "rgba(255,255,255,.3)" : "rgba(10,12,12,.2)"; g.lineWidth = 1; R.blades(g, r * 2.1, -rot.a * .35 + .3); g.stroke();
    R.rotor(g, r, rot.t, rot.a, pal(), rot.from, rot.to, rot.k);
  }
  function drawEmb() { const c = $("#u6emb"); if (!c.clientWidth) return; const q = fit(c); q.g.translate(q.w / 2, q.h / 2); R.rotor(q.g, q.w * (rot.to === "shape" ? .38 : .46), rot.t, rot.a, pal(), rot.from, rot.to, rot.k); }
  function morph(to) { if (!to || rot.to === to) return; rot.from = rot.k > .4 ? rot.to : rot.from; rot.to = to; rot.k = still ? 1 : 0; }
  let cats = [], hov = 0;
  const navs = () => $$("#nav .nv").filter((n) => !n.hidden && n.dataset.tab !== "home" && n.dataset.tab !== "fav");
  function index() {
    const t = T(); cats = navs().map((n) => n.dataset.tab);
    $("#u6idx").innerHTML = navs().map((n) => `<button data-c="${n.dataset.tab}"><span>${esc(t.tabs[n.dataset.tab])}</span><em>${esc($(".cnt", n).textContent || (n.dataset.tab === "maps" ? t.u6.studio : n.dataset.tab === "tools" ? $$("#toolGrid .tool").length : ""))}</em></button>`).join("");
    $("#u6idx").style.setProperty("--rows", Math.ceil(cats.length / 2));
    const tc = $('.nv[data-tab="tools"] .cnt'); if (tc) tc.textContent = $$("#toolGrid .tool").length;
    hover(Math.min(hov, cats.length - 1));
  }
  function step() { hover((hov + 1) % cats.length); }
  function hover(i) {
    if (i < 0 || !cats[i]) return; hov = i; autoAt = performance.now(); const t = T();
    $$("#u6idx button").forEach((b, j) => b.classList.toggle("on", j === i));
    $("#u6capT").textContent = t.tabs[cats[i]]; $("#u6capD").textContent = t.u6.cap[cats[i]] || ""; morph(MATKEY(cats[i])); if (still && S.tab === "home") drawRotor();
  }
  const at = (e) => { const b = e.target.closest("button"); return b ? $$("#u6idx button").indexOf(b) : -1; };
  $("#u6idx").addEventListener("mouseover", (e) => { const i = at(e); if (i >= 0 && i !== hov) hover(i); });
  $("#u6idx").addEventListener("focusin", (e) => hover(at(e)));
  $("#u6idx").addEventListener("click", (e) => { const i = at(e); if (i >= 0) H.go(cats[i]); });
  $("#u6mat").addEventListener("click", () => H.go(cats[hov]));
  $("#u6logo").addEventListener("click", () => goHome());
  function goHome(to) { const q = $("#q"), k = to || "start"; if (q.value) { q.value = ""; S.tab = k; H.save(); q.dispatchEvent(new Event("input")); } H.go(k); }

  // ---------------- Ana Sayfa vitrini: tanıtım yazısı + o kategorinin amblemi ----------------
  const hero = { L: [], i: 0, t: 0, m: 0, a: 0, v: .3, from: "", to: "text", k: 1 };
  function heroSet(i) {
    const t = T(); hero.L = (t.hero6 || []).filter((x) => !isPR || x.pr); if (!hero.L.length) return;
    hero.i = (i + hero.L.length) % hero.L.length; hero.t = 0; const x = hero.L[hero.i], c = $("#stCopy"); if (hero.to !== x.k) { hero.from = hero.to; hero.to = x.k; hero.k = still ? 1 : 0; }
    $("em", c).textContent = x.eye; $("h2", c).textContent = x.t; $("p", c).textContent = isPR && typeof x.pr === "string" ? x.pr : x.d; $("#stGo span").textContent = x.cta || t.u6.go; $("#stNews").textContent = t.heroNew;
    c.classList.remove("in"); void c.offsetWidth; c.classList.add("in");
    $("#stDots").innerHTML = hero.L.map((y, j) => `<button type="button" data-hi6="${j}" class="${j === hero.i ? "on" : ""}" aria-label="${esc(y.t)}"></button>`).join("");
  }
  function heroDraw() { const q = fit($("#stRot"), !still); if (!q.w) return; const n = VW < 620; q.g.translate(q.w * (n ? .83 : .79), q.h * (n ? .2 : .5)); R.rotor(q.g, Math.min(q.h * .6, q.w * .27), hero.m, hero.a, pal(), hero.from, hero.to, hero.k); }
  function heroStep(dt) {
    hero.t += dt; hero.m += dt; hero.k = Math.min(1, hero.k + dt / .7); hero.v += ((hero.k < 1 ? 2.4 : .18) - hero.v) * Math.min(1, dt * 5); hero.a += hero.v * dt;
    if (hero.t > 7.5 && !$("#stHero").matches(":hover")) heroSet(hero.i + 1); const n = performance.now(); if (n - (hero.at || 0) > every()) { hero.at = n; heroDraw(); }
  }
  function openCard(cat, id) { H.go(cat); const c = card(cat, id); if (c) { H.pick(c); c.scrollIntoView({ block: "center" }); if (VW < 620) $("#u6insp").classList.add("open"); } }
  $("#stGo").addEventListener("click", () => { const x = hero.L[hero.i]; if (!x) return; if (x.id) openCard(x.k, x.id); else H.go(x.k); });
  $("#stDots").addEventListener("click", (e) => { const b = e.target.closest("[data-hi6]"); if (b) { heroSet(+b.dataset.hi6); if (still) heroDraw(); } });
  // Ana Sayfa kartı kendi kategorisinde açılır; artı düğmesi ve yıldız yerinde çalışır
  $('.pane[data-pane="start"]').addEventListener("click", (e) => { const c = e.target.closest(".card"); if (!c || e.target.closest(".qa, .fav")) return; e.stopPropagation(); e.preventDefault(); openCard(c.dataset.cat, c.dataset.id); }, true);
  function start() {
    const t = T().u6; $("#stRec .st-h").textContent = t.rec; $("#stRec").hidden = !$("#stRec .card"); $("#stNew").textContent = t.neu; if (S.tab === "start") { heroSet(hero.i); heroDraw(); }
  }

  // ---------------- After Effects <-> Premiere ----------------
  const SWT = window.FluxSwitch;
  function hostUI() {
    const t = T().u6; $("#setLb").textContent = t.set; $("#setBtn").title = t.set;
    $$("#appChip .u6sw").forEach((b) => { const a = b.dataset.sw, on = SWT.app === a; b.classList.toggle("on", on); b.classList.toggle("real", SWT.real === a); b.setAttribute("aria-pressed", on); b.title = SWT.real === a ? t.swOn(SWT.name(a)) : t.sw(SWT.name(a)); });
    body.classList.toggle("guest", SWT.guest); if (!SWT.guest) return; const n = SWT.name(SWT.app); $("#ctaL").textContent = t.launch(n); $("#ctaBtn").disabled = false; H.status(t.guest(n), "warn");
  }
  $("#appChip").addEventListener("click", (e) => {
    const b = e.target.closest(".u6sw"); if (!b || b.dataset.sw === SWT.app) return; const a = b.dataset.sw, W = $("#u6wipe"); if (still) return SWT.to(a);
    W.style.display = "block"; const z = zoom(), q = b.getBoundingClientRect(), x = (q.left + q.width / 2) / z, y = (q.top + q.height / 2) / z, mx = Math.hypot(VW, VH) / .34, t0 = performance.now();
    const f = (n) => { const u = Math.max(0, (n - t0) / 380), c = fit(W); c.g.fillStyle = "#ACDB3C"; c.g.translate(x, y); R.blades(c.g, Math.max(1, mx * Math.pow(Math.min(1, u), 2.4)), u * 1.5, false); c.g.fill(); if (u >= 1) { c.g.setTransform(1, 0, 0, 1, 0, 0); c.g.fillRect(0, 0, W.width, W.height); SWT.to(a); return; } requestAnimationFrame(f); }; f(t0);
  });
  if (SWT.fast && !still) { const W = $("#u6wipe"); W.style.display = "block"; const t0 = performance.now(), f = (n) => { const u = (n - t0 - 60) / 380, c = fit(W); if (u >= 1) { W.style.display = "none"; return; } c.g.fillStyle = "#ACDB3C"; c.g.fillRect(0, 0, c.w, c.h); if (u > 0) { c.g.translate(c.w / 2, c.h / 2); c.g.globalCompositeOperation = "destination-out"; R.blades(c.g, Math.max(1, Math.hypot(c.w, c.h) / .34 * Math.pow(u, 2.4)), 1.5 + u, false); c.g.fill(); c.g.globalCompositeOperation = "source-over"; } requestAnimationFrame(f); }; f(t0); }
  $("#ctaBtn").addEventListener("click", (e) => { if (!SWT.guest) return; e.stopImmediatePropagation(); SWT.launch(SWT.app).then((x) => { if (x !== "1") H.status(T().u6.launchNo(SWT.name(SWT.app)), "warn"); }); }, true);

  // ---------------- Kategori şeridi: seçim bıçağı uzayarak kayar, ikonlar fareye göre büyür ----------------
  let inkY = null; const nav = $("#nav"), ink = document.createElement("i"), gl = document.createElement("i"); ink.className = "u6ink"; gl.className = "u6gl"; nav.insertBefore(ink, nav.firstChild); nav.insertBefore(gl, nav.firstChild); // yeşil şerit gri vurgunun üstünde
  const railTab = () => (S.tab === "subs" ? "tools" : S.tab);
  function moveInk(anim) {
    const b = $('.nv[data-tab="' + railTab() + '"]'); $$(".nv", nav).forEach((n) => n.classList.toggle("rail", n === b));
    if (!b || !b.offsetHeight) { ink.style.opacity = 0; inkY = null; return; }
    const y = b.offsetTop, h = b.offsetHeight, f = inkY; ink.style.opacity = 1; ink.style.height = gl.style.height = h + "px"; ink.style.transform = gl.style.transform = "translateY(" + y + "px)"; inkY = y;
    if (anim && !still && f !== null && f !== y && ink.animate) ink.animate([{ transform: "translateY(" + f + "px) scaleY(1)" }, { transform: "translateY(" + Math.min(f, y) + "px) scaleY(" + (Math.abs(y - f) + h) / h + ")", offset: .42 }, { transform: "translateY(" + y + "px) scaleY(1)" }], { duration: 420, easing: "cubic-bezier(.4,0,.1,1)" });
    if (y < nav.scrollTop || y + h > nav.scrollTop + nav.clientHeight) nav.scrollTop = y - nav.clientHeight / 2;
  }
  function act(b) { if (still || !b) return; b.classList.remove("go1"); void b.offsetWidth; b.classList.add("go1"); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove("go1"), 700); }
  let overB = null;
  nav.addEventListener("mousemove", (e) => {
    const y = (e.clientY / zoom()) - nav.getBoundingClientRect().top / zoom() + nav.scrollTop;
    $$(".nv", nav).forEach((b) => { const d = Math.abs(b.offsetTop + b.offsetHeight / 2 - y) / 62, m = still ? 0 : Math.max(0, 1 - d); $("svg", b).style.transform = "scale(" + (1 + m * m * .42).toFixed(3) + ")"; });
    const b = e.target.closest(".nv"); if (b && b !== overB) { overB = b; act(b); gl.style.transform = "translateY(" + b.offsetTop + "px)"; }
  });
  nav.addEventListener("mouseleave", () => { overB = null; $$(".nv svg", nav).forEach((u) => { u.style.transform = ""; }); });

  // ---------------- Arkadaki kontur amblem ----------------
  let halo = null;
  (function () {
    const L = window.FLUX_LOGO, el = $("#u6halo"); if (!L) return;
    el.innerHTML = `<div><svg viewBox="${L.mark.vb}"><path fill-rule="evenodd" d="${L.mark.d.join(" ")}"/></svg></div>`;
    const v = $("svg", el); if (v.animate && !still) halo = v.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: 80000, iterations: Infinity }); if (halo && PF.mode() !== "full") halo.pause(); // sürekli dönen süs yalnız "Akıcı" kipte
  })();
  function enter(dir) {
    if (still || !body.animate) return; const e = "cubic-bezier(.2,.85,.2,1)";
    const h = $("#u6halo div"); if (h) h.animate([{ transform: "rotate(" + -45 * dir + "deg)" }, { transform: "none" }], { duration: 760, easing: e });
    $("#paneTitle").animate([{ transform: "translateY(" + 105 * dir + "%)" }, { transform: "none" }], { duration: 360, easing: e });
    $$(".pane.on .card").filter((c) => c.offsetParent).slice(0, 15).forEach((c, i) => c.animate([{ transform: "translateY(" + 26 * dir + "px)", clipPath: "polygon(0 0,0 0,-30% 100%,0 100%)" }, { transform: "none", clipPath: "polygon(0 0,130% 0,100% 100%,0 100%)" }], { duration: 360, delay: i * 20, easing: e, fill: "backwards" }));
  }

  // ---------------- Bölüm sekmeleri (liste başlıklarından) ----------------
  let sec = "";
  function tabs() {
    const box = $("#u6tabs"), pane = $(".pane.on"), hs = pane && S.tab !== "lib" ? $$("[data-list] > h3.sec", pane).filter((h) => h.nextElementSibling && $(".card", h.nextElementSibling)) : [];
    const names = hs.map((h) => h.textContent); if (names.indexOf(sec) < 0) sec = "";
    box.hidden = names.length < 2;
    box.innerHTML = box.hidden ? "" : [""].concat(names).map((n) => `<button role="tab" data-s="${esc(n)}" class="${n === sec ? "on" : ""}" aria-selected="${n === sec}">${esc(n ? n.split(/ · | \(/)[0] : T().all)}</button>`).join("");
    $$("[data-list]").forEach((l) => l.classList.toggle("u6flat", !box.hidden && !sec && l.parentNode === pane));
    hs.forEach((h) => { const off = !!sec && h.textContent !== sec; h.classList.toggle("u6off", !box.hidden); h.nextElementSibling.classList.toggle("u6off", off); });
    count();
  }
  function count() {
    const pane = $(".pane.on"), n = pane ? $$(".card", pane).filter((c) => !c.hidden && !c.closest(".u6off")).length : 0, has = pane && $(".card", pane);
    $("#u6cnt").textContent = has ? (S.tab === "lib" ? T().u6.res(n) : T().u6.fx(n)) : "";
  }
  $("#u6tabs").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; const L = $$("#u6tabs button"), d = L.indexOf(b) < L.findIndex((x) => x.classList.contains("on")) ? -1 : 1;
    sec = b.dataset.s; tabs(); enter(d); $("#main").scrollTop = 0; auto(true); kick();
  });

  // ---------------- Seçenekler: her kategorinin araç çubukları seçili öğe bölmesine taşınır ----------------
  const SETS = $("#u6sets");
  $$(".pane[data-pane]").forEach((p) => {
    const k = p.dataset.pane, L = Array.from(p.children).filter((x) => x.matches(".toolbar, .pcbar, #bandBar, .hint")); if (!L.length || k === "fav" || k === "lib") return;
    const d = document.createElement("div"); d.className = "u6set"; d.dataset.set = k; L.forEach((x) => d.appendChild(x)); SETS.appendChild(d);
    if (k !== "text") $$(".ctl", d).forEach((c) => { if ($(".cpick, input.inp, textarea", c) || $('[data-opt="shW"], [data-opt="fxCol"], [data-opt="fxSize"], [data-opt="ctDur"]', c)) c.classList.add("dup"); }); // ayrıntılı alanlar açıkken aynı ayar iki kez görünmez
  });
  function sets() { const p = H.picked(), k = p ? p.cat : S.tab; $$(".u6set", SETS).forEach((d) => d.classList.toggle("on", d.dataset.set === k)); }

  // Ayrıntılı alanlar (js/prcust.js inline): öğenin bütün ayarları, eklemeden önce
  function det() {
    const p = H.picked(), C = window.FluxPrCust, box = $("#u6det"), hd = $("#u6dh"); if (!C || !C.inline) return; if (C.isOpen()) { hd.hidden = true; return; }
    const on = !!(p && NOINSP.indexOf(S.tab) < 0 && (!isPR || H.pcxOn(p.cat, p.id))) && C.inline(p.cat, p.id, box); if (!on) { box.hidden = true; if (!p) C.inline("", "", box); }
    hd.hidden = !on; $("b", hd).textContent = T().u6.det; $("#u6rst").textContent = T().u6.rst; $("#u6opts").classList.toggle("hasdet", on); $("#u6hint").innerHTML = on ? $$(".u6set.on .hint").filter((x) => !x.hidden && x.textContent).map((x) => `<p class="hint">${x.innerHTML}</p>`).join("") : ""; // ipucu alanların altında
  }

  // ---------------- Büyük önizleme ----------------
  const big = { on: false, kind: "", cat: "", id: "", def: null, P: null, t: 0, L: 3, play: true };
  let domRun = false, domT0 = 0, domIv = 0, au = null;
  const cv = $("#u6big"), dom = $("#u6dom");
  const PC = () => window.PRCLIP, card = (c, i) => $(`.pane.on .card[data-cat="${c}"][data-id="${i}"]`) || $(`.card[data-cat="${c}"][data-id="${i}"]`);
  const OVER = ["overlay", "look", "bg"];
  function stopAudio() { if (au) { try { au.pause(); } catch (e) { } } au = null; }
  function setBig(keepT) {
    const p = H.picked(); domPlay(false); stopAudio(); dom.innerHTML = ""; big.on = !!p; big.kind = ""; big.def = null; if (!p) { fit(cv); return; }
    big.cat = p.cat; big.id = p.id; if (!keepT) { big.t = big.cost = big.hv = 0; big.play = !still; }
    if (p.cat !== "trans" && PC() && PC().defOf) {
      try { big.P = H.payload(p.cat, p.id); if (!isPR && window.FluxAeCx) big.P = window.FluxAeCx.view(big.P); big.def = PC().supports(p.cat, p.id, big.P) ? PC().defOf(p.cat, p.id, big.P) : null; } catch (e) { big.def = null; }
      if (big.def) { big.kind = "clip"; big.L = Math.max(.4, Number(big.def.dur) || 3); if (p.cat === "band") big.L = Math.min(big.L, 12); zoomBox(); }
    }
    if (!big.kind) {
      const c = card(p.cat, p.id), pv = c && $(".pv", c); if (!pv) return;
      const n = c.cloneNode(false), w = document.createElement("div"); n.removeAttribute("data-id"); n.removeAttribute("draggable"); n.removeAttribute("title"); n.removeAttribute("tabindex"); n.className = "card u6clone"; w.className = "pvw"; const q = pv.cloneNode(true); q.classList.remove("play"); w.appendChild(q); n.appendChild(w); dom.appendChild(n);
      const an = $(".an[data-src]", q); if (an) an.setAttribute("src", an.dataset.src);
      const W = 280, s = Math.max(.2, $("#u6scr").clientWidth / W); n.style.width = W + "px"; n.style.transform = "scale(" + s + ")";
      big.kind = p.cat === "sfx" ? "sfx" : "dom"; const lp = parseFloat(n.style.getPropertyValue("--loop")) || 0; big.L = lp > 0 && lp < 99999 ? lp / 1000 : 0;
      if (big.kind === "sfx") { big.play = false; const f = H.find("sfx", p.id); big.L = f ? f.dur : 1; }
    }
    cv.style.visibility = big.kind === "clip" ? "" : "hidden"; dom.style.display = big.kind === "clip" ? "none" : "";
    $("#u6play").classList.toggle("norule", !big.L || p.cat === "el"); icon(); drawBig(); if (big.kind === "dom" && big.play) domPlay(true); kick();
  }
  // Kart önizlemesi (CSS animasyonu): oynatma sınıfı yeniden takılır; tarayıcı destekliyorsa çubukla gezilir
  function domPlay(on) {
    clearInterval(domIv); domRun = on; const pv = $(".pv", dom); if (!pv) return; pv.classList.remove("play"); if (!on) return;
    const go = () => { pv.classList.remove("play"); void pv.offsetWidth; pv.classList.add("play"); domT0 = performance.now(); }; go(); if (big.L) domIv = setInterval(go, big.L * 1000);
  }
  function domSeek(t) {
    const pv = $(".pv", dom); if (!pv || !pv.getAnimations) return; clearInterval(domIv); domRun = false; pv.classList.add("play");
    try { pv.getAnimations({ subtree: true }).forEach((a) => { a.pause(); a.currentTime = t * 1000; }); } catch (e) { }
  }
  function stepBig(dt) {
    if (big.kind === "dom") { big.t = big.L ? ((performance.now() - domT0) / 1000) % big.L : 0; ruler(); return; }
    if (big.kind === "sfx") { if (au) { big.t = au.currentTime; if (au.ended) { big.play = false; big.t = 0; stopAudio(); icon(); } } ruler(); return; }
    // Kare hızı makineye uyar: çizim ağırsa (geniş bulanıklık, doku) seyrelir, panel akıcı kalır
    big.t = (big.t + dt) % big.L; const now = performance.now(); big.slow = (big.slow || 17) * .85 + Math.min(200, now - (big.at || now)) * .15; big.at = now;
    if (now - (big.dr || 0) < Math.max(OVER.indexOf(big.cat) >= 0 ? 40 : every(), (big.cost || 0) * 2.2, big.slow > 24 ? big.slow * 2.5 : 0)) return; big.dr = now; drawBig();
  }
  // Küçük öğeler (ok, pin, sayaç) bölmede okunaklı görünsün: çizilen alan bulunur, önizleme ona yaklaşır
  const off = document.createElement("canvas"); off.width = 256; off.height = 144;
  function zoomBox() {
    big.z = 1; big.cx = big.cy = .5; if (big.cat === "band") { big.z = 2.6; big.cy = 1; } if (["text", "shape", "counter", "loc", "fx"].indexOf(big.cat) < 0) return;
    let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    try {
      [.4, .55, .7].forEach((u) => {
        PC().frame(off, big.def, big.P, u * big.L, { dur: big.L, fps: 30 }); const D = off.getContext("2d").getImageData(0, 0, 256, 144).data;
        for (let y = 0; y < 144; y += 2) for (let x = 0; x < 256; x += 2) if (D[(y * 256 + x) * 4 + 3] > 24) { x0 = Math.min(x0, x / 256); x1 = Math.max(x1, (x + 2) / 256); y0 = Math.min(y0, y / 144); y1 = Math.max(y1, (y + 2) / 144); }
      });
    } catch (e) { return; }
    if (x1 <= x0 || y1 <= y0) return; const z = Math.min(3, .74 / Math.max(x1 - x0, y1 - y0)); if (z > 1.08) { big.z = z; big.cx = (x0 + x1) / 2; big.cy = (y0 + y1) / 2; }
  }
  function drawBig() {
    if (big.kind === "clip" && big.def) {
      const z = big.z || 1, w = cv.clientWidth, h = cv.clientHeight, full = dprOf() * z, d = big.play && !still ? Math.min(full, Math.sqrt(AREA[Math.max(FL.q, big.hv || 0)] / Math.max(1, w * h))) : full, t0 = performance.now(), W = Math.max(2, Math.round(w * d)), Hh = Math.max(2, Math.round(h * d)); cv.style.transform = z > 1 ? "translate(" + Math.round(w / 2 - big.cx * w * z) + "px," + Math.round(big.cy === 1 ? h * (1 - z) : h / 2 - big.cy * h * z) + "px) scale(" + z + ")" : ""; if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; }
      try {
        const F3 = window.PRFX3; if (OVER.indexOf(big.cat) >= 0 && F3 && F3.previewOver) F3.previewOver(cv, big.cat, big.id, big.P, big.t);
        else PC().frame(cv, big.def, big.P, big.t, { dur: big.L, fps: 30 });
      } catch (e) { }
      big.cost = (big.cost || 0) * .8 + (performance.now() - t0) * .2; if (!big.hv && big.cost > 9) big.hv = 1; // geniş bulanıklıklı öğe: bu seçimde daha az nokta
    }
    ruler();
  }
  function ruler() {
    if (!big.on || !big.L) { $("#u6tc").textContent = ""; return; }
    const r = fit($("#u6rulec")), g = r.g, dk = S.theme === "dark", u = Math.min(1, big.t / big.L); if (!r.w) return;
    for (let i = 0; i <= 40; i++) { g.fillStyle = i / 40 <= u ? (dk ? "#ACDB3C" : "#0A0C0C") : (dk ? "#4A544B" : "#A9B19B"); const h = i % 10 ? 6 : 12; g.fillRect(4 + i / 40 * (r.w - 10), r.h / 2 - h / 2, 1.5, h); }
    g.fillStyle = dk ? "#F2F5EC" : "#0A0C0C"; const x = 4 + u * (r.w - 10); g.beginPath(); g.moveTo(x - 5, 5); g.lineTo(x + 5, 5); g.lineTo(x + 5, 9); g.lineTo(x, 14); g.lineTo(x - 5, 9); g.fill(); g.fillRect(x - .75, 9, 1.5, r.h - 14);
    const s = big.t.toFixed(1); $("#u6tc").textContent = S.lang === "tr" ? s.replace(".", ",") + " sn" : s + " s";
  }
  function icon() { $("#u6pp").innerHTML = big.play ? '<svg viewBox="0 0 20 20"><path d="M5 4h3.5v12H5zM11.5 4H15v12h-3.5z"/></svg>' : '<svg viewBox="0 0 20 20"><path d="M5.5 3.5 16 10 5.5 16.5z"/></svg>'; $("#u6pp").setAttribute("aria-label", big.play ? T().u6.pause : T().u6.play); }
  function toggle() {
    if (!big.on) return; big.play = !big.play;
    if (big.kind === "dom") domPlay(big.play);
    if (big.kind === "sfx") { if (big.play) { const f = H.find("sfx", big.id); stopAudio(); if (f) { au = new Audio("sfx/" + f.file); au.volume = .85; const q = au.play(); if (q && q.catch) q.catch(() => { }); } } else { stopAudio(); big.t = 0; } const pv = $(".pv", dom); if (pv) pv.classList.toggle("play", big.play); }
    if (big.kind === "clip") drawBig(); // durdurulan kare tam keskin
    icon(); ruler(); kick();
  }
  $("#u6pp").addEventListener("click", toggle);
  let drag = false;
  function scrub(e) {
    const r = window.FluxPick.rectOf($("#u6rule")); if (!big.on || !big.L || big.kind === "sfx") return;
    big.t = Math.max(0, Math.min(.999, (e.clientX - r.left - 4) / (r.width - 10))) * big.L; if (big.kind === "dom") { domSeek(big.t); ruler(); } else drawBig();
  }
  $("#u6rule").addEventListener("mousedown", (e) => { if (big.kind === "sfx") return; drag = true; big.play = false; icon(); scrub(e); });
  window.addEventListener("mousemove", (e) => { if (drag) scrub(e); }); window.addEventListener("mouseup", () => { drag = false; });

  // ---------------- Seçim ----------------
  // Sayfaya girince ilk öğe seçili gelir: sağda hemen önizleme ve seçenekler görünür (dar panelde bölme kapalı kalır)
  function auto(force) {
    if (NOINSP.indexOf(S.tab) >= 0) return; const p = H.picked(), pane = $(".pane.on"); if (!pane) return;
    const vis = $$(".card", pane).filter((c) => !c.hidden && !c.closest("[hidden]") && !c.closest(".u6off"));
    if (!vis.length) { body.classList.add("u6none"); return; } body.classList.remove("u6none");
    if (!force && p && vis.some((c) => c.dataset.cat === p.cat && c.dataset.id === p.id)) return;
    if (force && p && vis.some((c) => c.dataset.cat === p.cat && c.dataset.id === p.id)) return;
    quiet = true; H.pick(vis[0]); quiet = false;
  }
  let quiet = false;
  function picked(user) {
    const p = H.picked(), it = p && H.find(p.cat, p.id); $("#u6nm").textContent = it ? (S.lang === "tr" ? it.tr : it.en) : "";
    const ed = $("#u6edit"); ed.hidden = !(p && isPR && window.FluxPrCust && window.FluxPrCust.can(p.cat, p.id)); $("span", ed).textContent = T().u6.edit; $("#custBtn").title = T().u6.cust;
    sets(); vars(p); det(); $("#u6opts").scrollTop = 0; setBig(); if (user && !quiet) $("#u6insp").classList.add("open");
  }
  // Öğeye özel seçenek (kart üstündeki küçük düğmeler) bölmede de görünür
  function vars(p) {
    const c = p && card(p.cat, p.id), v = c && $(".vars", c); $("#u6vars").innerHTML = v ? `<div class="ctl"><label>${esc(T().u6.kind)}</label><div class="seg">${$$("button", v).map((b) => `<button data-uv="${b.dataset.var}" class="${b.classList.contains("on") ? "on" : ""}">${esc(b.textContent)}</button>`).join("")}</div></div>` : "";
  }
  $("#u6vars").addEventListener("click", (e) => { const b = e.target.closest("[data-uv]"), p = H.picked(), c = p && card(p.cat, p.id); if (!b || !c) return; const o = $(`.vars [data-var="${b.dataset.uv}"]`, c); if (o) o.click(); $$("#u6vars button").forEach((x) => x.classList.toggle("on", x === b)); setBig(); });
  // Premiere: eklemeden önce düzenle (js/prcust.js çekmecesi)
  $("#u6edit").addEventListener("click", () => { const p = H.picked(), c = p && card(p.cat, p.id); if (c) window.FluxPrCust.open(p.cat, p.id, c); });
  $("#u6close").addEventListener("click", () => $("#u6insp").classList.remove("open"));
  // Seçenek değişince büyük önizleme yeni değerle baştan oynar
  let rt = 0; const again = () => { clearTimeout(rt); rt = setTimeout(() => { if (big.on && NOINSP.indexOf(S.tab) < 0) setBig(); }, 160); };
  SETS.addEventListener("input", again);
  let dt0 = 0; const again2 = () => { clearTimeout(dt0); dt0 = setTimeout(() => { if (NOINSP.indexOf(S.tab) < 0 && !$("#u6det").contains(document.activeElement)) det(); }, 200); again(); }; // genel ayar değişti: alanların varsayılanları da tazelenir

  // ---------------- Sayfa geçişi ----------------
  let was = null, irisA = null;
  function iris(rev, done) {
    const st = $("#u6 .work"), sd = $("#u6 .side"), ins = $("#u6insp"), hm = $("#u6home"); if (irisA) { irisA(); irisA = null; }
    if (still || !hm.animate) return done(); const p = hub(), hx = hm.offsetLeft, hy = hm.offsetTop, L = []; let fin = false;
    const all = [sd, st, ins].filter((x) => x.offsetWidth && getComputedStyle(x).visibility !== "hidden");
    all.forEach((el) => L.push(el.animate(R.iris(hx + p[0] - el.offsetLeft, hy + p[1] - el.offsetTop, hm.clientWidth, hm.clientHeight, rot.a, rev), { duration: 520, easing: "cubic-bezier(.3,0,.3,1)", fill: "both" })));
    irisA = () => { if (fin) return; fin = true; irisA = null; done(); L.forEach((a) => a.cancel()); }; const f = irisA; L[0] ? (L[0].onfinish = f) : f(); setTimeout(f, 700);
  }
  function page() {
    const tab = S.tab, c = body.classList, from = was; was = tab;
    if (from === tab) { c.toggle("noinsp", NOINSP.indexOf(tab) >= 0); return; }
    sec = ""; $("#u6insp").classList.remove("open"); if (window.FluxPrCust && window.FluxPrCust.isOpen()) window.FluxPrCust.close();
    if (tab !== "start") morph(MATKEY(tab === "home" ? cats[hov] : tab));
    if (tab !== "home") c.toggle("atstart", tab === "start");
    if (tab === "home") {
      const i = cats.indexOf(from === "subs" ? "tools" : from); if (i >= 0) hover(i); domPlay(false); stopAudio();
      c.add("u6both"); c.remove("u6nohome"); drawRotor(); iris(from !== null, () => { if (S.tab === "home") { c.remove("u6both", "atstart"); c.add("athome"); } });
      if (from === null) { c.remove("u6both", "atstart"); c.add("athome"); }
    } else {
      c.remove("athome"); c.toggle("noinsp", NOINSP.indexOf(tab) >= 0);
      if (from === "home") { c.add("u6both"); iris(false, () => { if (S.tab !== "home") { c.remove("u6both"); c.add("u6nohome"); } }); }
      else { c.remove("u6both"); c.add("u6nohome"); if (from !== null) { enter(tab === "start" || cats.indexOf(tab) < cats.indexOf(from) ? -1 : 1); act($('.nv[data-tab="' + railTab() + '"]')); } }
      $("#u6emb").style.display = MATKEY(tab) ? "" : "none";
    }
    c.toggle("isfav", tab === "fav");
  }

  // ---------------- Son eklenenler şeridi ----------------
  function added(cat, id) {
    const it = H.find(cat, id), k = $("#u6trk"); if (!it) return; const n = document.createElement("button"); n.textContent = S.lang === "tr" ? it.tr : it.en; n.className = "new"; n.title = T().u6.again;
    n.addEventListener("click", () => { H.go(cat); const c = card(cat, id); if (c) { H.pick(c); c.scrollIntoView({ block: "center" }); } });
    if (S.tab === "start") $("#stRec").hidden = !$("#stRec .card");
    k.appendChild(n); while (k.children.length > 6) k.removeChild(k.firstChild); setTimeout(() => n.classList.remove("new"), 1400);
    if (still || !n.animate) return; const A = $("#ctaBtn").getBoundingClientRect(), B = n.getBoundingClientRect(); if (!B.width || !A.width) return;
    n.animate([{ transform: `translate(${A.left - B.left}px,${A.top - B.top}px) scale(${A.width / B.width},${A.height / B.height})`, transformOrigin: "0 0" }, { transform: "none", transformOrigin: "0 0" }], { duration: 480, easing: "cubic-bezier(.5,0,.15,1)" });
  }

  // ---------------- Tema: amblem biçimli geçiş ----------------
  let pass = false;
  $("#u6").addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("#themeBtn"); if (!b || pass || still) return; const W = $("#u6wipe"); e.stopPropagation(); if (W.style.display === "block") return;
    W.style.display = "block"; const z = zoom(), r = b.getBoundingClientRect(), x = (r.left + r.width / 2) / z, y = (r.top + r.height / 2) / z, mx = Math.hypot(VW, VH) / .34, t0 = performance.now(), col = S.theme === "dark" ? "#F2F5EC" : "#0A0C0C"; let sw = false;
    const flip = () => { sw = true; pass = true; b.click(); pass = false; };
    const f = (n) => {
      const u = (n - t0) / 380, c = fit(W), g = c.g; if (u >= 2) { if (!sw) flip(); W.style.display = "none"; return; } g.fillStyle = col;
      if (u < 1) { g.translate(x, y); R.blades(g, Math.max(1, mx * Math.pow(Math.max(0, u), 2.4)), u * 1.5, false); g.fill(); }
      else { if (!sw) flip(); g.fillRect(0, 0, c.w, c.h); g.translate(x, y); g.globalCompositeOperation = "destination-out"; R.blades(g, Math.max(1, mx * Math.pow(u - 1, 2.4)), 1.5 + u, false); g.fill(); g.globalCompositeOperation = "source-over"; }
      requestAnimationFrame(f);
    }; f(t0);
  }, true);

  // ---------------- İpucu (ikon şeridi dar iken) ----------------
  const tip = $("#u6tip");
  nav.addEventListener("mouseover", (e) => {
    const b = e.target.closest(".nv"); if (!b || $("span", b).offsetWidth) { tip.classList.remove("on"); return; }
    const r = b.getBoundingClientRect(), z = zoom(); tip.textContent = T().tabs[b.dataset.tab]; tip.style.left = r.right / z + 6 + "px"; tip.style.top = r.top / z + 3 + "px"; tip.classList.add("on");
  });
  nav.addEventListener("mouseleave", () => tip.classList.remove("on"));

  // ---------------- Klavye: Esc geri, Boşluk oynat ----------------
  let hadPop = false;
  const pops = () => $$(".modal, .drawer, .cpop, .bellpop, [role=dialog]").some((x) => !x.hidden && x.offsetWidth > 0);
  document.addEventListener("keydown", (e) => { hadPop = pops() || !!(PC() && PC().busy && PC().busy()); if (e.key === "Tab") body.classList.add("kb"); }, true);
  document.addEventListener("mousedown", () => body.classList.remove("kb"));
  document.addEventListener("keydown", (e) => {
    const inp = /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || ""); if (inp || hadPop || e.defaultPrevented) return;
    if (e.key === "Escape") { const I = $("#u6insp"); if (I.classList.contains("open") && VW < 620) I.classList.remove("open"); else if (S.tab !== "start") goHome(S.tab === "home" ? "start" : NOINSP.indexOf(S.tab) < 0 || S.tab === "maps" ? "home" : "start"); }
    else if (e.key === " " && NOINSP.indexOf(S.tab) < 0 && !(e.target.closest && e.target.closest("button, .card, .nv"))) { e.preventDefault(); toggle(); }
  });

  // ---------------- main.js olayları ----------------
  let rq = 0;
  const redraw = () => { cancelAnimationFrame(rq); rq = requestAnimationFrame(() => { measure(); moveInk(false); if (S.tab === "home") drawRotor(); else if (S.tab === "start") { heroSet(hero.i); heroDraw(); } else { drawEmb(); setBig(true); } kick(); }); };
  function on(k, a, b) {
    if (k === "render") { index(); page(); tabs(); moveInk(true); auto(); picked(false); start(); hostUI(); if (S.tab !== "home" && S.tab !== "start") drawEmb(); kick(); }
    else if (k === "lists") { if (was === S.tab) { tabs(); if (S.tab === "home") index(); else if (S.tab === "start") start(); else { auto(); again2(); } } }
    else if (k === "filter") { if (was === S.tab) { count(); auto(true); } }
    else if (k === "pick") { picked(a); if (SWT.guest) hostUI(); kick(); }
    else if (k === "vars") again2();
    else if (k === "cx") again(); else if (k === "det") det();
    else if (k === "theme" || k === "size") redraw();
    else if (k === "added") added(a, b);
  }
  let rz = 0; window.addEventListener("resize", () => { tip.classList.remove("on"); clearTimeout(rz); rz = setTimeout(redraw, 60); });
  window.FluxUI = { on, goHome, _big: big, _flow: FL, _step: flow };
  measure(); on("render"); void css; void autoAt;
  if (document.fonts && document.fonts.load) Promise.all(['900 20px "Menda"', '800 20px "Menda"'].map((f) => document.fonts.load(f, "ğış"))).then(redraw, () => { });
})();
