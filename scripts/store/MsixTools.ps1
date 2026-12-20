#requires -Version 5.1
<#
Shared helpers for the Microsoft Store MSIX (desktop-bridge) channel.

No Store identity is stored in source. Package/Identity/Name and
Package/Identity/Publisher must come from Partner Center through repository
Actions variables. The package is intentionally unsigned for Store submission;
Microsoft Store re-signs it during publishing. This is separate from the
Authenticode signing required for GitHub direct-download installers.
#>
Set-StrictMode -Version Latest

function Get-MsixRepositoryRoot {
    return (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\..")).Path
}

function Get-MsixSdkTools {
    $candidates = @()
    if (-not [string]::IsNullOrWhiteSpace($env:WINDOWS_SDK_BIN)) {
        $candidates += $env:WINDOWS_SDK_BIN
    }
    foreach ($base in @(
        (Join-Path ${env:ProgramFiles(x86)} "Windows Kits\10\bin"),
        (Join-Path $env:ProgramFiles "Windows Kits\10\bin")
    )) {
        if ([string]::IsNullOrWhiteSpace($base) -or -not (Test-Path -LiteralPath $base -PathType Container)) {
            continue
        }
        $directories = @(Get-ChildItem -LiteralPath $base -Directory | Sort-Object Name -Descending)
        foreach ($directory in $directories) {
            $candidates += (Join-Path $directory.FullName "x64")
        }
    }
    foreach ($candidate in $candidates) {
        $makeAppx = Join-Path $candidate "makeappx.exe"
        $makePri = Join-Path $candidate "makepri.exe"
        if ((Test-Path -LiteralPath $makeAppx -PathType Leaf) -and
            (Test-Path -LiteralPath $makePri -PathType Leaf)) {
            return [pscustomobject]@{
                Directory = $candidate
                MakeAppx  = $makeAppx
                MakePri   = $makePri
            }
        }
    }
    throw "Windows SDK packaging tools (makeappx.exe and makepri.exe, x64) were not found. Install the Windows 10/11 SDK on the Windows build host (GitHub windows-latest includes it)."
}

function Get-StorePackageConfig {
    param([Parameter(Mandatory = $true)][string]$Root)
    $path = Join-Path $Root "packaging\msix\store-package.json"
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        throw "Microsoft Store package configuration was not found: $path"
    }
    $config = Get-Content -LiteralPath $path -Raw -Encoding UTF8 | ConvertFrom-Json
    foreach ($field in @("displayName", "publisherDisplayName", "description", "applicationId", "executable",
        "minimumWindowsVersion", "maximumWindowsVersionTested", "language", "backgroundColor", "requiredAssets",
        "resourceFiles")) {
        if ($null -eq $config.$field -or [string]::IsNullOrWhiteSpace([string]$config.$field)) {
            throw "packaging/msix/store-package.json is missing required field '$field'."
        }
    }
    if ($config.executable -notmatch '^[A-Za-z0-9._-]+\.exe$') {
        throw "packaging/msix/store-package.json executable must be a simple .exe filename."
    }
    if ($config.applicationId -notmatch '^[A-Za-z0-9]{3,50}$') {
        throw "packaging/msix/store-package.json applicationId must be 3-50 alphanumeric characters."
    }
    if ($config.language -notmatch '^[A-Za-z]{2,3}-[A-Za-z]{2,4}$') {
        throw "packaging/msix/store-package.json language must be a BCP-47 language tag such as en-us."
    }
    return $config
}

