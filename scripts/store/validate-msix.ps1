#requires -Version 5.1
<#
Independent validation of the unsigned Microsoft Store MSIX package.
Unpacks with Windows SDK MakeAppx (which validates the package), checks manifest
identity/properties/minimal capability/application entry, icon dimensions,
executable version, required resource files, AppxBlockMap SHA-256 entries and
absence of a publisher signature. Does not require Partner Center credentials;
expected identity values come from the configured non-secret variables or explicit
arguments (tests use a clearly synthetic identity in a temporary directory).
#>
param(
    [Parameter(Mandatory = $true)][string]$MsixPath,
    [string]$ExpectedIdentityName = "",
    [string]$ExpectedPublisher = "",
    [string]$ExpectedPublisherDisplayName = "",
    [string]$ExpectedVersion = "",
    [string]$ExpectedAppVersion = "",
    [string]$ReportPath = ""
)
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "MsixTools.ps1")

function Resolve-MsixPath {
    param([string]$ExtractDirectory, [string]$RelativePath)
    $normalized = $RelativePath.Trim() -replace '/', '\'
    if ([string]::IsNullOrWhiteSpace($normalized) -or [IO.Path]::IsPathRooted($normalized) -or
        ($normalized -split '\\' -contains '..')) {
        throw "Manifest contains an unsafe package-relative path: $RelativePath"
    }
    return (Join-Path $ExtractDirectory $normalized)
}

