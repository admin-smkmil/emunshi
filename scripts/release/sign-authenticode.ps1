#requires -Version 5.1
<#
Sign one or more Windows PE files with signtool.exe using a CA-issued Code
Signing PFX supplied only through environment secrets on an ephemeral runner.
SHA-256 file digest and RFC 3161 SHA-256 timestamping are mandatory.
#>
param(
    [Parameter(Mandatory = $true)][string[]]$Paths,
    [string]$Description = "e-Munshi Desktop"
)
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "AuthenticodeTools.ps1")

$signingDirectory = $null
try {
    $configuration = Get-AuthenticodeConfiguration
    $imported = Import-AuthenticodePfx -Configuration $configuration
    $null = Assert-CodeSigningCertificate -Certificate $imported.Certificate `
        -ExpectedPublisher $configuration.ExpectedPublisher -RequirePrivateKey
    $signtool = Get-SigntoolPath

    $resolvedPaths = @()
    foreach ($path in $Paths) {
        if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Signing target was not found: $path" }
        $resolvedPaths += (Resolve-Path -LiteralPath $path).Path
    }

    $tempRoot = $env:RUNNER_TEMP
    if ([string]::IsNullOrWhiteSpace($tempRoot)) { $tempRoot = [IO.Path]::GetTempPath() }
    $signingDirectory = Join-Path $tempRoot ("emunshi-authenticode-" + [Guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Path $signingDirectory -Force | Out-Null
    try {
        $currentUser = [Security.Principal.WindowsIdentity]::GetCurrent().Name
        $acl = Get-Acl -LiteralPath $signingDirectory
        $acl.SetAccessRuleProtection($true, $false)
        $rule = New-Object System.Security.AccessControl.FileSystemAccessRule(
            $currentUser, "FullControl", "ContainerInherit,ObjectInherit", "None", "Allow")
        $acl.AddAccessRule($rule)
        Set-Acl -LiteralPath $signingDirectory -AclObject $acl
    }
    catch {
        throw "Could not restrict the ephemeral signing directory ACL: $($_.Exception.Message)"
    }
    $pfxPath = Join-Path $signingDirectory "signing.pfx"
    [IO.File]::WriteAllBytes($pfxPath, $imported.RawBytes)

    foreach ($path in $resolvedPaths) {
        Write-Host "Authenticode SHA-256 signing (RFC 3161 timestamp): $path"
        $signArguments = @(
            "sign", "/f", $pfxPath, "/p", $configuration.PfxPassword,
            "/fd", "SHA256", "/td", "SHA256", "/tr", $configuration.TimestampUrl,
            "/d", $Description, "/v", $path
        )
        & $signtool @signArguments
        if ($LASTEXITCODE -ne 0) {
            throw "signtool.exe failed to Authenticode-sign $path (exit code $LASTEXITCODE)."
        }
    }
    Write-Host "Authenticode signing completed for $($resolvedPaths.Count) file(s)."
}
catch {
    [Console]::Error.WriteLine("Authenticode signing failed: " + $_.Exception.Message)
    exit 1
}
finally {
    if ($signingDirectory -and (Test-Path -LiteralPath $signingDirectory)) {
        Remove-Item -LiteralPath $signingDirectory -Recurse -Force -ErrorAction SilentlyContinue
    }
}
