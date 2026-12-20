#requires -Version 5.1
<#
Microsoft Store identity preflight. These are NOT secrets, but Package/Identity/Name
and Package/Identity/Publisher must be copied from Partner Center and never
fabricated. Missing identity fails before any Windows build or package work.
#>
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "MsixTools.ps1")

try {
    $root = Get-MsixRepositoryRoot
    $package = Get-Content -LiteralPath (Join-Path $root "package.json") -Raw -Encoding UTF8 | ConvertFrom-Json
    $config = Get-StorePackageConfig -Root $root
    $identity = Get-StoreIdentity -Config $config
    $packageVersion = ConvertTo-MsixPackageVersion -AppVersion ([string]$package.version)
    $sdk = Get-MsixSdkTools
    Write-Host "Microsoft Store identity preflight passed (public identity data only)."
    Write-Host "  Display name: $($config.displayName)"
    Write-Host "  Package identity name: $($identity.PackageIdentityName)"
    Write-Host "  Identity publisher: $($identity.IdentityPublisher)"
    Write-Host "  Publisher display name: $($identity.PublisherDisplayName)"
    Write-Host "  Application version: $($package.version)"
    Write-Host "  MSIX package version: $packageVersion (x64)"
    Write-Host "  Windows SDK packaging tools: $($sdk.Directory)"
    Write-Host "  Store package signing: unsigned for Store ingestion; Microsoft Store re-signs after certification."
}
catch {
    [Console]::Error.WriteLine("Microsoft Store identity preflight failed: " + $_.Exception.Message)
    exit 1
}
