<template>
  <section class="vault">
    <header class="page-head">
      <div>
        <h1 data-title tabindex="-1">My documents</h1>
        <p>Your certificates, ID and other papers. Keep them on this device, and publish locked copies that open anywhere with your passcode.</p>
      </div>
    </header>

    <!-- ===================== Locked on the website ===================== -->
    <div class="panel block">
      <div class="block-head">
        <div>
          <h2><Icon name="lock" :size="17" /> Locked on the website</h2>
          <p class="muted">Scrambled copies on the site. Open them from any phone or computer with your passcode; without it they cannot be read.</p>
        </div>
      </div>

      <p v-if="online === 'checking'" class="muted">Checking the site...</p>
      <p v-else-if="online === 'none'" class="muted">Nothing is locked on the site yet. Add documents below, then lock and publish them.</p>
      <p v-else-if="online === 'error'" class="note note--warn">
        <Icon name="alert" :size="16" /> The site could not be reached.
        <button type="button" class="link-btn" @click="check">Try again</button>
      </p>

      <form v-else-if="online === 'locked'" class="unlock" @submit.prevent="openSite">
        <label class="f">
          <span class="label">Passcode</span>
          <input v-model="sitePass" class="input" :type="show ? 'text' : 'password'" autocomplete="off" autocapitalize="off" spellcheck="false" />
        </label>
        <button type="submit" class="btn btn--ink" :disabled="!sitePass || opening"><Icon name="lock" :size="16" /> {{ opening ? 'Opening...' : 'Open' }}</button>
        <label class="check"><input v-model="show" type="checkbox" /> Show</label>
        <p v-if="siteError" class="note note--bad"><Icon name="alert" :size="16" /> {{ siteError }}</p>
      </form>

      <template v-else-if="online === 'open'">
        <ul class="rows">
          <li v-for="d in opened.docs" :key="d.file" class="row">
            <span class="thumb" aria-hidden="true"><Icon :name="iconOf(d.type)" :size="20" /></span>
            <div class="info">
              <strong class="name">{{ d.name }}</strong>
              <span class="meta">{{ kindOf(d.type) }}, {{ sizeText(d.size) }}</span>
            </div>
            <div class="row-actions">
              <button type="button" class="btn btn--sm" :disabled="busy === d.file" @click="fromSite(d, 'open')"><Icon name="eye" :size="16" /> Open</button>
              <button type="button" class="btn btn--sm" :disabled="busy === d.file" @click="fromSite(d, 'save')"><Icon name="download" :size="16" /> Download</button>
              <button v-if="canShare" type="button" class="btn btn--sm" :disabled="busy === d.file" @click="fromSite(d, 'share')"><Icon name="send" :size="16" /> Share</button>
            </div>
          </li>
        </ul>
        <p class="muted small">
          Locked {{ dateText(opened.lockedAt) }}.
          <button type="button" class="link-btn" @click="closeSite">Close them</button>
        </p>
        <p v-if="siteError" class="note note--bad"><Icon name="alert" :size="16" /> {{ siteError }}</p>
      </template>
    </div>

    <!-- ===================== On this device ===================== -->
    <div class="panel block" :class="{ over }" @dragover.prevent="over = true" @dragleave.self="over = false" @drop.prevent="drop">
      <div class="block-head">
        <div>
          <h2><Icon name="laptop" :size="17" /> On this device</h2>
          <p class="muted">Kept only in this browser, never published as they are. Anyone who uses this browser can open them.</p>
        </div>
        <label class="btn btn--sm">
          <Icon name="upload" :size="16" /> Add files
          <input type="file" multiple :accept="ACCEPT" class="visually-hidden" @change="pick" />
        </label>
      </div>

      <p v-if="!docs.length" class="empty muted">No documents here yet. Add PDFs or pictures, up to 25 MB each, or drop them here.</p>
      <ol v-else class="rows">
        <li v-for="(d, i) in docs" :key="d.id" class="row">
          <span class="thumb" aria-hidden="true"><Icon :name="iconOf(d.type)" :size="20" /></span>
          <div class="info">
            <input
              v-if="editing === d.id"
              ref="nameInput"
              v-model.trim="newName"
              class="input"
              :aria-label="`New name for ${d.name}`"
              @keydown.enter.prevent="rename(d)"
              @keydown.esc="editing = ''"
              @blur="rename(d)"
            />
            <strong v-else class="name">{{ d.name }}</strong>
            <span class="meta">{{ kindOf(d.type) }}, {{ sizeText(d.size) }}, added {{ dateText(d.added) }}</span>
          </div>
          <div class="row-actions">
            <button type="button" class="btn btn--sm" @click="openBlob(d.file)"><Icon name="eye" :size="16" /> Open</button>
            <button type="button" class="btn btn--sm" @click="saveBlob(d.file, fileName(d))"><Icon name="download" :size="16" /> Download</button>
            <button v-if="canShare" type="button" class="btn btn--sm" @click="shareBlob(d.file, fileName(d), d.type)"><Icon name="send" :size="16" /> Share</button>
            <span class="tools">
              <button type="button" class="icon-btn" :disabled="i === 0" :aria-label="`Move ${d.name} up`" @click="move(i, -1)"><Icon name="up" :size="16" /></button>
              <button type="button" class="icon-btn" :disabled="i === docs.length - 1" :aria-label="`Move ${d.name} down`" @click="move(i, 1)"><Icon name="down" :size="16" /></button>
              <button type="button" class="icon-btn" :aria-label="`Rename ${d.name}`" @click="startRename(d)"><Icon name="pen" :size="16" /></button>
              <button type="button" class="icon-btn icon-btn--danger" :aria-label="`Delete ${d.name}`" @click="deleting = d.id"><Icon name="trash" :size="16" /></button>
            </span>
          </div>
          <p v-if="deleting === d.id" class="confirm note note--bad">
            Delete "{{ d.name }}" from this device? Locked copies on the site stay until you lock and publish again.
            <button type="button" class="btn btn--sm btn--danger" @click="remove(d)">Delete</button>
            <button type="button" class="link-btn" @click="deleting = ''">Keep it</button>
          </p>
        </li>
      </ol>
      <p v-if="addError" class="note note--bad"><Icon name="alert" :size="16" /> {{ addError }}</p>

      <form v-if="docs.length" class="lock" @submit.prevent="lockAndPublish">
        <h3>Lock and publish</h3>
        <p class="muted">Locks {{ docs.length === 1 ? 'it' : `all ${docs.length}` }} in this browser with your passcode, then puts the locked copies on the site, in place of what is locked there now. The files here stay as they are.</p>
        <div class="lock-fields">
          <label class="f">
            <span class="label">Passcode</span>
            <input v-model="pass1" class="input" :type="show ? 'text' : 'password'" autocomplete="new-password" autocapitalize="off" spellcheck="false" />
          </label>
          <label class="f">
            <span class="label">Passcode again</span>
            <input v-model="pass2" class="input" :type="show ? 'text' : 'password'" autocomplete="new-password" autocapitalize="off" spellcheck="false" />
          </label>
        </div>
        <label class="check"><input v-model="show" type="checkbox" /> Show the passcode</label>
        <p v-if="pass1 && pass1.length < 6" class="note note--bad"><Icon name="alert" :size="16" /> Use at least 6 characters.</p>
        <p v-else-if="pass1 && pass1.length < 12" class="note note--warn"><Icon name="alert" :size="16" /> A short passcode, or one close to your name, can be guessed by someone who tries hard. A longer phrase only you know is safer.</p>
        <p v-if="pass2 && pass1 !== pass2" class="note note--bad"><Icon name="alert" :size="16" /> The two passcodes are not the same.</p>
        <p class="help">Nobody can open the locked copies without the passcode, you included, so remember it.</p>
        <div>
          <button type="submit" class="btn btn--ink" :disabled="!canLock || locking"><Icon name="lock" :size="16" /> {{ locking ? 'Locking...' : `Lock and publish ${docs.length}` }}</button>
        </div>
        <p v-if="lockNote" class="note" :class="lockNote.tone"><Icon :name="lockNote.icon" :size="16" /> {{ lockNote.text }}</p>
      </form>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { github, state, toast } from '../store.js'
