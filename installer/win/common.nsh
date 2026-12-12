; FLUX ortak tanımlar (eski adı Moraj) (kurulum + kaldırma)
Unicode true
SetCompressor /SOLID lzma
RequestExecutionLevel user
!define VERSION "4.4.0"
!define EXTDIR "$APPDATA\Adobe\CEP\extensions\com.moraj.panel"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\FLUX"
!define OLDKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Moraj"
!include "MUI2.nsh"
!include "LogicLib.nsh"
!define MUI_ICON "../art/flux.ico"
!define MUI_UNICON "../art/flux.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "../art/welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "../art/welcome.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "../art/header.bmp"
!define MUI_HEADERIMAGE_UNBITMAP "../art/header.bmp"
!define MUI_ABORTWARNING
BrandingText "FLUX ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=0 "ProductName" "FLUX"
VIAddVersionKey /LANG=0 "CompanyName" "FLUX"
VIAddVersionKey /LANG=0 "FileDescription" "FLUX"
VIAddVersionKey /LANG=0 "LegalCopyright" "FLUX"
VIAddVersionKey /LANG=0 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=0 "ProductVersion" "${VERSION}"

; After Effects / Premiere açık mı? (açıksa kapatılmasını iste)
!macro APPS_CHECK UN
Function ${UN}AppsCheck
  again:
  StrCpy $R9 ""
  nsExec::ExecToStack 'cmd /c tasklist /NH | findstr /I /C:"AfterFX.exe" /C:"Adobe Premiere Pro.exe"'
  Pop $0
  Pop $1
  ${If} $0 == 0
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(AppsOpen)" IDRETRY again
    Abort
  ${EndIf}
FunctionEnd
!macroend

; Eski "Moraj" adıyla kurulmuş kaldırıcı ve kısayolları temizler
!macro CLEAN_OLD
  Delete "$SMPROGRAMS\Moraj\Moraj Kaldır.lnk"
  RMDir "$SMPROGRAMS\Moraj"
  DeleteRegKey HKCU "${OLDKEY}"
  Delete "$APPDATA\Moraj\Moraj Kaldir.exe"
  RMDir "$APPDATA\Moraj"
!macroend
!macro CLEAN_NEW
  Delete "$SMPROGRAMS\FLUX\FLUX Kaldır.lnk"
  RMDir "$SMPROGRAMS\FLUX"
  DeleteRegKey HKCU "${UNKEY}"
  Delete "$APPDATA\FLUX\FLUX Kaldir.exe"
  RMDir "$APPDATA\FLUX"
!macroend
