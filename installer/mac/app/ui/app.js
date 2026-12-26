/* FLUX Yükleyici arayüzü. Yerel taraf (flux.js) window.webkit.messageHandlers.flux ile konuşur;
 * tarayıcıda açılırsa (önizleme/test) sahte bir köprü kullanılır: ?step=apps|progress|done|uninstall|error */
(function () {
  "use strict";
  var T = {
    tr: {
      s1: "Hoş geldin", s2: "Uygulamalar", s3: "Yükleme", s4: "Bitti",
      eye: "After Effects · Premiere Pro", wTitle: "FLUX'u kur",
      wLead: "Yazı, kamera, geçiş, şekil, sayaç, element ve daha fazlası — tek panelde. Kurulum birkaç saniye sürer ve yönetici şifresi istemez.",
      f1a: "Yalnız senin kullanıcı klasörüne", f1b: "kurulur; sistem dosyalarına dokunmaz.",
      f2a: "Eski sürüm yedeklenir", f2b: "ve yenisiyle değiştirilir.",
      f3a: "Güncellemeler panelden", f3b: "gelir; bir daha kurman gerekmez.",
      bUninstall: "Kaldır", bStart: "Başla", aEye: "Adım 2 / 4", aTitle: "Hangi uygulamalara?",
      aLead: "FLUX seçtiğin uygulamaların Pencere › Uzantılar menüsünde görünür.",
      found: function (n) { return "Bulundu · " + n; }, notFound: "Bu Mac'te bulunamadı (yine de seçebilirsin)",
      running: function (a) { return a + " şu an açık. Kurulumdan sonra kapatıp yeniden başlatman gerekecek."; },
      legacy: "Eski bir FLUX/Moraj kopyası sistem klasöründe duruyor ve yeni sürümle çakışabilir.",
      legacyBtn: "Eski kopyayı kaldır (yönetici şifresi)", legacyOk: "Eski sistem kopyası kaldırıldı.", legacyCancel: "Eski kopya kaldırılmadı.",
      where: "Kurulacağı yer:", upgrade: function (a, b) { return "Kurulu sürüm v" + a + " → v" + b + " ile değiştirilecek (eskisi yedeklenir)."; },
      bBack: "Geri", bInstall: "Yükle", pTitle: "Yükleniyor…", pTitleU: "Kaldırılıyor…",
      prepare: "Hazırlanıyor", copy: "Dosyalar kopyalanıyor", backup: "Eski sürüm yedekleniyor", debug: "Adobe ayarları yapılıyor", remove: "Dosyalar siliniyor", done: "Tamam",
      dTitle: "FLUX kuruldu", dLead: "After Effects'i (ve Premiere Pro'yu) açıksa kapatıp yeniden başlat, sonra:",
      dMenu1: "Window (Pencere)", dMenu2: "Extensions (Uzantılar)", bReveal: "Klasörü göster", bClose: "Kapat",
      dTitleU: "FLUX kaldırıldı", dLeadU: "Panel ve yedekleri silindi. Projelerindeki efektler yerinde duruyor.",
      uEye: "Kaldır", uTitle: "FLUX kaldırılsın mı?",
      uLead: "Panel ve yedekleri kullanıcı klasöründen silinir. Projelerine eklenmiş efektler ve sesler silinmez.",
      uNone: "FLUX bu kullanıcıda kurulu görünmüyor.", uHas: function (v) { return "Kurulu sürüm: v" + v; },
      bUninstallGo: "Kaldır", eTitle: "Bir şey ters gitti", bRetry: "Tekrar dene",
      errs: { nohost: "En az bir uygulama seç.", nopayload: "Yükleyicinin içindeki panel dosyaları bulunamadı. Zip'i yeniden aç ya da yükleyiciyi yeniden indir.",
        write: "Klasöre yazılamadı. Disk dolu ya da izinler bozuk olabilir.", copy: "Bir dosya kopyalanamadı.", manifest: "Uygulama seçimi kaydedilemedi.",
        backup: "Eski sürüm yedeklenemedi. After Effects açıksa kapatıp tekrar dene.", move: "Yeni sürüm yerine konamadı; eski sürüm geri yüklendi.",
        defaults: "Adobe ayarı (PlayerDebugMode) yazılamadı.", remove: "Dosyalar silinemedi.", generic: "Beklenmeyen bir hata oluştu." }
    },
    en: {
      s1: "Welcome", s2: "Apps", s3: "Install", s4: "Done",
      eye: "After Effects · Premiere Pro", wTitle: "Install FLUX",
      wLead: "Text, camera, transitions, shapes, counters, elements and more — in one panel. Installing takes a few seconds and needs no admin password.",
      f1a: "Only into your user folder", f1b: "— system files are not touched.",
      f2a: "The old version is backed up", f2b: "and replaced.",
      f3a: "Updates arrive inside the panel", f3b: "— no need to reinstall.",
      bUninstall: "Uninstall", bStart: "Get started", aEye: "Step 2 / 4", aTitle: "Which apps?",
      aLead: "FLUX appears under Window › Extensions in the apps you choose.",
      found: function (n) { return "Found · " + n; }, notFound: "Not found on this Mac (you can still select it)",
      running: function (a) { return a + " is open. Quit and restart it after installing."; },
      legacy: "An old FLUX/Moraj copy sits in the system folder and may conflict with the new version.",
      legacyBtn: "Remove old copy (admin password)", legacyOk: "Old system copy removed.", legacyCancel: "Old copy was not removed.",
      where: "Install location:", upgrade: function (a, b) { return "Installed v" + a + " will be replaced with v" + b + " (old one is backed up)."; },
      bBack: "Back", bInstall: "Install", pTitle: "Installing…", pTitleU: "Uninstalling…",
      prepare: "Preparing", copy: "Copying files", backup: "Backing up old version", debug: "Configuring Adobe settings", remove: "Removing files", done: "Done",
      dTitle: "FLUX is installed", dLead: "Quit and restart After Effects (and Premiere Pro) if open, then:",
      dMenu1: "Window", dMenu2: "Extensions", bReveal: "Show folder", bClose: "Close",
      dTitleU: "FLUX was removed", dLeadU: "The panel and its backups were deleted. Effects in your projects stay as they are.",
      uEye: "Uninstall", uTitle: "Uninstall FLUX?",
      uLead: "The panel and its backups are removed from your user folder. Effects and sounds already in your projects stay.",
      uNone: "FLUX doesn't seem to be installed for this user.", uHas: function (v) { return "Installed version: v" + v; },
      bUninstallGo: "Uninstall", eTitle: "Something went wrong", bRetry: "Try again",
      errs: { nohost: "Select at least one app.", nopayload: "The panel files inside the installer are missing. Unzip again or re-download the installer.",
        write: "Couldn't write to the folder. The disk may be full or permissions broken.", copy: "A file couldn't be copied.", manifest: "Couldn't save the app selection.",
        backup: "Couldn't back up the old version. Quit After Effects and try again.", move: "Couldn't put the new version in place; the old one was restored.",
        defaults: "Couldn't write the Adobe setting (PlayerDebugMode).", remove: "Couldn't remove files.", generic: "An unexpected error occurred." }
    }
  };
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var lang = (localStorage.getItem("flux.lang") || (navigator.language || "tr")).slice(0, 2) === "en" ? "en" : "tr";
  var ST = null, mode = "install", view = "welcome";
  var t = function (k) { return T[lang][k]; };

  // ---- köprü ----
  var native = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.flux;
  function send(cmd, extra) {
    var m = Object.assign({ cmd: cmd }, extra || {});
    if (native) native.postMessage(JSON.stringify(m)); else mock(m);
  }

  // ---- görünümler ----
  var ORDER = ["welcome", "apps", "progress", "done"];
  function show(v) {
    view = v;
    $$(".view").forEach(function (el) { el.hidden = el.id !== "v-" + v; });
    var idx = ORDER.indexOf(v === "uninstall" ? "welcome" : v === "error" ? "progress" : v);
    $$(".steps li").forEach(function (li, i) { li.classList.toggle("on", i === idx); li.classList.toggle("past", i < idx); });
  }
  function applyLang() {
    document.documentElement.lang = lang;
    $$("[data-i18n]").forEach(function (el) { var v = t(el.getAttribute("data-i18n")); if (typeof v === "string") el.textContent = v; });
    $$(".lang button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-lang") === lang); });
    if (ST) renderStatus();
    if (view === "done") renderDone();
  }

  function renderStatus() {
    var st = ST || {};
    $("#ver").textContent = st.payload ? "v" + st.payload : "";
    ["AEFT", "PPRO"].forEach(function (k) {
      var card = $("#app-" + k), list = (st.apps && st.apps[k]) || [];
      var small = card.querySelector(".found");
      small.textContent = list.length ? t("found")(list[list.length - 1]) : t("notFound");
      small.classList.toggle("yes", !!list.length);
      card.classList.toggle("missing", !list.length);
    });
    var run = [];
    if (st.running && st.running.AEFT) run.push("After Effects");
    if (st.running && st.running.PPRO) run.push("Premiere Pro");
    $("#n-running").hidden = !run.length;
    $("#n-running").textContent = run.length ? t("running")(run.join(" / ")) : "";
    $("#n-legacy").hidden = !st.legacy;
    var w = t("where") + " <code>~/Library/Application Support/Adobe/CEP/extensions/com.moraj.panel</code>";
    if (st.installed && st.payload) w += "<br>" + t("upgrade")(st.installed, st.payload);
    $("#n-where").innerHTML = w;
    $("#u-state").textContent = st.installed ? t("uHas")(st.installed) : t("uNone");
    syncInstallBtn();
  }
  var firstStatus = true;
  function syncInstallBtn() { $("#b-install").disabled = !selectedHosts().length; }
  function selectedHosts() { return $$(".app input:checked").map(function (i) { return i.value; }); }

  function renderDone() {
    var u = mode === "uninstall";
    $("#d-title").textContent = t(u ? "dTitleU" : "dTitle");
    $("#d-lead").textContent = t(u ? "dLeadU" : "dLead");
    $("#d-path").hidden = u; $("#b-reveal").hidden = u;
  }

  // ---- yerel taraftan gelenler ----
  window.FLUX = {
    status: function (st) {
      ST = st || {};
      if (firstStatus) {  // ilk açılışta bulunan uygulamaları seçili getir; hiçbiri yoksa ikisini de
        firstStatus = false;
        var any = false;
        ["AEFT", "PPRO"].forEach(function (k) { var on = !!(ST.apps && ST.apps[k] && ST.apps[k].length); $("#app-" + k + " input").checked = on; any = any || on; });
        if (!any) $$(".app input").forEach(function (i) { i.checked = true; });
      }
      renderStatus();
    },
    progress: function (line) {
      var p = String(line || "").split("|");
      if (p[0] === "ERR") return;
      var pct = Math.max(0, Math.min(100, parseInt(p[0], 10) || 0));
      $("#p-bar").style.width = pct + "%";
      $("#p-pct").textContent = pct + "%";
      if (p[1] && typeof t(p[1]) === "string") $("#p-label").textContent = t(p[1]);
    },
    finished: function (r) {
      var last = String((r && r.last) || ""), p = last.split("|");
      if (r && r.code === 0 && p[1] === "done") {
        FLUX.progress("100|done");
        setTimeout(function () { renderDone(); show("done"); send("status"); }, 450);
      } else {
        var key = p[0] === "ERR" ? p[1] : "generic";
        $("#e-msg").textContent = t("errs")[key] || t("errs").generic;
        $("#e-detail").textContent = last || ("exit " + (r && r.code));
        show("error");
      }
    },
    legacy: function (res) {
      $("#n-legacy").textContent = t(res === "ok" ? "legacyOk" : "legacyCancel");
      if (res === "ok") setTimeout(function () { send("status"); }, 800);
    }
  };

  function startProgress(u) {
    mode = u ? "uninstall" : "install";
    $("#p-title").textContent = t(u ? "pTitleU" : "pTitle");
    FLUX.progress("0|prepare");
    show("progress");
  }

  // ---- olaylar ----
  $$(".lang button").forEach(function (b) { b.onclick = function () { lang = b.getAttribute("data-lang"); localStorage.setItem("flux.lang", lang); applyLang(); }; });
  $$("[data-go]").forEach(function (b) { b.onclick = function () { show(b.getAttribute("data-go")); }; });
  $("#b-start").onclick = function () { show("apps"); send("status"); };
  $("#b-uninstall").onclick = function () { show("uninstall"); send("status"); };
  $$(".app input").forEach(function (i) { i.onchange = syncInstallBtn; });
  $("#b-install").onclick = function () { var h = selectedHosts(); if (!h.length) return; startProgress(false); send("install", { hosts: h }); };
  $("#b-uninstall-go").onclick = function () { startProgress(true); send("uninstall"); };
  $("#b-reveal").onclick = function () { send("reveal"); };
  $("#b-close").onclick = $("#b-close2").onclick = function () { send("quit"); };
  $("#b-legacy").onclick = function () { send("legacy"); };
  document.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { var b = $(".view:not([hidden]) .btn.lime"); if (b && !b.disabled) b.click(); }
  });

  // ---- tarayıcı önizlemesi (Mac dışı) ----
  function mock(m) {
    var q = new URLSearchParams(location.search);
    if (m.cmd === "status") setTimeout(function () {
      FLUX.status({ apps: { AEFT: ["Adobe After Effects 2025"], PPRO: q.get("ppro") === "0" ? [] : ["Adobe Premiere Pro 2025"] },
        running: { AEFT: q.get("running") === "1", PPRO: false }, installed: q.get("installed") || "4.6.0", payload: "5.17.0",
        payloadOk: true, licFiles: 60, legacy: q.get("legacy") === "1" });
    }, 30);
    if (m.cmd === "install" || m.cmd === "uninstall") {
      var steps = m.cmd === "install" ? ["2|prepare", "30|copy|40", "62|copy|110", "85|copy|176", "88|backup", "94|debug", "100|done"] : ["10|remove", "60|remove", "100|done"];
      steps.forEach(function (s, i) { setTimeout(function () { FLUX.progress(s); if (i === steps.length - 1) FLUX.finished({ code: 0, last: s }); }, 400 * (i + 1)); });
    }
  }

  applyLang();
  send("status");
  (function () {  // önizleme: ?step=…
    var q = new URLSearchParams(location.search), s = q.get("step");
    if (!s) { show("welcome"); return; }
    if (s === "progress") { startProgress(false); FLUX.progress(q.get("p") || "62|copy|110"); return; }
    if (s === "done") { renderDone(); show("done"); return; }
    if (s === "udone") { mode = "uninstall"; renderDone(); show("done"); return; }
    if (s === "error") { FLUX.finished({ code: 1, last: "ERR|backup|/Users/ali/Library/Application Support/Adobe/CEP/extensions/com.moraj.panel" }); return; }
    show(s);
  })();
})();
