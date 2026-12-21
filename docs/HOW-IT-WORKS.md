# How NEPUFLIX works

## One window, two parts

The Windows picker is a small C# WinForms application built with the .NET Framework compiler. It looks for known Chromium executable names in the standard Program Files and per-user application directories. Brave is first. The only preference the picker saves is a browser ID under `%LOCALAPPDATA%\NEPUFLIX\browser.txt`. It resolves the path again on each run and launches a fixed HTTPS destination in app mode. No browser security settings, profiles or startup entries are changed.

The interface runs as a Manifest V3 extension on the HTTPS Nepu.io and Nepu.to domains. The extension button opens a separate window directly. The service worker remembers its window ID for the session so a second click can focus it. Browsers partition extension storage by profile. This is why you can use the same library in regular Brave and the Brave app, and why moving to another browser requires a viewer export.

## Quick catalog transitions

`catalog.js` reads the site's headings, posters, links, genres, release dates and descriptions. It accepts the metadata available on each card. Many cards have only a title and year. The app renders its header and rows inside a shadow root. If a page cannot be interpreted, the original page remains accessible.

`desk.js` handles supported catalog links with the History API and same-origin page requests. It parses documents without running their scripts. Each navigation cancels the previous request, and a serial number keeps late responses from drawing over the latest selection. A transition with reduced motion enabled skips the animation. Back and Forward store scroll offsets, sort order and row positions. The last main section can reopen on the next app launch.

The in-memory cache retains at most twelve page entries. Only ordinary catalog sections are candidates for persistent snapshots. The app skips persistent search and pagination caches, ignores oversized pages, rechecks cached data after 90 seconds on access, and discards results older than an hour. A real video opens by normal navigation so the site's player, authentication and source picker can initialize.

## Recommendations without ongoing API charges

The taste quiz, scoring and weekly report run in JavaScript on this device. The app checks its catalog on startup and again on a new local day while visible. It can load an extra public category page from Nepu. It never submits the questionnaire as a search. A suggested title marked with an arrow becomes a site search when the viewer chooses it. Availability depends on the catalog.

`taste.js` normalizes spelling and common sub/dub labels. It learns a small set of genre signals from explicit labels, a hand-written title alias list, and phrases in the description. The home rail avoids hidden, already visited and future releases. It collapses duplicate versions and prefers title pages when there are enough choices. Scores are weights, not probability estimates.

| Signal | Contribution |
| --- | --- |
| Chosen genre or matching known title | 24 per genre, 36 for a specific Boys’ Love match |
| Genre inferred from text | 75% of that genre's weight |
| Chosen phrase | 18 each, capped at 28 |
| Related interests from favorites, saves and playback | Up to 12 |
| Preferred release window | 10 |
| Preferred format | 9 |
| Preferred sub or dub | 7 |

For example, a labeled fantasy anime matching a chosen release window and dub preference earns 24 + 10 + 9 + 7 = 50 points before learned preferences. New covers this calendar year and last year. Recent covers ten calendar years. Classic covers earlier years. Missing years do not count as old. On a video page, `recommend.js` also favors the current format, genre overlap and the site's own related links. The next chronological episode is handled separately.

## Local files and recap

`lounge.js` retains its original storage key for upgrades. It validates links, limits the number of profiles and list entries, and listens for changes from other windows. `files.js` mirrors profiles to `Viewers/userName.config` in the extension's origin-private file system where supported. A downloadable version is available in Settings. The mirror is internal to the browser. Clearing browser data or removing an unpacked extension may discard it. Export a backup first.

During compatible video playback the extension periodically records progress and saves on pause, end and page exit. It estimates time watched from the change in playhead position divided by playback speed, bounded by elapsed wall time. Large seeks, idle gaps and imported resume points add no watch time. Sampling can miss short segments. Daily aggregates keep at most 14 dates per viewer. The weekly report uses the last seven local dates, counts distinct episodes, and lists the titles watched most. It cannot reconstruct time spent before this version.

On the first visible catalog visit each Friday, the app offers the report once per viewer. The app also checks at midnight while open. An installed English speech synthesis voice can narrate it. Some browsers require a click. No scheduled task, microphone or paid AI service runs in the background.

## Captions and video

The site owns its media element. The controls attach to the accessible player, listen to media events, track progress and prefer a real forward episode link. Inaccessible frames keep native controls. For local English captions, an explicit CC action starts a transient stream of audio samples from the video. A service worker loads the bundled Vosk runtime and small English model on demand. It receives downsampled PCM chunks and returns text. Seek events invalidate old recognition results. Closing the stream releases the recognizer and stops capture. No audio is uploaded by NEPUFLIX. Caption accuracy depends on the sound mix and language. SRT and VTT files can also be loaded and shifted in half-second steps.

## Themes and pets

Seven palettes share CSS variables across the site's watch page, catalog and recommendations. The hero retains contrast over bright artwork. Hand-drawn SVG companions use separate eye, body and effect layers. The pet can wander, blink, pounce, return after a pretend bite and sometimes dance with music notes. Shift + click plays the dance on demand. Dragging pins it in the current page. Fullscreen, video and dialogs hide it. Reduced motion suppresses autonomous movement.

## Testing and maintenance

The test suite uses local fixtures for dynamic page replacement, shuffled responses, recommendations, navigation history, viewer files, Friday boundaries, the caption menu and playback helpers. A small synthetic audio sample exercises the actual speech model with dynamic JavaScript compilation disabled. For a live smoke test, check Home → Movies → Anime → Back, open Settings, try the taste quiz, then test the player on a compatible stream. Use the original controls if the provider changes its embed.

The main integration points are `identity.js` for title and episode routes, `catalog.js` for cards, and `site.js` for video attachment. Start there after a site redesign. Keep personal exports, signed viewing links, browser profiles and access tokens out of commits.
