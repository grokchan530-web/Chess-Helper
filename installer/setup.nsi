Unicode true
RequestExecutionLevel user
CRCCheck force
SetCompressor /SOLID lzma
!include "MUI2.nsh"
!include "nsDialogs.nsh"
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

Var Browser
Var Picker
Var LaunchBox
Var Launch
Var Address
Var FolderEdit

Page custom ChooseBrowser ReadChoice
!insertmacro MUI_PAGE_INSTFILES
Page custom FinishSetup
!define MUI_UNCONFIRMPAGE_TEXT_TOP "First remove Chess Helper from your browser's Extensions page. Click Uninstall to delete the local extension files."
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Function ChooseBrowser
  !insertmacro MUI_HEADER_TEXT "Set up Chess Helper" "Choose the browser you use for chess."
  nsDialogs::Create 1018
  Pop $0
  ${NSD_CreateLabel} 0 0 100% 25u "Setup will install the extension files for your Windows account. You will need to approve the extension in your browser."
  Pop $0
  ${NSD_CreateDropList} 0 32u 100% 90u ""
  Pop $Picker
  ${NSD_CB_AddString} $Picker "Brave"
  ${NSD_CB_AddString} $Picker "Google Chrome"
  ${NSD_CB_AddString} $Picker "Microsoft Edge"

  ReadRegStr $0 HKCU "Software\Microsoft\Windows\Shell\Associations\UrlAssociations\https\UserChoice" "ProgId"
  StrCpy $1 $0 9
  StrCpy $2 $0 10
  ${If} $1 == "BraveHTML"
    StrCpy $Browser "Brave"
  ${ElseIf} $2 == "ChromeHTML"
    StrCpy $Browser "Google Chrome"
  ${ElseIf} $1 == "MSEdgeHTM"
    StrCpy $Browser "Microsoft Edge"
  ${Else}
    StrCpy $Browser ""
  ${EndIf}
  ${If} $Browser == ""
    StrCpy $0 "Choose a supported browser from the list above."
  ${Else}
    ${NSD_CB_SelectStringExact} $Picker "$Browser"
    StrCpy $0 "Windows default detected: $Browser"
  ${EndIf}
  ${NSD_CreateLabel} 0 52u 100% 18u "$0"
  Pop $0
  ${NSD_CreateCheckbox} 0 78u 100% 16u "Open the browser's Extensions page after installing"
  Pop $LaunchBox
  ${NSD_Check} $LaunchBox
  ${NSD_CreateLabel} 0 108u 100% 34u "Installation folder:$\r$\n$INSTDIR\extension"
  Pop $0
  nsDialogs::Show
FunctionEnd

Function ReadChoice
  ${NSD_GetText} $Picker $Browser
  ${If} $Browser == ""
    MessageBox MB_OK "Select Brave, Chrome or Edge to continue."
    Abort
  ${EndIf}
  ${NSD_GetState} $LaunchBox $Launch
  ${If} $Browser == "Brave"
    StrCpy $Address "brave://extensions/"
  ${ElseIf} $Browser == "Microsoft Edge"
    StrCpy $Address "edge://extensions/"
  ${Else}
    StrCpy $Address "chrome://extensions/"
  ${EndIf}
FunctionEnd

Section "Install"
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
SectionEnd

Function OpenBrowser
  ${If} $Browser == "Brave"
    StrCpy $1 "BraveSoftware\Brave-Browser\Application\brave.exe"
  ${ElseIf} $Browser == "Microsoft Edge"
    StrCpy $1 "Microsoft\Edge\Application\msedge.exe"
  ${Else}
    StrCpy $1 "Google\Chrome\Application\chrome.exe"
  ${EndIf}
  StrCpy $2 "$PROGRAMFILES\$1"
  ${If} ${RunningX64}
    ${If} ${FileExists} "$PROGRAMFILES64\$1"
      StrCpy $2 "$PROGRAMFILES64\$1"
    ${EndIf}
  ${EndIf}
  ${IfNot} ${FileExists} "$2"
    StrCpy $2 "$LOCALAPPDATA\$1"
  ${EndIf}
  ClearErrors
  Exec '"$2" "$Address"'
  ${If} ${Errors}
    MessageBox MB_OK "Open $Browser and enter $Address in the address bar to finish."
  ${EndIf}
FunctionEnd

Function CopyFolder
  Pop $0
  SendMessage $FolderEdit ${EM_SETSEL} 0 -1
  SendMessage $FolderEdit ${WM_COPY} 0 0
  ${NSD_SetFocus} $FolderEdit
FunctionEnd

Function FinishSetup
  !insertmacro MUI_HEADER_TEXT "Finish in $Browser" "Your files are installed. Enable Chess Helper in your browser."
  nsDialogs::Create 1018
  Pop $0
  ${NSD_CreateLabel} 0 0 100% 15u "1. In $Browser, go to $Address"
  Pop $0
  ${NSD_CreateLabel} 0 21u 100% 26u "2. Turn on Developer mode, then click Load unpacked."
  Pop $0
  ${NSD_CreateLabel} 0 45u 100% 20u "3. Paste this path into the folder picker and click Select Folder."
  Pop $0
  ${NSD_CreateText} 0 65u 100% 14u "$INSTDIR\extension"
  Pop $FolderEdit
  SendMessage $FolderEdit ${EM_SETREADONLY} 1 0
  ${NSD_CreateButton} 0 86u 96u 18u "Copy folder path"
  Pop $0
  ${NSD_OnClick} $0 CopyFolder
  ${NSD_CreateLabel} 0 116u 100% 27u "Updating? Disable old copies. Reload Chess Helper and check version ${VERSION}. If the version differs, load the folder above."
  Pop $0
  ${If} $Launch == ${BST_CHECKED}
    Call OpenBrowser
  ${EndIf}
  nsDialogs::Show
FunctionEnd

Section "Uninstall"
  !insertmacro RemoveFiles
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${APPKEY}"
SectionEnd
