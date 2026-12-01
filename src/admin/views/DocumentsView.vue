<template>
  <section class="docs">
    <header class="page-head">
      <div>
        <h1 data-title tabindex="-1">CVs and letters</h1>
        <p>Pick the CV that fits the job, or write a complete email or letter from a template. Everything here uses your latest edits.</p>
      </div>
      <div class="seg" role="tablist" aria-label="Show">
        <button type="button" role="tab" :aria-selected="String(tab === 'cvs')" @click="tab = 'cvs'">CVs</button>
        <button type="button" role="tab" :aria-selected="String(tab === 'letters')" @click="tab = 'letters'">Letters</button>
      </div>
    </header>

    <!-- ===================== CVs ===================== -->
    <template v-if="tab === 'cvs'">
      <div class="chips" role="radiogroup" aria-label="CV">
        <button v-for="v in cvList" :key="v.id" type="button" role="radio" class="chip" :aria-checked="String(cvId === v.id)" @click="cvId = v.id">{{ v.name }}</button>
        <a class="chip chip--add" href="#/cv-versions"><Icon name="plus" :size="15" /> New version</a>
      </div>

      <div class="cv-card panel">
        <div class="cv-main">
          <div>
            <h2>{{ current.name }}</h2>
            <p class="muted">{{ current.use }}</p>
          </div>
          <div class="actions">
            <button type="button" class="btn btn--ink" @click="printCv(cvId)"><Icon name="download" :size="16" /> Save as PDF</button>
            <a v-if="published(cvId)" class="btn" :href="pdfOf(cvId)" target="_blank" rel="noopener" download><Icon name="file" :size="16" /> Published PDF</a>
            <a class="btn" :href="pageOf(cvId)" target="_blank" rel="noopener"><Icon name="eye" :size="16" /> Open the page</a>
            <a class="btn btn--ghost" :href="cvId ? `#/cv-versions/${encodeURIComponent(cvId)}` : '#/cv'"><Icon name="pen" :size="16" /> Edit</a>
          </div>
          <label class="check refs-toggle">
            <input v-model="withRefs" type="checkbox" :disabled="!refsReady" />
            Add the referees' phone numbers and emails
            <span v-if="!refsReady" class="muted">(add them below first)</span>
          </label>
          <p class="help">"Save as PDF" opens the CV with your latest edits and the print window: choose <strong>Save as PDF</strong>. "Published PDF" is the copy on the live site, made at the last publish.</p>
        </div>
        <div ref="stage" class="cv-preview" aria-hidden="true">
          <iframe :key="cvId + nonce" :src="pageOf(cvId)" tabindex="-1" title="CV preview" :style="{ transform: `scale(${scale})` }"></iframe>
        </div>
      </div>

      <!-- Referees: only on this device -->
      <div class="panel refs">
        <div class="refs-head">
          <div>
            <h2>Referees' phone numbers and emails</h2>
            <p class="muted">Kept only in this browser, on this device. Never published, never sent to GitHub or a server. They go onto the CV only when you tick the box above and save it as a PDF.</p>
          </div>
          <label class="btn btn--sm">
            <Icon name="upload" :size="16" /> Import referees.json
            <input type="file" accept="application/json,.json" class="visually-hidden" @change="importRefs" />
          </label>
        </div>
        <div v-for="(r, i) in refRows" :key="r.name" class="ref-row">
          <span class="ref-name">{{ r.name }}<span class="muted">{{ r.role ? `, ${r.role}` : '' }}</span></span>
          <input v-model.trim="refs[i].phone" class="input" type="tel" placeholder="Phone" :aria-label="`${r.name}: phone`" @input="saveRefs" />
          <input v-model.trim="refs[i].email" class="input" type="email" placeholder="Email" :aria-label="`${r.name}: email`" @input="saveRefs" />
        </div>
        <p v-if="refError" class="note note--bad"><Icon name="alert" :size="16" />{{ refError }}</p>
        <button v-if="refsReady" type="button" class="link-btn" @click="forgetRefs">Forget them on this device</button>
      </div>
    </template>

    <!-- ===================== Letters ===================== -->
    <template v-else>
      <div v-for="group in groups" :key="group.name" class="group">
        <h2 class="group-name">{{ group.name }}</h2>
        <div class="chips" role="radiogroup" :aria-label="group.name">
          <button v-for="tpl in group.items" :key="tpl.id" type="button" role="radio" class="chip" :aria-checked="String(tplId === tpl.id)" @click="tplId = tpl.id">{{ tpl.name }}</button>
        </div>
      </div>
      <p class="muted small"><a href="#/letters">Edit the templates and the signature</a></p>

      <div v-if="tpl" class="writer">
        <form class="panel fields" @submit.prevent>
          <h2>Fill in</h2>
          <label class="f"><span class="label">Send to (email)</span><input v-model.trim="form.to" class="input" type="email" placeholder="careers@company.co.tz" /></label>
          <label v-if="needs.company" class="f"><span class="label">Company</span><input v-model.trim="form.company" class="input" type="text" /></label>
          <label v-if="needs.role" class="f"><span class="label">Role</span><input v-model.trim="form.role" class="input" type="text" /></label>
          <label class="f"><span class="label">Name of the person <span class="muted">(if you know it)</span></span><input v-model.trim="form.person" class="input" type="text" placeholder="Mr Mushi" /></label>
          <label v-if="needs.why" class="f">
            <span class="label">Why them, in one sentence</span>
            <textarea v-model.trim="form.why" class="input" rows="3" placeholder="What they build or who they serve, and why it matters to you."></textarea>
            <span class="help">One real sentence about them is what makes the letter read as written for them.</span>
          </label>
          <label v-if="needs.date" class="f"><span class="label">Date you applied</span><input v-model.trim="form.date" class="input" type="text" placeholder="17 November 2026" /></label>
          <button type="button" class="link-btn" @click="clearForm">Clear</button>
        </form>

        <div class="panel out">
          <div class="out-head">
            <h2>Your {{ tpl.group === 'After applying' ? 'email' : 'application' }}</h2>
            <span v-if="missing.length" class="badge">{{ missing.length }} to fill</span>
          </div>
          <p v-if="missing.length" class="note note--warn"><Icon name="alert" :size="16" /> Fill in: {{ missing.join(', ') }}. Then it is complete and ready to send.</p>
          <p class="subject"><span class="muted">Subject</span> {{ subject }}</p>
          <pre class="letter">{{ full }}</pre>
          <div class="actions">
            <a class="btn btn--ink" :class="{ off: !complete }" :href="complete ? gmail : undefined" target="_blank" rel="noopener" :aria-disabled="String(!complete)"><Icon name="mail" :size="16" /> Open in Gmail</a>
            <button type="button" class="btn" :disabled="!complete" @click="copy(full, 'The whole email is copied.')"><Icon name="copy" :size="16" /> Copy the email</button>
            <button type="button" class="btn" :disabled="!complete" @click="copy(subject, 'The subject is copied.')">Copy the subject</button>
            <a class="btn" :class="{ off: !complete }" :href="complete ? mailto : undefined" :aria-disabled="String(!complete)">Email app</a>
            <button type="button" class="btn" :disabled="!complete" @click="printLetter"><Icon name="file" :size="16" /> Formal letter (PDF)</button>
            <button type="button" class="btn btn--ghost" :disabled="!complete" @click="saveText"><Icon name="download" :size="16" /> Text file</button>
          </div>
          <div v-if="attach" class="attach">
            <span><strong>Attach:</strong> {{ attach.name }} CV</span>
            <button type="button" class="btn btn--sm" @click="printCv(attach.id)"><Icon name="download" :size="16" /> Save it as PDF</button>
            <a v-if="published(attach.id)" class="btn btn--sm btn--ghost" :href="pdfOf(attach.id)" target="_blank" rel="noopener" download>Published PDF</a>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { state, toast } from '../store.js'
