import { chromium } from 'playwright-core'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Chromium derives an unpacked extension's ID from its canonical path.
const root = resolve(process.env.EXTENSION_DIR || 'extension')
const version = JSON.parse(readFileSync(root + '/manifest.json')).version
const id = createHash('sha256')
  .update(root, process.platform === 'win32' ? 'utf16le' : 'utf8')
  .digest('hex')
  .slice(0, 32)
  .replace(/./g, (n) => String.fromCharCode(97 + parseInt(n, 16)))
const browser = await chromium.launchPersistentContext('', {
  executablePath: process.env.CHROMIUM || 'brave-browser',
  ignoreDefaultArgs: ['--disable-extensions'],
  args: ['--disable-extensions-except=' + root, '--load-extension=' + root],
  timeout: 20000,
  viewport: { width: 1380, height: 940 },
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('chrome-extension://' + id + '/index.html')
  assert.equal(
    await page.evaluate(() => chrome.runtime.getManifest().version),
    version,
  )
  await page.selectOption('#searchDepth', '8')
  await page.check('#mask')
  await page.reload()
  assert.equal(await page.inputValue('#searchDepth'), '8')
  assert.equal(await page.isChecked('#mask'), true)
  await page.click('#review')
  await page.fill('#pgn', '1. e4 e5 *')
  await page.click('#reviewForm .primary')
  assert.match(await page.innerText('#reviewError'), /complete/)
  await page.fill('#pgn', '1. f3 e5 2. g4 Qh4# 0-1')
  await page.click('#reviewForm .primary')
  assert.equal(await page.innerText('#counter'), '0 / 4')
  await page.waitForSelector('#play', { timeout: 10000 })
  assert.match(await page.innerText('#comparison'), /Played f3/)
  assert.equal(await page.innerText('#depth'), 'Depth 8')
  assert.equal(await page.locator('#overlay rect').count(), 2)
  await page.uncheck('#highlights')
  assert.equal(await page.locator('#overlay rect').count(), 0)
  await page.check('#highlights')
  if (process.env.SCREENSHOT) await page.screenshot({ path: '/tmp/review.png' })
  await page.click('#last')
  assert.match(await page.innerText('#turn'), /Checkmate/)
  await page.click('#back')
  await page.waitForSelector('#play', { timeout: 10000 })
  assert.match(await page.innerText('#comparison'), /Qh4# · Top choice/)
  await page.click('#new')
  assert.equal(await page.locator('#comparison').isVisible(), false)
  assert.deepEqual(errors, [])
  console.log(
    'Unpacked extension',
    version,
    'passed settings, depth, PGN review and checkmate tests',
  )
} finally {
  await browser.close()
}
