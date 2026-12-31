# Chess Helper

A Chrome and Edge extension for studying standard chess. Click the toolbar icon on [Chess.com Analysis](https://www.chess.com/analysis) to open the current position in a separate practice tab. On other sites it opens a fresh board.

![Chess Helper showing a suggested move, a likely response and alternate lines](board.png)

## Install from GitHub

1. [Download the repository ZIP](https://github.com/grokchan530-web/Chess-Helper/archive/refs/heads/main.zip) and unzip it. Keep the extracted folder.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge. Enable **Developer mode**.
3. Click **Load unpacked** and choose the **extension** folder containing `manifest.json`.
4. Pin **Chess Helper** using the browser's Extensions menu.

The engine and pieces are included. No account, API key, build step or external server is required.

## Try a line

- On Chess.com, open **Analysis** and select a position before clicking the extension. It takes one snapshot. If the site doesn't expose the board, copy the position's FEN from the site's share menu and paste it into **Import FEN**.
- A purple arrow shows the suggestion. Orange shows a possible reply after that move. This is Stockfish's forecast, not a prediction of a particular player's behavior. Select another candidate line to compare. Scores are in pawns from White's perspective. M indicates forced mate.
- Click **Play** to try the selected move locally, or click a piece and its destination. The engine analyzes the resulting position for the side to move. Use the left and right arrow keys or click the history to revisit moves. Playing from an earlier position replaces later moves.
- The toolbar above the board toggles arrows, flips the board, and copies FEN. A FEN snapshot does not contain prior moves or repetition history. Copy it before closing the tab to keep the position.

| Level | Target search time | Stockfish skill |
| --- | ---: | ---: |
| Noob | 0.35 s | 0 |
| Advanced | 0.9 s | 5 |
| Pro | 1.8 s | 11 |
| The Rooook | 3.5 s | 16 |
| Magnus Carlsen | 6.5 s | 20 |

The names are playful difficulty labels. They don't imply a rating, endorsement or simulation of a particular person. Lower settings deliberately allow weaker choices. Engine startup adds time and search depth varies by device.

## Privacy and fair play

Use for training and post-game analysis. Follow [Chess.com's fair play policy](https://www.chess.com/legal/fair-play). The toolbar uses activeTab and scripting only on a user click to read a FEN on the Chess.com analysis route. It does not monitor live games, play moves on Chess.com or send positions to a server. Only the chosen level is saved by the app.

## Development

Use Node.js 22+ and npm. The unpacked extension is checked in so you can edit the files in `extension/` directly, reload the extension and reopen the tab.

- `npm ci --ignore-scripts` installs the locked dependencies.
- `npm run build` refreshes the bundled assets in `extension/vendor/`.
- `npm test` runs the unit checks, including a simulated toolbar import.
- `npm run smoke` requires Chromium at /usr/bin/chromium or a CHROMIUM environment variable pointing to the executable. It serves the extension page on loopback with the manifest CSP, exercises the real engine and board, then shuts down. Test the toolbar separately in an extension-enabled browser.

See [third-party notices](extension/NOTICES.txt) for licenses and corresponding sources.
