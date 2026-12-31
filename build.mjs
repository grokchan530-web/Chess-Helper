import { copyFile, mkdir } from 'node:fs/promises'

await mkdir('extension/vendor', { recursive: true })
const assets = {
  'chess.js': 'chess.js/dist/esm/chess.js',
  'chess-license.txt': 'chess.js/LICENSE',
  'pieces.svg': 'cm-chessboard/assets/pieces/standard.svg',
  'inter.woff2':
    '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  'inter-license.txt': '@fontsource-variable/inter/LICENSE',
  'stockfish-license.txt': 'stockfish/Copying.txt',
  'stockfish.js': 'stockfish/bin/stockfish-19-lite-single.js',
  'stockfish.wasm': 'stockfish/bin/stockfish-19-lite-single.wasm',
}
for (const [file, source] of Object.entries(assets)) {
  await copyFile('node_modules/' + source, 'extension/vendor/' + file)
}
