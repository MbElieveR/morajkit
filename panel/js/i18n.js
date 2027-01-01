/* FLUX v4.0 - TR / EN */
window.I18N = {
  tr: {
tabs: { text: "Yazı", camera: "Kamera", trans: "Geçiş", loc: "3D Konum", bg: "Arka Plan", look: "Stil", sfx: "Ses" },
    tabSub: { text: "Sinematik başlıklar ve harf harf animasyonlar", camera: "Klibe uygulanan kamera hareketleri ve sarsıntılar", trans: "İki klibin arasına konan dinamik geçişler ve wipe'lar", loc: "Kamera takibi, konum pinleri, etiketler ve 3D çizgiler", sfx: "Deklanşör, daktilo, baloncuk, flüt ve geçiş sesleri", bg: "Renkleri ayarlanabilen hareketli arka planlar", look: "VHS, film, glitch, piksel, el çizimi ve rüya görünümleri" },
    search: "Efekt ara…", noResult: "Bu aramayla eşleşen efekt yok.",
    lblText: "Etiket", lblSub: "Alt bilgi", lblTextPh: "ör. Satılık Arsa", lblSubPh: "ör. 1.240 m²", color: "Renk", size: "Boyut",
    sizeS: "Küçük", sizeM: "Orta", sizeL: "Büyük", cMint: "Mint", cLav: "Lavanta", cWhite: "Beyaz", cIndigo: "İndigo",
    cAcc: "Vurgu", cBox: "Kutu", cInk: "Yazı", custom: "Özel renk", hex: "Hex",
    vars: { left: "Sol", center: "Orta", right: "Sağ", plain: "Sade", named: "Yazılı", fill: "Dolu", outline: "Kontur", glow: "Parlak" },
    boxed: "Kutu", boxOff: "Kutusuz", boxOn: "Kutulu", tplText: "Şablon yazısı", tplPh: "Başlık Yazısı", txtBox: "Kutu", txtAcc: "Çizgi", dragLoc: "Tıkla ya da kompozisyona sürükleyip bırak", dragHint: "Kartı panelden dışarı sürükle: yeni yazı katmanı",
    defLabel: "Konum", defRoad: "İzmir – Manisa Otoyolu", minPts: (n) => `${n}+ nokta`, areaPts: (n) => `1 veya ${n}+ nokta`,
    play: "Dinle", stop: "Durdur", addAt: "İmlece ekle",
    steps: [
      ["Takibi başlat", "Videoyu seç ve butona bas. FLUX klibi imleçten itibaren en fazla 10 saniyeye kırpar, <b>FLUX Takip</b> ön kompozisyonuna alır ve analizi başlatır."],
      ["Zemini göster", "Analiz bitince yolun ya da zeminin üstünde noktaları seç (hedef daire yere yatık görünsün), sağ tık → <b>Create Solid and Camera</b>. Oluşan katı katmanı (ya da 3+ null'ı) seçip butona bas."],
      ["Çiz ve ekle", "<b>FLUX Çizim Alanı</b> seçili gelir: Pen (G) ile doğrudan zemine yolunu ya da alanını çiz, çizim seçiliyken aşağıdan bir çizgi ya da alan efektine tıkla. Pin ve yazılar için null'u ya da zemini seçip tıkla."]
    ],
    trackBtn: "Kamera Takibini Başlat",
    groundBtn: "Zemin Oluştur",
    prLoc: "3D Konum araçları şimdilik yalnızca After Effects'te çalışır.",
    tempo: "Tempo", soft: "Yumuşak", medium: "Orta", strong: "Güçlü",
    colors: "Renkler", palettes: "Hazır paletler", c1: "Renk 1", c2: "Renk 2", c3: "Zemin", prAE: "Arka Plan ve Stil şimdilik yalnızca After Effects'te çalışır.", camSound: "Ses", sfxOn: "Açık", sfxOff: "Kapalı", licTag: "Lisanslı", sndTag: "Sesiyle birlikte gelir", anim: "Animasyon", modeIn: "Giriş", modeOut: "Çıkış", modeBoth: "Giriş + Çıkış",
    power: "Güç",
    secs: {
      blade: "Yeni: Dinamik başlıklar", cine: "Sinematik başlıklar", char: "Harf harf", block: "Bütün yazı", wipe: "Wipe geçişleri", tmove: "Whip, zoom ve spin geçişleri", dyn: "Dinamik motion blur geçişleri",
      move: "Kamera hareketi", spin: "360° dönüş · hızlı başlar, yavaşlar", edge: "Giriş / Çıkış zoom",
      point: "Konum işaretleri", text3d: "3D yazı ve kutular", line: "Alanlar ve sınırlar", road: "Çizgi animasyonları (yol, rota)", blur: "Dinamik motion blur",
      b_soft: "Yumuşak ve ışıklı", b_toon: "Çizgi film ve grafik", b_digi: "Dijital ve retro", l_retro: "Retro ve dijital", l_art: "Sanatsal", s_camera: "Kamera ve klik", s_type: "Daktilo ve klavye", s_hit: "Çat çat ve klik serisi", s_load: "Yükleme ve sayaç", s_fuse: "Füzyon ve değişme", s_cine: "Sinematik vuruş", s_note: "Pop ve bildirim", s_cartoon: "Çizgi film", s_flow: "Akışkan ve parıltı", s_trans: "Geçiş ve vurgu"
    },
    hint: {
      text: "Bir <b>Text katmanı</b> seç, <b>oynatma imlecini</b> başlangıca koy ve efekte tıkla. Yazı seçili değilse (ya da video seçiliyse) FLUX imleçte <b>Şablon yazısı</b> ile yeni bir yazı katmanı açar; kartı panelden dışarı <b>sürüklemek</b> de yeni yazı açar. <b>Kutulu</b> seçilirse yazının arkasına, yazıyla birlikte hareket eden ve boyuna göre esneyen bir kutu eklenir.",
      textPR: "Timeline'da bir <b>yazı/grafik klip</b> seç, <b>oynatma imlecini</b> başlangıç noktasına koy ve efekte tıkla.",
      camera: "Video katmanını/klibi seç, <b>oynatma imlecini</b> koy ve harekete tıkla. Bu hareketler klibin kendisine uygulanır. İki klip arasında geçiş için <b>Geçiş</b> sekmesini kullan.",
      trans: "<b>Oynatma imlecini</b> iki klibin kesme noktasına koy ve geçişe tıkla. After Effects'te geçiş, kesmeye ortalanmış bir <b>ayar katmanı</b> olarak en üste eklenir: içinde Motion Tile + Transform (gerçek motion blur) vardır, katmanı sürükleyip istediğin kesmeye taşıyabilirsin. ♪ işaretli geçişler <b>Ses: Açık</b> iken sesiyle gelir. Wipe'larda üstteki klip silinir, alttaki görünür.",
      loc: "Kartı <b>tıkla</b> ya da kompozisyona <b>sürükle</b>. Kamera hareket ediyorsa yukarıdaki 3 adımı izle: çizgi ve alanlar zemine oturur, kamerayla birlikte hareket eder. Kamera sabitse Pen ile doğrudan videonun üstüne çizip karta tıklaman yeterli. Alanların çizgi kalınlığı, dolgu opaklığı, köşe yuvarlaklığı, renkleri ve ölçeği <b>Özelleştir</b> panelinden ayarlanır; ölçek değişince çizgi kalınlığı bozulmaz.",
      bg: "Karta tıkla: arka plan kompozisyonun <b>en üstüne</b>, tüm süre boyunca eklenir (hemen görürsün; istersen katmanı aşağı taşı). Renkleri yukarıdan ya da hazır paletlerden seç; After Effects'te de katmandaki <b>Renk 1 / Renk 2 / Renk 3</b> efektlerinden istediğin an değiştirebilirsin.",
      look: "Stil uygulanacak katman(lar)ı seç ve karta tıkla: seçimin <b>üstüne bir ayar katmanı</b> (gerekirse doku katmanı) eklenir ve sadece o katmanların süresince görünür. Hiçbir şey seçmezsen tüm kompozisyona uygulanır. Güç: etkinin yoğunluğu.",
      sfx: "Kartın üstüne gelince ses çalar. Tıklayınca sesi <b>oynatma imlecine</b> ekler: After Effects'te yeni ses katmanı, Premiere'de boş bir ses kanalı.",
      speed: "Video katmanını seç ve <b>oynatma imlecini</b> hızın değişeceği ana koy. Hız, <b>Time Remap keyframe'leri</b> olarak eklenir ve timeline'da açılır: keyframe'leri seçip <b>Graph Editor</b>'de (Speed Graph) istediğin gibi ayarlayabilirsin."
    },
    fastPart: "Hızlı kısım", fast: "Hızlı", veryFast: "Çok hızlı",
    slowPart: "Yavaş kısım", slowmo: "Ağır çekim", normal: "Normal hız",
    change: "Geçiş", smooth: "Yumuşak", hard: "Sert",
    extras: "Ekstra", shake: "Sarsıntı", stabilize: "Stabilize",
    speedDesc: { f2s: "Hızlı ve motion blur'lu başlar, imleçte yumuşakça yavaşlar.", s2f: "Yavaş başlar, imleçte motion blur'lu hıza geçer." },
    prSpeed: "Premiere'de hız, klibin Time Remapping > Speed keyframe'lerine eklenmeye çalışılır (deneysel). Premiere izin vermezse hız noktalarına yüzdeli marker konur. Tam otomatik ve Graph Editor'den ayarlanabilir speed ramp için After Effects'i kullan.",
    newTag: "Yeni", charTag: "harf harf", clipTag: "klip bazlı",
    ready: "Hazır", noHost: "Önizleme modu — Adobe dışında açıldı",
    working: "Uygulanıyor…",
    done: (n) => `Uygulandı · ${n} öğe`,
    ui: {
      feedback: "Geri bildirim", theme: "Tema", dark: "Koyu", light: "Açık", lang: "Dil",
      setTitle: "Ayarlar", setSub: "Paneli kendine göre kişiselleştir. Ayarlar bu bilgisayarda saklanır.", setScale: "Arayüz boyutu", setAcc: "Vurgu rengi", setSkin: "Panel renk skalası", setReset: "Sıfırla", setClose: "Tamam", setDefault: "Varsayılan",
      scales: { s: "Küçük", m: "Normal", l: "Büyük", xl: "Çok büyük" },
      fbTitle: "Geri bildirim gönder",
      fbSub: "Bir hata mı buldun, yeni bir efekt mi istiyorsun? Yaz, doğrudan bize gelsin.",
      fbKinds: { idea: "Fikir", bug: "Hata", effect: "Efekt isteği" },
      fbPlaceholder: "Ne düşünüyorsun?",
      fbSend: "Gönder", fbCancel: "Vazgeç",
      fbSent: "Teşekkürler! E-posta uygulaman açıldı.",
      fbCopied: "Geri bildirim panoya kopyalandı.",
      fbEmpty: "Önce birkaç kelime yaz."
    },
    errors: {
      NO_COMP: "Önce bir kompozisyon aç.",
      NO_LAYER: "Önce bir katman seç.",
      NOT_TEXT: "Bu efekt için bir Text katmanı seç.",
      NO_SEQ: "Aktif bir sekans yok.",
      NO_CLIP: "Timeline'da en az bir klip seç.",
      NO_REMAP: "Bu katmanın hızı değiştirilemez (video veya precomp seç).",
      SHORT_SRC: "Video bu ramp için çok kısa.",
      NO_CUT: "İmleç bir kesmenin yakınında değil ve altında klip yok. İmleci iki klibin birleştiği yere (±0,3 sn) ya da bir klibin üstüne getir.",
      SFX_MISSING: "Ses dosyası bulunamadı. FLUX'u yeniden kurmayı dene:",
      SFX_IMPORT: "Ses projeye eklenemedi.",
      PR_WIPE_FAIL: "Wipe klibi kesmenin üstüne konamadı. Üstte boş bir video izi açıp yeniden dene.",
      LOCKED: "Katman kilitli, önce kilidi aç:",
      AUTO_NULL: "Seçili null yoktu: ekranın ortasına \"FLUX Konum Noktası\" null'u açıldı. Taşıyarak yerini değiştirebilirsin.",
      LINE_DRAWN: "Çizdiğin yol kullanıldı. Pen ile çizdiğin shape katmanı kılavuz olarak gizlendi.",
      LINE_DEFAULT: "Hazır bir çizgi eklendi. Yolu kendin çizmek için: Pen ile videonun üstüne çiz, o katmanı seç ve tekrar tıkla. Ya da katmandaki yolun noktalarını taşı.",
      LINE_2D: "Çizgi null'ın yüzeyine indirilemedi (nokta ufkun üstünde ya da kamera arkasında), ekran üstüne düz çizildi.",
      NEED_3D_TARGET: "Önce takip noktasından oluşturduğun 3D null'ı (veya başka bir 3D katmanı) seç.",
      NEED_POINTS: (n) => `Bu çizgi için en az ${n} null seç. Takip noktalarını seçip sağ tık → Create Multiple Nulls ile her noktayı ayrı null yap.`,
      NEED_FOOTAGE: "Takip için bir video katmanı seç.",
      TRACK_2D: "Takip için katmanın 3D anahtarı kapalı olmalı.",
      TRACK_FAIL: "Kamera takibi başlatılamadı. Animation > Track Camera menüsünü dene.",
      AE_ONLY: "Bu araç şimdilik yalnızca After Effects'te çalışır.",
      FX_PARAM: "Efekt parametresi bulunamadı:",
      UNKNOWN: "Bilinmeyen efekt.",
      HOST: "Desteklenmeyen uygulama.",
      EX: "Hata:"
    },
    warns: {
      PR_CLIPLEVEL: "Premiere harf harf animasyona izin vermiyor; klibin bütününe uygulandı.",
      PR_RAMP_MARKERS: "Premiere hız keyframe'i eklenmesine izin vermedi; hız noktaları marker olarak eklendi.",
      PR_WHIP_FALLBACK: "Bu Premiere sürümünde eski bulanıklık efekti yok; whip, Motion ile yapıldı.",
      NO_PAIR: "Kesmenin diğer tarafında klip yok; sadece tek taraf uygulandı.",
      TEXT_CREATED: "Yazı katmanı seçili değildi; imleçte yeni yazı katmanı oluşturuldu.",
      TEXT_CREATED_NONTEXT: "Seçili katman yazı değil; videoya dokunulmadı, yeni yazı katmanı oluşturuldu.",
      TRANS_PLAYHEAD: "İmlecin yakınında kesme yok; geçiş imlece kondu (katmanı kesmeye sürükleyebilirsin).",
      PR_BOX: "Premiere'de kutu otomatik eklenemiyor; kutuyu Essential Graphics'ten ekleyebilirsin.",
      IN_CLIP: "İmleç kesme noktasında değildi; geçiş imleçte tek parça uygulandı.",
      PLAYHEAD_MOVED: "İmleç klibin dışındaydı; efekt klibin başına kuruldu.",
      SHORT_SRC_MOVED: "Video kısa olduğu için geçiş noktası öne alındı.",
      NO_PIXEL_MB: "Pixel Motion Blur eklenemedi.",
      NO_MARKERS: "Marker eklenemedi.",
      NO_QE_FX: "Blur otomatik eklenemedi.",
      NO_MBLUR: "Motion blur için Transform eklenemedi.",
      NO_QE_WARP: "Warp Stabilizer otomatik eklenemedi.",
      WARP_NEST: "Warp eklendi; hız değiştirmeden önce klibi Nest yap.",
      WARP_FAIL: "Warp Stabilizer eklenemedi.",
      WARP_ANALYZE: "Warp analizi arka planda sürüyor.",
      SKIPPED_NON_TEXT: "Yazı olmayan katmanlar atlandı.",
      PR_CINE_SIMPLE: "Premiere'de bu efektin sade hali uygulandı (ölçek, opaklık, blur).",
      WIPE_FREEZE: "Video yetmediği için klibin ilk/son karesi geçiş boyunca donduruldu.",
      WIPE_COVER: "Premiere kare veremedi: renkli FLUX wipe'ı kondu",
      PR_REMAP_OK: "Hız keyframe'leri Time Remapping > Speed'e eklendi (deneysel). Effect Controls'ten ayarlayabilirsin.",
      TRACK_STARTED: "Takip başladı. Analiz bitince zemindeki noktaları seçip sağ tık → Create Solid and Camera, sonra Zemin Oluştur.",
      TRACK_PRECOMP: "Video FLUX Takip ön kompozisyonuna alındı ve açıldı. 3D öğeleri bu kompozisyonun içine ekle.",
      TRACK_CUT: "Klip 10 saniyeye kırpıldı (imleçten itibaren).",
      GROUND_DRAW: "Zemin hazır. FLUX Çizim Alanı seçili: Pen (G) ile zemine çiz, çizim seçiliyken bir çizgi ya da alan efektine tıkla. Çizim Alanı render'a girmez.",
      GROUND_UPRIGHT: "Bu null dik duruyor (yere yatık değil), çizgi zemine oturmayabilir. Create Solid kullan ya da yolun üstünde 3+ null seçip Zemin Oluştur'a bas.",
      LINE_GROUND: "Çizim zemine oturtuldu; kamerayla birlikte hareket eder.",
      LINE_CLIPPED: "Çizimin ufkun üstünde kalan birkaç noktası atlandı; kalan kısım zemine oturtuldu.",
      PLANE_AREA: "Tek null seçildi: alan null'ın yüzeyine yatırıldı. Yön yanlışsa null'ın Orientation değerini çevir.",
      SKIPPED_2D: "3D olmayan katmanlar atlandı.",
      WIPE_IN_CLIP: "İmleç kesmede değildi; klip imleçten itibaren silindi, altındaki görünür.",
      SFX_OVERWRITE: "Boş ses kanalı yoktu; ses son kanala eklendi.",
      SFX_SKIP: "Hareket uygulandı ama sesi eklenemedi (ses dosyası bulunamadı).",
      BG_FALLBACK: "4 renkli gradyan eklenemedi; aynı renklerle Mood Işık kuruldu.",
      NO_CAMERA: "Kompozisyonda kamera yok; öğe eklendi ama kamerayla hareket etmesi için takip kamerası gerekir."
    }
  },
  en: {
    tabs: { text: "Text", camera: "Camera", trans: "Transitions", loc: "3D Location", bg: "Backgrounds", look: "Looks", sfx: "Sound" },
    tabSub: { text: "Cinematic titles and per-character animation", camera: "Camera moves and shakes applied to a clip", trans: "Dynamic transitions and wipes placed between two clips", loc: "Camera tracking, location pins, callouts and 3D lines", sfx: "Shutter, typewriter, bubbles, flute and transition sounds", bg: "Animated backgrounds with editable colors", look: "VHS, film, glitch, pixel, hand-drawn and dreamy looks" },
    search: "Search effects…", noResult: "No effect matches this search.",
    lblText: "Label", lblSub: "Detail", lblTextPh: "e.g. Land for sale", lblSubPh: "e.g. 1,240 m²", color: "Color", size: "Size",
    sizeS: "Small", sizeM: "Medium", sizeL: "Large", cMint: "Mint", cLav: "Lavender", cWhite: "White", cIndigo: "Indigo",
    cAcc: "Accent", cBox: "Box", cInk: "Text", custom: "Custom color", hex: "Hex",
    vars: { left: "Left", center: "Center", right: "Right", plain: "Plain", named: "With text", fill: "Solid", outline: "Outline", glow: "Glow" },
    boxed: "Box", boxOff: "No box", boxOn: "Boxed", tplText: "Template text", tplPh: "Title Text", txtBox: "Box", txtAcc: "Line", dragLoc: "Click or drag and drop onto the composition", dragHint: "Drag a card out of the panel: new text layer",
    defLabel: "Location", defRoad: "Coastal Highway", minPts: (n) => `${n}+ points`, areaPts: (n) => `1 or ${n}+ points`,
    play: "Listen", stop: "Stop", addAt: "Add at playhead",
    steps: [
      ["Start tracking", "Select the video and press the button. FLUX trims the clip to at most 10 seconds from the playhead, moves it into a <b>FLUX Takip</b> precomp and starts the analysis."],
      ["Mark the ground", "When the analysis is done, select points on the road or ground (the target circle should lie flat), right-click → <b>Create Solid and Camera</b>. Select that solid (or 3+ nulls) and press the button."],
      ["Draw and add", "<b>FLUX Çizim Alanı</b> comes selected: draw your road or area right on the ground with the Pen (G), then keep the drawing selected and click a line or area effect below. For pins and labels select the null or the ground and click."]
    ],
    trackBtn: "Start Camera Tracking",
    groundBtn: "Create Ground",
    prLoc: "3D Location tools currently work in After Effects only.",
    tempo: "Tempo", soft: "Soft", medium: "Medium", strong: "Strong",
    colors: "Colors", palettes: "Palettes", c1: "Color 1", c2: "Color 2", c3: "Base", prAE: "Backgrounds and Looks currently work in After Effects only.", camSound: "Sound", sfxOn: "On", sfxOff: "Off", licTag: "Licensed", sndTag: "Comes with its own sound", anim: "Animate", modeIn: "In", modeOut: "Out", modeBoth: "In + Out",
    power: "Power",
    secs: {
      b_soft: "Soft and glowing", b_toon: "Cartoon and graphic", b_digi: "Digital and retro", l_retro: "Retro and digital", l_art: "Artistic",
      blade: "New: Dynamic titles", cine: "Cinematic titles", char: "Per character", block: "Whole text", wipe: "Wipe transitions", tmove: "Whip, zoom and spin transitions", dyn: "Dynamic motion blur transitions",
      move: "Camera moves", spin: "360° spin · fast start, slow finish", edge: "In / out zoom",
      text3d: "3D text and boxes", blur: "Dynamic motion blur",
      s_camera: "Camera and clicks", s_type: "Typewriter and keyboard", s_hit: "Snaps and click runs", s_load: "Loading and counting", s_fuse: "Fusion and change", s_cine: "Cinematic hits", s_note: "Pops and alerts", s_cartoon: "Cartoon", s_flow: "Flowing and sparkle", s_trans: "Transitions and hits",
      point: "Location markers", line: "Areas and borders", road: "Line animations (roads, routes)"
    },
    hint: {
      text: "Select a <b>Text layer</b>, park the <b>playhead</b> and click an effect. With no text layer selected (or a video selected) FLUX creates a new text layer at the playhead using the <b>Template text</b>; dragging a card out of the panel also creates one. <b>Boxed</b> adds a box behind the text that follows it and resizes with it.",
      textPR: "Select a <b>text/graphic clip</b>, park the <b>playhead</b> at the start point, then click an effect.",
      camera: "Select a layer/clip, park the <b>playhead</b> and click a move. These moves are applied to the clip itself. For a transition between two clips use the <b>Transitions</b> tab.",
      trans: "Park the <b>playhead</b> on the cut between two clips and click a transition. In After Effects it is added on top as an <b>adjustment layer</b> centered on the cut (Motion Tile + Transform with real motion blur); drag it to any cut you like. Transitions marked ♪ bring their own sound when <b>Sound: On</b>. Wipes erase the upper clip to reveal the lower one.",
      loc: "<b>Click</b> a card or <b>drag</b> it into the comp. If the camera moves, follow the 3 steps above: lines and areas sit on the ground and move with the camera. If the camera is static, just draw with the Pen right on the video and click a card. Line width, fill opacity, corner roundness, colors and scale of areas are set in the <b>Customize</b> panel; scaling never changes the line width.",
      bg: "Click a card: the background is added at the <b>top</b> of the comp for its full duration (move it down if you like). Pick colors above or from the palettes; in After Effects you can change them any time with the <b>Renk 1 / Renk 2 / Renk 3</b> effects on the layer.",
      look: "Select the layer(s) and click a look: an <b>adjustment layer</b> (plus a texture layer when needed) is added above them for their duration. With nothing selected it covers the whole comp. Power sets the strength.",
      sfx: "Hover a card to hear it. Click to add the sound at the <b>playhead</b>: a new audio layer in After Effects, a free audio track in Premiere.",
      speed: "Select the video layer and park the <b>playhead</b> where the speed should change. Speed is added as <b>Time Remap keyframes</b> and revealed on the timeline: select them and fine-tune in the <b>Graph Editor</b> (Speed Graph)."
    },
    fastPart: "Fast part", fast: "Fast", veryFast: "Very fast",
    slowPart: "Slow part", slowmo: "Slow motion", normal: "Normal speed",
    change: "Change", smooth: "Smooth", hard: "Hard",
    extras: "Extras", shake: "Shake", stabilize: "Stabilize",
    speedDesc: { f2s: "Starts fast with motion blur, eases into slow at the playhead.", s2f: "Starts slow, ramps into blurred speed at the playhead." },
    prSpeed: "In Premiere, speed is written to the clip's Time Remapping > Speed keyframes (experimental). If Premiere refuses, percentage markers are placed instead. Use After Effects for a fully automatic ramp you can tune in the Graph Editor.",
    newTag: "New", charTag: "per char", clipTag: "clip-level",
    ready: "Ready", noHost: "Preview mode — opened outside Adobe",
    working: "Applying…",
    done: (n) => `Applied · ${n} item${n === 1 ? "" : "s"}`,
    ui: {
      feedback: "Feedback", theme: "Theme", dark: "Dark", light: "Light", lang: "Language",
      setTitle: "Settings", setSub: "Personalize the panel. Settings are saved on this computer.", setScale: "Interface size", setAcc: "Accent color", setSkin: "Panel color scale", setReset: "Reset", setClose: "Done", setDefault: "Default",
      scales: { s: "Small", m: "Normal", l: "Large", xl: "Extra large" },
      fbTitle: "Send feedback",
      fbSub: "Found a bug or want a new effect? Write it here and it comes straight to us.",
      fbKinds: { idea: "Idea", bug: "Bug", effect: "Effect request" },
      fbPlaceholder: "What's on your mind?",
      fbSend: "Send", fbCancel: "Cancel",
      fbSent: "Thanks! Your mail app has been opened.",
      fbCopied: "Feedback copied to clipboard.",
      fbEmpty: "Write a few words first."
    },
    errors: {
      NO_COMP: "Open a composition first.",
      NO_LAYER: "Select a layer first.",
      NOT_TEXT: "Select a Text layer for this effect.",
      NO_SEQ: "No active sequence.",
      NO_CLIP: "Select at least one clip on the timeline.",
      NO_REMAP: "This layer's speed can't be changed (pick footage or a precomp).",
      SHORT_SRC: "The footage is too short for this ramp.",
      NO_CUT: "The playhead isn't near a cut and no clip is under it. Park it where two clips meet (±0.3 s) or over a clip.",
      SFX_MISSING: "Sound file not found. Try reinstalling FLUX:",
      SFX_IMPORT: "The sound couldn't be added to the project.",
      PR_WIPE_FAIL: "The wipe clip couldn't be placed over the cut. Add an empty video track above and try again.",
      LOCKED: "The layer is locked, unlock it first:",
      AUTO_NULL: "No null was selected: a \"FLUX Konum Noktası\" null was created at screen center. Move it to reposition.",
      LINE_DRAWN: "Your drawn path was used. The Pen shape layer was hidden as a guide.",
      LINE_DEFAULT: "A default line was added. To draw your own: draw on the video with the Pen tool, select that layer and click again. Or move the path points on the layer.",
      LINE_2D: "The line could not be laid on the null's surface (point above the horizon or behind the camera), so it was drawn flat on screen.",
      NEED_3D_TARGET: "First select the 3D null you created from a track point (or another 3D layer).",
      NEED_POINTS: (n) => `Select at least ${n} nulls for this line. Select the track points and right-click → Create Multiple Nulls to make one null per point.`,
      NEED_FOOTAGE: "Select a footage layer to track.",
      TRACK_2D: "Turn off the layer's 3D switch before tracking.",
      TRACK_FAIL: "Couldn't start camera tracking. Try Animation > Track Camera.",
      AE_ONLY: "This tool currently works in After Effects only.",
      FX_PARAM: "Effect parameter not found:",
      UNKNOWN: "Unknown effect.",
      HOST: "Unsupported application.",
      EX: "Error:"
    },
    warns: {
      PR_CLIPLEVEL: "Premiere doesn't allow per-character animation; applied to the whole clip.",
      PR_RAMP_MARKERS: "Speed points added as markers.",
      PR_WHIP_FALLBACK: "This Premiere version lacks the old blur effect; whip done with Motion.",
      NO_PAIR: "No clip on the other side of the cut; only one half was applied.",
      TEXT_CREATED: "No text layer was selected; a new text layer was created at the playhead.",
      TEXT_CREATED_NONTEXT: "The selected layer isn't text; it was left untouched and a new text layer was created.",
      TRANS_PLAYHEAD: "No cut near the playhead; the transition was placed at the playhead (drag the layer to a cut).",
      PR_BOX: "Premiere can't add the box automatically; add it from Essential Graphics.",
      IN_CLIP: "Playhead wasn't on a cut; the transition was applied there as one move.",
      PLAYHEAD_MOVED: "Playhead was outside the clip; effect placed at the clip start.",
      SHORT_SRC_MOVED: "Footage is short, so the change point was moved earlier.",
      NO_PIXEL_MB: "Couldn't add Pixel Motion Blur.",
      NO_MARKERS: "Couldn't add markers.",
      NO_QE_FX: "Couldn't add blur automatically.",
      NO_MBLUR: "Couldn't add Transform for motion blur.",
      NO_QE_WARP: "Couldn't add Warp Stabilizer automatically.",
      WARP_NEST: "Warp added; nest the clip before changing speed.",
      WARP_FAIL: "Couldn't add Warp Stabilizer.",
      WARP_ANALYZE: "Warp is analyzing in the background.",
      SKIPPED_NON_TEXT: "Non-text layers were skipped.",
      PR_CINE_SIMPLE: "A simplified version was applied in Premiere (scale, opacity, blur).",
      WIPE_FREEZE: "Footage was too short, so the first/last frame is held during the wipe.",
      WIPE_COVER: "Premiere couldn't export frames: the colour FLUX wipe was placed",
      PR_REMAP_OK: "Speed keyframes added to Time Remapping > Speed (experimental). Adjust them in Effect Controls.",
      TRACK_STARTED: "Tracking started. When it finishes, select ground points and right-click → Create Solid and Camera, then Create Ground.",
      TRACK_PRECOMP: "The video was moved into the FLUX Takip precomp and opened. Add 3D items inside this comp.",
      TRACK_CUT: "The clip was trimmed to 10 seconds (from the playhead).",
      GROUND_DRAW: "Ground ready. FLUX Çizim Alanı is selected: draw on the ground with the Pen (G), keep the drawing selected and click a line or area effect. The drawing area does not render.",
      GROUND_UPRIGHT: "This null stands upright (not lying on the ground), so the line may not sit on the ground. Use Create Solid, or select 3+ nulls on the road and press Create Ground.",
      LINE_GROUND: "The drawing was laid on the ground and moves with the camera.",
      LINE_CLIPPED: "A few points of the drawing above the horizon were skipped; the rest sits on the ground.",
      PLANE_AREA: "One null selected: the area was laid on the null's surface. If it faces the wrong way, flip the null's Orientation.",
      SKIPPED_2D: "Non-3D layers were skipped.",
      WIPE_IN_CLIP: "The playhead wasn't on a cut; the clip wipes away from the playhead, revealing what's below.",
      SFX_OVERWRITE: "No free audio track; the sound was placed on the last track.",
      SFX_SKIP: "The move was applied but its sound could not be added (file not found).",
      BG_FALLBACK: "The 4-color gradient could not be added; Mood Lighting was built with the same colors.",
      NO_CAMERA: "No camera in this comp; the item was added, but it needs a tracked camera to move with the shot."
    }
  }
};

/* v4.1: Stüdyo yerleşimi (Keşfet, Favoriler) + Şekil Öğeleri */
(function () {
  const add = {
    tr: {
      tabs: { home: "Keşfet", fav: "Favoriler", shape: "Şekiller" },
      tabSub: { home: "Tüm FLUX kütüphanen tek yerde", fav: "Yıldızladığın efektler", shape: "Oklar, daire içine alma, imleç, beğeni, zil, patlama ve çizgi animasyonları" },
      navSec: "Kütüphane",
      secs: { sh_arrow: "Oklar", sh_mark: "Vurgula ve işaretle", sh_ui: "Arayüz ve sosyal medya", sh_burst: "Çizgi, patlama ve parıltı" },
      hint: {
        shape: "Karta tıkla: şekil, kompozisyonun <b>en üstüne</b> ve <b>oynatma imlecine</b> yeni bir shape katmanı olarak eklenir. Bir katman seçiliyse şekil o katmanın üstüne ortalanır; <b>Daire / Kare / Köşe / Altını Çiz</b> seçili katmanın boyuna göre ayarlanır. Renk ve kalınlığı sonradan katmandaki <b>Renk 1 / Renk 2</b> ve <b>Kalınlık</b> efektlerinden değiştirebilirsin.",
        fav: "Herhangi bir karttaki <b>yıldıza</b> bas, efekt burada toplansın."
      },
      prShape: "Şekil öğeleri şimdilik yalnızca After Effects'te çalışır.",
      thick: "Kalınlık", thin: "İnce", mid: "Orta", bold: "Kalın", btnText: "Buton yazısı", btnPh: "ABONE OL",
      hQuick: "Hızlı erişim", hFeat: "Öne çıkanlar", hTools: "Araçlar", seeAll: "Tümünü gör",
      hero: [
        { k: "shape", eye: "FLUX'ta yeni", t: "Şekil Öğeleri", d: "Oklar, daire içine alma, imleç tıklaması, abone ol butonu ve patlamalar. Tek tıkla, düzenlenebilir shape katmanı olarak.", cta: "Keşfet" },
        { k: "text", eye: "Yazı", t: "Sinematik Başlıklar", d: "Gerçek After Effects eğrileriyle hazırlanmış başlık animasyonları. Önizlemede gördüğün, uyguladığın olur.", cta: "Yazılara git" },
        { k: "loc", eye: "3D Konum", t: "Haritalar ve Pinler", d: "Kamera takibi, konum pinleri, etiketler ve yola yatan çizgi animasyonları.", cta: "Konuma git" }
      ],
      tools: {
        track: ["Kamera Takibi", "Seçili videoyu 3D takibe başlat"],
        newText: ["Yeni Başlık", "İmleçte şablon yazısıyla başlık aç"],
        update: ["Güncellemeler", "Yeni efekt paketlerini denetle"]
      },
      favAdd: "Favorilere ekle", favDel: "Favorilerden çıkar", favEmpty: "Henüz favori yok. Bir karttaki yıldıza bas.",
      lcTitle: "Yerel kütüphane", lcSub: (n, m) => `${n} efekt · ${m} modül`
    },
    en: {
      tabs: { home: "Explore", fav: "Favorites", shape: "Shapes" },
      tabSub: { home: "Your whole FLUX library in one place", fav: "Effects you starred", shape: "Arrows, circle-arounds, cursor, like, bell, bursts and line animations" },
      navSec: "Library",
      secs: { sh_arrow: "Arrows", sh_mark: "Highlight and mark", sh_ui: "UI and social", sh_burst: "Lines, bursts and sparkles" },
      hint: {
        shape: "Click a card: the shape is added as a new shape layer at the <b>top</b> of the comp, starting at the <b>playhead</b>. With a layer selected the shape is centered on it; <b>Circle / Box / Corners / Underline</b> size to the selected layer. Change color and weight later from the layer's <b>Color 1 / Color 2</b> and <b>Weight</b> effects.",
        fav: "Press the <b>star</b> on any card to collect it here."
      },
      prShape: "Shape elements currently work in After Effects only.",
      thick: "Weight", thin: "Thin", mid: "Medium", bold: "Bold", btnText: "Button text", btnPh: "SUBSCRIBE",
      hQuick: "Quick access", hFeat: "Featured", hTools: "Tools", seeAll: "View all",
      hero: [
        { k: "shape", eye: "New in FLUX", t: "Shape Elements", d: "Arrows, circle-arounds, cursor clicks, a subscribe button and bursts. One click, as an editable shape layer.", cta: "Explore" },
        { k: "text", eye: "Text", t: "Cinematic Titles", d: "Title animations built on real After Effects curves. What you preview is what you get.", cta: "Go to text" },
        { k: "loc", eye: "3D Location", t: "Maps and Pins", d: "Camera tracking, location pins, callouts and road-hugging line animations.", cta: "Go to location" }
      ],
      tools: {
        track: ["Camera Tracking", "Start 3D tracking on the selected video"],
        newText: ["New Title", "Open a title with the template text at the playhead"],
        update: ["Updates", "Check for new effect packs"]
      },
      favAdd: "Add to favorites", favDel: "Remove from favorites", favEmpty: "No favorites yet. Press the star on a card.",
      lcTitle: "Local library", lcSub: (n, m) => `${n} effects · ${m} modules`
    }
  };
  for (const l in add) {
    const t = window.I18N[l], a = add[l];
    for (const k in a) {
      if (a[k] && typeof a[k] === "object" && !Array.isArray(a[k]) && typeof t[k] === "object") Object.assign(t[k], a[k]);
      else t[k] = a[k];
    }
  }
})();

