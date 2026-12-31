import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('right-click Options and the shortcut mount settings in the clicked Chess.com tab', async () => {
  const manifest = JSON.parse(readFileSync('extension/manifest.json'))
  assert.equal(manifest.options_page, undefined)
  assert.equal(manifest.options_ui, undefined)
  assert.equal(manifest.action.default_popup, undefined)
  assert.ok(manifest.permissions.includes('contextMenus'))
  const listeners = {}
  const listen = (key) => ({ addListener: (fn) => (listeners[key] = fn) })
  let menu
  const scripts = []
  globalThis.chrome = {
    runtime: { getManifest: () => manifest, onInstalled: listen('installed') },
    action: {
      onClicked: listen('toolbar'),
      setBadgeText: async () => {},
      setTitle: async () => {},
    },
    commands: { onCommand: listen('command') },
    contextMenus: {
      removeAll: async () => {},
      create: (options) => (menu = options),
      onClicked: listen('menu'),
    },
    scripting: { executeScript: async (script) => scripts.push(script) },
  }
  await import('../extension/background.js')
  await listeners.installed()
  assert.equal(menu.title, 'Options')
  assert.deepEqual(menu.contexts, ['action'])
  const tab = { id: 19, url: 'https://www.chess.com/play/computer' }
  await listeners.menu({ menuItemId: menu.id }, tab)
  await listeners.command('open-options', tab)
  await listeners.menu(
    { menuItemId: menu.id },
    { id: 20, url: 'https://chess.com.example.org/' },
  )
  const mount = { target: { tabId: 19 }, files: ['panel.js'] }
  assert.deepEqual(scripts, [mount, mount])
})
