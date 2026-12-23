; Instalador de Ideario App para Windows 10/11.
; Abre el servidor del equipo en su propia ventana con Microsoft Edge (incluido en Windows),
; así funcionan el inicio de sesión con Google, la sincronización en vivo y las notificaciones.
Unicode true
!include "MUI2.nsh"
!include "nsDialogs.nsh"
!include "LogicLib.nsh"
!include "StrFunc.nsh"
${StrStr}
Name "Ideario App"
OutFile "build\Ideario-App-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\IdearioApp"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!ifndef IDEARIO_URL
  !define IDEARIO_URL ""
!endif
Var Browser
Var Found
Var Address
Var AddressField
!define MUI_ICON "icon.ico"
; Imagen de marca en bienvenida y final, y logo en el encabezado de cada paso.
!define MUI_WELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_ABORTWARNING
!define MUI_ABORTWARNING_TEXT "¿Seguro que quieres cancelar la instalación de Ideario App?"
!define MUI_WELCOMEPAGE_TITLE "Bienvenida a Ideario App"
!define MUI_WELCOMEPAGE_TEXT "Este asistente instala Ideario App en tu computador como una app de Windows: con su propia ventana, en el menú Inicio y con avisos que llegan como Ideario App.$\r$\n$\r$\nAl terminar se abre Microsoft Edge con el botón Instalar Ideario App: púlsalo y confirma.$\r$\n$\r$\nHaz clic en Siguiente para continuar."
!define MUI_FINISHPAGE_TITLE "Ideario App está lista"
!define MUI_FINISHPAGE_TEXT "Último paso: en la ventana de Edge que se abre, pulsa Instalar Ideario App y confirma con Instalar.$\r$\n$\r$\nDespués entra con tu cuenta de Google y activa los avisos en Editar perfil, Notificaciones."
BrandingText "Ideario App"
VIProductVersion "3.1.0.0"
VIAddVersionKey /LANG=1034 "ProductName" "Ideario App"
VIAddVersionKey /LANG=1034 "FileDescription" "Instalador de Ideario App"
VIAddVersionKey /LANG=1034 "FileVersion" "3.1.0"
VIAddVersionKey /LANG=1034 "ProductVersion" "3.1.0"
VIAddVersionKey /LANG=1034 "CompanyName" "Ideario"
VIAddVersionKey /LANG=1034 "LegalCopyright" "Ideario"
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Abrir Edge para instalar Ideario App"
!define MUI_FINISHPAGE_RUN_FUNCTION OpenApp
!insertmacro MUI_PAGE_WELCOME
Page custom AddressPage AddressLeave
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_LANGUAGE "Spanish"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\IdearioApp"

Function .onInit
  ; Si el instalador trae la dirección del equipo, se usa siempre y no se pregunta.
  StrCpy $Address "${IDEARIO_URL}"
  StrCmp $Address "" 0 +2
  ReadRegStr $Address HKCU "Software\IdearioApp" "Direccion"
FunctionEnd

Function AddressPage
  StrCmp "${IDEARIO_URL}" "" +2 0
  Abort
  !insertmacro MUI_HEADER_TEXT "Dirección del equipo" "La dirección de Ideario App en Render."
  nsDialogs::Create 1018
  Pop $0
  ${NSD_CreateLabel} 0 0 100% 36u "Pega la dirección de tu espacio de trabajo (la que termina en .onrender.com), por ejemplo:$\r$\nhttps://ideario-abc1.onrender.com"
  Pop $0
  ${NSD_CreateText} 0 44u 100% 13u "$Address"
  Pop $AddressField
  nsDialogs::Show
FunctionEnd

Function AddressLeave
  ${NSD_GetText} $AddressField $Address
  ; Limpia la dirección: quita espacios, "https://" repetidos y todo lo que vaya después del dominio.
  Call TrimAddress
  clean:
  StrCpy $0 $Address 8
  StrCmp $0 "https://" 0 +3
  StrCpy $Address $Address "" 8
  Goto clean
  StrCpy $0 $Address 7
  StrCmp $0 "http://" 0 +3
  StrCpy $Address $Address "" 7
  Goto clean
  StrCpy $2 0
  cut:
  StrCpy $0 $Address 1 $2
  StrCmp $0 "" cut_done
  StrCmp $0 "/" 0 +3
  StrCpy $Address $Address $2
  Goto cut_done
  IntOp $2 $2 + 1
  Goto cut
  cut_done:
  ${StrStr} $1 $Address "."
  ${If} $Address == ""
  ${OrIf} $1 == ""
    MessageBox MB_ICONEXCLAMATION "Escribe la dirección de tu espacio de trabajo, por ejemplo:$\r$\nhttps://ideario-abc1.onrender.com"
    Abort
  ${EndIf}
  StrCpy $Address "https://$Address"
  ${NSD_SetText} $AddressField $Address
