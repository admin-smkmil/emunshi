#requires -Version 5.1
<#
Generate deterministic SMKMIL school-crest branding bitmaps for the NSIS and
WiX/MSI installer UIs from assets/branding/app-icon.png. These BMPs are committed
and regenerated only when the branding artwork changes.
#>
param(
    [string]$OutputDir = "src-tauri\branding"
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\..")).Path
$sourcePath = Join-Path $root "assets\branding\app-icon.png"
if (-not (Test-Path -LiteralPath $sourcePath -PathType Leaf)) { throw "SMKMIL app-icon source was not found: $sourcePath" }
$out = if ([IO.Path]::IsPathRooted($OutputDir)) { [IO.Path]::GetFullPath($OutputDir) } else { [IO.Path]::GetFullPath((Join-Path $root $OutputDir)) }
New-Item -ItemType Directory -Path $out -Force | Out-Null
$source = [Drawing.Image]::FromFile($sourcePath)
$navy = [Drawing.ColorTranslator]::FromHtml("#0B2545")
$deepNavy = [Drawing.ColorTranslator]::FromHtml("#061A30")
$midNavy = [Drawing.ColorTranslator]::FromHtml("#123B5C")
$gold = [Drawing.ColorTranslator]::FromHtml("#E6B422")
$cream = [Drawing.ColorTranslator]::FromHtml("#FFF9EA")
$white = [Drawing.ColorTranslator]::FromHtml("#FFFFFF")
$pale = [Drawing.ColorTranslator]::FromHtml("#D7E3EF")
$slate = [Drawing.ColorTranslator]::FromHtml("#33506B")

function New-Canvas([int]$Width, [int]$Height, [Drawing.Color]$Background) {
    $bitmap = New-Object Drawing.Bitmap($Width, $Height, [Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $graphics = [Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $graphics.Clear($Background)
    return @{ Bitmap = $bitmap; Graphics = $graphics }
}
function New-BrandFont([single]$Size, [Drawing.FontStyle]$Style) {
    return New-Object Drawing.Font("Segoe UI", $Size, $Style, [Drawing.GraphicsUnit]::Pixel)
}
function Draw-CenteredText($Graphics, [string]$Text, $Font, $Brush, [int]$Y, [int]$Width) {
    $format = New-Object Drawing.StringFormat
    $format.Alignment = [Drawing.StringAlignment]::Center
    $format.LineAlignment = [Drawing.StringAlignment]::Near
    $Graphics.DrawString($Text, $Font, $Brush, (New-Object Drawing.RectangleF(0, $Y, $Width, 40)), $format)
    $format.Dispose()
}
function Draw-LeftText($Graphics, [string]$Text, $Font, $Brush, [single]$X, [single]$Y) {
    $Graphics.DrawString($Text, $Font, $Brush, $X, $Y)
}
function Save-BrandBitmap($Canvas, [string]$Path) {
    $Canvas.Graphics.Dispose()
    $Canvas.Bitmap.Save($Path, [Drawing.Imaging.ImageFormat]::Bmp)
    $Canvas.Bitmap.Dispose()
    $item = Get-Item -LiteralPath $Path
    Write-Host ("Generated {0} ({1}x{2}, {3} bytes)" -f $item.Name, $script:lastWidth, $script:lastHeight, $item.Length)
}

try {
    # NSIS MUI header (150x57): cream strip with SMKMIL crest and school name.
    $script:lastWidth = 150; $script:lastHeight = 57
    $header = New-Canvas 150 57 $cream
    $header.Graphics.FillRectangle((New-Object Drawing.SolidBrush($gold)), 0, 54, 150, 3)
    $header.Graphics.DrawImage($source, 5, 4, 48, 48)
    $fontSchoolA = New-BrandFont 9 ([Drawing.FontStyle]::Bold)
    $fontSchoolB = New-BrandFont 9 ([Drawing.FontStyle]::Bold)
    $fontSub = New-BrandFont 8 ([Drawing.FontStyle]::Regular)
    $brushNavy = New-Object Drawing.SolidBrush($navy)
    $brushSlate = New-Object Drawing.SolidBrush($slate)
    Draw-LeftText $header.Graphics "SMK MUNSHI" $fontSchoolA $brushNavy 58 6
    Draw-LeftText $header.Graphics "IBRAHIM" $fontSchoolB $brushNavy 58 17
    Draw-LeftText $header.Graphics "e-Munshi Desktop" $fontSub $brushSlate 58 33
    Save-BrandBitmap $header (Join-Path $out "nsis-header.bmp")

    # NSIS MUI welcome/finish sidebar: high-resolution 3x artwork (750x1344)
    # for the logical 250x448 hero control. Rendering the crest and typography at
    # 3x and letting Windows downscale keeps the sidebar sharp at 125%/150% DPI.
    $script:lastWidth = 750; $script:lastHeight = 1344
    $sidebar = New-Canvas 750 1344 $deepNavy
    $sidebar.Graphics.ScaleTransform(3, 3)
    $gradient = New-Object Drawing.Drawing2D.LinearGradientBrush((New-Object Drawing.Rectangle(0, 0, 250, 448)), $deepNavy, $midNavy, [single]90)
    $sidebar.Graphics.FillRectangle($gradient, 0, 0, 250, 448)
    $gradient.Dispose()
    $sidebar.Graphics.FillRectangle((New-Object Drawing.SolidBrush($gold)), 0, 0, 250, 5)
    $sidebar.Graphics.FillRectangle((New-Object Drawing.SolidBrush($gold)), 246, 0, 4, 448)
    $sidebar.Graphics.DrawImage($source, 34, 28, 182, 182)
    $fontSideSchool = New-BrandFont 20 ([Drawing.FontStyle]::Bold)
    $fontSideApp = New-BrandFont 18 ([Drawing.FontStyle]::Bold)
    $fontSideSmall = New-BrandFont 12 ([Drawing.FontStyle]::Regular)
    $fontSideMotto = New-BrandFont 13 ([Drawing.FontStyle]::Bold)
    $brushWhite = New-Object Drawing.SolidBrush($white)
    $brushGold = New-Object Drawing.SolidBrush($gold)
    $brushPale = New-Object Drawing.SolidBrush($pale)
    Draw-CenteredText $sidebar.Graphics "SMK MUNSHI" $fontSideSchool $brushWhite 226 250
    Draw-CenteredText $sidebar.Graphics "IBRAHIM" $fontSideSchool $brushWhite 252 250
    $sidebar.Graphics.DrawLine((New-Object Drawing.Pen($gold, 2)), 61, 292, 189, 292)
    Draw-CenteredText $sidebar.Graphics "e-Munshi Desktop" $fontSideApp $brushGold 306 250
    Draw-CenteredText $sidebar.Graphics "Version 1.0.1  |  Windows x64" $fontSideSmall $brushPale 341 250
    Draw-CenteredText $sidebar.Graphics "MAJU DAN JAYA" $fontSideMotto $brushGold 406 250
    Save-BrandBitmap $sidebar (Join-Path $out "nsis-sidebar.bmp")

    # WiX MSI welcome/exit banner (493x58): crest + school/app identity.
    $script:lastWidth = 493; $script:lastHeight = 58
    $banner = New-Canvas 493 58 $cream
    $banner.Graphics.FillRectangle((New-Object Drawing.SolidBrush($gold)), 0, 55, 493, 3)
    $banner.Graphics.DrawImage($source, 10, 4, 49, 49)
    $fontBannerTitle = New-BrandFont 15 ([Drawing.FontStyle]::Bold)
    $fontBannerSub = New-BrandFont 10 ([Drawing.FontStyle]::Regular)
    Draw-LeftText $banner.Graphics "SMK MUNSHI IBRAHIM" $fontBannerTitle $brushNavy 72 7
    Draw-LeftText $banner.Graphics "e-Munshi Desktop  |  Version 1.0.1  |  Windows x64" $fontBannerSub $brushSlate 73 32
    Save-BrandBitmap $banner (Join-Path $out "wix-banner.bmp")

    # WiX MSI welcome/exit dialog graphic (493x312): branded SMKMIL crest panel.
    $script:lastWidth = 493; $script:lastHeight = 312
    $dialog = New-Canvas 493 312 $deepNavy
    $dialogGradient = New-Object Drawing.Drawing2D.LinearGradientBrush((New-Object Drawing.Rectangle(0, 0, 493, 312)), $deepNavy, $midNavy, [single]35)
    $dialog.Graphics.FillRectangle($dialogGradient, 0, 0, 493, 312)
    $dialogGradient.Dispose()
    $dialog.Graphics.DrawRectangle((New-Object Drawing.Pen($gold, 2)), 10, 10, 472, 291)
    $dialog.Graphics.DrawImage($source, 30, 64, 184, 184)
    $fontDialogSchool = New-BrandFont 18 ([Drawing.FontStyle]::Bold)
    $fontDialogApp = New-BrandFont 23 ([Drawing.FontStyle]::Bold)
    $fontDialogBody = New-BrandFont 13 ([Drawing.FontStyle]::Regular)
    $fontDialogMotto = New-BrandFont 12 ([Drawing.FontStyle]::Italic)
    $fontDialogFooter = New-BrandFont 10 ([Drawing.FontStyle]::Regular)
    Draw-LeftText $dialog.Graphics "SMK MUNSHI IBRAHIM" $fontDialogSchool $brushWhite 230 64
    $dialog.Graphics.DrawLine((New-Object Drawing.Pen($gold, 2)), 230, 98, 458, 98)
    Draw-LeftText $dialog.Graphics "e-Munshi Desktop" $fontDialogApp $brushGold 230 112
    Draw-LeftText $dialog.Graphics "Version 1.0.1  |  Windows x64" $fontDialogBody $brushPale 232 153
    Draw-LeftText $dialog.Graphics "Maju dan Jaya" $fontDialogMotto $brushGold 232 183
    Draw-LeftText $dialog.Graphics "GYTech | Digital Services Solutions" $fontDialogFooter $brushPale 232 264
    Save-BrandBitmap $dialog (Join-Path $out "wix-dialog.bmp")
}
finally {
    $source.Dispose()
}
