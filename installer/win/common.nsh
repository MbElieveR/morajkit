; FLUX ortak tanımlar (eski adı Moraj) — kurulum + kaldırma
; Kullanıcı başına kurulum: yönetici izni GEREKMEZ (UAC sorulmaz).
;   Panel  : %APPDATA%\Adobe\CEP\extensions\com.moraj.panel  (panelin güncelleyicisi de buraya yazar)
;   Kayıt  : HKCU\Software\Adobe\CSXS.9..14 PlayerDebugMode=1, HKCU\...\Uninstall\FLUX
Unicode true
SetCompressor /SOLID lzma
RequestExecutionLevel user
ManifestSupportedOS all

!define PANELSRC "..\..\com.moraj.panel"
; Sürüm panelin manifest.xml'inden okunur (tek kaynak)
!searchparse /file "${PANELSRC}\CSXS\manifest.xml" 'ExtensionBundleVersion="' VERSION '"'
!define EXTDIR "$APPDATA\Adobe\CEP\extensions\com.moraj.panel"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\FLUX"
!define OLDKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Moraj"
!define APPKEY "Software\FLUX"

; ---- FLUX renkleri ----
!define C_BG    "0D0F0C"   ; zemin
!define C_BG2   "151814"   ; ikincil zemin (liste/ilerleme arkası)
!define C_TX    "F2F5EC"   ; metin
!define C_MUT   "8B9087"   ; ikincil metin
!define C_LIME  "ACDB3C"   ; vurgu

!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "nsDialogs.nsh"
!include "FileFunc.nsh"
!include "WinMessages.nsh"

!define MUI_ICON "..\art\flux.ico"
!define MUI_UNICON "..\art\flux.ico"
!define MUI_BGCOLOR "${C_BG}"
!define MUI_TEXTCOLOR "${C_TX}"
!define MUI_WELCOMEFINISHPAGE_BITMAP "..\art\welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "..\art\welcome.bmp"
!define MUI_WELCOMEFINISHPAGE_BITMAP_NOSTRETCH
!define MUI_UNWELCOMEFINISHPAGE_BITMAP_NOSTRETCH
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "..\art\header.bmp"
!define MUI_HEADERIMAGE_UNBITMAP "..\art\header.bmp"
!define MUI_HEADERIMAGE_BITMAP_NOSTRETCH
!define MUI_HEADERIMAGE_UNBITMAP_NOSTRETCH
!define MUI_FINISHPAGE_LINK_COLOR "${C_LIME}"
!define MUI_ABORTWARNING
!define MUI_UNABORTWARNING
!define MUI_CUSTOMFUNCTION_GUIINIT FluxGuiInit
!define MUI_CUSTOMFUNCTION_UNGUIINIT un.FluxGuiInit

BrandingText "FLUX ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=0 "ProductName" "FLUX"
VIAddVersionKey /LANG=0 "CompanyName" "FLUX"
VIAddVersionKey /LANG=0 "FileDescription" "FLUX ${VERSION} - After Effects / Premiere Pro panel"
VIAddVersionKey /LANG=0 "LegalCopyright" "FLUX"
VIAddVersionKey /LANG=0 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=0 "ProductVersion" "${VERSION}"

; ---- Koyu tema: dış pencere + iç sayfalar ----
; Düğmeler Windows'un kendi düğmeleri olarak kalır (erişilebilirlik / yüksek karşıtlık için).
!macro FLUX_GUIINIT UN
Function ${UN}FluxGuiInit
  SetCtlColors $HWNDPARENT "${C_TX}" "${C_BG}"
  ; Marka yazısı ve ayırıcı çizgi bölgesi
  GetDlgItem $0 $HWNDPARENT 1028
  SetCtlColors $0 "${C_MUT}" "${C_BG}"
  GetDlgItem $0 $HWNDPARENT 1256
  SetCtlColors $0 "${C_MUT}" "${C_BG}"
FunctionEnd
!macroend

