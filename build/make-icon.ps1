# Draws the Shelf app icon: games standing on two shelves.
# Run from the repo root:  powershell -File build\make-icon.ps1
Add-Type -AssemblyName System.Drawing

$size = 256
$bmp = New-Object System.Drawing.Bitmap($size, $size)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.Clear([System.Drawing.Color]::Transparent)

# Rounded background
$radius = 56
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$d = $radius * 2
$path.AddArc(0, 0, $d, $d, 180, 90)
$path.AddArc($size - $d, 0, $d, $d, 270, 90)
$path.AddArc($size - $d, $size - $d, $d, $d, 0, 90)
$path.AddArc(0, $size - $d, $d, $d, 90, 90)
$path.CloseFigure()

$brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  (New-Object System.Drawing.Point(0, 0)),
  (New-Object System.Drawing.Point($size, $size)),
  [System.Drawing.Color]::FromArgb(255, 124, 149, 255),
  [System.Drawing.Color]::FromArgb(255, 74, 58, 200))
$g.FillPath($brush, $path)

# Two shelves with game boxes standing on them. Heights vary so it reads as
# a shelf of games rather than a bar chart.
$white = New-Object System.Drawing.SolidBrush(
  [System.Drawing.Color]::FromArgb(240, 255, 255, 255))
$dim = New-Object System.Drawing.SolidBrush(
  [System.Drawing.Color]::FromArgb(165, 255, 255, 255))

$shelfX = 52
$shelfW = 152
foreach ($row in @(@{ y = 132; heights = @(46, 62, 38, 54) }, @{ y = 204; heights = @(58, 40, 50, 44) })) {
  $y = $row.y
  # the shelf plank
  $g.FillRectangle($white, $shelfX, $y, $shelfW, 9)

  $x = $shelfX + 6
  $i = 0
  foreach ($h in $row.heights) {
    $b = if ($i % 2 -eq 0) { $white } else { $dim }
    $g.FillRectangle($b, $x, ($y - $h), 26, $h)
    $x += 35
    $i++
  }
}

$out = Join-Path $PSScriptRoot 'icon.png'
$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
"wrote $out"
