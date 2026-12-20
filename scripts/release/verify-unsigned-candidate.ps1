#requires -Version 5.1
<#
Independent verification of the non-publishing unsigned candidate. It must prove
the artifacts are deliberately NotSigned, that the Minisign updater signature
verifies against the committed public key, and that checksums/metadata match.
It never upgrades candidate status to a trusted release.
#>
param(
    [string]$ReleaseDir = "candidate-unsigned",
    [Parameter(Mandatory = $true)][string]$Version,
    [string]$Tag = ""
)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\..")).Path

function Get-Sha256([string]$Path) { return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant() }

$extractDirectory = $null
try {
    if ([string]::IsNullOrWhiteSpace($Tag)) { $Tag = "v$Version" }
    if ($Tag -ne "v$Version") { throw "Tag $Tag does not match candidate version $Version." }
    if (-not (Test-Path -LiteralPath $ReleaseDir -PathType Container)) { throw "Candidate directory was not found: $ReleaseDir" }
    $dir = (Resolve-Path -LiteralPath $ReleaseDir).Path
    $baseName = "e-Munshi-Desktop-$Version-windows-x64"
    $installerName = "$baseName-setup-UNSIGNED-CANDIDATE.exe"
    $signatureName = "$installerName.sig"
    $zipName = "$baseName-portable-UNSIGNED-CANDIDATE.zip"
    $metadataName = "latest.unsigned-candidate.json"
    $notesName = "CANDIDATE_NOTES.md"
    $statusName = "CANDIDATE_STATUS.json"
    $requiredFiles = @($installerName, $signatureName, $zipName, $metadataName, $notesName, $statusName)
    foreach ($name in ($requiredFiles + @("SHA256SUMS.txt"))) {
        if (-not (Test-Path -LiteralPath (Join-Path $dir $name) -PathType Leaf)) { throw "Required unsigned-candidate file is missing: $name" }
    }

    $status = Get-Content -LiteralPath (Join-Path $dir $statusName) -Raw -Encoding UTF8 | ConvertFrom-Json
    if ([string]$status.candidate -ne "UNSIGNED-CANDIDATE-NOT-FOR-RELEASE" -or [string]$status.version -ne $Version -or
        [string]$status.tag -ne $Tag -or [string]$status.authenticode -ne "NotSigned" -or
        [bool]$status.authenticodeSigned -ne $false -or [bool]$status.productionReleaseEligible -ne $false -or [bool]$status.publishable -ne $false) {
        throw "Candidate status metadata incorrectly describes signing, version, tag or publishability."
    }

    $metadata = Get-Content -LiteralPath (Join-Path $dir $metadataName) -Raw -Encoding UTF8 | ConvertFrom-Json
    if ([string]$metadata.candidate -ne "UNSIGNED-CANDIDATE-NOT-FOR-RELEASE" -or [bool]$metadata.publishable -ne $false -or
        [bool]$metadata.productionReleaseEligible -ne $false -or [string]$metadata.authenticode -ne "NotSigned") {
        throw "Unsigned-candidate metadata is missing explicit non-publishable/NotSigned markers."
    }
    if ([string]$metadata.version -ne $Version) { throw "Unsigned-candidate metadata version does not match $Version." }
    if ([string]$metadata.notes -notmatch "UNSIGNED PREPRODUCTION CANDIDATE" -or [string]$metadata.notes -notmatch "NOT FOR DISTRIBUTION") {
        throw "Unsigned-candidate metadata notes do not carry the required warning."
    }
    $platforms = @($metadata.platforms.PSObject.Properties | ForEach-Object { $_.Name })
    if ($platforms.Count -ne 1 -or $platforms[0] -ne "windows-x86_64") { throw "Unsigned-candidate metadata must contain only windows-x86_64." }
    $platform = $metadata.platforms."windows-x86_64"
    $expectedUrl = "https://github.com/admin-smkmil/emunshi/releases/download/$Tag/$installerName"
    if ([string]$platform.url -ne $expectedUrl) { throw "Unsigned-candidate URL does not match its marker filename/tag." }
    $signatureText = (Get-Content -LiteralPath (Join-Path $dir $signatureName) -Raw -Encoding UTF8).Trim()
    if ([string]::IsNullOrWhiteSpace($signatureText) -or ([string]$platform.signature).Trim() -ne $signatureText) { throw "Unsigned-candidate metadata signature does not equal $signatureName." }
    [DateTime]$parsedDate = [DateTime]::MinValue
    if (-not [DateTime]::TryParse([string]$metadata.pub_date, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::RoundtripKind, [ref]$parsedDate)) { throw "Unsigned-candidate pub_date is invalid." }

    $notes = Get-Content -LiteralPath (Join-Path $dir $notesName) -Raw -Encoding UTF8
    if (-not $notes.Contains("UNSIGNED PREPRODUCTION CANDIDATE") -or -not $notes.Contains("NOT A PRODUCTION RELEASE") -or
        -not $notes.Contains("Authenticode publisher signature: **NOT PRESENT**") -or -not $notes.Contains("Application version: ``$Version``")) {
        throw "Candidate notes do not clearly state the unsigned non-production status and version."
    }

    $sumLines = @(Get-Content -LiteralPath (Join-Path $dir "SHA256SUMS.txt") -Encoding UTF8 | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
    $listed = @{}
    foreach ($line in $sumLines) {
        $match = [regex]::Match($line, "^([0-9a-f]{64})  ([^/\\]+)$")
        if (-not $match.Success) { throw "Unsigned-candidate SHA256SUMS.txt contains a malformed line." }
        $name = $match.Groups[2].Value
        if ($listed.ContainsKey($name)) { throw "Unsigned-candidate SHA256SUMS.txt lists $name more than once." }
        $listed[$name] = $true
        if ((Get-Sha256 (Join-Path $dir $name)) -ne $match.Groups[1].Value) { throw "Unsigned-candidate SHA-256 mismatch for $name." }
    }
    foreach ($name in $requiredFiles) { if (-not $listed.ContainsKey($name)) { throw "Unsigned-candidate SHA256SUMS.txt does not cover $name." } }
    if ($listed.Count -ne $requiredFiles.Count) { throw "Unsigned-candidate SHA256SUMS.txt has unexpected or missing entries." }

    $installerPath = Join-Path $dir $installerName
    $installerInfo = (Get-Item -LiteralPath $installerPath).VersionInfo
    if ($installerInfo.FileVersion -ne $Version -or $installerInfo.ProductVersion -ne $Version) { throw "Unsigned-candidate installer PE metadata does not match $Version." }
    $installerSignature = Get-AuthenticodeSignature -FilePath $installerPath
    if ($installerSignature.Status -ne [System.Management.Automation.SignatureStatus]::NotSigned -or $null -ne $installerSignature.SignerCertificate -or $null -ne $installerSignature.TimeStamperCertificate) {
        throw "Candidate installer is not explicitly unsigned; refusing to label it UNSIGNED-CANDIDATE. Status=$($installerSignature.Status)."
    }

    $tempRoot = $env:RUNNER_TEMP
    if ([string]::IsNullOrWhiteSpace($tempRoot)) { $tempRoot = [IO.Path]::GetTempPath() }
    $extractDirectory = Join-Path $tempRoot ("emunshi-unsigned-portable-check-" + [Guid]::NewGuid().ToString("N"))
    Expand-Archive -LiteralPath (Join-Path $dir $zipName) -DestinationPath $extractDirectory -Force
    $portableExe = Join-Path $extractDirectory "e-Munshi-Desktop-UNSIGNED-CANDIDATE.exe"
    if (-not (Test-Path -LiteralPath $portableExe -PathType Leaf)) { throw "Unsigned-candidate portable ZIP is missing the marker executable." }
    $portableInfo = (Get-Item -LiteralPath $portableExe).VersionInfo
    if ($portableInfo.FileVersion -ne $Version -or $portableInfo.ProductVersion -ne $Version) { throw "Unsigned-candidate portable exe PE metadata does not match $Version." }
    $portableSignature = Get-AuthenticodeSignature -FilePath $portableExe
    if ($portableSignature.Status -ne [System.Management.Automation.SignatureStatus]::NotSigned -or $null -ne $portableSignature.SignerCertificate -or $null -ne $portableSignature.TimeStamperCertificate) {
        throw "Unsigned-candidate portable exe is not explicitly NotSigned. Status=$($portableSignature.Status)."
    }

    $config = Get-Content -LiteralPath (Join-Path $root "src-tauri\tauri.conf.json") -Raw | ConvertFrom-Json
    $publicKey = [string]$config.plugins.updater.pubkey
    if ([string]::IsNullOrWhiteSpace($publicKey)) { throw "Configured Minisign public key is missing." }
    $cargoCommand = Get-Command "cargo.exe" -ErrorAction SilentlyContinue
    if ($cargoCommand) { $cargoExe = $cargoCommand.Source }
    else {
        $cargoCandidate = Join-Path $env:USERPROFILE ".cargo\bin\cargo.exe"
        if (-not (Test-Path -LiteralPath $cargoCandidate -PathType Leaf)) { throw "cargo.exe is required for independent Minisign verification." }
        $cargoExe = $cargoCandidate
    }
    & $cargoExe run --quiet --manifest-path (Join-Path $root "src-tauri\Cargo.toml") --example verify-updater-signature -- $installerPath "$installerPath.sig" $publicKey
    if ($LASTEXITCODE -ne 0) { throw "Independent Minisign verification failed for the unsigned candidate installer." }

    Write-Host "UNSIGNED PREPRODUCTION CANDIDATE VERIFIED for $Tag."
    Write-Host "  Authenticode: NotSigned (NOT trusted-signed; NOT a production release candidate)"
    Write-Host "  Minisign updater signature: verified against committed public key"
    Write-Host "  SHA-256 manifest, metadata, PE version: verified"
    Write-Host "  Production release eligible: false; published: false"
}
catch {
    [Console]::Error.WriteLine("Unsigned candidate verification failed: " + $_.Exception.Message)
    exit 1
}
finally {
    if ($extractDirectory -and (Test-Path -LiteralPath $extractDirectory)) { Remove-Item -LiteralPath $extractDirectory -Recurse -Force -ErrorAction SilentlyContinue }
}
