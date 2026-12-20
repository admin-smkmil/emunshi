#requires -Version 5.1
<#
Independent validation of staged unsigned Windows direct-release assets plus the
preserved verified Microsoft Store MSIX. Read-only except for temporary extraction
directories and optional report output. Does not install the NSIS/MSI packages,
sign anything, publish, submit, or modify the staged assets.
#>
param(
    [string]$ReleaseDir = "release",
    [string]$Version = "",
    [string]$ReportPath = "",
    [switch]$SkipLaunchTest
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

function Get-Sha256([string]$Path) { return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant() }
function Get-BytePrefix([string]$Path, [int]$Count) {
    $stream = [IO.File]::OpenRead($Path)
    try {
        $buffer = New-Object byte[] $Count
        [void]$stream.Read($buffer, 0, $Count)
        return $buffer
    }
    finally { $stream.Dispose() }
}
function Get-PeMachine([string]$Path) {
    $bytes = [IO.File]::ReadAllBytes($Path)
    if ($bytes.Length -lt 0x40 -or $bytes[0] -ne 0x4D -or $bytes[1] -ne 0x5A) { return "NotPE" }
    $peOffset = [BitConverter]::ToInt32($bytes, 0x3C)
    if ($peOffset -lt 0 -or $peOffset + 6 -gt $bytes.Length) { return "InvalidPE" }
    if ($bytes[$peOffset] -ne 0x50 -or $bytes[$peOffset + 1] -ne 0x45) { return "InvalidPE" }
    $machine = [BitConverter]::ToUInt16($bytes, $peOffset + 4)
    switch ($machine) {
        0x8664 { return "x64" }
        0x14c { return "x86" }
        0xAA64 { return "arm64" }
        default { return ("0x{0:X4}" -f $machine) }
    }
}
function Get-SigningStatus([string]$Path) {
    try { return [string](Get-AuthenticodeSignature -FilePath $Path).Status }
    catch { return "Unavailable" }
}
function Get-ImageFingerprint([Drawing.Image]$Image) {
    $small = New-Object Drawing.Bitmap(16, 16)
    $graphics = [Drawing.Graphics]::FromImage($small)
    try {
        $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $graphics.DrawImage($Image, 0, 0, 16, 16)
        $values = New-Object System.Collections.Generic.List[int]
        for ($y = 0; $y -lt 16; $y++) {
            for ($x = 0; $x -lt 16; $x++) {
                $pixel = $small.GetPixel($x, $y)
                $values.Add($pixel.R); $values.Add($pixel.G); $values.Add($pixel.B)
            }
        }
        return $values.ToArray()
    }
    finally { $graphics.Dispose(); $small.Dispose() }
}
function Get-IconFingerprint([string]$Path) {
    $icon = [Drawing.Icon]::ExtractAssociatedIcon($Path)
    if ($null -eq $icon) { return $null }
    $bitmap = $icon.ToBitmap()
    try { return Get-ImageFingerprint $bitmap }
    finally { $bitmap.Dispose(); $icon.Dispose() }
}
function Compare-Fingerprint([int[]]$A, [int[]]$B) {
    if ($null -eq $A -or $null -eq $B -or $A.Length -ne $B.Length -or $A.Length -eq 0) { return 255.0 }
    $total = 0
    for ($i = 0; $i -lt $A.Length; $i++) { $total += [Math]::Abs([int]$A[$i] - [int]$B[$i]) }
    return [Math]::Round($total / $A.Length, 2)
}
function Normalize-Guid([string]$Value) {
    if ([string]::IsNullOrWhiteSpace($Value)) { return "" }
    return $Value.Trim().Trim('{', '}').ToUpperInvariant()
}
function Add-Check([string]$Name, [bool]$Passed, [string]$Detail) {
    $script:checks += [ordered]@{ name = $Name; passed = $Passed; detail = $Detail }
    if (-not $Passed) { $script:failures += "$Name`: $Detail" }
}

$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\..")).Path
$config = Get-Content -LiteralPath (Join-Path $root "packaging\windows-release\release-config.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$package = Get-Content -LiteralPath (Join-Path $root "package.json") -Raw -Encoding UTF8 | ConvertFrom-Json
if ([string]::IsNullOrWhiteSpace($Version)) { $Version = [string]$package.version }
$Version = $Version.Trim()
if ($Version -ne [string]$package.version -or $Version -ne [string]$config.version) { throw "Version does not match package.json/release-config.json." }
if (-not (Test-Path -LiteralPath $ReleaseDir -PathType Container)) { throw "Release directory was not found: $ReleaseDir" }
$dir = (Resolve-Path -LiteralPath $ReleaseDir).Path
$script:checks = @()
$script:failures = @()
$startedAt = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
$tempRoot = Join-Path $env:TEMP ("emunshi-windows-release-verify-" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $tempRoot -Force | Out-Null

try {
    $nsis = Join-Path $dir ([string]$config.assets.nsis)
    $zip = Join-Path $dir ([string]$config.assets.portable)
    $msi = Join-Path $dir ([string]$config.assets.msi)
    $store = Join-Path $dir ([string]$config.assets.storeMsix)
    $sums = Join-Path $dir ([string]$config.assets.checksums)
    $manifestPath = Join-Path $dir ([string]$config.assets.manifest)
    $notes = Join-Path $dir ([string]$config.assets.releaseNotes)
    $required = @($nsis, $zip, $msi, $store, $sums, $manifestPath, $notes)
    foreach ($path in $required) {
        Add-Check "Required release file exists and is non-empty: $([IO.Path]::GetFileName($path))" ((Test-Path -LiteralPath $path -PathType Leaf) -and ((Get-Item -LiteralPath $path).Length -gt 0)) $path
    }
    if ($script:failures.Count -gt 0) { throw ("Missing/empty required release files: " + ($script:failures -join "; ")) }

    $manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
    Add-Check "Manifest version is $Version" ([string]$manifest.version -eq $Version) ([string]$manifest.version)
    Add-Check "Manifest architecture is x64" ([string]$manifest.architecture -eq "x64") ([string]$manifest.architecture)
    Add-Check "Manifest records direct unsigned release" ([string]$manifest.signing.directPackages -eq "unsigned" -and $manifest.signing.authenticodeExpected -eq $false) ([string]$manifest.signing.directPackages)
    Add-Check "Manifest has a build commit" (-not [string]::IsNullOrWhiteSpace([string]$manifest.buildCommit)) ([string]$manifest.buildCommit)
    Add-Check "Store provenance preserved and pinned" ($manifest.storeArtifact.provenancePreserved -eq $true -and [int64]$manifest.storeArtifact.workflowRunId -eq [int64]$config.storeArtifact.workflowRunId -and [string]$manifest.storeArtifact.packageSha256 -eq [string]$config.storeArtifact.packageSha256) ("run=$($manifest.storeArtifact.workflowRunId)")

    # SHA256SUMS.txt must cover exactly the release directory files except itself.
    $sumLines = @(Get-Content -LiteralPath $sums -Encoding UTF8 | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
    $expectedSumNames = @([string]$config.assets.nsis, [string]$config.assets.portable, [string]$config.assets.msi, [string]$config.assets.storeMsix, [string]$config.assets.manifest, [string]$config.assets.releaseNotes)
    $listedNames = @()
    foreach ($line in $sumLines) {
        $match = [regex]::Match($line, "^([0-9a-f]{64})  ([^/\\]+)$")
        Add-Check "SHA256SUMS line format" $match.Success $line
        if (-not $match.Success) { continue }
        $expectedHash = $match.Groups[1].Value
        $name = $match.Groups[2].Value
        $listedNames += $name
        $filePath = Join-Path $dir $name
        $actual = if (Test-Path -LiteralPath $filePath -PathType Leaf) { Get-Sha256 $filePath } else { "MISSING" }
        Add-Check "SHA256SUMS hash matches: $name" ($actual -eq $expectedHash) "manifest=$expectedHash actual=$actual"
    }
    Add-Check "SHA256SUMS covers exactly the expected six release files" ((@($listedNames | Sort-Object -Unique).Count -eq $expectedSumNames.Count) -and (@($expectedSumNames | Where-Object { $_ -notin $listedNames }).Count -eq 0)) ("listed=" + ($listedNames -join ', '))

    # Manifest asset hashes/sizes.
    foreach ($asset in $manifest.assets) {
        $name = [string]$asset.file
        $path = Join-Path $dir $name
        if (Test-Path -LiteralPath $path -PathType Leaf) {
            Add-Check "Manifest hash/size matches: $name" ((Get-Sha256 $path) -eq [string]$asset.sha256 -and (Get-Item -LiteralPath $path).Length -eq [int64]$asset.sizeBytes) ("size=" + (Get-Item -LiteralPath $path).Length)
        }
    }

    # NSIS installer checks.
    $nsisPrefix = ((Get-BytePrefix $nsis 2 | ForEach-Object { $_.ToString('X2') }) -join ' ')
    Add-Check "NSIS installer is a non-empty PE" ($nsisPrefix -eq '4D 5A') "prefix=$nsisPrefix"
    $nsisVersion = (Get-Item -LiteralPath $nsis).VersionInfo
    Add-Check "NSIS installer PE version matches $Version" ($nsisVersion.FileVersion -eq $Version -or $nsisVersion.ProductVersion -eq $Version) "FileVersion=$($nsisVersion.FileVersion) ProductVersion=$($nsisVersion.ProductVersion)"
    $nsisSigning = Get-SigningStatus $nsis
    $nsisMachine = Get-PeMachine $nsis
    $nsisAscii = [Text.Encoding]::ASCII.GetString([IO.File]::ReadAllBytes($nsis))
    Add-Check "NSIS installer contains the Nullsoft/NSIS signature markers" ($nsisAscii.Contains('NullsoftInst') -and $nsisAscii.Contains('NSIS')) "NullsoftInst=$($nsisAscii.Contains('NullsoftInst')) NSIS=$($nsisAscii.Contains('NSIS'))"
    $sevenZip = @("$env:ProgramFiles\7-Zip\7z.exe", "${env:ProgramFiles(x86)}\7-Zip\7z.exe") | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if (-not $sevenZip) { $cmd = Get-Command 7z.exe -ErrorAction SilentlyContinue; if ($cmd) { $sevenZip = $cmd.Source } }
    if ($sevenZip) {
        $listOutput = (& $sevenZip l -slt $nsis 2>&1 | Out-String)
        Add-Check "7-Zip recognizes the NSIS installer" ($LASTEXITCODE -eq 0 -and ($listOutput -match 'Nullsoft|NSIS|Nsis')) (($listOutput -split "`r?`n" | Select-String -Pattern 'Type =|Physical Size|Path =' | Select-Object -First 3 | ForEach-Object { $_.Line.Trim() }) -join ' | ')
    }

    # Installer branding: the NSIS EXE itself must carry the SMKMIL crest icon,
    # and both installer UIs must use the committed SMKMIL branding bitmaps.
    $tauriConfig = Get-Content -LiteralPath (Join-Path $root 'src-tauri\tauri.conf.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    Add-Check "NSIS installer/uninstaller icons are explicitly configured" ((([string]$tauriConfig.bundle.windows.nsis.installerIcon) -eq 'icons/icon.ico') -and (([string]$tauriConfig.bundle.windows.nsis.uninstallerIcon) -eq 'icons/icon.ico')) "installerIcon=$($tauriConfig.bundle.windows.nsis.installerIcon)"
    $appIconSource = [Drawing.Image]::FromFile((Join-Path $root 'src-tauri\icons\32x32.png'))
    try { $expectedAppIconFingerprint = Get-ImageFingerprint $appIconSource } finally { $appIconSource.Dispose() }
    $nsisIconFingerprint = Get-IconFingerprint $nsis
    $nsisIconDiff = Compare-Fingerprint $nsisIconFingerprint $expectedAppIconFingerprint
    Add-Check "NSIS installer EXE icon matches the SMKMIL crest app icon (not default NSIS)" ($nsisIconDiff -le 25.0) "mean absolute RGB difference=$nsisIconDiff (expected <=25; default NSIS icon fails)"
    $brandingAssets = @(
        @{ Relative = 'src-tauri\branding\nsis-header.bmp'; Width = 150; Height = 57; Purpose = 'NSIS header / uninstaller header' },
        @{ Relative = 'src-tauri\branding\nsis-sidebar.bmp'; Width = 750; Height = 1344; Purpose = 'NSIS high-resolution 3x SMKMIL hero/finish sidebar' },
        @{ Relative = 'src-tauri\branding\wix-banner.bmp'; Width = 493; Height = 58; Purpose = 'WiX MSI banner' },
        @{ Relative = 'src-tauri\branding\wix-dialog.bmp'; Width = 493; Height = 312; Purpose = 'WiX MSI dialog graphic' }
    )
    foreach ($brandAsset in $brandingAssets) {
        $brandPath = Join-Path $root $brandAsset.Relative
        $brandOk = $false
        $brandDetail = "missing: $brandPath"
        if (Test-Path -LiteralPath $brandPath -PathType Leaf) {
            try {
                $brandImage = [Drawing.Image]::FromFile($brandPath)
                try { $brandOk = ($brandImage.Width -eq $brandAsset.Width -and $brandImage.Height -eq $brandAsset.Height) } finally { $brandImage.Dispose() }
                $brandDetail = "dimensions=$($brandAsset.Width)x$($brandAsset.Height)"
            }
            catch { $brandDetail = $_.Exception.Message }
        }
        Add-Check "SMKMIL installer branding asset present: $($brandAsset.Purpose)" $brandOk $brandDetail
    }
    $customTemplatePath = Join-Path $root 'packaging\windows-release\nsis\installer.nsi'
    $brandStringsPath = Join-Path $root 'packaging\windows-release\nsis\brand-strings.nsh'
    $customTemplateOk = (Test-Path -LiteralPath $customTemplatePath -PathType Leaf) -and (Test-Path -LiteralPath $brandStringsPath -PathType Leaf) -and ([string]$tauriConfig.bundle.windows.nsis.template -eq '../packaging/windows-release/nsis/installer.nsi')
    Add-Check "Custom SMKMIL NSIS front-end template is configured and present" $customTemplateOk "template=$($tauriConfig.bundle.windows.nsis.template)"
    if ($customTemplateOk) {
        $customTemplateText = Get-Content -LiteralPath $customTemplatePath -Raw -Encoding UTF8
        $brandStringsText = Get-Content -LiteralPath $brandStringsPath -Raw -Encoding UTF8
        $frontUiMarkersOk = $true
        foreach ($marker in @('PageBrandWelcomeShow', 'PageBrandInstallShow', 'PageBrandFinishShow', 'PageBrandChooseDir', 'NSD_CreateLink', 'CreateWindowExW')) {
            if (-not $customTemplateText.Contains($marker)) { $frontUiMarkersOk = $false }
        }
        Add-Check "Custom NSIS front-end implements welcome, install-location picker, clean progress and finish pages" $frontUiMarkersOk "welcome + change-location + progress + finish markers"
        $frontUiEnglishOk = ($customTemplateText -notmatch '[\u3400-\u9fff]') -and ($brandStringsText -notmatch '[\u3400-\u9fff]')
        Add-Check "Custom NSIS front-end copy is professional English (no Chinese strings)" $frontUiEnglishOk "template and brand-strings.nsh scanned"
        $frontUiCopyOk = $true
        foreach ($copy in @('Welcome to e-Munshi Desktop', 'SMK MUNSHI IBRAHIM', 'Install now', 'Change install location...', 'Installing e-Munshi Desktop', 'Installation complete', "You're all set!", 'Launch e-Munshi Desktop now', 'Finish')) {
            if (-not $brandStringsText.Contains($copy)) { $frontUiCopyOk = $false; break }
        }
        Add-Check "Custom NSIS front-end includes required English welcome/progress/finish copy" $frontUiCopyOk "English copy verified against committed brand strings"
    }

    # Portable ZIP checks and launch smoke test.
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [IO.Compression.ZipFile]::OpenRead($zip)
    try { $entryNames = @($archive.Entries | Where-Object { $_.Length -gt 0 -or $_.FullName -notmatch '/$' } | ForEach-Object { $_.FullName -replace '/', '\' }) }
    finally { $archive.Dispose() }
    $expectedPortable = @("e-Munshi-Desktop.exe", "PORTABLE-README.txt", "LICENSE.txt", "NOTICE.txt", "THIRD_PARTY_NOTICES.md", "README.md")
    Add-Check "Portable ZIP inventory matches expected runtime/docs" ((@($entryNames | Sort-Object -Unique).Count -eq $expectedPortable.Count) -and (@($expectedPortable | Where-Object { $_ -notin $entryNames }).Count -eq 0)) ("entries=" + ($entryNames -join ', '))
    $portableDir = Join-Path $tempRoot "portable"
    Expand-Archive -LiteralPath $zip -DestinationPath $portableDir -Force
    $portableExe = Join-Path $portableDir "e-Munshi-Desktop.exe"
    Add-Check "Portable executable extracted" (Test-Path -LiteralPath $portableExe -PathType Leaf) $portableExe
    $portableExeMachine = if (Test-Path -LiteralPath $portableExe) { Get-PeMachine $portableExe } else { "MISSING" }
    Add-Check "Portable executable is x64 PE" ($portableExeMachine -eq "x64") $portableExeMachine
    if (Test-Path -LiteralPath $portableExe) {
        Add-Check "Portable executable matches staged source binary hash" ((Get-Sha256 $portableExe) -eq [string]$manifest.sourceBinarySha256) ("portable=" + (Get-Sha256 $portableExe))
        $pv = (Get-Item -LiteralPath $portableExe).VersionInfo
        Add-Check "Portable executable PE version matches $Version" ($pv.FileVersion -eq $Version -and $pv.ProductVersion -eq $Version) "FileVersion=$($pv.FileVersion) ProductVersion=$($pv.ProductVersion)"
        $portableReadme = Get-Content -LiteralPath (Join-Path $portableDir "PORTABLE-README.txt") -Raw -Encoding UTF8
        Add-Check "Portable README mentions $Version and no unresolved placeholder" ($portableReadme.Contains($Version) -and $portableReadme -notmatch '\{\{[A-Z0-9_]+\}\}') "version mention and placeholder check"
    }
    $portableExeSigning = if (Test-Path -LiteralPath $portableExe) { Get-SigningStatus $portableExe } else { "Missing" }
    $launchSmoke = "NOT TESTED"
    if (-not $SkipLaunchTest -and (Test-Path -LiteralPath $portableExe)) {
        $proc = $null
        try {
            $proc = Start-Process -FilePath $portableExe -WorkingDirectory $portableDir -PassThru
            Start-Sleep -Seconds 6
            if ($proc.HasExited) { $launchSmoke = "FAILED (process exited early with code $($proc.ExitCode))" }
            else { $launchSmoke = "PASSED (process alive after 6s; validator terminated it)" }
        }
        catch { $launchSmoke = "NOT TESTED ($($_.Exception.Message))" }
        finally { if ($proc -and -not $proc.HasExited) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue } }
        Add-Check "Portable executable launch smoke test" ($launchSmoke -like "PASSED*") $launchSmoke
    } elseif ($SkipLaunchTest) { Add-Check "Portable launch smoke test skipped by request" $true "NOT TESTED" }

    # MSI Windows Installer structure/property checks and administrative extraction.
    $msiProps = @{}
    $msiOpenError = $null
    try {
        $installer = New-Object -ComObject WindowsInstaller.Installer
        $db = $installer.OpenDatabase($msi, 0)
        $view = $db.OpenView("SELECT Property, Value FROM Property")
        $view.Execute()
        while ($true) {
            $record = $view.Fetch()
            if ($null -eq $record) { break }
            $msiProps[[string]$record.StringData(1)] = [string]$record.StringData(2)
        }
        $view.Close()
        try { $summary = $db.SummaryInformation(0); $msiProps["__Template"] = [string]$summary.Property(7); $msiProps["__SummaryTitle"] = [string]$summary.Property(2) } catch { }
    }
    catch { $msiOpenError = $_.Exception.Message }
    Add-Check "MSI opened as a Windows Installer database" ($null -eq $msiOpenError) $(if($msiOpenError){$msiOpenError}else{"ProductName=$($msiProps['ProductName']); ProductVersion=$($msiProps['ProductVersion'])"})
    if ($null -eq $msiOpenError) {
        Add-Check "MSI ProductName is e-Munshi Desktop" ($msiProps['ProductName'] -eq "e-Munshi Desktop") ([string]$msiProps['ProductName'])
        Add-Check "MSI ProductVersion matches 1.0.1.0" ($msiProps['ProductVersion'] -eq "1.0.1.0") ([string]$msiProps['ProductVersion'])
        Add-Check "MSI Manufacturer matches publisher display name" ($msiProps['Manufacturer'] -eq "GYTech | Digital Services Solutions") ([string]$msiProps['Manufacturer'])
        Add-Check "MSI ProductCode is a GUID" ([string]$msiProps['ProductCode'] -match '^\{[0-9A-Fa-f-]{36}\}$') ([string]$msiProps['ProductCode'])
        $expectedUpgrade = Normalize-Guid ([string](Get-Content -LiteralPath (Join-Path $root 'src-tauri\tauri.conf.json') -Raw | ConvertFrom-Json).bundle.windows.wix.upgradeCode)
        Add-Check "MSI UpgradeCode matches the configured stable code" ((Normalize-Guid ([string]$msiProps['UpgradeCode'])) -eq $expectedUpgrade) "actual=$($msiProps['UpgradeCode']) expected=$expectedUpgrade"
        Add-Check "MSI template is x64" ([string]$msiProps['__Template'] -match 'x64') ([string]$msiProps['__Template'])
    }
    $msiSigning = Get-SigningStatus $msi
    $msiExtract = Join-Path $tempRoot "msi-admin-extract"
    New-Item -ItemType Directory -Path $msiExtract -Force | Out-Null
    $msiArgs = @("/a", "`"$msi`"", "/qn", "TARGETDIR=`"$msiExtract`"")
    $msiProc = Start-Process -FilePath "$env:SystemRoot\System32\msiexec.exe" -ArgumentList $msiArgs -PassThru -Wait -WindowStyle Hidden
    Add-Check "MSI administrative extraction (msiexec /a) succeeds" ($msiProc.ExitCode -eq 0) "exit=$($msiProc.ExitCode)"
    $msiExecutableSha256 = ""
    $msiExecutableMachine = ""
    $msiExecutableVersion = ""
    if ($msiProc.ExitCode -eq 0) {
        $msiFiles = @(Get-ChildItem -LiteralPath $msiExtract -Recurse -File)
        $msiExe = @($msiFiles | Where-Object { $_.Name -eq "emunshi-desktop.exe" -or $_.Name -eq "e-Munshi Desktop.exe" }) | Select-Object -First 1
        Add-Check "MSI extracted application executable is present" ($null -ne $msiExe) "exe=$(if($msiExe){$msiExe.FullName}else{'missing'})"
        if ($msiExe) {
            $msiExecutableSha256 = Get-Sha256 $msiExe.FullName
            $msiExecutableMachine = Get-PeMachine $msiExe.FullName
            $msiExecutableVersion = (Get-Item -LiteralPath $msiExe.FullName).VersionInfo.FileVersion
            Add-Check "MSI extracted executable is x64 PE" ($msiExecutableMachine -eq "x64") "machine=$msiExecutableMachine"
            Add-Check "MSI extracted executable PE version matches $Version" ($msiExecutableVersion -eq $Version) "FileVersion=$msiExecutableVersion"
        }
        Add-Check "MSI extracted license/notice resources present" ((@($msiFiles | Where-Object Name -eq 'LICENSE.txt').Count -ge 1) -and (@($msiFiles | Where-Object Name -eq 'NOTICE.txt').Count -ge 1)) "license/notice check"
        $badMsiFiles = @($msiFiles | Where-Object { $_.Name -match '\.(pdb|key|pfx|p12|sig|log|env)$' -or $_.FullName -match '\\debug\\' })
        Add-Check "MSI extraction contains no debug/secret-like files" ($badMsiFiles.Count -eq 0) ($badMsiFiles.Name -join ', ')
    }

    # Preserved Store MSIX: pinned provenance, unchanged bytes and full independent validation.
    $storeHash = Get-Sha256 $store
    Add-Check "Store MSIX SHA-256 equals pinned verified artifact" ($storeHash -eq [string]$config.storeArtifact.packageSha256) $storeHash
    Add-Check "Store MSIX size equals pinned verified artifact" ((Get-Item -LiteralPath $store).Length -eq [int64]$config.storeArtifact.packageSizeBytes) ([string](Get-Item -LiteralPath $store).Length)
    $global:LASTEXITCODE = 0
    $storeValidationOutput = & (Join-Path $root "scripts\store\validate-msix.ps1") -MsixPath $store -ExpectedVersion ([string]$config.storeArtifact.msixVersion) -ExpectedAppVersion $Version 2>&1 | Out-String
    Add-Check "Preserved Store MSIX passes independent Store validator" ($LASTEXITCODE -eq 0) (($storeValidationOutput -split "`r?`n" | Where-Object { $_ -match 'validation passed|Identity:|Version:|Block map' } | ForEach-Object { $_.Trim() }) -join ' | ')

    $notesText = Get-Content -LiteralPath $notes -Raw -Encoding UTF8
    Add-Check "Release notes have no unresolved placeholders" ($notesText -notmatch '\{\{[A-Z0-9_]+\}\}') "placeholder scan"
    foreach ($assetName in @([string]$config.assets.nsis, [string]$config.assets.portable, [string]$config.assets.msi, [string]$config.assets.storeMsix)) {
        Add-Check "Release notes mention asset $assetName" ($notesText.Contains($assetName)) "asset-name check"
    }
    Add-Check "Release notes disclose unsigned direct packages and Store status" ($notesText -match 'unsigned|Unsigned' -and $notesText -match 'Microsoft Store|certification') "signing/Store disclosure"

    $signing = [ordered]@{
        nsis = $nsisSigning
        msi = $msiSigning
        portableExecutable = $portableExeSigning
        storeMsix = "UnsignedStoreIngestion (preserved pinned artifact)"
        directPackagesSigned = ($nsisSigning -eq "Valid" -or $msiSigning -eq "Valid")
    }
    $status = if ($script:failures.Count -eq 0) { "passed" } else { "failed" }
    $report = [ordered]@{
        schemaVersion = 1
        startedAt = $startedAt
        completedAt = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
        version = $Version
        architecture = "x64"
        status = $status
        checks = $script:checks
        failures = $script:failures
        signing = $signing
        nsis = [ordered]@{ file = [IO.Path]::GetFileName($nsis); sizeBytes = (Get-Item -LiteralPath $nsis).Length; sha256 = (Get-Sha256 $nsis); machine = $nsisMachine; fileVersion = $nsisVersion.FileVersion; productVersion = $nsisVersion.ProductVersion; installerIconMeanAbsoluteRgbDifference = $nsisIconDiff; installerIconExpected = "SMKMIL crest from src-tauri/icons/icon.ico"; brandingAssets = $brandingAssets; customFrontEnd = "Professional English SMKMIL welcome hero + change install location + clean progress + branded finish"; installationTest = "NOT TESTED" }
        portable = [ordered]@{ file = [IO.Path]::GetFileName($zip); sizeBytes = (Get-Item -LiteralPath $zip).Length; sha256 = (Get-Sha256 $zip); entries = $entryNames; launchSmoke = $launchSmoke; executableSha256 = if (Test-Path -LiteralPath $portableExe) { Get-Sha256 $portableExe } else { "" } }
        msi = [ordered]@{ file = [IO.Path]::GetFileName($msi); sizeBytes = (Get-Item -LiteralPath $msi).Length; sha256 = (Get-Sha256 $msi); properties = $msiProps; administrativeExtraction = if ($msiProc.ExitCode -eq 0) { "passed" } else { "failed" }; extractedExecutableSha256 = $msiExecutableSha256; extractedExecutableMachine = $msiExecutableMachine; extractedExecutableFileVersion = $msiExecutableVersion; installationTest = "NOT TESTED" }
        storeMsix = [ordered]@{ file = [IO.Path]::GetFileName($store); sizeBytes = (Get-Item -LiteralPath $store).Length; sha256 = $storeHash; provenanceRunId = [int64]$config.storeArtifact.workflowRunId; validation = if ($LASTEXITCODE -eq 0) { "passed" } else { "failed" } }
        releaseNotes = [ordered]@{ file = [IO.Path]::GetFileName($notes); sizeBytes = (Get-Item -LiteralPath $notes).Length; sha256 = (Get-Sha256 $notes) }
    }
    if (-not [string]::IsNullOrWhiteSpace($ReportPath)) {
        $reportParent = Split-Path -Parent $ReportPath
        if ($reportParent -and -not (Test-Path -LiteralPath $reportParent)) { New-Item -ItemType Directory -Path $reportParent -Force | Out-Null }
        [IO.File]::WriteAllText($ReportPath, (($report | ConvertTo-Json -Depth 16) + "`n"), (New-Object Text.UTF8Encoding($false)))
    }
    Write-Host "Windows release validation: $status ($($script:checks.Count) checks, $($script:failures.Count) failures)"
    Write-Host "  NSIS: $nsisMachine, $($nsisVersion.FileVersion), signing=$nsisSigning"
    Write-Host "  Portable: $launchSmoke, signing=$portableExeSigning"
    Write-Host "  MSI: ProductVersion=$($msiProps['ProductVersion']), UpgradeCode=$($msiProps['UpgradeCode']), signing=$msiSigning"
    Write-Host "  Store MSIX: pinned verified artifact $storeHash"
    if ($script:failures.Count -gt 0) {
        foreach ($failure in $script:failures) { [Console]::Error.WriteLine("VALIDATION FAILURE: $failure") }
        exit 1
    }
}
catch {
    [Console]::Error.WriteLine("Windows release validation failed: " + $_.Exception.Message)
    exit 1
}
finally {
    if (Test-Path -LiteralPath $tempRoot) { Remove-Item -LiteralPath $tempRoot -Recurse -Force -ErrorAction SilentlyContinue }
}