/* v4.2: Sayaçlar, Elementler, yazı paketi, Özelleştir */
(function () {
  const add = {
    tr: {
      tabs: { counter: "Sayaçlar", fx: "Elementler" },
      tabSub: { counter: "Sayı, fiyat, puan, yüzde, kronometre, geri sayım ve reklam süre çubuğu", fx: "Çizgi film tarzı 2D elementler: elektrik, enerji, ateş, patlama, duman, sıvı" },
      secs: { ct_num: "Sayılar", ct_time: "Zaman", fx_energy: "Enerji ve elektrik", fx_fire: "Ateş ve patlama", fx_air: "Duman, toz ve sıvı" },
      hint: {
        counter: "Karta tıkla: sayaç, oynatma imlecinde <b>kendi prekompozisyonunda</b> gelir; konumunu ve boyutunu serbestçe değiştirebilirsin. Sayıları, etiketi ve renkleri sonradan <b>Özelleştir</b> ile (katmanı seçip sağ üstteki düğme) ya da prekompun içindeki <b>Kontrol</b> katmanından değiştir. Bitiş değerini boş bırakırsan kartta görünen değer kullanılır.",
        fx: "Karta tıkla: element, oynatma imlecinde <b>kendi prekompozisyonunda</b> gelir (katman seçiliyse onun üstüne). Renk <b>Otomatik</b> iken her element kendi renginde gelir (ateş turuncu, elektrik mavi). Renk, boyut ve parlaklığı sonradan <b>Özelleştir</b> ile değiştirebilirsin."
      },
      prMod: "Bu bölüm şimdilik yalnızca After Effects'te çalışır.",
      pack: "Paket", packPre: "Prekompoz", packLayer: "Katman",
      ctTo: "Bitiş değeri", ctToPh: "otomatik", ctDur: "Süre", fxAuto: "Otomatik", fxOwn: "Özel",
      sizeS: "Küçük", sizeM: "Orta", sizeL: "Büyük",
      cust: "Özelleştir", custEye: "Özelleştir", custNone: "Özelleştirilecek bir FLUX öğesi seç", custRead: "Seçimi yeniden oku", custSaved: "Uygulandı",
      custEmpty: "Bu katmanda düzenlenebilir yazı ya da kontrol bulunamadı.", custHelp: "After Effects'te tek bir FLUX katmanı (yazı, sayaç, element ya da şekil) seç ve <b>Seçimi yeniden oku</b>'ya bas.",
      custTexts: "Yazılar", custColors: "Renkler", custValues: "Değerler",
      warns2: { PACKED: "Yazı prekompoz olarak paketlendi: konum ve ölçeği serbestçe değiştirebilirsin", PACK_FAIL: "Yazı prekompoz yapılamadı, katman olarak bırakıldı" },
      err2: { CUST_ONE: "Tek bir katman seç." }
    },
    en: {
      tabs: { counter: "Counters", fx: "Elements" },
      tabSub: { counter: "Numbers, price, rating, percent, stopwatch, countdown and ad timer bar", fx: "Cartoon-style 2D elements: electric, energy, fire, explosion, smoke, liquid" },
      secs: { ct_num: "Numbers", ct_time: "Time", fx_energy: "Energy and electric", fx_fire: "Fire and explosion", fx_air: "Smoke, dust and liquid" },
      hint: {
        counter: "Click a card: the counter arrives at the playhead in its <b>own precomp</b>, so you can move and scale it freely. Change numbers, label and colors later with <b>Customize</b> (select the layer, button top right) or the <b>Kontrol</b> layer inside the precomp. Leave the end value empty to use the value shown on the card.",
        fx: "Click a card: the element arrives at the playhead in its <b>own precomp</b> (on top of the selected layer, if any). With color set to <b>Auto</b> each element keeps its own color (orange fire, blue electric). Change color, size and glow later with <b>Customize</b>."
      },
      prMod: "This section currently works in After Effects only.",
      pack: "Package", packPre: "Precomp", packLayer: "Layer",
      ctTo: "End value", ctToPh: "auto", ctDur: "Duration", fxAuto: "Auto", fxOwn: "Custom",
      sizeS: "Small", sizeM: "Medium", sizeL: "Large",
      cust: "Customize", custEye: "Customize", custNone: "Select a FLUX item to customize", custRead: "Read selection again", custSaved: "Applied",
      custEmpty: "No editable text or controls found on this layer.", custHelp: "Select a single FLUX layer (text, counter, element or shape) in After Effects and press <b>Read selection again</b>.",
      custTexts: "Texts", custColors: "Colors", custValues: "Values",
      warns2: { PACKED: "Text packaged as a precomp: move and scale it freely", PACK_FAIL: "Couldn't precompose the text, left as a layer" },
      err2: { CUST_ONE: "Select a single layer." }
    }
  };
  for (const l in add) {
    const t = window.I18N[l], a = add[l];
    Object.assign(t.warns, a.warns2); Object.assign(t.errors, a.err2); delete a.warns2; delete a.err2;
    for (const k in a) {
      if (a[k] && typeof a[k] === "object" && !Array.isArray(a[k]) && typeof t[k] === "object") Object.assign(t[k], a[k]);
      else t[k] = a[k];
    }
  }
})();
(function () { Object.assign(window.I18N.tr, { d1: "1 sn", d2: "2 sn", d3: "3 sn", d5: "5 sn" }); Object.assign(window.I18N.en, { d1: "1 s", d2: "2 s", d3: "3 s", d5: "5 s" }); })();
(function () {
  window.I18N.tr.hero.unshift({ k: "fx", eye: "FLUX'ta yeni", t: "2D Elementler", d: "Elektrik, enerji, ateş, patlama, duman ve sıvı. Çizgi film tarzı, renkleri düzenlenebilir, kendi prekompunda.", cta: "Keşfet" });
  window.I18N.en.hero.unshift({ k: "fx", eye: "New in FLUX", t: "2D Elements", d: "Electric, energy, fire, explosion, smoke and liquid. Cartoon style, editable colors, in their own precomp.", cta: "Explore" });
  window.I18N.tr.hero[1].eye = "Şekiller"; window.I18N.en.hero[1].eye = "Shapes";
})();

/* v4.3: yeni yerleşim (açık tema), Çizgi Efektler, Kaplamalar, Araçlar, bildirimler, seç + ekle */
(function () {
  const add = {
    tr: {
      tabs: { home: "Ana Sayfa", lib: "Varlıklar", tools: "Araçlar", fav: "Favoriler", el: "Çizgi Efektler", overlay: "Kaplamalar" },
      tabSub: { lib: "FLUX'taki her şey tek yerde", tools: "Özelleştirici, 3D takip ve panel araçları", el: "Hazır çizgi film efektleri: ateş, yıldırım, duman, buhar, sıçrama. Saydam, After Effects ve Premiere Pro'da çalışır", overlay: "Spor, fitness ve sokak modası videoları için toz, grenli film, grunge ve VHS kaplamaları" },
      secs: { el_fire: "Ateş", el_energy: "Enerji ve ışık", el_smoke: "Duman ve buhar", el_fun: "Su ve eğlence" },
      hint: {
        el: "Karta tıkla, sonra alttaki <b>Kompozisyona Ekle</b>'ye bas (ya da çift tıkla). Element oynatma imlecine saydam olarak gelir; After Effects'te katman seçiliyse onun üstüne yerleşir. Premiere Pro'da boş bir üst video kanalına eklenir.",
        overlay: "Kaplama tüm kompozisyona (katman seçiliyse onun süresine) en üst katman olarak eklenir. Yoğunluk, hız ve rengi sonradan <b>Özelleştir</b> ile değiştirebilirsin."
      },
      sgApp: "Uygulama", sgLib: "Kütüphane", appOn: "Bağlı", appOff: "",
      hFeat: "Öne çıkanlar", seeAll: "Tümünü gör", all: "Tümü",
      items: (n) => n + " öğe", sounds: (n) => n + " ses",
      tileSub: { text: "animasyon", camera: "hareket", trans: "geçiş", loc: "harita öğesi", shape: "şekil", counter: "sayaç", fx: "element", el: "çizgi efekt", overlay: "kaplama", bg: "arka plan", look: "stil", sfx: "ses" },
      elFlip: "Yön", flipOff: "Normal", flipOn: "Aynalı", elLoop: "Oynatma", loopOff: "Bir kez", loopOn: "Döngü",
      ovAmt: "Yoğunluk", amtLow: "Hafif", amtMid: "Orta", amtHigh: "Güçlü", ovBlend: "Karışım", blAuto: "Otomatik", blScreen: "Ekran", blOverlay: "Bindirme", blMultiply: "Çarp", ovFps: "Titreme", f8: "8 fps", f12: "12 fps", f24: "24 fps",
      ctaAE: "Kompozisyona Ekle", ctaPR: "Sekansa Ekle", ctaNone: "Bir öğe seç", ctaPick: "Seçili",
      notif: "Bildirimler", notifClear: "Tümünü okundu say", notifEmpty: "Yeni bildirim yok.",
      news43: ["FLUX 6: yeni arayüz", "Ana Sayfa, büyük canlı önizleme, renk paleti ve 8 yeni dinamik başlık."],
      newsEl: ["Çizgi Efektler yenilendi", "15 efekt baştan çizildi: rengi, konturu ve boyutu değişir. Premiere Pro'da da çalışır."],
      newsOv: ["Kaplamalar geldi", "Toz, film greni, grunge, VHS ve ışık sızıntısı kaplamaları."],
      newsWn: (v) => ["FLUX " + v + " yenilikleri", "Bu sürümde neler geldi? Tıkla, gör."],
      newsUpd: (v) => ["Güncelleme var: v" + v, "Ayarlar'dan tek tıkla güncelleyebilirsin."],
      setLang: "Dil", setClick: "Kartlar", clickSel: "Seç, sonra ekle", clickNow: "Tek tıkla ekle", setFbL: "Geri bildirim", setFbB: "Görüş gönder",
      toolT: {
        cust: ["Özelleştirici", "Seçili FLUX öğesinin yazı, renk ve değerlerini düzenle"],
        track: ["3D Kamera Takibi", "Videoyu tek tıkla takip et, kamerayı oluştur"],
        newText: ["Yeni Yazı", "Oynatma imlecine sinematik bir başlık ekle"],
        update: ["Güncellemeleri Denetle", "FLUX'un yeni sürümü var mı bak"],
        settings: ["Ayarlar", "Tema, dil, boyut ve kart davranışı"],
        feedback: ["Geri Bildirim", "Fikir, hata ya da istek gönder"]
      },
      heroLib: "Varlıkları Keşfet", heroNew: "Yenilikler"
    },
    en: {
      tabs: { home: "Home", lib: "Assets", tools: "Tools", fav: "Favorites", el: "Cartoon FX", overlay: "Overlays" },
      tabSub: { lib: "Everything in FLUX in one place", tools: "Customizer, 3D tracking and panel tools", el: "Ready-made cartoon effects: fire, lightning, smoke, steam, splash. Transparent, works in After Effects and Premiere Pro", overlay: "Dust, film grain, grunge and VHS overlays for sport, fitness and street fashion videos" },
      secs: { el_fire: "Fire", el_energy: "Energy and light", el_smoke: "Smoke and steam", el_fun: "Water and fun" },
      hint: {
        el: "Click a card, then press <b>Insert to Composition</b> below (or double-click). The element lands at the playhead with transparency; in After Effects it sits on the selected layer. In Premiere Pro it goes to a free upper video track.",
        overlay: "The overlay covers the whole composition (or the selected layer's duration) as the top layer. Change amount, speed and color later with <b>Customize</b>."
      },
      sgApp: "Apps", sgLib: "Library", appOn: "Connected", appOff: "",
      hFeat: "Featured", seeAll: "View all", all: "All",
      items: (n) => n + (n === 1 ? " item" : " items"), sounds: (n) => n + " sounds",
      tileSub: { text: "animations", camera: "moves", trans: "transitions", loc: "map items", shape: "shapes", counter: "counters", fx: "elements", el: "cartoon fx", overlay: "overlays", bg: "backgrounds", look: "looks", sfx: "sounds" },
      elFlip: "Direction", flipOff: "Normal", flipOn: "Mirrored", elLoop: "Playback", loopOff: "Once", loopOn: "Loop",
      ovAmt: "Amount", amtLow: "Light", amtMid: "Medium", amtHigh: "Strong", ovBlend: "Blend", blAuto: "Auto", blScreen: "Screen", blOverlay: "Overlay", blMultiply: "Multiply", ovFps: "Jitter", f8: "8 fps", f12: "12 fps", f24: "24 fps",
      ctaAE: "Insert to Composition", ctaPR: "Insert to Sequence", ctaNone: "Pick an item", ctaPick: "Selected",
      notif: "Notifications", notifClear: "Mark all as read", notifEmpty: "No new notifications.",
      news43: ["FLUX 6: new interface", "Home page, large live preview, color palette and 8 new dynamic titles."],
      newsEl: ["Cartoon FX, redrawn", "15 effects drawn from scratch: change color, outline and size. Also works in Premiere Pro."],
      newsOv: ["Overlays are here", "Dust, film grain, grunge, VHS and light leak overlays."],
      newsWn: (v) => ["What's new in FLUX " + v, "Click to see what this version brings."],
      newsUpd: (v) => ["Update available: v" + v, "Update with one click in Settings."],
      setLang: "Language", setClick: "Cards", clickSel: "Select, then insert", clickNow: "Insert on click", setFbL: "Feedback", setFbB: "Send feedback",
      toolT: {
        cust: ["Customizer", "Edit texts, colors and values of the selected FLUX item"],
        track: ["3D Camera Track", "Track the footage and build the camera in one click"],
        newText: ["New Title", "Add a cinematic title at the playhead"],
        update: ["Check for Updates", "See if a new FLUX version is out"],
        settings: ["Settings", "Theme, language, size and card behavior"],
        feedback: ["Feedback", "Send an idea, bug or request"]
      },
      heroLib: "Explore Assets", heroNew: "What's New"
    }
  };
  for (const l in add) {
    const t = window.I18N[l], a = add[l];
    for (const k in a) {
      if (a[k] && typeof a[k] === "object" && !Array.isArray(a[k]) && typeof t[k] === "object" && !Array.isArray(t[k])) Object.assign(t[k], a[k]);
      else t[k] = a[k];
    }
  }
  // Vitrin: yeni öğeler en başta
  window.I18N.tr.hero.unshift({ k: "el", eye: "FLUX'ta yeni", t: "Çizgi Efektler", d: "Ateş, yıldırım, duman, buhar ve su sıçraması. Saydam, hazır ve Premiere Pro'da da çalışır.", cta: "Keşfet" });
  window.I18N.en.hero.unshift({ k: "el", eye: "New in FLUX", t: "Cartoon FX", d: "Fire, lightning, smoke, steam and water splash. Transparent, ready to go and also works in Premiere Pro.", cta: "Explore" });
})();
(function () {
  Object.assign(window.I18N.tr.errors, { EL_MISSING: "Çizilen efekt klibi bulunamadı. Yeniden ekle.", EL_IMPORT: "Efekt dosyası içe aktarılamadı." });
  Object.assign(window.I18N.en.errors, { EL_MISSING: "The drawn effect clip wasn't found. Add it again.", EL_IMPORT: "Couldn't import the effect file." });
  Object.assign(window.I18N.tr.warns, { EL_OVERWRITE: "Boş video kanalı yoktu, en üst kanala yazıldı", EL_LOOP: "Döngü açılamadı" });
  Object.assign(window.I18N.en.warns, { EL_OVERWRITE: "No free video track, placed on the top track", EL_LOOP: "Couldn't enable looping" });
})();

/* v4.3: Kaplamalar */
(function () {
  const add = {
    tr: {
      tabs: { overlay: "Kaplamalar" },
      tabSub: { overlay: "Film greni, toz, çizik, grunge vuruşu, ışık sızıntısı, VHS ve parazit: stok video gerekmez, efektlerle üretilir" },
      secs: { ov_film: "Film ve analog", ov_grunge: "Grunge ve doku", ov_light: "Işık ve renk", ov_digital: "Dijital ve VHS" },
      hint: {
        overlay: "Karta tıkla: kaplama, kompozisyonun <b>tamamını</b> kaplayacak şekilde en üste gelir (katman seçiliyse yalnızca o katmanın süresince). Doku kaplamaları <b>kendi prekompunda</b>, karışım modu ayarlı gelir; Işık Titremesi ve RGB Ayrışma ise doğrudan <b>ayar katmanı</b> olarak eklenir. Opaklık, yoğunluk, hız, ölçek ve rengi sonradan <b>Özelleştir</b> ile değiştirebilirsin."
      },
      // Araç çubuğu seçenekleri -> P.amt, P.blend, P.fps
      ovAmt: "Yoğunluk", ovAmtHint: "Kaplamanın başlangıç gücü. Sonradan Özelleştir'deki Yoğunluk ile ince ayar yapılır.",
      amtLow: "Hafif", amtMid: "Orta", amtHigh: "Güçlü",
      ovBlend: "Karışım", ovBlendHint: "Kaplamanın görüntüyle nasıl birleşeceği. Otomatik: her kaplama kendi en iyi modunda gelir (toz ve ışık Ekran, gren ve grunge Bindirme, kağıt ve yanık Çarp).",
      blendAuto: "Otomatik", blendScreen: "Ekran", blendOverlay: "Bindirme", blendMultiply: "Çarp",
      ovFps: "Kare hızı", ovFpsHint: "Toz, gren, çizik ve parazitin kaç fps ile titreyeceği. 12 fps eski film hissi verir; 24 daha akıcıdır. Işık Sızıntısı ve Işık Süzmesi'nde Hız, akış hızıdır (%).",
      fps8: "8 fps", fps12: "12 fps", fps24: "24 fps",
      ovAdj: "Ayar katmanı", ovPre: "Prekomp",
      ovCtl: { "Opaklık": "Opaklık", "Yoğunluk": "Yoğunluk", "Hız": "Hız", "Ölçek": "Doku ölçeği", "Renk 1": "Renk", "Renk 2": "İkinci renk", "Vuruş": "Vuruş (BPM)", "Sallanma": "Kapı sallanması (px)", "Titreşim": "Titreşim (%)" },
      ovItems: {
        ov_grain: "Film Greni", ov_dust: "Toz ve Kıl", ov_scratch: "Film Çizikleri", ov_flicker: "Işık Titremesi", ov_burn: "Kenar Yanığı",
        ov_grunge: "Grunge Vuruş", ov_paper: "Kağıt Dokusu", ov_ink: "Mürekkep Kenar", ov_leak: "Işık Sızıntısı", ov_flare: "Işık Süzmesi",
        ov_vhs: "VHS Bant", ov_static: "TV Paraziti", ov_rgb: "RGB Ayrışma"
      },
      ovDesc: {
        ov_grain: "İnce film greni, Bindirme", ov_dust: "Titrek toz benekleri ve kıllar, Ekran", ov_scratch: "Dikey film çizikleri ve ara sıra parlama",
        ov_flicker: "Kare kare ışık oynaması ve kapı sallanması (ayar katmanı)", ov_burn: "Kenarlarda sıcak, kaynayan film yanığı",
        ov_grunge: "Vuruşla parlayan kirli doku, her vuruşta yeni doku", ov_paper: "Krem kağıt / baskı dokusu, Çarp", ov_ink: "Pürüzlü, kaynayan mürekkep çerçeve",
        ov_leak: "Kenarlardan süzülen sıcak ışık lekeleri", ov_flare: "Kadrajdan geçen yumuşak ışık huzmesi",
        ov_vhs: "Tarama çizgileri, kayan izleme bandı, renkli parazit", ov_static: "Hafif parazit + rastgele tam parazit patlamaları", ov_rgb: "Kırmızı / camgöbeği kanal kayması (ayar katmanı)"
      }
    },
    en: {
      tabs: { overlay: "Overlays" },
      tabSub: { overlay: "Film grain, dust, scratches, grunge pulse, light leaks, VHS and static: no stock footage, built from native effects" },
      secs: { ov_film: "Film & analog", ov_grunge: "Grunge & texture", ov_light: "Light & color", ov_digital: "Digital & VHS" },
      hint: {
        overlay: "Click a card: the overlay lands on top and covers the <b>whole comp</b> (or only the selected layer's duration). Texture overlays arrive in their <b>own precomp</b> with the blend mode set; Film Flicker and RGB Split are added directly as an <b>adjustment layer</b>. Change opacity, amount, speed, scale and color later with <b>Customize</b>."
      },
      ovAmt: "Amount", ovAmtHint: "Starting strength of the overlay. Fine-tune it later with Amount in Customize.",
      amtLow: "Subtle", amtMid: "Medium", amtHigh: "Strong",
      ovBlend: "Blend", ovBlendHint: "How the overlay mixes with your footage. Auto: each overlay uses its best mode (dust and light Screen, grain and grunge Overlay, paper and burn Multiply).",
      blendAuto: "Auto", blendScreen: "Screen", blendOverlay: "Overlay", blendMultiply: "Multiply",
      ovFps: "Frame rate", ovFpsHint: "How many fps dust, grain, scratches and static jitter at. 12 fps feels like old film; 24 is smoother. For Light Leak and Glow Sweep, Speed is the drift speed (%).",
      fps8: "8 fps", fps12: "12 fps", fps24: "24 fps",
      ovAdj: "Adjustment layer", ovPre: "Precomp",
      ovCtl: { "Opaklık": "Opacity", "Yoğunluk": "Amount", "Hız": "Speed", "Ölçek": "Texture scale", "Renk 1": "Color", "Renk 2": "Second color", "Vuruş": "Beat (BPM)", "Sallanma": "Gate weave (px)", "Titreşim": "Jitter (%)" },
      ovItems: {
        ov_grain: "Film Grain", ov_dust: "Dust & Hair", ov_scratch: "Film Scratches", ov_flicker: "Film Flicker", ov_burn: "Edge Burn",
        ov_grunge: "Grunge Pulse", ov_paper: "Paper Texture", ov_ink: "Ink Bleed Edges", ov_leak: "Light Leak", ov_flare: "Glow Sweep",
        ov_vhs: "VHS Tape", ov_static: "TV Static", ov_rgb: "RGB Split"
      },
      ovDesc: {
        ov_grain: "Fine film grain, Overlay", ov_dust: "Jittery dust specks and hairs, Screen", ov_scratch: "Vertical film scratches with the odd flash",
        ov_flicker: "Frame-by-frame exposure flicker and gate weave (adjustment layer)", ov_burn: "Warm, boiling film burn on the edges",
        ov_grunge: "Dirty texture flashing on the beat, new texture each hit", ov_paper: "Cream paper / print texture, Multiply", ov_ink: "Rough, boiling ink frame",
        ov_leak: "Warm light blobs drifting in from the edges", ov_flare: "Soft beam of light sweeping across the frame",
        ov_vhs: "Scanlines, rolling tracking band, chroma noise", ov_static: "Light static + random full static bursts", ov_rgb: "Red / cyan channel shift (adjustment layer)"
      }
    }
  };
  for (const l in add) {
    const t = window.I18N[l], a = add[l];
    for (const k in a) {
      if (a[k] && typeof a[k] === "object" && !Array.isArray(a[k]) && typeof t[k] === "object") Object.assign(t[k], a[k]);
      else t[k] = a[k];
    }
  }
})();

/* Fontlar aracı (js/fonts.js) */
(function () {
  const I = window.I18N;
  I.tr.toolT.fonts = ["Fontlar", "FLUX fontlarını (Menda, ZT Hakimi) sistemine kur"];
  I.en.toolT.fonts = ["Fonts", "Install the FLUX fonts (Menda, ZT Hakimi) on your system"];
  I.tr.fonts = {
    title: "Fontlar", sub: "Önizlemelerdeki yazılar bu fontlarla çizilir. Kurarsan After Effects'e eklediğin yazılar da aynı görünür; kurulu değilse FLUX sistemindeki en yakın fontu seçer.",
    roleHead: "Başlıklar", roleBody: "Metin ve rakamlar", styles: (n) => n + " stil", webOnly: "yalnızca önizleme",
    sampleHead: "Hareket Başlığı", sampleBody: "Şık görüntü · 0123456789",
    install: "Yükle", installing: "Kuruluyor…", reinstall: "Yeniden kur", installed: "Kuruldu", notInstalled: "Kurulu değil",
    partial: (a, b) => a + " / " + b + " kurulu",
    noFile: "Font dosyası eklenmedi", noFileHint: (pat) => "Masaüstü font dosyası bu pakette yok. fonts/desktop/ klasörüne " + pat + " olarak eklenince buradan kurulabilir.",
    restart: "Kuruldu. After Effects / Premiere font listesini açılışta okur: yeni fontları görmek için bir kez kapatıp aç.",
    failed: (n, c) => n + " dosya kurulamadı" + (c ? " (" + c + ")" : "") + ". Fonts klasörüne yazma iznini denetle.",
    noNode: "Kurulum yalnızca After Effects / Premiere Pro içinde çalışır.", noOS: "Bu işletim sisteminde otomatik kurulum desteklenmiyor.",
    license: "Bu fontlar, FLUX ile hazırladığın kendi projelerinde kullanman için verilir; ayrı olarak paylaşılamaz ya da dağıtılamaz.",
    close: "Tamam"
  };
  I.en.fonts = {
    title: "Fonts", sub: "Previews are drawn with these fonts. Install them so the text you add in After Effects looks the same; if they are missing, FLUX picks the closest system font.",
    roleHead: "Headings", roleBody: "Text and numbers", styles: (n) => n + " styles", webOnly: "preview only",
    sampleHead: "Motion Headline", sampleBody: "Sharp footage · 0123456789",
    install: "Install", installing: "Installing…", reinstall: "Reinstall", installed: "Installed", notInstalled: "Not installed",
    partial: (a, b) => a + " / " + b + " installed",
    noFile: "Font file not added", noFileHint: (pat) => "The desktop font file is not in this package. Add it to fonts/desktop/ as " + pat + " and it can be installed from here.",
    restart: "Installed. After Effects / Premiere read the font list on launch: restart once to see the new fonts.",
    failed: (n, c) => n + " file(s) could not be installed" + (c ? " (" + c + ")" : "") + ". Check write access to the Fonts folder.",
    noNode: "Installing only works inside After Effects / Premiere Pro.", noOS: "Automatic install is not supported on this system.",
    license: "These fonts are provided for use in your own projects made with FLUX; they may not be shared or redistributed separately.",
    close: "Done"
  };
})();
/* v4.4: Ölçüler (alan, yükseklik, kat, mesafe, m² fiyatı) */
(function () {
  Object.assign(window.I18N.tr.secs, { ct_measure: "Ölçüler · emlak ve inşaat", measure: "3D ölçüler · yükseklik ve kat" });
  Object.assign(window.I18N.en.secs, { ct_measure: "Measurements · real estate", measure: "3D measurements · height and floors" });
})();
/* v4.4: Cihazlar (After Effects) */
(function () {
  const add = {
    tr: {
      tabs: { device: "Cihazlar" },
      tabSub: { device: "Telefon, tablet, saat, laptop ve monitör mock-up'ları: uygulama ve web sitesi tanıtımları için hareketli, ekranına kendi videonu koy" },
      tileSub: { device: "cihaz" },
      secs: { dv_phone: "Telefon", dv_tablet: "Tablet ve saat", dv_laptop: "Laptop ve monitör", dv_combo: "İkili sahne" },
      hint: {
        device: "Önce kendi <b>videonu ya da ekran görüntünü seç</b>, sonra karta tıkla: görüntü otomatik olarak cihazın ekranına yerleşir ve ekranı dolduracak şekilde ölçeklenir (İkili sahnede ilk seçilen laptopa, ikincisi telefona). Hiçbir şey seçili değilse cihaz zaman imlecinden başlar; ekranı değiştirmek için prekompun içindeki <b>Ekran</b> kompozisyonuna gir. Renk, ölçek, eğim, salınım, gölge ve yansımayı sonradan <b>Özelleştir</b> ile değiştirebilirsin."
      },
      dvColor: "Renk", dvNight: "Gece", dvSilver: "Gümüş", dvWhite: "Beyaz",
      dvPace: "Hareket", dvSlow: "Yavaş", dvMed: "Orta", dvFast: "Hızlı",
      vars: { port: "Dikey", land: "Yatay" },
      warns: { DV_MOVED: "Seçili görüntü cihazın ekranına taşındı", DV_KEPT: "Görüntü ekrana kopyalandı, asıl katman kapatıldı", DV_MULTI: "Yalnızca ilk seçili görüntü kullanıldı", DV_LOCKED: "Kilitli katman ekrana taşınmadı", DV_MASK: "Ekran köşe maskesi eklenemedi" },
      errors: { DV_FAIL: "Cihaz oluşturulamadı." }
    },
    en: {
      tabs: { device: "Devices" },
      tabSub: { device: "Phone, tablet, watch, laptop and monitor mock-ups: animated, for app and website promos, with your own video on the screen" },
      tileSub: { device: "devices" },
      secs: { dv_phone: "Phone", dv_tablet: "Tablet & watch", dv_laptop: "Laptop & monitor", dv_combo: "Duo scene" },
      hint: {
        device: "First <b>select your video or screenshot</b>, then click a card: it lands on the device screen automatically, scaled to fill it (in the Duo scene the first selection goes to the laptop, the second to the phone). With nothing selected the device starts at the time indicator; open the <b>Ekran</b> (screen) comp inside the precomp to drop in your content. Change color, scale, tilt, float, shadow and glare later with <b>Customize</b>."
      },
      dvColor: "Color", dvNight: "Midnight", dvSilver: "Silver", dvWhite: "White",
      dvPace: "Motion", dvSlow: "Slow", dvMed: "Medium", dvFast: "Fast",
      vars: { port: "Portrait", land: "Landscape" },
      warns: { DV_MOVED: "Selected footage moved onto the device screen", DV_KEPT: "Footage copied to the screen, original layer turned off", DV_MULTI: "Only the first selected footage was used", DV_LOCKED: "Locked layer was not moved to the screen", DV_MASK: "Couldn't add the screen corner mask" },
      errors: { DV_FAIL: "Couldn't create the device." }
    }
  };
  for (const l in add) {
    const t = window.I18N[l], a = add[l];
    for (const k in a) {
      if (a[k] && typeof a[k] === "object" && !Array.isArray(a[k]) && typeof t[k] === "object") Object.assign(t[k], a[k]);
      else t[k] = a[k];
    }
  }
})();
/* v4.5: Yola yazı / zemin yazısı (yeni zemin akışı) */
(function () {
  const add = {
    tr: {
      warns: {
        GROUND_MADE: "Seçili null'lardan FLUX Zemin oluşturuldu ve yazı zemine yatırıldı. Ölçek, renk ve opaklık Özelleştir panelinde.",
        ROADTEXT_2D: "Yol ekrana (2D) çizilmiş: yazı ekranda akar, kamerayla hareket etmez. Zemine yapışması için önce Zemini göster, Çizim Alanı'na kalemle yolu çiz."
      },
      errors: {
        ROADTEXT_DRAW: "Önce Zemini göster, Çizim Alanı'na kalemle (Pen, G) yolu çiz; çizim seçiliyken Yola Yazı'ya tıkla.",
        GROUND_NEED: "Zemin bulunamadı. Önce Zemini göster (ya da zemindeki 3+ takip null'unu seçip tekrar tıkla)."
      }
    },
    en: {
      warns: {
        GROUND_MADE: "FLUX Zemin (ground) was created from the selected nulls and the text was laid on it. Scale, color and opacity are in Customize.",
        ROADTEXT_2D: "The path was drawn on screen (2D): the text flows on screen and won't move with the camera. To stick it to the ground, show the Ground first and draw the road on the drawing area with the Pen."
      },
      errors: {
        ROADTEXT_DRAW: "Show the Ground first, then draw the road on FLUX Çizim Alanı with the Pen (G); keep the drawing selected and click Text on Road.",
        GROUND_NEED: "No ground found. Show the Ground first (or select 3+ track nulls on the ground and click again)."
      }
    }
  };
  for (const l in add) {
    const t = window.I18N[l], a = add[l];
    for (const k in a) Object.assign(t[k] || (t[k] = {}), a[k]);
  }
})();
/* v4.5: Katman Düzenleyici + Derin Kompozisyon Kopyası (js/organize.js, jsx/organize.jsx) — yalnız After Effects */
(function () {
  const I = window.I18N;
  Object.assign(I.tr.warns, {
    ORG_SORT_SEL: "Yalnız seçili katmanlar kendi yerlerinde sıralandı", ORG_MATTE_KEPT: "İz matı çiftinin yarısı seçili olduğu için o katmanlar yerinde bırakıldı",
    ORG_NO_UNUSED: "Kullanılmayan katman bulunamadı", ORG_NO_FLUX: "FLUX ile oluşturulmuş katman bulunamadı",
    DD_CYCLE: "Döngüsel precomp bulundu; o bağlantı orijinale bağlı kaldı", DD_REPLACE: "Bir precomp katmanının kaynağı değiştirilemedi",
    DD_SAME_NAME: "Aynı adlı iki komp var; comp(\"…\") ifadeleri değiştirilmedi"
  });
  Object.assign(I.en.warns, {
    ORG_SORT_SEL: "Only the selected layers were sorted, within their own slots", ORG_MATTE_KEPT: "Half of a track matte pair was selected, so those layers were left in place",
    ORG_NO_UNUSED: "No unused layers found", ORG_NO_FLUX: "No layers made with FLUX found",
    DD_CYCLE: "Circular precomp found; that link still points to the original", DD_REPLACE: "Couldn't replace the source of a precomp layer",
    DD_SAME_NAME: "Two comps share a name; comp(\"…\") expressions were left as they were"
  });
  Object.assign(I.tr.errors, { ORG_NOTHING: "Hiçbir işlem seçilmedi.", DD_NONE: "Proje panelinde bir kompozisyon seç ya da bir kompozisyonu aç." });
  Object.assign(I.en.errors, { ORG_NOTHING: "No action selected.", DD_NONE: "Select a composition in the Project panel or open one." });
  // v4.6: sade arayüz — her eylem tek düğme, anında uygulanır
  I.tr.toolT.organize = ["Katman Düzenleyici", "Tek tıkla renklendir, adlandır, sırala, temizle"];
  I.en.toolT.organize = ["Layer Organizer", "One click to color, name, sort and clean up layers"];
  I.tr.toolT.deepdup = ["Derin Kopya", "Kompu precomp'larıyla bağımsız şablon kopyası yap"];
  I.en.toolT.deepdup = ["Deep Duplicate", "Make an independent template copy, precomps included"];
  Object.assign(I.tr.errors, { DD_NONE: "Kopyalanacak kompozisyon bulunamadı. Proje panelinde bir kompozisyon seç ya da bir kompozisyonu aç." });
  Object.assign(I.en.errors, { DD_NONE: "No composition to copy. Select one in the Project panel or open one." });
  I.tr.org = {
    title: "Katman Düzenleyici", sub: "Bir eyleme bas, hemen uygulanır. Ctrl/Cmd+Z ile geri alırsın.",
    dupTitle: "Derin Kopya", dupSub: "Seçili kompu, içindeki precomp'larla birlikte bağımsız bir kopyaya çevirir. Footage kopyalanmaz, paylaşılır.",
    noHost: "Bu araç After Effects içinde çalışır.", close: "Kapat", working: "Uygulanıyor…",
    target: (c, n, s) => "Aktif komp: " + c + " · " + n + " katman" + (s ? " (seçili: " + s + ")" : ""),
    noComp: "Aktif komp yok: bir kompozisyon aç.", selNote: "Seçili katman varsa yalnız onlara uygulanır.", live: "Seçimin otomatik izleniyor",
    acts: {
      label: ["Renklendir", "Her katman türüne göre etiket rengi alır"],
      name: ["Adlandır", "Türe göre önek: TXT_, SHP_, NUL_… İfadeler de güncellenir"],
      sort: ["Sırala", "Kamera, ışık, null ve ses en üste; görüntü değişmez"],
      clean: ["Temizle", "Yardımcı null'ları gizler, kullanılmayan katmanları seçer (silmez)"],
      folders: ["Proje klasörle", "Proje panelini Comps, Footage, Audio… klasörlerine ayırır"]
    },
    adv: "Gelişmiş",
    sortAll: ["Tümünü türe göre sırala", "Görüntü değişebilir (ayar katmanı, karışım modu)"],
    flux: ["FLUX katmanlarını seç", "FLUX ile eklenen katmanları bulur"],
    affix: "Ön ek / son ek ekle", pre: "Ön ek", suf: "Son ek", prePh: "ör. ana_", sufPh: "ör. _v2", add: "Ekle",
    rLabeled: (n) => n + " katman renklendi", rRenamed: (n) => n + " katman adlandırıldı", rExpr: (n) => n + " ifade güncellendi", rMoved: (n) => n + " katman taşındı",
    rShy: (n) => n + " null gizlendi", rUnused: (n) => n + " kullanılmayan katman seçildi", rFlux: (n, g) => g + " FLUX grubu (" + n + " katman) seçildi", rFolders: (n) => n + " öğe klasörlendi",
    rNone: "Zaten düzenli, değişiklik gerekmedi", rCleanNone: "Gizlenecek null ya da kullanılmayan katman yok",
    src: { project: "Proje panelinde seçili", layer: "Komptaki seçili precomp", active: "Açık kompozisyon" },
    source: "Kaynak", dupEmpty: "Proje panelinde bir kompozisyon seç ya da kompu aç. Seçim otomatik algılanır.",
    dupStats: (c, f) => c + " kompozisyon kopyalanır · " + f + " footage paylaşılır", dupMore: (n) => "+ " + n + " komp daha", dupCycle: (n) => n + " döngüsel bağlantı atlanır",
    newName: "Yeni ad", autoNames: "Her komp için otomatik (… 02)",
    dupGo: "Bağımsız kopya oluştur",
    rDup: (c, f) => c + " kompozisyon kopyalandı" + (f ? ", footage paylaşıldı" : ""), rOpened: (n) => "“" + n + "” açıldı · aynı adlı klasörde",
    err: {
      load: "FLUX modülü yüklenemedi", loadHint: "Paneli kapatıp açmayı ya da FLUX'u yeniden kurmayı dene.",
      ex: "After Effects işlemi tamamlayamadı.", empty: "After Effects yanıt vermedi. Açık bir iletişim kutusu varsa kapatıp yeniden dene.",
      unknown: "Beklenmeyen bir hata oluştu.", detail: "Ayrıntı"
    }
  };
  I.en.org = {
    title: "Layer Organizer", sub: "Press an action and it's applied right away. Ctrl/Cmd+Z undoes it.",
    dupTitle: "Deep Duplicate", dupSub: "Turns the selected comp and every precomp inside it into an independent copy. Footage is shared, not copied.",
    noHost: "This tool runs inside After Effects.", close: "Close", working: "Applying…",
    target: (c, n, s) => "Active comp: " + c + " · " + n + " layers" + (s ? " (selected: " + s + ")" : ""),
    noComp: "No active comp: open a composition.", selNote: "If layers are selected, only they are changed.", live: "Following your selection",
    acts: {
      label: ["Color", "Each layer gets a label color by type"],
      name: ["Name", "Type prefix: TXT_, SHP_, NUL_… Expressions are updated too"],
      sort: ["Sort", "Cameras, lights, nulls and audio to the top; picture unchanged"],
      clean: ["Clean up", "Hides helper nulls, selects unused layers (nothing is deleted)"],
      folders: ["Project folders", "Files the Project panel into Comps, Footage, Audio… folders"]
    },
    adv: "Advanced",
    sortAll: ["Sort all by type", "The picture may change (adjustment layers, blend modes)"],
    flux: ["Select FLUX layers", "Finds layers added with FLUX"],
    affix: "Add prefix / suffix", pre: "Prefix", suf: "Suffix", prePh: "e.g. main_", sufPh: "e.g. _v2", add: "Add",
    rLabeled: (n) => n + " layers colored", rRenamed: (n) => n + " layers renamed", rExpr: (n) => n + " expressions updated", rMoved: (n) => n + " layers moved",
    rShy: (n) => n + " nulls hidden", rUnused: (n) => n + " unused layers selected", rFlux: (n, g) => g + " FLUX groups (" + n + " layers) selected", rFolders: (n) => n + " items filed",
    rNone: "Already tidy, nothing changed", rCleanNone: "No helper nulls or unused layers found",
    src: { project: "Selected in the Project panel", layer: "Selected precomp in the comp", active: "Open composition" },
    source: "Source", dupEmpty: "Select a composition in the Project panel or open one. The selection is picked up automatically.",
    dupStats: (c, f) => c + " comps will be copied · " + f + " footage shared", dupMore: (n) => "+ " + n + " more comps", dupCycle: (n) => n + " circular links skipped",
    newName: "New name", autoNames: "Automatic for each comp (… 02)",
    dupGo: "Create independent copy",
    rDup: (c, f) => c + " comps copied" + (f ? ", footage shared" : ""), rOpened: (n) => "“" + n + "” opened · in a folder of the same name",
    err: {
      load: "FLUX module couldn't be loaded", loadHint: "Try closing and reopening the panel, or reinstall FLUX.",
      ex: "After Effects couldn't finish the action.", empty: "After Effects didn't respond. If a dialog is open, close it and try again.",
      unknown: "Something unexpected went wrong.", detail: "Details"
    }
  };
})();