function Get-StoreIdentity {
    param([Parameter(Mandatory = $true)]$Config)
    $name = [Environment]::GetEnvironmentVariable("MSIX_PACKAGE_IDENTITY_NAME")
    $publisher = [Environment]::GetEnvironmentVariable("MSIX_IDENTITY_PUBLISHER")
    $displayName = [Environment]::GetEnvironmentVariable("MSIX_PUBLISHER_DISPLAY_NAME")
    $missing = @()
    if ([string]::IsNullOrWhiteSpace($name)) { $missing += "MSIX_PACKAGE_IDENTITY_NAME" }
    if ([string]::IsNullOrWhiteSpace($publisher)) { $missing += "MSIX_IDENTITY_PUBLISHER" }
    if ($missing.Count -gt 0) {
        throw ("OWNER INPUT REQUIRED: Store package identity is not configured. Missing repository Actions variable(s): " +
            ($missing -join ", ") +
            ". Copy the exact values from Partner Center > Apps and features > your app > Product management > App identity " +
            "('Package/Identity/Name' and 'Package/Identity/Publisher'). They cannot be fabricated from the product or publisher display name. " +
            "The independent MSIX build scripts are ready; identity-dependent packaging/submission is blocked only on these owner inputs.")
    }
    $name = $name.Trim()
    $publisher = $publisher.Trim()
    if ($name -notmatch '^[A-Za-z0-9][A-Za-z0-9._-]{2,49}$' -or $name -match '\{\{') {
        throw "MSIX_PACKAGE_IDENTITY_NAME is not a valid Partner Center package identity name (3-50 characters; letters, digits, '.', '_' or '-')."
    }
    if ($publisher -notmatch '^CN=' -or $publisher -match '[\r\n]' -or $publisher -match '\{\{') {
        throw "MSIX_IDENTITY_PUBLISHER must be the exact Partner Center identity publisher distinguished name (expected to start with CN=)."
    }
    if ([string]::IsNullOrWhiteSpace($displayName)) {
        $displayName = [string]$Config.publisherDisplayName
    }
    $displayName = $displayName.Trim()
    if ($displayName -match '[\r\n]' -or $displayName -match '\{\{') {
        throw "MSIX_PUBLISHER_DISPLAY_NAME contains invalid characters or an unresolved placeholder."
    }
    return [pscustomobject]@{
        PackageIdentityName = $name
        IdentityPublisher   = $publisher
        PublisherDisplayName = $displayName
    }
}

function ConvertTo-MsixPackageVersion {
    param(
        [Parameter(Mandatory = $true)][string]$AppVersion,
        [string]$PackageVersion = ""
    )
    if (-not [string]::IsNullOrWhiteSpace($PackageVersion)) {
        if ($PackageVersion -notmatch '^(\d+)\.(\d+)\.(\d+)\.(\d+)$') {
            throw "MSIX package version '$PackageVersion' must have four numeric parts (Major.Minor.Build.Revision)."
        }
        $parts = @($Matches[1], $Matches[2], $Matches[3], $Matches[4])
        foreach ($part in $parts) {
            $number = 0
            if (-not [int]::TryParse($part, [ref]$number) -or $number -lt 0 -or $number -gt 65535) {
                throw "MSIX package version parts must each be between 0 and 65535."
            }
        }
        if ($AppVersion -match '^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$') {
            if ([int]$Matches[1] -ne [int]$parts[0] -or [int]$Matches[2] -ne [int]$parts[1] -or [int]$Matches[3] -ne [int]$parts[2]) {
                throw "MSIX package version '$PackageVersion' does not align with application SemVer '$AppVersion' (first three parts must match)."
            }
        }
        return ("{0}.{1}.{2}.{3}" -f [int]$parts[0], [int]$parts[1], [int]$parts[2], [int]$parts[3])
    }
    if ($AppVersion -notmatch '^(\d+)\.(\d+)\.(\d+)$') {
        throw "A stable SemVer application version (MAJOR.MINOR.PATCH) is required to derive the MSIX version. For a pre-release, pass an explicit -PackageVersion mapped to four parts."
    }
    $major = [int]$Matches[1]
    $minor = [int]$Matches[2]
    $patch = [int]$Matches[3]
    foreach ($number in @($major, $minor, $patch)) {
        if ($number -gt 65535) { throw "MSIX package version parts must each be between 0 and 65535." }
    }
    if ($major -lt 1) {
        throw "Microsoft Store MSIX package versions should have Major greater than 0."
    }
    return ("{0}.{1}.{2}.0" -f $major, $minor, $patch)
}