import { download } from '../util.js'
import { ACCEPT, MAX_SIZE, addDocs, extensionOf, keepStored, listDocs, removeDoc, saveDoc, sizeText } from '../vault.js'
import { DIR, hasLocked, lockDocs, openLocked, toBase64, unlock } from '../locked.js'
import Icon from '../components/Icon.vue'

const docs = ref([])
const over = ref(false)
const addError = ref('')
const editing = ref('')
const newName = ref('')
const nameInput = ref(null)
const deleting = ref('')
const show = ref(false)
const canShare = ref(false)

const kindOf = (type = '') => (type === 'application/pdf' ? 'PDF' : type.startsWith('image/') ? 'Picture' : 'File')
const iconOf = (type = '') => (type.startsWith('image/') ? 'image' : 'file')
const dateText = (time) => (time ? new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
const fileName = (d) => `${d.name}.${extensionOf(d)}`

// ---------- Opening, saving and sharing a file ----------
function useLink(blob, attrs) {
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), { href: url, rel: 'noopener', ...attrs })
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
const openBlob = (blob) => useLink(blob, { target: '_blank' })
const saveBlob = (blob, name) => useLink(blob, { download: name })
async function shareBlob(blob, name, type) {
  try {
    await navigator.share({ files: [new File([blob], name, { type })], title: name })
  } catch (error) {
    if (error?.name !== 'AbortError') toast('This device could not share the file. Download it instead.', { tone: 'error' })
  }
}

