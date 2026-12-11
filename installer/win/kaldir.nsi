; Tek başına kaldırıcı (zip içindeki "FLUX Kaldir.exe")
!include "common.nsh"
Name "FLUX ${VERSION}"
Caption "$(UCap)"
OutFile "../out/FLUX Kaldir.exe"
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
  !insertmacro CLEAN_NEW
  !insertmacro CLEAN_OLD
SectionEnd
