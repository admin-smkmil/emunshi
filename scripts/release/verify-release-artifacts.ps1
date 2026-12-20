#requires -Version 5.1
<#
Independent final verification over the STAGED assets. Must pass before upload
and again after downloading the artifact in the publish job.
#>
param(
    [string]$ReleaseDir = "release",
    [Parameter(Mandatory = $true)][string]$Version,
    [string]$Tag = "",
    [Parameter(Mandatory = $true)][string]$ExpectedPublisher
)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\..")).Path
$extractDirectory = $null
try {
    if ([string]::IsNullOrWhiteSpace($Tag)) { $Tag = "v$Version" }
    $dir = (Resolve-Path -LiteralPath $ReleaseDir).Path

    $global:LASTEXITCODE = 0
    & (Join-Path $PSScriptRoot "verify-release-metadata.ps1") -ReleaseDir $dir -Version $Version -Tag $Tag
    if ($LASTEXITCODE -ne 0) { throw "Release metadata verification failed." }

    $installerName = "e-Munshi-Desktop-$Version-windows-x64-setup.exe"
    $zipName = "e-Munshi-Desktop-$Version-windows-x64-portable.zip"
    $installer = Join-Path $dir $installerName
    $zip = Join-Path $dir $zipName

    $installerVersion = (Get-Item -LiteralPath $installer).VersionInfo
    if ($installerVersion.FileVersion -ne $Version -or $installerVersion.ProductVersion -ne $Version) {
        throw "Installer PE metadata version does not match $Version (FileVersion=$($installerVersion.FileVersion), ProductVersion=$($installerVersion.ProductVersion))."
    }

    $global:LASTEXITCODE = 0
    & (Join-Path $PSScriptRoot "verify-authenticode.ps1") -Paths $installer -ExpectedPublisher $ExpectedPublisher
    if ($LASTEXITCODE -ne 0) { throw "Staged installer failed Authenticode verification." }

    $tempRoot = $env:RUNNER_TEMP
    if ([string]::IsNullOrWhiteSpace($tempRoot)) { $tempRoot = [IO.Path]::GetTempPath() }
    $extractDirectory = Join-Path $tempRoot ("emunshi-portable-check-" + [Guid]::NewGuid().ToString("N"))
    Expand-Archive -LiteralPath $zip -DestinationPath $extractDirectory -Force
    $portableExe = Join-Path $extractDirectory "e-Munshi-Desktop.exe"
    if (-not (Test-Path -LiteralPath $portableExe -PathType Leaf)) { throw "Portable ZIP does not contain e-Munshi-Desktop.exe." }
    $portableVersion = (Get-Item -LiteralPath $portableExe).VersionInfo
    if ($portableVersion.FileVersion -ne $Version -or $portableVersion.ProductVersion -ne $Version) {
        throw "Portable executable PE metadata version does not match $Version."
    }
    $global:LASTEXITCODE = 0
    & (Join-Path $PSScriptRoot "verify-authenticode.ps1") -Paths $portableExe -ExpectedPublisher $ExpectedPublisher
    if ($LASTEXITCODE -ne 0) { throw "Portable executable inside the ZIP failed Authenticode verification." }

    $config = Get-Content -LiteralPath (Join-Path $root "src-tauri\tauri.conf.json") -Raw | ConvertFrom-Json
    $publicKey = [string]$config.plugins.updater.pubkey
    if ([string]::IsNullOrWhiteSpace($publicKey)) { throw "Configured updater public key is missing." }
    & cargo run --quiet --manifest-path (Join-Path $root "src-tauri\Cargo.toml") --example verify-updater-signature -- $installer "$installer.sig" $publicKey
    if ($LASTEXITCODE -ne 0) { throw "Minisign updater signature verification failed for the staged installer." }

    Write-Host "All independent release artifact checks passed for $Tag."
}
catch {
    [Console]::Error.WriteLine("Release artifact verification failed: " + $_.Exception.Message)
    exit 1
}
finally {
    if ($extractDirectory -and (Test-Path -LiteralPath $extractDirectory)) {
        Remove-Item -LiteralPath $extractDirectory -Recurse -Force -ErrorAction SilentlyContinue
    }
}
