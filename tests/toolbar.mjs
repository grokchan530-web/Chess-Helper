import { chromium } from 'playwright-core'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const root = resolve(process.env.EXTENSION_DIR || 'extension')
const id = createHash('sha256')
  .update(root, process.platform === 'win32' ? 'utf16le' : 'utf8')
  .digest('hex')
  .slice(0, 32)
  .replace(/./g, (n) => String.fromCharCode(97 + parseInt(n, 16)))
const browser = await chromium.launchPersistentContext('', {
  executablePath: process.env.CHROMIUM || 'brave-browser',
  ignoreDefaultArgs: ['--disable-extensions'],
  args: [
    '--disable-extensions-except=' + root,
    '--load-extension=' + root,
    '--enable-unsafe-extension-debugging',
  ],
  timeout: 20000,
})
try {
  const tab = await browser.newPage()
  const url = 'https://www.chess.com/play/computer'
  await tab.route('https://www.chess.com/**', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: `<wc-chess-board style="display:block;width:500px;height:500px"></wc-chess-board>
 <script>document.querySelector('wc-chess-board').game = {getFEN:()=> 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'}</script>`,
    }),
  )
  await tab.goto(url)
  await tab.bringToFront()
  const actions = await browser.browser().newBrowserCDPSession()
  const { targetInfos } = await actions.send('Target.getTargets', {
    filter: [{ type: 'tab' }],
  })
  const { targetId } = targetInfos.find((t) => t.url === url)
  const click = () => actions.send('Extensions.triggerAction', { id, targetId })
  const opened = []
  browser.on('page', (p) => opened.push(p))
  const arrow = tab.frameLocator('iframe').locator('#hint')
  for (const path of ['/play/computer', '/ru/play/computer', '/analysis']) {
    const address = new URL(path, url).href
    if (tab.url() !== address) await tab.goto(address)
    await click()
    await arrow.waitFor({ state: 'visible', timeout: 13000 })
    assert.equal(
      await tab.locator('iframe').getAttribute('src'),
      'chrome-extension://' + id + '/arrow.html',
    )
    await click()
    await tab.locator('iframe').waitFor({ state: 'detached', timeout: 4000 })
    assert.equal(tab.url(), address)
    assert.equal(opened.length, 0)
  }
  const worker = browser
    .serviceWorkers()
    .find((w) => w.url() === 'chrome-extension://' + id + '/background.js')
  assert.ok(worker)
  assert.equal(await worker.evaluate(() => chrome.action.getPopup({})), '')
  for (const path of ['/variants', '/game/live/123']) {
    const address = new URL(path, url).href
    await tab.goto(address)
    await click()
    await assert.doesNotReject(async () => {
      for (let i = 0; i < 30; i++) {
        const badge = await worker.evaluate(async () => {
          const [active] = await chrome.tabs.query({
            active: true,
            currentWindow: true,
          })
          return chrome.action.getBadgeText({ tabId: active.id })
        })
        if (badge === '!') return
        await tab.waitForTimeout(100)
      }
      throw Error('Expected unsupported-page badge')
    })
    assert.equal(await tab.locator('iframe').count(), 0)
    assert.equal(tab.url(), address)
    assert.equal(opened.length, 0)
  }
  console.log(
    'Brave toolbar turned arrows on and off on 3 supported pages and showed a badge on 2 unsupported pages. No popup, new tab or navigation.',
  )
} finally {
  await browser.close()
}
