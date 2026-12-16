/* FLUX güncelleyici (eski adı Moraj)
 * GitHub'daki herkese açık depodan son sürümü denetler; "Güncelle" ile panel dosyalarını yerinde değiştirir.
 * Birden çok depo adı denenir (yeni ad önce, eski ad yedek): depo yeniden adlandırılsa da güncelleme kopmaz.
 * Depo düzeni:  latest.json  -> { "version": "3.7.0", "ref": "v3.7.0", "notes": { "tr": "...", "en": "..." } }
 *               panel/       -> com.moraj.panel klasörünün içeriği
 * Depo herkese açıktır: anahtar gerekmez. Lisanslı dosyalar (sfx/lic_*, fonts/lic_*) depoda yoktur;
 * kurulum programıyla gelir ve güncellemede silinmez.
 */
(function () {
  "use strict";
  const CFG = window.MORAJ_CONFIG || {};
  const REPOS = (CFG.updateRepos && CFG.updateRepos.length ? CFG.updateRepos : [CFG.updateRepo]).filter(Boolean);
  let REPO = REPOS[0] || "";
  const CUR = CFG.version || "0.0.0";
  const LAST = "moraj.updLast";
  const KEEP = /(^|\/)lic_/;  // güncelleme paketinde olmasa da silinmeyecek dosyalar
  const cep = window.__adobe_cep__ || null;
  const nreq = (window.cep_node && window.cep_node.require) || (typeof window.require === "function" ? window.require : null);
  const $ = (s) => document.querySelector(s);

  const L = {
    tr: {
      title: "Güncelleme", check: "Şimdi denetle",
      none: (v) => `FLUX güncel (v${v}).`, avail: (v) => `Yeni sürüm hazır: v${v}`, btn: (v) => `Güncelle · v${v}`,
      dl: "İndiriliyor…", dlp: (p) => `İndiriliyor… %${p}`, dlm: (m) => `İndiriliyor… ${m} MB`, dlf: (k, n) => `İndiriliyor (yedek yol)… ${k}/${n}`,
      alt: "Paket indirilemedi, yedek yoldan deneniyor…",
      slow: "İndirme çok uzun sürdü ve durduruldu. İnternet/VPN/antivirüs codeload.github.com adresini engelliyor olabilir. Tekrar dene ya da son sürümü FLUX Kurulum ile bir kez elle kur.", wr: "Kuruluyor…", done: "Güncellendi. Panel yeniden yükleniyor…",
      restart: "Güncellendi. Tüm yenilikler için After Effects / Premiere'i bir kez kapatıp aç.",
      notFound: "Güncelleme kaynağı bulunamadı (depo gizli ya da taşınmış olabilir).",
      net: "GitHub'a ulaşılamadı. İnternet bağlantını kontrol et; olmazsa son sürümü FLUX Kurulum ile bir kez elle kur.", write: "Panel klasörüne yazılamadı. Son sürümü bir kez kurulum programıyla kur; sonraki güncellemeler buradan olur.",
      bad: "İndirilen paket bozuk görünüyor, güncelleme yapılmadı.", noNode: "Güncelleme yalnızca After Effects / Premiere Pro içinde çalışır.",
      checking: "Denetleniyor…", hint: "Panel açılışta ve 6 saatte bir yeni sürümü kendisi denetler.", ask: (v) => `FLUX v${v} kurulsun mu?`
    },
    en: {
      title: "Updates", check: "Check now",
      none: (v) => `FLUX is up to date (v${v}).`, avail: (v) => `New version ready: v${v}`, btn: (v) => `Update · v${v}`,
      dl: "Downloading…", dlp: (p) => `Downloading… ${p}%`, dlm: (m) => `Downloading… ${m} MB`, dlf: (k, n) => `Downloading (backup route)… ${k}/${n}`,
      alt: "Package download failed, trying a backup route…",
      slow: "The download took too long and was stopped. Your internet/VPN/antivirus may be blocking codeload.github.com. Try again, or install the latest version once with the FLUX installer.", wr: "Installing…", done: "Updated. Reloading the panel…",
      restart: "Updated. Restart After Effects / Premiere once for everything to take effect.",
      notFound: "The update source was not found (the repository may be private or moved).",
      net: "Could not reach GitHub. Check your internet connection; if it keeps failing, install the latest version once with the FLUX installer.", write: "Could not write to the panel folder. Install the latest version once with the installer; later updates work from here.",
      bad: "The downloaded package looks broken; nothing was changed.", noNode: "Updating only works inside After Effects / Premiere Pro.",
      checking: "Checking…", hint: "The panel checks for new versions on start and every 6 hours.", ask: (v) => `Install FLUX v${v}?`
    }
  };
  const lang = () => { try { return (JSON.parse(localStorage.getItem("moraj.v3") || "{}").lang === "en") ? "en" : "tr"; } catch (e) { return "tr"; } };
  const t = () => L[lang()];
  const newer = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };

  class UpdErr extends Error { constructor(code) { super(code); this.code = code; } }

  // ---- HTTPS (Node): yönlendirmeleri izler; boşta kalma + toplam süre sınırı; ilerleme bildirir ----
  // o: { hops, idle (ms), total (ms), prog(alınan, toplam) }
  function get(url, headers, o) {
    o = o || {};
    const https = nreq("https"), U = nreq("url"), hops = o.hops || 0;
    return new Promise((res, rej) => {
      let done = false, req = null, timer = null;
      const fin = (err, val) => { if (done) return; done = true; if (timer) clearTimeout(timer); if (err) { try { req && req.destroy(); } catch (e) { } rej(err); } else res(val); };
      if (o.total) timer = setTimeout(() => fin(new UpdErr("slow")), o.total);
      try {
        req = https.get(url, { headers: headers }, (r) => {
          if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && hops < 5) {
            r.resume();
            const next = U.resolve(url, r.headers.location), h = Object.assign({}, headers);
            if (U.parse(next).host !== U.parse(url).host) { delete h.Authorization; }
            if (timer) { clearTimeout(timer); timer = null; }
            done = true;
            return res(get(next, h, Object.assign({}, o, { hops: hops + 1 })));
          }
          const chunks = [], total = +(r.headers["content-length"] || 0);
          let got = 0;
          r.on("data", (c) => { chunks.push(c); got += c.length; if (o.prog) { try { o.prog(got, total); } catch (e) { } } });
          r.on("error", () => fin(new UpdErr("net")));
          r.on("aborted", () => fin(new UpdErr("net")));
          r.on("end", () => {
            if (r.statusCode === 404) return fin(new UpdErr("notFound"));
            if (r.statusCode !== 200) return fin(new UpdErr("net"));
            fin(null, nreq("buffer").Buffer.concat(chunks));
          });
        });
      } catch (e) { return fin(new UpdErr("net")); }
      req.on("error", () => fin(new UpdErr("net")));
      req.setTimeout(o.idle || 30000, () => fin(new UpdErr("net")));
    });
  }
  const H = { "User-Agent": "FLUX-Updater" };
  const latestUrl = () => "https://raw.githubusercontent.com/" + REPO + "/main/latest.json?t=" + Date.now();
  const zipUrls = (ref) => {
    const r = encodeURIComponent(ref || "main");
    return ["https://codeload.github.com/" + REPO + "/zip/" + r, "https://github.com/" + REPO + "/archive/" + r + ".zip"];
  };
  const rawUrl = (ref, rel) => "https://raw.githubusercontent.com/" + REPO + "/" + encodeURIComponent(ref || "main") + "/" + rel.split("/").map(encodeURIComponent).join("/");
  const mb = (n) => (n / 1048576).toFixed(1);

  // Zip indirilemezse yedek yol: dosyaları raw.githubusercontent.com'dan tek tek indir (files.json listesiyle)
  async function getRaw(ref, prog) {
    const list = JSON.parse((await get(rawUrl(ref, "files.json"), H, { idle: 30000, total: 60000 })).toString("utf8"));
    const F = list && list.files;
    if (!F || typeof F !== "object") throw new UpdErr("bad");
    const keys = Object.keys(F), P = {};
    let i = 0, n = 0;
    const one = async () => {
      while (i < keys.length) {
        const rel = keys[i++];
        let b = null;
        for (let a = 0; a < 3 && !b; a++) { try { b = await get(rawUrl(ref, "panel/" + rel), H, { idle: 30000, total: 120000 }); } catch (e) { if (e && e.code === "notFound") throw new UpdErr("bad"); if (a === 2) throw e; } }
        if (typeof F[rel] === "number" && b.length !== F[rel]) throw new UpdErr("bad");
        P[rel] = b; n++;
        if (prog) prog(n, keys.length);
      }
    };
    await Promise.all([one(), one(), one(), one(), one(), one()]);
    return P;
  }

  // Zip ile dene, olmazsa raw yedeği: { "<yol>": Buffer } (panel/ içeriği)
  async function fetchPanel(ref, onMsg) {
    const u = t();
    let lastErr = null;
    for (const url of zipUrls(ref)) {
      try {
        const buf = await get(url, H, { idle: 25000, total: 150000, prog: (g, tot) => onMsg(tot ? u.dlp(Math.min(99, Math.floor(g * 100 / tot))) : u.dlm(mb(g))) });
        const files = unzip(buf), P = {};
        // zipball: "<sahip>-<depo>-<sha>/panel/..." -> panel içeriği
        Object.keys(files).forEach((k) => { const m = k.match(/^[^/]+\/panel\/(.+)$/); if (m) P[m[1]] = files[k]; });
        return P;
      } catch (e) { lastErr = e; }
    }
    try {
      onMsg(u.alt);
      return await getRaw(ref, (k, n) => onMsg(u.dlf(k, n)));
    } catch (e) { throw (e && e.code === "bad") ? e : (lastErr && lastErr.code === "slow" ? lastErr : (e && e.code ? e : new UpdErr("net"))); }
  }

  // ---- ZIP açıcı (GitHub zipball: deflate / store) ----
  function unzip(buf) {
    const zlib = nreq("zlib"), out = {};
    let e = buf.length - 22;
    while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
    if (e < 0) throw new UpdErr("bad");
    const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16);
    for (let i = 0; i < n; i++) {
      if (buf.readUInt32LE(p) !== 0x02014b50) throw new UpdErr("bad");
      const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lo = buf.readUInt32LE(p + 42);
      const name = buf.slice(p + 46, p + 46 + nl).toString("utf8");
      p += 46 + nl + xl + cl;
      if (name.endsWith("/")) continue;
      const ds = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28), raw = buf.slice(ds, ds + csize);
      out[name] = method === 0 ? raw : (method === 8 ? zlib.inflateRawSync(raw) : null);
      if (!out[name]) throw new UpdErr("bad");
    }
    return out;
  }

  function extDir() {
    let p = decodeURIComponent((cep && cep.getSystemPath("extension")) || "").replace(/^file:\/{2,3}/, "");
    if (!/^[A-Za-z]:/.test(p) && p[0] !== "/") p = "/" + p;
    return p;
  }

  let info = null, busy = false;

  async function check(manual) {
    const u = t();
    if (!nreq || !REPOS.length) { if (manual) msg(u.noNode); return null; }
    if (manual) msg(u.checking);
    try {
      // Depo adlarını sırayla dene: bulunamayan (404) adı atla, ağ hatasında dur
      let j = null, lastErr = null;
      for (let i = 0; i < REPOS.length && !j; i++) {
        REPO = REPOS[i];
        try { j = JSON.parse((await get(latestUrl(), H, { idle: 20000, total: 40000 })).toString("utf8")); } catch (e) { lastErr = e; if (!e || e.code !== "notFound") throw e; }
      }
      if (!j) throw lastErr || new UpdErr("notFound");
      localStorage.setItem(LAST, String(Date.now()));
      info = newer(j.version, CUR) ? j : null;
      paint();
      if (manual) msg(info ? u.avail(j.version) : u.none(CUR));
      return info;
    } catch (e) { if (manual) msg(u[(e && e.code) || "net"] || u.net); return null; }
  }

  async function install() {
    if (!info || busy) return;
    const u = t(), btn = $("#updBtn"), fs = nreq("fs"), path = nreq("path");
    if (!window.confirm(u.ask(info.version) + (info.notes ? "\n\n" + (info.notes[lang()] || info.notes.tr || "") : ""))) return;
    busy = true;
    const say = (s) => { if (btn) btn.querySelector("span").textContent = s; msg(s); };
    try {
      say(u.dl);
      const P = await fetchPanel(info.ref, say);
      const man = P["CSXS/manifest.xml"], cfg = P["js/config.js"];
      if (!man || !cfg || !P["index.html"] || !P["jsx/host.jsx"] || String(cfg).indexOf('"' + info.version + '"') < 0) throw new UpdErr("bad");
      say(u.wr);
      const root = extDir(), oldMan = (() => { try { return fs.readFileSync(path.join(root, "CSXS", "manifest.xml"), "utf8"); } catch (e) { return ""; } })();
      // Yükleyicide seçilen uygulamaları koru: eski manifest'te olmayan <Host> satırlarını yenisinden çıkar
      const hostsOf = (s) => (String(s).match(/<Host\s+Name="([A-Z]+)"/g) || []).map((h) => h.replace(/.*"([A-Z]+)"$/, "$1"));
      const keepH = hostsOf(oldMan);
      if (keepH.length) {
        let nm = String(P["CSXS/manifest.xml"]);
        hostsOf(nm).forEach((h) => { if (keepH.indexOf(h) < 0) nm = nm.replace(new RegExp('[ \\t]*<Host\\s+Name="' + h + '"[^>]*/>[ \\t]*\\r?\\n?', "g"), ""); });
        if (hostsOf(nm).length) P["CSXS/manifest.xml"] = Buffer.from(nm, "utf8");
      }
      // Önce yazılabilir mi dene (Mac'te eski sistem klasörü kurulumu yazılamaz)
      try { fs.writeFileSync(path.join(root, ".moraj-write-test"), "1"); fs.unlinkSync(path.join(root, ".moraj-write-test")); } catch (e) { throw new UpdErr("write"); }
      const mk = (d) => { if (!fs.existsSync(d)) { mk(path.dirname(d)); fs.mkdirSync(d); } };
      Object.keys(P).forEach((rel) => { const f = path.join(root, rel); mk(path.dirname(f)); fs.writeFileSync(f, P[rel]); });
      // Yeni sürümde olmayan eski dosyaları kaldır
      const walk = (d, base) => fs.readdirSync(d).forEach((n) => {
        const f = path.join(d, n), rel = (base ? base + "/" : "") + n;
        if (fs.statSync(f).isDirectory()) walk(f, rel); else if (!P[rel] && n[0] !== "." && !KEEP.test(rel)) { try { fs.unlinkSync(f); } catch (e) { } }
      });
      walk(root, "");
      localStorage.setItem("moraj.updDone", info.version);
      const restart = oldMan && oldMan.replace(/\d+\.\d+\.\d+/g, "") !== String(man).replace(/\d+\.\d+\.\d+/g, "");
      say(restart ? u.restart : u.done);
      // ExtendScript'i yeni dosyadan yeniden yükle, sonra paneli yenile
      const host = root.replace(/\\/g, "/") + "/jsx/host.jsx";
      if (cep) cep.evalScript('$.evalFile("' + host + '")', () => setTimeout(() => location.reload(), restart ? 4000 : 900));
      else setTimeout(() => location.reload(), 900);
    } catch (e) {
      busy = false; paint(); msg(u[(e && e.code) || "net"] || u.net);
    }
  }

  // ---- Arayüz ----
  function msg(s) { const m = $("#updMsg"); if (m) m.textContent = s || ""; }
  function paint() {
    window.FLUX_UPD = info || null;
    try { window.dispatchEvent(new Event("flux-update")); } catch (e) { }
    const b = $("#updBtn"); if (!b) return;
    b.hidden = !info;
    if (info) { b.querySelector("span").textContent = t().btn(info.version); b.title = (info.notes && (info.notes[lang()] || info.notes.tr)) || ""; }
  }
  function renderSet() {
    const u = t(); if (!$("#updL")) return;
    $("#updL").textContent = u.title + " · v" + CUR;
    $("#updCheck").textContent = u.check;
    msg(info ? u.avail(info.version) : u.hint);
  }
  function init() {
    if ($("#updBtn")) $("#updBtn").addEventListener("click", install);
    if ($("#setBtn")) $("#setBtn").addEventListener("click", () => setTimeout(renderSet, 0));
    if ($("#updCheck")) $("#updCheck").addEventListener("click", () => check(true));
    try { localStorage.removeItem("moraj.ghToken"); } catch (e) { }
    // Güncelleme sonrası ilk açılış
    const done = localStorage.getItem("moraj.updDone");
    if (done && done === CUR) { localStorage.removeItem("moraj.updDone"); }
    // Açılışta ve 6 saatte bir sessizce denetle
    setTimeout(() => check(false), 3500);
    setInterval(() => check(false), 6 * 3600 * 1000);
  }
  window.MorajUpdate = { check, install, renderSet };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