function ConvertTo-XmlEscaped {
    param([Parameter(Mandatory = $true)][string]$Value)
    return [System.Security.SecurityElement]::Escape($Value)
}

function Get-Sha256Hex {
    param([Parameter(Mandatory = $true)][string]$Path)
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Write-Utf8NoBom {
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [Parameter(Mandatory = $true)][string]$Content
    )
    [IO.File]::WriteAllText($Path, $Content, (New-Object Text.UTF8Encoding($false)))
}

function Assert-MsixIcon {
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [Parameter(Mandatory = $true)][int]$Width,
        [Parameter(Mandatory = $true)][int]$Height
    )
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "Required Microsoft Store package icon was not found: $Path"
    }
    try {
        Add-Type -AssemblyName System.Drawing -ErrorAction Stop
    }
    catch {
        throw "Could not load System.Drawing to validate MSIX icons: $($_.Exception.Message)"
    }
    $image = $null
    try {
        $image = [System.Drawing.Image]::FromFile($Path)
        if ($image.Width -ne $Width -or $image.Height -ne $Height) {
            throw "Icon $Path is $($image.Width)x$($image.Height); expected ${Width}x${Height}."
        }
    }
    finally {
        if ($null -ne $image) { $image.Dispose() }
    }
}

function New-MsixManifest {
    param(
        [Parameter(Mandatory = $true)][string]$TemplatePath,
        [Parameter(Mandatory = $true)][string]$OutputPath,
        [Parameter(Mandatory = $true)]$Config,
        [Parameter(Mandatory = $true)]$Identity,
        [Parameter(Mandatory = $true)][string]$PackageVersion
    )
    if (-not (Test-Path -LiteralPath $TemplatePath -PathType Leaf)) {
        throw "MSIX manifest template was not found: $TemplatePath"
    }
    $assets = $Config.requiredAssets
    $storeLogo = [string]$assets.'StoreLogo.png'.manifestPath
    $square150 = [string]$assets.'Square150x150Logo.png'.manifestPath
    $square44 = [string]$assets.'Square44x44Logo.png'.manifestPath
    $template = Get-Content -LiteralPath $TemplatePath -Raw -Encoding UTF8
    $replacements = [ordered]@{
        "{{PACKAGE_IDENTITY_NAME}}" = $Identity.PackageIdentityName
        "{{IDENTITY_PUBLISHER}}" = $Identity.IdentityPublisher
        "{{MSIX_VERSION}}" = $PackageVersion
        "{{DISPLAY_NAME}}" = [string]$Config.displayName
        "{{PUBLISHER_DISPLAY_NAME}}" = $Identity.PublisherDisplayName
        "{{DESCRIPTION}}" = [string]$Config.description
        "{{STORE_LOGO}}" = $storeLogo
        "{{LANGUAGE}}" = [string]$Config.language
        "{{MIN_WINDOWS_VERSION}}" = [string]$Config.minimumWindowsVersion
        "{{MAX_WINDOWS_VERSION_TESTED}}" = [string]$Config.maximumWindowsVersionTested
        "{{APPLICATION_ID}}" = [string]$Config.applicationId
        "{{EXECUTABLE}}" = [string]$Config.executable
        "{{BACKGROUND_COLOR}}" = [string]$Config.backgroundColor
        "{{SQUARE150_LOGO}}" = $square150
        "{{SQUARE44_LOGO}}" = $square44
    }
    foreach ($token in $replacements.Keys) {
        $template = $template.Replace($token, (ConvertTo-XmlEscaped ([string]$replacements[$token])))
    }
    if ($template -match "\{\{[A-Z0-9_]+\}\}") {
        throw "MSIX manifest template contains an unresolved placeholder."
    }
    [xml]$parsed = $template
    if ($null -eq $parsed.Package -or $null -eq $parsed.Package.Identity) {
        throw "Rendered MSIX manifest is not a valid Package document."
    }
    Write-Utf8NoBom -Path $OutputPath -Content ($template.TrimEnd() + "`n")
}
