#!/usr/bin/env python3
"""FLUX Yükleyici.app üretir (Linux'ta, Mac gerektirmez) ve izinleri koruyan bir zip'e koyar.

  python3 installer/mac/build_app.py [sürüm]

Adımlar:
  1. launcher.c -> x86_64 + arm64 Mach-O (zig cc), tek "universal" dosyada birleştirilir.
  2. .app paketi: Info.plist, MacOS/<başlatıcı>, Resources/{flux.js, flux-helper.sh, ui/, flux.icns, payload/com.moraj.panel}
     payload: panelin TÜM dosyaları (lic_* dahil; .git hariç). Yükleyici özel paylaşılır; bu çıktıyı git'e koyma.
  3. sign_notarize.sh: sertifika ortam değişkenleri varsa Developer ID + noterleme + staple; yoksa ad-hoc imza (İMZASIZ).
  4. out/FLUX-Yukleyici-Mac-<sürüm>.zip (çalıştırılabilir bitleri ve sembolik bağları korur) + kullanım metinleri.
Gerekenler: zig (`pip install ziglang` yeter), rcodesign (imza için; yoksa imzasız ve uyarılı), Pillow (ikon).
"""
import io, os, plistlib, shutil, stat, struct, subprocess, sys, time, zipfile

H = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(H, '..'))
PANEL = os.path.abspath(os.path.join(ROOT, '..', 'com.moraj.panel'))
APPSRC = os.path.join(H, 'app')
OUT = os.path.join(ROOT, 'out')
APPNAME = 'FLUX Yükleyici'
EXE = 'FLUX Yukleyici'          # ana yürütülebilir (ASCII: imza/araç uyumu için)
BUNDLE_ID = 'com.moraj.flux.installer'
SKIP = {'.git', '.gitignore', '.DS_Store', '.gitattributes'}


def zig_cmd():
    z = os.environ.get('ZIG') or shutil.which('zig')
    if z:
        return [z]
    try:
        import ziglang  # noqa: F401  (pip install ziglang)
        return [sys.executable, '-m', 'ziglang']
    except ImportError:
        sys.exit('zig bulunamadı: `pip install ziglang` ya da ZIG=/yol/zig')


def build_launcher(dst):
    zig = zig_cmd(); tmp = dst + '.d'; os.makedirs(tmp, exist_ok=True); thin = []
    for tgt, mn in (('x86_64-macos', '10.15'), ('aarch64-macos', '11.0')):
        o = os.path.join(tmp, tgt)
        subprocess.check_call(zig + ['cc', '-target', tgt, '-mmacosx-version-min=' + mn, '-O2', '-Wall', '-Wl,-headerpad_max_install_names',
                                     '-o', o, os.path.join(APPSRC, 'launcher.c')])
        thin.append(o)
    fat(thin, dst); shutil.rmtree(tmp); os.chmod(dst, 0o755)


def fat(paths, dst):
    """lipo -create eşdeğeri: universal Mach-O (big-endian fat başlığı, 2^14 hizalama)."""
    datas = [open(p, 'rb').read() for p in paths]
    ALIGN = 14; off = 1 << ALIGN; archs = []; body = b''
    for d in datas:
        magic, cpu, sub = struct.unpack('<III', d[:12])
        assert magic == 0xfeedfacf, 'Mach-O 64 değil'
        archs.append((cpu, sub, off, len(d), ALIGN))
        pad = (-(off + len(d))) % (1 << ALIGN)
        body += d + b'\0' * pad; off += len(d) + pad
    hdr = struct.pack('>II', 0xcafebabe, len(archs)) + b''.join(struct.pack('>IIIII', *a) for a in archs)
    with open(dst, 'wb') as f:
        f.write(hdr + b'\0' * ((1 << ALIGN) - len(hdr)) + body)


def icns(png_path, dst):
    """PNG -> .icns (ic07..ic10 PNG blokları; macOS 10.7+ okur)."""
    from PIL import Image
    im = Image.open(png_path).convert('RGBA'); blocks = b''
    for typ, size in ((b'ic10', 1024), (b'ic09', 512), (b'ic08', 256), (b'ic07', 128), (b'ic14', 512), (b'ic13', 256), (b'ic12', 64), (b'ic11', 32)):
        b = io.BytesIO(); im.resize((size, size), Image.LANCZOS).save(b, 'PNG'); d = b.getvalue()
        blocks += typ + struct.pack('>I', len(d) + 8) + d
    with open(dst, 'wb') as f:
        f.write(b'icns' + struct.pack('>I', len(blocks) + 8) + blocks)


def copytree(src, dst):
    for dp, dns, fns in os.walk(src):
        dns[:] = sorted(d for d in dns if d not in SKIP)
        rel = os.path.relpath(dp, src); td = dst if rel == '.' else os.path.join(dst, rel)
        os.makedirs(td, exist_ok=True); os.chmod(td, 0o755)
        for f in sorted(fns):
            if f in SKIP:
                continue
            shutil.copyfile(os.path.join(dp, f), os.path.join(td, f)); os.chmod(os.path.join(td, f), 0o644)


def panel_version():
    import re
    m = re.search(r'ExtensionBundleVersion="([^"]+)"', open(os.path.join(PANEL, 'CSXS', 'manifest.xml'), encoding='utf-8').read())
    return m.group(1) if m else '0.0.0'


