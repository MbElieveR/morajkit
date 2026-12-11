#!/bin/bash
# FLUX kurulumu (eski adı Moraj) (macOS Yükleyici root olarak çalıştırır).
# Panel, oturumu açık kullanıcının klasörüne kurulur: böylece panel kendi kendini şifresiz güncelleyebilir.
HERE="$(cd "$(dirname "$0")" && pwd)"
U="$(/usr/bin/stat -f%Su /dev/console 2>/dev/null)"
if [ -z "$U" ] || [ "$U" = "root" ] || [ "$U" = "loginwindow" ]; then U="$USER"; fi
UH="$(/usr/bin/dscl . -read "/Users/$U" NFSHomeDirectory 2>/dev/null | awk '{print $2}')"
if [ -z "$UH" ] || [ ! -d "$UH" ]; then exit 1; fi
G="$(/usr/bin/id -gn "$U" 2>/dev/null || echo staff)"
EXT="$UH/Library/Application Support/Adobe/CEP/extensions"
DEST="$EXT/com.moraj.panel"
# Eski kurulumlar: sistem klasörü (v3.6) ve eski Kinetik
rm -rf "/Library/Application Support/Adobe/CEP/extensions/com.moraj.panel" "$EXT/com.kinetik.panel"
/usr/bin/sudo -u "$U" mkdir -p "$EXT"
rm -rf "$DEST"
cp -R "$HERE/com.moraj.panel" "$DEST" || exit 1
chown -R "$U:$G" "$DEST"
chmod -R u+rwX,go+rX "$DEST"
xattr -dr com.apple.quarantine "$DEST" 2>/dev/null
# İmzasız eklentilere izin (CEP 9-14)
for v in 9 10 11 12 13 14; do
  /usr/bin/sudo -u "$U" /usr/bin/defaults write "com.adobe.CSXS.$v" PlayerDebugMode 1
done
/usr/bin/killall -u "$U" cfprefsd >/dev/null 2>&1
exit 0
