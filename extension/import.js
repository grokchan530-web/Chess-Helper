// Runs in the page only after an explicit toolbar click on the analysis route.
export function readPosition() {
  if (!/^https:\/\/(www\.)?chess\.com\/analysis(?:[/?#]|$)/.test(location.href))
    return
  const board = document.querySelector('wc-chess-board, chess-board')
  const fen = board?.game?.getFEN?.() || board?.getAttribute('fen')
  if (typeof fen === 'string' && fen.length <= 120) return fen
}

export async function openStudy(tab) {
  const url = new URL(chrome.runtime.getURL('index.html'))
  if (/^https:\/\/(www\.)?chess\.com\/analysis(?:[/?#]|$)/.test(tab.url)) {
    try {
      const [frame] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        world: 'MAIN',
        func: readPosition,
      })
      if (frame.result) url.hash = encodeURIComponent(frame.result)
      else url.hash = 'manual'
    } catch {
      url.hash = 'manual'
    }
  }
  await chrome.tabs.create({ url: url.href })
}
