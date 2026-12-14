#!/bin/bash
# FLUX Yükleyici.app imzalama hattı (Linux'tan, rcodesign ile).
#   bash installer/mac/sign_notarize.sh "out/build-mac/FLUX Yükleyici.app"
#
# İki yol:
#  A) Apple Developer ID (ücretli Apple Developer hesabı) — Gatekeeper uyarısız açılır:
#       FLUX_P12_PATH        Developer ID Application sertifikası + özel anahtar (.p12)
#       FLUX_P12_PASSWORD    .p12 parolası
#       FLUX_ASC_API_KEY_JSON  `rcodesign encode-app-store-connect-api-key` çıktısı JSON dosyasının YOLU
#         (ya da üçü birden: FLUX_ASC_ISSUER, FLUX_ASC_KEY_ID, FLUX_ASC_P8_PATH)
#     -> hardened runtime + entitlements.plist ile imzala, Apple'a noterlemeye gönder, bekle, staple et. Çıkış 0.
#  B) Bu değişkenler yoksa: AD-HOC imza ("codesign -s -" eşdeğeri). Apple Silicon'da "hasarlı" hatasını önler,
#     paket içeriğini mühürler; ama Gatekeeper'ı ATLATMAZ: kullanıcı bir kez "Yine de Aç" demelidir. Çıkış 10.
# Sırlar dosyaya/repoya yazılmaz: parola yalnız süreç içi bir boru (/dev/fd) ile rcodesign'a verilir;
# geçici API anahtarı JSON'u (gerekirse) 600 izinli geçici dosyadadır ve çıkışta silinir.
set -euo pipefail
APP="${1:?kullanım: sign_notarize.sh <FLUX Yükleyici.app>}"
HERE="$(cd "$(dirname "$0")" && pwd)"
ENT="$HERE/app/entitlements.plist"
RC_VER="0.29.0"
RC_SHA="dbe85cedd8ee4217b64e9a0e4c2aef92ab8bcaaa41f20bde99781ff02e600002"   # x86_64-unknown-linux-musl tar.gz
TMPS=()
cleanup() { local f; for f in "${TMPS[@]:-}"; do if [ -n "$f" ]; then rm -rf "$f"; fi; done; return 0; }
trap cleanup EXIT

find_rcodesign() {
  if [ -n "${RCODESIGN:-}" ] && [ -x "$RCODESIGN" ]; then echo "$RCODESIGN"; return; fi
  if command -v rcodesign >/dev/null 2>&1; then command -v rcodesign; return; fi
  local cache="${XDG_CACHE_HOME:-$HOME/.cache}/flux-rcodesign/$RC_VER"
  local bin="$cache/rcodesign"
  if [ ! -x "$bin" ] && [ "$(uname -s)" = Linux ] && [ "$(uname -m)" = x86_64 ]; then
    mkdir -p "$cache"
    local tgz="$cache/rc.tgz"
    echo "rcodesign $RC_VER indiriliyor (github.com/indygreg/apple-platform-rs)…" >&2
    if curl -fsSL -o "$tgz" "https://github.com/indygreg/apple-platform-rs/releases/download/apple-codesign%2F$RC_VER/apple-codesign-$RC_VER-x86_64-unknown-linux-musl.tar.gz" \
       && echo "$RC_SHA  $tgz" | sha256sum -c - >/dev/null 2>&1; then
      tar -xzf "$tgz" -C "$cache" --strip-components=1 && rm -f "$tgz"
    else
      echo "rcodesign indirilemedi ya da sağlama toplamı tutmadı." >&2; rm -f "$tgz"
    fi
  fi
  [ -x "$bin" ] && echo "$bin"
}

RC="$(find_rcodesign || true)"
if [ -z "$RC" ]; then
  echo "UYARI: rcodesign yok — paket İMZASIZ kalıyor (Apple Silicon'da 'hasarlı' görülebilir). RCODESIGN=/yol/rcodesign ile tekrar dene." >&2
  exit 11
fi

if [ -n "${FLUX_P12_PATH:-}" ] && [ -f "${FLUX_P12_PATH}" ] && [ -n "${FLUX_P12_PASSWORD+x}" ]; then
  KEYJSON="${FLUX_ASC_API_KEY_JSON:-}"
  if [ -z "$KEYJSON" ] && [ -n "${FLUX_ASC_ISSUER:-}" ] && [ -n "${FLUX_ASC_KEY_ID:-}" ] && [ -f "${FLUX_ASC_P8_PATH:-/nonexistent}" ]; then
    KEYJSON="$(mktemp)"; chmod 600 "$KEYJSON"; TMPS+=("$KEYJSON")
    "$RC" encode-app-store-connect-api-key -o "$KEYJSON" "$FLUX_ASC_ISSUER" "$FLUX_ASC_KEY_ID" "$FLUX_ASC_P8_PATH" >/dev/null
  fi
  echo "== Developer ID ile imzalanıyor (hardened runtime) =="
  "$RC" sign --p12-file "$FLUX_P12_PATH" --p12-password-file <(printf '%s' "$FLUX_P12_PASSWORD") \
    --code-signature-flags runtime --entitlements-xml-file "$ENT" --for-notarization "$APP"
  if [ -n "$KEYJSON" ] && [ -f "$KEYJSON" ]; then
    echo "== Apple noterlemesine gönderiliyor (birkaç dakika sürebilir) =="
    "$RC" notary-submit --api-key-file "$KEYJSON" --wait --max-wait-seconds 1800 --staple "$APP"
    "$RC" verify "$APP" >/dev/null 2>&1 || true
    echo "TAMAM: imzalı + noterli + staple edildi. Gatekeeper uyarısız açılır."
    exit 0
  fi
  echo "UYARI: Developer ID ile imzalandı ama App Store Connect API anahtarı yok -> NOTERLENMEDİ." >&2
  echo "       macOS 10.15+ noterlenmemiş uygulamayı yine engeller (\"Yine de Aç\" gerekir)." >&2
  exit 10
fi

echo "== Ad-hoc imza (sertifika yok) =="
"$RC" sign "$APP" >/dev/null
cat >&2 <<'EOF'
=====================================================================
  İMZASIZ (ad-hoc) YÜKLEYİCİ
  Apple Developer ID imzası ve noterleme YOK. İnternetten indirilen bu
  uygulamayı macOS ilk açılışta engeller; kullanıcı bir kez
  Sistem Ayarları > Gizlilik ve Güvenlik > "Yine de Aç" demelidir
  (bkz. KURULUM-MAC.txt). Uyarısız açılmanın tek meşru yolu:
  FLUX_P12_PATH / FLUX_P12_PASSWORD / FLUX_ASC_API_KEY_JSON ile imza+noter.
=====================================================================
EOF
exit 10
