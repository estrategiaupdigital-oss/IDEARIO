; Ayudante «Abrir con…» de Ideario App para Windows.
; Windows lo abre con enlaces ideario-abrir:<navegador>/<https://…> y abre el link en ese navegador.
; No muestra ventanas salvo si el navegador no está instalado.
Unicode true
!include "FileFunc.nsh"
!include "LogicLib.nsh"
Name "Ideario App · Abrir con"
OutFile "build\ideario-abrir.exe"
Icon "icon.ico"
RequestExecutionLevel user
SilentInstall silent
SetCompressor /SOLID lzma
VIProductVersion "3.1.0.0"
VIAddVersionKey /LANG=1034 "ProductName" "Ideario App"
VIAddVersionKey /LANG=1034 "FileDescription" "Ideario App: abrir links en el navegador elegido"
VIAddVersionKey /LANG=1034 "FileVersion" "3.1.0"
VIAddVersionKey /LANG=1034 "CompanyName" "Ideario"
VIAddVersionKey /LANG=1034 "LegalCopyright" "Ideario"

Var Exe

!macro TryPath path
  ${If} $Exe == ""
    IfFileExists "${path}" 0 +2
    StrCpy $Exe "${path}"
  ${EndIf}
!macroend
!macro TryAppPath name
  ${If} $Exe == ""
    ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\App Paths\${name}" ""
    ${If} $0 == ""
      ReadRegStr $0 HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${name}" ""
    ${EndIf}
    ${If} $0 != ""
      StrCpy $1 $0 1
      ${If} $1 == '"'
        StrCpy $0 $0 "" 1
        StrCpy $0 $0 -1
      ${EndIf}
      IfFileExists "$0" 0 +2
      StrCpy $Exe "$0"
    ${EndIf}
  ${EndIf}
!macroend

Section
  ${GetParameters} $R0
  ; Quita espacios y comillas alrededor.
  trim:
  StrCpy $0 $R0 1
  ${If} $0 == " "
  ${OrIf} $0 == '"'
    StrCpy $R0 $R0 "" 1
    Goto trim
  ${EndIf}
  trim_end:
  StrCpy $0 $R0 1 -1
  ${If} $0 == " "
  ${OrIf} $0 == '"'
    StrCpy $R0 $R0 -1
    Goto trim_end
  ${EndIf}
  StrCpy $0 $R0 14
  StrCmp $0 "ideario-abrir:" 0 quit
  StrCpy $R0 $R0 "" 14
  ; navegador = hasta la primera «/»; link = el resto.
  StrCpy $2 0
  find:
  StrCpy $0 $R0 1 $2
  StrCmp $0 "" quit
  StrCmp $0 "/" found
  IntOp $2 $2 + 1
  Goto find
  found:
  StrCpy $R1 $R0 $2
  IntOp $2 $2 + 1
  StrCpy $R2 $R0 "" $2
  ; Solo links web, sin comillas (se pasan como un único argumento).
  StrCpy $0 $R2 8
  StrCpy $1 $R2 7
  ${If} $0 != "https://"
  ${AndIf} $1 != "http://"
    Goto quit
  ${EndIf}
  StrCpy $2 0
  scan:
  StrCpy $0 $R2 1 $2
  StrCmp $0 "" scan_done
  StrCmp $0 '"' quit
  IntOp $2 $2 + 1
  Goto scan
  scan_done:
  StrCpy $Exe ""
  ${If} $R1 == "chrome"
    StrCpy $R3 "Google Chrome"
    !insertmacro TryAppPath "chrome.exe"
    !insertmacro TryPath "$PROGRAMFILES64\Google\Chrome\Application\chrome.exe"
    !insertmacro TryPath "$PROGRAMFILES32\Google\Chrome\Application\chrome.exe"
    !insertmacro TryPath "$LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
  ${ElseIf} $R1 == "edge"
    StrCpy $R3 "Microsoft Edge"
    !insertmacro TryAppPath "msedge.exe"
    !insertmacro TryPath "$PROGRAMFILES32\Microsoft\Edge\Application\msedge.exe"
    !insertmacro TryPath "$PROGRAMFILES64\Microsoft\Edge\Application\msedge.exe"
    !insertmacro TryPath "$LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe"
  ${ElseIf} $R1 == "firefox"
    StrCpy $R3 "Firefox"
    !insertmacro TryAppPath "firefox.exe"
    !insertmacro TryPath "$PROGRAMFILES64\Mozilla Firefox\firefox.exe"
    !insertmacro TryPath "$PROGRAMFILES32\Mozilla Firefox\firefox.exe"
    !insertmacro TryPath "$LOCALAPPDATA\Mozilla Firefox\firefox.exe"
  ${ElseIf} $R1 == "brave"
    StrCpy $R3 "Brave"
    !insertmacro TryAppPath "brave.exe"
    !insertmacro TryPath "$PROGRAMFILES64\BraveSoftware\Brave-Browser\Application\brave.exe"
    !insertmacro TryPath "$PROGRAMFILES32\BraveSoftware\Brave-Browser\Application\brave.exe"
    !insertmacro TryPath "$LOCALAPPDATA\BraveSoftware\Brave-Browser\Application\brave.exe"
  ${ElseIf} $R1 == "opera"
    StrCpy $R3 "Opera"
    !insertmacro TryAppPath "opera.exe"
    !insertmacro TryPath "$LOCALAPPDATA\Programs\Opera\opera.exe"
    !insertmacro TryPath "$LOCALAPPDATA\Programs\Opera GX\opera.exe"
  ${Else}
    Goto quit
  ${EndIf}
  ${If} $Exe == ""
    MessageBox MB_ICONINFORMATION "$R3 no está instalado en este computador.$\r$\nElige otro navegador en Ideario."
    Goto quit
  ${EndIf}
  Exec '"$Exe" "$R2"'
  quit:
SectionEnd
