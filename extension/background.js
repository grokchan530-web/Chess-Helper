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
    if (!result) message = 'Open a Chess.com game, Play Bots or Analysis board'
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

// A manifest options_page would always navigate away from the board.
chrome.runtime.onInstalled.addListener(() => {
  return chrome.contextMenus.removeAll().then(() =>
    chrome.contextMenus.create({
      id: 'open-options',
      title: 'Options',
      contexts: ['action'],
    }),
  )
})

async function openOptions(tab) {
  if (!tab?.id)
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id) return
  const tabId = tab.id
  let message = ''
  if (!/^https:\/\/(www\.)?chess\.com\//.test(tab.url)) {
    message = 'Open Options on Chess.com'
  } else {
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['panel.js'],
      })
    } catch {
      message = 'Allow Chess Helper on Chess.com and refresh'
    }
  }
  await chrome.action.setBadgeText({ tabId, text: message ? '!' : '' })
  await chrome.action.setTitle({
    tabId,
    title: message ? title + ' · ' + message : title,
  })
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'open-options') return openOptions(tab)
})
chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'open-options') return openOptions(tab)
})
