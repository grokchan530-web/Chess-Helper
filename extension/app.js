import { Chess } from './vendor/chess.js'
import {
  levels,
  analyze,
  parsePosition,
  loadReview,
  searchSettings,
} from './analysis.js'
import { icon, piece } from './icons.js'
import { getContext, pinPanel } from './import.js'
import { toggleBoardHint } from './hints.js'

const $ = (id) => document.getElementById(id)
for (const el of document.querySelectorAll('[data-icon]'))
  el.outerHTML = icon(el.dataset.icon)
const names = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
}
const files = 'abcdefgh'
const levelIcons = ['pawn', 'knight', 'bishop', 'rook', 'crown']
let reviewing = false
let level = levels[1]
try {
  level = levels[Number(localStorage.level)] || level
  $('searchDepth').value = localStorage.searchDepth || '0'
  $('highlights').checked = localStorage.highlights !== 'false'
  $('mask').checked = localStorage.mask === 'true'
} catch {
  // A browser may disable storage in embedded panels.
}
let game = new Chess(),
  history = [],
  cursor = 0
let selected,
  flipped = false,
  lines = [],
  active = 0,
  cancel,
  toastTimer

function notify(message) {
  $('toast').textContent = message
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => ($('toast').textContent = ''), 3000)
}

function coordinate(square) {
  const x = files.indexOf(square[0]),
    y = 8 - Number(square[1])
  return flipped ? [7 - x, 7 - y] : [x, y]
}

function arrow(move, color, width) {
  const [x, y] = coordinate(move.from)
  const [a, b] = coordinate(move.to)
  const length = Math.hypot(a - x, b - y) * 100 - 14
  const angle = (Math.atan2(b - y, a - x) * 180) / Math.PI
  return `<g transform="translate(${x * 100 + 50},${y * 100 + 50}) rotate(${angle})" opacity=".91">
    <path d="M0 0H${length - 19}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>
    <path d="M${length} 0l-37 -25v50z" fill="${color}"/></g>`
}

function reviewArrow(move) {
  const highlights = [move.from, move.to].map((sq) => {
    const [x, y] = coordinate(sq)
    return `<rect x="${100 * x}" y="${100 * y}" width="100" height="100" fill="#35d990" opacity=".27"/>`
  })
  return (
    ($('highlights').checked ? highlights.join('') : '') +
    arrow(move, '#139761', 10)
  )
}

function drawArrows() {
  const [move, reply] = lines[active]?.moves || []
  $('overlay').innerHTML =
    !move || selected || $('arrows').ariaPressed === 'false'
      ? ''
      : reviewing
        ? reviewArrow(move)
        : arrow(move, '#6743ea', 17) +
          (reply ? arrow(reply, '#ed8622', 13) : '')
}

function drawBoard() {
  const targets = selected
    ? game.moves({ square: selected, verbose: true })
    : []
  const last = history[cursor - 1]
  let html = ''
  for (let i = 0; i < 64; i++) {
    const col = i % 8,
      row = Math.floor(i / 8)
    const sq = files[flipped ? 7 - col : col] + (flipped ? 1 + row : 8 - row)
    const p = game.get(sq)
    const label = p
      ? (p.color === 'w' ? 'White ' : 'Black ') + names[p.type] + ' ' + sq
      : sq
    const classes = [(row + col) % 2 ? 'dark' : 'light']
    if (sq === selected) classes.push('selected')
    else if (sq === last?.from || sq === last?.to) classes.push('previous')
    if (targets.some((m) => m.to === sq)) classes.push(p ? 'capture' : 'target')
    if (p?.type === 'k' && p.color === game.turn() && game.inCheck())
      classes.push('check')
    html += `<button data-square="${sq}" class="${classes.join(' ')}" aria-label="${label}">
      ${col === 0 ? '<b>' + sq[1] + '</b>' : ''}${row === 7 ? '<em>' + sq[0] + '</em>' : ''}${p ? piece(p) : ''}</button>`
  }
  $('board').innerHTML = html
  drawArrows()
}

