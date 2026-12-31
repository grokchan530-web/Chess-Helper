import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname } from 'node:path'

export async function launch() {
  const manifest = JSON.parse(readFileSync('extension/manifest.json'))
  const mime = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.svg': 'image/svg+xml',
    '.wasm': 'application/wasm',
    '.woff2': 'font/woff2',
    '.png': 'image/png',
  }
  const server = createServer((req, res) => {
    const path = req.url === '/' ? '/index.html' : req.url.split('?')[0]
    if (!/^\/(vendor\/)?[\w.-]+$/.test(path) || !mime[extname(path)])
      return res.writeHead(404).end()
    try {
      const file = readFileSync('extension' + path)
      res
        .writeHead(200, {
          'Content-Type': mime[extname(path)],
          'Content-Security-Policy':
            manifest.content_security_policy.extension_pages,
        })
        .end(file)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  })
  browser.on('disconnected', () => server.close())
  const page = await browser.newPage({ viewport: { width: 1366, height: 840 } })
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text())
  })
  page.on('pageerror', (err) => console.error(err))
  return { browser, page, url: 'http://127.0.0.1:' + server.address().port }
}
