# Chess Helper

Open a [game board](https://www.chess.com/game/), [Play Bots](https://www.chess.com/play/computer) or [Analysis](https://www.chess.com/analysis) and click the Chess Helper toolbar icon. **One red arrow** shows a suggested move directly on your board. Click the icon again to turn hints off.

![A red knight move hint on a simulated bot board](hint.png)

- Play your moves normally. Hints update as the position changes. On game and bot boards the side at the bottom gets hints on its turn.
- On Chess.com, right-click the extension icon and choose **Options**, or press **Alt+Shift+O**. A small settings panel appears over the current page. Changes save automatically and apply to active hints. Use **Done**, **×** or **Esc** to close it. If the shortcut is taken, assign one in `brave://extensions/shortcuts`.
- On unsupported pages the toolbar displays **!**. It does not open a tab or popup. The practice board only appears if you choose **Practice & PGN review** in the settings panel.

## If clicking still opens a practice tab

Open `brave://extensions/` and disable any old or duplicate Chess Helper entries. Enable Developer mode. After updating, reload the copy at `%LOCALAPPDATA%\Chess Helper\extension` and check its version. If Brave points to a different folder, click **Load unpacked** and select the installed folder. Pin the entry whose tooltip says **Chess Helper 1.4.0 — Toggle board arrow**. Refresh the Chess.com page once.

## Brave on Windows with PowerShell

1. Download the [ZIP](https://github.com/grokchan530-web/Chess-Helper/archive/refs/heads/main.zip), extract it and open PowerShell in the folder containing `Install-Brave.ps1`.
2. Run `.\Install-Brave.ps1`. It copies the local extension to `%LOCALAPPDATA%\Chess Helper\extension`, verifies each file, then opens the folder and Brave. If your system blocks unsigned scripts, use manual installation below.
3. In `brave://extensions/`, click **Reload** on an existing installation. For a first install, enable **Developer mode**, click **Load unpacked** and select that folder. If you originally used a different folder, update that one or remove the old entry first.

The script uses no network downloads or browser policy changes. You can use `-NoLaunch` to skip opening Brave. To uninstall a PowerShell-only installation, remove Chess Helper in Brave and delete its extension folder.

## Windows installer

[Download Chess-Helper-Setup.exe](https://github.com/grokchan530-web/Chess-Helper/raw/refs/heads/main/downloads/Chess-Helper-Setup.exe) for Brave, Google Chrome or Microsoft Edge. The installer is unsigned, so Windows may show an unknown publisher warning.

Run the EXE once. It installs or updates the files for your Windows account and closes automatically. It detects standard installations of Brave, Chrome and Edge, preferring the Windows default browser and falling back to Brave first. It requests the browser’s Extensions page and selects the installed folder in Explorer on first install.

- **Updating** — Click **Reload** on the existing Chess Helper card. Confirm version 1.4.0 and refresh Chess.com.
- **First install** — Enable **Developer mode**, click **Load unpacked** and select `%LOCALAPPDATA%\Chess Helper\extension`. Pin Chess Helper. Unpacked extension approval stays under your control.
- **If the browser doesn’t open the manager** — Enter `brave://extensions/`, `chrome://extensions/` or `edge://extensions/` in its address bar.

The installer does not change browser policies or profiles. Use `Chess-Helper-Setup.exe /S` to install files without launching the browser or Explorer. To uninstall, remove Chess Helper in the browser first and then uninstall it from Windows Settings → Apps.

## Manual installation

1. [Download the repository ZIP](https://github.com/grokchan530-web/Chess-Helper/archive/refs/heads/main.zip) and unzip it. Keep the extracted folder.
2. Open `brave://extensions` in Brave, `chrome://extensions` in Chrome or `edge://extensions` in Edge. Enable **Developer mode**.
3. Click **Load unpacked** and choose the **extension** folder containing `manifest.json`.
4. Pin **Chess Helper** using the browser's Extensions menu.

The engine and pieces are included. No account, API key, build step or external server is required.

## Review a finished game

Right-click Chess Helper and choose **Options → Practice & PGN review → Review PGN**. Paste the PGN of one completed standard game, including its result. Step through it with the arrow keys to compare each played move with Stockfish’s top choice. The green arrow shows the selected candidate. Trying a different move replaces the remaining line and switches to practice. Review uses full engine skill and the selected time or depth limit.

![Finished game review in Brave](review.png)

- **Search depth** defaults to Auto, using the five time settings below. Fixed depths of 8, 12, 16 or 20 use a 15-second search limit, so actual depth can vary.
- **Highlight squares** shades the start and end squares under the arrow.
- **Hide player names during hints** hides supported board labels while hints run. It cannot cover all site layouts, chat, avatars or account details. Check your stream preview before going live.

## Optional practice board

- To compare lines, open **Options → Practice & PGN review** and paste a standard chess position using **Import FEN**.
- A purple arrow shows the suggestion. The Likely reply card shows the opponent’s possible response. This is Stockfish's forecast, not a prediction of a particular player's behavior. Select another candidate line to compare. Scores are in pawns from White's perspective. M indicates forced mate.
- Click **Play** to try the selected move locally, or click a piece and its destination. The engine analyzes the resulting position for the side to move. Use the left and right arrow keys or click the history to revisit moves. Playing from an earlier position replaces later moves.
- The toolbar above the board toggles arrows, flips the board, and copies FEN. A FEN snapshot does not contain prior moves or repetition history. Copy it before closing Options to keep the position.

| Level | Target search time | Stockfish skill |
| --- | ---: | ---: |
| Noob | 0.35 s | 0 |
| Advanced | 0.9 s | 5 |
| Pro | 1.8 s | 11 |
| The Rooook | 3.5 s | 16 |
| Magnus Carlsen | 6.5 s | 20 |

Magnus board hints concentrate the search on one best move. Choose **Auto** to use the full time budget. A low fixed depth can end the search early. Practice still shows alternative moves.

The names are playful difficulty labels. They don't imply a rating, endorsement or simulation of a particular person. Lower settings deliberately allow weaker choices. Engine startup adds time and search depth varies by device.

## Privacy and fair play

**Use for training and post-game analysis only. Chess.com prohibits engine assistance during games against other people.** Follow [Chess.com's fair play policy](https://www.chess.com/legal/fair-play). The toolbar uses activeTab and scripting on request. The arrow reads positions only on Chess.com game, bot and analysis routes. The game route includes ongoing games. The extension does not determine whether a game is finished. It stops when you click again, reload or leave those routes. When no FEN is available, the fallback reads visible pieces and highlights. In that case castling and en passant rights may be unavailable and the turn is inferred. It does not play moves on Chess.com or send positions to a server. The context menu permission adds the Options action. Only engine and display preferences are saved. PGN review stays local.

## Development

Use Node.js 22+ and npm. The unpacked extension is checked in so you can edit the files in `extension/` directly, reload the extension and refresh your board.

- `npm ci --ignore-scripts` installs the locked dependencies.
- `npm run build` refreshes the bundled assets in `extension/vendor/`.
- `npm test` runs the unit checks, including toolbar route and tab selection checks.
- `npm run smoke` requires Chromium at /usr/bin/chromium or a CHROMIUM environment variable pointing to the executable. It serves the extension page on loopback with the manifest CSP, exercises the real engine and board, and tests the red arrow on a simulated Chess.com board.

- `npm run brave` loads the unpacked extension in a temporary Brave profile to test PGN review, engine depth and saved settings. It also triggers the installed toolbar action on simulated Chess.com pages, exercises the injected Options panel, and checks that no tabs open or navigate. The native menu listener is unit tested separately. Use a recent Brave with Chrome DevTools Protocol support for `Extensions.triggerAction`. Set `CHROMIUM` to the Brave executable and optionally set `EXTENSION_DIR` to a PowerShell-installed copy.

### Building the Windows installer

Install NSIS 3 (tested with 3.11) and 7-Zip. With `makensis` and `7z` on PATH, run `npm run installer` followed by `npm run check-installer`. Build from a clean checkout since the installer packages every file under `extension/`. The check extracts the installer and compares the embedded files byte for byte. On Windows, also check automatic browser detection, the first-run folder selection, upgrades and uninstalling.

See [third-party notices](extension/NOTICES.txt) for licenses and corresponding sources.
