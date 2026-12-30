/* FLUX v4.6 — Ana sayfa "Araçlar" vitrini: amiral araçlar büyük kartlarla, hero'nun hemen altında.
 * main.js renderHome() içinden çağrılır: window.FluxHomeTools.render(t)
 * Kartlar data-tool taşır: tıklama main.js'teki mevcut [data-tool] işleyicisiyle (Araçlar sekmesiyle aynı) çalışır.
 * İkonlar #toolGrid'den alınır; ortamda olmayan (ör. Premiere'de yalnız-AE) araçlar zaten orada yoktur, burada da gösterilmez. */
(function () {
  const ORDER = ["subs", "emph", "silence", "resize", "seqcopy", "projorg", "brand", "cust", "pal", "expr", "keys", "organize", "deepdup", "track", "fonts"];
  // Kart üstündeki küçük çizimler (120x56), aracın ne yaptığını anlatır
  const ART = {
    expr: '<svg viewBox="0 0 120 56" aria-hidden="true"><rect x="6" y="8" width="108" height="40" rx="8" class="a-bg"/>' +
      '<text x="14" y="25" class="a-code"><tspan class="a-k">wiggle</tspan>(2, 30)</text><text x="14" y="39" class="a-code a-dim">loopOut("cycle")</text><rect x="86" y="30" width="2" height="11" class="a-cur"/></svg>',
    keys: '<svg viewBox="0 0 120 56" aria-hidden="true"><path d="M8 46H112M8 10V46" class="a-ax"/><path d="M12 44C40 44 46 12 70 12S96 18 108 12" class="a-crv"/>' +
      '<path d="m12 40 4 4-4 4-4-4z" class="a-kf"/><path d="m108 8 4 4-4 4-4-4z" class="a-kf"/><circle cx="70" cy="12" r="2.4" class="a-dot"/></svg>',
    organize: '<svg viewBox="0 0 120 56" aria-hidden="true">' + [["#ACDB3C", 0], ["#4FB6FF", 1], ["#FF8A2A", 2], ["#B58CFF", 3]].map((c) =>
      `<rect x="10" y="${7 + c[1] * 11}" width="100" height="8" rx="2.5" class="a-row" style="--d:${c[1] * 0.12}s"/><rect x="10" y="${7 + c[1] * 11}" width="5" height="8" rx="1.5" fill="${c[0]}"/>` +
      `<rect x="20" y="${9.5 + c[1] * 11}" width="${34 + c[1] * 9}" height="3" rx="1.5" class="a-txt"/>`).join("") + "</svg>",
    deepdup: '<svg viewBox="0 0 120 56" aria-hidden="true"><rect x="22" y="10" width="36" height="30" rx="5" class="a-box"/><rect x="30" y="18" width="20" height="14" rx="3" class="a-in"/>' +
      '<path d="M64 25h14m-5-5 5 5-5 5" class="a-arr"/><g class="a-copy"><rect x="84" y="10" width="36" height="30" rx="5" class="a-box"/><rect x="92" y="18" width="20" height="14" rx="3" class="a-in"/></g></svg>',
    track: '<svg viewBox="0 0 120 56" aria-hidden="true"><rect x="6" y="6" width="108" height="44" rx="6" class="a-bg"/>' +
      [[24, 36], [44, 20], [66, 32], [84, 16], [98, 38], [34, 14], [76, 42]].map((p, i) => `<path d="M${p[0] - 3} ${p[1]}h6M${p[0]} ${p[1] - 3}v6" class="a-tp" style="--d:${(i * 0.17).toFixed(2)}s"/>`).join("") +
      '<circle cx="62" cy="28" r="9" class="a-tgt"/><circle cx="62" cy="28" r="2" class="a-dot"/></svg>',
    subs: '<svg viewBox="0 0 120 56" aria-hidden="true"><rect x="6" y="6" width="108" height="44" rx="6" class="a-bg"/><path d="M22 22v6M30 17v16M38 20v10M46 14v22M54 19v12M62 22v6M70 16v18M78 20v10M86 18v14M94 22v6" class="a-crv"/><rect x="32" y="39" width="56" height="5" rx="2.5" class="a-txt"/></svg>',
    emph: '<svg viewBox="0 0 120 56" aria-hidden="true"><rect x="6" y="6" width="108" height="44" rx="6" class="a-bg"/><path d="M14 40h20M92 40h14" class="a-ax"/><path d="M51 36l9-20 9 20M54.500 29h11" class="a-arr"/><path d="M38 28c0-10 11-17 24-16 12 1 21 8 20 17-1 10-12 16-24 15-11-1-20-7-19-18" class="a-crv"/></svg>',
    resize: '<svg viewBox="0 0 120 56" aria-hidden="true"><rect x="6" y="6" width="108" height="44" rx="6" class="a-bg"/><path d="M14 18h38v21H14z" class="a-ax"/><path d="M58 28h10m-4-4 4 4-4 4" class="a-arr"/><path d="M76 12h14v32H76zM96 18h14v20H96z" class="a-crv"/></svg>',
    seqcopy: '<svg viewBox="0 0 120 56" aria-hidden="true"><rect x="6" y="6" width="108" height="44" rx="6" class="a-bg"/><path d="M14 18h38v21H14z" class="a-ax"/><path d="M58 28h10m-4-4 4 4-4 4" class="a-arr"/><path d="M76 12h14v32H76zM96 18h14v20H96z" class="a-crv"/></svg>',
    projorg: '<svg viewBox="0 0 120 56" aria-hidden="true"><rect x="6" y="6" width="108" height="44" rx="6" class="a-bg"/><path d="M14 16h10M18 24h12M14 32h8M20 40h10" class="a-ax"/><path d="M38 28h12m-4-4 4 4-4 4" class="a-arr"/><path d="M60 18h8l3 4h13v16H60zM90 18h6l3 4h9v16H90z" class="a-crv"/></svg>',
    brand: '<svg viewBox="0 0 120 56" aria-hidden="true"><rect x="6" y="6" width="108" height="44" rx="6" class="a-bg"/><path d="M26 16 37 22v12l-11 6-11-6V22z" class="a-crv"/><path d="M50 22h52M50 29h34" class="a-ax"/><path d="M52 39h6M66 39h6M80 39h6M94 39h6" class="a-crv"/></svg>',
    silence: '<svg viewBox="0 0 120 56" aria-hidden="true"><rect x="6" y="6" width="108" height="44" rx="6" class="a-bg"/><path d="M16 22v12M22 15v26M28 20v16M34 24v8M86 24v8M92 17v22M98 13v30M104 22v12" class="a-crv"/><path d="M42 28h36" class="a-ax"/><path d="M46 28h10m-4-4 4 4-4 4M74 28H64m4-4-4 4 4 4" class="a-arr"/></svg>',
    cust: '<svg viewBox="0 0 120 56" aria-hidden="true"><path d="M12 14h96M12 28h96M12 42h96" class="a-ax"/><path d="M12 14h58M12 28h28M12 42h74" class="a-crv"/><path d="M66 8h8v12h-8zM36 22h8v12h-8zM82 36h8v12h-8z" class="a-dot"/></svg>',
    pal: '<svg viewBox="0 0 120 56" aria-hidden="true">' + ["#ACDB3C", "#35D6C8", "#3DA5FF", "#B9A9E8", "#FF5D7A", "#FFC83D"].map((c, i) => `<path d="M${6 + i * 19} 8h16l-6 40h-16z" fill="${c}" class="a-row" style="--d:${i * 0.06}s;fill:${c}"/>`).join("") + "</svg>",
    fonts: '<svg viewBox="0 0 120 56" aria-hidden="true"><text x="0" y="41" class="a-aa">Aa</text><text x="69" y="25" class="a-f1">MENDA</text><text x="69" y="41" class="a-f2">Hakimi</text></svg>'
  };
  function render(t) {
    const el = document.getElementById("homeTools");
    if (!el) return;
    const H = t && t.homeTools, TT = (t && t.toolT) || {};
    const grid = document.getElementById("toolGrid");
    const ids = ORDER.filter((k) => TT[k] && grid && grid.querySelector(`[data-tool="${k}"]`));
    if (!H || !ids.length) { el.innerHTML = ""; el.hidden = true; return; }
    el.hidden = false;
    const icon = (k) => { const i = grid.querySelector(`[data-tool="${k}"] .ti`); return i ? i.innerHTML : ""; };
    el.innerHTML = `<div class="hsec"><h3 class="hh">${H.h}</h3><span class="ht-sub">${H.sub}</span><button class="more" data-go="tools"><span>${t.seeAll || ""}</span><svg viewBox="0 0 20 20"><path d="M4 10h11M11 6l4 4-4 4"/></svg></button></div>` +
      `<div class="htools">${ids.map((k, i) => `<button class="htool${i === 0 ? " hero1" : ""}" data-tool="${k}" style="--i:${i}">` +
        `<span class="ht-art">${ART[k] || ""}</span>` +
        `<span class="ht-top"><i class="ht-ic">${icon(k)}</i><b>${TT[k][0]}</b></span>` +
        `<small>${(H.d && H.d[k]) || TT[k][1]}</small>` +
        `<span class="ht-go">${H.open}<svg viewBox="0 0 20 20"><path d="M6 14 14 6M7.5 6H14v6.5"/></svg></span></button>`).join("")}</div>`;
  }
  window.FluxHomeTools = { render };
})();
