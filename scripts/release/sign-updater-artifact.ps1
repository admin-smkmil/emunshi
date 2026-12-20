#requires -Version 5.1
<#
Apply the Minisign updater signature to the FINAL installer, after its
Authenticode signature has been applied. Minisign signs whole-file bytes, so
Authenticode must precede it; modifying the installer afterwards invalidates
the updater signature. The Tauri signer receives the existing encrypted key and
its password only through process environment variables.
#>
param(
    [Parameter(Mandatory = $true)][string]$InstallerPath,
    [Parameter(Mandatory = $true)][string]$Version
)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\..")).Path
Push-Location -LiteralPath $root
try {
    if (-not (Test-Path -LiteralPath $InstallerPath -PathType Leaf)) {
        throw "Installer for updater signing was not found: $InstallerPath"
    }
    $resolved = (Resolve-Path -LiteralPath $InstallerPath).Path
    foreach ($name in @("TAURI_SIGNING_PRIVATE_KEY", "TAURI_SIGNING_PRIVATE_KEY_PASSWORD")) {
        if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($name))) {
            throw "$name is required to sign the updater artifact."
        }
    }
    $signaturePath = "$resolved.sig"
    if (Test-Path -LiteralPath $signaturePath) { Remove-Item -LiteralPath $signaturePath -Force }

    & npx.cmd tauri signer sign --app-version $Version $resolved
    if ($LASTEXITCODE -ne 0) { throw "Tauri signer failed to produce the Minisign updater signature (exit code $LASTEXITCODE)." }
    if (-not (Test-Path -LiteralPath $signaturePath -PathType Leaf)) { throw "Tauri signer did not produce $signaturePath." }
    if ((Get-Item -LiteralPath $signaturePath).Length -lt 64) { throw "The generated updater signature is unexpectedly empty or short." }
    Write-Host "Minisign updater signature generated for version $Version over the final installer bytes."
}
catch {
    [Console]::Error.WriteLine("Minisign updater signing failed: " + $_.Exception.Message)
    exit 1
}
finally {
    Pop-Location
}
