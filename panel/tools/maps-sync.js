// FLUX — js/maps-lib.js'i jsx/maps.jsx içine (ExtendScript tarafı) aynen kopyalar: önizleme ve AE aynı kodu çalıştırır.
// Kullanım (depo kökünde): node tools/maps-sync.js        Denetim: node tools/maps-sync.js --check
// Blok yorumları atılır, satırlar girintilenir; kod birebir aynıdır.
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const lib = fs.readFileSync(path.join(root, "js/maps-lib.js"), "utf8").replace(/^\/\*[\s\S]*?\*\/\s*/, "");
const jsxPath = path.join(root, "jsx/maps.jsx");
// jsx/maps.jsx UTF-8 BOM ile yazılır: ExtendScript BOM'suz dosyayı sistem kod sayfasıyla (Türkçe Windows: 1254) okur,
// Türkçe katman / efekt adları bozulur. Kod ayrıca ASCII-güvenli tutulur (BOM kaybolsa da dosya yüklenir).
const BOM = "\uFEFF";
const raw = fs.readFileSync(jsxPath, "utf8"), jsx = raw.replace(/^\uFEFF/, "");
const B = "    // MAPLIB-BEGIN (tools/maps-sync.js üretir — elle değiştirmeyin; kaynak: js/maps-lib.js)\n";
const E = "    // MAPLIB-END\n";
const block = B + lib.split(/\r?\n/).filter((l) => l.trim()).map((l) => "    " + l).join("\n") + "\n" + E;
// v5.2: işaretlerde "@" YOK — ExtendScript "// @..." yorumunu önişlemci direktifi sayar ve dosya $.evalFile ile yüklenmez.
// Eski işaretli (// @MAPLIB-...) dosya da bulunur ve yeni işaretle yazılır.
const findM = (m) => { const k = jsx.indexOf(m); return k >= 0 ? [k, m.length] : [jsx.indexOf(m.replace("// ", "// @")), m.length + 1]; };
const [i, bl] = findM(B), [j, el] = findM(E);
if (i < 0 || j < 0) { console.error("işaretler bulunamadı: " + jsxPath); process.exit(2); }
const out = BOM + jsx.slice(0, i) + block + jsx.slice(j + el);
if (process.argv.includes("--check")) { if (out !== raw) { console.error("jsx/maps.jsx MAPLIB güncel değil: node tools/maps-sync.js"); process.exit(1); } console.log("MAPLIB güncel"); }
else { fs.writeFileSync(jsxPath, out); console.log("MAPLIB yazıldı: " + lib.split(/\r?\n/).length + " satır"); }
