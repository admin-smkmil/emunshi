#requires -Version 5.1
<#
Independent Authenticode verification: Windows trust policy via
Get-AuthenticodeSignature, explicit signer chain/EKU/validity/publisher checks,
timestamp presence, and signtool /pa /all verification.
#>
param(
    [Parameter(Mandatory = $true)][string[]]$Paths,
    [string]$ExpectedPublisher = [Environment]::GetEnvironmentVariable("AUTHENTICODE_EXPECTED_PUBLISHER")
)
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "AuthenticodeTools.ps1")

try {
    if ([string]::IsNullOrWhiteSpace($ExpectedPublisher)) {
        throw "AUTHENTICODE_EXPECTED_PUBLISHER is required for publisher identity verification."
    }
    $signtool = Get-SigntoolPath
    foreach ($path in $Paths) {
        if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Verification target was not found: $path" }
        $fullPath = (Resolve-Path -LiteralPath $path).Path
        $signature = Get-AuthenticodeSignature -FilePath $fullPath
        if ($signature.Status -ne [System.Management.Automation.SignatureStatus]::Valid) {
            throw "Get-AuthenticodeSignature rejected ${fullPath}: $($signature.Status) - $($signature.StatusMessage)"
        }
        if ($null -eq $signature.SignerCertificate) { throw "No signer certificate is present on $fullPath." }
        if ($null -eq $signature.TimeStamperCertificate) {
            throw "No trusted timestamp countersignature is present on $fullPath; an RFC 3161 timestamp is mandatory."
        }
        # Get-AuthenticodeSignature returned Valid, which includes timestamp-aware
        # validity. A signer certificate may legitimately be expired now while its
        # trusted RFC 3161 timestamp still proves the signing-time validity.
        $info = Assert-CodeSigningCertificate -Certificate $signature.SignerCertificate -ExpectedPublisher $ExpectedPublisher -AllowTimestampedExpiry
        Write-Host "Authenticode verified: $fullPath"
        Write-Host "  Subject: $($info.Subject)"
        Write-Host "  Issuer: $($info.Issuer)"
        Write-Host "  Thumbprint: $($info.Thumbprint)"
        Write-Host "  Validity (UTC): $($info.NotBefore) to $($info.NotAfter)"
        Write-Host "  Timestamp signer: $($signature.TimeStamperCertificate.Subject)"
        Write-Host "  Chain trusted: $($info.ChainTrusted)"

        & $signtool verify /pa /all /v $fullPath
        if ($LASTEXITCODE -ne 0) {
            throw "signtool.exe verify rejected $fullPath (exit code $LASTEXITCODE)."
        }
    }
}
catch {
    [Console]::Error.WriteLine("Authenticode verification failed: " + $_.Exception.Message)
    exit 1
}
