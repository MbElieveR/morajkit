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
  const INNER = {
    ov_grain: () => PH + '<i class="ov-grain"></i>',
    ov_dust: () => PH + '<i class="ov-dust"></i>' + hair,
    ov_scratch: () => PH + '<span class="ov-scr"><b></b><b></b><b></b><b></b></span><i class="ov-grain" style="opacity:.25"></i>',
    ov_flicker: () => '<i class="ov-ph ov-flk"></i><i class="ov-flkv"></i><i class="ov-grain" style="opacity:.2"></i>',
    ov_burn: () => PH + '<i class="ov-burn"></i><i class="ov-bglow"></i><i class="ov-bflash"></i>',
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
    ov_sparkle: () => PH + sparkle()
  };
  function ovInner(id) { return (INNER[id] || INNER.ov_grain)(); }
  window.ovInner = ovInner;
  window.ovPV = (p) => `<div class="pv ovl" data-id="${p.id}">${ovInner(p.id)}</div>`;
})();
