<script setup>
import { computed, ref } from 'vue';
import { dispositivHtml, dispositivText, esc, erwaegungenHtml, erwaegungenText } from '../texte/ausgabe.js';
import { lesbar } from '../ui/formular.js';
import { F, zeitraum } from '../texte/sprache.js';
import { kopiere } from '../ui/kopieren.js';
import { lesKlick } from '../ui/sprung.js';

const props = defineProps({ ergebnis: { type: Object, required: true }, namen: { type: Object, required: true }, steuernVeraltet: Boolean });
const emit = defineEmits(['steuern', 'sprung']);
const ansicht = ref('ergebnis');
const nr = ref('1');
const meldung = ref('');
const t = computed(() => props.ergebnis.text);
const ausgabe = computed(() => (ansicht.value === 'dispositiv'
  ? { html: dispositivHtml(t.value.dispositiv), ansicht: dispositivHtml(t.value.dispositiv, 1, true), text: dispositivText(t.value.dispositiv) }
  : { html: erwaegungenHtml(t.value.erwaegungen, nr.value || '1'), ansicht: erwaegungenHtml(t.value.erwaegungen, nr.value || '1', true), text: erwaegungenText(t.value.erwaegungen, nr.value || '1') }));
// ausgabe.js maskiert alle Eingaben; hier kommen nur die Markierungen der Platzhalter dazu
const markiert = computed(() => {
  const offen = new Set(t.value.offen.map((o) => `[${esc(o)}]`));
  return ausgabe.value.ansicht.replace(/\[[^\]<]+\]/g, (m) => (offen.has(m) ? `<mark>${m}</mark>` : m));
});
const STUFE = { mangel: 'Mankofall', teilweise: 'nicht alle erweiterten Posten gedeckt', familienrechtlich: '' };
const total = (b) => (b.ehegatte != null ? b.ehegatte : b.bar + b.betreuung);
function klick(e) {
  // Markieren von Text ist kein Klick
  if (e.type === 'click' && !getSelection().isCollapsed) return;
  const k = lesKlick(e.target);
  if (k) { e.preventDefault(); emit('sprung', { ...k, el: e.target }); }
}
const q = (keys) => (keys?.length ? { 'data-quelle': keys.join(' '), tabindex: 0 } : {});
async function kopieren() {
  meldung.value = (await kopiere(ausgabe.value)) ? 'Kopiert' : 'Kopieren nicht möglich';
  setTimeout(() => { meldung.value = ''; }, 2500);
}
</script>
<template>
  <div v-if="ergebnis.fehler.length" class="text-sm">
    <h2 class="mb-2 font-semibold">Noch nötig für die Berechnung</h2>
    <ul class="list-disc space-y-1 pl-5"><li v-for="(f, i) in ergebnis.fehler" :key="i"><b class="font-medium">{{ f.ort }}:</b> {{ f.text }}</li></ul>
  </div>
  <template v-else>
    <div v-if="steuernVeraltet" role="status" class="mb-3 flex flex-wrap items-center gap-2 rounded-box bg-warning/20 p-2 text-sm">Die geschätzten Steuern passen nicht mehr zum Fall.<button type="button" class="btn btn-sm" @click="$emit('steuern')">Steuern nachführen</button></div>
    <div class="mb-3 flex flex-wrap items-center gap-2">
      <div role="tablist" class="tabs tabs-box tabs-sm">
        <button v-for="a in [['ergebnis', 'Ergebnis'], ['erwaegungen', 'Erwägungen'], ['dispositiv', 'Dispositiv']]" :key="a[0]" type="button" role="tab" class="tab" :class="{ 'tab-active': ansicht === a[0] }" :aria-selected="ansicht === a[0]" @click="ansicht = a[0]">{{ a[1] }}</button>
      </div>
      <template v-if="ansicht !== 'ergebnis'">
        <label v-if="ansicht === 'erwaegungen'" class="flex items-center gap-1 text-xs">E. <input v-model.trim="nr" class="input input-xs w-12" aria-label="Nummer der Erwägung" /></label>
        <button type="button" class="btn btn-primary btn-sm ml-auto" @click="kopieren">{{ meldung || 'Für Word kopieren' }}</button>
      </template>
    </div>
    <div v-if="ansicht === 'ergebnis'" class="klickbar space-y-4 text-sm" @click="klick" @keydown.enter="klick">
      <div v-for="(p, pi) in t.phasen" :key="p.nr" :data-phase="pi">
        <h3 class="font-medium">{{ t.phasen.length > 1 ? `Phase ${p.nr}: ` : '' }}{{ zeitraum(p) }}</h3>
        <p v-if="STUFE[p.ergebnis.stufe]" class="text-warning">{{ STUFE[p.ergebnis.stufe] }}</p>
        <table class="mt-1 w-full"><tbody>
          <tr v-for="(b, i) in p.ergebnis.beitraege" :key="i" v-bind="q(t.quellen.beitrag[b.fuer])" class="border-b border-base-300">
            <td class="py-1">{{ namen[b.fuer] }}<span class="text-xs text-base-content/70"> · von {{ namen[b.von] }}{{ b.betreuung ? `, davon Betreuungsunterhalt ${F(b.betreuung)}` : '' }}</span></td>
            <td class="py-1 text-right font-medium tabular-nums">{{ F(total(b)) }}</td>
          </tr>
          <tr v-for="v in p.ergebnis.volljaehrige" :key="v.id" v-bind="q(t.quellen.beitrag[v.id])"><td class="py-1" colspan="2">{{ namen[v.id] }}: volljährig, siehe Dispositiv</td></tr>
          <tr v-bind="q(t.quellen.ueberschuss)"><td class="py-1 text-base-content/70">Überschuss</td><td class="py-1 text-right tabular-nums text-base-content/70">{{ F(p.ergebnis.ueberschuss) }}</td></tr>
        </tbody></table>
      </div>
      <div v-if="t.warnungen.length"><h3 class="font-medium">Auffällig</h3><ul class="list-disc pl-5"><li v-for="(w, i) in t.warnungen" :key="i">Phase {{ w.phase }}: {{ lesbar(w.text, namen) }}</li></ul></div>
      <div v-if="t.offen.length"><h3 class="font-medium">Im Text noch offen</h3><ul class="list-disc pl-5"><li v-for="o in t.offen" :key="o" v-bind="q(t.quellen.offen[o])">{{ o }}</li></ul></div>
    </div>
    <div v-else class="vorschau klickbar text-sm" @click="klick" @keydown.enter="klick" v-html="markiert"></div>
  </template>
</template>
