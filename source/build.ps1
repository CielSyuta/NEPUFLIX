$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
Push-Location $PSScriptRoot
try {
  & $compiler /nologo /optimize+ /target:winexe /platform:anycpu /codepage:65001 /win32icon:lounge.ico /resource:..\nepu-lounge\nepuflix.png,brand.png '/out:..\NEPUFLIX.exe' /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll Launcher.cs Studio.cs
  if ($LASTEXITCODE -ne 0) {throw 'Launcher build failed'}
} finally {Pop-Location}
