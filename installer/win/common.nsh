; Moraj ortak tanımlar (kurulum + kaldırma)
Unicode true
SetCompressor /SOLID lzma
RequestExecutionLevel user
!define VERSION "3.8.0"
!define EXTDIR "$APPDATA\Adobe\CEP\extensions\com.moraj.panel"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Moraj"
!include "MUI2.nsh"
!include "LogicLib.nsh"
!define MUI_ICON "../art/moraj.ico"
!define MUI_UNICON "../art/moraj.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "../art/welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "../art/welcome.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "../art/header.bmp"
!define MUI_HEADERIMAGE_UNBITMAP "../art/header.bmp"
!define MUI_ABORTWARNING
BrandingText "Moraj ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=0 "ProductName" "Moraj"
VIAddVersionKey /LANG=0 "CompanyName" "Moraj"
VIAddVersionKey /LANG=0 "FileDescription" "Moraj"
VIAddVersionKey /LANG=0 "LegalCopyright" "Moraj"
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
