// FLUX es3lint — ExtendScript (ES3 + Adobe tuhaflıkları) denetimi. Kullanım: node tools/es3lint.js jsx/*.jsx [js/fx2d-lib.js ...]
// Çıkış kodu 0 = temiz. Bir satırı bilerek muaf tutmak için satıra "es3lint-ok" yorumu yazılır.
// Kurallar (v5.2 fxdiag):
//  ayrıştırma   acorn ecmaVersion 3, allowReserved "never" (getter/setter, nesnede sondaki virgül, ES5 sözdizimi reddedilir)
//  rezerve      ES3 rezerve + gelecek-rezerve kelimeler anahtar / nokta özelliği / ad olamaz (ExtendScript dosyayı hiç yüklemez)
//  direktif     "// @..." ya da "/* @..." yorumu ve "#" ile başlayan satır ExtendScript ÖNİŞLEMCİ direktifidir
//               (// @include, #target ...). Bilinmeyen direktif ($.evalFile) dosyanın yüklenmemesine yol açar.
//  blokta-fn    if/for/try bloğu içinde function bildirimi (ES3'te tanımsız; motorlar farklı davranır)
//  regex        sınıf içinde kaçışsız "/", lookbehind, adlı grup, \u{..}, g/i/m dışı bayrak
//  dizi-virgül  dizi değişmezinde boş öğe / sondaki virgül ([1,2,] uzunluğu motorlara göre değişir)
//  kaçış        \v, satır devamı (\ + satır sonu), sekizli kaçış; ASCII dışı tanımlayıcı; sekizli sayı (012)
//  es5          ES5+ yerleşikleri: Object.keys/create/defineProperty..., Array.isArray, Date.now, JSON.*, Math.hypot/sign/trunc...,
//               .trim/.forEach/.map/.filter/.reduce/.some/.every/.find/.bind/.toISOString..., dizi olduğu görülen alıcıda .indexOf/.lastIndexOf
//  debugger     debugger deyimi
//  gömülü kod   var FZPARTS = [[anahtar, "kod satırı", ...], ...] dizgelerindeki kod da (new Function + AE ifadesi) aynı kurallarla denetlenir
"use strict";
const fs = require("fs");
function req(n) {
  const tries = [n, "/tmp/claude-0/s/367355993522/scratchpad/node_modules/" + n, "/opt/node-tools/node_modules/" + n, "/opt/node22/lib/node_modules/eslint/node_modules/" + n];
  for (const t of tries) { try { return require(t); } catch (e) { } }
  throw new Error(n + " bulunamadı (npm i " + n + ")");
}
const acorn = req("acorn");
const KW = "break case catch continue default delete do else finally for function if in instanceof new return switch this throw try typeof var void while with null true false";
const FUT = "abstract boolean byte char class const debugger double enum export extends final float goto implements import int interface long native package private protected public short static super synchronized throws transient volatile";
const R = new Set((KW + " " + FUT).split(" "));
const ES5_STATIC = {
  Object: /^(keys|create|defineProperty|defineProperties|getPrototypeOf|getOwnPropertyNames|getOwnPropertyDescriptor|freeze|seal|isFrozen|isSealed|preventExtensions|isExtensible|assign|entries|values|is|setPrototypeOf)$/,
  Array: /^(isArray|from|of)$/, Date: /^now$/, JSON: /./,
  Math: /^(hypot|sign|trunc|log2|log10|cbrt|sinh|cosh|tanh|asinh|acosh|atanh|fround|imul|clz32|expm1|log1p)$/,
  Number: /^(isNaN|isFinite|isInteger|isSafeInteger|parseFloat|parseInt|EPSILON|MAX_SAFE_INTEGER|MIN_SAFE_INTEGER)$/,
  String: /^(fromCodePoint|raw)$/
};
// Birlikte denetlenen dosyalarda tanımlanan yöntem adları (ör. host.jsx: AE.keys = function...) — CLI ön geçişte doldurur
const OWN = new Set();
function collectOwn(src) {
  try {
    const re = /\.\s*([A-Za-z_$][\w$]*)\s*=\s*function\b|([A-Za-z_$][\w$]*)\s*:\s*function\b/g; let m;
    while ((m = re.exec(src))) OWN.add(m[1] || m[2]);
  } catch (e) { }
}
const ES5_METHOD = /^(trim|trimLeft|trimRight|trimStart|trimEnd|startsWith|endsWith|includes|repeat|padStart|padEnd|codePointAt|normalize|forEach|map|filter|reduce|reduceRight|some|every|find|findIndex|fill|copyWithin|bind|toISOString|toJSON|flat|flatMap|entries|keys|values)$/;

