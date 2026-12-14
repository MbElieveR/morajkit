#!/bin/bash
# FLUX — Mac için Terminal'den tek satır kurulum (yönetici izni gerekmez):
#
#   curl -fsSL https://raw.githubusercontent.com/MbElieveR/morajkit/main/install-mac.sh | bash
#
# LİSANSLI DOSYALARLA TAM KURULUM: sana özel gönderilen "FLUX-Lisansli-Dosyalar-*.zip" dosyasını İndirilenler
# klasöründe bırak (açma), sonra aynı satırı çalıştır: betik zip'i kendisi bulur ve lic_* dosyalarını panele ekler.
# Başka bir yerdeyse:  curl -fsSL …/install-mac.sh | bash -s -- --assets "/yol/FLUX-Lisansli-Dosyalar.zip"
#
# Seçenekler (bash -s -- ...):  --apps ae,pr   (yalnız After Effects: --apps ae)   --uninstall
#
# NE YAPAR: Panelin HERKESE AÇIK kısmını github.com/MbElieveR/morajkit'ten (latest.json'daki sürüm) indirir ve
# ~/Library/Application Support/Adobe/CEP/extensions/com.moraj.panel klasörüne kurar; imzasız CEP eklentisi için
# PlayerDebugMode ayarını yazar (CSXS.9–12).
# LİSANSLI DOSYALAR (lic_* sesler/videolar, Menda ve ZT Hakimi masaüstü fontları) BU YOLLA GELMEZ: herkese açık depoda
# yoklar. Daha önce "FLUX Yükleyici" ile kurduysan mevcut lic_* dosyaların yeni kuruluma taşınır; hiç kurmadıysan
# bu öğeler panelde eksik görünür — tam paket için FLUX Yükleyici'yi kullan.
# Tüm betik tek fonksiyonda: indirme yarıda kesilirse hiçbir şey çalışmaz.
FLUX_DL_DIR=""
FLUX_DL_ROOT=""
flux_cleanup() {
  local d="${FLUX_DL_DIR:-}" r="${FLUX_DL_ROOT:-}"
  [ -n "$d" ] && [ -n "$r" ] || return 0
  case "$d" in "$r"/flux-dl.??????) ;; *) return 0 ;; esac
  case "$r" in /?*) ;; *) return 0 ;; esac
  [ -d "$d" ] && rm -rf -- "$d"
  return 0
}
main() {
  set -euo pipefail
  # HOME mutlak ve gerçek bir klasör olmalı (aşağıdaki tüm yollar ondan türetilir; boş HOME "/Library/…" demek olurdu)
  case "${HOME:-}" in /?*) ;; *) echo "HOME geçersiz." >&2; return 1 ;; esac
  [ -d "$HOME" ] && [ "$HOME" != "/" ] || { echo "HOME geçersiz." >&2; return 1; }
  local REPO="MbElieveR/morajkit"
  local EXT="$HOME/Library/Application Support/Adobe/CEP/extensions"
  local DEST="$EXT/com.moraj.panel"
  local WORK="$HOME/Library/Application Support/FLUX"
  local APPS="" UNINSTALL=0 ASSETS=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --apps) APPS="${2:-}"; shift ;;
      --apps=*) APPS="${1#--apps=}" ;;
      --uninstall) UNINSTALL=1 ;;
      --assets) ASSETS="${2:-}"; shift ;;
      --assets=*) ASSETS="${1#--assets=}" ;;
      *) echo "Bilinmeyen seçenek: $1" >&2; return 2 ;;
    esac
    shift
  done
  [ "$(uname -s)" = Darwin ] || { echo "Bu betik yalnız macOS içindir." >&2; return 1; }
  lime() { printf '\033[38;2;172;219;60m%s\033[0m\n' "$*"; }

  if [ "$UNINSTALL" = 1 ]; then
    rm -rf "$DEST" "$WORK/Yedek" "$WORK/kurulum-gecici"
    lime "FLUX kaldırıldı. (Projelerindeki efektler yerinde duruyor.)"
    return 0
  fi

  if [ -z "$APPS" ]; then   # bulunan uygulamalar; hiçbiri yoksa ikisi
    ls -d /Applications/Adobe\ After\ Effects* >/dev/null 2>&1 && APPS="ae"
    ls -d /Applications/Adobe\ Premiere\ Pro* >/dev/null 2>&1 && APPS="${APPS:+$APPS,}pr"
    [ -n "$APPS" ] || APPS="ae,pr"
  fi
  case ",$APPS," in *,ae,*|*,pr,*) ;; *) echo "--apps ae, pr ya da ae,pr olmalı" >&2; return 2 ;; esac

  # GÜVENLİK: silme YALNIZ mktemp'in bu betik için açtığı klasöre yapılır.
  #  - Değişken GLOBAL ve betiğe özgü adlı (FLUX_DL_DIR): EXIT anında da aynı değeri taşır.
  #  - flux_cleanup silmeden önce yolun "<geçici kök>/flux-dl.XXXXXX" biçiminde, mutlak ve klasör olduğunu denetler.
  # (Önceki sürüm `local TMP` + trap 'rm -rf "$TMP"' kullanıyordu: fonksiyon bitince yerel değişken düşüyor,
  #  ortamdaki TMP=/tmp görünüyordu -> trap /tmp'yi tamamen siliyordu. Bu kalıbı asla yeniden kullanma.)
  FLUX_DL_ROOT="${TMPDIR:-/tmp}"; FLUX_DL_ROOT="${FLUX_DL_ROOT%/}"
  FLUX_DL_DIR="$(mktemp -d "$FLUX_DL_ROOT/flux-dl.XXXXXX")" || { echo "Geçici klasör oluşturulamadı." >&2; return 1; }
  case "$FLUX_DL_DIR" in "$FLUX_DL_ROOT"/flux-dl.??????) ;; *) echo "Beklenmeyen geçici klasör: $FLUX_DL_DIR" >&2; FLUX_DL_DIR=""; return 1 ;; esac
  trap flux_cleanup EXIT
  local DL="$FLUX_DL_DIR"
  lime "FLUX · sürüm bilgisi alınıyor…"
  local LATEST REF VER
  LATEST="$(curl -fsSL "https://raw.githubusercontent.com/$REPO/main/latest.json")"
  VER="$(printf '%s' "$LATEST" | sed -n 's/.*"version"[^"]*"\([^"]*\)".*/\1/p' | head -n 1 || true)"
  REF="$(printf '%s' "$LATEST" | sed -n 's/.*"ref"[^"]*"\([^"]*\)".*/\1/p' | head -n 1 || true)"
  case "$REF" in *[!A-Za-z0-9._/-]*) REF="main" ;; esac
  [ -n "$REF" ] || REF="main"
  lime "FLUX v${VER:-?} indiriliyor…"
  curl -fsSL "https://codeload.github.com/$REPO/tar.gz/$REF" -o "$DL/p.tgz"
  mkdir -p "$DL/x"; tar -xzf "$DL/p.tgz" -C "$DL/x"
  local SRC; SRC="$(find "$DL/x" -mindepth 2 -maxdepth 2 -type d -name panel 2>/dev/null | head -n 1 || true)"
  [ -n "$SRC" ] && [ -f "$SRC/CSXS/manifest.xml" ] || { echo "İndirilen pakette panel/ bulunamadı." >&2; return 1; }

  # Lisanslı dosyalar paketi (yalnız lic_* dosyaları; zip açılmadan İndirilenler'de bırakılır)
  if [ -z "$ASSETS" ]; then
    # Safari zip'i kendiliğinden açabilir: klasörü de kabul et
    ASSETS="$(ls -td "$HOME/Downloads"/FLUX-Lisansli-Dosyalar* 2>/dev/null | head -n 1 || true)"
  fi
  if [ -n "$ASSETS" ]; then
    [ -e "$ASSETS" ] || { echo "Lisanslı dosyalar paketi bulunamadı: $ASSETS" >&2; return 1; }
    lime "Lisanslı dosyalar ekleniyor: $(basename "$ASSETS")"
    local A f n=0
    if [ -d "$ASSETS" ]; then A="$ASSETS"
    else
      mkdir -p "$DL/a"
      unzip -q "$ASSETS" -d "$DL/a" || { echo "Lisanslı dosyalar paketi açılamadı." >&2; return 1; }
      A="$DL/a"
    fi
    [ -d "$A/com.moraj.panel" ] && A="$A/com.moraj.panel"
    while IFS= read -r f; do
      case "$f" in *..*) continue ;; esac
      mkdir -p "$(dirname "$SRC/$f")"; cp "$A/$f" "$SRC/$f"; n=$((n+1))
    done < <(cd "$A" && find . -type f -name 'lic_*' | sed 's#^\./##')
    lime "  $n lisanslı dosya eklendi."
  fi

  # Seçilmeyen uygulamanın <Host> satırını çıkar
  local MF="$SRC/CSXS/manifest.xml"
  case ",$APPS," in *,ae,*) ;; *) sed -e '/<Host Name="AEFT"/d' "$MF" > "$MF.t" && mv "$MF.t" "$MF" ;; esac
  case ",$APPS," in *,pr,*) ;; *) sed -e '/<Host Name="PPRO"/d' "$MF" > "$MF.t" && mv "$MF.t" "$MF" ;; esac

  mkdir -p "$EXT" "$WORK"
  local BK=""
  if [ -d "$DEST" ]; then
    # önceki tam kurulumdan gelen lisanslı dosyaları koru
    (cd "$DEST" && find . -name 'lic_*' -type f) | while IFS= read -r f; do
      [ -e "$SRC/$f" ] || { mkdir -p "$(dirname "$SRC/$f")"; cp -p "$DEST/$f" "$SRC/$f"; }
    done
    rm -rf "$WORK/Yedek"; mkdir -p "$WORK/Yedek"
    BK="$WORK/Yedek/com.moraj.panel-$(date +%Y%m%d-%H%M%S)"
    mv "$DEST" "$BK"
  fi
  if ! ditto --noextattr --norsrc "$SRC" "$DEST"; then
    rm -rf "$DEST"; [ -n "$BK" ] && mv "$BK" "$DEST"
    echo "Kopyalama başarısız; önceki sürüm geri yüklendi." >&2; return 1
  fi
  local v; for v in 9 10 11 12 13 14; do defaults write "com.adobe.CSXS.$v" PlayerDebugMode 1; done

  local LIC; LIC="$(find "$DEST" -name 'lic_*' -type f | wc -l | tr -d ' ')"
  lime "✓ FLUX v${VER:-?} kuruldu → $DEST"
  [ "$LIC" -gt 0 ] || echo "  Not: lisanslı sesler/videolar ve fontlar eklenmedi (FLUX-Lisansli-Dosyalar zip'ini İndirilenler'e koyup tekrar çalıştır)."
  echo "  After Effects / Premiere Pro'yu yeniden başlat:  Pencere › Uzantılar › FLUX"
}
main "$@"
