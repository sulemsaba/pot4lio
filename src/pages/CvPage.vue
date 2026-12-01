<template>
  <div class="cv-page">
    <div class="bar reveal" :style="{ '--i': 1 }">
      <div>
        <h1 class="headline swap" tabindex="-1" data-page-title><RichText :text="t.cvPageTitle" /></h1>
        <p v-if="t.cvLanguageNote" class="note swap">{{ t.cvLanguageNote }}</p>
      </div>
      <div class="actions">
        <a class="button button--ink" :href="pdfHref" download>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1.75v8.5M3.25 6.5 7 10.25l3.75-3.75M2 12.5h10" /></svg>
          <span class="swap">{{ t.downloadPdf }}</span>
        </a>
        <button type="button" class="button" @click="print"><span class="swap">{{ t.print }}</span></button>
      </div>
    </div>

    <!-- The CV itself, as a sheet of paper. It stays in English, like the PDF. -->
    <article class="sheet reveal" :style="{ '--i': 2 }" lang="en" aria-label="Curriculum vitae">
      <header class="sheet-head">
        <div class="cv-who">
          <h2 class="cv-name">{{ doc.name }}</h2>
          <p class="cv-headline">
            <span v-for="line in doc.headline" :key="line">{{ line }}</span>
          </p>
        </div>
        <div class="cv-reach">
          <ul v-for="(group, g) in doc.contact" :key="g" class="cv-contact">
            <li v-for="item in group" :key="item.text">
              <a v-if="item.href" :href="item.href">{{ item.text }}</a>
              <span v-else>{{ item.text }}</span>
            </li>
          </ul>
        </div>
      </header>

      <!-- The sections, in the CV's own order (a tailored version can change it). -->
      <template v-for="part in order" :key="part">
      <section v-if="part === 'profile'" class="cv-section">
        <h3 class="cv-heading">Profile</h3>
        <p class="cv-text">{{ doc.profile }}</p>
      </section>
      <section v-if="part === 'experience'" class="cv-section">
        <h3 class="cv-heading">Experience</h3>
        <div v-for="job in doc.experience" :key="job.role" class="cv-entry">
          <p class="cv-line">
            <strong>{{ job.role }}</strong>
            <span class="cv-dates">{{ job.dates }}</span>
          </p>
          <p class="cv-org">{{ job.org }}</p>
          <ul class="cv-bullets">
            <li v-for="bullet in job.bullets" :key="bullet">{{ bullet }}</li>
          </ul>
        </div>
      </section>
      <section v-if="part === 'projects'" class="cv-section">
        <h3 class="cv-heading">Projects</h3>
        <ul class="cv-projects">
          <li v-for="project in doc.projects" :key="project.name">
            <strong>{{ project.name }}</strong>
            <span>{{ project.what }}</span>
            <span v-if="project.tech" class="cv-muted">{{ project.tech }}</span>
          </li>
        </ul>
        <p class="cv-note">{{ doc.projectsNote }}</p>
      </section>
      <section v-if="part === 'education'" class="cv-section">
        <h3 class="cv-heading">Education</h3>
        <div v-for="item in doc.education" :key="item.degree" class="cv-entry cv-entry--tight">
          <p class="cv-line">
            <span><strong>{{ item.degree }}</strong><span class="cv-muted">, {{ item.school }}</span></span>
            <span class="cv-dates">{{ item.dates }}</span>
          </p>
        </div>
      </section>
      <section v-if="part === 'skills'" class="cv-section">
        <h3 class="cv-heading">Skills</h3>
        <dl class="cv-pairs">
          <template v-for="[label, items] in doc.skills" :key="label">
            <dt>{{ label }}</dt>
            <dd>{{ items }}</dd>
          </template>
        </dl>
      </section>
      <div v-if="part === 'more'" class="cv-split">
        <section class="cv-section">
          <h3 class="cv-heading">Certifications</h3>
          <ul class="cv-bullets">
            <li v-for="item in doc.certifications" :key="item">{{ item }}</li>
          </ul>
        </section>
        <section class="cv-section">
          <h3 class="cv-heading">Languages</h3>
          <p class="cv-text">{{ doc.languages }}</p>
          <h3 class="cv-heading cv-heading--next">Interests</h3>
          <p class="cv-text">{{ doc.interests }}</p>
        </section>
      </div>
      <section v-if="part === 'referees'" class="cv-section">
        <h3 class="cv-heading">Referees</h3>
        <ul class="cv-referees">
          <li v-for="person in doc.referees" :key="person.name">
            <strong>{{ person.name }}</strong>
            <span>{{ person.role }}</span>
            <span class="cv-muted">{{ person.org }}</span>
            <template v-if="contacts[person.name]">
              <a v-if="contacts[person.name].phone" :href="`tel:${contacts[person.name].phone.replace(/\s/g, '')}`">{{ contacts[person.name].phone }}</a>
              <a v-if="contacts[person.name].email" :href="`mailto:${contacts[person.name].email}`">{{ contacts[person.name].email }}</a>
            </template>
          </li>
        </ul>
        <p v-if="!hasContacts" class="cv-note">{{ doc.refereesNote }}</p>
      </section>
      </template>
    </article>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { cv } from '../cv.js'
