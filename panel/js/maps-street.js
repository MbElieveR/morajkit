/* FLUX Maps — "Sokak / Yer" sahnesi (OpenStreetMap; çevrimiçi). Yalnız After Effects.
 * Sade altlık + kullanıcının pinleri: dünyadaki herhangi bir sokak / adres / yer aranır, "Pin ekle" ile listeye girer
 * (ad düzenlenir, sıra değişir, koordinat kopyalanır); önizlemeye tıklamak da o noktaya pin bırakır (Nominatim reverse).
 * Harita kapsamı tüm pinleri (pay ile) ya da ilk pin çevresindeki yarıçapı kapsar (hangisi büyükse).
 * Arama: Photon (yazarken, 600 ms gecikmeli) -> ulaşılamazsa Nominatim (yalnız Enter ile). Sunucu başına en fazla 1 istek / sn,
 * kimliksiz genel User-Agent, sonuçlar localStorage'da (30 gün). Veri: Overpass (4 herkese açık sunucu; arızalı olan atlanır, son çalışan öne geçer),
 * aynı anda tek sorgu, yanıtlar diskte önbellekte (CEP Node fs; 7 gün). Pin eklemek kapsam veri kutusunun içindeyse yeniden indirmez.
 * İşleme js/maps-lib.js (FMAP.osmParse / street / pinLayout / pinPlan / camAt): önizleme = AE.
 * Lisans: OSM verisi ODbL — haritada "© OpenStreetMap katkıda bulunanlar" atfı zorunlu (AE'de ayrı, kilitli katman).
 */
