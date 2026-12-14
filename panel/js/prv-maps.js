/* FLUX Maps — "Video klip" çıktısı (After Effects). Sözleşme: tools/PRCLIP-API.md
 *
 * Neden: "Düzenlenebilir katmanlar" yolu jsx/maps.jsx modülüne bağlıdır; bazı After Effects kurulumlarında modül
 * yüklenemiyor. Bu yol maps.jsx'e HİÇ dokunmaz: harita panelde önizlemeyle AYNI çizim koduyla (js/maps.js draw,
 * sokak sahnesi js/maps-street.js) <canvas>'ta kare kare çizilir, js/prclip.js şeffaf QuickTime MOV (PNG kodek) /
 * PNG dizisi yazar, host yalnız içe aktarır: Moraj.run({ cat: "mapclip", clip, ... }) -> jsx/host.jsx AE.clipImport.
 *
 * window.PRV_R.maps(id, P) -> { dur, draw(g, t, o) } | null
 *   P = FluxMaps.clipPayload(): { id, lang, st: { scene, locs, style, cust, dur, unit, grid, labels, dist }, street, name }
 *   draw: komp boyutunda (o.W x o.H) model kurulur (önbellekli), t -> sahne zamanı. o.dur sahneden uzunsa son kare
 *   bekler; kısaysa animasyon o.dur'a sıkıştırılır.
 * window.FluxMapClip = { auto(len), length(P), run({ dur, prepare, onProgress }) -> "OK|n|uyarılar" | "ERR|KOD|detay" }
 */
(function (root) {
  "use strict";
  const HOLD = 1; // Oto süre: animasyon + 1 sn bekleme (son kare)
  const auto = (len) => Math.ceil((Number(len) + HOLD) * 10) / 10;
  const memo = []; // son birkaç tanım (supports + render aynı P ile iki kez çağırır)

  function valid(id, P) {
    const FM = root.FluxMaps, FX = root.FMAP;
    if (!FM || !FX || !P || !P.st || (id !== "street" && !FX.SCN[id])) return false;
    if (id === "street") return !!(root.FluxStreet && root.FluxStreet.hasData());
    const n = (P.st.locs || []).length;
    return id === "route" ? n >= 2 : n >= 1;
  }
  function make(id, P) {
    const FM = root.FluxMaps, FX = root.FMAP, st = Object.assign({}, P.st, { scene: id }), L = P.lang === "en" ? "en" : "tr";
    const models = {};
    const model = (W, H) => {
      const k = W + "x" + H;
      if (!models[k]) { const ks = Object.keys(models); if (ks.length > 2) delete models[ks[0]]; models[k] = FM.model(st, W, H, L); }
      return models[k];
    };
    const m0 = model(1920, 1080), len = Math.max(0.1, FX.length(m0.P, m0.A));
    return {
      dur: auto(len), len,
      draw(g, t, o) {
        const m = model(o.W, o.H), ln = Math.max(0.1, FX.length(m.P, m.A)), D = Number(o.dur) || auto(ln);
        const tt = D >= ln ? Math.min(t, ln) : Math.min(ln, t * ln / D);
        FM.draw(g.canvas, m, tt);
      }
    };
  }
  (root.PRV_R = root.PRV_R || {}).maps = function (id, P) {
    try {
      if (!valid(id, P)) return null;
      const k = id + "\n" + JSON.stringify(P);
      for (const e of memo) if (e[0] === k) return e[1];
      const d = make(id, P);
      memo.unshift([k, d]); memo.length = Math.min(memo.length, 3);
      return d;
    } catch (e) { return null; }
  };

  // ---------------- Panel -> After Effects ----------------
  // host.jsx bellekte eskiyse (mapclip yok) yalnız host.jsx yeniden yüklenir; modüller (maps.jsx dahil) YÜKLENMEZ
  async function ensureCore(H) {
    const q = "(typeof Moraj === 'object' && Moraj && Moraj.feats && String(Moraj.feats).indexOf('mapclip') >= 0) ? '1' : '0'";
    if (String(await H.evalScript(q) || "") === "1") return "";
    const r = String(await H.evalScript(H.loadSrc(H.extPath() + "/jsx/host.jsx")) || "");
    if (H.resetMods) H.resetMods(); // yeni Moraj: modül kayıtları boş, diğer araçlar bir sonraki çağrıda yeniden yükler
    if (String(await H.evalScript(q) || "") === "1") return "";
    return "ERR|CLIP_HOST|" + (r === "1" ? "" : r.replace(/^0\|/, ""));
  }
  async function info(H) {
    const r = String(await H.evalScript("Moraj.info()") || "");
    if (!/^OK\|/.test(r)) return { err: /^ERR\|/.test(r) ? r : "ERR|EX|" + r };
    try { return JSON.parse(r.slice(3)); } catch (e) { return { err: "ERR|EX|" + r }; }
  }
  // opts: { dur (0 = oto), prepare(I) (ör. sokak verisini komp oranına göre tazele), onProgress(u, i, N) }
  async function run(opts) {
    opts = opts || {};
    const H = root.FluxHost, C = root.PRCLIP, FM = root.FluxMaps;
    if (!H || !H.cep) return "ERR|NOHOST|";
    if (!C || !FM) return "ERR|CLIP_NODE|";
    const e0 = await ensureCore(H); if (e0) return e0;
    const I = await info(H); if (I.err) return I.err;
    if (opts.prepare) await opts.prepare(I);
    const P = FM.clipPayload();
    if (!C.supports("maps", P.id, P)) return P.id === "route" ? "ERR|MAP_ROUTE2|" : "ERR|MAP_NOLOC|";
    const W = Math.max(16, Math.round(+I.w || 1920)), Hh = Math.max(16, Math.round(+I.h || 1080)), fps = +I.fps || 30;
    const dur = +opts.dur > 0 ? +opts.dur : C.defDur("maps", P.id, P);
    const r = await C.render("maps", P.id, P, { W, H: Hh, fps, dur, dir: I.cdir || I.dir }, opts.onProgress);
    if (!r || r.err) return (r && r.err) || "ERR|CLIP_RENDER|";
    if (opts.onImport) opts.onImport(r);
    const A = { cat: "mapclip", id: P.id, clip: r.path, seqImg: !!r.seqImg, dur: r.dur, fps, name: P.name || "" };
    return String(await H.evalScript(`Moraj.run(${JSON.stringify(A)})`) || "ERR|EX|");
  }
  root.FluxMapClip = { auto, HOLD, run, ensureCore, length: (P) => { const d = root.PRV_R.maps(P.id, P); return d ? d.len : 0; } };
})(typeof window !== "undefined" ? window : globalThis);
