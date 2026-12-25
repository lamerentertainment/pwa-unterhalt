<script setup>
import { computed } from 'vue';
import PhasenFeld from './PhasenFeld.vue';
import { namenVon } from '../ui/formular.js';
import { KONFESSIONEN } from '../steuern/schaetzung.js';
import { EINHEITEN } from '../steuern/gemeinden.js';
import { F } from '../texte/sprache.js';

const props = defineProps({ form: { type: Object, required: true }, steuern: { type: Object, default: null }, abweichend: Boolean, bereit: Boolean });
defineEmits(['uebernehmen']);
const namen = computed(() => namenVon(props.form));
const GEMEINDEN = Object.keys(EINHEITEN[Math.max(...Object.keys(EINHEITEN).map(Number))]);
const TARIF = [{ id: 'auto', text: 'automatisch' }, { id: 'ja', text: 'ja' }, { id: 'nein', text: 'nein' }];
const Fj = (x) => F(Math.round(x * 100));
const spalten = computed(() => (props.steuern?.schaetzung ?? []).flatMap((s, i) => props.form.eltern.filter((e) => s.eltern[e.id])
  .map((e) => ({ id: e.id, i, s, r: s.eltern[e.id], einheiten: props.steuern.einheiten[i][e.id] }))));
const zeilen = computed(() => {
  const abzug = (teil) => [...new Set(spalten.value.flatMap((c) => c.r[teil].abzuege.map((x) => x.text)))]
    .map((text) => ({ text, wert: (c) => { const x = c.r[teil].abzuege.find((y) => y.text === text); return x ? `– ${Fj(x.betrag)}` : ''; } }));
  return [
    { text: 'Eigene Einkünfte', wert: (c) => Fj(c.r.eigene) },
    { text: 'Erhaltener Unterhalt, Familienzulagen', wert: (c) => (c.r.erhalten ? Fj(c.r.erhalten) : '') },
    { titel: 'Kanton und Gemeinde' }, ...abzug('kanton'),
    { text: 'Steuerbar', wert: (c) => Fj(c.r.kanton.steuerbar), fett: true },
    { text: 'Tarif', wert: (c) => `${c.r.tarif === 'familie' ? 'Familien' : 'Alleinstehende'}, ${String(c.r.einheiten).replace('.', ',')} Einh.` },
    { text: 'Steuer', wert: (c) => Fj(c.r.kanton.steuer) },
    { titel: 'Direkte Bundessteuer' }, ...abzug('bund'),
    { text: 'Steuerbar', wert: (c) => Fj(c.r.bund.steuerbar), fett: true },
    { text: 'Steuer', wert: (c) => Fj(c.r.bund.steuer) },
    { titel: 'Ergebnis' },
    { text: 'Total pro Jahr, mit Personalsteuer', wert: (c) => Fj(c.r.total) },
    { text: 'Pro Monat', wert: (c) => F(c.r.monat), fett: true },
    ...props.form.kinder.filter((k) => spalten.value.some((c) => c.s.kinder[k.id]?.bei === c.id))
      .map((k) => ({ text: `davon Anteil ${namen.value[k.id]}`, wert: (c) => (c.s.kinder[k.id]?.bei === c.id ? F(c.s.kinder[k.id].betrag) : '') })),
  ];
});
const hinweise = computed(() => {
  const h = new Set();
  for (const c of spalten.value) {
    if (c.s.jahr !== c.s.tarifjahr) h.add(`Für ${c.s.jahr} sind keine Tarife hinterlegt. Verwendet werden jene für ${c.s.tarifjahr}.`);
    if (c.einheiten.jahr !== c.s.jahr) h.add(`Die Steuereinheiten der Gemeinden für ${c.s.jahr} sind nicht hinterlegt. Verwendet werden jene für ${c.einheiten.jahr}.`);
    if (c.s.stabil && c.s.festgelegt) h.add(`Phase ${c.i + 1}: Ob ein Kinderbeitrag geschuldet ist, hängt hier von den Steuern selbst ab. Gerechnet ist, wie wenn ${c.s.festgelegt.map((id) => namen.value[id]).join(' und ')} Kinderalimente erhielte (Familientarif, Kinderabzug). Bitte prüfen.`);
    if (!c.s.stabil) h.add(`Phase ${c.i + 1}: Steuern und Unterhalt beeinflussen sich so stark, dass sich kein fester Wert ergibt. Den Betrag bitte prüfen.`);
  }
  return [...h];
});
</script>
<template>
  <section class="space-y-3" data-ziel="steuern/schaetzung">
    <h2 class="font-semibold">Steuern schätzen</h2>
    <p class="text-xs text-base-content/70">Für Wohnsitz im Kanton Luzern, getrennt besteuert, ohne Vermögenssteuer. Einkommen, Unterhalt und Bedarf stammen aus dem Fall. Steuern und Unterhalt werden aufeinander abgestimmt.</p>
    <div v-for="e in form.eltern" :key="e.id" class="space-y-2 rounded-box border border-base-300 p-3">
      <h3 class="text-sm font-medium">{{ namen[e.id] }}</h3>
      <div class="grid items-end gap-2 sm:grid-cols-3">
        <label class="block text-xs">Gemeinde<select v-model="e.steuer.gemeinde" class="select select-sm w-full" :aria-label="`${namen[e.id]}: Gemeinde`"><option value="">– nicht schätzen –</option><option value="hand">Einheiten von Hand</option><option v-for="g in GEMEINDEN" :key="g">{{ g }}</option></select></label>
        <label v-if="e.steuer.gemeinde === 'hand'" class="block text-xs">Einheiten<input v-model.lazy="e.steuer.einheiten" class="input input-sm w-full text-right" inputmode="decimal" placeholder="z. B. 3,52" /></label>
        <label v-else class="block text-xs">Kirchensteuer<select v-model="e.steuer.konfession" class="select select-sm w-full" :aria-label="`${namen[e.id]}: Kirchensteuer`"><option v-for="k in KONFESSIONEN" :key="k.id" :value="k.id">{{ k.text }}</option></select></label>
        <label class="block text-xs">Familientarif<select v-model="e.steuer.familientarif" class="select select-sm w-full" :aria-label="`${namen[e.id]}: Familientarif`"><option v-for="t in TARIF" :key="t.id" :value="t.id">{{ t.text }}</option></select></label>
      </div>
      <details v-if="e.steuer.gemeinde" class="text-xs">
        <summary class="cursor-pointer">Weitere Einkünfte und Abzüge pro Jahr</summary>
        <div v-for="(p, i) in form.phasen" :key="p.id" class="mt-2 grid gap-2 sm:grid-cols-2">
          <div>Einkünfte{{ form.phasen.length > 1 ? `, Phase ${i + 1}` : '' }}, z. B. Eigenmietwert<PhasenFeld :karte="e.steuer.einkuenfte" :phasen="form.phasen" :i="i" :name="`${namen[e.id]}, weitere steuerbare Einkünfte`" /></div>
          <div>Abzüge{{ form.phasen.length > 1 ? `, Phase ${i + 1}` : '' }}, z. B. Säule 3a, Schuldzinsen<PhasenFeld :karte="e.steuer.abzuege" :phasen="form.phasen" :i="i" :name="`${namen[e.id]}, weitere Abzüge`" /></div>
        </div>
      </details>
    </div>
  </section>
  <p v-if="!bereit" class="mt-4 text-sm">Die Schätzung erscheint, sobald der Fall gerechnet werden kann. Was noch fehlt, steht rechts.</p>
  <p v-else-if="steuern?.fehler" role="alert" class="mt-4 text-sm text-error">{{ steuern.fehler }}</p>
  <section v-else-if="spalten.length" class="mt-6 space-y-3">
    <div class="flex flex-wrap items-center gap-3">
      <button type="button" class="btn btn-primary btn-sm" :disabled="!abweichend" @click="$emit('uebernehmen')">{{ abweichend ? 'In den Bedarf übernehmen' : 'Im Bedarf übernommen' }}</button>
      <span v-if="abweichend" class="text-xs text-base-content/70">Ersetzt die bisherigen Posten der Stufe «Steuern».</span>
    </div>
    <ul v-if="hinweise.length" class="list-disc pl-5 text-sm"><li v-for="h in hinweise" :key="h">{{ h }}</li></ul>
    <div class="overflow-x-auto">
      <table class="w-full text-sm tabular-nums">
        <thead><tr class="border-b border-base-300"><th class="text-left font-medium">Pro Jahr</th><th v-for="c in spalten" :key="c.id + c.i" class="px-2 py-1 text-right font-medium">{{ namen[c.id] }}<span v-if="form.phasen.length > 1" class="block text-xs font-normal">Phase {{ c.i + 1 }}</span></th></tr></thead>
        <tbody>
          <tr v-for="(z, i) in zeilen" :key="i" class="border-b border-base-200">
            <th v-if="z.titel" :colspan="spalten.length + 1" class="pt-3 text-left font-medium">{{ z.titel }}</th>
            <template v-else><td class="py-0.5" :class="{ 'font-medium': z.fett }">{{ z.text }}</td><td v-for="c in spalten" :key="c.id + c.i" class="whitespace-nowrap px-2 text-right" :class="{ 'font-medium': z.fett }">{{ z.wert(c) }}</td></template>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
