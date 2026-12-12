/* FLUX — Ölçüler kart önizlemeleri (Sayaç: ms_*, 3D Konum: ms3_*). css/measure.css ile birlikte.
 * main.js: counterPV -> window.msPV(p, { N, v, dur, lang }), locPV -> window.msLocPV(p, { lang, label })
 * Sayı main.js countRun ile sayar (.cn); çizgiler aynı eğriyle (ease-out cubic, 0.25 sn gecikme) CSS'te çizilir.
 */
(function () {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const unitOf = (p, lang) => (lang === "en" && p.unitEn ? p.unitEn : p.unit) || "";
  // Açık V ok başı: ucu (x, y), yön derece (0 yukarı, 90 sağ, 180 aşağı, -90 sol)
  const head = (x, y, rot, a, cls) => `<path class="mh ${cls || ""}" d="M${-a},${a} L0,0 L${a},${a}" transform="translate(${x} ${y}) rotate(${rot})"/>`;
  const num = (v, unit, x, y, anchor, size, cls) =>
    `<text class="mn ${cls || ""}" x="${x}" y="${y}" text-anchor="${anchor}" style="font-size:${size}px"><tspan class="cn">${v}</tspan>${unit ? `<tspan class="mu" dx="1.6" style="font-size:${(size * 0.45).toFixed(1)}px">${esc(unit)}</tspan>` : ""}</text>`;
  const cap = (s, x, y, anchor) => (s ? `<text class="mc" x="${x}" y="${y}" text-anchor="${anchor || "middle"}">${s}</text>` : "");
  const tower = (x, y, w, h, n, lit) => {
    let f = "";
    for (let i = 1; i < n; i++) { const yy = (y + h - (h / n) * i).toFixed(1); f += `<path class="fl${lit ? " lit" : ""}" style="--i:${i}" d="M${x + 2},${yy}H${x + w - 2}"/>`; }
    return `<g class="mt"><rect class="tw" x="${x}" y="${y}" width="${w}" height="${h}" rx="0.6"/>${f}</g>`;
  };

  // ---- 2D Sayaç kartları ----
  window.msPV = function (p, o) {
    const u = unitOf(p, o.lang), V = esc(o.N.replace(/<[^>]+>/g, "")), L = o.v.label || "";
    let g = "";
    switch (p.ms) {
      case "area": {
        const c = 9, x0 = 28, x1 = 132, y0 = 16, y1 = 74;
        g = `<rect class="ma" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/>` +
          [[x0, y0, 0], [x1, y0, 90], [x1, y1, 180], [x0, y1, 270]].map((q, i) => `<path class="mk k${i}" d="M0,${c} L0,0 L${c},0" transform="translate(${q[0]} ${q[1]}) rotate(${q[2]})"/>`).join("") +
          cap(L, 80, 32) + num(V, u, 80, 56, "middle", 19);
        break;
      }
      case "height": {
        const x = 60, b = 80, t = 12;
        g = tower(26, t, 24, b - t, 10) + `<path class="mg" d="M${x - 9},${b}H${x + 9}"/>` +
          `<g class="mup"><path class="mg" d="M${x - 6},${t}H${x + 6}"/>${head(x, t, 0, 3.2)}${num(V, u, x + 7, t + 6, "start", 17)}${cap(L, x + 7, t + 15, "start")}</g>` +
          `<path class="ms" d="M${x},${b}V${t}"/>${head(x, b, 180, 3.2)}`;
        break;
      }
      case "floors": {
        const tx = 46, ty = 50, bw = 22 + (V.length + u.length) * 6.2;
        g = tower(20, 10, 26, 72, 13, true) + `<circle class="mr" cx="${tx}" cy="${ty}" r="4"/><circle class="md" cx="${tx}" cy="${ty}" r="1.8"/>` +
          `<path class="ms ml" pathLength="100" d="M${tx + 6},${ty - 3.4}L80,36"/>${head(tx + 6, ty - 3.4, -60, 3)}` +
          `<g class="mbx"><rect class="mb" x="82" y="26" width="${bw}" height="20" rx="1"/><rect class="mbar" x="82" y="26" width="1.6" height="20"/>${num(V, u, 87, 40.5, "start", 13)}</g>`;
        break;
      }
      case "dist": {
        const a = 24, b = 136, y = 54;
        g = `<circle class="mr" cx="${a}" cy="${y}" r="4.5"/><circle class="md" cx="${a}" cy="${y}" r="2"/><circle class="mr" cx="${b}" cy="${y}" r="4.5"/><circle class="md" cx="${b}" cy="${y}" r="2"/>` +
          `<g class="mx"><path class="ms" d="M${a + 6},${y}H${b - 6}"/>${head(a + 6, y, -90, 3)}${head(b - 6, y, 90, 3)}</g>` +
          num(V, u, 80, 42, "middle", 17) + cap(L, 80, 70);
        break;
      }
      case "price": {
        g = cap(L, 80, 28) + num(V, u, 80, 54, "middle", 19) +
          `<g class="mx"><path class="ms" d="M52,66H108"/><path class="ms" d="M52,62.5V69.5M108,62.5V69.5"/></g>`;
        break;
      }
    }
    return `<div class="pv ctr msp ms-${p.ms}" style="--md:${o.dur}s"><svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid meet">${g}</svg></div>`;
  };

  // ---- 3D Konum kartları (sahne main.js locPV'den; burada yalnız bina + ölçü) ----
  window.msLocPV = function (p, o) {
    const m = /^\s*(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(o.label || "");
    const val = m ? m[1] : String(p.to), u = m && m[2] ? m[2] : unitOf(p, o.lang);
    if (p.ms === "height") {
      const x = 96, b = 58, t = 14;
      return `<g class="ms3 h">${tower(70, t, 18, b - t, 9)}<ellipse class="mz" cx="${x}" cy="${b}" rx="7" ry="2.2"/><path class="mg" d="M${x - 5},${b}H${x + 5}"/>` +
        `<g class="mup"><path class="mg" d="M${x - 3.5},${t}H${x + 3.5}"/>${head(x, t, 0, 2.2)}<text class="mn3" x="${x + 5}" y="${t + 4}">${esc(val)}<tspan class="mu" dx="1">${esc(u)}</tspan></text>` +
        `<text class="mc3" x="${x + 5}" y="${t + 9.5}">${o.lang === "en" ? "HEIGHT" : "YÜKSEKLİK"}</text></g>` +
        `<path class="ms" d="M${x},${b}V${t}"/>${head(x, b, 180, 2.2)}</g>`;
    }
    const tx = 72, ty = 32;
    return `<g class="ms3 f">${tower(54, 10, 18, 48, 10, true)}<circle class="mr" cx="${tx}" cy="${ty}" r="3"/><circle class="md" cx="${tx}" cy="${ty}" r="1.3"/>` +
      `<path class="ms ml" pathLength="100" d="M${tx + 4},${ty - 2.4}L98,20"/>${head(tx + 4, ty - 2.4, -60, 2.2)}` +
      `<g class="mbx"><rect class="mb" x="99.5" y="12" width="${16 + (val.length + u.length) * 3.6}" height="15" rx="0.8"/><rect class="mbar" x="99.5" y="12" width="1.2" height="15"/>` +
      `<text class="mn3" x="104" y="22.6">${esc(val)}<tspan class="mu" dx="1">${esc(u)}</tspan></text></g></g>`;
  };
})();