import { profile } from '../content.js'
import { site } from '../site.js'
import RichText from '../components/RichText.vue'

const props = defineProps({
  lang: { type: String, required: true },
  t: { type: Object, required: true },
  focus: { type: String, default: '' },
})

// #/cv shows the main CV. #/cv/<version> shows one of the CV versions made for a kind of
// job (src/data/cvVersions.json, edited in the admin page): the parts it gives replace the
// main CV's, and everything else stays the same.
const version = computed(() => (props.focus ? site.cvVersions.find((v) => v.id === props.focus) || null : null))
const doc = computed(() => {
  if (!version.value) return cv
  const { id, name, use, ...parts } = version.value
  return { ...cv, ...parts }
})
const pdfHref = computed(() => (version.value ? `cv/suleiman-msaba-cv-${version.value.id}.pdf` : profile.links.cv))

const print = () => window.print()

const order = computed(() => doc.value.order || ['profile', 'experience', 'projects', 'education', 'skills', 'more', 'referees'])

// Referees' phone numbers and emails are never part of the site. They come in only when
// you print: from the private PDF script (?referees=..., base64url JSON, on your own
// computer), or from the admin page on this same device, which leaves them in this
// browser for a moment (pot4lio:print) and never sends them anywhere.
const toMap = (list) =>
  Object.fromEntries((list || []).filter((p) => p && p.name).map((p) => [p.name, { phone: p.phone || '', email: p.email || '' }]))

function readHandoff() {
  // The admin page's small preview never takes it: only the CV opened for printing does.
  if (window.self !== window.top) return null
  try {
    const raw = localStorage.getItem('pot4lio:print')
    if (!raw) return null
    localStorage.removeItem('pot4lio:print')
    const data = JSON.parse(raw)
    return Date.now() - data.at < 2 * 60 * 1000 ? data : null
  } catch {
    return null
  }
}

function readContacts(handoff) {
  if (handoff?.referees?.length) return toMap(handoff.referees)
  try {
    const raw = new URLSearchParams(window.location.search).get('referees')
    if (!raw) return {}
    const b64 = raw.replace(/-/g, '+').replace(/_/g, '/')
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    return toMap(JSON.parse(new TextDecoder().decode(bytes)))
  } catch {
    return {}
  }
}
const handoff = readHandoff()
const contacts = readContacts(handoff)
const hasContacts = Object.keys(contacts).length > 0

// Sent here by the admin page's "Print or save as PDF": open the print dialog once the
// fonts are ready.
onMounted(async () => {
  if (!handoff?.print) return
  try {
    await document.fonts?.ready
  } catch {
    // print anyway
  }
  setTimeout(() => window.print(), 700)
})
</script>

<style scoped>
.cv-page {
  max-width: 50rem;
  margin: 0 auto;
}

.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.25rem 2rem;
  margin-bottom: clamp(1.5rem, 3.5vw, 2.5rem);
}

.note {
  margin: 0.5rem 0 0;
  color: var(--muted);
  font-size: 0.9375rem;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.625rem;
}

/* The sheet: paper proportions, quiet type, a soft lift off the page. */
.sheet {
  padding: clamp(1.5rem, 6vw, 4rem) clamp(1.25rem, 6vw, 4.25rem);
  border: 1px solid var(--line);
  border-radius: clamp(0.75rem, 1.4vw, 1.125rem);
  background: var(--paper);
  box-shadow:
    0 1px 2px rgb(0 0 0 / 0.04),
    0 2rem 4rem -2rem rgb(17 17 17 / 0.22);
  font-size: 0.9375rem;
  line-height: 1.55;
}

/* Header: name and title, then the contact details in two small groups.
   Stacked on phones; side by side on wider screens and on paper. */
.sheet-head {
  display: grid;
  gap: 1.25rem;
  padding-bottom: 0.5rem;
}

@media (min-width: 44rem) {
  .sheet-head {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: start;
    gap: 2rem;
  }

  .cv-reach {
    text-align: right;
  }
}

.cv-reach {
  display: grid;
  gap: 0.625rem;
}

.cv-name {
  margin: 0;
  font-size: clamp(1.875rem, 1.5rem + 1.4vw, 2.5rem);
  font-weight: 600;
  line-height: 1.05;
  letter-spacing: -0.03em;
}

.cv-headline {
  display: flex;
  flex-direction: column;
  margin: 0.5rem 0 0;
  font-size: 1rem;
  font-weight: 500;
  line-height: 1.4;
}

