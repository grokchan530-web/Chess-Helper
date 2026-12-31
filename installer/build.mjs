import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const { version } = JSON.parse(readFileSync('extension/manifest.json'))
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error('Expected x.y.z version')
mkdirSync('downloads', { recursive: true })

// Generate an exact uninstall list so unrelated files always survive removal.
const install = [], remove = [], dirs = []
function add(dir) {
  const target = '$INSTDIR\\' + dir.replaceAll('/', '\\')
  dirs.unshift('RMDir "' + target + '"')
  const entries = readdirSync(dir, { withFileTypes: true })
  install.push('SetOutPath "' + target + '"')
  for (const entry of entries) {
    if (!/^[\w.-]+$/.test(entry.name) || entry.name.startsWith('.') ||
        !(entry.isDirectory() || entry.isFile())) throw Error(entry.name)
    if (entry.isFile()) {
      install.push('File "../' + dir + '/' + entry.name + '"')
      remove.push('Delete "' + target + '\\' + entry.name + '"')
    }
  }
  for (const entry of entries) if (entry.isDirectory()) add(dir + '/' + entry.name)
}
add('extension')
writeFileSync('installer/payload.nsh', [
  '!define VERSION "' + version + '"',
  '!macro InstallFiles', ...install, '!macroend',
  '!macro RemoveFiles', ...remove, ...dirs, '!macroend', ''
].join('\n'))
execFileSync('makensis', ['-WX', 'installer/setup.nsi'], { stdio: 'inherit' })
