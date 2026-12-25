<script setup>
// Belegseite zu einem Posten, mit markierter Fundstelle
import { computed, nextTick, ref, watch } from 'vue';
import PdfSeite from './PdfSeite.vue';
import { dokumente, ladeDokument, oeffneDokument } from '../belege/zustand.js';

const props = defineProps({ fundstellen: { type: Array, required: true }, phase: { type: String, default: '' } });
defineEmits(['nummer']);
const seiten = computed(() => props.fundstellen.reduce((l, f) => {
  const s = l.find((x) => x.pdf === f.pdf && x.seite === f.seite);
  if (s) s.funde.push(f);
  else l.push({ pdf: f.pdf, datei: f.datei, seite: f.seite, funde: [f] });
  return l;
}, []));
const n = ref(0);
watch(() => [props.phase, props.fundstellen.length], () => { n.value = Math.max(0, seiten.value.findIndex((s) => s.funde.some((f) => f.phase === props.phase))); }, { immediate: true });
const s = computed(() => seiten.value[n.value] ?? seiten.value[0]);
const pdf = computed(() => dokumente.get(s.value.pdf) ?? null);
const rahmen = ref(null);
const datei = ref(null);
const meldung = ref('');
const fehlt = ref(false);
watch(() => s.value.pdf, async (id) => {
  fehlt.value = false;
  const da = await ladeDokument(id).catch(() => false);
  if (id === s.value.pdf) fehlt.value = !da;
}, { immediate: true });
const lage = (f) => ({ left: `${f.x * 100 - 0.4}%`, top: `${f.y * 100 - 0.3}%`, width: `${f.w * 100 + 0.8}%`, height: `${f.h * 100 + 0.6}%` });
async function zurStelle() {
  await nextTick();
  const r = rahmen.value;
  const f = r?.querySelector('.fund');
  if (r) r.scrollTop = f ? f.offsetTop - r.clientHeight / 3 : 0;
}
async function waehle(e) {
  const d = e.target.files[0];
  e.target.value = '';
  if (!d) return;
  meldung.value = 'Wird geöffnet';
  try {
    meldung.value = (await oeffneDokument(await d.arrayBuffer(), s.value.pdf)) ? '' : `«${d.name}» ist nicht das PDF, aus dem dieser Betrag stammt.`;
  } catch {
    meldung.value = 'Die Datei lässt sich nicht öffnen.';
  }
}
</script>
<template>
  <div class="space-y-2">
    <div class="flex flex-wrap items-center gap-1 text-xs">
      <span class="font-medium">Beleg</span>
      <button v-for="(x, i) in seiten" :key="`${x.pdf}${x.seite}`" type="button" class="btn btn-xs" :class="x === s ? 'btn-neutral' : 'font-normal'" @click="n = i">S. {{ x.seite }}</button>
      <span class="min-w-0 truncate text-base-content/70">{{ s.datei }}</span>
      <label class="ml-auto flex items-center gap-1">Belegnummer<input :value="s.funde[0].nr ?? ''" class="input input-xs w-32" placeholder="z. B. 4" @change="$emit('nummer', { id: s.pdf, beleg: s.funde[0].beleg || s.seite, nr: $event.target.value, fertig: (t) => { $event.target.value = t; } })" /></label>
    </div>
    <div v-if="pdf" ref="rahmen" class="relative max-h-[60vh] overflow-y-auto">
      <PdfSeite :pdf="pdf" :nr="s.seite" @bereit="zurStelle"><div v-for="(f, i) in s.funde.filter((x) => x.w > 0)" :key="i" class="fund pointer-events-none absolute rounded-sm" :style="lage(f)"></div></PdfSeite>
    </div>
    <div v-else-if="fehlt" class="flex flex-wrap items-center gap-2 text-xs">
      <span>Das PDF ist in diesem Browser nicht gespeichert.</span>
      <button type="button" class="btn btn-xs" @click="datei.click()">PDF öffnen</button>
      <input ref="datei" type="file" accept="application/pdf,.pdf" class="hidden" aria-label="PDF zum Beleg öffnen" @change="waehle" />
    </div>
    <p v-if="meldung" role="status" class="text-xs">{{ meldung }}</p>
  </div>
</template>
