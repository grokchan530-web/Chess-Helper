const paths = {
  pin: 'm14 3 7 7-4 1-4 5-1 4-8-8 4-1 5-4zM8 16l-5 5',
  import: 'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  plus: 'M12 4v16M4 12h16',
  close: 'M5 5l14 14M19 5 5 19',
  flip: 'M4 8h16l-5-5m5 13H4l5 5',
  arrow: 'M4 20 20 4M6 4h14v14',
  copy: 'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM15 5q0-2-2-2H5Q3 3 3 5v8q0 2 2 2',
  first: 'M6 5v14M18 5l-7 7 7 7',
  last: 'M18 5v14M6 5l7 7-7 7',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  spark:
    'm10 3 2.4 7 6.6 2.5-6.6 2.4L10 22l-2.5-7.1L1 12.5 7.5 10zM19 2v6m-3-3h6',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
  moves: 'M8 5h13M8 12h13M8 19h13M3 5h.3M3 12h.3M3 19h.3',
  levels: 'M4 19v-3m5 3v-7m5 7V8m5 11V4',
  right: 'M3 12h18m-6-6 6 6-6 6',
  play: 'M6 4v16l13-8z',
  pawn: 'M8 20h8m-10-3h12l-3-6a5 5 0 1 0-6 0z',
  knight: 'M5 21h15C19 11 20 5 8 3l.5 3L3 12l2 2 7-3-1 3q-5 2-6 7Zm4-12h.1',
  bishop: 'M4 21h16M8 17h8c6-6-1-10-4-14-3 4-10 8-4 14Zm2-6 4-5',
  rook: 'M4 21h16M6 18h12l-2-7 3-3V3h-3v3h-2.5V3h-3v3H8V3H5v5l3 3zM8 11h8',
  crown: 'M5 20h14M5 16 3 6l5 5 4-8 4 8 5-5-2 10z',
}
export function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`
}
export function piece({ color, type, piece }) {
  return `<svg class="piece" viewBox="0 0 40 40" aria-hidden="true"><use href="vendor/pieces.svg#${color}${type || piece}"/></svg>`
}