/* ==== İfade Kütüphanesi + Akıllı Keyframe (js/expr.js, js/keys.js, jsx/expr.jsx) — yalnız After Effects ==== */
(function () {
  const I = window.I18N;
  I.tr.toolT.expr = ["İfade Kütüphanesi", "Tek tıkla expression: sallantı, döngü, sayaç, takip…"];
  I.en.toolT.expr = ["Expression Library", "One-click expressions: wiggle, loops, counters, follow…"];
  I.tr.toolT.keys = ["Akıllı Keyframe", "Hız eğrileri, aşma, sekme, ters çevir, kademelendir"];
  I.en.toolT.keys = ["Smart Keyframes", "Speed curves, overshoot, bounce, reverse, stagger"];
  I.tr.expr = {
    title: "İfade Kütüphanesi", sub: "Katmanı (ya da Zaman Çizelgesi'nde bir özelliği) seç, ifadeyi aç, Uygula'ya bas. Ayarlar katmana kontrol efekti olarak eklenir; sonradan Özelleştir'den ya da Efekt Denetimleri'nden değiştir.",
    all: "Tümü", cats: { move: "Hareket", loop: "Döngü", time: "Zaman", link: "Bağlantı", rand: "Rastgele" },
    target: "Özellik seçili değilse", toText: "Kaynak Metin (yazı katmanı)", to: { pos: "Konum", scale: "Ölçek", rot: "Döndürme", op: "Opaklık" },
    needKeys: "En az 2 keyframe ister", showCode: "Kodu göster", hideCode: "Kodu gizle", apply: "Uygula", remove: "Seçilidekileri kaldır", above: "üstteki",
    hint: "Kaldır: seçili özelliklerdeki (özellik seçili değilse katmandaki tüm) FLUX ifadelerini ve kontrollerini siler.",
    noHost: "İfadeler After Effects içinde uygulanır.",
    items: {
      wiggle: ["Sallantı", "Rastgele, sürekli titreşim (wiggle)"], float: ["Süzülme", "Havada yavaşça salınır"], spin: ["Sürekli Dönme", "Saniyede sabit derece döner"],
      pulse: ["Nabız", "Ritmik büyüyüp küçülür"], drift: ["Sabit Kayma", "Belirli hızla yön boyunca ilerler"], orbit: ["Yörünge", "Kendi konumunun çevresinde daire çizer"],
      overshoot: ["Atalet", "Keyframe'de durunca hedefi aşıp sönümlenerek oturur"], bounce: ["Zıplama", "Son keyframe'den sonra zemine çarpıp seker"],
      spring: ["Yaylı Takip", "Kendi animasyonunu yay gibi gecikmeli, esneyerek izler"], shake: ["Darbe Sarsıntısı", "Başta sert sarsılır, giderek durulur"],
      loop_cycle: ["Döngü: Tekrar", "Keyframe'leri sonsuza dek baştan oynatır"], loop_pingpong: ["Döngü: Gel-Git", "İleri-geri oynatır"],
      loop_offset: ["Döngü: Birikerek", "Her turda kaldığı yerden devam eder"], loop_in: ["Döngü: Önce", "İlk keyframe'den öncesini de döngüler"], loop_both: ["Döngü: İki Yönlü", "Hem önce hem sonra döngü"],
      clock: ["Saat / Kronometre", "Yazıyı dakika:saniye sayacına çevirir"], count: ["Sayaç", "Yazıyı başlangıçtan bitişe sayan sayıya çevirir"],
      type: ["Daktilo", "Yazıyı harf harf yazar, imleç yanıp söner"], words: ["Kelime Kelime", "Yazıyı kelime kelime açar"],
      steps: ["Kare Atlama", "Hareketi düşük kare hızında, kesik oynatır"], lag: ["Zaman Kaydırma", "Animasyonu birkaç kare geciktirir"], rate: ["Hız Çarpanı", "Keyframe animasyonunu yavaşlatır / hızlandırır"],
      follow: ["Takip", "Üstteki (ya da seçtiğin) katmanın aynı özelliğini izler; parent gerekmez"], chase: ["Gecikmeli Takip", "Hedefi birkaç kare geriden izler; zincir efekti"],
      lookat: ["Hedefe Bak", "Döndürmeyi hedef katmana çevirir"], near: ["Yakınlık Tepkisi", "Hedef yaklaştıkça büyür"],
      flicker: ["Titreyen Işık", "Opaklık rastgele titrer"], jitter: ["Kesik Sallantı", "Stop-motion hissiyle sallanır"], scatter: ["Rastgele Dağıt", "Her katmana sabit, farklı bir ofset"],
      offset: ["Rastgele Zaman", "Her katman animasyona farklı bir anda başlar"]
    },
    params: {
      freq: "Frekans", amp: "Genlik", seed: "Tohum", speed: "Hız", side: "Yan salınım %", vx: "X hızı", vy: "Y hızı", radius: "Yarıçap", phase: "Faz", decay: "Sönüm",
      elast: "Esneklik %", grav: "Yerçekimi", count: "Sekme sayısı", stiff: "Sertlik", damp: "Sürtünme", delay: "Gecikme (sn)", nkeys: "Keyframe sayısı (0 = tümü)",
      start: "Başlangıç (sn)", down: "Geri say", hours: "Saati göster", cs: "Salise", from: "Başlangıç", to: "Bitiş", dur: "Süre (sn)", dec: "Ondalık", sep: "Binlik ayırıcı",
      cps: "Harf / sn", cursor: "İmleç", wps: "Kelime / sn", fps: "Kare hızı", frames: "Gecikme (kare)", rate: "Hız %", tgt: "Hedef katman (sıra)", mix: "Etki %", keep: "Ofseti koru",
      offset: "Açı ofseti", near: "Yakın (px)", far: "Uzak (px)", peak: "En büyük %", low: "En düşük %", max: "En fazla (sn)", uni: "Tüm eksen eşit"
    }
  };
  I.en.expr = {
    title: "Expression Library", sub: "Select a layer (or a property in the Timeline), open an expression and press Apply. Settings are added to the layer as control effects; tweak them later in Customize or Effect Controls.",
    all: "All", cats: { move: "Motion", loop: "Loop", time: "Time", link: "Link", rand: "Random" },
    target: "When no property is selected", toText: "Source Text (text layer)", to: { pos: "Position", scale: "Scale", rot: "Rotation", op: "Opacity" },
    needKeys: "Needs at least 2 keyframes", showCode: "Show code", hideCode: "Hide code", apply: "Apply", remove: "Remove from selection", above: "above",
    hint: "Remove: deletes FLUX expressions and their controls from the selected properties (or the whole layer when no property is selected).",
    noHost: "Expressions are applied inside After Effects.",
    items: {
      wiggle: ["Wiggle", "Random, continuous jitter"], float: ["Float", "Drifts gently in the air"], spin: ["Constant Spin", "Turns a fixed number of degrees per second"],
      pulse: ["Pulse", "Rhythmically grows and shrinks"], drift: ["Drift", "Moves steadily in one direction"], orbit: ["Orbit", "Circles around its own position"],
      overshoot: ["Inertia", "Overshoots when a keyframe lands and settles with damping"], bounce: ["Bounce", "Hits the ground after the last keyframe and bounces"],
      spring: ["Spring Follow", "Follows its own animation like a spring, with lag and stretch"], shake: ["Impact Shake", "Hard shake at the start that calms down"],
      loop_cycle: ["Loop: Repeat", "Replays the keyframes forever"], loop_pingpong: ["Loop: Ping-pong", "Plays forward and back"],
      loop_offset: ["Loop: Accumulate", "Each cycle continues from where it ended"], loop_in: ["Loop: Before", "Loops before the first keyframe too"], loop_both: ["Loop: Both Ways", "Loops before and after"],
      clock: ["Clock / Stopwatch", "Turns the text into a minutes:seconds timer"], count: ["Counter", "Turns the text into a number counting from start to end"],
      type: ["Typewriter", "Types the text letter by letter with a blinking cursor"], words: ["Word by Word", "Reveals the text word by word"],
      steps: ["Stepped Time", "Plays the motion at a low, choppy frame rate"], lag: ["Time Shift", "Delays the animation by a few frames"], rate: ["Speed Multiplier", "Slows down / speeds up the keyframe animation"],
      follow: ["Follow", "Tracks the same property of the layer above (or any layer); no parenting"], chase: ["Delayed Follow", "Follows the target a few frames behind; chain effect"],
      lookat: ["Look At", "Rotates to face the target layer"], near: ["Proximity", "Grows as the target gets closer"],
      flicker: ["Flicker", "Opacity flickers randomly"], jitter: ["Stepped Wiggle", "Wiggles with a stop-motion feel"], scatter: ["Random Scatter", "A fixed, different offset for each layer"],
      offset: ["Random Time", "Each layer starts the animation at a different moment"]
    },
    params: {
      freq: "Frequency", amp: "Amplitude", seed: "Seed", speed: "Speed", side: "Side sway %", vx: "X speed", vy: "Y speed", radius: "Radius", phase: "Phase", decay: "Decay",
      elast: "Elasticity %", grav: "Gravity", count: "Bounces", stiff: "Stiffness", damp: "Friction", delay: "Delay (s)", nkeys: "Keyframes (0 = all)",
      start: "Start (s)", down: "Count down", hours: "Show hours", cs: "Hundredths", from: "From", to: "To", dur: "Duration (s)", dec: "Decimals", sep: "Thousands separator",
      cps: "Letters / s", cursor: "Cursor", wps: "Words / s", fps: "Frame rate", frames: "Delay (frames)", rate: "Speed %", tgt: "Target layer (index)", mix: "Influence %", keep: "Keep offset",
      offset: "Angle offset", near: "Near (px)", far: "Far (px)", peak: "Max %", low: "Min %", max: "Max (s)", uni: "Uniform axes"
    }
  };
  I.tr.keys = {
    title: "Akıllı Keyframe", sub: "Zaman Çizelgesi'nde keyframe'leri seç (yalnız özellik seçiliyse tüm keyframe'leri kullanılır), sonra bir işlem seç. Her şey düzenlenebilir keyframe ve ifade olarak kalır.",
    curve: "Hız eğrisi", influence: "Etki (çıkış / giriş)", linear: "Doğrusal", hold: "Sabit (Hold)", applyEase: "Eğriyi uygula",
    curves: { soft: "Yumuşak", strong: "Güçlü", out: "Hızlı çıkış", in: "Hızlanarak", glide: "Süzül", snap: "Keskin", back: "Geri çekil", over: "Aş" },
    character: "Hareket karakteri", kinds: { smooth: "Yumuşak", overshoot: "Aşma", elastic: "Elastik", bounce: "Sekme" },
    amt: "Yoğunluk", dur: "Süre", delay: "Gecikme", mExpr: "İfade ile", mKeys: "Keyframe ekle", applyChar: "Karakteri uygula",
    noteSmooth: "Seçili keyframe'lerin giriş ve çıkışını yoğunluğa göre yumuşatır.",
    noteExpr: "Keyframe eklemez: son keyframe'den sonraki aşma / sekme ifadeyle hesaplanır, ayarları katmanda kontrol olarak kalır.",
    noteKeys: "Son keyframe'in ardına aşma / sekme keyframe'leri ekler; tek tek düzenleyebilirsin.",
    timing: "Zamanlama", reverse: "Ters çevir", spread: "Eşit dağıt", align: "Kafaya hizala", scale: "Aralığı ölçekle",
    stagger: "Katmanları kademelendir", frames: "kare", oSel: "Seçim", oTop: "Üstten", oRev: "Ters", go: "Uygula",
    hint: "Geri almak için Ctrl/Cmd+Z: her işlem tek adımdır."
  };
  I.en.keys = {
    title: "Smart Keyframes", sub: "Select keyframes in the Timeline (if only a property is selected, all of its keyframes are used), then pick an action. Everything stays as editable keyframes and expressions.",
    curve: "Speed curve", influence: "Influence (out / in)", linear: "Linear", hold: "Hold", applyEase: "Apply curve",
    curves: { soft: "Soft", strong: "Strong", out: "Fast out", in: "Speed up", glide: "Glide", snap: "Snap", back: "Anticipate", over: "Overshoot" },
    character: "Motion character", kinds: { smooth: "Smooth", overshoot: "Overshoot", elastic: "Elastic", bounce: "Bounce" },
    amt: "Intensity", dur: "Duration", delay: "Delay", mExpr: "Expression", mKeys: "Add keyframes", applyChar: "Apply character",
    noteSmooth: "Eases the in and out of the selected keyframes by the intensity.",
    noteExpr: "Adds no keyframes: the overshoot / bounce after the last keyframe is computed by an expression; its settings stay on the layer as controls.",
    noteKeys: "Adds overshoot / bounce keyframes after the last keyframe; you can edit each one.",
    timing: "Timing", reverse: "Reverse", spread: "Distribute evenly", align: "Align to playhead", scale: "Scale span",
    stagger: "Stagger layers", frames: "frames", oSel: "Selection", oTop: "Top down", oRev: "Reverse", go: "Apply",
    hint: "Undo with Ctrl/Cmd+Z: every action is a single step."
  };
  Object.assign(I.tr.errors, {
    KEY_NONE: "Önce Zaman Çizelgesi'nde keyframe'leri (ya da keyframe'li bir özelliği) seç.", KEY_TWO: "Bu işlem için en az 2 keyframe seç.", KEY_THREE: "Eşit dağıtmak için en az 3 keyframe seç.",
    KEY_LAYERS: "Kademelendirmek için en az 2 katman seç.", EX_NONE: "Uygun özellik bulunamadı. Bir katman ya da özellik seç.", EX_NOTEXT: "Bu ifade yalnız yazı katmanlarında çalışır: bir yazı katmanı seç.",
    EX_NOFLUX: "Seçimde FLUX ifadesi yok.", EX_NOFX: "Bu katmana kontrol efekti eklenemiyor.", EX_OP: "Bilinmeyen işlem."
  });
  Object.assign(I.en.errors, {
    KEY_NONE: "Select keyframes (or a keyframed property) in the Timeline first.", KEY_TWO: "Select at least 2 keyframes for this action.", KEY_THREE: "Select at least 3 keyframes to distribute.",
    KEY_LAYERS: "Select at least 2 layers to stagger.", EX_NONE: "No suitable property found. Select a layer or a property.", EX_NOTEXT: "This expression works on text layers only: select a text layer.",
    EX_NOFLUX: "No FLUX expression in the selection.", EX_NOFX: "Control effects can't be added to this layer.", EX_OP: "Unknown action."
  });
  Object.assign(I.tr.warns, {
    EX_SKIP: "İfade alamayan özellik atlandı", EX_DIM: "Boyutu uymayan özellik yerine varsayılan kullanıldı", EX_TEXTONLY: "Yazı olmayan katman atlandı",
    EX_ERR: "After Effects ifadede hata bildirdi: ifadeyi kontrol et", KEY_SPATIAL: "Konum yolunda geri hız olamaz: sıfırlandı", KEY_SKIP: "Bazı keyframe'ler değiştirilemedi",
    KEY_SHORT: "Az keyframe'li özellik atlandı", KEY_LOCKED: "Kilitli katman atlandı", KEY_TWO_W: "Tek keyframe'li özellik atlandı", KEY_TAIL_SHORT: "Sonraki keyframe yakın: süre kısaltıldı"
  });
  Object.assign(I.en.warns, {
    EX_SKIP: "Skipped a property that can't take expressions", EX_DIM: "Used the default property where dimensions didn't match", EX_TEXTONLY: "Skipped non-text layer",
    EX_ERR: "After Effects reported an expression error: check the expression", KEY_SPATIAL: "Motion paths can't have negative speed: set to 0", KEY_SKIP: "Some keyframes couldn't be changed",
    KEY_SHORT: "Skipped a property with too few keyframes", KEY_LOCKED: "Skipped locked layer", KEY_TWO_W: "Skipped a property with a single keyframe", KEY_TAIL_SHORT: "Next keyframe is close: duration shortened"
  });
})();

/* ==== v4.6 Kaplamalar (ovl2): yeni ışık kaplamaları + ana sayfa "Araçlar" vitrini ==== */
(function () {
  const I = window.I18N;
  if (!I || !I.tr || !I.en) return;
  const put = (l, k, o) => { I[l][k] = Object.assign(I[l][k] || {}, o); };
  put("tr", "ovItems", { ov_anam: "Anamorfik Flare", ov_prism: "Prizma Işığı", ov_bokeh: "Bokeh Süzülmesi", ov_rays: "Işık Huzmeleri", ov_sparkle: "Işıltı" });
  put("en", "ovItems", { ov_anam: "Anamorphic Flare", ov_prism: "Prism Light", ov_bokeh: "Bokeh Drift", ov_rays: "Light Rays", ov_sparkle: "Sparkle Glints" });
  put("tr", "ovDesc", {
    ov_burn: "Kenarlarda akan, parlayan sıcak ışık yanığı ve kenardan doğan parlamalar",
    ov_leak: "Kenarlardan süzülen yumuşak, siyahsız ışık lekeleri",
    ov_anam: "Kadrajı yatay geçen ışık, uzun mavi anamorfik çizgi ve hayalet halkalar",
    ov_prism: "Kromatik ayrışmış üç renkli prizma ışığı bantları",
    ov_bokeh: "Yükselen, salınan odak dışı ışık diskleri (iki derinlik)",
    ov_rays: "Köşeden yelpaze gibi açılan, salınan ışık huzmeleri",
    ov_sparkle: "Rastgele yerlerde doğup dönerek sönen yıldız parıltıları"
  });
  put("en", "ovDesc", {
    ov_burn: "Flowing, glowing warm light burn on the edges with flashes from the sides",
    ov_leak: "Soft light blobs drifting in from the edges, no black areas",
    ov_anam: "Light crossing the frame with a long blue anamorphic streak and ghosts",
    ov_prism: "Chromatic three-color prism light bands",
    ov_bokeh: "Rising, swaying out-of-focus light discs (two depths)",
    ov_rays: "Light rays fanning out from a corner, gently swaying",
    ov_sparkle: "Star glints popping up, spinning and fading at random spots"
  });
  put("tr", "ovCtl", { "Renk 3": "Üçüncü renk" });
  put("en", "ovCtl", { "Renk 3": "Third color" });
  I.tr.ovFpsHint = "Toz, gren, çizik ve parazitin kaç fps ile titreyeceği. 12 fps eski film hissi verir; 24 daha akıcıdır. Işık kaplamalarında (yanık, sızıntı, flare, bokeh, huzme, ışıltı) Hız, akış hızıdır (%) ve hareket hep yumuşaktır.";
  I.en.ovFpsHint = "How many fps dust, grain, scratches and static jitter at. 12 fps feels like old film; 24 is smoother. For the light overlays (burn, leak, flare, bokeh, rays, glints) Speed is the drift speed (%) and motion is always smooth.";
  I.tr.ovBlendHint = "Kaplamanın görüntüyle nasıl birleşeceği. Otomatik: her kaplama kendi en iyi modunda gelir (ışıklar ve toz Ekran, gren ve grunge Bindirme, kağıt ve mürekkep Çarp).";
  I.en.ovBlendHint = "How the overlay mixes with your footage. Auto: each overlay uses its best mode (lights and dust Screen, grain and grunge Overlay, paper and ink Multiply).";
  // Ana sayfa: amiral araçlar vitrini (js/home-tools.js)
  I.tr.homeTools = { h: "Araçlar", sub: "FLUX'un güçlü yardımcıları: tek tıkla aç", open: "Aç", aeOnly: "AE",
    d: { expr: "Yazı, logo, şekil, kamera: 33 hazır hareket, tek tıkla, kontrolleriyle", keys: "Hız eğrisi, aşma, sekme, kademelendirme; keyframe'lere tek tık",
      organize: "Katmanları türe göre renklendir, adlandır, sırala; kullanılmayanları bul", deepdup: "Kompu iç içe precomp'larıyla birlikte bağımsız kopyala",
      track: "Videoyu 3D takip et, kamerayı ve hedef null'ı oluştur", fonts: "FLUX fontlarını sistemine kur, şablonlar eksiksiz görünsün" } };
  I.en.homeTools = { h: "Tools", sub: "FLUX's power helpers: open in one click", open: "Open", aeOnly: "AE",
    d: { expr: "Text, logo, shape, camera: 33 ready motions, one click, with controls", keys: "Speed curves, overshoot, bounce, stagger; one click on your keys",
      organize: "Color, name and sort layers by type; find unused ones", deepdup: "Duplicate a comp with all nested precomps, fully independent",
      track: "3D-track the footage, build the camera and a target null", fonts: "Install the FLUX fonts so templates look right" } };
})();
/* ---- v4.6: Elementler 2D FX dili (el2d) — ipucu + uyarı ---- */
(function () {
  const I = window.I18N;
  I.tr.hint.fx = "Karta tıkla: element, oynatma imlecinde <b>kendi prekompozisyonunda</b> gelir (katman seçiliyse onun üstüne). Kare kare çizilmiş gibi <b>12 fps</b> oynar; ana renk, çekirdek ve gölge tonlarıyla. Renk <b>Otomatik</b> iken her element kendi paletinde gelir. Renkleri, gölge rengini, boyutu, parlaklığı ve <b>hızı</b> sonradan <b>Özelleştir</b> ile değiştirebilirsin (Ateş döngüdür: katmanı uzatabilirsin).";
  I.en.hint.fx = "Click a card: the element arrives at the playhead in its <b>own precomp</b> (on top of the selected layer, if any). It plays like hand-drawn FX at <b>12 fps</b>, with main, core and shadow tones. With color set to <b>Auto</b> each element keeps its own palette. Change colors, shadow color, size, glow and <b>speed</b> later with <b>Customize</b> (Fire loops: extend the layer as needed).";
  Object.assign(I.tr.warns, { FX_SPEED: "Hız kontrolü bağlanamadı (Time Remap): element normal hızda oynar" });
  Object.assign(I.en.warns, { FX_SPEED: "Couldn't link the Speed control (Time Remap): the element plays at normal speed" });

})();
/* ==== İfade Kütüphanesi v4.6 — hedefe göre sınıflar, kendi kendine hareket eden ifadeler (js/expr.js, jsx/expr.jsx) ==== */
(function () {
  const I = window.I18N;
  I.tr.toolT.expr = ["İfade Kütüphanesi", "Logoya, yazıya, şekle tek tıkla hareket: süzülme, sayaç, daktilo…"];
  I.en.toolT.expr = ["Expression Library", "One-click motion for logos, text and shapes: float, counter, typewriter…"];
  Object.assign(I.tr.expr, {
    sub: "Zaman Çizelgesi'nde katmanı seç, efekte tıkla, Uygula'ya bas. Hareket hemen başlar; ayarlar katmanda kontrol olarak kalır ve Özelleştir'de görünür.",
    cats: { text: "Yazı", logo: "Logo ve Obje", shape: "Şekil ve Elementler", cam: "Kamera / Sahne", media: "Görüntü / Video" },
    catSub: {
      text: "Yazı katmanını seç: efekt doğrudan yazıya uygulanır.",
      logo: "Logoyu ya da objeyi seç: önce ön-kompozisyona alınır, hareket onun üzerine eklenir.",
      shape: "Şekil, ikon ya da çizgi katmanlarını seç; birden çok seçersen sırayla hareket ederler.",
      cam: "Sahnenin tamamı için: sahneyi (ya da arka planı) seç.",
      media: "Fotoğraf ya da video katmanını seç."
    },
    how: {
      text: "Seçili yazı katmanına uygulanır (yazı bir ön-kompozisyonun içindeyse oradaki yazıya).",
      obj: "Birden çok katman seçersen her biri ayrı uygulanır; giriş efektleri sırayla gecikir.",
      shape: "Şekil katmanına Trim Paths eklenir: çizgi kendiliğinden çizilir.",
      chain: "En az 2 katman seç: ilk seçilen lider olur ve kendi kendine gezinir, diğerleri bir öncekini birkaç kare geriden izler."
    },
    pre: "Önce ön-kompozisyon yap", preSub: "Konumu sonra özgürce değiştir: içerideki logo / yazı yerinden oynatılabilir, hareket dış katmanda kalır.",
    remove: "Seçilidekileri kaldır",
    hint: "Kaldır: seçili katmandaki (ve ön-kompozisyonun içindeki) FLUX ifadelerini, animatörlerini ve kontrollerini siler.",
    doneApply: (n, pre) => n + " katmana uygulandı" + (pre ? " (ön-kompozisyon katmanı seçili: ayarlar Özelleştir'de)" : " · ayarlar Özelleştir'de")
  });
  Object.assign(I.tr.expr.items, {
    count: ["Sayaç", "Sayı başlangıçtan bitişe yumuşakça sayar"], clock: ["Saat / Kronometre", "Dakika:saniye(:salise) sayacı"],
    type: ["Daktilo", "Harf harf yazılır, imleç yanıp söner"], words: ["Kelime Kelime", "Kelimeler sırayla yükselip esneyerek girer"],
    chars_pop: ["Harf Harf Zıplama", "Her harf küçükten büyüyüp zıplayarak gelir"], blur_in: ["Bulanıktan Netleşme", "Harfler bulanıktan sırayla netleşir"],
    tracking: ["Açılan Harf Aralığı", "Geniş aralıktan toplanarak belirir"], chars_wave: ["Dalga", "Harfler sürekli dalgalanır"],
    scramble: ["Şifre Çözme", "Rastgele karakterler soldan sağa gerçek yazıya döner"],
    pop_in: ["Esnek Giriş", "Sıfırdan büyüyüp hafifçe aşarak yerine oturur"], float: ["Süzülme", "Havada yavaşça salınır"],
    pulse: ["Nabız", "Ritmik büyüyüp küçülür"], wiggle: ["Sallantı", "Rastgele, sürekli titreşim"], spin: ["Sürekli Dönme", "Kendi merkezinde döner"],
    swing: ["Sallanma", "Sağa sola yumuşakça yatar"], flip3d: ["3B Takla", "Belli aralıklarla Y ekseninde döner"],
    drop: ["Zıplayarak Düşme", "Yukarıdan düşer, sekerek yerine oturur"], slide_in: ["Kayarak Giriş", "Seçtiğin yönden kayıp hafif aşarak durur"],
    orbit: ["Yörünge", "Küçük bir daire çizer"], shake: ["Sarsıntı", "Aralıklarla sertçe sarsılıp durulur"],
    chain: ["Takip Zinciri", "2+ katman: lider gezinir, diğerleri gecikmeli izler"],
    draw: ["Çizerek Belirme", "Çizgi / şekil kendiliğinden çizilir"], scatter_in: ["Dağınıktan Toplanma", "Rastgele yerlerden dönerek toplanır"],
    wave: ["Sıralı Dalga", "Elementler sırayla dalga gibi inip kalkar"], jitter: ["Elle Çizim Titremesi", "Stop-motion hissiyle kesik titrer"],
    flicker: ["Yanıp Sönme", "Opaklık rastgele titrer"],
    handheld: ["El Kamerası", "Hafif, doğal kamera sallantısı"], dolly: ["Yavaş Yakınlaşma", "Sahneye yumuşakça yaklaşır"],
    beat: ["Ritim Zoom", "Her vuruşta (BPM) küçük bir zoom darbesi"], impact: ["Darbe", "Tek sert vuruş: sarsıntı + zoom, sonra durulur"],
    ken_burns: ["Ken Burns", "Fotoğrafta yavaş zoom ve kaydırma"], stop_motion: ["Kare Atlama", "Videoyu düşük kare hızında, kesik oynatır"],
    film: ["Eski Film", "Işık titremesi ve hafif kare oynaması"]
  });
  Object.assign(I.tr.expr.params, {
    stag: "Sıra aralığı (sn)", rise: "Yükseklik", scale: "Başlangıç ölçeği %", bounce: "Esneklik", blur: "Bulanıklık", track: "Harf aralığı",
    tilt: "Eğilme (°)", rot: "Dönme (°)", angle: "Açı (°)", every: "Tekrar (sn)", height: "Yükseklik", dist: "Mesafe", spin: "Dönüş (°)",
    lag: "Gecikme (kare)", zoom: "Zoom %", bpm: "BPM", punch: "Zoom darbesi %", panx: "Yatay kayma", pany: "Dikey kayma", flick: "Titreme %", jit: "Oynama",
    amp: "Genlik", speed: "Hız", freq: "Frekans", radius: "Yarıçap", fps: "Kare hızı", low: "En düşük %", rate: "Hız"
  });
  Object.assign(I.en.expr, {
    sub: "Select the layer in the Timeline, click an effect and press Apply. Motion starts right away; settings stay on the layer as controls and show up in Customize.",
    cats: { text: "Text", logo: "Logo & Object", shape: "Shapes & Elements", cam: "Camera / Scene", media: "Photo / Video" },
    catSub: {
      text: "Select a text layer: the effect is applied to the text itself.",
      logo: "Select the logo or object: it is precomposed first and the motion is added on top.",
      shape: "Select shape, icon or line layers; select several and they move in sequence.",
      cam: "For the whole scene: select the scene (or background).",
      media: "Select a photo or video layer."
    },
    how: {
      text: "Applied to the selected text layer (or to the text inside a precomp).",
      obj: "With several layers selected each gets its own copy; intro effects are staggered.",
      shape: "Adds Trim Paths to the shape layer: the line draws itself.",
      chain: "Select at least 2 layers: the first one leads and wanders on its own, each other follows the previous one a few frames behind."
    },
    pre: "Precompose first", preSub: "Move it freely later: the logo / text inside can be repositioned, the motion stays on the outer layer.",
    remove: "Remove from selection",
    hint: "Remove: deletes FLUX expressions, animators and controls from the selected layer (and inside its precomp).",
    doneApply: (n, pre) => "Applied to " + n + " layer" + (n === 1 ? "" : "s") + (pre ? " (precomp layer selected: settings in Customize)" : " · settings in Customize")
  });
  Object.assign(I.en.expr.items, {
    count: ["Counter", "Counts smoothly from start to end"], clock: ["Clock / Stopwatch", "Minutes:seconds(:hundredths) timer"],
    type: ["Typewriter", "Types letter by letter with a blinking cursor"], words: ["Word by Word", "Words rise in one by one with a springy pop"],
    chars_pop: ["Letter Pop", "Each letter grows from nothing and bounces in"], blur_in: ["Blur to Focus", "Letters come into focus one by one"],
    tracking: ["Tracking In", "Appears by closing in from wide spacing"], chars_wave: ["Wave", "Letters wave continuously"],
    scramble: ["Decode", "Random characters resolve into the text left to right"],
    pop_in: ["Pop In", "Grows from zero and settles with a slight overshoot"], float: ["Float", "Drifts gently in the air"],
    pulse: ["Pulse", "Rhythmically grows and shrinks"], wiggle: ["Wiggle", "Random, continuous jitter"], spin: ["Constant Spin", "Turns around its own center"],
    swing: ["Swing", "Rocks gently left and right"], flip3d: ["3D Flip", "Flips around the Y axis at intervals"],
    drop: ["Bounce Drop", "Falls from above and bounces into place"], slide_in: ["Slide In", "Slides in from a direction with a slight overshoot"],
    orbit: ["Orbit", "Draws a small circle"], shake: ["Shake", "Shakes hard at intervals, then calms down"],
    chain: ["Follow Chain", "2+ layers: the leader wanders, the others follow with a delay"],
    draw: ["Draw On", "The line / shape draws itself"], scatter_in: ["Gather", "Spins in from random places"],
    wave: ["Sequential Wave", "Elements rise and fall in a wave"], jitter: ["Hand-drawn Boil", "Choppy, stop-motion jitter"],
    flicker: ["Flicker", "Opacity flickers randomly"],
    handheld: ["Handheld Camera", "Subtle, natural camera shake"], dolly: ["Slow Push-in", "Moves gently into the scene"],
    beat: ["Beat Zoom", "A small zoom kick on every beat (BPM)"], impact: ["Impact", "One hard hit: shake + zoom, then settles"],
    ken_burns: ["Ken Burns", "Slow zoom and pan on a photo"], stop_motion: ["Stop Motion", "Plays the video at a low, choppy frame rate"],
    film: ["Old Film", "Light flicker and slight gate weave"]
  });
  Object.assign(I.en.expr.params, {
    stag: "Stagger (s)", rise: "Rise", scale: "Start scale %", bounce: "Bounce", blur: "Blur", track: "Tracking",
    tilt: "Tilt (°)", rot: "Rotation (°)", angle: "Angle (°)", every: "Repeat (s)", height: "Height", dist: "Distance", spin: "Spin (°)",
    lag: "Delay (frames)", zoom: "Zoom %", bpm: "BPM", punch: "Zoom kick %", panx: "Pan X", pany: "Pan Y", flick: "Flicker %", jit: "Weave",
    amp: "Amplitude", speed: "Speed", freq: "Frequency", radius: "Radius", fps: "Frame rate", low: "Min %", rate: "Rate"
  });
  Object.assign(I.tr.errors, {
    EX_PICK: "Önce bir katman seç: Zaman Çizelgesi'nde hareket vermek istediğin logoya, objeye ya da şekle tıkla.",
    EX_PICKTEXT: "Önce bir yazı katmanı seç: Zaman Çizelgesi'nde yazıya tıkla.",
    EX_TWO: "Takip Zinciri için en az 2 katman seç: ilk seçtiğin lider olur.",
    EX_NOSHAPE: "Bu efekt şekil katmanlarında çalışır: bir şekil (Shape) katmanı seç."
  });
  Object.assign(I.en.errors, {
    EX_PICK: "Select a layer first: click the logo, object or shape you want to animate in the Timeline.",
    EX_PICKTEXT: "Select a text layer first: click the text in the Timeline.",
    EX_TWO: "Select at least 2 layers for Follow Chain: the first one you select leads.",
    EX_NOSHAPE: "This effect works on shape layers: select a Shape layer."
  });
  Object.assign(I.tr.warns, {
    EX_PARENT: "Ebeveyni olan katman ön-kompozisyona alınmadı, doğrudan uygulandı", EX_3D: "3B katman ön-kompozisyona alınmadı (kamera bağlantısı korunsun diye)",
    EX_NOPRE: "Ön-kompozisyon yapılamadı, doğrudan uygulandı", EX_NOREMAP: "Bu katmanda zaman yeniden eşleme açılamıyor: ön-kompozisyonu aç",
    EX_SEP: "Konum boyutları ayrık ve animasyonlu: konum atlandı", EX_SHAPEONLY: "Şekil olmayan katman atlandı"
  });
  Object.assign(I.en.warns, {
    EX_PARENT: "Parented layer wasn't precomposed, applied directly", EX_3D: "3D layer wasn't precomposed (to keep it working with the camera)",
    EX_NOPRE: "Couldn't precompose, applied directly", EX_NOREMAP: "Time remapping can't be enabled on this layer: turn on precompose",
    EX_SEP: "Position has separated, animated dimensions: position skipped", EX_SHAPEONLY: "Skipped non-shape layer"
  });
})();
/* ==== Keyframe Animasyonları v4.6 (js/keys.js, jsx/keys.jsx) — yalnız After Effects ==== */
(function () {
  const I = window.I18N;
  I.tr.toolT.keys = ["Keyframe Animasyonları", "Giriş, çıkış, vurgu: kay, büyü, zıpla, elastik, perde… tek tıkla"];
  I.en.toolT.keys = ["Keyframe Animations", "In, out, emphasis: slide, pop, bounce, elastic, wipe… in one click"];
  const curvesTr = { soft: "Yumuşak", strong: "Güçlü", out: "Hızlı çıkış", in: "Hızlanarak", glide: "Süzül", snap: "Keskin", back: "Geri çekil", over: "Aş", lin: "Doğrusal" };
  const curvesEn = { soft: "Soft", strong: "Strong", out: "Fast out", in: "Speed up", glide: "Glide", snap: "Snap", back: "Anticipate", over: "Overshoot", lin: "Linear" };
  if (I.tr.keys && I.tr.keys.curves) { I.tr.keys.curves.lin = curvesTr.lin; I.en.keys.curves.lin = curvesEn.lin; }
  I.tr.keys2 = {
    title: "Keyframe Animasyonları",
    sub: "Zaman Çizelgesi'nde katmanı seç (yazı, logo, şekil, video…), bir efekt seç, Uygula'ya bas. Keyframe'leri FLUX oluşturur; sonra istediğin gibi düzenleyebilirsin.",
    tabs: { in: "Giriş", em: "Vurgu", out: "Çıkış" },
    mode: "Uygula", modes: { in: "Giriş", both: "Giriş + Çıkış", out: "Çıkış" },
    dur: "Süre", dist: "Mesafe", pow: "Şiddet", curve: "Hız eğrisi", def: "Bu efektin varsayılanı",
    pre: "Önce precompose et (önerilir)", preHint: "Animasyon dış katmanda olur: içerideki logoyu / yazıyı sonra serbestçe taşıyabilir, değiştirebilirsin.",
    group: "Seçilenlerin hepsi tek precomp", stag: "Kademe", frames: "kare",
    apply: "Uygula",
    ioHint: "Giriş katmanın başına, çıkış sonuna eklenir. Yeniden uygulamak önceki FLUX animasyonunu değiştirir; geri almak için Ctrl/Cmd+Z.",
    hint: "Geri almak için Ctrl/Cmd+Z: her uygulama tek adımdır.",
    emHint: "Vurgu, oynatma kafasının olduğu anda oynar (kafa katmanın dışındaysa katmanın ortasında).",
    noHost: "Animasyonlar After Effects içinde uygulanır.",
    names: {
      fade: ["Belir", "Kaybol"], up: ["Yukarı kay", "Yukarı kay"], down: ["Aşağı kay", "Aşağı kay"], left: ["Soldan kay", "Sağa kay"], right: ["Sağdan kay", "Sola kay"],
      pop: ["Büyüyerek", "Küçülerek"], shrink: ["Küçülerek gel", "Büyüyerek git"], bounce: ["Zıplayarak", "Zıplayarak çık"], elastic: ["Elastik", "Elastik çık"],
      spin: ["Dönerek", "Dönerek çık"], blur: ["Bulanıktan net", "Bulanıklaş"], drop: ["Düşerek", "Düşüp git"], swing: ["Salınarak", "Salınıp git"],
      wipe: ["Perde açılışı", "Perde kapanışı"], pulse: "Nabız", shake: "Sallan", jump: "Zıpla", jitter: "Titre"
    },
    curves: curvesTr,
    adv: "Gelişmiş: seçili keyframe'ler", advSub: "Zaman Çizelgesi'nde kendi keyframe'lerini seç (yalnız özellik seçiliyse tümü kullanılır); yalnız hız eğrisini ya da zamanlamayı değiştir.",
    influence: "Etki (çıkış / giriş)", linear: "Doğrusal", hold: "Sabit (Hold)", applyEase: "Eğriyi uygula",
    reverse: "Ters çevir", spread: "Eşit dağıt", stagger: "Katmanları kademelendir", go: "Uygula"
  };
  I.en.keys2 = {
    title: "Keyframe Animations",
    sub: "Select a layer in the Timeline (text, logo, shape, video…), pick an effect and press Apply. FLUX creates the keyframes; edit them freely afterwards.",
    tabs: { in: "In", em: "Emphasis", out: "Out" },
    mode: "Apply to", modes: { in: "In", both: "In + Out", out: "Out" },
    dur: "Duration", dist: "Distance", pow: "Strength", curve: "Speed curve", def: "This effect's default",
    pre: "Precompose first (recommended)", preHint: "The animation lives on the outer layer: you can move or replace the logo / text inside later.",
    group: "All selected in one precomp", stag: "Stagger", frames: "frames",
    apply: "Apply",
    ioHint: "In is added at the layer's start, out at its end. Applying again replaces the previous FLUX animation; undo with Ctrl/Cmd+Z.",
    hint: "Undo with Ctrl/Cmd+Z: every apply is a single step.",
    emHint: "Emphasis plays at the playhead (or in the middle of the layer when the playhead is outside it).",
    noHost: "Animations are applied inside After Effects.",
    names: {
      fade: ["Fade in", "Fade out"], up: ["Slide up", "Slide up"], down: ["Slide down", "Slide down"], left: ["From left", "To right"], right: ["From right", "To left"],
      pop: ["Pop in", "Pop out"], shrink: ["Shrink in", "Grow out"], bounce: ["Bounce in", "Bounce out"], elastic: ["Elastic", "Elastic out"],
      spin: ["Spin in", "Spin out"], blur: ["Blur in", "Blur out"], drop: ["Drop in", "Drop out"], swing: ["Swing in", "Swing out"],
      wipe: ["Wipe on", "Wipe off"], pulse: "Pulse", shake: "Shake", jump: "Jump", jitter: "Jitter"
    },
    curves: curvesEn,
    adv: "Advanced: selected keyframes", advSub: "Select your own keyframes in the Timeline (if only a property is selected, all of its keys are used); change just the speed curve or timing.",
    influence: "Influence (out / in)", linear: "Linear", hold: "Hold", applyEase: "Apply curve",
    reverse: "Reverse", spread: "Distribute evenly", stagger: "Stagger layers", go: "Apply"
  };
  Object.assign(I.tr.errors, {
    ANIM_NOSEL: "Hiçbir katman seçili değil. Zaman Çizelgesi'nde animasyon vermek istediğin yazı, logo ya da video katmanına tıkla, sonra Uygula'ya bas.",
    ANIM_NONE: "Seçimde animasyon verilebilecek katman yok (kilitli, kamera, ışık ve yalnız ses katmanları atlanır).",
    KEY_NONE: "Önce Zaman Çizelgesi'nde keyframe'leri (ya da keyframe'li bir özelliği) seç.", KEY_TWO: "Bu işlem için en az 2 keyframe seç.", KEY_THREE: "Eşit dağıtmak için en az 3 keyframe seç.",
    KEY_LAYERS: "Kademelendirmek için en az 2 katman seç.", EX_NOFX: "Bu katmana efekt eklenemiyor.", EX_OP: "Bilinmeyen işlem."
  });
  Object.assign(I.en.errors, {
    ANIM_NOSEL: "No layer selected. Click the text, logo or video layer you want to animate in the Timeline, then press Apply.",
    ANIM_NONE: "Nothing in the selection can be animated (locked, camera, light and audio-only layers are skipped).",
    KEY_NONE: "Select keyframes (or a keyframed property) in the Timeline first.", KEY_TWO: "Select at least 2 keyframes for this action.", KEY_THREE: "Select at least 3 keyframes to distribute.",
    KEY_LAYERS: "Select at least 2 layers to stagger.", EX_NOFX: "Effects can't be added to this layer.", EX_OP: "Unknown action."
  });
  Object.assign(I.tr.warns, {
    ANIM_PRECOMP: "Precompose edildi: içeriği çift tıklayıp düzenleyebilirsin", ANIM_PRE_FAIL: "Precompose yapılamadı: katmana doğrudan uygulandı",
    ANIM_SHORT: "Katman kısa: süre kısaltıldı", ANIM_STAG: "Kademe katman süresine sığmadı: kısaltıldı", ANIM_SKIP: "Kamera / ışık / ses katmanı atlandı",
    ANIM_REPLACED: "Önceki FLUX animasyonu değiştirildi", ANIM_NOREC: "Katman yorumu dolu: yeniden uygulamada eski keyframe'ler kendiliğinden silinemez",
    KEY_SPATIAL: "Konum yolunda geri hız olamaz: sıfırlandı", KEY_SKIP: "Bazı keyframe'ler değiştirilemedi", KEY_SHORT: "Az keyframe'li özellik atlandı", KEY_LOCKED: "Kilitli katman atlandı"
  });
  Object.assign(I.en.warns, {
    ANIM_PRECOMP: "Precomposed: double-click to edit its contents", ANIM_PRE_FAIL: "Couldn't precompose: applied to the layer directly",
    ANIM_SHORT: "Layer is short: duration shortened", ANIM_STAG: "Stagger didn't fit the layer: shortened", ANIM_SKIP: "Skipped camera / light / audio layer",
    ANIM_REPLACED: "Replaced the previous FLUX animation", ANIM_NOREC: "Layer comment is in use: old keyframes can't be removed automatically on re-apply",
    KEY_SPATIAL: "Motion paths can't have negative speed: set to 0", KEY_SKIP: "Some keyframes couldn't be changed", KEY_SHORT: "Skipped a property with too few keyframes", KEY_LOCKED: "Skipped locked layer"
  });
})();

