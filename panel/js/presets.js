/* FLUX v4.0 - efekt listesi ve tempo tabloları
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
    // v6 dinamik başlıklar: trk = harf aralığı (1/1000 em), skew = harf eğimi (derece); önizleme, After Effects ve hazır klip aynı veriyi okur
    slash: { T: (p) => p.ld * 1.05, mblur: true, tracks: [
      { k: "x",       e: "glide", i: [[0, -2.4], [0.72, 0.1], [1, 0]],   o: [[0, 0], [0.2, -0.12], [1, 2.6]], eo: "accel" },
      { k: "skew",    e: "easy",  i: [[0, 34], [0.6, -9], [1, 0]],       o: [[0, 0], [0.25, -8], [1, 34]] },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.22, 1]],                o: [[0, 1], [0.7, 1], [1, 0]] } ] },
    snap: { T: (p) => p.ld * 0.85, mblur: true, tracks: [
      { k: "scale",   e: "kinStrong", i: [[0, 1.75], [0.5, 0.94], [1, 1]], o: [[0, 1], [0.35, 1.08], [1, 0.2]], eo: "accel" },
      { k: "rot",     e: "kin",   i: [[0, -11], [0.5, 2.5], [1, 0]],     o: [[0, 0], [0.35, -2.5], [1, 11]], eo: "accel" },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.18, 1]],                o: [[0, 1], [0.65, 1], [1, 0]] } ] },
    gather: { T: (p) => p.title * 1.05, tracks: [
      { k: "trk",     e: "glide", i: [[0, 1400], [1, 0]],                o: [[0, 0], [1, 1400]], eo: "accel" },
      { k: "blur",    e: "easy",  i: [[0, 18], [0.7, 0]],                o: [[0, 0], [0.4, 0], [1, 18]] },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.5, 1]],                 o: [[0, 1], [0.45, 1], [1, 0]] } ] },
    unfold: { T: (p) => p.ld * 1.25, tracks: [
      { k: "trk",     e: "kin",   i: [[0, -520], [0.62, 90], [1, 0]],    o: [[0, 0], [0.3, 70], [1, -520]], eo: "accel" },
      { k: "scale",   e: "glide", i: [[0, 0.78], [1, 1]],                o: [[0, 1], [1, 0.78]], eo: "accel" },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.3, 1]],                 o: [[0, 1], [0.7, 1], [1, 0]] } ] },
    swing: { T: (p) => p.title * 1.15, mblur: true, tracks: [
      { k: "y",       e: "glide", i: [[0, -1.5], [0.45, 0]],             o: [[0, 0], [0.3, 0.12], [1, -1.6]], eo: "accel" },
      { k: "rot",     e: "easy",  i: [[0, -16], [0.34, 8], [0.62, -3.5], [0.82, 1.4], [1, 0]], o: [[0, 0], [0.3, 3], [1, -14]] },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.22, 1]],                o: [[0, 1], [0.6, 1], [1, 0]] } ] },
    pulse: { T: (p) => p.ld * 1.5, tracks: [
      { k: "flash",   e: "easy",  i: [[0, 1], [0.3, 0], [0.46, 0.75], [0.8, 0]], o: [[0, 0], [0.3, 0.85], [0.6, 0], [1, 1]] },
      { k: "scale",   e: "kin",   i: [[0, 1.12], [0.3, 1], [0.46, 1.045], [1, 1]], o: [[0, 1], [0.3, 1.045], [0.6, 1], [1, 1.12]] },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.14, 1]],                o: [[0, 1], [0.8, 1], [1, 0]] } ] },
    dive: { T: (p) => p.title * 1.0, tracks: [
      { k: "scale",   e: "glide", i: [[0, 3.6], [1, 1]],                 o: [[0, 1], [1, 3.4]], eo: "accel" },
      { k: "trk",     e: "glide", i: [[0, 420], [1, 0]],                 o: [[0, 0], [1, 420]], eo: "accel" },
      { k: "blur",    e: "easy",  i: [[0, 34], [0.65, 0]],               o: [[0, 0], [0.35, 0], [1, 34]] },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.4, 1]],                 o: [[0, 1], [0.6, 1], [1, 0]] } ] },
    glint: { T: (p) => p.title * 1.1, tracks: [
      { k: "skew",    e: "glide", i: [[0, 24], [0.55, 0]],               o: [[0, 0], [0.45, 0], [1, 24]], eo: "accel" },
      { k: "x",       e: "glide", i: [[0, -0.9], [0.55, 0]],             o: [[0, 0], [0.45, 0], [1, 0.9]], eo: "accel" },
      { k: "opacity", e: "easy",  i: [[0, 0], [0.3, 1]],                 o: [[0, 1], [0.7, 1], [1, 0]] },
      { k: "sweep",   e: "easy",  i: [[0.35, -0.3], [1, 1.3]],           o: [[0, -0.3], [0.6, 1.3]] } ] },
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
    { sec: "blade", id: "bl_slash", tr: "Eğik Giriş", en: "Slant In", cine: "slash", isNew: true, textOnly: true },
    { sec: "blade", id: "bl_snap", tr: "Sert Duruş", en: "Snap", cine: "snap", isNew: true },
    { sec: "blade", id: "bl_gather", tr: "Harfler Toplanır", en: "Gather", cine: "gather", isNew: true, textOnly: true },
    { sec: "blade", id: "bl_unfold", tr: "Harfler Açılır", en: "Unfold", cine: "unfold", isNew: true, textOnly: true },
    { sec: "blade", id: "bl_swing", tr: "Sarkaç", en: "Pendulum", cine: "swing", isNew: true },
    { sec: "blade", id: "bl_pulse", tr: "Işık Nabzı", en: "Light Pulse", cine: "pulse", isNew: true },
    { sec: "blade", id: "bl_dive", tr: "Derine Dalış", en: "Deep Dive", cine: "dive", isNew: true, textOnly: true },
    { sec: "blade", id: "bl_glint", tr: "Işıkla Parla", en: "Glint", cine: "glint", isNew: true, textOnly: true },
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
  // Şekil öğeleri (After Effects): yeni shape katmanı, kompozisyon ortasında, oynatma imlecinde başlar
  shape: [
    { sec: "arrow", id: "sh_arrow",       tr: "Ok",                en: "Arrow",            pv: "arrow", isNew: true },
    { sec: "arrow", id: "sh_arrow_curve", tr: "Kavisli Ok",        en: "Curved Arrow",     pv: "arrowCurve", isNew: true },
    { sec: "arrow", id: "sh_arrow_loop",  tr: "Döngü Ok",          en: "Loop Arrow",       pv: "arrowLoop", isNew: true },
    { sec: "arrow", id: "sh_arrow_point", tr: "İşaret Eden Ok",    en: "Pointing Arrow",   pv: "arrowPoint", isNew: true },
    { sec: "mark",  id: "sh_circle",      tr: "Daire İçine Al",    en: "Circle Around",    pv: "circle", isNew: true },
    { sec: "mark",  id: "sh_scribble",    tr: "El Çizimi Daire",   en: "Scribble Circle",  pv: "scribble", isNew: true },
    { sec: "mark",  id: "sh_box",         tr: "Kare İçine Al",     en: "Box Around",       pv: "box", isNew: true },
    { sec: "mark",  id: "sh_corners",     tr: "Köşe Çerçeve",      en: "Corner Frame",     pv: "corners", isNew: true },
    { sec: "mark",  id: "sh_underline",   tr: "Altını Çiz",        en: "Underline",        pv: "underline", isNew: true },
    { sec: "mark",  id: "sh_cross",       tr: "Üstünü Çiz",        en: "Cross Out",        pv: "cross", isNew: true },
    { sec: "ui",    id: "sh_cursor",      tr: "İmleç Tıklama",     en: "Cursor Click",     pv: "cursor", isNew: true },
    { sec: "ui",    id: "sh_subscribe",   tr: "Abone Ol Butonu",   en: "Subscribe Button", pv: "subscribe", isNew: true },
    { sec: "ui",    id: "sh_like",        tr: "Beğeni",            en: "Like",             pv: "like", isNew: true },
    { sec: "ui",    id: "sh_bell",        tr: "Bildirim Zili",     en: "Notification Bell", pv: "bell", isNew: true },
    { sec: "ui",    id: "sh_check",       tr: "Onay İşareti",      en: "Check Mark",       pv: "check", isNew: true },
    { sec: "burst", id: "sh_line",        tr: "Çizgi",             en: "Line",             pv: "line", isNew: true },
    { sec: "burst", id: "sh_burst",       tr: "Patlama",           en: "Burst",            pv: "burst", isNew: true },
    { sec: "burst", id: "sh_sparkle",     tr: "Parıltı Yıldız",    en: "Sparkle",          pv: "sparkle", isNew: true },
    { sec: "burst", id: "sh_ripple",      tr: "Halka Dalga",       en: "Ripple Rings",     pv: "ripple", isNew: true },
    { sec: "burst", id: "sh_speed",       tr: "Hız Çizgileri",     en: "Speed Lines",      pv: "speed", isNew: true },
    { sec: "burst", id: "sh_confetti",    tr: "Konfeti",           en: "Confetti",         pv: "confetti", isNew: true }
  ],
  shapePace: { soft: 1.3, medium: 1, strong: 0.75 },
  // Sayaçlar (After Effects): kendi prekompozisyonunda gelir, değerler panelden ya da Özelleştir'den değişir
  counter: [
    { sec: "num",   id: "ct_basic",     tr: "Sayaç",               en: "Counter",          pv: "basic",    from: 0, to: 38535, isNew: true },
    { sec: "num",   id: "ct_label",     tr: "Etiketli Sayaç",      en: "Labeled Counter",  pv: "label",    from: 0, to: 576, label: "GÖRÜNTÜLENME", labelEn: "VIEWS", isNew: true },
    { sec: "num",   id: "ct_price",     tr: "Fiyat",               en: "Price",            pv: "price",    from: 0, to: 99, label: "Temel Paket", labelEn: "Basic Plan", pre: "₺", preEn: "$", isNew: true },
    { sec: "num",   id: "ct_percent",   tr: "Yüzde Halkası",       en: "Percent Ring",     pv: "percent",  from: 0, to: 87, suf: "%", isNew: true },
    { sec: "num",   id: "ct_rating",    tr: "Puan",                en: "Rating",           pv: "rating",   from: 0, to: 4.6, dec: 1, isNew: true },
    { sec: "time",  id: "ct_timer",     tr: "Kronometre",          en: "Stopwatch",        pv: "timer",    from: 0, to: 5, isNew: true },
    { sec: "time",  id: "ct_countdown", tr: "Geri Sayım",          en: "Countdown",        pv: "countdown", from: 10, to: 0, isNew: true },
    { sec: "time",  id: "ct_progress",  tr: "Reklam Süre Çubuğu",  en: "Ad Timer Bar",     pv: "progress", from: 0, to: 5, label: "Sponsorlu bölüm", labelEn: "Sponsored segment", isNew: true }
  ],
  // 2D efekt elementleri (After Effects): çizgi film tarzı enerji, ateş, duman, sıvı
  fx: [
    { sec: "energy", id: "fx_lightning", tr: "Elektrik",          en: "Electric",       pv: "lightning", c: "#7FD8FF", isNew: true },
    { sec: "energy", id: "fx_bolt",      tr: "Şimşek",            en: "Lightning Bolt", pv: "bolt",      c: "#BFEFFF", isNew: true },
    { sec: "energy", id: "fx_arc",       tr: "Enerji Yayı",       en: "Energy Arc",     pv: "arc",       c: "#7FD8FF", isNew: true },
    { sec: "energy", id: "fx_dash",      tr: "Enerji Çizgileri",  en: "Energy Dashes",  pv: "dash",      c: "#7FD8FF", isNew: true },
    { sec: "energy", id: "fx_charge",    tr: "Enerji Toplama",    en: "Power Charge",   pv: "charge",    c: "#ACDB3C", isNew: true },
    { sec: "fire",   id: "fx_fire",      tr: "Ateş",              en: "Fire",           pv: "fire",      c: "#FFB21E", isNew: true },
    { sec: "fire",   id: "fx_explosion", tr: "Patlama",           en: "Explosion",      pv: "explosion", c: "#FF6A1E", isNew: true },
    { sec: "fire",   id: "fx_spark",     tr: "Kıvılcım",          en: "Spark",          pv: "spark",     c: "#FF9A2E", isNew: true },
    { sec: "fire",   id: "fx_impact",    tr: "Darbe",             en: "Impact",         pv: "impact",    c: "#FFE14D", isNew: true },
    { sec: "air",    id: "fx_smoke",     tr: "Duman Pufu",        en: "Smoke Puff",     pv: "smoke",     c: "#E6E8E3", isNew: true },
    { sec: "air",    id: "fx_dust",      tr: "Toz Bulutu",        en: "Dust Cloud",     pv: "dust",      c: "#D9D3C7", isNew: true },
    { sec: "air",    id: "fx_splash",    tr: "Sıvı Sıçrama",      en: "Liquid Splash",  pv: "splash",    c: "#4FB6FF", isNew: true },
    { sec: "air",    id: "fx_slash",     tr: "Kılıç İzi",         en: "Slash",          pv: "slash",     c: "#FFFFFF", isNew: true }
  ],
  // Kaplamalar (After Effects): film / grunge / ışık / dijital doku kaplamaları, efektlerle prosedürel.
  // kind: "pc" = kendi prekompunda tam kare kaplama (bm: otomatik karışım modu), "adj" = ayar katmanı.
  // c: Renk 1 varsayılanı (varsa), c2: Renk 2, spd: true -> Hız kontrolü akış hızıdır (%), fps değil.
  overlay: [
    { sec: "film",    id: "ov_grain",   tr: "Film Greni",      en: "Film Grain",       kind: "pc",  bm: "OVERLAY",  isNew: true },
    { sec: "film",    id: "ov_dust",    tr: "Toz ve Kıl",      en: "Dust & Hair",      kind: "pc",  bm: "SCREEN",   c: "#F4EFE4", isNew: true },
    { sec: "film",    id: "ov_scratch", tr: "Film Çizikleri",  en: "Film Scratches",   kind: "pc",  bm: "SCREEN",   c: "#F7F3EA", isNew: true },
    { sec: "film",    id: "ov_flicker", tr: "Işık Titremesi",  en: "Film Flicker",     kind: "adj", isNew: true },
    { sec: "film",    id: "ov_burn",    tr: "Kenar Yanığı",    en: "Edge Burn",        kind: "pc",  bm: "MULTIPLY", c: "#7A2E0E", c2: "#FF8A2A", isNew: true },
    { sec: "grunge",  id: "ov_grunge",  tr: "Grunge Vuruş",    en: "Grunge Pulse",     kind: "pc",  bm: "OVERLAY",  isNew: true },
    { sec: "grunge",  id: "ov_paper",   tr: "Kağıt Dokusu",    en: "Paper Texture",    kind: "pc",  bm: "MULTIPLY", c: "#F1E6CF", isNew: true },
    { sec: "grunge",  id: "ov_ink",     tr: "Mürekkep Kenar",  en: "Ink Bleed Edges",  kind: "pc",  bm: "MULTIPLY", c: "#15130F", isNew: true },
    { sec: "light",   id: "ov_leak",    tr: "Işık Sızıntısı",  en: "Light Leak",       kind: "pc",  bm: "SCREEN",   c: "#FF7A2E", c2: "#FF2E63", spd: true, isNew: true },
    { sec: "light",   id: "ov_flare",   tr: "Işık Süzmesi",    en: "Glow Sweep",       kind: "pc",  bm: "SCREEN",   c: "#FFE2B8", spd: true, isNew: true },
    { sec: "digital", id: "ov_vhs",     tr: "VHS Bant",        en: "VHS Tape",         kind: "pc",  bm: "SCREEN",   isNew: true },
    { sec: "digital", id: "ov_static",  tr: "TV Paraziti",     en: "TV Static",        kind: "pc",  bm: "OVERLAY",  isNew: true },
    { sec: "digital", id: "ov_rgb",     tr: "RGB Ayrışma",     en: "RGB Split",        kind: "adj", isNew: true, aeOnly: true }
  ],
  // Panel seçenekleri -> P.amt (Yoğunluk başlangıcı), P.blend, P.fps
  overlayAmt: { low: 35, mid: 60, high: 85 },
  el: [
    { sec: "fire", id: "el_fireball", tr: "Ateş Topu", en: "Fireball", file: "lic_fireball.mov", dur: 0.87, isNew: true },
    { sec: "fire", id: "el_fireframe", tr: "Alev Çerçeve", en: "Fire Frame", file: "lic_fireframe.mov", dur: 1.17, full: true, isNew: true },
    { sec: "energy", id: "el_strike", tr: "Yıldırım Çakması", en: "Lightning Strike", file: "lic_strike.mov", dur: 0.40, full: true, isNew: true },
    { sec: "energy", id: "el_ring", tr: "Elektrik Halkası", en: "Electric Ring", file: "lic_ring.mov", dur: 0.90, isNew: true },
    { sec: "energy", id: "el_slash", tr: "Kılıç İzi", en: "Slash Arc", file: "lic_slash.mov", dur: 0.83, isNew: true },
    { sec: "energy", id: "el_streak", tr: "Hız Çizgisi", en: "Speed Streak", file: "lic_streak.mov", dur: 0.57, isNew: true },
    { sec: "energy", id: "el_twinkle", tr: "Parıltı", en: "Twinkle", file: "lic_twinkle.mov", dur: 0.57, isNew: true },
    { sec: "energy", id: "el_burst", tr: "Işık Patlaması", en: "Light Burst", file: "lic_burst.mov", dur: 0.43, isNew: true },
    { sec: "smoke", id: "el_smoke", tr: "Duman Patlaması", en: "Smoke Burst", file: "lic_smoke.mov", dur: 0.77, isNew: true },
    { sec: "smoke", id: "el_cloud", tr: "Toz Bulutu", en: "Dust Cloud", file: "lic_cloud.mov", dur: 0.73, isNew: true },
    { sec: "smoke", id: "el_puff", tr: "Buhar Püfü", en: "Steam Puff", file: "lic_puff.mov", dur: 1.47, isNew: true },
    { sec: "smoke", id: "el_puff2", tr: "Kısa Buhar", en: "Short Puff", file: "lic_puff2.mov", dur: 1.00, isNew: true },
    { sec: "smoke", id: "el_puffsoft", tr: "Yumuşak Buhar", en: "Soft Steam", file: "lic_puffsoft.mov", dur: 1.00, isNew: true },
    { sec: "fun", id: "el_splash", tr: "Su Sıçraması", en: "Water Splash", file: "lic_splash.mov", dur: 5.00, isNew: true },
    { sec: "fun", id: "el_dizzy", tr: "Baş Dönmesi", en: "Dizzy Stars", file: "lic_dizzy.mov", dur: 3.07, isNew: true },
  ],
  shapeWidth: { thin: 6, mid: 10, bold: 16 },
  palettes: [
    { id: "moraj",  tr: "FLUX",       en: "FLUX",    c: ["#ACDB3C", "#3F5A12", "#0B0D0D"] },
    { id: "sunset", tr: "Gün Batımı", en: "Sunset",  c: ["#FF5D7A", "#FFC83D", "#2A0E3A"] },
    { id: "ocean",  tr: "Okyanus",    en: "Ocean",   c: ["#3DA5FF", "#35D6C8", "#06233F"] },
    { id: "neon",   tr: "Neon",       en: "Neon",    c: ["#FF3DF0", "#3DFFF2", "#0A0A1A"] },
    { id: "pastel", tr: "Pastel",     en: "Pastel",  c: ["#FFB3C7", "#B9A9E8", "#FFF4E6"] },
    { id: "nature", tr: "Doğa",       en: "Nature",  c: ["#7CE36B", "#FFC83D", "#12301C"] },
    { id: "paper",  tr: "Kağıt",      en: "Paper",   c: ["#1D1D1D", "#FF5D7A", "#F2E9D8"] },
    { id: "mono",   tr: "Siyah Beyaz", en: "Mono",   c: ["#FFFFFF", "#9A9A9A", "#111111"] }
  ]
};

/* v4.4: Ölçüler (emlak / inşaat / şehir tanıtımı) — Sayaç (2D) ve 3D Konum listelerine eklenir.
 * label = başlık, unit / unitEn = birim (önizleme; AE tarafında aynı varsayılanlar jsx'te). ms: önizleme türü (js/measure-pv.js). */
