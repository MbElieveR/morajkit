; FLUX Windows kurulum programı (kullanıcı başına, yönetici izni gerekmez)
; Derleme: installer/win/build.sh   (imza için ortam değişkenleri: sign.sh'ye bakın)
; Sessiz kurulum:  "FLUX Kurulum.exe" /S [/APPS=AE,PPRO] [/LANG=EN]
!include "common.nsh"
!include "StrFunc.nsh"
${StrStr}

Name "FLUX ${VERSION}"
Caption "$(Cap)"
!ifndef OUTDIR
  !define OUTDIR "..\out"
!endif
OutFile "${OUTDIR}\FLUX Kurulum.exe"
InstallDir "${EXTDIR}"
ShowInstDetails nevershow
ShowUninstDetails nevershow

; İmzalama (build.sh, sertifika ortam değişkenleri varsa SIGNCMD'yi tanımlar):
; iç kaldırıcı yazılmadan önce, kurulum exe'si de derlendikten sonra imzalanır.
!ifdef SIGNCMD
  !uninstfinalize '${SIGNCMD} "%1"' = 0
  !finalize '${SIGNCMD} "%1"' = 0
!endif

Var AE          ; 1 = After Effects'e kur
Var PR          ; 1 = Premiere Pro'ya kur
Var AEFound     ; bulunan sürümler (metin)
Var PRFound
Var hAE
Var hPR
Var FinText

!insertmacro FLUX_GUIINIT ""
!insertmacro FLUX_GUIINIT "un."
!insertmacro FLUX_DARK_INNER ""
!insertmacro FLUX_DARK_INNER "un."
!insertmacro APPS_CHECK ""
!insertmacro APPS_CHECK "un."
!insertmacro OLD_SYSTEM_CLEANUP ""

; ---------------- Sayfalar ----------------
!define MUI_WELCOMEPAGE_TITLE "$(WTitle)"
!define MUI_WELCOMEPAGE_TEXT "$(WText)"
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE AppsCheck
!insertmacro MUI_PAGE_WELCOME
Page custom AppsPage AppsLeave
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FluxDarkInner
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "$(FTitle)"
!define MUI_FINISHPAGE_TEXT "$FinText"
!define MUI_FINISHPAGE_TEXT_LARGE
!insertmacro MUI_PAGE_FINISH

!define MUI_WELCOMEPAGE_TITLE "$(UTitle)"
!define MUI_WELCOMEPAGE_TEXT "$(UText)"
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE un.AppsCheck
!insertmacro MUI_UNPAGE_WELCOME
!define MUI_PAGE_CUSTOMFUNCTION_SHOW un.FluxDarkInner
!insertmacro MUI_UNPAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "$(UFTitle)"
!define MUI_FINISHPAGE_TEXT "$(UFText)"
!insertmacro MUI_UNPAGE_FINISH

; Türkçe önce: sistem dili Türkçe ya da desteklenmeyen bir dilse Türkçe açılır; İngilizce sistemde İngilizce.
!insertmacro MUI_LANGUAGE "Turkish"
!insertmacro MUI_LANGUAGE "English"
!include "strings.nsh"

; ---------------- Uygulama tespiti ----------------
; $0 = klasör deseni (Program Files\Adobe altında), $1 = exe göreli yolu, sonuç $2 (", " ile ayrılmış adlar)
Function ScanAdobe
  Exch $1
  Exch
  Exch $0
  Push $3
  Push $4
  Push $5
  StrCpy $2 ""
  FindFirst $3 $4 "$PROGRAMFILES64\Adobe\$0"
  ${DoWhile} $4 != ""
    ${If} ${FileExists} "$PROGRAMFILES64\Adobe\$4\$1"
      StrCpy $5 $4 "" 6          ; "Adobe " önekini at
      ${If} $2 == ""
        StrCpy $2 $5
      ${Else}
        StrCpy $2 "$2, $5"
      ${EndIf}
    ${EndIf}
    FindNext $3 $4
  ${Loop}
  FindClose $3
  Pop $5
  Pop $4
  Pop $3
  Pop $0
  Pop $1
FunctionEnd

; Kayıt defteri yedeği: HKLM\SOFTWARE\Adobe\<ad>\<sürüm> InstallPath ve içinde exe varsa
; $0 = anahtar, $1 = exe adı; sonuç $2 ("" ya da "<ad> <sürüm>")
Function ScanReg
  Exch $1
  Exch
  Exch $0
  Push $3
  Push $4
  Push $5
  StrCpy $2 ""
  SetRegView 64
  StrCpy $3 0
  ${Do}
    EnumRegKey $4 HKLM "SOFTWARE\Adobe\$0" $3
    ${IfThen} $4 == "" ${|} ${ExitDo} ${|}
    ReadRegStr $5 HKLM "SOFTWARE\Adobe\$0\$4" "InstallPath"
    ${If} $5 != ""
    ${AndIf} ${FileExists} "$5\$1"
      StrCpy $2 "$0 $4"
    ${EndIf}
    IntOp $3 $3 + 1
  ${Loop}
  SetRegView lastused
  Pop $5
  Pop $4
  Pop $3
  Pop $0
  Pop $1
FunctionEnd

Function DetectApps
  Push "Adobe After Effects*"
  Push "Support Files\AfterFX.exe"
  Call ScanAdobe
  StrCpy $AEFound $2
  ${If} $AEFound == ""
    Push "After Effects"
    Push "AfterFX.exe"
    Call ScanReg
    StrCpy $AEFound $2
  ${EndIf}
  Push "Adobe Premiere Pro*"
  Push "Adobe Premiere Pro.exe"
  Call ScanAdobe
  StrCpy $PRFound $2
  ${If} $PRFound == ""
    Push "Premiere Pro"
    Push "Adobe Premiere Pro.exe"
    Call ScanReg
    StrCpy $PRFound $2
  ${EndIf}
FunctionEnd

; "AE,PPRO" biçimindeki seçimi $AE / $PR'ye uygular
Function ApplyAppList
  Exch $0
  StrCpy $AE 0
  StrCpy $PR 0
  ${StrStr} $1 "$0" "AE"
  ${IfThen} $1 != "" ${|} StrCpy $AE 1 ${|}
  ${StrStr} $1 "$0" "PPRO"
  ${IfThen} $1 != "" ${|} StrCpy $PR 1 ${|}
  ${StrStr} $1 "$0" "PR"
  ${IfThen} $1 != "" ${|} StrCpy $PR 1 ${|}
  Pop $0
FunctionEnd

Function .onInit
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/LANG=" $R1
  ${IfNot} ${Errors}
    ${If} $R1 == "EN"
      StrCpy $LANGUAGE ${LANG_ENGLISH}
    ${ElseIf} $R1 == "TR"
      StrCpy $LANGUAGE ${LANG_TURKISH}
    ${EndIf}
  ${EndIf}

  Call DetectApps
  ; Varsayılan: bulunan uygulamalar işaretli; hiçbiri bulunamazsa ikisi de
  StrCpy $AE 0
  StrCpy $PR 0
  ${IfThen} $AEFound != "" ${|} StrCpy $AE 1 ${|}
  ${IfThen} $PRFound != "" ${|} StrCpy $PR 1 ${|}
  ${If} $AE == 0
  ${AndIf} $PR == 0
    StrCpy $AE 1
    StrCpy $PR 1
  ${EndIf}
  ; Önceki kurulumdaki seçim varsa onu koru
  ReadRegStr $R2 HKCU "${APPKEY}" "Apps"
  ${If} $R2 != ""
    Push $R2
    Call ApplyAppList
  ${EndIf}
  ; Komut satırı her şeyi geçersiz kılar: /APPS=AE  /APPS=PPRO  /APPS=AE,PPRO
  ClearErrors
  ${GetOptions} $R0 "/APPS=" $R1
  ${IfNot} ${Errors}
    Push $R1
    Call ApplyAppList
  ${EndIf}
  ${If} $AE == 0
  ${AndIf} $PR == 0
    StrCpy $AE 1
    StrCpy $PR 1
  ${EndIf}
FunctionEnd

; ---------------- Uygulama seçimi sayfası ----------------
Function AppsPage
  !insertmacro MUI_HEADER_TEXT "$(AppsTitle)" "$(AppsSub)"
  nsDialogs::Create 1018
  Pop $0
  ${IfThen} $0 == error ${|} Abort ${|}
  SetCtlColors $0 "${C_TX}" "${C_BG}"
  CreateFont $R8 "$(^Font)" 10 700
  CreateFont $R7 "$(^Font)" "$(^FontSize)" 400

  ${NSD_CreateLabel} 0 0 100% 22u "$(AppsIntro)"
  Pop $1
  SetCtlColors $1 "${C_MUT}" "${C_BG}"

  ; After Effects
  ${NSD_CreateCheckbox} 4u 30u 280u 13u "  After Effects"
  Pop $hAE
  System::Call 'UXTHEME::SetWindowTheme(p $hAE, w " ", w " ")'
  SetCtlColors $hAE "${C_TX}" "${C_BG}"
  SendMessage $hAE ${WM_SETFONT} $R8 1
  ${If} $AE == 1
    ${NSD_Check} $hAE
  ${EndIf}
  ${If} $AEFound != ""
    StrCpy $2 "$(Found) $AEFound"
  ${Else}
    StrCpy $2 "$(NotFound)"
  ${EndIf}
  ${NSD_CreateLabel} 20u 44u 270u 11u "$2"
  Pop $1
  SetCtlColors $1 "${C_MUT}" "${C_BG}"

  ; Premiere Pro
  ${NSD_CreateCheckbox} 4u 62u 280u 13u "  Premiere Pro"
  Pop $hPR
  System::Call 'UXTHEME::SetWindowTheme(p $hPR, w " ", w " ")'
  SetCtlColors $hPR "${C_TX}" "${C_BG}"
  SendMessage $hPR ${WM_SETFONT} $R8 1
  ${If} $PR == 1
    ${NSD_Check} $hPR
  ${EndIf}
  ${If} $PRFound != ""
    StrCpy $2 "$(Found) $PRFound"
  ${Else}
    StrCpy $2 "$(NotFound)"
  ${EndIf}
  ${NSD_CreateLabel} 20u 76u 270u 11u "$2"
  Pop $1
  SetCtlColors $1 "${C_MUT}" "${C_BG}"

  ; limon ince çizgi + not
  ${NSD_CreateLabel} 0 98u 100% 1u ""
  Pop $1
  SetCtlColors $1 "" "${C_LIME}"
  ${NSD_CreateLabel} 0 104u 100% 30u "$(AppsNote)"
  Pop $1
  SetCtlColors $1 "${C_MUT}" "${C_BG}"

  nsDialogs::Show
FunctionEnd

Function AppsLeave
  ${NSD_GetState} $hAE $0
  ${NSD_GetState} $hPR $1
  ${If} $0 != ${BST_CHECKED}
  ${AndIf} $1 != ${BST_CHECKED}
    MessageBox MB_OK|MB_ICONEXCLAMATION "$(AppsNone)"
    Abort
  ${EndIf}
  StrCpy $AE 0
  StrCpy $PR 0
  ${IfThen} $0 == ${BST_CHECKED} ${|} StrCpy $AE 1 ${|}
  ${IfThen} $1 == ${BST_CHECKED} ${|} StrCpy $PR 1 ${|}
FunctionEnd

; manifest.xml'den <Host Name="$0" ...> satırını kaldırır (Mac yükleyicisiyle aynı kural)
Function StripHost
  Exch $0
  Push $1
  Push $2
  Push $3
  Push $4
  StrCpy $4 "$INSTDIR\CSXS\manifest.xml"
  ClearErrors
  FileOpen $1 "$4" r
  FileOpen $2 "$4.tmp" w
  ${If} ${Errors}
    DetailPrint "manifest.xml: !"
    Goto end
  ${EndIf}
  ${Do}
    ClearErrors
    FileRead $1 $3
    ${IfThen} ${Errors} ${|} ${ExitDo} ${|}
    Push $3
    ${StrStr} $3 "$3" '<Host Name="$0"'
    ${If} $3 == ""
      Pop $3
      FileWrite $2 $3
    ${Else}
      Pop $3
      DetailPrint "manifest.xml: -$0"
    ${EndIf}
  ${Loop}
  FileClose $1
  FileClose $2
  Delete "$4"
  Rename "$4.tmp" "$4"
  end:
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

; ---------------- Kurulum ----------------
Section "FLUX" SecMain
  ; Makine geneli eski kurulum varsa (Program Files) temizlemeyi öner — ayrı, açık adım
  Call OldSystemCleanup

  ; Eski sürümler (Kinetik, eski Moraj) temizlenir
  !insertmacro CLEAN_OLD
  RMDir /r "$APPDATA\Adobe\CEP\extensions\com.kinetik.panel"
  RMDir /r "${EXTDIR}"
  SetOutPath "${EXTDIR}"
  ; Panel (lisanslı lic_* dosyaları dahil). Geliştirme dosyaları alınmaz.
  File /r /x .git /x .gitignore /x tools /x README.md "${PANELSRC}\*"

  ; Seçilmeyen uygulama manifest'ten çıkarılır
  StrCpy $R0 ""
  ${If} $AE == 1
    StrCpy $R0 "AE"
  ${Else}
    Push "AEFT"
    Call StripHost
  ${EndIf}
  ${If} $PR == 1
    ${If} $R0 == ""
      StrCpy $R0 "PPRO"
    ${Else}
      StrCpy $R0 "$R0,PPRO"
    ${EndIf}
  ${Else}
    Push "PPRO"
    Call StripHost
  ${EndIf}
  WriteRegStr HKCU "${APPKEY}" "Apps" "$R0"

  ; İmzasız (CEP) eklentilere izin — yalnızca bu kullanıcı için (HKCU)
  ; CSXS.9-12: After Effects / Premiere 2019-2025;  13-14: sonraki sürümler için hazır
  WriteRegStr HKCU "Software\Adobe\CSXS.9" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\Adobe\CSXS.10" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\Adobe\CSXS.11" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\Adobe\CSXS.12" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\Adobe\CSXS.13" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\Adobe\CSXS.14" "PlayerDebugMode" "1"

  ; Kaldırıcı: Ayarlar > Uygulamalar (HKCU) ve Başlat menüsü
  CreateDirectory "$APPDATA\FLUX"
  WriteUninstaller "$APPDATA\FLUX\FLUX Kaldir.exe"
  CreateDirectory "$SMPROGRAMS\FLUX"
  CreateShortcut "$SMPROGRAMS\FLUX\FLUX Kaldır.lnk" "$APPDATA\FLUX\FLUX Kaldir.exe"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "FLUX (After Effects + Premiere Pro)"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "FLUX"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$APPDATA\FLUX\FLUX Kaldir.exe,0"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$APPDATA\FLUX\FLUX Kaldir.exe"'
  WriteRegStr HKCU "${UNKEY}" "QuietUninstallString" '"$APPDATA\FLUX\FLUX Kaldir.exe" /S'
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "${EXTDIR}"
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1
  ${GetSize} "${EXTDIR}" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${UNKEY}" "EstimatedSize" "$0"

  ; Bitiş sayfası metni (seçime göre)
  ${If} $AE == 1
  ${AndIf} $PR == 1
    StrCpy $FinText "$(FTextBoth)"
  ${ElseIf} $AE == 1
    StrCpy $FinText "$(FTextAE)"
  ${Else}
    StrCpy $FinText "$(FTextPR)"
  ${EndIf}
  StrCpy $FinText "$FinText$\r$\n$\r$\n$(FTextTail)"
SectionEnd

; ---------------- Kaldırma ----------------
Function un.onInit
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/LANG=" $R1
  ${IfNot} ${Errors}
    ${If} $R1 == "EN"
      StrCpy $LANGUAGE ${LANG_ENGLISH}
    ${EndIf}
  ${EndIf}
FunctionEnd

Section "Uninstall"
  RMDir /r "${EXTDIR}"
  !insertmacro CLEAN_NEW
  !insertmacro CLEAN_OLD
SectionEnd