import { download } from '../util.js'
import Icon from '../components/Icon.vue'

// ---------- Remembered choices (this browser only) ----------
function remember(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw == null ? fallback : JSON.parse(raw)
  } catch {
    return fallback
  }
}
function keep(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // not remembered
  }
}

const tab = ref(remember('pot4lio:docs-tab', 'cvs'))
watch(tab, (v) => keep('pot4lio:docs-tab', v))

// ---------- CVs ----------
const cvList = computed(() => [{ id: '', name: 'Main CV', use: 'The CV on your website, for any job.' }, ...state.draft.cvVersions.map((v) => ({ id: v.id, name: v.name || v.id, use: v.use }))])
const cvId = ref(remember('pot4lio:docs-cv', ''))
watch(cvId, (v) => keep('pot4lio:docs-cv', v))
const current = computed(() => cvList.value.find((v) => v.id === cvId.value) || cvList.value[0])

const pageOf = (id) => `../?preview#/cv${id ? `/${encodeURIComponent(id)}` : ''}`
const pdfOf = (id) => (id ? `../cv/suleiman-msaba-cv-${id}.pdf` : `../${state.published.profile.links.cv}`)
// A version only has a published PDF once it has been published (and the site rebuilt).
const published = (id) => !id || state.published.cvVersions.some((v) => v.id === id)