function lintSrc(src, name, lineOff, out) {
  const lines = src.split(/\r?\n/);
  const okLine = (l) => /es3lint-ok/.test(lines[l - 1 - lineOff] || "");
  const rep = (line, rule, msg) => { if (!okLine(line)) out.push(name + ":" + line + "  [" + rule + "] " + msg); };
  // "#" ile başlayan satır (önişlemci) — acorn zaten reddeder ama açık mesaj ver
  lines.forEach((l, i) => { if (/^\s*#/.test(l)) rep(i + 1 + lineOff, "direktif", "'#' ile başlayan satır ExtendScript önişlemci direktifidir"); });
  const comments = [], tokens = [];
  let ast;
  try {
    ast = acorn.parse(src, { ecmaVersion: 3, allowReserved: "never", locations: true, onComment: comments, onToken: tokens, allowHashBang: false });
  } catch (e) {
    rep((e.loc ? e.loc.line : 0) + lineOff, "ayrıştırma", e.message);
    return;
  }
  for (const c of comments) {
    const t = c.value.replace(/^\*+/, "").trimStart(); // "/** @x" JSDoc biçimini de yakala
    if (/^@/.test(t) || (c.type === "Line" && /^\s*@/.test(c.value))) rep(c.loc.start.line + lineOff, "direktif", "yorum '@' ile başlıyor (" + JSON.stringify(c.value.slice(0, 40)) + "): ExtendScript bunu önişlemci direktifi sayar");
  }
  for (const tk of tokens) {
    const ln = tk.loc.start.line + lineOff;
    if (tk.type.label === "regexp") {
      const raw = src.slice(tk.start, tk.end), m = /^\/([\s\S]*)\/(\w*)$/.exec(raw), body = m[1], fl = m[2];
      if (/[^gim]/.test(fl)) rep(ln, "regex", "bayrak " + fl + " ES3'te yok");
      if (/\(\?<[=!]/.test(body)) rep(ln, "regex", "lookbehind (?<= / (?<! ExtendScript'te yok");
      if (/\(\?<[A-Za-z]/.test(body)) rep(ln, "regex", "adlı grup ExtendScript'te yok");
      if (/\\u\{/.test(body)) rep(ln, "regex", "\\u{..} ExtendScript'te yok");
      let cls = false;
      for (let i = 0; i < body.length; i++) {
        const ch = body[i];
        if (ch === "\\") { i++; continue; }
        if (ch === "[") cls = true; else if (ch === "]") cls = false;
        else if (ch === "/" && cls) { rep(ln, "regex", "karakter sınıfında kaçışsız '/' (ES3 sözcük çözümleyicisi regex'i orada bitirir): " + raw.slice(0, 50)); break; }
      }
    } else if (tk.type.label === "string") {
      const raw = src.slice(tk.start, tk.end);
      for (let i = 1; i < raw.length - 1; i++) {
        if (raw[i] !== "\\") continue;
        const n = raw[i + 1];
        if (n === "v") rep(ln, "kaçış", "\\v kaçışı (JScript/ExtendScript tutarsız) — \\x0B kullan");
        else if (n === "\n" || n === "\r") rep(ln, "kaçış", "dizgede satır devamı (\\ + satır sonu)");
        else if (/[1-7]/.test(n) || (n === "0" && /[0-9]/.test(raw[i + 2] || ""))) rep(ln, "kaçış", "sekizli kaçış \\" + n);
        i++;
      }
    } else if (tk.type.label === "num") {
      const raw = src.slice(tk.start, tk.end);
      if (/^0[0-9]/.test(raw)) rep(ln, "sayı", "sekizli sayı " + raw);
    } else if (tk.type.label === "name" && /[^\x00-\x7f]/.test(tk.value)) rep(ln, "ad", "ASCII dışı tanımlayıcı " + tk.value);
  }
  // Kapsam çözümü: her işlevin kendi var/parametreleri; atamalar bildiren kapsama yazılır.
  // Bir ad yalnız dizi değerleri alıyorsa (x = [..] / new Array / .split( / .concat( / .splice() "dizi" sayılır.
  const scopes = new Map();
  const kids = (n, f) => { for (const k in n) { if (k === "loc") continue; const v = n[k]; if (Array.isArray(v)) v.forEach((x) => x && typeof x.type === "string" && f(x)); else if (v && typeof v.type === "string") f(v); } };
  const isFn = (n) => /Function/.test(n.type);
  (function decl(n, sc) {
    if (isFn(n) || n.type === "Program") {
      const s = { decl: new Set(), kind: new Map(), up: sc };
      scopes.set(n, s);
      (n.params || []).forEach((p) => s.decl.add(p.name));
      if (n.type === "FunctionExpression" && n.id) s.decl.add(n.id.name);
      sc = s;
    }
    if (n.type === "VariableDeclarator") sc.decl.add(n.id.name);
    if (n.type === "FunctionDeclaration") { sc.up && sc.up.decl.add(n.id.name); }
    kids(n, (c) => decl(c, sc));
  })(ast, null);
  const kindOf = (e) => {
    if (!e) return "x";
    if (e.type === "ArrayExpression" || (e.type === "NewExpression" && e.callee.name === "Array") ||
      (e.type === "CallExpression" && e.callee.type === "MemberExpression" && !e.callee.computed && /^(split|concat|splice)$/.test(e.callee.property.name))) return "a";
    return "x";
  };
  const resolve = (sc, nm) => { while (sc) { if (sc.decl.has(nm)) return sc; sc = sc.up; } return null; };
  const note = (sc, nm, k) => { const d = resolve(sc, nm); if (!d) return; const o = d.kind.get(nm); d.kind.set(nm, o && o !== k ? "x" : k); };
  (function asg(n, sc) {
    if (scopes.has(n)) sc = scopes.get(n);
    if (n.type === "VariableDeclarator" && n.id.type === "Identifier") note(sc, n.id.name, n.init ? kindOf(n.init) : "u");
    if (n.type === "AssignmentExpression" && n.left.type === "Identifier") note(sc, n.left.name, n.operator === "=" ? kindOf(n.right) : "x");
    kids(n, (c) => asg(c, sc));
  })(ast, null);
  const isArrName = (sc, nm) => { const d = resolve(sc, nm); if (!d) return false; return d.kind.get(nm) === "a"; };
  let curScope = null;
  // Dosyada kendi tanımlanan yöntem adları (M.map = function ...) ES5 yerleşiği sayılmaz
  const own = new Set(OWN);
  (function ownM(n) {
    if (n.type === "AssignmentExpression" && n.left.type === "MemberExpression" && !n.left.computed && /Function/.test(n.right.type)) own.add(n.left.property.name);
    if (n.type === "Property" && n.key && /Function/.test(n.value.type)) own.add(n.key.name || n.key.value);
    kids(n, ownM);
  })(ast);
  const embedded = [];
  (function walk(n, parent, fnBody) {
    if (!n || typeof n.type !== "string") return;
    const ln = n.loc ? n.loc.start.line + lineOff : 0;
    const prevScope = curScope; if (scopes.has(n)) curScope = scopes.get(n);
    switch (n.type) {
      case "Property": if (n.key.type === "Identifier" && R.has(n.key.name)) rep(ln, "rezerve", "anahtar " + n.key.name); break;
      case "MemberExpression":
        if (!n.computed && R.has(n.property.name)) rep(ln, "rezerve", "özellik ." + n.property.name);
        if (!n.computed && n.object.type === "Identifier" && ES5_STATIC[n.object.name] && ES5_STATIC[n.object.name].test(n.property.name)) rep(ln, "es5", n.object.name + "." + n.property.name + " ES3'te yok");
        break;
      case "CallExpression": {
        const c = n.callee;
        if (c.type === "MemberExpression" && !c.computed) {
          const p = c.property.name, o = c.object;
          if (ES5_METHOD.test(p) && !own.has(p)) rep(ln, "es5", "." + p + "() ES3'te yok (alıcı: " + (o.type === "Identifier" ? o.name : o.type) + ")");
          if ((p === "indexOf" || p === "lastIndexOf") && (o.type === "ArrayExpression" || (o.type === "Identifier" && isArrName(curScope, o.name)))) rep(ln, "es5", "dizi ." + p + "() ES3'te yok (" + (o.name || "[...]") + ")");
        }
        break;
      }
      case "FunctionDeclaration":
        if (!fnBody) rep(ln, "blokta-fn", "blok içinde function " + n.id.name + " bildirimi");
        break;
      case "ArrayExpression":
        if (n.elements.some((e) => e === null)) rep(ln, "dizi-virgül", "dizi değişmezinde boş öğe / sondaki virgül");
        if (src.slice(n.start, n.end).replace(/\s+/g, "").slice(-2) === ",]") rep(ln, "dizi-virgül", "dizi değişmezinde sondaki virgül");
        break;
      case "DebuggerStatement": rep(ln, "debugger", "debugger deyimi"); break;
      case "VariableDeclarator":
        if (n.id.name === "FZPARTS" && n.init && n.init.type === "ArrayExpression") embedded.push(n.init);
        break;
    }
    for (const k in n) {
      if (k === "loc") continue;
      const v = n[k];
      const isBody = (k === "body" && (n.type === "Program" || n.type === "BlockStatement") && (n.type === "Program" || (parent && /Function/.test(parent.type))));
      if (Array.isArray(v)) v.forEach((x) => walk(x, n, isBody));
      else if (v && typeof v.type === "string") walk(v, n, n.type === "Program" && k === "body");
    }
    curScope = prevScope;
  })(ast, null, false);
  // gömülü kod (FZPARTS: AE ifadesine ve new Function'a giden kütüphane) — tümü bir arada ayrıştırılır
  for (const arr of embedded) {
    const code = [];
    for (const el of arr.elements) {
      if (!el || el.type !== "ArrayExpression") continue;
      for (const s of el.elements.slice(1)) if (s && s.type === "Literal" && typeof s.value === "string") code.push(s.value);
    }
    lintSrc(code.join("\n"), name + "#FZPARTS(gömülü satır)", 0, out);
  }
}

if (require.main === module) {
  const out = [];
  for (const f of process.argv.slice(2)) collectOwn(fs.readFileSync(f, "utf8"));
  for (const f of process.argv.slice(2)) {
    const buf = fs.readFileSync(f);
    const hasBom = buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF;
    const src = buf.toString("utf8").replace(/^﻿/, "");
    if (/\.jsx$/.test(f) && !hasBom && /[^\x00-\x7f]/.test(src)) out.push(f + ":1  [bom] ASCII dışı karakter var ama UTF-8 BOM yok (Windows kod sayfasıyla okunur)");
    lintSrc(src, f, 0, out);
  }
  out.forEach((l) => console.log(l));
  process.exit(out.length ? 1 : 0);
}
module.exports = { lintSrc, collectOwn, OWN };
