; Tek başına kaldırıcı (dağıtılan "FLUX Kaldir.exe"). Kurulumla aynı tasarım; yönetici izni gerekmez.
; Sessiz:  "FLUX Kaldir.exe" /S
!include "common.nsh"
Name "FLUX ${VERSION}"
Caption "$(UCap)"
!ifndef OUTDIR
  !define OUTDIR "..\out"
!endif
OutFile "${OUTDIR}\FLUX Kaldir.exe"
ShowInstDetails nevershow

!ifdef SIGNCMD
  !finalize '${SIGNCMD} "%1"' = 0
!endif

!insertmacro FLUX_GUIINIT ""
!insertmacro FLUX_DARK_INNER ""
!insertmacro APPS_CHECK ""

!define MUI_WELCOMEPAGE_TITLE "$(UTitle)"
!define MUI_WELCOMEPAGE_TEXT "$(UText)"
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE AppsCheck
!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FluxDarkInner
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
