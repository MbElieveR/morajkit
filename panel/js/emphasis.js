/* FLUX v6.8 — Otomatik Vurgu (Premiere Pro). Altyazı aracının yazıya döktüğü sözler tek tek vurgulanır: her kelime (ya da "3 milyon" gibi küçük öbek)
 * söylendiği anda ayrı bir yazı olur. Yazı: keskin altyazı şablonu (assets/subs, jsx/prtools.jsx "emput"), hızlı Premiere keyframe'iyle gelir.
 * Görünüm "phrase": söz kısa cümlelere bölünür, satırlar söylendikçe alt alta gelir; anahtar söz şerif / el yazısı fontla büyür (phrases / linesOf / planG).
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
  const MARKS = { ring: 1, frame: 1, line: 1, strike: 1, rule: 1 }, DECO = ["hand", "ring", "serif", "line", "frame", "serifl", "box"], MK = (s) => (s === "serifl" ? "rule" : MARKS[s] ? s : "");
  /** Stil dağıtımı: çoğu kelime düz yazı; her üç kelimede bir süs. Olumsuz söz hep üstü çizili. Çok hızlı söylenen kelime süslenmez, uzun yazı daireye girmez. */
  function dress(U, W) {
    let last = -9, d = 0, n = 0, kn = 0; U.forEach((u, i) => {
      const nx = U[i + 1], len = (nx ? W[nx.a].s : W[u.b].e + 1) - W[u.a].s, long = u.t.length > 15, free = i - last > 1; let s = "";
      if (u.kind === "neg") s = "strike"; else if (len >= 0.45 && free) {
        if (u.kind === "num") s = n++ % 2 ? "ring" : "slam"; else if (u.kind === "key") s = kn++ % 2 ? "box" : "ring"; else if (u.kind === "name") s = "frame"; else if (i - last > 2) s = DECO[d++ % DECO.length];
      }
      if (long && (s === "ring" || s === "hand" || s === "serif" || s === "serifl")) s = "line"; u.st = s || (u.kind === "word" ? "rise" : "pop"); if (s) last = i;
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
  // ---------------- Cümle görünümü ----------------
  const ADJ = /^(doğru|yeni|güçlü|büyük|küçük|iyi|güzel|özel|kaliteli|gerçek|profesyonel|hızlı|kolay|güvenli|modern|en|tek|ilk|son|yüksek|düşük|uygun|sağlam|hayalinizdeki|hayalindeki|kendi|farklı|mutlu|başarılı|uzun|kısa|önemli)$/, COND = /s[ae](n[ıi]z|m|n|k|l[ae]r)?$/, ACT = (k) => VERB.test(k) || (COND.test(k) && k.length > 5) || /m[ae]k$/.test(k);
  /** W -> [{a, b, h: [a, b] | null, kind}]: 2-9 kelimelik söz öbekleri (noktalama, duraklama, bağlaç) ve öbeğin anahtar sözü */
  function phrases(W) {
    const N = W.length, G = [], K = W.map((x) => low(bare(x.w))), pause = (i) => (i + 1 < N ? W[i + 1].s - W[i].e : 9), len = (a, b) => text(W, a, b).length; let a = 0;
    for (let i = 0; i < N; i++) if (i === N - 1 || END.test(W[i].w) || pause(i) > 0.45) { G.push([a, i, /[.!?…]["”’)]*$/.test(W[i].w) || pause(i) > 0.7]); a = i + 1; }
    for (let i = 0; i < G.length - 1; i++) { const x = G[i], y = G[i + 1], n = y[1] - x[0] + 1; if (!x[2] && (x[1] - x[0] < 2 || y[1] - y[0] < 1) && n <= 9 && len(x[0], y[1]) <= 66) { G.splice(i, 2, [x[0], y[1], y[2]]); i--; } }
    const JOIN = /^(ve|veya|ya|ama|fakat|ancak|çünkü|ile|için|gibi|kadar|diye|ki)$/, S = [];
    const cut = (x, y) => { if (y - x + 1 <= 9 && len(x, y) <= 66) { S.push([x, y]); return; } let best = -1, bv = -9; for (let i = x + 1; i < y - 1; i++) { const v = -Math.abs((i - x + 1) / (y - x + 1) - 0.5) * 6 + Math.min(0.4, Math.max(0, pause(i))) * 5 + (/^(ve|veya|ama|fakat|ancak|çünkü)$/.test(K[i + 1]) ? 1.5 : JOIN.test(K[i + 1]) ? -2 : 0) + (JOIN.test(K[i]) && !/^(ile|için|gibi|kadar|diye)$/.test(K[i]) ? -2 : 0) + (VERB.test(K[i]) ? 0.6 : 0); if (v > bv) { bv = v; best = i; } } if (best < 0) { S.push([x, y]); return; } cut(x, best); cut(best + 1, y); };
    G.forEach((g) => cut(g[0], g[1])); const U = units(W);
    return S.map(([x, y]) => {
      const C = U.filter((u) => u.a >= x && u.b <= y).map((u) => ({ a: u.a, b: u.b, kind: u.kind, v: u.v - (u.kind === "word" && ACT(K[u.a]) ? 1.2 : 0) + (u.b > u.a && u.kind === "word" ? 0.8 : 0) })), ok = (i) => !STOP.has(K[i]) && !ACT(K[i]) && K[i].length > 1;
      for (let i = x; i < y; i++) if (ADJ.test(K[i]) && !END.test(W[i].w) && ok(i + 1) && len(i, i + 1) <= 20) C.push({ a: i, b: i + 1, kind: "word", v: 3.2, pair: 1 }); // "doğru ekiple", "yeni nesil"
      C.sort((p, q) => q.v - p.v || p.a - q.a); const c = C[0]; if (!c) return { a: x, b: y, h: null, kind: "" }; let p = c.a, q = c.b;
      if (c.kind !== "neg" && c.kind !== "num" && p === q && !ACT(K[p])) { const L = U.find((u) => u.b === p - 1), free = L && L.a === L.b && L.kind !== "neg" && L.kind !== "num"; if (p > x && free && ok(p - 1) && !END.test(W[p - 1].w) && len(p - 1, q) <= 17) p--; }
      if (c.kind === "neg" && q > p && !STOP.has(K[p])) q = p; // "pahalı değil": yalnız "pahalı" çizilir
      return { a: x, b: y, h: [p, q], kind: c.kind };
    });
  }
  const HERO = ["serifl", "hand", "serif", "slam"];
  /** Öbeğin satırları: [{a, b, st, t}] yukarıdan aşağı. n: sıra (stiller dönüşür) */
  function linesOf(W, g, n) {
    const L = [], add = (x, y, st) => { if (y < x) return; const t = text(W, x, y); if (t.length > 31 && y > x) { let m = x, b = 1e9; for (let i = x; i < y; i++) { const d = Math.abs(text(W, x, i).length - text(W, i + 1, y).length); if (d < b) { b = d; m = i; } } L.push({ a: x, b: m, st: st === "tint" ? "bold" : st, t: text(W, x, m) }, { a: m + 1, b: y, st, t: text(W, m + 1, y) }); } else if (t) L.push({ a: x, b: y, st, t }); };
    if (!g.h) { add(g.a, g.b, "thin"); return L; } const hs = g.st || (g.kind === "neg" ? "strike" : g.kind === "num" ? "slam" : HERO[n % HERO.length]);
    if (!(g.h[0] === g.a + 1 && /^(ve|veya)$/.test(low(bare(W[g.a].w))))) add(g.a, g.h[0] - 1, "thin"); L.push({ a: g.h[0], b: g.h[1], st: hs, t: text(W, g.h[0], g.h[1]), hero: 1 }); add(g.h[1] + 1, g.b, n % 2 ? "bold" : "tint"); return L;
  }
  /** G: [[{k, t, st, s, e, hero}]] -> her satır kendi sözünde gelir, öbek birlikte biter; öbekler üst üste binmez */
  function planG(G, o) {
    const hold = (o && o.hold) || 0.7, end = (o && o.end) || Infinity, R = []; let p = 0;
    G = G.filter((g) => g.length && g[0].s < end - 0.2); G.forEach((g, i) => {
      const s0 = Math.max(0, g[0].s - LEAD, p), nx = G[i + 1] ? Math.max(s0 + 0.5, G[i + 1][0].s - LEAD) : end, le = Math.max(g[g.length - 1].e, s0 + 0.4), out = !(nx - le < 0.9), e = Math.min(end, out ? Math.min(nx, le + hold) : nx); let q = s0;
      g.forEach((x, j) => { q = j ? Math.min(Math.max(q + 0.06, x.s - LEAD), Math.max(q + 0.06, e - 0.3)) : s0; R.push(Object.assign({}, x, { s: q, at: x.s, e, out, g: i, row: j, rows: g })); }); p = e;
    });
    return R.filter((x) => x.e - x.s > 0.1);
  }
  // ---------------- Çizilen işaret (PRV_R.emph). Klip yalnız işaret boyundadır; P: w, h yazının klibe oranı, lw çizgi kalınlığı (px), len süre ----------------
  const PADX = { ring: 0.62, frame: 0.42, line: 0.1, strike: 0.22, rule: 0 }, PADY = { ring: 0.36, frame: 0.24, line: 0.25, strike: 0, rule: 0 };
  /** Yazının piksel boyundan işaret klibinin ayarı */
  function markBox(id, tw, th, col, len, u) {
    if (id === "rule") { const W = Math.ceil((tw + 16) / 8) * 8, H = 24; return { W, H, P: { w: +(tw / W).toFixed(4), h: 0.5, lw: +Math.max(2, 3 * u).toFixed(1), col, len: +len.toFixed(2) } }; }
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
      else for (let i = 0; i <= 60; i++) { const z = i / 60; pts.push(id === "rule" ? [cx + (z - 0.5) * w, cy] : id === "line" ? [cx + (z - 0.5) * 2 * px, cy + h * 0.62 - Math.sin(z * Math.PI) * h * 0.06 + (0.5 - z) * h * 0.05] : [cx + (z - 0.5) * 2 * px, cy + h * 0.02 + (0.5 - z) * h * 0.1]); }
      const n = q * (pts.length - 1), k = Math.floor(n); g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i <= k; i++) g.lineTo(pts[i][0], pts[i][1]);
      if (k < pts.length - 1) g.lineTo(pts[k][0] + (pts[k + 1][0] - pts[k][0]) * (n - k), pts[k][1] + (pts[k + 1][1] - pts[k][1]) * (n - k)); else if (id === "frame") g.closePath(); g.stroke();
    } };
  }
  const API = { units, suggest, dress, plan, phrases, linesOf, planG, text, mark, markBox, LEAD, MARKS };
  if (typeof document === "undefined") { module.exports = API; return; }
  root.FluxEmph = API; (root.PRV_R = root.PRV_R || {}).emph = mark;

  // ---------------- Pencere ----------------
  const $ = (s, r) => (r || document).querySelector(s), esc = (x) => String(x === undefined || x === null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const LG = () => root.I18N[document.documentElement.lang === "en" ? "en" : "tr"], T = () => LG().emph, SB = () => root.FluxSubs, IO = () => SB().io, host = (o, a) => IO().host(o, a);
  const ST = ["rise", "pop", "slam", "hand", "serif", "serifl", "box", "ring", "frame", "line", "strike"], SP = ["thin", "bold", "tint", "serif", "serifl", "hand", "slam", "line", "strike"], PH = () => O.mode === "phrase", RED = "#FF3B30", UN = 55, BXP = 16;
  const KEY = "flux.emph2", O = { mode: "word", gap: 0, sz: 2.2, pos: "low", upper: true, acc: "#ACDB3C", col: "#FFFFFF" }; try { Object.assign(O, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch (e) { } }, acc = () => O.acc;
  const st = { W: [], P: [], busy: false, stop: false, msg: "", kind: "", placed: null, f: 0, src: "", hand: null, serif: null, fonts: 0 };
  const say = (m, k) => { st.msg = m || ""; st.kind = k || ""; const e = $("#emMsg"); if (e) { e.textContent = st.msg; e.className = "sil-msg " + st.kind; } };
  const errT = (e) => (T().err[e.code] || IO().errOf(e));
  function words() { const A = root.FluxASR; let W = []; SB().st.L.forEach((l) => { W = W.concat(A.wordsFrom(l)); }); return W.filter((x) => String(x.w).trim()); }
  const rowsP = (g, n) => linesOf(st.W, g, n).map((l) => Object.assign(l, { g: n }));
  function auto() {
    if (PH()) { st.G = phrases(st.W); st.P = st.G.reduce((a, g, n) => a.concat(rowsP(g, n)), []); return; }
    st.P = dress(suggest(st.W, { gap: O.gap }), st.W).map((u) => ({ a: u.a, b: u.b, st: u.st, t: u.t }));
  }
  function toggle(i) {
    if (PH()) { // dokunulan söz cümlenin büyük sözü olur; yeniden dokununca düz satıra döner
      const n = st.G.findIndex((g) => i >= g.a && i <= g.b), g = st.G[n]; if (!g) return; const on = g.h && i >= g.h[0] && i <= g.h[1] && st.P.some((p) => p.g === n); g.h = on ? null : [i, i]; g.kind = ""; g.st = "";
      st.P = st.P.filter((p) => p.g !== n).concat(rowsP(g, n)).sort((x, y) => x.a - y.a); return;
    }
    const k = st.P.findIndex((p) => i >= p.a && i <= p.b); if (k >= 0) { st.P.splice(k, 1); return; } // her kelime kendi vurgusudur; yandakine eklenmez
    st.P.push({ a: i, b: i, st: "rise", t: text(st.W, i, i) }); st.P.sort((x, y) => x.a - y.a);
  }
  // El yazısı ve şerif: kurulu olan ilk yazı tipi [PostScript adı, boy çarpanı, dosya adı kalıbı]. Önce kullanıcının kendi fontu, yoksa FLUX'ınki
  const HANDS = [["BeneaththeSilenceTR-Regular", 1.55, /beneath/i], ["VujahdayScript-Regular", 1.45, /vujahday/i], ["KaushanScript-Regular", 1.1, /kaushan/i]];
  const SERIFS = [["BakeryMegals-Italic", 1.18, /bakery/i], ["BakeryMegals", 1.18, /bakery/i], ["InstrumentSerif-Italic", 1.3, /instrument/i], ["Gloock-Regular", 1.08, /gloock/i]];
  async function findFont(L, fam) {
    let D = {}; try { D = root.FluxFonts && root.FluxFonts.locate ? root.FluxFonts.locate(L.map((h) => h[2])) : {}; } catch (e) { }
    for (const h of L) { // Chromium yalnız kullanıcıya kurulan ya da yeni kurulan fontu görmeyebilir: dosyanın kendisi de yüklenir
      for (const src of [() => `local("${h[0]}")`, () => (D[h[0]] ? D[h[0]]() : null)]) { try { const v = src(); if (!v) continue; const f = new FontFace(fam, v); await f.load(); document.fonts.add(f); return { ps: h[0], k: h[1], f }; } catch (e) { } }
    }
    return null;
  }
  async function findFonts() { for (const [k, L, fam] of [["hand", HANDS, "emHand"], ["serif", SERIFS, "emSerif"]]) { const h = await findFont(L, fam), o = st[k]; if (o && o.f) { try { document.fonts.delete(o.f); } catch (e) { } } st[k] = h; } }
  const isHand = (s) => s === "hand" && !!st.hand, isSerif = (s) => (s === "serif" || s === "serifl") && !!st.serif, soft = (s) => isHand(s) || isSerif(s), fOf = (s) => (isHand(s) ? st.hand : isSerif(s) ? st.serif : null);
  const show = (p) => (O.upper && !PH() && !soft(p.st) ? p.t.trim().toLocaleUpperCase(TR) : p.t.trim());
  const cv = document.createElement("canvas").getContext("2d"), fcss = (s, px) => (isHand(s) ? `400 ${px}px emHand` : isSerif(s) ? `400 ${px}px emSerif` : `${s === "thin" ? 500 : s === "bold" || s === "tint" ? 700 : 900} ${px}px Hakimi, sans-serif`);
  const psOf = (s) => (fOf(s) ? fOf(s).ps : s === "thin" ? "ZTHakimi-Medium" : s === "bold" || s === "tint" ? "ZTHakimi-Bold" : "ZTHakimi-Black"), isBox = (s) => s === "box" || s === "tint";
  const YS = () => (O.pos === "top" ? 0.2 : O.pos === "low" ? 0.72 : 0.47), BL = (s) => (soft(s) ? 0.25 : 0.35); // BL: yazı ortasından taban çizgisine (boy oranı)
  // Yazının yeri ve boyu (px, sekansta). İşaretli yazı kenarda yer bırakır; sığmayan küçülür. m1: istenen boy çarpanı
  function box(tx, w, h, s, m1) {
    const u = Math.min(w, h) / 1080; cv.font = fcss(s, 100); const em = cv.measureText(tx).width / 100, m0 = (m1 || O.sz) * (fOf(s) ? fOf(s).k : 1), pad = isBox(s) ? 2 * BXP / UN : MK(s) ? 2.6 * PADX[MK(s)] : 0, m = Math.min(m0, 0.86 * w / Math.max(0.5, (em + pad) * UN * u)), th = UN * u * m;
    return { m, tw: em * th, th, x: 0.5, y: YS(), u, wp: (em * UN + (isBox(s) ? 2 * BXP : 0)) * u * m };
  }
  const HK = (s) => (isHand(s) ? 1.9 : isSerif(s) ? 1.7 : s === "strike" || s === "slam" || s === "line" ? 1.45 : 1), LH = (s, q) => (isBox(s) ? (52 + 1.3 * BXP) * q.u * q.m + 10 * q.u : q.th * (isHand(s) ? 1.3 : isSerif(s) ? 1.16 : 1.2) + (s === "serifl" ? 14 * q.u : 0));
  /** Satırın yeri. Cümle görünümünde öbeğin bütün satırları birlikte dizilir, sonradan kaymaz */
  function qOf(r, w, h) {
    if (!r.rows) { const q = box(r.t, w, h, r.st); if (r.st === "serifl") q.rule = { y: q.y + (BL(r.st) * q.th + 0.3 * q.th) / h, w: q.tw * 1.02 }; return q; }
    const Q = r.rows.map((x) => box(x.t, w, h, x.st, O.sz * 0.52 * HK(x.st))), Hs = r.rows.map((x, i) => LH(x.st, Q[i])), T0 = Hs.reduce((a, b) => a + b, 0), top = Math.max(0.07 * h, Math.min(0.88 * h - T0, YS() * h - T0 / 2)); let y = top;
    Q.forEach((q, i) => { q.y = (y + (Hs[i] - (r.rows[i].st === "serifl" ? 14 * q.u : 0)) / 2) / h; y += Hs[i]; if (r.rows[i].st === "serifl") q.rule = { y: (y - 9 * q.u) / h, w: Math.min(0.86 * w, Math.max.apply(null, Q.map((z) => z.wp)) * 1.02) }; });
    return Q[r.row];
  }
  const colOf = (s) => (s === "slam" || s === "hand" || s === "serif" || s === "serifl" ? acc() : s === "box" ? (lum(acc()) ? "#111212" : "#FFFFFF") : O.col), lum = (h) => { const n = parseInt(h.slice(1), 16) || 0; return (n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11 > 130; }, markCol = (s) => (s === "strike" ? RED : acc());
  const TINT = { col: "#8C9296", op: 42, r: 10 }, mkBox = (r, q, len) => (r.st === "serifl" ? markBox("rule", q.rule.w, 10, markCol(r.st), len, q.u) : markBox(r.st, q.tw, q.th, markCol(r.st), len, q.u)), mkY = (r, q) => (r.st === "serifl" ? q.rule.y : q.y);
  function list(end) {
    const L = st.P.map((p, k) => ({ k, t: show(p), st: p.st, s: st.W[p.a].s, e: st.W[p.b].e, g: p.g })).filter((x) => x.t); if (!PH()) return plan(L, { end });
    const G = []; L.forEach((x) => { const l = G[G.length - 1]; if (l && l[0].g === x.g) l.push(x); else G.push([x]); }); return planG(G, { end });
  }

  // ---------------- Önizleme: vurgular konuşma hızında oynar ----------------
  const pv = { raf: 0, t0: 0, R: [], T: 0, one: -1 };
  function pvDraw(g, W, H, r, t) {
    const q = qOf(r, W, H), L = r.e - r.s, d = Math.min(0.22, L / 3), z = Math.max(0, Math.min(1, t / d)), k = 1 - Math.pow(1 - z, 3), out = r.out ? Math.max(0, Math.min(1, (L - t) / 0.2)) : 1, w = isHand(r.st); g.save(); g.globalAlpha = (w ? 1 : Math.min(1, z * 2)) * out; g.translate(q.x * W, q.y * H + (/^(rise|serifl?|thin|bold|tint|line|strike)$/.test(r.st) ? (1 - k) * 24 * q.u : 0));
    const s = r.st === "slam" ? 1.6 - 0.6 * k : r.st === "pop" || r.st === "box" ? (z < 0.65 ? 0.7 + 0.36 * z / 0.65 : 1.06 - 0.06 * (z - 0.65) / 0.35) : 1; g.save(); g.scale(s, s);
    if (w) { const D = Math.min(0.55, L * 0.6), x = 1 - Math.pow(1 - Math.max(0, Math.min(1, t / D)), 1.6); g.beginPath(); g.rect(-q.tw * 0.62, -q.th * 1.5, q.tw * 1.24 * x, q.th * 3); g.clip(); } // yazılarak gelir
    if (isBox(r.st)) { g.save(); if (r.st === "tint") g.globalAlpha *= TINT.op / 100; g.fillStyle = r.st === "tint" ? TINT.col : acc(); const bw = q.wp, bh = (52 + 1.3 * BXP) * q.u * q.m; const rr = r.st === "tint" ? TINT.r * q.u * q.m : 0; g.beginPath(); g.moveTo(rr - bw / 2, -bh / 2); [[1, -1], [1, 1], [-1, 1], [-1, -1]].forEach(([x, y], i) => { const n = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i]; g.arcTo(x * bw / 2, y * bh / 2, n[0] * bw / 2, n[1] * bh / 2, rr); }); g.closePath(); g.fill(); g.restore(); }
    g.font = fcss(r.st, q.th); g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = colOf(r.st); g.fillText(r.t, 0, q.th * BL(r.st)); g.restore();
    if (MK(r.st)) { const b = mkBox(r, q, L); g.translate(-b.W / 2, -b.H / 2 + (mkY(r, q) - q.y) * H); mark(MK(r.st), b.P).draw(g, t, { W: b.W, H: b.H, dur: L }); } g.restore();
  }
  function pvTick(now) {
    const c = $("#emPv"); if (!c || $("#emModal").hidden || st.busy) { pv.raf = 0; return; } pv.raf = requestAnimationFrame(pvTick); if (now - (pv.last || 0) < 30) return; pv.last = now; const R = pv.R; if (!R.length) return;
    const s = SB().st.seq || {}, W = s.w > 2 ? s.w : 1920, H = s.h > 2 ? s.h : 1080, cw = c.clientWidth, dp = window.devicePixelRatio || 1, ch = c.clientHeight || 150; if (c.width !== Math.round(cw * dp) || c.height !== Math.round(ch * dp)) { c.width = Math.round(cw * dp); c.height = Math.round(ch * dp); }
    const t0 = (now - pv.t0) / 1000, one = pv.one >= 0 ? R.find((x) => x.k === pv.one) : null; if (pv.one >= 0 && !one) { pv.one = -1; return; } const lo = one ? (one.rows ? R.find((x) => x.g === one.g).s : one.s) : R[0].s, hi = one ? one.e : R[R.length - 1].e, t = lo + t0 % (hi - lo + (one ? 0.4 : 0.8)), V = R.filter((x) => t >= x.s && t < x.e && (!one || one.rows || x === one));
    const g = c.getContext("2d"), f = Math.min(c.width / W, c.height / (UN * Math.min(W, H) / 1080 * O.sz * (PH() ? 3.7 : 2.6))); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
    if (!V.length) return; let y = YS() * H; if (PH()) { const A = V[0].rows.map((x, i) => qOf({ rows: V[0].rows, row: i, t: x.t, st: x.st }, W, H).y); y = (A[0] + A[A.length - 1]) / 2 * H; } g.setTransform(f, 0, 0, f, (c.width - W * f) / 2, c.height / 2 - y * f); V.forEach((x) => pvDraw(g, W, H, x, t - x.s));
  }
  function pvGo(k) { pv.R = list(Infinity); pv.one = k === undefined ? -1 : k; pv.t0 = performance.now(); if (!pv.raf) pv.raf = requestAnimationFrame(pvTick); }

  const NM = (ps) => ps.replace(/-(Regular|Italic)$/, "").replace(/TR$/, " TR").replace(/([a-z])([A-Z])/g, "$1 $2").replace("Beneaththe", "Beneath the");
  const mm = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"), seg = (k, L) => `<div class="seg" data-g="${k}">${L.map(([v, n]) => `<button data-v="${v}" class="${String(O[k]) === String(v) ? "on" : ""}">${esc(n)}</button>`).join("")}</div>`;
  function render() {
    const B = $("#emBody"); if (!B) return; const t = T(), sc = B.querySelector(".em-w"), y = sc ? sc.scrollTop : 0, ls = B.querySelector(".em-l"), y2 = ls ? ls.scrollTop : 0; $("#emT").textContent = t.t; $("#emSub").textContent = t.sub;
    if (!st.W.length) B.innerHTML = `<p class="sil-stat">${esc(t.need)}</p><div class="sil-foot"><button class="btn primary" id="emSubs">${esc(t.goSubs)}</button></div>`;
    else {
      const on = {}; st.P.forEach((p) => { for (let i = p.a; i <= p.b; i++) on[i] = (PH() && !p.hero ? "off" : p.st) + (i < p.b ? " j" : ""); });
      B.innerHTML = `<canvas id="emPv" class="em-pv ${PH() ? "big" : ""}" role="img" aria-label="${esc(t.pv)}"></canvas><div class="sil-row"><span>${esc(t.mode)}</span>${seg("mode", [["word", t.mWord], ["phrase", t.mPhr]])}</div>${PH() ? "" : `<div class="sil-row"><span>${esc(t.dens)}</span>${seg("gap", [[0, t.every], [1.6, t.many], [5, t.few]])}</div>`}
        <small>${esc(PH() ? t.hintP : t.hint)}</small><div class="em-w">${st.W.map((w, i) => `<button data-w="${i}" class="${on[i] && on[i].indexOf("off") ? "on s-" + on[i] : ""}">${esc(w.w)}</button>`).join(" ")}</div>
        <div class="em-l">${st.P.map((p, k) => `<div class="em-r ${PH() && k && st.P[k - 1].g !== p.g ? "new" : ""}" data-k="${k}"><button class="em-go" data-go="${k}">${mm(st.W[p.a].s)}</button><input type="text" value="${esc(p.t)}" aria-label="${esc(t.word)}"><select aria-label="${esc(t.style)}">${(PH() ? SP : ST).map((s) => `<option value="${s}" ${s === p.st ? "selected" : ""}>${esc(t.s[s])}</option>`).join("")}</select><button class="em-x" data-x="${k}" aria-label="${esc(t.del)}">×</button></div>`).join("")}</div>
        <div class="em-mix"><button class="link" id="emMix">${esc(t.mix)}</button><button class="link" id="emPlain">${esc(t.plain)}</button></div>
        ${st.fonts ? `<div class="em-note">${esc(st.hand && st.serif ? t.fUse(NM(st.hand.ps), NM(st.serif.ps)) : t.noHand)}<div class="em-mix">${st.hand && st.serif ? "" : `<button class="link" id="emInst">${esc(t.inst)}</button>`}${st.hand && st.serif && !/Vujahday|Kaushan/.test(st.hand.ps) && /Bakery/.test(st.serif.ps) ? "" : `<button class="link" id="emMine">${esc(t.mine)}</button>`}</div></div>` : ""}
        <div class="sil-row"><span>${esc(t.size)}</span>${seg("sz", [[1.6, "S"], [2.2, "M"], [3, "L"]])}</div><div class="sil-row"><span>${esc(t.pos)}</span>${seg("pos", [["top", t.top], ["mid", t.center], ["low", t.low]])}</div>
        <div class="sil-row"><span>${esc(t.cols)}</span><span class="em-c"><input type="color" data-c="col" value="${esc(O.col)}" aria-label="${esc(t.ctx)}"><input type="color" data-c="acc" value="${esc(acc())}" aria-label="${esc(t.cacc)}"></span></div>
        ${PH() ? "" : `<label class="sil-tr"><input type="checkbox" id="emUp" ${O.upper ? "checked" : ""}>${esc(t.upper)}</label>`}
        <div class="sil-prog" ${st.busy ? "" : "hidden"}><i><b style="width:${Math.round(st.f * 100)}%"></b></i></div>
        <div class="sil-foot">${st.busy ? `<button class="btn" id="emStop">${esc(t.stop)}</button>` : `<button class="btn primary" id="emGo" ${st.P.length ? "" : "disabled"}>${esc((PH() ? t.goP : t.go)(PH() ? new Set(st.P.map((p) => p.g)).size : st.P.length))}</button>${st.placed ? `<button class="btn" id="emUndo">${esc(t.undo)}</button>` : ""}`}</div>`;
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
      const R = list(I.end).sort((x, y) => (x.row || 0) - (y.row || 0) || x.s - y.s), M = R.filter((r) => MK(r.st)), all = R.length + M.length; let n = 0; if (!R.length) { const e = new Error(); e.code = "SB_NOLINE"; throw e; }
      const big = R.some((r) => qOf(r, I.w, I.h).wp > 1920 * 0.97) ? "_4k" : "", s0 = Math.min.apply(null, R.map((r) => r.s)), e0 = Math.max.apply(null, R.map((r) => r.e)), man = {}; let vi = -1, row = -1;
      for (const r of R) {
        if (st.stop) break; if ((r.row || 0) !== row) { row = r.row || 0; vi = +(await host("sbtrack", { id: I.id, s: s0, e: e0, vi: -1 })); } await rest(n / all); say(t.work(++n, all)); const q = qOf(r, I.w, I.h), bx = isBox(r.st), ti = r.st === "tint", key = "text_caption" + (bx ? "_box" : "") + big; man[key] = man[key] || JSON.parse(await host("man", { key }));
        const w = root.FluxMgtLib.mapCx({ cat: "text", id: "caption", cx: Object.assign({ txt: r.t, col: colOf(r.st), font: psOf(r.st) }, bx ? { boxCol: ti ? TINT.col : acc() } : {}), fields: [], man: man[key] }).w.concat(bx ? man[key].props.filter((x) => ({ bop: 1, bxp: 1, bxr: 1 })[x.r]).map((x) => ({ n: x.n, a: "n", v: { bop: ti ? TINT.op : 100, bxp: BXP, bxr: ti ? TINT.r : 0 }[x.r], key: x.r })) : []);
        const x = JSON.parse(await host("emput", { id: I.id, key, vi, s: r.s, e: r.e, x: q.x, y: q.y + (BL(r.st) - 0.35) * q.th / I.h, sz: q.m, wp: q.wp, tw: q.tw, anim: r.st === "slam" || r.st === "pop" ? r.st : isHand(r.st) ? "write" : r.st === "box" ? "pop" : "rise", out: r.out ? 1 : 0, writes: w })); if (x.id) ids.push(x.id); (x.w || []).forEach((c) => { warn[c] = 1; }); if (x.bad) warn.SB_WRITE = 1;
      }
      if (M.length && !st.stop) {
        const D = String(await root.FluxHost.evalScript("Moraj.info()") || ""), X = /^OK\|/.test(D) ? JSON.parse(D.slice(3)) : {}, dir = X.cdir || X.dir || ""; let v2 = -1;
        for (const r of M) {
          if (st.stop) break; await rest(n / all); say(t.work(++n, all)); const q = qOf(r, I.w, I.h), len = r.e - r.s, b = mkBox(r, q, len);
          try {
            const c = await root.PRCLIP.render("emph", MK(r.st), b.P, { W: b.W, H: b.H, fps: I.fps || 25, dur: b.P.len, dir, fmt: "mov" }); if (c.err) throw new Error(c.err);
            if (v2 < 0) v2 = +(await host("sbtrack", { id: I.id, s: s0, e: e0, vi: -1 })); ids.push(JSON.parse(await host("emclip", { id: I.id, path: c.path, vi: v2, not: vi, s: r.s, e: r.e, x: q.x, y: mkY(r, q), out: r.out ? 1 : 0 })).id);
          } catch (e) { mk++; mkErr = mkErr || (e.code ? e.code + (e.detail ? " " + e.detail : "") : String(e.message || e)); }
        }
      }
      st.placed = { id: I.id, ids }; const k = Object.keys(warn).map((c) => t.err[c] || LG().sb.err[c] || "").filter(Boolean).concat(mk ? [t.mark(mk, mkErr)] : []); say(st.stop ? t.stopped : (PH() ? t.doneP(new Set(R.map((r) => r.g)).size) : t.done(R.length)) + (k.length ? " " + k.join(" ") : ""), k.length ? "err" : "ok");
    } catch (e) { if (ids.length) st.placed = { id: I.id, ids }; say(errT(e), "err"); }
    st.busy = false; render();
  }
  async function undo() { try { const n = +(await host("sbclear", { id: st.placed.id, ids: st.placed.ids })); st.placed = null; say(T().undone(n), "ok"); } catch (e) { say(errT(e), "err"); } render(); }
  function build() {
    if ($("#emModal")) return; const M = document.createElement("div"); M.className = "modal og sil em"; M.id = "emModal"; M.hidden = true;
    M.innerHTML = `<div class="sheet og-sheet" role="dialog" aria-modal="true" aria-labelledby="emT"><div class="og-head"><h2 id="emT"></h2><button class="og-x" id="emX" aria-label="close"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div><p class="sub" id="emSub"></p><div class="og-body" id="emBody"></div></div>`; document.body.appendChild(M);
    M.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (e.target === M || (b && b.id === "emX")) { close(); return; } if (!b) return; if (b.id === "emStop") { st.stop = true; return; } if (st.busy) return; const d = b.dataset;
      if (d.w) { toggle(+d.w); render(); } else if (b.id === "emMix" && PH()) { st.mix = (st.mix || 0) + 1; st.P = st.G.reduce((a, g, n) => { g.st = ""; const L = rowsP(g, n + st.mix); L.forEach((l) => { l.g = n; }); return a.concat(L); }, []); render(); } else if (b.id === "emMix") { const U = {}; units(st.W).forEach((u) => { U[u.a] = u.kind; }); dress(st.P.map((p) => Object.assign(p, { kind: U[p.a] || "word" })), st.W); st.P.forEach((p) => { delete p.kind; }); render(); } else if (b.id === "emPlain") { st.P.forEach((p) => { p.st = PH() ? (p.hero ? "bold" : "thin") : "rise"; }); render(); } else if (b.id === "emInst" || b.id === "emMine") fontGo(b.id === "emMine"); else if (d.x) { st.P.splice(+d.x, 1); render(); } else if (d.go) host("sbgo", { id: st.src, t: st.W[st.P[+d.go].a].s }).catch((er) => say(errT(er), "err"));
      else if (b.parentNode.dataset.g) { const k = b.parentNode.dataset.g; O[k] = k === "pos" || k === "mode" ? d.v : +d.v; save(); if (k === "gap" || k === "mode") auto(); render(); }
      else if (b.id === "emGo") place(); else if (b.id === "emUndo") undo(); else if (b.id === "emSubs") { close(); const c = $("#toolGrid [data-tool=subs]"); if (c) c.click(); }
    });
    M.addEventListener("input", (e) => { const r = e.target.closest(".em-r"); if (r && e.target.type === "text") { st.P[+r.dataset.k].t = e.target.value; pvGo(+r.dataset.k); } if (e.target.dataset.c) { O[e.target.dataset.c] = e.target.value; save(); } });
    M.addEventListener("change", (e) => { const r = e.target.closest(".em-r"); if (r && e.target.tagName === "SELECT") { st.P[+r.dataset.k].st = e.target.value; if (PH()) { const p = st.P[+r.dataset.k]; if (p.hero) st.G[p.g].st = p.st; } const k = +r.dataset.k; render(); pvGo(k); const q = $(`.em-r[data-k="${k}"] select`); if (q) q.focus(); } if (e.target.id === "emUp") { O.upper = e.target.checked; save(); pvGo(); } });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !M.hidden) close(); });
  }
  // Font kur: FLUX'ın serbest lisanslı fontları ya da kullanıcının kendi dosyaları
  async function fontGo(own) {
    if (st.busy) return; const t = T(), F = root.FluxFonts; try { const r = own ? await F.pickMine() : await F.installFiles(["ofl_VujahdayScript-Regular.ttf", "ofl_InstrumentSerif-Italic.ttf"]); if (!r) return; await findFonts(); say(r.bad ? t.fBad : t.fOk, r.bad ? "err" : "ok"); } catch (e) { say(t.fBad, "err"); } render();
  }
  function close() { $("#emModal").hidden = true; }
  function open() { build(); $("#emModal").hidden = false; findFonts().then(() => { st.fonts = 1; if (!$("#emModal").hidden && !st.busy) render(); }); if (st.busy) return; const W = words(), k = W.map((w) => w.w + w.s).join("|"); say(""); if (k !== st.k) { st.k = k; st.W = W; st.src = (SB().st.seq && SB().st.seq.id) || ""; auto(); } render(); }
  Object.assign(API, { open, close, st, O, box, qOf, list, pvDraw, findFonts, isHand, isSerif });
})(typeof window !== "undefined" ? window : this);
