$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
  $sdk=Join-Path $PSScriptRoot '../.sdk'
  $version='1.0.4402.50'
  if(!(Test-Path "$sdk/lib/net462/Microsoft.Web.WebView2.Core.dll")){
    $zip=Join-Path $PSScriptRoot '../.sdk.zip'
    Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $zip
    if((Get-FileHash $zip).Hash -ne 'CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B'){throw 'SDK checksum mismatch'}
    Expand-Archive $zip $sdk -Force
  }
  Copy-Item "$sdk/lib/net462/Microsoft.Web.WebView2.Core.dll","$sdk/lib/net462/Microsoft.Web.WebView2.WinForms.dll","$sdk/runtimes/win-x64/native/WebView2Loader.dll" -Destination .. -Force
  Copy-Item "$sdk/LICENSE.txt" ../WebView2-LICENSE.txt -Force
  $compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
  & $compiler /nologo /optimize+ /target:winexe /platform:x64 /codepage:65001 /win32icon:lounge.ico /resource:..\nepu-lounge\nepuflix.png,brand.png /out:..\NEPUFLIX.exe /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll /reference:..\Microsoft.Web.WebView2.Core.dll /reference:..\Microsoft.Web.WebView2.WinForms.dll Desktop.cs Studio.cs AdFilter.cs
  if($LASTEXITCODE){throw 'Desktop build failed'}
} finally {Pop-Location}
