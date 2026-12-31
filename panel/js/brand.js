/* FLUX v6.7 — Reklam Kiti (After Effects + Premiere Pro). Tasarımcının PNG'si bir kez yüklenir: üstteki logo ve alttaki iletişim alanı ayrılır, şablon saklanır.
 * Tek tıkla açık sekansın / kompozisyonun tam boyunda tek bir saydam PNG çizilir (compose) ve videonun üstüne konur (jsx/brand.jsx "brkit").
 * Dikey, kare, yatay: öğeler yeniden dizilir, güvenli alandan taşmaz. Parçalar ve çıktılar: <userData>/FLUX/Reklam Kiti. Kitler localStorage "flux.adkit". */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s), esc = (x) => String(x === undefined || x === null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const T = () => window.I18N[document.documentElement.lang === "en" ? "en" : "tr"], B = () => T().brand, H = () => window.FluxHost || {};
  const KEY = "flux.adkit", MAX = 40, uid = () => Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
  const NEW = (n) => ({ id: "k" + uid(), n: n || "", logo: null, foot: null, ls: 100, fs: 100, lp: "c", room: "social", anim: "fade", len: "all" });
  const D = { cur: 0, kits: [] };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); return true; } catch (e) { say(B().full, "err"); return false; } };
  // v6.5 Marka Kiti: logolar taşınır, kitin değiştirdiği renkler geri verilir
  function migrate() {
    let o = null; try { o = JSON.parse(localStorage.getItem("flux.brand") || "null"); } catch (e) { } if (!o || !Array.isArray(o.kits)) return null;
    o.kits.forEach((k) => { if (k && k.logo && k.logo.p) { const x = NEW(k.n); x.logo = { f: k.logo.p, w: k.logo.w, h: k.logo.h, t: k.logo.t }; D.kits.push(x); } });
    try { localStorage.setItem("flux.brand.v65", localStorage.getItem("flux.brand")); localStorage.removeItem("flux.brand"); } catch (e) { } return o.on && o.back ? o.back : null;
  }
  function giveBack(b, n) {
    const s = H().state ? H().state() : null, u = window.FluxSubs && window.FluxSubs.O; if (!s) { if (n < 40) setTimeout(() => giveBack(b, n + 1), 150); return; }
    Object.keys(b.c || {}).forEach((k) => { if (b.c[k] !== undefined && b.c[k] !== null) s[k] = b.c[k]; }); if (u && b.sf) u.font = b.sf; if (H().recolor) H().recolor(); if (u && window.FluxSubs.render && $("#subsBox")) window.FluxSubs.render();
  }
  try { const o = JSON.parse(localStorage.getItem(KEY) || "null"); if (o && Array.isArray(o.kits)) Object.assign(D, o); } catch (e) { }
  { const back = migrate(); D.kits = D.kits.filter((k) => k && typeof k === "object").map((k) => Object.assign(NEW(), k)); if (!D.kits.length) D.kits.push(NEW()); D.cur = Math.min(Math.max(0, D.cur | 0), D.kits.length - 1); if (back) { save(); setTimeout(() => giveBack(back, 0), 0); } }
  const K = () => D.kits[D.cur];

  // ---------------- PNG çözümleme ----------------
  /** Satır / sütun doluluğundan parçalar. a: alfa dizisi (w*h). Dönüş [{x, y, w, h, full}] yukarıdan aşağı: tek parça ya da [üst, alt] */
  function blocks(a, w, h) {
    const row = new Uint32Array(h); for (let y = 0; y < h; y++) { let n = 0; for (let x = 0; x < w; x++) if (a[y * w + x] > 12) n++; row[y] = n; }
    let y0 = 0, y1 = h - 1; while (y0 < h && !row[y0]) y0++; while (y1 > y0 && !row[y1]) y1--; if (y0 >= h) return [];
    let g0 = -1, g1 = -1, s = -1; for (let y = y0; y <= y1 + 1; y++) { if (y <= y1 && !row[y]) { if (s < 0) s = y; } else if (s >= 0) { if (y - s > g1 - g0) { g0 = s; g1 = y; } s = -1; } }
    const cut = g0 >= 0 && g1 - g0 >= h * 0.12 && (y1 - y0) > h * 0.4 ? [[y0, g0 - 1], [g1, y1]] : [[y0, y1]];
    return cut.map(([t, b]) => { let x0 = w, x1 = -1, L = 0, R = 0; for (let y = t; y <= b; y++) { for (let x = 0; x < w; x++) if (a[y * w + x] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; } if (a[y * w] > 60) L++; if (a[y * w + w - 1] > 60) R++; } const n = b - t + 1; return { x: x0, y: t, w: x1 - x0 + 1, h: n, full: L > n * 0.5 && R > n * 0.5 }; });
  }
  const image = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("img")); i.src = url; });
  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // Büyük küçültmede yarıya indirerek: ince yazı ve telefon numarası keskin kalır
  function scaled(im, w, h) { let s = im, sw = im.width, sh = im.height; while (sw > w * 2 && sh > h * 2) { const c = canvas(sw / 2, sh / 2), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(s, 0, 0, c.width, c.height); s = c; sw = c.width; sh = c.height; } const c = canvas(w, h), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(s, 0, 0, c.width, c.height); return c; }
  function cut(im) { // [{canvas, full}]
    const k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = canvas(im.width * k, im.height * k), g = c.getContext("2d"); g.drawImage(im, 0, 0, c.width, c.height);
    const p = g.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height); let op = 0; for (let i = 0; i < a.length; i++) { a[i] = p[i * 4 + 3]; if (a[i] > 250) op++; }
    const solid = op / a.length > 0.985, L = blocks(a, c.width, c.height).map((b) => { const m = k < 1 ? 1 : 0, x = Math.max(0, Math.floor((b.x - m) / k)), y = Math.max(0, Math.floor((b.y - m) / k)), x2 = Math.min(im.width, Math.ceil((b.x + b.w + m) / k)), y2 = Math.min(im.height, Math.ceil((b.y + b.h + m) / k)), o = canvas(x2 - x, y2 - y); o.getContext("2d").drawImage(im, -x, -y); return { c: o, full: b.full, mid: (y + y2) / 2 / im.height }; });
    return { solid, L };
  }

  // ---------------- Yerleşim: her boyutta güvenli alan ----------------
  /** Dönüş {logo: {x, y, w, h}, foot: {x, y, w, h, full}} px. k: kit, sizes: parçaların w/h değerleri */
  function layout(W, Hh, k) {
    const v = Hh > W * 1.2, hz = W > Hh * 1.2, sh = Math.min(W, Hh), soc = v && Hh > W * 1.6 && k.room === "social", mx = (v ? 0.06 : 0.05) * W, top = (soc ? 0.115 : v ? 0.05 : 0.055) * Hh, bot = (soc ? 0.17 : v ? 0.05 : 0.055) * Hh, R = {};
    if (k.logo) { const l = k.logo, s = Math.min(0.44 * sh / l.w, 0.15 * sh / l.h) * k.ls / 100, m = Math.min(1, (W - 2 * mx) / (l.w * s), 0.3 * Hh / (l.h * s)), w = l.w * s * m, h = l.h * s * m; R.logo = { w, h, x: k.lp === "l" ? mx : k.lp === "r" ? W - mx - w : (W - w) / 2, y: top }; }
    if (k.foot) { const f = k.foot, s = Math.min((hz ? 1.12 : f.full && k.fs >= 100 && !soc ? 1 : 0.88) * sh / f.w, 0.26 * sh / f.h) * k.fs / 100, m = Math.min(1, (f.full ? W : W - 2 * mx) / (f.w * s), 0.32 * Hh / (f.h * s)), w = f.w * s * m, h = f.h * s * m; R.foot = { w, h, x: (W - w) / 2, y: Hh - bot - h, full: !!f.full }; }
    return R;
  }
  function draw(c, im, k) {
    const W = c.width, Hh = c.height, g = c.getContext("2d"), R = layout(W, Hh, k), f = R.foot, l = R.logo; g.clearRect(0, 0, W, Hh); g.imageSmoothingQuality = "high";
    if (f && im.foot) {
      const x = Math.round(f.x), y = Math.round(f.y), w = Math.round(f.w), h = Math.round(f.h), s = scaled(im.foot, w, h);
      if (f.full) { // kenardan kenara zemin: yanlara ve alta kendi kenar rengiyle uzar, içerik güvenli alanda kalır
        if (x > 0) { g.drawImage(s, 1, 0, 1, h, 0, y, x + 1, h); g.drawImage(s, w - 2, 0, 1, h, x + w - 1, y, W - x - w + 1, h); } g.drawImage(s, x, y);
        const e = canvas(W, 1); e.getContext("2d").drawImage(c, 0, y + h - 2, W, 1, 0, 0, W, 1); g.clearRect(0, y + h - 1, W, Hh); g.drawImage(e, 0, 0, W, 1, 0, y + h - 1, W, Hh - y - h + 1);
      } else g.drawImage(s, x, y);
    }
    if (l && im.logo) g.drawImage(scaled(im.logo, l.w, l.h), Math.round(l.x), Math.round(l.y)); return R;
  }

  // ---------------- Dosyalar ----------------
  const toFs = (u) => { let p = decodeURIComponent(String(u || "")).replace(/^file:\/{2,3}/, ""); if (!/^[A-Za-z]:/.test(p) && p[0] !== "/") p = "/" + p; return p.replace(/\\/g, "/"); };
  const fs = () => window.cep.fs, b64 = (c) => c.toDataURL("image/png").split(",")[1];
  function dir() { let d = toFs(window.__adobe_cep__.getSystemPath("userData")).replace(/\/$/, ""); ["FLUX", "Reklam Kiti"].forEach((n) => { d += "/" + n; try { fs().makedir(d); } catch (e) { } }); return d; }
  function write(name, c) { const p = dir() + "/" + name, r = fs().writeFile(p, b64(c), "Base64"); if (r && r.err) { const e = new Error("write"); e.code = "BR_WRITE"; throw e; } return p; }
  const IM = {};
  async function load(o) { if (!o) return null; if (IM[o.f]) return IM[o.f]; const b = fs().readFile(o.f, "Base64"); if (b.err) { const e = new Error("read"); e.code = "BR_FILE"; throw e; } return (IM[o.f] = await image("data:image/" + (/jpe?g$/i.test(o.f) ? "jpeg" : "png") + ";base64," + b.data)); }
  const loadKit = async (k) => ({ logo: await load(k.logo), foot: await load(k.foot) });
  async function keep(kind, x) {
    const k = K(), f = write(`${k.id}_${kind}_${uid()}.png`, x.c), s = Math.min(1, 320 / Math.max(x.c.width, x.c.height)), t = scaled(x.c, x.c.width * s, x.c.height * s); k[kind] = { f, w: x.c.width, h: x.c.height, full: kind === "foot" && !!x.full, t: t.toDataURL("image/png") };
    if (kind === "logo" && window.FluxMapsPlus && window.FluxMapsPlus.setLogoUrl) window.FluxMapsPlus.setLogoUrl(x.c.toDataURL("image/png")).catch(() => 0); // Haritalar pin logosu
  }
  function choose() { try { const c = fs(), a = [false, false, B().up, "", ["png", "jpg", "jpeg"]], r = c.showOpenDialogEx ? c.showOpenDialogEx(...a) : c.showOpenDialog(...a), f = r && r.data && r.data[0]; return f ? toFs(f) : ""; } catch (e) { say(B().noPick, "err"); return ""; } }
  // slot: "" kendiliğinden ayır | "logo" | "foot"
  async function add(p, slot) {
    const t = B(); try {
      const b = fs().readFile(p, "Base64"); if (b.err) throw new Error("read"); const im = await image("data:image/" + (/png$/i.test(p) ? "png" : "jpeg") + ";base64," + b.data), q = cut(im), L = q.L; if (!L.length) { say(t.empty, "err"); return; }
      if (q.solid && im.width / im.height < 2.2 && slot !== "logo") { say(t.solid, "err"); return; } let m = "";
      if (slot) { const c = L.length > 1 ? { c: im, full: false } : L[0]; await keep(slot, c); m = slot === "logo" ? t.gotLogo : t.gotFoot; }
      else if (L.length > 1) { await keep("logo", L[0]); await keep("foot", L[1]); m = t.gotBoth; }
      else { const x = L[0], foot = x.c.width / x.c.height > 2.6 || (im.height > im.width && x.mid > 0.6); await keep(foot ? "foot" : "logo", x); m = foot ? t.gotFoot : t.gotLogo; }
      if (!K().n) K().n = decodeURIComponent(p.split("/").pop().replace(/\.\w+$/, "")).replace(/[_-]+/g, " ").slice(0, 40); save(); render(); say(m, "ok");
    } catch (e) { say(t.err[e.code] || t.badLogo, "err"); }
  }
  async function place() {
    const k = K(), t = B(); if ((!k.logo && !k.foot) || st.busy) return; st.busy = true; render(); say(t.working);
    try {
      if (H().ensureHost) await H().ensureHost(); const r0 = String(await H().evalScript("Moraj.info()") || ""); if (!/^OK\|/.test(r0)) { const c = r0.split("|")[1]; throw new Error((T().errors && typeof T().errors[c] === "string" && T().errors[c]) || T().noHost); }
      const I = JSON.parse(r0.slice(3)), c = canvas(+I.w || 1920, +I.h || 1080); draw(c, await loadKit(k), k); const file = write(`${k.id}_${c.width}x${c.height}_${uid()}.png`, c);
      const r = String(await H().evalScript(`Moraj.mgt('brkit', ${JSON.stringify({ file, w: c.width, h: c.height, name: k.n, anim: k.anim, len: k.len })})`) || ""), q = r.split("|");
      if (q[0] === "OK") say((q[1] === "2" ? t.upd : t.added) + " (" + c.width + " × " + c.height + ")", "ok"); else say(t.err[q[1]] || (T().errors && typeof T().errors[q[1]] === "string" && T().errors[q[1]]) || r || T().noHost, "err");
    } catch (e) { say(t.err[e.code] || String(e.message || e), "err"); }
    st.busy = false; const m = st.msg, kd = st.kind; render(); say(m, kd);
  }

  /** Sekans Kopyalayıcı: açık (yeni) sekanstaki kit, o boyut için yeniden çizilir. Kit bulunamazsa ölçeklenmiş hâli kalır */
  async function refit(name, w, h) {
    const k = D.kits.find((x) => String(x.n || "") === name && (x.logo || x.foot)); if (!k) return false; const c = canvas(w, h); draw(c, await loadKit(k), k); const file = write(`${k.id}_${w}x${h}_${uid()}.png`, c);
    const r = String(await H().evalScript(`Moraj.mgt('brkit', ${JSON.stringify({ file, w, h, name: k.n, anim: k.anim, len: k.len })})`) || ""); if (!/^OK/.test(r)) throw new Error(r); return true;
  }

  // ---------------- Pencere ----------------
  const st = { msg: "", kind: "", busy: false };
  function say(m, k) { st.msg = m || ""; st.kind = k || ""; const e = $("#brMsg"); if (e) { e.textContent = st.msg; e.className = "sil-msg " + st.kind; if (st.msg) e.scrollIntoView({ block: "nearest" }); } }
  const pc = (v) => (document.documentElement.lang === "en" ? v + "%" : "%" + v), SHAPES = [["v", 1080, 1920], ["s", 1080, 1080], ["h", 1920, 1080]];
  let pvN = 0;
  async function preview() {
    const n = ++pvN, k = K(); let im; try { im = await loadKit(k); } catch (e) { if (n === pvN) say(B().err[e.code] || B().badLogo, "err"); return; } if (n !== pvN) return;
    SHAPES.forEach(([s, w, h]) => { const c = $(`#brModal canvas[data-s="${s}"]`); if (!c) return; const z = Math.min(1, 520 / Math.max(w, h)) * Math.min(2, window.devicePixelRatio || 1); c.width = Math.round(w * z); c.height = Math.round(h * z); draw(c, im, k); });
  }
  function render() {
    const M = $("#brModal"); if (!M) return; const t = B(), k = K(), has = k.logo || k.foot, sg = (n, L) => `<div class="sil-row"><span>${esc(t[n])}</span><div class="seg">${L.map((x) => `<button data-o="${n}:${x}" class="${k[n] === x ? "on" : ""}">${esc(t.o[x])}</button>`).join("")}</div></div>`;
    const part = (n) => `<div class="br-part"><span class="br-th">${k[n] ? `<img src="${esc(k[n].t)}" alt="">` : ""}</span><b>${esc(t[n])}</b><button class="btn" data-up="${n}">${esc(k[n] ? t.change : t.choose)}</button>${k[n] ? `<button class="em-x" data-rm="${n}" aria-label="${esc(t.rm)}">×</button>` : "<i></i>"}</div>`;
    const rg = (n, lo, hi) => `<label class="sil-r"><span>${esc(t[n])}</span><input type="range" min="${lo}" max="${hi}" step="5" value="${k[n]}" data-r="${n}"><em>${pc(k[n])}</em></label>`;
    $("#brT").textContent = t.t; $("#brSub").textContent = t.sub;
    $("#brBody").innerHTML = `<div class="br-kits">${D.kits.map((x, i) => `<button data-kit="${i}" class="${i === D.cur ? "on" : ""}">${esc(x.n || t.noName + " " + (i + 1))}</button>`).join("")}${D.kits.length < MAX ? `<button data-new="1" title="${esc(t.add)}" aria-label="${esc(t.add)}">+</button>` : ""}</div>
      ${has ? `<div class="br-pvs">${SHAPES.map(([s]) => `<figure><canvas data-s="${s}" role="img" aria-label="${esc(t.shape[s])}"></canvas><figcaption>${esc(t.shape[s])}</figcaption></figure>`).join("")}</div>` : `<button class="br-drop" data-up=""><b>${esc(t.up)}</b><small>${esc(t.upT)}</small></button>`}
      ${has ? `<div class="sil-row"><span>${esc(t.name)}</span><input class="inp" id="brName" maxlength="40" value="${esc(k.n)}" placeholder="${esc(t.nameP)}"></div>` : ""}
      ${part("logo")}${part("foot")}
      ${has ? (k.logo ? rg("ls", 50, 200) + sg("lp", ["l", "c", "r"]) : "") + (k.foot ? rg("fs", 60, 130) : "") + sg("room", ["social", "tight"]) + sg("anim", ["fade", "none"]) + sg("len", ["all", "five"]) + `<div class="sil-foot"><button class="btn primary" id="brAdd" ${st.busy ? "disabled" : ""}>${esc(t.place)}</button><button class="btn" data-up="">${esc(t.again)}</button></div>` : ""}
      ${D.kits.length > 1 || has ? `<button class="link br-del" id="brDel">${esc(M.dataset.del ? t.delSure : t.del)}</button>` : ""}<p id="brMsg" class="sil-msg ${st.kind}" role="status">${esc(st.msg)}</p>`;
    if (has) preview();
  }
  function build() {
    if ($("#brModal")) return;
    const M = document.createElement("div"); M.className = "modal og sil br"; M.id = "brModal"; M.hidden = true;
    M.innerHTML = `<div class="sheet og-sheet" role="dialog" aria-modal="true" aria-labelledby="brT"><div class="og-head"><h2 id="brT"></h2><button class="og-x" id="brX" aria-label="close"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div><p class="sub" id="brSub"></p><div class="og-body" id="brBody"></div></div>`;
    document.body.appendChild(M);
    M.addEventListener("click", (e) => {
      const b = e.target.closest("button"), k = K(); if (e.target === M || (b && b.id === "brX")) { close(); return; } if (!b || st.busy) return; if (b.id !== "brDel") delete M.dataset.del;
      if (b.dataset.kit !== undefined) { D.cur = +b.dataset.kit; save(); say(""); render(); } else if (b.dataset.new) { D.kits.push(NEW()); D.cur = D.kits.length - 1; save(); say(""); render(); }
      else if (b.dataset.up !== undefined) { const f = choose(); if (f) add(f, b.dataset.up); } else if (b.dataset.rm) { k[b.dataset.rm] = null; save(); render(); }
      else if (b.dataset.o) { const q = b.dataset.o.split(":"); k[q[0]] = q[1]; save(); render(); } else if (b.id === "brAdd") place();
      else if (b.id === "brDel") { if (!M.dataset.del) { M.dataset.del = 1; render(); return; } delete M.dataset.del; D.kits.splice(D.cur, 1); if (!D.kits.length) D.kits.push(NEW()); D.cur = Math.max(0, D.cur - 1); save(); say(""); render(); }
    });
    M.addEventListener("input", (e) => { const k = K(), r = e.target.dataset.r; if (e.target.id === "brName") { k.n = e.target.value; save(); $(".br-kits .on").textContent = k.n || B().noName + " " + (D.cur + 1); } if (r) { k[r] = +e.target.value; save(); e.target.nextElementSibling.textContent = pc(k[r]); preview(); } });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !M.hidden) close(); });
  }
  function open() { build(); say(""); render(); $("#brModal").hidden = false; }
  function close() { const M = $("#brModal"); if (M) { M.hidden = true; delete M.dataset.del; } }
  window.FluxBrand = { refit, open, close, D, blocks, cut, layout, draw, add };
})();