// Referees' contacts: this device only.
const REFS = 'pot4lio:referees'
const refRows = computed(() => state.draft.cv.referees || [])
const refs = reactive([])
function syncRefs() {
  const saved = remember(REFS, [])
  refs.splice(0, refs.length, ...refRows.value.map((r) => ({ name: r.name, phone: saved.find((s) => s.name === r.name)?.phone || '', email: saved.find((s) => s.name === r.name)?.email || '' })))
}
syncRefs()
watch(() => refRows.value.map((r) => r.name).join('|'), syncRefs)
const saveRefs = () => keep(REFS, refs.map((r) => ({ ...r })))
const refsReady = computed(() => refs.some((r) => r.phone || r.email))
const withRefs = ref(false)
const refError = ref('')
async function importRefs(event) {
  refError.value = ''
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  try {
    const list = JSON.parse(await file.text())
    if (!Array.isArray(list)) throw new Error('That file is not a list of referees.')
    let matched = 0
    for (const r of refs) {
      const found = list.find((x) => x && x.name === r.name)
      if (found) {
        r.phone = found.phone || ''
        r.email = found.email || ''
        matched++
      }
    }
    saveRefs()
    toast(`Added the contacts of ${matched} ${matched === 1 ? 'referee' : 'referees'}, on this device only.`, { tone: 'ok' })
  } catch (e) {
    refError.value = e instanceof SyntaxError ? 'That file is not valid JSON.' : e.message
  }
}
function forgetRefs() {
  for (const r of refs) r.phone = r.email = ''
  try {
    localStorage.removeItem(REFS)
  } catch {
    // nothing stored
  }
  withRefs.value = false
  toast("The referees' contacts are gone from this device.")
}

// Opens the CV with the latest edits and the print window. The contacts, if asked for, wait in
// this browser for a moment; the CV page reads them once and removes them.
function printCv(id) {
  keep('pot4lio:print', { at: Date.now(), print: true, referees: withRefs.value ? refs.filter((r) => r.phone || r.email).map((r) => ({ ...r })) : [] })
  window.open(pageOf(id), '_blank')
}

// The preview: the real CV page, scaled to fit.
const stage = ref(null)
const scale = ref(0.4)
const nonce = ref(0)
let observer
onMounted(() => {
  if (!stage.value) return
  observer = new ResizeObserver(([entry]) => (scale.value = Math.min(1, entry.contentRect.width / 1100)))
  observer.observe(stage.value)
})
watch(tab, async (v) => {
  if (v !== 'cvs') return
  await Promise.resolve()
  setTimeout(() => stage.value && observer?.observe(stage.value), 0)
})
onBeforeUnmount(() => observer?.disconnect())

// ---------- Letters ----------
const templates = computed(() => state.draft.letters?.templates || [])
const groups = computed(() => {
  const out = []
  for (const tpl of templates.value) {
    let g = out.find((x) => x.name === tpl.group)
    if (!g) out.push((g = { name: tpl.group || 'Other', items: [] }))
    g.items.push(tpl)
  }
  return out
})
const tplId = ref(remember('pot4lio:docs-template', 'apply-fintech'))
watch(tplId, (v) => keep('pot4lio:docs-template', v))
const tpl = computed(() => templates.value.find((x) => x.id === tplId.value) || templates.value[0])

