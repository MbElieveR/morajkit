#!/usr/bin/env python3
"""macOS Yükleyici paketi (.pkg, "product archive") üretir — Mac gerektirmez.
Yapı: xar arşivi içinde Distribution + Resources/ + <ad>.pkg/{PackageInfo, Scripts}.
Payload-free paket: dosyalar Scripts arşivinin içinde, postinstall onları yerine kopyalar."""
import gzip, hashlib, io, os, struct, sys, time, zlib
from xml.sax.saxutils import escape

def cpio_odc(entries):
    """entries: [(yol, mod, veri|None)] -> POSIX odc cpio"""
    out = io.BytesIO(); ino = 1; now = int(time.time())
    def rec(name, mode, data):
        nonlocal ino
        nb = name.encode('utf-8') + b'\0'
        out.write(b'070707' + b'%06o' % 0 + b'%06o' % ino + b'%06o' % mode + b'%06o' % 0 + b'%06o' % 0 +
                  b'%06o' % 1 + b'%06o' % 0 + b'%011o' % now + b'%06o' % len(nb) + b'%011o' % len(data or b''))
        out.write(nb); out.write(data or b''); ino += 1
    for n, m, d in entries: rec(n, m, d)
    rec('TRAILER!!!', 0, b'')
    return out.getvalue()

def tree_entries(root, prefix):
    """klasörü cpio girdilerine çevir (dizinler 0755, dosyalar 0644)"""
    ents = [(prefix, 0o040755, None)]
    for dp, dns, fns in os.walk(root):
        dns[:] = sorted(d for d in dns if d != '.git'); fns.sort()
        rel = os.path.relpath(dp, root)
        base = prefix if rel == '.' else prefix + '/' + rel.replace(os.sep, '/')
        for d in dns: ents.append((base + '/' + d, 0o040755, None))
        for f in fns:
            if f in ('.DS_Store', '.gitignore', '.git'): continue
            with open(os.path.join(dp, f), 'rb') as fh: ents.append((base + '/' + f, 0o100644, fh.read()))
    return ents

class Xar:
    def __init__(self): self.heap = io.BytesIO(); self.heap.write(b'\0' * 20); self.nid = 0
    def file(self, name, data, mode='0644'):
        self.nid += 1; off = self.heap.tell(); self.heap.write(data); h = hashlib.sha1(data).hexdigest()
        return ('<file id="%d"><name>%s</name><type>file</type><mode>%s</mode><uid>0</uid><gid>0</gid><user>root</user><group>wheel</group>'
                '<data><length>%d</length><offset>%d</offset><size>%d</size><encoding style="application/octet-stream"/>'
                '<extracted-checksum style="sha1">%s</extracted-checksum><archived-checksum style="sha1">%s</archived-checksum></data></file>'
                % (self.nid, escape(name), mode, len(data), off, len(data), h, h))
    def dir(self, name, children):
        self.nid += 1
        return ('<file id="%d"><name>%s</name><type>directory</type><mode>0755</mode><uid>0</uid><gid>0</gid><user>root</user><group>wheel</group>%s</file>'
                % (self.nid, escape(name), ''.join(children)))
    def write(self, path, files):
        ct = time.strftime('%Y-%m-%dT%H:%M:%S', time.gmtime())
        toc = ('<?xml version="1.0" encoding="UTF-8"?>\n<xar><toc><checksum style="sha1"><offset>0</offset><size>20</size></checksum>'
               '<creation-time>%s</creation-time>%s</toc></xar>' % (ct, ''.join(files))).encode('utf-8')
        z = zlib.compress(toc, 9); heap = bytearray(self.heap.getvalue()); heap[0:20] = hashlib.sha1(z).digest()
        with open(path, 'wb') as fh:
            fh.write(struct.pack('>IHHQQI', 0x78617221, 28, 1, len(z), len(toc), 1)); fh.write(z); fh.write(bytes(heap))

def build(out, ident, version, title, script, panel, res):
    ents = [('.', 0o040755, None), ('./postinstall', 0o100755, open(script, 'rb').read())]
    if panel: ents += tree_entries(panel, './com.moraj.panel')
    scripts = gzip.compress(cpio_odc(ents), 9, mtime=0)
    pinfo = ('<?xml version="1.0" encoding="utf-8"?>\n<pkg-info overwrite-permissions="true" relocatable="false" identifier="%s" postinstall-action="none" '
             'version="%s" format-version="2" auth="root">\n  <scripts>\n    <postinstall file="./postinstall"/>\n  </scripts>\n</pkg-info>\n' % (ident, version)).encode()
    dist = ('''<?xml version="1.0" encoding="utf-8" standalone="no"?>
<installer-gui-script minSpecVersion="2">
    <title>%s</title>
    <welcome file="welcome.html" mime-type="text/html"/>
    <conclusion file="conclusion.html" mime-type="text/html"/>
    <background file="background.png" mime-type="image/png" alignment="bottomleft" scaling="none"/>
    <background-darkAqua file="background.png" mime-type="image/png" alignment="bottomleft" scaling="none"/>
    <options customize="never" require-scripts="false" hostArchitectures="x86_64,arm64"/>
    <domains enable_anywhere="false" enable_currentUserHome="false" enable_localSystem="true"/>
    <choices-outline>
        <line choice="default">
            <line choice="%s"/>
        </line>
    </choices-outline>
    <choice id="default"/>
    <choice id="%s" visible="false">
        <pkg-ref id="%s"/>
    </choice>
    <pkg-ref id="%s" version="%s" onConclusion="none">#moraj.pkg</pkg-ref>
</installer-gui-script>
''' % (escape(title), ident, ident, ident, ident, version)).encode('utf-8')
    x = Xar(); files = [x.file('Distribution', dist)]
    rs = [x.file(n, open(os.path.join(res, n), 'rb').read()) for n in sorted(os.listdir(res))]
    files.append(x.dir('Resources', rs))
    files.append(x.dir('moraj.pkg', [x.file('PackageInfo', pinfo), x.file('Scripts', scripts)]))
    x.write(out, files)

if __name__ == '__main__':
    H = os.path.dirname(os.path.abspath(__file__)); V = sys.argv[1] if len(sys.argv) > 1 else '5.10.1'
    panel = os.path.abspath(os.path.join(H, '..', '..', 'com.moraj.panel')); outd = os.path.join(H, '..', 'out')
    build(os.path.join(outd, 'FLUX Kurulum.pkg'), 'com.moraj.panel.install', V, 'FLUX ' + V, os.path.join(H, 'postinstall-install.sh'), panel, os.path.join(H, 'res-install'))
    build(os.path.join(outd, 'FLUX Kaldir.pkg'), 'com.moraj.panel.uninstall', V, 'FLUX Kaldır', os.path.join(H, 'postinstall-uninstall.sh'), None, os.path.join(H, 'res-uninstall'))
    print('ok')