(function () {
  const K = window.MORAJ;
  K.counter.push(
    { sec: "measure", id: "ms_area",   tr: "Alan (m²)",      en: "Area (m²)",       pv: "ms", ms: "area",   from: 0, to: 1250, unit: "m²", label: "TOPLAM ALAN", labelEn: "TOTAL AREA", isNew: true },
    { sec: "measure", id: "ms_height", tr: "Yükseklik",      en: "Height",          pv: "ms", ms: "height", from: 0, to: 96, unit: "m", label: "YÜKSEKLİK", labelEn: "HEIGHT", isNew: true },
    { sec: "measure", id: "ms_floors", tr: "Kat Sayısı",     en: "Floor Count",     pv: "ms", ms: "floors", from: 0, to: 32, unit: "KAT", unitEn: "FLOORS", label: "", labelEn: "", isNew: true },
    { sec: "measure", id: "ms_dist",   tr: "Mesafe",         en: "Distance",        pv: "ms", ms: "dist",   from: 0, to: 2.4, dec: 1, unit: "km", label: "MESAFE", labelEn: "DISTANCE", isNew: true },
    { sec: "measure", id: "ms_price",  tr: "m² Fiyatı",      en: "Price per m²",    pv: "ms", ms: "price",  from: 0, to: 45000, pre: "₺", preEn: "$", unit: "/ m²", label: "BAŞLANGIÇ FİYATI", labelEn: "STARTING FROM", isNew: true }
  );
  K.loc.push(
    { sec: "measure", id: "ms3_height", tr: "3D Yükseklik Oku", en: "3D Height Arrow", pv: "ms3", ms: "height", to: 96, unit: "m", isNew: true },
    { sec: "measure", id: "ms3_floors", tr: "3D Kat Göstergesi", en: "3D Floor Pointer", pv: "ms3", ms: "floors", to: 32, unit: "KAT", unitEn: "FLOORS", isNew: true }
  );
})();
/* ---- v4.4: Cihazlar (After Effects) — jsx/device.jsx ----
 * Hareketli cihaz mock-up'ları; her öğe tek prekomp ("FLUX Cihaz · <ad>") + içinde "Ekran" prekompu.
 * sec: phone / tablet / laptop / combo. dev: önizlemedeki cihaz, mo: önizleme hareketi.
 * vars: port/land -> P.orient (dikey / yatay). Seçili video/görsel katmanı ekranın içine taşınır. */
