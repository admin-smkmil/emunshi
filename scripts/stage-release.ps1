param(
    [string]$Version = "",
    [string]$Tag = "",
    [string]$TargetDir = "src-tauri\target",
    [string]$OutputDir = "release"
)

$ErrorActionPreference = "Stop"
$root = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path
Set-Location -LiteralPath $root

function Resolve-UnderRoot([string]$Value) {
    if ([IO.Path]::IsPathRooted($Value)) {
        $full = [IO.Path]::GetFullPath($Value)
    } else {
        $full = [IO.Path]::GetFullPath((Join-Path $root $Value))
    }
    $rootPrefix = $root.TrimEnd('\') + '\'
    if (-not ($full.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase) -or $full -eq $root)) {
        throw "Refusing to write outside the repository: $full"
    }
    return $full
}

function Write-Utf8NoBom([string]$Path, [string]$Content) {
    [IO.File]::WriteAllText($Path, $Content, (New-Object Text.UTF8Encoding($false)))
}

function Get-Sha256([string]$Path) {
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

if (-not $Version) {
    $Version = (Get-Content -LiteralPath "package.json" -Raw | ConvertFrom-Json).version
}
if (-not $Tag) {
    $Tag = "v$Version"
}
if (-not $env:GITHUB_REF_NAME) {
    $env:GITHUB_REF_NAME = $Tag
}
$env:GITHUB_REF_TYPE = "tag"

node scripts/verify-version.mjs
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}

$expectedPublisher = $env:AUTHENTICODE_EXPECTED_PUBLISHER
if ([string]::IsNullOrWhiteSpace($expectedPublisher)) {
    throw "AUTHENTICODE_EXPECTED_PUBLISHER is required. A release cannot be staged without verified Authenticode publisher identity."
}

$targetBase = if ([IO.Path]::IsPathRooted($TargetDir)) {
    [IO.Path]::GetFullPath($TargetDir)
} else {
    [IO.Path]::GetFullPath((Join-Path $root $TargetDir))
}
$targetRelease = Join-Path $targetBase "release"
$nsisDir = Join-Path $targetRelease "bundle\nsis"
$output = Resolve-UnderRoot $OutputDir
$prerelease = $Version.Contains("-")
$releaseClass = if ($prerelease) { "Pre-release" } else { "Stable release" }

$installerSource = Get-ChildItem -LiteralPath $nsisDir -Filter "*setup.exe" -File -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1
if (-not $installerSource) {
    throw "No NSIS installer was found in $nsisDir. Run the signed Tauri build first."
}
$signatureSource = "$($installerSource.FullName).sig"
if (-not (Test-Path -LiteralPath $signatureSource)) {
    throw "Updater signature was not generated. Configure TAURI_SIGNING_PRIVATE_KEY and TAURI_SIGNING_PRIVATE_KEY_PASSWORD, then rebuild."
}
$binarySource = Join-Path $targetRelease "emunshi-desktop.exe"
if (-not (Test-Path -LiteralPath $binarySource)) {
    throw "The release binary was not found at $binarySource."
}

# Both the application binary and the NSIS installer must already carry a valid
# Authenticode signature before any asset is staged. This is deliberately a
# hard gate: an unsigned candidate must never be renamed into release/.
$global:LASTEXITCODE = 0
& (Join-Path $PSScriptRoot "release\verify-authenticode.ps1") -Paths @($installerSource.FullName, $binarySource) -ExpectedPublisher $expectedPublisher
if ($LASTEXITCODE -ne 0) {
    throw "The build outputs failed Authenticode verification; refusing to stage unsigned or untrusted assets."
}
$installerVersion = (Get-Item -LiteralPath $installerSource.FullName).VersionInfo
$binaryVersion = (Get-Item -LiteralPath $binarySource).VersionInfo
if ($installerVersion.FileVersion -ne $Version -or $installerVersion.ProductVersion -ne $Version) {
    throw "Installer PE metadata version does not match application version $Version."
}
if ($binaryVersion.FileVersion -ne $Version -or $binaryVersion.ProductVersion -ne $Version) {
    throw "Application binary PE metadata version does not match application version $Version."
}

if (Test-Path -LiteralPath $output) {
    Remove-Item -LiteralPath $output -Recurse -Force
}
New-Item -ItemType Directory -Path $output -Force | Out-Null

$installerName = "e-Munshi-Desktop-$Version-windows-x64-setup.exe"
$signatureName = "$installerName.sig"
$zipName = "e-Munshi-Desktop-$Version-windows-x64-portable.zip"
$installerPath = Join-Path $output $installerName
$signaturePath = Join-Path $output $signatureName
$zipPath = Join-Path $output $zipName
Copy-Item -LiteralPath $installerSource.FullName -Destination $installerPath -Force
Copy-Item -LiteralPath $signatureSource -Destination $signaturePath -Force
$signature = (Get-Content -LiteralPath $signatureSource -Raw).Trim()