; İç sayfa (#32770) ve içindeki tüm statik denetimleri koyulaştırır
!macro FLUX_DARK_INNER UN
Function ${UN}FluxDarkInner
  FindWindow $0 "#32770" "" $HWNDPARENT
  SetCtlColors $0 "${C_TX}" "${C_BG}"
  StrCpy $1 0
  loop:
    FindWindow $1 "" "" $0 $1
    ${If} $1 == 0
      Return
    ${EndIf}
    System::Call 'user32::GetClassName(p r1, t .r2, i 64)'
    ${If} $2 == "Static"
      SetCtlColors $1 "${C_TX}" "${C_BG}"
    ${ElseIf} $2 == "msctls_progress32"
      ; Temasız ilerleme çubuğu: limon dolgu, koyu zemin
      System::Call 'UXTHEME::SetWindowTheme(p r1, w " ", w " ")'
      SendMessage $1 0x409 0 0x3CDBAC
      SendMessage $1 0x2001 0 0x141815
    ${ElseIf} $2 == "SysListView32"
      SendMessage $1 0x1001 0 0x0C0F0D   ; LVM_SETBKCOLOR
      SendMessage $1 0x1026 0 0x0C0F0D   ; LVM_SETTEXTBKCOLOR
      SendMessage $1 0x1024 0 0xECF5F2   ; LVM_SETTEXTCOLOR
    ${EndIf}
    Goto loop
FunctionEnd
!macroend

; After Effects / Premiere açık mı? (açıksa kapatılmasını iste)
!macro APPS_CHECK UN
Function ${UN}AppsCheck
  again:
  nsExec::ExecToStack '"$SYSDIR\cmd.exe" /c "$SYSDIR\tasklist.exe" /NH | "$SYSDIR\findstr.exe" /I /C:"AfterFX.exe" /C:"Adobe Premiere Pro.exe"'
  Pop $0
  Pop $1
  ${If} $0 == 0
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(AppsOpen)" /SD IDCANCEL IDRETRY again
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
  DeleteRegKey HKCU "${APPKEY}"
  Delete "$APPDATA\FLUX\FLUX Kaldir.exe"
  RMDir "$APPDATA\FLUX"
!macroend

; Eski, makine geneli (Program Files) kurulumları. Silmek yönetici izni ister;
; bu yüzden kullanıcıya AYRI ve açık bir adım olarak sorulur (UAC penceresi Windows'tan gelir).
!macro OLD_SYSTEM_CLEANUP UN
Function ${UN}OldSystemCleanup
  StrCpy $R5 ""
  ${If} ${FileExists} "$COMMONFILES32\Adobe\CEP\extensions\com.moraj.panel\CSXS\manifest.xml"
    StrCpy $R5 "$R5$\r$\n$COMMONFILES32\Adobe\CEP\extensions\com.moraj.panel"
  ${EndIf}
  ${If} ${FileExists} "$COMMONFILES64\Adobe\CEP\extensions\com.moraj.panel\CSXS\manifest.xml"
  ${AndIf} "$COMMONFILES64" != "$COMMONFILES32"
    StrCpy $R5 "$R5$\r$\n$COMMONFILES64\Adobe\CEP\extensions\com.moraj.panel"
  ${EndIf}
  ${If} ${FileExists} "$COMMONFILES32\Adobe\CEP\extensions\com.kinetik.panel\*.*"
    StrCpy $R5 "$R5$\r$\n$COMMONFILES32\Adobe\CEP\extensions\com.kinetik.panel"
  ${EndIf}
  ${If} $R5 == ""
    Return
  ${EndIf}
  DetailPrint "Program Files: $R5"
  MessageBox MB_YESNO|MB_ICONINFORMATION "$(OldSys)$\r$\n$R5$\r$\n$\r$\n$(OldSysAsk)" /SD IDNO IDNO done
  ; Yalnızca bu bilinen klasörler silinir; komut cmd'ye sabit yollarla verilir.
  StrCpy $R6 ""
  ${If} ${FileExists} "$COMMONFILES32\Adobe\CEP\extensions\com.moraj.panel\*.*"
    StrCpy $R6 '$R6 & rmdir /s /q "$COMMONFILES32\Adobe\CEP\extensions\com.moraj.panel"'
  ${EndIf}
  ${If} ${FileExists} "$COMMONFILES64\Adobe\CEP\extensions\com.moraj.panel\*.*"
  ${AndIf} "$COMMONFILES64" != "$COMMONFILES32"
    StrCpy $R6 '$R6 & rmdir /s /q "$COMMONFILES64\Adobe\CEP\extensions\com.moraj.panel"'
  ${EndIf}
  ${If} ${FileExists} "$COMMONFILES32\Adobe\CEP\extensions\com.kinetik.panel\*.*"
    StrCpy $R6 '$R6 & rmdir /s /q "$COMMONFILES32\Adobe\CEP\extensions\com.kinetik.panel"'
  ${EndIf}
  StrCpy $R6 $R6 "" 3
  ExecShellWait "runas" "$SYSDIR\cmd.exe" '/d /c "$R6"' SW_HIDE
  ${If} ${FileExists} "$COMMONFILES32\Adobe\CEP\extensions\com.moraj.panel\CSXS\manifest.xml"
  ${OrIf} ${FileExists} "$COMMONFILES64\Adobe\CEP\extensions\com.moraj.panel\CSXS\manifest.xml"
    MessageBox MB_OK|MB_ICONEXCLAMATION "$(OldSysFail)" /SD IDOK
  ${EndIf}
  done:
FunctionEnd
!macroend
