import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from '../extension/vendor/chess.js'
import {
  parsePosition,
  levels,
  describeLine,
  parseInfo,
} from '../extension/analysis.js'
import { getContext, readPosition } from '../extension/import.js'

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
test('Chess.com analysis click imports a snapshot and no other route is read', async () => {
  let injected = 0
  const fen = new Chess().fen()
  globalThis.chrome = {
    scripting: {
      executeScript: async ({ func }) => {
        injected++
        return [{ result: func() }]
      },
    },
    tabs: { query: async () => [{ url: location.href, id: 3 }] },
  }
  globalThis.document = {
    querySelector: () => ({ game: { getFEN: () => fen } }),
  }
  async function click(url) {
    globalThis.location = new URL(url)
    return getContext()
  }
  const analysis = await click('https://www.chess.com/analysis/game/live/123')
  assert.equal(analysis.fen, fen)
  assert.deepEqual(await click('https://chess.com/variants'), {
    target: { tabId: 3 },
    variants: true,
  })
  for (const url of [
    'https://www.chess.com/game/live/123',
    'https://chess.com/play',
    'https://chess.com/analysisother',
  ]) {
    assert.equal((await click(url)).fen, undefined)
    assert.equal(readPosition(), undefined)
  }
  assert.deepEqual(await click('https://chess.com.example.org/analysis'), {})
  assert.equal(injected, 1)
  document.querySelector = () => null
  assert.equal((await click('https://chess.com/analysis')).fen, null)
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
