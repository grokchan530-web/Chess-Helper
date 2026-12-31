import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deepStrictEqual } from 'node:assert'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const temp = mkdtempSync(join(tmpdir(), 'chess-helper-test-'))
const files = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => join(entry.parentPath, entry.name).slice(dir.length + 1))
  .sort()

try {
  execFileSync(process.env.SEVEN_ZIP || '7z', ['x', 'downloads/Chess-Helper-Setup.exe', '-o' + temp])
  const extracted = join(temp, 'extension')
  const expected = files('extension')
  deepStrictEqual(files(extracted), expected)
  for (const file of expected) {
    deepStrictEqual(readFileSync(join(extracted, file)), readFileSync(join('extension', file)), file)
  }
  console.log('Verified all ' + expected.length + ' extension files in the installer.')
} finally {
  rmSync(temp, { recursive: true, force: true })
}
