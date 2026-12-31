import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { launch } from './launch.mjs'

const { browser, page, url } = await launch()
const manifest = JSON.parse(readFileSync('extension/manifest.json'))
const errors = []
page.on('pageerror', (e) => errors.push(e))
try {
  const tab = await browser.newPage()
  tab.on('pageerror', (e) => errors.push(e))
  // Model the extension at a separate origin, serving the same local build.
  const frameOrigin = 'https://extension.test'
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
  // No real site requests. Model a Chess.com host with its own UI and styling.
  await tab.route('https://www.chess.com/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<style>iframe {display:none} button {color:green}</style><button>Variants</button>',
    }),
  )
  const host = 'https://www.chess.com/variants'
  await tab.goto(host)
  await page.setViewportSize({ width: 756, height: 578 })
  const { pinPanel } = await import('../extension/import.js')
  await page.exposeFunction('mount', (src) => tab.evaluate(pinPanel, src))
  // Inject the same isolated function as chrome.scripting without navigation.
  await page.addInitScript(
    ({ host, url }) => {
      globalThis.chrome ??= {}
      chrome.tabs = { query: async () => [{ url: host, id: 1 }] }
      chrome.runtime = { getURL: (file) => url + '/' + file }
      chrome.scripting = {
        executeScript: async ({ func, args }) => {
          if (func.name !== 'pinPanel') throw Error('Unexpected board access')
          return [{ result: await window.mount(args[0]) }]
        },
      }
    },
    { host, url: frameOrigin },
  )
  const popup = url + '/' + manifest.action.default_popup
  await page.goto(popup)
  await page.waitForSelector('#play', { timeout: 6000 })
  assert.equal(page.url(), popup)
  assert.match(await page.innerText('#mode'), /Variants unsupported/)
  assert.equal(await page.locator('#board button').count(), 64)
  await page.click('[data-square=e2]')
  await page.click('[data-square=e4]')
  await page.waitForSelector('#play')
  assert.match(await page.innerText('#turn'), /Black/)
  if (process.env.SCREENSHOT)
    await page.screenshot({ path: '/tmp/popup.png', fullPage: true })
  const [width, height] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.scrollHeight,
  ])
  assert.ok(width <= 756 && height <= 578, 'Popup size ' + width + 'x' + height)
  const attached = tab.waitForEvent('frameattached', { timeout: 3000 })
  await page.click('#pin')
  const pinned = await attached
  assert.ok(pinned)
  await pinned.waitForSelector('#play', { timeout: 8000 })
  assert.equal(tab.url(), host)
  assert.match(await pinned.innerText('#turn'), /Black/)
  assert.equal(await pinned.locator('[data-square=e4] .piece').count(), 1)
  assert.equal(
    await pinned.locator('#board button').first().getAttribute('data-square'),
    'a8',
  )
  await tab.click('button')
  await pinned.click('#side')
  await tab.waitForFunction(
    () => document.documentElement.lastElementChild.style.left === '12px',
  )
  if (process.env.SCREENSHOT) await tab.screenshot({ path: '/tmp/pinned.png' })
  await pinned.click('#dismiss')
  await tab.waitForFunction(() => window.frames.length === 0)
  assert.equal(tab.url(), host)
  assert.deepEqual(errors, [])
  console.log('Variants popup, pin, switch sides and close passed')
} finally {
  await browser.close()
}
