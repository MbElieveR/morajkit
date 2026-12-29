/* FLUX v6 - After Effects için "eklemeden önce özelleştir".
 * Alan şeması Premiere ile ortaktır (js/prv-*.js PRV_PARAMS); burada After Effects'te karşılığı olan alanlar seçilir,
 * değerler (P.cx) iki yoldan uygulanır:
 *   merge(P)  -> doğrudan Moraj.run alanları (renk, metin, süre, yazı tipi ...)
 *   post(P)   -> öğe eklendikten sonra seçili FLUX katmanına Moraj.cust('read2' / 'write2') ile yazılacak kalanlar
 * After Effects'te karşılığı olmayan alan hiç gösterilmez. */
(function () {
  "use strict";
  const PRM = () => window.PRV_PARAMS || {}, CX = () => window.PRV_CX;
  const has = (P, k) => !!(P && P.cx && Object.prototype.hasOwnProperty.call(P.cx, k));
  const OP = { k: "op", t: "num", tr: "Opaklık", en: "Opacity", def: 100, min: 0, max: 100, step: 1, unit: "%", g: "Genel", ge: "General" };
  const SP = { k: "spd", t: "num", tr: "Hız", en: "Speed", def: 100, min: 25, max: 400, step: 5, unit: "%", g: "Genel", ge: "General" };
  const SZ = { k: "size", t: "num", tr: "Boyut", en: "Size", def: 100, min: 20, max: 400, step: 5, unit: "%", g: "Boyut", ge: "Size" };
  const col = (k, tr, en, def) => ({ k, t: "color", tr, en, def, g: "Renkler", ge: "Colors" });
  const num = (k, tr, en, def, min, max, step, unit) => ({ k, t: "num", tr, en, def, min, max, step: step || 1, unit: unit || "", g: "Ayarlar", ge: "Settings" });
  // öğe adı eşlemesi: Özelleştir (read2) etiketi <- şema etiketi
  const NAME = { "hız (kare/sn)": "hız", "rec yazısı": "rec", "zaman kodu": "zaman kodu" };
  // After Effects'te karşılığı olmayanlar
  const HIDE = {
    text: ["_"], shape: ["mode", "rip"], counter: ["mode", "spd"], bg: ["spd", "gren", "fill", "tc"], overlay: ["blend", "how", "fill"], band: ["dur", "snap"], carousel: ["_"]
  };
  const LOCSUB = (id) => { const p = ((window.MORAJ || {}).loc || []).find((x) => x.id === id); return p ? p.sec : ""; };

  function fields(cat, id, P) {
    P = P || {};
    if (cat === "fx") {
      const p = ((window.MORAJ || {}).fx || []).find((x) => x.id === id) || {}, D = (window.PRV_FXDEF && window.PRV_FXDEF[id]) || [p.c || "#FFFFFF", "#FFFFFF", "#202020"];
      return [col("c1", "Ana renk", "Main color", P.color || D[0]), col("c2", "İkinci renk", "Second color", P.color2 || D[1]), col("c3", "Gölge rengi", "Shadow color", D[2]),
        num("size", "Boyut", "Size", Math.round((+P.size || 1) * 100), 20, 400, 5, "%"), num("lum", "Parlaklık", "Brightness", 100, 0, 300, 5, "%"), SP, OP];
    }
    if (cat === "el") return [SP, OP];
    if (cat === "loc") {
      const s = LOCSUB(id), out = [];
      if (s !== "line") {
        out.push({ k: "label", t: "text", tr: "Yazı", en: "Text", def: P.label || "", g: "Yazı", ge: "Text", max: 60 });
        if (s !== "road") out.push({ k: "sub", t: "text", tr: "Alt yazı", en: "Subtitle", def: P.sub || "", g: "Yazı", ge: "Text", max: 80 });
      }
      out.push(col("acc", "Vurgu rengi", "Accent color", P.color || "#ACDB3C"), col("box", "Kutu rengi", "Box color", P.box || "#111212"), col("ink", "Yazı rengi", "Text color", P.ink || "#F4F7EC"));
      if (s !== "line") out.push(SZ);
      return out;
    }
    const f = PRM()[cat]; if (typeof f !== "function" || !HIDE[cat]) return null;
    let F = null; try { F = f(id, P); } catch (e) { F = null; }
    if (!Array.isArray(F) || !F.length) return null;
    F = F.filter((x) => x && x.k && x.t && HIDE[cat].indexOf(x.k) < 0);
    if (cat === "text" && !P.typo) F = F.map((x) => (x.k === "size" ? Object.assign({}, x, { def: 55, max: 300 }) : x)); // AE.TITLE_PX
    if (cat === "shape" && id === "sh_subscribe") F = F.filter((x) => x.k !== "cur");
    if (cat === "bg" && !F.some((x) => x.k === "op")) F.push(OP);
    if (id === "ct_basic") F = F.filter((x) => x.k !== "acc");
    if (id === "ov_rec") F = F.filter((x) => x.k !== "tc");
    return F;
  }
  const psOf = (v) => { const c = window.FluxPrCust; return (c && c.psOf && c.psOf(v)) || String(v || ""); };
  const pace = (o, m) => { if (typeof o === "number") return o * m; const r = {}; for (const k in o) r[k] = typeof o[k] === "number" && !/^(strong|st)$/.test(k) ? o[k] * m : o[k]; return r; };

  // Büyük önizleme (PRCLIP) için: yalnız çizicinin okuduğu biçim
  function view(P) {
    if (!P || !P.cx) return P; const c = P.cx, Q = Object.assign({}, P);
    if (P.cat === "text" && !P.typo && has(P, "size")) Q.cx = Object.assign({}, c, { size: c.size * 2 }); // çizicinin tabanı 110 px
    if (P.cat === "fx") { if (has(P, "c1")) Q.color = c.c1; if (has(P, "c2")) Q.color2 = c.c2; if (has(P, "c3")) Q.color3 = c.c3; if (has(P, "size")) Q.size = c.size / 100; if (has(P, "spd")) Q.pace = (+P.pace || 1) * 100 / c.spd; }
    if (P.cat === "loc") { const M = { label: "label", sub: "sub", acc: "color", box: "box", ink: "ink" }; for (const k in M) if (has(P, k)) Q[M[k]] = c[k]; }
    return Q;
  }
  // Moraj.run alanları
  function merge(P) {
    if (!P || !P.cx || !Object.keys(P.cx).length) { if (P) delete P.cx; return P; }
    const c = P.cx, cat = P.cat, id = P.id; let Q = Object.assign({}, P);
    if (cat === "text" && P.typo && window.FluxTypo) {
      Q.typo = window.FluxTypo.applyCx(P.typo, P); if (c.mode) Q.mode = c.mode;
      if (Q.typo.tbg) { if (Q.typo.fv) { Q.typo.ps = psOf(Q.typo.fv); } delete Q.cx; return Q; } // v6.3
      Q.typo.items.forEach((it) => { if (it.fv) it.ps = psOf(it.fv); });
      if (has(P, "spd")) Q.typo.sp = (+Q.typo.sp || 1) * 100 / c.spd;
    } else if (cat === "text") {
      if (has(P, "txt")) Q.tpl = c.txt; if (c.mode) Q.mode = c.mode; if (has(P, "boxed")) Q.boxed = !!c.boxed; if (c.boxCol) Q.boxColor = c.boxCol; if (c.acc) Q.boxAcc = c.acc;
      if (has(P, "spd")) { const m = 100 / c.spd; Q.pace = pace(P.pace, m); if (P.spec) Q.spec = Object.assign({}, P.spec, { T: P.spec.T * m }); }
      const X = {}; if (c.font) X.font = psOf(c.font); ["size", "col", "trk", "lh"].forEach((k) => { if (has(P, k)) X[k] = c[k]; }); if (Object.keys(X).length) Q.tx = X;
    } else if (cat === "shape") {
      if (c.c1) Q.color = c.c1; if (c.c2) Q.color2 = c.c2; if (has(P, "w")) Q.width = c.w; if (has(P, "lbl")) Q.label = c.lbl; if (has(P, "spd")) Q.pace = (+P.pace || 1) * 100 / c.spd; if (has(P, "size")) Q.size = c.size / 100;
    } else if (cat === "counter") {
      ["from", "to", "dur", "dec", "pre", "suf", "sep", "label", "unit", "ink", "box"].forEach((k) => { if (has(P, k)) Q[k] = c[k]; }); if (c.acc) Q.color = c.acc;
    } else if (cat === "band" && window.FluxBand) {
      const S = window.FluxBand.spec(id, P);
      if (S) Q.band = Object.assign({}, P.band, { txt: S.txt, fs: S.fs, ps: psOf(S.ps), w: S.w, col: S.col, bcol: S.bcol, bop: S.bop, h: S.h, bot: S.bot, spd: S.spd, cyc: S.cyc, dir: S.dir, gap: S.gap, intro: S.intro });
    } else if (cat === "bg") { ["c1", "c2", "c3"].forEach((k) => { if (c[k]) Q[k] = c[k]; }); }
    else if (cat === "loc") { Q = view(P); if (has(P, "size")) Q.size = (+P.size || 1) * c.size / 100; }
    else if (cat === "fx") Q = view(P);
    else if (cat === "carousel") Q.car = Object.assign({}, P.car, c);
    delete Q.cx; return Q;
  }

  // ---------------- Eklendikten sonra yazılacaklar ----------------
  const low = (s) => String(s || "").toLocaleLowerCase("tr").replace(/\s+/g, " ").trim();
  // -> [{ k, find(f, g), v }]; find: read2 alanı eşleşiyor mu
  function want(P) {
    if (!P || !P.cx || P.cat === "carousel" || (P.typo && P.typo.tbg)) return []; const c = P.cx, cat = P.cat, out = [];
    const E = (k, nm, v) => { if (has(P, k)) out.push({ k, v: v === undefined ? c[k] : v, find: (f) => /^E:/.test(f.id) && low(f.r) === low(nm) }); };
    const T = (k, a, n, v, all) => { if (has(P, k)) out.push({ k, all, v: v === undefined ? c[k] : v, find: (f, g) => new RegExp("^T:\\d+:" + a + (n ? ":" + n : "(:\\d+)?") + "$").test(f.id) && g.ty === "text" }); };
    const V = (k, layer, a, v) => { if (has(P, k)) out.push({ k, v: v === undefined ? c[k] : v, find: (f, g) => /^V:/.test(f.id) && f.id.slice(-2) === ":" + a && low(g.n).indexOf(layer) >= 0 }); };
    if (cat === "shape") {
      if (P.id === "sh_subscribe") { T("done", "x", 2); if (has(P, "font")) T("font", "font", 0, psOf(c.font)); T("btnTx", "fc", 1); T("doneTx", "fc", 2); E("doneBg", "Renk 3"); }
      if (P.id === "sh_bell") E("bad", "Renk 3");
      if (P.id === "sh_subscribe" || P.id === "sh_cursor") if (has(P, "ink")) out.push({ k: "ink", v: c.ink, find: (f) => /^V:/.test(f.id) && /:c$/.test(f.id) && low(f.n || f.r).indexOf("imleç") >= 0 });
    } else if (cat === "counter") {
      E("fmt", "Biçim", Number(c.fmt)); E("zem", "Zemin Rengi"); if (has(P, "font")) T("font", "font", 0, psOf(c.font));
      if (has(P, "size")) out.push({ k: "size", mul: c.size / 100, find: (f, g) => /^T:\d+:(fs|ld)/.test(f.id) && g.ty === "text" });
    } else if (cat === "overlay") {
      const F = fields(cat, P.id, P) || [];
      F.forEach((x) => { if (!has(P, x.k) || x.k === "op") return; const n = NAME[low(x.tr)] || low(x.tr);
        if (x.t === "text") out.push({ k: x.k, v: c[x.k], find: (f, g) => /^T:\d+:x/.test(f.id) && low(g.n).indexOf(n.split(" ")[0]) >= 0 }); else out.push({ k: x.k, v: c[x.k], find: (f) => /^E:/.test(f.id) && low(f.r) === n }); });
      E("op", "Opaklık");
    } else if (cat === "fx") E("lum", "Parlaklık");
    if (has(P, "op") && !out.some((x) => x.k === "op")) out.push({ k: "op", v: c.op, one: true, outer: true, find: (f) => /^L:\d+:opk?$/.test(f.id) });
    if (cat === "el" && has(P, "spd")) out.push({ k: "spd", v: c.spd, one: true, outer: true, find: (f) => /^L:\d+:sp$/.test(f.id) });
    return out;
  }
  function plan(P, D) {
    const W = [], miss = [];
    want(P).forEach((w) => {
      let L = [];
      (D.g || []).forEach((g) => (g.f || []).forEach((f) => { if (w.find(f, g)) L.push([f, g]); }));
      if (w.outer) { const o = L.filter((x) => x[1].part === "outer"); if (o.length) L = o; }
      if (w.one) L = L.slice(-1);
      if (!L.length) { miss.push(w.k); return; }
      L.forEach((x) => W.push({ id: x[0].id, v: w.mul ? Math.round(Number(x[0].v) * w.mul * 10) / 10 : w.v }));
    });
    return { W, miss };
  }
  // Eklenen (seçili) öğeye kalan değerleri yaz; dönüş: yazılamayan alanlar
  async function post(P, ev) {
    if (!want(P).length) return [];
    const r = String(await ev("Moraj.cust('read2')") || ""); if (r.indexOf("OK|") !== 0) return want(P).map((w) => w.k);
    let D = null; try { D = JSON.parse(r.slice(3)); } catch (e) { return want(P).map((w) => w.k); }
    const p = plan(P, D); if (p.W.length) { const q = String(await ev("Moraj.cust('write2', " + JSON.stringify(p.W) + ")") || ""); if (q.indexOf("OK") !== 0) return want(P).map((w) => w.k); }
    return p.miss;
  }
  window.FluxAeCx = { fields, merge, view, post, want, plan }; void CX;
})();
