// Puts locked documents into the site: node scripts/locked.mjs <locked-documents.json>
// The file comes from the admin page (My documents, Lock and publish) when it is not
// connected to GitHub. It holds only locked copies: the passcode is not in it.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const file = process.argv[2]
if (!file) {
  console.error('Usage: npm run locked -- <locked-documents.json>')
  process.exit(1)
}
const bundle = JSON.parse(readFileSync(file, 'utf8'))
if (bundle?.format !== 'pot4lio-locked' || !bundle.files?.['index.bin']) {
  console.error('That is not a locked-documents file from the admin page.')
  process.exit(1)
}
const names = Object.keys(bundle.files)
if (!names.every((name) => /^(index|\d+)\.bin$/.test(name))) {
  console.error('Unexpected file names in the bundle.')
  process.exit(1)
}
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'locked')
mkdirSync(dir, { recursive: true })
for (const old of readdirSync(dir)) if (old.endsWith('.bin')) rmSync(join(dir, old))
for (const name of names) {
  const bytes = Buffer.from(bundle.files[name], 'base64')
  if (bytes.subarray(0, 4).toString('latin1') !== 'P4L1') {
    console.error(`${name} is not a locked file.`)
    process.exit(1)
  }
  writeFileSync(join(dir, name), bytes)
}
console.log(`public/locked: ${names.length - 1} locked documents and their index.`)
