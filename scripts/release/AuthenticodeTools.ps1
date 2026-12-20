#requires -Version 5.1
<#
Shared, fail-closed Authenticode helpers. Only public certificate metadata is
ever emitted. Private keys, PFX bytes and passwords are never printed.
#>
Set-StrictMode -Version Latest

$script:CodeSigningEkuOid = "1.3.6.1.5.5.7.3.3"
$script:DefaultTimestampUrl = "http://timestamp.digicert.com"

function Get-SigntoolPath {
    $command = Get-Command "signtool.exe" -ErrorAction SilentlyContinue
    if ($command) {
        return $command.Source
    }
    $roots = @(
        (Join-Path ${env:ProgramFiles(x86)} "Windows Kits\10\bin"),
        (Join-Path $env:ProgramFiles "Windows Kits\10\bin")
    )
    foreach ($root in $roots) {
        if ([string]::IsNullOrWhiteSpace($root) -or -not (Test-Path -LiteralPath $root)) { continue }
        $candidates = @(Get-ChildItem -LiteralPath $root -Directory | Sort-Object Name -Descending)
        foreach ($versionDir in $candidates) {
            $candidate = Join-Path $versionDir.FullName "x64\signtool.exe"
            if (Test-Path -LiteralPath $candidate) { return $candidate }
        }
    }
    throw "signtool.exe was not found. Install the Windows SDK signing tools on the Windows runner."
}

function Get-CertificateEkuOids {
    param([Parameter(Mandatory = $true)][System.Security.Cryptography.X509Certificates.X509Certificate2]$Certificate)
    $oids = @()
    foreach ($extension in $Certificate.Extensions) {
        if ($extension -is [System.Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]) {
            foreach ($oid in $extension.EnhancedKeyUsages) { $oids += $oid.Value }
        }
    }
    return $oids
}

function Test-CertificateChain {
    param(
        [Parameter(Mandatory = $true)][System.Security.Cryptography.X509Certificates.X509Certificate2]$Certificate,
        [switch]$IgnoreTimeValidity
    )
    $chain = New-Object System.Security.Cryptography.X509Certificates.X509Chain
    $chain.ChainPolicy.RevocationMode = [System.Security.Cryptography.X509Certificates.X509RevocationMode]::Online
    $chain.ChainPolicy.RevocationFlag = [System.Security.Cryptography.X509Certificates.X509RevocationFlag]::ExcludeRoot
    $verificationFlags = [System.Security.Cryptography.X509Certificates.X509VerificationFlags]::NoFlag
    if ($IgnoreTimeValidity) {
        # Used only for verifying an existing signature whose signer certificate
        # has expired after a trusted timestamp was applied. Signing credential
        # validation never sets this switch.
        $verificationFlags = [System.Security.Cryptography.X509Certificates.X509VerificationFlags]::IgnoreNotTimeValid -bor
            [System.Security.Cryptography.X509Certificates.X509VerificationFlags]::IgnoreCtlNotTimeValid
    }
    $chain.ChainPolicy.VerificationFlags = $verificationFlags
    $trusted = $chain.Build($Certificate)
    $statuses = @()
    foreach ($status in $chain.ChainStatus) {
        $statuses += ($status.Status.ToString() + ": " + $status.StatusInformation.Trim())
    }
    $elements = @()
    foreach ($element in $chain.ChainElements) { $elements += $element.Certificate.Subject }
    return [pscustomobject]@{
        Trusted  = [bool]$trusted
        Statuses = $statuses
        Chain    = $elements
    }
}

