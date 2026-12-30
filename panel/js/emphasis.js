/* FLUX v6.6 — Otomatik Vurgu (Premiere Pro). Altyazı aracının yazıya döktüğü sözlerden önemli olanlar önerilir, kullanıcı kelimelere
 * dokunarak onaylar. Her vurgu: düzenlenebilir yazı şablonu (mgtlib, jsx/prtools.jsx "emput") + daire / çizgi için panelde çizilen şeffaf klip
 * (PRCLIP, "emclip"). Söz çalındığı anda tam yerinde: giriş hareketi sözden biraz önce başlar. suggest / plan saf işlevlerdir. */
(function (root) {
  "use strict";
  const TR = "tr-TR", low = (s) => String(s).toLocaleLowerCase(TR), bare = (s) => String(s).replace(/^[^\p{L}\p{N}%$€₺]+|[^\p{L}\p{N}%$€₺]+$/gu, "");
  const STOP = new Set("ve veya ya da de ki mi mı mu mü bu şu o bir biz siz ben sen onlar bunu şunu onu bana sana ona bize size için ile gibi kadar ama fakat ancak çünkü yani işte şey şimdi sonra önce daha çok az en her hiç ne nasıl neden niye nerede hangi kim var yok olan olarak oldu olur olacak olsun değil diye ise eğer hem bile sadece zaten artık böyle şöyle öyle burada orada şurada bunun şunun onun benim senin bizim sizin beni seni bizi sizi göre doğru tabii evet hayır tamam peki hani falan filan üzere rağmen beri dolayı şekilde tane bütün tüm bazı birkaç arkadaşlar yapıyoruz ediyoruz oluyor ediyor geliyor gidiyor diyor var-mı bunlar şunlar ondan bundan ama".split(" "));
  const STRONG = new Set("asla sakın dikkat önemli önemlisi önemliydi ücretsiz bedava hemen sır sırrı hata hatası yanlış kritik garanti kesinlikle mutlaka inanılmaz imkansız imkânsız gerçek gerçekten tek ilk son yeni büyük rekor kazan kazanç kazandık kaybettik para fırsat indirim başarı başardık sonuç çözüm problem sorun risk tehlike muhteşem mükemmel sürpriz bitti patladı değişti fark farkı kampanya özel".split(" "));
  const NUM = new Set("yarım bir iki üç dört beş altı yedi sekiz dokuz on yirmi otuz kırk elli altmış yetmiş seksen doksan yüz bin milyon milyar yüzde".split(" ")), UNIT = /^(tl|lira|dolar|euro|avro|kilo|kg|gram|metre|km|kilometre|metrekare|yıl|yıllık|ay|aylık|gün|günde|günlük|hafta|saat|saatte|dakika|dakikada|saniye|kişi|kat|katı|adet|puan|oda|daire|milyon|milyar|bin|yüz)([''’].*)?$/;
  const isNum = (w) => /\d/.test(w) || /^[%$€₺]/.test(w), numW = (w) => isNum(w) || NUM.has(w);
  /** W: [{w, s, e}] -> [[ilk, son, tür]] ; o.gap: iki vurgu arası en az saniye */
  function suggest(W, o) {
    const gap = (o && o.gap) || 6, cnt = {}, N = W.length, B = W.map((x) => bare(x.w)), K = B.map(low), cps = []; K.forEach((k) => { cnt[k] = (cnt[k] || 0) + 1; });
    W.forEach((x, i) => { if (B[i].length > 2) cps.push((x.e - x.s) / B[i].length); }); cps.sort((a, b) => a - b); const med = cps[cps.length >> 1] || 0.08, C = [];
    for (let i = 0; i < N; i++) {
      const k = K[i]; if (!k) continue; let j = i, kind = "", v = 0;
      if (numW(k)) { // sayı öbeği: "yüzde 50", "3 milyon dolar"
        while (j + 1 < N && !/[.,!?]$/.test(W[j].w) && W[j + 1].s - W[j].e < 0.5 && (numW(K[j + 1]) || UNIT.test(K[j + 1])) && j - i < 3) j++;
        const real = K.slice(i, j + 1).some(isNum) || j > i && K.slice(i, j + 1).some((x) => /^(yüzde|yüz|bin|milyon|milyar)$/.test(x) || UNIT.test(x)) && !(j === i + 1 && k === "bir"); if (real) { kind = "num"; v = (K.slice(i, j + 1).some(isNum) ? 5 : 3.4) + (j > i ? 0.6 : 0); } else j = i;
      }
      if (!kind) {
        if (STOP.has(k) || k.length < 3 || NUM.has(k)) continue;
        const st = !i || /[.!?…]$/.test(W[i - 1].w), cap = /^\p{Lu}/u.test(B[i]) && !st;
        if (STRONG.has(k)) { kind = "key"; v = 3; } else if (cap) { kind = "name"; v = 2.6; while (j + 1 < N && /^\p{Lu}/u.test(B[j + 1]) && !/[.,!?]$/.test(W[j].w) && j - i < 2) j++; } else { kind = "word"; v = k.length >= 8 ? 1 : 0.4; }
        if (cnt[k] >= 2 && cnt[k] <= 6) v += 0.7; if (/[!]$/.test(W[j].w)) v += 0.8; else if (/[.?]$/.test(W[j].w)) v += 0.4;
        if (W[j + 1] && W[j + 1].s - W[j].e > 0.35) v += 0.7; if ((W[i].e - W[i].s) / Math.max(1, B[i].length) > med * 1.35 && B[i].length > 3) v += 0.6; // sözü uzatmış, ardından durmuş
      }
      C.push({ i, j, kind, v }); i = j;
    }
    const min = (o && o.min) || 1.9, T = [];
    C.filter((c) => c.v >= min).sort((a, b) => b.v - a.v || a.i - b.i).forEach((c) => { const t = W[c.i].s; if (T.every((x) => Math.abs(W[x.i].s - t) >= gap)) T.push(c); });
    return T.sort((a, b) => a.i - b.i).map((c) => [c.i, c.j, c.kind]);
  }
  const text = (W, a, b) => W.slice(a, b + 1).map((x) => x.w).join(" ").replace(/^[^\p{L}\p{N}%$€₺]+|[^\p{L}\p{N}%!?$€₺]+$/gu, "");
  const LEAD = { slam: 0.3, rise: 0.25, pop: 0.2, box: 0.25, ring: 0.25, line: 0.25 }, KIND = { num: ["slam", "ring"], key: ["ring", "pop"], name: ["line", "rise"], word: ["rise", "box"] };
  /** Vurguların zamanı: sözden önce başlar, sözden sonra durur; üst üste binmez */
  function plan(L, o) {
    const hold = (o && o.hold) || 1.1, R = L.slice().sort((a, b) => a.s - b.s).map((x) => ({ t: x.t, st: x.st, s: Math.max(0, x.s - (LEAD[x.st] || 0.25)), e: Math.max(x.e + hold, x.s + 1.7), at: x.s }));
    R.forEach((r, i) => { const n = R[i + 1]; if (n && r.e > n.s) r.e = n.s; if (o && o.end && r.e > o.end) r.e = o.end; }); return R.filter((r) => r.e - r.s > 0.5);
  }
  // ---------------- Çizilen işaret (PRV_R.emph): el çizimi daire / alt çizgi; tam kare boyunda, yazının yerinde ----------------
  function mark(id, P) {
    if (id !== "ring" && id !== "line") return null;
    return { dur: +P.len || 2, draw(g, t, o) {
      const m = Math.min(o.W, o.H) / 1080, w = P.w * o.W, h = P.h * o.H, cx = P.x * o.W, cy = P.y * o.H, u = Math.max(0, Math.min(1, (t - 0.28) / 0.5)), q = 1 - Math.pow(1 - u, 3), out = Math.min(1, Math.max(0, (o.dur - t) / 0.2)), pts = [];
      if (q <= 0 || out <= 0) return; g.globalAlpha = out; g.strokeStyle = P.col; g.lineCap = g.lineJoin = "round"; g.lineWidth = Math.max(3, (id === "ring" ? 7 : 11) * m * Math.max(1, (P.m || 2) / 2));
      if (id === "ring") { const rx = w / 2 + 0.62 * h, ry = h / 2 + 0.42 * h; for (let i = 0; i <= 150; i++) { const a = -2.5 + (Math.PI * 2 * 1.12) * i / 150, k = 1 + 0.045 * Math.sin(a * 1.7 + 0.6) + 0.05 * (i / 150 - 0.5); pts.push([cx + Math.cos(a - 0.05) * rx * k, cy + Math.sin(a) * ry * k + Math.cos(a) * h * 0.05]); } }
      else for (let i = 0; i <= 60; i++) { const z = i / 60; pts.push([cx + (z - 0.5) * (w * 1.04), cy + h * 0.52 + Math.sin(z * Math.PI) * -h * 0.07 + (0.5 - z) * h * 0.05]); }
      const n = q * (pts.length - 1), k = Math.floor(n); g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i <= k; i++) g.lineTo(pts[i][0], pts[i][1]);
      if (k < pts.length - 1) g.lineTo(pts[k][0] + (pts[k + 1][0] - pts[k][0]) * (n - k), pts[k][1] + (pts[k + 1][1] - pts[k][1]) * (n - k)); g.stroke(); g.globalAlpha = 1;
    } };
  }
  const API = { suggest, plan, text, mark, LEAD, KIND };
  if (typeof document === "undefined") { module.exports = API; return; }
  root.FluxEmph = API; (root.PRV_R = root.PRV_R || {}).emph = mark;

  // ---------------- Pencere ----------------
  const $ = (s, r) => (r || document).querySelector(s), esc = (x) => String(x === undefined || x === null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const LG = () => root.I18N[document.documentElement.lang === "en" ? "en" : "tr"], T = () => LG().emph, SB = () => root.FluxSubs, IO = () => SB().io, host = (o, a) => IO().host(o, a);
  const ST = ["slam", "rise", "pop", "box", "ring", "line"], TPL = { slam: "text_slam_in", rise: "text_rise_up", pop: "text_pop", box: "text_pop_box", ring: "text_fade_up", line: "text_mask_reveal" };
  const KEY = "flux.emph", O = { gap: 6, sz: 2.4, pos: "mid", upper: true, acc: "", col: "#FFFFFF" }; try { Object.assign(O, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch (e) { } }, acc = () => O.acc || (root.FluxBrand && root.FluxBrand.cols()[0]) || "#ACDB3C";
  const st = { W: [], P: [], busy: false, stop: false, msg: "", kind: "", placed: null, f: 0, src: "" };
  const say = (m, k) => { st.msg = m || ""; st.kind = k || ""; const e = $("#emMsg"); if (e) { e.textContent = st.msg; e.className = "sil-msg " + st.kind; } };
  const errT = (e) => (T().err[e.code] || IO().errOf(e)), up = (s) => (O.upper ? s.toLocaleUpperCase(TR) : s);
  function words() { const A = root.FluxASR; let W = []; SB().st.L.forEach((l) => { W = W.concat(A.wordsFrom(l)); }); return W.filter((x) => String(x.w).trim()); }
  function auto() { const seen = {}; st.P = suggest(st.W, { gap: O.gap }).map(([a, b, k]) => { const n = seen[k] = (seen[k] || 0) + 1, o = KIND[k]; return { a, b, st: o[(n - 1) % o.length], t: text(st.W, a, b) }; }); }
  function toggle(i) {
    const k = st.P.findIndex((p) => i >= p.a && i <= p.b); if (k >= 0) { st.P.splice(k, 1); return; }
    const p = st.P.find((x) => x.b === i - 1 || x.a === i + 1); // yanındaki kelime: öbeği büyüt
    if (p && p.b - p.a < 3) { p.a = Math.min(p.a, i); p.b = Math.max(p.b, i); p.t = text(st.W, p.a, p.b); } else { st.P.push({ a: i, b: i, st: "rise", t: text(st.W, i, i) }); st.P.sort((x, y) => x.a - y.a); }
  }
  const mm = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"), seg = (k, L) => `<div class="seg" data-g="${k}">${L.map(([v, n]) => `<button data-v="${v}" class="${String(O[k]) === String(v) ? "on" : ""}">${esc(n)}</button>`).join("")}</div>`;
  function render() {
    const B = $("#emBody"); if (!B) return; const t = T(), sc = B.querySelector(".em-w"), y = sc ? sc.scrollTop : 0, ls = B.querySelector(".em-l"), y2 = ls ? ls.scrollTop : 0; $("#emT").textContent = t.t; $("#emSub").textContent = t.sub;
    if (!st.W.length) B.innerHTML = `<p class="sil-stat">${esc(t.need)}</p><div class="sil-foot"><button class="btn primary" id="emSubs">${esc(t.goSubs)}</button></div>`;
    else {
      const on = {}; st.P.forEach((p) => { for (let i = p.a; i <= p.b; i++) on[i] = 1; });
      B.innerHTML = `<small>${esc(t.hint)}</small><div class="em-w">${st.W.map((w, i) => `<button data-w="${i}" class="${on[i] ? "on" : ""}">${esc(w.w)}</button>`).join(" ")}</div>
        <div class="sil-row"><span>${esc(t.dens)}</span>${seg("gap", [[10, t.few], [6, t.mid], [3.5, t.many]])}</div>
        <div class="em-l">${st.P.map((p, k) => `<div class="em-r" data-k="${k}"><button class="em-go" data-go="${k}">${mm(st.W[p.a].s)}</button><input type="text" value="${esc(p.t)}" aria-label="${esc(t.word)}"><select aria-label="${esc(t.style)}">${ST.map((s) => `<option value="${s}" ${s === p.st ? "selected" : ""}>${esc(t.s[s])}</option>`).join("")}</select><button class="em-x" data-x="${k}" aria-label="${esc(t.del)}">×</button></div>`).join("")}</div>
        <div class="sil-row"><span>${esc(t.size)}</span>${seg("sz", [[1.7, "S"], [2.4, "M"], [3.2, "L"]])}</div><div class="sil-row"><span>${esc(t.pos)}</span>${seg("pos", [["top", t.top], ["mid", t.center], ["low", t.low]])}</div>
        <div class="sil-row"><span>${esc(t.cols)}</span><span class="em-c"><input type="color" data-c="col" value="${esc(O.col)}" aria-label="${esc(t.ctx)}"><input type="color" data-c="acc" value="${esc(acc())}" aria-label="${esc(t.cacc)}"></span></div>
        <label class="sil-tr"><input type="checkbox" id="emUp" ${O.upper ? "checked" : ""}>${esc(t.upper)}</label>
        <div class="sil-prog" ${st.busy ? "" : "hidden"}><i><b style="width:${Math.round(st.f * 100)}%"></b></i></div>
        <div class="sil-foot">${st.busy ? `<button class="btn" id="emStop">${esc(t.stop)}</button>` : `<button class="btn primary" id="emGo" ${st.P.length ? "" : "disabled"}>${esc(t.go(st.P.length))}</button>${st.placed ? `<button class="btn" id="emUndo">${esc(t.undo)}</button>` : ""}`}</div>`;
    }
    B.insertAdjacentHTML("beforeend", `<p id="emMsg" class="sil-msg ${st.kind}" role="status">${esc(st.msg)}</p>`);
    const s2 = B.querySelector(".em-w"), l2 = B.querySelector(".em-l"); if (s2) s2.scrollTop = y; if (l2) l2.scrollTop = y2;
  }
  const cv = document.createElement("canvas").getContext("2d");
  // Yazının kapladığı yer (0-1) ve ölçek çarpanı: kadraja sığmıyorsa küçülür. Şablonun yazısı 55 birim (1080'lik kısa kenarda piksel)
  function box(tx, w, h) { const u = Math.min(w, h) / 1080; cv.font = "900 100px Hakimi, sans-serif"; const em = cv.measureText(tx).width / 100, m = Math.min(O.sz, 0.8 * w / Math.max(1, em * 55 * u)), y = O.pos === "top" ? 0.22 : O.pos === "low" ? 0.68 : 0.46; return { m, w: em * 55 * u * m / w, h: 55 * u * m / h, x: 0.5, y }; }
  async function place() {
    if (st.busy) return; const t = T(); st.busy = true; st.stop = false; st.f = 0; say(t.work(0, st.P.length)); render(); const ids = [], warn = {}; let I = null;
    const rest = (n) => { st.f = n; const b = $("#emBody .sil-prog b"); if (b) b.style.width = Math.round(n * 100) + "%"; return new Promise((r) => setTimeout(r, 20)); };
    try {
      I = JSON.parse(await host("sbinfo")); if (st.src && I.id !== st.src) { const e = new Error(); e.code = "SB_SEQ"; throw e; }
      if (st.placed) { await host("sbclear", { id: st.placed.id, ids: st.placed.ids }); st.placed = null; }
      try { await document.fonts.load("900 20px Hakimi", "ığşAB"); } catch (e) { }
      const R = plan(st.P.map((p) => ({ t: up(p.t.trim()), st: p.st, s: st.W[p.a].s, e: st.W[p.b].e })).filter((x) => x.t), { end: I.end }), M = R.filter((r) => r.st === "ring" || r.st === "line"), all = R.length + M.length; let n = 0;
      if (!R.length) { const e = new Error(); e.code = "SB_NOLINE"; throw e; }
      const s0 = R[0].s, e0 = R[R.length - 1].e, vi = +(await host("sbtrack", { id: I.id, s: s0, e: e0, vi: -1 })), man = {};
      for (const r of R) {
        if (st.stop) break; await rest(n / all); say(t.work(++n, all)); const q = box(r.t, I.w, I.h), key = TPL[r.st]; man[key] = man[key] || JSON.parse(await host("man", { key }));
        const w = root.FluxMgtLib.mapCx({ cat: "text", id: key.slice(5), cx: Object.assign({ txt: r.t, col: r.st === "slam" ? acc() : r.st === "box" ? "#111212" : O.col, font: "ZTHakimi-Black" }, r.st === "box" ? { boxCol: acc() } : {}), fields: [], man: man[key] }).w;
        const x = JSON.parse(await host("emput", { id: I.id, key, vi, s: r.s, e: r.e, x: q.x, y: q.y, m: q.m, writes: w })); if (x.id) ids.push(x.id); (x.w || []).forEach((c) => { warn[c] = 1; }); if (x.bad) warn.SB_WRITE = 1;
      }
      if (M.length && !st.stop) {
        const D = String(await root.FluxHost.evalScript("Moraj.info()") || ""), X = /^OK\|/.test(D) ? JSON.parse(D.slice(3)) : {}, dir = X.cdir || X.dir || ""; let v2 = -1;
        for (const r of M) {
          if (st.stop) break; await rest(n / all); say(t.work(++n, all)); const q = box(r.t, I.w, I.h), c = await root.PRCLIP.render("emph", r.st, { w: +q.w.toFixed(4), h: +q.h.toFixed(4), x: q.x, y: q.y, m: +q.m.toFixed(2), col: acc(), len: +(r.e - r.s).toFixed(2) }, { W: I.w, H: I.h, fps: I.fps || 25, dur: +(r.e - r.s).toFixed(2), dir, fmt: "mov" });
          if (c.err) { warn.EM_MARK = 1; continue; } if (v2 < 0) v2 = +(await host("sbtrack", { id: I.id, s: s0, e: e0, vi: -1 }));
          try { ids.push(JSON.parse(await host("emclip", { id: I.id, path: c.path, vi: v2, not: vi, s: r.s, e: r.e })).id); } catch (e) { warn.EM_MARK = 1; }
        }
      }
      st.placed = { id: I.id, ids }; const k = Object.keys(warn).map((c) => t.err[c] || LG().sb.err[c] || "").filter(Boolean); say(st.stop ? t.stopped : t.done(R.length) + (k.length ? " " + k.join(" ") : ""), k.length ? "err" : "ok");
    } catch (e) { if (ids.length) st.placed = { id: I.id, ids }; say(errT(e), "err"); }
    st.busy = false; render();
  }
  async function undo() { try { const n = +(await host("sbclear", { id: st.placed.id, ids: st.placed.ids })); st.placed = null; say(T().undone(n), "ok"); } catch (e) { say(errT(e), "err"); } render(); }
  function build() {
    if ($("#emModal")) return; const M = document.createElement("div"); M.className = "modal og sil em"; M.id = "emModal"; M.hidden = true;
    M.innerHTML = `<div class="sheet og-sheet" role="dialog" aria-modal="true" aria-labelledby="emT"><div class="og-head"><h2 id="emT"></h2><button class="og-x" id="emX" aria-label="close"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div><p class="sub" id="emSub"></p><div class="og-body" id="emBody"></div></div>`; document.body.appendChild(M);
    M.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (e.target === M || (b && b.id === "emX")) { close(); return; } if (!b) return; if (b.id === "emStop") { st.stop = true; return; } if (st.busy) return; const d = b.dataset;
      if (d.w) { toggle(+d.w); render(); } else if (d.x) { st.P.splice(+d.x, 1); render(); } else if (d.go) host("sbgo", { id: st.src, t: st.W[st.P[+d.go].a].s }).catch((er) => say(errT(er), "err"));
      else if (b.parentNode.dataset.g) { const k = b.parentNode.dataset.g; O[k] = k === "pos" ? d.v : +d.v; save(); if (k === "gap") auto(); render(); }
      else if (b.id === "emGo") place(); else if (b.id === "emUndo") undo(); else if (b.id === "emSubs") { close(); const c = $("#toolGrid [data-tool=subs]"); if (c) c.click(); }
    });
    M.addEventListener("input", (e) => { const r = e.target.closest(".em-r"); if (r && e.target.type === "text") st.P[+r.dataset.k].t = e.target.value; if (e.target.dataset.c) { O[e.target.dataset.c] = e.target.value; save(); } });
    M.addEventListener("change", (e) => { const r = e.target.closest(".em-r"); if (r && e.target.tagName === "SELECT") st.P[+r.dataset.k].st = e.target.value; if (e.target.id === "emUp") { O.upper = e.target.checked; save(); } });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !M.hidden) close(); });
  }
  function close() { $("#emModal").hidden = true; }
  function open() { build(); $("#emModal").hidden = false; if (st.busy) return; const W = words(), k = W.map((w) => w.w + w.s).join("|"); say(""); if (k !== st.k) { st.k = k; st.W = W; st.src = (SB().st.seq && SB().st.seq.id) || ""; auto(); } render(); }
  Object.assign(API, { open, close, st, O, box });
})(typeof window !== "undefined" ? window : this);