(function (root) {
  "use strict";
  const FM = root.FMAP, doc = root.document;
  const $ = (s, r) => (r || doc).querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const UA = "FLUX-Panel/5 (Adobe After Effects extension; map scenes)";
  // Herkese açık Overpass sunucuları (OSM wiki listesi). Arızalı olan 10 dk sona alınır, son çalışan öne geçer.
  const OVP = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
  const OVP_H = "flux.maps.ovp";
  const DAY = 864e5, MAXP = 12, MAXR = 8000;

  // ---------------- Durum ----------------
  const KEY = "flux.maps.street";
  const SS = { q: "", pins: [], R: 1000, lay: FM.osmDef(), cam: false };
  let pid = 1;
  try {
    const o = JSON.parse((root.localStorage && root.localStorage.getItem(KEY)) || "{}");
    if (Array.isArray(o.pins)) SS.pins = o.pins.filter((p) => p && isFinite(p.lat) && isFinite(p.lon)).slice(0, MAXP);
    else if (o.place) SS.pins = [Object.assign({ kind: "gen" }, o.place)]; // 4.10 tek yer
    if (FM.OSM_R.indexOf(o.R) >= 0) SS.R = o.R;
    if (o.lay && o.v === 2) Object.assign(SS.lay, o.lay); // 4.10 katman seçimi (yapılar açık) taşınmaz
    if (o.q) SS.q = o.q;
    SS.cam = !!o.cam;
  } catch (e) { }
  SS.pins.forEach((p) => { p.id = pid++; p.kind = FM.GLYPH[p.kind] ? p.kind : "gen"; p.n = String(p.n || ""); });
  const save = () => { try { root.localStorage.setItem(KEY, JSON.stringify({ v: 2, q: SS.q, R: SS.R, lay: SS.lay, cam: SS.cam, pins: SS.pins.map((p) => ({ n: p.n, sub: p.sub || "", type: p.type || "", k: p.k || "", v: p.v || "", kind: p.kind, lat: p.lat, lon: p.lon })) })); } catch (e) { } };
  const lang = () => { try { return JSON.parse(root.localStorage.getItem("moraj.v3") || "{}").lang === "en" ? "en" : "tr"; } catch (e) { return "tr"; } };
  const T = () => { const t = root.I18N && root.I18N[lang()]; return (t && t.maps && t.maps.st) || (root.I18N && root.I18N.tr && root.I18N.tr.maps && root.I18N.tr.maps.st) || {}; };
  // geçerli veri: { key, box {lat, lon, hx, hy}, res, P (paket), U (çözülmüş), info }
  let cur = null, busy = false, status = { k: "", d: "" }, results = [], resI = 0, seq = 0, sel = null;
  const ll6 = (p) => `${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}`;

  // ---------------- Ağ ----------------
  const nreq = (() => { try { if (root.cep_node && root.cep_node.require) return root.cep_node.require; } catch (e) { } return null; })();
  const last = {};
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function gate(host) { const w = (last[host] || 0) + 1050 - Date.now(); if (w > 0) await sleep(w); last[host] = Date.now(); }
  class NetErr extends Error { constructor(code, st) { super(code); this.code = code; this.status = st || 0; } }
  function nodeReq(url, opt) {
    const https = nreq("https"), Buf = nreq("buffer").Buffer, U = new URL(url);
    return new Promise((res, rej) => {
      const body = opt.body || null;
      const r = https.request({ method: opt.method || "GET", hostname: U.hostname, path: U.pathname + U.search, headers: Object.assign({ "User-Agent": UA, Accept: "application/json" }, body ? { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": Buf.byteLength(body) } : {}) }, (rs) => {
        const ch = []; rs.on("data", (c) => ch.push(c)); rs.on("end", () => res({ status: rs.statusCode, text: Buf.concat(ch).toString("utf8") }));
      });
      r.on("error", () => rej(new NetErr("NET")));
      r.setTimeout(opt.timeout || 30000, () => { r.destroy(); rej(new NetErr("TIMEOUT")); });
      if (body) r.write(body);
      r.end();
    });
  }
  async function http(url, opt) {
    opt = opt || {};
    await gate(new URL(url).hostname);
    if (nreq) { try { return await nodeReq(url, opt); } catch (e) { if (e.code === "TIMEOUT") throw e; /* Node ağ yolu kapalıysa tarayıcı fetch */ } }
    const ac = typeof AbortController !== "undefined" ? new AbortController() : null, tm = setTimeout(() => ac && ac.abort(), opt.timeout || 30000);
    try {
      const r = await fetch(url, { method: opt.method || "GET", body: opt.body, headers: opt.body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}, signal: ac && ac.signal });
      return { status: r.status, text: await r.text() };
    } catch (e) { throw new NetErr(ac && ac.signal.aborted ? "TIMEOUT" : "NET"); } finally { clearTimeout(tm); }
  }

  // ---------------- Önbellek ----------------
  function hash(s) { let h = 2166136261 >>> 0, h2 = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h = Math.imul(h ^ c, 16777619) >>> 0; h2 = ((h2 << 5) + h2 + c) >>> 0; } return h.toString(36) + h2.toString(36); }
  function cacheDir() {
    if (!nreq) return "";
    try {
      const os = nreq("os"), path = nreq("path"), fs = nreq("fs"), env = (root.cep_node && root.cep_node.process && root.cep_node.process.env) || (typeof process !== "undefined" ? process.env : {}) || {};
      const base = /^win/.test(os.platform()) ? (env.APPDATA || path.join(os.homedir(), "AppData", "Roaming")) : (os.platform() === "darwin" ? path.join(os.homedir(), "Library", "Application Support") : path.join(os.homedir(), ".config"));
      const d = path.join(base, "FLUX", "osm");
      fs.mkdirSync(d, { recursive: true });
      return d;
    } catch (e) { return ""; }
  }
  const mem = {};
  function cGet(k, ttl) {
    if (mem[k] && Date.now() - mem[k].t < ttl) return mem[k].v;
    const d = cacheDir(); if (!d) return null;
    try { const fs = nreq("fs"), p = nreq("path").join(d, k + ".json"), st = fs.statSync(p); if (Date.now() - st.mtimeMs > ttl) return null; const v = fs.readFileSync(p, "utf8"); mem[k] = { t: Date.now(), v }; return v; } catch (e) { return null; }
  }
  function cGetStale(k) { const d = cacheDir(); if (!d) return mem[k] ? mem[k].v : null; try { return nreq("fs").readFileSync(nreq("path").join(d, k + ".json"), "utf8"); } catch (e) { return null; } }
  function cPut(k, v) { mem[k] = { t: Date.now(), v }; const d = cacheDir(); if (!d) return; try { nreq("fs").writeFileSync(nreq("path").join(d, k + ".json"), v); } catch (e) { } }
  const GKEY = "flux.osm.geo";
  function gGet(q) { try { const o = JSON.parse(root.localStorage.getItem(GKEY) || "{}"), e = o[q]; return e && Date.now() - e.t < 30 * DAY ? e.r : null; } catch (e) { return null; } }
  function gPut(q, r) { try { const o = JSON.parse(root.localStorage.getItem(GKEY) || "{}"); o[q] = { t: Date.now(), r }; const ks = Object.keys(o).sort((a, b) => o[b].t - o[a].t); ks.slice(80).forEach((k) => delete o[k]); root.localStorage.setItem(GKEY, JSON.stringify(o)); } catch (e) { } }

  // ---------------- Arama (geocoding) ----------------
  const TYPES = {
    tr: { hospital: "Hastane", clinic: "Klinik", university: "Üniversite", college: "Yüksekokul", school: "Okul", station: "İstasyon", halt: "Durak", bus_stop: "Otobüs durağı", platform: "Peron", stop_position: "Durak", tram_stop: "Tramvay durağı", subway_entrance: "Metro girişi",
      ferry_terminal: "İskele", bus_station: "Otogar", aerodrome: "Havalimanı", stadium: "Stadyum", park: "Park", mall: "AVM", hotel: "Otel", museum: "Müze", mosque: "Cami", place_of_worship: "İbadethane",
      city: "Şehir", town: "İlçe", village: "Köy", suburb: "Semt", neighbourhood: "Mahalle", quarter: "Semt", district: "İlçe", county: "İlçe", state: "İl", province: "İl", country: "Ülke",
      primary: "Cadde", secondary: "Cadde", tertiary: "Cadde", residential: "Sokak", trunk: "Bulvar", motorway: "Otoyol", pedestrian: "Yaya yolu", square: "Meydan", house: "Adres", building: "Bina", yes: "Bina" },
    en: { hospital: "Hospital", clinic: "Clinic", university: "University", college: "College", school: "School", station: "Station", halt: "Halt", bus_stop: "Bus stop", platform: "Platform", stop_position: "Stop", tram_stop: "Tram stop", subway_entrance: "Metro entrance",
      ferry_terminal: "Ferry terminal", bus_station: "Bus station", aerodrome: "Airport", stadium: "Stadium", park: "Park", mall: "Mall", hotel: "Hotel", museum: "Museum", mosque: "Mosque", place_of_worship: "Place of worship",
      city: "City", town: "Town", village: "Village", suburb: "Suburb", neighbourhood: "Neighbourhood", quarter: "Quarter", district: "District", county: "District", state: "Province", province: "Province", country: "Country",
      primary: "Street", secondary: "Street", tertiary: "Street", residential: "Street", trunk: "Boulevard", motorway: "Motorway", pedestrian: "Pedestrian street", square: "Square", house: "Address", building: "Building", yes: "Building" }
  };
  const typeName = (k, v, L) => (TYPES[L] || TYPES.tr)[v] || (TYPES[L] || TYPES.tr)[k] || (v ? v.replace(/_/g, " ") : "");
  function fromPhoton(J, L) {
    return ((J && J.features) || []).map((f) => {
      const p = f.properties || {}, c = (f.geometry && f.geometry.coordinates) || [];
      const n = p.name || [p.street, p.housenumber].filter(Boolean).join(" ") || p.city || "";
      const sub = [p.name && p.street ? p.street : "", p.district || p.locality || "", p.city && p.city !== n ? p.city : (p.county || ""), p.state, p.country].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(", ");
      // v5.4: Photon "type" (country / state / city / district / street / house ...) + extent [batı, kuzey, doğu, güney] -> yakınlaşma ölçeği
      const e = Array.isArray(p.extent) && p.extent.length === 4 ? [+p.extent[0], +p.extent[3], +p.extent[2], +p.extent[1]] : null;
      return { n, sub, type: typeName(p.osm_key, p.osm_value, L), k: p.osm_key || "", v: p.osm_value || "", at: p.type || "", bb: e && e.every(isFinite) ? e : null, cc: String(p.countrycode || "").toUpperCase(), lon: +c[0], lat: +c[1], id: (p.osm_type || "") + (p.osm_id || "") };
    }).filter((r) => r.n && isFinite(r.lon) && isFinite(r.lat));
  }
  function fromNominatim(J, L) {
    return (Array.isArray(J) ? J : []).map((r) => {
      const a = r.address || {}, n = r.name || [a.road || a.pedestrian || a.footway, a.house_number].filter(Boolean).join(" ") || a.neighbourhood || a.suburb || String(r.display_name || "").split(",")[0];
      const sub = [a.road, a.suburb || a.neighbourhood || a.quarter, a.town || a.city_district || a.county, a.city || a.province || a.state, a.country].filter(Boolean).filter((x, i, arr) => x !== n && arr.indexOf(x) === i).join(", ");
      const ex = {}; if (r.extratags) ["station", "subway", "light_rail", "tram", "bus", "train", "healthcare"].forEach((x) => { if (r.extratags[x]) ex[x] = String(r.extratags[x]); });
      // v5.4: addresstype / place_rank / boundingbox [güney, kuzey, batı, doğu] -> yakınlaşma ölçeği
      const b = Array.isArray(r.boundingbox) && r.boundingbox.length === 4 ? [+r.boundingbox[2], +r.boundingbox[0], +r.boundingbox[3], +r.boundingbox[1]] : null;
      return { n, sub, type: typeName(r.category, r.type, L), k: r.category || "", v: r.type || "", ex, at: r.addresstype || "", rank: +r.place_rank || 0, bb: b && b.every(isFinite) ? b : null, cc: String(a.country_code || "").toUpperCase(), lon: +r.lon, lat: +r.lat, id: (r.osm_type || "").charAt(0).toUpperCase() + (r.osm_id || "") };
    }).filter((r) => r.n && isFinite(r.lon) && isFinite(r.lat));
  }
  // src: "photon" | "nominatim"; dönen: { r: sonuçlar, src, cached }
  async function geocode(q, src, L) {
    q = String(q || "").trim(); L = L || lang();
    const ck = src + ":" + L + ":" + q.toLowerCase();
    const hit = gGet(ck); if (hit) return { r: hit, src, cached: true };
    let r;
    if (src === "photon") {
      // Photon "lang=tr" desteklemiyor (yalnız default/de/en/fr): varsayılan = yerel adlar (Türkiye'de Türkçe)
      const b0 = SS.pins[0], bias = b0 ? `&lat=${b0.lat.toFixed(3)}&lon=${b0.lon.toFixed(3)}` : "";
      const x = await http(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8${L === "en" ? "&lang=en" : ""}${bias}`, { timeout: 12000 });
      if (x.status !== 200) throw new NetErr("GEO", x.status);
      r = fromPhoton(JSON.parse(x.text), L);
    } else {
      const x = await http(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&extratags=1&limit=8&accept-language=${L}&q=${encodeURIComponent(q)}`, { timeout: 15000 });
      if (x.status !== 200) throw new NetErr("GEO", x.status);
      r = fromNominatim(JSON.parse(x.text), L);
    }
    gPut(ck, r);
    return { r, src, cached: false };
  }

  // Ters arama (haritaya tıklanan nokta): Nominatim reverse, 1 istek / sn, önbellekli
  async function reverse(lat, lon, L) {
    L = L || lang();
    const ck = "rev:" + L + ":" + lat.toFixed(5) + "," + lon.toFixed(5), hit = gGet(ck); if (hit) return hit[0] || null;
    const x = await http(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}&zoom=18&addressdetails=1&extratags=1&accept-language=${L}`, { timeout: 15000 });
    if (x.status !== 200) throw new NetErr("GEO", x.status);
    const J = JSON.parse(x.text), r = J && !J.error ? fromNominatim([J], L) : [];
    gPut(ck, r);
    return r[0] || null;
  }

  // ---------------- Overpass ----------------
  // Ham yanıtı kontrol et: 200 ama HTML / "runtime error" (sunucu arızası, bellek / süre aşımı) -> hata
  function ovpCheck(x) {
    if (x.status === 429) throw new NetErr("OVP_429", 429);
    if (x.status === 504 || x.status === 503) throw new NetErr("OVP_504", x.status);
    if (x.status === 400) throw new NetErr("OVP_400", 400);
    if (x.status !== 200) throw new NetErr("OVP_NET", x.status);
    const t = x.text || "";
    if (t.charAt(0) !== "{") throw new NetErr(/runtime error|out of memory|timed? ?out/i.test(t) && !/osm3s_osm_base|Unix_Socket/.test(t) ? "OVP_BIG" : "OVP_BAD");
    let J; try { J = JSON.parse(t); } catch (e) { throw new NetErr("OVP_BAD"); }
    if (J.remark && /runtime error/i.test(J.remark)) throw new NetErr(/memory|timeout|timed out/i.test(J.remark) ? "OVP_BIG" : "OVP_BAD");
    if (!Array.isArray(J.elements)) throw new NetErr("OVP_BAD");
    return J;
  }
  // Overpass görgü kuralı: aynı anda tek sorgu (yükleyici + Yakındakiler sıraya girer), sunucu başına 1 istek / sn, önbellek
  let ovpQ = Promise.resolve();
  function overpass(q) { const r = ovpQ.then(() => overpass1(q)); ovpQ = r.catch(() => { }); return r; }
  // sunucu sağlığı: { url: son arıza zamanı }, ok: son çalışan
  function ovpHealth() { try { return JSON.parse(root.localStorage.getItem(OVP_H) || "{}") || {}; } catch (e) { return {}; } }
  function ovpMark(u, good) { const h = ovpHealth(); h.bad = h.bad || {}; if (good) { delete h.bad[u]; h.ok = u; } else h.bad[u] = Date.now(); try { root.localStorage.setItem(OVP_H, JSON.stringify(h)); } catch (e) { } }
  function ovpOrder() {
    const h = ovpHealth(), bad = h.bad || {}, now = Date.now();
    const sick = (u) => bad[u] && now - bad[u] < 10 * 60000;
    const L = OVP.slice().sort((a, b) => (sick(a) ? 1 : 0) - (sick(b) ? 1 : 0) || (b === h.ok ? 1 : 0) - (a === h.ok ? 1 : 0) || OVP.indexOf(a) - OVP.indexOf(b));
    return L;
  }
  // hata önceliği: sorgu hatası > bölge büyük > yoğun > zaman aşımı > geçersiz yanıt > ağ
  const ERR_RANK = { OVP_400: 6, OVP_BIG: 5, OVP_429: 4, OVP_504: 3, TIMEOUT: 3, OVP_BAD: 2, OVP_NET: 1, NET: 1 };
  async function overpass1(q) {
    const k = "o_" + hash(q), c = cGet(k, 7 * DAY);
    if (c) { try { return { J: JSON.parse(c), cached: true, size: c.length }; } catch (e) { } }
    let err = null, big = 0;
    const pick = (e) => { if (!err || (ERR_RANK[e.code] || 0) > (ERR_RANK[err.code] || 0)) err = e; };
    // iki tur: ilk turda her sunucu bir kez; hepsi geçici hatayla düştüyse kısa bekleyip bir kez daha
    for (let round = 0; round < 2; round++) {
      if (round) { if (!err || err.code === "OVP_400" || big >= 2) break; await sleep(2500); }
      for (const u of ovpOrder()) {
        try {
          const x = await http(u, { method: "POST", body: "data=" + encodeURIComponent(q), timeout: round ? 50000 : 35000 });
          const J = ovpCheck(x);
          cPut(k, x.text);
          ovpMark(u, true);
          return { J, cached: false, size: x.text.length };
        } catch (e) {
          pick(e);
          if (e.code === "OVP_400") break; // sorgu hatası: diğer sunucu da reddeder
          if (e.code === "OVP_BIG") { big++; if (big >= 2) break; continue; } // iki sunucu "çok büyük" dediyse gerçekten büyük
          ovpMark(u, false);
        }
      }
      if (err && err.code === "OVP_400") break;
    }
    // çevrimdışı / sunucular arızalı: süresi geçmiş önbellek de olur
    const st = cGetStale(k); if (st) { try { return { J: JSON.parse(st), cached: true, stale: true, size: st.length }; } catch (e) { } }
    throw err || new NetErr("OVP_NET");
  }
  // ---------------- Kapsam + veri ----------------
  function aspect() { const a = (root.FluxMaps && root.FluxMaps.state && root.FluxMaps.state().aspect) || "16:9", p = a.split(":").map(Number); return p[0] / p[1] || 16 / 9; }
  // görünüm (pinler + yarıçap) -> indirme planı: veri kutusu görünümden %20 büyük (küçük eklemelerde yeniden indirme yok)
  // v.r0: genişletilmemiş görünümün kısa yarı kenarı (sahnelerde veri kutusu 2 kata kadar büyür; yol ayrıntısı son kadraja göre)
  function plan(v, lay) {
    const hx = Math.round(v.hx * 1.2), hy = Math.round(v.hy * 1.2), R = v.r0 || Math.min(v.hx, v.hy), bb = FM.osmBox(v.lat, v.lon, hx, hy);
    const sets = ["base"]; if (lay.stops) sets.push("stops"); if (lay.bldg && R <= 2000) sets.push("bldg");
    const res = R <= 2600;
    // binalar en ağır katman: sahnelerin genişletilmiş kutusunda değil, yalnız asıl kadrajda (+%20) indirilir
    const bbB = v.hx0 ? FM.osmBox(v.lat, v.lon, Math.round(v.hx0 * 1.2), Math.round(v.hy0 * 1.2)) : bb;
    return { box: { lat: v.lat, lon: v.lon, hx, hy }, bb, sets, res, qs: sets.map((s) => FM.osmQuery(s === "bldg" ? bbB : bb, s, R, false)), key: [v.lon.toFixed(5), v.lat.toFixed(5), hx, hy, sets.join("+")].join("|") };
  }
  // pin kaynağı: Sokak / Yer listesi ya da sokak ölçeğindeki diğer sahneler (FluxMaps.streetSrc: { pins, R, ext, max })
  function src() { const s = root.FluxMaps && root.FluxMaps.streetSrc ? root.FluxMaps.streetSrc() : null; return s || { pins: SS.pins, R: SS.R, ext: 1, max: MAXR, own: true }; }
  // sahne kadrajının etrafındaki ek alan (küre yakınlaşması / eğik kamera için): veri kutusu en çok ~6 km yarı kenar
  const extOf = (r0) => Math.max(1.25, Math.min(2, 6000 / Math.max(1, r0)));
  function view(asp) {
    const s = src(); if (!s.pins.length) return null;
    const v = FM.pinView(s.pins, s.R, asp || loadAsp || aspect()); v.r0 = Math.min(v.hx, v.hy); v.max = s.max || MAXR;
    if (!s.own) { const e = extOf(v.r0); v.hx0 = v.hx; v.hy0 = v.hy; v.hx = Math.round(v.hx * e); v.hy = Math.round(v.hy * e); }
    return v;
  }
  // eldeki veri bu görünümü karşılıyor mu (kutu içinde, aynı yol ayrıntısı, aynı ek katmanlar, çok büyük değil)
  function covers(c, v) {
    if (!c || !v) return false;
    const p = plan(v, SS.lay), d = FM.ll2m(v.lat, v.lon, c.box.lat, c.box.lon);
    return Math.abs(d[0]) + v.hx <= c.box.hx * 1.001 && Math.abs(d[1]) + v.hy <= c.box.hy * 1.001 && p.res === c.res && p.sets.join() === c.sets.join() && v.hx >= c.box.hx * 0.4;
  }
  const cur0 = () => cur;
  const quietPal = (S) => ({ mw: FM.mix(S.land, S.ink, 0.42), pr: FM.mix(S.land, S.ink, 0.34), se: FM.mix(S.land, S.ink, 0.25), re: FM.mix(S.land, S.ink, 0.15), rail: FM.mix(S.land, "#4FA3CF", 0.55) });
  let want = 0, loadAsp = 0;
  // asp: klip için komp oranı (veri o kadrajı da kapsasın); yalnız bu yüklemede geçerli
  async function load(force, asp) {
    if (asp) { loadAsp = asp; try { return await load1(force); } finally { loadAsp = 0; } }
    return load1(force);
  }
  async function load1(force) {
    const v = view();
    if (!v) { setStatus("", ""); refresh(); return; }
    if (v.r0 > v.max) { setStatus("err", "FAR"); refresh(); return; }
    if (!force && covers(cur, v)) { if (status.k === "err" || status.k === "") status = { k: cur.info.stale ? "stale" : "ok", d: "" }; refresh(); return; }
    want++;
    if (busy) { while (busy) await sleep(60); return; } // bitince "want" denetlenir
    busy = true; setStatus("busy", "");
    try {
      while (want) {
        want = 0;
        const vv = view(); if (!vv) break;
        if (vv.r0 > vv.max) { setStatus("err", "FAR"); break; }
        if (!force && covers(cur, vv)) { setStatus(cur.info.stale ? "stale" : "ok", ""); continue; }
        force = false;
        const p = plan(vv, SS.lay);
        let els = [], size = 0, cached = true, stale = false;
        for (const q of p.qs) { const r = await overpass(q); els = els.concat(r.J.elements || []); size += r.size; cached = cached && r.cached; stale = stale || !!r.stale; }
        if (want) continue;
        const t0 = Date.now(), O = FM.osmParse({ elements: els }, p.box.lon, p.box.lat, p.box.hx, p.box.hy), pk = FM.osmPack(O);
        const json = JSON.stringify(pk);
        cur = { key: p.key, box: p.box, res: p.res, sets: p.sets, P: pk, U: FM.osmUnpack(JSON.parse(json)), info: { size, bytes: json.length, cached, stale, ms: Date.now() - t0, n: els.length } };
        setStatus(stale ? "stale" : "ok", "");
      }
    } catch (e) {
      setStatus("err", e.code || "OVP_NET");
    } finally { busy = false; }
    refresh();
  }
  function refresh() { if (root.FluxMaps && root.FluxMaps.refresh) root.FluxMaps.refresh(); renderStat(); }

  // ---------------- Önizleme modeli (AE ile aynı) ----------------
  function pinsM() { return SS.pins.map((p) => { const q = FM.ll2m(p.lat, p.lon, cur.box.lat, cur.box.lon); return { n: p.n, kind: p.kind, x: Math.round(q[0] * 10) / 10, y: Math.round(q[1] * 10) / 10 }; }); }
  function model(st, W, H, L, sty) {
    const A = +st.dur || FM.SCN.street.A, nm = SS.pins.length ? SS.pins[0].n : "";
    const m0 = { street: true, P: { id: "street", locs: SS.pins.slice() }, W, H, A, sty, pal: FM.streetPal(sty), f: Math.min(W, H) / 1080, name: nm };
    const v = view(W / H);
    if (!cur || !v || status.k === "err" && !covers(cur, v)) { m0.empty = true; return m0; }
    const d = FM.ll2m(v.lat, v.lon, cur.box.lat, cur.box.lon);
    const m = FM.street(cur.U, W, H, { lay: SS.lay, labels: st.labels !== false, view: { x: d[0], y: d[1], hx: v.hx, hy: v.hy }, pins: pinsM(), names: ["mw", "pr"] });
    if (root.FluxMaps && root.FluxMaps.pinStyle) root.FluxMaps.pinStyle(m.pins, SS.pins.map((p) => ({ kind: p.kind })), st, 0, m.f);
    m.plan = FM.pinPlan(m, A, SS.cam);
    m.vw = { x: d[0], y: d[1], hx: v.hx, hy: v.hy };
    m0.P.len = m.plan.len;
    return Object.assign(m, m0, { f: m.f });
  }
  const rgba = (hex, a) => { const n = parseInt(String(hex).slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  function pth(ctx, list, closed) { ctx.beginPath(); for (const r of list) { ctx.moveTo(r[0][0], r[0][1]); for (let i = 1; i < r.length; i++) ctx.lineTo(r[i][0], r[i][1]); if (closed) ctx.closePath(); } }
  function partial(p, u) {
    if (u >= 1) return p; if (u <= 0) return null;
    const a = FM.along(p, u), tot = a[3], out = [p[0]]; let acc = 0;
    for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (acc + d >= u * tot) break; acc += d; out.push(p[i]); }
    out.push([a[0], a[1]]); return out;
  }
  function trimmed(list, u) { if (u >= 1) return list; const o = []; for (const p of list) { const q = partial(p, u); if (q && q.length > 1) o.push(q); } return o; }
  function pinPath(ctx, x, y, f) {
    const r = FM.PINS.r * f, h = FM.PINS.h * f, k = r * 0.5523;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - r * 0.35, y - r * 0.6, x - r, y - h + r * 0.75, x - r, y - h);
    ctx.bezierCurveTo(x - r, y - h - k, x - k, y - h - r, x, y - h - r);
    ctx.bezierCurveTo(x + k, y - h - r, x + r, y - h - k, x + r, y - h);
    ctx.bezierCurveTo(x + r, y - h + r * 0.75, x + r * 0.35, y - r * 0.6, x, y);
    ctx.closePath();
  }
  function glyph(ctx, kind, x, y, s, pal) {
    for (const g of FM.GLYPH[kind] || FM.GLYPH.gen) {
      ctx.beginPath(); g[1].forEach((q, i) => ctx[i ? "lineTo" : "moveTo"](x + q[0] * s, y + q[1] * s)); ctx.closePath();
      ctx.fillStyle = g[0] === "b" ? pal.box : pal.pin; ctx.fill();
    }
  }
  // u: pinin kendi zamanı (AE: time - inPoint); x, y ekran px (pin boyu kamera ölçeğinden bağımsız)
  function drawPinAt(ctx, m, p, u, x, y, labels) {
    if (u < 0) return;
    const f = m.f, pal = m.pal, PS = FM.PINS, O = FM.O, pc = FM.hex(p.col) || pal.pin, X = root.FluxMapsPlus;
    for (let j = 0; j < 2; j++) { const w = (u - 0.4 - j * 0.45) / 1.4; if (w < 0 || w >= 1) continue; ctx.globalAlpha = 1 - w; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, 120 * f * w), 0, Math.PI * 2); ctx.fillStyle = rgba(pc, 0.1); ctx.fill(); ctx.lineWidth = 3 * f; ctx.strokeStyle = pc; ctx.stroke(); }
    const ss = O(u / 0.3); ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, 17 * f * ss), Math.max(0.1, 17 * f * ss * 0.42), 0, 0, Math.PI * 2); ctx.fillStyle = "#000"; ctx.fill();
    if (p.lb && labels) {
      const a = O((u - 0.45) / 0.35); if (a > 0) {
        const dy = (1 - O((u - 0.45) / 0.45)) * 10 * f, bx = x + p.lb.x, by = y + p.lb.y + dy;
        ctx.font = `700 ${p.sz}px Hakimi, "ZT Hakimi", system-ui, sans-serif`;
        const bw = ctx.measureText(p.t).width + p.sz * 1.1, bh = p.sz * 1.3;
        ctx.globalAlpha = a * 0.92; ctx.fillStyle = pal.box; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx - bw / 2, by - bh / 2, bw, bh, bh / 2); else ctx.rect(bx - bw / 2, by - bh / 2, bw, bh); ctx.fill();
        ctx.globalAlpha = a; ctx.fillStyle = pal.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(p.t, bx, by + p.sz * 0.04);
      }
    }
    const dy = (1 - FM.B(u / PS.drop)) * 160 * f;
    ctx.globalAlpha = Math.min(1, u * 8);
    // v5.4: tür ikonu + pin / ikon rengi + ana pinde logo (js/maps-plus.js)
    if (X) X.pinBody(ctx, x, y - dy, f, { kind: p.kind, pin: pc, ic: FM.hex(p.ic) || pc, bg: pal.box, logo: p.logo });
    else { pinPath(ctx, x, y - dy, f); ctx.fillStyle = pc; ctx.fill(); ctx.beginPath(); ctx.arc(x, y - dy - PS.h * f, PS.eye * f, 0, Math.PI * 2); ctx.fillStyle = pal.box; ctx.fill(); glyph(ctx, p.kind, x, y - dy - PS.h * f, PS.gs * f, pal); }
    ctx.globalAlpha = 1;
  }
  function placeholder(ctx, m) {
    const W = m.W, H = m.H, p = m.pal, f = m.f;
    ctx.fillStyle = p.ground; ctx.fillRect(0, 0, W, H);
    ctx.lineCap = "round";
    const L = (pts, w, c) => { ctx.beginPath(); pts.forEach((q, i) => ctx[i ? "lineTo" : "moveTo"](q[0] * W, q[1] * H)); ctx.lineWidth = w * f; ctx.strokeStyle = c; ctx.stroke(); };
    for (let i = 0; i < 9; i++) L([[0.06 + i * 0.11, 0], [0.12 + i * 0.11, 1]], 2, p.re);
    for (let i = 0; i < 6; i++) L([[0, 0.12 + i * 0.16], [1, 0.08 + i * 0.16]], 2, p.re);
    L([[0, 0.78], [0.4, 0.62], [1, 0.4]], 5, p.pr); L([[0, 0.2], [0.55, 0.28], [1, 0.12]], 7, p.mw); L([[0, 0.55], [1, 0.62]], 5, p.commuter);
    [[0.5, 0.56, "gen"], [0.3, 0.4, "hosp"], [0.7, 0.36, "metro"]].forEach((q) => drawPinAt(ctx, m, { kind: q[2] }, 2, q[0] * W, q[1] * H, false));
  }
  let lastCam = null;
  // Altlık (zemin, su, park, yollar, raylı hatlar, duraklar, yazılar): C = [kadraj merkezi x, y (model px), yakınlık]; W x H çıkış.
  // Sokak / Yer sahnesi ve sokak ölçeğindeki diğer sahneler (js/maps.js) bunu kullanır. o: { labels, alpha, noLab }
  function base(ctx, m, t, C, W, H, o) {
    o = o || {}; if (m.ready) t += 60;
    const p = m.pal, A = m.A, f = m.f, ST = FM.ST, E = FM.E, O = FM.O, z0 = m.z || 1, z = C[2], rz = Math.sqrt(z), al = o.alpha === undefined ? 1 : o.alpha;
    const b0 = ctx.getTransform(), scr = (x, y) => [W / 2 + (x - C[0]) * z, H / 2 + (y - C[1]) * z];
    const fade = (T0, D) => O((t - T0) / D) * al;
    ctx.globalAlpha = fade(ST.land[0], ST.land[1]); ctx.fillStyle = p.ground; ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-C[0], -C[1]);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.globalAlpha = fade(ST.water[0], ST.water[1]);
    if (m.prk.length) { pth(ctx, m.prk, true); ctx.fillStyle = p.park; ctx.fill(); }
    for (const r of m.riv) { pth(ctx, [r.p], false); ctx.lineWidth = r.sw / rz; ctx.strokeStyle = p.water; ctx.stroke(); }
    if (m.wat.length) { pth(ctx, m.wat, true); ctx.fillStyle = p.water; ctx.fill("nonzero"); }
    if (m.bld.length) { ctx.globalAlpha = fade(ST.bld[0], ST.bld[1]); pth(ctx, m.bld, true); ctx.fillStyle = p.bldg; ctx.fill(); }
    if (m.adm.length) { ctx.globalAlpha = fade(ST.adm[0], ST.adm[1]) * 0.8; pth(ctx, m.adm, false); ctx.setLineDash([10 * f, 7 * f]); ctx.lineCap = "butt"; ctx.lineWidth = 1.6 * f; ctx.strokeStyle = p.adm; ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = "round"; }
    ctx.globalAlpha = al;
    for (const rc of FM.ROADS) {
      const L = m.roads[rc]; if (!L || !L.length) continue;
      const u = E((t - ST.road[rc]) / (A * ST.roadD)); if (u <= 0) continue;
      pth(ctx, trimmed(L, u), false); ctx.lineWidth = m.rw[rc] / rz; ctx.strokeStyle = (m.rc || p)[rc]; ctx.stroke();
    }
    const ur = E((t - ST.rail) / (A * ST.railD));
    if (ur > 0) for (const g of m.rail) { pth(ctx, trimmed(g.p, ur), false); ctx.lineWidth = (g.k === "tram" ? 3 : 4.2) * f * z0 / rz; ctx.strokeStyle = m.rc ? m.rc.rail : g.col || p[g.k] || p.train; ctx.stroke(); }
    if (m.stp.length && t > ST.stops) { ctx.globalAlpha = fade(ST.stops, 0.5); ctx.beginPath(); for (const s of m.stp) { ctx.moveTo(s[0] + 2.5 * f, s[1]); ctx.arc(s[0], s[1], 2.5 * f, 0, Math.PI * 2); } ctx.fillStyle = p.se; ctx.fill(); ctx.globalAlpha = 1; }
    ctx.setTransform(b0); ctx.globalAlpha = 1;
    // altlık yazıları (ana yol / semt adları): konumu haritayla, boyutu sabit (AE: ölçek / kamera)
    if (m.lab.length && o.labels !== false && !o.noLab) {
      m.lab.forEach((lb, i) => {
        const T0 = ST.lab + i * ST.labStep; if (t < T0) return;
        const a = O((t - T0) / 0.35) * (lb.k === "pl" ? 0.6 : lb.k === "rd" ? 0.85 : 1) * al, dy = (1 - O((t - T0) / 0.45)) * 8 * f, q = scr(lb.x, lb.y);
        if (q[0] < -400 * f || q[0] > W + 400 * f || q[1] < -100 * f || q[1] > H + 100 * f) return;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(q[0], q[1] + dy); if (lb.a) ctx.rotate(lb.a * Math.PI / 180);
        ctx.font = `${lb.k === "pl" ? 700 : 600} ${lb.sz}px Hakimi, "ZT Hakimi", system-ui, sans-serif`;
        if ("letterSpacing" in ctx) ctx.letterSpacing = lb.caps ? (lb.sz * 0.12) + "px" : "0px";
        ctx.textAlign = lb.al === 1 ? "left" : lb.al === -1 ? "right" : "center"; ctx.textBaseline = "middle";
        ctx.lineWidth = Math.max(2, lb.sz * 0.16) * 2; ctx.strokeStyle = p.ground; ctx.lineJoin = "round"; ctx.strokeText(lb.t, 0, 0);
        ctx.fillStyle = p.ink; ctx.fillText(lb.t, 0, 0); ctx.restore();
      });
      if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    }
    return scr;
  }
  // atıf (sabit köşe; ODbL)
  function attr(ctx, m, t, W, H, a) {
    if (m.ready) t += 60;
    const f = m.f;
    ctx.globalAlpha = FM.O((t - FM.ST.attr) / 0.5) * 0.7 * (a === undefined ? 1 : a); ctx.font = `500 ${Math.round(15 * f)}px Hakimi, system-ui, sans-serif`; ctx.textAlign = "right"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = m.pal.ink;
    ctx.fillText((m.L || lang()) === "en" ? "© OpenStreetMap contributors" : "© OpenStreetMap katkıda bulunanlar", W - 22 * f, H - 20 * f); ctx.globalAlpha = 1;
  }
  function draw(cv, m, t, h) {
    const ctx = cv.getContext("2d"), W = m.W, H = m.H, E = FM.E;
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = m.sty.bg; ctx.fillRect(0, 0, W, H);
    if (m.empty) { placeholder(ctx, m); lastCam = null; return; }
    const len = m.plan.len, C = FM.camAt(m.plan.K, t, W, H, 1 + 0.08 * E(t / len));
    lastCam = C; m.lastCam = C; // klip çizimi (js/prv-maps.js) önizlemenin tıklama kamerasını bozmasın
    const scr = base(ctx, m, t, C, W, H, { labels: h.labelsOn() });
    // pinler: liste sırasıyla tek tek
    m.pins.forEach((pp, i) => { const q = scr(pp.x, pp.y); drawPinAt(ctx, m, pp, t - m.plan.T[i], q[0], q[1], true); });
    attr(ctx, m, t, W, H);
  }

  // ---------------- Sokak ölçeğindeki sahneler (Dünya Yakınlaşma, Konum Pini, Rota, Kamera Uçuşu) ----------------
  // Model genişletilmiş sanal tuvalde kurulur (W·e x H·e, aynı px/m): merkezdeki W x H son kadrajdır; e (1.25–2) uzaklaşma ve eğik kamera payı.
  // locs: [{ n, kind, lat, lon }], R: tek pin çevresindeki yarıçap (m). Veri kadrajı kapsamıyorsa null (sahne ülke ölçeğinde çizilir).
  // st.fit: kadraja girecek ek noktalar [[lat, lon]] (yol geometrisi), st.pad: kadraj payı
  function sceneView(locs, R, asp, st) {
    const v = FM.pinView(st && st.fit ? locs.concat(st.fit.map((q) => ({ lat: q[0], lon: q[1] }))) : locs, R || 1000, asp), p = (st && +st.pad) || 1;
    if (p !== 1) { v.hx = Math.round(v.hx * p); v.hy = Math.round(v.hy * p); }
    return v;
  }
  // İsteğe bağlı alanlar (panel kullanmaz, FLUX Motion eklentisi verir): st.osm (kendi verisi), st.k (yazı / pin / çizgi katsayısı),
  // st.quiet (yollar zemin tonunda, rota öne çıkar), st.ready (altlık baştan çizilmiş gelir)
  function sceneModel(st, W, H, L, sty, locs, R) {
    const cur = st.osm || cur0();
    if (!cur || !locs || !locs.length) return null;
    const v0 = sceneView(locs, R, W / H, st), r0 = Math.min(v0.hx, v0.hy), e = extOf(r0);
    const d = FM.ll2m(v0.lat, v0.lon, cur.box.lat, cur.box.lon);
    if (!st.osm) if (Math.abs(d[0]) + v0.hx > cur.box.hx * 1.001 || Math.abs(d[1]) + v0.hy > cur.box.hy * 1.001) return null;
    const f = Math.min(W, H) / 1080 * (+st.k || 1), WE = W * e, HE = H * e;
    const pins = locs.map((p) => { const q = FM.ll2m(p.lat, p.lon, cur.box.lat, cur.box.lon); return { n: p.n, kind: p.kind, x: Math.round(q[0] * 10) / 10, y: Math.round(q[1] * 10) / 10 }; });
    const m = FM.street(cur.U, WE, HE, { lay: SS.lay, labels: st.labels !== false, view: { x: d[0], y: d[1], hx: v0.hx * e, hy: v0.hy * e }, pins, names: ["mw", "pr"], f, max: st.max, zr: r0, zoom: (e * 1.08 - 1) * 100 });
    return Object.assign(m, { VW: WE, VH: HE, W, H, e, f, sty, box: cur.box, ready: !!st.ready, rc: st.quiet ? quietPal(sty) : null, pal: FM.streetPal(sty), ll: locs.map((p) => ({ lat: +p.lat, lon: +p.lon })), vw: { x: d[0], y: d[1], hx: v0.hx, hy: v0.hy }, v0 });
  }
  // eldeki veri bu yerleri kapsıyor mu (sahne, verilen oranda)
  function sceneCovers(locs, R, asp) {
    if (!cur || !locs || !locs.length) return false;
    const v0 = FM.pinView(locs, R || 1000, asp || aspect()), d = FM.ll2m(v0.lat, v0.lon, cur.box.lat, cur.box.lon);
    return Math.abs(d[0]) + v0.hx <= cur.box.hx * 1.001 && Math.abs(d[1]) + v0.hy <= cur.box.hy * 1.001;
  }

  // ---------------- Yakındakiler (Overpass around:R; tek sorgu, önbellekli) ----------------
  const NB = {
    rail: { r: 5000, q: (A) => `nwr["railway"~"^(station|halt)$"]${A};nwr["public_transport"="station"]${A};node["railway"="tram_stop"]${A};` },
    uni: { r: 8000, q: (A) => `nwr["amenity"~"^(university|college)$"]${A};` },
    school: { r: 2500, q: (A) => `nwr["amenity"="school"]${A};` },
    hosp: { r: 6000, q: (A) => `nwr["amenity"="hospital"]${A};nwr["healthcare"="hospital"]${A};` },
    bus: { r: 800, q: (A) => `node["highway"="bus_stop"]${A};node["public_transport"="platform"]["bus"="yes"]${A};` },
    mall: { r: 6000, q: (A) => `nwr["shop"="mall"]${A};` }
  };
  const NB_KIND = { rail: "train", uni: "uni", school: "school", hosp: "hosp", bus: "bus", mall: "mall" };
  function nbQuery(lat, lon, cat) { const c = NB[cat]; return `[out:json][timeout:25];(${c.q(`(around:${c.r},${(+lat).toFixed(5)},${(+lon).toFixed(5)})`)});out tags center qt;`; }
  // ham Overpass öğeleri -> en yakın N (düz çizgi / büyük daire mesafesi, m); aynı adlı istasyon girişleri / perönler tekilleşir
  function nbRank(els, lat, lon, cat, L, N) {
    N = N || 8; L = L || lang();
    const out = [];
    for (const e of els || []) {
      const c = e.lat != null ? [e.lon, e.lat] : e.center ? [e.center.lon, e.center.lat] : null, tg = e.tags || {};
      if (!c) continue;
      let n = (L === "en" && tg["name:en"]) || tg.name || tg["name:tr"] || "";
      if (!n && cat !== "bus") continue;
      const kk = ["railway", "public_transport", "amenity", "healthcare", "highway", "shop"].find((k) => tg[k]) || "";
      let kind = FM.pinKind(kk, tg[kk] || "", tg, n);
      if (kind === "gen" || (cat !== "rail" && cat !== "bus")) kind = NB_KIND[cat];
      if (cat === "rail" && kind === "bus") kind = "train";
      out.push({ n: n || "", kind, k: kk, v: tg[kk] || "", lat: +c[1], lon: +c[0], d: FM.hav([+lon, +lat], c) * 1000, id: (e.type || "").charAt(0) + e.id });
    }
    out.sort((a, b) => a.d - b.d);
    const res = [];
    for (const x of out) {
      if (x.d < 25) continue; // seçili yerin kendisi (ör. hastanenin kendisi aranmışsa) listelenmez
      const nn = FM.norm(x.n);
      if (res.some((y) => (nn ? FM.norm(y.n) === nn && FM.hav([x.lon, x.lat], [y.lon, y.lat]) < 0.6 : FM.hav([x.lon, x.lat], [y.lon, y.lat]) < 0.03))) continue;
      res.push(x); if (res.length >= N) break;
    }
    return res;
  }
  async function nearby(lat, lon, cat, L) {
    if (!NB[cat]) return { r: [], R: 0 };
    const r = await overpass(nbQuery(lat, lon, cat));
    return { r: nbRank(r.J.elements, lat, lon, cat, L), R: NB[cat].r, cached: !!r.cached };
  }

  // ---------------- AE yükü ----------------
  function payload(st, L) {
    if (!cur || !SS.pins.length) return null;
    const v = view(), d = FM.ll2m(v.lat, v.lon, cur.box.lat, cur.box.lon);
    const P = { cat: "maps", id: "street", name: SS.pins[0].n, pins: pinsM(), view: { x: Math.round(d[0]), y: Math.round(d[1]), hx: v.hx, hy: v.hy }, cam: !!SS.cam,
      lay: Object.assign({}, SS.lay), osm: cur.P, R: SS.R, style: st.style === "custom" || FM.STY[st.style] ? st.style : "dark",
      dur: +st.dur || FM.SCN.street.A, labels: st.labels !== false, lang: L };
    if (P.style === "custom" && root.FluxMaps) P.cust = root.FluxMaps.custOf(st);
    return P;
  }

  // ---------------- Arayüz ----------------
  let el = null, geoT = 0, photonDown = 0;
  const SVG = {
    gen: '<circle cx="10" cy="10" r="3.2"/>',
    hosp: '<path d="M8.2 4.5h3.6v3.7h3.7v3.6h-3.7v3.7H8.2v-3.7H4.5V8.2h3.7z"/>',
    uni: '<path d="m10 5 6.5 3.2L10 11.4 3.5 8.2zM6 10.2v3.4l4 1.9 4-1.9v-3.4l-4 2z"/>',
    metro: '<path d="M4.5 15V5h2.6l2.9 4.1L12.9 5h2.6v10h-2.3V8.9L10 12.7 6.8 8.9V15z"/>',
    tram: '<path d="M6 7.5h8l.5.8v6.2h-9V8.3zM9.4 7.5V5.4H7V4.2h6v1.2h-2.4v2.1zM7.4 9v2.6h5.2V9zM6.6 15.2h1.8l-.9 1.8H5.7zm5 0h1.8l.9 1.8h-1.8z"/>',
    train: '<path d="M6 3.8h8l1 1v7.4l-1 .9H6l-1-.9V4.8zm1 1.6v3.4h6V5.4zm0 5v1.4h1.4v-1.4zm4.6 0v1.4H13v-1.4zM7.4 14h1.8l-1.3 2.4H6.1zm3.4 0h1.8l1.3 2.4h-1.8z"/>',
    bus: '<path d="M4.8 4h10.4l.6.8v8.4H4.2V4.8zm.9 1.2v4h8.6v-4zm0 5.4v1.2h1.6v-1.2zm7 0v1.2h1.6v-1.2zM5 13.2h2.4V16H5zm7.6 0H15V16h-2.4z"/>',
    school: '<path d="m10 3.2 6.6 4.4H3.4zM4.6 8.6h10.8v8.2h-3.8v-3.6H8.4v3.6H4.6zm1.6 1.6v1.8h1.8v-1.8zm5.8 0v1.8h1.8v-1.8z"/>',
    mall: '<path d="M4.4 7.2h11.2l.8 9.6H3.6zM7 7.2V6a3 3 0 0 1 6 0v1.2h-1.6V6a1.4 1.4 0 0 0-2.8 0v1.2z"/>'
  };
  const kIcon = (k) => `<svg viewBox="0 0 20 20" class="mp-gl">${SVG[k] || SVG.gen}</svg>`;
  const ICO = {
    copy: '<svg viewBox="0 0 20 20"><rect x="7" y="7" width="9" height="9" rx="2"/><path d="M13 7V5.5A1.5 1.5 0 0 0 11.5 4h-6A1.5 1.5 0 0 0 4 5.5v6A1.5 1.5 0 0 0 5.5 13H7"/></svg>',
    up: '<svg viewBox="0 0 20 20"><path d="m5 12 5-5 5 5"/></svg>', down: '<svg viewBox="0 0 20 20"><path d="m5 8 5 5 5-5"/></svg>',
    del: '<svg viewBox="0 0 20 20"><path d="m5 5 10 10M15 5 5 15"/></svg>', plus: '<svg viewBox="0 0 20 20"><path d="M10 4.5v11M4.5 10h11"/></svg>'
  };
  function setStatus(k, d) { status = { k, d }; renderStat(); if (root.FluxMaps && root.FluxMaps.osmStat) root.FluxMaps.osmStat(); }
  function renderStat() {
    const s = el && $("#mpSStat", el); if (!s) return;
    const t = T(), E2 = (t.err || {});
    let txt = "", cls = "mp-sstat";
    if (status.k === "busy") { txt = t.loading || "…"; cls += " busy"; }
    else if (status.k === "err") { txt = E2[status.d] || E2.OVP_NET || status.d; cls += " err"; }
    else if (cur && SS.pins.length) {
      const U = cur.U, n = FM.ROADS.reduce((a, k) => a + U.roads[k].length, 0);
      txt = (t.stat2 || "").replace("%r", n).replace("%l", U.rail.length).replace("%k", Math.round(cur.info.size / 1024)) +
        (cur.info.cached ? " · " + (t.cached || "") : "") + (status.k === "stale" ? " · " + (t.stale || "") : "");
      cls += status.k === "stale" ? " warn" : " ok";
    }
    s.className = cls; s.textContent = txt;
    if (status.k === "err" && SS.pins.length && status.d !== "FAR") {
      const b = root.document.createElement("button"); b.className = "mp-lnk mp-retry"; b.type = "button";
      b.textContent = lang() === "en" ? "Try again" : "Tekrar dene"; b.onclick = () => load(true);
      s.appendChild(root.document.createTextNode(" ")); s.appendChild(b);
    }
  }
  // sahnelerin durum satırı (js/maps.js #mpOsm): { k, d } + hazır metin
  function statusOf() {
    const t = T(), E2 = (t.err || {});
    if (status.k === "busy") return { k: "busy", txt: t.loading || "…" };
    if (status.k === "err") return { k: "err", d: status.d, txt: E2[status.d] || E2.OVP_NET || status.d };
    if (cur) return { k: status.k === "stale" ? "stale" : "ok", txt: (cur.info.cached ? t.cached || "" : "") + (status.k === "stale" ? " · " + (t.stale || "") : "") };
    return { k: "", txt: "" };
  }
  function renderRes(msg) {
    const r = el && $("#mpSRes", el); if (!r) return;
    r.hidden = !results.length && !msg;
    r.innerHTML = msg ? `<p class="mp-smsg">${esc(msg)}</p>` : results.map((x, i) => `<button class="mp-r${i === resI ? " on" : ""}" data-sr="${i}"><i class="mp-k">${kIcon(FM.pinKind(x.k, x.v, x.ex, x.n))}</i><b>${esc(x.n)}${x.type ? ` <em>${esc(x.type)}</em>` : ""}</b><small>${esc(x.sub || "")}</small></button>`).join("");
  }
  async function search(src) {
    const q = $("#mpSQ", el).value.trim(), t = T(), my = ++seq;
    SS.q = q; save();
    if (q.length < 3) { results = []; renderRes(); return; }
    const ll = FM.parseLL(q);
    if (ll) { results = [{ n: `${ll[1].toFixed(5)}, ${ll[0].toFixed(5)}`, sub: t.coord || "", type: "", lon: ll[0], lat: ll[1], k: "", v: "" }]; resI = 0; renderRes(); return; }
    if (src === "photon" && Date.now() < photonDown) { renderRes(t.enterNom || ""); return; }
    renderRes(t.searching || "…");
    try {
      const r = await geocode(q, src);
      if (my !== seq) return;
      results = r.r; resI = 0; renderRes(results.length ? "" : (t.none || ""));
    } catch (e) {
      if (my !== seq) return;
      if (src === "photon") { photonDown = Date.now() + 5 * 60000; renderRes(t.enterNom || ""); }
      else renderRes((t.err && t.err.GEO) || "");
    }
  }
  // arama sonucunu seç: kart (ad, tür, adres, koordinat + kopyala, "Pin ekle")
  function select(r) {
    if (!r) return;
    sel = { n: r.n, sub: r.sub || "", type: r.type || "", k: r.k || "", v: r.v || "", kind: FM.pinKind(r.k, r.v, r.ex, r.n), lon: +r.lon, lat: +r.lat };
    results = []; renderRes(); renderSel();
  }
  function renderSel() {
    const b = el && $("#mpSSel", el); if (!b) return;
    const t = T();
    b.hidden = !sel;
    if (!sel) { b.innerHTML = ""; return; }
    b.innerHTML = `<div class="mp-sel"><i class="mp-k">${kIcon(sel.kind)}</i><div><b>${esc(sel.n)}</b><small>${esc([sel.type, sel.sub].filter(Boolean).join(" · "))}</small>` +
      `<span class="mp-ll"><code>${ll6(sel)}</code><button class="icon" data-scopy="sel" title="${esc(t.copy || "")}">${ICO.copy}</button></span></div>` +
      `<button class="btn primary mp-add" data-sadd="1"${SS.pins.length >= MAXP ? " disabled" : ""}>${ICO.plus}<span>${esc(t.add || "")}</span></button></div>`;
  }
  function addPin(p, quiet) {
    const t = T();
    if (SS.pins.length >= MAXP) { flash(t.max || ""); return null; }
    const q = { id: pid++, n: String(p.n || "").slice(0, 70), sub: p.sub || "", type: p.type || "", k: p.k || "", v: p.v || "", kind: FM.GLYPH[p.kind] ? p.kind : "gen", lat: +p.lat, lon: +p.lon };
    SS.pins.push(q); save();
    if (!quiet) { sel = null; renderSel(); const qi = $("#mpSQ", el); if (qi) { qi.value = ""; SS.q = ""; save(); } }
    renderPins(); load();
    return q;
  }
  function flash(msg) { const r = el && $("#mpSPmsg", el); if (r) { r.textContent = msg; clearTimeout(flash.t); flash.t = setTimeout(() => { r.textContent = ""; }, 3500); } }
  const ptype = (p) => (p.k || p.v ? typeName(p.k, p.v, lang()) : p.type) || "";
  function renderPins() {
    const b = el && $("#mpSPins", el); if (!b) return;
    const t = T(), n = SS.pins.length;
    b.innerHTML = `<div class="mp-ph"><span>${esc(t.pins || "")} <em>${n}/${MAXP}</em></span>${n > 1 ? `<button class="mp-lnk" data-sclr="1">${esc(t.clearAll || "")}</button>` : ""}</div>` +
      (n ? SS.pins.map((p, i) => `<div class="mp-pin" data-pi="${i}"><i class="mp-n">${i + 1}</i><i class="mp-pk">${kIcon(p.kind)}</i>` +
        `<div><input class="mp-pname" data-pn="${i}" value="${esc(p.n)}" spellcheck="false" title="${esc(t.name || "")}"><small><code>${ll6(p)}</code>${ptype(p) ? " · " + esc(ptype(p)) : ""}</small></div>` +
        `<button class="icon" data-scopy="${i}" title="${esc(t.copy || "")}">${ICO.copy}</button>` +
        `<button class="icon" data-sup="${i}" title="${esc(t.up || "")}"${i ? "" : " disabled"}>${ICO.up}</button>` +
        `<button class="icon" data-sdn="${i}" title="${esc(t.down || "")}"${i < n - 1 ? "" : " disabled"}>${ICO.down}</button>` +
        `<button class="icon mp-x" data-sdel="${i}" title="${esc(t.del || "")}">${ICO.del}</button></div>`).join("")
        : `<p class="mp-empty">${esc(t.noPins || "")}</p>`) + `<p class="mp-smsg mp-pmsg" id="mpSPmsg"></p>`;
  }
  function copy(txt, btn) {
    const done = () => { if (btn) { btn.classList.add("cp-done"); setTimeout(() => btn.classList.remove("cp-done"), 1200); } flash((T().copied || "") + ": " + txt); };
    try { if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) { root.navigator.clipboard.writeText(txt).then(done, () => legacy()); return; } } catch (e) { }
    legacy();
    function legacy() { try { const ta = doc.createElement("textarea"); ta.value = txt; ta.style.cssText = "position:fixed;left:-999px;top:0"; doc.body.appendChild(ta); ta.select(); doc.execCommand("copy"); ta.remove(); } catch (e) { } done(); }
  }
  function ui(box) {
    el = box;
    const t = T();
    const LN = t.lay2 || t.lay || {};
    box.innerHTML = `<div class="mp-search"><svg viewBox="0 0 20 20"><circle cx="8.5" cy="8.5" r="5"/><path d="m12.5 12.5 4 4"/></svg><input id="mpSQ" type="text" autocomplete="off" spellcheck="false" placeholder="${esc(t.ph2 || t.ph || "")}"><div class="mp-res" id="mpSRes" hidden></div></div>
      <div id="mpSSel" hidden></div>
      <div class="mp-pins" id="mpSPins"></div>
      <div class="mp-o"><span>${esc(t.radius || "")}</span><div class="seg mp-seg">${FM.OSM_R.map((r) => `<button data-srad="${r}" class="${SS.R === r ? "on" : ""}">${r < 1000 ? r + " m" : r / 1000 + " km"}</button>`).join("")}</div></div>
      <div class="mp-tg mp-slay">${FM.OSM_L.map((k) => `<label title="${esc((t.layHelp || {})[k] || "")}"><input type="checkbox" data-slay="${k}"${SS.lay[k] ? " checked" : ""}><span>${esc(LN[k] || k)}</span></label>`).join("")}</div>
      <div class="mp-tg mp-scam"><label title="${esc(t.camHelp || "")}"><input type="checkbox" id="mpSCam"${SS.cam ? " checked" : ""}><span>${esc(t.cam || "")}</span></label></div>
      <p class="mp-sstat" id="mpSStat"></p>`;
    const q = $("#mpSQ", box); q.value = SS.q || "";
    q.addEventListener("input", () => { clearTimeout(geoT); geoT = setTimeout(() => search("photon"), 600); });
    q.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { resI = Math.min(results.length - 1, resI + 1); renderRes(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { resI = Math.max(0, resI - 1); renderRes(); e.preventDefault(); }
      else if (e.key === "Enter") {
        e.preventDefault(); clearTimeout(geoT);
        if (results[resI] && results.length) select(results[resI]);
        else if (sel && !results.length && q.value.trim() === sel.n && SS.pins.length < MAXP) addPin(sel);
        else search(Date.now() < photonDown ? "nominatim" : "photon").then(() => { if (!results.length && Date.now() < photonDown) search("nominatim"); });
      }
      else if (e.key === "Escape") { results = []; renderRes(); }
    });
    renderSel(); renderPins(); renderStat();
    if (box.dataset.wired) { if (SS.pins.length && !cur) load(); return; }
    box.dataset.wired = "1";
    box.addEventListener("click", (e) => {
      const g = (a) => e.target.closest(`[${a}]`);
      let b;
      if ((b = g("data-sr"))) { select(results[+b.dataset.sr]); return; }
      if (g("data-sadd")) { if (sel) addPin(sel); return; }
      if ((b = g("data-scopy"))) { const p = b.dataset.scopy === "sel" ? sel : SS.pins[+b.dataset.scopy]; if (p) copy(ll6(p), b); return; }
      if ((b = g("data-sup"))) { const i = +b.dataset.sup; if (i > 0) { SS.pins.splice(i - 1, 0, SS.pins.splice(i, 1)[0]); save(); renderPins(); load(); } return; }
      if ((b = g("data-sdn"))) { const i = +b.dataset.sdn; if (i < SS.pins.length - 1) { SS.pins.splice(i + 1, 0, SS.pins.splice(i, 1)[0]); save(); renderPins(); load(); } return; }
      if ((b = g("data-sdel"))) { SS.pins.splice(+b.dataset.sdel, 1); save(); renderPins(); renderSel(); load(); return; }
      if (g("data-sclr")) { SS.pins = []; save(); renderPins(); renderSel(); load(); return; }
      if ((b = g("data-srad"))) { SS.R = +b.dataset.srad; save(); box.querySelectorAll("[data-srad]").forEach((x) => x.classList.toggle("on", x === b)); load(); return; }
      if (!e.target.closest(".mp-search")) { results = []; renderRes(); }
    });
    box.addEventListener("input", (e) => { const i = e.target.dataset.pn; if (i === undefined || !SS.pins[+i]) return; SS.pins[+i].n = e.target.value.slice(0, 70); SS.pins[+i].ed = 1; save(); clearTimeout(geoT); geoT = setTimeout(refresh, 250); });
    box.addEventListener("change", (e) => {
      if (e.target.id === "mpSCam") { SS.cam = e.target.checked; save(); refresh(); return; }
      const k = e.target.dataset.slay; if (!k) return; SS.lay[k] = e.target.checked; save(); if (k === "stops" || k === "bldg") load(); else refresh();
    });
    if (SS.pins.length && !cur) load();
  }
  // önizlemeye tıklama: o noktaya pin bırak (ad: Nominatim reverse; bulunamazsa "Nokta n")
  async function clickAt(m, x, y) {
    const C = (m && m.lastCam) || lastCam;
    if (!m || m.empty || !cur || !C) return null;
    if (SS.pins.length >= MAXP) { flash(T().max || ""); return null; }
    const mx = C[0] + (x - m.W / 2) / C[2], my = C[1] + (y - m.H / 2) / C[2];
    const dx = m.vw.x + (mx - m.W / 2) / m.k, dy = m.vw.y + (my - m.H / 2) / m.k, ll = FM.m2ll(dx, dy, cur.box.lat, cur.box.lon);
    const t = T(), p = addPin({ n: (t.pt || "Nokta") + " " + (SS.pins.length + 1), lat: +ll[0].toFixed(6), lon: +ll[1].toFixed(6), kind: "gen", type: "" }, true);
    if (!p) return null;
    flash(t.rev || "");
    try {
      const r = await reverse(p.lat, p.lon);
      if (r && SS.pins.indexOf(p) >= 0 && !p.ed) { p.n = String(r.n).slice(0, 70); p.sub = r.sub || ""; p.type = r.type || ""; p.k = r.k || ""; p.v = r.v || ""; p.kind = FM.pinKind(r.k, r.v, r.ex, r.n); save(); renderPins(); refresh(); }
      flash("");
    } catch (e) { flash((t.err && t.err.GEO) || ""); }
    return p;
  }
  root.FluxStreet = { http, ui, model, draw, payload, load, clickAt, geocode, reverse, overpass, ovpCheck, fromPhoton, fromNominatim, plan, view, covers, addPin, select,
    base, attr, pinAt: drawPinAt, pinPath, sceneModel, sceneView, sceneCovers, extOf, nearby, nbQuery, nbRank, NB, kIcon, typeName, statusOf, busy: () => busy,
    photonDown: () => Date.now() < photonDown, setPhotonDown: () => { photonDown = Date.now() + 5 * 60000; },
    state: () => SS, data: () => cur, hasData: () => !!(cur && SS.pins.length && covers(cur, view())), _set: (O) => { cur = O; }, _photonUp: () => { photonDown = 0; } };
})(typeof window !== "undefined" ? window : this);
