<template>
  <section class="visitors">
    <header class="page-head">
      <div>
        <h1 data-title tabindex="-1">Visitors</h1>
        <p>Who visits your site: where from, on what device, when, and what they open. No names: Umami counts visits without cookies.</p>
      </div>
      <div v-if="ready" class="actions">
        <div class="seg" role="radiogroup" aria-label="Time range">
          <button v-for="r in ranges" :key="r.id" type="button" role="radio" :aria-checked="String(rangeId === r.id)" @click="rangeId = r.id">{{ r.label }}</button>
        </div>
        <button type="button" class="icon-btn" aria-label="Refresh" title="Refresh" @click="load"><Icon name="refresh" :size="16" :class="{ spin: loading }" /></button>
        <a class="btn btn--sm" href="https://cloud.umami.is" target="_blank" rel="noopener"><Icon name="external" :size="16" /> Umami</a>
      </div>
    </header>

    <!-- Not set up yet -->
    <div v-if="!websiteId" class="setup panel">
      <h2>Switch on visitor statistics</h2>
      <p>Add your free Umami website ID in Profile and links, publish, and visits start to count.</p>
      <a class="btn btn--ink" href="#/profile">Open Profile and links</a>
    </div>

    <form v-else-if="!key" class="setup panel" @submit.prevent="useKey">
      <h2>Connect Umami to see your visitors here</h2>
      <ol class="steps">
        <li>Sign in at <a href="https://cloud.umami.is" target="_blank" rel="noopener">cloud.umami.is</a>.</li>
        <li>Open <strong>Settings</strong>, then <strong>API keys</strong>, and press <strong>Create key</strong>.</li>
        <li>Copy the key and paste it below.</li>
      </ol>
      <label class="f">
        <span class="label">Umami API key</span>
        <input v-model.trim="draftKey" class="input mono" type="password" required autocomplete="off" spellcheck="false" />
        <span class="help">It stays in this browser and is sent only to Umami. Anyone with it can read your statistics, so keep it private.</span>
      </label>
      <label class="check"><input v-model="remember" type="checkbox" /> Remember on this device</label>
      <p v-if="error" class="note note--bad" role="alert"><Icon name="alert" :size="16" />{{ error }}</p>
      <div><button type="submit" class="btn btn--ink">Show my visitors</button></div>
    </form>

    <template v-else>
      <p v-if="error" class="note note--bad" role="alert">
        <Icon name="alert" :size="16" /><span>{{ error }}</span>
        <button type="button" class="link-btn push" @click="forget">Use another key</button>
      </p>

      <!-- Totals -->
      <div class="totals panel" :aria-busy="String(loading)">
        <div v-for="t in totals" :key="t.label" class="total">
          <span class="total-label">{{ t.label }}</span>
          <span class="total-value" :class="{ skel: loading && !stats }">{{ stats ? t.value : '' }}</span>
          <span v-if="stats && t.change" class="total-change">{{ t.change }}</span>
        </div>
      </div>

      <!-- Visitors over time: one series, so no legend; the title names it. -->
      <div class="panel chart-panel">
        <div class="panel-head">
          <h2>Visitors per {{ unit === 'hour' ? 'hour' : 'day' }}</h2>
          <span class="muted">{{ rangeLabel }}</span>
        </div>
        <div class="chart" role="img" :aria-label="chartLabel">
          <div class="y-max" aria-hidden="true">{{ maxY }}</div>
          <div class="grid-line" aria-hidden="true"></div>
          <div class="bars" :class="{ dense: buckets.length > 40 }">
            <div v-for="(b, i) in buckets" :key="b.key" class="col" @mouseenter="hover = i" @mouseleave="hover = -1">
              <div class="bar" :style="{ height: `${b.visitors ? Math.max(3, (b.visitors / maxY) * 100) : 0}%` }"></div>
              <div v-if="hover === i" class="tip" :class="{ left: i > buckets.length * 0.7, right: i < buckets.length * 0.3 }">
                <strong>{{ b.label }}</strong>
                <span>{{ b.visitors }} {{ b.visitors === 1 ? 'visitor' : 'visitors' }}</span>
                <span>{{ b.pageviews }} page {{ b.pageviews === 1 ? 'view' : 'views' }}</span>
              </div>
            </div>
          </div>
          <div class="x-axis" aria-hidden="true">
            <span>{{ buckets[0]?.short }}</span>
            <span>{{ buckets[Math.floor(buckets.length / 2)]?.short }}</span>
            <span>{{ buckets.at(-1)?.short }}</span>
          </div>
        </div>
        <table class="visually-hidden">
          <caption>Visitors per {{ unit }}</caption>
          <tr><th>When</th><th>Visitors</th><th>Page views</th></tr>
          <tr v-for="b in buckets" :key="b.key"><td>{{ b.label }}</td><td>{{ b.visitors }}</td><td>{{ b.pageviews }}</td></tr>
        </table>
      </div>

      <!-- CV downloads: the one recruiters care about. -->
      <div class="panel">
        <div class="panel-head">
          <h2>CV downloads</h2>
          <span class="muted">{{ downloads.length }}</span>
        </div>
        <ul v-if="downloads.length" class="rows">
          <li v-for="d in downloads" :key="d.id" class="row">
            <Icon name="download" :size="16" class="row-icon" />
            <span class="when">{{ when(d.createdAt) }}</span>
            <span class="where">{{ place(d) }}</span>
            <span class="device">{{ device(d) }}</span>
          </li>
        </ul>
        <p v-else class="empty-line">{{ loading ? 'Loading' : 'No one has downloaded the CV in this period yet.' }}</p>
      </div>

      <!-- Top lists -->
      <div class="lists">
        <div v-for="list in lists" :key="list.type" class="panel list">
          <h2>{{ list.title }}</h2>
          <ol v-if="metrics[list.type]?.length" class="bars-list">
            <li v-for="m in metrics[list.type]" :key="m.x + (m.country || '')">
              <span class="fill" :style="{ width: `${(m.y / metricMax(list.type)) * 100}%` }"></span>
              <span class="name">{{ list.name(m) }}</span>
              <span class="count">{{ m.y }}</span>
            </li>
          </ol>
          <p v-else class="empty-line small">{{ loading ? 'Loading' : 'Nothing yet' }}</p>
        </div>
      </div>

      <!-- Each visit -->
      <div class="panel">
        <div class="panel-head">
          <h2>Recent visits</h2>
          <span class="muted">{{ sessionCount }} in this period</span>
        </div>
        <ul v-if="sessions.length" class="visits">
          <li v-for="s in sessions" :key="s.id" class="visit" :class="{ open: openId === s.id }">
            <button type="button" class="visit-head" :aria-expanded="String(openId === s.id)" @click="toggle(s)">
              <Icon :name="/mobile|tablet/i.test(s.device) ? 'phone' : 'desktop'" :size="16" class="row-icon" />
              <span class="when">{{ when(s.firstAt || s.createdAt) }}</span>
              <span class="where">{{ place(s) }}</span>
              <span class="device">{{ device(s) }}</span>
              <span class="pages">{{ s.views }} {{ Number(s.views) === 1 ? 'page' : 'pages' }}<template v-if="Number(s.events)">, {{ s.events }} {{ Number(s.events) === 1 ? 'click' : 'clicks' }}</template></span>
            </button>
            <ol v-if="openId === s.id" class="trail">
              <li v-if="trail.loading" class="muted">Loading what they did</li>
              <li v-else-if="trail.error" class="note note--bad">{{ trail.error }}</li>
              <li v-for="(a, i) in trail.items" v-else :key="i" :class="{ click: Number(a.eventType) === 2 }">
                <span class="t">{{ time(a.createdAt) }}</span>
                <span>{{ Number(a.eventType) === 2 ? `Clicked: ${a.eventName}` : `Opened ${pageName(a.urlPath)}` }}</span>
              </li>
            </ol>
          </li>
        </ul>
        <p v-else class="empty-line">{{ loading ? 'Loading' : emptyText }}</p>
      </div>

      <p class="foot muted">
        Umami does not keep names, emails or IP addresses, so visitors stay anonymous. Browsers that block trackers (Brave, ad blockers) are not counted, and automated
        visitors are filtered out. Your own visits to the live site count like anyone's.
        <button type="button" class="link-btn" @click="forget">Forget the API key on this device</button>
      </p>
    </template>
  </section>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { state } from '../store.js'