/* ==== FLUX Maps (maps): Haritalar sekmesi — yalnız After Effects ==== */
(function () {
  const I = window.I18N;
  I.tr.tabs.maps = "Haritalar"; I.en.tabs.maps = "Maps";
  I.tr.tabSub.maps = "Küre yakınlaşma, ülke vurgusu, konum pini, rota ve kamera uçuşu: çevrimdışı, düzenlenebilir harita sahneleri";
  I.en.tabSub.maps = "Globe zoom, country highlight, location pin, route and flyover: offline, editable map scenes";
  I.tr.toolT.maps = ["Haritalar", "Şehir ya da ülke ara, animasyonlu harita sahnesi kur"];
  I.en.toolT.maps = ["Maps", "Search a city or country, build an animated map scene"];
  I.tr.maps = {
    searchPh: "Şehir, ülke ya da enlem, boylam ara… (ör. İstanbul, Türkiye, 41.01, 28.97)",
    hint: "Haritaya tıkla: en yakın şehri ekle. Önizleme After Effects'teki sahneyle aynı projeksiyonu kullanır.",
    noLoc: "Konum ekle: yukarıdan ara ya da haritaya tıkla.", need2: "Rota için en az 2 konum ekle.", firstOnly: "Bu sahne yalnızca ilk konumu kullanır.",
    up: "Yukarı taşı", remove: "Kaldır", scenesH: "Sahne", stylesH: "Stil",
    scenes: {
      globe: ["Dünya Yakınlaşma", "Küre dönüp hedefe yaklaşır, düz haritaya geçer"],
      country: ["Ülke Vurgusu", "Sınır çizilerek belirir, dolgu ve ad etiketi"],
      pin: ["Konum Pini", "Pin düşer, radar dalgaları yayılır"],
      route: ["Rota", "Büyük daire yayı çizilir, uçak gider, mesafe sayar"],
      fly: ["Kamera Uçuşu", "Eğik 2.5D harita, kamera noktalar arasında gezer"]
    },
    styles: { dark: "Koyu", light: "Açık", flux: "FLUX", paper: "Kağıt", sat: "Uydu-benzeri" },
    dur: "Animasyon süresi", unit: "Mesafe birimi", grid: "Izgara", labels: "Etiketler", dist: "Mesafe etiketi",
    go: "Haritayı Oluştur", done: "Harita sahnesi eklendi: renkler ve boyutlar Özelleştir'de",
    noHost: "Harita sahneleri After Effects'te oluşturulur (önizleme burada çalışır).",
    prOnly: "Haritalar şimdilik yalnızca After Effects'te çalışır.",
    src: "Harita verisi: Natural Earth (kamu malı). Çevrimdışı; harici harita servisi kullanılmaz."
  };
  I.en.maps = {
    searchPh: "Search a city, country or lat, lon… (e.g. Istanbul, Turkey, 41.01, 28.97)",
    hint: "Click the map to add the nearest city. The preview uses the same projection as the After Effects scene.",
    noLoc: "Add a location: search above or click the map.", need2: "Add at least 2 locations for a route.", firstOnly: "This scene uses the first location only.",
    up: "Move up", remove: "Remove", scenesH: "Scene", stylesH: "Style",
    scenes: {
      globe: ["Globe Zoom", "The globe spins to the target, then turns into a flat map"],
      country: ["Country Highlight", "The border draws on, then fill and a name label"],
      pin: ["Location Pin", "A pin drops and radar waves ripple out"],
      route: ["Route", "A great-circle arc draws on, a plane flies, the distance counts up"],
      fly: ["Flyover", "Tilted 2.5D map, the camera travels between points"]
    },
    styles: { dark: "Dark", light: "Light", flux: "FLUX", paper: "Paper", sat: "Satellite-like" },
    dur: "Animation duration", unit: "Distance unit", grid: "Grid", labels: "Labels", dist: "Distance label",
    go: "Create Map", done: "Map scene added: colors and sizes are in Customize",
    noHost: "Map scenes are built in After Effects (the preview works here).",
    prOnly: "Maps currently work in After Effects only.",
    src: "Map data: Natural Earth (public domain). Offline; no external map service."
  };
  Object.assign(I.tr.errors, { MAP_NOLOC: "Önce bir konum ekle (şehir, ülke ya da enlem, boylam).", MAP_ROUTE2: "Rota için en az 2 konum gerekir." });
  Object.assign(I.en.errors, { MAP_NOLOC: "Add a location first (city, country or lat, lon).", MAP_ROUTE2: "A route needs at least 2 locations." });
  Object.assign(I.tr.warns, { MAP_FIRST: "Yalnızca ilk konum kullanıldı", MAP_SIMPLE: "Harita hız için daha çok sadeleştirildi", MAP_NOGEO: "Kara verisi gelmedi: yalnızca deniz çizildi", MAP_LONG: "Sahne kompozisyondan uzun: sonu taşıyor" });
  Object.assign(I.en.warns, { MAP_FIRST: "Only the first location was used", MAP_SIMPLE: "Map simplified further for speed", MAP_NOGEO: "No land data received: sea only", MAP_LONG: "Scene is longer than the comp: its end runs past" });
})();
/* ==== v4.8 Premiere "Konum" (pr3d): 3D Konum'un sade 2D sürümü — js/prloc.js ==== */
(function () {
  const I = window.I18N;
  I.tr.prl = {
    tab: "Konum", sub: "Premiere için sade sürüm",
    hint: "Kartı <b>tıkla</b>: öğe oynatma imlecinde, seçili klibin üstündeki boş video kanalına şeffaf görsel olarak eklenir. Öğenin işaret ettiği nokta karenin ortasındadır: <b>Effect Controls › Motion › Konum</b> ile hedefin üstüne taşı, <b>Ölçek</b> ile büyüt. Yazıyı değiştirmek için eklenen klibi seç, üstteki metni düzelt ve aynı karta yeniden tıkla: klip yerinde güncellenir. Kamera takibi, alan ve yol çizgileri şimdilik yalnızca After Effects'te.",
    note: "Premiere sürümü: kamera takibi yok, öğeler durağan ya da basit girişli. Alan / arsa ve yol çizgileri After Effects'te kalır.",
    secs: { measure: "Ölçüler · yükseklik, kat ve m²", text3d: "Yazı ve kutular" },
    drag: "Tıkla: oynatma imlecine, seçili klibin üstüne eklenir", area: "Alan Etiketi (m²)", areaCap: "TOPLAM ALAN"
  };
  I.en.prl = {
    tab: "Location", sub: "Simplified version for Premiere",
    hint: "<b>Click</b> a card: the item is added at the playhead as a transparent image on the free video track above the selected clip. The point it marks sits at the frame centre: move it onto the target with <b>Effect Controls › Motion › Position</b> and resize with <b>Scale</b>. To change the text, select the added clip, edit the text above and click the same card again: the clip updates in place. Camera tracking, areas and road lines stay in After Effects for now.",
    note: "Premiere version: no camera tracking, items are static or have a simple intro. Areas / plots and road lines stay in After Effects.",
    secs: { measure: "Measurements · height, floors and m²", text3d: "Text and boxes" },
    drag: "Click: added at the playhead, above the selected clip", area: "Area Tag (m²)", areaCap: "TOTAL AREA"
  };
  Object.assign(I.tr, { plAnim: "Giriş", plDur: "Süre", plOut: "Çıkış", plNone: "Yok", plFade: "Belir", plRise: "Yüksel", plPop: "Büyü", plOutOn: "Sönerek", plOutOff: "Kesme", d8: "8 sn" });
  Object.assign(I.en, { plAnim: "Intro", plDur: "Duration", plOut: "Outro", plNone: "None", plFade: "Fade", plRise: "Rise", plPop: "Pop", plOutOn: "Fade out", plOutOff: "Cut", d8: "8 s" });
  Object.assign(I.tr.errors, { LOC_PNG: "Konum görseli bulunamadı:", LOC_WRITE: "Konum görseli diske yazılamadı (klasör izni?)", LOC_IMPORT: "Konum görseli Premiere'e aktarılamadı.", PR_ONLY: "Bu işlem yalnızca Premiere Pro'da çalışır." });
  Object.assign(I.en.errors, { LOC_PNG: "Location image not found:", LOC_WRITE: "Couldn't write the location image (folder permission?)", LOC_IMPORT: "Couldn't import the location image into Premiere.", PR_ONLY: "This works in Premiere Pro only." });
  Object.assign(I.tr.warns, { LOC_UPDATED: "Seçili Konum klibi yeni metinle güncellendi", LOC_NOFX: "Dönüştür efekti eklenemedi: giriş yalnız opaklıkla", LOC_NOANIM: "Klip eklendi ama animasyon uygulanamadı" });
  Object.assign(I.en.warns, { LOC_UPDATED: "Selected Location clip updated with the new text", LOC_NOFX: "Couldn't add Transform: intro uses opacity only", LOC_NOANIM: "Clip added but the intro couldn't be applied" });
})();
/* ==== v4.9 Premiere "Hazır Klip" (prclip): panelde çizilen şeffaf MOV / PNG dizisi — js/prclip.js ==== */
(function () {
  const I = window.I18N;
  Object.assign(I.tr, {
    pcText: "Yazı (klibe işlenir)", pcDur: "Süre", pcAuto: "Oto", d10: "10 sn",
    pcNote: "Kart tıklanınca öğe panelde kare kare çizilir, şeffaf video olarak oynatma imlecine eklenir. Metni değiştirmek için klibi seç, yazıyı düzelt ve karta yeniden tıkla. Kartı basılı tutup zaman çizelgesine de sürükleyebilirsin.",
    pcHintText: "Yazını üstteki kutuya gir ve karta <b>tıkla</b>: animasyonlu yazı şeffaf klip olarak <b>oynatma imlecine</b>, içeriğin üstündeki boş video kanalına eklenir. Düzenlemek için klibi seçip yeniden tıkla.",
    pcDrag: "Tıkla: klibi ekle · Bas, sonra zaman çizelgesine sürükle",
    pcProg: (n) => `Klip hazırlanıyor %${n}  ·  iptal: Esc`, pcReady: "Klip hazır: karta tıkla ya da zaman çizelgesine sürükle",
    pcHint: {
      shape: "Karta <b>tıkla</b>: şekil animasyonuyla birlikte şeffaf klip olarak <b>oynatma imlecine</b>, içeriğin üstündeki boş video kanalına eklenir. Renk, kalınlık ve buton yazısı klibe işlenir: değiştirmek için klibi seçip karta yeniden tıkla. Yerini ve boyunu <b>Effect Controls › Motion</b> ile ayarla.",
      counter: "Hedef sayıyı ve etiketi yaz, karta <b>tıkla</b>: sayaç şeffaf klip olarak <b>oynatma imlecine</b> eklenir. Değiştirmek için klibi seçip karta yeniden tıkla. Yerini ve boyunu <b>Effect Controls › Motion</b> ile ayarla.",
      loc: "Karta <b>tıkla</b>: öğe animasyonuyla birlikte şeffaf klip olarak oynatma imlecine eklenir. İşaret ettiği nokta karenin ortasındadır: <b>Effect Controls › Motion › Konum</b> ile hedefin üstüne taşı, <b>Ölçek</b> ile büyüt. Metni değiştirmek için klibi seç, yazıyı düzelt ve karta yeniden tıkla. Kamera takibi, alan ve yol çizgileri şimdilik yalnızca After Effects'te."
    },
    pcDragFirst: "Önce bir kez tıkla, sonra sürükle", pcFmt: "Klip biçimi (Premiere)", pcMov: "MOV", pcPng: "PNG dizisi"
  });
  Object.assign(I.en, {
    pcText: "Text (baked into the clip)", pcDur: "Duration", pcAuto: "Auto", d10: "10 s",
    pcNote: "Clicking a card draws the item frame by frame in the panel and adds it at the playhead as a transparent video. To change the text, select the clip, edit the text and click the card again. You can also press a card and drag it onto the timeline.",
    pcHintText: "Type your text in the box above and <b>click</b> a card: the animated text is added as a transparent clip at the <b>playhead</b>, on the free video track above your footage. To edit, select the clip and click again.",
    pcDrag: "Click: add the clip · Press, then drag onto the timeline",
    pcProg: (n) => `Preparing clip ${n}%  ·  cancel: Esc`, pcReady: "Clip ready: click the card or drag it onto the timeline",
    pcHint: {
      shape: "<b>Click</b> a card: the shape and its animation are added as a transparent clip at the <b>playhead</b>, on the free video track above your footage. Colour, thickness and button text are baked in: to change them, select the clip and click the card again. Position and size it with <b>Effect Controls › Motion</b>.",
      counter: "Type the target number and label, then <b>click</b> a card: the counter is added as a transparent clip at the <b>playhead</b>. To change it, select the clip and click the card again. Position and size it with <b>Effect Controls › Motion</b>.",
      loc: "<b>Click</b> a card: the item and its animation are added as a transparent clip at the playhead. The point it marks sits at the frame centre: move it onto the target with <b>Effect Controls › Motion › Position</b> and resize with <b>Scale</b>. To change the text, select the clip, edit the text and click the card again. Camera tracking, areas and road lines stay in After Effects for now."
    },
    pcDragFirst: "Click once first, then drag", pcFmt: "Clip format (Premiere)", pcMov: "MOV", pcPng: "PNG sequence"
  });
  Object.assign(I.tr.errors, {
    CLIP_MISSING: (d) => `Klip dosyası bulunamadı: ${d || ""}`, CLIP_IMPORT: "Klip Premiere'e aktarılamadı.",
    CLIP_NODE: "Dosya yazılamıyor: panelde Node.js kapalı (manifest --enable-nodejs).", CLIP_WRITE: "Klip klasörü bulunamadı (FLUX Klipler).",
    CLIP_RENDER: (d) => `Klip çizilemedi: ${d || ""}`, CLIP_CANCEL: "Klip üretimi iptal edildi."
  });
  Object.assign(I.en.errors, {
    CLIP_MISSING: (d) => `Clip file not found: ${d || ""}`, CLIP_IMPORT: "Couldn't import the clip into Premiere.",
    CLIP_NODE: "Can't write files: Node.js is disabled in the panel (manifest --enable-nodejs).", CLIP_WRITE: "Clip folder not found (FLUX Klipler).",
    CLIP_RENDER: (d) => `Couldn't draw the clip: ${d || ""}`, CLIP_CANCEL: "Clip rendering cancelled."
  });
  Object.assign(I.tr.warns, { CLIP_UPDATED: "Seçili FLUX klibi güncellendi", CLIP_REPLACED: "Klip yerinde yenilendi (efektleri yeniden uygula)", CLIP_NOTRACK: "Boş video kanalı eklenemedi: en üst kanala yazıldı" });
  Object.assign(I.en.warns, { CLIP_UPDATED: "Selected FLUX clip updated", CLIP_REPLACED: "Clip replaced in place (re-apply its effects)", CLIP_NOTRACK: "Couldn't add a free video track: placed on the top track" });
})();
/* ==== v4.9 Premiere yazı: "Seçili klibime uygula" (prown) — PR.ownAnim ==== */
(function () {
  const I = window.I18N;
  Object.assign(I.tr, {
    prTxtMode: "Premiere'de", prtClip: "Hazır klip oluştur", prtOwn: "Seçili klibime uygula",
    prOwnHint: "Timeline'da kendi yazı / grafik / logo klibini seç ve efekte tıkla: giriş-çıkış animasyonu klibin Hareket (Konum, Ölçek, Döndürme) ve Opaklık anahtar karelerine yazılır; gerekirse Gauss Bulanıklığı eklenir. Giriş imleçte (klip içindeyse) ya da klip başında başlar, çıkış imleçte ya da klip sonunda biter."
  });
  Object.assign(I.en, {
    prTxtMode: "In Premiere", prtClip: "Create ready clip", prtOwn: "Apply to my selected clip",
    prOwnHint: "Select your own text / graphic / logo clip on the timeline and click an effect: the in/out animation is keyframed on the clip's Motion (Position, Scale, Rotation) and Opacity; Gaussian Blur is added when needed. The intro starts at the playhead (if inside the clip) or the clip start; the outro ends at the playhead or the clip end."
  });
  Object.assign(I.tr.errors, {
    PR_NO_MOTION: "Seçili klipte Hareket (Motion) bileşeni bulunamadı (ses klibi mi?).",
    PR_SHORT: "Klip animasyon için çok kısa.",
    PR_NO_KEYS: (d) => "Premiere bu klibe anahtar kare yazamadı" + (d ? ": " + d : ".")
  });
  Object.assign(I.en.errors, {
    PR_NO_MOTION: "The selected clip has no Motion component (audio clip?).",
    PR_SHORT: "The clip is too short to animate.",
    PR_NO_KEYS: (d) => "Premiere couldn't write keyframes to this clip" + (d ? ": " + d : ".")
  });
  Object.assign(I.tr.warns, {
    PR_REST_FIX: "Önceki uygulamadan kalan 0 değeri yerine %100 temel alındı",
    PR_NO_OPACITY: "Klipte Opaklık yok: yalnız hareket uygulandı",
    PR_SCALE_SPLIT: "Düzgün Ölçek kapalı: Yükseklik ve Genişlik birlikte anahtarlandı",
    PR_KEYFAIL: "Bazı anahtar kareler yazılamadı"
  });
  Object.assign(I.en.warns, {
    PR_REST_FIX: "A leftover 0 value from an earlier apply was replaced with 100%",
    PR_NO_OPACITY: "Clip has no Opacity: motion only",
    PR_SCALE_SPLIT: "Uniform Scale is off: Height and Width were keyed together",
    PR_KEYFAIL: "Some keyframes couldn't be written"
  });
})();
/* ==== maps2: Haritalar özel renkler + modül / kompozisyon hataları ==== */
(function () {
  const I = window.I18N;
  I.tr.maps.styles.custom = "Özel"; I.en.maps.styles.custom = "Custom";
  I.tr.maps.cust = { h: "Özel renkler", from: "%s stilinden: bir rengi değiştir, Özel'e geçer", on: "After Effects'te Kontrol katmanındaki Color Control'ler / Özelleştir",
    land: "Kara", sea: "Su", line: "Sınır", route: "Yol / çizgi", ink: "Yazı", acc: "Vurgu / pin", bg: "Arka plan" };
  I.en.maps.cust = { h: "Custom colors", from: "From %s: change any color to switch to Custom", on: "In After Effects: Color Controls on the Kontrol layer / Customize",
    land: "Land", sea: "Water", line: "Borders", route: "Roads / lines", ink: "Labels", acc: "Accent / pin", bg: "Background" };
  I.tr.maps.noMod = "Harita modülü (jsx/maps.jsx) After Effects'e yüklenemedi:"; I.en.maps.noMod = "The map module (jsx/maps.jsx) failed to load in After Effects:";
  Object.assign(I.tr.errors, { NO_MOD: (d) => "Modül After Effects'e yüklenemedi" + (d ? ": " + d : "") + ". Paneli kapatıp aç." });
  Object.assign(I.en.errors, { NO_MOD: (d) => "Module failed to load in After Effects" + (d ? ": " + d : "") + ". Close and reopen the panel." });
  Object.assign(I.tr.warns, { MAP_NEWCOMP: "Açık kompozisyon yoktu: 1920x1080 yeni kompozisyon açıldı", MAP_CUT: "Seçili katman animasyondan kısa: harita katmanın sonunda kesiliyor" });
  Object.assign(I.en.warns, { MAP_NEWCOMP: "No open composition: created a new 1920x1080 comp", MAP_CUT: "The selected layer is shorter than the animation: the map ends with the layer" });
})();
/* ==== osm: Haritalar "Sokak / Yer" (OpenStreetMap) — js/maps-street.js ==== */
(function () {
  const I = window.I18N;
  I.tr.maps.scenes.street = ["Sokak / Yer", "Yollar, raylı sistem, istasyonlar, hastane ve üniversiteler: OpenStreetMap"];
  I.en.maps.scenes.street = ["Street / Place", "Roads, rail, stations, hospitals and universities: OpenStreetMap"];
  I.tr.maps.st = {
    ph: "Yer ara… (ör. İzmir Metropol Hastanesi, Kızılay, Boğaziçi Üniversitesi)", radius: "Yarıçap",
    lay: { roads: "Yollar", rail: "Raylı sistem", stops: "Duraklar", uni: "Üniversiteler", hosp: "Hastaneler", adm: "İlçe sınırları", water: "Su", parks: "Parklar", bldg: "Binalar" },
    layHelp: { stops: "Otobüs durakları (ek sorgu)", bldg: "Bina tabanları: ağır, en çok 2 km yarıçapta" },
    pick: "Bir yer ara ve listeden seç: çevresi OpenStreetMap'ten alınır.", loading: "OpenStreetMap verisi alınıyor…", searching: "Aranıyor…", none: "Sonuç yok.",
    enterNom: "Photon'a ulaşılamadı: Enter'a bas, Nominatim'de aranır.", coord: "Koordinat", reload: "Veriyi yeniden al", pt: "Seçilen nokta",
    stat: "%r yol · %l raylı hat · %s istasyon · %p yapı · %k KB", cached: "önbellekten", stale: "çevrimdışı: eski önbellek",
    noData: "Önce bir yer seç ve verinin gelmesini bekle.",
    hint: "Haritaya tıkla: o nokta yeni merkez olur. Önizleme After Effects sahnesiyle aynı geometriyi ve etiket yerleşimini kullanır.",
    src: "Harita verisi © OpenStreetMap katkıda bulunanlar (ODbL). Arama: Photon / Nominatim, veri: Overpass API. Atıf katmanını silme (küçültebilirsin).",
    err: { OVP_429: "Overpass sunucusu yoğun (çok fazla istek). Bir dakika bekleyip tekrar dene.", OVP_504: "Overpass sunucusu zaman aşımına uğradı. Biraz sonra dene ya da yarıçapı küçült.",
      OVP_BIG: "Bölge çok büyük ya da yoğun: yarıçapı küçült veya Binalar / Duraklar'ı kapat.", OVP_BAD: "Harita veri sunucuları (Overpass) şu an arızalı ya da geçersiz yanıt veriyor; 4 sunucu denendi. Pinlerin kayıtlı — birkaç dakika sonra tekrar dene.",
      OVP_400: "Overpass sorgusu reddedildi.", OVP_NET: "İnternet bağlantısı gerekli: OpenStreetMap sunucularına ulaşılamadı. Ülke ölçeği haritalar çevrimdışı çalışır.",
      TIMEOUT: "Sunucu yanıt vermedi (zaman aşımı). Birkaç dakika sonra tekrar dene ya da yarıçapı küçült.", NET: "İnternet bağlantısı gerekli.", GEO: "Arama servisine ulaşılamadı. Tekrar dene." }
  };
  I.en.maps.st = {
    ph: "Search a place… (e.g. Izmir Metropol Hospital, Kizilay, Bogazici University)", radius: "Radius",
    lay: { roads: "Roads", rail: "Rail", stops: "Stops", uni: "Universities", hosp: "Hospitals", adm: "District borders", water: "Water", parks: "Parks", bldg: "Buildings" },
    layHelp: { stops: "Bus stops (extra query)", bldg: "Building footprints: heavy, up to 2 km radius" },
    pick: "Search a place and pick it from the list: its surroundings come from OpenStreetMap.", loading: "Fetching OpenStreetMap data…", searching: "Searching…", none: "No results.",
    enterNom: "Photon is unreachable: press Enter to search Nominatim.", coord: "Coordinates", reload: "Fetch data again", pt: "Picked point",
    stat: "%r roads · %l rail lines · %s stations · %p places · %k KB", cached: "from cache", stale: "offline: old cache",
    noData: "Pick a place first and wait for its data.",
    hint: "Click the map to re-centre on that point. The preview uses the same geometry and label layout as the After Effects scene.",
    src: "Map data © OpenStreetMap contributors (ODbL). Search: Photon / Nominatim, data: Overpass API. Don't delete the attribution layer (you may shrink it).",
    err: { OVP_429: "The Overpass server is busy (too many requests). Wait a minute and try again.", OVP_504: "The Overpass server timed out. Try later or use a smaller radius.",
      OVP_BIG: "Area too large or dense: use a smaller radius or turn off Buildings / Stops.", OVP_BAD: "The map data servers (Overpass) are down or replying with errors; 4 servers were tried. Your pins are kept — try again in a few minutes.",
      OVP_400: "The Overpass query was rejected.", OVP_NET: "Internet connection required: OpenStreetMap servers are unreachable. Country-scale maps work offline.",
      TIMEOUT: "The server did not answer (timeout). Try again in a few minutes or use a smaller radius.", NET: "Internet connection required.", GEO: "Search service unreachable. Try again." }
  };
  Object.assign(I.tr.errors, { MAP_NOOSM: "Sokak verisi boş: başka bir yer ya da daha büyük yarıçap dene." });
  Object.assign(I.en.errors, { MAP_NOOSM: "No street data: try another place or a larger radius." });
  Object.assign(I.tr.warns, { MAP_NOBLD: "Binalar nokta bütçesini aştı: çıkarıldı" });
  Object.assign(I.en.warns, { MAP_NOBLD: "Buildings exceeded the point budget: left out" });
})();

/* ==== osm2: Haritalar "Sokak / Yer" — sade altlık + kullanıcı pinleri (js/maps-street.js) ==== */
(function () {
  const I = window.I18N;
  I.tr.maps.scenes.street = ["Sokak / Yer", "Dünyadaki herhangi bir sokak, adres ya da yer: sade OpenStreetMap altlığı üzerinde senin pinlerin"];
  I.en.maps.scenes.street = ["Street / Place", "Any street, address or place in the world: your pins on a clean OpenStreetMap base map"];
  Object.assign(I.tr.maps.st, {
    ph2: "Sokak, adres ya da yer ara… (ör. Anadolu Caddesi Çiğli, İzmir Metropol Hastanesi)",
    lay2: { roads: "Yollar", rail: "Raylı hatlar", water: "Su", parks: "Parklar", adm: "Semt / ilçe adları", bldg: "Binalar" },
    layHelp: { adm: "Semt adları ve ilçe sınırları", bldg: "Bina tabanları: ağır, en çok 2 km kapsamda" },
    add: "Pin ekle", pins: "Pinler", name: "Pin adı (haritada görünür)", copy: "Koordinatı kopyala", copied: "Kopyalandı", up: "Yukarı taşı", down: "Aşağı taşı", del: "Kaldır", clearAll: "Tümünü kaldır",
    noPins: "Henüz pin yok. Bir yer arayıp “Pin ekle”ye bas ya da önizlemede haritaya tıkla.",
    max: "En fazla 12 pin eklenebilir.", rev: "Tıklanan noktanın adresi aranıyor…", pt: "Nokta",
    cam: "Pinler arası kamera", camHelp: "Kamera sırayla her pine yaklaşır, sonunda tüm haritayı gösterir (Kontrol'deki Kamera X / Y / Yakınlığı anahtar kareleri).",
    stat2: "%r yol · %l raylı hat · %k KB",
    pick: "Bir yer arayıp pin ekle: çevresi OpenStreetMap'ten alınır.", noData: "Önce en az bir pin ekle ve verinin gelmesini bekle.",
    hint: "Önizlemede haritaya tıkla: o noktaya pin bırakılır. Pinler listedeki sırayla tek tek belirir. Önizleme After Effects sahnesiyle aynı geometriyi kullanır.",
    err: Object.assign({}, I.tr.maps.st.err, { FAR: "Pinler birbirinden çok uzak: tek harita en çok ~16 km kapsar. Uzak pinleri kaldır ya da ayrı harita yap." })
  });
  Object.assign(I.en.maps.st, {
    ph2: "Search a street, address or place… (e.g. Anadolu Caddesi Cigli, Izmir Metropol Hospital)",
    lay2: { roads: "Roads", rail: "Rail lines", water: "Water", parks: "Parks", adm: "District names", bldg: "Buildings" },
    layHelp: { adm: "Neighbourhood names and district borders", bldg: "Building footprints: heavy, up to 2 km extent" },
    add: "Add pin", pins: "Pins", name: "Pin name (shown on the map)", copy: "Copy coordinates", copied: "Copied", up: "Move up", down: "Move down", del: "Remove", clearAll: "Remove all",
    noPins: "No pins yet. Search a place and press “Add pin”, or click the map in the preview.",
    max: "Up to 12 pins.", rev: "Looking up the clicked point…", pt: "Point",
    cam: "Camera between pins", camHelp: "The camera visits each pin in turn, then shows the whole map (Camera X / Y / Zoom keyframes on Kontrol).",
    stat2: "%r roads · %l rail lines · %k KB",
    pick: "Search a place and add a pin: its surroundings come from OpenStreetMap.", noData: "Add at least one pin first and wait for its data.",
    hint: "Click the map in the preview to drop a pin there. Pins appear one by one in list order. The preview uses the same geometry as the After Effects scene.",
    err: Object.assign({}, I.en.maps.st.err, { FAR: "Pins are too far apart: one map covers up to ~16 km. Remove distant pins or make a separate map." })
  });
  Object.assign(I.tr.warns, { MAP_CAMKEY: "Kamera anahtar kareleri eklenemedi: Kontrol'deki Kamera X / Y / Yakınlığı'nı elle canlandır" });
  Object.assign(I.en.warns, { MAP_CAMKEY: "Camera keyframes could not be added: animate Camera X / Y / Zoom on Kontrol by hand" });
})();

/* ==== mapclip: Haritalar "Video klip" çıktısı (js/prv-maps.js + js/prclip.js + host AE.clipImport; maps.jsx'e bağlı değil) ==== */
(function () {
  const I = window.I18N;
  I.tr.maps.clip = {
    out: "Çıktı", outClip: "Video klip (önerilen)", outLayers: "Düzenlenebilir katmanlar",
    hClip: "Harita önizlemedeki gibi kare kare çizilir, şeffaf bir video olarak kompozisyona eklenir (proje yanındaki “FLUX Klipler” klasörü). Ek modül gerekmez.",
    hLayers: "Harita After Effects'te şekil / yazı katmanları ve Kontrol efektleriyle kurulur (jsx/maps.jsx modülü gerekir).",
    dur: "Klip süresi", auto: "Oto", s: "sn", go: "Video olarak ekle",
    prep: "Hazırlanıyor…", prog: (p) => `Video hazırlanıyor %${p} · iptal için Esc`, importing: "After Effects'e aktarılıyor…",
    done: "Harita videosu kompozisyona eklendi (FLUX Klipler)",
    alt: "Video olarak ekle", altQ: "Video klip yolu bu modüle ihtiyaç duymaz:",
    noCore: "Klip motoru (js/prclip.js) yüklenemedi.",
    errors: {
      CLIP_HOST: (d) => "After Effects betiği (jsx/host.jsx) yenilenemedi" + (d ? ": " + d : "") + ". Paneli kapatıp aç.",
      CLIP_IMPORT: (d) => "Video After Effects'e aktarılamadı" + (d ? ": " + d : "") + ".",
      CLIP_MISSING: (d) => "Video dosyası bulunamadı: " + (d || ""),
      NO_COMP: "Açık bir kompozisyon bulunamadı."
    }
  };
  I.en.maps.clip = {
    out: "Output", outClip: "Video clip (recommended)", outLayers: "Editable layers",
    hClip: "The map is drawn frame by frame exactly like the preview and added to the comp as a transparent video (“FLUX Klipler” folder next to the project). No extra module needed.",
    hLayers: "The map is built in After Effects from shape / text layers with Kontrol effects (needs the jsx/maps.jsx module).",
    dur: "Clip length", auto: "Auto", s: "s", go: "Add as video",
    prep: "Preparing…", prog: (p) => `Rendering video ${p}% · Esc to cancel`, importing: "Importing into After Effects…",
    done: "Map video added to the comp (FLUX Klipler)",
    alt: "Add as video", altQ: "The video clip route doesn't need this module:",
    noCore: "The clip engine (js/prclip.js) failed to load.",
    errors: {
      CLIP_HOST: (d) => "Couldn't refresh the After Effects script (jsx/host.jsx)" + (d ? ": " + d : "") + ". Close and reopen the panel.",
      CLIP_IMPORT: (d) => "Couldn't import the video into After Effects" + (d ? ": " + d : "") + ".",
      CLIP_MISSING: (d) => "Video file not found: " + (d || ""),
      NO_COMP: "No open composition found."
    }
  };
})();

