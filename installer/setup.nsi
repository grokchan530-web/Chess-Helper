Unicode true
RequestExecutionLevel user
CRCCheck force
SetCompressor /SOLID lzma
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "x64.nsh"
!include "payload.nsh"

Name "Chess Helper"
OutFile "../downloads/Chess-Helper-Setup.exe"
InstallDir "$LOCALAPPDATA\Chess Helper"
!define MUI_ICON "chess.ico"
!define MUI_UNICON "chess.ico"
!define APPKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\ChessHelper"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Chess Helper"
VIAddVersionKey "FileDescription" "Chess Helper extension setup"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Chess Helper contributors"

Var BrowserExe
Var Address
Var Updating

; Opening Setup starts the per-user installation immediately.
AutoCloseWindow true
!insertmacro MUI_PAGE_INSTFILES
!define MUI_UNCONFIRMPAGE_TEXT_TOP "First remove Chess Helper from your browser's Extensions page. Click Uninstall to delete the local extension files."
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

!macro FindBrowser Path Url
  ${If} $BrowserExe == ""
    ${If} ${RunningX64}
    ${AndIf} ${FileExists} "$PROGRAMFILES64\${Path}"
      StrCpy $BrowserExe "$PROGRAMFILES64\${Path}"
    ${ElseIf} ${FileExists} "$PROGRAMFILES\${Path}"
      StrCpy $BrowserExe "$PROGRAMFILES\${Path}"
    ${ElseIf} ${FileExists} "$LOCALAPPDATA\${Path}"
      StrCpy $BrowserExe "$LOCALAPPDATA\${Path}"
    ${EndIf}
    StrCpy $Address "${Url}"
  ${EndIf}
!macroend

!define BRAVE "BraveSoftware\Brave-Browser\Application\brave.exe"
!define CHROME "Google\Chrome\Application\chrome.exe"
!define EDGE "Microsoft\Edge\Application\msedge.exe"

Function DetectBrowser
  ReadRegStr $0 HKCU "Software\Microsoft\Windows\Shell\Associations\UrlAssociations\https\UserChoice" "ProgId"
  StrCpy $1 $0 9
  StrCpy $2 $0 10
  ${If} $2 == "ChromeHTML"
    !insertmacro FindBrowser "${CHROME}" "chrome://extensions/"
  ${ElseIf} $1 == "MSEdgeHTM"
    !insertmacro FindBrowser "${EDGE}" "edge://extensions/"
  ${EndIf}
  ; Prefer Brave when the default is missing or unsupported.
  !insertmacro FindBrowser "${BRAVE}" "brave://extensions/"
  !insertmacro FindBrowser "${CHROME}" "chrome://extensions/"
  !insertmacro FindBrowser "${EDGE}" "edge://extensions/"
FunctionEnd

Section "Install"
  ${If} ${FileExists} "$INSTDIR\extension\manifest.json"
    StrCpy $Updating "yes"
  ${EndIf}
  SetOutPath "$INSTDIR"
  !insertmacro InstallFiles
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "${APPKEY}" "DisplayName" "Chess Helper"
  WriteRegStr HKCU "${APPKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${APPKEY}" "DisplayIcon" "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "${APPKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${APPKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${APPKEY}" "NoRepair" 1

  ; /S only refreshes files. It never opens a browser or Explorer.
  IfSilent done
  Call DetectBrowser
  ${If} $Updating != "yes"
    Exec '"$WINDIR\explorer.exe" /select,"$INSTDIR\extension"'
  ${EndIf}
  ${If} $BrowserExe == ""
    MessageBox MB_OK "Chess Helper is installed at $INSTDIR\extension. Open the Extensions page in Brave, Chrome or Edge to enable it."
  ${Else}
    ClearErrors
    Exec '"$BrowserExe" "$Address"'
    ${If} ${Errors}
      MessageBox MB_OK "Open $Address to finish enabling Chess Helper from $INSTDIR\extension."
    ${EndIf}
  ${EndIf}
  done:
SectionEnd

Section "Uninstall"
  !insertmacro RemoveFiles
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${APPKEY}"
SectionEnd