import { createUmami, readKey, saveKey, toDate } from '../umami.js'
import Icon from '../components/Icon.vue'

const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Dar_es_Salaam'
const websiteId = computed(() => state.draft.profile.stats?.umami?.trim() || '')
const key = ref(readKey())
const draftKey = ref('')
const remember = ref(true)
const ready = computed(() => Boolean(websiteId.value && key.value))

const ranges = [
  { id: 'today', label: 'Today', days: 1 },
  { id: '7d', label: '7 days', days: 7 },
  { id: '30d', label: '30 days', days: 30 },
  { id: '90d', label: '90 days', days: 90 },
]
const rangeId = ref('7d')
const unit = computed(() => (rangeId.value === 'today' ? 'hour' : 'day'))
function currentRange() {
  const days = ranges.find((r) => r.id === rangeId.value).days
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (days - 1))
  return { startAt: start.getTime(), endAt: Date.now() }
}
const span = ref(currentRange())
const rangeLabel = computed(() => (rangeId.value === 'today' ? 'Today' : `Since ${new Date(span.value.startAt).toLocaleDateString([], { day: 'numeric', month: 'short' })}`))

const loading = ref(false)
const error = ref('')
const stats = ref(null)
const series = ref({ visitors: [], pageviews: [] })
const metrics = reactive({})
const downloads = ref([])
const sessions = ref([])
const sessionCount = ref(0)