/* ==== maps3: Haritalar — her sahnede dünyadaki herhangi bir yer (sokak / adres / yer / koordinat), sokak ölçeği + Yakındakiler ==== */
(function () {
  const I = window.I18N;
  I.tr.tabSub.maps = "Küre yakınlaşma, ülke vurgusu, konum pini, rota ve kamera uçuşu: ülkeden sokağa, dünyadaki her yer için animasyonlu harita";
  I.en.tabSub.maps = "Globe zoom, country highlight, location pin, route and flyover: animated maps for any place on Earth, from country to street";
  I.tr.toolT.maps = ["Haritalar", "Ülke, şehir, sokak, adres, yer ya da koordinat ara; animasyonlu harita sahnesi kur"];
  I.en.toolT.maps = ["Maps", "Search a country, city, street, address, place or coordinates; build an animated map scene"];
  Object.assign(I.tr.maps, {
    searchPh: "Ülke, şehir, sokak, adres, yer ya da koordinat… (ör. Anadolu Caddesi Çiğli, 38.50156, 27.05265)",
    hint: "Yerler birbirine yakın sokak / adres / yer ise sahne OpenStreetMap sokak altlığı üzerinde çizilir; ülke ve şehirler ülke ölçeğinde kalır. Önizleme = video.",
    noLoc: "Yer ekle: yukarıdan ara (ülke, şehir, sokak, adres, yer, koordinat) ya da haritaya tıkla.",
    src: "Ülke ölçeği: Natural Earth (kamu malı, çevrimdışı). Sokak ölçeği: © OpenStreetMap katkıda bulunanlar (ODbL) — arama Photon / Nominatim, veri Overpass API."
  });
  I.tr.maps.scenes.globe = ["Dünya Yakınlaşma", "Küre döner, ülkeden şehre ve sokağa kesintisiz yakınlaşır"];
  I.tr.maps.scenes.pin = ["Konum Pini", "Pin düşer, radar dalgaları; sokak ölçeğinde mesafe çizgileri"];
  I.tr.maps.scenes.route = ["Rota", "Güzergâh çizilir, nokta ilerler, mesafe sayar (m / km)"];
  I.tr.maps.scenes.fly = ["Kamera Uçuşu", "Eğik 2.5D harita, kamera pinler arasında uçar"];
  Object.assign(I.en.maps, {
    searchPh: "Country, city, street, address, place or coordinates… (e.g. Anadolu Caddesi Cigli, 38.50156, 27.05265)",
    hint: "When places are nearby streets / addresses / places the scene is drawn on an OpenStreetMap street base; countries and cities stay at country scale. Preview = video.",
    noLoc: "Add a place: search above (country, city, street, address, place, coordinates) or click the map.",
    src: "Country scale: Natural Earth (public domain, offline). Street scale: © OpenStreetMap contributors (ODbL) — search Photon / Nominatim, data Overpass API."
  });
  I.en.maps.scenes.globe = ["Globe Zoom", "The globe spins, then zooms continuously from country to city to street"];
  I.en.maps.scenes.pin = ["Location Pin", "Pins drop with radar waves; distance lines at street scale"];
  I.en.maps.scenes.route = ["Route", "The path draws on, a dot travels, the distance counts (m / km)"];
  I.en.maps.scenes.fly = ["Flyover", "Tilted 2.5D map, the camera flies between pins"];
  I.tr.maps.pick = { searching: "İnternette aranıyor…", online: "Sokak / adres / yer (OpenStreetMap)", nom: "İnternette ara: “%s”", nomH: "Enter · Nominatim (OpenStreetMap)",
    none: "İnternette sonuç bulunamadı.", err: "Arama servisine ulaşılamadı. İnternet bağlantısını kontrol edip tekrar dene.", max: "En fazla 12 yer eklenebilir." };
  I.en.maps.pick = { searching: "Searching online…", online: "Street / address / place (OpenStreetMap)", nom: "Search online: “%s”", nomH: "Enter · Nominatim (OpenStreetMap)",
    none: "No online results.", err: "Search service unreachable. Check the connection and try again.", max: "Up to 12 places." };
  I.tr.maps.sx = { radius: "Çevre", on: "Sokak ölçeği · OpenStreetMap", wait: "Sokak ölçeği: OpenStreetMap verisi bekleniyor (o zamana kadar ülke ölçeği)…",
    far: "Yerler tek sokak haritası için birbirinden çok uzak.", flat: "Sahne ülke ölçeğinde çiziliyor." };
  I.en.maps.sx = { radius: "Surroundings", on: "Street scale · OpenStreetMap", wait: "Street scale: waiting for OpenStreetMap data (country scale until then)…",
    far: "The places are too far apart for one street map.", flat: "The scene is drawn at country scale." };
  const kTR = { metro: "Metro", train: "Tren / İZBAN", tram: "Tramvay", bus: "Otobüs durağı", uni: "Üniversite", school: "Okul", hosp: "Hastane", mall: "AVM", gen: "Yer" };
  const kEN = { metro: "Metro", train: "Train / commuter rail", tram: "Tram", bus: "Bus stop", uni: "University", school: "School", hosp: "Hospital", mall: "Shopping mall", gen: "Place" };
  I.tr.maps.nb = { name: "Ad (haritada görünür)", h: "Yakındakiler", from: "%s çevresinde", refT: "Yakındakiler için bu yeri seç", line: "Mesafe çizgisi (aç / kapa)",
    cats: { rail: "Metro / İZBAN / tren", uni: "Üniversite", school: "Okul", hosp: "Hastane", bus: "Otobüs durağı", mall: "AVM" }, kinds: kTR,
    lineOpt: "Eklenen yere ana pinden mesafe çizgisi", busy: "OpenStreetMap'te aranıyor (Overpass)…", none: "%r içinde bulunamadı.",
    hint: "Bir tür seç: en yakın yerler düz çizgi mesafesiyle listelenir, tıkla ve pin olarak ekle.", err: "Yakındaki yerler alınamadı. Biraz sonra tekrar dene." };
  I.en.maps.nb = { name: "Name (shown on the map)", h: "Nearby", from: "around %s", refT: "Pick this place for Nearby", line: "Distance line (on / off)",
    cats: { rail: "Metro / rail station", uni: "University", school: "School", hosp: "Hospital", bus: "Bus stop", mall: "Mall" }, kinds: kEN,
    lineOpt: "Distance line from the main pin to added places", busy: "Searching OpenStreetMap (Overpass)…", none: "None found within %r.",
    hint: "Pick a type: the nearest places are listed with straight-line distance; click to add as a pin.", err: "Couldn't fetch nearby places. Try again shortly." };
})();

/* ==== cust2: ayrıntılı Özelleştir (js/cust.js + host AE.custRead2/custWrite2), şekil paketi, şablon yazısı "FLUX" ==== */
(function () {
  const I = window.I18N;
  I.tr.tplPh = "FLUX"; I.en.tplPh = "FLUX";
  Object.assign(I.tr.warns, { SH_PACKED: "Şekil tek prekompoz olarak eklendi: ayarlarını Özelleştir'den değiştir", SH_PACK_FAIL: "Şekil prekompoz yapılamadı, katmanlar olarak bırakıldı" });
  Object.assign(I.en.warns, { SH_PACKED: "Shape added as a single precomp: change its settings in Customize", SH_PACK_FAIL: "Couldn't precompose the shape, left as layers" });
  const TIMER = ["dk:sn.sl", "dk:sn", "sa:dk:sn"], TIMER_EN = ["mm:ss.cc", "mm:ss", "hh:mm:ss"];
  I.tr.cu = {
    kind: { text: "Yazı", shape: "Şekil", counter: "Sayaç", other: "FLUX öğesi", "": "Katman" },
    all: "Stil değişikliklerini tüm yazılara uygula", fontSearch: "Font ara…", fontPs: "PostScript adı (ör. Arial-BoldMT)", fontNone: "Eşleşen font yok", fontLoading: "Fontlar okunuyor…",
    fontApi: "Bu After Effects sürümü font listesini vermiyor: PostScript adını yaz.", drag: "Sürükle: değeri değiştir (Shift: 10 kat)", saving: "Uygulanıyor…",
    open: "Göster", hide: "Gizle", none: "—", ju: { l: "Sola", c: "Ortaya", r: "Sağa" },
    warn: { FONT_MISSING: "Bu font After Effects'te bulunamadı (yazı eski fontuyla kaldı)", CAPS_RO: "Bu After Effects sürümünde “Tümü büyük harf” betikle değiştirilemiyor", CUST_FAIL: "Bazı ayarlar uygulanamadı" },
    groups: { counter: "Sayaç ayarları", outer: "Genel", text: "Yazı", cursor: "İmleç", box: "Kutu", main: "Şekil", Kontrol: "Kontrol",
      "Sayı": "Sayı", "Etiket": "Etiket", "Halka": "Halka", "Yıldız": "Yıldız", "Çubuk": "Çubuk", "Süre Çubuğu": "Süre çubuğu", "Süre Metni": "Süre yazısı", "Başlık": "Başlık", "Alt Yazı": "Alt yazı", "Çizgi": "Çizgi" },
    f: { msc: "Ölçek", mrot: "Döndürme", mop: "Opaklık", x: "Metin", font: "Yazı tipi", fs: "Boyut", tr: "Harf aralığı", ld: "Satır aralığı", fc: "Dolgu rengi", sc: "Kontur rengi", sw: "Kontur kalınlığı", ac: "Tümü büyük harf", ju: "Hizalama",
      op: "Opaklık", sp: "Hız", vf: "dolgu rengi", vs: "kontur rengi", vw: "kontur kalınlığı", key: (n) => n + ". durum",
      "g:Ön Ek": "Ön ek", "g:Son Ek": "Son ek", "g:Binlik Ayracı": "Binlik ayracı" },
    e: { "Renk 1": "Ana renk", "Renk 2": "İkinci renk", "Renk 3": "Üçüncü renk", "Kalınlık": "Çizgi kalınlığı", "Başlangıç": "Başlangıç değeri", "Bitiş": "Bitiş değeri", "Süre": "Süre (sn)",
      "Ondalık": "Ondalık basamak", "Yazı Rengi": "Yazı rengi", "Zemin Rengi": "Zemin rengi", "Biçim": "Zaman biçimi", "Hız": "Hız", "Boyut": "Boyut", "Parlaklık": "Parlaklık", "Gölge Rengi": "Gölge rengi",
      "Dolgu Rengi": "Dolgu rengi", "Çizgi Rengi": "Çizgi rengi", "Kutu Rengi": "Kutu rengi", "Çizgi Kalınlığı": "Çizgi kalınlığı", "Köşe Yuvarlaklığı": "Köşe yuvarlaklığı", "Dolgu Opaklığı": "Dolgu opaklığı", "Ölçek": "Ölçek", "Opaklık": "Opaklık", "Çizim": "Çizim" },
    // bağlam: "<tür>:<id>|<parça>|<alan>" -> etiket (null = gizle)
    ctx: {
      "shape:subscribe|main": "Buton", "shape:subscribe|text": "Buton yazısı",
      "shape:subscribe|main|Renk 1": "Buton rengi", "shape:subscribe|main|Renk 3": "Abone olunca buton rengi", "shape:subscribe|main|Renk 2": null, "shape:subscribe|main|Kalınlık": null,
      "text:caption|box|Kutu · Dolgu Rengi": "Kutu rengi", "box|vx": null, "box|bop": "Opaklık", "box|bxp": "Büyüklük", "box|bxr": "Köşe yuvarlaklığı", "shape:subscribe|text|x:1": "Buton yazısı", "shape:subscribe|text|x:2": "Abone olunca yazı", "shape:subscribe|text|fc:1": "Yazı rengi", "shape:subscribe|text|fc:2": "Abone olunca yazı rengi",
      "shape:subscribe|cursor|Renk 2": "İmleç rengi", "shape:subscribe|cursor|Renk 1": "Tıklama dalgası rengi", "shape:subscribe|cursor|Kalınlık": "Dalga kalınlığı",
      "shape:cursor|main": "İmleç", "shape:cursor|main|Renk 2": "İmleç rengi", "shape:cursor|main|Renk 1": "Tıklama dalgası rengi", "shape:cursor|main|Kalınlık": "Dalga kalınlığı",
      "cursor|vs": "İmleç kenar rengi", "cursor|vw": "İmleç kenar kalınlığı",
      "shape:like|main|Renk 1": "Kalp rengi", "shape:like|main|Renk 2": "Işın rengi", "shape:bell|main|Renk 1": "Zil rengi", "shape:check|main|Renk 1": "İşaret rengi",
      "counter:ct_label|counter|Renk 1": "Çizgi rengi", "counter:ct_price|counter|Renk 1": "Başlık rengi", "counter:ct_percent|counter|Renk 1": "Halka rengi", "counter:ct_percent|counter|Zemin Rengi": "Halka zemini",
      "counter:ct_rating|counter|Renk 1": "Yıldız rengi", "counter:ct_timer|counter|Renk 1": "Çubuk rengi", "counter:ct_timer|counter|Zemin Rengi": "Çubuk zemini", "counter:ct_countdown|counter|Renk 1": "Halka rengi (son 3 sn yazı)",
      "counter:ct_countdown|counter|Zemin Rengi": "Halka zemini", "counter:ct_progress|counter|Renk 1": "Çubuk rengi", "counter:ct_progress|counter|Zemin Rengi": "Çubuk zemini",
      "counter:ct_timer|counter|Süre": "Süre (sn, gerçek zaman)", "counter:ct_countdown|counter|Süre": "Süre (sn, gerçek zaman)"
    },
    opts: { "counter:ct_timer|Biçim": TIMER, "counter:ct_countdown|Biçim": ["dk:sn", "sn", "sa:dk:sn"] }
  };
  I.en.cu = {
    kind: { text: "Text", shape: "Shape", counter: "Counter", other: "FLUX item", "": "Layer" },
    all: "Apply style changes to all texts", fontSearch: "Search fonts…", fontPs: "PostScript name (e.g. Arial-BoldMT)", fontNone: "No matching font", fontLoading: "Reading fonts…",
    fontApi: "This After Effects version doesn't list fonts: type the PostScript name.", drag: "Drag to change (Shift: 10×)", saving: "Applying…",
    open: "Show", hide: "Hide", none: "—", ju: { l: "Left", c: "Center", r: "Right" },
    warn: { FONT_MISSING: "Font not found in After Effects (text kept its previous font)", CAPS_RO: "“All caps” can't be changed by script in this After Effects version", CUST_FAIL: "Some settings couldn't be applied" },
    groups: { counter: "Counter settings", outer: "General", text: "Text", cursor: "Cursor", box: "Box", main: "Shape", Kontrol: "Controls",
      "Sayı": "Number", "Etiket": "Label", "Halka": "Ring", "Yıldız": "Star", "Çubuk": "Bar", "Süre Çubuğu": "Progress bar", "Süre Metni": "Time text", "Başlık": "Title", "Alt Yazı": "Subtitle", "Çizgi": "Line" },
    f: { msc: "Scale", mrot: "Rotation", mop: "Opacity", x: "Text", font: "Font", fs: "Size", tr: "Tracking", ld: "Leading", fc: "Fill color", sc: "Stroke color", sw: "Stroke width", ac: "All caps", ju: "Alignment",
      op: "Opacity", sp: "Speed", vf: "fill color", vs: "stroke color", vw: "stroke width", key: (n) => "state " + n,
      "g:Ön Ek": "Prefix", "g:Son Ek": "Suffix", "g:Binlik Ayracı": "Thousands separator" },
    e: { "Renk 1": "Main color", "Renk 2": "Second color", "Renk 3": "Third color", "Kalınlık": "Line width", "Başlangıç": "Start value", "Bitiş": "End value", "Süre": "Duration (s)",
      "Ondalık": "Decimals", "Yazı Rengi": "Text color", "Zemin Rengi": "Track color", "Biçim": "Time format", "Hız": "Speed", "Boyut": "Size", "Parlaklık": "Brightness", "Gölge Rengi": "Shadow color",
      "Dolgu Rengi": "Fill color", "Çizgi Rengi": "Line color", "Kutu Rengi": "Box color", "Çizgi Kalınlığı": "Line width", "Köşe Yuvarlaklığı": "Corner roundness", "Dolgu Opaklığı": "Fill opacity", "Ölçek": "Scale", "Opaklık": "Opacity", "Çizim": "Draw" },
    ctx: {
      "shape:subscribe|main": "Button", "shape:subscribe|text": "Button text",
      "shape:subscribe|main|Renk 1": "Button color", "shape:subscribe|main|Renk 3": "Subscribed button color", "shape:subscribe|main|Renk 2": null, "shape:subscribe|main|Kalınlık": null,
      "text:caption|box|Kutu · Dolgu Rengi": "Box color", "box|vx": null, "box|bop": "Opacity", "box|bxp": "Size", "box|bxr": "Corner roundness", "shape:subscribe|text|x:1": "Button text", "shape:subscribe|text|x:2": "Subscribed text", "shape:subscribe|text|fc:1": "Text color", "shape:subscribe|text|fc:2": "Subscribed text color",
      "shape:subscribe|cursor|Renk 2": "Cursor color", "shape:subscribe|cursor|Renk 1": "Click ripple color", "shape:subscribe|cursor|Kalınlık": "Ripple width",
      "shape:cursor|main": "Cursor", "shape:cursor|main|Renk 2": "Cursor color", "shape:cursor|main|Renk 1": "Click ripple color", "shape:cursor|main|Kalınlık": "Ripple width",
      "cursor|vs": "Cursor outline color", "cursor|vw": "Cursor outline width",
      "shape:like|main|Renk 1": "Heart color", "shape:like|main|Renk 2": "Ray color", "shape:bell|main|Renk 1": "Bell color", "shape:check|main|Renk 1": "Mark color",
      "counter:ct_label|counter|Renk 1": "Line color", "counter:ct_price|counter|Renk 1": "Title color", "counter:ct_percent|counter|Renk 1": "Ring color", "counter:ct_percent|counter|Zemin Rengi": "Ring track",
      "counter:ct_rating|counter|Renk 1": "Star color", "counter:ct_timer|counter|Renk 1": "Bar color", "counter:ct_timer|counter|Zemin Rengi": "Bar track", "counter:ct_countdown|counter|Renk 1": "Ring color (last 3 s text)",
      "counter:ct_countdown|counter|Zemin Rengi": "Ring track", "counter:ct_progress|counter|Renk 1": "Bar color", "counter:ct_progress|counter|Zemin Rengi": "Bar track",
      "counter:ct_timer|counter|Süre": "Duration (s, real time)", "counter:ct_countdown|counter|Süre": "Duration (s, real time)"
    },
    opts: { "counter:ct_timer|Biçim": TIMER_EN, "counter:ct_countdown|Biçim": ["mm:ss", "ss", "hh:mm:ss"] }
  };
})();

/* ==== v5.2 Kaplamalar + Arka planlar (ovl3) ==== */
(function () {
  const I = window.I18N;
  if (!I || !I.tr || !I.en) return;
  const put = (l, k, o) => { I[l][k] = Object.assign(I[l][k] || {}, o); };
  put("tr", "secs", { ov_frame: "Çerçeve ve vinyet" });
  put("en", "secs", { ov_frame: "Frames & vignette" });
  put("tr", "ovItems", { ov_vignette: "Vinyet", ov_letterbox: "Sinema Şeridi", ov_gate: "Film Kapısı", ov_rec: "Vizör REC", ov_motes: "Işık Zerreleri", ov_tint: "Renk Işıması" });
  put("en", "ovItems", { ov_vignette: "Vignette", ov_letterbox: "Cinema Bars", ov_gate: "Film Gate", ov_rec: "Viewfinder REC", ov_motes: "Floating Motes", ov_tint: "Color Glow" });
  put("tr", "ovDesc", {
    ov_vignette: "Kenarları yumuşakça koyulaştırır: miktar, boyut, yumuşaklık, yuvarlaklık ve renk ayarlı",
    ov_letterbox: "Üst / alt sinema bantları içeri kayar (oran 2.39, giriş süresi, isteğe bağlı çıkış)",
    ov_gate: "Yuvarlak köşeli film penceresi, yumuşak kenar, hafif kapı sallanması",
    ov_rec: "Köşe çerçeveleri, yanıp sönen REC, akan zaman kodu, pil ve çekim bilgisi",
    ov_motes: "Işıkta süzülen, yanıp sönen ince toz zerrecikleri",
    ov_tint: "Yavaşça dönen iki renkli yumuşak gradyan ışıma"
  });
  put("en", "ovDesc", {
    ov_vignette: "Softly darkens the edges: amount, size, softness, roundness and color",
    ov_letterbox: "Top / bottom cinema bars slide in (2.39 ratio, intro time, optional outro)",
    ov_gate: "Rounded film gate window with soft edges and subtle gate weave",
    ov_rec: "Corner brackets, blinking REC, running timecode, battery and shot info",
    ov_motes: "Fine dust motes drifting and twinkling in the light",
    ov_tint: "Slowly turning two-color soft gradient glow"
  });
  put("tr", "ovCtl", { "Miktar": "Miktar", "Boyut": "Boyut", "Yumuşaklık": "Yumuşaklık", "Yuvarlaklık": "Yuvarlaklık", "Renk": "Renk", "Oran": "En-boy oranı",
    "Giriş Süresi": "Giriş süresi (sn)", "Çıkış Animasyonu": "Çıkış animasyonu", "Çizgi Opaklığı": "Kenar çizgisi", "Çizgi Rengi": "Kenar çizgisi rengi",
    "Kenar Payı": "Kenar payı (%)", "Köşe Yuvarlaklığı": "Köşe yuvarlaklığı (%)", "Işık Düşüşü": "Işık düşüşü", "Köşe Uzunluğu": "Köşe uzunluğu (%)",
    "Kalınlık": "Çizgi kalınlığı", "Yanıp Sönme": "Yanıp sönme (Hz)", "Çerçeve Rengi": "Çerçeve rengi", "REC Rengi": "REC rengi", "Gren": "Gren" });
  put("en", "ovCtl", { "Miktar": "Amount", "Boyut": "Size", "Yumuşaklık": "Softness", "Yuvarlaklık": "Roundness", "Renk": "Color", "Oran": "Aspect ratio",
    "Giriş Süresi": "Intro time (s)", "Çıkış Animasyonu": "Outro animation", "Çizgi Opaklığı": "Edge line", "Çizgi Rengi": "Edge line color",
    "Kenar Payı": "Margin (%)", "Köşe Yuvarlaklığı": "Corner radius (%)", "Işık Düşüşü": "Light falloff", "Köşe Uzunluğu": "Corner length (%)",
    "Kalınlık": "Line width", "Yanıp Sönme": "Blink (Hz)", "Çerçeve Rengi": "Frame color", "REC Rengi": "REC color", "Gren": "Grain" });
  I.tr.ovFpsHint = "Toz, gren, çizik ve parazitin kaç fps ile titreyeceği. 12 fps eski film hissi verir; 24 daha akıcıdır. Işık kaplamalarında (sızıntı, flare, bokeh, huzme, ışıltı, zerre, renk ışıması) Hız, akış hızıdır (%) ve hareket hep yumuşaktır. Çerçevelerin (vinyet, sinema şeridi, film kapısı, vizör) kendi kontrolleri vardır; karışımları her zaman Normal'dir.";
  I.en.ovFpsHint = "How many fps dust, grain, scratches and static jitter at. 12 fps feels like old film; 24 is smoother. For the light overlays (leak, flare, bokeh, rays, glints, motes, color glow) Speed is the drift speed (%) and motion is always smooth. Frames (vignette, cinema bars, film gate, viewfinder) have their own controls and always use Normal blending.";
})();

// ---- v5.2 fxdiag: Elementler video klip yedeği + Modül tanısı ----
(function () {
  const I = window.I18N; if (!I) return;
  Object.assign(I.tr.warns, { FX_CLIP: "Efekt modülü (fx.jsx) yüklenemediği için öğe şeffaf video klip olarak eklendi — ayrıntı: Ayarlar → Modül tanısı" });
  Object.assign(I.en.warns, { FX_CLIP: "The effects module (fx.jsx) failed to load, so the element was added as a transparent video clip — details: Settings → Module diagnostics" });
})();

/* ==== v5.3 Tipografi setleri (typo) + varsayılan yazı fontu ZT Hakimi ==== */
(function () {
  const I = window.I18N; if (!I || !I.tr || !I.en) return;
  const put = (l, k, o) => { I[l][k] = Object.assign(I[l][k] || {}, o); };
  put("tr", "secs", { typo: "Tipografi setleri" });
  put("en", "secs", { typo: "Typography sets" });
  Object.assign(I.tr.warns, { TY_PACKED: "Tipografi seti tek prekompoz olarak eklendi: her satırın metni, fontu, boyutu ve rengi Özelleştir'de",
    TY_FONT: "ZT Hakimi'nin bu ağırlığı kurulu değil: en yakın kurulu font kullanıldı (Araçlar → Fontlar)", TY_MASK: "Maske eklenemedi", TY_ACC: "Vurgu kelimesi ayarlanamadı" });
  Object.assign(I.en.warns, { TY_PACKED: "Typography set added as a single precomp: each line's text, font, size and color are in Customize",
    TY_FONT: "This ZT Hakimi weight isn't installed: the nearest installed font was used (Tools → Fonts)", TY_MASK: "Couldn't add the mask", TY_ACC: "Couldn't set the accent word" });
  if (I.tr.cu && I.en.cu) {
    Object.assign(I.tr.cu.e, { "Vurgu Rengi": "Vurgu rengi", "Vurgu Kelime": "Vurgulu kelime (sıra, 0 = yok)" });
    Object.assign(I.en.cu.e, { "Vurgu Rengi": "Accent color", "Vurgu Kelime": "Accent word (index, 0 = none)" });
    Object.assign(I.tr.cu.groups, { "Üst Satır": "Üst satır", "Alt Satır": "Alt satır", "Açıklama": "Açıklama", "Birim": "Birim", "Çubuk": "Vurgu çubuğu", "Çizgi Üst": "Üst çizgi", "Çizgi Alt": "Alt çizgi", "Kontrol": "Kontrol" });
    Object.assign(I.en.cu.groups, { "Üst Satır": "Top line", "Alt Satır": "Bottom line", "Açıklama": "Description", "Birim": "Unit", "Çubuk": "Accent bar", "Çizgi Üst": "Top rule", "Çizgi Alt": "Bottom rule", "Kontrol": "Controls" });
  }
  if (I.tr.fonts && I.en.fonts) {
    Object.assign(I.tr.fonts, { roleHead: "Panel başlıkları", roleBody: "Tüm yazılar ve önizlemeler (AE / Premiere)" });
    Object.assign(I.en.fonts, { roleHead: "Panel headings", roleBody: "All texts and previews (AE / Premiere)" });
  }
})();
/* ==== prmgt: Premiere düzenlenebilir şablonları (MOGRT) — js/prmgt.js, jsx/mogrt.jsx, Premiere Özelleştir ==== */
(function () {
  const I = window.I18N; if (!I) return;
  const MISS = "Bu öğenin Premiere şablonu henüz yok: After Effects'te FLUX → Ayarlar → Paketle"; // v5.9 mgtpack2
  const MISS_EN = "This item's Premiere template isn't ready yet: in After Effects open FLUX → Settings → Package";
  Object.assign(I.tr, { prtMgt: "Düzenlenebilir şablon" });
  Object.assign(I.en, { prtMgt: "Editable template" });
  Object.assign(I.tr.errors, {
    MGT_MISSING: MISS, MGT_API: (v) => "Bu After Effects sürümü (" + (v || "?") + ") şablon dışa aktaramıyor: After Effects CC 2018 (15.0) ya da üstü gerekir.",
    MGT_API_PR: "Bu Premiere Pro sürümü betikle şablon ekleyemiyor (sequence.importMGT): Premiere Pro 2019 (13.0) ya da üstü gerekir. Hazır klip modunu kullan.",
    MGT_EXPORT: (d) => "Şablon dışa aktarılamadı" + (d ? ": " + d : "") + ".", MGT_IMPORT: (d) => "Şablon zaman çizelgesine eklenemedi" + (d ? ": " + d : "") + ".",
    MGT_CAT: (d) => "Bu öğe türü için Premiere şablonu üretilemiyor (" + d + ").", MGT_NOAE: "After Effects açık değil: şablonları After Effects'te FLUX → Ayarlar'dan hazırla.", MGT_NOBT: "BridgeTalk kullanılamıyor.",
    PR_ONLY: "Bu işlem yalnızca Premiere Pro'da çalışır.",
    PR_CUST_SEL: "Zaman çizelgesinde bir FLUX şablon klibi (ya da yazı klibi) seç, sonra Yenile'ye bas.",
    PR_CUST_NOMGT: "Seçili klip bir Temel Grafikler şablonu değil. FLUX öğesini “Düzenlenebilir şablon” modunda ekle ya da Premiere yazısını Temel Grafikler panelinden düzenle."
  });
  Object.assign(I.en.errors, {
    MGT_MISSING: MISS_EN, MGT_API: (v) => "This After Effects version (" + (v || "?") + ") can't export templates: After Effects CC 2018 (15.0) or later is required.",
    MGT_API_PR: "This Premiere Pro version can't add templates by script (sequence.importMGT): Premiere Pro 2019 (13.0) or later is required. Use ready clip mode.",
    MGT_EXPORT: (d) => "Couldn't export the template" + (d ? ": " + d : "") + ".", MGT_IMPORT: (d) => "Couldn't add the template to the timeline" + (d ? ": " + d : "") + ".",
    MGT_CAT: (d) => "Premiere templates can't be made for this item type (" + d + ").", MGT_NOAE: "After Effects isn't running: prepare the templates in After Effects via FLUX → Settings.", MGT_NOBT: "BridgeTalk isn't available.",
    PR_ONLY: "This works in Premiere Pro only.",
    PR_CUST_SEL: "Select a FLUX template clip (or a text clip) on the timeline, then press Refresh.",
    PR_CUST_NOMGT: "The selected clip isn't an Essential Graphics template. Add the FLUX item in “Editable template” mode, or edit Premiere text in the Essential Graphics panel."
  });
  Object.assign(I.tr.warns, { MGT_SCALED: "Şablon sekans boyutuna ölçeklendi (Hareket › Ölçek)", MGT_OLDNAMES: "Bu After Effects sürümünde özellik adları değiştirilemedi", PR_OWN_GENERIC: "Bu yazı efektinin Premiere karşılığı yok: genel giriş / çıkış animasyonu uygulandı" });
  Object.assign(I.en.warns, { MGT_SCALED: "Template scaled to the sequence size (Motion › Scale)", MGT_OLDNAMES: "Property names couldn't be set in this After Effects version", PR_OWN_GENERIC: "This text effect has no Premiere version: a generic in / out animation was applied" });
  I.tr.mgt = {
    setL: "Premiere şablonları", go: "Premiere şablonlarını hazırla", all: "Tümünü yeniden üret", stop: "Durdur", size: { h: "Yatay 1920×1080", v: "Dikey 1080×1920" },
    count: (a, n) => a + " / " + n + " şablon hazır", prCount: (n) => n + " düzenlenebilir şablon hazır (After Effects'te üretildi).",
    prNone: "Henüz şablon yok: " + MISS.replace(/^.*: /, "") + ".", noHost: "Şablon modülü (mogrt.jsx) yüklenemedi — Ayarlar → Modül tanısı.",
    prog: (i, n, nm) => i + " / " + n + " · " + nm, done: (ok, bad, stop) => (stop ? "Durduruldu: " : "") + ok + " şablon hazırlandı" + (bad ? ", " + bad + " öğe hata verdi:" : "."),
    allReady: "Tüm şablonlar zaten hazır. Değişiklik yaptıysan “Tümünü yeniden üret”.",
    aeHelp: "Yazı, şekil ve sayaçların her biri Temel Grafikler şablonu (.mogrt) olarak kullanıcı klasörüne yazılır; açık projen değişmez (geçici öğeler silinir). Tek öğe için: karta sağ tıkla.",
    missL: "Şablon yoksa", miss: { clip: "Hazır klibe geç", warn: "Yalnız uyar" },
    prHelp: "Şablonlar After Effects'te üretilir ve Premiere'de After Effects kurulu olmasını gerektirir. Eklenen klibi seçip Özelleştir'den ya da Temel Grafikler panelinden düzenle.",
    missing: MISS, fellBack: "hazır video klip eklendi", asking: (s) => "After Effects'te şablon hazırlanıyor… " + s + " sn",
    badge: "Şablon", badgeT: "Düzenlenebilir Premiere şablonu hazır", one: "Bu öğenin Premiere şablonunu üret", oneBusy: "Premiere şablonu hazırlanıyor…", oneDone: "Premiere şablonu hazırlandı",
    hint: "Düzenlenebilir şablon: öğe oynatma imlecine Temel Grafikler klibi olarak eklenir. Klibi seçip Özelleştir'den (ya da Premiere'in Temel Grafikler panelinden) metni, rengi, boyutu ve değerleri değiştir."
  };
  I.en.mgt = {
    setL: "Premiere templates", go: "Prepare Premiere templates", all: "Rebuild all", stop: "Stop", size: { h: "Landscape 1920×1080", v: "Portrait 1080×1920" },
    count: (a, n) => a + " / " + n + " templates ready", prCount: (n) => n + " editable templates ready (made in After Effects).",
    prNone: "No templates yet: " + MISS_EN.replace(/^.*: /, "") + ".", noHost: "The template module (mogrt.jsx) failed to load — Settings → Module diagnostics.",
    prog: (i, n, nm) => i + " / " + n + " · " + nm, done: (ok, bad, stop) => (stop ? "Stopped: " : "") + ok + " templates prepared" + (bad ? ", " + bad + " items failed:" : "."),
    allReady: "All templates are already prepared. Changed something? Use “Rebuild all”.",
    aeHelp: "Each text, shape and counter is written as an Essential Graphics template (.mogrt) to your user folder; your open project is not changed (temporary items are removed). For a single item: right-click its card.",
    missL: "If missing", miss: { clip: "Use ready clip", warn: "Only warn" },
    prHelp: "Templates are made in After Effects and need After Effects installed for Premiere to use them. Select the added clip and edit it in Customize or the Essential Graphics panel.",
    missing: MISS_EN, fellBack: "a ready video clip was added", asking: (s) => "Preparing the template in After Effects… " + s + " s",
    badge: "Template", badgeT: "Editable Premiere template ready", one: "Make this item's Premiere template", oneBusy: "Preparing the Premiere template…", oneDone: "Premiere template prepared",
    hint: "Editable template: the item is added at the playhead as an Essential Graphics clip. Select it and change text, color, size and values in Customize (or Premiere's Essential Graphics panel)."
  };
  if (I.tr.cu) {
    Object.assign(I.tr.cu.kind, { mgt: "Premiere şablonu", prtext: "Premiere yazısı" }); Object.assign(I.en.cu.kind, { mgt: "Premiere template", prtext: "Premiere text" });
    Object.assign(I.tr.cu.f, { sz: "Ölçek (%)" }); Object.assign(I.en.cu.f, { sz: "Scale (%)" });
    Object.assign(I.tr.cu, { fontPr: "Premiere font listesi vermiyor: PostScript adını yaz (ör. Arial-BoldMT).", prMgt: "Seçili Premiere şablon klibi — değişiklikler klibe hemen uygulanır.", prText: "Premiere'in kendi yazısı: metni betikle değiştirmek desteklenmiyor; Temel Grafikler panelinden düzenle ya da FLUX yazı efekti için “Seçili klibime uygula” modunu kullan." });
    Object.assign(I.en.cu, { fontPr: "Premiere doesn't list fonts: type the PostScript name (e.g. Arial-BoldMT).", prMgt: "Selected Premiere template clip — changes apply to the clip immediately.", prText: "Premiere's own text: changing it by script isn't supported; edit it in the Essential Graphics panel, or use “Apply to my selected clip” for a FLUX text effect." });
  }
})();

