/* FLUX Maps — v5.4 ekleri (yalnız panel; js/maps.js + js/maps-street.js kullanır). Önizleme = video: hepsi FluxMaps.model/draw içinde çizilir.
 *  1) Süre bilgisi: iki pin arası yürüme / otobüs / tren (İZBAN) / metro dakikası. Yürüme: OSRM yürüme profili
 *     (routing.openstreetmap.de/routed-foot; sunucu başına 1 istek / sn, sıralı, genel User-Agent, yalnız koordinat gider,
 *     sonuç localStorage'da 30 gün). Erişilemezse ya da diğer modlarda: kuş uçuşu × dolambaç katsayısı + tipik hız
 *     (+ bekleme / istasyona yürüme) ile tahmin, etikette "≈". Kullanıcının elle yazdığı dakika olduğu gibi gösterilir.
 *  2) İkonlu pinler: tür (okul / üniversite / hastane / metro / tren / tramvay / otobüs / AVM / genel) + pin / ikon rengi
 *     (pin başına ya da tümü); ana pinde proje logosu (PNG, yuvarlak ya da serbest). Logo yalnız yerelde okunur (FileReader).
 *  3) Dünya Yakınlaşma hedef ölçeği: geocoder türünden (Photon type / osm_key, Nominatim addresstype / class / type /
 *     place_rank) ülke / bölge / şehir / sokak kararı.
 */
