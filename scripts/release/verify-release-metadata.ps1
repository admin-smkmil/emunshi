#requires -Version 5.1
<#
Cross-check the staged updater manifest, installer signature file, release
notes, asset names and SHA-256 manifest. Read-only; no network access.
#>
param(
    [string]$ReleaseDir = "release",
    [Parameter(Mandatory = $true)][string]$Version,
    [string]$Tag = ""
)
$ErrorActionPreference = "Stop"

function Get-Sha256([string]$Path) {
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

try {
    if ([string]::IsNullOrWhiteSpace($Tag)) { $Tag = "v$Version" }
    if ($Tag -ne "v$Version") { throw "Tag $Tag does not match version $Version." }
    if (-not (Test-Path -LiteralPath $ReleaseDir -PathType Container)) { throw "Release directory was not found: $ReleaseDir" }
    $dir = (Resolve-Path -LiteralPath $ReleaseDir).Path

    $installerName = "e-Munshi-Desktop-$Version-windows-x64-setup.exe"
    $signatureName = "$installerName.sig"
    $zipName = "e-Munshi-Desktop-$Version-windows-x64-portable.zip"
    $requiredFiles = @($installerName, $signatureName, $zipName, "latest.json", "RELEASE_NOTES.md")
    foreach ($name in ($requiredFiles + @("SHA256SUMS.txt"))) {
        if (-not (Test-Path -LiteralPath (Join-Path $dir $name) -PathType Leaf)) { throw "Required staged asset is missing: $name" }
    }

    $latest = Get-Content -LiteralPath (Join-Path $dir "latest.json") -Raw -Encoding UTF8 | ConvertFrom-Json
    if ([string]$latest.version -ne $Version) { throw "latest.json version '$($latest.version)' does not match $Version." }
    if ([string]::IsNullOrWhiteSpace([string]$latest.pub_date)) { throw "latest.json has no pub_date." }
    [DateTime]$parsedDate = [DateTime]::MinValue
    if (-not [DateTime]::TryParse([string]$latest.pub_date, [Globalization.CultureInfo]::InvariantCulture,
        [Globalization.DateTimeStyles]::RoundtripKind, [ref]$parsedDate)) {
        throw "latest.json pub_date is not a valid timestamp."
    }
    $platforms = @($latest.platforms.PSObject.Properties | ForEach-Object { $_.Name })
    if (@($platforms).Count -ne 1 -or $platforms[0] -ne "windows-x86_64") { throw "latest.json must contain exactly the windows-x86_64 platform." }
    $platform = $latest.platforms."windows-x86_64"
    $expectedUrl = "https://github.com/admin-smkmil/emunshi/releases/download/$Tag/$installerName"
    if ([string]$platform.url -ne $expectedUrl) { throw "latest.json URL does not match the expected tag and installer asset name." }
    $sigText = (Get-Content -LiteralPath (Join-Path $dir $signatureName) -Raw -Encoding UTF8).Trim()
    if ([string]::IsNullOrWhiteSpace($sigText)) { throw "The updater signature file is empty." }
    if (([string]$platform.signature).Trim() -ne $sigText) { throw "latest.json signature does not match $signatureName." }

    $notes = Get-Content -LiteralPath (Join-Path $dir "RELEASE_NOTES.md") -Raw -Encoding UTF8
    if (-not $notes.Contains("Application version: ``$Version``")) { throw "RELEASE_NOTES.md application version does not match $Version." }
    if (-not $notes.Contains("Tag: ``$Tag``")) { throw "RELEASE_NOTES.md tag does not match $Tag." }
    if ($notes -match "\{\{[A-Z_]+\}\}") { throw "RELEASE_NOTES.md contains an unresolved template placeholder." }

    $sumsPath = Join-Path $dir "SHA256SUMS.txt"
    $sumLines = @(Get-Content -LiteralPath $sumsPath -Encoding UTF8 | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
    $listed = @{}
    foreach ($line in $sumLines) {
        $match = [regex]::Match($line, "^([0-9a-f]{64})  ([^/\\]+)$")
        if (-not $match.Success) { throw "SHA256SUMS.txt contains a malformed line." }
        $expectedHash = $match.Groups[1].Value
        $name = $match.Groups[2].Value
        if ($listed.ContainsKey($name)) { throw "SHA256SUMS.txt lists $name more than once." }
        $listed[$name] = $true
        $actualHash = Get-Sha256 (Join-Path $dir $name)
        if ($actualHash -ne $expectedHash) { throw "SHA-256 mismatch for ${name}: checksum manifest does not match file bytes." }
    }
    foreach ($name in $requiredFiles) {
        if (-not $listed.ContainsKey($name)) { throw "SHA256SUMS.txt does not cover required asset $name." }
    }
    if ($listed.Count -ne $requiredFiles.Count) { throw "SHA256SUMS.txt lists unexpected or missing asset entries." }

    Write-Host "Release metadata and SHA-256 manifest verified for $Tag ($($sumLines.Count) checksums)."
    Write-Host "Updater manifest: version=$($latest.version), platform=windows-x86_64, signature matches $signatureName."
}
catch {
    [Console]::Error.WriteLine("Release metadata verification failed: " + $_.Exception.Message)
    exit 1
}
