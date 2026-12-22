param([switch]$Live)
$defines=if($Live){'/define:SMOKE,LIVE'}else{'/define:SMOKE'}
$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
  $compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
  & $compiler /nologo $defines /target:exe /platform:x64 /codepage:65001 /win32icon:source\lounge.ico /resource:nepu-lounge\nepuflix.png,brand.png /out:DesktopCheck.exe /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll /reference:Microsoft.Web.WebView2.Core.dll /reference:Microsoft.Web.WebView2.WinForms.dll source\Desktop.cs source\Studio.cs source\AdFilter.cs
  if($LASTEXITCODE){throw 'Compile failed'}
  & ./DesktopCheck.exe
  if($LASTEXITCODE){throw 'WebView2 smoke test failed'}
}finally{Pop-Location}
