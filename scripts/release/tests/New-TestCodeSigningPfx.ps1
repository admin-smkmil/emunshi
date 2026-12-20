#requires -Version 5.1
<#
TEST-ONLY helper: creates an ephemeral SELF-SIGNED untrusted certificate in
memory and writes a PFX to the test's temporary directory. It is never a
release credential and must never be used to sign distributable artifacts.
#>
param(
    [Parameter(Mandatory = $true)][string]$OutputPath,
    [Parameter(Mandatory = $true)][string]$Password,
    [string]$Subject = "CN=Untrusted Unit Test Publisher",
    [string]$EkuOid = "1.3.6.1.5.5.7.3.3"
)
$ErrorActionPreference = "Stop"
$rsa = [Security.Cryptography.RSA]::Create(2048)
try {
    $request = New-Object System.Security.Cryptography.X509Certificates.CertificateRequest(
        $Subject, $rsa, [Security.Cryptography.HashAlgorithmName]::SHA256,
        [Security.Cryptography.RSASignaturePadding]::Pkcs1)
    $oids = New-Object System.Security.Cryptography.OidCollection
    [void]$oids.Add((New-Object System.Security.Cryptography.Oid($EkuOid)))
    $request.CertificateExtensions.Add((New-Object System.Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension($oids, $true)))
    $request.CertificateExtensions.Add((New-Object System.Security.Cryptography.X509Certificates.X509KeyUsageExtension(
        [Security.Cryptography.X509Certificates.X509KeyUsageFlags]::DigitalSignature, $true)))
    $request.CertificateExtensions.Add((New-Object System.Security.Cryptography.X509Certificates.X509BasicConstraintsExtension($false, $false, 0, $true)))
    $certificate = $request.CreateSelfSigned([DateTimeOffset]::UtcNow.AddDays(-1), [DateTimeOffset]::UtcNow.AddDays(30))
    try {
        $bytes = $certificate.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx, $Password)
        [IO.File]::WriteAllBytes($OutputPath, $bytes)
    }
    finally {
        $certificate.Dispose()
    }
}
finally {
    $rsa.Dispose()
}