/* ==== maps4: Haritalar — süre bilgisi (yürüme / otobüs / tren / metro), ikonlu pinler + renkler, proje logosu, yakınlaşma ölçeği (js/maps-plus.js) ==== */
(function () {
  const I = window.I18N;
  I.tr.maps.px = {
    h: "Pinler ve logo", main: "Logo ana pinde görünür", up: "Proje logosu yükle (PNG)", upH: "Şeffaf PNG · dosya yalnız bu bilgisayarda okunur, hiçbir yere yüklenmez",
    replace: "Logoyu değiştir", rmLogo: "Logoyu kaldır", shape: { round: "Yuvarlak", free: "Serbest" }, bg: { light: "Açık zemin", dark: "Koyu zemin" },
    all: "Tüm pinler", pin: "Pin", icon: "İkon", color: "Renk", kind: "Tür", reset: "Stil rengine dön", edit: "Pin ayarları: tür, renk, süre",
    time: "Süre", timeOpt: "Süreler", min: "dk", manual: "Dakikayı elle yaz (boş: otomatik)",
    modes: { walk: "Yürüme", bus: "Otobüs", train: "İZBAN", metro: "Metro" },
    est: "Yürüme: OpenStreetMap yürüme rotası (OSRM). ≈ işaretliler tahmindir (kuş uçuşu × dolambaç, tipik hız + bekleme). Dakikayı elle düzeltebilirsin.",
    noOsrm: "Rota servisine ulaşılamadı: süreler tahmini (≈ kuş uçuşu × 1,3, yürüme 4,8 km/sa; otobüs 18 km/sa + bekleme; metro / İZBAN 35 km/sa + istasyona yürüme).",
    noLeg: "Süre, Rota'da sıradaki pin için ve Konum Pini'nde mesafe çizgisi açık pinler için (ana pinden) gösterilir.",
    errAny: "Logo okunamadı.", err: { NOTPNG: "Yalnız PNG logo kabul edilir (şeffaf arka plan için).", BADPNG: "PNG dosyası açılamadı.", READ: "Dosya okunamadı." }
  };
  I.en.maps.px = {
    h: "Pins & logo", main: "The logo appears on the main pin", up: "Upload project logo (PNG)", upH: "Transparent PNG · read on this computer only, never uploaded",
    replace: "Replace logo", rmLogo: "Remove logo", shape: { round: "Round", free: "Free form" }, bg: { light: "Light base", dark: "Dark base" },
    all: "All pins", pin: "Pin", icon: "Icon", color: "Color", kind: "Type", reset: "Back to style color", edit: "Pin settings: type, color, travel time",
    time: "Time", timeOpt: "Travel times", min: "min", manual: "Type minutes manually (empty: automatic)",
    modes: { walk: "Walk", bus: "Bus", train: "Train", metro: "Metro" },
    est: "Walking: OpenStreetMap walking route (OSRM). Values marked ≈ are estimates (straight line × detour, typical speed + waiting). You can correct the minutes.",
    noOsrm: "Routing service unreachable: times are estimates (≈ straight line × 1.3, walking 4.8 km/h; bus 18 km/h + wait; metro / rail 35 km/h + walk to station).",
    noLeg: "Times show for the next pin on a Route, and for pins with a distance line (from the main pin) in Location Pin.",
    errAny: "Couldn't read the logo.", err: { NOTPNG: "Only PNG logos are accepted (for a transparent background).", BADPNG: "Couldn't open the PNG file.", READ: "Couldn't read the file." }
  };
  I.tr.maps.scenes.globe = ["Dünya Yakınlaşma", "Küre döner; ülkede, şehirde ya da sokakta biter (girilen yerin türüne göre)"];
  I.en.maps.scenes.globe = ["Globe Zoom", "The globe spins and ends on the country, city or street (by the place's type)"];
})();
/* ==== v5.4 mgt2: şablon tanısı, her boyut, iç içe (Premiere yazısı) yedeği ==== */
(function () {
  const I = window.I18N; if (!I || !I.tr.mgt || !I.en.mgt) return;
  Object.assign(I.tr.errors, {
    MGT_IMPORT: (d) => "Şablon zaman çizelgesine eklenemedi" + (d ? ": " + d : "") + ". Premiere'in şablonu açabilmesi için After Effects kurulu olmalı; şablonu After Effects'te yeniden üret (Ayarlar → Tümünü yeniden üret).",
    MGT_BAD: (d) => "Şablon dosyası geçersizdi ve silindi" + (d ? " (" + d + ")" : "") + ". After Effects'te FLUX → Ayarlar → Premiere şablonlarını hazırla ile yeniden üret.",
    MGT_UNSAVED: (d) => "After Effects şablonu dışa aktarmadı (proje hiç kaydedilmemiş olabilir: AE dışa aktarırken kaydetmeyi sorar). Projeyi bir kez kaydedip yeniden dene." + (d ? " (" + d + ")" : ""),
    MGT_LOCKED: "Tüm video izleri kilitli: bir izin kilidini aç.",
    MGT_NEST_SRC: "İç içe yazı için kaynak yok: zaman çizelgesinde bir Premiere yazı (ya da grafik / logo) klibi seç. Premiere'in yerleşik yazı şablonu (Basic Title) bulunamadı."
  });
  Object.assign(I.en.errors, {
    MGT_IMPORT: (d) => "Couldn't add the template to the timeline" + (d ? ": " + d : "") + ". Premiere needs After Effects installed to open the template; rebuild it in After Effects (Settings → Rebuild all).",
    MGT_BAD: (d) => "The template file was invalid and has been removed" + (d ? " (" + d + ")" : "") + ". Rebuild it in After Effects via FLUX → Settings → Prepare Premiere templates.",
    MGT_UNSAVED: (d) => "After Effects didn't export the template (the project may never have been saved: AE asks to save when exporting). Save the project once and try again." + (d ? " (" + d + ")" : ""),
    MGT_LOCKED: "All video tracks are locked: unlock a track.",
    MGT_NEST_SRC: "No source for the nested text: select a Premiere text (or graphic / logo) clip on the timeline. Premiere's built-in text template (Basic Title) wasn't found."
  });
  Object.assign(I.tr.warns, {
    MGT_SAVED: "After Effects projesi şablon dışa aktarımı için kaydedildi", MGT_NOSAVE: "After Effects projesi kaydedilemedi (AE kaydetmeyi sorabilir)",
    MGT_FONTS: "Bazı fontlar Adobe Fonts'tan değil: Premiere'in çalıştığı bilgisayarda kurulu olmalı", MGT_FIT: "Bu boyutta şablon yok: en yakın oran kadraja sığdırıldı",
    MGT_RETRY: "Şablon ikinci biçimle eklendi", MGT_LATE: "Şablon gecikmeli eklendi",
    MGT_NEST: "İç içe sekans: yazıyı içine girip Premiere'de düzenle; animasyon Premiere anahtar kareleriyle", MGT_NEST_NATIVE: "Premiere'in yerleşik yazı şablonu eklendi: metni Temel Grafikler'de değiştir",
    MGT_NEST_FLAT: "İç içe sekans oluşturulamadı: animasyon klibin kendisine uygulandı", MGT_NEST_PART: "Bazı parçalar canlandırılamadı", MGT_NEST_KEEP: "Özgün klip kaldırılamadı"
  });
  Object.assign(I.en.warns, {
    MGT_SAVED: "The After Effects project was saved for the template export", MGT_NOSAVE: "The After Effects project couldn't be saved (AE may ask to save)",
    MGT_FONTS: "Some fonts aren't from Adobe Fonts: they must be installed where Premiere runs", MGT_FIT: "No template in this size: the closest aspect was fitted to the frame",
    MGT_RETRY: "Template added with the second call form", MGT_LATE: "Template added with a delay",
    MGT_NEST: "Nested sequence: step inside to edit the text in Premiere; animated with Premiere keyframes", MGT_NEST_NATIVE: "Premiere's built-in text template was added: change the text in Essential Graphics",
    MGT_NEST_FLAT: "Couldn't create a nested sequence: the animation was applied to the clip itself", MGT_NEST_PART: "Some parts couldn't be animated", MGT_NEST_KEEP: "The original clip couldn't be removed"
  });
  Object.assign(I.tr.mgt.size, { s: "Kare 1080×1080", p: "Dikey 4:5 1080×1350", k: "4K 3840×2160" });
  Object.assign(I.en.mgt.size, { s: "Square 1080×1080", p: "Portrait 4:5 1080×1350", k: "4K 3840×2160" });
  Object.assign(I.tr.mgt, {
    miss: { nest: "Premiere yazısı (iç içe)", clip: "Hazır klibe geç", warn: "Yalnız uyar" }, nesting: "Premiere yazısıyla iç içe sekans hazırlanıyor…",
    sizeHelp: "Birden çok boyut seçebilirsin. Premiere'de sekans boyutunda şablon yoksa: After Effects açıksa o boyutta üretilir, değilse en yakın oran kadraja sığdırılır.",
    prHelp: "Şablonlar After Effects'te üretilir ve Premiere'de After Effects kurulu olmasını gerektirir. Şablon yoksa yazılar Premiere'in kendi yazısıyla iç içe sekans olarak gelir (AE gerekmez, her boyutta çalışır). Eklenen klibi seçip Özelleştir'den ya da Temel Grafikler panelinden düzenle."
  });
  Object.assign(I.en.mgt, {
    miss: { nest: "Premiere text (nested)", clip: "Use ready clip", warn: "Only warn" }, nesting: "Preparing a nested sequence with Premiere text…",
    sizeHelp: "You can pick several sizes. In Premiere, if there's no template in the sequence size: with After Effects running it's made in that size, otherwise the closest aspect is fitted to the frame.",
    prHelp: "Templates are made in After Effects and need After Effects installed for Premiere to use them. Without a template, texts come as a nested sequence with Premiere's own text (no AE needed, works in every size). Select the added clip and edit it in Customize or the Essential Graphics panel."
  });
  if (I.tr.cu && I.tr.cu.kind) { I.tr.cu.kind.nest = "FLUX iç içe sekans"; I.en.cu.kind.nest = "FLUX nested sequence"; }
})();
/* ==== v5.5 prcust: Premiere Özelleştir çekmecesi (js/prcust.js) — varsayılan çıktı Hazır klip ==== */
(function () {
  const I = window.I18N;
  I.tr.pcx = {
    eye: "Özelleştir · Premiere", close: "Kapat", reset: "Varsayılana dön", add: "Sekansa ekle", upd: "Seçili klibi güncelle",
    addT: "Bu ayarlarla şeffaf MOV klip üretip oynatma imlecine ekler", updT: "Seçili FLUX klibini bu ayarlarla yeniden üretip yerine koyar",
    bg: "Önizleme zemini", scrub: "Zaman", play: "Oynat", pause: "Duraklat", changed: "değişti",
    fieldReset: "Bu alanı varsayılana döndür", fromClip: "Ayarlar seçili klipten okundu.", resetDone: "Varsayılan ayarlara dönüldü.",
    selSame: "Seçili klip bu öğe", selOther: "Seçili klip başka bir öğe", selLoad: "Klibin ayarlarını yükle", selOpen: "Onu aç",
    loaded: "Klibin ayarları yüklendi.", added: "Klip sekansa eklendi.", updated: "Seçili klip güncellendi.",
    fontSearch: "Yazı tipi ara…", fontFlux: "FLUX · Hakimi", fontSys: "Sistem yazı tipleri", fontNoSys: "Sistem yazı tipleri okunamadı: adını yazıp kullanabilirsin.",
    adj: "Seçili ayar katmanına uygula", adjT: "Seçili ayar katmanına (yoksa seçili klibe) uygular", applied: "Seçime uygulandı.",
    fontLoading: "Yazı tipleri taranıyor…", fontNone: "Eşleşen yazı tipi yok.", fontUse: (n) => `“${n}” kullan`, fontFree: "Yüklü bir yazı tipinin adı"
  };
  I.en.pcx = {
    eye: "Customize · Premiere", close: "Close", reset: "Reset to default", add: "Add to sequence", upd: "Update selected clip",
    addT: "Renders a transparent MOV clip with these settings and adds it at the playhead", updT: "Re-renders the selected FLUX clip with these settings and replaces it",
    bg: "Preview background", scrub: "Time", play: "Play", pause: "Pause", changed: "changed",
    fieldReset: "Reset this field", fromClip: "Settings were read from the selected clip.", resetDone: "Back to default settings.",
    selSame: "Selected clip is this item", selOther: "Selected clip is another item", selLoad: "Load the clip's settings", selOpen: "Open it",
    loaded: "Clip settings loaded.", added: "Clip added to the sequence.", updated: "Selected clip updated.",
    fontSearch: "Search fonts…", fontFlux: "FLUX · Hakimi", fontSys: "System fonts", fontNoSys: "System fonts couldn't be read: type a font name to use it.",
    adj: "Apply to selected adjustment layer", adjT: "Applies to the selected adjustment layer (or the selected clip)", applied: "Applied to the selection.",
    fontLoading: "Scanning fonts…", fontNone: "No matching font.", fontUse: (n) => `Use “${n}”`, fontFree: "Name of an installed font"
  };
  Object.assign(I.tr, {
    prtMgt: "Düzenlenebilir şablon (gelişmiş)",
    pcNote: "Karta tıklayınca Özelleştir çekmecesi açılır: yazıyı, renkleri, yazı tipini ve hızı canlı önizlemede ayarla, sonra Sekansa ekle. Öğe şeffaf MOV olarak oynatma imlecine eklenir. Kartı sürüklersen son ayarlarınla eklenir.",
    pcHintText: "Karta <b>tıkla</b>: Özelleştir çekmecesinde metni, yazı tipini, renkleri ve hızı ayarla, <b>Sekansa ekle</b> ile şeffaf klip olarak oynatma imlecine ekle. Klibi seçip çekmeceyi açarsan <b>Seçili klibi güncelle</b> çıkar.",
    pcDrag: "Tıkla: özelleştir · Çift tıkla ya da sürükle: son ayarlarla ekle"
  });
  Object.assign(I.en, {
    prtMgt: "Editable template (advanced)",
    pcNote: "Clicking a card opens the Customize drawer: set the text, colours, font and speed with a live preview, then Add to sequence. The item is added at the playhead as a transparent MOV. Dragging a card adds it with your last settings.",
    pcHintText: "<b>Click</b> a card: set the text, font, colours and speed in the Customize drawer, then <b>Add to sequence</b> to place it at the playhead as a transparent clip. Select the clip and open the drawer to get <b>Update selected clip</b>.",
    pcDrag: "Click: customize · Double-click or drag: add with your last settings"
  });
  ["shape", "counter", "loc"].forEach((k) => {
    const tr = { shape: "Karta <b>tıkla</b>: Özelleştir çekmecesinde parça renklerini, çizgi kalınlığını, buton yazılarını ve hızı ayarla, <b>Sekansa ekle</b>. Yerini ve boyunu <b>Effect Controls › Motion</b> ile ayarla.",
      counter: "Karta <b>tıkla</b>: başlangıç, bitiş, süre, ondalık, ön/son ek, ayraç, biçim ve renkleri çekmecede ayarla, <b>Sekansa ekle</b>. Yerini ve boyunu <b>Effect Controls › Motion</b> ile ayarla.",
      loc: "Karta <b>tıkla</b>: metinleri, renkleri, boyu ve çizgi kalınlığını çekmecede ayarla, <b>Sekansa ekle</b>. İşaret ettiği nokta karenin ortasındadır: <b>Effect Controls › Motion › Konum</b> ile hedefe taşı. Kamera takibi, alan ve yol çizgileri yalnızca After Effects'te." };
    const en = { shape: "<b>Click</b> a card: set part colours, stroke width, button texts and speed in the Customize drawer, then <b>Add to sequence</b>. Position and size it with <b>Effect Controls › Motion</b>.",
      counter: "<b>Click</b> a card: set start, end, duration, decimals, prefix/suffix, separator, format and colours in the drawer, then <b>Add to sequence</b>. Position and size it with <b>Effect Controls › Motion</b>.",
      loc: "<b>Click</b> a card: set texts, colours, size and line width in the drawer, then <b>Add to sequence</b>. The marked point sits at the frame centre: move it with <b>Effect Controls › Motion › Position</b>. Camera tracking, areas and road lines stay in After Effects." };
    if (I.tr.pcHint) I.tr.pcHint[k] = tr[k];
    if (I.en.pcHint) I.en.pcHint[k] = en[k];
  });
  if (I.tr.mgt && I.tr.mgt.miss) { I.tr.mgt.miss.nest = "Premiere yazısı (iç içe, gelişmiş)"; I.en.mgt.miss.nest = "Premiere text (nested, advanced)"; }
})();
/* ==== v5.5 prfx3: Premiere arka plan / kaplama / stil (Premiere efektleri, ayar katmanına hizalı klip) ==== */
(function () {
  const I = window.I18N; if (!I || !I.tr.errors || !I.en.errors) return;
  Object.assign(I.tr.errors, {
    PR_NA: "Bu öğenin Premiere'de karşılığı yok: After Effects'te kullan.",
    PR_FXONLY: "Stiller Premiere'de klip üretmez: seçili ayar katmanına / klibe Premiere efektleriyle uygulanır.",
    FX3_NOTRACK: "Ayar katmanının üstünde boş video izi yok ve yeni iz eklenemedi: üstte bir iz aç.",
    FX3_QE: "Premiere efektleri eklenemedi (QE kapalı ya da efekt adı bulunamadı). Kaplama klibi seçeneğini dene."
  });
  Object.assign(I.en.errors, {
    PR_NA: "This item has no Premiere equivalent: use it in After Effects.",
    PR_FXONLY: "Looks don't render a clip in Premiere: they're applied to the selected adjustment layer / clip with Premiere effects.",
    FX3_NOTRACK: "No free video track above the adjustment layer and a new one couldn't be added: add a track above it.",
    FX3_QE: "Couldn't add the Premiere effects (QE unavailable or effect name not found). Try the overlay clip option."
  });
  Object.assign(I.tr.warns, {
    FX3_LOOPED: "Klip döngülü olarak arka arkaya yerleştirildi", FX3_NOFX: "Bazı Premiere efektleri eklenemedi", FX3_PARAM: "Bazı efekt ayarları yazılamadı",
    FX3_NOTADJ: "Seçimde ayar katmanı yok: seçili klibe uygulandı", FX3_BLEND: "Karışım modu ayarlanamadı (Efekt Denetimleri > Opaklık'tan seç)",
    FX3_SPEED: "Hız ayarlanamadı (Klip > Hız/Süre'den değiştir)", FX3_SHORT: "Kaplama klibi ayar katmanından kısa", FX3_VIGCOL: "Lumetri vinyeti yalnız siyah: renkli vinyet için kaplama klibini seç"
  });
  Object.assign(I.en.warns, {
    FX3_LOOPED: "The clip was laid back to back as a loop", FX3_NOFX: "Some Premiere effects couldn't be added", FX3_PARAM: "Some effect settings couldn't be written",
    FX3_NOTADJ: "No adjustment layer in the selection: applied to the selected clip", FX3_BLEND: "Couldn't set the blend mode (pick it in Effect Controls > Opacity)",
    FX3_SPEED: "Couldn't set the speed (use Clip > Speed/Duration)", FX3_SHORT: "The overlay clip is shorter than the adjustment layer", FX3_VIGCOL: "The Lumetri vignette is black only: pick the overlay clip for a colored vignette"
  });
})();

/* ==== v5.5 Reklam bandı (band): videonun en altında kayan dümdüz bant + yazı (js/prv-band.js, jsx/band.jsx) ==== */
(function () {
  const I = window.I18N; if (!I || !I.tr || !I.en) return;
  const put = (l, k, o) => { I[l][k] = Object.assign(I[l][k] || {}, o); };
  put("tr", "tabs", { band: "Reklam bandı" }); put("en", "tabs", { band: "Disclaimer band" });
  put("tr", "tabSub", { band: "Videonun en altında kayan dümdüz bant ve yazı: yapay zeka, kampanya ve görsel uyarıları. Her boyutta (dikey, kare, 4:5, yatay, 4K) dikişsiz döngü" });
  put("en", "tabSub", { band: "A plain band with scrolling text at the very bottom: AI, campaign and imagery disclaimers. Seamless loop in every size (vertical, square, 4:5, landscape, 4K)" });
  put("tr", "secs", { band: "Hazır metinler" }); put("en", "secs", { band: "Ready texts" });
  put("tr", "tileSub", { band: "bant" }); put("en", "tileSub", { band: "bands" });
  put("tr", "hint", { band: "Karta tıkla: bant <b>kompozisyonun tamamı</b> boyunca en alta gelir (Prekompoz “FLUX Bant · …”). Metin, hız, bant yüksekliği, yazı boyutu, renkler, opaklık ve alttan boşluk sonradan <b>Özelleştir</b>'de. “Video klip” şeffaf .mov üretir ve komp süresince döngüye alır." });
  put("en", "hint", { band: "Click a card: the band lands at the bottom for the <b>whole composition</b> (precomp “FLUX Bant · …”). Change text, speed, band height, text size, colors, opacity and bottom margin later in <b>Customize</b>. “Video clip” renders a transparent .mov and loops it for the comp duration." });
  put("tr", "pcHint", { band: "Karta tıkla: bant sekans boyutunda <b>şeffaf .mov</b> olarak oynatma imlecine gelir. Süre metnin tam turlarına yuvarlanır: klibi uç uca ekleyince de dikişsiz akar." });
  put("en", "pcHint", { band: "Click a card: the band arrives at the playhead as a <b>transparent .mov</b> in the sequence size. The duration rounds to full text passes, so clips placed end to end flow seamlessly." });
  I.tr.band = { spd: "Hız", spdO: { slow: "Yavaş", mid: "Orta", fast: "Hızlı" }, out: "Çıktı", outO: { pre: "Prekompoz", layer: "Katman", clip: "Video klip (.mov)" },
    dur: "Süre", durO: { "10": "10 sn", "30": "30 sn", "60": "60 sn" }, custom: "Özel metin", customNote: "“Özel metin” kartı bu yazıyı kullanır. Çift boşluklar ve satır sonları tek boşluğa iner.",
    perFmt: "{s} sn / tur", perTip: "Metnin bir kez geçme süresi (seçili hızla)" };
  I.en.band = { spd: "Speed", spdO: { slow: "Slow", mid: "Medium", fast: "Fast" }, out: "Output", outO: { pre: "Precomp", layer: "Layers", clip: "Video clip (.mov)" },
    dur: "Duration", durO: { "10": "10 s", "30": "30 s", "60": "60 s" }, custom: "Custom text", customNote: "The “Custom text” card uses this text. Double spaces and line breaks become single spaces.",
    perFmt: "{s} s / pass", perTip: "Time for the text to pass once (at the selected speed)" };
  Object.assign(I.tr.warns, { BD_PACKED: "Reklam bandı tek prekompoz olarak eklendi: metin, hız ve renkler Özelleştir'de", BD_FONT: "ZT Hakimi Medium kurulu değil: en yakın kurulu font kullanıldı (Araçlar → Fontlar)" });
  Object.assign(I.en.warns, { BD_PACKED: "Disclaimer band added as a single precomp: text, speed and colors are in Customize", BD_FONT: "ZT Hakimi Medium isn't installed: the nearest installed font was used (Tools → Fonts)" });
  if (I.tr.cu && I.en.cu) {
    I.tr.cu.kind.band = "Reklam bandı"; I.en.cu.kind.band = "Disclaimer band";
    Object.assign(I.tr.cu.groups, { "Metin": "Bant metni", "Bant": "Bant" }); Object.assign(I.en.cu.groups, { "Metin": "Band text", "Bant": "Band" });
    const E = {
      tr: { "Tur Süresi": "Metin N saniyede bir geçsin (0 = hız)", "Bant Yüksekliği": "Bant yüksekliği (px)", "Alt Boşluk": "Alttan boşluk (px)", "Bant Rengi": "Bant rengi",
        "Bant Opaklığı": "Bant opaklığı (%)", "Boşluk": "Tekrar arası boşluk (karakter)", "Soldan Sağa": "Soldan sağa kay", "Giriş Animasyonu": "Yumuşak giriş (bant aşağıdan)" },
      en: { "Tur Süresi": "Text passes every N s (0 = speed)", "Bant Yüksekliği": "Band height (px)", "Alt Boşluk": "Bottom margin (px)", "Bant Rengi": "Band color",
        "Bant Opaklığı": "Band opacity (%)", "Boşluk": "Gap between repeats (characters)", "Soldan Sağa": "Scroll left to right", "Giriş Animasyonu": "Soft intro (band slides up)" }
    };
    Object.assign(I.tr.cu.e, E.tr); Object.assign(I.en.cu.e, E.en);
    // Bağlam: Kontrol'deki "Hız" px/sn; Metin grubunda gereksiz alanlar gizli (satır aralığı, kontur, hizalama — kayma soldan ölçülür)
    ["", "band_estate", "band_ecom", "band_custom"].forEach((id) => {
      const k = "band:" + id + "|";
      Object.assign(I.tr.cu.ctx, { [k + "Kontrol|Hız"]: "Kayma hızı (px/sn)", [k + "Metin|x"]: "Metin", [k + "Metin|fs"]: "Yazı boyutu", [k + "Metin|fc"]: "Yazı rengi", [k + "Metin|ld"]: null, [k + "Metin|sc"]: null, [k + "Metin|sw"]: null, [k + "Metin|ju"]: null });
      Object.assign(I.en.cu.ctx, { [k + "Kontrol|Hız"]: "Scroll speed (px/s)", [k + "Metin|x"]: "Text", [k + "Metin|fs"]: "Text size", [k + "Metin|fc"]: "Text color", [k + "Metin|ld"]: null, [k + "Metin|sc"]: null, [k + "Metin|sw"]: null, [k + "Metin|ju"]: null });
    });
  }
})();
/* ==== v5.6 mgtlib: hazır Premiere şablon kütüphanesi (paketli mgtlib/, .zip paketle / yükle, "Şablon varsa şablon") ==== */
(function () {
  const I = window.I18N; if (!I || !I.tr.mgt || !I.en.mgt) return;
  Object.assign(I.tr.mgt, {
    placing: "Şablon ekleniyor…", skipped: (n) => n + " şablon zaten vardı, atlandı.",
    repHead: "FLUX — Premiere şablonları üretim raporu", repSum: (a, s, b) => "Üretilen: " + a + " · Atlanan: " + s + " · Hatalı: " + b, repBad: "Hatalı öğeler:",
    copyRep: "Raporu kopyala", copied: "Rapor kopyalandı",
    pack: "Kütüphaneyi paketle (.zip)", unpack: "Kütüphane paketini yükle (.zip)", packT: "Şablon kütüphanesini kaydet", unpackT: "Şablon kütüphanesi paketi seç",
    openDir: "Klasörü aç", noNode: "Bu panelde dosya erişimi (Node.js) kapalı: paketleme / yükleme yapılamıyor.",
    packNone: "Paketlenecek şablon yok: önce “Premiere şablonlarını hazırla”.", packErr: "Paket yazılamadı:",
    packed: (n, p) => n + " şablon paketlendi: " + p, packSkip: (n) => "(" + n + " geçersiz dosya atlandı)",
    unpackBad: "Paket açılamadı: geçerli bir .zip değil.", unpacked: (n, nm) => n + " şablon yüklendi" + (nm ? " (" + nm + ")" : "") + ".",
    unpackRej: (n, l) => n + " dosya reddedildi (yalnız düz .mogrt / .json adları kabul edilir): " + l,
    libCount: (n) => "(" + n + " tanesi eklentiyle gelen hazır kütüphaneden)",
    libHelpAE: "Ürettiğin şablonları tek .zip'e paketleyip paylaşabilirsin; başka bir bilgisayarda (Premiere ya da After Effects) “Kütüphane paketini yükle” ile açılır. Yalnız düz .mogrt / .json dosyaları alınır.",
    libHelpPR: "After Effects'te üretilmiş bir FLUX şablon paketini (.zip) yükle: şablonlar bu bilgisayarın kullanıcı klasörüne açılır. Eklentiyle gelen hazır kütüphane varsa ayrıca yüklemen gerekmez.",
    useL: "Ekleme", use: { tpl: "Şablon varsa şablon (önerilen)", clip: "Her zaman hazır klip" },
    prHelp: "Hazır şablonlar (.mogrt) bir kez After Effects'te Temel Grafikler ile üretilir; Premiere'de After Effects'in açık olması gerekmez. Öğenin şablonu varsa (sekans boyutunda ya da en yakın oranda) şablon eklenir ve Özelleştir'deki değerler klibe yazılır; yoksa hazır video klip eklenir. Eklenen klibi seçip Özelleştir'den ya da Temel Grafikler panelinden düzenle."
  });
  Object.assign(I.en.mgt, {
    placing: "Adding the template…", skipped: (n) => n + " templates already existed and were skipped.",
    repHead: "FLUX — Premiere templates build report", repSum: (a, s, b) => "Built: " + a + " · Skipped: " + s + " · Failed: " + b, repBad: "Failed items:",
    copyRep: "Copy report", copied: "Report copied",
    pack: "Pack library (.zip)", unpack: "Load library pack (.zip)", packT: "Save the template library", unpackT: "Choose a template library pack",
    openDir: "Open folder", noNode: "File access (Node.js) is off in this panel: packing / loading isn't available.",
    packNone: "No templates to pack: run “Prepare Premiere templates” first.", packErr: "Couldn't write the pack:",
    packed: (n, p) => n + " templates packed: " + p, packSkip: (n) => "(" + n + " invalid files skipped)",
    unpackBad: "Couldn't open the pack: not a valid .zip.", unpacked: (n, nm) => n + " templates loaded" + (nm ? " (" + nm + ")" : "") + ".",
    unpackRej: (n, l) => n + " files rejected (only plain .mogrt / .json names are accepted): " + l,
    libCount: (n) => "(" + n + " from the library bundled with the extension)",
    libHelpAE: "Pack the templates you built into one .zip to share them; on another computer (Premiere or After Effects) open it with “Load library pack”. Only plain .mogrt / .json files are taken.",
    libHelpPR: "Load a FLUX template pack (.zip) made in After Effects: the templates are unpacked into this computer's user folder. If the extension came with a bundled library you don't need to load it.",
    useL: "Adding", use: { tpl: "Template if available (recommended)", clip: "Always ready clip" },
    prHelp: "Ready templates (.mogrt) are built once in After Effects with Essential Graphics; After Effects doesn't need to be open in Premiere. If an item has a template (in the sequence size or the closest aspect) the template is added and your Customize values are written to the clip; otherwise a ready video clip is added. Select the added clip and edit it in Customize or the Essential Graphics panel."
  });
  Object.assign(I.tr.warns, { MGT_CX_PART: (n) => (n || "Bazı") + " özelleştirme şablona uygulanamadı (şablonda karşılığı yok): klibi Temel Grafikler'den düzenle ya da “Her zaman hazır klip” seç" });
  Object.assign(I.en.warns, { MGT_CX_PART: (n) => (n || "Some") + " customizations couldn't be applied to the template (no matching property): edit the clip in Essential Graphics or choose “Always ready clip”" });
  if (I.tr.pcx && I.en.pcx) {
    I.tr.pcx.addedTpl = "Düzenlenebilir şablon (.mogrt) sekansa eklendi, ayarlar Temel Grafikler'e yazıldı.";
    I.en.pcx.addedTpl = "Editable template (.mogrt) added to the sequence; settings were written to Essential Graphics.";
  }
})();
/* ==== v5.7 mgtbatch: "Tüm kütüphaneyi üret" — gözetimsiz toplu üretim, kapsam raporu, otomatik .zip (js/prmgt.js buildLib) ==== */
(function () {
  const I = window.I18N; if (!I || !I.tr.mgt || !I.en.mgt) return;
  Object.assign(I.tr.mgt, {
    go: "Tüm kütüphaneyi üret", all: "Hepsini yeniden üret",
    aeHelp: "Yazı (tipografi setleri ve kutulu yazılar dahil), şekil, sayaç, 3D konum ve Elementler öğelerinin her biri Temel Grafikler şablonu (.mogrt) olarak üretilir. Üretim AYRI bir yapım projesinde yapılır: açık projene dokunulmaz, bitince yeniden açılır. Var olan şablonlar atlanır; yarıda kalırsa (durdurma ya da çökme) yeniden bas, kaldığı yerden devam eder. Bitince tüm kütüphane Masaüstüne .zip olarak paketlenir. Tek öğe için: karta sağ tıkla.",
    eta: (s) => "kalan ~" + (s >= 90 ? Math.round(s / 60) + " dk" : Math.max(1, Math.round(s)) + " sn"),
    askT: "Açık projende kaydedilmemiş değişiklikler var.",
    askD: "Üretim ayrı bir yapım projesinde yapılır; projen kapatılıp bitince yeniden açılır. Önce kaydedilsin mi?",
    askNew: "Projen hiç kaydedilmemiş. Devam etmek için bir kez kaydet (Farklı kaydet penceresi açılır).",
    askSave: "Kaydet ve başla", askCancel: "Vazgeç", cancelled: "Vazgeçildi: hiçbir şey üretilmedi, projen olduğu gibi.",
    begin: "Yapım projesi hazırlanıyor…", ending: "Projen yeniden açılıyor…",
    resumed: (k) => "Önceki üretim yarıda kalmıştı (After Effects kapanmış olabilir): " + k + " bir kez daha denenecek; yine çökerse atlanır.",
    reopened: (p) => "Projen yeniden açıldı: " + p,
    zipped: (n, p) => n + " şablon paketlendi: " + p, zipNone: "Paketlenecek şablon yok.",
    covT: "Kapsam raporu", covCat: "Kategori", covItem: "Öğe", covSt: "Durum",
    covSum: (b, h, o, e) => b + " üretildi · " + h + " vardı · " + o + " dışarıda · " + e + " hata",
    st: { built: "üretildi", had: "atlandı — vardı", out: "dışarıda", err: "hata", crash: "atlandı — After Effects iki kez çöktü", wait: "yapılmadı (durduruldu)" },
    why: { lic: "lisanslı video klip (Premiere'de hazır klip olarak kalır)", clip: "video klip öğesi (hazır klip)", bandPR: "Premiere'de kendi bant aracı var (özel metin, süreye göre dikişsiz döngü)",
      prOnly: "yalnız Premiere'e özel öğe", rig: "kendi noktalarıyla kurulur: yalnız “Tüm kütüphaneyi üret” (yapım projesi) ile", host: "bu After Effects sürümünde / modülde kurulamıyor", noMgt: "şablon dışı tutuldu", nomod: "modül yüklenemedi" },
    boxed: "Kutulu",
    errs: { MGT_BPROJ: "Yapım projesi etkin değil (başka bir proje açılmış olabilir): üretim durduruldu.", MGT_BCANCEL: "Kaydetme iptal edildi: üretim başlamadı." }
  });
  Object.assign(I.en.mgt, {
    go: "Build the whole library", all: "Rebuild everything",
    aeHelp: "Every text (incl. typography sets and boxed texts), shape, counter, 3D location and Elements item is built as an Essential Graphics template (.mogrt). Building happens in a SEPARATE build project: your open project isn't touched and is reopened at the end. Existing templates are skipped; if it stops halfway (stop or crash) press again and it continues where it left off. At the end the whole library is packed as a .zip on your Desktop. For a single item: right-click its card.",
    eta: (s) => "~" + (s >= 90 ? Math.round(s / 60) + " min" : Math.max(1, Math.round(s)) + " s") + " left",
    askT: "Your open project has unsaved changes.",
    askD: "Building runs in a separate build project; your project is closed and reopened at the end. Save it first?",
    askNew: "Your project has never been saved. Save it once to continue (a Save As dialog opens).",
    askSave: "Save and start", askCancel: "Cancel", cancelled: "Cancelled: nothing was built, your project is unchanged.",
    begin: "Preparing the build project…", ending: "Reopening your project…",
    resumed: (k) => "The previous build stopped halfway (After Effects may have closed): " + k + " will be tried once more; if it crashes again it's skipped.",
    reopened: (p) => "Your project was reopened: " + p,
    zipped: (n, p) => n + " templates packed: " + p, zipNone: "No templates to pack.",
    covT: "Coverage report", covCat: "Category", covItem: "Item", covSt: "Status",
    covSum: (b, h, o, e) => b + " built · " + h + " existed · " + o + " excluded · " + e + " failed",
    st: { built: "built", had: "skipped — existed", out: "excluded", err: "error", crash: "skipped — After Effects crashed twice", wait: "not done (stopped)" },
    why: { lic: "licensed video clip (stays a ready clip in Premiere)", clip: "video clip item (ready clip)", bandPR: "Premiere has its own band tool (custom text, seamless loop to the clip length)",
      prOnly: "Premiere-only item", rig: "built with its own points: only via “Build the whole library” (build project)", host: "can't be built in this After Effects version / module", noMgt: "kept out of templates", nomod: "module failed to load" },
    boxed: "Boxed",
    errs: { MGT_BPROJ: "The build project isn't active (another project may have been opened): building stopped.", MGT_BCANCEL: "Saving was cancelled: building didn't start." }
  });
  Object.assign(I.tr.warns, { MGT_RIG: "Şablonda kendi noktalarıyla kuruldu (Premiere'de Noktalar ile taşınır)", MGT_RECYCLED: "Yapım projesi yenilendi", MGT_NOCAM: "Kamera eklenemedi" });
  Object.assign(I.en.warns, { MGT_RIG: "Built with its own points in the template (move them via Points in Premiere)", MGT_RECYCLED: "Build project renewed", MGT_NOCAM: "Couldn't add a camera" });
  if (I.tr.errors && I.en.errors) {
    Object.assign(I.tr.errors, { MGT_BPROJ: I.tr.mgt.errs.MGT_BPROJ, MGT_BCANCEL: I.tr.mgt.errs.MGT_BCANCEL });
    Object.assign(I.en.errors, { MGT_BPROJ: I.en.mgt.errs.MGT_BPROJ, MGT_BCANCEL: I.en.mgt.errs.MGT_BCANCEL });
  }
})();

/* ==== v5.8 mgtpack: "Collect Files" mantığıyla Premiere şablon paketi (doğrulama, yeniden deneme, kategori klasörleri) ==== */
(function () {
  const I = window.I18N; if (!I || !I.tr.mgt || !I.en.mgt) return;
  Object.assign(I.tr.mgt, {
    aeHelp: "Premiere'de düzenlenebilir öğeler tek tıkla .mogrt olur ve doğrulanır: tüm yazılar (kutulu / kutusuz, tipografi setleri), reklam bandı (Gayrimenkul, E-ticaret, Özel metin), konum pinleri / bayrak / bilgi etiketi, şekiller ve sayaçlar. Her şablonda yazı, font, boyut, renk, konum ve bağlantı noktası Premiere'den değişir. Üretim AYRI bir yapım projesinde yapılır; eksik ya da kısmi çıkanlar bir kez daha üretilir. Sonunda kategori klasörlü paket (manifest + rapor) Masaüstüne .zip olarak yazılır.",
    verifying: "Şablonlar doğrulanıyor…",
    vst: { ok: "tam", partial: "eksik / kısmi", missing: "yok / bozuk", unverified: "doğrulanamadı (Node yok)" },
    vSum: (o, p) => o + " tam" + (p ? " · " + p + " eksik" : ""),
    vDone: (o, n, r) => "Doğrulama: " + o + "/" + n + " şablon tam" + (r ? " (" + r + " yeniden denendi)" : "") + ".",
    pzipped: (n, p) => n + " şablon kategori klasörlü pakete kondu: " + p
  });
  Object.assign(I.tr.mgt.why, { packEl: "Elementler: Premiere'de video (mov) olarak kalır", packMov: "Premiere'de video (mov) olarak kalır", packDev: "Cihazlar: kaldırıldı",
    packLook: "Stiller: Premiere'de ayar katmanına uygulanır", packAE: "Premiere'de kendi aracı var", packLoc: "3D konum: yalnız pin / bayrak / bilgi etiketi pakette (diğerleri After Effects'te)", textOnly: "kutulu türevi yok" });
  Object.assign(I.en.mgt, {
    aeHelp: "Everything editable in Premiere becomes a verified .mogrt in one click: all texts (boxed / unboxed, typography sets), the ad band (Real estate, E-commerce, Custom text), location pins / flag / callout, shapes and counters. Text, font, size, colour, position and anchor of every text can be changed in Premiere. Building runs in a SEPARATE build project; anything missing or partial is built once more. At the end a package with category folders (manifest + report) is written to the Desktop as .zip.",
    verifying: "Verifying templates…",
    vst: { ok: "complete", partial: "missing / partial", missing: "missing / broken", unverified: "not verified (no Node)" },
    vSum: (o, p) => o + " complete" + (p ? " · " + p + " incomplete" : ""),
    vDone: (o, n, r) => "Verification: " + o + "/" + n + " templates complete" + (r ? " (" + r + " retried)" : "") + ".",
    pzipped: (n, p) => n + " templates packed in category folders: " + p
  });
  Object.assign(I.en.mgt.why, { packEl: "Elements: stay video (mov) in Premiere", packMov: "stays video (mov) in Premiere", packDev: "Devices: removed",
    packLook: "Styles: applied to an adjustment layer in Premiere", packAE: "Premiere has its own tool", packLoc: "3D location: only pins / flag / callout are packed (others in After Effects)", textOnly: "no boxed variant" });
  Object.assign(I.tr.warns, { MGT_PARTIAL: "Şablonda eksik efekt / ifade hatası olabilir (raporda)" });
  Object.assign(I.en.warns, { MGT_PARTIAL: "The template may miss an effect / have an expression error (see report)" });
})();

