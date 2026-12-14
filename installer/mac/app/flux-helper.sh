#!/bin/bash
# FLUX Yükleyici — yardımcı betik (macOS, bash 3.2 uyumlu).
# Arayüz (flux.js) bu betiği kullanıcı olarak çalıştırır: yönetici izni GEREKMEZ.
# Komutlar:
#   status                       -> JSON (bulunan Adobe uygulamaları, kurulu sürüm, çalışan uygulamalar…)
#   install <AEFT,PPRO> <ilerleme-dosyası>
#   uninstall <ilerleme-dosyası>
#   reveal                       -> eklenti klasörünü Finder'da göster
#   legacy-remove                -> eski SİSTEM kopyasını (/Library/…) kaldırır; macOS'un standart yönetici penceresiyle
# İlerleme dosyasına satır satır "yüzde|anahtar" yazılır; hata: "ERR|anahtar|ayrıntı", bitiş: "100|done".
# Test için: FLUX_HOME, FLUX_APPS, FLUX_PAYLOAD, FLUX_SYSLIB ortam değişkenleri yolları değiştirir.
set -u
export LC_ALL=en_US.UTF-8 2>/dev/null
HERE="$(cd "$(dirname "$0")" && pwd)"
H="${FLUX_HOME:-$HOME}"
APPS="${FLUX_APPS:-/Applications}"
PAYLOAD="${FLUX_PAYLOAD:-$HERE/payload/com.moraj.panel}"
SYSLIB="${FLUX_SYSLIB:-/Library}"
EXT="$H/Library/Application Support/Adobe/CEP/extensions"
DEST="$EXT/com.moraj.panel"
OLD_KINETIK="$EXT/com.kinetik.panel"
LEGACY="$SYSLIB/Application Support/Adobe/CEP/extensions/com.moraj.panel"
WORK="$H/Library/Application Support/FLUX"
STAGE="$WORK/kurulum-gecici"
BACKUP="$WORK/Yedek"
CSXS_VERSIONS="9 10 11 12"

jstr() { printf '"%s"' "$(printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g')"; }
manifest_ver() { [ -f "$1/CSXS/manifest.xml" ] && sed -n 's/.*ExtensionBundleVersion="\([^"]*\)".*/\1/p' "$1/CSXS/manifest.xml" | head -n 1; }
fsize() { stat -c%s "$1" 2>/dev/null || stat -f%z "$1" 2>/dev/null || echo 0; }

# $1 = klasör deseni ("Adobe After Effects"), çıktı: JSON dizi ["Adobe After Effects 2025", …]
find_apps() {
  local out="" d b
  for d in "$APPS/$1"*; do
    [ -d "$d" ] || continue
    b="$(basename "$d")"
    case "$b" in *.app) b="${b%.app}" ;; esac
    out="$out${out:+,}$(jstr "$b")"
  done
  printf '[%s]' "$out"
}
is_running() { pgrep -f "$1" >/dev/null 2>&1 && echo true || echo false; }

cmd_status() {
  local lic=0
  [ -d "$PAYLOAD" ] && lic=$(find "$PAYLOAD" -name 'lic_*' -type f | wc -l | tr -d ' ')
  printf '{"apps":{"AEFT":%s,"PPRO":%s},' "$(find_apps 'Adobe After Effects')" "$(find_apps 'Adobe Premiere Pro')"
  printf '"running":{"AEFT":%s,"PPRO":%s},' "$(is_running 'Adobe After Effects[^/]*\.app/Contents/MacOS/')" "$(is_running 'Adobe Premiere Pro[^/]*\.app/Contents/MacOS/')"
  printf '"installed":%s,"payload":%s,"payloadOk":%s,"licFiles":%s,"legacy":%s,"dest":%s}\n' \
    "$(jstr "$(manifest_ver "$DEST")")" "$(jstr "$(manifest_ver "$PAYLOAD")")" \
    "$([ -f "$PAYLOAD/CSXS/manifest.xml" ] && echo true || echo false)" "$lic" \
    "$([ -d "$LEGACY" ] && echo true || echo false)" "$(jstr "$DEST")"
}

P=""
prog() { [ -n "$P" ] && printf '%s\n' "$1" >> "$P"; }
fail() { prog "ERR|$1|${2:-}"; rm -rf "$STAGE" 2>/dev/null; exit 1; }

copy_file() {  # kaynak hedef — genişletilmiş öznitelikleri (karantina dahil) kopyalamadan
  if command -v ditto >/dev/null 2>&1; then ditto --noextattr --norsrc "$1" "$2"
  else mkdir -p "$(dirname "$2")" && cp "$1" "$2"; fi
}

