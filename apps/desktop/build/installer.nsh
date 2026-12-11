; OpenReel Desktop Custom NSIS Installer & Uninstaller Script

!ifndef BUILD_UNINSTALLER
  !include "WordFunc.nsh"

  Var OpenReelPathsDialog
  Var ProjectDirInput
  Var ExportDirInput
  Var McpDirInput
  Var TempDirInput
  Var ProjectDirBrowseBtn
  Var ExportDirBrowseBtn
  Var McpDirBrowseBtn
  Var TempDirBrowseBtn

  Var OpenReelProjectDir
  Var OpenReelExportDir
  Var OpenReelMcpDir
  Var OpenReelTempDir

  Var EscapedInstallDir
  Var EscapedProjectDir
  Var EscapedExportDir
  Var EscapedMcpDir
  Var EscapedTempDir

  !macro customInit
    ${If} $installMode == "all"
      SetShellVarContext current
    ${EndIf}
    StrCpy $OpenReelProjectDir "$DOCUMENTS\OpenReel\Projects"
    StrCpy $OpenReelExportDir "$DOCUMENTS\OpenReel\Exports"
    StrCpy $OpenReelMcpDir "$PROFILE\.openreel"
    StrCpy $OpenReelTempDir "$LOCALAPPDATA\OpenReel\Temp"
    ${If} $installMode == "all"
      SetShellVarContext all
    ${EndIf}
  !macroend

  !macro OpenReelEscapeJson INPUT_VAR OUTPUT_VAR
    StrCpy ${OUTPUT_VAR} "${INPUT_VAR}"
    ${WordReplace} "${OUTPUT_VAR}" "\" "\\" "+" ${OUTPUT_VAR}
    ${WordReplace} "${OUTPUT_VAR}" '"' '\"' "+" ${OUTPUT_VAR}
  !macroend

  !macro customPageAfterChangeDir
    Function OpenReelPathsPageCreate
      ${if} ${isUpdated}
        Abort
      ${endif}

      !insertmacro MUI_HEADER_TEXT "自定义数据与路径配置" "选择工程、导出、MCP 及临时缓存文件的默认保存位置"

      nsDialogs::Create 1018
      Pop $OpenReelPathsDialog
      ${If} $OpenReelPathsDialog == error
        Abort
      ${EndIf}

      ${NSD_CreateLabel} 0 0 300u 14u "请设置以下默认存储路径（安装后可在应用“设置”中随时修改）："
      Pop $0

      ; 1. 工程目录
      ${NSD_CreateLabel} 0 18u 300u 10u "工程目录（默认保存 .oreel 工程与本地应用数据）："
      Pop $0
      ${NSD_CreateText} 0 29u 242u 12u "$OpenReelProjectDir"
      Pop $ProjectDirInput
      ${NSD_CreateButton} 248u 28u 52u 14u "浏览..."
      Pop $ProjectDirBrowseBtn
      ${NSD_OnClick} $ProjectDirBrowseBtn OpenReelBrowseProjectDir

      ; 2. 导出目录
      ${NSD_CreateLabel} 0 48u 300u 10u "导出目录（视频/音频/动效导出默认另存位置）："
      Pop $0
      ${NSD_CreateText} 0 59u 242u 12u "$OpenReelExportDir"
      Pop $ExportDirInput
      ${NSD_CreateButton} 248u 58u 52u 14u "浏览..."
      Pop $ExportDirBrowseBtn
      ${NSD_OnClick} $ExportDirBrowseBtn OpenReelBrowseExportDir

      ; 3. MCP 保存目录
      ${NSD_CreateLabel} 0 78u 300u 10u "MCP 保存目录（同步存放 mcp-endpoint.json）："
      Pop $0
      ${NSD_CreateText} 0 89u 242u 12u "$OpenReelMcpDir"
      Pop $McpDirInput
      ${NSD_CreateButton} 248u 88u 52u 14u "浏览..."
      Pop $McpDirBrowseBtn
      ${NSD_OnClick} $McpDirBrowseBtn OpenReelBrowseMcpDir

      ; 4. 临时/代理缓存目录
      ${NSD_CreateLabel} 0 108u 300u 10u "临时/代理缓存目录（替代系统临时目录，用于转码与媒体代理）："
      Pop $0
      ${NSD_CreateText} 0 119u 242u 12u "$OpenReelTempDir"
      Pop $TempDirInput
      ${NSD_CreateButton} 248u 118u 52u 14u "浏览..."
      Pop $TempDirBrowseBtn
      ${NSD_OnClick} $TempDirBrowseBtn OpenReelBrowseTempDir

      nsDialogs::Show
    FunctionEnd

    Function OpenReelBrowseProjectDir
      Pop $0
      ${NSD_GetText} $ProjectDirInput $1
      nsDialogs::SelectFolderDialog "选择工程目录" "$1"
      Pop $2
      ${If} $2 != "error"
      ${AndIf} $2 != ""
        ${NSD_SetText} $ProjectDirInput "$2"
      ${EndIf}
    FunctionEnd

    Function OpenReelBrowseExportDir
      Pop $0
      ${NSD_GetText} $ExportDirInput $1
      nsDialogs::SelectFolderDialog "选择导出目录" "$1"
      Pop $2
      ${If} $2 != "error"
      ${AndIf} $2 != ""
        ${NSD_SetText} $ExportDirInput "$2"
      ${EndIf}
    FunctionEnd

    Function OpenReelBrowseMcpDir
      Pop $0
      ${NSD_GetText} $McpDirInput $1
      nsDialogs::SelectFolderDialog "选择 MCP 保存目录" "$1"
      Pop $2
      ${If} $2 != "error"
      ${AndIf} $2 != ""
        ${NSD_SetText} $McpDirInput "$2"
      ${EndIf}
    FunctionEnd

    Function OpenReelBrowseTempDir
      Pop $0
      ${NSD_GetText} $TempDirInput $1
      nsDialogs::SelectFolderDialog "选择临时/代理缓存目录" "$1"
      Pop $2
      ${If} $2 != "error"
      ${AndIf} $2 != ""
        ${NSD_SetText} $TempDirInput "$2"
      ${EndIf}
    FunctionEnd

    Function OpenReelPathsPageLeave
      ${NSD_GetText} $ProjectDirInput $OpenReelProjectDir
      ${NSD_GetText} $ExportDirInput $OpenReelExportDir
      ${NSD_GetText} $McpDirInput $OpenReelMcpDir
      ${NSD_GetText} $TempDirInput $OpenReelTempDir

      ${If} $OpenReelProjectDir == ""
      ${OrIf} $OpenReelExportDir == ""
      ${OrIf} $OpenReelMcpDir == ""
      ${OrIf} $OpenReelTempDir == ""
        MessageBox MB_OK|MB_ICONEXCLAMATION "所有存储路径均不能为空，请填写或选择有效目录。"
        Abort
      ${EndIf}
    FunctionEnd

    Page custom OpenReelPathsPageCreate OpenReelPathsPageLeave
  !macroend

  !macro customInstall
    CreateDirectory "$OpenReelProjectDir"
    CreateDirectory "$OpenReelExportDir"
    CreateDirectory "$OpenReelMcpDir"
    CreateDirectory "$OpenReelTempDir"

    ${If} $installMode == "all"
      SetShellVarContext current
    ${EndIf}

    ${If} ${isUpdated}
    ${AndIf} ${FileExists} "$APPDATA\OpenReel\paths.json"
      ; Auto-update preserves the user's existing in-app path configuration.
    ${Else}
      CreateDirectory "$APPDATA\OpenReel"

      !insertmacro OpenReelEscapeJson "$INSTDIR" $EscapedInstallDir
      !insertmacro OpenReelEscapeJson "$OpenReelProjectDir" $EscapedProjectDir
      !insertmacro OpenReelEscapeJson "$OpenReelExportDir" $EscapedExportDir
      !insertmacro OpenReelEscapeJson "$OpenReelMcpDir" $EscapedMcpDir
      !insertmacro OpenReelEscapeJson "$OpenReelTempDir" $EscapedTempDir

      FileOpen $0 "$APPDATA\OpenReel\paths.json" w
      ${If} $0 != ""
        FileWriteWord $0 0xFEFF
        FileWriteUTF16LE $0 "{$\r$\n"
        FileWriteUTF16LE $0 '  "installDir": "$EscapedInstallDir",$\r$\n'
        FileWriteUTF16LE $0 '  "projectDir": "$EscapedProjectDir",$\r$\n'
        FileWriteUTF16LE $0 '  "exportDir": "$EscapedExportDir",$\r$\n'
        FileWriteUTF16LE $0 '  "mcpDir": "$EscapedMcpDir",$\r$\n'
        FileWriteUTF16LE $0 '  "tempDir": "$EscapedTempDir"$\r$\n'
        FileWriteUTF16LE $0 "}$\r$\n"
        FileClose $0
      ${EndIf}
    ${EndIf}

    ${If} $installMode == "all"
      SetShellVarContext all
    ${EndIf}
  !macroend
