import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { launch } from './launch.mjs'
import { toggleOverlay, watchPosition } from '../extension/hints.js'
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
  await page.exposeFunction('inject', async (name, args) => {
    const fn = { toggleOverlay, watchPosition }[name]
    assert.ok(fn)
    return tab.evaluate(fn, args[0])
  })
  await page.addInitScript(
    ({ host, frameOrigin }) => {
      globalThis.chrome ??= {}
      chrome.tabs = { query: async () => [{ url: host, id: 1 }] }
      chrome.runtime = { getURL: (file) => frameOrigin + '/' + file }
      chrome.scripting = {
        executeScript: async ({ func, args }) => [
          { result: await window.inject(func.name, args) },
        ],
      }
      window.close = () => (document.title = 'Closed')
      localStorage.level = '2'
      localStorage.mask = 'true'
      localStorage.searchDepth = '8'
    },
    { host, frameOrigin },
  )
  async function toggle() {
    await page.goto(url + '/' + manifest.action.default_popup)
    await page.waitForFunction(() => document.title === 'Closed', null, {
      timeout: 5000,
    })
    assert.equal(await page.locator('#board').isVisible(), false)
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
  assert.equal(tab.url(), host)
  assert.equal(await tab.locator('.user-username-component').isVisible(), true)
  await tab.evaluate(() => {
    delete document.querySelector('wc-chess-board').game
  })
  await toggle()
  await arrow.waitFor({ state: 'visible', timeout: 10000 })
  await tab.evaluate(() => history.pushState(null, '', '/game/live/123'))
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
