$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root

if (-not (Test-Path -LiteralPath "dist\index.html")) {
    npm run build:web
}

$env:CAPTURE_SCREENSHOTS = "1"
npx playwright test tests/screenshots.spec.ts
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}
Write-Host "Screenshots written to assets/screenshots."
