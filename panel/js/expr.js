/* FLUX — İfade Kütüphanesi (yalnız After Effects)
 * Katalog: her ifadenin kodu + ayarlanabilir değerleri. Değerler katmana Slider / Checkbox Expression Control olarak
 * eklenir, kod {{anahtar}} yerlerinde effect("Başlık · Değer")(1) ile bunlara bağlanır (host: jsx/expr.jsx).
 * Kodlar hem eski ExtendScript hem de JavaScript ifade motorunda çalışacak biçimde (var, function) yazıldı;
 * 1D / 2D / 3D özelliklerde boyut farkı F_* yardımcılarıyla karşılanır (value.length).
 * Çeviriler: js/i18n.js sonundaki "İfade Kütüphanesi" bloğu (I18N.<dil>.expr).
 */
(function (root) {
  "use strict";

  // ---------------- İfade yardımcıları (yalnız kullanılanlar koda eklenir) ----------------
  const HELP = {
    F_add: "function F_add(a, b) { if (a.length) { var r = []; for (var i = 0; i < a.length; i++) { r.push(a[i] + (b.length ? (i < b.length ? b[i] : 0) : b)); } return r; } return a + (b.length ? b[0] : b); }",
    F_sub: "function F_sub(a, b) { if (a.length) { var r = []; for (var i = 0; i < a.length; i++) { r.push(a[i] - (b.length ? (i < b.length ? b[i] : 0) : b)); } return r; } return a - (b.length ? b[0] : b); }",
    F_mul: "function F_mul(a, k) { if (a.length) { var r = []; for (var i = 0; i < a.length; i++) { r.push(a[i] * k); } return r; } return a * k; }",
    F_mix: "function F_mix(a, b, m) { if (a.length) { var r = []; for (var i = 0; i < a.length; i++) { r.push(a[i] + ((i < b.length ? b[i] : a[i]) - a[i]) * m); } return r; } return a + ((b.length ? b[0] : b) - a) * m; }",
    F_len: "function F_len(v) { if (v.length) { var s = 0; for (var i = 0; i < v.length; i++) { s += v[i] * v[i]; } return Math.sqrt(s); } return Math.abs(v); }",
    F_xy: "function F_xy(x, y, v) { if (v.length) { var r = [x, y]; while (r.length < v.length) { r.push(0); } return r.slice(0, v.length); } return x; }",
    F_tgt: "function F_tgt(i, me, n) { i = Math.round(i); if (i < 1 || i > n) { i = me > 1 ? me - 1 : Math.min(me + 1, n); } return i; }"
  };
  // Yardımcılar saf: yalnız argümanlarını ve Math'i kullanır (iki ifade motorunda da aynı davranır)
  const ORDER = ["F_tgt", "F_len", "F_add", "F_sub", "F_mul", "F_mix", "F_xy"];
  const KEYN = "var n = 0, r = value;\nif (numKeys > 0) { n = nearestKey(time).index; if (key(n).time > time) { n--; } }\n";

  // ctl: [anahtar, tür ("s" slider | "b" onay), varsayılan, adım]
  // to: özellik seçili değilse kullanılacak varsayılan (pos | scale | rot | op | text); dims: izinli boyutlar (boşsa hepsi)
  const CAT = ["move", "loop", "time", "link", "rand"];
  const LIB = [
    // ---- Hareket ----
    { id: "wiggle", cat: "move", to: "pos", ctl: [["freq", "s", 2, 0.1], ["amp", "s", 40, 1], ["seed", "s", 1, 1]],
      code: "seedRandom(Math.round({{seed}}), false);\nwiggle({{freq}}, {{amp}});" },
    { id: "float", cat: "move", to: "pos", ctl: [["speed", "s", 0.4, 0.05], ["amp", "s", 18, 1], ["side", "s", 40, 5]],
      code: "var s = {{speed}}, a = {{amp}}, ph = index * 1.7;\nvar y = Math.sin((time * s + ph) * Math.PI * 2) * a;\nvar x = Math.sin((time * s * 0.5 + ph) * Math.PI * 2) * a * {{side}} / 100;\nvar r = value.length ? F_add(value, F_xy(x, y, value)) : value + y;\nr;" },
    { id: "spin", cat: "move", to: "rot", ctl: [["speed", "s", 90, 5]],
      code: "F_add(value, time * {{speed}});" },
    { id: "pulse", cat: "move", to: "scale", ctl: [["freq", "s", 1.2, 0.1], ["amp", "s", 8, 1]],
      code: "var k = 1 + Math.sin(time * {{freq}} * Math.PI * 2) * {{amp}} / 100;\nF_mul(value, k);" },
    { id: "drift", cat: "move", to: "pos", ctl: [["vx", "s", 60, 5], ["vy", "s", 0, 5]],
      code: "var t = time - inPoint;\nF_add(value, F_xy({{vx}} * t, {{vy}} * t, value));" },
    { id: "orbit", cat: "move", to: "pos", ctl: [["radius", "s", 80, 5], ["speed", "s", 0.25, 0.05], ["phase", "s", 0, 15]],
      code: "var a = (time * {{speed}} + {{phase}} / 360) * Math.PI * 2, r = {{radius}};\nF_add(value, F_xy(Math.cos(a) * r, Math.sin(a) * r, value));" },
    { id: "overshoot", cat: "move", to: "scale", keys: true, ctl: [["amp", "s", 60, 5], ["freq", "s", 2.5, 0.1], ["decay", "s", 5, 0.5]],
      code: KEYN + "if (n > 0) {\n    var t = time - key(n).time;\n    var w = Math.max(0.1, {{freq}}) * Math.PI * 2;\n    var v = velocityAtTime(key(n).time - thisComp.frameDuration / 10);\n    if (t > 0) { r = F_add(value, F_mul(v, ({{amp}} / 100) * Math.sin(w * t) / Math.exp(Math.max(0, {{decay}}) * t) / w)); }\n}\nr;" },
    { id: "bounce", cat: "move", to: "pos", keys: true, ctl: [["elast", "s", 55, 5], ["grav", "s", 4000, 100], ["count", "s", 5, 1]],
      code: KEYN + "if (n > 0) {\n    var e = Math.min(Math.max({{elast}}, 0), 95) / 100, g = Math.max(1, {{grav}}), nMax = Math.min(50, Math.max(0, Math.round({{count}})));\n    var t = time - key(n).time;\n    var v = F_mul(velocityAtTime(key(n).time - thisComp.frameDuration / 10), -e);\n    var vl = F_len(v), u = vl > 0 ? F_mul(v, 1 / vl) : F_mul(v, 0);\n    var tc = 0, seg = 2 * vl / g, tn = seg, nb = 1;\n    while (tn < t && nb <= nMax) { vl *= e; seg *= e; tc = tn; tn += seg; nb++; }\n    if (t > 0 && nb <= nMax && vl > 0) { var d = t - tc; r = F_add(value, F_mul(u, d * (vl - g * d / 2))); }\n}\nr;" },
    { id: "spring", cat: "move", to: "pos", keys: true, ctl: [["stiff", "s", 150, 10], ["damp", "s", 12, 1]],
      code: "var k = Math.min(Math.max({{stiff}}, 1), 900), c = Math.max(0, {{damp}});\nvar t0 = Math.max(inPoint, time - 4), N = Math.min(480, Math.max(1, Math.ceil((time - t0) / (thisComp.frameDuration / 2))));\nvar h = (time - t0) / N, p = valueAtTime(t0), vel = F_mul(p, 0);\nfor (var i = 1; i <= N; i++) {\n    var acc = F_sub(F_mul(F_sub(valueAtTime(t0 + i * h), p), k), F_mul(vel, c));\n    vel = F_add(vel, F_mul(acc, h));\n    p = F_add(p, F_mul(vel, h));\n}\nvar r = time > t0 ? p : value;\nr;" },
    { id: "shake", cat: "move", to: "pos", ctl: [["freq", "s", 14, 1], ["amp", "s", 30, 1], ["decay", "s", 4, 0.5], ["delay", "s", 0, 0.1]],
      code: "var t = time - inPoint - {{delay}}, r = value;\nif (t >= 0) { r = wiggle({{freq}}, {{amp}} * Math.exp(-Math.max(0, {{decay}}) * t)); }\nr;" },
    // ---- Döngü ----
    { id: "loop_cycle", cat: "loop", to: "pos", keys: true, ctl: [["nkeys", "s", 0, 1]], code: "loopOut(\"cycle\", Math.max(0, Math.round({{nkeys}})));" },
    { id: "loop_pingpong", cat: "loop", to: "pos", keys: true, ctl: [["nkeys", "s", 0, 1]], code: "loopOut(\"pingpong\", Math.max(0, Math.round({{nkeys}})));" },
    { id: "loop_offset", cat: "loop", to: "pos", keys: true, ctl: [["nkeys", "s", 0, 1]], code: "loopOut(\"offset\", Math.max(0, Math.round({{nkeys}})));" },
    { id: "loop_in", cat: "loop", to: "pos", keys: true, ctl: [["nkeys", "s", 0, 1]], code: "loopIn(\"cycle\", Math.max(0, Math.round({{nkeys}})));" },
    { id: "loop_both", cat: "loop", to: "pos", keys: true, ctl: [], code: "var r = value;\nif (numKeys > 1) { r = time < key(1).time ? loopIn(\"cycle\") : loopOut(\"cycle\"); }\nr;" },
    // ---- Zaman ----
    { id: "clock", cat: "time", to: "text", text: true, ctl: [["start", "s", 0, 1], ["speed", "s", 1, 0.1], ["down", "b", 0], ["hours", "b", 0], ["cs", "b", 0]],
      code: "var e = Math.max(0, time - inPoint) * {{speed}};\nvar t = {{down}} ? Math.max(0, {{start}} - e) : Math.max(0, {{start}} + e);\nfunction p2(n) { return (n < 10 ? \"0\" : \"\") + n; }\nvar h = Math.floor(t / 3600), m = {{hours}} ? Math.floor(t / 60) % 60 : Math.floor(t / 60), s = Math.floor(t) % 60;\nvar out = ({{hours}} ? p2(h) + \":\" : \"\") + p2(m) + \":\" + p2(s);\nif ({{cs}}) { out += \"%DP%\" + p2(Math.floor((t * 100) % 100)); }\nout;" },
    { id: "count", cat: "time", to: "text", text: true, ctl: [["from", "s", 0, 1], ["to", "s", 1000, 1], ["dur", "s", 2, 0.1], ["delay", "s", 0, 0.1], ["dec", "s", 0, 1], ["sep", "b", 1]],
      code: "var a = {{from}}, b = {{to}}, d = Math.max(0.01, {{dur}});\nvar u = Math.min(Math.max((time - inPoint - {{delay}}) / d, 0), 1);\nu = 1 - Math.pow(1 - u, 3);\nvar s = (a + (b - a) * u).toFixed(Math.max(0, Math.min(6, Math.round({{dec}}))));\nvar pr = s.split(\".\");\nif ({{sep}}) { pr[0] = pr[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, \"%TS%\"); }\nvar out = pr.join(\"%DP%\");\nout;" },
    { id: "type", cat: "time", to: "text", text: true, ctl: [["cps", "s", 18, 1], ["delay", "s", 0, 0.1], ["cursor", "b", 1]],
      code: "var src = (value && value.text !== undefined) ? String(value.text) : String(value);\nvar n = Math.floor(Math.max(0, time - inPoint - {{delay}}) * Math.max(0.1, {{cps}}));\nvar out = src.substr(0, n);\nif ({{cursor}} && (n < src.length || Math.floor(time * 2) % 2 === 0)) { out += \"|\"; }\nout;" },
    { id: "words", cat: "time", to: "text", text: true, ctl: [["wps", "s", 3, 0.5], ["delay", "s", 0, 0.1]],
      code: "var src = (value && value.text !== undefined) ? String(value.text) : String(value);\nvar w = src.split(\" \"), n = Math.floor(Math.max(0, time - inPoint - {{delay}}) * Math.max(0.1, {{wps}}));\nvar out = w.slice(0, Math.min(n, w.length)).join(\" \");\nout;" },
    { id: "steps", cat: "time", to: "pos", ctl: [["fps", "s", 8, 1]], code: "posterizeTime(Math.max(1, {{fps}}));\nvalue;" },
    { id: "lag", cat: "time", to: "pos", ctl: [["frames", "s", 6, 1]], code: "valueAtTime(time - {{frames}} * thisComp.frameDuration);" },
    { id: "rate", cat: "time", to: "pos", keys: true, ctl: [["rate", "s", 50, 5]], code: "valueAtTime(inPoint + (time - inPoint) * Math.max(0, {{rate}}) / 100);" },
    // ---- Bağlantı ----
    { id: "follow", cat: "link", to: "pos", ctl: [["tgt", "s", "above", 1], ["mix", "s", 100, 5], ["keep", "b", 1]],
      code: "var i = F_tgt({{tgt}}, index, thisComp.numLayers), m = Math.min(Math.max({{mix}}, 0), 100) / 100, r = value;\nif (i != index) {\n    var P = thisComp.layer(i)$PATH;\n    var g = {{keep}} ? F_add(value, F_sub(P.value, P.valueAtTime(0))) : P.value;\n    r = F_mix(value, g, m);\n}\nr;" },
    { id: "chase", cat: "link", to: "pos", ctl: [["tgt", "s", "above", 1], ["frames", "s", 4, 1], ["keep", "b", 1]],
      code: "var i = F_tgt({{tgt}}, index, thisComp.numLayers), r = value;\nif (i != index) {\n    var P = thisComp.layer(i)$PATH, d = {{frames}} * thisComp.frameDuration;\n    r = {{keep}} ? F_add(value, F_sub(P.valueAtTime(time - d), P.valueAtTime(0))) : P.valueAtTime(time - d);\n}\nr;" },
    { id: "lookat", cat: "link", to: "rot", dims: [1], ctl: [["tgt", "s", "above", 1], ["offset", "s", 0, 15]],
      code: "var i = F_tgt({{tgt}}, index, thisComp.numLayers), r = value;\nif (i != index) {\n    var L = thisComp.layer(i), a = L.toComp(L.anchorPoint), b = toComp(anchorPoint);\n    r = Math.atan2(a[1] - b[1], a[0] - b[0]) * 180 / Math.PI + {{offset}};\n}\nr;" },
    { id: "near", cat: "link", to: "scale", ctl: [["tgt", "s", "above", 1], ["near", "s", 100, 10], ["far", "s", 500, 10], ["peak", "s", 140, 5]],
      code: "var i = F_tgt({{tgt}}, index, thisComp.numLayers), r = value;\nif (i != index) {\n    var L = thisComp.layer(i), dd = F_len(F_sub(L.toComp(L.anchorPoint), toComp(anchorPoint)));\n    var lo = Math.max(0, {{near}}), hi = Math.max(lo + 1, {{far}});\n    var k = dd <= lo ? {{peak}} : (dd >= hi ? 100 : {{peak}} + (100 - {{peak}}) * (dd - lo) / (hi - lo));\n    r = F_mul(value, k / 100);\n}\nr;" },
    // ---- Rastgele ----
    { id: "flicker", cat: "rand", to: "op", ctl: [["low", "s", 35, 5], ["rate", "s", 12, 1], ["seed", "s", 1, 1]],
      code: "seedRandom(Math.round({{seed}}) + index, false);\nposterizeTime(Math.max(1, {{rate}}));\nF_mul(value, random(Math.min(Math.max({{low}}, 0), 100), 100) / 100);" },
    { id: "jitter", cat: "rand", to: "pos", ctl: [["freq", "s", 6, 1], ["amp", "s", 12, 1], ["fps", "s", 6, 1]],
      code: "posterizeTime(Math.max(1, {{fps}}));\nwiggle({{freq}}, {{amp}});" },
    { id: "scatter", cat: "rand", to: "pos", ctl: [["amp", "s", 150, 10], ["seed", "s", 1, 1], ["uni", "b", 0]],
      code: "seedRandom(Math.round({{seed}}) + index, true);\nvar a = {{amp}}, r = value, one = random(-a, a);\nif (value.length) { r = []; for (var i = 0; i < value.length; i++) { r.push(value[i] + ({{uni}} ? one : (i < 2 ? random(-a, a) : 0))); } } else { r = value + one; }\nr;" },
    { id: "offset", cat: "rand", to: "pos", keys: true, ctl: [["max", "s", 1, 0.1], ["seed", "s", 1, 1]],
      code: "seedRandom(Math.round({{seed}}) + index, true);\nvalueAtTime(time + random(0, Math.max(0, {{max}})));" }
  ];

  // Koda yalnız kullanılan yardımcıları ekle (bağımlılıklarıyla)
  function withHelpers(code) {
    const need = {};
    const scan = (s) => { ORDER.forEach((h) => { if (!need[h] && s.indexOf(h + "(") >= 0) { need[h] = 1; scan(HELP[h]); } }); };
    scan(code);
    const hs = ORDER.filter((h) => need[h]).map((h) => HELP[h]);
    return (hs.length ? hs.join("\n") + "\n" : "") + code;
  }
  function itemCode(it, lang) {
    const en = lang === "en";
    return withHelpers(it.code.split("%TS%").join(en ? "," : ".").split("%DP%").join(en ? "." : ","));
  }
  // Host'a giden yük: L = I18N.<dil>.expr
  function payload(it, vals, L, lang) {
    const T = (L && L.items && L.items[it.id]) || [it.id];
    const ctl = it.ctl.map((c) => {
      const v = vals && vals[c[0]] !== undefined && vals[c[0]] !== "" ? vals[c[0]] : c[2];
      return { k: c[0], n: (L && L.params && L.params[c[0]]) || c[0], t: c[1], v: v === "above" ? "above" : c[1] === "b" ? (v ? 1 : 0) : Number(v) };
    });
    return { cat: "expr", id: "expr_" + it.id, op: "apply", key: it.id, title: T[0], code: itemCode(it, lang), ctl, to: it.to, dims: it.dims || [], text: !!it.text };
  }

  const api = { LIB, CAT, HELP, withHelpers, itemCode, payload };
  if (typeof window === "undefined" && typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  // ---------------- Panel arayüzü ----------------
  const doc = root.document;
  const $ = (s, r) => (r || doc).querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const lang = () => { try { return JSON.parse(localStorage.getItem("moraj.v3") || "{}").lang === "en" ? "en" : "tr"; } catch (e) { return "tr"; } };
  const L = () => ((root.I18N && root.I18N[lang()] && root.I18N[lang()].expr) || (root.I18N && root.I18N.tr && root.I18N.tr.expr) || { items: {}, params: {}, cats: {} });

  // Ortak çalıştırıcı (keys.js de kullanır): sonuç metni + tür
  async function run(P) {
    const Hh = root.FluxHost, t = (root.I18N && root.I18N[lang()]) || {};
    if (!Hh || !Hh.cep) return { ok: false, kind: "warn", msg: (L().noHost || t.noHost || "After Effects") };
    await Hh.ensureHost();
    const res = String(await Hh.evalScript(`Moraj.run(${JSON.stringify(P)})`) || ""), parts = res.split("|");
    if (parts[0] === "OK") {
      const w = (parts[2] || "").split(",").filter(Boolean).map((x) => (t.warns && t.warns[x]) || x);
      return { ok: true, kind: w.length ? "warn" : "ok", msg: [t.done ? t.done(+parts[1]) : "OK"].concat(w).join("  ·  ") };
    }
    let m = (t.errors && t.errors[parts[1]]) || parts[1] || res;
    if (typeof m === "function") m = m(parts[2]);
    return { ok: false, kind: "err", msg: m };
  }

  const ICON = {
    move: '<path d="M3 13c2.5-6 5-6 7 0s4.5 6 7 0"/>',
    loop: '<path d="M6 6h7a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h0"/><path d="m11 3 2.5 3L11 9"/>',
    time: '<circle cx="10" cy="10" r="6.5"/><path d="M10 6v4l2.6 1.8"/>',
    link: '<path d="M8.5 11.5 11.5 8.5M7 9.8 5.6 11.2a2.6 2.6 0 0 0 3.7 3.7l1.4-1.4M13 10.2l1.4-1.4a2.6 2.6 0 0 0-3.7-3.7L9.3 6.5"/>',
    rand: '<rect x="3.5" y="3.5" width="13" height="13" rx="3"/><circle cx="7.3" cy="7.3" r=".9"/><circle cx="12.7" cy="12.7" r=".9"/><circle cx="12.7" cy="7.3" r=".9"/><circle cx="7.3" cy="12.7" r=".9"/>'
  };
  let cat = "all", cur = "", vals = {}, showCode = false;

  function itemHTML(it, T) {
    const nm = (T.items[it.id] || [it.id, ""]), on = cur === it.id;
    let body = "";
    if (on) {
      const fields = it.ctl.map((c) => {
        const lab = esc(T.params[c[0]] || c[0]), v = vals[c[0]] !== undefined ? vals[c[0]] : c[2];
        if (c[1] === "b") return `<label class="xp-f xp-b"><input type="checkbox" data-xk="${c[0]}"${v ? " checked" : ""}><span>${lab}</span></label>`;
        if (v === "above") return `<label class="xp-f"><span>${lab}</span><input class="inp" type="number" step="1" min="1" data-xk="${c[0]}" placeholder="${esc(T.above || "↑")}" value=""></label>`;
        return `<label class="xp-f"><span>${lab}</span><input class="inp" type="number" step="${c[3] || "any"}" data-xk="${c[0]}" value="${v}"></label>`;
      }).join("");
      const tgt = it.text ? T.toText : (T.to && T.to[it.to]) || it.to;
      const code = showCode ? `<pre class="xp-code">${esc(itemCode(it, lang()).replace(/\{\{(\w+)\}\}/g, (m, k) => `effect("${nm[0]} · ${T.params[k] || k}")(1)`))}</pre>` : "";
      body = `<div class="xp-body">
        ${fields ? `<div class="xp-fields">${fields}</div>` : ""}
        <p class="xp-meta"><span>${esc(T.target || "")}: <b>${esc(tgt)}</b></span>${it.keys ? `<span class="xp-tag">${esc(T.needKeys || "")}</span>` : ""}</p>
        <div class="xp-act"><button class="btn ghost xp-code-t" type="button">${esc(showCode ? T.hideCode : T.showCode)}</button><button class="btn primary xp-go" type="button">${esc(T.apply)}</button></div>
        ${code}
      </div>`;
    }
    return `<div class="xp-it${on ? " on" : ""}" data-xid="${it.id}">
      <button class="xp-hd" type="button"><i class="xp-ic"><svg viewBox="0 0 20 20">${ICON[it.cat]}</svg></i><span><b>${esc(nm[0])}</b><small>${esc(nm[1] || "")}</small></span><svg class="chev" viewBox="0 0 20 20"><path d="m8 5 5 5-5 5"/></svg></button>${body}
    </div>`;
  }
  function render() {
    const M = $("#xpModal"); if (!M) return;
    const T = L();
    $("#xpTitle", M).textContent = T.title || "Expressions";
    $("#xpSub", M).textContent = T.sub || "";
    $("#xpRm", M).textContent = T.remove || "Remove";
    $("#xpHint", M).textContent = T.hint || "";
    $("#xpChips", M).innerHTML = ["all"].concat(CAT).map((c) => `<button class="chip${cat === c ? " on" : ""}" data-xc="${c}">${esc(c === "all" ? T.all || "All" : (T.cats && T.cats[c]) || c)}</button>`).join("");
    $("#xpList", M).innerHTML = LIB.filter((it) => cat === "all" || it.cat === cat).map((it) => itemHTML(it, T)).join("");
  }
  function status(r) { const s = $("#xpMsg"); if (!s) return; s.textContent = r ? r.msg : ""; s.className = "xp-msg" + (r ? " " + r.kind : ""); }
  function build() {
    if ($("#xpModal")) return;
    const M = doc.createElement("div");
    M.className = "modal xp"; M.id = "xpModal"; M.hidden = true;
    M.innerHTML = `<div class="sheet xp-sheet" role="dialog" aria-modal="true" aria-labelledby="xpTitle">
      <div class="xp-head"><h2 id="xpTitle"></h2><button class="xp-x" id="xpX" aria-label="close"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div>
      <p class="sub" id="xpSub"></p>
      <div class="xp-chips" id="xpChips"></div>
      <div class="xp-list" id="xpList"></div>
      <p class="xp-msg" id="xpMsg" aria-live="polite"></p>
      <div class="xp-foot"><small id="xpHint"></small><button class="btn ghost" id="xpRm" type="button"></button></div>
    </div>`;
    doc.body.appendChild(M);
    M.addEventListener("click", async (e) => {
      if (e.target === M || e.target.closest("#xpX")) { close(); return; }
      const c = e.target.closest("[data-xc]"); if (c) { cat = c.dataset.xc; render(); return; }
      const it = e.target.closest(".xp-it"); const id = it && it.dataset.xid;
      if (e.target.closest(".xp-hd")) { if (cur !== id) { cur = id; vals = {}; } else cur = ""; status(null); render(); const on = $(".xp-it.on", M); if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest" }); return; }
      if (e.target.closest(".xp-code-t")) { showCode = !showCode; render(); return; }
      const go = e.target.closest(".xp-go");
      if (go && id) {
        const item = LIB.find((x) => x.id === id); if (!item || go.disabled) return;
        go.disabled = true; status({ msg: (root.I18N[lang()] || {}).working || "…", kind: "busy" });
        status(await run(payload(item, vals, L(), lang())));
        go.disabled = false; return;
      }
      if (e.target.closest("#xpRm")) { status(await run({ cat: "expr", id: "expr_remove", op: "remove" })); }
    });
    M.addEventListener("input", (e) => {
      const k = e.target.dataset && e.target.dataset.xk; if (!k) return;
      if (e.target.type === "checkbox") vals[k] = e.target.checked ? 1 : 0;
      else vals[k] = e.target.value === "" ? undefined : parseFloat(e.target.value);
    });
  }
  function open() { build(); status(null); render(); $("#xpModal").hidden = false; }
  function close() { const M = $("#xpModal"); if (M) M.hidden = true; }
  doc.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

  root.FluxExpr = Object.assign(api, { open, close, render, run });
})(typeof window !== "undefined" ? window : this);
