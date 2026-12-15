// FLUX — js/fx2d-lib.js'i jsx/fx.jsx içine (AE ifadelerinin kullandığı FZLIB parçaları) aynen kopyalar.
// Kullanım (depo kökünde): node tools/fx2d-sync.js        Denetim: node tools/fx2d-sync.js --check
// Kod üst düzey ifadelere bölünür; her parçanın anahtarı: yalnız tek bir öğenin kullandığı parça için o öğenin
// id'si (fx_fire ...), ortak parçalar için "". AE ifadesine yalnız ortak parçalar + o öğenin parçaları konur (kısa ifade).
// Yorum satırları ve girinti atılır; kod birebir aynıdır.
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const lib = fs.readFileSync(path.join(root, "js/fx2d-lib.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const jsxPath = path.join(root, "jsx/fx.jsx");
const raw = fs.readFileSync(jsxPath, "utf8"), jsx = raw.replace(/^\uFEFF/, ""); // jsx UTF-8 BOM ile yazılır (Türkçe Windows kod sayfası)
const parts = [];
for (const line of lib.split(/\r?\n/)) {
  const tl = line.trim();
  if (!tl || tl.startsWith("//")) continue;
  if (/^[^\s})\]]/.test(line) || !parts.length) parts.push({ key: "", fn: "", lines: [] });
  parts[parts.length - 1].lines.push(tl);
}
for (const p of parts) {
  const m = /^fzE\.(fx_\w+)\s*=/.exec(p.lines[0]); if (m) p.key = m[1];
  const f = /^function (\w+)/.exec(p.lines[0]); if (f) p.fn = f[1];
}
for (const p of parts) {
  if (!p.fn) continue;
  const users = parts.filter((q) => q !== p && q.lines.join("\n").indexOf(p.fn + "(") >= 0);
  if (users.length === 1 && users[0].key) p.key = users[0].key;
}
const B = "    // FZLIB-BEGIN (tools/fx2d-sync.js üretir — elle değiştirmeyin; kaynak: js/fx2d-lib.js)\n";
const E = "    // FZLIB-END\n";
const block = B + "    var FZPARTS = [\n" + parts.map((p) => "        [" + JSON.stringify(p.key) + ",\n" + p.lines.map((l) => "            " + JSON.stringify(l)).join(",\n") + "]").join(",\n") +
  "\n    ];\n" + E;
// v5.2: işaretlerde "@" YOK — ExtendScript "// @..." yorumunu önişlemci direktifi sayar ve dosya $.evalFile ile yüklenmez.
// Eski işaretli (// @FZLIB-...) dosya da bulunur ve yeni işaretle yazılır.
const findM = (m) => { const k = jsx.indexOf(m); return k >= 0 ? [k, m.length] : [jsx.indexOf(m.replace("// ", "// @")), m.length + 1]; };
const [i, bl] = findM(B), [j, el] = findM(E);
if (i < 0 || j < 0) { console.error("işaretler bulunamadı: " + jsxPath); process.exit(2); }
const out = "\uFEFF" + jsx.slice(0, i) + block + jsx.slice(j + el);
if (process.argv.includes("--check")) { if (out !== raw) { console.error("jsx/fx.jsx FZLIB güncel değil: node tools/fx2d-sync.js"); process.exit(1); } console.log("FZLIB güncel"); }
else { fs.writeFileSync(jsxPath, out); console.log("FZLIB yazıldı: " + parts.length + " parça, " + parts.filter((p) => p.key).map((p) => p.key + (p.fn ? "/" + p.fn : "")).join(" ")); }
