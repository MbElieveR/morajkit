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
      dl: "İndiriliyor…", wr: "Kuruluyor…", done: "Güncellendi. Panel yeniden yükleniyor…",
      restart: "Güncellendi. Tüm yenilikler için After Effects / Premiere'i bir kez kapatıp aç.",
      notFound: "Güncelleme kaynağı bulunamadı (depo gizli ya da taşınmış olabilir).",
      net: "GitHub'a ulaşılamadı. İnternet bağlantını kontrol et.", write: "Panel klasörüne yazılamadı. Son sürümü bir kez kurulum programıyla kur; sonraki güncellemeler buradan olur.",
      bad: "İndirilen paket bozuk görünüyor, güncelleme yapılmadı.", noNode: "Güncelleme yalnızca After Effects / Premiere Pro içinde çalışır.",
      checking: "Denetleniyor…", hint: "Panel açılışta ve 6 saatte bir yeni sürümü kendisi denetler.", ask: (v) => `FLUX v${v} kurulsun mu?`
    },
    en: {
      title: "Updates", check: "Check now",
      none: (v) => `FLUX is up to date (v${v}).`, avail: (v) => `New version ready: v${v}`, btn: (v) => `Update · v${v}`,
      dl: "Downloading…", wr: "Installing…", done: "Updated. Reloading the panel…",
      restart: "Updated. Restart After Effects / Premiere once for everything to take effect.",
      notFound: "The update source was not found (the repository may be private or moved).",
      net: "Could not reach GitHub. Check your internet connection.", write: "Could not write to the panel folder. Install the latest version once with the installer; later updates work from here.",
      bad: "The downloaded package looks broken; nothing was changed.", noNode: "Updating only works inside After Effects / Premiere Pro.",
      checking: "Checking…", hint: "The panel checks for new versions on start and every 6 hours.", ask: (v) => `Install FLUX v${v}?`
    }
  };
  const lang = () => { try { return (JSON.parse(localStorage.getItem("moraj.v3") || "{}").lang === "en") ? "en" : "tr"; } catch (e) { return "tr"; } };
  const t = () => L[lang()];
  const newer = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };

  class UpdErr extends Error { constructor(code) { super(code); this.code = code; } }

  // ---- HTTPS (Node): yönlendirmeleri izler ----
  function get(url, headers, hops) {
    const https = nreq("https"), U = nreq("url");
    return new Promise((res, rej) => {
      const req = https.get(url, { headers: headers }, (r) => {
        if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && (hops || 0) < 5) {
          r.resume();
          const next = U.resolve(url, r.headers.location), h = Object.assign({}, headers);
          if (U.parse(next).host !== U.parse(url).host) { delete h.Authorization; }
          return res(get(next, h, (hops || 0) + 1));
        }
        const chunks = [];
        r.on("data", (c) => chunks.push(c));
        r.on("end", () => {
          if (r.statusCode === 404) return rej(new UpdErr("notFound"));
          if (r.statusCode !== 200) return rej(new UpdErr("net"));
          res(nreq("buffer").Buffer.concat(chunks));
        });
      });
      req.on("error", () => rej(new UpdErr("net")));
      req.setTimeout(60000, () => { req.destroy(); rej(new UpdErr("net")); });
    });
  }
  const H = { "User-Agent": "FLUX-Updater" };
  const latestUrl = () => "https://raw.githubusercontent.com/" + REPO + "/main/latest.json?t=" + Date.now();
  const zipUrl = (ref) => "https://codeload.github.com/" + REPO + "/zip/" + encodeURIComponent(ref || "main");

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
        try { j = JSON.parse((await get(latestUrl(), H)).toString("utf8")); } catch (e) { lastErr = e; if (!e || e.code !== "notFound") throw e; }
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
      const files = unzip(await get(zipUrl(info.ref), H));
      // zipball: "<sahip>-<depo>-<sha>/panel/..." -> panel içeriği
      const P = {};
      Object.keys(files).forEach((k) => { const m = k.match(/^[^/]+\/panel\/(.+)$/); if (m) P[m[1]] = files[k]; });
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
