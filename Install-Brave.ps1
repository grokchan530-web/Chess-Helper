#Requires -Version 5.1
[CmdletBinding(SupportsShouldProcess)]
param(
    [string] $Destination = (Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Chess Helper/extension'),
    [switch] $NoLaunch
)

$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot 'extension'
$manifest = Get-Content -LiteralPath (Join-Path $source 'manifest.json') -Raw | ConvertFrom-Json
if ($manifest.name -ne 'Chess Helper' -or $manifest.manifest_version -ne 3) {
    throw 'Expected the Chess Helper extension next to this script.'
}
if (Test-Path -LiteralPath $Destination) {
    $oldManifest = Join-Path $Destination 'manifest.json'
    if (Test-Path -LiteralPath $oldManifest) {
        $old = Get-Content -LiteralPath $oldManifest -Raw | ConvertFrom-Json
        if ($old.name -ne $manifest.name) { throw 'Another extension uses this folder.' }
    } elseif (Get-ChildItem -LiteralPath $Destination -Force) {
        throw 'Choose an empty folder or an existing Chess Helper installation.'
    }
}

if (-not $PSCmdlet.ShouldProcess($Destination, "Install Chess Helper $($manifest.version)")) { return }
$folder = [IO.Directory]::CreateDirectory($Destination).FullName
if ($folder -eq $source) { throw 'Choose a destination outside the source folder.' }

# Only install extension assets. No browser settings, policies or profiles are edited.
$files = @(Get-ChildItem -LiteralPath $source -File) + @(Get-ChildItem -LiteralPath (Join-Path $source 'vendor') -File)
foreach ($file in $files) {
    $path = Join-Path $folder $file.FullName.Substring($source.Length + 1)
    [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($path))
    Copy-Item -LiteralPath $file.FullName -Destination $path -Force
    if ((Get-FileHash -LiteralPath $path).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash) {
        throw "Installed file does not match the source: $path"
    }
}
Write-Output "Chess Helper $($manifest.version) installed and verified in $folder"
Write-Output "At brave://extensions/ disable old copies. Reload and verify version $($manifest.version). If needed, enable Developer mode and Load unpacked from the folder above."
if ($NoLaunch) { return }

$brave = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA) |
    Where-Object { $_ } |
    ForEach-Object { Join-Path $_ 'BraveSoftware/Brave-Browser/Application/brave.exe' } |
    Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } |
    Select-Object -First 1
if ($brave) {
    Start-Process -FilePath $brave -ArgumentList 'brave://extensions/'
    Start-Process -FilePath 'explorer.exe' -ArgumentList ('"' + $folder + '"')
} else {
    Write-Warning 'Brave was not found in the standard Windows locations. Open brave://extensions/ manually.'
}
