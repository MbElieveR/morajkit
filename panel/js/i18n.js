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
      cine: "Sinematik başlıklar", char: "Harf harf", block: "Bütün yazı", wipe: "Wipe geçişleri", tmove: "Whip, zoom ve spin geçişleri", dyn: "Dinamik motion blur geçişleri",
      move: "Kamera hareketi", spin: "360° dönüş · hızlı başlar, yavaşlar", edge: "Giriş / Çıkış zoom",
      point: "Konum işaretleri", text3d: "3D yazı ve kutular", line: "Alanlar ve sınırlar", road: "Çizgi animasyonları (yol, rota)", blur: "Dinamik motion blur",
      b_soft: "Yumuşak ve ışıklı", b_toon: "Çizgi film ve grafik", b_digi: "Dijital ve retro", l_retro: "Retro ve dijital", l_art: "Sanatsal", s_camera: "Kamera ve klik", s_type: "Daktilo ve klavye", s_cartoon: "Çizgi film", s_flow: "Akışkan ve parıltı", s_trans: "Geçiş ve vurgu"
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
      PR_NEED_QE: "Bu geçiş için gereken efekt Premiere'de otomatik eklenemedi.",
      PR_WIPE_FAIL: "Geçiş eklenemedi. Bu kesmede zaten bir geçiş varsa önce onu silip tekrar dene.",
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
      PR_WHIP_FALLBACK: "Offset efekti eklenemedi; whip, Motion ile yapıldı.",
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
      PR_WIPE_SINGLE: "Klipte yeterli fazla görüntü yok; geçiş tek taraflı eklendi.",
      PR_WIPE_EDIT: "Premiere geçişi eklendi; yönü ve kenar yumuşaklığını Effect Controls'ten ayarlayabilirsin.",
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
      cine: "Cinematic titles", char: "Per character", block: "Whole text", wipe: "Wipe transitions", tmove: "Whip, zoom and spin transitions", dyn: "Dynamic motion blur transitions",
      move: "Camera moves", spin: "360° spin · fast start, slow finish", edge: "In / out zoom",
      text3d: "3D text and boxes", blur: "Dynamic motion blur",
      s_camera: "Camera and clicks", s_type: "Typewriter and keyboard", s_cartoon: "Cartoon", s_flow: "Flowing and sparkle", s_trans: "Transitions and hits",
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
      PR_NEED_QE: "Premiere couldn't add the effect this transition needs.",
      PR_WIPE_FAIL: "Couldn't add the transition. If this cut already has one, delete it and try again.",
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
      PR_WHIP_FALLBACK: "Couldn't add Offset; whip done with Motion.",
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
      PR_WIPE_SINGLE: "Not enough handle media; the transition was added single-sided.",
      PR_WIPE_EDIT: "Premiere transition added; adjust direction and edge softness in Effect Controls.",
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
      news43: ["FLUX 4.3: yeni açık tema ve yerleşim", "Koyu temaya Ayarlar'dan geçebilirsin."],
      newsEl: ["15 yeni Çizgi Efekt", "Ateş, yıldırım, duman, buhar ve su efektleri. Premiere Pro'da da çalışır."],
      newsOv: ["Kaplamalar geldi", "Toz, film greni, grunge, VHS ve ışık sızıntısı kaplamaları."],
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
      news43: ["FLUX 4.3: new light theme and layout", "Switch to the dark theme in Settings."],
      newsEl: ["15 new Cartoon FX", "Fire, lightning, smoke, steam and water effects. Also works in Premiere Pro."],
      newsOv: ["Overlays are here", "Dust, film grain, grunge, VHS and light leak overlays."],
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
  Object.assign(window.I18N.tr.errors, { EL_MISSING: "Efekt dosyası bulunamadı. FLUX'u kurulum dosyasıyla yeniden kur.", EL_IMPORT: "Efekt dosyası içe aktarılamadı." });
  Object.assign(window.I18N.en.errors, { EL_MISSING: "Effect file not found. Reinstall FLUX with the installer.", EL_IMPORT: "Couldn't import the effect file." });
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
      ovCtl: { "Opaklık": "Opaklık", "Yoğunluk": "Yoğunluk", "Hız": "Hız (fps)", "Ölçek": "Doku ölçeği", "Renk 1": "Renk", "Renk 2": "İkinci renk", "Vuruş": "Vuruş (BPM)", "Sallanma": "Kapı sallanması (px)", "Titreşim": "Titreşim (%)" },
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
      ovCtl: { "Opaklık": "Opacity", "Yoğunluk": "Amount", "Hız": "Speed (fps)", "Ölçek": "Texture scale", "Renk 1": "Color", "Renk 2": "Second color", "Vuruş": "Beat (BPM)", "Sallanma": "Gate weave (px)", "Titreşim": "Jitter (%)" },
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
