#requires -Version 5.1
<#
Fail-closed presence and shape check for the two Minisign updater secrets.
Secret values are never written to output. This is only the cheap first gate:
the cryptographic key/password pairing is proven later by
verify-updater-secret-pairing.ps1 before any installer is built.
#>
$ErrorActionPreference = "Stop"

function Test-NonEmptySecret([string]$Name) {
    $value = [Environment]::GetEnvironmentVariable($Name)
    if ([string]::IsNullOrWhiteSpace($value)) {
        return $false
    }
    return $true
}

$missing = @()
foreach ($name in @("TAURI_SIGNING_PRIVATE_KEY", "TAURI_SIGNING_PRIVATE_KEY_PASSWORD")) {
    if (-not (Test-NonEmptySecret $name)) {
        $missing += $name
    }
}
if ($missing.Count -gt 0) {
    throw ("Missing or empty updater signing secret(s): " + ($missing -join ", ") +
        ". Signed releases are never built without both secrets.")
}

$key = [Environment]::GetEnvironmentVariable("TAURI_SIGNING_PRIVATE_KEY")
$decoded = $null
try {
    $decoded = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($key))
}
catch {
    # Tauri also accepts the raw Minisign text; handle that form without echoing it.
    $decoded = $key
}
if ($decoded -notmatch "untrusted comment:" -or $decoded -notmatch "encrypted secret key") {
    throw "TAURI_SIGNING_PRIVATE_KEY is not a recognized encrypted Minisign private key."
}
if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable("TAURI_SIGNING_PRIVATE_KEY_PASSWORD"))) {
    throw "TAURI_SIGNING_PRIVATE_KEY_PASSWORD is missing."
}
if ($decoded -match "^\s*untrusted comment:\s*minisign secret key") {
    throw "TAURI_SIGNING_PRIVATE_KEY does not look encrypted; refusing an unprotected updater key."
}

Write-Host "Updater signing secret presence/shape check passed for TAURI_SIGNING_PRIVATE_KEY and TAURI_SIGNING_PRIVATE_KEY_PASSWORD (values not displayed)."