function play(move) {
  reviewing = false
  const result = game.move({
    from: move.from,
    to: move.to,
    promotion: move.promotion,
  })
  history.splice(cursor, history.length - cursor, result)
  cursor++
  update()
}

function choose(sq) {
  if (game.isGameOver()) return
  const options = selected
    ? game.moves({ square: selected, verbose: true }).filter((m) => m.to === sq)
    : []
  if (options.length === 1) return play(options[0])
  if (options.length > 1) {
    const holder = $('promote').querySelector('div')
    holder.innerHTML = options
      .map(
        (m) =>
          `<button aria-label="${names[m.promotion]}">${piece({ color: m.color, type: m.promotion })}</button>`,
      )
      .join('')
    Array.from(holder.children).forEach(
      (btn, i) =>
        (btn.onclick = () => {
          $('promote').close()
          play(options[i])
        }),
    )
    return $('promote').showModal()
  }
  selected = sq !== selected && game.get(sq)?.color === game.turn() ? sq : null
  drawBoard()
}
$('board').onclick = (e) => {
  const square = e.target.closest('button')?.dataset.square
  if (square) choose(square)
}

function go(index) {
  if (index < 0 || index > history.length || cursor === index) return
  while (cursor > index) {
    game.undo()
    cursor--
  }
  while (cursor < index) game.move(history[cursor++])
  update()
}
$('first').onclick = () => go(0)
$('back').onclick = () => go(cursor - 1)
$('next').onclick = () => go(cursor + 1)
$('last').onclick = () => go(history.length)
document.onkeydown = (e) => {
  if (
    document.querySelector('dialog[open]') ||
    e.target.matches('select,input')
  )
    return
  if (e.key === 'ArrowLeft') go(cursor - 1)
  if (e.key === 'ArrowRight') go(cursor + 1)
}
$('arrows').onclick = () => {
  $('arrows').ariaPressed = String($('arrows').ariaPressed !== 'true')
  drawArrows()
}
$('flip').onclick = () => {
  flipped = !flipped
  drawBoard()
}
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(game.fen())
    notify('FEN copied')
  } catch {
    showImport()
    $('fen').value = game.fen()
    $('fen').select()
  }
}

function showHistory() {
  $('back').disabled = $('first').disabled = !cursor
  $('next').disabled = $('last').disabled = cursor === history.length
  $('counter').textContent = cursor + ' / ' + history.length
  $('moves').innerHTML =
    history
      .map((move, i) => {
        const number = move.before.split(' ')[5]
        const prefix =
          move.color === 'w' ? number + '.' : i === 0 ? number + '…' : ''
        return `${prefix ? '<span>' + prefix + '</span>' : ''}<button class="${cursor === i + 1 ? 'current' : ''}" data-ply="${i + 1}">${move.san}</button>`
      })
      .join('') || '<span>Play a move to start your history.</span>'
  const current = $('moves').querySelector('.current')
  if (current) $('moves').scrollTop = current.offsetTop
}
$('moves').onclick = (e) => {
  if (e.target.dataset.ply) go(Number(e.target.dataset.ply))
}

function score(line) {
  if (line.value == null) return ''
  const value = line.value * (game.turn() === 'w' ? 1 : -1)
  if (line.unit === 'mate')
    return (value < 0 ? '−' : '') + 'M' + Math.abs(value)
  return (value > 0 ? '+' : '') + (value / 100).toFixed(2)
}

