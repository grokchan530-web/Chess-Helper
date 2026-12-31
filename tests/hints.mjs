import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { launch } from './launch.mjs'
import { toggleBoardHint } from '../extension/hints.js'
import { Chess } from '../extension/vendor/chess.js'
import { piece } from '../extension/icons.js'

const { browser, page, url } = await launch()
const manifest = JSON.parse(readFileSync('extension/manifest.json'))
const frameOrigin = 'https://extension.test'
const game = new Chess()
game.move('e4')
game.move('e5')
const host = 'https://www.chess.com/play/computer'
const tab = await browser.newPage({ viewport: { width: 720, height: 720 } })
const errors = []
tab.on('pageerror', (e) => errors.push(e.message))
page.on('pageerror', (e) => errors.push(e.message))
const squares = game
  .board()
  .flat()
  .map((p, i) => {
    const sq = ((i % 8) + 1) * 10 + 8 - Math.floor(i / 8)
    const cell = p
      ? '<div class="piece ' +
        p.color +
        p.type +
        ' square-' +
        sq +
        '">' +
        piece(p) +
        '</div>'
      : ''
    return (
      '<div class="' +
      ((Math.floor(i / 8) + i) % 2 ? 'pink' : 'light') +
      '">' +
      cell +
      '</div>'
    )
  })
  .join('')
const body = `<!doctype html><style>
 body{margin:40px;background:#224065}
 wc-chess-board {display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);width:640px;height:640px}
 svg {width:100%;height:100%;display:block}
 .pink{background:#ec94a6}.light{background:#f6f1f0}
 </style><wc-chess-board>${squares}</wc-chess-board><div class="player-component"><span class="user-username-component">Test Player</span></div>`
