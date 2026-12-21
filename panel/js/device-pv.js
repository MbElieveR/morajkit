/* FLUX — Cihazlar kart önizlemesi (CSS 3D, görüntü dosyası yok). css/device.css ile birlikte.
 * main.js: if (cat === "device") pv = window.dvPV(p);
 * Hareket yalnızca .pv.play iken oynar (main.js hover'da ekler); yoksa son kare (cihaz yerinde) görünür.
 * Renk: body[data-dvc] (night / silver / white), hız: body[data-dvp]; yön: .card[data-var="land"].
 */
(function () {
  // Ekran içeriği: yumuşak gradyan + küçük uygulama arayüzü (kaydırma öğesinde uzun akış)
  const ui = (long) => {
    const rows = long ? 9 : 3;
    let r = "";
    for (let i = 0; i < rows; i++) r += `<i class="row" style="--i:${i}"><b></b><s></s><u></u></i>`;
    return `<span class="feed${long ? " long" : ""}"><i class="hdr"></i><i class="hero"></i>${r}</span>`;
  };
  const screen = (long, kind) => `<span class="scr">${kind === "watch" ? `<span class="feed"><i class="ring"></i><i class="tm"></i></span>` : ui(long)}<i class="glare"></i></span>`;
  const phone = (long, cls) => `<span class="dvd ph ${cls || ""}"><span class="face">${screen(long)}<i class="hole"></i></span><span class="back"><i class="cam"></i></span></span>`;
  const tablet = (cls) => `<span class="dvd tb ${cls || ""}"><span class="face">${screen(false)}<i class="dot"></i></span><span class="back"><i class="cam"></i></span></span>`;
  const watch = () => `<span class="dvd wt"><i class="strap s1"></i><i class="strap s2"></i><span class="face">${screen(false, "watch")}</span><i class="crown"></i></span>`;
  const laptop = (cls) => `<span class="dvd lp ${cls || ""}"><span class="lid"><span class="face">${screen(false)}<i class="dot"></i></span></span><i class="deck"></i></span>`;
  const monitor = () => `<span class="dvd mn"><i class="neck"></i><i class="foot"></i><span class="face">${screen(false)}</span></span>`;
  const flat = () => `<span class="dvd sc"><span class="face">${screen(false)}</span></span>`;
  const tv = () => `<span class="dvd tv"><i class="leg l1"></i><i class="leg l2"></i><span class="face">${screen(false)}</span></span>`;
  function inner(p) {
    const mo = p.mo || "rise";
    if (p.dev === "duo") return `<i class="shd s-lp"></i><i class="shd s-ph"></i>${laptop("duo-lp")}${phone(false, "duo-ph")}`;
    const d = { phone: () => phone(mo === "scroll"), tablet: () => tablet(), watch, laptop: () => laptop(), monitor, screen: flat, tv }[p.dev] || (() => phone(false));
    return (p.dev === "screen" ? "" : `<i class="shd"></i>`) + d();
  }
  window.dvPV = (p) => `<div class="pv dvc dv-${p.dev} mo-${p.mo || "rise"}" data-id="${p.id}"><span class="stage">${inner(p)}</span></div>`;
})();
