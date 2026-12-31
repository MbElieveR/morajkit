/* FLUX v6.7 — Otomatik Vurgu (Premiere Pro). Altyazı aracının yazıya döktüğü sözler tek tek vurgulanır: her kelime (ya da "3 milyon" gibi küçük öbek)
 * söylendiği anda ayrı bir yazı olur. Yazı: keskin altyazı şablonu (assets/subs, jsx/prtools.jsx "emput"), hızlı Premiere keyframe'iyle gelir.
 * Daire / çerçeve / alt çizgi / üstü çizili: panelde yalnız kendi boyunda çizilen şeffaf klip (PRCLIP, "emclip"). units / suggest / dress / plan saf işlevlerdir. */
(function (root) {
  "use strict";
  const TR = "tr-TR", low = (s) => String(s).toLocaleLowerCase(TR), bare = (s) => String(s).replace(/^[^\p{L}\p{N}%$€₺]+|[^\p{L}\p{N}%$€₺]+$/gu, "");
  const STOP = new Set("ve veya ya da de ki mi mı mu mü bu şu o bir biz siz ben sen onlar bunu şunu onu bana sana ona bize size için ile gibi kadar ama fakat ancak çünkü yani işte şey şimdi sonra önce daha çok az en her hiç ne nasıl neden niye nerede hangi kim var yok olan olarak oldu olur olacak olsun değil diye ise eğer hem bile sadece zaten artık böyle şöyle öyle burada orada şurada bunun şunun onun benim senin bizim sizin beni seni bizi sizi göre doğru tabii evet hayır tamam peki hani falan filan üzere rağmen beri dolayı şekilde tane bütün tüm bazı birkaç arkadaşlar yapıyoruz ediyoruz oluyor ediyor geliyor gidiyor diyor var-mı bunlar şunlar ondan bundan ama".split(" "));
  const STRONG = new Set("asla sakın dikkat önemli önemlisi önemliydi ücretsiz bedava hemen sır sırrı kritik garanti kesinlikle mutlaka inanılmaz gerçek gerçekten tek ilk son yeni büyük rekor kazan kazanç kazandık kaybettik para fırsat indirim başarı başardık sonuç çözüm problem sorun risk tehlike muhteşem mükemmel sürpriz bitti patladı değişti fark farkı kampanya özel".split(" "));
  const NEG = new Set("yanlış yanlıştır hata hatası hatalı kötü sahte yalan boşuna olmaz olmuyor eski zararlı başarısız pahalı imkansız imkânsız".split(" "));
  const NUM = new Set("yarım bir iki üç dört beş altı yedi sekiz dokuz on yirmi otuz kırk elli altmış yetmiş seksen doksan yüz bin milyon milyar yüzde".split(" ")), UNIT = /^(tl|lira|dolar|euro|avro|kilo|kg|gram|metre|km|kilometre|metrekare|yıl|yıllık|ay|aylık|gün|günde|günlük|hafta|saat|saatte|dakika|dakikada|saniye|kişi|kat|katı|adet|puan|oda|daire|milyon|milyar|bin|yüz)([''’].*)?$/;
  const isNum = (w) => /\d/.test(w) || /^[%$€₺]/.test(w), numW = (w) => isNum(w) || NUM.has(w);
  const VERB = /(yor|d[ıiuü]|t[ıiuü]|m[ıiuü]ş|[ae]c[ae][kğ]|m[ae]l[ıi])(u?m|n|k|z|l[ae]r|s[ıiuü]n|t[ıi]r|u[mz])?$/;
  const END = /[.,;:!?…]["”’)]*$/;
  /** W: [{w, s, e}] -> [{a, b, kind, v, t}]: konuşmadaki her anlamlı kelime ayrı birim. En çok 2 kelime; yalnız sayı öbeği ("3 milyon dolar") 3 olabilir. */
  function units(W) {
    const cnt = {}, N = W.length, B = W.map((x) => bare(x.w)), K = B.map(low), cps = [], C = []; K.forEach((k) => { cnt[k] = (cnt[k] || 0) + 1; });
    W.forEach((x, i) => { if (B[i].length > 2) cps.push((x.e - x.s) / B[i].length); }); cps.sort((a, b) => a - b); const med = cps[cps.length >> 1] || 0.08;
    const near = (j) => j + 1 < N && !END.test(W[j].w) && W[j + 1].s - W[j].e < 0.45, real = (i) => !STOP.has(K[i]) && K[i].length > 1 && !numW(K[i]);
    for (let i = 0; i < N; i++) {
      const k = K[i]; if (!k) continue; let j = i, kind = "", v = 0;
      if (near(i) && K[i + 1] === "değil") { C.push({ a: i, b: i + 1, kind: "neg", v: 4, t: STOP.has(k) ? text(W, i, i + 1) : text(W, i, i) }); i++; continue; } // "pahalı değil" -> pahalı, üstü çizili
      if (numW(k)) { // sayı öbeği
        while (near(j) && (numW(K[j + 1]) || UNIT.test(K[j + 1])) && j - i < 2) j++;
        const q = K.slice(i, j + 1); if (q.some(isNum) || j > i && q.some((x) => /^(yüzde|yüz|bin|milyon|milyar)$/.test(x) || UNIT.test(x)) && !(j === i + 1 && k === "bir")) { kind = "num"; v = (q.some(isNum) ? 5 : 3.4) + (j > i ? 0.6 : 0); } else continue;
      } else {
        if (!real(i)) continue; const cap = /^\p{Lu}/u.test(B[i]) && i > 0 && !/[.!?…]["”’)]*$/.test(W[i - 1].w);
        if (NEG.has(k)) { kind = "neg"; v = 3; } else if (STRONG.has(k)) { kind = "key"; v = 3; } else if (cap) { kind = "name"; v = 2.6; if (near(i) && /^\p{Lu}/u.test(B[i + 1])) j++; } else { kind = "word"; v = k.length >= 8 ? 1 : 0.4; }
        if (j === i && kind === "word" && k.length <= 3 && near(i) && real(i + 1) && !NEG.has(K[i + 1]) && K[i + 2] !== "değil" && !/^\p{Lu}/u.test(B[i + 1]) && !VERB.test(K[i + 1])) j++; // "iş dünyası": tek başına kalan kısa kelime
        if (cnt[k] >= 2 && cnt[k] <= 6) v += 0.7; if (/!$/.test(W[j].w)) v += 0.8; else if (/[.?]$/.test(W[j].w)) v += 0.4;
        if (W[j + 1] && W[j + 1].s - W[j].e > 0.35) v += 0.7; if ((W[i].e - W[i].s) / Math.max(1, B[i].length) > med * 1.35 && B[i].length > 3) v += 0.6; // sözü uzatmış, ardından durmuş
      }
      C.push({ a: i, b: j, kind, v, t: text(W, i, j) }); i = j;
    }
    return C;
  }
  /** o.gap: iki vurgu arası en az saniye; 0 = her kelime */
  function suggest(W, o) {
    const gap = (o && o.gap) || 0, C = units(W), T = []; if (!gap) return C;
    C.filter((c) => c.v >= 0.9).sort((x, y) => y.v - x.v || x.a - y.a).forEach((c) => { const t = W[c.a].s; if (T.every((x) => Math.abs(W[x.a].s - t) >= gap)) T.push(c); });
    return T.sort((x, y) => x.a - y.a);
  }
  const text = (W, a, b) => W.slice(a, b + 1).map((x) => x.w).join(" ").replace(/^[^\p{L}\p{N}%$€₺]+|[^\p{L}\p{N}%!?$€₺]+$/gu, "");
  const MARKS = { ring: 1, frame: 1, line: 1, strike: 1 }, DECO = ["hand", "ring", "line", "frame", "hand", "box"];
  /** Stil dağıtımı: çoğu kelime düz yazı; her üç kelimede bir süs. Olumsuz söz hep üstü çizili. Çok hızlı söylenen kelime süslenmez, uzun yazı daireye girmez. */
  function dress(U, W) {
    let last = -9, d = 0, n = 0, kn = 0; U.forEach((u, i) => {
      const nx = U[i + 1], len = (nx ? W[nx.a].s : W[u.b].e + 1) - W[u.a].s, long = u.t.length > 15, free = i - last > 1; let s = "";
      if (u.kind === "neg") s = "strike"; else if (len >= 0.45 && free) {
        if (u.kind === "num") s = n++ % 2 ? "ring" : "slam"; else if (u.kind === "key") s = kn++ % 2 ? "box" : "ring"; else if (u.kind === "name") s = "frame"; else if (i - last > 2) s = DECO[d++ % DECO.length];
      }
      if (long && (s === "ring" || s === "hand")) s = "line"; u.st = s || (u.kind === "word" ? "rise" : "pop"); if (s) last = i;
    }); return U;
  }
  const LEAD = 0.12, MIN = 0.34;
  /** Zaman: söz başlarken yazı yerine oturmuş olur; sonraki söze kadar durur, uzun arada söner. Hiçbir an iki vurgu aynı anda görünmez. */
  function plan(L, o) {
    const hold = (o && o.hold) || 0.7, end = (o && o.end) || Infinity, R = [];
    L.slice().sort((a, b) => a.s - b.s).forEach((x) => { const p = R[R.length - 1], s = Math.max(0, x.s - LEAD, p ? p.s + MIN : 0); if (s - x.s > 0.22 || s > end - 0.2) return; R.push(Object.assign({}, x, { s, at: x.s, e0: Math.max(x.e, s + 0.2) })); });
    R.forEach((r, i) => { const n = R[i + 1], nx = n ? n.s : end; r.out = !(nx - r.e0 < 0.9); r.e = r.out ? Math.min(nx, Math.max(r.e0 + hold, r.s + 1)) : nx; if (r.out && nx - r.e < 0.05 && n) r.out = false; delete r.e0; });
    return R;
  }
  // ---------------- Çizilen işaret (PRV_R.emph). Klip yalnız işaret boyundadır; P: w, h yazının klibe oranı, lw çizgi kalınlığı (px), len süre ----------------
  const PADX = { ring: 0.62, frame: 0.42, line: 0.1, strike: 0.22 }, PADY = { ring: 0.36, frame: 0.24, line: 0.25, strike: 0 };
  /** Yazının piksel boyundan işaret klibinin ayarı */
  function markBox(id, tw, th, col, len, u) {
    const lw = Math.max(3, (id === "ring" ? 7 : id === "frame" ? 6 : 10) * u * Math.max(1, th / u / 110)), g = (v) => Math.ceil(v / 8) * 8, W = g((tw + 2 * PADX[id] * th) * 1.12 + lw * 3 + 8), H = g((th + 2 * PADY[id] * th) * 1.16 + th * 0.12 + lw * 3 + 8);
    return { W, H, P: { w: +(tw / W).toFixed(4), h: +(th / H).toFixed(4), lw: +lw.toFixed(1), col, len: +len.toFixed(2) } };
  }
  function mark(id, P) {
    if (!MARKS[id]) return null;
    return { dur: +P.len || 2, draw(g, t, o) {
      const w = P.w * o.W, h = P.h * o.H, cx = o.W / 2, cy = o.H / 2, D = +P.len || o.dur, a = Math.min(id === "strike" ? 0.32 : 0.12, D * 0.25), d = Math.min(id === "strike" ? 0.26 : 0.42, D * 0.4), u = Math.max(0, Math.min(1, (t - a) / d)), q = 1 - Math.pow(1 - u, 3), pts = [], px = w / 2 + PADX[id] * h, py = h / 2 + PADY[id] * h;
      if (q <= 0) return; g.strokeStyle = P.col; g.lineCap = "round"; g.lineJoin = id === "frame" ? "miter" : "round"; g.lineWidth = P.lw;
      if (id === "ring") for (let i = 0; i <= 150; i++) { const z = -2.5 + (Math.PI * 2 * 1.12) * i / 150, k = 1 + 0.035 * Math.sin(z * 1.7 + 0.6) + 0.05 * (i / 150 - 0.5); pts.push([cx + Math.cos(z - 0.05) * px * k, cy + Math.sin(z) * py * k + Math.cos(z) * h * 0.04]); }
      else if (id === "frame") { const c = [[-px, -py], [px, -py], [px, py], [-px, py], [-px, -py]], per = 4 * (px + py); for (let s = 0; s < 4; s++) { const m = Math.max(2, Math.round(((s % 2 ? 2 * py : 2 * px) / per) * 120)); for (let i = 0; i < m; i++) pts.push([cx + c[s][0] + (c[s + 1][0] - c[s][0]) * i / m, cy + c[s][1] + (c[s + 1][1] - c[s][1]) * i / m]); } pts.push([cx - px, cy - py]); }
      else for (let i = 0; i <= 60; i++) { const z = i / 60; pts.push(id === "line" ? [cx + (z - 0.5) * 2 * px, cy + h * 0.62 - Math.sin(z * Math.PI) * h * 0.06 + (0.5 - z) * h * 0.05] : [cx + (z - 0.5) * 2 * px, cy + h * 0.02 + (0.5 - z) * h * 0.1]); }
      const n = q * (pts.length - 1), k = Math.floor(n); g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i <= k; i++) g.lineTo(pts[i][0], pts[i][1]);
      if (k < pts.length - 1) g.lineTo(pts[k][0] + (pts[k + 1][0] - pts[k][0]) * (n - k), pts[k][1] + (pts[k + 1][1] - pts[k][1]) * (n - k)); else if (id === "frame") g.closePath(); g.stroke();
    } };
  }
  const API = { units, suggest, dress, plan, text, mark, markBox, LEAD, MARKS };
  if (typeof document === "undefined") { module.exports = API; return; }
  root.FluxEmph = API; (root.PRV_R = root.PRV_R || {}).emph = mark;

  // ---------------- Pencere ----------------
  const $ = (s, r) => (r || document).querySelector(s), esc = (x) => String(x === undefined || x === null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const LG = () => root.I18N[document.documentElement.lang === "en" ? "en" : "tr"], T = () => LG().emph, SB = () => root.FluxSubs, IO = () => SB().io, host = (o, a) => IO().host(o, a);
  const ST = ["rise", "pop", "slam", "hand", "box", "ring", "frame", "line", "strike"], RED = "#FF3B30", UN = 55, BXP = 16;
  const KEY = "flux.emph2", O = { gap: 0, sz: 2.2, pos: "low", upper: true, acc: "#ACDB3C", col: "#FFFFFF" }; try { Object.assign(O, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch (e) { } }, acc = () => O.acc;
  const st = { W: [], P: [], busy: false, stop: false, msg: "", kind: "", placed: null, f: 0, src: "", hand: null };
  const say = (m, k) => { st.msg = m || ""; st.kind = k || ""; const e = $("#emMsg"); if (e) { e.textContent = st.msg; e.className = "sil-msg " + st.kind; } };
  const errT = (e) => (T().err[e.code] || IO().errOf(e));
  function words() { const A = root.FluxASR; let W = []; SB().st.L.forEach((l) => { W = W.concat(A.wordsFrom(l)); }); return W.filter((x) => String(x.w).trim()); }
  function auto() { st.P = dress(suggest(st.W, { gap: O.gap }), st.W).map((u) => ({ a: u.a, b: u.b, st: u.st, t: u.t })); }
  function toggle(i) { // her kelime kendi vurgusudur; yandakine eklenmez
    const k = st.P.findIndex((p) => i >= p.a && i <= p.b); if (k >= 0) { st.P.splice(k, 1); return; }
    st.P.push({ a: i, b: i, st: "rise", t: text(st.W, i, i) }); st.P.sort((x, y) => x.a - y.a);
  }
  // El yazısı: bilgisayarda kurulu olan ilk yazı tipi [PostScript adı, boy çarpanı]
  const HANDS = [["BeneaththeSilenceTR-Regular", 1.55], ["VujahdayScript-Regular", 1.45], ["KaushanScript-Regular", 1.1]];
  async function findHand() { for (const h of HANDS) { try { const f = new FontFace("emHand", `local("${h[0]}")`); await f.load(); document.fonts.add(f); return { ps: h[0], k: h[1] }; } catch (e) { } } return null; }
  const isHand = (s) => s === "hand" && !!st.hand, show = (p) => (O.upper && !isHand(p.st) ? p.t.trim().toLocaleUpperCase(TR) : p.t.trim());
  const cv = document.createElement("canvas").getContext("2d"), fcss = (s, px) => (isHand(s) ? `400 ${px}px emHand` : `900 ${px}px Hakimi, sans-serif`);
  // Yazının yeri ve boyu (px, sekansta). İşaretli yazı kenarda yer bırakır; sığmayan küçülür
  function box(tx, w, h, s) {
    const u = Math.min(w, h) / 1080; cv.font = fcss(s, 100); const em = cv.measureText(tx).width / 100, m0 = O.sz * (isHand(s) ? st.hand.k : 1), pad = s === "box" ? 2 * BXP / UN : MARKS[s] ? 2.6 * PADX[s] : 0, m = Math.min(m0, 0.86 * w / Math.max(0.5, (em + pad) * UN * u)), th = UN * u * m;
    return { m, tw: em * th, th, x: 0.5, y: O.pos === "top" ? 0.2 : O.pos === "low" ? 0.72 : 0.47, u, wp: (em * UN + (s === "box" ? 2 * BXP : 0)) * u * m };
  }
  const colOf = (s) => (s === "slam" || (s === "hand") ? acc() : s === "box" ? (lum(acc()) ? "#111212" : "#FFFFFF") : O.col), lum = (h) => { const n = parseInt(h.slice(1), 16) || 0; return (n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11 > 130; }, markCol = (s) => (s === "strike" ? RED : acc());
  const list = (end) => plan(st.P.map((p, k) => ({ k, t: show(p), st: p.st, s: st.W[p.a].s, e: st.W[p.b].e })).filter((x) => x.t), { end });

  // ---------------- Önizleme: vurgular konuşma hızında oynar ----------------
  const pv = { raf: 0, t0: 0, R: [], T: 0, one: -1 };
  function pvDraw(g, W, H, r, t) {
    const q = box(r.t, W, H, r.st), d = Math.min(0.22, (r.e - r.s) / 3), z = Math.max(0, Math.min(1, t / d)), k = 1 - Math.pow(1 - z, 3), out = r.out ? Math.max(0, Math.min(1, (r.e - r.s - t) / 0.2)) : 1; g.save(); g.globalAlpha = Math.min(1, z * 2) * out; g.translate(q.x * W, q.y * H + (r.st === "rise" || r.st === "hand" ? (1 - k) * 24 * q.u : 0));
    const s = r.st === "slam" ? 1.6 - 0.6 * k : r.st === "pop" || r.st === "box" ? (z < 0.65 ? 0.7 + 0.36 * z / 0.65 : 1.06 - 0.06 * (z - 0.65) / 0.35) : 1; g.save(); g.scale(s, s);
    if (r.st === "box") { g.fillStyle = acc(); const bw = q.wp, bh = (52 + 1.3 * BXP) * q.u * q.m; g.fillRect(-bw / 2, -bh / 2, bw, bh); }
    g.font = fcss(r.st, q.th); g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = colOf(r.st); g.fillText(r.t, 0, q.th * (isHand(r.st) ? 0.25 : 0.35)); g.restore();
    if (MARKS[r.st]) { const b = markBox(r.st, q.tw, q.th, markCol(r.st), r.e - r.s, q.u); g.translate(-b.W / 2, -b.H / 2); mark(r.st, b.P).draw(g, t, { W: b.W, H: b.H, dur: r.e - r.s }); } g.restore();
  }
  function pvTick(now) {
    const c = $("#emPv"); if (!c || $("#emModal").hidden || st.busy) { pv.raf = 0; return; } pv.raf = requestAnimationFrame(pvTick); if (now - (pv.last || 0) < 30) return; pv.last = now; const R = pv.R; if (!R.length) return;
    const s = SB().st.seq || {}, W = s.w > 2 ? s.w : 1920, H = s.h > 2 ? s.h : 1080, cw = c.clientWidth, dp = window.devicePixelRatio || 1, ch = 150; if (c.width !== Math.round(cw * dp)) { c.width = Math.round(cw * dp); c.height = Math.round(ch * dp); }
    let t = (now - pv.t0) / 1000, r = null; if (pv.one >= 0) { r = R.find((x) => x.k === pv.one); if (!r) { pv.one = -1; return; } t %= r.e - r.s + 0.4; } else { t = R[0].s + t % (R[R.length - 1].e - R[0].s + 0.8); r = R.find((x) => t >= x.s && t < x.e); if (r) t -= r.s; }
    const g = c.getContext("2d"), f = Math.min(c.width / W, c.height / (UN * Math.min(W, H) / 1080 * O.sz * 2.6)); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); if (!r || t >= r.e - r.s) return; const y = box("A", W, H, "rise").y * H; g.setTransform(f, 0, 0, f, (c.width - W * f) / 2, c.height / 2 - y * f); pvDraw(g, W, H, r, t);
  }
  function pvGo(k) { pv.R = list(Infinity); pv.one = k === undefined ? -1 : k; pv.t0 = performance.now(); if (!pv.raf) pv.raf = requestAnimationFrame(pvTick); }

  const mm = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"), seg = (k, L) => `<div class="seg" data-g="${k}">${L.map(([v, n]) => `<button data-v="${v}" class="${String(O[k]) === String(v) ? "on" : ""}">${esc(n)}</button>`).join("")}</div>`;
  function render() {
    const B = $("#emBody"); if (!B) return; const t = T(), sc = B.querySelector(".em-w"), y = sc ? sc.scrollTop : 0, ls = B.querySelector(".em-l"), y2 = ls ? ls.scrollTop : 0; $("#emT").textContent = t.t; $("#emSub").textContent = t.sub;
    if (!st.W.length) B.innerHTML = `<p class="sil-stat">${esc(t.need)}</p><div class="sil-foot"><button class="btn primary" id="emSubs">${esc(t.goSubs)}</button></div>`;
    else {
      const on = {}; st.P.forEach((p) => { for (let i = p.a; i <= p.b; i++) on[i] = p.st + (i < p.b ? " j" : ""); });
      B.innerHTML = `<canvas id="emPv" class="em-pv" role="img" aria-label="${esc(t.pv)}"></canvas><div class="sil-row"><span>${esc(t.dens)}</span>${seg("gap", [[0, t.every], [1.6, t.many], [5, t.few]])}</div>
        <small>${esc(t.hint)}</small><div class="em-w">${st.W.map((w, i) => `<button data-w="${i}" class="${on[i] ? "on s-" + on[i] : ""}">${esc(w.w)}</button>`).join(" ")}</div>
        <div class="em-l">${st.P.map((p, k) => `<div class="em-r" data-k="${k}"><button class="em-go" data-go="${k}">${mm(st.W[p.a].s)}</button><input type="text" value="${esc(p.t)}" aria-label="${esc(t.word)}"><select aria-label="${esc(t.style)}">${ST.map((s) => `<option value="${s}" ${s === p.st ? "selected" : ""}>${esc(t.s[s])}</option>`).join("")}</select><button class="em-x" data-x="${k}" aria-label="${esc(t.del)}">×</button></div>`).join("")}</div>
        <div class="em-mix"><button class="link" id="emMix">${esc(t.mix)}</button><button class="link" id="emPlain">${esc(t.plain)}</button></div>
        ${st.hand ? "" : `<p class="em-note">${esc(t.noHand)} <button class="link" id="emFonts">${esc(t.fonts)}</button></p>`}
        <div class="sil-row"><span>${esc(t.size)}</span>${seg("sz", [[1.6, "S"], [2.2, "M"], [3, "L"]])}</div><div class="sil-row"><span>${esc(t.pos)}</span>${seg("pos", [["top", t.top], ["mid", t.center], ["low", t.low]])}</div>
        <div class="sil-row"><span>${esc(t.cols)}</span><span class="em-c"><input type="color" data-c="col" value="${esc(O.col)}" aria-label="${esc(t.ctx)}"><input type="color" data-c="acc" value="${esc(acc())}" aria-label="${esc(t.cacc)}"></span></div>
        <label class="sil-tr"><input type="checkbox" id="emUp" ${O.upper ? "checked" : ""}>${esc(t.upper)}</label>
        <div class="sil-prog" ${st.busy ? "" : "hidden"}><i><b style="width:${Math.round(st.f * 100)}%"></b></i></div>
        <div class="sil-foot">${st.busy ? `<button class="btn" id="emStop">${esc(t.stop)}</button>` : `<button class="btn primary" id="emGo" ${st.P.length ? "" : "disabled"}>${esc(t.go(st.P.length))}</button>${st.placed ? `<button class="btn" id="emUndo">${esc(t.undo)}</button>` : ""}`}</div>`;
    }
    B.insertAdjacentHTML("beforeend", `<p id="emMsg" class="sil-msg ${st.kind}" role="status">${esc(st.msg)}</p>`);
    const s2 = B.querySelector(".em-w"), l2 = B.querySelector(".em-l"); if (s2) s2.scrollTop = y; if (l2) l2.scrollTop = y2; if (st.W.length && !st.busy) pvGo();
  }
  async function place() {
    if (st.busy) return; const t = T(); st.busy = true; st.stop = false; st.f = 0; say(t.work(0, st.P.length)); render(); const ids = [], warn = {}; let I = null, mk = 0, mkErr = "";
    const rest = (n) => { st.f = n; const b = $("#emBody .sil-prog b"); if (b) b.style.width = Math.round(n * 100) + "%"; return new Promise((r) => setTimeout(r, 10)); };
    try {
      I = JSON.parse(await host("sbinfo")); if (st.src && I.id !== st.src) { const e = new Error(); e.code = "SB_SEQ"; throw e; }
      if (st.placed) { await host("sbclear", { id: st.placed.id, ids: st.placed.ids }); st.placed = null; }
      try { await document.fonts.load("900 20px Hakimi", "ığşAB"); } catch (e) { }
      const R = list(I.end), M = R.filter((r) => MARKS[r.st]), all = R.length + M.length; let n = 0; if (!R.length) { const e = new Error(); e.code = "SB_NOLINE"; throw e; }
      const big = R.some((r) => box(r.t, I.w, I.h, r.st).wp > 1920 * 0.97) ? "_4k" : "", s0 = R[0].s, e0 = R[R.length - 1].e, vi = +(await host("sbtrack", { id: I.id, s: s0, e: e0, vi: -1 })), man = {};
      for (const r of R) {
        if (st.stop) break; await rest(n / all); say(t.work(++n, all)); const q = box(r.t, I.w, I.h, r.st), bx = r.st === "box", key = "text_caption" + (bx ? "_box" : "") + big; man[key] = man[key] || JSON.parse(await host("man", { key }));
        const w = root.FluxMgtLib.mapCx({ cat: "text", id: "caption", cx: Object.assign({ txt: r.t, col: colOf(r.st), font: isHand(r.st) ? st.hand.ps : "ZTHakimi-Black" }, bx ? { boxCol: acc() } : {}), fields: [], man: man[key] }).w.concat(bx ? man[key].props.filter((x) => ({ bop: 1, bxp: 1, bxr: 1 })[x.r]).map((x) => ({ n: x.n, a: "n", v: { bop: 100, bxp: BXP, bxr: 0 }[x.r], key: x.r })) : []);
        const x = JSON.parse(await host("emput", { id: I.id, key, vi, s: r.s, e: r.e, x: q.x, y: q.y, sz: q.m, wp: q.wp, anim: r.st === "slam" || r.st === "pop" ? r.st : bx ? "pop" : "rise", out: r.out ? 1 : 0, writes: w })); if (x.id) ids.push(x.id); (x.w || []).forEach((c) => { warn[c] = 1; }); if (x.bad) warn.SB_WRITE = 1;
      }
      if (M.length && !st.stop) {
        const D = String(await root.FluxHost.evalScript("Moraj.info()") || ""), X = /^OK\|/.test(D) ? JSON.parse(D.slice(3)) : {}, dir = X.cdir || X.dir || ""; let v2 = -1;
        for (const r of M) {
          if (st.stop) break; await rest(n / all); say(t.work(++n, all)); const q = box(r.t, I.w, I.h, r.st), len = r.e - r.s, b = markBox(r.st, q.tw, q.th, markCol(r.st), len, q.u);
          try {
            const c = await root.PRCLIP.render("emph", r.st, b.P, { W: b.W, H: b.H, fps: I.fps || 25, dur: b.P.len, dir, fmt: "mov" }); if (c.err) throw new Error(c.err);
            if (v2 < 0) v2 = +(await host("sbtrack", { id: I.id, s: s0, e: e0, vi: -1 })); ids.push(JSON.parse(await host("emclip", { id: I.id, path: c.path, vi: v2, not: vi, s: r.s, e: r.e, x: q.x, y: q.y, out: r.out ? 1 : 0 })).id);
          } catch (e) { mk++; mkErr = mkErr || (e.code ? e.code + (e.detail ? " " + e.detail : "") : String(e.message || e)); }
        }
      }
      st.placed = { id: I.id, ids }; const k = Object.keys(warn).map((c) => t.err[c] || LG().sb.err[c] || "").filter(Boolean).concat(mk ? [t.mark(mk, mkErr)] : []); say(st.stop ? t.stopped : t.done(R.length) + (k.length ? " " + k.join(" ") : ""), k.length ? "err" : "ok");
    } catch (e) { if (ids.length) st.placed = { id: I.id, ids }; say(errT(e), "err"); }
    st.busy = false; render();
  }
  async function undo() { try { const n = +(await host("sbclear", { id: st.placed.id, ids: st.placed.ids })); st.placed = null; say(T().undone(n), "ok"); } catch (e) { say(errT(e), "err"); } render(); }
  function build() {
    if ($("#emModal")) return; const M = document.createElement("div"); M.className = "modal og sil em"; M.id = "emModal"; M.hidden = true;
    M.innerHTML = `<div class="sheet og-sheet" role="dialog" aria-modal="true" aria-labelledby="emT"><div class="og-head"><h2 id="emT"></h2><button class="og-x" id="emX" aria-label="close"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div><p class="sub" id="emSub"></p><div class="og-body" id="emBody"></div></div>`; document.body.appendChild(M);
    M.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (e.target === M || (b && b.id === "emX")) { close(); return; } if (!b) return; if (b.id === "emStop") { st.stop = true; return; } if (st.busy) return; const d = b.dataset;
      if (d.w) { toggle(+d.w); render(); } else if (b.id === "emMix") { const U = {}; units(st.W).forEach((u) => { U[u.a] = u.kind; }); dress(st.P.map((p) => Object.assign(p, { kind: U[p.a] || "word" })), st.W); st.P.forEach((p) => { delete p.kind; }); render(); } else if (b.id === "emPlain") { st.P.forEach((p) => { p.st = "rise"; }); render(); } else if (b.id === "emFonts") { if (root.FluxFonts) root.FluxFonts.open(); } else if (d.x) { st.P.splice(+d.x, 1); render(); } else if (d.go) host("sbgo", { id: st.src, t: st.W[st.P[+d.go].a].s }).catch((er) => say(errT(er), "err"));
      else if (b.parentNode.dataset.g) { const k = b.parentNode.dataset.g; O[k] = k === "pos" ? d.v : +d.v; save(); if (k === "gap") auto(); render(); }
      else if (b.id === "emGo") place(); else if (b.id === "emUndo") undo(); else if (b.id === "emSubs") { close(); const c = $("#toolGrid [data-tool=subs]"); if (c) c.click(); }
    });
    M.addEventListener("input", (e) => { const r = e.target.closest(".em-r"); if (r && e.target.type === "text") { st.P[+r.dataset.k].t = e.target.value; pvGo(+r.dataset.k); } if (e.target.dataset.c) { O[e.target.dataset.c] = e.target.value; save(); } });
    M.addEventListener("change", (e) => { const r = e.target.closest(".em-r"); if (r && e.target.tagName === "SELECT") { st.P[+r.dataset.k].st = e.target.value; const k = +r.dataset.k; render(); pvGo(k); const q = $(`.em-r[data-k="${k}"] select`); if (q) q.focus(); } if (e.target.id === "emUp") { O.upper = e.target.checked; save(); pvGo(); } });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !M.hidden) close(); });
  }
  function close() { $("#emModal").hidden = true; }
  function open() { build(); $("#emModal").hidden = false; if (!st.hand) findHand().then((h) => { st.hand = h; if (h && !$("#emModal").hidden && !st.busy) render(); }); if (st.busy) return; const W = words(), k = W.map((w) => w.w + w.s).join("|"); say(""); if (k !== st.k) { st.k = k; st.W = W; st.src = (SB().st.seq && SB().st.seq.id) || ""; auto(); } render(); }
  Object.assign(API, { open, close, st, O, box, list, pvDraw });
})(typeof window !== "undefined" ? window : this);
