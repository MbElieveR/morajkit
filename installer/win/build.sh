#!/usr/bin/env bash
# FLUX Windows yükleyicisini derler: ../out/FLUX Kurulum.exe ve ../out/FLUX Kaldir.exe
# İmza ortam değişkenleri tanımlıysa (bkz. sign.sh) üç exe de (iç kaldırıcı dahil) imzalanır; yoksa İMZASIZ derlenir.
set -euo pipefail
cd "$(dirname "$0")"
command -v makensis >/dev/null || { echo "makensis yok: sudo apt-get install nsis" >&2; exit 1; }
mkdir -p ../out
DEFS=()
if [[ "$(./sign.sh --mode)" != none ]]; then
  DEFS+=("-DSIGNCMD=$(pwd)/sign.sh")
  echo "İmza: $(./sign.sh --mode)"
else
  echo "UYARI: İMZASIZ derleme — Windows SmartScreen \"Windows kişisel bilgisayarınızı korudu\" uyarısı gösterecek." >&2
fi
makensis -V2 "${DEFS[@]}" kaldir.nsi
makensis -V2 "${DEFS[@]}" flux.nsi
ls -la ../out/*.exe