window.MORAJ.device = [
  { sec: "phone",  id: "dv_phone",        tr: "Telefon",           en: "Phone",            dev: "phone",   mo: "rise",   vars: ["port", "land"], def: "port", isNew: true },
  { sec: "phone",  id: "dv_phone_float",  tr: "Yüzen Telefon",     en: "Floating Phone",   dev: "phone",   mo: "float",  vars: ["port", "land"], def: "port", isNew: true },
  { sec: "phone",  id: "dv_phone_spin",   tr: "Dönen Telefon",     en: "Spinning Phone",   dev: "phone",   mo: "spin",   vars: ["port", "land"], def: "port", isNew: true },
  { sec: "phone",  id: "dv_phone_scroll", tr: "Kayan Ekran",       en: "Scrolling Screen", dev: "phone",   mo: "scroll", isNew: true },
  { sec: "tablet", id: "dv_tablet",       tr: "Tablet",            en: "Tablet",           dev: "tablet",  mo: "rise",   vars: ["port", "land"], def: "land", isNew: true },
  { sec: "tablet", id: "dv_tablet_float", tr: "Yüzen Tablet",      en: "Floating Tablet",  dev: "tablet",  mo: "float",  vars: ["port", "land"], def: "port", isNew: true },
  { sec: "tablet", id: "dv_watch",        tr: "Akıllı Saat",       en: "Smartwatch",       dev: "watch",   mo: "float",  isNew: true },
  { sec: "laptop", id: "dv_laptop",       tr: "Laptop",            en: "Laptop",           dev: "laptop",  mo: "rise",   isNew: true },
  { sec: "laptop", id: "dv_laptop_open",  tr: "Açılan Laptop",     en: "Opening Laptop",   dev: "laptop",  mo: "open",   isNew: true },
  { sec: "laptop", id: "dv_monitor",      tr: "Monitör",           en: "Desktop Monitor",  dev: "monitor", mo: "rise",   isNew: true },
  { sec: "laptop", id: "dv_screen",       tr: "Düz Ekran",         en: "Flat Screen",      dev: "screen",  mo: "none",   isNew: true },
  { sec: "laptop", id: "dv_tv",           tr: "TV Ekranı",         en: "TV Screen",        dev: "tv",      mo: "rise",   isNew: true },
  { sec: "combo",  id: "dv_duo",          tr: "Laptop ve Telefon", en: "Laptop & Phone",   dev: "duo",     mo: "duo",    isNew: true }
];

