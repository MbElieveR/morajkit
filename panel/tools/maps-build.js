// FLUX Maps — Natural Earth verisinden panelin gömülü harita verisini üretir (js/maps-data/*.js).
// Kaynak: Natural Earth (public domain) — https://www.naturalearthdata.com  /  github.com/nvkelso/natural-earth-vector (geojson/)
// Gerekli dosyalar (bir klasörde): ne_50m_admin_0_countries.geojson, ne_110m_admin_0_countries.geojson,
//   ne_110m_land.geojson, ne_10m_populated_places.geojson
// Kullanım (depo kökünde): node tools/maps-build.js <geojson klasörü>
// Sadeleştirme: Douglas–Peucker (derece) + 0.01° nicemleme + polyline kodlama (js/maps-lib.js FMAP.enc).
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const FMAP = new Function(fs.readFileSync(path.join(root, "js/maps-lib.js"), "utf8") + "\nreturn FMAP;")();
const src = process.argv[2];
if (!src) { console.error("kullanım: node tools/maps-build.js <geojson klasörü>"); process.exit(2); }
const read = (f) => JSON.parse(fs.readFileSync(path.join(src, f), "utf8"));
const out = path.join(root, "js/maps-data");
fs.mkdirSync(out, { recursive: true });
const HEAD = "/* FLUX Maps verisi — Natural Earth (public domain, naturalearthdata.com; Tom Patterson, Nathaniel Vaughn Kelso ve katkıcılar).\n" +
  " * Sadeleştirilmiş ve nicemlenmiş (0.01°) — tools/maps-build.js üretir; elle değiştirmeyin. */\n";

// Dış halkalar (delikler atılır), [lon, lat]
function outer(geom) {
  if (!geom) return [];
  if (geom.type === "Polygon") return [geom.coordinates[0]];
  if (geom.type === "MultiPolygon") return geom.coordinates.map((p) => p[0]);
  return [];
}
// yaklaşık gerçek alan (derece² × cos enlem)
function tArea(r) { let lat = 0; r.forEach((p) => { lat += p[1]; }); lat /= r.length; return FMAP.area(r) * Math.cos(lat * Math.PI / 180); }
function simplify(rings, tol, minArea, keepBest) {
  let best = null, bestA = -1;
  const res = [];
  rings.forEach((r) => {
    let q = r.slice(0, -1).map((p) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]);
    const a = tArea(q);
    if (a > bestA) { bestA = a; best = q; }
    q = FMAP.dp(q, tol, true);
    if (q.length >= 3 && a >= minArea) res.push(q);
  });
  if (!res.length && keepBest && best) { let q = FMAP.dp(best, tol / 4, true); if (q.length < 3) q = best; if (q.length >= 3) res.push(q); }
  return res;
}
// Ülke çerçevesi: en büyük halkanın %30'undan büyük halkalar (Fransız Guyanası gibi uzak parçalar çerçeveyi bozmasın)
function bbox(rings) {
  const A = rings.map(tArea), mx = Math.max.apply(null, A), lons = [];
  let s = 90, n = -90;
  rings.forEach((r, i) => { if (A[i] < mx * 0.3) return; r.forEach((p) => { lons.push(p[0]); if (p[1] < s) s = p[1]; if (p[1] > n) n = p[1]; }); });
  const lr = FMAP.lonRange(lons);
  return [+lr[0].toFixed(2), +s.toFixed(2), +lr[1].toFixed(2), +n.toFixed(2)];
}
const r2 = (v) => Math.round(v * 100) / 100;

