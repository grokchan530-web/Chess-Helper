import { Chess, validateFen } from './vendor/chess.js'

export const levels = [
  { name: 'Noob', ms: 350, skill: 0 },
  { name: 'Advanced', ms: 900, skill: 5 },
  { name: 'Pro', ms: 1800, skill: 11 },
  { name: 'The Rooook', ms: 3500, skill: 16 },
  { name: 'Magnus Carlsen', ms: 6500, skill: 20 },
]

export function loadReview(text) {
  if (text.length > 100000) throw Error('Game too large')
  const game = new Chess()
  game.loadPgn(text.trim())
  if (
    !['1-0', '0-1', '1/2-1/2'].includes(game.getHeaders().Result) &&
    !game.isGameOver()
  )
    throw Error('Unfinished game')
  const moves = game.history({ verbose: true })
  if (!moves.length) throw Error('Missing moves')
  return { position: parsePosition(moves[0].before), moves }
}

// Each fixed depth is also bounded by a time limit on slower devices.
export function searchSettings(level, depth) {
  if (![8, 12, 16, 20].includes(depth)) return level
  return { ...level, depth, ms: 15000 }
}

export function parsePosition(text) {
  const fen = text.trim().replace(/\s+/g, ' ')
  const [board, turn, rights, ep, half, full] = fen.split(' ')
  if (
    fen.length > 120 ||
    !validateFen(fen).ok ||
    !/^(-|K?Q?k?q?)$/.test(rights) ||
    !/^\d{1,4}$/.test(half) ||
    !/^\d{1,6}$/.test(full)
  )
    throw Error('Invalid FEN')
  const game = new Chess(fen)
  const other = turn === 'w' ? 'b' : 'w'
  if (game.isAttacked(game.findPiece({ type: 'k', color: other })[0], turn))
    throw Error('Illegal check')
  for (const color of ['w', 'b']) {
    const pieces = board
      .replace(color === 'w' ? /[^A-Z]/g : /[^a-z]/g, '')
      .toLowerCase()
    if (pieces.length > 16 || pieces.split('p').length > 9)
      throw Error('Too many pieces')
    const row = color === 'w' ? '1' : '8'
    for (const [right, file] of color === 'w'
      ? [
          ['K', 'h'],
          ['Q', 'a'],
        ]
      : [
          ['k', 'h'],
          ['q', 'a'],
        ]) {
      if (!rights.includes(right)) continue
      for (const [square, type] of [
        ['e' + row, 'k'],
        [file + row, 'r'],
      ]) {
        const piece = game.get(square)
        if (piece?.type !== type || piece.color !== color)
          throw Error('Invalid castling rights')
      }
    }
  }
  if (ep !== '-') {
    const pawn = game.get(ep[0] + (turn === 'w' ? '5' : '4'))
    if (game.get(ep) || pawn?.type !== 'p' || pawn.color !== other)
      throw Error('Invalid en passant')
  }
  return game
}

export function asMove(uci) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }
}

export function describeLine(fen, line) {
  const game = new Chess(fen)
  const moves = []
  for (const uci of line.pv.slice(0, 4)) {
    try {
      moves.push(game.move(asMove(uci)))
    } catch {
      break
    }
  }
  return { ...line, moves }
}

export function parseInfo(message) {
  const match = message.match(
    /^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+) .*? pv (.+)/,
  )
  if (!match) return
  const [, depth, index, unit, value, pv] = match
  return {
    depth: +depth,
    index: +index,
    unit,
    value: +value,
    pv: pv.trim().split(/\s+/),
  }
}

// A dedicated worker per position prevents stale results after rapid board edits.
export function analyze(fen, level, onDepth, onResult, onError) {
  const worker = new Worker('vendor/stockfish.js')
  const lines = new Map()
  const cancel = () => {
    clearTimeout(timeout)
    worker.terminate()
  }
  const fail = () => {
    cancel()
    onError()
  }
  const timeout = setTimeout(fail, level.ms + 12000)
  worker.onerror = fail
  worker.onmessage = ({ data }) => {
    if (data === 'uciok') {
      // Practice needs alternatives. Full-strength board hints need just one line.
      const count = level.singleHint && level.skill === 20 ? 1 : 4
      worker.postMessage('setoption name MultiPV value ' + count)
      worker.postMessage('setoption name Skill Level value ' + level.skill)
      worker.postMessage('position fen ' + fen)
      worker.postMessage(
        'go movetime ' +
          level.ms +
          (level.depth ? ' depth ' + level.depth : ''),
      )
    }
    const info = parseInfo(data)
    if (info) {
      lines.set(info.index, info)
      if (info.index === 1) onDepth(info.depth)
    }
    if (!data.startsWith('bestmove ')) return
    cancel()
    const [, best, , ponder] = data.split(' ')
    const choices = [...lines.values()]
    const selected = choices.find((line) => line.pv[0] === best) ?? {
      pv: [best, ponder].filter(Boolean),
    }
    const unique = new Map()
    for (const line of [selected, ...choices]) {
      if (unique.has(line.pv[0])) continue
      const result = describeLine(fen, line)
      if (result.moves.length) unique.set(line.pv[0], result)
    }
    if (!unique.size) return onError()
    onResult([...unique.values()].slice(0, 3))
  }
  worker.postMessage('uci')
  return cancel
}