FunctionEnd

Function TrimAddress
  trim_start:
  StrCpy $0 $Address 1
  StrCmp $0 " " 0 trim_end
  StrCpy $Address $Address "" 1
  Goto trim_start
  trim_end:
  StrCpy $0 $Address 1 -1
  StrCmp $0 " " 0 +3
  StrCpy $Address $Address -1
  Goto trim_end
FunctionEnd

Function FindBrowser
  StrCpy $Browser "$PROGRAMFILES32\Microsoft\Edge\Application\msedge.exe"
  IfFileExists $Browser done
  StrCpy $Browser "$PROGRAMFILES64\Microsoft\Edge\Application\msedge.exe"
  IfFileExists $Browser done
  StrCpy $Browser "$LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe"
  IfFileExists $Browser done
  StrCpy $Browser "$PROGRAMFILES64\Google\Chrome\Application\chrome.exe"
  IfFileExists $Browser done
  StrCpy $Browser "$PROGRAMFILES32\Google\Chrome\Application\chrome.exe"
  IfFileExists $Browser done
  StrCpy $Browser "$LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
  IfFileExists $Browser done
  StrCpy $Browser ""
  done:
FunctionEnd

; Navegadores instalados: Ideario los muestra en «Abrir con…» de los links de tareas.
!macro Has key path
  ${StrStr} $9 "$Found," "${key},"
  ${If} $9 == ""
  ${AndIf} ${FileExists} "${path}"
    ${If} $Found == ""
      StrCpy $Found "${key}"
    ${Else}
      StrCpy $Found "$Found,${key}"
    ${EndIf}
  ${EndIf}
!macroend
Function FindBrowsers
  StrCpy $Found ""
  !insertmacro Has "chrome" "$PROGRAMFILES64\Google\Chrome\Application\chrome.exe"
  !insertmacro Has "chrome" "$PROGRAMFILES32\Google\Chrome\Application\chrome.exe"
  !insertmacro Has "chrome" "$LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
  !insertmacro Has "edge" "$PROGRAMFILES32\Microsoft\Edge\Application\msedge.exe"
  !insertmacro Has "edge" "$PROGRAMFILES64\Microsoft\Edge\Application\msedge.exe"
  !insertmacro Has "firefox" "$PROGRAMFILES64\Mozilla Firefox\firefox.exe"
  !insertmacro Has "firefox" "$PROGRAMFILES32\Mozilla Firefox\firefox.exe"
  !insertmacro Has "firefox" "$LOCALAPPDATA\Mozilla Firefox\firefox.exe"
  !insertmacro Has "brave" "$PROGRAMFILES64\BraveSoftware\Brave-Browser\Application\brave.exe"
  !insertmacro Has "brave" "$LOCALAPPDATA\BraveSoftware\Brave-Browser\Application\brave.exe"
  !insertmacro Has "opera" "$LOCALAPPDATA\Programs\Opera\opera.exe"
FunctionEnd

Function OpenApp
  ; Edge (o Chrome) en una ventana normal: así ofrece instalar Ideario como app de Windows.
  Call FindBrowsers
  StrCpy $0 "$Address/?instalar=1&navegadores=$Found"
  StrCmp $Browser "" 0 +3
  ExecShell "open" "$0"
  Return
  Exec '"$Browser" "$0"'
FunctionEnd

Section "Ideario App"
  ; Quita los accesos de la versión anterior (ventana del navegador): ahora Ideario queda instalada como app de Windows.
  Delete "$DESKTOP\Ideario App.lnk"
  RMDir /r "$SMPROGRAMS\Ideario App"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNINSTALL_KEY}"
  WriteRegStr HKCU "Software\IdearioApp" "Direccion" "$Address"
  ; Ayudante «Abrir con…»: los links de tareas se abren en el navegador que elijas.
  SetOutPath "$INSTDIR"
  File "build\ideario-abrir.exe"
  WriteRegStr HKCU "Software\Classes\ideario-abrir" "" "URL:Ideario App, abrir con"
  WriteRegStr HKCU "Software\Classes\ideario-abrir" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\ideario-abrir\DefaultIcon" "" '"$INSTDIR\ideario-abrir.exe",0'
  WriteRegStr HKCU "Software\Classes\ideario-abrir\shell\open\command" "" '"$INSTDIR\ideario-abrir.exe" "%1"'
  Call FindBrowser
SectionEnd
