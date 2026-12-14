// FLUX Yükleyici — macOS arayüz kabuğu (JXA: osascript -l JavaScript flux.js <Resources>)
// Tek pencere: NSWindow + WKWebView; arayüz ui/index.html. Düğme olayları WKScriptMessageHandler ile gelir,
// işler flux-helper.sh (kullanıcı olarak, yönetici izni olmadan) yapar.
ObjC.import('Cocoa');
ObjC.import('WebKit');

var RES = '';
var HELPER = '';
var WEB = null;
var WIN = null;
var TASK = null;
var PROG = '';
var TIMER = null;

function sh(args) {  // eşzamanlı, kısa komutlar (status, reveal)
  var t = $.NSTask.alloc.init;
  t.launchPath = '/bin/bash';
  t.arguments = $([HELPER].concat(args));
  var pipe = $.NSPipe.pipe;
  t.standardOutput = pipe;
  t.standardError = $.NSFileHandle.fileHandleWithNullDevice;
  t.launch;
  var data = pipe.fileHandleForReading.readDataToEndOfFile;
  t.waitUntilExit;
  var s = $.NSString.alloc.initWithDataEncoding(data, 4 /* NSUTF8StringEncoding */);
  return ObjC.unwrap(s) || '';
}

function toPage(fn, obj) {
  if (!WEB) return;
  var js = 'window.FLUX && FLUX.' + fn + '(' + JSON.stringify(obj === undefined ? null : obj) + ')';
  WEB.evaluateJavaScriptCompletionHandler($(js), null);
}

function readProgress() {
  var s = $.NSString.stringWithContentsOfFileEncodingError($(PROG), 4 /* NSUTF8StringEncoding */, null);
  var txt = ObjC.unwrap(s) || '';
  var lines = txt.split('\n').filter(function (l) { return l.length; });
  return lines.length ? lines[lines.length - 1] : '';
}

function startTask(args) {
  if (TASK && TASK.isRunning) return;
  PROG = ObjC.unwrap($.NSTemporaryDirectory()) + 'flux-progress-' + Date.now() + '.txt';
  $.NSFileManager.defaultManager.createFileAtPathContentsAttributes($(PROG), $.NSData.data, null);
  TASK = $.NSTask.alloc.init;
  TASK.launchPath = '/bin/bash';
  TASK.arguments = $([HELPER].concat(args).concat([PROG]));
  TASK.standardOutput = $.NSFileHandle.fileHandleWithNullDevice;
  TASK.standardError = $.NSFileHandle.fileHandleWithNullDevice;
  TASK.launch;
  if (!TIMER) {
    TIMER = $.NSTimer.scheduledTimerWithTimeIntervalTargetSelectorUserInfoRepeats(0.2, $.FluxBridge.alloc.init, 'tick:', null, true);
  }
}

function tick() {
  if (!TASK) return;
  var last = readProgress();
  if (last) toPage('progress', last);
  if (!TASK.isRunning) {
    var code = TASK.terminationStatus;
    last = readProgress();
    toPage('finished', { code: code, last: last });
    TASK = null;
    if (TIMER) { TIMER.invalidate; TIMER = null; }
    $.NSFileManager.defaultManager.removeItemAtPathError($(PROG), null);
  }
}

function handle(raw) {
  var m = {};
  try { m = JSON.parse(raw); } catch (e) { return; }
  switch (m.cmd) {
    case 'status':
      var st = {};
      try { st = JSON.parse(sh(['status'])); } catch (e) { st = { error: String(e) }; }
      toPage('status', st);
      break;
    case 'install':
      startTask(['install', (m.hosts || []).join(',')]);
      break;
    case 'uninstall':
      startTask(['uninstall']);
      break;
    case 'reveal':
      sh(['reveal']);
      break;
    case 'legacy':
      toPage('legacy', sh(['legacy-remove']).replace(/\s+$/, ''));
      break;
    case 'quit':
      $.NSApplication.sharedApplication.terminate(null);
      break;
  }
}

ObjC.registerSubclass({
  name: 'FluxBridge',
  superclass: 'NSObject',
  protocols: ['WKScriptMessageHandler'],
  methods: {
    'userContentController:didReceiveScriptMessage:': {
      types: ['void', ['id', 'id']],
      implementation: function (ucc, msg) { handle(ObjC.unwrap(msg.body)); }
    },
    'tick:': {
      types: ['void', ['id']],
      implementation: function (t) { tick(); }
    }
  }
});

ObjC.registerSubclass({
  name: 'FluxAppDelegate',
  superclass: 'NSObject',
  protocols: ['NSApplicationDelegate'],
  methods: {
    'applicationShouldTerminateAfterLastWindowClosed:': {
      types: ['bool', ['id']],
      implementation: function (s) { return true; }
    }
  }
});

function run(argv) {
  RES = (argv && argv[0]) ? argv[0] : '';
  HELPER = RES + '/flux-helper.sh';
  var app = $.NSApplication.sharedApplication;
  app.setActivationPolicy(0);  // NSApplicationActivationPolicyRegular
  var delegate = $.FluxAppDelegate.alloc.init;
  app.delegate = delegate;
  try {
    var icon = $.NSImage.alloc.initWithContentsOfFile($(RES + '/flux.icns'));
    if (icon) app.applicationIconImage = icon;
  } catch (e) {}

  // Basit menü: Cmd+Q, Cmd+W, kopyala/yapıştır
  var bar = $.NSMenu.alloc.init;
  var appItem = $.NSMenuItem.alloc.init;
  bar.addItem(appItem);
  var appMenu = $.NSMenu.alloc.initWithTitle($('FLUX'));
  appMenu.addItemWithTitleActionKeyEquivalent($('FLUX Yükleyici\'den Çık / Quit'), 'terminate:', $('q'));
  appMenu.addItemWithTitleActionKeyEquivalent($('Kapat / Close'), 'performClose:', $('w'));
  appItem.submenu = appMenu;
  app.mainMenu = bar;

  var W = 780, Hh = 580;
  var rect = $.NSMakeRect(0, 0, W, Hh);
  var mask = 1 | 2 | 4;  // Titled | Closable | Miniaturizable
  WIN = $.NSWindow.alloc.initWithContentRectStyleMaskBackingDefer(rect, mask, 2 /* NSBackingStoreBuffered */, false);
  WIN.title = $('FLUX Yükleyici');
  WIN.titlebarAppearsTransparent = true;
  WIN.releasedWhenClosed = false;
  try { WIN.appearance = $.NSAppearance.appearanceNamed($('NSAppearanceNameDarkAqua')); } catch (e) {}
  WIN.backgroundColor = $.NSColor.colorWithSRGBRedGreenBlueAlpha(10 / 255, 12 / 255, 12 / 255, 1);

  var cfg = $.WKWebViewConfiguration.alloc.init;
  cfg.userContentController.addScriptMessageHandlerName($.FluxBridge.alloc.init, $('flux'));
  WEB = $.WKWebView.alloc.initWithFrameConfiguration(rect, cfg);
  try { WEB.setValueForKey($.NSNumber.numberWithBool(false), $('drawsBackground')); } catch (e) {}
  WEB.autoresizingMask = 2 | 16;  // WidthSizable | HeightSizable
  WIN.contentView = WEB;

  var page = $.NSURL.fileURLWithPath($(RES + '/ui/index.html'));
  var root = $.NSURL.fileURLWithPath($(RES));
  WEB.loadFileURLAllowingReadAccessToURL(page, root);

  WIN.center;
  WIN.makeKeyAndOrderFront(null);
  app.activateIgnoringOtherApps(true);
  app.run;
}
