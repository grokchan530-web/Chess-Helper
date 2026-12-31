import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from '../extension/vendor/chess.js'
import {
  parsePosition,
  levels,
  describeLine,
  parseInfo,
} from '../extension/analysis.js'
import { toggleBoardHint } from '../extension/hints.js'

test('levels increase both skill and thinking time', () => {
  assert.equal(levels.length, 5)
  for (let i = 1; i < levels.length; i++) {
    assert.ok(levels[i].ms > levels[i - 1].ms)
    assert.ok(levels[i].skill > levels[i - 1].skill)
  }
})
test('FEN validation rejects illegal positions and protects UCI input', () => {
  for (const fen of [
    'not chess',
    new Chess().fen() + '\ngo infinite',
    '8/8/8/8/8/8/k7/K7 w - - 0 1',
    'k7/8/8/8/8/8/8/4K3 w K - 0 1',
    'k7/8/8/8/8/8/8/4K3 w - e6 0 1',
  ]) {
    assert.throws(() => parsePosition(fen))
  }
  assert.equal(parsePosition(new Chess().fen()).fen(), new Chess().fen())
})
test('engine lines show SAN and stop at an invalid move', () => {
  const line = parseInfo(
    'info depth 11 seldepth 12 multipv 2 score cp -31 nodes 4301 pv e2e4 c7c5 e4e7',
  )
  assert.equal(line.value, -31)
  assert.deepEqual(
    describeLine(new Chess().fen(), line).moves.map((m) => m.san),
    ['e4', 'c5'],
  )
})
test('toolbar only injects on game, bot and analysis pages, in the clicked tab', async () => {
  const calls = []
  globalThis.chrome = {
    runtime: { getURL: (file) => 'chrome-extension://test/' + file },
    scripting: {
      executeScript: async ({ target, func }) => {
        calls.push([target.tabId, func.name])
        return [{ result: 'enabled' }]
      },
    },
  }
  for (const url of [
    'https://www.chess.com/games',
    'https://chess.com.example.org/game/',
    'https://www.chess.com/variants',
    'https://chess.com/analysisother',
    'https://chess.com.example.org/analysis',
    'https://example.com/',
    undefined,
  ])
    assert.equal(await toggleBoardHint({ url, id: 3 }, 1, {}), false)
  assert.deepEqual(calls, [])
  for (const url of [
    'https://www.chess.com/analysis/game/live/123',
    'https://chess.com/game/computer/123',
    'https://www.chess.com/game/',
    'https://www.chess.com/game?test=1',
    'https://www.chess.com/game/live/123',
    'https://chess.com/ru/game/daily/123#moves',
    'https://www.chess.com/ru/play/computer?bot=zach',
  ]) {
    assert.equal(await toggleBoardHint({ url, id: 7 }, 1, {}), true)
    assert.deepEqual(calls.splice(0), [
      [7, 'toggleOverlay'],
      [7, 'watchPosition'],
    ])
  }
})

test('review accepts completed games and depth choices are bounded', async () => {
  const { loadReview, searchSettings } = await import(
    '../extension/analysis.js'
  )
  assert.throws(() => loadReview('1. e4 e5 *'))
  assert.throws(() => loadReview('1. e4 e6 2. Kf8 0-1'))
  assert.equal(loadReview('1. d4 d5 1/2-1/2').moves.length, 2)
  assert.equal(searchSettings(levels[2], 16).depth, 16)
  assert.equal(searchSettings(levels[2], 80), levels[2])
})
