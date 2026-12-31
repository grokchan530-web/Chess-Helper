const supported =
  /^https:\/\/(?:www\.)?chess\.com\/(?:[a-z]{2}(?:-[a-zA-Z]{2})?\/)?(?:play\/(?:computer|bots)|game|analysis)(?:[/?#]|$)/

export async function toggleBoardHint(tab, level, preferences) {
  if (!supported.test(tab?.url)) return false
  const target = { tabId: tab.id }
  const [{ result }] = await chrome.scripting.executeScript({
    target,
    func: toggleOverlay,
    args: [
      {
        src: chrome.runtime.getURL('arrow.html'),
        level,
        preferences,
        pattern: supported.source,
      },
    ],
  })
  if (result === 'enabled') {
    // Only the page world can access the board's JS game object.
    // The overlay can also infer the position from visible pieces.
    await chrome.scripting
      .executeScript({
        target,
        world: 'MAIN',
        func: watchPosition,
        args: [supported.source],
      })
      .catch(() => {})
  }
  return result === 'enabled' || result === 'disabled'
}

// Injected in the page world. Expose only the position, never a game control.
export function watchPosition(pattern) {
  const allowed = new RegExp(pattern)
  // End any older reader before subscribing to this position.
  window.dispatchEvent(new Event('chess-helper:stop'))
  let previous
  function read() {
    if (!allowed.test(location.href)) return stop()
    const board = document.querySelector(
      'wc-chess-board, chess-board, #board-play-computer',
    )
    let fen
    try {
      fen =
        board?.game?.getFEN?.() ||
        board?.game?.getFen?.() ||
        board?.getAttribute('fen') ||
        board?.getAttribute('data-fen')
    } catch {
      /* Board is being replaced. */
    }
    if (
      typeof fen !== 'string' ||
      fen.length > 120 ||
      fen.trim().split(/\s+/).length !== 6
    )
      fen = ''
    if (previous !== fen) {
      previous = fen
      window.dispatchEvent(
        new CustomEvent('chess-helper:position', { detail: fen }),
      )
    }
  }
  function stop() {
    clearInterval(timer)
    window.removeEventListener('chess-helper:stop', stop)
  }
  const timer = setInterval(read, 180)
  window.addEventListener('chess-helper:stop', stop)
  read()
}

// Injected in the extension's isolated world. The transparent frame runs
// Stockfish under the extension CSP and never intercepts board interactions.
export function toggleOverlay({ src, level, pattern, preferences = {} }) {
  const allowed = new RegExp(pattern)
  if (!allowed.test(location.href)) return
  // Isolated worlds do not share globals across extension copies or reloads.
  // Stop other controllers first, then clear any orphaned frames in the DOM.
  const wasActive = !!globalThis.chessHelperStop
  window.dispatchEvent(new Event('chess-helper:clear-overlay'))
  for (const old of document.querySelectorAll(
    'iframe[data-chess-helper-hint], iframe[aria-hidden="true"][src$="/arrow.html"]',
  )) {
    if (old.hasAttribute('data-chess-helper-hint') || old.src === src)
      old.remove()
  }
  if (wasActive) return 'disabled'
  const origin = new URL(src).origin
  const frame = document.createElement('iframe')
  frame.dataset.chessHelperHint = ''
  frame.src = src
  frame.tabIndex = -1
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText =
    'all:initial;position:fixed;pointer-events:none;z-index:2147483646;border:0;background:transparent;display:none'
  let ready = false,
    previous,
    fen = '',
    current,
    missingSince
  // Hide only board labels, leaving clocks, pieces and move input alone.
  const privacy = document.createElement('style')
  privacy.textContent = `
      :is(.player-component, .board-layout-player, [data-cy="player-component"])
      :is(.user-username-component, .user-tagline-username, [data-cy="user-username"], a[href*="/member/"]) {
        visibility: hidden !important;
      }`
  if (preferences.mask) document.head.append(privacy)

  // Apply the on-page controls without making the player toggle hints again.
  const changes = globalThis.chrome?.storage?.onChanged
  function applySettings(changed, area) {
    if (area !== 'local') return
    if (changed.mask) {
      if (changed.mask.newValue) document.head.append(privacy)
      else privacy.remove()
    }
    if (!changed.level && !changed.depth && !changed.highlights) return
    if (changed.level) level = changed.level.newValue
    if (changed.depth) preferences.depth = changed.depth.newValue
    if (changed.highlights) preferences.highlights = changed.highlights.newValue
    previous = undefined
    update()
  }
  changes?.addListener(applySettings)
  const started = Date.now()
  function clearOverlay() {
    stop()
  }
  function stop(message) {
    window.removeEventListener('chess-helper:clear-overlay', clearOverlay)
    clearInterval(timer)
    changes?.removeListener(applySettings)
    window.removeEventListener('message', onMessage)
    window.removeEventListener('chess-helper:position', onPosition)
    window.removeEventListener('scroll', align, true)
    window.removeEventListener('resize', align)
    window.dispatchEvent(new Event('chess-helper:stop'))
    frame.remove()
    privacy.remove()
    delete globalThis.chessHelperStop
    if (message) {
      const notice = document.createElement('div')
      notice.style.cssText =
        'position:fixed;top:15px;right:15px;padding:12px;background:#1b1c23;color:white;border-radius:10px;font:14px sans-serif;z-index:2147483647;pointer-events:none'
      notice.textContent = message
      document.body.append(notice)
      setTimeout(() => notice.remove(), 4000)
    }
  }
  function align() {
    if (!current?.isConnected) return
    const { x, y, width, height } = current.getBoundingClientRect()
    Object.assign(frame.style, {
      left: x + 'px',
      top: y + 'px',
      width: width + 'px',
      height: height + 'px',
    })
  }
  function onMessage(event) {
    if (event.source !== frame.contentWindow || event.origin !== origin) return
    if (event.data === 'hint-ready') {
      ready = true
      update()
    }
    if (event.data === 'hint-error')
      stop('Chess Helper could not start the engine. Click to retry.')
  }
  function onPosition(event) {
    if (typeof event.detail !== 'string' || event.detail.length > 120) return
    fen = event.detail
    update()
  }
  // Fallback for boards that expose only piece classes and last-move highlights.
  let rights = ''
  function visiblePosition(board, flipped) {
    const root = board.shadowRoot || board
    const rows = Array.from({ length: 8 }, () => Array(8).fill('1'))
    for (const piece of root.querySelectorAll('.piece')) {
      const square = piece
        .getAttribute('class')
        .match(/\bsquare-([1-8])([1-8])\b/)
      const unit = piece.getAttribute('class').match(/\b([wb])([pnbrqk])\b/)
      if (!square || !unit) continue
      rows[8 - square[2]][square[1] - 1] =
        unit[1] === 'w' ? unit[2].toUpperCase() : unit[2]
    }
    const placement = rows
      .map((row) => row.join('').replace(/1+/g, (s) => s.length))
      .join('/')
    if (!placement.includes('K') || !placement.includes('k')) return ''
    const start = placement === 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'
    // Only keep rights we observed. Returning a king or rook cannot restore them.
    if (start) rights = 'KQkq'
    const home = {
      K: rows[7][4] === 'K' && rows[7][7] === 'R',
      Q: rows[7][4] === 'K' && rows[7][0] === 'R',
      k: rows[0][4] === 'k' && rows[0][7] === 'r',
      q: rows[0][4] === 'k' && rows[0][0] === 'r',
    }
    rights = [...rights].filter((right) => home[right]).join('')
    let ep = '-'
    let turn = start ? 'w' : flipped ? 'b' : 'w'
    const highlights = root.querySelectorAll('.highlight')
    if (!start && highlights.length === 2) {
      const squares = new Set()
      for (const el of highlights) {
        const sq = el.getAttribute('class').match(/\bsquare-([1-8])([1-8])\b/)
        if (!sq) continue
        squares.add(sq[1] + sq[2])
        const moved = rows[8 - sq[2]][sq[1] - 1]
        if (moved !== '1') turn = moved === moved.toLowerCase() ? 'w' : 'b'
      }
      // A double pawn push is the only move that can set an en passant target.
      for (const [file, rank] of squares) {
        const col = Number(file) - 1
        const pawn = rows[8 - rank][col]
        if (
          pawn === 'P' &&
          rank === '4' &&
          squares.has(file + '2') &&
          rows[6][col] === '1'
        )
          ep = 'abcdefgh'[col] + '3'
        if (
          pawn === 'p' &&
          rank === '5' &&
          squares.has(file + '7') &&
          rows[1][col] === '1'
        )
          ep = 'abcdefgh'[col] + '6'
      }
    }
    return [placement, turn, rights || '-', ep, 0, 1].join(' ')
  }
  function update() {
    if (!allowed.test(location.href) || !frame.isConnected) return stop()
    if (!ready) {
      if (Date.now() - started > 8000)
        stop(
          'Chess Helper could not load. Check extension access to Chess.com.',
        )
      return
    }
    const board = document.querySelector(
      'wc-chess-board, chess-board, #board-play-computer',
    )
    if (!board) {
      missingSince ??= Date.now()
      frame.style.display = 'none'
      if (Date.now() - missingSince > 12000)
        stop('Open a chessboard, then click Chess Helper.')
      return
    }
    if (board !== current) rights = ''
    current = board
    align()
    const flipped =
      board.classList.contains('flipped') ||
      board.getAttribute('orientation') === 'black'
    if (fen) rights = fen.split(' ')[2].replace('-', '')
    const position = fen || visiblePosition(board, flipped)
    if (position) missingSince = undefined
    else missingSince ??= Date.now()
    const analysis = location.pathname.split('/').includes('analysis')
    const waiting = !analysis && position.split(' ')[1] !== (flipped ? 'b' : 'w')
    frame.style.display = !position || waiting ? 'none' : 'block'
    const key = position + flipped + waiting
    if (key !== previous) {
      previous = key
      frame.contentWindow.postMessage(
        {
          fen: waiting ? '' : position,
          flipped,
          level,
          depth: preferences.depth,
          highlights: preferences.highlights,
        },
        origin,
      )
    }
    if (!position && Date.now() - missingSince > 12000)
      stop('Chess Helper could not read this board.')
  }
  globalThis.chessHelperStop = stop
  window.addEventListener('chess-helper:clear-overlay', clearOverlay)
  window.addEventListener('message', onMessage)
  window.addEventListener('chess-helper:position', onPosition)
  window.addEventListener('scroll', align, true)
  window.addEventListener('resize', align)
  const timer = setInterval(update, 200)
  document.body.append(frame)
  return 'enabled'
}
