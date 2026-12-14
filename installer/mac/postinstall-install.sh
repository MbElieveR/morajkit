#!/bin/bash
# FLUX kurulumu (eski adı Moraj) (macOS Yükleyici root olarak çalıştırır).
# Panel, oturumu açık kullanıcının klasörüne kurulur: böylece panel kendi kendini şifresiz güncelleyebilir.
HERE="$(cd "$(dirname "$0")" && pwd)"
U="$(/usr/bin/stat -f%Su /dev/console 2>/dev/null)"
if [ -z "$U" ] || [ "$U" = "root" ] || [ "$U" = "loginwindow" ]; then U="$USER"; fi
UH="$(/usr/bin/dscl . -read "/Users/$U" NFSHomeDirectory 2>/dev/null | awk '{print $2}')"
if [ -z "$UH" ] || [ ! -d "$UH" ]; then exit 1; fi
G="$(/usr/bin/id -gn "$U" 2>/dev/null || echo staff)"
UID_U="$(/usr/bin/id -u "$U" 2>/dev/null)"
# Kullanıcı bağlamında çalıştır: HOME'u (-H) ve kullanıcının oturumunu (launchctl asuser) doğru al.
# (Eski sürüm `sudo -u` ile HOME=/var/root kalıyor, defaults yazımı kullanıcının cfprefsd'sine ulaşmayabiliyordu.)
as_user() { if [ -n "$UID_U" ]; then /bin/launchctl asuser "$UID_U" /usr/bin/sudo -u "$U" -H "$@"; else /usr/bin/sudo -u "$U" -H "$@"; fi; }
EXT="$UH/Library/Application Support/Adobe/CEP/extensions"
DEST="$EXT/com.moraj.panel"
# Eski kurulumlar: sistem klasörü (v3.6) ve eski Kinetik
rm -rf "/Library/Application Support/Adobe/CEP/extensions/com.moraj.panel" "$EXT/com.kinetik.panel"
as_user /bin/mkdir -p "$EXT"
# Eski kopyayı silmek yerine yedekle (yalnız son yedek)
BK="$UH/Library/Application Support/FLUX/Yedek"
if [ -d "$DEST" ]; then rm -rf "$BK"; mkdir -p "$BK"; mv "$DEST" "$BK/com.moraj.panel-$(date +%Y%m%d-%H%M%S)"; chown -R "$U:$G" "$UH/Library/Application Support/FLUX"; fi
/usr/bin/ditto --noextattr --norsrc "$HERE/com.moraj.panel" "$DEST" || exit 1
chown -R "$U:$G" "$DEST"
chmod -R u+rwX,go+rX "$DEST"
# İmzasız eklentilere izin (CEP 9-14)
for v in 9 10 11 12 13 14; do
  as_user /usr/bin/defaults write "com.adobe.CSXS.$v" PlayerDebugMode 1
done
exit 0
