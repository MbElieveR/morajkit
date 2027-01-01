/* FLUX — İfade Kütüphanesi (yalnız After Effects) — v4.6: HEDEFE göre sınıflanmış, kendi kendine hareket eden ifadeler
 * Kullanıcı yalnız katmanı seçer, efekte tıklar, Uygula'ya basar: keyframe ya da özellik seçimi gerekmez.
 *   mode "text"  : yazı katmanının kendisine (Kaynak Metin ifadesi ya da Text Animator + Expression Selector)
 *   mode "obj"   : seçili katman önce ön-kompozisyona alınır (P.pre, varsayılan açık), ifadeler ön-kompozisyon katmanının
 *                  dönüşümüne uygulanır; böylece içerideki logo / yazının yeri sonradan özgürce değiştirilebilir
 *   mode "shape" : şekil katmanına Trim Paths (çizim) eklenir
 * Ayarlanabilir değerler katmana Slider / Checkbox Expression Control olarak eklenir, kod {{anahtar}} yerlerinde
 * effect("Başlık · Değer")(1) ile bunlara bağlanır (host: jsx/expr.jsx). Özelleştir paneli bu kontrolleri gösterir.
 * Kodlar hem eski ExtendScript hem de JavaScript ifade motorunda çalışır: dizi işlemleri operatörle DEĞİL, F_* / mul() ile.
 * Mesafeler 1080p'ye göre yazılır, ifadede thisComp.height / 1080 ile kompozisyon boyutuna ölçeklenir.
 * Çeviriler: js/i18n.js sonundaki "İfade Kütüphanesi v4.6" bloğu (I18N.<dil>.expr).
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
    F_tgt: "function F_tgt(i, me, n) { i = Math.round(i); if (i < 1 || i > n) { i = me > 1 ? me - 1 : Math.min(me + 1, n); } return i; }",
    F_c01: "function F_c01(u) { return Math.min(Math.max(u, 0), 1); }",
    F_eo: "function F_eo(u) { u = Math.min(Math.max(u, 0), 1); return 1 - Math.pow(1 - u, 3); }",
    F_eio: "function F_eio(u) { u = Math.min(Math.max(u, 0), 1); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(2 - 2 * u, 3) / 2; }",
    F_eob: "function F_eob(u, s) { u = Math.min(Math.max(u, 0), 1) - 1; return u * u * ((s + 1) * u + s) + 1; }",
    F_bnc: "function F_bnc(u) { u = Math.min(Math.max(u, 0), 1); var n = 7.5625, d = 2.75; if (u < 1 / d) { return n * u * u; } if (u < 2 / d) { u -= 1.5 / d; return n * u * u + 0.75; } if (u < 2.5 / d) { u -= 2.25 / d; return n * u * u + 0.9375; } u -= 2.625 / d; return n * u * u + 0.984375; }"
  };
  // Yardımcılar saf: yalnız argümanlarını ve Math'i kullanır (iki ifade motorunda da aynı davranır)
  const ORDER = ["F_tgt", "F_len", "F_add", "F_sub", "F_mul", "F_mix", "F_xy", "F_c01", "F_eo", "F_eio", "F_eob", "F_bnc"];
  const KEYN = "var n = 0, r = value;\nif (numKeys > 0) { n = nearestKey(time).index; if (key(n).time > time) { n--; } }\n";
  const S = "var S = thisComp.height / 1080;\n";              // 1080p'ye göre ölçek
  const T0 = "var t = time - inPoint - {{delay}};\n";            // giriş efektleri: katmanın başından (+ gecikme)
  const FADE = (k) => T0 + "value * F_c01(t / Math.max(0.05, {{dur}} * " + k + "));";
  // Yazı animatörü seçicisi: her kelime / harf sırayla, aşmalı (bounce) ya da yumuşak gelir
  const SEL_BACK = "var t = time - inPoint - {{delay}} - (textIndex - 1) * {{stag}};\nvar e = F_eob(t / Math.max(0.05, {{dur}}), {{bounce}} / 25);\nmul(selectorValue, 1 - e);";
  const SEL_SOFT = "var t = time - inPoint - {{delay}} - (textIndex - 1) * {{stag}};\nmul(selectorValue, 1 - F_eo(t / Math.max(0.05, {{dur}})));";

  // ctl: [anahtar, tür ("s" slider | "b" onay), varsayılan, adım]
  // fx: [{ to: pos | scale | rot | rotY | op | time | text | trim, code }]
  // anim: yazı animatörü { based: 1 harf | 2 harf (boşluksuz) | 3 kelime, props: [[matchName, değer, ifade?]], sel: seçici ifadesi }
  const CAT = ["text", "logo", "shape", "cam", "media"];
  const LIB = [
    // ================= Yazı =================
    { id: "count", cat: "text", mode: "text", ctl: [["from", "s", 0, 1], ["to", "s", 1000, 1], ["dur", "s", 2, 0.1], ["delay", "s", 0, 0.1], ["dec", "s", 0, 1], ["sep", "b", 1]],
      fx: [{ to: "text", code: "var a = {{from}}, b = {{to}}, d = Math.max(0.01, {{dur}});\nvar u = Math.min(Math.max((time - inPoint - {{delay}}) / d, 0), 1);\nu = 1 - Math.pow(1 - u, 3);\nvar s = (a + (b - a) * u).toFixed(Math.max(0, Math.min(6, Math.round({{dec}}))));\nvar pr = s.split(\".\");\nif ({{sep}}) { pr[0] = pr[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, \"%TS%\"); }\nvar out = pr.join(\"%DP%\");\nout;" }] },
    { id: "clock", cat: "text", mode: "text", ctl: [["start", "s", 0, 1], ["speed", "s", 1, 0.1], ["down", "b", 0], ["hours", "b", 0], ["cs", "b", 1]],
      fx: [{ to: "text", code: "var e = Math.max(0, time - inPoint) * {{speed}};\nvar t = {{down}} ? Math.max(0, {{start}} - e) : Math.max(0, {{start}} + e);\nfunction p2(n) { return (n < 10 ? \"0\" : \"\") + n; }\nvar h = Math.floor(t / 3600), m = {{hours}} ? Math.floor(t / 60) % 60 : Math.floor(t / 60), s = Math.floor(t) % 60;\nvar out = ({{hours}} ? p2(h) + \":\" : \"\") + p2(m) + \":\" + p2(s);\nif ({{cs}}) { out += \"%DP%\" + p2(Math.floor((t * 100) % 100)); }\nout;" }] },
    { id: "type", cat: "text", mode: "text", ctl: [["cps", "s", 18, 1], ["delay", "s", 0, 0.1], ["cursor", "b", 1]],
      fx: [{ to: "text", code: "var src = (value && value.text !== undefined) ? String(value.text) : String(value);\nvar n = Math.floor(Math.max(0, time - inPoint - {{delay}}) * Math.max(0.1, {{cps}}));\nvar out = src.substr(0, n);\nif ({{cursor}} && (n < src.length || Math.floor(time * 2) % 2 === 0)) { out += \"|\"; }\nout;" }] },
    { id: "words", cat: "text", mode: "text", ctl: [["dur", "s", 0.6, 0.05], ["stag", "s", 0.12, 0.01], ["delay", "s", 0, 0.1], ["rise", "s", 60, 5], ["scale", "s", 70, 5], ["bounce", "s", 50, 5]],
      anim: { based: 3, sel: SEL_BACK, props: [["ADBE Text Opacity", 0], ["ADBE Text Position 3D", [0, 60, 0], "[0, {{rise}} * thisComp.height / 1080, 0];"], ["ADBE Text Scale 3D", [70, 70, 100], "[{{scale}}, {{scale}}, 100];"]] } },
    { id: "chars_pop", cat: "text", mode: "text", ctl: [["dur", "s", 0.5, 0.05], ["stag", "s", 0.04, 0.01], ["delay", "s", 0, 0.1], ["rise", "s", 30, 5], ["bounce", "s", 70, 5]],
      anim: { based: 2, sel: SEL_BACK, props: [["ADBE Text Opacity", 0], ["ADBE Text Scale 3D", [0, 0, 100]], ["ADBE Text Position 3D", [0, 30, 0], "[0, {{rise}} * thisComp.height / 1080, 0];"]] } },
    { id: "blur_in", cat: "text", mode: "text", ctl: [["dur", "s", 0.8, 0.05], ["stag", "s", 0.05, 0.01], ["delay", "s", 0, 0.1], ["blur", "s", 30, 5]],
      anim: { based: 2, sel: SEL_SOFT, props: [["ADBE Text Opacity", 0], ["ADBE Text Blur", [30, 30], "[{{blur}}, {{blur}}];"]] } },
    { id: "tracking", cat: "text", mode: "text", ctl: [["dur", "s", 1.2, 0.1], ["delay", "s", 0, 0.1], ["track", "s", 40, 5]],
      anim: { based: 1, sel: "mul(selectorValue, 1 - F_eo((time - inPoint - {{delay}}) / Math.max(0.05, {{dur}})));", props: [["ADBE Text Opacity", 0], ["ADBE Text Tracking Amount", 40, "{{track}};"]] } },
    { id: "chars_wave", cat: "text", mode: "text", ctl: [["amp", "s", 20, 2], ["freq", "s", 1, 0.1], ["phase", "s", 30, 5]],
      anim: { based: 2, sel: "mul(selectorValue, Math.sin((time * {{freq}} - textIndex * {{phase}} / 360) * Math.PI * 2));", props: [["ADBE Text Position 3D", [0, -20, 0], "[0, -{{amp}} * thisComp.height / 1080, 0];"]] } },
    { id: "scramble", cat: "text", mode: "text", ctl: [["dur", "s", 1.5, 0.1], ["delay", "s", 0, 0.1], ["fps", "s", 20, 1]],
      fx: [{ to: "text", code: "var src = (value && value.text !== undefined) ? String(value.text) : String(value);\nvar n = src.length, k = Math.floor(Math.min(Math.max((time - inPoint - {{delay}}) / Math.max(0.1, {{dur}}), 0), 1) * n);\nvar G = \"ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*@\";\nseedRandom(Math.floor(time * Math.max(1, {{fps}})), true);\nvar out = src.substr(0, k);\nfor (var i = k; i < n; i++) { var ch = src.charAt(i); out += (ch === \" \" || ch === \"\\r\" || ch === \"\\n\") ? ch : G.charAt(Math.floor(random(0, G.length - 0.001))); }\nout;" }] },

    // ================= Logo ve Obje (ön-kompozisyon katmanına) =================
    { id: "pop_in", cat: "logo", mode: "obj", ctl: [["dur", "s", 0.7, 0.05], ["delay", "s", 0, 0.1], ["bounce", "s", 60, 5]],
      fx: [{ to: "scale", code: T0 + "F_mul(value, Math.max(0, F_eob(t / Math.max(0.05, {{dur}}), {{bounce}} / 25)));" }, { to: "op", code: FADE(0.35) }] },
    { id: "float", cat: "logo", mode: "obj", ctl: [["speed", "s", 0.5, 0.05], ["amp", "s", 24, 2], ["tilt", "s", 3, 0.5]],
      fx: [{ to: "pos", code: S + "var t = time - inPoint, ph = index * 0.37;\nvar y = Math.sin((t * {{speed}} + ph) * Math.PI * 2) * {{amp}} * S;\nvar x = Math.sin((t * {{speed}} * 0.5 + ph) * Math.PI * 2) * {{amp}} * S * 0.35;\nF_add(value, F_xy(x, y, value));" },
        { to: "rot", code: "value + Math.sin(((time - inPoint) * {{speed}} + index * 0.37) * Math.PI * 2 + 1) * {{tilt}};" }] },
    { id: "pulse", cat: "logo", mode: "obj", ctl: [["freq", "s", 1.2, 0.1], ["amp", "s", 8, 1]],
      fx: [{ to: "scale", code: "var w = Math.sin((time - inPoint) * {{freq}} * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5;\nF_mul(value, 1 + w * {{amp}} / 100);" }] },
    { id: "wiggle", cat: "logo", mode: "obj", ctl: [["freq", "s", 2, 0.1], ["amp", "s", 25, 1], ["rot", "s", 4, 0.5], ["seed", "s", 1, 1]],
      fx: [{ to: "pos", code: "seedRandom(Math.round({{seed}}), false);\nwiggle({{freq}}, {{amp}} * thisComp.height / 1080);" },
        { to: "rot", code: "seedRandom(Math.round({{seed}}) + 7, false);\nwiggle({{freq}}, {{rot}});" }] },
    { id: "spin", cat: "logo", mode: "obj", ctl: [["speed", "s", 90, 5]],
      fx: [{ to: "rot", code: "value + (time - inPoint) * {{speed}};" }] },
    { id: "swing", cat: "logo", mode: "obj", ctl: [["freq", "s", 0.8, 0.1], ["angle", "s", 10, 1]],
      fx: [{ to: "rot", code: "value + Math.sin((time - inPoint) * {{freq}} * Math.PI * 2) * {{angle}};" }] },
    { id: "flip3d", cat: "logo", mode: "obj", ctl: [["every", "s", 2.5, 0.1], ["dur", "s", 0.9, 0.05], ["delay", "s", 0, 0.1]],
      fx: [{ to: "rotY", code: "var P = Math.max(0.2, {{every}}), d = Math.min(Math.max(0.1, {{dur}}), P), t = Math.max(0, time - inPoint - {{delay}});\nvar c = Math.floor(t / P);\nvalue + (c + F_eio((t - c * P) / d)) * 360;" }] },
    { id: "drop", cat: "logo", mode: "obj", ctl: [["height", "s", 500, 20], ["dur", "s", 1.1, 0.05], ["delay", "s", 0, 0.1]],
      fx: [{ to: "pos", code: S + T0 + "F_add(value, F_xy(0, -{{height}} * S * (1 - F_bnc(t / Math.max(0.05, {{dur}}))), value));" }, { to: "op", code: FADE(0.12) }] },
    { id: "slide_in", cat: "logo", mode: "obj", ctl: [["angle", "s", 0, 15], ["dist", "s", 400, 20], ["dur", "s", 0.8, 0.05], ["delay", "s", 0, 0.1], ["bounce", "s", 40, 5]],
      fx: [{ to: "pos", code: S + T0 + "var u = F_eob(t / Math.max(0.05, {{dur}}), {{bounce}} / 25), a = {{angle}} * Math.PI / 180, r = {{dist}} * S * (1 - u);\nF_add(value, F_xy(-Math.cos(a) * r, -Math.sin(a) * r, value));" }, { to: "op", code: FADE(0.4) }] },
    { id: "orbit", cat: "logo", mode: "obj", ctl: [["radius", "s", 60, 5], ["speed", "s", 0.4, 0.05]],
      fx: [{ to: "pos", code: S + "var a = (time - inPoint) * {{speed}} * Math.PI * 2, r = {{radius}} * S;\nF_add(value, F_xy(Math.cos(a) * r - r, Math.sin(a) * r, value));" }] },
    { id: "shake", cat: "logo", mode: "obj", ctl: [["amp", "s", 30, 2], ["rot", "s", 4, 0.5], ["freq", "s", 18, 1], ["decay", "s", 5, 0.5], ["every", "s", 2, 0.1], ["delay", "s", 0, 0.1]],
      fx: [{ to: "pos", code: "var t = time - inPoint - {{delay}}, r = value;\nif ({{every}} > 0.1 && t > 0) { t = t % {{every}}; }\nif (t >= 0) { r = wiggle({{freq}}, {{amp}} * thisComp.height / 1080 * Math.exp(-Math.max(0, {{decay}}) * t)); }\nr;" },
        { to: "rot", code: "var t = time - inPoint - {{delay}}, r = value;\nif ({{every}} > 0.1 && t > 0) { t = t % {{every}}; }\nif (t >= 0) { r = wiggle({{freq}}, {{rot}} * Math.exp(-Math.max(0, {{decay}}) * t)); }\nr;" }] },
    // Takip zinciri: seçili 2+ katman; ilk seçilen lider (kendi gezinme hareketi), her biri bir öncekini gecikmeli izler
    { id: "chain", cat: "logo", mode: "obj", multi: "chain", ctl: [["lag", "s", 5, 1]],
      fx: [{ to: "pos", code: "var L = thisComp.layer($LEAD), d = {{lag}} * thisComp.frameDuration, P = L(\"ADBE Transform Group\")(\"ADBE Position\");\nF_add(value, F_sub(P.valueAtTime(time - d), P.valueAtTime(L.inPoint)));" }],
      lead: { ctl: [["speed", "s", 0.6, 0.05], ["amp", "s", 160, 10]],
        fx: [{ to: "pos", code: S + "var t = time - inPoint, a = {{amp}} * S, w = {{speed}} * Math.PI * 2;\nF_add(value, F_xy(Math.sin(t * w) * a, Math.sin(t * w * 1.6) * a * 0.45, value));" }] } },

    // ================= Şekil ve Elementler =================
    { id: "draw", cat: "shape", mode: "shape", ctl: [["dur", "s", 1.5, 0.1], ["delay", "s", 0, 0.1]],
      fx: [{ to: "trim", code: "100 * F_eio((time - inPoint - {{delay}}) / Math.max(0.05, {{dur}}));" }] },
    { id: "scatter_in", cat: "shape", mode: "obj", ctl: [["dist", "s", 500, 20], ["spin", "s", 90, 5], ["dur", "s", 1, 0.05], ["delay", "s", 0, 0.1], ["seed", "s", 1, 1]],
      fx: [{ to: "pos", code: S + "seedRandom(Math.round({{seed}}) + index, true);\nvar ang = random(0, Math.PI * 2), rr = random(0.5, 1) * {{dist}} * S;\n" + T0 + "var k = 1 - F_eo(t / Math.max(0.05, {{dur}}));\nF_add(value, F_xy(Math.cos(ang) * rr * k, Math.sin(ang) * rr * k, value));" },
        { to: "rot", code: "seedRandom(Math.round({{seed}}) + index, true);\nvar sp = random(-1, 1) * {{spin}};\n" + T0 + "value + sp * (1 - F_eo(t / Math.max(0.05, {{dur}})));" },
        { to: "op", code: FADE(0.4) }] },
    { id: "wave", cat: "shape", mode: "obj", ctl: [["amp", "s", 30, 2], ["freq", "s", 0.8, 0.1], ["phase", "s", 40, 5]],
      fx: [{ to: "pos", code: S + "var y = Math.sin(((time - inPoint) * {{freq}} - index * {{phase}} / 360) * Math.PI * 2) * {{amp}} * S;\nF_add(value, F_xy(0, y, value));" }] },
    { id: "jitter", cat: "shape", mode: "obj", ctl: [["fps", "s", 8, 1], ["amp", "s", 8, 1], ["rot", "s", 3, 0.5]],
      fx: [{ to: "pos", code: "posterizeTime(Math.max(1, {{fps}}));\nseedRandom(index, false);\nwiggle(Math.max(1, {{fps}}), {{amp}} * thisComp.height / 1080);" },
        { to: "rot", code: "posterizeTime(Math.max(1, {{fps}}));\nseedRandom(index + 3, false);\nwiggle(Math.max(1, {{fps}}), {{rot}});" }] },
    { id: "flicker", cat: "shape", mode: "obj", ctl: [["low", "s", 20, 5], ["rate", "s", 12, 1], ["seed", "s", 1, 1]],
      fx: [{ to: "op", code: "seedRandom(Math.round({{seed}}) + index, false);\nposterizeTime(Math.max(1, {{rate}}));\nvalue * random(Math.min(Math.max({{low}}, 0), 100), 100) / 100;" }] },

    // ================= Kamera / Sahne =================
    { id: "handheld", cat: "cam", mode: "obj", ctl: [["amp", "s", 18, 1], ["rot", "s", 1, 0.1], ["freq", "s", 1, 0.1], ["zoom", "s", 4, 1]],
      fx: [{ to: "pos", code: "wiggle({{freq}}, {{amp}} * thisComp.height / 1080);" }, { to: "rot", code: "wiggle({{freq}} * 0.8, {{rot}});" },
        { to: "scale", code: "F_mul(value, 1 + {{zoom}} / 100);" }] },
    { id: "dolly", cat: "cam", mode: "obj", ctl: [["zoom", "s", 20, 1], ["dur", "s", 4, 0.5], ["delay", "s", 0, 0.1]],
      fx: [{ to: "scale", code: T0 + "F_mul(value, 1 + {{zoom}} / 100 * F_eio(t / Math.max(0.1, {{dur}})));" }] },
    { id: "beat", cat: "cam", mode: "obj", ctl: [["bpm", "s", 100, 1], ["amp", "s", 6, 1], ["decay", "s", 8, 0.5]],
      fx: [{ to: "scale", code: "var P = 60 / Math.max(1, {{bpm}}), u = (Math.max(0, time - inPoint) % P) / P;\nF_mul(value, 1 + {{amp}} / 100 * Math.exp(-u * Math.max(0, {{decay}})));" }] },
    { id: "impact", cat: "cam", mode: "obj", ctl: [["amp", "s", 60, 5], ["rot", "s", 5, 0.5], ["punch", "s", 10, 1], ["decay", "s", 6, 0.5], ["delay", "s", 0.5, 0.1]],
      fx: [{ to: "pos", code: T0 + "var r = value;\nif (t >= 0) { r = wiggle(20, {{amp}} * thisComp.height / 1080 * Math.exp(-Math.max(0, {{decay}}) * t)); }\nr;" },
        { to: "rot", code: T0 + "var r = value;\nif (t >= 0) { r = wiggle(16, {{rot}} * Math.exp(-Math.max(0, {{decay}}) * t)); }\nr;" },
        { to: "scale", code: T0 + "F_mul(value, 1 + (t >= 0 ? {{punch}} / 100 * Math.exp(-Math.max(0, {{decay}}) * t) : 0));" }] },

    // ================= Görüntü / Video =================
    { id: "ken_burns", cat: "media", mode: "obj", ctl: [["zoom", "s", 15, 1], ["panx", "s", 60, 5], ["pany", "s", 0, 5], ["dur", "s", 6, 0.5]],
      fx: [{ to: "scale", code: "F_mul(value, 1 + {{zoom}} / 100 * F_eio((time - inPoint) / Math.max(0.1, {{dur}})));" },
        { to: "pos", code: S + "var u = F_eio((time - inPoint) / Math.max(0.1, {{dur}}));\nF_add(value, F_xy({{panx}} * S * u, {{pany}} * S * u, value));" }] },
    { id: "stop_motion", cat: "media", mode: "obj", ctl: [["fps", "s", 8, 1]],
      fx: [{ to: "time", code: "posterizeTime(Math.max(1, {{fps}}));\nvalue;" }] },
    { id: "film", cat: "media", mode: "obj", ctl: [["flick", "s", 25, 5], ["jit", "s", 4, 1], ["fps", "s", 12, 1]],
      fx: [{ to: "op", code: "posterizeTime(Math.max(1, {{fps}}));\nseedRandom(index, false);\nvalue * (1 - random(0, Math.min(Math.max({{flick}}, 0), 100) / 100));" },
        { to: "pos", code: "posterizeTime(Math.max(1, {{fps}}));\nseedRandom(index + 5, false);\nwiggle(Math.max(1, {{fps}}), {{jit}} * thisComp.height / 1080);" }] },

    // ---- Gizli: Akıllı Keyframe "hareket karakteri" (ifade yöntemi) için keyframe tabanlı ifadeler (listede görünmez) ----
    { id: "overshoot", cat: "key", hide: true, keys: true, to: "scale", ctl: [["amp", "s", 60, 5], ["freq", "s", 2.5, 0.1], ["decay", "s", 5, 0.5]],
      code: KEYN + "if (n > 0) {\n    var t = time - key(n).time;\n    var w = Math.max(0.1, {{freq}}) * Math.PI * 2;\n    var v = velocityAtTime(key(n).time - thisComp.frameDuration / 10);\n    if (t > 0) { r = F_add(value, F_mul(v, ({{amp}} / 100) * Math.sin(w * t) / Math.exp(Math.max(0, {{decay}}) * t) / w)); }\n}\nr;" },
    { id: "bounce", cat: "key", hide: true, keys: true, to: "pos", ctl: [["elast", "s", 55, 5], ["grav", "s", 4000, 100], ["count", "s", 5, 1]],
      code: KEYN + "if (n > 0) {\n    var e = Math.min(Math.max({{elast}}, 0), 95) / 100, g = Math.max(1, {{grav}}), nMax = Math.min(50, Math.max(0, Math.round({{count}})));\n    var t = time - key(n).time;\n    var v = F_mul(velocityAtTime(key(n).time - thisComp.frameDuration / 10), -e);\n    var vl = F_len(v), u = vl > 0 ? F_mul(v, 1 / vl) : F_mul(v, 0);\n    var tc = 0, seg = 2 * vl / g, tn = seg, nb = 1;\n    while (tn < t && nb <= nMax) { vl *= e; seg *= e; tc = tn; tn += seg; nb++; }\n    if (t > 0 && nb <= nMax && vl > 0) { var d = t - tc; r = F_add(value, F_mul(u, d * (vl - g * d / 2))); }\n}\nr;" }
  ];
  const SHOWN = LIB.filter((it) => !it.hide);

  // Koda yalnız kullanılan yardımcıları ekle (bağımlılıklarıyla)
  function withHelpers(code) {
    const need = {};
    const scan = (s) => { ORDER.forEach((h) => { if (!need[h] && s.indexOf(h + "(") >= 0) { need[h] = 1; scan(HELP[h]); } }); };
    scan(code);
    const hs = ORDER.filter((h) => need[h]).map((h) => HELP[h]);
    return (hs.length ? hs.join("\n") + "\n" : "") + code;
  }
  function loc(code, lang) {
    const en = lang === "en";
    return code.split("%TS%").join(en ? "," : ".").split("%DP%").join(en ? "." : ",");
  }
  const fin = (code, lang) => withHelpers(loc(code, lang));
  // Kod görünümü için: tüm parçalar tek metin
  function itemCode(it, lang) {
    if (it.code) return fin(it.code, lang);
    const parts = [];
    const add = (lab, c) => parts.push("// " + lab + "\n" + fin(c, lang));
    (it.lead ? it.lead.fx : []).forEach((f) => add("lead · " + f.to, f.code));
    (it.fx || []).forEach((f) => add(f.to, f.code));
    if (it.anim) { it.anim.props.forEach((p) => { if (p[2]) add(p[0], p[2]); }); add("Expression Selector · Amount", it.anim.sel); }
    return parts.join("\n\n");
  }
  function ctlOut(list, vals, L) {
    return list.map((c) => {
      const v = vals && vals[c[0]] !== undefined && vals[c[0]] !== "" && !Number.isNaN(vals[c[0]]) ? vals[c[0]] : c[2];
      return { k: c[0], n: (L && L.params && L.params[c[0]]) || c[0], t: c[1], v: v === "above" ? "above" : c[1] === "b" ? (v ? 1 : 0) : Number(v) };
    });
  }
  // Host'a giden yük: L = I18N.<dil>.expr ; opt: { pre: ön-kompozisyon, stag: çoklu seçimde sıra gecikmesi (sn) }
  function payload(it, vals, L, lang, opt) {
    const T = (L && L.items && L.items[it.id]) || [it.id];
    const o = opt || {};
    const P = { cat: "expr", id: "expr_" + it.id, op: "apply", key: it.id, title: T[0], mode: it.mode || "legacy", ctl: ctlOut(it.ctl, vals, L) };
    if (it.code) { Object.assign(P, { code: fin(it.code, lang), to: it.to, dims: it.dims || [], text: !!it.text }); return P; }
    P.fx = (it.fx || []).map((f) => ({ to: f.to, code: fin(f.code, lang) }));
    if (P.fx.length) P.code = P.fx[0].code;
    if (it.anim) P.anim = { based: it.anim.based, sel: fin(it.anim.sel, lang), props: it.anim.props.map((p) => [p[0], p[1], p[2] ? fin(p[2], lang) : ""]) };
    if (it.lead) P.lead = { ctl: ctlOut(it.lead.ctl, vals, L), fx: it.lead.fx.map((f) => ({ to: f.to, code: fin(f.code, lang) })) };
    if (it.multi) P.multi = it.multi;
    P.text = it.mode === "text";
    P.pre = it.mode === "obj" ? o.pre !== false : false;
    P.stag = o.stag === undefined ? 0.12 : Number(o.stag) || 0;
    return P;
  }

  const api = { LIB, SHOWN, CAT, HELP, withHelpers, itemCode, payload };
  if (typeof window === "undefined" && typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  // ---------------- Panel arayüzü ----------------
  const doc = root.document;
  const $ = (s, r) => (r || doc).querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const lang = () => { try { return JSON.parse(localStorage.getItem("moraj.v3") || "{}").lang === "en" ? "en" : "tr"; } catch (e) { return "tr"; } };
  const L = () => ((root.I18N && root.I18N[lang()] && root.I18N[lang()].expr) || (root.I18N && root.I18N.tr && root.I18N.tr.expr) || { items: {}, params: {}, cats: {} });
  const PREK = "flux.expr.pre";
  const preOn = () => { try { return localStorage.getItem(PREK) !== "0"; } catch (e) { return true; } };

  // Ortak çalıştırıcı (keys.js de kullanır): sonuç metni + tür
  async function run(P) {
    const Hh = root.FluxHost, t = (root.I18N && root.I18N[lang()]) || {};
    if (!Hh || !Hh.cep) return { ok: false, kind: "warn", msg: (L().noHost || t.noHost || "After Effects") };
    await Hh.ensureHost();
    const res = String(await Hh.evalScript(`Moraj.run(${JSON.stringify(P)})`) || ""), parts = res.split("|");
    if (parts[0] === "OK") {
      const w = (parts[2] || "").split(",").filter(Boolean).map((x) => (t.warns && t.warns[x]) || x);
      return { ok: true, kind: w.length ? "warn" : "ok", msg: [P.op === "apply" && L().doneApply ? L().doneApply(+parts[1], P.pre) : t.done ? t.done(+parts[1]) : "OK"].concat(w).join("  ·  ") };
    }
    let m = (t.errors && t.errors[parts[1]]) || parts[1] || res;
    if (typeof m === "function") m = m(parts[2]);
    return { ok: false, kind: "err", msg: m };
  }

  // ---- Canlı önizlemeler (yalnız CSS: css/expr.css içindeki .pv-<id> animasyonları) ----
  const LOGO = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="6"/><path d="M8.5 15.5 12 8l3.5 7.5M9.8 13h4.4"/></svg>';
  const SCENE = '<svg viewBox="0 0 80 48" preserveAspectRatio="xMidYMid slice"><rect width="80" height="48" class="sky"/><circle cx="60" cy="13" r="5" class="sun"/><path d="M0 40 18 22l12 11 10-8 16 15 8-6 16 14V48H0z" class="hill"/></svg>';
  function pvInner(it) {
    const id = it.id;
    const letters = (w) => w.split("").map((c, i) => `<i style="--i:${i}">${c === " " ? "&nbsp;" : esc(c)}</i>`).join("");
    if (id === "count") return '<b class="pv-num"><span class="pv-roll"><i>0</i><i>2</i><i>4</i><i>6</i><i>8</i><i>9</i></span><span class="pv-roll r2"><i>0</i><i>3</i><i>7</i><i>1</i><i>5</i><i>0</i></span><span class="pv-roll r3"><i>0</i><i>8</i><i>2</i><i>6</i><i>4</i><i>0</i></span></b>';
    if (id === "clock") return '<b class="pv-num">00:0<span class="pv-roll st"><i>0</i><i>1</i><i>2</i><i>3</i><i>4</i><i>5</i></span></b>';
    const en = document.documentElement.lang === "en"; if (id === "type") return `<b class="pv-txt pv-type"><span>${en ? "Welcome" : "Merhaba"}</span></b>`;
    if (id === "scramble") return '<b class="pv-txt pv-scr"></b>';
    if (id === "words") return `<b class="pv-txt pv-w">${(en ? ["Fast", "and", "clean"] : ["Hızlı", "ve", "net"]).map((w, i) => `<i style="--i:${i}">${w}</i>`).join(" ")}</b>`;
    if (it.cat === "text") return `<b class="pv-txt pv-l">${letters(id === "tracking" ? "FLUX" : "Flux")}</b>`;
    if (id === "draw") return '<svg class="pv-draw" viewBox="0 0 60 36"><path pathLength="100" d="M6 28c8-20 16-20 22-6s14 14 26-12"/></svg>';
    if (id === "scatter_in" || id === "wave" || id === "chain") return `<span class="pv-dots">${[0, 1, 2, 3, 4].slice(0, id === "chain" ? 4 : 5).map((i) => `<i style="--i:${i}"></i>`).join("")}</span>`;
    if (it.cat === "cam" || it.cat === "media") return `<span class="pv-frame"><span class="pv-scene">${SCENE}</span>${it.cat === "cam" ? '<i class="pv-crn"></i>' : ""}</span>`;
    if (it.cat === "shape") return '<span class="pv-o pv-shape"></span>';
    return `<span class="pv-o">${LOGO}</span>`;
  }
  const pvHTML = (it) => `<div class="xp-pv pv-${it.id}" aria-hidden="true">${pvInner(it)}</div>`;

  let cat = CAT[0], cur = "", vals = {}, showCode = false;
  const COLS = 2;

  function detailHTML(it, T) {
    const nm = T.items[it.id] || [it.id, ""];
    const list = (it.lead ? it.lead.ctl : []).concat(it.ctl);
    const fields = list.map((c) => {
      const lab = esc(T.params[c[0]] || c[0]), v = vals[c[0]] !== undefined ? vals[c[0]] : c[2];
      if (c[1] === "b") return `<label class="xp-f xp-b"><input type="checkbox" data-xk="${c[0]}"${v ? " checked" : ""}><span>${lab}</span></label>`;
      return `<label class="xp-f"><span>${lab}</span><input class="inp" type="number" step="${c[3] || "any"}" data-xk="${c[0]}" value="${v}"></label>`;
    }).join("");
    const how = (T.how && T.how[it.multi || it.mode]) || "";
    const pre = it.mode === "obj" ? `<label class="xp-pre"><input type="checkbox" id="xpPre"${preOn() ? " checked" : ""}><span><b>${esc(T.pre || "")}</b><small>${esc(T.preSub || "")}</small></span></label>` : "";
    const code = showCode ? `<pre class="xp-code">${esc(itemCode(it, lang()).replace(/\{\{(\w+)\}\}/g, (m, k) => `effect("${nm[0]} · ${T.params[k] || k}")(1)`))}</pre>` : "";
    return `<div class="xp-det" data-xid="${it.id}">
      <div class="xp-det-hd"><b>${esc(nm[0])}</b><small>${esc(nm[1] || "")}</small></div>
      ${fields ? `<div class="xp-fields">${fields}</div>` : ""}
      ${pre}
      <p class="xp-meta">${esc(how)}</p>
      <div class="xp-act"><button class="btn ghost xp-code-t" type="button">${esc(showCode ? T.hideCode : T.showCode)}</button><button class="btn primary xp-go" type="button">${esc(T.apply)}</button></div>
      ${code}
    </div>`;
  }
  function cardHTML(it, T) {
    const nm = T.items[it.id] || [it.id, ""];
    return `<button class="xp-card${cur === it.id ? " on" : ""}" type="button" data-xid="${it.id}" title="${esc(nm[1] || "")}">${pvHTML(it)}<span class="xp-nm"><b>${esc(nm[0])}</b><small>${esc(nm[1] || "")}</small></span></button>`;
  }
  function render() {
    const M = $("#xpModal"); if (!M) return;
    const T = L();
    $("#xpTitle", M).textContent = T.title || "Expressions";
    $("#xpSub", M).textContent = T.sub || "";
    $("#xpRm", M).textContent = T.remove || "Remove";
    $("#xpHint", M).textContent = T.hint || "";
    $("#xpChips", M).innerHTML = CAT.map((c) => `<button class="chip${cat === c ? " on" : ""}" data-xc="${c}">${esc((T.cats && T.cats[c]) || c)}</button>`).join("");
    const items = SHOWN.filter((it) => it.cat === cat);
    const ci = items.findIndex((x) => x.id === cur), after = ci < 0 ? -1 : Math.min(items.length - 1, ci - (ci % COLS) + COLS - 1);
    let h = "";
    items.forEach((it, i) => { h += cardHTML(it, T); if (i === after) h += detailHTML(items[ci], T); });
    $("#xpList", M).innerHTML = `<p class="xp-catsub">${esc((T.catSub && T.catSub[cat]) || "")}</p><div class="xp-grid">${h}</div>`;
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
      const c = e.target.closest("[data-xc]"); if (c) { cat = c.dataset.xc; cur = ""; status(null); render(); return; }
      const card = e.target.closest(".xp-card");
      if (card) {
        const id = card.dataset.xid;
        if (cur !== id) { cur = id; vals = {}; } else cur = "";
        status(null); render();
        const d = $(".xp-det", M); if (d && d.scrollIntoView) d.scrollIntoView({ block: "nearest", behavior: "smooth" });
        return;
      }
      if (e.target.closest(".xp-code-t")) { showCode = !showCode; render(); return; }
      const go = e.target.closest(".xp-go");
      if (go && cur) {
        const item = LIB.find((x) => x.id === cur); if (!item || go.disabled) return;
        go.disabled = true; status({ msg: (root.I18N[lang()] || {}).working || "…", kind: "busy" });
        status(await run(payload(item, vals, L(), lang(), { pre: preOn() })));
        go.disabled = false; return;
      }
      if (e.target.closest("#xpRm")) { status(await run({ cat: "expr", id: "expr_remove", op: "remove" })); }
    });
    M.addEventListener("change", (e) => {
      if (e.target.id === "xpPre") { try { localStorage.setItem(PREK, e.target.checked ? "1" : "0"); } catch (x) { } }
    });
    M.addEventListener("input", (e) => {
      const k = e.target.dataset && e.target.dataset.xk; if (!k) return;
      if (e.target.type === "checkbox") vals[k] = e.target.checked ? 1 : 0;
      else vals[k] = e.target.value === "" ? undefined : parseFloat(e.target.value);
    });
  }
  function open(c) { build(); if (c && CAT.indexOf(c) >= 0) { cat = c; cur = ""; } status(null); render(); $("#xpModal").hidden = false; }
  function close() { const M = $("#xpModal"); if (M) M.hidden = true; }
  doc.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

  root.FluxExpr = Object.assign(api, { open, close, render, run });
})(typeof window !== "undefined" ? window : this);
