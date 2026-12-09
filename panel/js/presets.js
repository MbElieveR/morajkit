/* Moraj v3.5 - efekt listesi ve tempo tabloları
 * Buradaki süreler hem önizlemeyi hem de AE/Premiere'e uygulanan animasyonu belirler (birebir aynı).
 */
window.MORAJ = {
  // Yazı temposu: cd = harf başı süre, st = harfler arası gecikme, ld = blok animasyon süresi,
  // td = daktilo harf süresi, title = sinematik açılış, gd = glitch
  textPace: {
    soft:   { cd: 1.0,  st: 0.06,  ld: 1.4,  td: 0.09,  title: 2.6, gd: 0.8,  strong: false },
    medium: { cd: 0.65, st: 0.04,  ld: 0.95, td: 0.06,  title: 1.8, gd: 0.6,  strong: false },
    strong: { cd: 0.4,  st: 0.025, ld: 0.55, td: 0.035, title: 1.1, gd: 0.42, strong: true }
  },
  camPace: {
    soft:   { power: 1, dur: 0.9,  spinDur: 2.2 },
    medium: { power: 2, dur: 0.6,  spinDur: 1.5 },
    strong: { power: 3, dur: 0.4,  spinDur: 0.95 }
  },
  transPace: {
    soft:   { dur: 1.0,  blur: 120 },
    medium: { dur: 0.7,  blur: 180 },
    strong: { dur: 0.45, blur: 250 }
  },
  ease: {
    soft: "cubic-bezier(.33,0,.2,1)",
    medium: "cubic-bezier(.33,0,.2,1)",
    strong: "cubic-bezier(.2,0,.1,1)"
  },

  // Sinematik yazılar: hem önizleme hem AE/Premiere aynı tanımı kullanır.
  // T = süre (tempo tablosundan), k = özellik, i = giriş [oran, değer], o = çıkış, ob = Giriş+Çıkış'ta çıkış, e = yumuşatma
  // değerler: scale = çarpan, opacity = 0..1, blur = px (1080p), tint = 0..100 karanlık, sweep = yazı genişliği oranı
  cine: {
    approach: { T: (p) => p.title * 1.6, mblur: false, tracks: [
      { k: "scale",   e: "glide", i: [[0, 0.72], [1, 1]],            o: [[0, 1], [1, 1.6]], eo: "accel" },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.4, 1]],             o: [[0, 1], [0.55, 1], [1, 0]] },
      { k: "blur",    e: "easy",  i: [[0, 14], [0.5, 0]],            o: [[0, 0], [0.5, 0], [1, 22]] } ] },
    grow: { T: (p) => p.ld * 1.5, mblur: true, tracks: [
      { k: "scale",   e: "kinStrong", i: [[0, 0.45], [1, 1]],        o: [[0, 1], [1, 1.8]], ob: [[0, 1.05], [1, 1.9]], eo: "accel" },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.35, 1]],            o: [[0, 1], [0.6, 1], [1, 0]] },
      { k: "blur",    e: "easy",  i: [[0, 24], [0.55, 0]],           o: [[0, 0], [0.45, 0], [1, 30]] } ] },
    shadow: { T: (p) => p.title * 1.2, tracks: [
      { k: "tint",    e: "easy",  i: [[0, 100], [0.8, 0]],           o: [[0, 0], [0.2, 0], [1, 100]] },
      { k: "blur",    e: "easy",  i: [[0, 30], [0.6, 0]],            o: [[0, 0], [0.4, 0], [1, 30]] },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.45, 1]],            o: [[0, 1], [0.55, 1], [1, 0]] },
      { k: "scale",   e: "decel", i: [[0, 1.06], [1, 1]],            o: [[0, 1], [1, 1.04]], eo: "accel" } ] },
    rack: { T: (p) => p.ld * 1.4, tracks: [
      { k: "blur",    e: "easy",  i: [[0, 36], [0.55, 0], [0.75, 7], [1, 0]], o: [[0, 0], [0.25, 7], [0.45, 0], [1, 36]] },
      { k: "scale",   e: "decel", i: [[0, 1.1], [1, 1]],             o: [[0, 1], [1, 1.1]], eo: "accel" },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.35, 1]],            o: [[0, 1], [0.65, 1], [1, 0]] } ] },
    sweep: { T: (p) => p.title * 1.1, tracks: [
      { k: "opacity", e: "easy",  i: [[0, 0], [0.3, 1]],             o: [[0, 1], [0.7, 1], [1, 0]] },
      { k: "blur",    e: "easy",  i: [[0, 10], [0.3, 0]],            o: [[0, 0], [0.7, 0], [1, 10]] },
      { k: "sweep",   e: "easy",  i: [[0.15, -0.3], [1, 1.3]],       o: [[0, -0.3], [0.85, 1.3]] } ] },
    echo: { T: (p) => p.ld * 1.2, echo: true, tracks: [
      { k: "tscale",   e: "decel", i: [[0, 3.2], [1, 1]],            o: [[0, 1], [1, 3.2]], eo: "accel" },
      { k: "topacity", e: "easy",  i: [[0, 0], [0.25, 1]],           o: [[0, 1], [0.75, 1], [1, 0]] } ] },
    // y = yazı yüksekliği oranında dikey kayma, rot = derece, flash = 0..1 beyaz parlama
    rise: { T: (p) => p.ld * 1.3, tracks: [
      { k: "y",       e: "glide", i: [[0, 0.7], [1, 0]],             o: [[0, 0], [1, -0.5]], eo: "accel" },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.45, 1]],            o: [[0, 1], [0.5, 1], [1, 0]] },
      { k: "blur",    e: "easy",  i: [[0, 16], [0.6, 0]],            o: [[0, 0], [0.5, 0], [1, 16]] } ] },
    tilt: { T: (p) => p.ld * 1.4, tracks: [
      { k: "rot",     e: "glide", i: [[0, -9], [1, 0]],              o: [[0, 0], [1, 7]], eo: "accel" },
      { k: "scale",   e: "glide", i: [[0, 1.18], [1, 1]],            o: [[0, 1], [1, 1.15]], eo: "accel" },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.4, 1]],             o: [[0, 1], [0.55, 1], [1, 0]] },
      { k: "blur",    e: "easy",  i: [[0, 20], [0.55, 0]],           o: [[0, 0], [0.45, 0], [1, 20]] } ] },
    flash: { T: (p) => p.ld * 1.1, tracks: [
      { k: "flash",   e: "decel", i: [[0, 1], [0.12, 1], [0.6, 0]],  o: [[0, 0], [0.6, 0], [0.88, 1]], eo: "accel" },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.1, 1]],             o: [[0, 1], [0.88, 1], [1, 0]] },
      { k: "scale",   e: "decel", i: [[0, 1.08], [1, 1]],            o: [[0, 1], [1, 1.06]], eo: "accel" },
      { k: "blur",    e: "easy",  i: [[0, 12], [0.4, 0]],            o: [[0, 0], [0.6, 0], [1, 12]] } ] },
    // v3.5: x = yazı yüksekliği oranında yatay kayma
    slide: { T: (p) => p.ld * 1.3, mblur: true, tracks: [
      { k: "x",       e: "glide", i: [[0, -1.1], [1, 0]],            o: [[0, 0], [1, 1.1]], eo: "accel" },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.4, 1]],             o: [[0, 1], [0.6, 1], [1, 0]] },
      { k: "blur",    e: "easy",  i: [[0, 22], [0.6, 0]],            o: [[0, 0], [0.4, 0], [1, 22]] } ] },
    flicker: { T: (p) => p.ld * 1.2, tracks: [
      { k: "opacity", e: "linear", i: [[0, 0], [0.08, 0.9], [0.14, 0.1], [0.24, 1], [0.3, 0.25], [0.42, 1], [0.48, 0.6], [0.56, 1]], o: [[0, 1], [0.44, 1], [0.5, 0.3], [0.6, 1], [0.7, 0.1], [0.78, 0.8], [0.86, 0], [1, 0]] },
      { k: "flash",   e: "decel", i: [[0.2, 0], [0.26, 0.45], [0.6, 0]], o: [[0, 0], [1, 0]] } ] },
    focus: { T: (p) => p.title * 1.15, tracks: [
      { k: "scale",   e: "glide", i: [[0, 1.4], [1, 1]],             o: [[0, 1], [1, 0.85]], eo: "accel" },
      { k: "blur",    e: "easy",  i: [[0, 45], [0.7, 0]],            o: [[0, 0], [0.3, 0], [1, 40]] },
      { k: "tint",    e: "easy",  i: [[0, 70], [0.75, 0]],           o: [[0, 0], [0.25, 0], [1, 70]] },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.45, 1]],            o: [[0, 1], [0.55, 1], [1, 0]] } ] },
    drift: { T: (p) => p.title * 1.4, tracks: [
      { k: "y",       e: "glide", i: [[0, 0.28], [1, 0]],            o: [[0, 0], [1, -0.28]], eo: "easy" },
      { k: "scale",   e: "glide", i: [[0, 0.93], [1, 1]],            o: [[0, 1], [1, 1.05]], eo: "easy" },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.55, 1]],            o: [[0, 1], [0.45, 1], [1, 0]] },
      { k: "blur",    e: "easy",  i: [[0, 8], [0.6, 0]],             o: [[0, 0], [0.4, 0], [1, 8]] } ] },
    slam: { T: (p) => p.ld * 0.9, mblur: true, tracks: [
      { k: "scale",   e: "kinStrong", i: [[0, 2.4], [0.55, 0.96], [1, 1]], o: [[0, 1], [1, 2.2]], eo: "accel" },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.15, 1]],            o: [[0, 1], [0.6, 1], [1, 0]] },
      { k: "blur",    e: "easy",  i: [[0, 26], [0.45, 0]],           o: [[0, 0], [1, 26]] },
      { k: "flash",   e: "decel", i: [[0.5, 0], [0.56, 0.6], [1, 0]], o: [[0, 0], [1, 0]] } ] }
  },
  // AE etki (influence) değerleri -> CSS eğrisi (host.jsx AE.INF ile aynı)
  inf: { kin: [33, 80], kinStrong: [20, 90], decel: [null, 85], accel: [85, null], easy: [33, 33], linear: [null, null], glide: [12, 75] },

  text: [
    { sec: "char", id: "fade_up",     tr: "Yukarı Süzül",    en: "Fade Up",        pv: "fadeUp" },
    { sec: "char", id: "blur_in",     tr: "Bulanık Giriş",   en: "Blur In",        pv: "blurIn" },
    { sec: "char", id: "pop",         tr: "Zıpla",           en: "Pop",            pv: "pop" },
    { sec: "char", id: "drop_in",     tr: "Düşüş",           en: "Drop In",        pv: "drop" },
    { sec: "char", id: "spin_in",     tr: "Dönerek Gel",     en: "Spin In",        pv: "spin" },
    { sec: "char", id: "mask_reveal", tr: "Maske Açılımı",   en: "Mask Reveal",    pv: "mask" },
    { sec: "char", id: "random",      tr: "Rastgele",        en: "Random Reveal",  pv: "random" },
    { sec: "char", id: "typewriter",  tr: "Daktilo",         en: "Typewriter",     pv: "type" },
    { sec: "char", id: "word_slide",  tr: "Kelime Kelime",   en: "Word by Word",   pv: "word", text: "Yeni Sezon" },
    { sec: "char", id: "rise_line",   tr: "Satır Satır",     en: "Line by Line",   pv: "line", text: "Yeni|Sezon" },
    { sec: "cine", id: "approach",    tr: "Kameraya Yaklaşan", en: "Toward Camera",  cine: "approach", isNew: true },
    { sec: "cine", id: "grow",        tr: "Büyüyerek Gel",   en: "Grow",           cine: "grow", isNew: true },
    { sec: "cine", id: "shadow_reveal", tr: "Gölgeden Doğan", en: "From the Shadows", cine: "shadow", isNew: true },
    { sec: "cine", id: "rack_focus",  tr: "Odak Çekme",      en: "Rack Focus",     cine: "rack", isNew: true },
    { sec: "cine", id: "light_sweep", tr: "Işık Süzmesi",    en: "Light Sweep",    cine: "sweep", isNew: true },
    { sec: "cine", id: "echo_zoom",   tr: "Yankı Zoom",      en: "Echo Zoom",      cine: "echo", isNew: true, textOnly: true },
    { sec: "cine", id: "rise_up",     tr: "Yükselerek Gel",  en: "Rise Up",        cine: "rise", isNew: true },
    { sec: "cine", id: "tilt_in",     tr: "Eğilerek Gel",    en: "Tilt In",        cine: "tilt", isNew: true },
    { sec: "cine", id: "flash_in",    tr: "Flaş Giriş",      en: "Flash In",       cine: "flash", isNew: true },
    { sec: "cine", id: "slam_in",     tr: "Güçlü Vuruş",     en: "Slam",           cine: "slam", isNew: true },
    { sec: "cine", id: "slide_in",    tr: "Sinematik Kayma",  en: "Cinematic Slide", cine: "slide", isNew: true },
    { sec: "cine", id: "flicker_in",  tr: "Neon Yanış",       en: "Neon Flicker",   cine: "flicker", isNew: true },
    { sec: "cine", id: "focus_in",    tr: "Derin Odak",       en: "Deep Focus",     cine: "focus", isNew: true },
    { sec: "cine", id: "drift_in",    tr: "Süzülen Başlık",   en: "Drifting Title", cine: "drift", isNew: true },
    { sec: "cine", id: "cine_title",  tr: "Sinematik Açılış", en: "Cinematic Title", pv: "title" },
    { sec: "block", id: "cine_zoom",  tr: "Sinematik Zoom",  en: "Cinematic Zoom", pv: "cineZoom" },
    { sec: "block", id: "tracking",   tr: "Harf Açılımı",    en: "Tracking In",    pv: "tracking" },
    { sec: "block", id: "swift_slide", tr: "Hızlı Kayma",    en: "Swift Slide",    pv: "swift" },
    { sec: "block", id: "glitch",     tr: "Glitch",          en: "Glitch",         pv: "glitch" }
  ],
  camera: [
    { sec: "move", id: "push_in",     tr: "Yakınlaş",        en: "Push In",        pv: "push" },
    { sec: "move", id: "pull_out",    tr: "Uzaklaş",         en: "Pull Out",       pv: "pull" },
    { sec: "move", id: "drift_left",  tr: "Sola Kay",        en: "Drift Left",     pv: "driftL" },
    { sec: "move", id: "drift_right", tr: "Sağa Kay",        en: "Drift Right",    pv: "driftR" },
    { sec: "move", id: "ken_burns",   tr: "Ken Burns",       en: "Ken Burns",      pv: "kenburns" },
    { sec: "move", id: "handheld",    tr: "El Kamerası",     en: "Handheld",       pv: "handheld" },
    { sec: "move", id: "impact",      tr: "Darbe Sarsıntısı", en: "Impact Shake",  pv: "impact" }
  ],
  trans: [
    { sec: "move", id: "whip_left",  tr: "Whip Pan Sola",   en: "Whip Pan Left",  pv: "wl", snd: "swoosh_fast" },
    { sec: "move", id: "whip_right", tr: "Whip Pan Sağa",   en: "Whip Pan Right", pv: "wr", snd: "swoosh_fast" },
    { sec: "move", id: "whip_up",    tr: "Whip Yukarı",     en: "Whip Up",        pv: "wu", snd: "swoosh_fast" },
    { sec: "move", id: "whip_down",  tr: "Whip Aşağı",      en: "Whip Down",      pv: "wd", snd: "swoosh_fast" },
    { sec: "move", id: "zoom",       tr: "Zoom Geçiş",      en: "Zoom Through",   pv: "zm", snd: "lic_whoosh_rise" },
    { sec: "move", id: "spin",       tr: "Spin Geçiş",      en: "Spin",           pv: "sp", snd: "swoosh_fast" },
    { sec: "dyn", id: "blur_punch",       tr: "Blur Punch",     en: "Blur Punch",     pv: "bPunch", isNew: true, snd: "lic_deep_whoosh" },
    { sec: "dyn", id: "blur_slide_left",  tr: "Blur Kayma ←",   en: "Blur Slide ←",   pv: "bSlideL", isNew: true, snd: "lic_swipe_1" },
    { sec: "dyn", id: "blur_slide_right", tr: "Blur Kayma →",   en: "Blur Slide →",   pv: "bSlideR", isNew: true, snd: "lic_swipe_2" },
    { sec: "dyn", id: "blur_swing",       tr: "Blur Salınım",   en: "Blur Swing",     pv: "bSwing", isNew: true, snd: "lic_swipe_3" },
    { sec: "dyn", id: "blur_shake",       tr: "Blur Sarsıntı",  en: "Blur Shake",     pv: "bShake", isNew: true, snd: "lic_deep_whoosh" },
    { sec: "dyn", id: "spin360_cw",  tr: "360° Dönüş ↻",    en: "360° Spin ↻",    pv: "s360 cw", isNew: true, snd: "swoosh_fast" },
    { sec: "dyn", id: "spin360_ccw", tr: "360° Dönüş ↺",    en: "360° Spin ↺",    pv: "s360 ccw", isNew: true, snd: "swoosh_fast" },
    { sec: "dyn", id: "whip_zoom",   tr: "Whip Zoom",       en: "Whip Zoom",      pv: "whipIn", isNew: true, snd: "lic_whoosh_rise" },
    { sec: "dyn", id: "spin_zoom",   tr: "Dönerek Zoom",    en: "Spin Zoom",      pv: "spinZoom", isNew: true, snd: "lic_whoosh_rise" },
    { sec: "wipe", id: "wipe_left",   tr: "Wipe Sola",       en: "Wipe Left",      wipe: "lin", dir: -1, isNew: true },
    { sec: "wipe", id: "wipe_right",  tr: "Wipe Sağa",       en: "Wipe Right",     wipe: "lin", dir: 1, isNew: true },
    { sec: "wipe", id: "fluid_wipe",  tr: "Akışkan Wipe",    en: "Fluid Wipe",     wipe: "fluid", isNew: true },
    { sec: "wipe", id: "grunge_wipe", tr: "Grunge Wipe",     en: "Grunge Wipe",    wipe: "grunge", isNew: true },
    { sec: "wipe", id: "clock_wipe",  tr: "Saat Wipe",       en: "Clock Wipe",     wipe: "clock", isNew: true },
    { sec: "wipe", id: "blinds",      tr: "Jaluzi",          en: "Venetian Blinds", wipe: "blinds", isNew: true }
  ],
  // 3D Konum (yalnızca After Effects): hedef = takip null'ları
  loc: [
    { sec: "point", id: "pin",       tr: "Konum Pini",     en: "Location Pin",  pv: "pin" },
    { sec: "point", id: "pin_radar", tr: "Radar Nokta",    en: "Radar Dot",     pv: "radar", isNew: true },
    { sec: "point", id: "pin_flag",  tr: "Bayrak",         en: "Flag",          pv: "flag", isNew: true },
    { sec: "point", id: "pin_round", tr: "Yuvarlak Pin",   en: "Round Pin",     pv: "round", isNew: true },
    { sec: "point", id: "callout",   tr: "Bilgi Etiketi",  en: "Callout",       pv: "callout", vars: ["left", "center", "right"], def: "right" },
    { sec: "text3d", id: "label3d",  tr: "3D Yazı",        en: "3D Label",      pv: "label3d" },
    { sec: "text3d", id: "box3d",    tr: "Kutulu Yazı",    en: "Boxed Label",   pv: "box3d", isNew: true },
    { sec: "text3d", id: "pill3d",   tr: "Hap Etiket",     en: "Pill Tag",      pv: "pill3d", isNew: true },
    { sec: "text3d", id: "title3d",  tr: "Başlık Kartı",   en: "Title Card",    pv: "title3d" },
    { sec: "text3d", id: "road_text",   tr: "Yola Yazı",     en: "Text on Road",   pv: "roadtext", vars: ["fill", "outline", "glow"], def: "fill", isNew: true },
    { sec: "text3d", id: "ground_text", tr: "Zemin Yazısı",  en: "Ground Text",    pv: "groundtext", vars: ["fill", "outline", "glow"], def: "fill", isNew: true },
    { sec: "text3d", id: "stand_text",  tr: "Dev 3D Yazı",   en: "Giant 3D Text",  pv: "standtext", vars: ["fill", "outline", "glow"], def: "glow", isNew: true },
    { sec: "line",  id: "plot",      tr: "Arsa Sınırı",    en: "Plot Outline",  pv: "plot", area: 3 },
    { sec: "line",  id: "fill",      tr: "Alan Dolgu",     en: "Area Fill",     pv: "fill", area: 3, isNew: true },
    { sec: "line",  id: "circle",    tr: "Çember Alan",    en: "Circle Area",   pv: "circle", area: 2, isNew: true },
    { sec: "line",  id: "dashed",    tr: "Kesikli Sınır",  en: "Dashed Border", pv: "dashed", area: 3, isNew: true },
    { sec: "road",  id: "road_glow",    tr: "Parlak Çizgi", en: "Glow Line", pv: "rglow", vars: ["plain", "named"], def: "plain", isNew: true },
    { sec: "road",  id: "road_nav",     tr: "Navigasyon",   en: "Navigation",     pv: "rnav",  vars: ["plain", "named"], def: "plain", isNew: true },
    { sec: "road",  id: "road_highway", tr: "Otoyol",       en: "Highway",        pv: "rhwy",  vars: ["plain", "named"], def: "named", isNew: true },
    { sec: "road",  id: "road_traffic", tr: "Akan Trafik",  en: "Traffic Flow",   pv: "rtraf", vars: ["plain", "named"], def: "plain", isNew: true },
    { sec: "road",  id: "saber",        tr: "Neon Çizgi",   en: "Neon Line",      pv: "saber", vars: ["plain", "named"], def: "plain" },
    { sec: "road",  id: "flow",         tr: "Işık Akışı",   en: "Light Flow",     pv: "flow",  vars: ["plain", "named"], def: "plain" }
  ],
  locSize: { s: 0.6, m: 1, l: 1.6 },
  // Arka planlar (After Effects): renkler Renk 1 / 2 / 3
  bg: [
    { sec: "soft", id: "bg_mood",    tr: "Mood Işık",          en: "Mood Lighting",   pv: "mood", isNew: true },
    { sec: "soft", id: "bg_aurora",  tr: "Aurora",             en: "Aurora",          pv: "aurora", isNew: true },
    { sec: "soft", id: "bg_pastel",  tr: "Pastel Gradyan",     en: "Pastel Gradient", pv: "pastel", isNew: true },
    { sec: "soft", id: "bg_bokeh",   tr: "Bokeh Işıklar",      en: "Bokeh Lights",    pv: "bokeh", isNew: true },
    { sec: "toon", id: "bg_rays",    tr: "Çizgi Film Işınları", en: "Cartoon Rays",   pv: "rays", isNew: true },
    { sec: "toon", id: "bg_dots",    tr: "Pop Noktalar",       en: "Pop Dots",        pv: "dots", isNew: true },
    { sec: "toon", id: "bg_stripes", tr: "Çizgili",            en: "Stripes",         pv: "stripes", isNew: true },
    { sec: "toon", id: "bg_hand",    tr: "El Çizimi",          en: "Hand Drawn",      pv: "hand", isNew: true },
    { sec: "digi", id: "bg_glitch",  tr: "Glitch",             en: "Glitch",          pv: "glitch", isNew: true },
    { sec: "digi", id: "bg_vhs",     tr: "VHS",                en: "VHS",             pv: "vhs", isNew: true },
    { sec: "digi", id: "bg_grid",    tr: "Retro Izgara",       en: "Retro Grid",      pv: "retrogrid", isNew: true }
  ],
  // Stiller: seçili katmanların üstüne ayar katmanı
  look: [
    { sec: "retro", id: "look_vhs",    tr: "VHS Kaset",      en: "VHS Tape",      pv: "vhs", isNew: true },
    { sec: "retro", id: "look_film",   tr: "Vintage Film",   en: "Vintage Film",  pv: "film", isNew: true },
    { sec: "retro", id: "look_glitch", tr: "Glitch",         en: "Glitch",        pv: "glitch", isNew: true },
    { sec: "retro", id: "look_pixel",  tr: "Dijital Piksel", en: "Digital Pixel", pv: "pixel", isNew: true },
    { sec: "art",   id: "look_hand",   tr: "El Çizimi",      en: "Hand Drawn",    pv: "hand", isNew: true },
    { sec: "art",   id: "look_dream",  tr: "Rüya Işığı",     en: "Dreamy Light",  pv: "dream", isNew: true }
  ],
  lookPace: { soft: 1, medium: 2, strong: 3 },
  palettes: [
    { id: "moraj",  tr: "Moraj",      en: "Moraj",   c: ["#7B5CFF", "#35D6C8", "#0E1030"] },
    { id: "sunset", tr: "Gün Batımı", en: "Sunset",  c: ["#FF5D7A", "#FFC83D", "#2A0E3A"] },
    { id: "ocean",  tr: "Okyanus",    en: "Ocean",   c: ["#3DA5FF", "#35D6C8", "#06233F"] },
    { id: "neon",   tr: "Neon",       en: "Neon",    c: ["#FF3DF0", "#3DFFF2", "#0A0A1A"] },
    { id: "pastel", tr: "Pastel",     en: "Pastel",  c: ["#FFB3C7", "#B9A9E8", "#FFF4E6"] },
    { id: "nature", tr: "Doğa",       en: "Nature",  c: ["#7CE36B", "#FFC83D", "#12301C"] },
    { id: "paper",  tr: "Kağıt",      en: "Paper",   c: ["#1D1D1D", "#FF5D7A", "#F2E9D8"] },
    { id: "mono",   tr: "Siyah Beyaz", en: "Mono",   c: ["#FFFFFF", "#9A9A9A", "#111111"] }
  ]
};
