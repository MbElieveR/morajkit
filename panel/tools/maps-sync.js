// FLUX — js/maps-lib.js'i jsx/maps.jsx içine (ExtendScript tarafı) aynen kopyalar: önizleme ve AE aynı kodu çalıştırır.
// Kullanım (depo kökünde): node tools/maps-sync.js        Denetim: node tools/maps-sync.js --check
// Blok yorumları atılır, satırlar girintilenir; kod birebir aynıdır.
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const lib = fs.readFileSync(path.join(root, "js/maps-lib.js"), "utf8").replace(/^\/\*[\s\S]*?\*\/\s*/, "");
const jsxPath = path.join(root, "jsx/maps.jsx");
const jsx = fs.readFileSync(jsxPath, "utf8");
const B = "    // @MAPLIB-BEGIN (tools/maps-sync.js üretir — elle değiştirmeyin; kaynak: js/maps-lib.js)\n";
const E = "    // @MAPLIB-END\n";
const block = B + lib.split(/\r?\n/).filter((l) => l.trim()).map((l) => "    " + l).join("\n") + "\n" + E;
const i = jsx.indexOf(B), j = jsx.indexOf(E);
if (i < 0 || j < 0) { console.error("işaretler bulunamadı: " + jsxPath); process.exit(2); }
const out = jsx.slice(0, i) + block + jsx.slice(j + E.length);
if (process.argv.includes("--check")) { if (out !== jsx) { console.error("jsx/maps.jsx MAPLIB güncel değil: node tools/maps-sync.js"); process.exit(1); } console.log("MAPLIB güncel"); }
else { fs.writeFileSync(jsxPath, out); console.log("MAPLIB yazıldı: " + lib.split(/\r?\n/).length + " satır"); }
