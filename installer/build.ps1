param([string]$Compiler = 'ISCC.exe', [switch]$SmokeTest)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
  & ..\source\desktop-build.ps1
  Add-Type -AssemblyName System.Drawing
  $cover = New-Object Drawing.Bitmap 328, 628
  $g = [Drawing.Graphics]::FromImage($cover)
  $g.SmoothingMode = 'AntiAlias'
  $rect = [Drawing.Rectangle]::new(0,0,328,628)
  $gradient = [Drawing.Drawing2D.LinearGradientBrush]::new($rect,[Drawing.Color]::FromArgb(57,20,61),[Drawing.Color]::FromArgb(14,12,22),65)
  $g.FillRectangle($gradient,$rect)
  $rng = [Random]::new(71)
  for($i=0;$i -lt 90;$i++) {
    $x=$rng.Next(328); $y=$rng.Next(628); $d=$rng.Next(1,4)
    $g.FillEllipse([Drawing.Brushes]::Thistle,$x,$y,$d,$d)
  }
  $pen=[Drawing.Pen]::new([Drawing.Color]::FromArgb(108,66,106),2)
  foreach($offset in 0,12,30,72){$g.DrawLine($pen,-20,(480+$offset),328,(285+$offset))}
  $logo=[Drawing.Image]::FromFile((Resolve-Path ..\nepu-lounge\nepuflix.png))
  $height=[int](285*$logo.Height/$logo.Width)
  $g.DrawImage($logo,21,(270-$height/2),285,$height)
  $font=[Drawing.Font]::new('Segoe UI',12)
  $g.DrawString('WINDOWS EDITION   /   07',$font,[Drawing.Brushes]::MistyRose,22,574)
  $cover.Save((Join-Path $PSScriptRoot 'cover.bmp'),[Drawing.Imaging.ImageFormat]::Bmp)
  $font.Dispose(); $logo.Dispose(); $pen.Dispose(); $gradient.Dispose(); $g.Dispose(); $cover.Dispose()
  $flags=@('/Qp')
  if($SmokeTest){$flags+='/DSmokeTest'}
  & $Compiler @flags NEPUFLIX.iss
  if($LASTEXITCODE){throw "Installer build failed ($LASTEXITCODE)"}
} finally {Pop-Location}
