#requires -Version 5.1
<#
Stage an EXPLICITLY UNSIGNED preproduction preflight candidate from a local or
runner Tauri build. This script is intentionally separate from
stage-release.ps1, refuses already-signed binaries, embeds marker filenames and
metadata, and can never be used by the production Release workflow.
#>
param(
    [string]$Version = "",
    [string]$Tag = "",
    [string]$TargetDir = "src-tauri\target",
    [string]$OutputDir = "candidate-unsigned"
)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\..")).Path
Set-Location -LiteralPath $root

function Resolve-UnderRoot([string]$Value) {
    if ([IO.Path]::IsPathRooted($Value)) { $full = [IO.Path]::GetFullPath($Value) }
    else { $full = [IO.Path]::GetFullPath((Join-Path $root $Value)) }
    $rootPrefix = $root.TrimEnd('\') + '\'
    if (-not ($full.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase) -or $full -eq $root)) { throw "Refusing to write outside the repository: $full" }
    return $full
}
function Write-Utf8NoBom([string]$Path, [string]$Content) {
    [IO.File]::WriteAllText($Path, $Content, (New-Object Text.UTF8Encoding($false)))
}
function Get-Sha256([string]$Path) { return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant() }
function Assert-UnsignedFile([string]$Path, [string]$Version) {
    $info = (Get-Item -LiteralPath $Path).VersionInfo
    if ($info.FileVersion -ne $Version -or $info.ProductVersion -ne $Version) {
        throw "UNSIGNED candidate PE metadata does not match $Version for $Path (FileVersion=$($info.FileVersion), ProductVersion=$($info.ProductVersion))."
    }
    $signature = Get-AuthenticodeSignature -FilePath $Path
    if ($signature.Status -ne [System.Management.Automation.SignatureStatus]::NotSigned -or $null -ne $signature.SignerCertificate -or $null -ne $signature.TimeStamperCertificate) {
        throw "Unsigned candidate staging accepts only explicitly NotSigned binaries. $Path reported Status=$($signature.Status)."
    }
}

if (-not $Version) { $Version = (Get-Content -LiteralPath "package.json" -Raw | ConvertFrom-Json).version }
if (-not $Tag) { $Tag = "v$Version" }
if ($Tag -ne "v$Version") { throw "Tag $Tag does not match candidate version $Version." }
& node scripts/verify-version.mjs
if ($LASTEXITCODE -ne 0) { throw "Version consistency check failed." }
$manifestVersion = (Get-Content -LiteralPath "package.json" -Raw | ConvertFrom-Json).version
if ($manifestVersion -ne $Version) { throw "Requested candidate version $Version does not match manifest version $manifestVersion." }

$targetBase = if ([IO.Path]::IsPathRooted($TargetDir)) { [IO.Path]::GetFullPath($TargetDir) } else { [IO.Path]::GetFullPath((Join-Path $root $TargetDir)) }
$targetRelease = Join-Path $targetBase "release"
$nsisDir = Join-Path $targetRelease "bundle\nsis"
$output = Resolve-UnderRoot $OutputDir

$installers = @(Get-ChildItem -LiteralPath $nsisDir -Filter "*_${Version}_x64-setup.exe" -File -ErrorAction SilentlyContinue)
if ($installers.Count -ne 1) { throw "Expected exactly one unsigned NSIS installer for $Version in $nsisDir, found $($installers.Count)." }
$installerSource = $installers[0]
$signatureSource = "$($installerSource.FullName).sig"
if (-not (Test-Path -LiteralPath $signatureSource -PathType Leaf) -or (Get-Item -LiteralPath $signatureSource).Length -lt 64) {
    throw "Minisign updater signature was not generated for the unsigned candidate installer. Run sign-updater-artifact.ps1 -Version $Version first."
}
$binarySource = Join-Path $targetRelease "emunshi-desktop.exe"
if (-not (Test-Path -LiteralPath $binarySource -PathType Leaf)) { throw "Candidate application binary was not found at $binarySource." }

# The candidate is explicitly unsigned. Refuse to mislabel an already-signed
# binary as an unsigned preflight candidate; production staging handles signed
# binaries through its separate mandatory Authenticode path.
Assert-UnsignedFile $installerSource.FullName $Version
Assert-UnsignedFile $binarySource $Version

if (Test-Path -LiteralPath $output) { Remove-Item -LiteralPath $output -Recurse -Force }
New-Item -ItemType Directory -Path $output -Force | Out-Null

$baseName = "e-Munshi-Desktop-$Version-windows-x64"
$installerName = "$baseName-setup-UNSIGNED-CANDIDATE.exe"
$signatureName = "$installerName.sig"
$zipName = "$baseName-portable-UNSIGNED-CANDIDATE.zip"
$metadataName = "latest.unsigned-candidate.json"
$notesName = "CANDIDATE_NOTES.md"
$statusName = "CANDIDATE_STATUS.json"
$installerPath = Join-Path $output $installerName
$signaturePath = Join-Path $output $signatureName
$zipPath = Join-Path $output $zipName
Copy-Item -LiteralPath $installerSource.FullName -Destination $installerPath -Force
Copy-Item -LiteralPath $signatureSource -Destination $signaturePath -Force
$signature = (Get-Content -LiteralPath $signatureSource -Raw).Trim()