// ---------- On this device ----------
async function load() {
  try {
    docs.value = await listDocs()
  } catch {
    addError.value = 'This browser does not allow saving files here (a private window?).'
  }
}

const allowed = (file) => /^(application\/pdf|image\/(jpeg|png|webp))$/.test(file.type) || /\.(pdf|jpe?g|png|webp)$/i.test(file.name)

async function add(files) {
  addError.value = ''
  const list = [...files]
  const ok = list.filter((f) => allowed(f) && f.size <= MAX_SIZE)
  const skipped = list.filter((f) => !ok.includes(f))
  if (skipped.length) addError.value = `Not added: ${skipped.map((f) => f.name).join(', ')}. Use PDFs or pictures (JPG, PNG, WebP) up to 25 MB.`
  if (!ok.length) return
  try {
    await addDocs(ok, Math.max(0, ...docs.value.map((d) => d.order)))
    await load()
    keepStored()
    toast(ok.length === 1 ? `${ok[0].name} is added.` : `${ok.length} documents are added.`, { tone: 'ok' })
  } catch {
    addError.value = 'The files could not be saved in this browser. It may be out of space.'
  }
}
function pick(event) {
  add(event.target.files)
  event.target.value = ''
}
function drop(event) {
  over.value = false
  add(event.dataTransfer?.files || [])
}

async function move(i, step) {
  const a = docs.value[i]
  const b = docs.value[i + step]
  if (!a || !b) return
  ;[a.order, b.order] = [b.order, a.order]
  if (a.order === b.order) a.order += step
  await saveDoc(a)
  await saveDoc(b)
  await load()
}

async function startRename(d) {
  editing.value = d.id
  newName.value = d.name
  await nextTick()
  const input = Array.isArray(nameInput.value) ? nameInput.value[0] : nameInput.value
  input?.focus()
  input?.select()
}
async function rename(d) {
  if (editing.value !== d.id) return
  editing.value = ''
  if (!newName.value || newName.value === d.name) return
  await saveDoc({ ...d, name: newName.value })
  await load()
}

async function remove(d) {
  deleting.value = ''
  await removeDoc(d.id)
  await load()
  toast(`${d.name} is deleted from this device.`)
}

// ---------- Lock and publish ----------
const pass1 = ref('')
const pass2 = ref('')
const locking = ref(false)
const lockNote = ref(null)
const canLock = computed(() => docs.value.length > 0 && pass1.value.length >= 6 && pass1.value === pass2.value)

async function lockAndPublish() {
  if (!canLock.value || locking.value) return
  locking.value = true
  lockNote.value = null
  try {
    const files = await lockDocs(
      docs.value.map((d) => ({ name: d.name, type: d.type, ext: extensionOf(d), file: d.file })),
      pass1.value,
    )
    if (state.mode === 'github' && state.connected) {
      const api = github()
      const names = new Set(files.map((f) => f.name))
      const old = (await api.list(`public/${DIR}`)).filter((name) => !names.has(name))
      await api.commit(`Publish ${docs.value.length} locked documents\n\nLocked in the admin page; the passcode is not stored anywhere.`, [
        ...files.map((f) => ({ path: `public/${DIR}/${f.name}`, base64: toBase64(f.bytes) })),
        ...old.map((name) => ({ path: `public/${DIR}/${name}`, remove: true })),
      ])
      lockNote.value = { tone: 'note--ok', icon: 'check', text: `Locked and published. The site has them in about a minute; open them above with your passcode.` }
    } else {
      const bundle = { format: 'pot4lio-locked', version: 1, createdAt: new Date().toISOString(), files: Object.fromEntries(files.map((f) => [f.name, toBase64(f.bytes)])) }
      download('locked-documents.json', JSON.stringify(bundle))
      lockNote.value = {
        tone: 'note--warn',
        icon: 'info',
        text: 'Locked. This page is not connected to GitHub, so the locked copies were saved as locked-documents.json (already locked, safe to pass on). Connect GitHub in Settings to publish from here, or add the file to the site with "npm run locked".',
      }
    }
    pass1.value = ''
    pass2.value = ''
  } catch (error) {
    lockNote.value = { tone: 'note--bad', icon: 'alert', text: error?.message || 'Locking failed.' }
  } finally {
    locking.value = false
  }
}

