#requires -Version 5.1
<#
Stage the v1.0.1 multi-format Windows release assets from an unsigned non-Store
Tauri build and the preserved verified Microsoft Store artifact.

Outputs (as configured in packaging/windows-release/release-config.json):
  e-Munshi-Desktop-Setup-v1.0.1.exe
  e-Munshi-Desktop-Portable-v1.0.1.zip
  e-Munshi-Desktop-x64-v1.0.1.msi
  e-Munshi-Desktop-Store-v1.0.1.msix
  SHA256SUMS.txt
  release-manifest.json
  RELEASE_NOTES.md

Does not sign, tag, publish, submit to Store, or rebuild the Store artifact.
#>
param(
    [string]$Version = "",
    [string]$TargetDir = "src-tauri\target",
    [string]$OutputDir = "release",
    [string]$StoreMsixPath = "",
    [string]$CommitSha = ""
)
$ErrorActionPreference = "Stop"

function Write-Utf8NoBom([string]$Path, [string]$Content) {
    [IO.File]::WriteAllText($Path, $Content, (New-Object Text.UTF8Encoding($false)))
}
function Get-Sha256([string]$Path) {
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}
function Get-SigningStatus([string]$Path) {
    try { return [string](Get-AuthenticodeSignature -FilePath $Path).Status }
    catch { return "Unavailable" }
}

$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\..")).Path
$configPath = Join-Path $root "packaging\windows-release\release-config.json"
if (-not (Test-Path -LiteralPath $configPath -PathType Leaf)) { throw "Windows release config is missing." }
$config = Get-Content -LiteralPath $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
$package = Get-Content -LiteralPath (Join-Path $root "package.json") -Raw -Encoding UTF8 | ConvertFrom-Json

if ([string]::IsNullOrWhiteSpace($Version)) { $Version = [string]$package.version }
$Version = $Version.Trim()
if ($Version -ne [string]$package.version) { throw "Version '$Version' does not match package.json '$($package.version)'." }
if ([string]$config.version -ne $Version) { throw "packaging/windows-release/release-config.json version does not match $Version." }
foreach ($assetName in @("nsis", "portable", "msi", "storeMsix")) {
    $file = [string]$config.assets.$assetName
    if ([string]::IsNullOrWhiteSpace($file) -or $file -notlike "*$Version*") {
        throw "Release asset name '$file' does not contain version $Version."
    }
}

if ([IO.Path]::IsPathRooted($TargetDir)) { $targetBase = [IO.Path]::GetFullPath($TargetDir) }
else { $targetBase = [IO.Path]::GetFullPath((Join-Path $root $TargetDir)) }
$releaseTarget = Join-Path $targetBase "release"
$nsisDir = Join-Path $releaseTarget "bundle\nsis"
$msiDir = Join-Path $releaseTarget "bundle\msi"
$binary = Join-Path $releaseTarget "emunshi-desktop.exe"
$nsisFiles = @(Get-ChildItem -LiteralPath $nsisDir -Filter "*_$Version`_x64-setup.exe" -File -ErrorAction SilentlyContinue)
if ($nsisFiles.Count -ne 1) { throw "Expected exactly one NSIS installer for version $Version in $nsisDir, found $($nsisFiles.Count). Build with --bundles nsis,msi first." }
$msiFiles = @(Get-ChildItem -LiteralPath $msiDir -Filter "*_$Version*.msi" -File -ErrorAction SilentlyContinue)
if ($msiFiles.Count -ne 1) { throw "Expected exactly one MSI installer for version $Version in $msiDir, found $($msiFiles.Count). Build with --bundles nsis,msi first." }
if (-not (Test-Path -LiteralPath $binary -PathType Leaf)) { throw "Direct application binary was not found at $binary." }

