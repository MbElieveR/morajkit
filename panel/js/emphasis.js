/* FLUX v6.9 — Otomatik Vurgu (Premiere Pro). Sekansın sesini kendisi dinler (js/subs.js hear); sözler tek tek vurgulanır: her kelime (ya da "3 milyon" gibi küçük öbek)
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
  // ---- Dile bağlı kurallar. LX: o an vurgulanan konuşmanın dili (lang ile seçilir) ----
  const WS = (s) => new Set(s.split(" ")), NO = /$^/, CAP = /^\p{Lu}/u;
  const EAUX = "am is are was were be been being do does did has have had will would can could shall should may might must";
  const LX = {
    tr: { up: (s) => s.toLocaleUpperCase(TR), low: (s) => s.toLocaleLowerCase(TR), STOP, STRONG, NEG, numW, UNIT, BIG: /^(yüzde|yüz|bin|milyon|milyar)$/, ONE: "bir", VERB, not: null, dont: null, CONJ: /^(ve|veya|ama|fakat|ancak|çünkü)$/, JOIN: /^(ve|veya|ya|ama|fakat|ancak|çünkü|ile|için|gibi|kadar|diye|ki)$/, AND: /^(ve|veya)$/ },
    en: { up: (s) => s.toUpperCase(), low: (s) => s.toLowerCase().replace(/[’‘]/g, "'"),
      STOP: WS("a an the and or but nor so yet if then than that this these those there here it its it's he she they we you i i'm i've i'll i'd me my mine your yours our ours their theirs his her hers him them us who whom whose which what when where why how to of in on at by for from with without within into onto over under up down out off about after before between through during across around against toward towards upon as because while until though although since also just very really too quite even still only ever again already maybe perhaps well okay ok yes yeah no not like such some any each every all both few many much more most other another own same get gets got let lets let's go goes going gonna wanna make makes made see says say said know think thing things way lot kind sort actually basically literally anyway um uh " + EAUX + " you're we're they're he's she's that's there's here's what's who's you've we've they've you'll we'll they'll you'd we'd they'd he'll she'll it'll don't doesn't didn't isn't aren't wasn't weren't can't couldn't won't wouldn't shouldn't haven't hasn't hadn't ain't cannot hi hello hey guys everyone plus via etc"),
      STRONG: WS("never always important free now secret secrets critical guarantee guaranteed absolutely definitely incredible amazing real truth first last new best biggest huge record win winning profit lost money opportunity discount sale success successful result results solution problem risk danger dangerous powerful perfect surprise finally exploded changed change difference special exclusive limited today instantly faster easy love key"),
      NEG: WS("wrong mistake mistakes error errors bad worse worst fake lie lies useless boring old outdated harmful failed failure fail expensive impossible"),
      NUM: WS("half zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion"),
      UNIT: /^(percent|dollars?|bucks|euros?|pounds?|lira|cents?|kilos?|kg|grams?|meters?|metres?|km|kilometers?|kilometres?|miles?|feet|foot|inches|years?|months?|days?|weeks?|hours?|minutes?|seconds?|people|times|points?|rooms?|apartments?|homes?|hundred|thousand|million|billion|x)('s)?$/,
      BIG: /^(percent|hundred|thousand|million|billion)$/, ONE: "one", VERB: NO, not: /^(not|isn't|aren't|wasn't|weren't|ain't)$/, dont: /^(don't|won't|can't|never|cannot|stop)$/,
      CONJ: /^(and|or|but|because|so|while|which|that|when|where|if|until|before|after|unless)$/, PREP: /^(to|of|in|on|at|for|with|without|from|by|as|into|over|about|through|than|via|like)$/, AND: /^(and|or)$/,
      HANG: WS("a an the and or but so to of in on at for with without from by as into over about through than via like my your our their his her its this that these those very not no i we you they he she it if when where which who because while it's i'm you're we're they're " + EAUX) }
  };
  LX.en.numW = (w) => isNum(w) || LX.en.NUM.has(w);
  let X = LX.tr; const lang = (l) => { X = l === "en" ? LX.en : LX.tr; return X === LX.en ? "en" : "tr"; }, lowX = (s) => X.low(String(s));
  /** W: [{w, s, e}] -> [{a, b, kind, v, t}]: konuşmadaki her anlamlı kelime ayrı birim. En çok 2 kelime; yalnız sayı öbeği ("3 milyon dolar") 3 olabilir. */
  function units(W) {
    const cnt = {}, N = W.length, B = W.map((x) => bare(x.w)), K = B.map(lowX), cps = [], C = []; K.forEach((k) => { cnt[k] = (cnt[k] || 0) + 1; });
    W.forEach((x, i) => { if (B[i].length > 2) cps.push((x.e - x.s) / B[i].length); }); cps.sort((a, b) => a - b); const med = cps[cps.length >> 1] || 0.08;
    const near = (j) => j + 1 < N && !END.test(W[j].w) && W[j + 1].s - W[j].e < 0.45, real = (i) => !X.STOP.has(K[i]) && K[i].length > 1 && !X.numW(K[i]);
    for (let i = 0; i < N; i++) {
      const k = K[i]; if (!k) continue; let j = i, kind = "", v = 0;
      const cap0 = (q) => CAP.test(B[q]) && q > 0 && !/[.!?…]["”’)]*$/.test(W[q - 1].w);
      if (X.not && near(i) && real(i + 1)) { // "not expensive" -> expensive, üstü çizili; "don't miss" tek öbek; "After Effects" özel ad
        if (X.not.test(k)) { C.push({ a: i, b: i + 1, kind: "neg", v: 4, t: text(W, i + 1, i + 1) }); i++; continue; }
        if (X.dont.test(k)) { C.push({ a: i, b: i + 1, kind: "key", v: k === "never" || k === "stop" ? 3.2 : 2.2, t: text(W, i, i + 1) }); i++; continue; }
        if (X.STOP.has(k) && k !== "i" && cap0(i) && CAP.test(B[i + 1])) { C.push({ a: i, b: i + 1, kind: "name", v: 2.6, t: text(W, i, i + 1) }); i++; continue; }
      }
      if (!X.not && near(i) && K[i + 1] === "değil") { C.push({ a: i, b: i + 1, kind: "neg", v: 4, t: X.STOP.has(k) ? text(W, i, i + 1) : text(W, i, i) }); i++; continue; } // "pahalı değil" -> pahalı, üstü çizili
      if (X.numW(k)) { // sayı öbeği
        while (near(j) && (X.numW(K[j + 1]) || X.UNIT.test(K[j + 1])) && j - i < 2) j++;
        const q = K.slice(i, j + 1); if (q.some(isNum) || j > i && q.some((x) => X.BIG.test(x) || X.UNIT.test(x)) && !(j === i + 1 && k === X.ONE)) { kind = "num"; v = (q.some(isNum) ? 5 : 3.4) + (j > i ? 0.6 : 0); } else continue;
      } else {
        if (!real(i)) continue; const cap = /^\p{Lu}/u.test(B[i]) && i > 0 && !/[.!?…]["”’)]*$/.test(W[i - 1].w);
        if (X.NEG.has(k)) { kind = "neg"; v = 3; } else if (X.STRONG.has(k)) { kind = "key"; v = 3; } else if (cap) { kind = "name"; v = 2.6; if (near(i) && /^\p{Lu}/u.test(B[i + 1])) j++; } else { kind = "word"; v = k.length >= 8 ? 1 : 0.4; }
        if (j === i && kind === "word" && k.length <= 5 && near(i) && real(i + 1) && X.VERB.test(K[i + 1]) && !X.VERB.test(k) && !X.UNIT.test(k) && END.test(W[i + 1].w) && !X.NEG.has(K[i + 1])) j++; // "yön veriyor.": sondaki kısa ad ile fiil ayrılmaz
        if (j === i && kind === "word" && k.length <= 3 && near(i) && real(i + 1) && !X.NEG.has(K[i + 1]) && K[i + 2] !== "değil" && !/^\p{Lu}/u.test(B[i + 1]) && !X.VERB.test(K[i + 1])) j++; // "iş dünyası": tek başına kalan kısa kelime
        if (cnt[k] >= 2 && cnt[k] <= 6) v += 0.7; if (/!$/.test(W[j].w)) v += 0.8; else if (/[.?]$/.test(W[j].w)) v += 0.4;
        if (W[j + 1] && W[j + 1].s - W[j].e > 0.35) v += 0.7; if ((W[i].e - W[i].s) / Math.max(1, B[i].length) > med * 1.35 && B[i].length > 3) v += 0.6; // sözü uzatmış, ardından durmuş
      }
      C.push({ a: i, b: j, kind, v, t: text(W, i, j) }); i = j;
    }
    return C;
  }
  /** Dinlemeden gelen sözler: sesi uzamış görünen kelimenin (özellikle son sözün) bitişi harf sayısına göre kısaltılır */
  const tidy = (W) => W.map((x, i) => { const n = W[i + 1], e = Math.min(x.e, x.s + Math.max(0.45, 0.13 * String(x.w).length + 0.35), n ? Math.max(x.s + 0.08, n.s) : 1e9); return Object.assign({}, x, { e: Math.max(e, x.s + 0.08) }); });
  /** o.gap: iki vurgu arası en az saniye; 0 = her kelime */
  function suggest(W, o) {
    const gap = (o && o.gap) || 0, C = units(W), T = []; if (!gap) return C;
    C.filter((c) => c.v >= 0.9).sort((x, y) => y.v - x.v || x.a - y.a).forEach((c) => { const t = W[c.a].s; if (T.every((x) => Math.abs(W[x.a].s - t) >= gap)) T.push(c); });
    return T.sort((x, y) => x.a - y.a);
  }
  const text = (W, a, b) => W.slice(a, b + 1).map((x) => x.w).join(" ").replace(/^[^\p{L}\p{N}%$€₺]+|[^\p{L}\p{N}%!?$€₺]+$/gu, "");
  // İşaretler: Şekiller sekmesindeki öğelerin yazıya göre ölçülenen hâli
  const MARKS = { ring: 1, scrib: 1, halo: 1, frame: 1, corners: 1, lens: 1, rays: 1, arrow: 1, curve: 1, loop: 1, line: 1, zig: 1, strike: 1, rule: 1 }, MK = (s) => (s === "serifl" ? "rule" : MARKS[s] ? s : "");
  const DECO = ["hand", "ring", "serif", "zig", "corners", "arrow", "serifl", "scrib", "box", "lens", "line", "rays", "hand", "frame", "curve", "halo", "loop"];
  /** İşaret bu uzunluktaki yazıya yakışır mı (harf sayısı) */
  const LONG = { arrow: 12, curve: 12, loop: 11, lens: 11, halo: 11, rays: 15, ring: 15, scrib: 15, corners: 20, frame: 20, hand: 15, serif: 15, serifl: 15 }, suits = (s, n) => n <= (LONG[s] || 99);
  const nextOf = (L, i, n) => { for (let k = 0; k < L.length; k++) { const s = L[(i + k) % L.length]; if (suits(s, n)) return [s, i + k + 1]; } return ["line", i + 1]; };
  /** Stil dağıtımı. many: 1 az, 2 orta, 3 çok işaret. Olumsuz söz hep üstü çizili. Çok hızlı söylenen kelime süslenmez, uzun yazı daireye girmez. */
  function dress(U, W, many) {
    let last = -9, d = 0, n = 0, kn = 0; const gap = { 1: 2, 2: 1, 3: 0 }[many || 2]; U.forEach((u, i) => {
      const nx = U[i + 1], len = (nx ? W[nx.a].s : W[u.b].e + 1) - W[u.a].s, L = u.t.length, free = i - last > (gap ? 1 : 0); let s = "";
      if (u.kind === "neg") s = "strike"; else if (len >= (gap ? 0.45 : 0.36) && (free || u.kind === "num")) {
        if (u.kind === "num") s = ["slam", "ring", "rays"][n++ % 3]; else if (u.kind === "key") s = ["ring", "box", "corners"][kn++ % 3]; else if (u.kind === "name") s = "frame"; else if (i - last > gap) { const q = nextOf(DECO, d, L); s = q[0]; d = q[1]; }
      }
      if (s && s !== "strike" && !suits(s, L)) s = "line"; u.st = s || (u.kind === "word" ? "rise" : "pop"); if (s) last = i;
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
  const ADJT = /^(doğru|yeni|güçlü|büyük|küçük|iyi|güzel|özel|kaliteli|gerçek|profesyonel|hızlı|kolay|güvenli|modern|en|tek|ilk|son|yüksek|düşük|uygun|sağlam|hayalinizdeki|hayalindeki|kendi|farklı|mutlu|başarılı|uzun|kısa|önemli)$/, COND = /s[ae](n[ıi]z|m|n|k|l[ae]r)?$/, ACTT = (k) => VERB.test(k) || (COND.test(k) && k.length > 5) || /m[ae]k$/.test(k);
  const ADJE = /^(new|right|real|best|better|good|great|big|biggest|small|strong|powerful|professional|fast|faster|quick|easy|simple|safe|modern|high|low|perfect|custom|unique|different|happy|successful|long|short|important|creative|single|flexible|premium|full|free|next|first|last|smart|intelligent|beautiful|clean|true|special)$/, ACTE = (k) => /(ing|ed)$/.test(k) && k.length > 4 || /^(use|need|want|find|create|build|buy|sell|give|take|bring|brings|come|comes|find|keep|start|show|shows|help|helps|turn|turns|work|works|call|look|feel|try|join|choose|pick|add|run|send|meet|learn|grow)$/.test(k), ACT = (k) => (X === LX.en ? ACTE(k) : ACTT(k)), adj = (k) => (X === LX.en ? ADJE : ADJT).test(k);
  /** W -> [{a, b, h: [a, b] | null, kind}]: 2-9 kelimelik söz öbekleri (noktalama, duraklama, bağlaç) ve öbeğin anahtar sözü */
  function phrases(W) {
    const N = W.length, G = [], K = W.map((x) => lowX(bare(x.w))), pause = (i) => (i + 1 < N ? W[i + 1].s - W[i].e : 9), len = (a, b) => text(W, a, b).length; let a = 0;
    for (let i = 0; i < N; i++) if (i === N - 1 || END.test(W[i].w) || pause(i) > 0.45) { G.push([a, i, /[.!?…]["”’)]*$/.test(W[i].w) ? 2 : pause(i) > 0.7 ? 1 : 0]); a = i + 1; }
    for (let i = 0; i < G.length - 1; i++) { const x = G[i], y = G[i + 1], n = y[1] - x[0] + 1; const tail = y[1] - y[0] < 2 && y[2] === 2 && x[2] !== 2 && pause(x[1]) < 2.2 && n <= 12; // "… yön / veriyor.": cümlenin son sözü yalnız kalmaz
      if (tail || x[2] === 0 && (x[1] - x[0] < 2 || y[1] - y[0] < 1) && n <= 9 && len(x[0], y[1]) <= 66) { G.splice(i, 2, [x[0], y[1], y[2]]); i--; } }
    // Bölme puanı: "and / but / to" önünde bölünür, ardında bölünmez; Türkçede "ile / için" ardında bölünür
    const S = [], jn = X === LX.en ? (p, n) => (X.CONJ.test(n) ? 1.5 : X.PREP.test(n) ? 0.8 : 0) + (X.HANG.has(p) ? -3 : 0) : (p, n) => (X.CONJ.test(n) ? 1.5 : X.JOIN.test(n) ? -2 : 0) + (X.JOIN.test(p) && !/^(ile|için|gibi|kadar|diye)$/.test(p) ? -2 : 0) + (VERB.test(p) ? 0.6 : 0);
    const cut = (x, y) => { if (y - x + 1 <= 9 && len(x, y) <= 66) { S.push([x, y]); return; } let best = -1, bv = -9; for (let i = x + 1; i < y - 1; i++) { const v = -Math.abs((i - x + 1) / (y - x + 1) - 0.5) * 6 + Math.min(0.4, Math.max(0, pause(i))) * 5 + jn(K[i], K[i + 1]); if (v > bv) { bv = v; best = i; } } if (best < 0) { S.push([x, y]); return; } cut(x, best); cut(best + 1, y); };
    G.forEach((g) => cut(g[0], g[1])); const U = units(W);
    return S.map(([x, y]) => {
      const C = U.filter((u) => u.a >= x && u.b <= y).map((u) => ({ a: u.a, b: u.b, kind: u.kind, v: u.v - (u.kind === "word" && ACT(K[u.a]) ? 1.2 : 0) + (u.b > u.a && u.kind === "word" ? 0.8 : 0) })), ok = (i) => !X.STOP.has(K[i]) && !ACT(K[i]) && K[i].length > 1;
      for (let i = x; i < y; i++) if (adj(K[i]) && !END.test(W[i].w) && ok(i + 1) && len(i, i + 1) <= 20) C.push({ a: i, b: i + 1, kind: "word", v: X === LX.en ? 3.9 : 3.2, pair: 1 }); // "doğru ekiple", "yeni nesil"
      C.sort((p, q) => q.v - p.v || p.a - q.a); const c = C[0]; if (!c) return { a: x, b: y, h: null, kind: "" }; let p = c.a, q = c.b;
      if (c.kind !== "neg" && c.kind !== "num" && p === q && !ACT(K[p])) { const M = X === LX.en && q < y && ok(q + 1) && !END.test(W[q].w) && !CAP.test(bare(W[q + 1].w)) && U.find((u) => u.a === q + 1); // İngilizcede ad arkadan gelir: "AI agents", "subtitle generation"
        if (M && M.a === M.b && (M.kind === "word" || M.kind === "key") && len(p, q + 1) <= 21) return { a: x, b: y, h: [p, q + 1], kind: c.kind };
        const L = U.find((u) => u.b === p - 1), free = L && L.a === L.b && L.kind !== "neg" && L.kind !== "num"; if (p > x && free && ok(p - 1) && !END.test(W[p - 1].w) && len(p - 1, q) <= 17) p--; }
      if (c.kind === "neg" && q > p) { if (X.not) p = q; else if (!STOP.has(K[p])) q = p; } // "pahalı değil": yalnız "pahalı" çizilir
      return { a: x, b: y, h: [p, q], kind: c.kind };
    });
  }
  const HERO = { 1: ["serifl", "hand", "serif", "ring", "slam", "hand", "serif", "line"], 2: ["serifl", "ring", "hand", "corners", "serif", "arrow", "slam", "scrib", "hand", "lens", "serifl", "zig", "frame", "hand", "curve", "rays", "serif", "halo", "loop"],
    3: ["ring", "serifl", "arrow", "corners", "scrib", "hand", "lens", "zig", "curve", "frame", "rays", "loop", "halo", "line"] };
  /** Öbeğin satırları: [{a, b, st, t}] yukarıdan aşağı. n: sıra (stiller dönüşür) */
  function linesOf(W, g, n, many) {
    const L = [], add = (x, y, st) => { if (y < x) return; const t = text(W, x, y); if (t.length > 31 && y > x) { let m = x, b = 1e9; for (let i = x; i < y; i++) { const d = Math.abs(text(W, x, i).length - text(W, i + 1, y).length); if (d < b) { b = d; m = i; } } L.push({ a: x, b: m, st: st === "tint" ? "bold" : st, t: text(W, x, m) }, { a: m + 1, b: y, st, t: text(W, m + 1, y) }); } else if (t) L.push({ a: x, b: y, st, t }); };
    if (!g.h) { add(g.a, g.b, "thin"); return L; } const hs = g.st || (g.kind === "neg" ? "strike" : g.kind === "num" && n % 2 ? "slam" : nextOf(HERO[many || 2], n, text(W, g.h[0], g.h[1]).length)[0]);
    if (!(g.h[0] === g.a + 1 && X.AND.test(lowX(bare(W[g.a].w))))) add(g.a, g.h[0] - 1, "thin"); L.push({ a: g.h[0], b: g.h[1], st: hs, t: text(W, g.h[0], g.h[1]), hero: 1 }); add(g.h[1] + 1, g.b, n % 2 ? "bold" : "tint"); return L;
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
  // PADX / PADY: yazının çevresinde işaretin kapladığı yer (yazı boyu cinsinden). EX: klibin taşıdığı en geniş alan
  const PADX = { ring: 0.62, scrib: 0.66, halo: 0.7, frame: 0.42, corners: 0.5, lens: 0.55, rays: 0.62, arrow: 1.7, curve: 1.6, loop: 2.05, line: 0.1, zig: 0.08, strike: 0.22, rule: 0 };
  const PADY = { ring: 0.36, scrib: 0.4, halo: 0.6, frame: 0.24, corners: 0.3, lens: 0.38, rays: 0.5, arrow: 0, curve: 0, loop: 0, line: 0.25, zig: 0.3, strike: 0, rule: 0 };
  const EX = { lens: [1.15, 1.2], rays: [1.15, 0.95], halo: [1.0, 0.9], curve: [1.7, 0.85], loop: [2.15, 1.05], arrow: [1.8, 0.4], zig: [0.12, 0.42], scrib: [0.78, 0.52] }, LWS = { ring: 7, scrib: 5, halo: 5, frame: 6, corners: 7, lens: 9, rays: 8, arrow: 9, curve: 8, loop: 7, zig: 8 };
  /** Yazının piksel boyundan işaret klibinin ayarı */
  function markBox(id, tw, th, col, len, u) {
    if (id === "rule") { const W = Math.ceil((tw + 16) / 8) * 8, H = 24; return { W, H, P: { w: +(tw / W).toFixed(4), h: 0.5, lw: +Math.max(2, 3 * u).toFixed(1), col, len: +len.toFixed(2) } }; }
    const e = EX[id] || [PADX[id], PADY[id]], lw = Math.max(3, (LWS[id] || 10) * u * Math.max(1, th / u / 110)), g = (v) => Math.ceil(v / 8) * 8, W = g((tw + 2 * e[0] * th) * 1.12 + lw * 3 + 8), H = g((th + 2 * e[1] * th) * 1.16 + th * 0.12 + lw * 3 + 8);
    return { W, H, P: { w: +(tw / W).toFixed(4), h: +(th / H).toFixed(4), lw: +lw.toFixed(1), col, len: +len.toFixed(2) } };
  }
  const seq = (n, f) => { const a = []; for (let i = 0; i <= n; i++) a.push(f(i / n)); return a; };
  const poly = (C) => { const a = []; for (let s = 0; s < C.length - 1; s++) { const n = Math.max(2, Math.round(Math.hypot(C[s + 1][0] - C[s][0], C[s + 1][1] - C[s][1]) / 6)); for (let i = 0; i < n; i++) a.push([C[s][0] + (C[s + 1][0] - C[s][0]) * i / n, C[s][1] + (C[s + 1][1] - C[s][1]) * i / n]); } a.push(C[C.length - 1]); return a; };
  const bez = (a, b, c, d) => seq(60, (t) => { const m = 1 - t; return [0, 1].map((k) => m * m * m * a[k] + 3 * m * m * t * b[k] + 3 * m * t * t * c[k] + t * t * t * d[k]); });
  /** Okun ucu: gelen yönün iki yanına açılan kısa çizgiler */
  const head = (p, q, L) => { const z = Math.atan2(p[1] - q[1], p[0] - q[0]), f = (k) => [p[0] - Math.cos(z + k) * L, p[1] - Math.sin(z + k) * L]; return poly([f(0.62), p, f(-0.62)]); };
  /** Çizgiler: [{p noktalar, z [başlangıç, bitiş] (0-1), c kapalı, w kalınlık çarpanı, f dolgu, m keskin köşe}]. Orta nokta yazının ortası, h yazı boyu */
  function strokes(id, w, h) {
    const px = w / 2 + PADX[id] * h, py = h / 2 + PADY[id] * h, T = Math.PI * 2, ell = (n, k, a0, wob) => seq(n, (u) => { const z = a0 + T * k * u, r = 1 + 0.035 * Math.sin(z * 1.7 + 0.6) + wob * (u - 0.5); return [Math.cos(z - 0.05) * px * r, Math.sin(z) * py * r + Math.cos(z) * h * 0.04]; });
    if (id === "ring") return [{ p: ell(150, 1.12, -2.5, 0.05) }];
    if (id === "scrib") return [{ p: seq(260, (u) => { const z = -2.2 + T * 2.35 * u, r = 1 + 0.06 * Math.sin(z * 0.83 + 1) - 0.05 * Math.cos(z * 1.9); return [Math.cos(z) * px * r * 0.98, Math.sin(z + 0.1 * Math.sin(z * 0.6)) * py * r]; }) }];
    if (id === "halo") return [{ p: seq(120, (u) => [Math.cos(T * u - 1.6) * px, Math.sin(T * u - 1.6) * py]), c: 1 }, { p: seq(120, (u) => [Math.cos(T * u - 1.2) * (px + 0.24 * h), Math.sin(T * u - 1.2) * (py + 0.24 * h)]), z: [0.25, 1], w: 0.5, c: 1 }];
    if (id === "frame") return [{ p: poly([[-px, -py], [px, -py], [px, py], [-px, py], [-px, -py]]), c: 1, m: 1 }];
    if (id === "corners") { const a = Math.min(0.5 * h, px * 0.6), b = Math.min(0.42 * h, py * 0.7); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y], i) => ({ p: poly([[x * (px - a), y * py], [x * px, y * py], [x * px, y * (py - b)]]), z: [i * 0.1, 0.7 + i * 0.1], m: 1 })); }
    if (id === "lens") { const r = Math.min(px, py), q = px - r, z0 = Math.PI * 0.25, C = [].concat(seq(40, (u) => [q + Math.cos(z0 - Math.PI * 0.75 * u) * r, Math.sin(z0 - Math.PI * 0.75 * u) * r]), seq(60, (u) => [-q + Math.cos(-Math.PI / 2 - Math.PI * u) * r, Math.sin(-Math.PI / 2 - Math.PI * u) * r]), seq(20, (u) => [q + Math.cos(Math.PI / 2 - Math.PI * 0.25 * u) * r, Math.sin(Math.PI / 2 - Math.PI * 0.25 * u) * r])), k = [q + Math.cos(z0) * r, Math.sin(z0) * r]; return [{ p: C, z: [0, 0.75], c: 1, f: 0.12 }, { p: poly([[k[0] + 0.1 * h, k[1] + 0.1 * h], [k[0] + 0.68 * h, k[1] + 0.68 * h]]), z: [0.7, 1], w: 1.9 }]; }
    if (id === "rays") { const L = []; [-1, 1].forEach((s) => [-0.95, -0.5, -0.05].forEach((z, i) => { const c = [s * (w / 2 + 0.18 * h), -h * 0.32], d = [s * Math.cos(z), Math.sin(z)], a = 0.24 * h, b = (i === 1 ? 0.72 : 0.56) * h; L.push({ p: poly([[c[0] + d[0] * a, c[1] + d[1] * a], [c[0] + d[0] * b, c[1] + d[1] * b]]), z: [i * 0.12, 0.6 + i * 0.12] }); })); return L; }
    if (id === "arrow") { const t = [-w / 2 - 0.26 * h, 0.02 * h], f = [t[0] - 1.35 * h, 0.06 * h]; return [{ p: poly([f, t]), z: [0, 0.7] }, { p: head(t, f, 0.36 * h), z: [0.6, 1] }]; }
    if (id === "curve") { const t = [-w / 2 - 0.24 * h, 0.04 * h], c = [t[0] - 0.75 * h, 0.16 * h]; return [{ p: bez([t[0] - 1.2 * h, -0.95 * h], [t[0] - 1.35 * h, -0.2 * h], c, t), z: [0, 0.75] }, { p: head(t, c, 0.34 * h), z: [0.65, 1] }]; }
    if (id === "loop") { const t = [w / 2 + 0.26 * h, 0.05 * h], x0 = t[0] + 1.65 * h, y0 = 0.45 * h, R = 0.5 * h, C = seq(110, (u) => [x0 + (t[0] - x0) * u - R * Math.sin(T * u) * 0.95, y0 + (t[1] - y0) * u - R * (1 - Math.cos(T * u))]); return [{ p: C, z: [0, 0.8] }, { p: head(t, [t[0] + h, t[1] + 0.12 * h], 0.32 * h), z: [0.72, 1] }]; }
    if (id === "zig") { const n = Math.max(4, Math.round((w + 0.16 * h) / (0.34 * h))), C = []; for (let i = 0; i <= n; i++) C.push([-px + 2 * px * i / n, h * (i % 2 ? 0.78 : 0.62)]); return [{ p: poly(C) }]; }
    if (id === "rule") return [{ p: seq(60, (z) => [(z - 0.5) * w, 0]) }];
    if (id === "line") return [{ p: seq(60, (z) => [(z - 0.5) * 2 * px, h * 0.62 - Math.sin(z * Math.PI) * h * 0.06 + (0.5 - z) * h * 0.05]) }];
    return [{ p: seq(60, (z) => [(z - 0.5) * 2 * px, h * 0.02 + (0.5 - z) * h * 0.1]) }];
  }
  function mark(id, P) {
    if (!MARKS[id]) return null;
    let S = null, sk = "";
    return { dur: +P.len || 2, draw(g, t, o) {
      const w = P.w * o.W, h = P.h * o.H, cx = o.W / 2, cy = o.H / 2, D = +P.len || o.dur, a = Math.min(id === "strike" ? 0.32 : 0.12, D * 0.25), d = Math.min(id === "strike" ? 0.26 : id === "scrib" || id === "loop" || id === "lens" ? 0.6 : 0.42, D * 0.4), u = Math.max(0, Math.min(1, (t - a) / d));
      if (u <= 0) return; if (sk !== w + "," + h) { sk = w + "," + h; S = strokes(id, w, h); }
      S.forEach((s) => {
        const z = s.z || [0, 1], v = Math.max(0, Math.min(1, (u - z[0]) / (z[1] - z[0]))), q = 1 - Math.pow(1 - v, 3), p = s.p; if (q <= 0) return;
        g.strokeStyle = P.col; g.lineCap = "round"; g.lineJoin = s.m ? "miter" : "round"; g.lineWidth = P.lw * (s.w || 1);
        const n = q * (p.length - 1), k = Math.floor(n); g.beginPath(); g.moveTo(cx + p[0][0], cy + p[0][1]); for (let i = 1; i <= k; i++) g.lineTo(cx + p[i][0], cy + p[i][1]);
        if (k < p.length - 1) g.lineTo(cx + p[k][0] + (p[k + 1][0] - p[k][0]) * (n - k), cy + p[k][1] + (p[k + 1][1] - p[k][1]) * (n - k)); else if (s.c) g.closePath();
        if (s.f && k >= p.length - 1) { g.save(); g.globalAlpha *= s.f; g.fillStyle = P.col; g.fill(); g.restore(); } g.stroke();
      });
    } };
  }
  const API = { lang, suits, tidy, units, suggest, dress, plan, phrases, linesOf, planG, text, mark, markBox, LEAD, MARKS };
  if (typeof document === "undefined") { module.exports = API; return; }
  root.FluxEmph = API; (root.PRV_R = root.PRV_R || {}).emph = mark;

  // ---------------- Pencere ----------------
  const $ = (s, r) => (r || document).querySelector(s), esc = (x) => String(x === undefined || x === null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const LG = () => root.I18N[document.documentElement.lang === "en" ? "en" : "tr"], T = () => LG().emph, SB = () => root.FluxSubs, IO = () => SB().io, host = (o, a) => IO().host(o, a);
  const MKS = ["ring", "scrib", "halo", "frame", "corners", "lens", "rays", "arrow", "curve", "loop", "line", "zig", "strike"], ST = ["rise", "pop", "slam", "hand", "serif", "serifl", "box"].concat(MKS), SP = ["thin", "bold", "tint", "box", "serif", "serifl", "hand", "slam"].concat(MKS), PH = () => O.mode === "phrase", RED = "#FF3B30", UN = 55, BXP = 16;
  const KEY = "flux.emph2", O = { mode: "word", gap: 0, sz: 2.2, pos: "low", upper: true, acc: "#ACDB3C", col: "#FFFFFF", bcol: "", top: 42, many: 2, rng: "all", trk: -1, fh: "", fs: "", lh: 100, ls: 0, lsh: 0 }; try { Object.assign(O, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch (e) { } }, acc = () => O.acc;
  const st = { W: [], P: [], busy: false, stop: false, msg: "", kind: "", placed: null, f: 0, src: "", hand: null, serif: null, fonts: 0, I: null, H: null, lis: false, chg: false, ctl: null, nf: false };
  const say = (m, k) => { st.msg = m || ""; st.kind = k || ""; const e = $("#emMsg"); if (e) { e.textContent = st.msg; e.className = "sil-msg " + st.kind; } };
  const errT = (e) => (T().err[e.code] || IO().errOf(e));
  function subWords() { const A = root.FluxASR; let W = []; SB().st.L.forEach((l) => { W = W.concat(A.wordsFrom(l)); }); return W.filter((x) => String(x.w).trim()); }
  const rowsP = (g, n) => linesOf(st.W, g, n, O.many).map((l) => Object.assign(l, { g: n }));
  function auto() {
    if (PH()) { st.G = phrases(st.W); st.P = st.G.reduce((a, g, n) => a.concat(rowsP(g, n)), []); return; }
    st.P = dress(suggest(st.W, { gap: O.gap }), st.W, O.many).map((u) => ({ a: u.a, b: u.b, st: u.st, t: u.t }));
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
  // Kutuyla gelen serbest lisanslı fontlar: bilgisayara kurulmamış olsa da önizlemede görünür (js/fonts.js açılışta kendiliğinden kurar)
  const BUN = { "VujahdayScript-Regular": 1, "KaushanScript-Regular": 1, "InstrumentSerif-Italic": 1, "Gloock-Regular": 1 };
  const kOf = (f) => { cv.font = "900 100px Hakimi, sans-serif"; const a = cv.measureText("doğru ekiple").width; cv.font = `400 100px ${f}`; return Math.max(0.9, Math.min(1.7, 1.12 * a / Math.max(1, cv.measureText("doğru ekiple").width))); };
  async function findFont(L, fam, own) {
    if (own) { const n = own.replace(/-.*$/, "").replace(/(TR|MT|PS)$/, "").slice(0, 9).replace(/[^a-z0-9]/gi, "."), q = L.find((h) => h[0] === own); L = [q || [own, 0, new RegExp(n, "i")]].concat(L); }
    let D = {}; try { D = root.FluxFonts && root.FluxFonts.locate ? root.FluxFonts.locate(L.map((h) => h[2])) : {}; } catch (e) { }
    for (const h of L) { // Chromium yalnız kullanıcıya kurulan ya da yeni kurulan fontu görmeyebilir: dosyanın kendisi de yüklenir
      for (const src of [() => `local("${h[0].replace(/["\\]/g, "")}")`, () => (D[h[0]] ? D[h[0]]() : null), () => (BUN[h[0]] ? `url("fonts/desktop/ofl_${h[0]}.ttf")` : null)]) { try { const v = src(); if (!v) continue; const f = new FontFace(fam, v); await f.load(); document.fonts.add(f); return { ps: h[0], k: h[1] || kOf(fam), f }; } catch (e) { } }
    }
    return null;
  }
  let FL = null;
  async function fontList() { if (FL) return FL; const P = root.FluxPrCust; if (!P || !P.fonts) return []; const seen = {}, a = await P.fonts(); const M = root.FluxFonts && root.FluxFonts.mine ? root.FluxFonts.mine().filter((x) => x.p).map((x) => ["", x.n || x.p, "", 0, 0, x.p, ""]) : []; FL = M.concat(a).map((f) => [(f[0] && P.psOf(f[0])) || f[5] || "", f[1] + (f[2] ? " " + f[2] : ""), f[6] || ""]).filter((f) => f[0] && f[0][0] !== "." && !seen[f[0]] && (seen[f[0]] = 1)); return FL; }
  /** Font listesinin bölümleri: FLUX'ın önerdikleri, sonra bilgisayardaki fontlar. Örnek yazı kullanıcının kendi büyük sözü */
  const fontG = (k) => { const v = O[k], F = FL || [], P = (k === "fh" ? HANDS : SERIFS).map((h) => h[0]), it = (f) => ({ ps: f[0], n: f[1], file: f[2] }), A = P.map((p) => { const f = F.find((x) => x[0] === p); return f ? Object.assign(it(f), { url: BUN[p] ? `fonts/desktop/ofl_${p}.ttf` : "" }) : BUN[p] ? { ps: p, n: NM(p), url: `fonts/desktop/ofl_${p}.ttf` } : null; }).filter(Boolean); if (v && P.indexOf(v) < 0 && !F.some((f) => f[0] === v)) A.unshift({ ps: v, n: NM(v) }); return [{ h: "FLUX", L: A }, { h: LG().sb.fontSys, L: F.filter((f) => P.indexOf(f[0]) < 0).map(it) }]; };
  const smpl = (k) => { const L = st.P.map((p) => p.t.trim()).filter((x) => x.length > 3 && x.length < 19), h = st.P.find((p) => p.hero && (k === "fh" ? p.st === "hand" : /^serif/.test(p.st))) || st.P.find((p) => p.hero); return h ? h.t.trim().slice(0, 40) : L[0] || "Doğru yer"; };
  const fontBtn = (k) => { const v = O[k], f = v && (FL || []).find((x) => x[0] === v), a = st[k === "fh" ? "hand" : "serif"], n = v ? (f ? f[1] : NM(v)) : T().fAuto + (a ? ": " + NM(a.ps) : ""); return `<button class="fp-b" data-f="${k}" title="${esc(n)}"><span>${esc(n)}</span><svg viewBox="0 0 12 12"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg></button>`; };
  function fontPick(b) { const k = b.dataset.f, was = !!FL; root.FluxFontPick.open(b, { groups: fontG(k), cur: O[k], sample: smpl(k), auto: T().fAuto, wait: !was, mine: { t: T().mine, go: fontGo }, on: (ps) => { O[k] = ps; save(); findFonts().then(render); } }); if (!was) fontList().then(() => root.FluxFontPick.update(fontG(k))); }
  async function findFonts() { for (const [k, L, fam] of [["hand", HANDS, "emHand"], ["serif", SERIFS, "emSerif"]]) { const h = await findFont(L, fam, k === "hand" ? O.fh : O.fs), o = st[k]; if (o && o.f) { try { document.fonts.delete(o.f); } catch (e) { } } st[k] = h; } }
  const isHand = (s) => s === "hand" && !!st.hand, isSerif = (s) => (s === "serif" || s === "serifl") && !!st.serif, soft = (s) => isHand(s) || isSerif(s), fOf = (s) => (isHand(s) ? st.hand : isSerif(s) ? st.serif : null);
  const show = (p) => (O.upper && !PH() && !soft(p.st) ? X.up(p.t.trim()) : p.t.trim());
  const cv = document.createElement("canvas").getContext("2d"), fcss = (s, px) => (isHand(s) ? `400 ${px}px emHand` : isSerif(s) ? `400 ${px}px emSerif` : `${s === "thin" ? 500 : s === "bold" || s === "tint" ? 700 : 900} ${px}px Hakimi, sans-serif`);
  const psOf = (s) => (fOf(s) ? fOf(s).ps : s === "thin" ? "ZTHakimi-Medium" : s === "bold" || s === "tint" ? "ZTHakimi-Bold" : "ZTHakimi-Black"), isBox = (s) => s === "box" || s === "tint";
  const YS = () => (O.pos === "top" ? 0.2 : O.pos === "low" ? 0.72 : 0.47), BL = (s) => (soft(s) ? 0.25 : 0.35); // BL: yazı ortasından taban çizgisine (boy oranı)
  // Harf aralığı (1/1000 em): O.ls düz yazı, O.lsh büyük söz ile el yazısı / şerif. Kutulu şablonda bu ayar yok
  const lsOf = (s) => (isBox(s) ? 0 : soft(s) || (PH() && s !== "thin" && s !== "bold") ? +O.lsh || 0 : +O.ls || 0), nCh = (x) => Array.from(x).length;
  // Yazının mürekkebi: taban çizgisinin üstü ve altı (boy oranı)
  const ink = (tx, s) => { cv.font = fcss(s, 100); const m = cv.measureText(tx), a = m.actualBoundingBoxAscent, d = m.actualBoundingBoxDescent; return a === undefined || !(a > 0) ? [0.72, 0.2] : [a / 100, Math.max(0, d) / 100]; };
  // Yazının yeri ve boyu (px, sekansta). İşaretli yazı kenarda yer bırakır; sığmayan küçülür. m1: istenen boy çarpanı
  function box(tx, w, h, s, m1) {
    const u = Math.min(w, h) / 1080; cv.font = fcss(s, 100); const em = cv.measureText(tx).width / 100 + Math.max(0, nCh(tx) - 1) * lsOf(s) / 1000, m0 = (m1 || O.sz) * (fOf(s) ? fOf(s).k : 1), pad = isBox(s) ? 2 * BXP / UN : MK(s) ? 2.6 * PADX[MK(s)] : 0, m = Math.min(m0, 0.86 * w / Math.max(0.5, (em + pad) * UN * u)), th = UN * u * m;
    return { m, tw: em * th, th, x: 0.5, y: YS(), u, wp: (em * UN + (isBox(s) ? 2 * BXP : 0)) * u * m };
  }
  const HK = (s) => (isHand(s) ? 1.9 : isSerif(s) ? 1.7 : s === "slam" || (MARKS[s] && s !== "rule") ? (PADY[s] > 0.29 ? 1.3 : 1.45) : s === "box" ? 1.25 : 1), LHX = { ring: 0.62, scrib: 0.7, halo: 1.3, frame: 0.42, corners: 0.55, lens: 1.05, rays: 0.7, curve: 0.55, loop: 0.6, zig: 0.4, line: 0.14 };
  /** Satırın q.y'den yukarı ve aşağı kapladığı yer (px): yazının gerçek mürekkebi, kutu ya da işaret. Satır arası boşluk bunun üstüne eklenir, her fontta göze aynı görünür */
  function ext(tx, s, q) {
    if (isBox(s)) { const b = (52 + 1.3 * BXP) * q.u * q.m / 2; return [b, b]; } const k = ink(tx, s), id = MK(s); let a = (k[0] - BL(s)) * q.th, d = (k[1] + BL(s)) * q.th;
    if (id === "line" || id === "zig") d = Math.max(d, (0.57 + PADY[id]) * q.th); else if (LHX[id]) { const z = (1.2 + LHX[id]) / 2 * q.th; a = Math.max(a, z); d = Math.max(d, z); } if (s === "serifl") d += 12 * q.u; return [a, d];
  }
  /** Satırın yeri. Cümle görünümünde öbeğin bütün satırları birlikte dizilir, sonradan kaymaz */
  function qOf(r, w, h) {
    if (!r.rows) { const q = box(r.t, w, h, r.st); if (r.st === "serifl") q.rule = { y: q.y + (BL(r.st) * q.th + 0.3 * q.th) / h, w: q.tw * 1.02 }; return q; }
    const Q = r.rows.map((x) => box(x.t, w, h, x.st, O.sz * 0.52 * HK(x.st))), X = r.rows.map((x, i) => ext(x.t, x.st, Q[i])), n = X.length, H0 = X.reduce((a, e) => a + e[0] + e[1], 0), u = Q[0].u;
    const gap = n > 1 ? Math.min(UN * u * O.sz * 0.52 * 0.42 * (+O.lh) / 100, Math.max(0, 0.84 * h - H0) / (n - 1)) : 0, T0 = H0 + gap * (n - 1); let y = Math.max(0.07 * h, Math.min(0.88 * h - T0, YS() * h - T0 / 2));
    Q.forEach((q, i) => { q.y = (y + X[i][0]) / h; y += X[i][0] + X[i][1]; if (r.rows[i].st === "serifl") q.rule = { y: (y - 2 * u) / h, w: Math.min(0.86 * w, Math.max.apply(null, Q.map((z) => z.wp)) * 1.02) }; y += gap; });
    return Q[r.row];
  }
  const bxc = () => O.bcol || acc(), colOf = (s) => (s === "slam" || s === "hand" || s === "serif" || s === "serifl" ? acc() : s === "box" ? (lum(bxc()) ? "#111212" : "#FFFFFF") : O.col), lum = (h) => { const n = parseInt(h.slice(1), 16) || 0; return (n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11 > 130; }, markCol = (s) => (s === "strike" ? RED : acc());
  const TINT = { get col() { return O.bcol || "#8C9296"; }, get op() { return O.top; }, r: 10 }, mkBox = (r, q, len) => (r.st === "serifl" ? markBox("rule", q.rule.w, 10, markCol(r.st), len, q.u) : markBox(r.st, q.tw, q.th, markCol(r.st), len, q.u)), mkY = (r, q) => (r.st === "serifl" ? q.rule.y : q.y);
  function list(end) {
    const L = st.P.map((p, k) => ({ k, t: show(p), st: p.st, s: st.W[p.a].s, e: st.W[p.b].e, g: p.g })).filter((x) => x.t); if (!PH()) return plan(L, { end });
    const G = []; L.forEach((x) => { const l = G[G.length - 1]; if (l && l[0].g === x.g) l.push(x); else G.push([x]); }); return planG(G, { end });
  }

  // ---------------- Önizleme: vurgular konuşma hızında oynar ----------------
  const pv = { raf: 0, t0: 0, R: [], T: 0, one: -1 };
  function spaced(g, tx, y, d) { if (!d) { g.fillText(tx, 0, y); return; } const C = Array.from(tx), w = g.measureText(tx).width + (C.length - 1) * d; let p = ""; g.textAlign = "left"; C.forEach((c, i) => { g.fillText(c, -w / 2 + g.measureText(p + c).width - g.measureText(c).width + i * d, y); p += c; }); }
  function pvDraw(g, W, H, r, t) {
    const q = qOf(r, W, H), L = r.e - r.s, d = Math.min(0.22, L / 3), z = Math.max(0, Math.min(1, t / d)), k = 1 - Math.pow(1 - z, 3), out = r.out ? Math.max(0, Math.min(1, (L - t) / 0.2)) : 1, w = isHand(r.st); g.save(); g.globalAlpha = (w ? 1 : Math.min(1, z * 2)) * out; g.translate(q.x * W, q.y * H + ((r.st !== "pop" && r.st !== "slam" && r.st !== "box" && r.st !== "hand") ? (1 - k) * 24 * q.u : 0));
    const s = r.st === "slam" ? 1.6 - 0.6 * k : r.st === "pop" || r.st === "box" ? (z < 0.65 ? 0.7 + 0.36 * z / 0.65 : 1.06 - 0.06 * (z - 0.65) / 0.35) : 1; g.save(); g.scale(s, s);
    if (w) { const D = Math.min(0.55, L * 0.6), x = 1 - Math.pow(1 - Math.max(0, Math.min(1, t / D)), 1.6); g.beginPath(); g.rect(-q.tw * 0.62, -q.th * 1.5, q.tw * 1.24 * x, q.th * 3); g.clip(); } // yazılarak gelir
    if (isBox(r.st)) { g.save(); if (r.st === "tint") g.globalAlpha *= TINT.op / 100; g.fillStyle = r.st === "tint" ? TINT.col : bxc(); const bw = q.wp, bh = (52 + 1.3 * BXP) * q.u * q.m; const rr = r.st === "tint" ? TINT.r * q.u * q.m : 0; g.beginPath(); g.moveTo(rr - bw / 2, -bh / 2); [[1, -1], [1, 1], [-1, 1], [-1, -1]].forEach(([x, y], i) => { const n = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i]; g.arcTo(x * bw / 2, y * bh / 2, n[0] * bw / 2, n[1] * bh / 2, rr); }); g.closePath(); g.fill(); g.restore(); }
    g.font = fcss(r.st, q.th); g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = colOf(r.st); spaced(g, r.t, q.th * BL(r.st), lsOf(r.st) / 1000 * q.th); g.restore();
    if (MK(r.st)) { const b = mkBox(r, q, L); g.translate(-b.W / 2, -b.H / 2 + (mkY(r, q) - q.y) * H); (r.mk && r.mkk === b.W + "x" + b.H + b.P.col ? r.mk : (r.mkk = b.W + "x" + b.H + b.P.col, r.mk = mark(MK(r.st), b.P))).draw(g, t, { W: b.W, H: b.H, dur: L }); } g.restore();
  }
  function pvTick(now) {
    const c = $("#emPv"); if (!c || $("#emModal").hidden || st.busy) { pv.raf = 0; return; } if (root.FluxPerf && root.FluxPerf.idle) { pv.raf = 0; return; } pv.raf = root.FluxPerf ? (root.FluxPerf.next(pvTick), 1) : requestAnimationFrame(pvTick); const R = pv.R; if (!R.length) return;
    const s = st.I || {}, W = s.w > 2 ? s.w : 1920, H = s.h > 2 ? s.h : 1080, cw = c.clientWidth, dp = window.devicePixelRatio || 1, ch = c.clientHeight || 150; if (c.width !== Math.round(cw * dp) || c.height !== Math.round(ch * dp)) { c.width = Math.round(cw * dp); c.height = Math.round(ch * dp); }
    const t0 = (now - pv.t0) / 1000, one = pv.one >= 0 ? R.find((x) => x.k === pv.one) : null; if (pv.one >= 0 && !one) { pv.one = -1; return; } const lo = one ? (one.rows ? R.find((x) => x.g === one.g).s : one.s) : R[0].s, hi = one ? one.e : R[R.length - 1].e, t = lo + t0 % (hi - lo + (one ? 0.4 : 0.8)), V = R.filter((x) => t >= x.s && t < x.e && (!one || one.rows || x === one));
    const g = c.getContext("2d"), f = Math.min(c.width / W, c.height / (UN * Math.min(W, H) / 1080 * O.sz * (PH() ? 3.4 + Math.max(0, O.lh - 100) / 100 : 2.6))); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
    if (!V.length) return; let y = YS() * H; if (PH()) { const A = V[0].rows.map((x, i) => qOf({ rows: V[0].rows, row: i, t: x.t, st: x.st }, W, H).y); y = (A[0] + A[A.length - 1]) / 2 * H; } g.setTransform(f, 0, 0, f, (c.width - W * f) / 2, c.height / 2 - y * f); V.forEach((x) => pvDraw(g, W, H, x, t - x.s));
  }
  function pvGo(k) { pv.R = list(Infinity); pv.one = k === undefined ? -1 : k; pv.t0 = performance.now(); if (!pv.raf) pv.raf = requestAnimationFrame(pvTick); }

  const NM = (ps) => ps.replace(/-(Regular|Italic)$/, "").replace(/TR$/, " TR").replace(/([a-z])([A-Z])/g, "$1 $2").replace("Beneaththe", "Beneath the");
  const mm = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"), seg = (k, L) => `<div class="seg" data-g="${k}">${L.map(([v, n]) => `<button data-v="${v}" class="${String(O[k]) === String(v) ? "on" : ""}">${esc(n)}</button>`).join("")}</div>`;
  // ---------------- Sesi dinleme: Vurgu sesi kendisi yazıya döker, altyazıya bağlı değildir ----------------
  const MEM = "flux.emph.w", mem = () => { try { return JSON.parse(localStorage.getItem(MEM) || "[]") || []; } catch (e) { return []; } };
  /** Dinlenecek izler: elle seçilen iz, yoksa seçili klibin izi, yoksa null (hepsi) */
  const tracksOf = (I) => { const L = I.tr || []; if (O.trk >= 0 && L.some((x) => x.k === O.trk)) return [O.trk]; const q = L.filter((x) => x.q).map((x) => x.k); return q.length && q.length < L.length ? q : null; };
  const hashOf = (I, K) => (I.tr || []).filter((x) => !K || K.indexOf(x.k) >= 0).map((x) => x.k + ":" + x.h).join(","), selKey = (I) => (O.rng === "sel" ? JSON.stringify(I.sel || []) : "");
  /** Bu kayıt şimdiki sese ait mi? Hiçbir ses klibi seçili değilse dinlenen izlere bakılır */
  const fits = (m, I) => { if (!m || (m.lang || "tr") !== LNG() || m.id !== I.id || m.rng !== O.rng || m.sel !== selKey(I)) return false; const K = tracksOf(I); if (K && JSON.stringify(K) !== JSON.stringify(m.tr)) return false; return hashOf(I, m.tr) === m.h || (!m.tr && !K && (I.tr || []).filter((x) => m.ks.indexOf(x.k) >= 0).map((x) => x.k + ":" + x.h).join(",") === m.h); };
  function use(m) { lang(m.lang); st.H = m; st.W = m.W; st.src = m.id; st.chg = false; st.placed = st.placed && st.placed.id === m.id ? st.placed : null; auto(); }
  const LNG = () => (SB().spoken ? SB().spoken() : "tr");
  const info = async () => (st.I = JSON.parse(await host("sbinfo")));
  async function listen() {
    if (st.busy) return; const E = SB().engine(), t = T(); if (!E) { say(LG().sb.noNode, "err"); return; } if (SB().st.busy) { say(t.wait, "err"); return; }
    st.busy = st.lis = true; st.f = 0; st.lt = t.reading; st.ctl = { stop: false }; say(""); render();
    const prog = (p) => { st.f = p.f || 0; st.lt = p.t || st.lt; const w = $("#emBody .sil-prog"); if (w) { $("b", w).style.width = Math.round(st.f * 100) + "%"; $("span", w).textContent = st.lt; } };
    try {
      if (!E.ready()) { const mb = (n) => Math.round(n / 1048576), q = LG().sb; await SB().installEngine((p) => prog({ f: p.f, t: p.ph === "down" ? q.pDown(mb(p.n), mb(p.of)) : q.pOpen }), st.ctl); }
      const I0 = await info(); if (O.rng === "sel" && !(I0.sel && I0.sel.length)) throw Object.assign(new Error(), { code: "EM_NOSEL" });
      const K = tracksOf(I0), Y = await SB().hear({ rng: O.rng, tracks: K, ctl: st.ctl, prog }), W = tidy(Y.R.words.filter((x) => String(x.w).trim()).map((x) => ({ w: x.w, s: +x.s.toFixed(3), e: +x.e.toFixed(3) }))), I = Y.I;
      const m = { id: I.id, lang: Y.R.lang || LNG(), rng: O.rng, sel: selKey(I), tr: K, ks: (I.tr || []).map((x) => x.k), h: hashOf(I, K), W, at: Date.now(), less: Y.less ? 1 : 0, len: Y.heard || 0 };
      try { localStorage.setItem(MEM, JSON.stringify([m].concat(mem().filter((x) => !fits(x, I))).slice(0, 5))); } catch (e) { }
      use(m); st.busy = st.lis = false; render(); say(t.heard(W.length, mm(W[0].s), mm(W[W.length - 1].e)) + (Y.less ? " " + LG().sb.short(mm(Y.less[0]), mm(Y.less[1])) : ""), Y.less ? "warn" : "ok");
    } catch (e) { st.busy = st.lis = false; render(); if (e.code === "ASR_STOP") say(t.lstop); else say(errT(e), "err"); }
  }
  let chkAt = 0;
  /** Premiere'de ses ya da seçim değişti mi? first: pencere yeni açıldı */
  async function check(first) {
    if (st.busy || $("#emModal").hidden || (!first && Date.now() - chkAt < 1200)) return; chkAt = Date.now(); let I; try { I = await info(); } catch (e) { if (first) { render(); say(errT(e), "err"); } return; }
    if (st.busy || $("#emModal").hidden) return; if (st.H && fits(st.H, I)) { if (st.chg || first) { st.chg = false; render(); } return; }
    const m = mem().find((x) => fits(x, I)); if (m) { use(m); render(); say(T().back, "ok"); return; }
    if (!(I.tr || []).length && I.au === 0) { st.W = []; st.P = []; st.H = null; render(); say(errT({ code: "SB_NOAUD" }), "err"); return; }
    st.chg = !!st.W.length; const E = SB().engine(); if (first && E && E.ready() && !SB().st.busy) { if (st.chg) { st.W = []; st.P = []; st.H = null; st.chg = false; } listen(); } else render(); // pencere açılınca yeni ses kendiliğinden dinlenir
  }
  function hearBar(t) {
    const E = SB().engine(), rd = !!E && E.ready(), L = (st.I && st.I.tr) || [], dis = st.busy ? "disabled" : "", W = st.W, sb = SB().st, canSub = sb.L.length && sb.seq && st.I && sb.seq.id === st.I.id && !(st.H && st.H.sub);
    return `<div class="em-ear ${st.chg ? "chg" : ""}">${st.chg ? `<b>${esc((st.H && st.H.lang || "tr") !== LNG() ? t.chgL : t.chg)}</b>` : ""}<div class="sil-row"><span>${esc(LG().sb.spk)}</span><div class="seg" data-g="lang">${[["tr", "Türkçe"], ["en", "English"]].map(([v, n]) => `<button data-v="${v}" class="${LNG() === v ? "on" : ""}">${n}</button>`).join("")}</div></div><div class="sil-row"><span>${esc(t.src)}</span>${seg("rng", [["all", t.rAll], ["sel", t.rSel]])}</div>` +
      (L.length > 1 && O.rng === "all" ? `<div class="sil-row"><span>${esc(t.trk)}</span><select id="emTrk" ${dis}><option value="-1">${esc(t.trkA)}</option>${L.map((x) => `<option value="${x.k}" ${x.k === O.trk ? "selected" : ""}>A${x.k + 1} · ${esc(x.f)}</option>`).join("")}</select></div>` : "") +
      (st.lis ? `<div class="sil-prog"><i><b style="width:${Math.round(st.f * 100)}%"></b></i><span>${esc(st.lt)}</span><button class="btn" id="emStop">${esc(t.stop)}</button></div>` :
        `<div class="em-hb"><button class="btn ${W.length && !st.chg ? "" : "primary"}" id="emHear" ${dis || (E ? "" : "disabled")}>${esc(!rd && E ? t.inst1(Math.round(E.need() / 1048576)) : st.chg ? (st.H && st.H.lang || "tr") !== LNG() ? t.again : t.newEar : W.length ? t.again : t.ear)}</button>${W.length ? `<small>${esc(t.cov(mm(W[0].s), mm(W[W.length - 1].e)))}</small>` : ""}${canSub ? `<button class="link" id="emSubs" ${dis}>${esc(t.useSub)}</button>` : ""}</div>`) + `</div>`;
  }
  const sld = (k, n, a, b, u) => `<label class="sil-r"><span>${esc(n)}</span><input type="range" min="${a}" max="${b}" step="5" data-n="${k}" value="${O[k]}"><output>${O[k]}${u}</output></label>`, spDef = () => +O.lh === 100 && !+O.ls && !+O.lsh;
  function render() {
    const B = $("#emBody"); if (!B) return; const t = T(), sc = B.querySelector(".em-w"), y = sc ? sc.scrollTop : 0, ls = B.querySelector(".em-l"), y2 = ls ? ls.scrollTop : 0; $("#emT").textContent = t.t; $("#emSub").textContent = t.sub; const has = st.W.length > 0;
    let h = hearBar(t);
    if (has) {
      const on = {}; st.P.forEach((p) => { for (let i = p.a; i <= p.b; i++) on[i] = (PH() && !p.hero ? "off" : p.st) + (i < p.b ? " j" : ""); }); const sel = (p) => { const o = (s) => `<option value="${s}" ${s === p.st ? "selected" : ""}>${esc(t.s[s])}</option>`, L = PH() ? SP : ST; return `<optgroup label="${esc(t.gTxt)}">${L.filter((s) => !MARKS[s]).map(o).join("")}</optgroup><optgroup label="${esc(t.gMk)}">${MKS.map(o).join("")}</optgroup>`; };
      h = `<canvas id="emPv" class="em-pv ${PH() ? "big" : ""}" role="img" aria-label="${esc(t.pv)}"></canvas>` + h + `<div class="sil-row"><span>${esc(t.mode)}</span>${seg("mode", [["word", t.mWord], ["phrase", t.mPhr]])}</div>${PH() ? "" : `<div class="sil-row"><span>${esc(t.dens)}</span>${seg("gap", [[0, t.every], [1.6, t.many], [5, t.few]])}</div>`}
        <div class="sil-row"><span>${esc(t.mkq)}</span>${seg("many", [[1, t.mk1], [2, t.mk2], [3, t.mk3]])}</div>
        <small>${esc(PH() ? t.hintP : t.hint)}</small><div class="em-w">${st.W.map((w, i) => `<button data-w="${i}" class="${on[i] && on[i].indexOf("off") ? "on s-" + on[i] : ""}">${esc(w.w)}</button>`).join(" ")}</div>
        <div class="em-l">${st.P.map((p, k) => `<div class="em-r ${PH() && k && st.P[k - 1].g !== p.g ? "new" : ""}" data-k="${k}"><button class="em-go" data-go="${k}">${mm(st.W[p.a].s)}</button><input type="text" value="${esc(p.t)}" aria-label="${esc(t.word)}"><select aria-label="${esc(t.style)}">${sel(p)}</select><button class="em-x" data-x="${k}" aria-label="${esc(t.del)}">×</button></div>`).join("")}</div>
        <div class="em-mix"><button class="link" id="emMix">${esc(t.mix)}</button><button class="link" id="emPlain">${esc(t.plain)}</button></div>
        <div class="sil-row"><span>${esc(t.fh)}</span>${fontBtn("fh")}</div><div class="sil-row"><span>${esc(t.fs)}</span>${fontBtn("fs")}</div>
        <div class="em-note">${st.nf ? `<b>${esc(t.fNew)}</b>` : ""}<div class="em-mix"><button class="link" id="emMine">${esc(t.mine)}</button></div></div>
        <div class="sil-row"><span>${esc(t.size)}</span>${seg("sz", [[1.6, "S"], [2.2, "M"], [3, "L"]])}</div><div class="sil-row"><span>${esc(t.pos)}</span>${seg("pos", [["top", t.top], ["mid", t.center], ["low", t.low]])}</div>
        ${PH() ? sld("lh", t.lh, -40, 250, "%") : ""}${sld("ls", t.ls, -80, 400, "")}${PH() || st.P.some((p) => soft(p.st)) ? sld("lsh", PH() ? t.lsh : t.lsf, -80, 400, "") : ""}<div class="em-mix em-lsn">${spDef() ? "" : `<button class="link" id="emSp0">${esc(t.sp0)}</button>`}${(+O.ls || +O.lsh) && st.P.some((p) => isBox(p.st)) ? `<small>${esc(t.lsBox)}</small>` : ""}</div>
        <div class="em-cols">${[["col", t.ctx, O.col], ["acc", t.cacc, acc()], ["bcol", t.cbox, O.bcol || (PH() ? "#8C9296" : acc())]].map((c) => `<label><input type="color" data-c="${c[0]}" value="${esc(c[2])}"><span>${esc(c[1])}</span></label>`).join("")}${O.bcol ? `<button class="link" id="emBx0">${esc(t.cauto)}</button>` : ""}</div>
        ${PH() ? `<label class="sil-r"><span>${esc(t.top0)}</span><input type="range" min="10" max="100" step="5" data-n="top" value="${O.top}"><output>${O.top}%</output></label>` : `<label class="sil-tr"><input type="checkbox" id="emUp" ${O.upper ? "checked" : ""}>${esc(t.upper)}</label>`}
        ${st.busy && !st.lis ? `<div class="sil-prog"><i><b style="width:${Math.round(st.f * 100)}%"></b></i></div>` : ""}
        <div class="sil-foot">${st.busy && !st.lis ? `<button class="btn" id="emStop">${esc(t.stop)}</button>` : `<button class="btn primary" id="emGo" ${st.P.length && !st.lis && !st.chg ? "" : "disabled"}>${esc((PH() ? t.goP : t.go)(PH() ? new Set(st.P.map((p) => p.g)).size : st.P.length))}</button>${st.placed ? `<button class="btn" id="emUndo">${esc(t.undo)}</button>` : ""}`}</div>`;
    }
    B.innerHTML = h + `<p id="emMsg" class="sil-msg ${st.kind}" role="status">${esc(st.msg)}</p>`;
    const s2 = B.querySelector(".em-w"), l2 = B.querySelector(".em-l"); if (s2) s2.scrollTop = y; if (l2) l2.scrollTop = y2; if (has && !st.busy) pvGo();
  }
  async function place() {
    if (st.busy) return; const t = T(); st.busy = true; st.stop = false; st.f = 0; say(t.work(0, st.P.length)); render(); const ids = [], warn = {}, chkL = []; let I = null, mk = 0, mkErr = "";
    const rest = (n) => { st.f = n; const b = $("#emBody .sil-prog b"); if (b) b.style.width = Math.round(n * 100) + "%"; return new Promise((r) => setTimeout(r, 10)); };
    try {
      I = JSON.parse(await host("sbinfo")); st.I = I; if (st.src && I.id !== st.src) { const e = new Error(); e.code = "SB_SEQ"; throw e; }
      if (st.placed) { await host("sbclear", { id: st.placed.id, ids: st.placed.ids }); st.placed = null; }
      try { await document.fonts.load("900 20px Hakimi", "ığşAB"); } catch (e) { }
      const R = list(I.end).sort((x, y) => (x.row || 0) - (y.row || 0) || x.s - y.s), M = R.filter((r) => MK(r.st)).sort((x, y) => x.s - y.s), all = R.length + M.length; let n = 0; if (!R.length) { const e = new Error(); e.code = "SB_NOLINE"; throw e; }
      const big = R.some((r) => qOf(r, I.w, I.h).wp > 1920 * 0.97) ? "_4k" : "", s0 = Math.min.apply(null, R.map((r) => r.s)), e0 = Math.max.apply(null, R.map((r) => r.e)), man = {}; let vi = -1, row = -1;
      for (const r of R) {
        if (st.stop) break; if ((r.row || 0) !== row) { row = r.row || 0; vi = +(await host("sbtrack", { id: I.id, s: s0, e: e0, vi: -1 })); } await rest(n / all); say(t.work(++n, all)); const q = qOf(r, I.w, I.h), bx = isBox(r.st), ti = r.st === "tint", key = "text_caption" + (bx ? "_box" : "") + big; man[key] = man[key] || JSON.parse(await host("man", { key }));
        const w = root.FluxMgtLib.mapCx({ cat: "text", id: "caption", cx: Object.assign({ txt: r.t, col: colOf(r.st), font: psOf(r.st) }, bx ? { boxCol: ti ? TINT.col : bxc() } : {}), fields: [], man: man[key] }).w.concat(bx ? man[key].props.filter((x) => ({ bop: 1, bxp: 1, bxr: 1 })[x.r]).map((x) => ({ n: x.n, a: "n", v: { bop: ti ? TINT.op : 100, bxp: BXP, bxr: ti ? TINT.r : 0 }[x.r], key: x.r })) : lsOf(r.st) ? man[key].props.filter((x) => x.r === "trk").map((x) => ({ n: x.n, a: "n", v: lsOf(r.st), key: "trk" })) : []);
        const x = JSON.parse(await host("emput", { id: I.id, key, vi, s: r.s, e: r.e, x: q.x, y: q.y + (BL(r.st) - 0.35) * q.th / I.h, sz: q.m, wp: q.wp, tw: q.tw, anim: r.st === "slam" || r.st === "pop" ? r.st : isHand(r.st) ? "write" : r.st === "box" ? "pop" : "rise", out: r.out ? 1 : 0, writes: w })); if (x.id) { ids.push(x.id); chkL.push([x.id, r.s, r.e]); } (x.w || []).forEach((c) => { warn[c] = 1; }); if (x.bad) warn.SB_WRITE = 1;
      }
      if (M.length && !st.stop) {
        const D = String(await root.FluxHost.evalScript("Moraj.info()") || ""), X = /^OK\|/.test(D) ? JSON.parse(D.slice(3)) : {}, dir = X.cdir || X.dir || ""; let v2 = -1;
        for (const r of M) {
          if (st.stop) break; await rest(n / all); say(t.work(++n, all)); const q = qOf(r, I.w, I.h), len = r.e - r.s, b = mkBox(r, q, len);
          try {
            const c = await root.PRCLIP.render("emph", MK(r.st), b.P, { W: b.W, H: b.H, fps: I.fps || 25, dur: b.P.len, dir, fmt: "mov" }); if (c.err) throw new Error(c.err);
            if (v2 < 0) v2 = +(await host("sbtrack", { id: I.id, s: s0, e: e0, vi: -1 })); const z = JSON.parse(await host("emclip", { id: I.id, path: c.path, vi: v2, not: vi, s: r.s, e: r.e, x: q.x, y: mkY(r, q), out: r.out ? 1 : 0 })); ids.push(z.id); if (z.id) chkL.push([z.id, r.s, r.e]);
          } catch (e) { mk++; mkErr = mkErr || (e.code ? e.code + (e.detail ? " " + e.detail : "") : String(e.message || e)); }
        }
      }
      if (chkL.length) { delete warn.SB_TRIM; try { const C = JSON.parse(await host("sbcheck", { id: I.id, L: chkL })); if (C.miss && C.miss.length) warn.SB_TRIM = 1; } catch (e) { } } // hiçbir yazı videonun sonuna kadar uzamaz
      st.placed = { id: I.id, ids }; const k = Object.keys(warn).map((c) => t.err[c] || LG().sb.err[c] || "").filter(Boolean).concat(mk ? [t.mark(mk, mkErr)] : []); say(st.stop ? t.stopped : (PH() ? t.doneP(new Set(R.map((r) => r.g)).size) : t.done(R.length)) + (k.length ? " " + k.join(" ") : ""), k.length ? "err" : "ok");
    } catch (e) { if (ids.length) st.placed = { id: I.id, ids }; say(errT(e), "err"); }
    st.busy = false; render();
  }
  async function undo() { try { const n = +(await host("sbclear", { id: st.placed.id, ids: st.placed.ids })); st.placed = null; say(T().undone(n), "ok"); } catch (e) { say(errT(e), "err"); } render(); }
  function build() {
    if ($("#emModal")) return; const M = document.createElement("div"); M.className = "modal og sil em"; M.id = "emModal"; M.hidden = true;
    M.innerHTML = `<div class="sheet og-sheet" role="dialog" aria-modal="true" aria-labelledby="emT"><div class="og-head"><h2 id="emT"></h2><button class="og-x" id="emX" aria-label="close"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div><p class="sub" id="emSub"></p><div class="og-body" id="emBody"></div></div>`; document.body.appendChild(M);
    M.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (e.target === M || (b && b.id === "emX")) { close(); return; } if (!b) return; if (b.id === "emStop") { st.stop = true; if (st.ctl) st.ctl.stop = true; return; } if (st.busy) return; const d = b.dataset;
      if (d.w) { toggle(+d.w); render(); } else if (b.id === "emMix" && PH()) { st.mix = (st.mix || 0) + 1; st.P = st.G.reduce((a, g, n) => { g.st = ""; const L = rowsP(g, n + st.mix); L.forEach((l) => { l.g = n; }); return a.concat(L); }, []); render(); } else if (b.id === "emMix") { const U = {}; units(st.W).forEach((u) => { U[u.a] = u.kind; }); dress(st.P.map((p) => Object.assign(p, { kind: U[p.a] || "word" })), st.W); st.P.forEach((p) => { delete p.kind; }); render(); } else if (b.id === "emPlain") { st.P.forEach((p) => { p.st = PH() ? (p.hero ? "bold" : "thin") : "rise"; }); render(); } else if (b.id === "emMine") fontGo(); else if (d.f) fontPick(b); else if (b.id === "emSp0") { O.lh = 100; O.ls = O.lsh = 0; save(); render(); } else if (b.id === "emHear") listen(); else if (b.id === "emBx0") { O.bcol = ""; save(); render(); } else if (d.x) { st.P.splice(+d.x, 1); render(); } else if (d.go) host("sbgo", { id: st.src, t: st.W[st.P[+d.go].a].s }).catch((er) => say(errT(er), "err"));
      else if (b.parentNode.dataset.g) { const k = b.parentNode.dataset.g; if (k === "lang") { SB().spoken(d.v); render(); chkAt = 0; check(); return; } O[k] = k === "pos" || k === "mode" || k === "rng" ? d.v : +d.v; save(); if (k === "gap" || k === "mode" || k === "many") auto(); render(); if (k === "rng") { chkAt = 0; check(); } }
      else if (b.id === "emGo") place(); else if (b.id === "emUndo") undo(); else if (b.id === "emSubs") { const I = st.I, W = tidy(subWords()); if (!W.length) return; SB().spoken((SB().st.seq && SB().st.seq.lang) || "tr"); use({ id: I.id, lang: LNG(), rng: O.rng, sel: selKey(I), tr: tracksOf(I), ks: (I.tr || []).map((x) => x.k), h: hashOf(I, tracksOf(I)), W, sub: 1 }); render(); }
    });
    M.addEventListener("input", (e) => { const r = e.target.closest(".em-r"); if (r && e.target.type === "text") { st.P[+r.dataset.k].t = e.target.value; pvGo(+r.dataset.k); } if (e.target.dataset.c) { O[e.target.dataset.c] = e.target.value; save(); } if (e.target.dataset.n) { const k = e.target.dataset.n; O[k] = +e.target.value; e.target.nextElementSibling.textContent = O[k] + (k === "top" || k === "lh" ? "%" : ""); save(); } });
    M.addEventListener("change", (e) => { if (/^l/.test(e.target.dataset.n || "")) { const k = e.target.dataset.n; render(); const q = $(`[data-n="${k}"]`); if (q) q.focus(); return; } const r = e.target.closest(".em-r"); if (r && e.target.tagName === "SELECT") { st.P[+r.dataset.k].st = e.target.value; if (PH()) { const p = st.P[+r.dataset.k]; if (p.hero) st.G[p.g].st = p.st; } const k = +r.dataset.k; render(); pvGo(k); const q = $(`.em-r[data-k="${k}"] select`); if (q) q.focus(); } if (e.target.id === "emTrk") { O.trk = +e.target.value; save(); chkAt = 0; check(); } if (e.target.id === "emUp") { O.upper = e.target.checked; save(); pvGo(); } });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !M.hidden) close(); }); root.addEventListener("focus", () => check()); root.addEventListener("flux-wake", () => { if (!M.hidden && !pv.raf && st.P.length && !st.busy) pv.raf = requestAnimationFrame(pvTick); }); M.addEventListener("mouseenter", () => check());
  }
  // Kullanıcının kendi font dosyası: kurulur ve hemen seçilir
  async function fontGo() {
    if (st.busy) return; const t = T(), F = root.FluxFonts; try { const r = await F.pickMine(); if (!r) return; FL = null; await fontList(); await findFonts(); st.nf = !r.bad; say(r.bad ? t.fBad : t.fOk, r.bad ? "err" : "ok"); } catch (e) { say(t.fBad, "err"); } render();
  }
  function close() { if (root.FluxFontPick) root.FluxFontPick.close(); $("#emModal").hidden = true; }
  async function open() {
    build(); $("#emModal").hidden = false; if (st.busy) { render(); return; } say(""); st.nf = !!(root.FluxFonts && root.FluxFonts.fresh && root.FluxFonts.fresh()); render(); check(true);
    await findFonts(); st.fonts = 1; const re = () => { if (!$("#emModal").hidden && !st.busy) render(); }; re(); if (!FL) { await fontList(); re(); }
  }
  Object.assign(API, { listen, check, use, close, open, st, O, box, qOf, list, pvDraw, findFonts, isHand, isSerif });
})(typeof window !== "undefined" ? window : this);
