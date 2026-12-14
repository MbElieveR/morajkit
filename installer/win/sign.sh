#!/usr/bin/env bash
# FLUX Windows yükleyicisi — Authenticode imzası (Linux, osslsigncode).
#
# Kullanım:  sign.sh <dosya.exe> [...]
#   build.sh bunu makensis'in !finalize / !uninstfinalize kancalarından çağırır;
#   böylece kurulum exe'si, kaldırma exe'si VE kurulumun içine gömülen kaldırıcı imzalanır.
#
# Sertifika (sırlar yalnızca ortam değişkeninden okunur; dosyaya/repoya yazılmaz):
#   A) PFX (OV ya da EV dışa aktarılabilir sertifika):
#        FLUX_PFX_PATH=/güvenli/yer/flux.pfx  FLUX_PFX_PASSWORD=...  ./build.sh
#   B) Azure Trusted Signing (Artifact Signing) — osslsigncode bunu doğrudan yapamaz; jsign kullanılır:
#        FLUX_AZ_ENDPOINT=weu.codesigning.azure.net  FLUX_AZ_ACCOUNT=<hesap>  FLUX_AZ_PROFILE=<sertifika profili>
#        FLUX_AZ_TOKEN=$(az account get-access-token --resource https://codesigning.azure.net --query accessToken -o tsv)
#        (jsign >= 6 PATH'te olmalı: https://ebourg.github.io/jsign/)
#   İsteğe bağlı: FLUX_TS_URL (zaman damgası sunucu(ları), boşlukla; varsayılan DigiCert, Sectigo, GlobalSign)
#                 FLUX_TS_OPTIONAL=1 yalnız test için: zaman damgası alınamazsa damgasız imzalar
#                 FLUX_SIGN_NAME (varsayılan "FLUX"), FLUX_SIGN_URL
# Hiçbiri yoksa: "İMZASIZ" uyarısı verir ve 0 ile çıkar (derleme sürer).
set -euo pipefail

TS_LIST="${FLUX_TS_URL:-http://timestamp.digicert.com http://timestamp.sectigo.com http://timestamp.globalsign.com/tsa/r6advanced1}"
NAME="${FLUX_SIGN_NAME:-FLUX}"
URL="${FLUX_SIGN_URL:-}"

mode() {
  if [[ -n "${FLUX_PFX_PATH:-}" ]]; then echo pfx
  elif [[ -n "${FLUX_AZ_ENDPOINT:-}" && -n "${FLUX_AZ_ACCOUNT:-}" && -n "${FLUX_AZ_PROFILE:-}" && -n "${FLUX_AZ_TOKEN:-}" ]]; then echo azure
  else echo none; fi
}

if [[ "${1:-}" == "--mode" ]]; then mode; exit 0; fi
[[ $# -ge 1 ]] || { echo "kullanım: $0 <dosya.exe> [...]" >&2; exit 2; }

M="$(mode)"
if [[ "$M" == none ]]; then
  for f in "$@"; do echo "UYARI: İMZASIZ — $f (FLUX_PFX_PATH / FLUX_AZ_* tanımlı değil). SmartScreen uyarısı çıkacak." >&2; done
  exit 0
fi

sign_pfx() {
  local f="$1" tmp ts ok=0
  command -v osslsigncode >/dev/null || { echo "HATA: osslsigncode yok (apt-get install osslsigncode)" >&2; exit 1; }
  [[ -r "$FLUX_PFX_PATH" ]] || { echo "HATA: PFX okunamıyor: $FLUX_PFX_PATH" >&2; exit 1; }
  tmp="${f}.signed.$$"
  local base=(sign -pkcs12 "$FLUX_PFX_PATH" -h sha256 -n "$NAME" -in "$f" -out "$tmp")
  [[ -n "$URL" ]] && base+=(-i "$URL")
  # Zaman damgası: sertifikanın süresi dolsa da imza geçerli kalsın diye ŞART. Sırayla denenir.
  for ts in $TS_LIST; do
    rm -f "$tmp"
    # Parola komut satırında görünmesin: süreç ikamesiyle (diske yazılmadan) okunur
    if osslsigncode "${base[@]}" -ts "$ts" -readpass <(printf '%s' "${FLUX_PFX_PASSWORD:-}") >/dev/null 2>&1; then ok=1; break; fi
    echo "UYARI: zaman damgası sunucusuna ulaşılamadı: $ts" >&2
  done
  if [[ $ok == 0 ]]; then
    if [[ "${FLUX_TS_OPTIONAL:-0}" == 1 ]]; then
      echo "UYARI: ZAMAN DAMGASIZ imza (yalnız test için; FLUX_TS_OPTIONAL=1)" >&2
      rm -f "$tmp"
      osslsigncode "${base[@]}" -readpass <(printf '%s' "${FLUX_PFX_PASSWORD:-}") >/dev/null || { rm -f "$tmp"; echo "HATA: imzalama başarısız: $f" >&2; exit 1; }
    else
      rm -f "$tmp"; echo "HATA: zaman damgası alınamadı; imzalanmadı: $f (ağ bağlantısını kontrol et)" >&2; exit 1
    fi
  fi
  mv -f "$tmp" "$f"
}

sign_azure() {
  local f="$1"
  command -v jsign >/dev/null || { echo "HATA: jsign yok (Azure Trusted Signing için gerekli)" >&2; exit 1; }
  jsign --storetype TRUSTEDSIGNING --keystore "$FLUX_AZ_ENDPOINT" \
        --storepass env:FLUX_AZ_TOKEN --alias "$FLUX_AZ_ACCOUNT/$FLUX_AZ_PROFILE" \
        --tsaurl "${FLUX_TS_URL:-http://timestamp.acs.microsoft.com}" --tsmode RFC3161 \
        --name "$NAME" ${URL:+--url "$URL"} --alg SHA-256 "$f"
}

for f in "$@"; do
  [[ -f "$f" ]] || { echo "HATA: dosya yok: $f" >&2; exit 1; }
  "sign_$M" "$f"
  if command -v osslsigncode >/dev/null; then
    osslsigncode verify -in "$f" >/dev/null 2>&1 && echo "imzalandı: $f" || echo "UYARI: imza doğrulanamadı (zincir bu makinede güvenilir değil olabilir): $f" >&2
  else
    echo "imzalandı: $f"
  fi
done
