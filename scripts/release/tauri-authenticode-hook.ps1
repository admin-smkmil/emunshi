#requires -Version 5.1
<#
Custom Tauri signCommand hook. Tauri invokes this for every binary it considers
signable. Only publisher-owned release binaries are Authenticode-signed:
  * <target>/release/emunshi-desktop.exe
  * <target>/release/bundle/nsis/*setup.exe
Third-party NSIS plugin DLLs and intermediate temp files are intentionally left
unchanged so this certificate does not attest to bytes the project did not author.
Missing or unusable credentials fail the build through sign-authenticode.ps1.
#>
param([Parameter(Mandatory = $true)][string]$Path)
$ErrorActionPreference = "Stop"
try {
    $fullPath = [IO.Path]::GetFullPath($Path)
    $leaf = [IO.Path]::GetFileName($fullPath)
    $parent = Split-Path -Leaf (Split-Path -Parent $fullPath)
    $grandParent = Split-Path -Leaf (Split-Path -Parent (Split-Path -Parent $fullPath))
    $isApplication = ($leaf -ieq "emunshi-desktop.exe" -and $parent -ieq "release")
    $isInstaller = ($leaf -imatch "setup\.exe$" -and $parent -ieq "nsis" -and $grandParent -ieq "bundle")
    if (-not ($isApplication -or $isInstaller)) {
        Write-Host "Authenticode hook: third-party or intermediate Tauri file left unchanged: $leaf"
        return
    }
    Write-Host "Authenticode hook: signing publisher-owned artifact: $fullPath"
    $description = if ($isInstaller) { "e-Munshi Desktop Installer" } else { "e-Munshi Desktop" }
    $global:LASTEXITCODE = 0
    & (Join-Path $PSScriptRoot "sign-authenticode.ps1") -Paths $fullPath -Description $description
    if ($LASTEXITCODE -ne 0) { throw "Authenticode signing hook failed for $fullPath." }
}
catch {
    [Console]::Error.WriteLine("Authenticode hook failed: " + $_.Exception.Message)
    exit 1
}
