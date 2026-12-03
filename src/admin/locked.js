// Locked documents: copies of the private documents, published on the site but locked in
// this browser first, so the site only ever holds scrambled data. Opening them takes the
// passcode, which is never stored or sent anywhere.
//
// Lock: a key is made from the passcode (PBKDF2, SHA-256, 600,000 rounds, random salt) and
// each file is sealed with AES-256-GCM. The files sit in the site's locked/ folder:
//   index.bin  "P4L1", rounds (4 bytes), salt (16), iv (12), sealed list of documents (JSON)
//   1.bin ...  "P4L1", iv (12), sealed file; its name is bound into the seal
// The list holds each document's name, type and file, so nothing readable is published.

export const DIR = 'locked'
export const ROUNDS = 600000
const MAGIC = [0x50, 0x34, 0x4c, 0x31] // P4L1
const text = new TextEncoder()

const siteUrl = (name) => new URL(`../${DIR}/${name}`, location.href).href

async function makeKey(passcode, salt, rounds) {
  const base = await crypto.subtle.importKey('raw', text.encode(passcode.normalize('NFC')), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

function join(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

const hasMagic = (bytes) => MAGIC.every((b, i) => bytes[i] === b)

async function seal(key, bytes, label) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: text.encode(label) }, key, bytes))
  return { iv, sealed }
}

async function unseal(key, iv, sealed, label) {
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: text.encode(label) }, key, sealed))
}

// docs: [{ name, type, ext, file (a Blob) }]. Returns [{ name, bytes }], index.bin first.
export async function lockDocs(docs, passcode) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await makeKey(passcode, salt, ROUNDS)
  const out = []
  const list = []
  for (const [i, doc] of docs.entries()) {
    const name = `${i + 1}.bin`
    const { iv, sealed } = await seal(key, new Uint8Array(await doc.file.arrayBuffer()), name)
    out.push({ name, bytes: join(MAGIC, iv, sealed) })
    list.push({ file: name, name: doc.name, type: doc.type, ext: doc.ext, size: doc.file.size })
  }
  const rounds = new Uint8Array(4)
  new DataView(rounds.buffer).setUint32(0, ROUNDS)
  const { iv, sealed } = await seal(key, text.encode(JSON.stringify({ version: 1, lockedAt: new Date().toISOString(), docs: list })), 'index.bin')
  out.unshift({ name: 'index.bin', bytes: join(MAGIC, rounds, salt, iv, sealed) })
  return out
}

async function fetchBytes(name) {
  const response = await fetch(siteUrl(name), { cache: 'no-cache' })
  if (!response.ok) return null
  return new Uint8Array(await response.arrayBuffer())
}

// Whether the site has locked documents: true, false, or null when it could not be checked.
export async function hasLocked() {
  try {
    const bytes = await fetchBytes('index.bin')
    return Boolean(bytes && bytes.length > 36 && hasMagic(bytes))
  } catch {
    return null
  }
}

export class WrongPasscode extends Error {}

// Opens the list with the passcode. Returns { key, docs, lockedAt }.
export async function unlock(passcode) {
  const bytes = await fetchBytes('index.bin')
  if (!bytes || !hasMagic(bytes)) throw new Error('There are no locked documents on the site yet.')
  const rounds = new DataView(bytes.buffer, bytes.byteOffset + 4, 4).getUint32(0)
  const salt = bytes.slice(8, 24)
  const iv = bytes.slice(24, 36)
  const key = await makeKey(passcode, salt, rounds)
  let plain
  try {
    plain = await unseal(key, iv, bytes.slice(36), 'index.bin')
  } catch {
    throw new WrongPasscode('That passcode is not right.')
  }
  const index = JSON.parse(new TextDecoder().decode(plain))
  return { key, docs: index.docs || [], lockedAt: index.lockedAt }
}

// One document, opened with the key from unlock(), as a Blob of its own type.
export async function openLocked(key, doc) {
  const bytes = await fetchBytes(doc.file)
  if (!bytes || !hasMagic(bytes)) throw new Error(`${doc.name} is missing on the site.`)
  const plain = await unseal(key, bytes.slice(4, 16), bytes.slice(16), doc.file)
  return new Blob([plain], { type: doc.type })
}

export function toBase64(bytes) {
  let out = ''
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(out)
}