const form = reactive(remember('pot4lio:docs-form', { to: '', company: '', role: '', person: '', why: '', date: '' }))
watch(form, () => keep('pot4lio:docs-form', { ...form }), { deep: true })
function clearForm() {
  Object.assign(form, { to: '', company: '', role: '', person: '', why: '', date: '' })
}

const text = computed(() => `${tpl.value?.subject || ''} ${tpl.value?.body || ''}`)
const needs = computed(() => ({ company: text.value.includes('{company}'), role: text.value.includes('{role}'), why: text.value.includes('{why}'), date: text.value.includes('{date}') }))
const LABELS = { company: 'Company', role: 'Role', why: 'Why them', date: 'Date you applied' }
const missing = computed(() => [...Object.keys(needs.value).filter((k) => needs.value[k] && !form[k]).map((k) => LABELS[k]), ...(form.to ? [] : ['Send to'])])
const complete = computed(() => missing.value.length === 0)

const fill = (s) =>
  (s || '')
    .replace(/\{company\}/g, form.company || '[company]')
    .replace(/\{role\}/g, form.role || '[role]')
    .replace(/\{why\}/g, form.why || '[why them]')
    .replace(/\{date\}/g, form.date || '[date]')
const greeting = computed(() => (form.person ? `Dear ${form.person},` : 'Dear Hiring Team,'))
const subject = computed(() => fill(tpl.value?.subject))
const body = computed(() => fill(tpl.value?.body))
const signature = computed(() => state.draft.letters?.signature || '')
const full = computed(() => `${greeting.value}\n\n${body.value}\n\n${signature.value}`)

const me = computed(() => state.draft.profile.links.email)
const gmail = computed(
  () =>
    `https://mail.google.com/mail/?authuser=${encodeURIComponent(me.value)}&view=cm&fs=1&to=${encodeURIComponent(form.to)}&su=${encodeURIComponent(subject.value)}&body=${encodeURIComponent(full.value)}`,
)
const mailto = computed(() => `mailto:${form.to}?subject=${encodeURIComponent(subject.value)}&body=${encodeURIComponent(full.value)}`)
const attach = computed(() => {
  const id = tpl.value?.cv
  if (!id) return null
  if (id === 'main') return { id: '', name: 'Main' }
  const v = state.draft.cvVersions.find((x) => x.id === id)
  return v ? { id: v.id, name: v.name } : null
})

async function copy(value, message) {
  try {
    await navigator.clipboard.writeText(value)
  } catch {
    const area = Object.assign(document.createElement('textarea'), { value })
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    document.execCommand('copy')
    area.remove()
  }
  toast(message, { tone: 'ok', ms: 2500 })
}

function saveText() {
  const name = `${(form.company || 'letter').replace(/[^\w]+/g, '-')}-${tpl.value.id}.txt`
  download(name, `TO:       ${form.to}\nSUBJECT:  ${subject.value}\n\n${full.value}\n`, 'text/plain')
}

