/* FLUX v5.18 — Ayarlar → "Premiere testi" (yalnız Premiere Pro)
 * Öğeleri kullanıcının Premiere'inde, ayrı bir "FLUX Test" sekansında tek tek ekler (karta tıklamakla aynı yol), sonucu ölçer,
 * her öğeden kare alır ve "FLUX Test" klasörüne rapor yazar: rapor.txt + sayfa_N.jpg (küçük kareler, sorunlular işaretli).
 * Host tarafı: jsx/host.jsx PR.test. Hiçbir şey internete gönderilmez.
 */
(function () {
  "use strict";
  const TX = {
    tr: {
      row: "Premiere testi", btn: "Testi aç", title: "Premiere testi",
      sub: "FLUX öğelerini ayrı bir test sekansında tek tek dener ve rapor yazar. Kendi sekansına dokunmaz. Test sürerken Premiere'i kullanma.",
      cats: { text: "Yazılar", trans: "Geçişler", shape: "Şekiller", counter: "Sayaçlar", loc: "Konum", band: "Reklam bandı", bg: "Arka planlar", overlay: "Kaplamalar", look: "Stiller", el: "Elementler", camera: "Kamera" },
      start: "Başlat", stop: "Durdur", close: "Kapat", open: "Klasörü aç", pick: "En az bir tür seç.",
      prep: "Hazırlanıyor…", now: (i, n, nm) => `${i} / ${n}: ${nm}`, stopped: "Durduruldu.", done: (o, w, b) => `Bitti: ${o} sağlam, ${w} şüpheli, ${b} hatalı.`,
      send: "Klasördeki rapor.txt ve sayfa resimlerini bize gönder.", fail: "Test başlatılamadı: ", noseq: "Test sekansı açılamadı. Testi yeniden başlat."
    },
    en: {
      row: "Premiere test", btn: "Open test", title: "Premiere test",
      sub: "Tries FLUX items one by one in a separate test sequence and writes a report. Your own sequence isn't touched. Don't use Premiere while it runs.",
      cats: { text: "Text", trans: "Transitions", shape: "Shapes", counter: "Counters", loc: "Location", band: "Ad band", bg: "Backgrounds", overlay: "Overlays", look: "Styles", el: "Elements", camera: "Camera" },
      start: "Start", stop: "Stop", close: "Close", open: "Open folder", pick: "Pick at least one group.",
      prep: "Preparing…", now: (i, n, nm) => `${i} / ${n}: ${nm}`, stopped: "Stopped.", done: (o, w, b) => `Done: ${o} fine, ${w} suspicious, ${b} failed.`,
      send: "Send us rapor.txt and the page images from the folder.", fail: "The test couldn't start: ", noseq: "The test sequence couldn't be opened. Start the test again."
    }
  };
  const CATS = ["text", "trans", "shape", "counter", "loc", "band", "bg", "overlay", "look", "el", "camera"], ON = ["text", "trans"];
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
    if (!bad.length && /(CLIP_|NATIVE|NEST|NOT:|WIPE_COVER|FALLBACK)/.test(it.res)) w.push(it.res.replace(/^OK\|\d+\|/, "").slice(0, 120));
    return [bad.length ? "HATA" : w.length ? "ŞÜPHELİ" : "TAMAM", bad.concat(w)];
  }

  async function sheets(items) {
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
      "Ayarlar: " + JSON.stringify(R.prefs), "Sonuç: " + n("TAMAM") + " tamam, " + n("ŞÜPHELİ") + " şüpheli, " + n("HATA") + " hatalı" + (R.stopped ? " (yarıda durduruldu)" : ""), ""];
    R.items.slice().sort((a, b) => ["HATA", "ŞÜPHELİ", "TAMAM"].indexOf(a.st) - ["HATA", "ŞÜPHELİ", "TAMAM"].indexOf(b.st)).forEach((it) => {
      l.push(`[${it.st}] ${it.cat}/${it.id} (${(it.ms / 1000).toFixed(1)} sn) ${it.why.join("; ")}`);
      l.push("    yanıt: " + it.res);
      if (it.m.length) l.push("    görünen: " + it.m.map((m) => `alan %${(m.f * 100).toFixed(1)} en %${Math.round(m.w * 100)} boy %${Math.round(m.h * 100)}${m.edge ? " kenar " + m.edge.trim() : ""}`).join(" | "));
      it.clips.forEach((c) => l.push(`    klip V${c.tr + 1} ${c.s.toFixed(2)}-${c.e.toFixed(2)} ölçek ${c.scale} ${c.name} [${c.file}] {${c.fx}}`));
    });
    return l.join("\r\n");
  }

  async function run(cats, say) {
    if (busy) return null; busy = true; stop = false;
    const F = H(), R = { when: new Date().toISOString(), ver: (window.MORAJ_CONFIG || {}).version || "?", prefs: F.prefs(), items: [], stopped: false }; last = R;
    let begun = false, oldTpl;
    try {
      say(L().prep); await F.ensureHost();
      dir = await host({ op: "dir" }); await io().mkdir(dir);
      const a = await base("a"), b = await base("b");
      R.seq = await host({ op: "begin", a, b, d: D, fps: FPS }); begun = true;
      const jobs = []; cats.forEach((c) => F.list(c).forEach((id) => jobs.push([c, id])));
      const tmp = dir + "/kare", rm = (p) => { try { if (p && p[0] !== "!") io().remove(p); } catch (e) { } };
      // Boş sekansın kareleri (karşılaştırma zemini)
      await host({ op: "reset", sel: "" });
      const T = { text: [0.5, 1.8, 3], trans: [D - 0.12, D - 0.04, D + 0.04, D + 0.12], def: [0.6, 1.8] }, ref = {};
      const rp = await host({ op: "shots", t: [1, D + 1], base: tmp }), ra = await img(rp[0]), rb = await img(rp[1]); rp.forEach(rm);
      if (ra && rb) { ref.a = small(ra); ref.b = small(rb); } else R.shotErr = String(rp[0] || "dosya yok");
      oldTpl = F.tpl("");
      for (let i = 0; i < jobs.length; i++) {
        if (stop) { R.stopped = true; break; }
        const [cat, id] = jobs[i], it = { cat, id, res: "", msg: "", clips: [], m: [], th: [], ms: 0, mode: R.prefs.text, trMode: cat === "trans" ? R.prefs.trans : "" }, t0 = Date.now();
        say(L().now(i + 1, jobs.length, cat + " / " + id), (i + 1) / jobs.length);
        try {
          F.tpl(/^ty_/.test(id) ? "" : cat === "text" ? "FLUX Deneme\nİkinci satır" : ""); // tipografi setleri kendi metniyle, yazılar iki satırla
          const before = await host({ op: "reset", sel: selOf(cat) }), r = await F.apply(cat, id); it.res = r.res; it.msg = r.msg;
          const after = await host({ op: "items" }); it.clips = after.filter((c) => !/^FLUX_test_[ab]\.mov$/.test(c.file));
          if (!it.clips.length) it.clips = after.filter((c) => { const o = before.find((x) => x.file === c.file); return !o || o.fx !== c.fx; });
          if (ref.a && /^OK\|/.test(it.res)) {
            const tt = T[cat] || T.def, ps = await host({ op: "shots", t: tt, base: tmp + "_" + i });
            for (let j = 0; j < ps.length; j++) {
              const im = await img(ps[j]); rm(ps[j]); if (!im) { it.shotErr = ps[j] || "dosya yok"; continue; }
              const d = small(im), th = document.createElement("canvas"); th.width = 374; th.height = 208; th.getContext("2d").drawImage(im, 0, 0, 374, 208); it.th.push(th); it.m.push(measure(d, tt[j] < D ? ref.a : ref.b));
            }
          } else if (R.shotErr) it.shotErr = R.shotErr;
        } catch (e) {
          it.res = it.res || "ERR|TEST|" + String((e && e.message) || e);
          if (/TEST_SEQ|NOHOST/.test(String(e && e.message))) { it.ms = Date.now() - t0; [it.st, it.why] = ["HATA", [L().noseq]]; R.items.push(it); R.stopped = true; break; }
        }
        it.ms = Date.now() - t0; [it.st, it.why] = judge(it); R.items.push(it);
        if (i % 20 === 19) await io().writeFile(dir + "/rapor.txt", new TextEncoder().encode("\ufeff" + report(R))); // yarıda kapanırsa da rapor kalsın
      }
      R.files = await sheets(R.items);
      await io().writeFile(dir + "/rapor.txt", new TextEncoder().encode("\ufeff" + report(R)));
      R.dir = dir;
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
      <div class="pt-cats" id="ptC"></div><div class="pt-bar"><i id="ptB"></i></div><p class="dg-sum" id="ptM" hidden></p><p class="dg-env" id="ptD"></p>
      <div class="row"><span class="fbmsg"></span><button class="btn ghost" id="ptO" hidden></button><button class="btn ghost" id="ptX"></button><button class="btn primary" id="ptG"></button></div></div>`;
    document.body.appendChild(d);
    $("#ptC").innerHTML = CATS.map((c) => `<label><input type="checkbox" value="${c}"${ON.indexOf(c) >= 0 ? " checked" : ""}><span></span></label>`).join("");
    $("#ptX").addEventListener("click", close); $("#ptG").addEventListener("click", go);
    $("#ptO").addEventListener("click", () => { host({ op: "open", dir }).catch(() => { }); });
  }
  const say = (m, u, k) => { const e = $("#ptM"); e.hidden = false; e.textContent = m; e.className = "dg-sum " + (k || ""); if (u !== undefined) $("#ptB").style.width = Math.round(u * 100) + "%"; };
  function labels() {
    const t = L(), p = (s, v) => { const e = $(s); if (e && e.textContent !== v) e.textContent = v; };
    p("#setL9", t.row); p("#setTest", t.btn); if (!$("#ptest")) return;
    p("#ptT", t.title); p("#ptS", t.sub); p("#ptO", t.open); p("#ptX", t.close); p("#ptG", busy ? t.stop : t.start);
    document.querySelectorAll("#ptC label").forEach((l) => { const c = l.querySelector("input").value, n = H().list(c).length; l.hidden = !n; const s = l.querySelector("span"), v = t.cats[c] + " (" + n + ")"; if (s.textContent !== v) s.textContent = v; });
  }
  async function go() {
    if (busy) { stop = true; return; }
    const cats = [...document.querySelectorAll("#ptC input:checked")].map((x) => x.value).filter((c) => H().list(c).length); if (!cats.length) return say(L().pick, 0, "warn");
    $("#ptO").hidden = true; $("#ptD").textContent = ""; $("#ptX").disabled = true; const job = run(cats, say); labels(); const R = await job; $("#ptX").disabled = false; labels();
    if (!R) return;
    if (R.err) return say(/TEST_SEQ/.test(R.err) ? L().noseq : L().fail + R.err, 0, "err");
    const n = (s) => R.items.filter((x) => x.st === s).length; say((R.stopped ? L().stopped + " " : "") + L().done(n("TAMAM"), n("ŞÜPHELİ"), n("HATA")), 1, n("HATA") ? "err" : n("ŞÜPHELİ") ? "warn" : "ok");
    $("#ptD").textContent = R.dir + " — " + L().send; $("#ptO").hidden = false;
  }
  function open() { ensure(); labels(); const s = $("#set"); if (s) s.hidden = true; $("#ptest").hidden = false; }
  function close() { if (!busy) $("#ptest").hidden = true; }
  labels();
  if ($("#setTest")) $("#setTest").addEventListener("click", open);
  if ($("#set")) new MutationObserver(labels).observe($("#set"), { attributes: true, subtree: true, childList: true });
  window.FluxTest = { run, open, last: () => last, _judge: judge, _measure: measure };
})();