/* ==== v5.9 mgtpack2: tek buton "Paketle" (Collect Files), boyuttan bağımsız şablonlar, bant MOV / MOGRT ==== */
(function () {
  const I = window.I18N; if (!I || !I.tr.mgt || !I.en.mgt) return;
  Object.assign(I.tr.mgt, {
    go: "Paketle", goSub: "Dosyaları doğrula ve paketle", goT: "After Effects'teki Collect Files gibi: eksik şablonları üretir, hepsini doğrular, Masaüstüne tek .zip yazar",
    count: (a, n) => a + " / " + n + " şablon hazır",
    missing: "Bu öğenin Premiere şablonu henüz yok: After Effects'te FLUX → Ayarlar → Paketle",
    allReady: "Tüm şablonlar hazır ve doğrulandı.", allHad: "Tüm şablonlar hazır; bir kısmı doğrulanamadı (Node.js kapalı ya da dosya okunamadı).",
    ph: { make: "kuruluyor", exp: "dışa aktarılıyor" },
    resumeNote: (a, n) => "Önceki paketleme yarıda kalmış (" + a + " / " + n + " hazır). Paketle'ye bas: kaldığı yerden devam eder; çökmeye yol açan öğe bir kez daha denenir.",
    repFree: "Şablonlar boyuttan bağımsız: komp = öğenin kendi sınırı + pay, içerik ortada (Premiere'de her sekans boyutunda ortaya gelir; Konum / Ölçek / Bağlantı Noktası ile ayarlanır).",
    aeHelp: "Paketle, After Effects'teki Collect Files gibi çalışır: Premiere'de düzenlenebilir olacak öğelerin şablonlarını (.mogrt) üretir, doğrular ve kategori klasörlü TEK .zip olarak Masaüstüne yazar. Kapsam: tüm yazılar (kutulu / kutusuz, tipografi setleri), şekiller, sayaçlar, 3D Konum'dan Konum Pini ve Bilgi Etiketi, reklam bandı. Her şablon bir kez ve boyuttan bağımsız üretilir (yatay, dikey, LED, panoramik — her sekansta ortaya gelir). Üretim tek bir yapım projesinde yapılır, açık projen bitince yeniden açılır. Yarıda kalırsa yeniden bas: kaldığı yerden devam eder.",
    prHelp: "Hazır şablonlar (.mogrt) bir kez After Effects'te üretilir; Premiere'de After Effects'in açık olması gerekmez. Şablonlar boyuttan bağımsızdır: her sekansta ortaya gelir, sekanstan büyükse sığdırılır; yerini ve boyutunu Konum / Ölçek / Bağlantı Noktası ile ayarla. Şablon yoksa hazır video klip eklenir."
  });
  Object.assign(I.en.mgt, {
    go: "Package", goSub: "Verify and package files", goT: "Like Collect Files in After Effects: builds missing templates, verifies all of them, writes one .zip to the Desktop",
    count: (a, n) => a + " / " + n + " templates ready",
    missing: "This item's Premiere template isn't ready yet: in After Effects open FLUX → Settings → Package",
    allReady: "All templates are ready and verified.", allHad: "All templates are ready; some could not be verified (Node.js off or file unreadable).",
    ph: { make: "building", exp: "exporting" },
    resumeNote: (a, n) => "The previous packaging stopped halfway (" + a + " / " + n + " ready). Press Package: it continues where it left off; the item that caused a crash is tried once more.",
    repFree: "Templates are size-independent: comp = the item's own bounds + margin, content centered (in Premiere they land centered in any sequence size; adjust with Position / Scale / Anchor Point).",
    aeHelp: "Package works like Collect Files in After Effects: it builds the templates (.mogrt) of everything that is editable in Premiere, verifies them and writes ONE .zip with category folders to your Desktop. Scope: all texts (boxed / unboxed, typography sets), shapes, counters, the Location Pin and Callout from 3D Location, and the ad band. Every template is built once and is size-independent (landscape, portrait, LED, panoramic — it lands centered in any sequence). Building runs in one build project; your open project is reopened at the end. If it stops halfway, press again: it continues where it left off.",
    prHelp: "Ready templates (.mogrt) are built once in After Effects; After Effects doesn't need to be open in Premiere. Templates are size-independent: they land centered in any sequence and are fitted if larger than the sequence; set place and size with Position / Scale / Anchor Point. Without a template a ready video clip is added."
  });
  Object.assign(I.tr.mgt.vst, { stale: "eski sürüm (yeniden üretilir)" }); Object.assign(I.en.mgt.vst, { stale: "older version (rebuilt)" });
  Object.assign(I.tr.mgt.why, { packLoc: "3D Konum: pakette yalnız Konum Pini ve Bilgi Etiketi (diğerleri video / After Effects)" });
  Object.assign(I.en.mgt.why, { packLoc: "3D Location: only the Location Pin and Callout are packed (others video / After Effects)" });
  Object.assign(I.tr.warns, { MGT_SIZEDEP: "İçerik komp boyutuna bağlı: şablon tasarım tuvali boyutunda kaldı", MGT_NOBOUNDS: "Öğenin sınırı ölçülemedi: şablon tasarım tuvali boyutunda", MGT_NOFIT: "Komp boyutu değiştirilemedi", MGT_NOCENTER: "İçerik ortalanamadı" });
  Object.assign(I.en.warns, { MGT_SIZEDEP: "Content depends on the comp size: template kept the design canvas size", MGT_NOBOUNDS: "Couldn't measure the item's bounds: template uses the design canvas size", MGT_NOFIT: "Couldn't change the comp size", MGT_NOCENTER: "Couldn't center the content" });
  if (I.tr.errors && I.en.errors) {
    Object.assign(I.tr.errors, { MGT_BQ: "Şablon kuyrukta bulunamadı (yapım projesi yenilenmiş olabilir): yeniden Paketle." });
    Object.assign(I.en.errors, { MGT_BQ: "The template wasn't found in the queue (the build project may have been renewed): press Package again." });
  }
  // Reklam bandı: Premiere'de çıktı seçimi (MOV varsayılan / MOGRT düzenlenebilir şablon)
  if (I.tr.band && I.en.band) {
    Object.assign(I.tr.band, { prOut: "Premiere", prOutO: { mov: "MOV (video)", mgt: "MOGRT (düzenlenebilir)" }, prMgtNone: "MOGRT için önce After Effects'te Ayarlar → Paketle ile şablon üret (ya da paketi yükle).", prMgtNote: "MOGRT: metin, renkler ve boyut Temel Grafikler'den değişir; klip boyu serbest." });
    Object.assign(I.en.band, { prOut: "Premiere", prOutO: { mov: "MOV (video)", mgt: "MOGRT (editable)" }, prMgtNone: "For MOGRT, first build the template in After Effects with Settings → Package (or load the pack).", prMgtNote: "MOGRT: text, colors and size are editable in Essential Graphics; clip length is free." });
  }
})();

/* ==== v5.9.2 mgtpack3: penceresiz, öğe başına tek çağrı "Paketle" (şimdilik yalnız yazılar), öğe listesi, çökenleri tekrar dene ==== */
(function () {
  const I = window.I18N; if (!I || !I.tr.mgt || !I.en.mgt) return;
  Object.assign(I.tr.mgt, {
    ph: Object.assign({}, I.tr.mgt.ph || {}, { run: "üretiliyor", done: "bitti" }),
    lst: { wait: "bekliyor", run: "üretiliyor…", built: "✓", had: "✓ hazırdı", err: "✗", crash: "atlandı — çöktü", part: "✓ kısmi", out: "dışarıda" },
    retry: "Çökenleri tekrar dene", retryT: "Yalnız After Effects'i çökerten ya da hata veren öğeleri yeniden üretir",
    crashedNote: (n) => "Önceki çalışmada After Effects bu öğede kapandı: " + n + " — atlandı (“Çökenleri tekrar dene” ile yeniden dene).",
    rescued: (p) => "Kaydedilmemiş projen pencere açılmadan şuraya kaydedildi: " + p,
    deskCopied: (n, p) => n + " şablon Masaüstüne kopyalandı: " + p + ".",
    repCrashed: "Çöken (atlandı)", repFailed: "Hata veren",
    askD: "Paketleme ayrı bir yapım projesinde yapılır; projen kaydedilip kapatılır, bitince yeniden açılır. Pencere açılmaz.",
    askNew: "Projen hiç kaydedilmemiş. Pencere açılmadan FLUX'un hazırlık klasörüne (AppData\\FLUX\\pack) kaydedilir; bitince yeniden açılır.",
    resumeNote: (a, n) => "Önceki paketleme yarıda kalmış (" + a + " / " + n + " hazır). Paketle'ye bas: kaldığı yerden devam eder; çökmeye yol açan öğe atlanır (“Çökenleri tekrar dene” ile yeniden denenir).",
    goT: "Collect Files gibi: eksik yazı şablonlarını tek tek üretir, doğrular, Masaüstüne FLUX-MOGRT klasörü + .zip yazar. After Effects pencere açmaz.",
    aeHelp: "Paketle şimdilik YALNIZ yazıları paketler: kutusuz ve kutulu yazı efektleri + tipografi setleri (66 şablon). Her öğe ayrı adımda üretilir, listede hangisinin üretildiğini görürsün. After Effects hiçbir kaydet / klasör penceresi açmaz: her şey AppData\\FLUX\\pack hazırlık klasöründe yapılır. Bir öğe After Effects'i çökertirse yeniden açınca Paketle'ye bas: o öğe atlanır, kalanlar devam eder; sonra “Çökenleri tekrar dene”. Bitince Masaüstünde FLUX-MOGRT klasörü (Yazilar/Kutusuz, Kutulu, Tipografi Setleri + manifest + rapor) ve aynı içerikte .zip olur. Premiere'de yazı, font, boyut, renk, konum ve bağlantı noktası değişir."
  });
  Object.assign(I.en.mgt, {
    ph: Object.assign({}, I.en.mgt.ph || {}, { run: "building", done: "done" }),
    lst: { wait: "waiting", run: "building…", built: "✓", had: "✓ ready", err: "✗", crash: "skipped — crashed", part: "✓ partial", out: "excluded" },
    retry: "Retry crashed", retryT: "Rebuilds only the items that crashed After Effects or failed",
    crashedNote: (n) => "After Effects closed on this item in the previous run: " + n + " — skipped (use “Retry crashed”).",
    rescued: (p) => "Your unsaved project was saved without any dialog to: " + p,
    deskCopied: (n, p) => n + " templates copied to the Desktop: " + p + ".",
    repCrashed: "Crashed (skipped)", repFailed: "Failed",
    askD: "Packaging runs in a separate build project; your project is saved and closed, and reopened at the end. No dialogs.",
    askNew: "Your project has never been saved. It is saved without any dialog to FLUX's staging folder (AppData\\FLUX\\pack) and reopened at the end.",
    resumeNote: (a, n) => "The previous packaging stopped halfway (" + a + " / " + n + " ready). Press Package: it continues where it left off; the item that caused a crash is skipped (use “Retry crashed”).",
    goT: "Like Collect Files: builds missing text templates one by one, verifies them, writes a FLUX-MOGRT folder + .zip to the Desktop. After Effects shows no dialogs.",
    aeHelp: "For now Package packs TEXTS ONLY: unboxed and boxed text effects + typography sets (66 templates). Every item is built in its own step and the list shows which one is being built. After Effects shows no save / folder dialogs: everything happens in the AppData\\FLUX\\pack staging folder. If an item crashes After Effects, reopen it and press Package: that item is skipped and the rest continue; then use “Retry crashed”. At the end your Desktop has a FLUX-MOGRT folder (Yazilar/Kutusuz, Kutulu, Tipografi Setleri + manifest + report) and a .zip with the same content. Text, font, size, colour, position and anchor are editable in Premiere."
  });
  Object.assign(I.tr.mgt.why, { packLater: "şimdilik paket dışı (Paketle yalnız yazıları paketliyor)" });
  Object.assign(I.en.mgt.why, { packLater: "not packed for now (Package packs texts only)" });
  Object.assign(I.tr.mgt.st, { run: "üretiliyor", crash: "atlandı — After Effects bu öğede çöktü" });
  Object.assign(I.en.mgt.st, { run: "building", crash: "skipped — After Effects crashed on this item" });
  if (I.tr.errors && I.en.errors) {
    Object.assign(I.tr.errors, { MGT_NOSAVE: (d) => "Proje dosyaya kaydedilemedi" + (d ? " (" + d + ")" : "") + ": öğe atlandı (pencere açılmadı)." });
    Object.assign(I.en.errors, { MGT_NOSAVE: (d) => "The project couldn't be saved to a file" + (d ? " (" + d + ")" : "") + ": item skipped (no dialog shown)." });
  }
})();
/* ==== v5.9.4 mgtq: Premiere şablon (MOGRT) klibine canlı uygula, önizleme ile aynı boyut / ortalama ==== */
(function () {
  const I = window.I18N; if (!I || !I.tr.pcx || !I.en.pcx) return;
  Object.assign(I.tr.pcx, {
    mselSame: "Seçili şablon (MOGRT) klibi bu öğe", mselOther: "Seçili şablon (MOGRT) klibi başka bir öğe",
    updM: "Seçili şablon klibine uygula", updMT: "Bu ayarları seçili FLUX şablon klibinin Temel Grafikler özelliklerine yazar (yeniden üretmez)",
    boxOn: "Kutulu yazı ayrı bir şablon: Sekansa Ekle'ye bas, kutulu hâli gelir. Eski klibi silebilirsin.", boxOff: "Kutusuz yazı ayrı bir şablon: Sekansa Ekle'ye bas, kutusuz hâli gelir. Eski klibi silebilirsin.",
    live: "Canlı", liveT: "Açıkken her değişiklik seçili şablon klibine hemen yazılır", mApplied: "Seçili şablon klibine uygulandı.",
    mFail: "Uygulanamayan alanlar", fromMgt: "Ayarlar seçili şablon klibinden okundu. Değişiklikler o klibe canlı uygulanır."
  });
  Object.assign(I.en.pcx, {
    mselSame: "Selected template (MOGRT) clip is this item", mselOther: "Selected template (MOGRT) clip is another item",
    updM: "Apply to selected template clip", updMT: "Writes these settings to the selected FLUX template clip's Essential Graphics properties (no re-render)",
    boxOn: "Boxed text is a separate template: press Add to sequence to get the boxed version. You can delete the old clip.", boxOff: "Text without a box is a separate template: press Add to sequence to get it. You can delete the old clip.",
    live: "Live", liveT: "When on, every change is written to the selected template clip immediately", mApplied: "Applied to the selected template clip.",
    mFail: "Fields not applied", fromMgt: "Settings were read from the selected template clip. Changes are applied to it live."
  });
  if (I.tr.mgt && I.en.mgt && typeof I.tr.mgt.aeHelp === "string") {
    I.tr.mgt.aeHelp += " Premiere'de şablon önizlemedeki boyutta ve ortada gelir; Özellikler panelinde yazı, yazı tipi, boyut, renk, harf / satır aralığı, opaklık ve “Yerleşim” (Konum, Ölçek, Döndürme, Opaklık, Bağlantı Noktası) değişir.";
    I.en.mgt.aeHelp += " In Premiere the template arrives at the preview size, centered; the Properties panel edits text, font, size, colour, tracking / leading, opacity and “Layout” (Position, Scale, Rotation, Opacity, Anchor Point).";
  }
})();
/* ==== v5.9.6 mgtfont: MOGRT yazı tipi değiştirme uyarıları, paket font yaması raporu ==== */
(function () {
  const I = window.I18N; if (!I || !I.tr || !I.en) return;
  if (I.tr.warns && I.en.warns) {
    Object.assign(I.tr.warns, {
      MGT_FONT_LOCK: "Bu klipte yazı tipi değiştirilemiyor: klip eski (font düzenlemesi kapalı) bir şablondan eklenmiş. Klibi silip şablonu yeniden ekle — yeni eklenen şablonlarda yazı tipi açık.",
      MGT_FONT_REJ: "Premiere yazı tipini kabul etmedi (PostScript adı bu bilgisayarda bulunamadı). Yüklü bir yazı tipi seç.",
      MGT_FONT_MISS: (n) => "“" + (n || "?") + "” bu bilgisayarda yüklü görünmüyor; Premiere başka bir yazı tipi gösterebilir."
    });
    Object.assign(I.en.warns, {
      MGT_FONT_LOCK: "This clip's font can't be changed: it was added from an older template with font editing off. Delete the clip and add the template again — newly added templates allow font changes.",
      MGT_FONT_REJ: "Premiere rejected the font (PostScript name not found on this computer). Pick an installed font.",
      MGT_FONT_MISS: (n) => "“" + (n || "?") + "” doesn't seem to be installed on this computer; Premiere may show a different font."
    });
  }
  if (I.tr.mgt && I.en.mgt) {
    I.tr.mgt.feFail = (n, why) => n + " şablona font düzenleme yaması yapılamadı" + (why ? " (" + why + ")" : "") + ": Premiere bunları ilk eklemede yeniden yamamayı dener.";
    I.en.mgt.feFail = (n, why) => "Font-editing patch couldn't be applied to " + n + " template(s)" + (why ? " (" + why + ")" : "") + ": Premiere retries the patch when they are first added.";
  }
  if (I.tr.cu && I.en.cu) {
    I.tr.cu.fontLock = "Bu klibin şablonunda yazı tipi düzenlemesi kapalı: şablonu yeniden ekle.";
    I.en.cu.fontLock = "Font editing is off in this clip's template: add the template again.";
  }
})();
/* ==== prtrans: Premiere geçişleri ayar katmanıyla (kesme bulma, ayar katmanı öğesi, eski "kliplere yaz" seçeneği) ==== */
(function () {
  const I = window.I18N; if (!I || !I.tr || !I.en) return;
  Object.assign(I.tr, { prTransMode: "Yöntem", prTrAdj: "Ayar katmanı", prTrClips: "Kliplere yaz" });
  Object.assign(I.en, { prTransMode: "Method", prTrAdj: "Adjustment layer", prTrClips: "Write into clips" });
  I.tr.hint.transPR = "Yan yana duran <b>iki klibi seç</b> ya da <b>oynatma imlecini</b> kesmenin üstüne getir, sonra geçişe tıkla. Geçiş, kesmeye ortalanmış kısa bir <b>ayar katmanı</b> olarak üstteki boş ize konur; kliplerine dokunulmaz. Aynı kesmede yeniden tıklarsan yenisi eskisinin yerine geçer. İkiden çok klip seçiliyse aradaki her kesmeye uygulanır. Ayar katmanını FLUX kendisi ekler, bir şey oluşturman gerekmez. Wipe'ları FLUX çizer: kesmenin üstüne kısa bir <b>klip</b> konur. Klipleri sonradan değiştirirsen wipe'a yeniden tıkla.";
  I.en.hint.transPR = "<b>Select the two clips</b> that meet, or park the <b>playhead</b> on the cut, then click a transition. It is placed as a short <b>adjustment layer</b> centered on the cut, on a free track above; your clips aren't changed. Click again at the same cut to replace it. With more than two clips selected, every cut between them gets it. FLUX adds the adjustment layer itself, you don't need to create one. FLUX draws the wipes: a short <b>clip</b> goes over the cut. If you change the clips later, click the wipe again.";
  Object.assign(I.tr.errors, {
    PRT_NOCUT: "Burada bir kesme bulunamadı. Yan yana duran iki klibi seç (ya da imleci kesmenin üstüne getir), sonra geçişe tıkla.",
    PRT_NOTADJ: "Seçili klipler yan yana değil. Kesmede birleşen iki klibi seç, sonra geçişe tıkla.",
    PRT_NOADJ: "Projede ayar katmanı yok. Bir kez Dosya > Yeni > Ayar Katmanı (File > New > Adjustment Layer) ile oluştur, sonra geçişe yeniden tıkla.",
    PRT_ADJSIZE: (d) => "Projedeki ayar katmanının oranı bu sekansa uymuyor" + (d ? " (" + d + ")" : "") + ". Bu sekans açıkken bir kez Dosya > Yeni > Ayar Katmanı (File > New > Adjustment Layer) ile oluştur, sonra yeniden tıkla.",
    PRT_FX: (d) => "Premiere gereken efekti ekleyemedi" + (d ? " (" + d + ")" : "") + "; yarım kalan geçiş bırakılmadı. Premiere'i yeniden başlatıp dene ya da “Kliplere yaz” seçeneğini kullan.",
    PRT_KEYS: "Premiere keyframe'leri kabul etmedi; yarım kalan geçiş silindi. Yeniden dene.",
    PRT_PLACE: "Ayar katmanı kesmenin üstüne yerleştirilemedi. Üstte boş bir video izi açıp yeniden dene.",
    PRT_LOCKED: "Bu kesmedeki eski FLUX geçişi silinemedi. İzin kilidini aç, sonra yeniden tıkla."
  });
  Object.assign(I.en.errors, {
    PRT_NOCUT: "No cut found here. Select the two clips that meet (or park the playhead on the cut), then click the transition.",
    PRT_NOTADJ: "The selected clips aren't next to each other. Select two clips that meet at a cut, then click the transition.",
    PRT_NOADJ: "The project has no adjustment layer. Create one once with File > New > Adjustment Layer, then click the transition again.",
    PRT_ADJSIZE: (d) => "The project's adjustment layer has a different aspect ratio from this sequence" + (d ? " (" + d + ")" : "") + ". With this sequence open, use File > New > Adjustment Layer once, then click again.",
    PRT_FX: (d) => "Premiere couldn't add a required effect" + (d ? " (" + d + ")" : "") + "; no half-built transition was left behind. Restart Premiere and try again, or use “Write into clips”.",
    PRT_KEYS: "Premiere rejected the keyframes; the half-built transition was removed. Try again.",
    PRT_PLACE: "The adjustment layer couldn't be placed over the cut. Add an empty video track above and try again.",
    PRT_LOCKED: "The previous FLUX transition at this cut couldn't be removed. Unlock its track, then click again."
  });
  Object.assign(I.tr.warns, {
    PRT_REPLACED: "Bu kesmedeki önceki geçişin yerine kondu", PRT_SHORT: "Klip kısa olduğu için geçiş kısaltıldı", PRT_GAP: "İki klip arasında boşluk var: geçiş boşluğun ortasına kondu, siyah kare görünebilir",
    PRT_PARTIAL: "Bazı kesmelere uygulanamadı", PRT_LEFT: "Yarım kalan ayar katmanı silinemedi: elle sil"
  });
  Object.assign(I.en.warns, {
    PRT_REPLACED: "Replaced the previous transition at this cut", PRT_SHORT: "Shortened because a clip is short", PRT_GAP: "There's a gap between the clips: the transition sits in the middle of it, black may show",
    PRT_PARTIAL: "Some cuts couldn't be processed", PRT_LEFT: "Couldn't remove the half-built adjustment layer: delete it by hand"
  });
})();

/* ==== v5.11 Otomatik altyazı (js/subs.js, js/asr.js) ==== */
(function () {
  const I = window.I18N; if (!I || !I.tr || !I.en) return;
  const put = (l, k, o) => { I[l][k] = Object.assign(I[l][k] || {}, o); };
  put("tr", "tabs", { subs: "Otomatik Altyazı" }); put("en", "tabs", { subs: "Auto Subtitles" });
  I.tr.toolT.subs = ["Otomatik Altyazı", "Türkçe ya da İngilizce seslendirmeyi yazıya çevir, sekansa altyazı olarak ekle"];
  I.en.toolT.subs = ["Auto Subtitles", "Turn English or Turkish voice-over into text and add it as captions"];
  put("tr", "tabSub", { subs: "Türkçe ve İngilizce konuşmayı yazıya çevirir, düzeltirsin, altyazı olarak ekler. Her boyuta uyar" });
  put("en", "tabSub", { subs: "Turns English and Turkish speech into text, lets you fix it, then adds it as captions. Fits every size" });
  I.tr.sb = {
    noNode: "Bu panelde dosya erişimi kapalı. Premiere Pro'yu yeniden başlat.", setT: "Bir kez kurulum gerekiyor", setB: "İndir ve kur", spk: "Konuşma dili", upT: (l) => (l === "en" ? "İngilizce" : "Türkçe") + " paketi gerekiyor", upP: (m, l) => `Yazıların sesle aynı anda gelmesi için ${l === "en" ? "İngilizce" : "Türkçe"} paketi bir kez inecek (${m} MB). Konuşma modeli yeniden inmez.`, setOK: "Hazır. Şimdi yazıya çevirebilirsin.",
    setP: (m) => `Konuşma tanıma dosyaları indirilecek (${m} MB). Diskte yaklaşık 2 GB boş yer olsun. Ücretsiz. Sesin bilgisayarından çıkmaz.`,
    run: "Yazıya çevir", again: "Yeniden çevir", range: "Aralık", rSel: "Seçili klip", rAll: "Tüm sekans", noSel: "Seçili klip yoktu, tüm sekans çevrildi", left2: (n) => n + " sn'lik yerde söz anlaşılamadı, oraya bir bak", cov: (a, b) => "söz " + a + " – " + b, heard: (a, k) => (a ? "dinlenen " + a + ", " : "") + (k === "pr" ? "Premiere'den" : "kaynak dosyadan"), fx: "Giriş efekti", fxO: { none: "Efektsiz", rise: "Yükselerek" }, more: (n) => "Bu kaydın seçili olmayan " + n + " parçası daha var. Hepsi için “Tüm sekans”ı seç", wide: "Seçili klipte ses yok, altındaki ses kullanıldı", short: (a, b) => "Premiere sesin " + b + " süresinin yalnız " + a + " kadarını verdi. Yeniden çevir", look: "Görünüm", lookO: { outline: "Konturlu", plain: "Temiz" }, bx: { t: "Kutu", bop: "Opaklık", bpad: "Büyüklük", brad: "Köşe", col: "Kutu rengi" }, font: "Yazı tipi", fontSys: "Bilgisayardaki yazı tipleri", anc: "Bağlantı noktası", ancTip: "Yazının hangi noktası X / Y konumuna otursun", prev: "Önizleme", rIO: "Giriş–Çıkış", file: "Ses dosyası seç", fileTip: "Sekans yerine bir ses ya da video dosyası çevrilir. Dosya sekansın başından başlıyor sayılır.", stop: "Durdur", stopped: "Durduruldu.",
    pDown: (a, b) => `İndiriliyor: ${a} / ${b} MB`, pOpen: "Dosyalar açılıyor (1–2 dakika)", pAudio: "Sekansın sesi alınıyor", pPrep: "Ses hazırlanıyor", pAsr: "Yazıya çevriliyor", left: (x) => `kalan ${x}`, pOld: "Eski altyazılar kaldırılıyor", pPlace: (a, b) => `Ekleniyor: ${a} / ${b}`,
    done: (n) => `${n} satır hazır. Yanlışları düzelt, sonra ekle.`, style: "Stil", box: "Kutu", yes: "Var", no: "Yok", len: "Satır boyu", lenO: { auto: "Otomatik", xs: "Çok kısa", s: "Kısa", l: "Uzun" }, size: "Boyut", szO: { s: "Küçük", m: "Orta", l: "Büyük" }, pos: "Konum", posO: { low: "Alt", mid: "Orta", top: "Üst" }, punct: "Noktalama", upper: "Büyük harf", color: "Renk",
    editTip: "Yazıya tıkla ve düzelt. <b>Enter</b> satırı böler, satır başında <b>Sil</b> tuşu üsttekiyle birleştirir. Süreye tıklayınca sekans oraya gider.", line: "Satır", go: "Sekansta buraya git", del: "Satırı sil",
    place: (n) => `${n} altyazıyı ekle`, placed: (n, v) => `${n} altyazı V${v} izine eklendi.`, part: (n) => `${n} satır eklenmişti`, srt: "SRT kaydet", srtOK: "Kaydedildi:", clear: "Eklenenleri kaldır", cleared: (n) => `${n} altyazı kaldırıldı.`,
    err: { x: "Beklenmeyen hata:", ASR_PLAT: "Otomatik altyazı bu işletim sisteminde çalışmıyor.", ASR_NET: "İndirilemedi. İnternetini kontrol et ve yeniden dene, kaldığı yerden sürer.", ASR_SUM: "İnen dosya bozuk geldi. Yeniden dene.", ASR_DISK: "Diskte yer kalmadı. Yaklaşık 2 GB aç ve yeniden dene.", ASR_IO: "Dosya yazılamadı.", ASR_BZ: "İnen dosya açılamadı. Yeniden dene.", ASR_TAR: "İnen dosya açılamadı. Yeniden dene.", ASR_WAV: "Ses dosyası okunamadı.", ASR_RUN: "Konuşma tanıma çalışmadı.", ASR_NEED: "Önce kurulumu tamamla.", ASR_EMPTY: "Seste içerik yok.", ASR_NOSPEECH: "Konuşma bulunamadı. Ses izinin açık olduğunu kontrol et.",
      SB_SEQ: "Bu altyazı başka bir sekansa ait. O sekansı aç ya da yeniden çevir.", SB_EPR: "Premiere'in WAV dışa aktarma ayarı bulunamadı. Sesi WAV olarak dışa aktar, sonra “Ses dosyası seç” ile aç.", SB_EXP: "Premiere sesi dışa aktaramadı. Sesi elle WAV olarak dışa aktarıp “Ses dosyası seç” ile açabilirsin.", SB_NOAUD: "Bu sekansta ses klibi yok.", SB_NOIO: "Sekansta giriş ve çıkış noktası yok. I ve O tuşlarıyla işaretle ya da “Tüm sekans”ı seç.", SB_BIG: "Dosya çok büyük. Sesi WAV olarak dışa aktarıp onu seç.", SB_DEC: "Bu dosyanın sesi okunamadı. WAV olarak dene.", SB_TRACK: "Altyazılar için boş video izi yok. Üste bir video izi ekle ve yeniden dene.", SB_NOLINE: "Eklenecek satır yok.", SB_FX: "Giriş efekti bazı satırlara yazılamadı, onlar efektsiz geldi", SB_TRIM: "Bazı satırların süresi ayarlanamadı", SB_SOFT: "Yazı boyutu şablona yazılamadı, yazı biraz yumuşak görünebilir", SB_LOST: "Bazı satırlar izde kalmadı, “ekle”ye yeniden bas", SB_MOTION: "Bazı satırların konumu ayarlanamadı", SB_WRITE: "Bazı satırların yazısı ya da rengi uygulanamadı" }
  };
  I.en.sb = {
    noNode: "File access is off in this panel. Restart Premiere Pro.", setT: "One-time setup needed", setB: "Download and install", spk: "Spoken language", upT: (l) => (l === "en" ? "English" : "Turkish") + " pack needed", upP: (m, l) => `The ${l === "en" ? "English" : "Turkish"} pack keeps the text in time with the voice. It is downloaded once (${m} MB). The speech model is not downloaded again.`, setOK: "Ready. You can transcribe now.",
    setP: (m) => `Speech recognition files will be downloaded (${m} MB). Keep about 2 GB of free disk space. Free. Your audio never leaves your computer.`,
    run: "Transcribe", again: "Transcribe again", range: "Range", rSel: "Selected clip", rAll: "Whole sequence", noSel: "No clip was selected, so the whole sequence was transcribed", left2: (n) => "Speech was not understood in " + n + " s of the sound, take a look there", cov: (a, b) => "speech " + a + " – " + b, heard: (a, k) => (a ? a + " heard, " : "") + (k === "pr" ? "from Premiere" : "from the source file"), fx: "Entrance", fxO: { none: "None", rise: "Rise" }, more: (n) => n + " more piece(s) of this recording are not selected. Choose “Whole sequence” to include them", wide: "The selected clip has no audio, so the audio under it was used", short: (a, b) => "Premiere delivered only " + a + " of " + b + " of audio. Transcribe again", look: "Look", lookO: { outline: "Outlined", plain: "Clean" }, bx: { t: "Box", bop: "Opacity", bpad: "Size", brad: "Roundness", col: "Box color" }, font: "Font", fontSys: "Fonts on this computer", anc: "Anchor point", ancTip: "Which point of the text sits on the X / Y position", prev: "Preview", rIO: "In–Out", file: "Choose audio file", fileTip: "Transcribes an audio or video file instead of the sequence. The file is assumed to start at the beginning of the sequence.", stop: "Stop", stopped: "Stopped.",
    pDown: (a, b) => `Downloading: ${a} / ${b} MB`, pOpen: "Unpacking files (1–2 minutes)", pAudio: "Getting the sequence audio", pPrep: "Preparing audio", pAsr: "Transcribing", left: (x) => `${x} left`, pOld: "Removing old captions", pPlace: (a, b) => `Adding: ${a} / ${b}`,
    done: (n) => `${n} lines ready. Fix mistakes, then add them.`, style: "Style", box: "Box", yes: "On", no: "Off", len: "Line length", lenO: { auto: "Auto", xs: "Very short", s: "Short", l: "Long" }, size: "Size", szO: { s: "Small", m: "Medium", l: "Large" }, pos: "Position", posO: { low: "Bottom", mid: "Middle", top: "Top" }, punct: "Punctuation", upper: "Uppercase", color: "Color",
    editTip: "Click a line to fix it. <b>Enter</b> splits the line, <b>Backspace</b> at the start merges it with the one above. Click the time to jump there in the sequence.", line: "Line", go: "Go here in the sequence", del: "Delete line",
    place: (n) => `Add ${n} captions`, placed: (n, v) => `${n} captions added to track V${v}.`, part: (n) => `${n} lines had been added`, srt: "Save SRT", srtOK: "Saved:", clear: "Remove added captions", cleared: (n) => `${n} captions removed.`,
    err: { x: "Unexpected error:", ASR_PLAT: "Automatic subtitles don't run on this operating system.", ASR_NET: "Download failed. Check your connection and try again, it resumes where it stopped.", ASR_SUM: "The downloaded file was damaged. Try again.", ASR_DISK: "The disk is full. Free about 2 GB and try again.", ASR_IO: "Couldn't write the file.", ASR_BZ: "Couldn't unpack the download. Try again.", ASR_TAR: "Couldn't unpack the download. Try again.", ASR_WAV: "Couldn't read the audio file.", ASR_RUN: "Speech recognition didn't run.", ASR_NEED: "Finish the setup first.", ASR_EMPTY: "The audio is empty.", ASR_NOSPEECH: "No speech found. Check that the audio track is on.",
      SB_SEQ: "These captions belong to another sequence. Open that sequence or transcribe again.", SB_EPR: "Premiere's WAV export preset wasn't found. Export the audio as WAV, then open it with “Choose audio file”.", SB_EXP: "Premiere couldn't export the audio. You can export it as WAV yourself and open it with “Choose audio file”.", SB_NOAUD: "This sequence has no audio clips.", SB_NOIO: "The sequence has no in and out points. Mark them with I and O, or choose “Whole sequence”.", SB_BIG: "The file is too large. Export the audio as WAV and choose that.", SB_DEC: "Couldn't read the audio in this file. Try a WAV.", SB_TRACK: "There's no empty video track for the captions. Add a video track on top and try again.", SB_NOLINE: "There are no lines to add.", SB_FX: "The entrance couldn't be added to some lines, they appear without it", SB_TRIM: "Some lines couldn't be trimmed", SB_SOFT: "Text size couldn't be set in the template, text may look slightly soft", SB_LOST: "Some lines did not stay on the track. Press add again", SB_MOTION: "Some lines couldn't be positioned", SB_WRITE: "Text or color couldn't be applied to some lines" }
  };
})();
// v6 arayüz kabuğu (js/ui6.js)
(function () {
  const I = window.I18N;
  I.tr.ctaSel = "Seçili klibe uygula"; I.en.ctaSel = "Apply to selected clip";
  I.tr.u6 = { studio: "Stüdyo", fx: (n) => `${n} efekt`, res: (n) => `${n} sonuç`, play: "Oynat", pause: "Duraklat", again: "Yeniden aç", kind: "Görünüm", edit: "Düzenle", cust: "Zaman çizelgesinde seçili FLUX öğesini özelleştir",
    cap: { text: "Başlıklar, harf harf girişler ve tipografi setleri.", band: "Ekranın altından akan hazır metinler.", camera: "Yakınlaş, kay, sars. Kendi klibine uygulanır.", trans: "Whip, zoom, spin ve wipe geçişleri.", loc: "Konum pinleri, etiketler ve ölçüler.", maps: "Rota çiz, ülke vurgula, haritada gez.", shape: "Oklar, çerçeveler ve arayüz düğmeleri.", counter: "Sayı, fiyat, puan ve geri sayım.", fx: "Elektrik, ateş, duman ve patlama.", el: "Hazır çizgi film efektleri.", overlay: "Film greni, toz, ışık ve VHS.", device: "Telefon, tablet ve laptop maketleri.", bg: "Renkleri değişen hareketli zeminler.", look: "VHS, glitch, piksel ve el çizimi.", sfx: "Deklanşör, daktilo ve geçiş sesleri.", tools: "Özelleştirici, düzenleyici ve panel araçları." } };
  I.en.u6 = { studio: "Studio", fx: (n) => `${n} effects`, res: (n) => `${n} results`, play: "Play", pause: "Pause", again: "Open again", kind: "Look", edit: "Edit", cust: "Customize the FLUX item selected in the timeline",
    cap: { text: "Titles, per-letter entrances and type sets.", band: "Ready-made text running along the bottom.", camera: "Push in, slide, shake. Applied to your clip.", trans: "Whip, zoom, spin and wipe transitions.", loc: "Location pins, callouts and measures.", maps: "Draw routes, highlight countries, fly over.", shape: "Arrows, frames and interface buttons.", counter: "Numbers, prices, ratings and countdowns.", fx: "Electricity, fire, smoke and explosions.", el: "Ready-made cartoon effects.", overlay: "Film grain, dust, light and VHS.", device: "Phone, tablet and laptop mock-ups.", bg: "Animated backgrounds in your colors.", look: "VHS, glitch, pixel and hand-drawn.", sfx: "Shutter, typewriter and transition sounds.", tools: "Customizer, organizer and panel tools." } };
})();