!endif

!ifdef BUILD_UNINSTALLER
  !macro customRemoveFiles
    ${if} ${isUpdated}
      CreateDirectory "$PLUGINSDIR\old-install"

      Push ""
      Call un.atomicRMDir
      Pop $R0

      ${if} $R0 != 0
        DetailPrint "File is busy, aborting: $R0"

        # Attempt to restore previous directory
        Push ""
        Call un.restoreFiles
        Pop $R0

        Abort `Can't rename "$INSTDIR" to "$PLUGINSDIR\old-install".`
      ${endif}

      RMDir /r "$INSTDIR"
    ${else}
      Delete "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
      Delete "$INSTDIR\${UNINSTALL_FILENAME}"
      Delete "$INSTDIR\*.dll"
      Delete "$INSTDIR\*.pak"
      Delete "$INSTDIR\*.bin"
      Delete "$INSTDIR\*.dat"
      Delete "$INSTDIR\*.json"
      Delete "$INSTDIR\*.ico"
      Delete "$INSTDIR\*.html"
      Delete "$INSTDIR\*.txt"
      Delete "$INSTDIR\*.yml"
      Delete "$INSTDIR\*.asar"
      RMDir /r "$INSTDIR\resources"
      RMDir /r "$INSTDIR\locales"
      RMDir /r "$INSTDIR\swiftshader"
      RMDir "$INSTDIR"
    ${endif}
  !macroend

  !macro customUnInstall
    ; Preserve user projectDir, exportDir, and %APPDATA%\OpenReel\paths.json
  !macroend
!endif
