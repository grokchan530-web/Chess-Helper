# Chess Helper

A Brave, Chrome and Edge extension for studying standard chess. Click the toolbar icon to open a popup over your current tab. On Chess.com, click **Pin to page** to keep your current practice position visible as you interact with the page. Use the double arrow to switch sides and **×** to close.

On [Chess.com Analysis](https://www.chess.com/analysis), the popup imports a snapshot of the current position when available. Elsewhere, including the Variants lobby, it starts with a standard practice board. Four-player chess and other variant rules are unsupported.

![Chess Helper showing a suggested move, a likely response and alternate lines](popup.png)

## Windows installer

[Download Chess-Helper-Setup.exe](https://github.com/grokchan530-web/Chess-Helper/raw/refs/heads/main/downloads/Chess-Helper-Setup.exe) for Brave, Google Chrome or Microsoft Edge. The installer is unsigned, so Windows may show an unknown publisher warning.

1. Run the installer. It checks your Windows default HTTPS browser and lets you change the selection. It installs the files for your Windows account without requiring administrator access.
2. On the final screen, click **Copy folder path**. If the browser didn't open its Extensions page, enter `brave://extensions/`, `chrome://extensions/` or `edge://extensions/` in its address bar.
3. Enable **Developer mode**, click **Load unpacked**, paste the copied path into the folder picker and click **Select Folder**. Your browser requires this step to enable the extension. Pin Chess Helper from the Extensions menu.

The default location is `%LOCALAPPDATA%\Chess Helper\extension`. Leave it in place. To update, run the new installer and click **Reload** on the extension card. To uninstall, remove Chess Helper in the browser first, then uninstall Chess Helper from Windows Settings → Apps.

## Manual installation

1. [Download the repository ZIP](https://github.com/grokchan530-web/Chess-Helper/archive/refs/heads/main.zip) and unzip it. Keep the extracted folder.
2. Open `brave://extensions` in Brave, `chrome://extensions` in Chrome or `edge://extensions` in Edge. Enable **Developer mode**.
3. Click **Load unpacked** and choose the **extension** folder containing `manifest.json`.
4. Pin **Chess Helper** using the browser's Extensions menu.

The engine and pieces are included. No account, API key, build step or external server is required.

## Try a line

- On Chess.com, open **Analysis** and select a position before clicking the extension. It takes one snapshot. If the site doesn't expose the board, copy the position's FEN from the site's share menu and paste it into **Import FEN**.
- A purple arrow shows the suggestion. Orange shows a possible reply after that move. This is Stockfish's forecast, not a prediction of a particular player's behavior. Select another candidate line to compare. Scores are in pawns from White's perspective. M indicates forced mate.
- Click **Play** to try the selected move locally, or click a piece and its destination. The engine analyzes the resulting position for the side to move. Use the left and right arrow keys or click the history to revisit moves. Playing from an earlier position replaces later moves.
- The toolbar above the board toggles arrows, flips the board, and copies FEN. A FEN snapshot does not contain prior moves or repetition history. Copy it before closing the popup or panel to keep the position. Pinning transfers the current position, orientation and level. The pinned panel starts a new move history.

| Level | Target search time | Stockfish skill |
| --- | ---: | ---: |
| Noob | 0.35 s | 0 |
| Advanced | 0.9 s | 5 |
| Pro | 1.8 s | 11 |
| The Rooook | 3.5 s | 16 |
| Magnus Carlsen | 6.5 s | 20 |

The names are playful difficulty labels. They don't imply a rating, endorsement or simulation of a particular person. Lower settings deliberately allow weaker choices. Engine startup adds time and search depth varies by device.

## Privacy and fair play

Use for training and post-game analysis. Follow [Chess.com's fair play policy](https://www.chess.com/legal/fair-play). The toolbar uses activeTab and scripting to read a FEN on the Chess.com analysis route and to embed the practice panel when you select **Pin to page**. It does not monitor live games, play moves on Chess.com or send positions to a server. Only the chosen level is saved by the app.

## Development

Use Node.js 22+ and npm. The unpacked extension is checked in so you can edit the files in `extension/` directly, reload the extension and reopen the popup.

- `npm ci --ignore-scripts` installs the locked dependencies.
- `npm run build` refreshes the bundled assets in `extension/vendor/`.
- `npm test` runs the unit checks, including a simulated toolbar import.
- `npm run smoke` requires Chromium at /usr/bin/chromium or a CHROMIUM environment variable pointing to the executable. It serves the extension page on loopback with the manifest CSP, exercises the real engine and board, and tests the popup and pinned panel on a simulated Chess.com Variants page. Test the toolbar separately in an extension-enabled browser.

### Building the Windows installer

Install NSIS 3 (tested with 3.11) and 7-Zip. With `makensis` and `7z` on PATH, run `npm run installer` followed by `npm run check-installer`. Build from a clean checkout since the installer packages every file under `extension/`. The check extracts the installer and compares the embedded files byte for byte. On Windows, also check browser selection, the copy button, loading the folder and uninstalling.

See [third-party notices](extension/NOTICES.txt) for licenses and corresponding sources.