// v6 Ana Sayfa, sekmeler, After Effects / Premiere geçişi, renk paleti, bölmede özelleştirme
(function () {
  const I = window.I18N;
  Object.assign(I.tr.tabs, { start: "Ana Sayfa", home: "Varlıklar", lib: "Arama" }); Object.assign(I.en.tabs, { start: "Home", home: "Assets", lib: "Search" });
  Object.assign(I.tr.u6, { set: "Ayarlar", rec: "Son kullandıkların", neu: "Yeni ve öne çıkan", det: "Ayrıntılı özelleştirme", rst: "Sıfırla", go: "Keşfet",
    sw: (n) => `${n} görünümüne geç`, swOn: (n) => `${n} (panel burada açık)`, guest: (n) => `${n} görünümü. Eklemek için ${n} içindeki FLUX panelini kullan.`, launch: (n) => `${n} aç`, launchNo: (n) => `${n} buradan açılamadı. Elle açıp FLUX panelini orada kullan.` });
  Object.assign(I.en.u6, { set: "Settings", rec: "Recently used", neu: "New and featured", det: "Detailed settings", rst: "Reset", go: "Explore",
    sw: (n) => `Switch to the ${n} view`, swOn: (n) => `${n} (panel is running here)`, guest: (n) => `${n} view. To add items, use the FLUX panel inside ${n}.`, launch: (n) => `Open ${n}`, launchNo: (n) => `Couldn't open ${n} from here. Open it yourself and use the FLUX panel there.` });
  I.tr.errors.GUEST = (n) => I.tr.u6.guest(n); I.en.errors.GUEST = (n) => I.en.u6.guest(n);
  I.tr.pick6 = { hue: "Ton", sat: "Doygunluk", val: "Parlaklık", sys: "Adobe renk penceresini aç", mine: "Paletim", add: "Bu rengi ekle", none: "Sık kullandığın renkleri buraya ekle.", ready: "Hazır renkler", rec: "Son kullanılan", all: "Her yerde vurgu rengi yap", allN: "Yazı, konum, şekil, sayaç ve arka plan bu renkle başlar.", done: "Vurgu rengi her yerde değişti." };
  I.en.pick6 = { hue: "Hue", sat: "Saturation", val: "Brightness", sys: "Open the Adobe color window", mine: "My palette", add: "Add this color", none: "Add the colors you use often here.", ready: "Ready colors", rec: "Recently used", all: "Use as accent everywhere", allN: "Text, location, shapes, counters and backgrounds start with this color.", done: "Accent color changed everywhere." };
  I.tr.toolT.pal = ["Renk paletim", "Kendi renklerini kaydet, tek tıkla her efektte kullan"]; I.en.toolT.pal = ["My palette", "Save your own colors and use them in every effect"];
  if (I.tr.homeTools.d) { I.tr.homeTools.d.pal = "İstediğin rengi seç, paletine ekle, tek tıkla her yerde vurgu yap."; I.en.homeTools.d.pal = "Pick any color, add it to your palette, make it the accent everywhere."; }
  I.tr.pcx.cxMiss = "Bazı ayarlar katmana yazılamadı; Özelleştir ile değiştirebilirsin."; I.en.pcx.cxMiss = "Some settings couldn't be written to the layer; change them with Customize.";
  I.tr.pcx.eye = "Özelleştir"; I.en.pcx.eye = "Customize";
})();

// v6.1 Ana Sayfa vitrini. pr: true = Premiere'de de aynı metin, metin = Premiere'e özel açıklama, yok = yalnız After Effects
(function () {
  const I = window.I18N;
  I.tr.hero6 = [
    { k: "text", id: "bl_slash", eye: "FLUX'ta yeni", t: "Dinamik Başlıklar", d: "Eğilerek duran, harfleri toplanan, ışıkla parlayan 8 yeni yazı animasyonu. Metni, fontu ve rengi sana göre.", cta: "Keşfet", pr: true },
    { k: "el", eye: "Çizgi Efektler", t: "Ateş, Duman ve Su", d: "Ateş, yıldırım, duman, buhar ve su sıçraması. Saydam, hazır ve Premiere Pro'da da çalışır.", cta: "Keşfet", pr: true },
    { k: "shape", eye: "Şekiller", t: "Şekil Öğeleri", d: "Oklar, daire içine alma, imleç tıklaması, abone ol butonu ve patlamalar. Tek tıkla, düzenlenebilir shape katmanı olarak.", cta: "Keşfet", pr: "Oklar, daire içine alma, imleç tıklaması, abone ol butonu ve patlamalar. Tek tıkla sekansına eklenir." },
    { k: "maps", eye: "Haritalar", t: "Haritalar ve Pinler", d: "Ülke, şehir, sokak ya da adres ara; animasyonlu harita sahnesi kompozisyonuna gelsin.", cta: "Haritalara git" },
    { k: "fx", eye: "Elementler", t: "2D Elementler", d: "Elektrik, enerji, ateş, patlama, duman ve sıvı. Çizgi film tarzı, renkleri düzenlenebilir.", cta: "Keşfet", pr: true },
    { k: "counter", eye: "Sayaçlar", t: "Sayılar Hareket Etsin", d: "Fiyat, puan, yüzde, alan, kronometre ve geri sayım. Başlangıcını, bitişini ve rengini sen belirle.", cta: "Sayaçlara git", pr: true }
  ];
  I.en.hero6 = [
    { k: "text", id: "bl_slash", eye: "New in FLUX", t: "Dynamic Titles", d: "8 new text animations that lean in, gather their letters and flash with light. Your text, font and color.", cta: "Explore", pr: true },
    { k: "el", eye: "Cartoon FX", t: "Fire, Smoke and Water", d: "Fire, lightning, smoke, steam and water splash. Transparent, ready to go and also works in Premiere Pro.", cta: "Explore", pr: true },
    { k: "shape", eye: "Shapes", t: "Shape Elements", d: "Arrows, circle-arounds, cursor clicks, a subscribe button and bursts. One click, as an editable shape layer.", cta: "Explore", pr: "Arrows, circle-arounds, cursor clicks, a subscribe button and bursts. One click adds them to your sequence." },
    { k: "maps", eye: "Maps", t: "Maps and Pins", d: "Search a country, city, street or address and get an animated map scene in your composition.", cta: "Go to maps" },
    { k: "fx", eye: "Elements", t: "2D Elements", d: "Electric, energy, fire, explosion, smoke and liquid. Cartoon style with editable colors.", cta: "Explore", pr: true },
    { k: "counter", eye: "Counters", t: "Numbers That Move", d: "Price, rating, percent, area, stopwatch and countdown. You set the start, the end and the color.", cta: "Go to counters", pr: true }
  ];
})();

// v6.2 Karosel (jsx/carousel.jsx, js/prv-carousel.js)
(function () {
  const I = window.I18N, put = (L, o) => { ["tabs", "tabSub", "tileSub", "secs", "hint", "warns"].forEach((k) => { L[k] = Object.assign(L[k] || {}, o[k]); }); Object.assign(L, o.top); if (L.u6 && L.u6.cap) L.u6.cap.carousel = o.cap; };
  put(I.tr, { tabs: { carousel: "Karosel" }, tabSub: { carousel: "Etkinlik fotoğraf ve videoları kart kart, sırayla ekrana gelir. Dikey, yatay, portre ve kare" }, tileSub: { carousel: "karosel" },
    cap: "Fotoğraf ve videolar sırayla gelir.", secs: { cr_one: "Sırayla öne gelen", cr_many: "Çok kart bir arada" },
    hint: { carousel: "Zaman çizelgesinde <b>fotoğraf ve videolarını seç</b>, sonra karta tıkla. Proje panelinde dosyaları ya da <b>klasörü</b> seçmen de yeter. Seçim yoksa numaralı boş kartlar gelir. Hız, bekleme, geçiş ve görünüm için <b>Özelleştir</b>'i aç; ekledikten sonra da değişir." },
    top: { crFmt: "Kart", crPort: "Dikey", crLand: "Yatay", crFour: "Portre", crSq: "Kare", crPace: "Hız", crBg: "Arka plan", crBgNo: "Yok", crBgBlur: "Bulanık" },
    warns: { CR_MOVED: "Seçili fotoğraf ve videolar karosele taşındı", CR_EMPTY: "Medya seçili değildi: boş kartlar eklendi, FLUX klasöründeki Kart kompozisyonlarına kendi görselini koy", CR_LOCKED: "Kilitli katmanlar alınmadı", CR_MAX: "En fazla 40 medya alınır, kalanı eklenmedi", CR_MUTE: "Videoların sesi kapatıldı", CR_LONG: "Süre bütün kartlara yetmiyor: Hız'ı artır, Bekleme'yi kısalt ya da kompozisyonu uzat", CR_LOOP: "Bir videonun döngüsü kurulamadı", CR_MASK: "Kart köşeleri yuvarlanamadı" } });
  put(I.en, { tabs: { carousel: "Carousel" }, tabSub: { carousel: "Event photos and videos come up card by card. Vertical, landscape, portrait and square" }, tileSub: { carousel: "carousels" },
    cap: "Photos and videos, one after another.", secs: { cr_one: "One card at a time", cr_many: "Many cards together" },
    hint: { carousel: "<b>Select your photos and videos</b> in the timeline, then click a card. Selecting files or a <b>folder</b> in the Project panel works too. With nothing selected you get numbered empty cards. Open <b>Customize</b> for speed, hold, transition and look; you can change them after adding as well." },
    top: { crFmt: "Card", crPort: "Vertical", crLand: "Landscape", crFour: "Portrait", crSq: "Square", crPace: "Speed", crBg: "Background", crBgNo: "None", crBgBlur: "Blurred" },
    warns: { CR_MOVED: "Selected photos and videos moved into the carousel", CR_EMPTY: "No media selected: empty cards added, put your pictures into the Kart comps in the FLUX folder", CR_LOCKED: "Locked layers were skipped", CR_MAX: "Up to 40 media are used, the rest were left out", CR_MUTE: "Video sound was turned off", CR_LONG: "Not enough time for every card: raise Speed, shorten Hold or make the comp longer", CR_LOOP: "Couldn't loop one of the videos", CR_MASK: "Couldn't round the card corners" } });
})();

// v6.3 Font birleşimleri + tipografik arka planlar
(function () {
  const I = window.I18N; if (!I || !I.tr || !I.en) return;
  Object.assign(I.tr.secs, { combo: "Font birleşimleri", tbg: "Tipografik arka planlar" });
  Object.assign(I.en.secs, { combo: "Font pairings", tbg: "Typographic backgrounds" });
  Object.assign(I.tr.warns, { TY_FONT2: "Bu setin fontu kurulu değil, benzeri kullanıldı: Araçlar → Fontlar'dan Tipografi fontlarını kur, After Effects'i yeniden aç ve seti tekrar ekle", TB_PACKED: "Tipografik arka plan eklendi: yazı, renk, hız ve açı Özelleştir'de. Başlığını üstüne koy", TB_PATH: "Yazı halkaya oturtulamadı" });
  Object.assign(I.en.warns, { TY_FONT2: "This set's font isn't installed, a similar one was used: install the Typography fonts in Tools → Fonts, reopen After Effects and add the set again", TB_PACKED: "Typographic background added: text, color, speed and angle are in Customize. Put your title on top", TB_PATH: "Couldn't place the text on the ring" });
})();

// v6.4 Sessizlik Kesici (js/silence.js, jsx/prtools.jsx)
(function () {
  const I = window.I18N;
  I.tr.toolT.silence = ["Sessizlik Kesici", "Konuşmadaki boşlukları bul, tek tıkla kes"]; I.en.toolT.silence = ["Silence Cutter", "Find the gaps in speech and cut them in one click"];
  I.tr.sil = { t: "Sessizlik Kesici", sub: "Boşlukları bulur ve sekansın bir kopyasında keser. Asıl sekansına dokunmaz.", find: "Boşlukları bul", again: "Yeniden bul", rng: "Nerede", rAll: "Bütün sekans", rSel: "Seçili klip",
    tr: "Dinlenecek ses izleri", trTip: "Yalnız konuşma olan izleri işaretle. İşaretsiz iz (müzik) kesilmez, sona göre kısalır.", sens: "Hassasiyet", sensTip: "Sağa çektikçe daha çok yer boşluk sayılır", min: "En kısa boşluk", pad: "Bırakılacak pay", s: "sn",
    stat: (n, d, a, b) => n + " boşluk · " + d + " sn kısalır (" + a + " → " + b + ")", none: "Boşluk bulunamadı. Hassasiyeti artır ya da en kısa boşluğu azalt.", cut: (n) => n + " boşluğu kes", mark: "Yalnız işaretle", stop: "Durdur", tip: "Kırmızı yerler kesilecek. Bir yere tıkla: imleç oraya gider. Kırmızıya çift tıkla: o boşluk kalır.",
    pRead: "Ses okunuyor…", pCopy: "Sekans kopyalanıyor…", pCut: (a, b) => "Kesiliyor: " + a + " / " + b, pRem: "Boşluklar siliniyor…", pPack: "Klipler yanaştırılıyor…", done: (n, nm) => n + " boşluk kesildi. Yeni sekans: " + nm, marked: (n) => n + " boşluk işaretlendi.", stopped: "Durduruldu, kopya silindi.", back: "Kopya silindi, asıl sekansın olduğu gibi duruyor.", stay: "Kopya silinemedi, proje panelinden silebilirsin.", suf: "sessizliksiz",
    err: { SC_RAZOR: "Bu Premiere sürümü betikle kesmeye izin vermedi. “Yalnız işaretle” ile boşlukları görüp elle kesebilirsin.", SC_CLONE: "Sekans kopyalanamadı.", SC_SEQ: "Açık sekans değişti. Yeniden “Boşlukları bul”a bas.", SC_MOVE: "Klipler yerine yanaştırılamadı.", SC_REM: "Bir parça silinemedi.", SC_NOTR: "En az bir ses izi işaretle.", SC_AUD: "Ses okunamadı.", SC_NOSEL: "Zaman çizelgesinde önce konuşma klibini seç." } };
  I.en.sil = { t: "Silence Cutter", sub: "Finds the gaps and cuts them in a copy of your sequence. The original is not touched.", find: "Find gaps", again: "Find again", rng: "Where", rAll: "Whole sequence", rSel: "Selected clip",
    tr: "Audio tracks to listen to", trTip: "Tick only the tracks with speech. An unticked track (music) is not cut, only trimmed at the end.", sens: "Sensitivity", sensTip: "Further right counts more as silence", min: "Shortest gap", pad: "Room to keep", s: "s",
    stat: (n, d, a, b) => n + " gaps · " + d + " s shorter (" + a + " → " + b + ")", none: "No gaps found. Raise the sensitivity or lower the shortest gap.", cut: (n) => "Cut " + n + " gaps", mark: "Only mark", stop: "Stop", tip: "Red parts will be cut. Click to move the playhead. Double-click a red part to keep it.",
    pRead: "Reading audio…", pCopy: "Copying the sequence…", pCut: (a, b) => "Cutting: " + a + " / " + b, pRem: "Removing gaps…", pPack: "Closing up clips…", done: (n, nm) => n + " gaps cut. New sequence: " + nm, marked: (n) => n + " gaps marked.", stopped: "Stopped, the copy was deleted.", back: "The copy was deleted, your original sequence is unchanged.", stay: "The copy could not be deleted. You can delete it in the Project panel.", suf: "no silence",
    err: { SC_RAZOR: "This Premiere version did not allow cutting by script. Use “Only mark” to see the gaps and cut by hand.", SC_CLONE: "Could not copy the sequence.", SC_SEQ: "The open sequence changed. Press “Find gaps” again.", SC_MOVE: "Clips could not be closed up.", SC_REM: "A piece could not be removed.", SC_NOTR: "Tick at least one audio track.", SC_AUD: "Could not read the audio.", SC_NOSEL: "Select the speech clip in the timeline first." } };
})();

// v6.7 Reklam Kiti (js/brand.js, jsx/brand.jsx)
(function () {
  const I = window.I18N;
  I.tr.toolT.brand = ["Reklam Kiti", "Logolu ve iletişim bilgili PNG'yi bir kez yükle, her videoya tek tıkla koy"]; I.en.toolT.brand = ["Ad Kit", "Upload your logo and contact PNG once, put it on any video in one click"];
  I.tr.brand = { t: "Reklam Kiti", sub: "Tasarım bir kez yüklenir. Dikey, kare ve yatay videoda güvenli alana kendisi oturur.", add: "Yeni kit", noName: "Kit", name: "Kit adı", nameP: "Örneğin müşterinin adı",
    up: "Tasarım PNG'sini yükle", upT: "Üstte logo, altta iletişim bilgisi olan saydam PNG. İkisi kendiliğinden ayrılır. Parça parça da yükleyebilirsin.", again: "Tasarımı değiştir", logo: "Logo (üst)", foot: "İletişim alanı (alt)", choose: "Yükle", change: "Değiştir", rm: "Kaldır",
    shape: { v: "Dikey 9:16", s: "Kare 1:1", h: "Yatay 16:9" }, ls: "Logo boyu", lp: "Logo yeri", fs: "Alt alan boyu", room: "Dikeyde boşluk", anim: "Giriş ve çıkış", len: "Süre", o: { l: "Sol", c: "Orta", r: "Sağ", social: "Reels, TikTok", tight: "Dar", fade: "Yumuşak", none: "Yok", all: "Baştan sona", five: "5 saniye" },
    place: "Videoya ekle", working: "Ekleniyor…", added: "Kit videoya eklendi.", upd: "Videodaki kit güncellendi.", del: "Bu kiti sil", delSure: "Silmek için bir daha bas", gotBoth: "Logo ve iletişim alanı ayrıldı.", gotLogo: "Logo yüklendi.", gotFoot: "İletişim alanı yüklendi.",
    solid: "Bu görselin zemini dolu. Zemini saydam bir PNG yükle.", empty: "Görsel boş görünüyor.", noPick: "Dosya penceresi açılamadı.", badLogo: "Görsel okunamadı. PNG dene.", full: "Yer kalmadı, kit kaydedilemedi.", err: { BR_FILE: "Kitin dosyası yerinde yok. Yeniden yükle.", BR_IMPORT: "Görsel projeye alınamadı.", BR_TRACK: "Boş video izi açılamadı. Bir video izi ekleyip yeniden dene.", BR_WRITE: "Dosya yazılamadı." } };
  I.en.brand = { t: "Ad Kit", sub: "Upload the design once. It fits itself inside the safe area in vertical, square and horizontal video.", add: "New kit", noName: "Kit", name: "Kit name", nameP: "For example a client name",
    up: "Upload the design PNG", upT: "A transparent PNG with the logo on top and contact details at the bottom. The two are separated for you. You can also upload them one by one.", again: "Replace design", logo: "Logo (top)", foot: "Contact area (bottom)", choose: "Upload", change: "Change", rm: "Remove",
    shape: { v: "Vertical 9:16", s: "Square 1:1", h: "Horizontal 16:9" }, ls: "Logo size", lp: "Logo place", fs: "Contact area size", room: "Space in vertical", anim: "Fade in and out", len: "Length", o: { l: "Left", c: "Center", r: "Right", social: "Reels, TikTok", tight: "Tight", fade: "Soft", none: "None", all: "Start to end", five: "5 seconds" },
    place: "Add to video", working: "Adding…", added: "The kit was added to the video.", upd: "The kit on the video was updated.", del: "Delete this kit", delSure: "Press again to delete", gotBoth: "Logo and contact area were separated.", gotLogo: "Logo uploaded.", gotFoot: "Contact area uploaded.",
    solid: "This image has a solid background. Upload a PNG with a transparent one.", empty: "The image looks empty.", noPick: "The file window did not open.", badLogo: "Could not read the image. Try a PNG.", full: "No space left, the kit was not saved.", err: { BR_FILE: "The kit's file is missing. Upload it again.", BR_IMPORT: "Could not import the image.", BR_TRACK: "Could not open an empty video track. Add one and try again.", BR_WRITE: "Could not write the file." } };
  if (I.tr.fonts) Object.assign(I.tr.fonts, { mine: "Kendi fontların", mineT: "Bilgisayarındaki TTF ya da OTF dosyalarını seç, hepsi birden kurulsun. Dosyalar yalnız sende kalır.", mineAdd: "Font dosyası ekle", noDlg: "Dosya penceresi açılamadı." });
  if (I.en.fonts) Object.assign(I.en.fonts, { mine: "Your own fonts", mineT: "Pick TTF or OTF files on your computer and install them together. The files stay with you.", mineAdd: "Add font files", noDlg: "The file window did not open." });
  // v6.7 Elementler Premiere'de (js/prv-fx.js)
  if (I.tr.pcHint) I.tr.pcHint.fx = "Karta <b>tıkla</b>: efekt şeffaf klip olarak <b>oynatma imlecine</b>, içeriğin üstündeki boş video kanalına eklenir. Yerini ve boyunu <b>Effect Controls › Motion</b> ile ayarla. Rengi değiştirmek için klibi seç, rengi değiştir, karta yeniden tıkla.";
  if (I.en.pcHint) I.en.pcHint.fx = "<b>Click</b> a card: the effect is added at the <b>playhead</b> as a transparent clip, on an empty track above your content. Move and size it with <b>Effect Controls › Motion</b>. To change color, select the clip, change the color and click the card again.";
})();

// v6.6 Sekans Kopyalayıcı + Proje Düzenleyici (js/prkit.js, jsx/prtools.jsx)
(function () {
  const I = window.I18N;
  Object.assign(I.tr.toolT, { seqcopy: ["Sekans Kopyalayıcı", "Sekansı aynı ya da başka boyutta kopyala, içi kendi ölçeklensin"], resize: ["Boyut Uyarlayıcı", "Kompozisyonu dikey, kare ya da yatay boyuta yeniden diz"], projorg: ["Proje Düzenleyici", "Dağınık dosyaları klasörle, renkle, kullanılmayanı ayır"] });
  Object.assign(I.en.toolT, { seqcopy: ["Sequence Copier", "Copy a sequence in the same or another size, contents scale themselves"], resize: ["Size Adapter", "Rearrange a composition for vertical, square or landscape"], projorg: ["Project Organizer", "Sort loose files into bins, color them, find the unused"] });
  I.tr.prkit = { err: { SQ_AUTO: "Premiere yeniden çerçeveleme yapamadı. “Uyarla” seçeneğini dene.", SQ_SIZE: "Sekans boyutu değiştirilemedi, kopya silindi.", SC_CLONE: "Sekans kopyalanamadı.", SC_SEQ: "Açık sekans değişti. Pencereyi kapatıp yeniden aç." },
    seqcopy: { t: "Sekans Kopyalayıcı", sub: "Açık sekansın seçtiğin boyutlarda kopyasını çıkarır. Asıl sekansına dokunmaz.", cur: "Açık sekans", fmt: "Boyutlar", how: "Kadraj", same: "Aynı boyut", copy: "Kopya", o: { auto: "Akıllı takip", fill: "Uyarla", fit: "Sığdır" }, d: { auto: "Premiere hareketi izler ve kişiyi kadrajda tutar. Yazı ve logolar yeni boyuta uyar. Uzun sekansta biraz sürer.", fill: "Video kareyi doldurur. Yazı ve logolar yeni boyuta göre ölçeklenir, kenar boşluğu korunur. Hiçbir şey esnetilmez.", fit: "Videonun tamamı görünür, boşluk kalabilir. Yazı ve logolar yeni boyuta uyar." },
      go: (n) => n + " kopya çıkar", none: "Bir boyut seç", work: (a, b) => "Hazırlanıyor: " + a + " / " + b, done: (n) => n + " kopya hazır. Proje panelinde ve sekmelerde.", miss: (n) => " " + n + " klip ölçeklenemedi, elle bak." },
    projorg: { t: "Proje Düzenleyici", sub: "Proje panelindeki dağınık dosyaları klasörlere koyar. Hiçbir şey silinmez.", k: { vid: "Video", aud: "Ses", img: "Görsel", seq: "Sekans", gfx: "Grafik ve diğer" }, un: "Kullanılmayan", off: "Bağlantısı kopuk", loose: (n) => n + " dosya klasörsüz duruyor", all: "Kendi klasörlerimin içini de düzenle", col: "Türüne göre renklendir", unb: "Kullanılmayanları ayrı klasöre al", go: "Düzenle", undo: "Geri al", undone: (n) => n + " öğe eski yerine döndü.", list: "Kullanılmayanları göster", done: (o) => o.n + " öğe taşındı" + (o.c ? ", " + o.c + " öğe renklendi" : "") + "." + (o.fail ? " " + o.fail + " öğe taşınamadı." : ""),
      nm: { vid: "Video", aud: "Ses", img: "Görsel", seq: "Sekanslar", gfx: "Grafik", un: "Kullanılmayan" } } };
  I.en.prkit = { err: { SQ_AUTO: "Premiere could not reframe. Try “Adapt”.", SQ_SIZE: "Could not change the sequence size, the copy was deleted.", SC_CLONE: "Could not copy the sequence.", SC_SEQ: "The open sequence changed. Close this window and open it again." },
    seqcopy: { t: "Sequence Copier", sub: "Makes copies of the open sequence in the sizes you pick. The original is not touched.", cur: "Open sequence", fmt: "Sizes", how: "Framing", same: "Same size", copy: "Copy", o: { auto: "Smart follow", fill: "Adapt", fit: "Fit" }, d: { auto: "Premiere follows the motion and keeps the subject in frame. Text and logos adapt to the new size. Long sequences take a while.", fill: "Video fills the frame. Text and logos scale to the new size and keep their margins. Nothing is stretched.", fit: "The whole video stays visible, with empty space where needed. Text and logos adapt to the new size." },
      go: (n) => "Make " + n + (n === 1 ? " copy" : " copies"), none: "Pick a size", work: (a, b) => "Preparing: " + a + " / " + b, done: (n) => n + (n === 1 ? " copy is" : " copies are") + " ready in the Project panel.", miss: (n) => " " + n + " clips could not be scaled, check them by hand." },
    projorg: { t: "Project Organizer", sub: "Puts loose files in the Project panel into bins. Nothing is deleted.", k: { vid: "Video", aud: "Audio", img: "Images", seq: "Sequences", gfx: "Graphics and other" }, un: "Unused", off: "Offline", loose: (n) => n + " files are not in a bin", all: "Also sort inside my own bins", col: "Color by type", unb: "Move unused files to their own bin", go: "Organize", undo: "Undo", undone: (n) => n + " items went back.", list: "Show unused files", done: (o) => o.n + " items moved" + (o.c ? ", " + o.c + " colored" : "") + "." + (o.fail ? " " + o.fail + " could not be moved." : ""),
      nm: { vid: "Video", aud: "Audio", img: "Images", seq: "Sequences", gfx: "Graphics", un: "Unused" } } };
})();

// v6.6 Boyut Uyarlayıcı (jsx/resize.jsx): pencere Sekans Kopyalayıcı ile ortak
(function () {
  const I = window.I18N, a = I.tr.prkit, b = I.en.prkit;
  a.resize = Object.assign({}, a.seqcopy, { t: "Boyut Uyarlayıcı", sub: "Açık kompozisyonun kopyasını yeni boyuta göre yeniden dizer. Aslına dokunmaz.", cur: "Açık kompozisyon", how: "Zemin", o: { fill: "Doldur", fit: "Sığdır" }, d: { fill: "Zemin kareyi doldurur. Yazı ve logolar yerini korur, taşarsa küçülür.", fit: "Zeminin tamamı görünür. Yazı ve logolar yerini korur, taşarsa küçülür." }, done: (n) => n + " kopya hazır, proje panelinde.", miss: (n) => " " + n + " katmanda ifade var ya da ayarlanamadı, gözden geçir." });
  b.resize = Object.assign({}, b.seqcopy, { t: "Size Adapter", sub: "Rearranges a copy of the open composition for the new size. The original is not touched.", cur: "Open composition", how: "Background", o: { fill: "Fill", fit: "Fit" }, d: { fill: "The background fills the frame. Text and logos keep their place and shrink if they do not fit.", fit: "The whole background stays visible. Text and logos keep their place and shrink if they do not fit." }, miss: (n) => " " + n + " layers use expressions or could not be set, check them." });
})();

// v6.6 Otomatik Vurgu (js/emphasis.js)
(function () {
  const I = window.I18N;
  I.tr.toolT.emph = ["Otomatik Vurgu", "Söylenen her kelimeyi ayrı yazı yap; daire, çerçeve, çizgi ve el yazısıyla süsle"]; I.en.toolT.emph = ["Auto Emphasis", "Turn each spoken word into its own title, with circles, frames, lines and handwriting"];
  I.tr.emph = { wait: "Altyazı aracı şu an dinliyor. Bitince yeniden dene.", reading: "Ses okunuyor", heard: (n, a, b) => n + " kelime duyuldu (" + a + " - " + b + ").", lstop: "Dinleme durduruldu.", back: "Bu ses daha önce dinlenmişti, sözler geri geldi.", chg: "Ses değişti. Sözler eski sese ait.", chgL: "Konuşma dili değişti. Sesi yeniden dinle.", src: "Ne dinlensin", rAll: "Bütün seslendirme", rSel: "Seçili klip", trk: "Ses izi", trkA: "Kendiliğinden", ear: "Sesi dinle", newEar: "Yeni sesi dinle", again: "Yeniden dinle", inst1: (m) => "Dinleme paketini indir (" + m + " MB)", cov: (a, b) => a + " - " + b + " arası dinlendi", useSub: "Altyazıdaki sözleri kullan", gTxt: "Yazı", gMk: "İşaret ve şekil", mkq: "İşaret ve şekiller", mk1: "Az", mk2: "Orta", mk3: "Çok", lh: "Satır aralığı", ls: "Harf aralığı", lsh: "Büyük söz harf ar.", lsf: "El yazısı / şerif", sp0: "Aralıkları sıfırla", lsBox: "Kutulu satırlarda harf aralığı değişmez.", fh: "El yazısı fontu", fs: "Şerif fontu", fAuto: "Kendiliğinden", fNew: "Fontlar yeni kuruldu. Premiere'i bir kez kapatıp aç.", cbox: "Kutu rengi", cauto: "Kutu rengini sıfırla", top0: "Kutu doluluğu", t: "Otomatik Vurgu", sub: "Her kelime söylendiği anda ayrı yazı olur. Röportaj ve kameraya konuşma için.", pv: "Önizleme", every: "Her kelime", mix: "Stilleri dağıt", plain: "Hepsi düz", mode: "Görünüm", mWord: "Tek kelime", mPhr: "Cümle", hintP: "Kelimeye dokun: cümlenin büyük sözü o olur.", goP: (n) => n + " cümleyi ekle", doneP: (n) => n + " cümle eklendi. Yazılar Premiere'de düzenlenebilir.",  mine: "Başka font dosyası ekle", fOk: "Fontlar kuruldu. Premiere'i kapatıp aç, sonra vurguları ekle.", fBad: "Font kurulamadı. Dosyaya çift tıklayıp elle kurabilirsin.", mark: (n, e) => n + " işaret eklenemedi (" + e + ").", hint: "Kelimeye dokun: ekler ya da kaldırır.", dens: "Sıklık", few: "Az", many: "Sık", word: "Vurgulanacak yazı", style: "Stil", del: "Kaldır", s: { scrib: "Karalama daire", halo: "Halka", corners: "Köşe çerçeve", lens: "Büyüteç", rays: "Işınlar", arrow: "Düz ok", curve: "Kavisli ok", loop: "Döngü ok", zig: "Zikzak çizgi", slam: "Vuruş (renkli)", rise: "Düz", pop: "Zıpla", hand: "El yazısı", serif: "Şerif", serifl: "Şerif, çizgili", thin: "İnce", bold: "Kalın", tint: "Saydam kutu", box: "Dolu kutu", ring: "Daire içinde", frame: "Çerçeve içinde", line: "Altı çizili", strike: "Üstü çizili" }, size: "Boy", pos: "Yer", top: "Üst", center: "Orta", low: "Alt", ctx: "Yazı rengi", cacc: "Vurgu rengi", upper: "Büyük harf",
    go: (n) => (n ? n + " vurguyu ekle" : "Kelime seç"), stop: "Durdur", undo: "Vurguları kaldır", work: (a, b) => "Ekleniyor: " + a + " / " + b, done: (n) => n + " vurgu eklendi. Yazılar Premiere'de düzenlenebilir.", stopped: "Durduruldu. Eklenenler duruyor.", undone: (n) => n + " klip kaldırıldı.",
    err: { EM_NOSEL: "Zaman çizelgesinde bir ses klibi seç.", SB_TRIM: "Bazı yazıların süresi kısaltılamadı; sonunu elle çek.", SB_NOLINE: "Seçili kelime yok.", SB_SEQ: "Bu sözler başka bir sekansa ait. O sekansı aç." } };
  I.en.emph = { wait: "The subtitle tool is listening right now. Try again when it is done.", reading: "Reading the audio", heard: (n, a, b) => n + " words heard (" + a + " - " + b + ").", lstop: "Listening stopped.", back: "This audio was heard before, the words are back.", chg: "The audio changed. These words belong to the old one.", chgL: "The spoken language changed. Listen again.", src: "Listen to", rAll: "Whole voice-over", rSel: "Selected clip", trk: "Audio track", trkA: "Automatic", ear: "Listen to the audio", newEar: "Listen to the new audio", again: "Listen again", inst1: (m) => "Download the listening pack (" + m + " MB)", cov: (a, b) => "Heard " + a + " - " + b, useSub: "Use the words from the subtitles", gTxt: "Text", gMk: "Marks and shapes", mkq: "Marks and shapes", mk1: "Few", mk2: "Medium", mk3: "Many", lh: "Line spacing", ls: "Letter spacing", lsh: "Big word letters", lsf: "Script / serif", sp0: "Reset spacing", lsBox: "Letter spacing does not change on boxed lines.", fh: "Handwriting font", fs: "Serif font", fAuto: "Automatic", fNew: "The fonts were just installed. Restart Premiere once.", cbox: "Box color", cauto: "Reset box color", top0: "Box fill", t: "Auto Emphasis", sub: "Each word becomes its own title the moment it is said. For interviews and talking to camera.", pv: "Preview", every: "Every word", mix: "Mix styles", plain: "All plain", mode: "Look", mWord: "Single word", mPhr: "Phrase", hintP: "Tap a word to make it the big word of its phrase.", goP: (n) => "Add " + n + (n === 1 ? " phrase" : " phrases"), doneP: (n) => n + (n === 1 ? " phrase" : " phrases") + " added. You can edit the text in Premiere.",  mine: "Add another font file", fOk: "Fonts installed. Restart Premiere, then add the highlights.", fBad: "The font could not be installed. Double-click the file to install it by hand.", mark: (n, e) => n + (n === 1 ? " mark" : " marks") + " could not be added (" + e + ").", hint: "Tap a word to add or remove it.", dens: "Amount", few: "Few", many: "Often", word: "Text to highlight", style: "Style", del: "Remove", s: { scrib: "Scribble circle", halo: "Halo", corners: "Corner frame", lens: "Magnifier", rays: "Rays", arrow: "Straight arrow", curve: "Curved arrow", loop: "Loop arrow", zig: "Zigzag line", slam: "Slam (color)", rise: "Plain", pop: "Pop", hand: "Handwriting", serif: "Serif", serifl: "Serif with a line", thin: "Light", bold: "Bold", tint: "See-through box", box: "Filled box", ring: "Circled", frame: "Framed", line: "Underlined", strike: "Struck out" }, size: "Size", pos: "Place", top: "Top", center: "Center", low: "Low", ctx: "Text color", cacc: "Accent color", upper: "Capital letters",
    go: (n) => (n ? "Add " + n + (n === 1 ? " highlight" : " highlights") : "Pick a word"), stop: "Stop", undo: "Remove highlights", work: (a, b) => "Adding: " + a + " / " + b, done: (n) => n + (n === 1 ? " highlight" : " highlights") + " added. The text stays editable in Premiere.", stopped: "Stopped. What was added stays.", undone: (n) => n + " clips removed.",
    err: { EM_NOSEL: "Select an audio clip in the timeline.", SB_TRIM: "Some titles could not be shortened; drag their end by hand.", SB_NOLINE: "No word selected.", SB_SEQ: "These words belong to another sequence. Open that one." } };
})();

// v6.9 Performans (js/perf.js)
window.I18N.tr.perf = { t: "Performans", auto: "Otomatik", full: "Akıcı", eco: "Tasarruf", d: { auto: "Çoğu bilgisayar için. Panel kullanılmazken durur.", full: "Güçlü bilgisayar için. Önizlemeler 60 kare.", eco: "Zayıf bilgisayar için. Yalnız üstüne geldiğin kart oynar." } };
window.I18N.en.perf = { t: "Performance", auto: "Automatic", full: "Smooth", eco: "Saver", d: { auto: "For most computers. The panel rests when you are not using it.", full: "For powerful computers. Previews run at 60 frames.", eco: "For weaker computers. Only the card under the mouse plays." } };

/* ==== v6.15 GEÇİCİ: Sayaçlar bölümündeki "Sayaçları paketle" test butonu (js/prmgt.js renderCt) ==== */
(function () {
  const I = window.I18N; if (!I || !I.tr.mgt || !I.en.mgt) return;
  I.tr.mgt.ct = { t: "Premiere şablonu (test)", go: "Sayaçları paketle", n: (a, n) => a + " / " + n + " hazır", d: "Sayaçları sırayla MOGRT olarak kaydeder. Bitince Masaüstüne klasör ve .zip yazar." };
  I.en.mgt.ct = { t: "Premiere templates (test)", go: "Package counters", n: (a, n) => a + " / " + n + " ready", d: "Saves the counters as MOGRT files one by one, then writes a folder and a .zip to the Desktop." };
})();
