<p align="center"><img alt="NEPUFLIX" src="nepu-lounge/nepuflix.png" width="420"></p>

# NEPUFLIX 7 for Windows 11

[Download NEPUFLIX 7.1.0](https://github.com/CielSyuta/NEPUFLIX/releases/download/v7.1.0/NEPUFLIX-Setup-7.1.0.exe) · [Release page](https://github.com/CielSyuta/NEPUFLIX/releases/tag/v7.1.0) · [Windows guide](docs/WINDOWS.md)

Version 7.1 blocks new windows, ad and tracker domains, and notification prompts. Press **Ctrl + comma** for blocked counts and optional third-party script blocking. The default Cybercore theme adds a lavender logo and violet lighting.

## Start watching

1. Sign into GitHub with access to this private repository and download **NEPUFLIX-Setup-7.0.0.exe**. The build is unsigned. Windows 11 x64 and the [Microsoft Edge WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) are required.
2. Upgrading from the browser version? Open the old library and choose **Settings → Export backup** before switching. The desktop app has its own local storage.
3. Run Setup. Click **Browse** to choose a drive and folder. Open **NEPUFLIX** from Start. The animated logo leads straight to the viewer selector. The Windows app uses an embedded WebView2 surface and installs its own interface automatically.
4. Select or create a viewer. For migration, choose **Settings → Import backup** before creating new profiles. Importing replaces the app library. Pick genres in **Taste quiz** to personalize recommendations.
5. Press **Ctrl + comma** or choose **Settings → Domains, extensions & Windows sound** for domain selection, sound settings, extension controls and developer tools. The selected domain is remembered.

## Playback

Use **F** for fullscreen and **N** to go to the next listed episode. **Notes** saves a comment at the playback time when you opened the dialog. Click a timestamp to return to that moment. **Share** copies a Discord-ready title, episode and search link. **Trailer** accepts YouTube links and detects supported embeds.

## Controls

| Action | Shortcut |
| --- | --- |
| Search | / |
| Play or pause | Space or K |
| Skip ten seconds | J or L |
| Subtitles | C |
| Episodes / next episode | E / N |
| Full view / mute | F / M |
| Play with the pet / dance | Click / Shift + click |

**CC → English · Auto captions** runs locally with the included speech model. Use SRT or VTT files for other languages. Streaming hosts may block audio capture and some playback controls. The app saves progress and bookmarks. Video playback needs an internet connection.

## Privacy

Each viewer starts with an empty taste quiz. Preferences, reports and lists live in that browser profile. Export one viewer with **Settings → Save userName.config**. Keep exported files private. People using the same browser profile can switch viewers without a password. Searches and normal page requests go to Nepu. The app contains no paid AI calls, tracking scripts or cloud accounts.

## Development

Build with the [Windows guide](docs/WINDOWS.md#rebuild). For automated checks, use Node 24 with `npm install --ignore-scripts` and `npm test`. Tests use local page fixtures and a synthetic English speech sample.

Read [How NEPUFLIX works](docs/HOW-IT-WORKS.md) for design decisions, recommendation weights, testing and limitations. The [Windows guide](docs/WINDOWS.md) covers playback and backup. Third-party speech software and model credits are in [NOTICE](nepu-lounge/speech/NOTICE.txt) and [LICENSE](nepu-lounge/speech/LICENSE.txt).

An independent project. No movies, episodes, account credentials or viewer exports are distributed.