cmd_install() {
  local hosts="$1"; P="$2"; : > "$P"
  case ",$hosts," in *,AEFT,*|*,PPRO,*) ;; *) fail nohost ;; esac
  [ -f "$PAYLOAD/CSXS/manifest.xml" ] || fail nopayload "$PAYLOAD"
  prog "2|prepare"
  mkdir -p "$EXT" "$WORK" "$BACKUP" || fail write "$EXT"
  rm -rf "$STAGE"; mkdir -p "$STAGE/com.moraj.panel" || fail write "$STAGE"

  # 1) Dosyaları geçici klasöre kopyala (lisanslı lic_* dosyaları dahil hepsi)
  local list total=0 done_b=0 n=0 rel s pct
  list="$(cd "$PAYLOAD" && find . -type f ! -name '.DS_Store' | sed 's|^\./||' | LC_ALL=C sort)"
  while IFS= read -r rel; do [ -n "$rel" ] && total=$((total + $(fsize "$PAYLOAD/$rel"))); done <<EOF
$list
EOF
  [ "$total" -gt 0 ] || total=1
  while IFS= read -r rel; do
    [ -n "$rel" ] || continue
    copy_file "$PAYLOAD/$rel" "$STAGE/com.moraj.panel/$rel" || fail copy "$rel"
    s=$(fsize "$PAYLOAD/$rel"); done_b=$((done_b + s)); n=$((n + 1))
    pct=$((5 + done_b * 80 / total))
    prog "$pct|copy|$n"
  done <<EOF
$list
EOF

  # 2) Seçilmeyen uygulamaların <Host> satırını çıkar
  local mf="$STAGE/com.moraj.panel/CSXS/manifest.xml"
  case ",$hosts," in *,AEFT,*) ;; *) sed -e '/<Host Name="AEFT"/d' "$mf" > "$mf.tmp" && mv "$mf.tmp" "$mf" || fail manifest ;; esac
  case ",$hosts," in *,PPRO,*) ;; *) sed -e '/<Host Name="PPRO"/d' "$mf" > "$mf.tmp" && mv "$mf.tmp" "$mf" || fail manifest ;; esac
  grep -q '<Host Name=' "$mf" || fail manifest
  chmod -R u+rwX,go+rX "$STAGE/com.moraj.panel" 2>/dev/null
  prog "88|backup"

  # 3) Eski kopyayı yedekle (yalnız son yedek tutulur), yenisini yerine koy
  local stamp; stamp="$(date +%Y%m%d-%H%M%S)"
  if [ -d "$DEST" ] || [ -d "$OLD_KINETIK" ]; then
    rm -rf "$BACKUP"; mkdir -p "$BACKUP"
    [ -d "$DEST" ] && { mv "$DEST" "$BACKUP/com.moraj.panel-$stamp" || fail backup "$DEST"; }
    [ -d "$OLD_KINETIK" ] && mv "$OLD_KINETIK" "$BACKUP/com.kinetik.panel-$stamp" 2>/dev/null
  fi
  if ! mv "$STAGE/com.moraj.panel" "$DEST"; then
    [ -d "$BACKUP/com.moraj.panel-$stamp" ] && mv "$BACKUP/com.moraj.panel-$stamp" "$DEST"
    fail move "$DEST"
  fi
  rm -rf "$STAGE"
  prog "94|debug"

  # 4) İmzasız CEP eklentilerine izin (Adobe'nin belgelediği PlayerDebugMode). ZXP imzası gelirse kaldırılabilir.
  local v
  for v in $CSXS_VERSIONS; do
    if command -v defaults >/dev/null 2>&1; then defaults write "com.adobe.CSXS.$v" PlayerDebugMode 1 || fail defaults "$v"
    else echo "com.adobe.CSXS.$v PlayerDebugMode 1" >> "$WORK/defaults-test.log"; fi
  done
  prog "100|done"
}

cmd_uninstall() {
  P="$1"; : > "$P"
  prog "10|remove"
  rm -rf "$DEST" "$OLD_KINETIK" "$STAGE" || fail remove "$DEST"
  prog "60|remove"
  rm -rf "$BACKUP"
  rmdir "$WORK" 2>/dev/null
  # PlayerDebugMode bırakılır: başka imzasız eklentiler de buna dayanıyor olabilir.
  prog "100|done"
}

cmd_legacy_remove() {
  [ -d "$LEGACY" ] || { echo ok; return 0; }
  /usr/bin/osascript -e "do shell script \"/bin/rm -rf \" & quoted form of \"$LEGACY\" with administrator privileges" >/dev/null 2>&1 && echo ok || echo cancel
}

case "${1:-}" in
  status) cmd_status ;;
  install) cmd_install "${2:-}" "${3:-/dev/null}" ;;
  uninstall) cmd_uninstall "${2:-/dev/null}" ;;
  reveal) mkdir -p "$EXT"; if [ -d "$DEST" ]; then open -R "$DEST"; else open "$EXT"; fi ;;
  legacy-remove) cmd_legacy_remove ;;
  *) echo "kullanım: $0 status|install <AEFT,PPRO> <dosya>|uninstall <dosya>|reveal|legacy-remove" >&2; exit 2 ;;
esac
