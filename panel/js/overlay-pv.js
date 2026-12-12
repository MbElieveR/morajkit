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
  const INNER = {
    ov_grain: () => PH + '<i class="ov-grain"></i>',
    ov_dust: () => PH + '<i class="ov-dust"></i>' + hair,
    ov_scratch: () => PH + '<span class="ov-scr"><b></b><b></b><b></b><b></b></span><i class="ov-grain" style="opacity:.25"></i>',
    ov_flicker: () => '<i class="ov-ph ov-flk"></i><i class="ov-flkv"></i><i class="ov-grain" style="opacity:.2"></i>',
    ov_burn: () => PH + '<i class="ov-burn"></i><i class="ov-ember"></i>',
    ov_grunge: () => PH + '<i class="ov-grunge"></i>',
    ov_paper: () => PH + '<i class="ov-paper"></i>',
    ov_ink: () => PH + ink(),
    ov_leak: () => PH + '<span class="ov-leak"><b></b><b></b><b></b></span>',
    ov_flare: () => PH + '<span class="ov-flare"><b></b><b></b></span>',
    ov_vhs: () => '<i class="ov-ph ov-wob"></i><i class="ov-vnz"></i><i class="ov-band"></i><i class="ov-scan"></i><span class="ov-osd">PLAY ▶</span>',
    ov_static: () => PH + '<i class="ov-static"></i><i class="ov-static"></i>',
    ov_rgb: () => '<span class="ov-ch r"><i class="ov-ph"></i></span><span class="ov-ch c"><i class="ov-ph"></i></span>'
  };
  function ovInner(id) { return (INNER[id] || INNER.ov_grain)(); }
  window.ovInner = ovInner;
  window.ovPV = (p) => `<div class="pv ovl" data-id="${p.id}">${ovInner(p.id)}</div>`;
})();
