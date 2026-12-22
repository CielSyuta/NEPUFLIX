[Setup]
AppId=NEPUFLIX.Desktop
AppName=NEPUFLIX
AppVersion=7.0.0
AppPublisher=NEPUFLIX
DefaultDirName={localappdata}\Programs\NEPUFLIX
DefaultGroupName=NEPUFLIX
PrivilegesRequired=lowest
DisableDirPage=no
DisableWelcomePage=no
AllowNoIcons=yes
WizardStyle=modern dark
WizardBackColor=#18131d
WizardImageFile=cover.bmp
SetupIconFile=..\source\lounge.ico
UninstallDisplayIcon={app}\NEPUFLIX.exe
UninstallDisplayName=NEPUFLIX
OutputDir=..\..
Compression=lzma2/fast
SolidCompression=yes
#ifdef SmokeTest
CreateUninstallRegKey=no
OutputBaseFilename=NEPUFLIX-Setup-Test
#else
OutputBaseFilename=NEPUFLIX-Setup-7.0.0
#endif

[Files]
Source: "..\Microsoft.Web.WebView2.Core.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\Microsoft.Web.WebView2.WinForms.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\WebView2Loader.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\WebView2-LICENSE.txt"; DestDir: "{app}"
Source: "..\NEPUFLIX.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\nepu-lounge\*"; DestDir: "{app}\nepu-lounge"; Excludes: "_metadata\*,*.pem,*.config"; Flags: recursesubdirs ignoreversion
Source: "..\README.md"; DestDir: "{app}"
Source: "..\docs\*.md"; DestDir: "{app}\docs"

[Icons]
#ifndef SmokeTest
Name: "{group}\NEPUFLIX"; Filename: "{app}\NEPUFLIX.exe"
Name: "{group}\Uninstall NEPUFLIX"; Filename: "{uninstallexe}"
#endif

[Messages]
WelcomeLabel1=Install NEPUFLIX
WelcomeLabel2=Bring your library, watchlist and viewing room to Windows.%n%nChoose a drive and folder on the next screen.
FinishedHeadingLabel=NEPUFLIX is ready
FinishedLabel=Open NEPUFLIX directly from Start. Press Ctrl+, for domains and Windows settings.
UninstallAppFullTitle=Remove NEPUFLIX
ConfirmUninstall=Remove NEPUFLIX from this device? Your local library and exported viewer profiles stay in place.

[Code]
procedure InitializeUninstallProgressForm;
begin
  UninstallProgressForm.Caption := 'NEPUFLIX  /  Uninstall';
  UninstallProgressForm.PageDescriptionLabel.Caption := 'Removing the Windows application and its installed files.';
end;