const lists = [
  { type: 'country', title: 'Countries', name: (m) => countryName(m.x) },
  { type: 'city', title: 'Cities', name: (m) => [m.x, countryName(m.country)].filter(Boolean).join(', ') },
  { type: 'device', title: 'Devices', name: (m) => deviceName(m.x) },
  { type: 'os', title: 'Systems', name: (m) => m.x },
  { type: 'browser', title: 'Browsers', name: (m) => browserName(m.x) },
  { type: 'path', title: 'Pages', name: (m) => pageName(m.x) },
  { type: 'referrer', title: 'Came from', name: (m) => m.x.replace(/^www\./, '') },
  { type: 'event', title: 'Clicks', name: (m) => m.x },
]

async function load() {
  if (!ready.value) return
  span.value = currentRange()
  const r = span.value
  const api = createUmami({ key: key.value, websiteId: websiteId.value })
  loading.value = true
  error.value = ''
  try {
    const [s, ser, ev, ses, ...tops] = await Promise.all([
      api.stats(r),
      api.series(r, unit.value, ZONE),
      api.events(r, 'CV download'),
      api.sessions(r),
      ...lists.map((l) => api.metric(r, l.type, l.type === 'path' ? 10 : 8)),
    ])
    stats.value = s
    series.value = ser
    downloads.value = ev
    sessions.value = ses.list
    sessionCount.value = ses.count
    lists.forEach((l, i) => (metrics[l.type] = tops[i]))
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

watch([rangeId, key, websiteId], load, { immediate: true })

function useKey() {
  error.value = ''
  saveKey(draftKey.value, remember.value)
  key.value = draftKey.value
  draftKey.value = ''
}
function forget() {
  saveKey('')
  key.value = ''
  stats.value = null
  error.value = ''
}

// ---------- The chart: every day (or hour) in the range, with empty ones as zero ----------
const pad = (n) => String(n).padStart(2, '0')
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const buckets = computed(() => {
  // Umami groups by your time zone, so the start of each label is the local day or hour.
  const keyOf = (x) => String(x).replace('T', ' ').slice(0, unit.value === 'hour' ? 13 : 10)
  const visitors = Object.fromEntries(series.value.visitors.map((p) => [keyOf(p.x), p.y]))
  const views = Object.fromEntries(series.value.pageviews.map((p) => [keyOf(p.x), p.y]))
  const out = []
  const cursor = new Date(span.value.startAt)
  if (unit.value === 'hour') {
    for (let h = 0; h < 24; h++) {
      cursor.setHours(h)
      const k = `${dayKey(cursor)} ${pad(h)}`
      out.push({ key: k, visitors: visitors[k] || 0, pageviews: views[k] || 0, label: `${pad(h)}:00 to ${pad(h + 1 === 24 ? 0 : h + 1)}:00`, short: `${pad(h)}:00` })
    }
    return out
  }
  while (cursor.getTime() <= span.value.endAt) {
    const k = dayKey(cursor)
    out.push({
      key: k,
      visitors: visitors[k] || 0,
      pageviews: views[k] || 0,
      label: cursor.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }),
      short: cursor.toLocaleDateString([], { day: 'numeric', month: 'short' }),
    })
    cursor.setDate(cursor.getDate() + 1)
  }
  return out
})
const maxY = computed(() => Math.max(1, ...buckets.value.map((b) => b.visitors)))
const hover = ref(-1)
const chartLabel = computed(() => `Visitors per ${unit.value}: ${buckets.value.reduce((a, b) => a + b.visitors, 0)} in total, most on ${buckets.value.reduce((a, b) => (b.visitors > a.visitors ? b : a), buckets.value[0] || {}).label || 'no day'}.`)