def build_app(ver):
    build = os.path.join(OUT, 'build-mac'); app = os.path.join(build, APPNAME + '.app')
    shutil.rmtree(build, ignore_errors=True)
    C = os.path.join(app, 'Contents'); R = os.path.join(C, 'Resources')
    for d in ('MacOS', 'Resources'):
        os.makedirs(os.path.join(C, d))
    info = {
        'CFBundleDevelopmentRegion': 'tr', 'CFBundleLocalizations': ['tr', 'en'],
        'CFBundleDisplayName': APPNAME, 'CFBundleName': 'FLUX Yükleyici',
        'CFBundleExecutable': EXE, 'CFBundleIdentifier': BUNDLE_ID, 'CFBundleIconFile': 'flux',
        'CFBundleInfoDictionaryVersion': '6.0', 'CFBundlePackageType': 'APPL', 'CFBundleSignature': '????',
        'CFBundleShortVersionString': ver, 'CFBundleVersion': ver,
        'LSMinimumSystemVersion': '10.15', 'LSApplicationCategoryType': 'public.app-category.graphics-design',
        'NSHighResolutionCapable': True, 'NSSupportsAutomaticGraphicsSwitching': True,
        'NSHumanReadableCopyright': 'FLUX (eski adı Moraj)',
    }
    with open(os.path.join(C, 'Info.plist'), 'wb') as f:
        plistlib.dump(info, f, fmt=plistlib.FMT_XML)
    with open(os.path.join(C, 'PkgInfo'), 'w') as f:
        f.write('APPL????')
    build_launcher(os.path.join(C, 'MacOS', EXE))
    for n, m in (('flux.js', 0o644), ('flux-helper.sh', 0o755)):
        shutil.copyfile(os.path.join(APPSRC, n), os.path.join(R, n)); os.chmod(os.path.join(R, n), m)
    ui = os.path.join(R, 'ui'); copytree(os.path.join(APPSRC, 'ui'), ui)
    os.makedirs(os.path.join(ui, 'img')); os.makedirs(os.path.join(ui, 'fonts'))
    shutil.copyfile(os.path.join(PANEL, 'assets', 'flux-mark.svg'), os.path.join(ui, 'img', 'flux-mark.svg'))
    shutil.copyfile(os.path.join(ROOT, 'art', 'wordmark-white.svg'), os.path.join(ui, 'img', 'wordmark-white.svg'))
    for w in (400, 500, 600, 700, 800):   # Hakimi web fontları (lisanssız olanlar; lic_ değil)
        shutil.copyfile(os.path.join(PANEL, 'fonts', 'hakimi-%d.woff2' % w), os.path.join(ui, 'fonts', 'hakimi-%d.woff2' % w))
    icns(os.path.join(ROOT, 'art', 'app-icon-1024.png'), os.path.join(R, 'flux.icns'))
    copytree(PANEL, os.path.join(R, 'payload', 'com.moraj.panel'))
    return app


def zip_tree(zpath, items):
    """items: [(disk_yolu, zip_içi_ad)] — klasörler özyinelemeli; unix izinleri ve sembolik bağlar korunur."""
    with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        def add(p, arc):
            st = os.lstat(p); zi = zipfile.ZipInfo(arc + ('/' if stat.S_ISDIR(st.st_mode) else ''),
                                                   time.localtime(st.st_mtime)[:6])
            zi.create_system = 3; zi.external_attr = (st.st_mode & 0xFFFF) << 16
            if stat.S_ISLNK(st.st_mode):
                zi.compress_type = zipfile.ZIP_STORED; z.writestr(zi, os.readlink(p))
            elif stat.S_ISDIR(st.st_mode):
                zi.external_attr |= 0x10; z.writestr(zi, b'')
                for c in sorted(os.listdir(p)):
                    add(os.path.join(p, c), arc + '/' + c)
            else:
                big = p.lower().endswith(('.mov', '.mp4', '.webp', '.png', '.woff2', '.zip', '.mp3', '.m4a'))
                zi.compress_type = zipfile.ZIP_STORED if big else zipfile.ZIP_DEFLATED
                with open(p, 'rb') as f:
                    z.writestr(zi, f.read())
        for p, arc in items:
            add(p, arc)


def main():
    ver = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('-') else panel_version()
    app = build_app(ver)
    print('paket:', app)
    signed = 'İMZASIZ'
    if '--no-sign' not in sys.argv:
        r = subprocess.run(['bash', os.path.join(H, 'sign_notarize.sh'), app])
        if r.returncode == 0:
            signed = 'İMZALI+NOTERLİ'
        elif r.returncode == 10:
            signed = 'İMZASIZ (ad-hoc)'
        elif r.returncode == 11:
            signed = 'İMZASIZ (hiç imza yok — rcodesign bulunamadı!)'
        else:
            sys.exit('imzalama adımı başarısız (%d)' % r.returncode)
    zpath = os.path.join(OUT, 'FLUX-Yukleyici-Mac-%s.zip' % ver)
    if os.path.exists(zpath):
        os.remove(zpath)
    items = [(app, APPNAME + '.app'),
             (os.path.join(H, 'KURULUM-MAC.txt'), 'KURULUM-MAC.txt'),
             (os.path.join(H, 'Mac-Yine-de-Ac-Kilavuzu.html'), 'Mac-Yine-de-Ac-Kilavuzu.html')]
    zip_tree(zpath, [i for i in items if os.path.exists(i[0])])
    for n in ('KURULUM-MAC.txt', 'Mac-Yine-de-Ac-Kilavuzu.html'):
        if os.path.exists(os.path.join(H, n)):
            shutil.copyfile(os.path.join(H, n), os.path.join(OUT, n))
    shutil.copyfile(os.path.join(H, 'install.sh'), os.path.join(OUT, 'install-mac.sh'))
    print('zip  :', zpath, '(%.1f MB)' % (os.path.getsize(zpath) / 1e6))
    print('durum:', signed)
    print('DMG  : atlandı (Linux\'ta HFS+ disk görüntüsü üretecek araç yok; zip yeterli).')


if __name__ == '__main__':
    main()