if ([string]::IsNullOrWhiteSpace($StoreMsixPath)) {
    $StoreMsixPath = Join-Path $root ("store-submission\run-$($config.storeArtifact.workflowRunId)\downloaded\$($config.storeArtifact.packageFileName)")
}
if (-not [IO.Path]::IsPathRooted($StoreMsixPath)) { $StoreMsixPath = Join-Path $root $StoreMsixPath }
if (-not (Test-Path -LiteralPath $StoreMsixPath -PathType Leaf)) { throw "Verified Store MSIX was not found: $StoreMsixPath. Download the preserved artifact from run $($config.storeArtifact.workflowRunId); do not rebuild it." }
$storeMsix = (Resolve-Path -LiteralPath $StoreMsixPath).Path
$storeHash = Get-Sha256 $storeMsix
if ($storeHash -ne [string]$config.storeArtifact.packageSha256) {
    throw "Verified Store MSIX SHA-256 does not match pinned provenance ($($config.storeArtifact.packageSha256)). Refusing to use a different/rebuilt Store artifact."
}
if ((Get-Item -LiteralPath $storeMsix).Length -ne [int64]$config.storeArtifact.packageSizeBytes) { throw "Verified Store MSIX size does not match pinned provenance." }

if ([string]::IsNullOrWhiteSpace($CommitSha)) { $CommitSha = (& git -C $root rev-parse HEAD 2>$null | Select-Object -First 1).Trim() }
if ([string]::IsNullOrWhiteSpace($CommitSha)) { $CommitSha = $config.storeArtifact.headSha }
$dirty = $false
# Untracked staging directories (release/, artifacts/, downloaded store-artifact/)
# are generated build inputs/outputs, not source modifications. Only tracked-file
# differences should mark the build commit as dirty.
try { $dirty = -not [string]::IsNullOrWhiteSpace((& git -C $root status --porcelain --untracked-files=no 2>$null | Out-String).Trim()) } catch { }

$output = if ([IO.Path]::IsPathRooted($OutputDir)) { [IO.Path]::GetFullPath($OutputDir) } else { [IO.Path]::GetFullPath((Join-Path $root $OutputDir)) }
if (Test-Path -LiteralPath $output) { Remove-Item -LiteralPath $output -Recurse -Force }
New-Item -ItemType Directory -Path $output -Force | Out-Null

$nsisOut = Join-Path $output ([string]$config.assets.nsis)
$msiOut = Join-Path $output ([string]$config.assets.msi)
$storeOut = Join-Path $output ([string]$config.assets.storeMsix)
$zipOut = Join-Path $output ([string]$config.assets.portable)
Copy-Item -LiteralPath $nsisFiles[0].FullName -Destination $nsisOut -Force
Copy-Item -LiteralPath $msiFiles[0].FullName -Destination $msiOut -Force
Copy-Item -LiteralPath $storeMsix -Destination $storeOut -Force