(function (root) {
  "use strict";
  const FM = root.FMAP;
  const DAY = 864e5;

  // ================= 1) Süre =================
  const MODES = ["walk", "bus", "train", "metro"];
  // tipik hız (km/sa), dolambaç katsayısı (gerçek yol / kuş uçuşu), bekleme (dk), durağa / istasyona yürüme (dk)
  const SPD = { walk: 4.8, bus: 18, train: 35, metro: 35 };
  const DET = { walk: 1.3, bus: 1.35, train: 1.2, metro: 1.2 };
  const WAIT = { walk: 0, bus: 5, train: 6, metro: 3 };
  const ACC = { walk: 0, bus: 3, train: 5, metro: 5 };
  // pin türüne uygun varsayılan modlar: yürüme + (metro istasyonu -> metro, İZBAN / tren -> tren, durak -> otobüs)
  const KMODE = { metro: "metro", train: "train", bus: "bus" };
  function defModes(kind) { const m = KMODE[kind]; return m ? ["walk", m] : ["walk"]; }
  // kullanıcı seçimi (x.modes dizi) yoksa varsayılan; geçersiz modlar atılır, sıra MODES'a göre
  function modesOf(x) {
    const a = x && Array.isArray(x.modes) ? x.modes : defModes(x && x.kind);
    return MODES.filter((m) => a.indexOf(m) >= 0);
  }
  // kuş uçuşu (m) -> dakika (tahmin)
  function estimate(mode, m) {
    if (!SPD[mode]) return 0;
    const km = Math.max(0, +m || 0) / 1000 * DET[mode];
    return Math.max(1, Math.round(ACC[mode] + WAIT[mode] + km / SPD[mode] * 60));
  }
  const r6 = (v) => (+v).toFixed(5);
  const walkKey = (a, b) => `${r6(a.lat)},${r6(a.lon)}>${r6(b.lat)},${r6(b.lon)}`;
  // b (hedef pin) içinde saklı OSRM yürüme sonucu: b.ow = { key: [saniye, metre] }
  function owOf(a, b) { const o = b && b.ow, k = walkKey(a, b); return o && Array.isArray(o[k]) ? o[k] : null; }
  // a -> b süreleri: [{ m: mod, v: dakika, ap: tahmin mi, src: "osrm" | "est" | "user" }]
  function legTimes(a, b, airM) {
    if (!a || !b) return [];
    const d = airM === undefined ? FM.hav([+a.lon, +a.lat], [+b.lon, +b.lat]) * 1000 : airM, tm = (b && b.tm) || {}, out = [];
    for (const m of modesOf(b)) {
      const u = +tm[m];
      if (u > 0) { out.push({ m, v: Math.round(u), ap: false, src: "user" }); continue; }
      if (m === "walk") { const w = owOf(a, b); if (w && w[0] > 0) { out.push({ m, v: Math.max(1, Math.round(w[0] / 60)), ap: false, src: "osrm" }); continue; } }
      out.push({ m, v: estimate(m, d), ap: true, src: "est" });
    }
    return out;
  }
  // 12 dk · 1 sa 5 dk (tr) / 12 min · 1 h 5 min (en)
  function fmtMin(v, L) {
    v = Math.max(0, Math.round(+v || 0));
    const en = L === "en", h = Math.floor(v / 60), mm = v % 60;
    if (h) return en ? `${h} h${mm ? " " + mm + " min" : ""}` : `${h} sa${mm ? " " + mm + " dk" : ""}`;
    return en ? `${v} min` : `${v} dk`;
  }
  const fmtT = (x, L) => (x.ap ? "≈" : "") + fmtMin(x.v, L);

  // ---- OSRM yürüme rotası (önbellek + istek sınırı) ----
  const OSRM = "https://routing.openstreetmap.de/routed-foot/route/v1/driving/";
  const WKEY = "flux.osm.walk";
  let down = 0, q = Promise.resolve(), pend = {};
  function wGet(k) { try { const o = JSON.parse(root.localStorage.getItem(WKEY) || "{}"), e = o[k]; return e && Date.now() - e.t < 30 * DAY ? [e.s, e.d] : null; } catch (e) { return null; } }
  function wPut(k, v) { try { const o = JSON.parse(root.localStorage.getItem(WKEY) || "{}"); o[k] = { t: Date.now(), s: v[0], d: v[1] }; const ks = Object.keys(o).sort((a, b) => o[b].t - o[a].t); ks.slice(300).forEach((x) => delete o[x]); root.localStorage.setItem(WKEY, JSON.stringify(o)); } catch (e) { } }
  const osrmUrl = (a, b) => `${OSRM}${(+a.lon).toFixed(6)},${(+a.lat).toFixed(6)};${(+b.lon).toFixed(6)},${(+b.lat).toFixed(6)}?overview=false&alternatives=false&steps=false`;
  async function walk1(a, b) {
    const FS = root.FluxStreet; if (!FS || !FS.http) throw new Error("NET");
    const x = await FS.http(osrmUrl(a, b), { timeout: 12000 });
    if (x.status !== 200) throw new Error("HTTP" + x.status);
    const J = JSON.parse(x.text), r = J && J.code === "Ok" && J.routes && J.routes[0];
    if (!r || !(r.duration >= 0)) throw new Error("NOROUTE");
    return [Math.round(r.duration), Math.round(r.distance)];
  }
  // önbellekte varsa hemen; yoksa sıraya girer (aynı anda tek istek; FluxStreet.http sunucu başına 1 istek / sn bekletir).
  // Ulaşılamazsa 10 dk boyunca yeni istek yok (tahmin kullanılır). Dönen: [saniye, metre] | null
  function walkRoute(a, b) {
    const k = walkKey(a, b), c = wGet(k);
    if (c) return Promise.resolve(c);
    if (Date.now() < down) return Promise.resolve(null);
    if (pend[k]) return pend[k];
    const p = q.then(async () => {
      if (Date.now() < down) return null;
      const c2 = wGet(k); if (c2) return c2;
      try { const v = await walk1(a, b); wPut(k, v); return v; } catch (e) { down = Date.now() + 10 * 60000; return null; }
    }).finally(() => { delete pend[k]; });
    q = p.catch(() => null); pend[k] = p;
    return p;
  }
  const osrmState = () => (Date.now() < down ? "down" : "ok");

  // ---- mod ikonları (özgün vektör; 20 x 20; panel SVG'si ile canvas aynı yolu kullanır) ----
  const MICON = {
    walk: "M11.6 1.6a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8zM9.3 6.4l2.4-.5c.7-.1 1.3.2 1.6.8l1.3 2.6 2.4 1.3-.7 1.4-2.8-1.4-.6-1.2-.9 3.8 2.3 2.5.7 3.7h-1.7l-.6-3-2.4-2.4-.8 3.2-2.6 2.8-1.2-1.1 2.3-2.6 1.4-6.2-1.3.5-1 2.4-1.5-.6 1.2-3.1z",
    bus: "M5.2 2.6h9.6a2 2 0 0 1 2 2v10.2a1 1 0 0 1-1 1h-.4v1.6h-2.6v-1.6H7.2v1.6H4.6v-1.6h-.4a1 1 0 0 1-1-1V4.6a2 2 0 0 1 2-2zM5.2 5.2v4.6h9.6V5.2zM7.4 3.4v1h5.2v-1zM6.2 11.4a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zm7.6 0a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2z",
    train: "M8.4 1.2h3.2v.9H10.6l1.5 1.6h1.6a2.6 2.6 0 0 1 2.6 2.6v6.6a2 2 0 0 1-2 2H5.7a2 2 0 0 1-2-2V6.3a2.6 2.6 0 0 1 2.6-2.6h1.6l1.5-1.6h-1zM5.8 5.8v3.6h3.6V5.8zm4.8 0v3.6h3.6V5.8zM6.4 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm7.2 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM5.9 15.6h2.2l-1.5 2.8H4.3zm6 0h2.2l1.6 2.8h-2.3z",
    // metro: köşeleri yuvarlak tabela, içinde oyulmuş M (tren ikonundan ayırt edilir)
    metro: "M5 2h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3zM5.2 14.6h2.2V9.1l2 3.3h1.2l2-3.3v5.5h2.2V5.4h-2.1L10 9.6 7.3 5.4H5.2z"
  };
  const P2D = {};
  function micon(ctx, mode, x, y, s, col) {
    const d = MICON[mode]; if (!d || typeof Path2D === "undefined") return;
    const p = P2D[mode] || (P2D[mode] = new Path2D(d));
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 20, s / 20); ctx.fillStyle = col; ctx.fill(p, "evenodd"); ctx.restore();
  }
  const msvg = (mode) => `<svg viewBox="0 0 20 20" class="mp-mi"><path fill-rule="evenodd" d="${MICON[mode] || ""}"/></svg>`;

  // ================= 2) İkonlu pinler + logo =================
  const KINDS = ["gen", "uni", "school", "hosp", "metro", "train", "tram", "bus", "mall"];
  // pin başı: gövde rengi pin, ikon rengi ic, göz zemini bg; logo: { img, shape: round | free, bg: light | dark }
  function glyph(ctx, kind, x, y, s, fg, bg) {
    for (const g of FM.GLYPH[kind] || FM.GLYPH.gen) {
      ctx.beginPath(); g[1].forEach((q2, i) => ctx[i ? "lineTo" : "moveTo"](x + q2[0] * s, y + q2[1] * s)); ctx.closePath();
      ctx.fillStyle = g[0] === "b" ? bg : fg; ctx.fill();
    }
  }
  function pinPath(ctx, x, y, r, h) {
    const k = r * 0.5523;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - r * 0.35, y - r * 0.6, x - r, y - h + r * 0.75, x - r, y - h);
    ctx.bezierCurveTo(x - r, y - h - k, x - k, y - h - r, x, y - h - r);
    ctx.bezierCurveTo(x + k, y - h - r, x + r, y - h - k, x + r, y - h);
    ctx.bezierCurveTo(x + r, y - h + r * 0.75, x + r * 0.35, y - r * 0.6, x, y);
    ctx.closePath();
  }
  // logo pininin ölçüleri (f birimi): yuvarlak: gövde r / baş yüksekliği / disk; serbest: logo kutusu + sap
  const LOGO = { r: 31, h: 76, disc: 26, fw: 176, fh: 112, stem: 30 };
  function logoBox(img, f) {
    const iw = (img && (img.naturalWidth || img.width)) || 1, ih = (img && (img.naturalHeight || img.height)) || 1, k = Math.min(LOGO.fw / iw, LOGO.fh / ih);
    return [iw * k * f, ih * k * f];
  }
  // logolu pinin etiketi için ek yükseklik / yarı genişlik (normal pine göre, px)
  function logoExtra(lg, f) {
    const PS = FM.PINS;
    if (!lg) return [0, 0];
    if (lg.shape === "free") { const b = logoBox(lg.img, f); return [Math.max(0, (LOGO.stem + 10) * f + b[1] - (PS.h + PS.r) * f), Math.max(0, b[0] / 2 - PS.r * f)]; }
    return [(LOGO.h + LOGO.r - PS.h - PS.r) * f, (LOGO.r - PS.r) * f];
  }
  function pinBody(ctx, x, y, f, o) {
    const PS = FM.PINS, lg = o.logo && o.logo.img ? o.logo : null;
    if (lg && lg.shape === "free") {
      const b = logoBox(lg.img, f), top = y - LOGO.stem * f - b[1];
      ctx.save(); ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(x, y - 4 * f); ctx.lineTo(x, y - LOGO.stem * f + 2 * f); ctx.lineWidth = 4 * f; ctx.strokeStyle = o.pin; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 7.5 * f, 0, Math.PI * 2); ctx.fillStyle = o.bg; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 5 * f, 0, Math.PI * 2); ctx.fillStyle = o.pin; ctx.fill();
      ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 18 * f; ctx.shadowOffsetY = 6 * f;
      ctx.drawImage(lg.img, x - b[0] / 2, top, b[0], b[1]);
      ctx.restore();
      return;
    }
    if (lg) {
      const r = LOGO.r * f, h = LOGO.h * f, cy = y - h, R = LOGO.disc * f;
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,.3)"; ctx.shadowBlur = 14 * f; ctx.shadowOffsetY = 5 * f;
      pinPath(ctx, x, y, r, h); ctx.fillStyle = o.pin; ctx.fill(); ctx.restore();
      ctx.beginPath(); ctx.arc(x, cy, R, 0, Math.PI * 2); ctx.fillStyle = lg.bg === "dark" ? "#111312" : "#FFFFFF"; ctx.fill();
      const iw = lg.img.naturalWidth || lg.img.width || 1, ih = lg.img.naturalHeight || lg.img.height || 1, s = R * 1.62 / Math.max(iw, ih);
      ctx.save(); ctx.beginPath(); ctx.arc(x, cy, R - 1.5 * f, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(lg.img, x - iw * s / 2, cy - ih * s / 2, iw * s, ih * s); ctx.restore();
      return;
    }
    pinPath(ctx, x, y, PS.r * f, PS.h * f); ctx.fillStyle = o.pin; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - PS.h * f, PS.eye * f, 0, Math.PI * 2); ctx.fillStyle = o.bg; ctx.fill();
    glyph(ctx, o.kind || "gen", x, y - PS.h * f, PS.gs * f, o.ic || o.pin, o.bg);
  }

  // ---- logo deposu (localStorage; yalnız bu bilgisayarda) ----
  const LKEY = "flux.maps.logo";
  let logo = null; // { id, url, w, h, img (çözülmüş), ready: Promise }
  function hash(s) { let h = 2166136261 >>> 0, h2 = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h = Math.imul(h ^ c, 16777619) >>> 0; h2 = ((h2 << 5) + h2 + c) >>> 0; } return h.toString(36) + h2.toString(36); }
  function decode(url) {
    return new Promise((res) => {
      if (typeof Image === "undefined") return res(null);
      const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url;
    });
  }
  function adopt(o) {
    if (!o || !o.url) { logo = null; return null; }
    logo = { id: o.id || hash(o.url), url: o.url, w: o.w || 0, h: o.h || 0, img: null };
    const me = logo;
    me.ready = decode(o.url).then((im) => { if (logo === me && im) { me.img = im; me.w = im.naturalWidth; me.h = im.naturalHeight; if (root.FluxMaps && root.FluxMaps.logoLoaded) root.FluxMaps.logoLoaded(); } return im; });
    return logo;
  }
  try { adopt(JSON.parse((root.localStorage && root.localStorage.getItem(LKEY)) || "null")); } catch (e) { }
  const MAXPX = 640;
  // dosya / Blob -> PNG data URL (en çok 640 px; büyükse küçültülür). Yalnız PNG kabul edilir (saydamlık).
  async function setLogoFile(file) {
    if (!file) throw new Error("NOFILE");
    if (!/png$/i.test(file.type || "") && !/\.png$/i.test(file.name || "")) throw new Error("NOTPNG");
    const url = await new Promise((res, rej) => { const r = new root.FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("READ")); r.readAsDataURL(file); });
    return setLogoUrl(url);
  }
  async function setLogoUrl(url) {
    if (!/^data:image\/png;base64,/.test(url)) throw new Error("NOTPNG");
    const im = await decode(url); if (!im || !im.naturalWidth) throw new Error("BADPNG");
    let u = url, w = im.naturalWidth, h = im.naturalHeight;
    if (Math.max(w, h) > MAXPX) {
      const k = MAXPX / Math.max(w, h), c = root.document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
      const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, c.width, c.height); u = c.toDataURL("image/png"); w = c.width; h = c.height;
    }
    const o = { id: hash(u), url: u, w, h };
    try { root.localStorage.setItem(LKEY, JSON.stringify(o)); } catch (e) { }
    adopt(o); await logo.ready;
    return logo;
  }
  function clearLogo() { logo = null; try { root.localStorage.removeItem(LKEY); } catch (e) { } }
  // çizim için: id eşleşiyorsa çözülmüş görüntü
  const logoImg = (id) => (logo && logo.id === id && logo.img ? logo.img : null);
  const logoReady = () => (logo && logo.ready ? logo.ready : Promise.resolve(null));

  // ================= 3) Yakınlaşma hedef ölçeği =================
  // geocoder sonucu (maps-street fromPhoton / fromNominatim): { k: osm_key | class, v: osm_value | type, at: Photon type | Nominatim addresstype, rank }
  const RE_C = /^(state|province|region|state_district)$/, RE_CITY = /^(city|town|municipality|county|district|city_district|borough|island|archipelago)$/;
  function geoLevel(r) {
    r = r || {};
    const k = String(r.k || ""), v = String(r.v || ""), at = String(r.at || ""), rank = +r.rank || 0;
    if (at === "country" || (k === "place" && v === "country") || (k === "boundary" && rank > 0 && rank <= 4)) return "country";
    if (RE_C.test(at) || (k === "place" && RE_C.test(v)) || (k === "boundary" && rank >= 5 && rank <= 8)) return "region";
    if (RE_CITY.test(at) || (k === "place" && RE_CITY.test(v)) || (k === "boundary" && v === "administrative" && rank >= 9 && rank <= 14)) return "city";
    if (k === "boundary" && v === "administrative" && !at && !rank) return "city";
    return "street";
  }
  // bb [batı, güney, doğu, kuzey] -> kısa kenar km
  const bbKm = (bb) => (bb ? Math.min(FM.hav([bb[0], (bb[1] + bb[3]) / 2], [bb[2], (bb[1] + bb[3]) / 2]), FM.hav([bb[0], bb[1]], [bb[0], bb[3]])) : 0);
  // Dünya Yakınlaşma'nın bittiği ölçek: { lvl, km (kısa kenarda en az görünen km), bb (varsa sığdırılacak kutu) }
  // (sokak: OSM sokak altlığı yüklenince sokak ölçeği js/maps.js streetModel'de; veri yokken / çevrimdışıyken düz haritada en yakın anlamlı ölçek)
  const ZKM = { region: 220, city: 60, street: 25 };
  function zoomTarget(L) {
    const lvl = (L && L.lvl) || (L && L.k === "country" ? "country" : "city");
    if (lvl === "country") return { lvl, km: 0, bb: (L && L.bb) || null };
    const zb = L.zb && L.zb.length === 4 ? L.zb : null;
    if (lvl === "region") return { lvl, km: zb ? Math.max(80, Math.min(800, bbKm(zb))) : ZKM.region, bb: zb };
    if (lvl === "city") return { lvl, km: zb ? Math.max(25, Math.min(120, bbKm(zb) * 1.15)) : ZKM.city, bb: null };
    return { lvl: "street", km: ZKM.street, bb: null };
  }

  root.FluxMapsPlus = {
    MODES, SPD, DET, WAIT, ACC, defModes, modesOf, estimate, legTimes, fmtMin, fmtT, walkKey, owOf, walkRoute, osrmUrl, osrmState, _osrmUp: () => { down = 0; },
    MICON, micon, msvg, KINDS, glyph, pinBody, pinPath, LOGO, logoBox, logoExtra,
    setLogoFile, setLogoUrl, clearLogo, logo: () => logo, logoImg, logoReady,
    geoLevel, zoomTarget, bbKm, ZKM
  };
})(typeof window !== "undefined" ? window : this);
