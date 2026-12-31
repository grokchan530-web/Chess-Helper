import assert from 'node:assert/strict'
import { launch } from './launch.mjs'
import { levels } from '../extension/analysis.js'
const { browser, page, url } = await launch()
const errors = []
page.on('pageerror', (err) => errors.push(err))
const click = (selector) => page.click(selector, { timeout: 3000 })
const square = (sq) => click('[data-square="' + sq + '"]')
const text = (selector) => page.locator(selector).innerText({ timeout: 3000 })
const fen = async (value) => {
  await click('#import')
  await page.fill('#fen', value)
  await click('#form .primary')
}
try {
  await page.goto(url)
  for (const [i, level] of levels.entries()) {
    await click('#levels button:nth-child(' + (i + 1) + ')')
    await page.waitForSelector('#play', { timeout: level.ms + 6000 })
    assert.equal(await page.locator('.line').count(), 3)
    assert.equal(await page.locator('#overlay g').count(), 1)
    assert.ok(await text('.reply .san'))
    console.log(
      level.name,
      await text('#depth'),
      await text('#play'),
      await text('.reply .san'),
    )
  }
  await click('#levels button:first-child')
  await click('.line[data-index="1"]')
  assert.equal(await page.locator('#overlay g').count(), 1)
  await click('#arrows')
  assert.equal(await page.locator('#overlay g').count(), 0)
  await click('#arrows')
  assert.equal(await page.locator('#overlay g').count(), 1)
  const move = await text('.suggested .san')
  await click('#play')
  assert.match(await text('#turn'), /Black/)
  await click('#back')
  assert.match(await text('#turn'), /White/)
  await click('#next')
  assert.equal(await text('#moves button'), move)
  await click('#first')
  await square('e2')
  await square('e4')
  await square('e7')
  await square('e5')
  assert.equal(await text('#counter'), '2 / 2')
  await click('#flip')
  assert.equal(
    await page.locator('#board button').first().getAttribute('data-square'),
    'h1',
  )
  await fen('bad fen')
  assert.match(await text('#error'), /Invalid/)
  await click('#load .close')
  await fen('7k/P7/8/8/8/8/8/7K w - - 0 1')
  await square('a7')
  await square('a8')
  await click('[aria-label="queen"]')
  assert.equal(await text('#moves button'), 'a8=Q+')
  await fen('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1')
  assert.match(await text('#turn'), /Checkmate/)
  await page.goto(
    url + '/#' + encodeURIComponent('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1'),
  )
  await page.reload()
  assert.match(await text('#turn'), /Checkmate/)
  await click('#new')
  for (const width of [390, 1024, 1366]) {
    await page.setViewportSize({ width, height: 768 })
    await page.waitForSelector('#play')
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      'layout overflow ' + width,
    )
  }
  assert.deepEqual(errors, [])
  console.log('Board and engine smoke checks passed')
} finally {
  await browser.close()
}
