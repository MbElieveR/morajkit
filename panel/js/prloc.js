/* FLUX v4.8 — Premiere "Konum": 3D Konum öğelerinin sade 2D sürümü.
 *
 * Premiere'in ExtendScript'i shape / ifade / yazı katmanı üretemez. Bu yüzden öğe panelde
 * <canvas> üzerine çizilir (sekans boyutunda, şeffaf PNG), diske yazılır ve jsx/host.jsx PR.loc
 * ile içe aktarılıp oynatma imlecine konur. Öğenin işaret ettiği nokta (pin ucu, çizgi dibi, ok
 * tabanı) karenin TAM ORTASINDA çizilir: Motion > Konum = hedef nokta, Motion > Ölçek o noktanın
 * çevresinde büyütür, giriş animasyonu (Dönüştür efekti) da aynı noktadan açılır.
 * Metin görsele işlenir; değiştirmek için klip seçilip karta yeniden tıklanır (PR.loc görseli değiştirir).
 *
 * window.PRLOC = { isPR, ok(p), draw(ctx, p, o), render(p, o), prep(P, evalScript) }
 */
(function (root) {
  "use strict";
  const cep = root.__adobe_cep__;
  const appName = (() => { try { return JSON.parse(cep.getHostEnvironment()).appName || ""; } catch (e) { return ""; } })();
  const isPR = /PPRO/.test(appName);
  const K = root.MORAJ, I = root.I18N;

  // Premiere'de gizlenenler: alan / arsa çizgileri, yol / otoyol çizgileri, yola yazı, zemin oluşturucu
  const HIDE_SEC = ["line", "road"], HIDE_ID = ["road_text", "ground"];
  const ok = (p) => !!p && HIDE_SEC.indexOf(p.sec) < 0 && HIDE_ID.indexOf(p.id) < 0;

  // Yalnız Premiere'de görünen ek öğe: m² alan etiketi (önizleme measure-pv.js msLocPV, işaretçi stili)
  if (K && K.loc && !K.loc.some((p) => p.id === "ms3_area")) {
    K.loc.push({ sec: "measure", id: "ms3_area", tr: (I && I.tr.prl.area) || "Alan Etiketi (m²)", en: (I && I.en.prl.area) || "Area Tag (m²)", pv: "ms3", ms: "area", to: 1250, unit: "m²", prOnly: true, isNew: true });
  }
  if (isPR) { try { document.documentElement.classList.add("is-pr"); } catch (e) { } }
  // Premiere'de sekme adı / açıklama / ipucu
  if (isPR && I) {
    ["tr", "en"].forEach((lg) => {
      const L = I[lg], P = L.prl; if (!P) return;
      L.tabs.loc = P.tab; L.tabSub.loc = P.sub; L.hint.loc = P.hint; L.prLoc = P.note; L.dragLoc = P.drag; Object.assign(L.secs, P.secs);
    });
  }

  // ---------------- Çizim ----------------
  // Birimler 3D Konum önizlemesiyle (160 x 90 görünüm) aynı; U birimi = (kısa kenar / 1080) * 5.2 px
  const SIZE = { s: 0.7, m: 1, l: 1.4 };
  const fam = () => {
    let f = "";
    try { f = getComputedStyle(document.documentElement).getPropertyValue("--fp").trim() || getComputedStyle(document.documentElement).getPropertyValue("--fb").trim(); } catch (e) { } // v5.3: Hakimi
    return f || '"Hakimi", "Segoe UI", sans-serif';
  };
  function rgba(hex, a) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "")); if (!m) return `rgba(255,255,255,${a})`;
    const n = parseInt(m[1], 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }
  function draw(g, p, o) {
    const W = o.W || 1920, H = o.H || 1080, k = Math.min(W, H) / 1080 * 5.2 * (o.size || 1);
    const acc = o.color || "#ACDB3C", bx = o.box || "#111212", ink = o.ink || "#F4F7EC";
    const F = fam(), font = (sz, w) => `${w || 800} ${sz}px ${F}`;
    const L = String(o.label || "").slice(0, 40), Sb = String(o.sub || "").slice(0, 40);
    g.save(); g.clearRect(0, 0, W, H); g.translate(W / 2, H / 2); g.scale(k, k);
    g.lineJoin = "round"; g.lineCap = "round";
    const shadow = (on) => { g.shadowColor = on ? "rgba(0,0,0,.38)" : "transparent"; g.shadowBlur = on ? 1.4 * k : 0; g.shadowOffsetY = on ? 0.35 * k : 0; };
    const tw = (s, sz, w) => { g.font = font(sz, w); return g.measureText(s).width; };
    const rr = (x, y, w, h, r) => { r = Math.min(r, h / 2, w / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    const circ = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); };
    const ell = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); };
    const line = (pts, col, w) => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
    const text = (s, x, y, sz, col, al, w, st) => {
      g.font = font(sz, w); g.textAlign = al || "center"; g.textBaseline = "alphabetic";
      if (st) { g.lineWidth = st; g.strokeStyle = rgba(bx, 0.55); g.strokeText(s, x, y); }
      g.fillStyle = col; g.fillText(s, x, y);
    };
    // Kutu ölçüsü / çizimi (x, y = kutu merkezi)
    const bsz = (s, fs, b) => { const w = tw(s, fs) + (b.px || 8), h = fs + (b.py || 5); return { w, h }; };
    const box = (x, y, s, fs, b) => {
      const m = bsz(s, fs, b), r = b.pill ? m.h / 2 : (b.r || 1.4);
      shadow(true); rr(x - m.w / 2, y - m.h / 2, m.w, m.h, r);
      if (b.acc) { g.fillStyle = acc; g.fill(); } else { g.fillStyle = rgba(bx, 0.94); g.fill(); }
      shadow(false);
      if (b.stroke) { g.lineWidth = 0.6; g.strokeStyle = acc; g.stroke(); }
      if (b.bar) { g.fillStyle = acc; g.fillRect(x - m.w / 2, y + m.h / 2 - 1.4, m.w, 1.4); }
      text(s, x, y + fs * 0.36, fs, b.acc ? bx : ink);
      return m;
    };
    const halo = () => { ell(0, 0, 9, 3); g.fillStyle = rgba(acc, 0.3); g.fill(); g.lineWidth = 0.5; g.strokeStyle = rgba(acc, 0.85); g.stroke(); };
    const lbAbove = (top) => { if (L) { shadow(true); text(L, 0, top - 3, 6.5, ink, "center", 800, 1); shadow(false); } };

    switch (p.pv) {
      case "pin":
        halo(); shadow(true);
        g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-6, -9, -8, -12, -8, -17); g.arc(0, -17, 8, Math.PI, 0); g.bezierCurveTo(8, -12, 6, -9, 0, 0); g.closePath();
        g.fillStyle = acc; g.fill(); shadow(false); circ(0, -17, 3); g.fillStyle = bx; g.fill(); lbAbove(-26); break;
      case "radar":
        [[1.5, 0.75], [2.15, 0.45], [2.8, 0.22]].forEach((r) => { ell(0, 0, 8 * r[0], 2.7 * r[0]); g.lineWidth = 0.6; g.strokeStyle = rgba(acc, r[1]); g.stroke(); });
        halo(); shadow(true); circ(0, -3, 3.2); g.fillStyle = acc; g.fill(); shadow(false); g.lineWidth = 0.8; g.strokeStyle = ink; g.stroke(); lbAbove(-9); break;
      case "flag":
        halo(); shadow(true); line([[0, 0], [0, -28]], ink, 1.3);
        g.beginPath(); g.moveTo(0.5, -28); g.lineTo(17, -24.5); g.lineTo(0.5, -18.5); g.closePath(); g.fillStyle = acc; g.fill(); shadow(false); lbAbove(-31); break;
      case "round":
        halo(); shadow(true); line([[0, -1], [0, -15]], ink, 1.3); circ(0, -23, 8.5); g.fillStyle = acc; g.fill(); shadow(false);
        g.lineWidth = 1.2; g.strokeStyle = ink; g.stroke(); circ(0, -23, 3.4); g.fillStyle = bx; g.fill(); lbAbove(-33); break;
      case "callout": {
        const dir = o.dir || p.def || "right", mo = { px: 9, py: 5, stroke: true }, so = { px: 7, py: 4, acc: true };
        const m = bsz(L, 7, mo), sb = Sb ? bsz(Sb, 5.5, so) : null;
        let ln, mx, my, sx = 0, sy = 0;
        if (dir === "center") {
          const bottom = -28; ln = [[0, -2], [0, bottom]];
          if (sb) { sy = bottom - sb.h / 2; my = sy - sb.h / 2 - 2.5 - m.h / 2; } else { my = bottom - m.h / 2; }
          mx = 0;
        } else {
          const s = dir === "left" ? -1 : 1, ex = 26 * s; ln = [[2 * s, -2], [16 * s, -20], [ex, -20]];
          mx = ex + s * m.w / 2; my = -20; sx = ex + s * (sb ? sb.w / 2 : 0); sy = my + m.h / 2 + 2.5 + (sb ? sb.h / 2 : 0);
        }
        circ(0, 0, 4.5); g.lineWidth = 0.7; g.strokeStyle = rgba(acc, 0.75); g.stroke();
        shadow(true); circ(0, 0, 2.4); g.fillStyle = acc; g.fill(); line(ln, acc, 1); shadow(false);
        box(mx, my, L, 7, mo); if (sb) box(sx, sy, Sb, 5.5, so);
        break;
      }
      case "label3d":
        shadow(true); circ(0, 0, 2); g.fillStyle = acc; g.fill(); line([[0, -1], [0, -16]], ink, 0.9);
        if (Sb) text(Sb, 0, -19, 5, acc, "center", 800, 0.8);
        text(L, 0, Sb ? -26 : -20, 10, ink, "center", 800, 1.5); shadow(false); break;
      case "box3d": case "pill3d": {
        const pill = p.pv === "pill3d", so = { px: 7, py: 3, acc: true, pill }, mo = { px: pill ? 12 : 9, py: 5, stroke: pill, bar: !pill, pill };
        const sb = Sb ? bsz(Sb, 5.5, so) : null, top = sb ? -18 - sb.h - 2 : -18;
        shadow(true); circ(0, 0, 2); g.fillStyle = acc; g.fill(); line([[0, -1], [0, -17]], ink, 0.9); shadow(false);
        box(0, top - 6.5, L, 8, mo); if (sb) box(0, -18 - 3.5, Sb, 5.5, so);
        break;
      }
      case "title3d": {
        const w = Math.max(tw(L, 7.5), Sb ? tw(Sb, 5) : 0) + 14, h = Sb ? 22 : 15, y0 = -18 - h;
        shadow(true); circ(0, 0, 2); g.fillStyle = acc; g.fill(); line([[0, -1], [0, -17]], ink, 0.9);
        rr(-w / 2, y0, w, h, 1.5); g.fillStyle = rgba(bx, 0.94); g.fill(); shadow(false);
        g.fillStyle = acc; g.fillRect(-w / 2, y0, 2, h);
        text(L, -w / 2 + 6, y0 + 9.5, 7.5, ink, "left"); if (Sb) text(Sb, -w / 2 + 6, y0 + 17.5, 5, acc, "left");
        break;
      }
      case "groundtext": case "standtext": {
        const st = o.dir || p.def || "fill", ground = p.pv === "groundtext", s = L.slice(0, ground ? 18 : 14), sz = ground ? 15 : 17;
        g.save();
        if (ground) { g.scale(1, 0.42); g.transform(1, 0, Math.tan(-28 * Math.PI / 180), 1, 0, 0); }
        else { halo(); g.transform(1, Math.tan(-6 * Math.PI / 180), 0, 1, 0, 0); }
        g.font = font(sz, 800); g.textAlign = "center"; const y = ground ? 5 : -6;
        if (st === "outline") { g.lineWidth = 0.8; g.strokeStyle = acc; g.strokeText(s, 0, y); }
        else if (st === "glow") { g.shadowColor = acc; [5 * k, 2 * k].forEach((b) => { g.shadowBlur = b; g.fillStyle = ink; g.fillText(s, 0, y); }); }
        else { shadow(true); g.fillStyle = ink; g.fillText(s, 0, y); }
        g.restore(); break;
      }
      case "ms3": {
        const m = /^\s*(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(L), en = o.lang === "en";
        const val = m ? m[1] : String(p.to), u = m && m[2] ? m[2] : ((en && p.unitEn) || p.unit || "");
        const head = (x, y, rot) => { g.save(); g.translate(x, y); g.rotate(rot * Math.PI / 180); line([[-2.2, 2.2], [0, 0], [2.2, 2.2]], acc, 1); g.restore(); };
        const capDef = p.ms === "height" ? (en ? "HEIGHT" : "YÜKSEKLİK") : p.ms === "area" ? ((I && I[en ? "en" : "tr"].prl.areaCap) || "") : "";
        const cap = (Sb || capDef).toUpperCase();
        if (p.ms === "height") {
          const t = -44;
          ell(0, 0, 7, 2.2); g.fillStyle = rgba(acc, 0.25); g.fill(); g.lineWidth = 0.5; g.strokeStyle = acc; g.stroke();
          shadow(true); line([[-5, 0], [5, 0]], acc, 1); line([[0, 0], [0, t]], acc, 1.1); line([[-3.5, t], [3.5, t]], acc, 1); head(0, t, 0); head(0, 0, 180);
          g.font = font(7, 900); const vw = g.measureText(val).width;
          text(val, 5, t + 4, 7, ink, "left", 900, 1); text(u, 6 + vw, t + 4, 4.2, acc, "left", 800, 0.8);
          if (cap) text(cap, 5, t + 9.5, 3.2, acc, "left", 800, 0.6);
          shadow(false);
        } else {
          const bxX = 27.5, vw = tw(val, 7, 900), uw = tw(u, 4.2, 800), cw = cap ? tw(cap, 3.2, 800) : 0;
          const bw = Math.max(vw + uw + 1, cw) + 9, bh = cap ? 19 : 15, by = -14 - bh / 2 - (cap ? 2 : 0);
          circ(0, 0, 3); g.lineWidth = 0.6; g.strokeStyle = rgba(acc, 0.75); g.stroke(); circ(0, 0, 1.3); g.fillStyle = acc; g.fill();
          shadow(true); line([[4, -2.4], [bxX - 1.5, -14]], acc, 1); head(4, -2.4, -60);
          rr(bxX, by, bw, bh, 0.8); g.fillStyle = rgba(bx, 0.92); g.fill(); shadow(false);
          g.fillStyle = acc; g.fillRect(bxX, by, 1.2, bh);
          if (cap) text(cap, bxX + 4.5, by + 5.6, 3.2, acc, "left", 800);
          text(val, bxX + 4.5, by + bh - 4.4, 7, ink, "left", 900); text(u, bxX + 5.5 + vw, by + bh - 4.4, 4.2, acc, "left", 800);
        }
        break;
      }
      default: break;
    }
    g.restore();
  }
  function render(p, o) {
    const c = document.createElement("canvas"); c.width = o.W || 1920; c.height = o.H || 1080;
    draw(c.getContext("2d"), p, o); return c;
  }

  // ---------------- Diske yaz + host'a hazırla ----------------
  function writePNG(path, canvas) {
    const b64 = canvas.toDataURL("image/png").split(",")[1];
    try {
      const C = root.cep;
      if (C && C.fs && C.fs.writeFile) { const r = C.fs.writeFile(path, b64, C.encoding.Base64); if (!r || r.err === 0) return true; }
    } catch (e) { }
    try {
      const req = root.require || (typeof require === "function" ? require : null);
      if (req) { req("fs").writeFileSync(path, req("buffer").Buffer.from(b64, "base64")); return true; }
    } catch (e) { }
    return false;
  }
  async function fontsReady() {
    try { const F = fam().split(",")[0].trim(); await Promise.all([document.fonts.load(`800 40px ${F}`), document.fonts.load(`900 40px ${F}`)]); } catch (e) { }
  }
  // P: main.js payload ("loc"). Dönüş: { png } ya da { err: "ERR|KOD|ayrıntı" }
  async function prep(P, evalScript) {
    const p = (K.loc || []).find((x) => x.id === P.id);
    if (!p || !ok(p)) return { err: "ERR|AE_ONLY|" };
    const r = String(await evalScript("Moraj.info()") || "");
    if (!/^OK\|/.test(r)) return { err: r || "ERR|NOHOST|" };
    let I2; try { I2 = JSON.parse(r.slice(3)); } catch (e) { return { err: "ERR|EX|" + r }; }
    await fontsReady();
    const cv = render(p, Object.assign({}, P, { W: I2.w, H: I2.h, size: P.prSize || 1 }));
    const d = new Date(), z = (n) => String(n).padStart(2, "0");
    const path = `${I2.dir}/FLUX_${p.id}_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}_${Math.floor(Math.random() * 1e4)}.png`;
    if (!writePNG(path, cv)) return { err: "ERR|LOC_WRITE|" + path };
    return { png: path };
  }

  root.PRLOC = { isPR, ok, draw, render, prep, writePNG };
})(window);
