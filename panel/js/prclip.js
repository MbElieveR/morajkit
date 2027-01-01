/* FLUX v4.9 — Premiere "Hazır Klip" çekirdeği (sözleşme: tools/PRCLIP-API.md)
 *
 * Premiere'in ExtendScript'i yazı / şekil katmanı ya da ifade üretemez. Bu yüzden yazılar, callout'lar,
 * şekiller ve sayaçlar panelde <canvas> üzerinde kare kare çizilir ve şeffaf (alfa kanallı) bir
 * QuickTime MOV (PNG kodek, 32 bit RGBA) dosyasına yazılır; host (jsx/host.jsx PR.clip) dosyayı
 * "FLUX Klipler" kutusuna içe aktarıp oynatma imlecine koyar. Animasyon birebir korunur.
 *
 * Renderer kaydı (js/prv-*.js, ayrı dosyalar):
 *   (window.PRV_R = window.PRV_R || {})["text" | "shape" | "counter" | "loc" | "maps"] = function (id, P) { return { dur, draw(g, t, o) } | null; };
 *
 * window.PRCLIP = {
 *   supports(cat, id, P) -> bool
 *   render(cat, id, P, { W, H, fps, dur, dir, fmt }, onProgress) -> Promise<{ path, seqImg, dur, frames, cached } | { err }>
 *   preview(canvas, cat, id, P, t) -> bool
 *   cancel(), busy(), key(...), cached(...), mov: { create(io, path, opt) }, nodeIO()
 * }
 * Dosyalar Node fs ile akış hâlinde yazılır (CEP: --enable-nodejs + --mixed-context): bellek her an
 * yalnız birkaç PNG karesi kadar tutulur. Önce mdat (kareler), sonra moov; mdat boyutu en sonda yamalanır.
 */
