<script setup>
import { ref, watch } from 'vue';
import BelegAnsicht from './BelegAnsicht.vue';
import PhasenFeld from './PhasenFeld.vue';
import LoeschKnopf from './LoeschKnopf.vue';
import { grundbetragStandard, neuePosition, neuerPosten, STATUS, STUFEN } from '../ui/formular.js';
import { text } from '../rechnen/geld.js';
import { nummeriere } from '../belege/zustand.js';
import { sprung } from '../ui/sprung.js';

const props = defineProps({
  form: { type: Object, required: true }, person: { type: Object, required: true }, name: { type: String, required: true },
  feld: { type: String, required: true }, kind: Boolean, elternNamen: { type: Array, default: () => [] },
});
const offen = ref(null);
// Sprung aus dem Text: Details und Beleg des Postens öffnen
watch(() => sprung.nr, () => {
  const id = sprung.aktiv.startsWith('posten/') ? sprung.aktiv.slice(7) : '';
  if (props.person[props.feld].some((x) => x.id === id)) offen.value = id;
}, { immediate: true });
const phaseId = () => props.form.phasen[sprung.phase ?? 0]?.id ?? '';
const neu = () => props.person[props.feld].push(props.feld === 'bedarf' ? neuePosition() : neuerPosten());
const weg = (id) => { props.person[props.feld] = props.person[props.feld].filter((x) => x.id !== id); };
const standard = (x, i) => {
  if (x.art !== 'grundbetrag') return '';
  const s = grundbetragStandard(props.form, props.person, i);
  return s == null ? '' : text(s);
};
const HINWEIS = {
  wohnkosten: 'Ganze Wohnkosten eingeben. Der Wohnkostenanteil der Kinder wird automatisch abgezogen.',
  wohnanteil: 'Wird bei den Wohnkosten des betreuenden Elternteils abgezogen.',
  grundbetrag: 'Leer lassen für den Standardwert nach den Luzerner Richtlinien.',
};
</script>
<template>
  <div class="overflow-x-auto">
    <table class="w-full border-separate border-spacing-x-1 border-spacing-y-1 text-sm">
      <thead class="text-left text-xs text-base-content/70">
        <tr>
          <th class="min-w-40 font-medium">Bezeichnung</th>
          <th v-if="feld === 'bedarf'" class="min-w-38 font-medium">Existenzminimum</th>
          <th v-for="(p, i) in form.phasen" :key="p.id" class="min-w-24 text-right font-medium">{{ form.phasen.length > 1 ? `Phase ${i + 1}` : 'Fr. pro Monat' }}</th>
          <th class="w-24"></th>
        </tr>
      </thead>
      <tbody v-for="x in person[feld]" :key="x.id" :data-ziel="`posten/${x.id}`">
        <tr>
          <td><input v-model="x.text" class="input input-sm w-full" :aria-label="`${name}: Bezeichnung`" :title="HINWEIS[x.art] ?? x.text" /></td>
          <td v-if="feld === 'bedarf'">
            <select v-model="x.stufe" class="select select-sm w-full" :aria-label="`${x.text}: Stufe`"><option v-for="s in STUFEN" :key="s.id" :value="s.id" :title="s.text">{{ s.kurz }}</option></select>
          </td>
          <td v-for="(p, i) in form.phasen" :key="p.id" :data-phase="i"><PhasenFeld :karte="x.betraege" :phasen="form.phasen" :i="i" :standard="standard(x, i)" :name="`${name}, ${x.text}`" /></td>
          <td class="whitespace-nowrap text-right">
            <button type="button" class="btn btn-ghost btn-xs" :aria-expanded="offen === x.id" @click="offen = offen === x.id ? null : x.id" :title="x.fundstellen.length ? 'Mit Belegseite' : ''">Details<span v-if="x.fundstellen.length" class="badge badge-xs">PDF</span></button>
            <LoeschKnopf :titel="`${x.text || 'Posten'} löschen`" @loeschen="weg(x.id)" />
          </td>
        </tr>
        <tr v-if="offen === x.id">
          <td :colspan="form.phasen.length + (feld === 'bedarf' ? 3 : 2)">
            <div class="sticky left-1 grid w-[calc(100vw-4.75rem)] gap-2 rounded-box bg-base-200 p-3 sm:grid-cols-2 lg:w-auto">
              <p v-if="HINWEIS[x.art]" class="text-xs sm:col-span-2">{{ HINWEIS[x.art] }}</p>
              <template v-if="feld === 'bedarf'">
                <label class="block text-xs">Status<select v-model="x.status" class="select select-sm w-full"><option v-for="s in STATUS" :key="s.id" :value="s.id">{{ s.text }}</option></select></label>
                <label v-if="kind" class="block text-xs">Kosten fallen an bei<select v-model="x.bei" class="select select-sm w-full"><option value="">– Obhutsinhaber –</option><option v-for="e in elternNamen" :key="e.id" :value="e.id">{{ e.text }}</option></select></label>
                <label class="block text-xs">Herleitung<input v-model="x.herleitung" class="input input-sm w-full" placeholder="z. B. 20 Tage zu Fr. 11.--" /></label>
              </template>
              <label v-if="kind && feld === 'einkommen'" class="block text-xs" title="Wirkt nur bei alternierender Obhut: Wer die Zulagen bezieht, behält sie. Bei alleiniger Obhut sind sie zusätzlich zum Beitrag geschuldet.">Bezogen von (bei alternierender Obhut)<select v-model="x.bezug" class="select select-sm w-full"><option value="">– nicht angegeben –</option><option v-for="e in elternNamen" :key="e.id" :value="e.id">{{ e.text }}</option></select></label>
              <label class="block text-xs">Beleg<input v-model="x.beleg" class="input input-sm w-full" placeholder="z. B. kläg.Bel. 4" /></label>
              <label v-if="feld === 'einkommen'" class="flex items-center gap-2 text-sm"><input v-model="x.hypothetisch" type="checkbox" class="checkbox checkbox-sm" /> hypothetisches Einkommen</label>
              <label class="block text-xs sm:col-span-2">Würdigung (erscheint im Text)<textarea v-model="x.wuerdigung" rows="2" class="textarea textarea-sm w-full"></textarea></label>
              <BelegAnsicht v-if="x.fundstellen.length" class="sm:col-span-2" :fundstellen="x.fundstellen" :phase="phaseId()" @nummer="(n) => n.fertig(nummeriere(form, n))" />
            </div>
          </td>
        </tr>
      </tbody>
    </table>
    <button type="button" class="btn btn-ghost btn-xs mt-1" @click="neu">+ Posten</button>
    <button v-if="kind && feld === 'bedarf'" type="button" class="btn btn-ghost btn-xs mt-1" title="Für den zweiten Haushalt bei alternierender Obhut" @click="person.bedarf.push(neuePosition('Wohnkostenanteil', 'be', 'wohnanteil'))">+ Wohnkostenanteil</button>
  </div>
</template>
