#!/bin/bash
# FLUX'u (eski adı Moraj) kaldırır (projelerdeki efektlere dokunmaz)
rm -rf "/Library/Application Support/Adobe/CEP/extensions/com.moraj.panel"
U="$(/usr/bin/stat -f%Su /dev/console 2>/dev/null)"
if [ -z "$U" ] || [ "$U" = "root" ] || [ "$U" = "loginwindow" ]; then U="$USER"; fi
if [ -n "$U" ] && [ "$U" != "root" ]; then
  UH="$(/usr/bin/dscl . -read "/Users/$U" NFSHomeDirectory 2>/dev/null | awk '{print $2}')"
  if [ -n "$UH" ]; then rm -rf "$UH/Library/Application Support/Adobe/CEP/extensions/com.moraj.panel"; fi
fi
exit 0