/* ---- v6.2: Karosel (After Effects): jsx/carousel.jsx, önizleme + varsayılanlar js/prv-carousel.js ----
 * Seçili fotoğraf / videolar kart kart sırayla gelir. sec: one = tek kart öne çıkar, many = çok kart aynı anda. */
window.MORAJ.carousel = [
  { sec: "one",  id: "cr_ring",  tr: "Atlıkarınca",     en: "Merry-go-round", isNew: true },
  { sec: "one",  id: "cr_strip", tr: "Yatay Şerit",     en: "Side Slide",     isNew: true },
  { sec: "one",  id: "cr_vert",  tr: "Dikey Şerit",     en: "Vertical Slide", isNew: true },
  { sec: "one",  id: "cr_stack", tr: "Deste",           en: "Card Stack",     isNew: true },
  { sec: "one",  id: "cr_full",  tr: "Tam Ekran",       en: "Full Screen",    isNew: true },
  { sec: "many", id: "cr_cover", tr: "Kapak Akışı",     en: "Cover Flow",     isNew: true },
  { sec: "many", id: "cr_fan",   tr: "Yelpaze",         en: "Fan",            isNew: true },
  { sec: "many", id: "cr_wall",  tr: "Fotoğraf Duvarı", en: "Photo Wall",     isNew: true }
];

/* ==== v4.6 Kaplamalar (ovl2): Kenar Yanığı artık ışık yanığı (Ekran, akış hızı), yeni ışık kaplamaları ==== */
(function () {
  const O = window.MORAJ && window.MORAJ.overlay;
  if (!O) return;
  const burn = O.find((p) => p.id === "ov_burn");
  if (burn) Object.assign(burn, { bm: "SCREEN", spd: true });
  if (O.some((p) => p.id === "ov_anam")) return;
  O.push(
    { sec: "light", id: "ov_anam",    tr: "Anamorfik Flare",  en: "Anamorphic Flare", kind: "pc", bm: "SCREEN", c: "#4FB6FF", c2: "#EAF6FF", spd: true, isNew: true },
    { sec: "light", id: "ov_prism",   tr: "Prizma Işığı",     en: "Prism Light",      kind: "pc", bm: "SCREEN", c: "#FF4F7B", c2: "#3FD0FF", c3: "#FFE066", spd: true, isNew: true },
    { sec: "light", id: "ov_bokeh",   tr: "Bokeh Süzülmesi",  en: "Bokeh Drift",      kind: "pc", bm: "SCREEN", c: "#FFC46B", c2: "#8FD8FF", spd: true, isNew: true },
    { sec: "light", id: "ov_rays",    tr: "Işık Huzmeleri",   en: "Light Rays",       kind: "pc", bm: "SCREEN", c: "#FFE6B0", spd: true, isNew: true },
    { sec: "light", id: "ov_sparkle", tr: "Işıltı",           en: "Sparkle Glints",   kind: "pc", bm: "SCREEN", c: "#FFFFFF", c2: "#FFD58A", spd: true, isNew: true }
  );
})();

/* ==== v5.2 Kaplamalar + Arka planlar (ovl3): Kenar Yanığı kaldırıldı; çerçeve kaplamaları, ışık zerreleri, renk ışıması;
 * altı yeni arka plan (hepsi "Hız" kaydırıcılı, döngülü). Kaplama önizlemeleri js/overlay-pv.js, arka plan önizlemeleri window.bgInner2. ==== */
(function () {
  const K = window.MORAJ;
  if (!K) return;
  const O = K.overlay;
  if (O) {
    const bi = O.findIndex((p) => p.id === "ov_burn");
    if (bi >= 0) O.splice(bi, 1);
    if (!O.some((p) => p.id === "ov_vignette")) O.push(
      { sec: "frame", id: "ov_vignette",  tr: "Vinyet",          en: "Vignette",          kind: "pc", bm: "NORMAL",     isNew: true },
      { sec: "frame", id: "ov_letterbox", tr: "Sinema Şeridi",   en: "Cinema Bars",       kind: "pc", bm: "NORMAL",     isNew: true },
      { sec: "frame", id: "ov_gate",      tr: "Film Kapısı",     en: "Film Gate",         kind: "pc", bm: "NORMAL",     isNew: true },
      { sec: "frame", id: "ov_rec",       tr: "Vizör REC",       en: "Viewfinder REC",    kind: "pc", bm: "NORMAL",     isNew: true },
      { sec: "light", id: "ov_motes",     tr: "Işık Zerreleri",  en: "Floating Motes",    kind: "pc", bm: "SCREEN",     c: "#FFF1D2", spd: true, isNew: true },
      { sec: "light", id: "ov_tint",      tr: "Renk Işıması",    en: "Color Glow",        kind: "pc", bm: "SOFT_LIGHT", c: "#FF8A4C", c2: "#4C7DFF", spd: true, isNew: true }
    );
  }
  if (K.bg && !K.bg.some((p) => p.id === "bg_grain")) K.bg.push(
    { sec: "soft", id: "bg_grain",  tr: "Grenli Gradyan",   en: "Grainy Gradient", pv: "b2grain",  isNew: true },
    { sec: "soft", id: "bg_waves",  tr: "Dalga Katmanları", en: "Layered Waves",   pv: "b2waves",  isNew: true },
    { sec: "soft", id: "bg_marble", tr: "Sıvı Doku",        en: "Liquid Marble",   pv: "b2marble", isNew: true },
    { sec: "toon", id: "bg_rings",  tr: "Halka Dalgası",    en: "Ring Pulse",      pv: "b2rings",  isNew: true },
    { sec: "toon", id: "bg_shapes", tr: "Uçuşan Şekiller",  en: "Floating Shapes", pv: "b2shapes", isNew: true },
    { sec: "digi", id: "bg_tech",   tr: "Tekno Izgara",     en: "Tech Grid",       pv: "b2tech",   isNew: true }
  );
})();

