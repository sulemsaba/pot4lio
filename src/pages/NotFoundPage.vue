<template>
  <div class="not-found">
    <p class="code reveal" :style="{ '--i': 1 }">404</p>
    <div class="card reveal" :style="{ '--i': 2 }">
      <h1 class="headline swap" tabindex="-1" data-page-title><RichText :text="t.notFoundTitle" /></h1>
      <p class="lede swap">{{ t.notFoundText }}</p>
      <div class="actions">
        <a class="button button--ink" href="#/"><span class="swap">{{ t.notFoundHome }}</span></a>
        <a class="button" href="#/work"><span class="swap">{{ t.heroWork }}</span></a>
        <a class="button" href="#/contact"><span class="swap">{{ t.nav.contact }}</span></a>
      </div>
      <p class="word swap"><b>Pole</b> <span>{{ t.notFoundWord }}</span></p>
    </div>
  </div>
</template>

<script setup>
import RichText from '../components/RichText.vue'

// For an address after # that the site does not know (#/somewhere). Addresses before the #
// that do not exist get 404.html from the host instead.
defineProps({
  lang: { type: String, required: true },
  t: { type: Object, required: true },
  focus: { type: String, default: '' },
})
</script>

<style scoped>
.not-found {
  max-width: 40rem;
  margin: 0 auto;
  padding: clamp(1rem, 6vh, 4rem) 0 clamp(2rem, 8vh, 5rem);
}
.code {
  margin: 0 0 1.25rem;
  color: var(--muted);
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
}
.card {
  padding: var(--pad);
  border-radius: var(--radius);
  background: var(--soft);
}
.headline {
  margin: 0;
  font-size: clamp(2rem, 6vw, 3rem);
  line-height: 1.05;
  letter-spacing: -0.035em;
  text-wrap: balance;
}
.headline :deep(strong) {
  color: var(--ink);
}
.lede {
  margin: 1rem 0 0;
  max-width: 34ch;
  color: var(--muted);
  font-size: 1.0625rem;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 1.5rem;
}
.word {
  display: flex;
  gap: 0.75rem;
  align-items: baseline;
  margin: 1.75rem 0 0;
  padding-top: 1.25rem;
  border-top: 1px solid var(--line);
  font-size: 0.9375rem;
}
.word span {
  color: var(--muted);
}
</style>
