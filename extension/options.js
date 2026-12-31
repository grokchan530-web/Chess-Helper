import { levels } from './analysis.js'

const $ = (id) => document.getElementById(id)
const defaults = { level: 1, depth: 0, highlights: true, mask: false }
const depths = [0, 8, 12, 16, 20]
let review
let writing = Promise.resolve()
function resize() {
  parent.postMessage(
    { type: 'options-size', wide: !!review, height: $('panel').offsetHeight },
    '*',
  )
}
async function close() {
  await writing
  parent.postMessage('options-close', '*')
}
$('close').onclick = close
$('done').onclick = close
document.onkeydown = (e) => {
  if (e.key === 'Escape') close()
}
new ResizeObserver(resize).observe($('panel'))

for (const [index, level] of levels.entries())
  $('level').add(new Option(level.name, index))
for (const depth of depths) {
  const label = document.createElement('label')
  label.innerHTML = `<input type="radio" name="depth" value="${depth}"><span>${depth || 'Auto'}</span>`
  $('depth').append(label)
}

async function refresh() {
  const prefs = await chrome.storage.local.get(defaults)
  $('level').value = levels[prefs.level] ? prefs.level : 1
  const depth = depths.includes(prefs.depth) ? prefs.depth : 0
  document.querySelector(`input[name=depth][value="${depth}"]`).checked = true
  $('highlights').checked = prefs.highlights
  $('mask').checked = prefs.mask
  updateTime()
}
function updateTime() {
  const fixed =
    document.querySelector('input[name=depth]:checked').value !== '0'
  $('time').textContent = fixed
    ? '15s limit'
    : levels[$('level').value].ms / 1000 + 's'
}
document.querySelector('main').onchange = ({ target }) => {
  const key = target.name || target.id
  const value =
    target.type === 'checkbox' ? target.checked : Number(target.value)
  updateTime()
  $('status').textContent = 'Saving…'
  writing = writing
    .then(() => chrome.storage.local.set({ [key]: value }))
    .then(() => {
      $('status').textContent = 'Saved'
    })
    .catch(() => {
      $('status').textContent = 'Could not save setting'
    })
}
$('review').onclick = async () => {
  await writing
  document.querySelector('main').hidden = true
  $('back').hidden = false
  review = document.createElement('iframe')
  review.title = 'Practice and game review'
  review.src = 'index.html'
  document.body.append(review)
  resize()
}
$('back').onclick = () => {
  review.remove()
  review = null
  $('back').hidden = true
  document.querySelector('main').hidden = false
  refresh()
  resize()
}
await refresh()