/* ==== v5.3 Tipografi setleri (typo): ince üst satır + kalın blok başlık kompozisyonları, tümü ZT Hakimi ailesi ====
 * Yazı kategorisinde "typo" bölümü (standart yazı öğesi: cat "text", id "ty_*"; MOGRT yolu da K.text'ten dolaşır).
 * Tanım tek yerde: panel önizlemesi + Premiere hazır klibi (js/prv-typo.js) ve After Effects üreticisi (jsx/typo.jsx,
 * tanımı payload'daki P.typo ile alır) aynı alanları kullanır.
 *   W: ağırlık adı -> [CSS ağırlığı, PostScript adı, ek web ailesi (lisanslı alt küme yoksa "Hakimi"ye düşer)]
 *   set: al "c" (orta) | "l" (sol), D varsayılan süre (sn), bar: sol dikey vurgu çubuğu
 *   öğe: k "t" yazı | "r" ince çizgi; n katman adı; tr/en metin; w ağırlık; fs boyut (px, 1080 kısa kenar); trk harf aralığı (1/1000 em);
 *        c "ink" | "acc" renk; o opaklık çarpanı; a animasyon (rise: maskeden yükselme, up: süzülerek, track: harf aralığı daralması,
 *        chars: harf harf, fade, wipe: çizgi açılması); dl/du giriş gecikmesi/süresi (sn, Orta tempo); g alttaki boşluk (px);
 *        h: 1 başlık satırı (şablon yazısı buraya); ac vurgulu kelime (1'den); len/th çizgi uzunluğu/kalınlığı (px), full: blok genişliği oranı */
(function () {
  const K = window.MORAJ;
  if (!K || K.typo) return;
  K.typo = {
    W: {
      Hairline: [100, "ZTHakimi-Hairline", "Hakimi Hairline"], Thin: [100, "ZTHakimi-Thin"], ExtraLight: [200, "ZTHakimi-ExtraLight"],
      Light: [300, "ZTHakimi-Light"], Regular: [400, "ZTHakimi-Regular"], Medium: [500, "ZTHakimi-Medium"], DemiBold: [600, "ZTHakimi-DemiBold"],
      Bold: [700, "ZTHakimi-Bold"], ExtraBold: [800, "ZTHakimi-ExtraBold"], Black: [900, "ZTHakimi-Black"], ExtraBlack: [900, "ZTHakimi-ExtraBlack", "Hakimi ExtraBlack"]
    },
    sets: [
      { id: "ty_legacy", tr: "Yarım Asır", en: "Half Century", al: "c", D: 5, items: [
        { k: "t", n: "Üst Satır", tr: "1977'den Bugüne:", en: "Since 1977:", w: "Thin", fs: 40, trk: 60, a: "track", dl: 0, du: 1.2, g: 18 },
        { k: "t", n: "Başlık 1", tr: "Yarım Asırlık", en: "Half a Century of", w: "Black", fs: 88, trk: -10, a: "rise", dl: 0.3, du: 0.9, g: 6, h: 1 },
        { k: "t", n: "Başlık 2", tr: "Mühendislik Mirası", en: "Engineering Heritage", w: "Black", fs: 88, trk: -10, a: "rise", dl: 0.45, du: 0.9, g: 0, h: 1 }] },
      { id: "ty_divider", tr: "Ayırıcı Çizgi", en: "Divider Line", al: "c", D: 5, items: [
        { k: "t", n: "Üst Satır", tr: "1977'DEN BUGÜNE", en: "SINCE 1977", w: "Light", fs: 28, trk: 420, o: 0.9, a: "track", dl: 0, du: 1.3, g: 24 },
        { k: "r", n: "Çizgi", len: 96, th: 2, c: "acc", a: "wipe", dl: 0.2, du: 0.9, g: 28 },
        { k: "t", n: "Başlık 1", tr: "Yarım Asırlık", en: "Half a Century of", w: "ExtraBold", fs: 78, trk: -5, a: "rise", dl: 0.35, du: 0.9, g: 4, h: 1 },
        { k: "t", n: "Başlık 2", tr: "Mühendislik Mirası", en: "Engineering Heritage", w: "ExtraBold", fs: 78, trk: -5, a: "rise", dl: 0.5, du: 0.9, g: 0, h: 1 }] },
      { id: "ty_sidebar", tr: "Sol Vurgu Çubuğu", en: "Side Accent Bar", al: "l", D: 5, bar: { th: 6, gap: 34, c: "acc", dl: 0, du: 0.8 }, items: [
        { k: "t", n: "Üst Satır", tr: "1977'den Bugüne", en: "Since 1977", w: "Regular", fs: 34, trk: 20, o: 0.72, a: "up", dl: 0.15, du: 0.9, g: 16 },
        { k: "t", n: "Başlık 1", tr: "Yarım Asırlık", en: "Half a Century of", w: "Bold", fs: 84, trk: -15, a: "rise", dl: 0.3, du: 0.9, g: 4, h: 1 },
        { k: "t", n: "Başlık 2", tr: "Mühendislik Mirası", en: "Engineering Heritage", w: "Bold", fs: 84, trk: -15, a: "rise", dl: 0.42, du: 0.9, g: 0, h: 1 }] },
      { id: "ty_accent", tr: "Vurgulu Kelime", en: "Accent Word", al: "c", D: 5, items: [
        { k: "t", n: "Üst Satır", tr: "1977'den Bugüne:", en: "Since 1977:", w: "Light", fs: 38, trk: 10, a: "up", dl: 0, du: 0.9, g: 16 },
        { k: "t", n: "Başlık 1", tr: "Yarım Asırlık", en: "Half a Century of", w: "ExtraBlack", fs: 90, trk: -20, a: "chars", dl: 0.25, du: 0.75, g: 4, h: 1 },
        { k: "t", n: "Başlık 2", tr: "Mühendislik Mirası", en: "Engineering Heritage", w: "ExtraBlack", fs: 90, trk: -20, a: "chars", dl: 0.5, du: 0.75, g: 0, h: 1, ac: 2 }] },
      { id: "ty_layers", tr: "Üç Katman", en: "Three Tiers", al: "c", D: 5.5, items: [
        { k: "t", n: "Etiket", tr: "KURULUŞ 1977", en: "EST. 1977", w: "DemiBold", fs: 26, trk: 460, c: "acc", a: "track", dl: 0, du: 1.2, g: 20 },
        { k: "t", n: "Başlık 1", tr: "Yarım Asırlık Miras", en: "Half a Century Legacy", w: "Black", fs: 92, trk: -15, a: "rise", dl: 0.25, du: 0.95, g: 26, h: 1 },
        { k: "r", n: "Çizgi", len: 64, th: 2, o: 0.55, a: "wipe", dl: 0.6, du: 0.8, g: 26 },
        { k: "t", n: "Açıklama", tr: "Kuşaktan kuşağa güvenle inşa edilen mühendislik", en: "Engineering built on trust, generation after generation", w: "Light", fs: 32, trk: 10, o: 0.8, a: "up", dl: 0.75, du: 0.9, g: 0 }] },
      { id: "ty_number", tr: "50 Yıl", en: "50 Years", al: "c", D: 5.5, items: [
        { k: "t", n: "Sayı", tr: "50", en: "50", w: "ExtraBlack", fs: 250, trk: -30, a: "rise", dl: 0, du: 1.0, g: 14, h: 1 },
        { k: "t", n: "Birim", tr: "YIL", en: "YEARS", w: "Bold", fs: 42, trk: 640, c: "acc", a: "track", dl: 0.3, du: 1.2, g: 26 },
        { k: "t", n: "Açıklama", tr: "Yarım asırlık mühendislik mirası", en: "Half a century of engineering heritage", w: "Light", fs: 34, trk: 10, o: 0.82, a: "up", dl: 0.6, du: 0.9, g: 0 }] },
      { id: "ty_tracking", tr: "Harf Aralığı", en: "Tracking Reveal", al: "c", D: 5, items: [
        { k: "t", n: "Üst Satır", tr: "1977'den Bugüne", en: "Since 1977", w: "Hairline", fs: 46, trk: 180, a: "track", dl: 0, du: 1.4, g: 14 },
        { k: "t", n: "Başlık 1", tr: "Mühendislik Mirası", en: "Engineering Heritage", w: "ExtraBold", fs: 86, trk: 0, a: "track", dl: 0.2, du: 1.4, g: 20, h: 1 },
        { k: "t", n: "Açıklama", tr: "yarım asırlık deneyim", en: "half a century of experience", w: "ExtraLight", fs: 32, trk: 140, o: 0.75, a: "fade", dl: 0.7, du: 1.0, g: 0 }] },
      { id: "ty_underline", tr: "Alt Çizgili", en: "Underlined", al: "l", D: 5, items: [
        { k: "t", n: "Üst Satır", tr: "1977'den Bugüne:", en: "Since 1977:", w: "ExtraLight", fs: 38, trk: 0, a: "up", dl: 0, du: 0.9, g: 12 },
        { k: "t", n: "Başlık 1", tr: "Yarım Asırlık", en: "Half a Century of", w: "Black", fs: 92, trk: -20, a: "rise", dl: 0.2, du: 0.9, g: 4, h: 1 },
        { k: "t", n: "Başlık 2", tr: "Mühendislik Mirası", en: "Engineering Heritage", w: "Black", fs: 92, trk: -20, a: "rise", dl: 0.35, du: 0.9, g: 30, h: 1, ac: 1 },
        { k: "r", n: "Çizgi", len: 140, th: 5, c: "acc", a: "wipe", dl: 0.7, du: 0.9, g: 0 }] },
      { id: "ty_frame", tr: "Çerçeveli Başlık", en: "Framed Title", al: "c", D: 5.5, items: [
        { k: "r", n: "Çizgi Üst", len: 0, full: 1, th: 1.5, o: 0.6, a: "wipe", dl: 0, du: 1.1, g: 30 },
        { k: "t", n: "Üst Satır", tr: "YARIM ASIRLIK MİRAS", en: "HALF A CENTURY LEGACY", w: "Medium", fs: 26, trk: 380, c: "acc", a: "track", dl: 0.2, du: 1.2, g: 18 },
        { k: "t", n: "Başlık 1", tr: "Mühendislik", en: "Engineering", w: "Black", fs: 118, trk: -20, a: "rise", dl: 0.35, du: 1.0, g: 18, h: 1 },
        { k: "t", n: "Alt Satır", tr: "1977 — 2027", en: "1977 — 2027", w: "Thin", fs: 40, trk: 160, a: "track", dl: 0.55, du: 1.2, g: 30 },
        { k: "r", n: "Çizgi Alt", len: 0, full: 1, th: 1.5, o: 0.6, a: "wipe", dl: 0.15, du: 1.1, g: 0 }] }
    ]
  };
  const L = K.text || (K.text = []);
  K.typo.sets.forEach((s) => { if (!L.some((p) => p.id === s.id)) L.push({ sec: "typo", id: s.id, tr: s.tr, en: s.en, typo: true, isNew: true }); });
})();
/* ==== v6.3 Font birleşimleri (combo) + tipografik arka planlar (tbg), yalnız After Effects ====
 * combo: tipografi setiyle aynı tanım (js/prv-typo.js + jsx/typo.jsx), ek alanlar:
 *   rw 1 önceki öğeyle aynı satır, rg yanındaki boşluk (px) · dx yatay kayma (px) · rt dönüş (derece) · z 1 üstte durur · st kontur kalınlığı (px, içi boş)
 *   a "write" soldan yazılarak gelir · "pop" büyükten oturur · g eksi olabilir (üst üste binme)
 * W ek: 4. alan ölçü [satır üstü, satır altı, maske üstü, maske altı] (em), 5. alan yedek [PS adı, web ailesi]
 *   Bakery Megals kullanıcının kendi fontudur: dosyası pakette YOK; kurulu değilse Instrument Serif'e düşer.
 * tbg: k rows | wall | giant | wave | ring; renkler c1 yazı, c2 vurgu, bg zemin; fs px (1080 kısa kenar); ang derece; spd px/sn (ring: derece/sn) */