function Assert-CodeSigningCertificate {
    param(
        [Parameter(Mandatory = $true)][System.Security.Cryptography.X509Certificates.X509Certificate2]$Certificate,
        [Parameter(Mandatory = $true)][string]$ExpectedPublisher,
        [switch]$RequirePrivateKey,
        [switch]$AllowTimestampedExpiry
    )
    if ([string]::IsNullOrWhiteSpace($ExpectedPublisher)) {
        throw "AUTHENTICODE_EXPECTED_PUBLISHER is required for publisher identity verification."
    }
    $failures = @()
    $ekuOids = @(Get-CertificateEkuOids $Certificate)
    if ($ekuOids -notcontains $script:CodeSigningEkuOid) {
        $failures += "certificate does not carry the Code Signing EKU $($script:CodeSigningEkuOid)"
    }
    if ($RequirePrivateKey -and -not $Certificate.HasPrivateKey) {
        $failures += "certificate has no private key"
    }
    $now = [DateTime]::UtcNow
    $notBefore = $Certificate.NotBefore.ToUniversalTime()
    $notAfter = $Certificate.NotAfter.ToUniversalTime()
    if (-not $AllowTimestampedExpiry) {
        if ($now -lt $notBefore) { $failures += "certificate is not yet valid (NotBefore $notBefore UTC)" }
        if ($now -gt $notAfter) { $failures += "certificate is expired (NotAfter $notAfter UTC)" }
    }
    if ($Certificate.Subject.IndexOf($ExpectedPublisher.Trim(), [StringComparison]::OrdinalIgnoreCase) -lt 0) {
        $failures += "subject does not match the expected publisher identity"
    }
    if ($failures.Count -gt 0) {
        throw ("Authenticode certificate is not usable: " + ($failures -join "; "))
    }
    $chainResult = Test-CertificateChain -Certificate $Certificate -IgnoreTimeValidity:$AllowTimestampedExpiry
    if (-not $chainResult.Trusted) {
        $detail = if ($chainResult.Statuses.Count -gt 0) { $chainResult.Statuses -join " | " } else { "unknown chain failure" }
        throw ("Authenticode certificate chain is not trusted: " + $detail)
    }
    return [pscustomobject]@{
        Subject      = $Certificate.Subject
        Issuer       = $Certificate.Issuer
        Thumbprint   = $Certificate.Thumbprint
        NotBefore    = $notBefore.ToString("yyyy-MM-ddTHH:mm:ssZ")
        NotAfter     = $notAfter.ToString("yyyy-MM-ddTHH:mm:ssZ")
        Eku          = ($ekuOids -join ",")
        HasPrivateKey = [bool]$Certificate.HasPrivateKey
        ChainTrusted = $true
        Chain        = ($chainResult.Chain -join " -> ")
    }
}

function Get-AuthenticodeConfiguration {
    $missing = @()
    foreach ($name in @("AUTHENTICODE_PFX_BASE64", "AUTHENTICODE_PFX_PASSWORD", "AUTHENTICODE_EXPECTED_PUBLISHER")) {
        if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($name))) { $missing += $name }
    }
    if ($missing.Count -gt 0) {
        throw ("Missing required Authenticode configuration: " + ($missing -join ", ") +
            ". Authenticode signing is mandatory; it is never skipped.")
    }
    $timestampUrl = [Environment]::GetEnvironmentVariable("AUTHENTICODE_TIMESTAMP_URL")
    if ([string]::IsNullOrWhiteSpace($timestampUrl)) { $timestampUrl = $script:DefaultTimestampUrl }
    $uri = $null
    if (-not [Uri]::TryCreate($timestampUrl.Trim(), [UriKind]::Absolute, [ref]$uri) -or
        ($uri.Scheme -ne "http" -and $uri.Scheme -ne "https") -or [string]::IsNullOrWhiteSpace($uri.Host)) {
        throw "AUTHENTICODE_TIMESTAMP_URL must be an absolute HTTP(S) RFC 3161 timestamp URL."
    }
    return [pscustomobject]@{
        PfxBase64        = [Environment]::GetEnvironmentVariable("AUTHENTICODE_PFX_BASE64")
        PfxPassword      = [Environment]::GetEnvironmentVariable("AUTHENTICODE_PFX_PASSWORD")
        ExpectedPublisher = [Environment]::GetEnvironmentVariable("AUTHENTICODE_EXPECTED_PUBLISHER").Trim()
        TimestampUrl     = $timestampUrl.Trim()
    }
}

function Import-AuthenticodePfx {
    param([Parameter(Mandatory = $true)]$Configuration)
    $normalized = $Configuration.PfxBase64 -replace "\s", ""
    try {
        $bytes = [Convert]::FromBase64String($normalized)
    }
    catch {
        throw "AUTHENTICODE_PFX_BASE64 is not valid base64."
    }
    $collection = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2Collection
    try {
        $collection.Import($bytes, $Configuration.PfxPassword, [System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::EphemeralKeySet)
    }
    catch {
        throw "The Authenticode PFX could not be opened with the supplied AUTHENTICODE_PFX_PASSWORD, or it is not a valid PFX/P12 file."
    }
    $signingCertificates = @()
    foreach ($candidate in $collection) {
        if ($candidate.HasPrivateKey -and ((Get-CertificateEkuOids $candidate) -contains $script:CodeSigningEkuOid)) {
            $signingCertificates += $candidate
        }
    }
    if ($signingCertificates.Count -eq 0) {
        throw "The Authenticode PFX contains no certificate with a private key and the Code Signing EKU $($script:CodeSigningEkuOid)."
    }
    if ($signingCertificates.Count -gt 1) {
        throw "The Authenticode PFX contains multiple Code Signing certificates with private keys; provide exactly one signing certificate."
    }
    return [pscustomobject]@{
        Certificate = $signingCertificates[0]
        Collection  = $collection
        RawBytes    = $bytes
    }
}