// ---------- Totals ----------
const minutes = (seconds) => (seconds < 60 ? `${Math.round(seconds)} s` : `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`)
function change(now, before) {
  if (before == null) return ''
  const d = now - before
  if (!d) return 'Same as the period before'
  return `${d > 0 ? '+' : '-'}${Math.abs(d)} on the period before`
}
const totals = computed(() => {
  const s = stats.value || {}
  const b = s.before
  return [
    { label: 'Visitors', value: s.visitors, change: change(s.visitors, b?.visitors) },
    { label: 'Visits', value: s.visits, change: change(s.visits, b?.visits) },
    { label: 'Page views', value: s.pageviews, change: change(s.pageviews, b?.pageviews) },
    { label: 'Average visit', value: s.visits ? minutes(s.totaltime / s.visits) : '0 s', change: '' },
  ]
})

// ---------- Words ----------
const regions = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null
function countryName(code) {
  if (!code) return ''
  try {
    return regions?.of(code) || code
  } catch {
    return code
  }
}
const cap = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : '')
// Umami's short codes, in words people use.
const BROWSERS = {
  chrome: 'Chrome', crios: 'Chrome', 'chromium-webview': 'App on Android', firefox: 'Firefox', fxios: 'Firefox',
  safari: 'Safari', ios: 'Safari', 'ios-webview': 'App on iPhone', 'edge-chromium': 'Edge', edge: 'Edge', edgios: 'Edge',
  samsung: 'Samsung Internet', opera: 'Opera', 'opera-mini': 'Opera Mini', android: 'Android browser', facebook: 'Facebook app',
  instagram: 'Instagram app', miui: 'Mi Browser', yandexbrowser: 'Yandex', silk: 'Silk', brave: 'Brave', vivaldi: 'Vivaldi',
}
const DEVICES = { mobile: 'Phone', desktop: 'Computer', laptop: 'Laptop', tablet: 'Tablet' }
const browserName = (code) => BROWSERS[code] || cap(code)
const deviceName = (code) => DEVICES[code] || cap(code)
const place = (v) => [v.city, countryName(v.country)].filter(Boolean).join(', ') || 'Unknown place'
const device = (v) => [deviceName(v.device), v.os, browserName(v.browser)].filter(Boolean).join(', ')
const when = (t) => toDate(t)?.toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) || ''
const time = (t) => toDate(t)?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) || ''
function pageName(path) {
  const p = String(path || '/').replace(/\/+$/, '') || '/'
  if (p === '/') return 'Home'
  const [page, sub] = p.slice(1).split('/')
  const names = { work: 'Work', about: 'About', writing: 'Writing', cv: 'CV', contact: 'Contact' }
  if (page === 'writing' && sub) return `Essay: ${state.draft.essays.find((e) => e.slug === sub)?.title || sub}`
  if (page === 'work' && sub) return `Work: ${state.draft.projects.find((x) => x.id === sub)?.name || sub}`
  return names[page] || p
}
const metricMax = (type) => Math.max(1, ...(metrics[type] || []).map((m) => m.y))
const emptyText = computed(() =>
  rangeId.value === 'today'
    ? 'No visits yet today. Open your site on your phone, then refresh here in a minute.'
    : 'No visits in this period yet. Share your link, or open the site on your phone, then refresh here in a minute.',
)

