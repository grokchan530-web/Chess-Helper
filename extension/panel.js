// Run only after an explicit Options action in the active Chess.com tab.
;(() => {
  if (!/^https:\/\/(www\.)?chess\.com\//.test(location.href)) return
  if (globalThis.closeChessOptions) {
    globalThis.closeChessOptions()
    return
  }
  const frame = document.createElement('iframe')
  const src = chrome.runtime.getURL('options.html')
  const origin = new URL(src).origin
  const previous = document.activeElement
  frame.src = src
  frame.title = 'Chess Helper options'
  frame.style.cssText = `
    all:initial; position:fixed; display:block; top:14px; right:14px;
    z-index:2147483647; background:#191a21; border-radius:17px;
    box-shadow:0 10px 50px #090a1b66,0 0 0 1px #ffffff38;
    max-width:calc(100vw - 28px); max-height:calc(100dvh - 28px);`

  function resize(wide, height) {
    frame.style.width = wide ? '1120px' : '350px'
    frame.style.height = wide ? '900px' : height + 'px'
  }
  function close() {
    window.removeEventListener('message', onMessage)
    window.removeEventListener('keydown', onKey)
    frame.remove()
    delete globalThis.closeChessOptions
    previous?.focus?.({ preventScroll: true })
  }
  function onKey(event) {
    if (event.key === 'Escape') close()
  }
  function onMessage(event) {
    if (event.source !== frame.contentWindow || event.origin !== origin) return
    if (event.data === 'options-close') close()
    if (
      event.data?.type === 'options-size' &&
      Number.isFinite(event.data.height)
    )
      resize(event.data.wide, Math.min(650, Math.max(200, event.data.height)))
  }
  resize(false, 450)
  globalThis.closeChessOptions = close
  window.addEventListener('message', onMessage)
  window.addEventListener('keydown', onKey)
  document.body.append(frame)
})()
