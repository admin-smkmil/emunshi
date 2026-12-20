#requires -Version 5.1
<#
NON-PUBLISHING preflight candidate build. This deliberately does NOT invoke the
Authenticode signing hook and does NOT use any Authenticode credentials. Tauri
updater artifact generation is disabled so Minisign is applied separately over
the final unsigned installer. The resulting files are explicitly labeled
UNSIGNED-CANDIDATE and are NOT production-release eligible.
#>
param([Parameter(Mandatory = $true)][string]$Version)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\..")).Path
$configPath = $null
Push-Location -LiteralPath $root
try {
    & node scripts/verify-version.mjs
    if ($LASTEXITCODE -ne 0) { throw "Version consistency check failed." }
    $packageVersion = (Get-Content -LiteralPath "package.json" -Raw | ConvertFrom-Json).version
    if ($packageVersion -ne $Version) { throw "Requested candidate version $Version does not match package.json version $packageVersion." }

    $configuration = [ordered]@{ bundle = [ordered]@{ createUpdaterArtifacts = $false } }
    $tempRoot = $env:RUNNER_TEMP
    if ([string]::IsNullOrWhiteSpace($tempRoot)) { $tempRoot = [IO.Path]::GetTempPath() }
    $configPath = Join-Path $tempRoot ("emunshi-unsigned-candidate-" + [Guid]::NewGuid().ToString("N") + ".json")
    [IO.File]::WriteAllText($configPath, ($configuration | ConvertTo-Json -Depth 6 -Compress), (New-Object Text.UTF8Encoding($false)))

    Write-Host "Building UNSIGNED preproduction candidate $Version. No Authenticode certificate or credential is used."
    & npx.cmd tauri build --bundles nsis --no-binary-patching --config $configPath
    if ($LASTEXITCODE -ne 0) { throw "Unsigned candidate Tauri build failed with exit code $LASTEXITCODE." }

    $targetRoot = if ([string]::IsNullOrWhiteSpace($env:CARGO_TARGET_DIR)) {
        Join-Path $root "src-tauri\target"
    } else {
        [IO.Path]::GetFullPath($env:CARGO_TARGET_DIR)
    }
    $nsisDir = Join-Path $targetRoot "release\bundle\nsis"
    $installers = @(Get-ChildItem -LiteralPath $nsisDir -Filter "*_${Version}_x64-setup.exe" -File -ErrorAction SilentlyContinue)
    if ($installers.Count -ne 1) { throw "Expected exactly one unsigned $Version NSIS installer in $nsisDir, found $($installers.Count)." }
    $binary = Join-Path $targetRoot "release\emunshi-desktop.exe"
    if (-not (Test-Path -LiteralPath $binary -PathType Leaf)) { throw "Unsigned candidate binary was not found at $binary." }
    Write-Host "Built UNSIGNED-CANDIDATE files for ${Version}:"
    Write-Host "  installer: $($installers[0].FullName)"
    Write-Host "  binary:    $binary"
    Write-Host "Authenticode signing was intentionally NOT applied. These files are not eligible for production publication."
}
catch {
    [Console]::Error.WriteLine("Unsigned candidate build failed: " + $_.Exception.Message)
    exit 1
}
finally {
    if ($configPath -and (Test-Path -LiteralPath $configPath)) { Remove-Item -LiteralPath $configPath -Force -ErrorAction SilentlyContinue }
    Pop-Location
}
