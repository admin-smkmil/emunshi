#requires -Version 5.1
<#
Non-destructive cryptographic probe proving that the repository's encrypted
Minisign private key AND its password decrypt successfully, and that the
resulting signature verifies against the updater public key already committed
in src-tauri/tauri.conf.json. A random temporary probe is signed; the real
installer and existing updater key are never modified.
#>
param([string]$Version = "")
$ErrorActionPreference = "Stop"
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\..")).Path
Push-Location -LiteralPath $root
$probeDirectory = $null
try {
    $global:LASTEXITCODE = 0
    & (Join-Path $PSScriptRoot "check-updater-secrets.ps1")
    if ($LASTEXITCODE -ne 0) { throw "Updater signing secret presence/shape check failed." }

    $tempRoot = $env:RUNNER_TEMP
    if ([string]::IsNullOrWhiteSpace($tempRoot)) { $tempRoot = [IO.Path]::GetTempPath() }
    $probeDirectory = Join-Path $tempRoot ("emunshi-updater-probe-" + [Guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Path $probeDirectory -Force | Out-Null
    $probePath = Join-Path $probeDirectory "probe.bin"
    $bytes = New-Object byte[] 128
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    [IO.File]::WriteAllBytes($probePath, $bytes)

    $signArguments = @("tauri", "signer", "sign")
    if (-not [string]::IsNullOrWhiteSpace($Version)) { $signArguments += @("--app-version", $Version) }
    $signArguments += $probePath
    & npx.cmd @signArguments
    if ($LASTEXITCODE -ne 0) { throw "The temporary updater probe could not be signed with the configured key and password." }
    $probeSignature = "$probePath.sig"
    if (-not (Test-Path -LiteralPath $probeSignature -PathType Leaf)) { throw "The updater signer did not create a probe signature." }

    $config = Get-Content -LiteralPath (Join-Path $root "src-tauri\tauri.conf.json") -Raw | ConvertFrom-Json
    $publicKey = [string]$config.plugins.updater.pubkey
    if ([string]::IsNullOrWhiteSpace($publicKey)) { throw "The updater public key is missing from tauri.conf.json." }
    & cargo run --quiet --manifest-path (Join-Path $root "src-tauri\Cargo.toml") --example verify-updater-signature -- $probePath $probeSignature $publicKey
    if ($LASTEXITCODE -ne 0) { throw "The probe signature did not verify against the committed updater public key. The key/password pair is wrong or does not match this repository." }
    Write-Host "Updater private key + password decrypted a probe and the signature verified against the committed public key."
}
catch {
    [Console]::Error.WriteLine("Updater secret pairing verification failed: " + $_.Exception.Message)
    exit 1
}
finally {
    if ($probeDirectory -and (Test-Path -LiteralPath $probeDirectory)) {
        Remove-Item -LiteralPath $probeDirectory -Recurse -Force -ErrorAction SilentlyContinue
    }
    Pop-Location
}
