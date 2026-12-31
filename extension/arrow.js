import { analyze, levels, parsePosition, searchSettings } from './analysis.js'

const hint = document.getElementById('hint')
let cancel, pending

function draw({ from, to }, flipped, highlights) {
  const xy = (sq) => {
    const x = sq.charCodeAt(0) - 97,
      y = 8 - Number(sq[1])
    return flipped ? [7 - x, 7 - y] : [x, y]
  }
  const [x, y] = xy(from),
    [a, b] = xy(to)
  const angle = (Math.atan2(b - y, a - x) * 180) / Math.PI
  const end = Math.hypot(a - x, b - y) * 100 - 15
  hint.setAttribute(
    'transform',
    `translate(${x * 100 + 50},${y * 100 + 50}) rotate(${angle})`,
  )
  const squares = document.getElementById('squares')
  squares.setAttribute('display', highlights ? 'inline' : 'none')
  squares.setAttribute('transform', `rotate(${-angle})`)
  document
    .getElementById('origin')
    .setAttribute('transform', 'translate(-50,-50)')
  document
    .getElementById('destination')
    .setAttribute(
      'transform',
      `translate(${(a - x) * 100 - 50},${(b - y) * 100 - 50})`,
    )
  document.getElementById('shaft').setAttribute('d', `M18 0H${end - 12}`)
  document
    .getElementById('head')
    .setAttribute('transform', `translate(${end},0)`)
  hint.setAttribute('visibility', 'visible')
}

window.addEventListener('message', (event) => {
  if (
    event.source !== parent ||
    !/^https:\/\/(www\.)?chess\.com$/.test(event.origin)
  )
    return
  const { fen, level, flipped, depth, highlights } = event.data || {}
  if (
    typeof fen !== 'string' ||
    fen.length > 120 ||
    !Number.isInteger(level) ||
    !levels[level]
  )
    return
  cancel?.()
  clearTimeout(pending)
  hint.setAttribute('visibility', 'hidden')
  if (!fen) return
  // Let piece animations settle and discard superseded positions.
  pending = setTimeout(() => {
    let game
    try {
      game = parsePosition(fen)
    } catch {
      return
    }
    if (game.isGameOver()) return
    cancel = analyze(
      game.fen(),
      { ...searchSettings(levels[level], depth), singleHint: true },
      () => {},
      (lines) => draw(lines[0].moves[0], flipped, highlights),
      () => parent.postMessage('hint-error', event.origin),
    )
  }, 100)
})
parent.postMessage('hint-ready', '*')
