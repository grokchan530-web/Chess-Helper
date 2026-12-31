import { toggleBoardHint } from './hints.js'

const title = chrome.runtime.getManifest().action.default_title

// Use the tab from the click. Never open an extension page or navigate on error.
chrome.action.onClicked.addListener(async (tab) => {
  const tabId = tab.id
  let message = ''
  try {
    const { level, depth, highlights, mask } = await chrome.storage.local.get({
      level: 1,
      depth: 0,
      highlights: true,
      mask: false,
    })
    const result = await toggleBoardHint(tab, level, {
      depth,
      highlights,
      mask,
    })
    if (!result) message = 'Use Chess.com Play Bots or Analysis'
  } catch {
    message = 'Check Chess.com site access and refresh the board'
  }
  await Promise.all([
    chrome.action.setBadgeText({ tabId, text: message ? '!' : '' }),
    chrome.action.setTitle({
      tabId,
      title: message ? title + ' · ' + message : title,
    }),
  ]).catch(() => {}) // The user may already have closed this tab.
})
