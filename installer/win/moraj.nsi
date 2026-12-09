!include "common.nsh"
Name "Moraj ${VERSION}"
Caption "$(Cap)"
OutFile "../out/Moraj Kurulum.exe"
InstallDir "${EXTDIR}"
ShowInstDetails nevershow
ShowUninstDetails nevershow

!insertmacro APPS_CHECK ""
!insertmacro APPS_CHECK "un."

!define MUI_WELCOMEPAGE_TITLE "$(WTitle)"
!define MUI_WELCOMEPAGE_TEXT "$(WText)"
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE AppsCheck
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "$(FTitle)"
!define MUI_FINISHPAGE_TEXT "$(FText)"
!insertmacro MUI_PAGE_FINISH

!define MUI_WELCOMEPAGE_TITLE "$(UTitle)"
!define MUI_WELCOMEPAGE_TEXT "$(UText)"
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE un.AppsCheck
!insertmacro MUI_UNPAGE_WELCOME
!insertmacro MUI_UNPAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "$(UFTitle)"
!define MUI_FINISHPAGE_TEXT "$(UFText)"
!insertmacro MUI_UNPAGE_FINISH

!insertmacro MUI_LANGUAGE "Turkish"
!insertmacro MUI_LANGUAGE "English"
!include "strings.nsh"

Section "Moraj" SecMain
  ; Eski sürümler (Kinetik, eski Moraj) temizlenir
  RMDir /r "$APPDATA\Adobe\CEP\extensions\com.kinetik.panel"
  RMDir /r "${EXTDIR}"
  SetOutPath "${EXTDIR}"
  File /r "../../panel/*.*"
  ; İmzasız eklentilere izin (CEP 9-14 = After Effects / Premiere 2019 ve sonrası)
  WriteRegStr HKCU "Software\Adobe\CSXS.9" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\Adobe\CSXS.10" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\Adobe\CSXS.11" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\Adobe\CSXS.12" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\Adobe\CSXS.13" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\Adobe\CSXS.14" "PlayerDebugMode" "1"
  ; Kaldırıcı: Ayarlar > Uygulamalar listesinde ve Başlat menüsünde
  CreateDirectory "$APPDATA\Moraj"
  WriteUninstaller "$APPDATA\Moraj\Moraj Kaldir.exe"
  CreateDirectory "$SMPROGRAMS\Moraj"
  CreateShortcut "$SMPROGRAMS\Moraj\Moraj Kaldır.lnk" "$APPDATA\Moraj\Moraj Kaldir.exe"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "Moraj (After Effects + Premiere Pro)"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "Moraj"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$APPDATA\Moraj\Moraj Kaldir.exe"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$APPDATA\Moraj\Moraj Kaldir.exe"'
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "${EXTDIR}"
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  RMDir /r "${EXTDIR}"
  Delete "$SMPROGRAMS\Moraj\Moraj Kaldır.lnk"
  RMDir "$SMPROGRAMS\Moraj"
  DeleteRegKey HKCU "${UNKEY}"
  Delete "$APPDATA\Moraj\Moraj Kaldir.exe"
  RMDir "$APPDATA\Moraj"
SectionEnd