(function (root) {
  "use strict";
  const CATS = ["text", "shape", "counter", "loc", "maps", "fx", "bg", "overlay", "look", "trans", "emph", "el"]; // v5.5 prfx3: "bg" / "overlay" hazır klip (js/prv-bg.js, js/prv-ovl.js), "look" yalnız önizleme (previewOnly) // "fx": AE Elementler video klibi (js/prv-fx.js; fx.jsx yüklenemezse) // "maps": After Effects harita klibi (js/prv-maps.js, host AE.clipImport)
  const VER = 1; // önbellek anahtarına girer: çıktı biçimi değişirse eski dosyalar yeniden üretilir

  // ------------------------------------------------------------------ Node fs (CEP / Node)
  function nodeReq() {
    try { if (root.require) return root.require; } catch (e) { }
    try { if (typeof require === "function") return require; } catch (e) { } // eslint-disable-line no-undef
    try { if (root.cep_node && root.cep_node.require) return root.cep_node.require; } catch (e) { }
    return null;
  }
  // Basit G/Ç arayüzü: testlerde (Playwright) başka bir uygulama verilebilir. Tüm yöntemler Promise ya da değer dönebilir.
  function nodeIO() {
    const req = nodeReq(); if (!req) return null;
    let fs, B;
    try { fs = req("fs"); B = req("buffer").Buffer; } catch (e) { return null; }
    const buf = (u8) => B.from(u8.buffer, u8.byteOffset, u8.byteLength);
    return {
      exists: (p) => { try { return fs.statSync(p).size > 0; } catch (e) { return false; } },
      isDir: (p) => { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } },
      mkdir: (p) => { try { fs.mkdirSync(p, { recursive: true }); } catch (e) { } return true; },
      open: (p) => fs.openSync(p, "w"),
      write: (fd, u8, pos) => { let o = 0; while (o < u8.byteLength) { o += fs.writeSync(fd, buf(u8.subarray(o)), 0, u8.byteLength - o, pos == null ? null : pos + o); } return o; },
      close: (fd) => fs.closeSync(fd),
      rename: (a, b) => { try { fs.unlinkSync(b); } catch (e) { } fs.renameSync(a, b); },
      remove: (p) => { try { fs.unlinkSync(p); } catch (e) { } },
      // Yalnız kendi oluşturduğumuz .part klasörünü siler (içindeki FLUX_*.png dosyaları)
      rmdir: (p) => { try { fs.readdirSync(p).forEach((f) => { if (/^FLUX_.*\.png$/i.test(f)) fs.unlinkSync(p + "/" + f); }); fs.rmdirSync(p); } catch (e) { } },
      bytes: (p) => { try { return new Uint8Array(fs.readFileSync(p)); } catch (e) { return null; } }, // v5.18 wipe kareleri
      writeFile: (p, u8) => { fs.writeFileSync(p, buf(u8)); return true; },
      read: (p) => { try { return fs.readFileSync(p, "utf8"); } catch (e) { return null; } } // v5.5 prcust: klip yan dosyası (.json)
    };
  }

  // ------------------------------------------------------------------ QuickTime MOV yazıcı (PNG kodek, 32 bit)
  const enc = (s) => { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; };
  // Kutu (atom) kurucu: parçalar Uint8Array ya da [tip, değer] dizisi
  function bytes(spec) {
    // spec: [["u8", v], ["u16", v], ["u32", v], ["u64", v], ["i16", v], ["str", "abcd"], ["raw", Uint8Array], ["zero", n]]
    let n = 0;
    for (const [k, v] of spec) n += k === "u8" ? 1 : k === "u16" || k === "i16" ? 2 : k === "u32" || k === "i32" ? 4 : k === "u64" ? 8 : k === "str" ? v.length : k === "raw" ? v.byteLength : v;
    const a = new Uint8Array(n), d = new DataView(a.buffer);
    let o = 0;
    for (const [k, v] of spec) {
      if (k === "u8") { d.setUint8(o, v); o += 1; }
      else if (k === "u16") { d.setUint16(o, v); o += 2; }
      else if (k === "i16") { d.setInt16(o, v); o += 2; }
      else if (k === "u32") { d.setUint32(o, v >>> 0); o += 4; }
      else if (k === "i32") { d.setInt32(o, v); o += 4; }
      else if (k === "u64") { d.setUint32(o, Math.floor(v / 4294967296)); d.setUint32(o + 4, v >>> 0); o += 8; }
      else if (k === "str") { a.set(enc(v), o); o += v.length; }
      else if (k === "raw") { a.set(v, o); o += v.byteLength; }
      else o += v; // zero
    }
    return a;
  }
  function cat(list) { let n = 0; list.forEach((x) => { n += x.byteLength; }); const a = new Uint8Array(n); let o = 0; list.forEach((x) => { a.set(x, o); o += x.byteLength; }); return a; }
  function box(type, ...parts) { const body = cat(parts); return cat([bytes([["u32", 8 + body.byteLength], ["str", type]]), body]); }
  function full(type, ver, flags, ...parts) { return box(type, bytes([["u8", ver], ["u8", (flags >> 16) & 255], ["u16", flags & 65535]]), ...parts); }
  const MATRIX = bytes([["u32", 0x00010000], ["u32", 0], ["u32", 0], ["u32", 0], ["u32", 0x00010000], ["u32", 0], ["u32", 0], ["u32", 0], ["u32", 0x40000000]]);
  const pstr = (s, len) => { const a = new Uint8Array(len); const b = enc(s).subarray(0, len - 1); a[0] = b.length; a.set(b, 1); return a; };

  // Sabit kare hızı -> (timescale, kare süresi). 23.976 / 29.97 / 59.94 gibi NTSC hızlar n*1000/1001 olarak yazılır.
  function timebase(fps) {
    fps = Number(fps) || 30;
    const n = Math.round(fps * 1.001);
    if (Math.abs(fps - n) > 0.005 && Math.abs(fps - n * 1000 / 1001) < 0.005) return { scale: n * 1000, delta: 1001, fps: n * 1000 / 1001 };
    const r = Math.round(fps);
    if (Math.abs(fps - r) < 0.0005) return { scale: r * 1000, delta: 1000, fps: r };
    return { scale: Math.round(fps * 1000), delta: 1000, fps: Math.round(fps * 1000) / 1000 };
  }

  function moov(o) {
    const { W, H, tb, sizes, offs } = o, N = sizes.length, dur = N * tb.delta;
    const mvhd = full("mvhd", 0, 0, bytes([["u32", 0], ["u32", 0], ["u32", tb.scale], ["u32", dur], ["u32", 0x00010000], ["u16", 0x0100], ["zero", 10], ["raw", MATRIX],
      ["u32", 0], ["u32", 0], ["u32", 0], ["u32", 0], ["u32", 0], ["u32", 0], ["u32", 2]]));
    const tkhd = full("tkhd", 0, 0xF, bytes([["u32", 0], ["u32", 0], ["u32", 1], ["u32", 0], ["u32", dur], ["zero", 8], ["u16", 0], ["u16", 0], ["u16", 0], ["u16", 0],
      ["raw", MATRIX], ["u32", W * 65536], ["u32", H * 65536]]));
    const elst = box("edts", full("elst", 0, 0, bytes([["u32", 1], ["u32", dur], ["u32", 0], ["u32", 0x00010000]])));
    const mdhd = full("mdhd", 0, 0, bytes([["u32", 0], ["u32", 0], ["u32", tb.scale], ["u32", dur], ["u16", 0x7FFF], ["u16", 0]])); // dil: belirsiz (Mac kodu 32767)
    const hdlrM = full("hdlr", 0, 0, bytes([["str", "mhlr"], ["str", "vide"], ["u32", 0], ["u32", 0], ["u32", 0], ["raw", pstr("FLUX Video Handler", 19)]]));
    const hdlrD = full("hdlr", 0, 0, bytes([["str", "dhlr"], ["str", "alis"], ["u32", 0], ["u32", 0], ["u32", 0], ["raw", pstr("FLUX Data Handler", 18)]]));
    const vmhd = full("vmhd", 0, 1, bytes([["u16", 0x40], ["u16", 0x8000], ["u16", 0x8000], ["u16", 0x8000]]));
    const dinf = box("dinf", full("dref", 0, 0, bytes([["u32", 1]]), full("alis", 0, 1)));
    const extra = o.colr ? [box("colr", bytes([["str", "nclc"], ["u16", 1], ["u16", 1], ["u16", 1]]))] : [];
    const png = box("png ", bytes([["zero", 6], ["u16", 1], ["u16", 0], ["u16", 0], ["str", "FLUX"], ["u32", 0], ["u32", 512], ["u16", W], ["u16", H],
      ["u32", 0x00480000], ["u32", 0x00480000], ["u32", 0], ["u16", 1], ["raw", pstr("PNG", 32)], ["u16", 32], ["i16", -1]]), ...extra);
    const stsd = full("stsd", 0, 0, bytes([["u32", 1]]), png);
    const stts = full("stts", 0, 0, bytes([["u32", 1], ["u32", N], ["u32", tb.delta]]));
    const stss = null; // PNG: her kare anahtar kare (stss yoksa hepsi eşitleme noktası)
    const stsc = full("stsc", 0, 0, bytes([["u32", 1], ["u32", 1], ["u32", 1], ["u32", 1]])); // her parça 1 örnek
    const sz = new Uint8Array(4 * N), dz = new DataView(sz.buffer); sizes.forEach((s, i) => dz.setUint32(i * 4, s));
    const stsz = full("stsz", 0, 0, bytes([["u32", 0], ["u32", N]]), sz);
    const big = offs.length && offs[offs.length - 1] > 0xFFFFFFFF;
    const co = new Uint8Array((big ? 8 : 4) * N), dc = new DataView(co.buffer);
    offs.forEach((x, i) => { if (big) { dc.setUint32(i * 8, Math.floor(x / 4294967296)); dc.setUint32(i * 8 + 4, x >>> 0); } else dc.setUint32(i * 4, x); });
    const stco = full(big ? "co64" : "stco", 0, 0, bytes([["u32", N]]), co);
    const stbl = box("stbl", ...[stsd, stts, stss, stsc, stsz, stco].filter(Boolean));
    const minf = box("minf", vmhd, hdlrD, dinf, stbl);
    const mdia = box("mdia", mdhd, hdlrM, minf);
    return box("moov", mvhd, box("trak", tkhd, elst, mdia));
  }

  // Akış yazıcı: create -> add(pngBytes) * N -> finish()
  async function movCreate(io, path, opt) {
    const W = Math.round(opt.W), H = Math.round(opt.H), tb = timebase(opt.fps);
    const fd = await io.open(path);
    const ftyp = box("ftyp", bytes([["str", "qt  "], ["u32", 0x00000200], ["str", "qt  "]]));
    // 'wide' + 'mdat'(boyut sonra): mdat 4 GB'ı aşarsa bu 16 bayt 64 bitlik mdat başlığına çevrilir
    const head = cat([ftyp, bytes([["u32", 8], ["str", "wide"], ["u32", 0], ["str", "mdat"]])]);
    await io.write(fd, head, 0);
    const wideAt = ftyp.byteLength, mdatAt = wideAt + 8;
    let pos = head.byteLength + (opt._pad > 0 ? opt._pad : 0); // _pad: yalnız test (seyrek dosya ile >4 GB co64 / 64 bit mdat)
    const sizes = [], offs = [];
    let closed = false;
    return {
      path, tb,
      get frames() { return sizes.length; },
      async add(png) {
        offs.push(pos); sizes.push(png.byteLength);
        await io.write(fd, png, pos); pos += png.byteLength;
      },
      async finish() {
        const data = pos - mdatAt - 8;
        if (data + 8 <= 0xFFFFFFFF) await io.write(fd, bytes([["u32", data + 8]]), mdatAt);
        else await io.write(fd, bytes([["u32", 1], ["str", "mdat"], ["u64", data + 16]]), wideAt);
        const m = moov({ W, H, tb, sizes, offs, colr: !!opt.colr });
        await io.write(fd, m, pos); pos += m.byteLength;
        await io.close(fd); closed = true;
        return { frames: sizes.length, bytes: pos, duration: sizes.length * tb.delta / tb.scale };
      },
      async abort() { if (!closed) { try { await io.close(fd); } catch (e) { } closed = true; } }
    };
  }

  // ------------------------------------------------------------------ Yardımcılar
  // FNV-1a (2 tohum -> 64 bit, 16 hex)
  function hash(s) {
    let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995) ^ (b >>> 15); }
    const h = (x) => ("0000000" + (x >>> 0).toString(16)).slice(-8);
    return h(a) + h(b);
  }
  function stable(v) { // anahtar sırasından bağımsız JSON
    if (v === null || typeof v !== "object") return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
    return "{" + Object.keys(v).sort().filter((k) => v[k] !== undefined && typeof v[k] !== "function").map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}";
  }
  const safe = (s) => String(s || "").replace(/[^A-Za-z0-9_-]+/g, "_").slice(0, 40);
  function fam() {
    let f = "";
    try { f = getComputedStyle(document.documentElement).getPropertyValue("--fp").trim() || getComputedStyle(document.documentElement).getPropertyValue("--fb").trim(); } catch (e) { } // v5.3: önizleme / üretim fontu Hakimi (css/typo.css)
    return f || '"Hakimi", "Segoe UI", sans-serif';
  }
  async function fontsReady(font) {
    try {
      if (!root.document || !document.fonts) return;
      const F = String(font || fam()).split(",")[0].trim();
      await Promise.all([400, 600, 700, 800, 900].map((w) => document.fonts.load(`${w} 40px ${F}`).catch(() => null)));
      await document.fonts.ready;
    } catch (e) { }
  }
  const tick = () => new Promise((r) => { if (root.MessageChannel) { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); } else setTimeout(r, 0); });
  function b64ToU8(b64) { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  // Kanvas -> PNG baytları (toBlob, yoksa toDataURL). toBlob çağrıldığı andaki kareyi alır: sonraki kare hemen çizilebilir.
  function toPNG(cv) {
    return new Promise((res, rej) => {
      try {
        if (cv.toBlob) {
          cv.toBlob((b) => {
            if (!b) { try { res(b64ToU8(cv.toDataURL("image/png").split(",")[1])); } catch (e) { rej(e); } return; }
            if (b.arrayBuffer) b.arrayBuffer().then((ab) => res(new Uint8Array(ab)), rej);
            else { const fr = new FileReader(); fr.onload = () => res(new Uint8Array(fr.result)); fr.onerror = rej; fr.readAsArrayBuffer(b); }
          }, "image/png");
          return;
        }
        res(b64ToU8(cv.toDataURL("image/png").split(",")[1]));
      } catch (e) { rej(e); }
    });
  }

  // ------------------------------------------------------------------ Renderer erişimi
  function getDef(cat, id, P) {
    if (CATS.indexOf(cat) < 0) return null;
    const R = root.PRV_R && root.PRV_R[cat];
    if (typeof R !== "function") return null;
    try { const d = R(id, P || {}); return d && typeof d.draw === "function" ? cxWrap(cat, d, P) : null; } catch (e) { return null; }
  }
  // v5.5 prcust: Özelleştir çekmecesinin genel alanları (P.cx.spd hız %, P.cx.op opaklık %) — yazı / şekil / sayaç / konum
  // renderer'ları için burada uygulanır (önizleme ve MOV aynı yoldan geçer). Hız: zaman ölçeği (giriş + çıkış hızlanır,
  // "Oto" süre kısalır); opaklık: kare ara tamponda çizilip tek alfa ile bindirilir (iç içe saydamlık doğru kalır).
  const CX_GEN = ["text", "shape", "counter", "loc", "el"];
  let OPB = null;
  function cxWrap(cat, d, P) {
    const cx = (P && P.cx) || {};
    if (CX_GEN.indexOf(cat) < 0 || d.cxSelf) return d;
    const spd = Math.min(1000, Math.max(10, Number(cx.spd) > 0 ? Number(cx.spd) : 100)) / 100;
    const op = cx.op === undefined || cx.op === null || cx.op === "" || isNaN(+cx.op) ? 1 : Math.min(1, Math.max(0, +cx.op / 100));
    if (Math.abs(spd - 1) < 1e-6 && op >= 0.999) return d;
    const D = Number(d.dur) > 0 ? Number(d.dur) / spd : d.dur;
    return Object.assign({}, d, {
      dur: D, spd, op,
      draw(g, t, o) {
        const o2 = Object.assign({}, o, { dur: (Number(o.dur) > 0 ? Number(o.dur) : D) * spd });
        if (op >= 0.999) return d.draw(g, t * spd, o2);
        if (op <= 0.001) return undefined;
        const W = g.canvas.width, H = g.canvas.height;
        if (!OPB || OPB.width !== W || OPB.height !== H) { OPB = document.createElement("canvas"); OPB.width = W; OPB.height = H; }
        const b = OPB.getContext("2d");
        b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = "source-over"; b.filter = "none"; b.clearRect(0, 0, W, H);
        b.save(); try { d.draw(b, t * spd, o2); } finally { b.restore(); }
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = op; g.drawImage(OPB, 0, 0); g.restore();
        return undefined;
      }
    });
  }
  const supports = (cat, id, P) => !!getDef(cat, id, P);
  function frameOpts(def, P, W, H, fps, dur) {
    return { W, H, fps, dur, P: P || {}, font: fam() };
  }
  function drawFrame(g, def, t, o) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.filter = "none";
    g.clearRect(0, 0, o.W, o.H);
    g.save();
    try { def.draw(g, t, o); } finally { g.restore(); }
  }
  // opt (v5.5 prcust, isteğe bağlı): { dur: klip süresi (yoksa renderer önerisi), fps } — MOV ile aynı zamanlama
  function frame(canvas, def, P, t, opt) {
    if (!def || !canvas) return false;
    opt = opt || {};
    const g = canvas.getContext("2d");
    const dur = Math.max(0.1, Number(opt.dur) || Number(def.dur) || 3), o = frameOpts(def, P, canvas.width, canvas.height, Number(opt.fps) || 30, dur);
    try { drawFrame(g, def, Math.max(0, Math.min(dur - 1e-6, Number(t) || 0)), o); return true; } catch (e) { return false; }
  }
  function preview(canvas, cat, id, P, t, opt) {
    return frame(canvas, getDef(cat, id, P), P, t, opt);
  }

  // ------------------------------------------------------------------ Ayar + önbellek
  const SKEY = "flux.prclip";
  const settings = () => { try { return Object.assign({ fmt: "mov" }, JSON.parse(localStorage.getItem(SKEY) || "{}")); } catch (e) { return { fmt: "mov" }; } };
  function setFormat(fmt) { try { const s = settings(); s.fmt = fmt === "png" ? "png" : "mov"; localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) { } }
  function plan(cat, id, P, opt) {
    const def = getDef(cat, id, P); if (!def) return null;
    const W = Math.max(2, Math.round(opt.W || 1920)), H = Math.max(2, Math.round(opt.H || 1080));
    const tb = timebase(opt.fps || 30), fps = tb.fps;
    const dur = Math.max(1 / fps, Number(opt.dur) || Number(def.dur) || 3);
    const fmt = (opt.fmt || settings().fmt) === "png" ? "png" : "mov";
    const N = Math.max(1, Math.round(dur * fps));
    const k = hash(stable({ v: VER, cat, id, P: P || {}, W, H, fps: +fps.toFixed(4), dur: +dur.toFixed(4), fmt }));
    const dir = String(opt.dir || "").replace(/\\/g, "/").replace(/\/+$/, "");
    const base = `FLUX_${cat}_${safe(id)}_${k}`;
    const path = fmt === "mov" ? `${dir}/${base}.mov` : `${dir}/${base}/${base}_00000.png`;
    return { def, W, H, fps, tb, dur, N, fmt, key: k, dir, base, path, folder: fmt === "png" ? `${dir}/${base}` : "" };
  }
  const key = (cat, id, P, opt) => { const p = plan(cat, id, P, opt); return p ? p.key : ""; };
  const READY = new Map(), FLIGHT = new Map(); // anahtar -> sonuç / devam eden Promise
  function cached(cat, id, P, opt, io) {
    const p = plan(cat, id, P, opt); if (!p || !p.dir) return null;
    const r = READY.get(p.key);
    io = io || PRCLIP.io || nodeIO();
    if (r) { if (!io || io.exists(r.path) === true) return Object.assign({}, r, { cached: true }); READY.delete(p.key); } // kullanıcı dosyayı sildiyse yeniden üret
    if (io && io.exists(p.path) === true) { const v = { path: p.path, seqImg: p.fmt === "png", dur: p.dur, frames: p.N, cached: true, key: p.key }; READY.set(p.key, v); return v; }
    return null;
  }

  // v5.5 prcust: klibin yanına ayar dosyası (<taban>.json: tür, kimlik, P.cx) — "Seçili klibi güncelle" ayarları buradan geri okur
  const metaPath = (p) => `${p.dir}/${p.base}.json`;
  async function sidecar(io, p, cat, id, P) {
    if (!io || !io.writeFile) return;
    try {
      const s = JSON.stringify({ v: 1, cat, id, cx: (P && P.cx) || {}, lang: (P && P.lang) || "" });
      const u8 = root.TextEncoder ? new TextEncoder().encode(s) : enc(unescape(encodeURIComponent(s)));
      await io.writeFile(metaPath(p), u8);
    } catch (e) { }
  }
  // Medya yolundan (FLUX_<tür>_<kimlik>_<16 hex>.mov | .../FLUX_..._00000.png) tür + kimlik + yan dosya yolu
  function parseClip(path) {
    const s = String(path || "").replace(/\\/g, "/"), m = /(?:^|\/)(FLUX_([a-z0-9]+)_([^/]+)_([0-9a-f]{16}))(?:\.mov|\/\1_\d{5}\.png)$/i.exec(s);
    if (!m) return null;
    const at = s.lastIndexOf("/" + m[1] + (/\.mov$/i.test(s) ? ".mov" : "/")), dir = at < 0 ? "" : s.slice(0, at) + "/";
    return { base: m[1], cat: m[2], id: m[3], key: m[4], meta: dir + m[1] + ".json" };
  }

  let cancelFlag = false, running = 0;
  const cancel = () => { if (running) cancelFlag = true; };

  // ------------------------------------------------------------------ Çizim döngüsü
  async function render(cat, id, P, opt, onProgress) {
    opt = opt || {};
    const io = opt.io || PRCLIP.io || nodeIO();
    const p = plan(cat, id, P, opt);
    if (!p) return { err: "ERR|AE_ONLY|" };
    if (p.def.previewOnly) return { err: "ERR|PR_FXONLY|" + id }; // v5.5: stil = Premiere efektleri, klip üretilmez
    if (!io) return { err: "ERR|CLIP_NODE|" };
    if (!p.dir) return { err: "ERR|CLIP_WRITE|" };
    const hit = !opt.force && cached(cat, id, P, opt, io);
    if (hit) { if (onProgress) try { onProgress(1, p.N, p.N); } catch (e) { } return hit; }
    if (FLIGHT.has(p.key)) {
      // Aynı klip zaten üretiliyor (ör. basılınca başlayan sürükle-bırak hazırlığı): ilerlemeyi oradan izle
      const f = FLIGHT.get(p.key); if (onProgress) f.listeners.push(onProgress);
      return f.promise;
    }
    const listeners = onProgress ? [onProgress] : [];
    const prog = (u, i) => { listeners.forEach((fn) => { try { fn(u, i, p.N); } catch (e) { } }); };
    const job = (async () => {
      running++;
      if (running === 1) cancelFlag = false;
      let w = null, fd = null;
      const part = p.fmt === "mov" ? p.path.replace(/\.mov$/, ".part.mov") : p.folder + ".part";
      try {
        await io.mkdir(p.dir);
        await fontsReady(opt.font);
        const cv = opt.canvas || document.createElement("canvas");
        cv.width = p.W; cv.height = p.H;
        const g = cv.getContext("2d", { alpha: true });
        const o = frameOpts(p.def, P, p.W, p.H, p.fps, p.dur);
        if (opt.font) o.font = opt.font;
        if (p.fmt === "mov") w = await movCreate(io, part, { W: p.W, H: p.H, fps: p.fps });
        else await io.mkdir(part);
        const sink = async (i, png) => {
          if (w) await w.add(png);
          else await io.writeFile(`${part}/${p.base}_${String(i).padStart(5, "0")}.png`, png);
        };
        const PF = root.FluxPerf, SL = PF ? PF.slice() : [60, 0], DEPTH = PF ? PF.cores() : 3, q = []; // en fazla 3 kare kodlanırken yeni kare çizilir
        let done = 0, last = 0;
        const drain = async () => { const x = q.shift(); await sink(x.i, await x.png); done++; };
        for (let i = 0; i < p.N; i++) {
          if (cancelFlag) throw new Error("CANCEL");
          drawFrame(g, p.def, i / p.fps, o);
          q.push({ i, png: toPNG(cv) });
          if (q.length >= DEPTH) await drain();
          const now = Date.now();
          if (now - last > SL[0]) { prog(done / p.N, done); if (SL[1]) await new Promise((r) => setTimeout(r, SL[1])); else await tick(); last = Date.now(); } // arada arayüz ve Premiere nefes alır
        }
        while (q.length) { if (cancelFlag) throw new Error("CANCEL"); await drain(); }
        if (w) { await w.finish(); w = null; await io.rename(part, p.path); }
        else {
          // PNG dizisi: .part klasöründen son klasöre
          await io.rename(part, p.folder);
        }
        prog(1, p.N);
        await sidecar(io, p, cat, id, P);
        const v = { path: p.path, seqImg: p.fmt === "png", dur: p.dur, frames: p.N, cached: false, key: p.key };
        READY.set(p.key, v);
        return v;
      } catch (e) {
        if (w) await w.abort();
        try { if (p.fmt === "mov") await io.remove(part); else if (io.rmdir) await io.rmdir(part); } catch (e2) { }
        if (e && e.message === "CANCEL") return { err: "ERR|CLIP_CANCEL|" };
        return { err: "ERR|CLIP_RENDER|" + String((e && e.message) || e) };
      } finally {
        running--; if (!running) cancelFlag = false;
        FLIGHT.delete(p.key); void fd;
      }
    })();
    FLIGHT.set(p.key, { promise: job, listeners });
    return job;
  }

  // PRCLIP.io: başka bir G/Ç (test / tarayıcı) verilebilir; exists() EŞZAMANLI olmalı (dragstart önbellek denetimi)
  const PRCLIP = root.PRCLIP = {
    io: null,
    supports, render, preview, frame, defOf: getDef, cancel, cached, key, plan,
    busy: () => running > 0,
    format: () => settings().fmt, setFormat,
    defDur: (cat, id, P) => { const d = getDef(cat, id, P); return d ? Number(d.dur) || 0 : 0; },
    mov: { create: movCreate, timebase }, nodeIO, hash, stable, fontsReady, parseClip,
    CATS
  };
})(typeof window !== "undefined" ? window : globalThis);