/* Contact details: one per line, no separators. */
.cv-contact {
  margin: 0;
  padding: 0;
  list-style: none;
  color: var(--muted);
  font-size: 0.875rem;
  line-height: 1.55;
}

.cv-contact a {
  color: inherit;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.cv-contact a:hover {
  color: var(--ink);
  text-decoration: underline;
}

.cv-section {
  margin-top: 1.375rem;
}

/* Section headings: small capitals with a rule running to the edge. */
.cv-heading {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin: 0 0 0.625rem;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.cv-heading::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--line);
}

.cv-heading--next {
  margin-top: 1rem;
}

.cv-text {
  margin: 0;
  text-wrap: pretty;
}

.cv-entry + .cv-entry {
  margin-top: 0.875rem;
}

.cv-entry--tight + .cv-entry--tight {
  margin-top: 0.5rem;
}

/* Role on the left, dates on the right: the eye finds both at once. */
.cv-line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0 1rem;
  margin: 0;
}

.cv-dates {
  color: var(--muted);
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.cv-org {
  margin: 0;
  color: var(--muted);
}

.cv-bullets {
  margin: 0.375rem 0 0;
  padding-left: 1.0625rem;
}

.cv-bullets li {
  padding-left: 0.125rem;
  text-wrap: pretty;
}

.cv-bullets li + li {
  margin-top: 0.125rem;
}

.cv-bullets li::marker {
  color: var(--faint);
}

.cv-projects {
  display: grid;
  gap: 0.375rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.cv-projects li {
  text-wrap: pretty;
}

.cv-projects strong {
  margin-right: 0.375rem;
}

.cv-projects .cv-muted::before {
  content: '·';
  margin: 0 0.375rem;
}

.cv-muted,
.cv-note {
  color: var(--muted);
}

.cv-note {
  margin: 0.375rem 0 0;
  font-size: 0.8125rem;
}

.cv-pairs {
  display: grid;
  gap: 0.125rem 1.25rem;
  margin: 0;
}

.cv-pairs dt {
  font-weight: 600;
}

.cv-pairs dd {
  margin: 0 0 0.375rem;
  text-wrap: pretty;
}

@media (min-width: 44rem) {
  .cv-pairs {
    grid-template-columns: 10.5rem minmax(0, 1fr);
  }

  .cv-pairs dd {
    margin: 0;
  }
}

.cv-split {
  display: grid;
  gap: 0 2rem;
}

@media (min-width: 44rem) {
  .cv-split {
    grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  }

  .cv-referees {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem 1.25rem;
  }

  .cv-referees li {
    line-height: 1.32;
  }
}

/* Referees: three side by side where there is room. */
.cv-referees {
  display: grid;
  gap: 0.875rem 1.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (min-width: 44rem) {
  .cv-referees {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.cv-referees li {
  display: flex;
  flex-direction: column;
  line-height: 1.4;
}

.cv-referees a {
  color: inherit;
  text-decoration: none;
  overflow-wrap: anywhere;
}

/* Printing gives just the sheet: A4, black on white, one page. */
@media print {
  .bar {
    display: none;
  }

  .sheet {
    padding: 0;
    border: 0;
    border-radius: 0;
    box-shadow: none;
    background: #fff;
    color: #000;
    font-size: 9pt;
    line-height: 1.33;
  }

  .sheet-head {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 1.5rem;
    padding-bottom: 0.25rem;
  }

  .cv-reach {
    gap: 0.35rem;
    text-align: right;
  }

  .cv-contact {
    font-size: 8.8pt;
    line-height: 1.4;
  }

  .cv-headline {
    margin-top: 0.3rem;
  }

  .cv-name {
    font-size: 21pt;
  }

  .cv-bullets {
    margin-top: 0.2rem;
  }

  .cv-bullets li + li {
    margin-top: 0;
  }

  .cv-entry + .cv-entry {
    margin-top: 0.55rem;
  }

  .cv-projects {
    gap: 0.15rem;
  }

  .cv-pairs {
    grid-template-columns: 9.5rem minmax(0, 1fr);
  }

  .cv-pairs dd {
    margin: 0;
  }

  .cv-split {
    grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  }

  .cv-referees {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem 1.25rem;
  }

  .cv-referees li {
    line-height: 1.32;
  }

  .cv-section {
    margin-top: 0.62rem;
  }

  .cv-heading {
    margin-bottom: 0.35rem;
  }

  .cv-entry--tight + .cv-entry--tight {
    margin-top: 0.15rem;
  }

  .cv-entry,
  .cv-pairs dt,
  .cv-pairs dd,
  .cv-projects li,
  .cv-referees li {
    break-inside: avoid;
  }

  .cv-heading {
    break-after: avoid;
  }
}
</style>
