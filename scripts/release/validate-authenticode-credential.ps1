#requires -Version 5.1
<#
Gate 3: validate that Authenticode credentials are present AND usable before
any dependency install or Windows build. Emits only public certificate data.
#>
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "AuthenticodeTools.ps1")

try {
    $configuration = Get-AuthenticodeConfiguration
    $imported = Import-AuthenticodePfx -Configuration $configuration
    $info = Assert-CodeSigningCertificate -Certificate $imported.Certificate `
        -ExpectedPublisher $configuration.ExpectedPublisher -RequirePrivateKey
    Write-Host "Authenticode credential validation passed."
    Write-Host "  Subject: $($info.Subject)"
    Write-Host "  Issuer: $($info.Issuer)"
    Write-Host "  Thumbprint: $($info.Thumbprint)"
    Write-Host "  Validity (UTC): $($info.NotBefore) to $($info.NotAfter)"
    Write-Host "  EKU: $($info.Eku)"
    Write-Host "  Private key available: $($info.HasPrivateKey)"
    Write-Host "  Chain trusted: $($info.ChainTrusted)"
    Write-Host "  RFC 3161 timestamp URL: $($configuration.TimestampUrl)"
}
catch {
    [Console]::Error.WriteLine("Authenticode credential validation failed: " + $_.Exception.Message)
    exit 1
}
