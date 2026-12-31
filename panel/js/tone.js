/* FLUX v6.10 — Zemin tonu. Koyu: siyahtan Premiere'in grisine ve daha açığa; açık: beyazdan kemiğe ve griye. "host": Premiere / After Effects panelinin kendi rengi.
 * Yalnız css/ui6.css'teki zemin, yüzey, çizgi ve ikincil yazı değişkenlerini yazar. */
(function () {
  "use strict";
  const DARK = [[0, 10, 12, 12], [50, 29, 29, 29], [100, 56, 56, 56]], LIGHT = [[0, 255, 255, 255], [33, 242, 245, 236], [66, 233, 228, 216], [100, 203, 203, 200]];
  const DEF = { dark: 0, light: 33 }, CH = { dark: [[0, "Siyah", "Black"], [25, "Grafit", "Graphite"], [50, "Gri", "Grey"], [80, "Açık gri", "Light grey"]], light: [[0, "Beyaz", "White"], [33, "Fildişi", "Ivory"], [66, "Kemik", "Bone"], [100, "Gri", "Grey"]] };
  const en = () => document.documentElement.lang === "en", hex = (c) => "#" + c.map((x) => ("0" + Math.max(0, Math.min(255, Math.round(x))).toString(16)).slice(-2)).join(""), lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  function at(th, t) { const L = th === "dark" ? DARK : LIGHT; t = Math.max(0, Math.min(100, t)); for (let i = 1; i < L.length; i++) if (t <= L[i][0]) return mix(L[i - 1].slice(1), L[i].slice(1), (t - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); return L[L.length - 1].slice(1); }
  /** Programın panel rengi [r, g, b]; tarayıcıda ya da okunamazsa null */
  function hostCol() { try { const e = JSON.parse(window.__adobe_cep__.getHostEnvironment()), c = e.appSkinInfo.panelBackgroundColor.color, v = [c.red, c.green, c.blue].map(Number); return v.every((x) => x >= 0 && x <= 255) ? v : null; } catch (e) { return null; } }
  /** Zemin renginden bütün yüzeyler. d: koyu mu */
  function vars(b, d) {
    const k = d ? Math.min(1, Math.max(0, (lum(b) - 11.4) / 18)) : 1, up = (g, n) => b.map((x, i) => x + mix(g, [n, n, n], k)[i]), dn = (n) => b.map((x) => x - n), l = d ? [up([8, 10, 9], 9), up([17, 20, 18], 18), up([25, 29, 26], 25), up([32, 37, 33], 35)] : [dn(13), dn(25), dn(33), dn(49)];
    const h = d ? Math.min(1, Math.max(0, (lum(b) - 29) / 27)) : Math.min(1, Math.max(0, (228 - lum(b)) / 25)), mut = d ? mix([169, 177, 161], [203, 207, 198], h) : mix([84, 92, 77], [58, 62, 54], h), tx2 = d ? mix([200, 206, 192], [224, 227, 220], h) : mix([47, 53, 43], [32, 35, 30], h), o = {};
    const put = (c, n) => n.split(" ").forEach((x) => { o["--" + x] = hex(c); }); put(b, "bg pg sd glass"); put(l[0], "bg2 cd s1"); put(l[1], "cd2 s2 hov"); put(l[2], "ln bd"); put(l[3], "ln2 bd2 s3"); put(mut, "mut"); put(tx2, "tx2"); if (d) put(l[0], "pvbg"); return o;
  }
  let S = null, used = [];
  const key = (th) => (th === "dark" ? "toneD" : "toneL"), get = (th) => { const v = S && S[key(th)]; return v === "host" || (typeof v === "number" && isFinite(v)) ? v : DEF[th]; };
  function colOf(th) { const v = get(th); if (v !== "host") return at(th, v); const h = hostCol(); if (!h) return at(th, th === "dark" ? 50 : DEF.light); return (lum(h) < 128) === (th === "dark") ? h : at(th, th === "dark" ? 50 : 100); }
  function apply(st) {
    if (st) S = st; if (!S) return; const th = S.theme === "light" ? "light" : "dark", e = document.documentElement.style; used.forEach((n) => e.removeProperty(n)); used = []; const v = get(th); if (v === DEF[th]) return; const o = vars(colOf(th), th === "dark"); Object.keys(o).forEach((n) => { e.setProperty(n, o[n]); used.push(n); });
  }
  const appN = () => { try { return JSON.parse(window.__adobe_cep__.getHostEnvironment()).appName === "PPRO" ? "Premiere" : "After Effects"; } catch (e) { return "Premiere"; } };
  /** Ayarlar satırı */
  function row(box, lab, st, save) {
    S = st; const th = S.theme === "light" ? "light" : "dark", v = get(th), n = en() ? 2 : 1; lab.textContent = en() ? "Background tone" : "Zemin tonu";
    const g = (th === "dark" ? DARK : LIGHT).map((x) => hex(x.slice(1)) + " " + x[0] + "%").join(","), cur = v === "host" ? null : v;
    box.innerHTML = `<input type="range" min="0" max="100" step="1" value="${cur === null ? 50 : cur}" class="${cur === null ? "off" : ""}" aria-label="${lab.textContent}" style="background-image:linear-gradient(90deg,${g})"><div class="tone-c"><button data-tn="host" class="${v === "host" ? "on" : ""}"><i style="background:${hex((() => { const h = hostCol(); return h || at(th, 50); })())}"></i>${en() ? "Same as " + appN() : appN() + " ile aynı"}</button>${CH[th].map((c) => `<button data-tn="${c[0]}" class="${v === c[0] ? "on" : ""}"><i style="background:${hex(at(th, c[0]))}"></i>${c[n]}</button>`).join("")}</div>`;
    const r = box.firstElementChild, mark = () => { const w = get(th); r.classList.toggle("off", w === "host"); box.querySelectorAll("[data-tn]").forEach((b) => b.classList.toggle("on", b.dataset.tn === String(w))); };
    r.addEventListener("input", () => { S[key(th)] = +r.value; apply(); mark(); }); r.addEventListener("change", () => save());
    box.querySelectorAll("[data-tn]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); S[key(th)] = b.dataset.tn === "host" ? "host" : +b.dataset.tn; if (b.dataset.tn !== "host") r.value = b.dataset.tn; apply(); mark(); save(); }));
  }
  try { window.__adobe_cep__.addEventListener("com.adobe.csxs.events.ThemeColorChanged", () => apply()); } catch (e) { }
  window.FluxTone = { apply, row, vars, at, hostCol, reset() { if (S) { delete S.toneD; delete S.toneL; } apply(); } };
})();
