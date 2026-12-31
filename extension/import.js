// The toolbar popup can always show a practice board, even on restricted URLs.
export async function getContext() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!/^https:\/\/(www\.)?chess\.com\//.test(tab?.url)) return {}
  const { pathname } = new URL(tab.url)
  const target = { tabId: tab.id }
  if (!/^\/analysis(?:\/|$)/.test(pathname)) {
    return { target, variants: /^\/variants(?:\/|$)/.test(pathname) }
  }
  try {
    const [frame] = await chrome.scripting.executeScript({
      target,
      world: 'MAIN',
      func: readPosition,
    })
    return { target, fen: frame.result || null }
  } catch {
    return { target, fen: null }
  }
}

// Recheck the page inside the tab in case it navigated after the click.
export function readPosition() {
  if (!/^https:\/\/(www\.)?chess\.com\/analysis(?:[/?#]|$)/.test(location.href))
    return
  const board = document.querySelector('wc-chess-board, chess-board')
  const fen = board?.game?.getFEN?.() || board?.getAttribute('fen')
  if (typeof fen === 'string' && fen.length <= 120) return fen
}

// Runs in an isolated content-script world. Only pin on explicit request.
// Wait for the extension frame before closing the toolbar popup.
export function pinPanel(src) {
  if (!/^https:\/\/(www\.)?chess\.com\//.test(location.href)) return false
  globalThis.chessHelperDismiss?.()
  const host = document.createElement('div')
  const frame = document.createElement('iframe')
  frame.title = 'Chess Helper practice panel'
  frame.src = src
  host.style.cssText = `
    all: initial; position: fixed; top: 12px; right: 12px; z-index: 2147483647;
    width: min(390px, 100vw - 24px); height: min(950px, 100dvh - 24px);
    border-radius: 16px; overflow: hidden; background: #101115;
    box-shadow: 0 12px 50px #09092266, 0 0 0 1px #ffffff38;`
  frame.style.cssText = 'display:block;border:0;width:100%;height:100%'
  host.attachShadow({ mode: 'closed' }).append(frame)
  return new Promise((resolve) => {
    function dismiss() {
      clearTimeout(timeout)
      window.removeEventListener('message', receive)
      host.remove()
      delete globalThis.chessHelperDismiss
      resolve(false)
    }
    function receive(event) {
      if (
        event.source !== frame.contentWindow ||
        event.origin !== new URL(src).origin
      )
        return
      switch (event.data) {
        case 'chess-helper:ready':
          clearTimeout(timeout)
          resolve(true)
          break
        case 'chess-helper:close':
          dismiss()
          break
        case 'chess-helper:side':
          const right = host.style.right === '12px'
          host.style.left = right ? '12px' : 'auto'
          host.style.right = right ? 'auto' : '12px'
      }
    }
    const timeout = setTimeout(dismiss, 5000)
    globalThis.chessHelperDismiss = dismiss
    window.addEventListener('message', receive)
    document.documentElement.append(host)
  })
}
