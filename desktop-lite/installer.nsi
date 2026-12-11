; Instalador ligero de Ideario Preview para Windows 10/11.
; Usa Microsoft Edge (incluido en Windows) para abrir la app en su propia ventana.
Unicode true
!include "MUI2.nsh"
Name "Ideario Preview"
OutFile "build\Ideario-Preview-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\IdearioPreview"
RequestExecutionLevel user
SetCompressor /SOLID lzma
Var Edge
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Abrir Ideario Preview"
!define MUI_FINISHPAGE_RUN_FUNCTION OpenApp
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\IdearioPreview"
!define ARGS '--app="$INSTDIR\Ideario.html" --user-data-dir="$INSTDIR\perfil" --no-first-run --window-size=1400,900'

Function FindEdge
  StrCpy $Edge "$PROGRAMFILES32\Microsoft\Edge\Application\msedge.exe"
  IfFileExists $Edge done
  StrCpy $Edge "$PROGRAMFILES64\Microsoft\Edge\Application\msedge.exe"
  IfFileExists $Edge done
  StrCpy $Edge "$LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe"
  IfFileExists $Edge done
  StrCpy $Edge ""
  done:
FunctionEnd

Function OpenApp
  StrCmp $Edge "" 0 +3
  ExecShell "open" "$INSTDIR\Ideario.html"
  Return
  Exec '"$Edge" ${ARGS}'
FunctionEnd

Section "Ideario Preview"
  SetOutPath "$INSTDIR"
  File "build\Ideario.html"
  File "icon.ico"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  Call FindEdge
  CreateDirectory "$SMPROGRAMS\Ideario Preview"
  StrCmp $Edge "" noedge
    CreateShortCut "$DESKTOP\Ideario Preview.lnk" "$Edge" '${ARGS}' "$INSTDIR\icon.ico"
    CreateShortCut "$SMPROGRAMS\Ideario Preview\Ideario Preview.lnk" "$Edge" '${ARGS}' "$INSTDIR\icon.ico"
    Goto shortcuts_done
  noedge:
    CreateShortCut "$DESKTOP\Ideario Preview.lnk" "$INSTDIR\Ideario.html" "" "$INSTDIR\icon.ico"
    CreateShortCut "$SMPROGRAMS\Ideario Preview\Ideario Preview.lnk" "$INSTDIR\Ideario.html" "" "$INSTDIR\icon.ico"
  shortcuts_done:
  CreateShortCut "$SMPROGRAMS\Ideario Preview\Desinstalar.lnk" "$INSTDIR\Desinstalar.exe"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayName" "Ideario Preview"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayVersion" "1.0.0"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "Publisher" "Ideario"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\Ideario Preview.lnk"
  RMDir /r "$SMPROGRAMS\Ideario Preview"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNINSTALL_KEY}"
SectionEnd