# Build a portable folder with the genuine release binary and governance files.
$portableDirectory = Join-Path $output "portable"
New-Item -ItemType Directory -Path $portableDirectory -Force | Out-Null
Copy-Item -LiteralPath $binarySource -Destination (Join-Path $portableDirectory "e-Munshi-Desktop.exe") -Force
Copy-Item -LiteralPath "LICENSE" -Destination (Join-Path $portableDirectory "LICENSE.txt") -Force
Copy-Item -LiteralPath "NOTICE" -Destination (Join-Path $portableDirectory "NOTICE.txt") -Force
Copy-Item -LiteralPath "THIRD_PARTY_NOTICES.md" -Destination $portableDirectory -Force
Copy-Item -LiteralPath "README.md" -Destination $portableDirectory -Force
$portableReadme = @"
e-Munshi Desktop $Version - Portable Windows x64
=================================================

This folder is an unpacked copy of the e-Munshi Desktop release binary. It is
intended for controlled offline distribution or administrator testing.

To use it:
  1. Extract the whole ZIP to a folder you can write to.
  2. Run e-Munshi-Desktop.exe.
  3. Sign in through the official e-Munshi workspace.

No installer or administrator rights are required for the portable copy. The
executable is Authenticode-signed by the publisher identified in the release
verification evidence. Confirm the publisher and SHA-256 value before running
it; never bypass or disable SmartScreen or other Windows protections.

For normal school deployments, signed in-app updates, Start menu shortcuts and
uninstall support, use the NSIS installer instead. The portable ZIP is updated
by replacing it with a newer verified release.

Licence: proprietary, All Rights Reserved. See LICENSE.txt and NOTICE.txt.
"@
Write-Utf8NoBom (Join-Path $portableDirectory "PORTABLE-README.txt") $portableReadme
Compress-Archive -Path (Join-Path $portableDirectory "*") -DestinationPath $zipPath -CompressionLevel Optimal
Remove-Item -LiteralPath $portableDirectory -Recurse -Force

# Tauri writes the signature; the release job writes the static update manifest
# that the configured updater endpoint fetches from the GitHub Release.
$latest = [ordered]@{
    version   = $Version
    notes     = "See the GitHub Release notes for e-Munshi Desktop $Version."
    pub_date  = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
    platforms = [ordered]@{
        "windows-x86_64" = [ordered]@{
            signature = $signature
            url       = "https://github.com/admin-smkmil/emunshi/releases/download/$Tag/$installerName"
        }
    }
}
$latestPath = Join-Path $output "latest.json"
Write-Utf8NoBom $latestPath (($latest | ConvertTo-Json -Depth 8) + "`n")

$installerHash = Get-Sha256 $installerPath
$zipHash = Get-Sha256 $zipPath
$latestHash = Get-Sha256 $latestPath
$signatureHash = Get-Sha256 $signaturePath
$checksumRows = @(
    "| Asset | SHA-256 |",
    "| --- | --- |",
    "| ``$installerName`` | ``$installerHash`` |",
    "| ``$zipName`` | ``$zipHash`` |",
    "| ``latest.json`` | ``$latestHash`` |"
) -join "`n"

$templatePath = Join-Path $root "docs\RELEASE_NOTES_TEMPLATE.md"
$template = Get-Content -LiteralPath $templatePath -Raw
$notes = $template.
    Replace("{{VERSION}}", $Version).
    Replace("{{TAG}}", $Tag).
    Replace("{{INSTALLER}}", $installerName).
    Replace("{{ZIP}}", $zipName).
    Replace("{{DATE}}", (Get-Date).ToUniversalTime().ToString("yyyy-MM-dd")).
    Replace("{{RELEASE_CLASS}}", $releaseClass).
    Replace("{{CHECKSUM_TABLE}}", $checksumRows)
if ($notes -match "\{\{[A-Z_]+\}\}") {
    throw "The release notes template contains an unresolved placeholder."
}
$notesPath = Join-Path $output "RELEASE_NOTES.md"
Write-Utf8NoBom $notesPath $notes
$notesHash = Get-Sha256 $notesPath

$checksumLines = @(
    "$installerHash  $installerName",
    "$signatureHash  $signatureName",
    "$zipHash  $zipName",
    "$latestHash  latest.json",
    "$notesHash  RELEASE_NOTES.md"
) -join "`n"
Write-Utf8NoBom (Join-Path $output "SHA256SUMS.txt") ($checksumLines + "`n")

$global:LASTEXITCODE = 0
& (Join-Path $PSScriptRoot "release\verify-release-metadata.ps1") -ReleaseDir $output -Version $Version -Tag $Tag
if ($LASTEXITCODE -ne 0) {
    throw "Staged release metadata failed consistency verification."
}

Write-Host "Release assets staged in $output"
Get-ChildItem -LiteralPath $output -File | Sort-Object Name |
    ForEach-Object { "{0}`t{1}" -f $_.Length, $_.Name }