// ---- Ülkeler (50m + 110m) ----
const c50 = read("ne_50m_admin_0_countries.geojson").features;
const c110 = read("ne_110m_admin_0_countries.geojson").features;
const C = [], seen = {};
let pts50 = 0;
c50.forEach((f) => {
  const p = f.properties;
  let iso = p.ADM0_A3;
  if (seen[iso]) iso = iso + "_" + (seen[iso]++); else seen[iso] = 1;
  const raw = outer(f.geometry);
  const rings = simplify(raw, 0.014, 0.0004, true);
  if (!rings.length) return;
  pts50 += FMAP.count(rings);
  const en = p.NAME_EN || p.NAME, tr = p.NAME_TR || en;
  C.push({ i: iso, en, tr, nm: p.NAME !== en ? p.NAME : "", alt: [p.NAME_LONG, p.FORMAL_EN, p.ADMIN, p.SOVEREIGNT].filter((x, k, a) => x && x !== en && x !== tr && a.indexOf(x) === k).slice(0, 2).join("|"),
    lx: r2(p.LABEL_X), ly: r2(p.LABEL_Y), bb: bbox(raw.map((r) => r.slice(0, -1))), pop: p.POP_EST || 0, r: rings.map((q) => FMAP.enc(q, 100)) });
});
const small = {};
let pts110 = 0;
c110.forEach((f) => {
  const iso = f.properties.ADM0_A3;
  const rings = simplify(outer(f.geometry), 0.08, 0.01, true);
  if (!rings.length || small[iso]) return;
  pts110 += FMAP.count(rings);
  small[iso] = rings.map((q) => FMAP.enc(q, 100));
});
C.forEach((c) => { if (small[c.i]) c.s = small[c.i]; });
const cJS = HEAD + "var FLUX_MAP_C = " + JSON.stringify(C.map((c) => [c.i, c.en, c.tr, c.nm, c.alt, c.lx, c.ly, c.bb, c.pop, c.r, c.s || 0])) + ";\n" +
  "/* alanlar: [iso3, ad (en), ad (tr), kısa ad, diğer adlar (|), etiket boylam, etiket enlem, çerçeve [b,g,d,k], nüfus, halkalar 1:50m, halkalar 1:110m] */\n";
fs.writeFileSync(path.join(out, "countries.js"), cJS);

// ---- Kara (küre için, kaba) ----
const land = read("ne_110m_land.geojson").features;
let landR = [];
land.forEach((f) => { landR = landR.concat(simplify(outer(f.geometry), 0.25, 0.6, false)); });
// Küre ifadeleri için halkalar çok uzun olmasın: 160 noktadan uzunsa ek sadeleştirme
landR = landR.map((r) => { let q = r, t = 0.25; while (q.length > 220) { t *= 1.4; q = FMAP.dp(r, t, true); } return q; });
const lJS = HEAD + "var FLUX_MAP_LAND = " + JSON.stringify(landR.map((q) => FMAP.enc(q, 100))) + ";\n";
fs.writeFileSync(path.join(out, "land.js"), lJS);

// ---- Şehirler (10m populated places) ----
const P = read("ne_10m_populated_places.geojson").features;
const rows = [];
P.forEach((f) => {
  const p = f.properties, nm = p.NAME, tr = p.NAME_TR && p.NAME_TR !== nm ? p.NAME_TR : "", en = p.NAME_EN && p.NAME_EN !== nm ? p.NAME_EN : "";
  const clean = (s) => String(s || "").replace(/[|\n\r]/g, " ").trim();
  rows.push([clean(nm), clean(tr), clean(en), p.ADM0_A3 || "", clean(p.ADM1NAME), Math.max(0, p.POP_MAX || 0), (+p.LATITUDE).toFixed(3) * 1, (+p.LONGITUDE).toFixed(3) * 1, p.ADM0CAP ? 1 : 0]);
});
rows.sort((a, b) => b[5] - a[5]);
const pJS = HEAD + "/* satır: ad|ad (tr)|ad (en)|ülke iso3|bölge|nüfus|enlem|boylam|başkent */\nvar FLUX_MAP_P = " + JSON.stringify(rows.map((r) => r.join("|")).join("\n")) + ";\n";
fs.writeFileSync(path.join(out, "places.js"), pJS);

const sz = (f) => fs.statSync(path.join(out, f)).size;
console.log("ülkeler: " + C.length + " (" + pts50 + " nokta 1:50m, " + pts110 + " nokta 1:110m) " + sz("countries.js") + " B");
console.log("kara: " + landR.length + " halka, " + FMAP.count(landR) + " nokta " + sz("land.js") + " B");
console.log("şehirler: " + rows.length + " " + sz("places.js") + " B");
console.log("toplam: " + (sz("countries.js") + sz("land.js") + sz("places.js")) + " B");