// ---------- One visit, step by step ----------
const openId = ref(null)
const trail = reactive({ loading: false, error: '', items: [] })
async function toggle(s) {
  if (openId.value === s.id) {
    openId.value = null
    return
  }
  openId.value = s.id
  Object.assign(trail, { loading: true, error: '', items: [] })
  try {
    const api = createUmami({ key: key.value, websiteId: websiteId.value })
    const from = (toDate(s.firstAt)?.getTime() || span.value.startAt) - 3600e3
    const to = (toDate(s.lastAt)?.getTime() || Date.now()) + 3600e3
    trail.items = await api.activity(s.id, { startAt: from, endAt: to })
  } catch (e) {
    trail.error = e.message
  } finally {
    trail.loading = false
  }
}
</script>

<style scoped>
.visitors {
  display: grid;
  gap: 1rem;
  max-width: 64rem;
}
.visitors > .page-head {
  margin-bottom: 0.25rem;
}
.muted {
  color: var(--muted);
  font-size: 0.8125rem;
}
.seg {
  display: inline-flex;
  padding: 0.1875rem;
  border-radius: 999px;
  background: var(--panel);
}
.seg button {
  height: 1.875rem;
  padding: 0 0.75rem;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 550;
  white-space: nowrap;
  cursor: pointer;
}
.seg button[aria-checked='true'] {
  background: var(--bg);
  color: var(--ink);
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
}
.setup {
  display: grid;
  gap: 1rem;
  justify-items: start;
  max-width: 40rem;
  padding: 1.25rem;
}
.setup h2 {
  font-size: 1rem;
}
.setup p {
  color: var(--muted);
}
.steps {
  margin: 0;
  padding-left: 1.25rem;
  color: var(--muted);
  font-size: 0.875rem;
  line-height: 1.7;
}
.steps strong {
  color: var(--ink);
  font-weight: 600;
}
.steps a {
  color: var(--sky);
}
.f {
  display: grid;
  gap: 0.375rem;
  width: 100%;
}
.f .help {
  margin: 0;
}
.push {
  margin-left: auto;
}

/* Totals: plain figures in one row, not a wall of big numbers. */
.totals {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.total {
  display: grid;
  gap: 0.125rem;
  align-content: start;
  padding: 1rem 1.125rem;
}
.total + .total {
  border-left: 1px solid var(--line);
}
.total-label {
  color: var(--muted);
  font-size: 0.8125rem;
  font-weight: 550;
}
.total-value {
  min-height: 1.875rem;
  font-size: 1.5rem;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.01em;
}
.total-value.skel {
  width: 3rem;
  border-radius: 0.375rem;
  background: var(--hover);
}
.total-change {
  color: var(--faint);
  font-size: 0.75rem;
}

.panel {
  padding: 1rem 1.125rem 1.125rem;
}
.totals.panel {
  padding: 0;
}
.panel h2 {
  font-size: 0.9375rem;
}
.panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 0.875rem;
}

