# Windows edition 6.0

## Install on a chosen drive

Run **NEPUFLIX-Setup-6.0.0.exe** and select **Browse** on the destination page. A folder such as `D:\Apps\NEPUFLIX` works. Setup installs for the current Windows account. Open **NEPUFLIX** from Start. Open **Extensions** in the launcher, enable browser Developer mode, choose **Load unpacked**, and select the installed `nepu-lounge` folder. The launcher can open that folder for you. Brave is the recommended browser.

If your browser already loads an earlier copy from another folder, export your library in the old extension first. Loading a new folder can create a different extension ID with separate storage. Import your backup into the new copy and keep just one NEPUFLIX extension active. An update to an existing folder takes effect after you click **Reload** in Extensions and refresh the Nepu tab.

To remove the native app, choose **Uninstall NEPUFLIX** in Start or open **Settings → Apps → Installed apps**. Disable or remove the browser extension separately. Export any library you want to keep before removing that extension.

## At the player

- **Share** copies Discord-formatted title and episode text with a title-search link. Friends open a fresh playback link in their own session.
- **Trailer** plays a YouTube link supplied by the title page or your build configuration. If none is listed, find an official trailer, copy its YouTube URL and paste it into the dialog. **Watch on YouTube** opens videos whose publisher restricts embedding.
- **Audio output** in app Settings lists devices exposed by the browser for the current video. For embedded players, use **Audio output** in the launcher, start playback, and select the browser's device in Windows Volume mixer.
- **Extensions** opens the selected browser’s extension manager so you can install or manage your preferred blocker or VPN. **Privacy** opens Brave Shields in Brave and privacy settings in the other supported browsers.
- For **offline episodes**, use the publisher's Download action when the title offers one. The Watchlist stores bookmarks. The English automatic-caption model is bundled and runs locally on compatible players.

## When Nepu changes

The launcher and the extension's app icon check the configured homepage. A connection failure or server outage shows a red alert with **Retry** and **Check network status**. The status link opens [RAR Network Status](https://rar.to/). Browser verification responses continue in the selected browser. A successful home check cannot establish the availability of individual videos.

On the site's “Homepage Go” screen, the skin retains the actual continuation button. If you started playback from a catalog card, the return banner lets you find that title again. Bookmarks, account pages, category directories and unrecognized routes can still use the original site controls. Use **Original page** from the app menu when diagnosing a layout change.

## Settings for developers

**Clear catalog cache** removes downloaded catalog snapshots for this extension and clears its in-memory detail and browse caches. **Developer tools** shows the current viewer's saved and recent titles. Enable **Debug mode** there for route type, connectivity, player and cache counts.

Edit `nepu-lounge/build.json` to customize your distribution. `homeUrl` and `statusUrl` take HTTPS URLs. Set `startupMusic` to false to silence the launcher's three-note opening. `accent` sets the tools dialog border. `nativeSections` lists top-level page families where Nepu supplies the content and controls. `trailerIds` maps exact display titles to 11-character YouTube IDs. Example:

```json
{"trailerIds":{"Example series":"abcdefghijk"}}
```

Edit the existing file and keep the other fields. Theme palettes and pets live in `themes.css`, `watch-themes.css` and `pets.js`. Changing to a new domain also requires updating the extension's match patterns, host permissions, connection policy, launcher allowlist and safe-link validation, then reloading the extension. This limits where the extension can run.

## Rebuild

On Windows, install Inno Setup 7 and run the following in PowerShell from the repository root. The build uses the Windows .NET Framework compiler, generates the wizard artwork from the project logo, and compiles both the native launcher and installer.

```powershell
.\installer\build.ps1 -Compiler 'C:\Path\To\ISCC.exe'
```

The installer appears in the parent directory of the repository. To run the browser tests, install Node.js 24, run `npm install --ignore-scripts` and `npm test`. The browser UI and launcher are independent of paid model services. The local recommendation calculation and viewer data format are described in [How NEPUFLIX works](HOW-IT-WORKS.md).