try {
  await tab.route('https://www.chess.com/**', (r) => {
    if (r.request().url().endsWith('pieces.svg'))
      return r.fulfill({ path: 'extension/vendor/pieces.svg' })
    return r.fulfill({ contentType: 'text/html', body })
  })
  await tab.context().route(frameOrigin + '/**', async (route) => {
    const resource = await fetch(url + new URL(route.request().url()).pathname)
    await route.fulfill({
      headers: {
        'Content-Security-Policy':
          manifest.content_security_policy.extension_pages,
      },
      contentType: resource.headers.get('content-type'),
      body: Buffer.from(await resource.arrayBuffer()),
    })
  })
  await tab.goto(host)
  await tab.evaluate((fen) => {
    const board = document.querySelector('wc-chess-board')
    board.game = { getFEN: () => board.fen }
    board.fen = fen
  }, game.fen())
  globalThis.chrome = {
    runtime: { getURL: (file) => frameOrigin + '/' + file },
    scripting: {
      executeScript: async ({ func, args }) => [
        { result: await tab.evaluate(func, args[0]) },
      ],
    },
  }
  async function toggle(level = 2, depth = 8) {
    assert.equal(
      await toggleBoardHint({ url: tab.url(), id: 1 }, level, {
        mask: true,
        depth,
        highlights: true,
      }),
      true,
    )
  }
  await toggle()
  const overlay = tab.frameLocator('iframe')
  const arrow = overlay.locator('#hint')
  await arrow.waitFor({ state: 'visible', timeout: 12000 })
  async function checkMove(flipped) {
    await arrow.waitFor({ state: 'visible', timeout: 12000 })
    const transform = await arrow.getAttribute('transform')
    const [, x, y, degrees] = transform
      .match(/translate\((\d+),(\d+)\) rotate\(([-.\d]+)\)/)
      .map(Number)
    const length =
      Number(
        (await overlay.locator('#head').getAttribute('transform')).match(
          /translate\(([.\d]+)/,
        )[1],
      ) + 15
    const angle = (degrees * Math.PI) / 180
    const square = (x, y) => {
      const col = Math.floor(x / 100),
        row = Math.floor(y / 100)
      return 'abcdefgh'[flipped ? 7 - col : col] + (flipped ? row + 1 : 8 - row)
    }
    const from = square(x, y)
    const to = square(
      x + length * Math.cos(angle),
      y + length * Math.sin(angle),
    )
    assert.ok(
      game.moves({ verbose: true }).some((m) => m.from === from && m.to === to),
      'Illegal arrow ' + from + to,
    )
    return from + to
  }
  await checkMove(false)
  assert.equal(await tab.locator('.user-username-component').isVisible(), false)
  assert.equal(await overlay.locator('#squares rect').count(), 2)
  assert.equal(
    await overlay.locator('#squares').getAttribute('display'),
    'inline',
  )
  assert.equal(
    await tab
      .locator('iframe')
      .evaluate((f) => getComputedStyle(f).pointerEvents),
    'none',
  )
  assert.equal(
    await tab.evaluate(
      () =>
        document.elementFromPoint(360, 360).closest('wc-chess-board') !== null,
    ),
    true,
  )
  if (process.env.SCREENSHOT) await tab.screenshot({ path: '/tmp/hint.png' })
  const setFen = (fen) =>
    tab.evaluate(
      (fen) => (document.querySelector('wc-chess-board').fen = fen),
      fen,
    )
  await tab.evaluate(() => history.pushState(null, '', '/game/live/123'))
  game.move('Nf3')
  await setFen(game.fen())
  await arrow.waitFor({ state: 'hidden', timeout: 2000 })
  await tab.evaluate(() =>
    document.querySelector('wc-chess-board').classList.add('flipped'),
  )
  await checkMove(true)
  await tab.evaluate(() =>
    document.querySelector('wc-chess-board').classList.remove('flipped'),
  )
  await arrow.waitFor({ state: 'hidden', timeout: 2000 })
  game.move('Nc6')
  await setFen(game.fen())
  await arrow.waitFor({ state: 'visible', timeout: 10000 })
  await tab.evaluate(
    () => (document.querySelector('wc-chess-board').style.width = '540px'),
  )
  await tab.waitForFunction(
    () => document.querySelector('iframe').clientWidth === 540,
  )
  await toggle()
  assert.equal(await tab.locator('iframe').count(), 0)
  assert.equal(tab.url(), 'https://www.chess.com/game/live/123')
  assert.equal(await tab.locator('.user-username-component').isVisible(), true)
  await tab.evaluate(() => {
    delete document.querySelector('wc-chess-board').game
  })
  await toggle()
  await arrow.waitFor({ state: 'visible', timeout: 10000 })
  const frame = tab.frames().find((f) => f.url().endsWith('/arrow.html'))
  await frame.evaluate(() => {
    window.addEventListener('message', (e) => {
      window.lastFen = e.data.fen
    })
  })
  async function pieces(last = []) {
    await tab.evaluate(
      ({ board, last }) => {
        const square = (s) => 'square-' + (s.charCodeAt(0) - 96) + s[1]
        document.querySelector('wc-chess-board').innerHTML = [
          ...board.map(
            (p) => 'piece ' + p.color + p.type + ' ' + square(p.square),
          ),
          ...last.map((s) => 'highlight ' + square(s)),
        ]
          .map((cls) => '<div class="' + cls + '"></div>')
          .join('')
      },
      { board: game.board().flat().filter(Boolean), last },
    )
    const expected = game.fen().split(' ').slice(0, 4).join(' ')
    await frame.waitForFunction(
      (s) => window.lastFen?.startsWith(s + ' '),
      expected,
      { timeout: 3000 },
    )
  }
  game.reset()
  await pieces()
  for (const move of ['e4', 'a6', 'e5', 'd5']) game.move(move)
  await pieces(['d7', 'd5'])
  for (const move of ['Ke2', 'a5']) game.move(move)
  await pieces()
  for (const move of ['Ke1', 'a4']) game.move(move)
  await pieces()
  await toggle()

  // Test actual Magnus arrows against forced mates from both sides.
  game.reset()
  for (const move of ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6']) game.move(move)
  await setFen(game.fen())
  await tab.evaluate(() => {
    const board = document.querySelector('wc-chess-board')
    board.game = { getFEN: () => board.fen }
  })
  await toggle(4, 0)
  assert.equal(await checkMove(false), 'h5f7')
  game.reset()
  for (const move of ['f3', 'e5', 'g4']) game.move(move)
  await setFen(game.fen())
  await arrow.waitFor({ state: 'hidden', timeout: 2000 })
  await tab.evaluate(() =>
    document.querySelector('wc-chess-board').classList.add('flipped'),
  )
  assert.equal(await checkMove(true), 'd8h4')
  console.log(
    'Castling rights, en passant and both Magnus mating arrows passed',
  )
  await tab.evaluate(() => history.pushState(null, '', '/variants'))
  await tab.waitForFunction(() => window.frames.length === 0, null, {
    timeout: 3000,
  })
  assert.deepEqual(errors, [])
  console.log(
    'Bot board arrow, turn changes, resizing, clicks, toggle, piece fallback and route cleanup passed',
  )
} finally {
  await browser.close()
}