function suggestion(move, title, kind) {
  if (!move) return ''
  return `<div class="suggestion ${kind}">
    <div class="label">${title}</div>
    <div class="san">${piece(move)}${move.san}</div>
    <div class="squares">${move.from} ${icon('right')} ${move.to}</div>
  </div>`
}
function showAnalysis() {
  const [move, reply] = lines[active].moves
  if (reviewing && history[cursor]) {
    const played = history[cursor].san
    const best = lines[0].moves[0].san
    $('comparison').textContent =
      played === best
        ? 'Played ' + played + ' · Top choice'
        : 'Played ' + played + ' · Engine prefers ' + best
  }
  $('analysis').innerHTML = `<div class="pair">
    ${suggestion(move, 'Suggested move', 'suggested')}
    ${suggestion(reply, 'Likely reply', 'reply') || '<div class="suggestion reply">' + (move.san.endsWith('#') ? 'Checkmate' : 'No reply shown') + '</div>'}
    </div>
    <button id="play" class="primary">${icon('play')}Play ${move.san}</button>
    <div class="sub">Candidate lines <span title="Positive scores favor White">White eval</span></div>
    ${lines
      .map(
        (
          l,
          i,
        ) => `<button class="line" aria-pressed="${active === i}" data-index="${i}">
      <small>${i + 1}</small>${l.moves.map((m) => '<span>' + m.san + '</span>').join('')}<b>${score(l)}</b></button>`,
      )
      .join('')}`
  $('play').onclick = () => play(move)
  for (const btn of document.querySelectorAll('.line'))
    btn.onclick = () => {
      active = Number(btn.dataset.index)
      showAnalysis()
    }
  drawArrows()
}

function ending() {
  if (game.isCheckmate())
    return 'Checkmate · ' + (game.turn() === 'w' ? 'Black' : 'White') + ' wins'
  if (game.isStalemate()) return 'Draw · Stalemate'
  if (game.isThreefoldRepetition()) return 'Draw · Threefold repetition'
  if (game.isInsufficientMaterial()) return 'Draw · Insufficient material'
  if (game.isDrawByFiftyMoves()) return 'Draw · Fifty-move rule'
}

function update() {
  cancel?.()
  selected = null
  lines = []
  active = 0
  drawBoard()
  showHistory()
  $('comparison').hidden = !reviewing
  $('comparison').textContent = history[cursor]
    ? 'Played ' + history[cursor].san + ' · Analyzing…'
    : 'End of game'
  const end = ending()
  $('turn').className = game.turn()
  $('turn').textContent =
    end ||
    (game.turn() === 'w' ? 'White' : 'Black') +
      ' to move' +
      (game.inCheck() ? ' · Check' : '')
  $('depth').textContent = ''
  if (end) {
    $('analysis').innerHTML =
      `<div class="status">${icon('crown')}${end}<button id="restart">New board</button></div>`
    $('restart').onclick = () => $('new').click()
    return
  }
  $('analysis').innerHTML =
    '<div class="status"><div class="spinner"></div>Thinking…</div>'
  cancel = analyze(
    game.fen(),
    searchSettings(
      reviewing ? { ...level, skill: 20 } : level,
      Number($('searchDepth').value),
    ),
    (depth) => ($('depth').textContent = 'Depth ' + depth),
    (results) => {
      lines = results
      showAnalysis()
    },
    () => {
      $('analysis').innerHTML =
        '<div class="status">Engine unavailable<button id="retry">Try again</button></div>'
      $('retry').onclick = update
    },
  )
}
$('levels').innerHTML = levels
  .map(
    (l, i) =>
      `<button title="${l.name} · ${l.ms / 1000}s" aria-label="${l.name}">${icon(levelIcons[i])}<span>${l.name}</span></button>`,
  )
  .join('')