$extractDirectory = $null
try {
    $root = Get-MsixRepositoryRoot
    $config = Get-StorePackageConfig -Root $root
    $package = Get-Content -LiteralPath (Join-Path $root "package.json") -Raw -Encoding UTF8 | ConvertFrom-Json

    if ([string]::IsNullOrWhiteSpace($ExpectedIdentityName) -or [string]::IsNullOrWhiteSpace($ExpectedPublisher)) {
        $configuredIdentity = Get-StoreIdentity -Config $config
        $ExpectedIdentityName = $configuredIdentity.PackageIdentityName
        $ExpectedPublisher = $configuredIdentity.IdentityPublisher
        if ([string]::IsNullOrWhiteSpace($ExpectedPublisherDisplayName)) {
            $ExpectedPublisherDisplayName = $configuredIdentity.PublisherDisplayName
        }
    }
    if ([string]::IsNullOrWhiteSpace($ExpectedPublisherDisplayName)) {
        $ExpectedPublisherDisplayName = [Environment]::GetEnvironmentVariable("MSIX_PUBLISHER_DISPLAY_NAME")
        if ([string]::IsNullOrWhiteSpace($ExpectedPublisherDisplayName)) {
            $ExpectedPublisherDisplayName = [string]$config.publisherDisplayName
        }
    }
    if ([string]::IsNullOrWhiteSpace($ExpectedAppVersion)) {
        $ExpectedAppVersion = [string]$package.version
    }
    $ExpectedVersion = ConvertTo-MsixPackageVersion -AppVersion $ExpectedAppVersion -PackageVersion $ExpectedVersion

    if (-not (Test-Path -LiteralPath $MsixPath -PathType Leaf)) {
        throw "MSIX package was not found: $MsixPath"
    }
    $packagePath = (Resolve-Path -LiteralPath $MsixPath).Path
    if ([IO.Path]::GetExtension($packagePath).ToLowerInvariant() -ne ".msix") {
        throw "Expected a single .msix package for Store validation: $packagePath"
    }
    $sdk = Get-MsixSdkTools
    $tempRoot = $env:RUNNER_TEMP
    if ([string]::IsNullOrWhiteSpace($tempRoot)) { $tempRoot = [IO.Path]::GetTempPath() }
    $extractDirectory = Join-Path $tempRoot ("emunshi-msix-validate-" + [Guid]::NewGuid().ToString("N"))

    $unpackOutput = & $sdk.MakeAppx unpack /p $packagePath /d $extractDirectory 2>&1
    $unpackCode = $LASTEXITCODE
    if ($unpackCode -ne 0) {
        throw "MakeAppx unpack/validation rejected the package (exit code $unpackCode): $($unpackOutput -join ' ')"
    }
    if (-not (Test-Path -LiteralPath $extractDirectory -PathType Container)) {
        throw "MakeAppx did not create the validation output directory."
    }
    if (Test-Path -LiteralPath (Join-Path $extractDirectory "AppxSignature.p7x")) {
        throw "The package contains AppxSignature.p7x. Store submissions must be unsigned so Microsoft Store can re-sign them; do not submit a development-signed package."
    }

    $manifestPath = Join-Path $extractDirectory "AppxManifest.xml"
    if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
        throw "Unpacked package does not contain AppxManifest.xml."
    }
    [xml]$manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8
    $ns = New-Object System.Xml.XmlNamespaceManager($manifest.NameTable)
    $ns.AddNamespace("f", "http://schemas.microsoft.com/appx/manifest/foundation/windows10")
    $ns.AddNamespace("uap", "http://schemas.microsoft.com/appx/manifest/uap/windows10")
    $ns.AddNamespace("rescap", "http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities")

    $identity = $manifest.SelectSingleNode("/f:Package/f:Identity", $ns)
    if ($null -eq $identity) { throw "AppxManifest.xml has no Identity element." }
    if ([string]$identity.Name -cne $ExpectedIdentityName) {
        throw "MSIX identity Name '$($identity.Name)' does not match expected '$ExpectedIdentityName'."
    }
    if ([string]$identity.Publisher -cne $ExpectedPublisher) {
        throw "MSIX identity Publisher does not match the expected Partner Center identity publisher."
    }
    if ([string]$identity.Version -cne $ExpectedVersion) {
        throw "MSIX identity Version '$($identity.Version)' does not match expected '$ExpectedVersion'."
    }
    if ([string]$identity.ProcessorArchitecture -ne "x64") {
        throw "MSIX ProcessorArchitecture must be x64; found '$($identity.ProcessorArchitecture)'."
    }

    $properties = $manifest.SelectSingleNode("/f:Package/f:Properties", $ns)
    if ($null -eq $properties) { throw "AppxManifest.xml has no Properties element." }
    if ([string]$properties.DisplayName -cne [string]$config.displayName) {
        throw "MSIX DisplayName does not match '$($config.displayName)'."
    }
    if ([string]$properties.PublisherDisplayName -cne $ExpectedPublisherDisplayName) {
        throw "MSIX PublisherDisplayName '$($properties.PublisherDisplayName)' does not match expected '$ExpectedPublisherDisplayName'."
    }
    if ([string]::IsNullOrWhiteSpace([string]$properties.Description)) { throw "MSIX Properties/Description is empty." }
    $propertiesLogo = Resolve-MsixPath -ExtractDirectory $extractDirectory -RelativePath ([string]$properties.Logo)
    if (-not (Test-Path -LiteralPath $propertiesLogo -PathType Leaf)) { throw "MSIX Properties/Logo file is missing from the package." }

    $resources = @($manifest.SelectNodes("/f:Package/f:Resources/f:Resource", $ns) | ForEach-Object { [string]$_.Language })
    if ($resources -notcontains [string]$config.language) {
        throw "MSIX Resources does not declare the expected language '$($config.language)'."
    }

    $devices = @($manifest.SelectNodes("/f:Package/f:Dependencies/f:TargetDeviceFamily", $ns))
    if ($devices.Count -ne 1 -or [string]$devices[0].Name -ne "Windows.Desktop") {
        throw "MSIX must depend on exactly one Windows.Desktop TargetDeviceFamily."
    }
    $minimumVersion = $null
    $maximumVersion = $null
    if (-not [version]::TryParse([string]$devices[0].MinVersion, [ref]$minimumVersion) -or
        -not [version]::TryParse([string]$devices[0].MaxVersionTested, [ref]$maximumVersion)) {
        throw "MSIX TargetDeviceFamily versions are not valid numeric versions."
    }
    if ([string]$devices[0].MinVersion -ne [string]$config.minimumWindowsVersion -or
        [string]$devices[0].MaxVersionTested -ne [string]$config.maximumWindowsVersionTested) {
        throw "MSIX TargetDeviceFamily version range does not match packaging/msix/store-package.json."
    }
    if ($minimumVersion -gt $maximumVersion) { throw "MSIX MinVersion is greater than MaxVersionTested." }

    $capabilities = @($manifest.SelectNodes("//*[local-name()='Capability']") | ForEach-Object { [string]$_.Name })
    if ($capabilities.Count -ne 1 -or $capabilities[0] -ne "runFullTrust") {
        throw "MSIX capabilities must be exactly the minimal runFullTrust restricted capability; found: $($capabilities -join ', ')."
    }

    $applications = @($manifest.SelectNodes("/f:Package/f:Applications/f:Application", $ns))
    if ($applications.Count -ne 1) { throw "MSIX must contain exactly one Application." }
    $application = $applications[0]
    if ([string]$application.Id -cne [string]$config.applicationId) { throw "MSIX Application Id does not match packaging/msix/store-package.json." }
    if ([string]$application.Executable -cne [string]$config.executable) { throw "MSIX Application Executable does not match packaging/msix/store-package.json." }
    if ([string]$application.EntryPoint -ne "Windows.FullTrustApplication") {
        throw "MSIX Application EntryPoint must be Windows.FullTrustApplication for this full-trust desktop package."
    }
    if ($null -ne $application.SelectSingleNode("f:Extensions", $ns)) {
        throw "MSIX must not add undeclared protocol/file/deep-link extensions."
    }
    $visual = $application.SelectSingleNode("uap:VisualElements", $ns)
    if ($null -eq $visual) { throw "MSIX has no uap:VisualElements." }
    if ([string]$visual.DisplayName -cne [string]$config.displayName) { throw "MSIX VisualElements DisplayName does not match." }
    if ([string]$visual.BackgroundColor -ne [string]$config.backgroundColor) { throw "MSIX BackgroundColor does not match store-package.json." }

    foreach ($assetName in @("StoreLogo.png", "Square150x150Logo.png", "Square44x44Logo.png")) {
        $assetConfig = $config.requiredAssets.$assetName
        $assetPath = Resolve-MsixPath -ExtractDirectory $extractDirectory -RelativePath ([string]$assetConfig.manifestPath)
        Assert-MsixIcon -Path $assetPath -Width ([int]$assetConfig.width) -Height ([int]$assetConfig.height)
    }

    $executablePath = Resolve-MsixPath -ExtractDirectory $extractDirectory -RelativePath ([string]$config.executable)
    if (-not (Test-Path -LiteralPath $executablePath -PathType Leaf)) { throw "MSIX executable is missing: $($config.executable)" }
    $executableVersion = (Get-Item -LiteralPath $executablePath).VersionInfo
    if ($executableVersion.FileVersion -ne $ExpectedAppVersion -or $executableVersion.ProductVersion -ne $ExpectedAppVersion) {
        throw "MSIX executable PE version does not match application version $ExpectedAppVersion (FileVersion=$($executableVersion.FileVersion), ProductVersion=$($executableVersion.ProductVersion))."
    }

    $requiredFiles = @($config.resourceFiles) + @("resources.pri", "AppxBlockMap.xml")
    foreach ($required in $requiredFiles) {
        if (-not (Test-Path -LiteralPath (Join-Path $extractDirectory $required) -PathType Leaf)) {
            throw "Required MSIX package file is missing: $required"
        }
    }

    [xml]$blockMap = Get-Content -LiteralPath (Join-Path $extractDirectory "AppxBlockMap.xml") -Raw -Encoding UTF8
    $blockFiles = @($blockMap.SelectNodes("//*[local-name()='File']"))
    if ($blockFiles.Count -lt 5) { throw "AppxBlockMap.xml contains too few file entries." }
    $blockCount = 0
    foreach ($fileEntry in $blockFiles) {
        $name = [string]$fileEntry.Name
        # MakeAppx 2021 block maps carry the full-file digest on the b4:FileHash
        # child for compressed/multi-block files. For a single-block file, the
        # block digest itself is the full-file SHA-256.
        $fileHashNode = $fileEntry.SelectSingleNode("*[local-name()='FileHash']")
        if ($null -ne $fileHashNode -and -not [string]::IsNullOrWhiteSpace([string]$fileHashNode.Hash)) {
            $expectedHash = [string]$fileHashNode.Hash
        }
        else {
            $blockNodes = @($fileEntry.SelectNodes("*[local-name()='Block']"))
            if ($blockNodes.Count -ne 1) {
                throw "AppxBlockMap.xml has no full-file FileHash for multi-block file: $name"
            }
            $expectedHash = [string]$blockNodes[0].Hash
        }
        if ([string]::IsNullOrWhiteSpace($name) -or [string]::IsNullOrWhiteSpace($expectedHash)) {
            throw "AppxBlockMap.xml contains a File entry without Name or a verifiable full-file Hash."
        }
        $filePath = Resolve-MsixPath -ExtractDirectory $extractDirectory -RelativePath $name
        if (-not (Test-Path -LiteralPath $filePath -PathType Leaf)) {
            throw "AppxBlockMap.xml references a file that is absent from the package: $name"
        }
        $actualBytes = [IO.File]::ReadAllBytes($filePath)
        $sha = [Security.Cryptography.SHA256]::Create()
        try { $actualHash = [Convert]::ToBase64String($sha.ComputeHash($actualBytes)) }
        finally { $sha.Dispose() }
        if ($actualHash -cne $expectedHash) {
            throw "AppxBlockMap SHA-256 mismatch for ${name}; package content was modified or corrupted."
        }
        $blockCount++
    }

    $packageHash = Get-Sha256Hex -Path $packagePath
    $packageSize = (Get-Item -LiteralPath $packagePath).Length
    $result = [ordered]@{
        schemaVersion = 1
        validatedAt = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
        msixFile = [IO.Path]::GetFileName($packagePath)
        msixSha256 = $packageHash
        msixSizeBytes = $packageSize
        application = [string]$config.displayName
        applicationVersion = $ExpectedAppVersion
        msixVersion = $ExpectedVersion
        architecture = "x64"
        packageIdentityName = $ExpectedIdentityName
        identityPublisher = $ExpectedPublisher
        publisherDisplayName = $ExpectedPublisherDisplayName
        unsigned = $true
        storeWillResign = $true
        capabilities = @("runFullTrust")
        blockMapVerifiedFiles = $blockCount
        executable = [string]$config.executable
        resourcesPri = "resources.pri"
        validation = "passed"
    }
    if (-not [string]::IsNullOrWhiteSpace($ReportPath)) {
        $reportDirectory = Split-Path -Parent $ReportPath
        if ($reportDirectory -and -not (Test-Path -LiteralPath $reportDirectory)) {
            New-Item -ItemType Directory -Path $reportDirectory -Force | Out-Null
        }
        Write-Utf8NoBom -Path $ReportPath -Content (($result | ConvertTo-Json -Depth 8) + "`n")
    }
    Write-Host "MSIX validation passed for $([IO.Path]::GetFileName($packagePath))."
    Write-Host "  Identity: $ExpectedIdentityName | $ExpectedPublisher"
    Write-Host "  Version: $ExpectedVersion (x64); app $ExpectedAppVersion"
    Write-Host "  SHA-256: $packageHash"
    Write-Host "  Block map verified files: $blockCount; unsigned Store package (Microsoft Store re-signs)."
}
catch {
    [Console]::Error.WriteLine("MSIX validation failed: " + $_.Exception.Message)
    exit 1
}
finally {
    if ($extractDirectory -and (Test-Path -LiteralPath $extractDirectory)) {
        Remove-Item -LiteralPath $extractDirectory -Recurse -Force -ErrorAction SilentlyContinue
    }
}
