// Private documents: certificates, ID and other papers, kept only in this browser's
// IndexedDB on this device. Never published, never sent to GitHub or a server.
//
// A document is { id, name, file, type, size, added, order }; `file` is the file itself.

const DB = 'pot4lio-private'
const STORE = 'docs'
export const MAX_SIZE = 25 * 1024 * 1024
export const ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp'

function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run(mode, action) {
  const db = await open()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const request = action(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(request?.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export async function listDocs() {
  const all = (await run('readonly', (store) => store.getAll())) || []
  return all.sort((a, b) => a.order - b.order || a.added - b.added)
}

// The file's name without its extension, as the label to show.
export const labelOf = (fileName) => fileName.replace(/\.[a-z0-9]{2,5}$/i, '').trim() || 'Document'

export async function addDocs(files, after = 0) {
  const added = []
  for (const [i, file] of [...files].entries()) {
    const doc = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      name: labelOf(file.name),
      file,
      type: file.type || 'application/octet-stream',
      size: file.size,
      added: Date.now(),
      order: after + i + 1,
    }
    await run('readwrite', (store) => store.put(doc))
    added.push(doc)
  }
  return added
}

export const saveDoc = (doc) => run('readwrite', (store) => store.put({ ...doc }))
export const removeDoc = (id) => run('readwrite', (store) => store.delete(id))

// Ask the browser not to clear these files when space runs low.
export async function keepStored() {
  try {
    return (await navigator.storage?.persist?.()) || false
  } catch {
    return false
  }
}

// The file's own extension, for downloads: from its name, else its type.
export function extensionOf(doc) {
  const fromName = doc.file?.name?.match(/\.([a-z0-9]{2,5})$/i)?.[1]
  if (fromName) return fromName.toLowerCase()
  return { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[doc.type] || 'bin'
}

export function sizeText(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