function showLevel() {
  $('time').innerHTML =
    icon('clock') +
    (Number($('searchDepth').value) ? '15s limit' : level.ms / 1000 + 's')
  Array.from($('levels').children).forEach((btn, i) => {
    btn.ariaPressed = String(levels[i] === level)
    btn.onclick = () => {
      level = levels[i]
      try {
        localStorage.level = i
      } catch {
        // Keep this selection for the current panel.
      }
      showLevel()
      update()
    }
  })
}
function reset(position, viewFlipped = position.turn() === 'b') {
  reviewing = false
  game = position
  history = []
  cursor = 0
  flipped = viewFlipped
  update()
}
function showImport(message) {
  $('error').textContent = message || ''
  $('fen').value = ''
  $('load').showModal()
  $('fen').focus()
}
for (const key of ['searchDepth', 'highlights', 'mask']) {
  $(key).onchange = () => {
    try {
      localStorage[key] = key === 'searchDepth' ? $(key).value : $(key).checked
    } catch {
      notify('Could not save setting')
    }
    if (key === 'searchDepth') {
      showLevel()
      update()
    } else drawArrows()
  }
}
$('review').onclick = () => {
  $('reviewError').textContent = ''
  $('reviewDialog').showModal()
  $('pgn').focus()
}
$('reviewForm').onsubmit = (event) => {
  event.preventDefault()
  let review
  try {
    review = loadReview($('pgn').value)
  } catch {
    $('reviewError').textContent =
      'Paste a complete standard game including its final result.'
    return
  }
  $('reviewDialog').close()
  game = review.position
  history = review.moves
  cursor = 0
  flipped = false
  reviewing = true
  update()
}
$('new').onclick = () => reset(new Chess())
$('import').onclick = () => showImport()
for (const btn of document.querySelectorAll('.close'))
  btn.onclick = () => btn.closest('dialog').close()
$('form').onsubmit = (e) => {
  e.preventDefault()
  let position
  try {
    position = parsePosition($('fen').value)
  } catch {
    $('error').textContent =
      'Invalid position. Paste a complete six-field FEN for standard chess.'
    return
  }
  $('load').close()
  reset(position)
}
async function start() {
  const panel = window !== window.top
  const popup = !panel && location.search === '?popup'
  const params = new URLSearchParams(location.search)
  let fen
  if (
    popup &&
    (await toggleBoardHint(levels.indexOf(level), {
      depth: Number($('searchDepth').value),
      highlights: $('highlights').checked,
      mask: $('mask').checked,
    }))
  ) {
    window.close()
    return
  }
  document.body.hidden = false
  if (popup || panel) {
    document.body.classList.add('compact', panel ? 'pinned' : 'popup')
    $('dismiss').hidden = false
    $('mode').textContent = 'Standard practice'
  }
  if (panel) {
    if (params.has('level'))
      level = levels[Number(params.get('level'))] || level
    $('dismiss').onclick = () => parent.postMessage('chess-helper:close', '*')
    $('side').hidden = false
    $('side').onclick = () => parent.postMessage('chess-helper:side', '*')
  } else if (popup) {
    $('dismiss').onclick = () => window.close()
    const context = await getContext().catch(() => ({}))
    fen = context.fen
    if (context.variants)
      $('mode').textContent = 'Standard practice · Variants unsupported'
    if (context.target) {
      $('pin').hidden = false
      $('pin').onclick = async () => {
        $('pin').disabled = true
        try {
          const src = new URL(chrome.runtime.getURL('index.html'))
          src.searchParams.set('flipped', String(flipped))
          src.searchParams.set('level', String(levels.indexOf(level)))
          src.hash = encodeURIComponent(game.fen())
          const [frame] = await chrome.scripting.executeScript({
            target: context.target,
            func: pinPanel,
            args: [src.href],
          })
          if (frame.result) return window.close()
        } catch {
          // Keep the popup usable when the page disallows embedding.
        }
        $('pin').disabled = false
        notify('Unable to pin here. You can keep using this popup.')
      }
    }
  }
  if (location.hash || fen !== undefined) {
    try {
      game = parsePosition(fen || decodeURIComponent(location.hash.slice(1)))
      if (popup) $('mode').textContent = 'Chess.com Analysis'
    } catch {
      showImport(
        'Could not read the board automatically. Paste its FEN to continue.',
      )
    }
    if (location.hash) window.history.replaceState(null, '', location.pathname)
  }
  showLevel()
  reset(game, panel ? params.get('flipped') === 'true' : undefined)
  if (panel) parent.postMessage('chess-helper:ready', '*')
}
start()