$portableRoot = Join-Path $env:TEMP ("emunshi-portable-" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $portableRoot -Force | Out-Null
try {
    Copy-Item -LiteralPath $binary -Destination (Join-Path $portableRoot "e-Munshi-Desktop.exe") -Force
    Copy-Item -LiteralPath (Join-Path $root "LICENSE") -Destination (Join-Path $portableRoot "LICENSE.txt") -Force
    Copy-Item -LiteralPath (Join-Path $root "NOTICE") -Destination (Join-Path $portableRoot "NOTICE.txt") -Force
    Copy-Item -LiteralPath (Join-Path $root "THIRD_PARTY_NOTICES.md") -Destination (Join-Path $portableRoot "THIRD_PARTY_NOTICES.md") -Force
    Copy-Item -LiteralPath (Join-Path $root "README.md") -Destination (Join-Path $portableRoot "README.md") -Force
    $portableReadme = Get-Content -LiteralPath (Join-Path $root "packaging\windows-release\PORTABLE-README.txt") -Raw -Encoding UTF8
    $portableReadme = $portableReadme.Replace("{{VERSION}}", $Version)
    if ($portableReadme -match "\{\{[A-Z0-9_]+\}\}") { throw "Portable README contains an unresolved placeholder." }
    Write-Utf8NoBom -Path (Join-Path $portableRoot "PORTABLE-README.txt") -Content ($portableReadme.TrimEnd() + "`n")
    Compress-Archive -Path (Join-Path $portableRoot "*") -DestinationPath $zipOut -CompressionLevel Optimal -Force
}
finally {
    if (Test-Path -LiteralPath $portableRoot) { Remove-Item -LiteralPath $portableRoot -Recurse -Force -ErrorAction SilentlyContinue }
}

$notesSource = Join-Path $root "docs\releases\v$Version.md"
if (-not (Test-Path -LiteralPath $notesSource -PathType Leaf)) { throw "Release notes for v$Version are missing: docs/releases/v$Version.md" }
$notesOut = Join-Path $output ([string]$config.assets.releaseNotes)
Copy-Item -LiteralPath $notesSource -Destination $notesOut -Force

$assets = @()
foreach ($definition in @(
    @{ type = "nsis"; file = $nsisOut; signing = (Get-SigningStatus $nsisOut); role = "NSIS x64 per-user installer" },
    @{ type = "portable"; file = $zipOut; signing = "NotSigned"; role = "Portable x64 ZIP; extract and run e-Munshi-Desktop.exe" },
    @{ type = "msi"; file = $msiOut; signing = (Get-SigningStatus $msiOut); role = "Windows Installer x64 MSI" },
    @{ type = "storeMsix"; file = $storeOut; signing = "UnsignedStoreIngestion"; role = "Microsoft Store unsigned x64 MSIX; Microsoft Store re-signs after certification" },
    @{ type = "releaseNotes"; file = $notesOut; signing = "NotApplicable"; role = "Release notes and instructions" }
)) {
    $item = Get-Item -LiteralPath $definition.file
    $assets += [ordered]@{
        type = $definition.type
        file = $item.Name
        role = $definition.role
        sizeBytes = $item.Length
        sha256 = (Get-Sha256 $item.FullName)
        signingStatus = $definition.signing
    }
}
$manifest = [ordered]@{
    schemaVersion = 1
    application = "e-Munshi Desktop"
    version = $Version
    releaseTitle = [string]$config.releaseTitle
    channel = "github-releases"
    architecture = "x64"
    generatedAt = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
    buildCommit = $CommitSha
    sourceWorktreeDirty = [bool]$dirty
    directBuild = [ordered]@{
        command = "npx tauri build --bundles nsis,msi --config packaging/windows-release/tauri.direct-release.json"
        storeChannelFeature = $false
        updaterArtifacts = $false
    }
    portableExecutableName = "e-Munshi-Desktop.exe"
    sourceBinarySha256 = (Get-Sha256 $binary)
    signing = [ordered]@{
        directPackages = "unsigned"
        authenticodeExpected = $false
        note = "Multi-format unsigned release preparation; separate release.yml remains the signed Authenticode + Minisign updater gate."
    }
    storeArtifact = [ordered]@{
        provenancePreserved = $true
        workflowRunId = [int64]$config.storeArtifact.workflowRunId
        workflowName = [string]$config.storeArtifact.workflowName
        headSha = [string]$config.storeArtifact.headSha
        artifactName = [string]$config.storeArtifact.artifactName
        artifactId = [int64]$config.storeArtifact.artifactId
        artifactZipSha256 = [string]$config.storeArtifact.artifactZipSha256
        packageFileName = [string]$config.storeArtifact.packageFileName
        packageSha256 = [string]$config.storeArtifact.packageSha256
        packageSizeBytes = [int64]$config.storeArtifact.packageSizeBytes
        msixVersion = [string]$config.storeArtifact.msixVersion
        packageIdentityName = [string]$config.storeArtifact.packageIdentityName
        identityPublisher = [string]$config.storeArtifact.identityPublisher
        storeProductId = [string]$config.storeArtifact.storeProductId
    }
    assets = $assets
}
$manifestPath = Join-Path $output ([string]$config.assets.manifest)
Write-Utf8NoBom -Path $manifestPath -Content (($manifest | ConvertTo-Json -Depth 12) + "`n")

$checksumFiles = @($nsisOut, $zipOut, $msiOut, $storeOut, $manifestPath, $notesOut)
$sumLines = @()
foreach ($file in $checksumFiles) {
    $sumLines += "$(Get-Sha256 $file)  $([IO.Path]::GetFileName($file))"
}
$sumsPath = Join-Path $output ([string]$config.assets.checksums)
Write-Utf8NoBom -Path $sumsPath -Content (($sumLines -join "`n") + "`n")

Write-Host "Staged unsigned multi-format Windows release assets in $output"
Get-ChildItem -LiteralPath $output -File | Sort-Object Name | ForEach-Object { "{0}`t{1}" -f $_.Length, $_.Name }
