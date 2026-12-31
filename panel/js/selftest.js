/* FLUX v5.18, v6.9 — Ayarlar → "Premiere testi" (yalnız Premiere Pro). v6.9: araçlar da denenir, sonuç herkesin anlayacağı cümlelerle yazılır (plain),
 * özet tek düğmeyle kopyalanır ve masaüstüne not olarak kaydedilir; teknik ayrıntı raporun altındadır.
 * Öğeleri kullanıcının Premiere'inde, ayrı bir "FLUX Test" sekansında tek tek ekler (karta tıklamakla aynı yol), sonucu ölçer,
 * her öğeden kare alır ve "FLUX Test" klasörüne rapor yazar: rapor.txt + sayfa_N.jpg (küçük kareler, sorunlular işaretli).
 * Host tarafı: jsx/host.jsx PR.test. Hiçbir şey internete gönderilmez.
 */
(function () {
  "use strict";
  const TX = {
    tr: {
      row: "Premiere testi", btn: "Testi aç", title: "Premiere testi",
      sub: "FLUX'taki her öğeyi ve her aracı ayrı bir test sekansında tek tek dener, sorunları sade dille yazar. Kendi sekansına dokunmaz. Test sürerken Premiere'i kullanma.",
      cats: { tools: "Araçlar", text: "Yazılar", trans: "Geçişler", shape: "Şekiller", counter: "Sayaçlar", loc: "Konum", band: "Reklam bandı", bg: "Arka planlar", overlay: "Kaplamalar", look: "Stiller", el: "Elementler", camera: "Kamera" },
      start: "Başlat", stop: "Durdur", close: "Kapat", open: "Klasörü aç", pick: "En az bir tür seç.",
      prep: "Hazırlanıyor…", now: (i, n, nm) => `${i} / ${n}: ${nm}`, stopped: "Durduruldu.", done: (o, w, b) => (w + b ? `Bitti. ${o} tanesi sağlam, ${b} tanesi çalışmıyor, ${w} tanesine bakmak lazım.` : `Bitti. ${o} tanesinin hepsi sağlam.`), copy: "Sonucu kopyala", copied: "Kopyalandı. Sohbete yapıştırıp gönder.", desk: (p) => "Not masaüstünde: " + p,
      send: "Sonucu kopyala, bize gönder. İstersen klasördeki sayfa resimlerini de ekle.", fail: "Test başlatılamadı: ", noseq: "Test sekansı açılamadı. Testi yeniden başlat."
    },
    en: {
      row: "Premiere test", btn: "Open test", title: "Premiere test",
      sub: "Tries every FLUX item and every tool one by one in a separate test sequence and explains problems in plain words. Your own sequence isn't touched. Don't use Premiere while it runs.",
      cats: { tools: "Tools", text: "Text", trans: "Transitions", shape: "Shapes", counter: "Counters", loc: "Location", band: "Ad band", bg: "Backgrounds", overlay: "Overlays", look: "Styles", el: "Elements", camera: "Camera" },
      start: "Start", stop: "Stop", close: "Close", open: "Open folder", pick: "Pick at least one group.",
      prep: "Preparing…", now: (i, n, nm) => `${i} / ${n}: ${nm}`, stopped: "Stopped.", done: (o, w, b) => (w + b ? `Done. ${o} work, ${b} do not work, ${w} need a look.` : `Done. All ${o} work.`), copy: "Copy result", copied: "Copied. Paste it into the chat and send it.", desk: (p) => "Note on your desktop: " + p,
      send: "Copy the result and send it to us. You can add the page images from the folder too.", fail: "The test couldn't start: ", noseq: "The test sequence couldn't be opened. Start the test again."
    }
  };
  const CATS = ["tools", "text", "trans", "shape", "counter", "loc", "band", "bg", "overlay", "look", "el", "camera"];
  const lang = () => { try { return JSON.parse(localStorage.getItem("moraj.v3") || "{}").lang === "en" ? "en" : "tr"; } catch (e) { return "tr"; } };
  const L = () => TX[lang()], $ = (s) => document.querySelector(s), H = () => window.FluxHost;
  const W = 1920, HH = 1080, FPS = 25, D = 4; // test klipleri: A (0-4 sn) + B (4-8 sn)
  const SW = 192, SH = 108; // ölçüm boyutu
  let stop = false, busy = false, dir = "", last = null;

  async function host(P) {
    const r = String(await H().evalScript("Moraj.test(" + JSON.stringify(P) + ")") || "");
    if (!/^OK\|/.test(r)) throw new Error(r || "NOHOST");
    return JSON.parse(r.slice(3));
  }
  const io = () => window.PRCLIP.io || window.PRCLIP.nodeIO();
  const toPNG = (c, type, q) => new Promise((res) => c.toBlob((b) => { const f = new FileReader(); f.onload = () => res(new Uint8Array(f.result)); f.readAsArrayBuffer(b); }, type || "image/png", q));
  // Test klibi: düz gri tonlar + ince ızgara (A açık, B koyu); beyaz / siyah / vurgu renkli yazıların hepsi seçilir
  async function base(k) {
    const mp = dir + "/FLUX_test_" + k + ".mov"; if (io().exists(mp)) return mp; // önceki testten: Premiere dosyayı açık tutuyor olabilir
    const c = document.createElement("canvas"); c.width = W; c.height = HH; const g = c.getContext("2d");
    g.fillStyle = k === "a" ? "#6F7F92" : "#8A5F46"; g.fillRect(0, 0, W, HH); g.fillStyle = "rgba(255,255,255,.10)";
    for (let x = 0; x < W; x += 120) g.fillRect(x, 0, 2, HH); for (let y = 0; y < HH; y += 120) g.fillRect(0, y, W, 2);
    g.font = "700 60px sans-serif"; g.fillText(k.toUpperCase(), 40, 80);
    const png = await toPNG(c), w = await window.PRCLIP.mov.create(io(), mp + ".part", { W, H: HH, fps: FPS });
    for (let i = 0; i < D * FPS; i++) await w.add(png);
    await w.finish(); await io().rename(mp + ".part", mp); return mp;
  }
  function img(path) {
    return new Promise((res) => {
      if (!path || path[0] === "!") return res(null);
      try {
        const u = io().bytes(path); if (!u) return res(null);
        const url = URL.createObjectURL(new Blob([u], { type: "image/png" })), im = new Image();
        im.onload = () => { URL.revokeObjectURL(url); res(im); }; im.onerror = () => { URL.revokeObjectURL(url); res(null); }; im.src = url;
      } catch (e) { res(null); }
    });
  }
  function small(im) { const c = document.createElement("canvas"); c.width = SW; c.height = SH; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, SW, SH); return g.getImageData(0, 0, SW, SH).data; }
  // Zeminden farklı alan: oran + sınır kutusu (0..1) + kenara değen yönler
  function measure(a, b) {
    let n = 0, x0 = SW, x1 = -1, y0 = SH, y1 = -1;
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) { const i = (y * SW + x) * 4; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 42) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (!n) return { f: 0, w: 0, h: 0, edge: "" };
    return { f: n / (SW * SH), w: (x1 - x0 + 1) / SW, h: (y1 - y0 + 1) / SH, edge: (x0 === 0 ? "sol " : "") + (x1 === SW - 1 ? "sağ " : "") + (y0 === 0 ? "üst " : "") + (y1 === SH - 1 ? "alt" : "") };
  }
  const selOf = (cat) => cat === "trans" ? "cut" : (cat === "camera" || cat === "look" || cat === "overlay" || (cat === "text" && H().prefs().text === "own")) ? "clip" : "";
  const INS = ["text", "shape", "counter", "loc", "band", "bg", "el", "trans"]; // yeni klip bekleyen türler

  // Tek öğenin değerlendirmesi: [durum, nedenler]
  function judge(it) {
    const bad = [], w = [];
    if (!/^OK\|/.test(it.res)) bad.push(it.res.slice(0, 160) || "yanıt yok");
    const own = it.cat === "text" && it.mode === "own", need = INS.indexOf(it.cat) >= 0 && !own && !(it.cat === "trans" && /clips/.test(it.trMode || ""));
    if (!bad.length && need && !it.clips.length) bad.push("yeni klip yok");
    if (!bad.length && it.m.length) {
      const top = it.m.reduce((a, b) => (b.f > a.f ? b : a));
      if (top.f < 0.0015) bad.push(it.cat === "trans" ? "geçiş görünmüyor" : "karede görünmüyor");
      else if (it.cat === "text") {
        if (top.w < 0.14) w.push("küçük: genişlik %" + Math.round(top.w * 100));
        if (/sol|sağ/.test(top.edge) && top.w < 1) w.push("kenara değiyor: " + top.edge.trim());
      }
    }
    if (!bad.length && it.shotErr) w.push("kare alınamadı: " + it.shotErr);
    if (!bad.length && /(CLIP_|NATIVE|NEST|NOT:|FALLBACK)/.test(it.res) || (!bad.length && /WIPE_COVER/.test(it.res) && it.m.length)) w.push(it.res.replace(/^OK\|\d+\|/, "").slice(0, 120));
    return [bad.length ? "HATA" : w.length ? "ŞÜPHELİ" : "TAMAM", bad.concat(w)];
  }

  // ---------------- Sade dil: teknik sonuç -> kullanıcının anlayacağı tek cümle ----------------
  const KIND = { tr: { text: "yazı efekti", trans: "geçişi", shape: "şekli", counter: "sayacı", loc: "konum öğesi", band: "reklam bandı", bg: "arka planı", overlay: "kaplaması", look: "stili", el: "elementi", camera: "kamera hareketi", tools: "aracı" },
    en: { text: "text effect", trans: "transition", shape: "shape", counter: "counter", loc: "location item", band: "ad band", bg: "background", overlay: "overlay", look: "style", el: "element", camera: "camera move", tools: "tool" } };
  function nameOf(it) { if (it.name) return it.name; let f = null; try { f = H().find(it.cat, it.id); } catch (e) { } return f ? (lang() === "en" ? f.en : f.tr) || it.id : it.id; }
  function plain(it) {
    const en = lang() === "en", w = it.why.join("; ") + " " + it.res, nm = "“" + nameOf(it) + "” " + KIND[en ? "en" : "tr"][it.cat], say2 = (a, b) => nm + (en ? " " + b : " " + a);
    if (it.st === "TAMAM") return nm;
    if (it.cat === "tools") return nm + ": " + (it.note || (en ? "does not work." : "çalışmıyor."));
    if (it.st === "HATA") {
      if (/görünmüyor/.test(w)) return say2("ekleniyor ama ekranda görünmüyor.", "is added but cannot be seen.");
      if (/yeni klip yok/.test(w)) return say2("Premiere'e gelmiyor.", "does not arrive in Premiere.");
      if (/CLIP_RENDER|CLIP_MISSING|CLIP_WRITE/.test(w)) return say2("için video (MOV) hazırlanamıyor.", "cannot make its video (MOV).");
      if (/CLIP_IMPORT/.test(w)) return say2("MOV olarak hazırlanıyor ama Premiere içeri almıyor.", "makes its MOV but Premiere does not import it.");
      if (/MGT_/.test(w)) return say2("şablonu Premiere'de açılmıyor.", "template does not open in Premiere.");
      if (/FX3_QE|FX_|EFFECT|NOFX/.test(w)) return say2("için gereken Premiere efekti bulunamadı.", "needs a Premiere effect that was not found.");
      if (/TEST_SEQ|yeniden başlat|again/.test(w)) return say2("denenirken test sekansı kapandı.", "could not be tried: the test sequence was closed.");
      if (/PR_NA|AE_ONLY/.test(w)) return say2("Premiere'de yok, yalnız After Effects'te çalışıyor.", "is not in Premiere, it only works in After Effects.");
      return say2("çalışmıyor.", "does not work.");
    }
    if (/küçük/.test(w)) return say2("çok küçük çıkıyor.", "comes out very small.");
    if (/kenara/.test(w)) return say2("ekranın kenarından taşıyor.", "runs past the edge of the screen.");
    if (/kare alınamadı/.test(w)) return say2("eklendi ama görüntüsü denetlenemedi.", "was added but its picture could not be checked.");
    if (/FONT/.test(w)) return say2("doğru fontla gelmiyor.", "does not use the right font.");
    return say2("geliyor ama yedek yolla; görünümünü kontrol et.", "arrives through a backup route; check how it looks.");
  }
  /** Kopyalanacak ve masaüstüne yazılacak özet */
  function summary(R) {
    const en = lang() === "en", B2 = R.items.filter((x) => x.st === "HATA"), S2 = R.items.filter((x) => x.st === "ŞÜPHELİ"), okN = R.items.length - B2.length - S2.length, l = ["FLUX " + R.ver + " · " + (en ? "Premiere test" : "Premiere testi") + " · " + new Date(R.when).toLocaleString(en ? "en" : "tr"), (R.stopped ? L().stopped + " " : "") + L().done(okN, S2.length, B2.length)];
    const list = (t, A) => { if (A.length) l.push("", t, ...A.map((x) => "- " + plain(x))); }; list(en ? "DOES NOT WORK:" : "ÇALIŞMAYANLAR:", B2); list(en ? "NEEDS A LOOK:" : "BAKILMASI GEREKENLER:", S2);
    if (R.shotErr) l.push("", en ? "Note: this Premiere does not give FLUX pictures of the sequence. Items were added, but how they look was not checked." : "Not: bu Premiere, FLUX'a sekansın görüntüsünü vermiyor. Öğeler eklendi ama nasıl göründükleri denetlenmedi.");
    if (R.speed) l.push("", (en ? "Speed: " : "Hız: ") + (R.speed > 60 ? (en ? "this computer prepares clips slowly. Settings, Performance, Saver helps." : "bu bilgisayar klipleri yavaş hazırlıyor. Ayarlar, Performans, Tasarruf iyi gelir.") : (en ? "clips are prepared quickly." : "klipler hızlı hazırlanıyor.")) + " (" + Math.round(R.speed) + " ms)");
    if (B2.length + S2.length) l.push("", en ? "For the developer:" : "Geliştirici için:", ...B2.concat(S2).slice(0, 60).map((x) => x.cat + "/" + x.id + " " + (x.why.join("; ") || x.res).replace(/\s+/g, " ").slice(0, 110))); l.push("Premiere " + ((R.seq || {}).ver || "?") + " · " + navigator.platform);
    return l.join("\r\n");
  }

  // ---------------- Araçlar: her biri test sekansında gerçek işini bir kez yapar ----------------
  const mgt = async (op, a) => { const r = String(await H().evalScript("Moraj.mgt(" + JSON.stringify(op) + ", " + JSON.stringify(Object.assign({ ext: H().extPath() }, a || {})) + ")") || ""); if (!/^OK\|/.test(r)) throw new Error(r || "NOHOST"); const q = r.slice(3); try { return JSON.parse(q); } catch (e) { return q; } };
  const warnE = (note, why) => Object.assign(new Error(why || note), { warn: 1, note }), badE = (note, why) => Object.assign(new Error(why || note), { note });
  /** Test sesi: 0-2 sn ses, 2-3 sn sessizlik, 3-8 sn ses (16 bit mono WAV) */
  function wav() { const sr = 16000, n = sr * 8, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); }; s(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); s(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, "data"); v.setUint32(40, n * 2, true); for (let i = 0; i < n; i++) { const t = i / sr, on = t < 2 || t > 3; v.setInt16(44 + i * 2, on ? Math.sin(t * 6.283 * 180) * (0.6 + 0.4 * Math.sin(t * 19)) * 9000 : 0, true); } return new Uint8Array(b); }
  const tx = (a, b) => (lang() === "en" ? b : a);
  async function withAudio() { const p = dir + "/FLUX_test_ses.wav"; if (!io().exists(p)) await io().writeFile(p, wav()); if (!(Number(await host({ op: "audio", file: p })) > 0)) throw badE(tx("test sesi sekansa eklenemedi.", "the test sound could not be added.")); }
  const TOOLS = {
    async subs() {
      await withAudio(); const S = window.FluxSubs, E = S.engine(); if (!E) throw badE(tx("dinleme motoru yüklenemedi.", "the listening engine did not load."));
      const I = await mgt("sbinfo"); if (!I.tr || !I.tr.length) throw badE(tx("sekanstaki sesi görmüyor.", "does not see the sound in the sequence."));
      if (E.ready()) { try { await S.hear({ rng: "all", ctl: { stop: false } }); } catch (e) { if (e.code !== "ASR_NOSPEECH") throw badE(tx("sesi okuyamıyor.", "cannot read the sound."), e.code + " " + (e.detail || e.message)); } } // test sesinde konuşma yok: "konuşma bulunamadı" doğru yanıttır
      const x = await mgt("sbplace", { id: I.id, key: "text_caption", vi: 1, s: 1, e: 3, x: 0.5, y: 0.8, sz: 1, wp: 400, fx: "rise", writes: [] }); if (!x.id) throw badE(tx("satırı sekansa ekleyemiyor.", "cannot add a line to the sequence.")); if ((x.w || []).indexOf("SB_TRIM") >= 0) throw badE(tx("satırın süresini ayarlayamıyor, yazı uzun kalıyor.", "cannot shorten the line."), x.w.join());
      if (!E.ready()) throw warnE(tx("dinleme paketi henüz indirilmemiş. Aracı açıp indirince çalışır.", "the listening pack is not downloaded yet."), "ASR yok");
    },
    async emph() {
      const E = window.FluxEmph, I = await mgt("sbinfo"); await E.findFonts(); if (!E.st.hand || !E.st.serif) throw badE(tx("el yazısı ya da şerif font bulunamadı.", "the handwriting or serif font was not found."));
      const L = []; for (const [i, a] of [["rise", 0], ["pop", 2.5], ["write", 5]].entries()) { const x = await mgt("emput", { id: I.id, key: i === 1 ? "text_caption_box" : "text_caption", vi: 1, s: a[1], e: a[1] + 2, x: 0.5, y: 0.5, sz: 2, wp: 500, tw: 500, anim: a[0], out: 1, writes: [] }); if (!x.id) throw badE(tx("yazıyı sekansa ekleyemiyor.", "cannot add text.")); L.push([x.id, a[1], a[1] + 2]); if ((x.w || []).indexOf("SB_FX") >= 0) throw warnE(tx("yazı geliyor ama animasyonu eklenemiyor.", "text arrives without its animation."), x.w.join()); }
      const C = await mgt("sbcheck", { id: I.id, L }); if (C.miss && C.miss.length) throw badE(tx("yazılar yerinde ya da süresinde kalmıyor.", "titles do not keep their place or length."), JSON.stringify(C));
      const b = E.markBox("ring", 500, 110, "#ACDB3C", 2, 1), D = String(await H().evalScript("Moraj.info()") || ""), X = /^OK\|/.test(D) ? JSON.parse(D.slice(3)) : {}, c = await window.PRCLIP.render("emph", "ring", b.P, { W: b.W, H: b.H, fps: I.fps || FPS, dur: 2, dir: X.cdir || X.dir || dir, fmt: "mov" }); if (c.err) throw badE(tx("daire ve oklar için video hazırlanamıyor.", "cannot make the video for circles and arrows."), c.err);
      const m = await mgt("emclip", { id: I.id, path: c.path, vi: 2, not: 1, s: 0, e: 2, x: 0.5, y: 0.5, out: 1 }).catch((e) => { throw badE(tx("daire ve oklar sekansa gelmiyor.", "circles and arrows do not arrive."), e.message); }); if (!m.id) throw badE(tx("daire ve oklar sekansa gelmiyor.", "circles and arrows do not arrive."));
    },
    async silence() {
      await withAudio(); const I = await mgt("scinfo"); if (!I.tr || !I.tr.length) throw badE(tx("sekanstaki sesi görmüyor.", "does not see the sound.")); const C = await mgt("scbegin", { id: I.id, name: "FLUX Test kopya" }).catch((e) => { throw badE(tx("sekansın kopyasını açamıyor.", "cannot open a copy of the sequence."), e.message); });
      try { await mgt("sccut", { id: C.id, a: I.tr.map((x) => x.i), T: [2, 3] }); await mgt("screm", { id: C.id, a: I.tr.map((x) => x.i), R: [[2, 3]] }); await mgt("scend", { id: C.id, a: I.tr.map((x) => x.i) }); } catch (e) { throw badE(tx("sessiz yeri kesemiyor.", "cannot cut the silent part."), e.message); } finally { try { await mgt("scdel", { id: C.id, src: I.id }); } catch (e) { } await host({ op: "back" }); }
    },
    async seqcopy() {
      const I = await mgt("sqinfo"); let R = null; try { R = await mgt("sqmake", { id: I.id, w: 1080, h: 1920, num: 9, den: 16, how: "fill", name: "FLUX Test 9x16" }); await mgt("sqopen", { id: R.id }); const J = await mgt("sqinfo"); if (J.w !== 1080 || J.h !== 1920) throw new Error(J.w + "x" + J.h); if (R.miss) throw warnE(tx("bazı klipler yeni boya uyarlanamadı.", "some clips could not be fitted."), "miss " + R.miss); } catch (e) { if (e.note) throw e; throw badE(tx("dikey kopya oluşturamıyor.", "cannot make a vertical copy."), e.message); } finally { await host({ op: "back" }); if (R) { try { await host({ op: "delcopy", id: R.id }); } catch (e) { } } }
    },
    async projorg() { const x = await mgt("pjscan").catch((e) => { throw badE(tx("projeyi okuyamıyor.", "cannot read the project."), e.message); }); if (!x || !x.k) throw badE(tx("projeyi okuyamıyor.", "cannot read the project.")); }, // yalnız okur: kullanıcının projesi taşınmaz
    async brand() {
      const c = document.createElement("canvas"); c.width = W; c.height = HH; const g = c.getContext("2d"); g.fillStyle = "#ACDB3C"; g.fillRect(80, 880, 1760, 120); const f = dir + "/FLUX_test_kit.png"; await io().writeFile(f, await toPNG(c)); await mgt("brkit", { file: f, w: W, h: HH, name: "test", anim: "fade", len: "five" }).catch((e) => { throw badE(tx("logo ve alt bandı sekansa ekleyemiyor.", "cannot add the logo and footer."), e.message); });
      const it = await host({ op: "items" }); if (!it.some((x) => x.tr > 0)) throw badE(tx("logo ve alt band sekansa gelmiyor.", "the logo and footer do not arrive."));
    },
    async newText() { const id = H().list("text")[0], r = await H().apply("text", id); if (!/^OK\|/.test(r.res)) throw badE(tx("yeni yazı oluşturamıyor.", "cannot create new text."), r.res); },
    async fonts() { const F = window.FluxFonts; if (F && F.missing) { const m = F.missing(); if (m.length) throw warnE(tx(m.length + " font kurulu değil: " + m.slice(0, 4).join(", ") + ". Fontlar aracından kur.", m.length + " fonts are not installed: " + m.slice(0, 4).join(", ") + "."), "font"); } if (F && F.fresh && F.fresh()) throw warnE(tx("fontlar yeni kuruldu. Premiere'i bir kez kapatıp aç.", "fonts were just installed. Restart Premiere once."), "font"); },
    async pal() { if (!(window.FluxPick && document.querySelector("#cpop"))) throw badE(tx("renk penceresi açılmıyor.", "the color window does not open.")); },
    async update() { if (!window.MorajUpdate) throw badE(tx("güncelleme denetimi yüklenemedi.", "the updater did not load.")); }
  };
  const toolList = () => { const T2 = window.I18N[lang()].toolT; return Object.keys(TOOLS).filter((k) => document.querySelector(`#toolGrid [data-tool="${k}"]`)).map((k) => ({ id: k, name: T2[k][0] })); };
  const listOf = (c) => (c === "tools" ? toolList().map((x) => x.id) : H().list(c));

  async function sheets(items) {
    items = items.filter((x) => x.cat !== "tools"); // araçların karesi yok
    const cols = 5, rows = 7, cw = 380, ch = 214, lh = 44, per = cols * rows, out = [];
    for (let s = 0; s * per < items.length; s++) {
      const part = items.slice(s * per, (s + 1) * per), c = document.createElement("canvas"); c.width = cols * cw; c.height = Math.ceil(part.length / cols) * (ch + lh);
      const g = c.getContext("2d"); g.fillStyle = "#0B0D0D"; g.fillRect(0, 0, c.width, c.height);
      part.forEach((it, i) => {
        const x = (i % cols) * cw, y = Math.floor(i / cols) * (ch + lh), T = it.th || [], k = T.length;
        if (!k) { g.fillStyle = "#222"; g.fillRect(x + 3, y + 3, cw - 6, ch - 6); }
        else if (k === 1) g.drawImage(T[0], x + 3, y + 3, cw - 6, ch - 6);
        else T.slice(0, 4).forEach((t, j) => g.drawImage(t, x + 3 + (j % 2) * (cw / 2 - 2), y + 3 + Math.floor(j / 2) * (ch / 2 - 2), cw / 2 - 4, ch / 2 - 4));
        g.fillStyle = it.st === "HATA" ? "#FF5A4A" : it.st === "TAMAM" ? "#ACDB3C" : "#FFC23C"; g.fillRect(x + 3, y + ch, 8, lh - 8);
        g.font = "700 17px sans-serif"; g.fillText((it.cat + "/" + it.id).slice(0, 38), x + 18, y + ch + 16);
        g.fillStyle = "#BBB"; g.font = "14px sans-serif"; g.fillText((it.why.join("; ") || "tamam").slice(0, 52), x + 18, y + ch + 34);
      });
      const name = "sayfa_" + (s + 1) + ".jpg"; await io().writeFile(dir + "/" + name, await toPNG(c, "image/jpeg", 0.86)); out.push(name);
    }
    return out;
  }
  function report(R) {
    const n = (s) => R.items.filter((x) => x.st === s).length, l = ["FLUX " + R.ver + " · Premiere testi · " + R.when, "Premiere " + R.seq.ver + " · " + navigator.platform + " · sekans " + R.seq.w + "x" + R.seq.h + " " + R.seq.fps + " fps",
      "", summary(R), "", "================ TEKNİK AYRINTI ================", "Ayarlar: " + JSON.stringify(R.prefs), "Kare alma: " + (R.way || "?"), "Sonuç: " + n("TAMAM") + " tamam, " + n("ŞÜPHELİ") + " şüpheli, " + n("HATA") + " hatalı" + (R.stopped ? " (yarıda durduruldu)" : ""), ""];
    R.items.slice().sort((a, b) => ["HATA", "ŞÜPHELİ", "TAMAM"].indexOf(a.st) - ["HATA", "ŞÜPHELİ", "TAMAM"].indexOf(b.st)).forEach((it) => {
      l.push(`[${it.st}] ${it.cat}/${it.id} (${(it.ms / 1000).toFixed(1)} sn) ${it.why.join("; ")}`);
      l.push("    yanıt: " + it.res); if (it.fxBad) l.push("    ayar: " + it.fxBad);
      if (it.m.length) l.push("    görünen: " + it.m.map((m) => `alan %${(m.f * 100).toFixed(1)} en %${Math.round(m.w * 100)} boy %${Math.round(m.h * 100)}${m.edge ? " kenar " + m.edge.trim() : ""}`).join(" | "));
      it.clips.forEach((c) => l.push(`    klip V${c.tr + 1} ${c.s.toFixed(2)}-${c.e.toFixed(2)} ölçek ${c.scale} ${c.name} [${c.file}] {${c.fx}}`));
    });
    return l.join("\r\n");
  }

  /** Notu masaüstüne yazar (OneDrive masaüstü dahil); olmazsa boş döner */
  async function toDesk(s) {
    try {
      const n = (window.cep_node && window.cep_node.require) || (typeof window.require === "function" ? window.require : null); if (!n) return ""; const h = n("os").homedir().replace(/\\/g, "/"), f = n("fs");
      for (const d of ["/OneDrive/Desktop", "/OneDrive/Masaüstü", "/Desktop", "/Masaüstü"]) if (f.existsSync(h + d)) { const p = h + d + "/FLUX test sonucu.txt"; await io().writeFile(p, new TextEncoder().encode("\ufeff" + s)); return p; }
    } catch (e) { } return "";
  }
  const live = (it) => { const e = $("#ptL"); if (!e || it.st === "TAMAM") return; const d = document.createElement("li"); d.className = it.st === "HATA" ? "bad" : "sus"; d.textContent = plain(it); e.appendChild(d); e.hidden = false; e.scrollTop = e.scrollHeight; };
  async function run(cats, say) {
    if (busy) return null; busy = true; stop = false;
    const F = H(), R = { when: new Date().toISOString(), ver: (window.MORAJ_CONFIG || {}).version || "?", prefs: F.prefs(), items: [], stopped: false }; last = R;
    let begun = false, oldTpl;
    try {
      say(L().prep); await F.ensureHost();
      dir = await host({ op: "dir" }); await io().mkdir(dir);
      const a = await base("a"), b = await base("b");
      R.seq = await host({ op: "begin", a, b, d: D, fps: FPS }); begun = true;
      const jobs = []; cats.forEach((c) => listOf(c).forEach((id) => jobs.push([c, id])));
      const tmp = dir + "/kare", rm = (p) => { try { if (p && p[0] !== "!") io().remove(p); } catch (e) { } };
      // Boş sekansın kareleri (karşılaştırma zemini)
      await host({ op: "reset", sel: "" });
      const T = { text: [0.5, 1.8, 3], trans: [D - 0.12, D - 0.04, D + 0.04, D + 0.12], def: [0.6, 1.8] }, ref = {};
      const tS = Date.now(), rp = await host({ op: "shots", t: [1, D + 1], base: tmp }), ra = await img(rp[0]), rb = await img(rp[1]); rp.forEach(rm);
      if (ra && rb) { ref.a = small(ra); ref.b = small(rb); } else R.shotErr = String(rp[0] || "dosya yok");
      try { R.way = await host({ op: "way" }); } catch (e) { } const slow = Date.now() - tS > 2400; // kare almak yavaşsa öğe başına tek kare
      oldTpl = F.tpl("");
      for (let i = 0; i < jobs.length; i++) {
        if (stop) { R.stopped = true; break; }
        const [cat, id] = jobs[i], it = { cat, id, res: "", msg: "", clips: [], m: [], th: [], ms: 0, mode: R.prefs.text, trMode: cat === "trans" ? R.prefs.trans : "" }, t0 = Date.now();
        if (cat === "tools") it.name = (toolList().find((x) => x.id === id) || {}).name;
        say(L().now(i + 1, jobs.length, nameOf(it)), (i + 1) / jobs.length);
        if (cat === "tools") {
          try { await host({ op: "back" }); await host({ op: "reset", sel: "" }); await TOOLS[id](); it.res = "OK|1|"; it.st = "TAMAM"; it.why = []; } catch (e) { it.st = e.warn ? "ŞÜPHELİ" : "HATA"; it.note = e.note || ""; it.res = String((e && e.message) || e).slice(0, 300); it.why = [it.res]; }
          it.ms = Date.now() - t0; R.items.push(it); live(it); try { await host({ op: "back" }); } catch (e) { } continue;
        }
        try {
          F.tpl(/^ty_/.test(id) ? "" : cat === "text" ? "FLUX Deneme\nİkinci satır" : ""); // tipografi setleri kendi metniyle, yazılar iki satırla
          const before = await host({ op: "reset", sel: selOf(cat) }), r = await F.apply(cat, id); it.res = r.res; it.msg = r.msg;
          const after = await host({ op: "items" }); it.clips = after.filter((c) => !/^FLUX_test_[ab]\.mov$/.test(c.file));
          if (!it.clips.length) it.clips = after.filter((c) => { const o = before.find((x) => x.file === c.file); return !o || o.fx !== c.fx; });
          if (ref.a && /^OK\|/.test(it.res)) {
            const tt = !slow ? T[cat] || T.def : cat === "trans" ? [D - 0.04] : [1.8], ps = await host({ op: "shots", t: tt, base: tmp + "_" + i });
            for (let j = 0; j < ps.length; j++) {
              const im = await img(ps[j]); rm(ps[j]); if (!im) { it.shotErr = ps[j] || "dosya yok"; continue; }
              const d = small(im), th = document.createElement("canvas"); th.width = 374; th.height = 208; th.getContext("2d").drawImage(im, 0, 0, 374, 208); it.th.push(th); it.m.push(measure(d, tt[j] < D ? ref.a : ref.b));
            }
          } // hiç kare alınamıyorsa sebep öğelerde değil: raporun başında bir kez yazılır
          if (/FX3_PARAM/.test(it.res)) it.fxBad = await host({ op: "fxbad" });
        } catch (e) {
          it.res = it.res || "ERR|TEST|" + String((e && e.message) || e);
          if (/TEST_SEQ|NOHOST/.test(String(e && e.message))) { it.ms = Date.now() - t0; [it.st, it.why] = ["HATA", [L().noseq]]; R.items.push(it); R.stopped = true; break; }
        }
        it.ms = Date.now() - t0; [it.st, it.why] = judge(it); R.items.push(it); live(it);
        if (i % 20 === 19) await io().writeFile(dir + "/rapor.txt", new TextEncoder().encode("\ufeff" + report(R))); // yarıda kapanırsa da rapor kalsın
      }
      { const t0 = performance.now(), k = document.createElement("canvas"); k.width = W; k.height = HH; const g = k.getContext("2d"); for (let i = 0; i < 6; i++) { g.fillStyle = "#" + (i + 2) + "36"; g.fillRect(0, 0, W, HH); await toPNG(k); } R.speed = (performance.now() - t0) / 6; } // bir tam HD kareyi hazırlama süresi
      R.files = await sheets(R.items);
      await io().writeFile(dir + "/rapor.txt", new TextEncoder().encode("\ufeff" + report(R)));
      R.dir = dir; R.text = summary(R); R.desk = await toDesk(R.text);
    } catch (e) { R.err = String((e && e.message) || e); }
    finally {
      if (oldTpl !== undefined) F.tpl(oldTpl);
      if (begun) { try { await host({ op: "end" }); } catch (e) { } }
      busy = false;
    }
    return R;
  }

  // ---------------- Pencere ----------------
  function ensure() {
    if ($("#ptest")) return;
    const d = document.createElement("div"); d.className = "modal"; d.id = "ptest"; d.hidden = true;
    d.innerHTML = `<div class="sheet diag" role="dialog" aria-modal="true" aria-labelledby="ptT"><h2 id="ptT"></h2><p class="sub" id="ptS"></p>
      <div class="pt-cats" id="ptC"></div><div class="pt-bar"><i id="ptB"></i></div><p class="dg-sum" id="ptM" hidden></p><ul class="pt-l" id="ptL" hidden></ul><p class="dg-env" id="ptD"></p>
      <div class="row"><span class="fbmsg"></span><button class="btn primary" id="ptY" hidden></button><button class="btn ghost" id="ptO" hidden></button><button class="btn ghost" id="ptX"></button><button class="btn primary" id="ptG"></button></div></div>`;
    document.body.appendChild(d);
    $("#ptC").innerHTML = CATS.map((c) => `<label><input type="checkbox" value="${c}" checked><span></span></label>`).join("");
    $("#ptX").addEventListener("click", close); $("#ptG").addEventListener("click", go);
    $("#ptY").addEventListener("click", () => { const a = document.createElement("textarea"); a.value = last.text || summary(last); document.body.appendChild(a); a.select(); try { document.execCommand("copy"); } catch (e) { } a.remove(); $("#ptD").textContent = L().copied; });
    $("#ptO").addEventListener("click", () => { host({ op: "open", dir }).catch(() => { }); });
  }
  const say = (m, u, k) => { const e = $("#ptM"); e.hidden = false; e.textContent = m; e.className = "dg-sum " + (k || ""); if (u !== undefined) $("#ptB").style.width = Math.round(u * 100) + "%"; };
  function labels() {
    const t = L(), p = (s, v) => { const e = $(s); if (e && e.textContent !== v) e.textContent = v; };
    p("#setL9", t.row); p("#setTest", t.btn); if (!$("#ptest")) return;
    p("#ptT", t.title); p("#ptS", t.sub); p("#ptO", t.open); p("#ptY", t.copy); p("#ptX", t.close); p("#ptG", busy ? t.stop : t.start);
    document.querySelectorAll("#ptC label").forEach((l) => { const c = l.querySelector("input").value, n = listOf(c).length; l.hidden = !n; const s = l.querySelector("span"), v = t.cats[c] + " (" + n + ")"; if (s.textContent !== v) s.textContent = v; });
  }
  async function go() {
    if (busy) { stop = true; return; }
    const cats = [...document.querySelectorAll("#ptC input:checked")].map((x) => x.value).filter((c) => listOf(c).length); if (!cats.length) return say(L().pick, 0, "warn");
    $("#ptO").hidden = $("#ptY").hidden = true; $("#ptD").textContent = ""; $("#ptL").innerHTML = ""; $("#ptL").hidden = true; $("#ptX").disabled = true; const job = run(cats, say); labels(); const R = await job; $("#ptX").disabled = false; labels();
    if (!R) return;
    if (R.err) return say(/TEST_SEQ/.test(R.err) ? L().noseq : L().fail + R.err, 0, "err");
    const n = (s) => R.items.filter((x) => x.st === s).length; say((R.stopped ? L().stopped + " " : "") + L().done(n("TAMAM"), n("ŞÜPHELİ"), n("HATA")) + (R.shotErr ? " " + (lang() === "en" ? "Their look was not checked." : "Görünümleri denetlenmedi.") : ""), 1, n("HATA") ? "err" : n("ŞÜPHELİ") ? "warn" : "ok");
    $("#ptD").textContent = L().send + (R.desk ? " " + L().desk(R.desk.split("/").pop()) : ""); $("#ptO").hidden = $("#ptY").hidden = false;
  }
  function open() { ensure(); labels(); const s = $("#set"); if (s) s.hidden = true; $("#ptest").hidden = false; }
  function close() { if (!busy) $("#ptest").hidden = true; }
  labels();
  if ($("#setTest")) $("#setTest").addEventListener("click", open);
  if ($("#set")) new MutationObserver(labels).observe($("#set"), { attributes: true, subtree: true, childList: true });
  window.FluxTest = { run, open, last: () => last, _judge: judge, _plain: plain, _summary: summary, TOOLS, _measure: measure };
})();