// A formal letter in its own window, ready for "Save as PDF". Nothing is sent anywhere.
function printLetter() {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const lines = signature.value.split('\n').filter(Boolean)
  const name = lines[1] || state.draft.profile.name
  const contacts = lines.slice(2)
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const re = subject.value.replace(/\s+-\s+Suleiman Msaba$/, '')
  const paragraphs = body.value.split(/\n\s*\n/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')
  const win = window.open('', '_blank')
  if (!win) {
    toast('The browser blocked the new window. Allow pop-ups for this page and try again.', { tone: 'error' })
    return
  }
  win.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(re)}</title><style>
@page{size:A4;margin:22mm 20mm}body{font:11.5pt/1.55 'Hanken Grotesk Variable',ui-sans-serif,system-ui,'Segoe UI',Roboto,Arial,sans-serif;color:#111;margin:0}
.top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10mm}.name{font-size:20pt;font-weight:650;letter-spacing:-.01em}
.contacts{text-align:right;color:#444;font-size:10pt}.meta{display:flex;justify-content:space-between;margin-bottom:8mm}.re{font-weight:650;margin:0 0 6mm}
p{margin:0 0 4mm}.sign{margin-top:8mm}@media screen{body{max-width:180mm;margin:12mm auto;padding:0 8mm}}
</style></head><body>
<div class="top"><div class="name">${esc(name)}</div><div class="contacts">${contacts.map(esc).join('<br>')}</div></div>
<div class="meta"><div>${form.person ? `${esc(form.person)}<br>` : 'The Hiring Team<br>'}${esc(form.company)}</div><div>${esc(date)}</div></div>
<p class="re">RE: ${esc(re)}</p>
<p>${esc(greeting.value)}</p>${paragraphs}
<p class="sign">Yours sincerely,<br><br>${esc(name)}</p>
<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script>
</body></html>`)
  win.document.close()
}
</script>

<style scoped>
.docs {
  display: grid;
  gap: 1rem;
  max-width: 64rem;
}
.docs > .page-head {
  margin-bottom: 0.25rem;
}
.muted {
  color: var(--muted);
}
.small {
  font-size: 0.8125rem;
}
.seg {
  display: inline-flex;
  padding: 0.1875rem;
  border-radius: 999px;
  background: var(--panel);
}
.seg button {
  height: 2rem;
  padding: 0 1rem;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
}
.seg button[aria-selected='true'] {
  background: var(--bg);
  color: var(--ink);
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4375rem;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3125rem;
  min-height: 2.375rem;
  padding: 0 1rem;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: var(--bg);
  color: var(--ink);
  font: inherit;
  font-size: 0.875rem;
  font-weight: 550;
  text-decoration: none;
  cursor: pointer;
}
.chip:hover {
  background: var(--hover);
}
.chip[aria-checked='true'] {
  border-color: var(--ink);
  background: var(--ink);
  color: var(--on-ink);
}
.chip--add {
  border-style: dashed;
  color: var(--muted);
}
.panel {
  padding: 1.125rem 1.25rem;
}
.panel h2 {
  font-size: 1rem;
}
.cv-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 20rem);
  gap: 1.25rem;
  align-items: start;
}
.cv-main {
  display: grid;
  gap: 0.875rem;
}
.cv-main .muted {
  margin-top: 0.125rem;
  font-size: 0.875rem;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.refs-toggle {
  font-size: 0.875rem;
}
.cv-main .help {
  margin: 0;
}
.cv-preview {
  position: relative;
  height: 24rem;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--panel);
}
.cv-preview iframe {
  width: 1100px;
  height: 2400px;
  border: 0;
  transform-origin: 0 0;
  pointer-events: none;
  background: #fff;
}
.refs {
  display: grid;
  gap: 0.75rem;
}
.refs-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.75rem 1rem;
}
.refs-head .muted {
  max-width: 60ch;
  margin-top: 0.25rem;
  font-size: 0.875rem;
}
.refs-head .btn {
  cursor: pointer;
  align-self: start;
}
.ref-row {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 1.2fr);
  gap: 0.5rem;
  align-items: center;
}
.ref-name {
  font-size: 0.875rem;
  font-weight: 600;
}
.ref-name .muted {
  font-weight: 400;
}
.group-name {
  margin-bottom: 0.5rem;
  color: var(--muted);
  font-size: 0.8125rem;
  font-weight: 650;
}
.writer {
  display: grid;
  grid-template-columns: minmax(0, 20rem) minmax(0, 1fr);
  gap: 1rem;
  align-items: start;
}
.fields {
  display: grid;
  gap: 0.875rem;
}
.f {
  display: grid;
  gap: 0.375rem;
}
.f .help {
  margin: 0;
}
.fields .link-btn {
  justify-self: start;
}
.out {
  display: grid;
  gap: 0.75rem;
  min-width: 0;
}
.out-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.subject {
  font-size: 0.9375rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.subject .muted {
  margin-right: 0.5rem;
  font-size: 0.8125rem;
  font-weight: 500;
}
.letter {
  margin: 0;
  padding: 1rem;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  background: var(--panel);
  font: inherit;
  font-size: 0.9375rem;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.btn.off {
  opacity: 0.45;
  pointer-events: none;
}
.attach {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--line);
  font-size: 0.875rem;
}
@media (max-width: 56rem) {
  .cv-card,
  .writer {
    grid-template-columns: 1fr;
  }
  .cv-preview {
    height: 18rem;
  }
}
@media (max-width: 34rem) {
  .ref-row {
    grid-template-columns: 1fr;
  }
}
</style>
