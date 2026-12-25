<script setup>
import { computed } from 'vue';
import PdfSeite from './PdfSeite.vue';
import { betraege } from '../belege/regeln.js';
import { kasten } from '../belege/zeilen.js';
import { alle, pdf, seiten, setzeBetrag, z } from '../belege/zustand.js';
import { text } from '../rechnen/geld.js';

const seite = computed(() => seiten.value.find((s) => s.nr === z.seite));
const aktiv = computed(() => alle().find((v) => v.id === z.aktiv));
const funde = computed(() => (aktiv.value?.funde ?? []).filter((f) => f.seite === z.seite));
const zahlen = computed(() => (seite.value?.zeilen ?? []).flatMap((l) => betraege(l.text, true).map((b) => ({ ...b, seite: z.seite, zeile: l.text.trim(), k: kasten(l, b.von, b.bis) }))));
const lage = (k, rand = 0) => ({
  left: `${((k.x - rand) / seite.value.breite) * 100}%`, top: `${((k.y - rand) / seite.value.hoehe) * 100}%`,
  width: `${((k.w + 2 * rand) / seite.value.breite) * 100}%`, height: `${((k.h + 2 * rand) / seite.value.hoehe) * 100}%`,
});
const uebernehmen = (b) => setzeBetrag(b.rappen, { seite: b.seite, zeile: b.zeile, ...b.k });
</script>
<template>
  <p v-if="!seite" class="text-sm text-base-content/70">Hier erscheint die Seite mit der Fundstelle, sobald ein PDF eingelesen ist.</p>
  <template v-else>
    <div class="mb-2 flex items-center gap-2 text-sm">
      <button type="button" class="btn btn-sm" :disabled="z.seite <= 1" aria-label="Vorherige Seite" @click="z.seite -= 1">‹</button>
      <span>Seite {{ z.seite }} von {{ seiten.length }}</span>
      <button type="button" class="btn btn-sm" :disabled="z.seite >= seiten.length" aria-label="Nächste Seite" @click="z.seite += 1">›</button>
      <span class="ml-auto text-xs text-base-content/70">{{ seite.quelle === 'scan' ? 'Texterkennung' : 'Text aus dem PDF' }}. Klick auf einen Betrag setzt ihn beim gewählten Vorschlag ein.</span>
    </div>
    <PdfSeite :pdf="pdf" :nr="z.seite">
      <div v-for="(f, i) in funde" :key="`f${i}`" class="fund pointer-events-none absolute rounded-sm" :style="lage(f, 2)"></div>
      <button v-for="(b, i) in zahlen" :key="`${z.seite}-${i}`" type="button" class="absolute cursor-pointer rounded-sm hover:bg-primary/25 focus-visible:bg-primary/25" :style="lage(b.k, 1)" :aria-label="`Betrag ${text(b.rappen)} einsetzen`" @click="uebernehmen(b)"></button>
    </PdfSeite>
  </template>
</template>
