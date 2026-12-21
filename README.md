<p align="center"><img alt="NEPUFLIX" src="nepu-lounge/nepuflix.png" width="420"></p>

# NEPUFLIX for Windows and Chromium

NEPUFLIX gives Nepu a dedicated viewing window with personal shelves, profiles, search, a Watchlist, next-episode controls, themes and animated companions. The browser extension handles the interface and local library. The Windows launcher opens the browser you choose.

## Start watching

1. Sign in to GitHub with an account that has access to this private repository. [Download the Windows 11 installer](https://github.com/CielSyuta/NEPUFLIX/releases/download/v6.0.0/NEPUFLIX-Setup-6.0.0.exe). You can also find it under **Assets** on the [6.0.0 release page](https://github.com/CielSyuta/NEPUFLIX/releases/tag/v6.0.0).
2. Run **NEPUFLIX-Setup-6.0.0.exe**. Choose **Browse** to pick your drive and installation folder. The installer and launcher are unsigned. Review the [build instructions](docs/WINDOWS.md#rebuild) if you prefer to compile your own copy.
3. Open **NEPUFLIX** from the Windows Start menu. Select a browser. Brave is recommended. Click **Open extension folder** to locate the installed `nepu-lounge` folder.
4. Click **Extensions** in the launcher. Enable **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`. Do this once for each browser profile you use.
5. Return to the launcher and choose **Open in Brave** or the equivalent for your browser. Select a viewer, then open **Taste quiz** from the sliders menu to personalize recommendations. Choose a theme and set up the Friday recap in **Settings**.

For the standalone extension, use **Code → Download ZIP**, extract it to a permanent folder, and load its `nepu-lounge` folder from your browser’s extensions page. The [Windows guide](docs/WINDOWS.md) covers updates, uninstalling, audio devices, trailers, Discord sharing, cache controls and custom builds.

Already have Nepu Lounge? Back up your library, update the files in the same extension folder, reload the existing extension and refresh any old Nepu tabs. Keep the old installation in place to retain data.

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

The app runs directly from this folder. Rebuild the optional Windows launcher using `.\source\build.ps1` on a Windows machine with the .NET Framework compiler. For automated checks, use Node 24 with `npm install --ignore-scripts` and `npm test`. Tests use local page fixtures and a synthetic English speech sample.

Read [How NEPUFLIX works](docs/HOW-IT-WORKS.md) for design decisions, recommendation weights, testing and limitations. The [user guide](nepu-lounge/README.txt) covers playback and backup. Third-party speech software and model credits are in [NOTICE](nepu-lounge/speech/NOTICE.txt) and [LICENSE](nepu-lounge/speech/LICENSE.txt).

An independent project. No movies, episodes, account credentials or viewer exports are distributed.
