; Tek başına kaldırıcı (zip içindeki "Moraj Kaldır.exe")
!include "common.nsh"
Name "Moraj ${VERSION}"
Caption "$(UCap)"
OutFile "../out/Moraj Kaldir.exe"
ShowInstDetails nevershow
!insertmacro APPS_CHECK ""

!define MUI_WELCOMEPAGE_TITLE "$(UTitle)"
!define MUI_WELCOMEPAGE_TEXT "$(UText)"
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE AppsCheck
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "$(UFTitle)"
!define MUI_FINISHPAGE_TEXT "$(UFText)"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_LANGUAGE "Turkish"
!insertmacro MUI_LANGUAGE "English"
!include "strings.nsh"

Section "Remove"
  RMDir /r "${EXTDIR}"
  Delete "$SMPROGRAMS\Moraj\Moraj Kaldır.lnk"
  RMDir "$SMPROGRAMS\Moraj"
  DeleteRegKey HKCU "${UNKEY}"
  Delete "$APPDATA\Moraj\Moraj Kaldir.exe"
  RMDir "$APPDATA\Moraj"
SectionEnd
