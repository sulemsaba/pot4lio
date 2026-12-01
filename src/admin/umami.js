// Reading your visitor statistics from Umami Cloud, with an API key that only this browser
// knows (made in Umami: Settings, API keys). Umami allows these calls from any page.
// The shapes follow Umami's own API routes (src/app/api/websites/[websiteId]/... in
// github.com/umami-software/umami).

const BASE = 'https://api.umami.is/v1'
const KEY = 'pot4lio:admin-umami-key'

export function readKey() {
  try {
    return localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || ''
  } catch {
    return ''
  }
}

export function saveKey(key, remember = true) {
  try {
    localStorage.removeItem(KEY)
    sessionStorage.removeItem(KEY)
    if (key) (remember ? localStorage : sessionStorage).setItem(KEY, key)
  } catch {
    // Not saved: it lasts until the page closes.
  }
}

// Umami sends times in UTC, sometimes without the Z: read them as UTC either way.
export function toDate(value) {
  if (!value) return null
  const text = String(value).replace(' ', 'T')
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(text) ? text : `${text}Z`)
}

export function createUmami({ key, websiteId }) {
  async function call(path, params = {}) {
    const url = new URL(`${BASE}/websites/${websiteId}${path}`)
    for (const [name, value] of Object.entries(params)) if (value !== undefined && value !== '') url.searchParams.set(name, value)
    let response
    try {
      response = await fetch(url, { headers: { 'x-umami-api-key': key, Accept: 'application/json' }, cache: 'no-store' })
    } catch {
      throw new Error('Could not reach Umami. Check the internet connection and try again.')
    }
    const data = await response.json().catch(() => null)
    if (!response.ok) {
      if (response.status === 401) throw new Error('Umami did not accept this API key. Make a new one in Umami and paste it again.')
      if (response.status === 404) throw new Error('Umami could not find this website. Check the website ID in Profile and links.')
      if (response.status === 429) throw new Error('Too many requests to Umami at once. Wait a few seconds and refresh.')
      throw new Error(data?.error?.message || `Umami answered ${response.status}.`)
    }
    return data
  }

  const range = ({ startAt, endAt }) => ({ startAt, endAt })
  const num = (v) => Number(v) || 0

  return {
    // Totals: visitors, visits, page views, time spent (seconds), with the period before.
    async stats(r) {
      const d = await call('/stats', range(r))
      const pick = (o) => ({ visitors: num(o?.visitors), visits: num(o?.visits), pageviews: num(o?.pageviews), bounces: num(o?.bounces), totaltime: num(o?.totaltime) })
      return { ...pick(d), before: d?.comparison ? pick(d.comparison) : null }
    },
    // Visitors and page views per day (or per hour), counted in your time zone.
    async series(r, unit, timezone) {
      const d = await call('/pageviews', { ...range(r), unit, timezone })
      const rows = (list) => (list || []).map((p) => ({ x: String(p.x), y: num(p.y) }))
      return { pageviews: rows(d?.pageviews), visitors: rows(d?.sessions) }
    },
    // A top list: type is country, city, device, os, browser, path, referrer or event.
    async metric(r, type, limit = 8) {
      const d = await call('/metrics', { ...range(r), type, limit })
      return (Array.isArray(d) ? d : []).map((m) => ({ x: m.x ?? '', y: num(m.y), country: m.country }))
    },
    // Single events (like each CV download), newest first, with the visitor's place and device.
    async events(r, search, pageSize = 20) {
      const d = await call('/events', { ...range(r), search, pageSize, page: 1 })
      return (d?.data || []).filter((e) => !search || e.eventName === search)
    },
    // Visits (sessions), newest first.
    async sessions(r, pageSize = 25) {
      const d = await call('/sessions', { ...range(r), pageSize, page: 1 })
      return { list: d?.data || [], count: num(d?.count) }
    },
    // What one visitor did, in order: pages opened and clicks.
    async activity(sessionId, r) {
      const d = await call(`/sessions/${sessionId}/activity`, range(r))
      return (Array.isArray(d) ? d : []).slice().sort((a, b) => toDate(a.createdAt) - toDate(b.createdAt))
    },
  }
}