// ---------- Locked on the website ----------
const online = ref('checking')
const sitePass = ref('')
const opening = ref(false)
const siteError = ref('')
const opened = shallowRef(null)
const busy = ref('')

async function check() {
  online.value = 'checking'
  const found = await hasLocked()
  online.value = found === true ? 'locked' : found === false ? 'none' : 'error'
}

async function openSite() {
  if (!sitePass.value || opening.value) return
  opening.value = true
  siteError.value = ''
  try {
    opened.value = await unlock(sitePass.value)
    online.value = 'open'
    sitePass.value = ''
  } catch (error) {
    siteError.value = error?.message || 'The documents could not be opened.'
  } finally {
    opening.value = false
  }
}

function closeSite() {
  opened.value = null
  siteError.value = ''
  online.value = 'locked'
}

async function fromSite(d, action) {
  busy.value = d.file
  siteError.value = ''
  try {
    const blob = await openLocked(opened.value.key, d)
    const name = `${d.name}.${d.ext}`
    if (action === 'open') openBlob(blob)
    else if (action === 'save') saveBlob(blob, name)
    else await shareBlob(blob, name, d.type)
  } catch (error) {
    siteError.value = error?.message || `${d.name} could not be opened.`
  } finally {
    busy.value = ''
  }
}

onMounted(() => {
  load()
  check()
  try {
    canShare.value = Boolean(navigator.canShare?.({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }))
  } catch {
    canShare.value = false
  }
})
// The key lives only while this page is open.
onBeforeUnmount(() => {
  opened.value = null
})
</script>

<style scoped>
.vault {
  display: grid;
  gap: 1rem;
  max-width: 60rem;
}
.vault > .page-head {
  margin-bottom: 0.25rem;
}
.block {
  display: grid;
  gap: 0.875rem;
  padding: 1.125rem 1.25rem;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.block.over {
  border-color: var(--ink);
  border-style: dashed;
  background: var(--hover);
}
.block-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}
.block-head h2 {
  display: flex;
  align-items: center;
  gap: 0.4375rem;
  font-size: 1rem;
}
.block-head p {
  margin-top: 0.25rem;
  max-width: 40rem;
  font-size: 0.875rem;
}
.muted {
  color: var(--muted);
}
.small {
  font-size: 0.8125rem;
}
.empty {
  padding: 1.5rem 0;
  text-align: center;
  font-size: 0.875rem;
}
.rows {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--line);
}
.row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0.75rem;
  align-items: center;
  padding: 0.75rem 0;
  border-bottom: 1px solid var(--line);
}
.thumb {
  display: grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: var(--r-sm);
  background: var(--panel);
  color: var(--muted);
}
.info {
  display: grid;
  gap: 0.125rem;
  min-width: 0;
}
.name {
  overflow: hidden;
  font-size: 0.9375rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.meta {
  color: var(--muted);
  font-size: 0.8125rem;
}
.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.375rem;
}
.tools {
  display: inline-flex;
}
.confirm {
  grid-column: 1 / -1;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
}
.unlock {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.75rem;
}
.unlock .f {
  flex: 1 1 14rem;
  max-width: 20rem;
}
.unlock .note {
  flex-basis: 100%;
  margin: 0;
}
.lock {
  display: grid;
  gap: 0.75rem;
  padding-top: 0.25rem;
}
.lock h3 {
  font-size: 0.9375rem;
}
.lock > p {
  margin: 0;
  font-size: 0.875rem;
}
.lock-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 16rem));
  gap: 0.75rem;
}
@media (max-width: 40rem) {
  .row {
    grid-template-columns: auto minmax(0, 1fr);
  }
  .row-actions {
    grid-column: 1 / -1;
    justify-content: flex-start;
  }
  .lock-fields {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
