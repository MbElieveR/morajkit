/* FLUX v6 - After Effects <-> Premiere geçişi. Bütün betiklerden ÖNCE yüklenir.
 * Panel hangi uygulamadaysa gerçek köprü odur. Üst çubuktan öteki uygulama seçilince panel "görünüm" kipinde yeniden açılır:
 * kütüphane ve ayarlar öteki uygulamanınki gibi görünür, ekleme yapılmaz; "... aç" düğmesi o uygulamayı öne getirir (BridgeTalk).
 * Görünüm yalnız bu oturum içindir: panel kapatılıp açılınca gerçek uygulamaya döner. */
(function () {
  "use strict";
  var real = window.__adobe_cep__ || null, app = null, view = null, KEY = "flux.view";
  try { app = real ? JSON.parse(real.getHostEnvironment()).appName : null; } catch (e) { app = null; }
  try { view = sessionStorage.getItem(KEY); } catch (e) { view = null; }
  if (view !== "AEFT" && view !== "PPRO") view = null;
  var on = !!view && view !== app, NAME = { AEFT: "After Effects", PPRO: "Premiere Pro" };
  if (on) {
    var fake = {
      getHostEnvironment: function () { var o = {}; try { o = real ? JSON.parse(real.getHostEnvironment()) : {}; } catch (e) { o = {}; } o.appName = view; return JSON.stringify(o); },
      getSystemPath: function (k) { return real ? real.getSystemPath(k) : ""; },
      evalScript: function (s, cb) { if (cb) setTimeout(function () { cb("ERR|GUEST|" + (NAME[view] || "")); }, 0); }
    };
    if (real) ["addEventListener", "removeEventListener", "dispatchEvent", "closeExtension", "openURLInDefaultBrowser", "invokeSync", "invokeAsync", "resizeContent", "getScaleFactor", "getCurrentApiVersion"].forEach(function (k) {
      if (typeof real[k] === "function") fake[k] = function () { return real[k].apply(real, arguments); };
    });
    try { window.__adobe_cep__ = fake; } catch (e) { }
    if (window.__adobe_cep__ !== fake) { try { Object.defineProperty(window, "__adobe_cep__", { value: fake, configurable: true, writable: true }); } catch (e) { } }
    on = window.__adobe_cep__ === fake;
  }
  window.FluxSwitch = {
    real: app, app: on ? view : app, guest: on, name: function (a) { return NAME[a] || ""; },
    // görünümü değiştir (yeniden yükler)
    to: function (a) { try { if (a === app) sessionStorage.removeItem(KEY); else sessionStorage.setItem(KEY, a); sessionStorage.setItem("flux.fast", "1"); } catch (e) { } location.reload(); },
    fast: (function () { try { var f = sessionStorage.getItem("flux.fast"); sessionStorage.removeItem("flux.fast"); return !!f; } catch (e) { return false; } })(),
    // uygulamayı aç / öne getir -> "1" oldu, diğer: olmadı
    launch: function (a) {
      return new Promise(function (res) {
        if (!real) return res("0");
        var n = a === "PPRO" ? "premierepro" : "aftereffects";
        real.evalScript('(function(){try{var t=BridgeTalk.getSpecifier("' + n + '")||"' + n + '";if(BridgeTalk.isRunning(t)){BridgeTalk.bringToFront(t);return "1";}return BridgeTalk.launch(t)?"1":"0";}catch(e){return "0|"+e;}})()', function (r) { res(String(r)); });
      });
    }
  };
})();