/* The chart: thin bars from a shared baseline, rounded at the data end. */
.chart {
  position: relative;
  padding-left: 1.75rem;
}
.y-max {
  position: absolute;
  top: -0.5rem;
  left: 0;
  color: var(--faint);
  font-size: 0.6875rem;
  font-variant-numeric: tabular-nums;
}
.grid-line {
  position: absolute;
  top: 0;
  left: 1.75rem;
  right: 0;
  border-top: 1px dashed var(--line);
}
.bars {
  display: flex;
  align-items: stretch;
  gap: 2px;
  height: 9rem;
  border-bottom: 1px solid var(--line-strong);
}
.col {
  position: relative;
  display: flex;
  flex: 1;
  align-items: flex-end;
  justify-content: center;
  min-width: 0;
  cursor: default;
}
.col:hover {
  background: color-mix(in srgb, var(--sky) 7%, transparent);
}
.bar {
  width: min(100%, 1.75rem);
  border-radius: 4px 4px 0 0;
  background: var(--sky);
  transition: height 0.3s var(--ease);
}
.dense .bar {
  border-radius: 2px 2px 0 0;
}
.tip {
  position: absolute;
  bottom: calc(100% + 0.375rem);
  left: 50%;
  z-index: 3;
  display: grid;
  gap: 0.0625rem;
  padding: 0.5rem 0.625rem;
  border-radius: 0.5rem;
  background: var(--ink);
  color: var(--on-ink);
  font-size: 0.75rem;
  white-space: nowrap;
  box-shadow: var(--shadow);
  transform: translateX(-50%);
  pointer-events: none;
}
.tip.left {
  left: auto;
  right: 0;
  transform: none;
}
.tip.right {
  left: 0;
  transform: none;
}
.x-axis {
  display: flex;
  justify-content: space-between;
  padding-top: 0.375rem;
  color: var(--faint);
  font-size: 0.6875rem;
  font-variant-numeric: tabular-nums;
}

/* Rows: downloads and visits */
.rows,
.visits {
  margin: 0;
  padding: 0;
  list-style: none;
}
.row,
.visit-head {
  display: grid;
  grid-template-columns: 1rem 11rem minmax(0, 1fr) minmax(0, 1.3fr) auto;
  align-items: center;
  gap: 0.75rem;
  padding: 0.625rem 0.25rem;
  font-size: 0.875rem;
}
.row {
  grid-template-columns: 1rem 11rem minmax(0, 1fr) minmax(0, 1.3fr);
}
.row + .row,
.visit + .visit {
  border-top: 1px solid var(--line);
}
.visit-head {
  width: 100%;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 0.875rem;
  text-align: left;
  cursor: pointer;
  border-radius: var(--r-sm);
}
.visit-head:hover {
  background: var(--panel);
}
.row-icon {
  color: var(--muted);
}
.when {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.where {
  font-weight: 550;
}
.device,
.pages {
  color: var(--muted);
}
.pages {
  white-space: nowrap;
}
.trail {
  display: grid;
  gap: 0.375rem;
  margin: 0 0 0.75rem 1.75rem;
  padding: 0.25rem 0 0.25rem 1rem;
  border-left: 1px solid var(--line-strong);
  list-style: none;
  font-size: 0.8125rem;
}
.trail li {
  display: flex;
  gap: 0.75rem;
}
.trail .t {
  min-width: 3.25rem;
  color: var(--faint);
  font-variant-numeric: tabular-nums;
}
.trail .click {
  font-weight: 600;
}
.empty-line {
  padding: 0.75rem 0;
  color: var(--muted);
  font-size: 0.875rem;
}
.empty-line.small {
  padding: 0.25rem 0;
  font-size: 0.8125rem;
}

/* Top lists: a light bar behind each line shows its share. */
.lists {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr));
  gap: 1rem;
}
.list h2 {
  margin-bottom: 0.625rem;
}
.bars-list {
  display: grid;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.bars-list li {
  position: relative;
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.3125rem 0.5rem;
  font-size: 0.8125rem;
}
.fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 0.3125rem;
  background: color-mix(in srgb, var(--sky) 14%, transparent);
}
.name,
.count {
  position: relative;
}
.name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.count {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.foot {
  max-width: 70ch;
  line-height: 1.6;
}

@media (max-width: 48rem) {
  .totals {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .total:nth-child(3) {
    border-left: 0;
  }
  .total:nth-child(n + 3) {
    border-top: 1px solid var(--line);
  }
  .row,
  .visit-head {
    grid-template-columns: 1rem minmax(0, 1fr) auto;
    gap: 0.125rem 0.625rem;
  }
  .row .when,
  .visit-head .when {
    grid-column: 2;
  }
  .row .where,
  .visit-head .where {
    grid-column: 2;
    grid-row: 2;
  }
  .row .device,
  .visit-head .device {
    grid-column: 2;
    grid-row: 3;
  }
  .visit-head .pages {
    grid-column: 3;
    grid-row: 1;
  }
}
</style>
