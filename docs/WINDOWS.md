# Windows 11 desktop guide

## Install and update

Download the installer from the [private release page](https://github.com/CielSyuta/NEPUFLIX/releases/tag/v7.1.0). Use the 64-bit Windows 11 version of the [WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). Setup installs for the current Windows user. Select Browse to choose a folder on any writable drive. Launch NEPUFLIX from Start. For updates, close the app and install over the same folder.

Version 7 embeds the player, catalog and extension in its own Windows window. If you used version 6, export your library inside the old browser extension first, then use Settings → Import backup in the new app. Import replaces the desktop library. Keep your backup private. The local WebView2 profile is in %LOCALAPPDATA%\NEPUFLIX\Desktop. Windows Installed Apps can remove the program while preserving that data.

## Playback and library

- Choose a viewer at startup. Use the avatar to change viewers. Use the sliders menu to open Settings, Watchlist, history, the taste quiz and the weekly recap.
- Select a season and episode to watch. Progress comes from this viewer's stored history. A watched label appears at 95 percent. Use F and Esc to enter and exit fullscreen. Use N for the next listed episode. Enable automatic advancement under Settings.
- Use Notes above the video or Timestamp notes in the player menu. The app captures the time when the dialog opens. Save a comment of up to 500 characters. Select a saved timestamp to seek, or Delete to remove it. Each profile holds up to 500 notes across episodes.
- Choose Audio output on the video page in Settings to route compatible HTML5 video. Use the desktop menu for Windows input and output settings or the volume mixer. Device availability depends on WebView2 and Windows. English auto captions use playback audio. Embedded third-party players can limit captions, output routing, notes and fullscreen.
- Original player controls are opt-in under Settings. Trailer uses a title's supplied YouTube embed or a configured video ID. Paste a YouTube video link for other titles. Publishers can restrict embedding. Share copies Discord-formatted title and episode text with a search link that lets friends obtain fresh links for their sessions.

## Desktop menu

Press Ctrl + comma or choose Ad blocking, domains, extensions & Windows sound under Settings.

- Domain selects one of the Nepu addresses from the bundled [RAR Network list](https://rar.to/). On network failure, choose Retry, another address, or Network status from the red screen. Site sessions and some saved links are domain-specific.
- Clear image and disk cache removes WebView2's cached responses. Settings → Clear catalog cache clears the catalog snapshots. Library exports contain private links and notes.
- Developer tools opens the embedded engine inspector. Settings → Developer tools displays local viewer data and optional playback diagnostics.
- Load extension folder adds an unpacked extension to this app profile. Use the named menu entries to enable and disable it. WebView2 supports a subset of Chromium extension APIs. Browser-specific VPNs and extensions requiring a toolbar button may need a separate Windows client.

## Built-in protection

The desktop host cancels new-window requests, including pop-unders attached to player clicks. Use the app's own YouTube, status and GitHub links for external navigation. Strict WebView2 tracking prevention is enabled. The app requests third-party cookie restrictions on supported runtimes and upgrades standard HTTP resource requests to HTTPS. The desktop menu shows cookie-control availability and session totals for blocked windows and network requests. Custom ad filters accepts one domain per line and saves your additions locally. Clearing a line removes that custom rule. Block third-party scripts is optional for the session. Turn it off if a player needs an external script.

The offline domain list uses unconditional hostname rules extracted from [EasyList and EasyPrivacy](https://easylist.to/), with a few additional NEPUFLIX entries. The derived lists are credited to The EasyList authors under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Versions and attribution are recorded in nepu-lounge/ad-domains.txt. The snapshot ships with app updates. WebView2 does not include Brave’s fingerprint randomization. Ads delivered within a stream and new first-party overlays can still appear.

## Customize

Edit nepu-lounge/build.json and restart. startupMusic controls the three-note opening. accent sets the tool dialog border. homeUrl sets the initial listed domain before a manual selection. statusUrl sets the HTTPS status link. nativeSections lists page families where the site supplies the controls. trailerIds maps exact titles to eleven-character YouTube video IDs. Theme palettes live in themes.css and watch-themes.css. The pet behavior lives in pets.js.

When the official list changes, update domains.js and every content-script and web-accessible-resource match list in manifest.json together. Review new origins before adding them. The bundled list excludes the separate ROM emulator.

## Rebuild

Install Inno Setup 7. From the repository root, run the following in PowerShell.

~~~powershell
.\installer\build.ps1 -Compiler 'C:\Path\To\ISCC.exe'
~~~

The build fetches the pinned Microsoft WebView2 SDK from NuGet, checks its SHA-256, compiles the Windows application using the .NET Framework compiler and writes the installer in the parent directory. For a local build without packaging, run .\source\desktop-build.ps1 and launch NEPUFLIX.exe beside the generated DLLs and nepu-lounge folder.

Use Node.js 24 and run npm install --ignore-scripts followed by npm test. On Windows, run .\tests\desktop.ps1 after compilation for the WebView2 fixture check. The optional -Live switch loads public Nepu pages with a disposable profile and prints catalog and image counts.