(function () {
  const K = window.MORAJ; if (!K || !K.typo || K.typo.combo) return;
  Object.assign(K.typo.W, {
    Anton: [400, "Anton-Regular", "FX Anton", [0.9, 0.1, 1.14, 0.36]], Gloock: [400, "Gloock-Regular", "FX Gloock", [0.78, 0.22, 1.04, 0.32]],
    Serif: [400, "InstrumentSerif-Regular", "FX Instrument", [0.76, 0.2, 1.02, 0.32]], SerifIt: [400, "InstrumentSerif-Italic", "FX Instrument Italic", [0.76, 0.2, 1.02, 0.32]],
    Kaushan: [400, "KaushanScript-Regular", "FX Kaushan", [0.76, 0.34, 1.1, 0.5]], Sacramento: [400, "Sacramento-Regular", "FX Sacramento", [0.76, 0.4, 1.1, 0.62]],
    Brush: [400, "ComforterBrush-Regular", "FX Comforter", [0.8, 0.34, 1.1, 0.52]], Vibes: [400, "GreatVibes-Regular", "FX Great Vibes", [0.76, 0.34, 1.1, 0.5]],
    Bakery: [400, "BakeryMegals", "Bakery Megals", [0.76, 0.2, 1.0, 0.34], ["InstrumentSerif-Regular", "FX Instrument"]],
    BakeryIt: [400, "BakeryMegals-Italic", "Bakery Megals", [0.76, 0.2, 1.0, 0.34], ["InstrumentSerif-Italic", "FX Instrument Italic"], 1]
  });
  // panelin yüklediği açık lisanslı dosyalar (fonts/desktop/ofl_*.ttf): web ailesi -> dosya
  K.typo.files = { "FX Anton": "ofl_Anton-Regular", "FX Gloock": "ofl_Gloock-Regular", "FX Instrument": "ofl_InstrumentSerif-Regular", "FX Instrument Italic": "ofl_InstrumentSerif-Italic",
    "FX Kaushan": "ofl_KaushanScript-Regular", "FX Sacramento": "ofl_Sacramento-Regular", "FX Comforter": "ofl_ComforterBrush-Regular", "FX Great Vibes": "ofl_GreatVibes-Regular" };
  const t = (n, tr, en, w, fs, trk, a, dl, du, g, x) => Object.assign({ k: "t", n, tr, en, w, fs, trk, a, dl, du, g }, x || {});
  // v6.3.1: el yazısı Beneath the Silence (kullanıcının kendi fontu, dosyası pakette YOK); kurulu değilse setin açık lisanslı el yazısı
  const script = (w) => [400, "BeneaththeSilenceTR-Regular", "Beneath the Silence TR", [0.7, 0.3, 1.1, 0.6], [w[1], w[2]]];
  ["Kaushan", "Sacramento", "Brush", "Vibes"].forEach((n) => { K.typo.W["El" + n] = script(K.typo.W[n]); });
  K.typo.combo = [
    { id: "cb_event", tr: "Büyük Gün", en: "Big Day", al: "c", D: 5, items: [
      t("Başlık 1", "BÜYÜK GÜN", "BIG DAY", "Anton", 210, -5, "rise", 0, 0.9, -48, { h: 1 }),
      t("El Yazısı", "başlıyor", "starts now", "ElKaushan", 134, 0, "write", 0.55, 0.9, 0, { c: "acc", rt: -7, dx: 120, z: 1 })] },
    { id: "cb_brush", tr: "Fırça İmza", en: "Brush Stroke", al: "c", D: 5, items: [
      t("El Yazısı", "Daima", "Always", "ElBrush", 200, 0, "write", 0.45, 0.9, -46, { c: "acc", rt: -5, dx: -170, z: 1 }),
      t("Başlık 1", "BİR ADIM", "ONE STEP", "ExtraBlack", 150, -35, "rise", 0, 0.9, -8, { h: 1 }),
      t("Başlık 2", "ÖNDE", "AHEAD", "ExtraBlack", 150, -35, "rise", 0.12, 0.9, 0, { h: 1 })] },
    { id: "cb_mag", tr: "Dergi", en: "Magazine", al: "c", D: 5, items: [
      t("Başlık 1", "Yeni", "New", "Black", 132, -45, "rise", 0, 0.9, 0, { h: 1, rg: 26 }),
      t("Başlık 2", "sezon", "season", "SerifIt", 156, -10, "rise", 0.14, 0.9, -4, { h: 1, rw: 1 }),
      t("Başlık 3", "yeni", "new", "SerifIt", 156, -10, "rise", 0.26, 0.9, 0, { c: "acc", rg: 26 }),
      t("Başlık 4", "Sen", "You", "Black", 132, -45, "rise", 0.38, 0.9, 0, { rw: 1 })] },
    { id: "cb_invite", tr: "Davet", en: "Invitation", al: "c", D: 6, items: [
      t("Üst Satır", "BU ÖZEL GECEDE", "ON THIS SPECIAL NIGHT", "Serif", 34, 320, "track", 0, 1.3, 34),
      t("Başlık 1", "Davetlisiniz", "You are invited", "ElVibes", 196, 0, "write", 0.35, 1.5, 22, { h: 1, c: "acc" }),
      t("Açıklama", "GÜN  •  SAAT  •  MEKÂN", "DAY  •  TIME  •  PLACE", "Serif", 34, 220, "fade", 1.2, 1.0, 0)] },
    { id: "cb_lux", tr: "Lüks Serif", en: "Luxury Serif", al: "c", D: 5.5, items: [
      t("Başlık 1", "Zamansız", "Timeless", "Gloock", 178, -20, "chars", 0, 0.9, -50, { h: 1 }),
      t("El Yazısı", "bir yaşam", "living", "ElSacramento", 142, 0, "write", 0.7, 1.1, 0, { c: "acc", dx: 170, rt: -4, z: 1 })] },
    { id: "cb_poster", tr: "Afiş", en: "Poster", al: "c", D: 5, items: [
      t("Üst Satır", "yalnız bu gece", "tonight only", "SerifIt", 62, 0, "up", 0.35, 0.8, 8, { c: "acc" }),
      t("Başlık 1", "SAHNE", "THE STAGE", "Anton", 220, 0, "pop", 0, 0.6, 42, { h: 1 }),
      t("Başlık 2", "SENİN", "IS YOURS", "Anton", 220, 0, "pop", 0.16, 0.6, 0, { h: 1, st: 3.5 })] },
    { id: "cb_quote", tr: "Dev Serif", en: "Giant Serif", al: "l", D: 5.5, items: [
      t("Başlık 1", "Az,", "Less", "Serif", 250, -30, "rise", 0, 1.0, -14, { h: 1 }),
      t("Başlık 2", "çoktur.", "is more.", "SerifIt", 250, -30, "rise", 0.15, 1.0, 26, { h: 1, c: "acc" }),
      t("Açıklama", "SADE TASARIMIN GÜCÜ", "THE POWER OF SIMPLICITY", "Medium", 26, 340, "track", 0.6, 1.2, 0, { o: 0.85 })] },
    { id: "cb_bakery", tr: "Vitrin", en: "Showcase", al: "c", D: 5.5, items: [
      t("Üst Satır", "SINIRLI SAYIDA", "LIMITED EDITION", "Medium", 26, 420, "track", 0.3, 1.2, 22, { c: "acc" }),
      t("Başlık 1", "Yeni", "New", "Bakery", 150, -10, "rise", 0, 1.0, 0, { h: 1, rg: 34 }),
      t("Başlık 2", "Koleksiyon", "Collection", "BakeryIt", 150, -10, "rise", 0.16, 1.0, 0, { h: 1, rw: 1 })] },
    { id: "cb_cover", tr: "Kapak", en: "Cover", al: "l", D: 5.5, items: [
      t("Başlık 1", "Şehrin", "The city's", "BakeryIt", 210, -15, "rise", 0, 1.0, 16, { h: 1 }),
      t("Başlık 2", "YENİ YÜZÜ", "NEW FACE", "Black", 118, -30, "rise", 0.18, 0.9, 24, { h: 1 }),
      { k: "r", n: "Çizgi", len: 150, th: 5, c: "acc", a: "wipe", dl: 0.6, du: 0.9, g: 0 }] },
    { id: "cb_sign", tr: "İmzalı Başlık", en: "Signed Title", al: "c", D: 5.5, items: [
      t("Başlık 1", "Birlikte", "Built", "Bold", 128, -35, "rise", 0, 0.9, -14, { h: 1 }),
      t("Başlık 2", "üretiyoruz", "together", "Bold", 128, -35, "rise", 0.12, 0.9, 2, { h: 1 }),
      t("El Yazısı", "sevgiyle", "with love", "ElSacramento", 120, 0, "write", 0.7, 1.0, 0, { c: "acc", dx: 150, rt: -6 })] }
  ];
  K.typo.bgs = [
    { id: "tb_rows", k: "rows", tr: "Kayan Satırlar", en: "Running Rows", tx: "HAREKET", te: "MOTION", w: "Anton", fs: 170, lh: 1.02, c1: "#F56F49", c2: "#F56F49", bg: "#E4502A", ang: -8, spd: 90 },
    { id: "tb_wall", k: "wall", tr: "Kontur Duvarı", en: "Outline Wall", tx: "ŞEHİR", te: "CITY", w: "Anton", fs: 210, lh: 1.02, st: 2.5, c1: "#4A5552", c2: "#ACDB3C", bg: "#0F1212", ang: 0, spd: 36 },
    { id: "tb_giant", k: "giant", tr: "Dev Harf", en: "Giant Letter", tx: "&", te: "&", w: "Gloock", fs: 1500, lh: 1, st: 3, c1: "#3549F5", c2: "#7C89FF", bg: "#2334DC", ang: -8, spd: 100 },
    { id: "tb_wave", k: "wave", tr: "Esneyen Dalga", en: "Stretch Wave", tx: "DALGA", te: "WAVES", w: "Anton", fs: 200, lh: 1, n: 7, c1: "#F1EDE2", c2: "#ACDB3C", bg: "#101212", ang: 0, spd: 100 },
    { id: "tb_ring", k: "ring", tr: "Dönen Halkalar", en: "Spinning Rings", tx: "birlikte daha güçlü", te: "stronger together", w: "SerifIt", fs: 92, lh: 1, n: 5, c1: "#C9BCA4", c2: "#D8472B", bg: "#EDE6D8", ang: 0, spd: 8 }
  ];
  const L = K.text;
  K.typo.combo.forEach((s) => { s.big = 1.6; });
  K.typo.combo.forEach((s) => L.push({ sec: "combo", id: s.id, tr: s.tr, en: s.en, typo: true, aeOnly: true, isNew: true }));
  K.typo.bgs.forEach((s) => L.push({ sec: "tbg", id: s.id, tr: s.tr, en: s.en, typo: true, tbg: true, aeOnly: true, isNew: true }));
})();
// ---- prmgt: Premiere düzenlenebilir şablonları (js/prmgt.js) ----
// "Premiere şablonlarını hazırla" yazı / şekil / sayaç öğelerinin hepsini dolaşır; başka bir türün (ör. yeni tipografi
// setleri ayrı bir kategoriyse) öğelerinin de şablonu üretilsin isteniyorsa tür adı buraya eklenir (AE.MOD[tür] gerekir).
// Tek bir öğeyi dışarıda bırakmak için öğeye noMgt: true yazılır.
(function () {
  const K = window.MORAJ; if (!K) return;
  if (!Array.isArray(K.mgtCats)) K.mgtCats = [];
})();
// ---- v5.6 mgtlib: konum işaretlerinden kendi hedefini kuran NOKTA öğeleri (pin, callout, 3B etiket, dev yazı, ölçüler) de
// Premiere şablonu olarak üretilir (jsx/mogrt.jsx MG.make "loc"; host AE.LOC_POINT). Yol / alan / zemin çizgileri kamera ve
// çizim hedefi ister: şablon olmaz (noMgt), Premiere'de hazır klip.
// v5.7 mgtbatch: yol / alan / zemin / yola yazı öğeleri de şablon olur (jsx/mogrt.jsx MG.LOC_RIG: şablon içinde kendi 3B
// noktaları, gerekirse kamera); hangi konum öğesinin kurulabildiğine host karar verir (MG.list -> loc). noMgt artık bir
// SEBEP kodu da olabilir (kapsam raporu, i18n mgt.why): Premiere'e özel öğeler (prOnly) dışarıda.
// Düzenekli öğeler noMgt = "rig": yalnız yapım projesiyle çalışan toplu üretimde (MG.list bsup) üretilir; eski tek tek yolda değil.
(function () {
  const K = window.MORAJ; if (!K || !Array.isArray(K.mgtCats) || !Array.isArray(K.loc)) return;
  const PT = ["pin", "pin_radar", "pin_flag", "pin_round", "callout", "label3d", "box3d", "pill3d", "title3d", "stand_text", "ms3_height", "ms3_floors"];
  if (K.mgtCats.indexOf("loc") < 0) K.mgtCats.push("loc");
  K.loc.forEach((p) => { if (p && p.prOnly) p.noMgt = "prOnly"; else if (p && PT.indexOf(p.id) < 0) p.noMgt = "rig"; });
})();
// ---- v5.4 mgt2: Elementler (fx) de Premiere şablonu olarak üretilir: tamamen shape katmanı + Kontrol null'ındaki
// Renk / Slider kontrolleri (Renk 1-2, Gölge Rengi, Parlaklık, Boyut, Hız — fx.jsx'in kendi eklediği) Temel Grafikler özelliği olur.
// Kaplamalar (overlay) video / doku dosyası kullanır: şablona gömmek büyük dosya demek, Premiere'de klip olarak eklenir.
(function () {
  const K = window.MORAJ; if (!K || !Array.isArray(K.mgtCats)) return;
  if (K.mgtCats.indexOf("fx") < 0) K.mgtCats.push("fx");
})();

