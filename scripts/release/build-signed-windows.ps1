#requires -Version 5.1
<#
Gates 5-7 combined in the only order that keeps both signatures valid:
  1. Tauri compiles the application binary and bundles NSIS;
  2. the custom signCommand Authenticode-signs the application binary BEFORE
     the installer embeds it, and Authenticode-signs the final installer;
  3. Tauri updater artifacts are disabled here, because Minisign must be applied
     LAST over the final signed installer by sign-updater-artifact.ps1.
No signing is skipped: invalid/missing credentials fail before or during build.
#>
param([Parameter(Mandatory = $true)][string]$Version)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\..")).Path
$configPath = $null
Push-Location -LiteralPath $root
try {
    # Revalidate immediately before the build as well as in the dedicated gate.
    $global:LASTEXITCODE = 0
    & (Join-Path $PSScriptRoot "validate-authenticode-credential.ps1")
    if ($LASTEXITCODE -ne 0) { throw "Authenticode credential validation failed before Windows build." }

    $hookPath = Join-Path $PSScriptRoot "tauri-authenticode-hook.ps1"
    if (-not (Test-Path -LiteralPath $hookPath -PathType Leaf)) { throw "Authenticode hook script missing." }
    # Prefer PowerShell 7 when the runner provides it (the GitHub windows-latest
    # pwsh7 parent has a PSModulePath that Windows PowerShell 5.1 children cannot
    # use for module autoloading). Local Windows PowerShell-only machines fall
    # back to the built-in Windows PowerShell 5.1 host.
    $hookShellCommand = Get-Command "pwsh.exe" -ErrorAction SilentlyContinue
    if (-not $hookShellCommand) { $hookShellCommand = Get-Command "powershell.exe" -ErrorAction Stop }
    $hookShell = $hookShellCommand.Source
    $configuration = [ordered]@{
        bundle = [ordered]@{
            createUpdaterArtifacts = $false
            windows = [ordered]@{
                signCommand = [ordered]@{
                    cmd  = $hookShell
                    args = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", $hookPath, "-Path", "%1")
                }
            }
        }
    }
    $tempRoot = $env:RUNNER_TEMP
    if ([string]::IsNullOrWhiteSpace($tempRoot)) { $tempRoot = [IO.Path]::GetTempPath() }
    $configPath = Join-Path $tempRoot ("emunshi-tauri-sign-config-" + [Guid]::NewGuid().ToString("N") + ".json")
    [IO.File]::WriteAllText($configPath, ($configuration | ConvertTo-Json -Depth 8 -Compress), (New-Object Text.UTF8Encoding($false)))

    Write-Host "Building signed Windows x64 NSIS candidate for version $Version with custom Authenticode signCommand."
    & npx.cmd tauri build --bundles nsis --no-binary-patching --config $configPath
    if ($LASTEXITCODE -ne 0) { throw "Tauri signed Windows build failed with exit code $LASTEXITCODE." }
    Write-Host "Tauri build finished with Authenticode hook. Minisign updater signing remains a separate mandatory stage."
}
catch {
    [Console]::Error.WriteLine("Signed Windows build failed: " + $_.Exception.Message)
    exit 1
}
finally {
    if ($configPath -and (Test-Path -LiteralPath $configPath)) { Remove-Item -LiteralPath $configPath -Force -ErrorAction SilentlyContinue }
    Pop-Location
}
