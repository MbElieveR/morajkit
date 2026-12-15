/* FLUX — Kaplamalar kart önizlemesi. overlay_pv.css ile birlikte.
 * Kullanım (main.js içinde, fxPV gibi):
 *   if (cat === "overlay") pv = ovPV(p);
 *   function ovPV(p) { return `<div class="pv ovl" data-id="${p.id}">${ovInner(p.id)}</div>`; }
 * Animasyon yalnızca .card:hover .pv.ovl veya .pv.ovl.on (/.play) iken oynar; yoksa ilk kare (statik).
 */
(function () {
  let uid = 0;
  const PH = '<i class="ov-ph"></i>';
  // Mürekkep çerçevesi: üç farklı tohumla yer değiştirilmiş çerçeve, sırayla gösterilir (kaynama)
  function ink() {
    const n = ++uid, g = [1, 2, 3].map((s) => {
      const id = `ovInk${n}_${s}`;
      return `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".11" numOctaves="3" seed="${s * 7}"/><feDisplacementMap in="SourceGraphic" scale="10" xChannelSelector="R" yChannelSelector="G"/></filter>`;
    }).join("");
    const frame = (s) => `<g filter="url(#ovInk${n}_${s})"><rect x="0" y="0" width="160" height="90" fill="none" stroke-width="${s === 2 ? 17 : 16}"/>` +
      `<circle cx="${18 + s * 3}" cy="7" r="${5 + s}"/><circle cx="153" cy="${30 + s * 2}" r="6"/><circle cx="${118 - s * 2}" cy="86" r="${7 - s}"/><circle cx="4" cy="${62 + s}" r="7"/><circle cx="70" cy="2" r="4"/></g>`;
    return `<svg class="ov-ink" viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true"><defs>${g}</defs>${frame(1)}${frame(2)}${frame(3)}</svg>`;
  }
  const hair = '<svg class="ov-hair" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
    '<path class="h1" d="M104 22c4 3 6 8 5 13s2 9 6 10"/><path class="h2" d="M38 60c5-2 10-1 13 3s8 4 11 1"/></svg>';
  // v4.6 ışık kaplamaları (AE tarafıyla aynı kurgu: siyahsız, Ekran, yumuşak döngü)
  function rays() {
    const n = ++uid, id = `ovRay${n}`;
    const g = [34, 47, 60, 73, 86, 99, 112].map((a, i) => {
      const w = 1.6 + (i * 7 % 5) * 0.55, L = 220, r = (d) => d * Math.PI / 180;
      const p = (d) => `${(30 + Math.cos(r(d)) * L).toFixed(1)},${(-12 + Math.sin(r(d)) * L).toFixed(1)}`;
      return `<polygon points="30,-12 ${p(a - w)} ${p(a + w)}" style="animation-delay:${(-i * 0.73).toFixed(2)}s;animation-duration:${(2.6 + (i % 3) * 0.7).toFixed(1)}s"/>`;
    }).join("");
    return `<svg class="ov-rays" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="30" cy="-12" r="130">` +
      `<stop offset="0" stop-color="#FFE6B0" stop-opacity=".95"/><stop offset=".55" stop-color="#FFE6B0" stop-opacity=".35"/><stop offset="1" stop-color="#FFE6B0" stop-opacity="0"/></radialGradient></defs>` +
      `<g class="sway" fill="url(#${id})">${g}</g></svg><i class="ov-rsrc"></i>`;
  }
  function sparkle() {
    const P = [[22, 20, 1, 0], [58, 64, 0.8, 1], [96, 26, 1.15, 0], [130, 58, 0.9, 1], [140, 16, 0.7, 0], [40, 74, 0.65, 0], [78, 44, 0.55, 1], [114, 80, 0.75, 0]];
    const st = "M0-8 1-1 8 0 1 1 0 8-1 1-8 0-1-1Z";
    return '<svg class="ov-spk" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + P.map((q, i) =>
      `<g transform="translate(${q[0]} ${q[1]}) scale(${q[2]})"><path class="${q[3] ? "w" : ""}" d="${st}" style="animation-delay:${(-i * 0.37).toFixed(2)}s;animation-duration:${(1.5 + (i % 4) * 0.3).toFixed(1)}s"/></g>`).join("") + "</svg>";
  }
  function bokeh() {
    const D = [[8, 16, 7, 0, 1], [22, 10, 9, 3, 0], [37, 22, 8, 5, 1], [52, 12, 6.5, 1, 1], [66, 26, 10, 6, 0], [80, 14, 8.5, 2, 1], [90, 9, 7.5, 4, 1], [14, 28, 11, 7, 1], [72, 18, 9, 8, 0], [46, 32, 12, 2.5, 1]];
    return '<span class="ov-bokeh">' + D.map((d) => `<b style="--x:${d[0]}%;--s:${d[1]}px;--d:${d[2]}s;--dl:-${d[3]}s;--c:${d[4] ? "255,196,107" : "143,216,255"};--bl:${d[1] > 24 ? 1.6 : 0.5}px"></b>`).join("") + "</span>";
  }
  // ---- v5.2 (ovl3) ----
  // Vinyet: AE'deki maskenin aynısı (elips = kadrajın %52'si, tüy = 0.04 + 0.96 x Yumuşaklık; Gauss ~ tüy / 3)
  function vignette() {
    const n = ++uid, f = 90 * (0.04 + 0.96 * 0.55);
    return `<svg class="ov-vig" viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true"><defs><filter id="ovVf${n}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${(f / 3).toFixed(1)}"/></filter>` +
      `<mask id="ovVm${n}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="200" height="130"><rect x="-20" y="-20" width="200" height="130" fill="#fff"/>` +
      `<ellipse cx="80" cy="45" rx="${(160 * 0.52 * 0.93).toFixed(1)}" ry="${(90 * 0.52 * 1.06).toFixed(1)}" fill="#000" filter="url(#ovVf${n})"/></mask></defs>` +
      `<rect x="-20" y="-20" width="200" height="130" fill="#000" opacity=".6" mask="url(#ovVm${n})"/></svg>`;
  }
  // Film kapısı: yuvarlak köşeli pencere (kenar payı %3.5, köşe %7) + içte ışık düşüşü
  function gate() {
    const n = ++uid, m = 90 * 0.035, r = 90 * 0.07, x0 = m, y0 = m, x1 = 160 - m, y1 = 90 - m, q = r * 0.5523;
    const rr = `M${x0 + r},${y0}H${x1 - r}C${x1 - r + q},${y0} ${x1},${y0 + r - q} ${x1},${y0 + r}V${y1 - r}C${x1},${y1 - r + q} ${x1 - r + q},${y1} ${x1 - r},${y1}H${x0 + r}` +
      `C${x0 + r - q},${y1} ${x0},${y1 - r + q} ${x0},${y1 - r}V${y0 + r}C${x0},${y0 + r - q} ${x0 + r - q},${y0} ${x0 + r},${y0}Z`;
    return `<svg class="ov-gate" viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true"><defs>` +
      `<filter id="ovGf${n}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="21"/></filter>` +
      `<filter id="ovGs${n}" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation=".45"/></filter>` +
      `<mask id="ovGm${n}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="200" height="130"><rect x="-20" y="-20" width="200" height="130" fill="#fff"/>` +
      `<ellipse cx="80" cy="45" rx="${(160 * 0.52 * 1.08 * 0.94).toFixed(1)}" ry="${(90 * 0.52 * 1.08 * 1.1).toFixed(1)}" fill="#000" filter="url(#ovGf${n})"/></mask></defs>` +
      `<rect x="-20" y="-20" width="200" height="130" fill="#050505" opacity=".35" mask="url(#ovGm${n})"/>` +
      `<g class="wv"><path d="M-12,-12H172V102H-12Z${rr}" fill="#050505" fill-rule="evenodd" filter="url(#ovGs${n})"/></g></svg>`;
  }
  // Vizör REC: köşeler, artı, yanıp sönen nokta, REC, akan zaman kodu (CSS sayaç), pil, çekim bilgisi
  function rec() {
    const m = 90 * 0.06, L = 90 * 0.09, W = 160, H = 90;
    const c = [[m, m + L, m, m, m + L, m], [W - m - L, m, W - m, m, W - m, m + L], [W - m, H - m - L, W - m, H - m, W - m - L, H - m], [m + L, H - m, m, H - m, m, H - m - L]]
      .map((p) => `<path d="M${p[0]},${p[1]}L${p[2]},${p[3]}L${p[4]},${p[5]}"/>`).join("");
    const bx = W - m - 90 * 0.055, by = H - m - 90 * 0.048;
    return `<svg class="ov-rec" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g class="fr">${c}` +
      `<path d="M78,45H82M80,43V47" class="x"/><rect x="${bx - 4}" y="${by - 2}" width="8" height="4" rx=".6" class="bo"/></g>` +
      `<rect x="${bx - 3.2}" y="${by - 1.2}" width="4.6" height="2.4" class="bf"/><rect x="${bx + 4.3}" y="${by - 0.9}" width=".8" height="1.8" class="bf"/>` +
      `<circle cx="${m + 4.1}" cy="${m + 4.5}" r="1.5" class="dot"/></svg>` +
      `<b class="ov-rtx rec">REC</b><b class="ov-rtx tc">00:00:<i class="s"></i>:<i class="f"></i></b><b class="ov-rtx inf">ISO 400 · F2.8 · 1/50 · 25p</b>`;
  }
  function motes() {
    let h = "";
    for (let i = 0; i < 24; i++) {
      const r = (a) => { const x = Math.sin(i * 12.9898 + a * 78.233) * 43758.5453; return x - Math.floor(x); };
      const big = i > 19, s = big ? 2.6 + r(3) * 1.6 : 0.9 + r(3) * 1.3;
      h += `<b class="${big ? "bg" : ""}" style="left:${(r(1) * 100).toFixed(1)}%;top:${(8 + r(2) * 88).toFixed(1)}%;--s:${s.toFixed(2)}px;--d:${(3.5 + r(4) * 4).toFixed(2)}s;--dl:-${(r(5) * 7).toFixed(2)}s;--dx:${((r(6) - 0.5) * 14).toFixed(1)}px"></b>`;
    }
    return `<span class="ov-motes">${h}</span>`;
  }
  // ---- Arka plan önizlemeleri (main.js bgInner -> window.bgInner2). Renkler --g1 / --g2 / --g3 ----
  const BG2 = {
    b2grain: () => '<i class="g2r"></i><i class="g2l a"></i><i class="g2l b"></i><i class="g2n"></i>',
    b2waves: () => {
      // AE: y = y0 + A sin(Kx + p1) + 0.35 A sin(2.5Kx + p2); önizlemede dalga boyu kadar kayan uzun yol (dikişsiz)
      const WV = [[0.8, 0.045, 2, 1, 0.3, 1], [0.67, 0.055, 1, -1, 1.7, 0.67], [0.54, 0.06, 2, 1, 2.9, 0.33], [0.41, 0.05, 1, -1, 4.2, 0]];
      const paths = WV.slice().reverse().map((v) => {
        const lam = 180 / v[2], K = 2 * Math.PI / lam, y0 = 90 * v[0], A = 90 * v[1] * 1.2, pts = [];
        for (let x = -lam * 2; x <= 160 + lam * 2.01; x += 2) pts.push(`${x.toFixed(1)},${(y0 + A * Math.sin(K * x + v[4]) + 0.35 * A * Math.sin(2 * K * x + v[4] * 1.7)).toFixed(2)}`);
        const d = `M${pts.join("L")}L${(160 + lam * 2).toFixed(1)},100L${(-lam * 2).toFixed(1)},100Z`;
        const st = `--lam:${(lam * (v[3] > 0 ? -1 : 1)).toFixed(1)}px;--d:${(8 / v[2] * 1.6).toFixed(1)}s`;
        return `<g class="wv" style="${st}"><path d="${d}" class="b"/><path d="${d}" class="a" style="opacity:${(1 - v[5]).toFixed(2)}"/></g>`;
      }).join("");
      return `<i class="w2glow"></i><svg viewBox="0 0 160 90" preserveAspectRatio="none">${paths}</svg>`;
    },
    b2marble: () => '<i class="m2a"></i><i class="m2b"></i>',
    b2rings: () => `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice"><g class="r2">${Array.from({ length: 8 }, (_, i) => `<circle cx="80" cy="45" r="4" class="${i % 2 ? "c2" : "c1"}" style="animation-delay:-${(i * 0.5).toFixed(1)}s"/>`).join("")}</g><circle cx="80" cy="45" r="4.5" class="ctr"/></svg>`,
    b2shapes: () => {
      const T = ['<circle r="5"/>', '<path d="M0,-5L4.3,2.5L-4.3,2.5Z"/>', '<path d="M-5,0H5M0,-5V5"/>', '<rect x="-4" y="-4" width="8" height="8" rx=".6"/>', '<circle r="2.3" class="f"/>', '<path d="M-5,0L-2.5,-1.7L0,0L2.5,-1.7L5,0"/>'];
      let h = "";
      for (let i = 0; i < 16; i++) {
        const r = (a) => { const x = Math.sin(i * 12.9898 + a * 78.233) * 43758.5453; return x - Math.floor(x); };
        const sc = (0.75 + 0.7 * r(207)).toFixed(2), kk = 1 + (i % 2), rot = [1, -1, 2, -2][i % 4];
        h += `<g transform="translate(${(160 * (0.04 + 0.92 * r(201))).toFixed(1)} 0)"><g class="mv" style="--d:${(8 / kk).toFixed(1)}s;--dl:-${(r(203) * 8 / kk).toFixed(2)}s">` +
          `<g class="sp ${i % 3 === 1 ? "k2" : ""}" style="--r:${rot * 360}deg;--d2:8s;transform:scale(${sc})">${T[i % 6]}</g></g></g>`;
      }
      return `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice">${h}</svg>`;
    },
    b2tech: () => '<i class="t2glow"></i><span class="t2m"><span class="t2g"><i class="mi"></i><i class="ma"></i>' +
      [[1, 1], [3, 0], [4, 2], [0, 3], [6, 1], [2, 4], [5, 3]].map((p, i) => `<b style="left:${p[0] * 25}px;top:${p[1] * 25}px;animation-delay:-${(i * 1.13).toFixed(2)}s"></b>`).join("") +
      '</span></span><i class="t2scan"></i>'
  };
  window.bgInner2 = (k) => (BG2[k] ? BG2[k]() : "");
  const INNER = {
    ov_grain: () => PH + '<i class="ov-grain"></i>',
    ov_dust: () => PH + '<i class="ov-dust"></i>' + hair,
    ov_scratch: () => PH + '<span class="ov-scr"><b></b><b></b><b></b><b></b></span><i class="ov-grain" style="opacity:.25"></i>',
    ov_flicker: () => '<i class="ov-ph ov-flk"></i><i class="ov-flkv"></i><i class="ov-grain" style="opacity:.2"></i>',
    ov_grunge: () => PH + '<i class="ov-grunge"></i>',
    ov_paper: () => PH + '<i class="ov-paper"></i>',
    ov_ink: () => PH + ink(),
    ov_leak: () => PH + '<span class="ov-leak"><b></b><b></b><b></b></span>',
    ov_flare: () => PH + '<span class="ov-flare"><b></b><b></b></span>',
    ov_vhs: () => '<i class="ov-ph ov-wob"></i><i class="ov-vnz"></i><i class="ov-band"></i><i class="ov-scan"></i><span class="ov-osd">PLAY ▶</span>',
    ov_static: () => PH + '<i class="ov-static"></i><i class="ov-static"></i>',
    ov_rgb: () => '<span class="ov-ch r"><i class="ov-ph"></i></span><span class="ov-ch c"><i class="ov-ph"></i></span>',
    ov_anam: () => PH + '<span class="ov-anam"><span class="src"><b class="lh"></b><b class="ln"></b><b class="core"></b></span><b class="gh g1"></b><b class="gh g2"></b><b class="gh g3"></b></span>',
    ov_prism: () => PH + '<span class="ov-prism"><span class="mv"><b></b><b></b><b></b></span><i></i></span>',
    ov_bokeh: () => PH + bokeh(),
    ov_rays: () => PH + rays(),
    ov_sparkle: () => PH + sparkle(),
    // v5.2 (ovl3): çerçeveler + yumuşak ışıklar (AE tarafındaki geometriyle aynı oranlar)
    ov_vignette: () => PH + vignette(),
    ov_letterbox: () => PH + '<span class="ov-lb"><b class="t"></b><b class="b"></b></span>',
    ov_gate: () => PH + gate(),
    ov_rec: () => PH + rec(),
    ov_motes: () => PH + motes(),
    ov_tint: () => PH + '<i class="ov-tint"></i><i class="ov-tglow"></i>'
  };
  function ovInner(id) { return (INNER[id] || INNER.ov_grain)(); }
  window.ovInner = ovInner;
  window.ovPV = (p) => `<div class="pv ovl" data-id="${p.id}">${ovInner(p.id)}</div>`;
})();