/* ==== v5.5 Reklam bandı (band): videonun en altında kayan dümdüz siyah bant + beyaz yazı (yapay zeka / kampanya uyarıları) ====
 * Kategori "band" (kendi sekmesi). Tanım + çizim js/prv-band.js (FluxBand; panel kartı, Premiere hazır klibi PRV_R.band,
 * AE "Video klip" çıktısı), After Effects katmanları jsx/band.jsx (ifadeyle dikişsiz kayma, Özelleştir kontrolleri).
 *   txt: hazır metin (BİREBİR; çift boşluklar teke indirilir), custom: kullanıcının yazdığı metin (Reklam bandı sekmesindeki alan)
 *   bandDef: varsayılanlar, kısa kenar 1080 px'e göre (komp / sekans kısa kenarıyla ölçeklenir) */
(function () {
  const K = window.MORAJ;
  if (!K || K.band) return;
  K.band = [
    { sec: "band", id: "band_estate", tr: "Gayrimenkul", en: "Real estate", nm: "Gayrimenkul", isNew: true,
      txt: "Kampanya stoklarla sınırlıdır ve belirtilen tarihler arasında geçerlidir. Videodaki görseller temsilidir ve üretim sürecinde yapay zeka teknolojileri kullanılmıştır. Proje sahibi, proje üzerinde önceden bildirmeksizin değişiklik yapma hakkını saklı tutar." },
    { sec: "band", id: "band_ecom", tr: "E-ticaret", en: "E-commerce", nm: "E-ticaret", isNew: true,
      txt: "Kampanya stoklarla sınırlıdır. Belirli tarihler arasında geçerlidir. Reklamdaki mekan, dekor ve manken görselleri temsilidir ve yapay zeka araçları ile oluşturulmuştur. Satışa sunulan ürünlerin renkleri ekran ayarlarına göre farklılık gösterebilir. İade, değişim ve kampanya koşulları için web sitemizi ziyaret ediniz." },
    { sec: "band", id: "band_custom", tr: "Özel metin", en: "Custom text", nm: "Özel metin", custom: true, isNew: true }
  ];
  // fs yazı (px) · w CSS ağırlığı · ps PostScript adı · h bant yüksekliği · bot alttan boşluk · spd hız (px/sn) · cyc "metin N saniyede bir geçsin" (0 = hız)
  // gap tekrar arası boşluk (boşluk karakteri) · dur süre (sn; Premiere / video klip, dikişsiz döngü için metin turuna yuvarlanır)
  K.bandDef = { fs: 32, w: 500, ps: "ZTHakimi-Medium", col: "#FFFFFF", bcol: "#000000", bop: 100, h: 60, bot: 0, spd: 140, cyc: 0, dir: "rtl", gap: 8, intro: false, dur: 10, snap: true };
  K.bandSpd = { slow: 95, mid: 140, fast: 200 };
})();