$portableDirectory = Join-Path $output "portable"
New-Item -ItemType Directory -Path $portableDirectory -Force | Out-Null
Copy-Item -LiteralPath $binarySource -Destination (Join-Path $portableDirectory "e-Munshi-Desktop-UNSIGNED-CANDIDATE.exe") -Force
Copy-Item -LiteralPath "LICENSE" -Destination (Join-Path $portableDirectory "LICENSE.txt") -Force
Copy-Item -LiteralPath "NOTICE" -Destination (Join-Path $portableDirectory "NOTICE.txt") -Force
Copy-Item -LiteralPath "THIRD_PARTY_NOTICES.md" -Destination $portableDirectory -Force
$portableReadme = @"
e-Munshi Desktop $Version - UNSIGNED PREPRODUCTION CANDIDATE
================================================================

NOT A PRODUCTION RELEASE. NOT FOR DISTRIBUTION OR PUBLIC INSTALLATION.
This executable has NO Authenticode publisher signature (Windows status:
NotSigned). It exists only to exercise build, updater-signature, checksum and
metadata verification while a legitimate CA-issued code-signing credential is
unavailable. Never bypass or disable SmartScreen to run it.

The Minisign updater signature is applied to the separate installer for
cryptographic preflight verification only. This ZIP is never production-release
eligible. See CANDIDATE_STATUS.json and reports/release-remediation/.
"@
Write-Utf8NoBom (Join-Path $portableDirectory "UNSIGNED-CANDIDATE-README.txt") $portableReadme
Compress-Archive -Path (Join-Path $portableDirectory "*") -DestinationPath $zipPath -CompressionLevel Optimal
Remove-Item -LiteralPath $portableDirectory -Recurse -Force

$pubDate = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
$metadata = [ordered]@{
    candidate             = "UNSIGNED-CANDIDATE-NOT-FOR-RELEASE"
    publishable           = $false
    authenticode          = "NotSigned"
    productionReleaseEligible = $false
    version               = $Version
    notes                 = "UNSIGNED PREPRODUCTION CANDIDATE - NOT FOR DISTRIBUTION. Authenticode signing was NOT applied."
    pub_date              = $pubDate
    platforms             = [ordered]@{
        "windows-x86_64" = [ordered]@{
            signature = $signature
            url       = "https://github.com/admin-smkmil/emunshi/releases/download/$Tag/$installerName"
        }
    }
}
$metadataPath = Join-Path $output $metadataName
Write-Utf8NoBom $metadataPath (($metadata | ConvertTo-Json -Depth 8) + "`n")

$status = [ordered]@{
    candidate                 = "UNSIGNED-CANDIDATE-NOT-FOR-RELEASE"
    version                   = $Version
    tag                       = $Tag
    authenticode              = "NotSigned"
    authenticodeSigned        = $false
    productionReleaseEligible = $false
    publishable               = $false
    updaterSignature          = "Minisign"
    note                      = "Built without an Authenticode certificate. Production Release workflow will reject these artifacts."
}
$statusPath = Join-Path $output $statusName
Write-Utf8NoBom $statusPath (($status | ConvertTo-Json -Depth 6) + "`n")

$notes = @"
# e-Munshi Desktop $Tag — UNSIGNED PREPRODUCTION CANDIDATE

**NOT A PRODUCTION RELEASE. NOT FOR DISTRIBUTION OR PUBLIC INSTALLATION.**

Application version: ``$Version``  
Intended tag (not published by this candidate workflow): ``$Tag``  
Generated (UTC): $pubDate

## Verification status

- Authenticode publisher signature: **NOT PRESENT** — Windows status is
  ``NotSigned``. No CA-issued certificate was available and no self-signed or
  dummy certificate was used.
- Production release eligibility: **FALSE**. The production Release workflow
  rejects these candidate filenames and unsigned binaries.
- Minisign updater signature: attached as ``$signatureName``; independent
  verification against the committed public key is mandatory.
- SHA-256 manifest: ``SHA256SUMS.txt`` covers every staged candidate file.

This candidate exists only to verify engineering work that does not require the
external production certificate. Do not publish it, do not bypass SmartScreen,
and do not present it as Authenticode-signed.
"@
$notesPath = Join-Path $output $notesName
Write-Utf8NoBom $notesPath $notes

$checksumNames = @($installerName, $signatureName, $zipName, $metadataName, $notesName, $statusName)
$checksumLines = @()
foreach ($name in $checksumNames) { $checksumLines += ("$(Get-Sha256 (Join-Path $output $name))  $name") }
Write-Utf8NoBom (Join-Path $output "SHA256SUMS.txt") (($checksumLines -join "`n") + "`n")

$global:LASTEXITCODE = 0
& (Join-Path $PSScriptRoot "verify-unsigned-candidate.ps1") -ReleaseDir $output -Version $Version -Tag $Tag
if ($LASTEXITCODE -ne 0) { throw "Staged unsigned candidate failed independent verification." }
Write-Host "UNSIGNED preproduction candidate staged in $output. Authenticode=NotSigned; publishable=false."
