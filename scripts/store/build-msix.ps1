#requires -Version 5.1
<#
Build the unsigned Microsoft Store MSIX package for e-Munshi Desktop.

Requires:
  - a Windows x64 binary built with the store-channel Cargo feature:
      npx tauri build --no-bundle --features store-channel
  - repository Actions variables MSIX_PACKAGE_IDENTITY_NAME and
    MSIX_IDENTITY_PUBLISHER copied exactly from Partner Center (never fabricated)
  - Windows SDK MakeAppx/MakePri

Produces an unsigned .msix for Store ingestion, an independent validation JSON,
package metadata and SHA256SUMS.txt. Microsoft Store re-signs the package after
certification; this is not the Authenticode-signed GitHub direct installer.
#>
param(
    [string]$Version = "",
    [string]$PackageVersion = "",
    [string]$BinaryPath = "",
    [string]$OutputDir = "store-msix",
    [switch]$StoreChannelBinary,
    [switch]$KeepLayout
)
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "MsixTools.ps1")

$workRoot = $null
$output = $null
$msixPath = $null
$validated = $false
try {
    $root = Get-MsixRepositoryRoot
    $package = Get-Content -LiteralPath (Join-Path $root "package.json") -Raw -Encoding UTF8 | ConvertFrom-Json
    if ([string]::IsNullOrWhiteSpace($Version)) { $Version = [string]$package.version }
    $Version = $Version.Trim()
    if ($Version -ne [string]$package.version) {
        throw "Requested version '$Version' does not match package.json version '$($package.version)'."
    }
    $config = Get-StorePackageConfig -Root $root
    $identity = Get-StoreIdentity -Config $config
    $msixVersion = ConvertTo-MsixPackageVersion -AppVersion $Version -PackageVersion $PackageVersion
    if (-not $StoreChannelBinary) {
        throw "Store MSIX packaging requires the store-channel binary. Run 'npx tauri build --no-bundle --features store-channel' and pass -StoreChannelBinary; this prevents accidentally packaging the GitHub/NSIS updater channel for Microsoft Store."
    }

    if ([string]::IsNullOrWhiteSpace($BinaryPath)) {
        $BinaryPath = Join-Path $root "src-tauri\target\release\emunshi-desktop.exe"
    }
    elseif (-not [IO.Path]::IsPathRooted($BinaryPath)) {
        $BinaryPath = Join-Path $root $BinaryPath
    }
    if (-not (Test-Path -LiteralPath $BinaryPath -PathType Leaf)) {
        throw "Store-channel application binary was not found: $BinaryPath. Build it with 'npx tauri build --no-bundle --features store-channel'."
    }
    $binary = (Resolve-Path -LiteralPath $BinaryPath).Path
    $binaryVersion = (Get-Item -LiteralPath $binary).VersionInfo
    if ($binaryVersion.FileVersion -ne $Version -or $binaryVersion.ProductVersion -ne $Version) {
        throw "Store-channel binary PE version does not match application version $Version (FileVersion=$($binaryVersion.FileVersion), ProductVersion=$($binaryVersion.ProductVersion))."
    }

    $sdk = Get-MsixSdkTools
    if ([IO.Path]::IsPathRooted($OutputDir)) {
        $output = [IO.Path]::GetFullPath($OutputDir)
    } else {
        $output = [IO.Path]::GetFullPath((Join-Path $root $OutputDir))
    }
    if (-not (Test-Path -LiteralPath $output -PathType Container)) {
        New-Item -ItemType Directory -Path $output -Force | Out-Null
    }

    $tempRoot = $env:RUNNER_TEMP
    if ([string]::IsNullOrWhiteSpace($tempRoot)) { $tempRoot = [IO.Path]::GetTempPath() }
    $workRoot = Join-Path $tempRoot ("emunshi-msix-build-" + [Guid]::NewGuid().ToString("N"))
    $layout = Join-Path $workRoot "layout"
    $assetsDir = Join-Path $layout "Assets"
    New-Item -ItemType Directory -Path $assetsDir -Force | Out-Null

    $sourceIcons = Join-Path $root "src-tauri\icons"
    foreach ($assetProperty in $config.requiredAssets.PSObject.Properties) {
        $assetName = $assetProperty.Name
        $assetConfig = $assetProperty.Value
        $sourceIcon = Join-Path $sourceIcons $assetName
        Assert-MsixIcon -Path $sourceIcon -Width ([int]$assetConfig.width) -Height ([int]$assetConfig.height)
        Copy-Item -LiteralPath $sourceIcon -Destination (Join-Path $assetsDir $assetName) -Force
    }
    Copy-Item -LiteralPath $binary -Destination (Join-Path $layout ([string]$config.executable)) -Force
    Copy-Item -LiteralPath (Join-Path $root "LICENSE") -Destination (Join-Path $layout "LICENSE.txt") -Force
    Copy-Item -LiteralPath (Join-Path $root "NOTICE") -Destination (Join-Path $layout "NOTICE.txt") -Force
    Copy-Item -LiteralPath (Join-Path $root "THIRD_PARTY_NOTICES.md") -Destination (Join-Path $layout "THIRD_PARTY_NOTICES.md") -Force

    $storeReadme = @"
e-Munshi Desktop $Version — Microsoft Store edition
=================================================

This package is the Microsoft Store (MSIX) edition of e-Munshi Desktop.
Updates for this edition are delivered by Microsoft Store. The GitHub/NSIS
self-updater is intentionally disabled for this channel so a Store installation
is not replaced by a direct-download installer.

The desktop application opens the official e-Munshi workspace at
https://emunshi.great-site.net in a restricted WebView2 window. Authentication,
roles, application access and school records remain on the existing server.

Publisher brand: GYTech | Digital Services Solutions
Copyright © 2026 SMK Munshi Ibrahim. All Rights Reserved. See LICENSE.txt,
NOTICE.txt and THIRD_PARTY_NOTICES.md.

Privacy: https://github.com/admin-smkmil/emunshi/blob/main/PRIVACY.md
Security: https://github.com/admin-smkmil/emunshi/blob/main/SECURITY.md
Support: https://github.com/admin-smkmil/emunshi/blob/main/SUPPORT.md or
admin.smkmil@gmail.com
"@
    Write-Utf8NoBom -Path (Join-Path $layout "STORE-CHANNEL-README.txt") -Content ($storeReadme.TrimEnd() + "`n")

    New-MsixManifest -TemplatePath (Join-Path $root "packaging\msix\Package.appxmanifest.template.xml") `
        -OutputPath (Join-Path $layout "AppxManifest.xml") -Config $config -Identity $identity -PackageVersion $msixVersion

    $priConfig = Join-Path $workRoot "priconfig.xml"
    $priConfigOutput = & $sdk.MakePri createconfig /cf $priConfig /dq ([string]$config.language) /pv 10.0.0 /o 2>&1
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $priConfig -PathType Leaf)) {
        throw "MakePri createconfig failed (exit $LASTEXITCODE): $($priConfigOutput -join ' ')"
    }
    $priOutput = & $sdk.MakePri new /pr $layout /cf $priConfig /mn (Join-Path $layout "AppxManifest.xml") /of (Join-Path $layout "resources.pri") /o 2>&1
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath (Join-Path $layout "resources.pri") -PathType Leaf)) {
        throw "MakePri resource generation failed (exit $LASTEXITCODE): $($priOutput -join ' ')"
    }

    $msixName = "e-Munshi-Desktop-$Version-windows-x64-store-unsigned.msix"
    $msixPath = Join-Path $output $msixName
    if (Test-Path -LiteralPath $msixPath) { Remove-Item -LiteralPath $msixPath -Force }
    $packOutput = & $sdk.MakeAppx pack /v /h SHA256 /d $layout /p $msixPath /o 2>&1
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $msixPath -PathType Leaf)) {
        throw "MakeAppx pack failed (exit $LASTEXITCODE): $(($packOutput | Select-Object -Last 12) -join ' ')"
    }

    $validationPath = Join-Path $output "msix-validation.json"
    $global:LASTEXITCODE = 0
    & (Join-Path $PSScriptRoot "validate-msix.ps1") -MsixPath $msixPath `
        -ExpectedIdentityName $identity.PackageIdentityName -ExpectedPublisher $identity.IdentityPublisher `
        -ExpectedPublisherDisplayName $identity.PublisherDisplayName -ExpectedVersion $msixVersion `
        -ExpectedAppVersion $Version -ReportPath $validationPath
    if ($LASTEXITCODE -ne 0) {
        throw "Independent MSIX validation rejected the generated package; it will not be treated as a Store artifact."
    }
    $validated = $true

    $msixHash = Get-Sha256Hex -Path $msixPath
    $metadata = [ordered]@{
        schemaVersion = 1
        builtAt = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
        application = [string]$config.displayName
        applicationVersion = $Version
        msixVersion = $msixVersion
        architecture = "x64"
        channel = "microsoft-store"
        storeChannelBinary = $true
        distributionChannel = "store"
        packageIdentityName = $identity.PackageIdentityName
        identityPublisher = $identity.IdentityPublisher
        publisherDisplayName = $identity.PublisherDisplayName
        storeProductId = $identity.StoreProductId
        packageFamilyName = $identity.PackageFamilyName
        storeUrl = $identity.StoreUrl
        msixFile = $msixName
        msixSha256 = $msixHash
        msixSizeBytes = (Get-Item -LiteralPath $msixPath).Length
        unsigned = $true
        storeWillResign = $true
        validationReport = "msix-validation.json"
        capabilities = @("runFullTrust")
        updaterBehavior = "Microsoft Store managed; GitHub/NSIS Tauri updater plugin not registered in this build"
    }
    $metadataPath = Join-Path $output "store-package.json"
    Write-Utf8NoBom -Path $metadataPath -Content (($metadata | ConvertTo-Json -Depth 8) + "`n")

    $filesToSum = @($msixName, "msix-validation.json", "store-package.json")
    $sumLines = @()
    foreach ($fileName in $filesToSum) {
        $filePath = Join-Path $output $fileName
        if (-not (Test-Path -LiteralPath $filePath -PathType Leaf)) {
            throw "Expected Store package output file is missing: $fileName"
        }
        $sumLines += "$(Get-Sha256Hex -Path $filePath)  $fileName"
    }
    Write-Utf8NoBom -Path (Join-Path $output "SHA256SUMS.txt") -Content (($sumLines -join "`n") + "`n")

    Write-Host "Microsoft Store MSIX package built and validated: $msixPath"
    Write-Host "  Package identity: $($identity.PackageIdentityName) | $($identity.IdentityPublisher)"
    Write-Host "  Version: $msixVersion (x64); app $Version; unsigned for Store ingestion"
    Write-Host "  SHA-256: $msixHash"
    Write-Host "  Store-channel updater behavior: Microsoft Store managed"
}
catch {
    if ($msixPath -and -not $validated -and (Test-Path -LiteralPath $msixPath)) {
        Remove-Item -LiteralPath $msixPath -Force -ErrorAction SilentlyContinue
    }
    [Console]::Error.WriteLine("MSIX build failed: " + $_.Exception.Message)
    exit 1
}
finally {
    if ($workRoot -and -not $KeepLayout -and (Test-Path -LiteralPath $workRoot)) {
        Remove-Item -LiteralPath $workRoot -Recurse -Force -ErrorAction SilentlyContinue
    }
}