/* ==== v5.7 mgtbatch: "Tüm kütüphaneyi üret" kapsamı (js/prmgt.js buildLib, kapsam raporu) ====
 * mgtCover: raporda listelenen kategoriler. Şablon olmayanlar noMgt = sebep kodu (i18n mgt.why):
 *   el   — Çizgi Efektler lisanslı video klipleridir (el/lic_*.mov): Premiere'de hazır klip kalır.
 *   band — Reklam bandının Premiere'de kendi aracı var (özel metin, süreye göre dikişsiz döngü); sabit süreli bir şablon
 *          "Şablon varsa şablon" ile bunun yerine geçip özel metni kaybederdi.
 * mgtBoxed: kutulu yazı türevleri de üretilir (anahtar kimliği <id>_box, P.boxed = true; Premiere'de kutulu yazı açıksa seçilir). */
(function () {
  const K = window.MORAJ; if (!K) return;
  K.mgtCover = ["text", "shape", "counter", "loc", "fx", "band", "el"];
  K.mgtBoxed = true;
  (K.el || []).forEach((p) => { if (p && !p.noMgt) p.noMgt = /^lic_/.test(String(p.file || "")) ? "lic" : "clip"; });
  (K.band || []).forEach((p) => { if (p && !p.noMgt) p.noMgt = "bandPR"; });
})();

/* ==== v5.8 mgtpack: "Tüm kütüphaneyi üret" kapsamı artık js/mgtlib.js packScope (kategori klasörlü paket) ====
 * Kapsam: yazılar (kutusuz + kutulu + tipografi setleri), Reklam bandı (Gayrimenkul, E-ticaret, Özel metin), konum pin /
 * bayrak / bilgi etiketi, şekiller, sayaçlar. Dışarıda: Elementler / Çizgi Efektler / kaplamalar / arka planlar (mov),
 * cihazlar, stiller (ayar katmanı), sesler, haritalar, kamera / geçiş.
 * Reklam bandı KARARI: bant şablonu "Metin" Kaynak Metin'ini Temel Grafikler'de açar; Premiere'de şablon eklenirken bant
 * aracının (özel) metni bu alana yazılır (js/prmgt.js placeCx), kayma ifadeyle sonsuz döngü olduğu için klip boyu serbesttir
 * (şablon 60 sn). Böylece "Şablon varsa şablon" özel metni kaybetmez. Tek öğe sağ tık üretimi bant için kapalı kalır (noMgt). */
