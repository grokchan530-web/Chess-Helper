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
  tab.on('pageerror', (err) => console.log('Error', err.message))
  tab.on('console', (msg) => {
    if (msg.type() === 'error') console.log('Console', msg.text().slice(0, 200))
  })
  tab.on('framenavigated', (frame) => {
    if (process.env.SCREENSHOT) console.log('Frame', frame.url())
  })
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
  // Reloading an unpacked extension can leave its old frame in the page.
  await tab.evaluate((id) => {
    const stale = document.createElement('iframe')
    stale.src = 'chrome-extension://' + id + '/arrow.html'
    stale.setAttribute('aria-hidden', 'true')
    document.body.append(stale)
  }, id)
  const opened = []
  browser.on('page', (p) => opened.push(p))
  const arrow = tab
    .frameLocator('iframe[data-chess-helper-hint]')
    .locator('#hint')
  for (const path of [
    '/play/computer',
    '/ru/play/computer',
    '/game/',
    '/game/live/123',
    '/analysis',
  ]) {
    const address = new URL(path, url).href
    if (tab.url() !== address) await tab.goto(address)
    await click()
    await arrow.waitFor({ state: 'visible', timeout: 13000 })
    assert.equal(await tab.locator('iframe').count(), 1)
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
  // The protocol can click a toolbar action but cannot pick a native menu item.
  // Exercise the same privileged injection in Brave using the activeTab grant.
  const options = async () =>
    worker.evaluate(async () => {
      const [active] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      })
      if (!chrome.contextMenus.onClicked.hasListeners())
        throw Error('Missing Options listener')
      if (
        chrome.runtime.getManifest().options_page ||
        chrome.runtime.getManifest().options_ui
      )
        throw Error('Browser navigation registered for settings')
      await chrome.scripting.executeScript({
        target: { tabId: active.id },
        files: ['panel.js'],
      })
    })
  const panel = tab.frameLocator('iframe[title="Chess Helper options"]')
  const boardArrow = tab.frameLocator('iframe[aria-hidden="true"]')
  await click()
  await boardArrow
    .locator('#hint')
    .waitFor({ state: 'visible', timeout: 13000 })
  const address = tab.url()
  await options()
  await panel.locator('#level').waitFor({ timeout: 5000 })
  assert.equal(await panel.locator('iframe').count(), 0)
  assert.equal(await panel.locator('#board').count(), 0)
  await panel.locator('#level').selectOption('0')
  await panel.locator('[name=depth][value="8"]').check()
  await panel.locator('#highlights').uncheck()
  await panel.locator('#mask').check()
  await panel.getByText('Saved', { exact: true }).waitFor({ timeout: 4000 })
  if (process.env.SCREENSHOT) await tab.screenshot({ path: '/tmp/options.png' })
  await panel.locator('#done').click()
  await tab
    .locator('iframe[title="Chess Helper options"]')
    .waitFor({ state: 'detached', timeout: 3000 })
  await boardArrow
    .locator('#hint')
    .waitFor({ state: 'visible', timeout: 10000 })
  assert.equal(
    await boardArrow.locator('#squares').getAttribute('display'),
    'none',
  )
  await options()
  await panel.getByText('15s limit', { exact: true }).waitFor({ timeout: 4000 })
  assert.equal(await panel.locator('#level').inputValue(), '0')
  assert.equal(await panel.locator('[name=depth][value="8"]').isChecked(), true)
  assert.equal(await panel.locator('#mask').isChecked(), true)
  await panel.locator('#review').click()
  await panel
    .frameLocator('iframe')
    .locator('#play')
    .waitFor({ timeout: 10000 })
  await panel.locator('#back').click()
  await panel.locator('#close').click()
  await click()
  await tab.locator('iframe').waitFor({ state: 'detached', timeout: 4000 })
  assert.equal(tab.url(), address)
  assert.equal(opened.length, 0)
  console.log(
    'On-page settings, live arrow changes, persistence, optional practice and close passed',
  )
  for (const path of ['/variants', '/games']) {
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
    'Brave toolbar turned arrows on and off on 5 supported pages and showed a badge on 2 unsupported pages. No popup, new tab or navigation.',
  )
} finally {
  await browser.close()
}
