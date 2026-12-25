<script setup>
import { computed } from 'vue';
import LoeschKnopf from './LoeschKnopf.vue';
import { namenVon, neueAnpassung } from '../ui/formular.js';

const props = defineProps({ form: { type: Object, required: true } });
const namen = computed(() => namenVon(props.form));
const ARTEN = [
  { id: 'ueberschussanteil', text: 'Überschussanteil' }, { id: 'barunterhalt', text: 'Barunterhalt' },
  { id: 'ehegattenunterhalt_hoechstens', text: 'Ehegatte höchstens' },
];
const TEXTE = [
  { id: 'obhut', text: 'Obhut und Betreuung' }, { id: 'ueberschuss', text: 'Verteilung des Überschusses' },
  { id: 'beteiligung', text: 'Beteiligung des obhutsberechtigten Elternteils' }, { id: 'ehegatte', text: 'Ehegattenunterhalt (Grundsatz, Dauer)' },
];
const weg = (id) => { props.form.anpassungen = props.form.anpassungen.filter((a) => a.id !== id); };
</script>
<template>
  <section class="space-y-2" data-ziel="ermessen/anpassungen">
    <h2 class="font-semibold">Abweichungen von der Rechnung</h2>
    <p class="text-xs text-base-content/70">Jede Abweichung braucht eine Begründung. Sie erscheint im Text, ohne Schlusspunkt eingeben.</p>
    <div v-for="a in form.anpassungen" :key="a.id" class="grid items-end gap-2 rounded-box border border-base-300 p-3 sm:grid-cols-4">
      <label class="block text-xs">Phase<select v-model="a.phase" class="select select-sm w-full"><option v-for="(p, i) in form.phasen" :key="p.id" :value="p.id">Phase {{ i + 1 }}</option></select></label>
      <label class="block text-xs">Was<select v-model="a.art" class="select select-sm w-full"><option v-for="x in ARTEN" :key="x.id" :value="x.id">{{ x.text }}</option></select></label>
      <label v-if="a.art !== 'ehegattenunterhalt_hoechstens'" class="block text-xs">Kind<select v-model="a.kind" class="select select-sm w-full"><option value="">– wählen –</option><option v-for="k in form.kinder" :key="k.id" :value="k.id">{{ namen[k.id] }}</option></select></label>
      <label class="block text-xs">Neuer Betrag<input v-model.lazy="a.betrag" class="input input-sm w-full text-right" inputmode="decimal" /></label>
      <label class="block text-xs sm:col-span-3">Begründung<input v-model="a.grund" class="input input-sm w-full" /></label>
      <LoeschKnopf class="justify-self-end" text="Entfernen" titel="Abweichung entfernen" @loeschen="weg(a.id)" />
    </div>
    <button type="button" class="btn btn-sm" @click="form.anpassungen.push(neueAnpassung(form.phasen[0].id))">+ Abweichung</button>
  </section>
  <section class="mt-6 space-y-2">
    <h2 class="font-semibold">Würdigungen</h2>
    <p class="text-xs text-base-content/70">Was hier leer bleibt und nötig ist, erscheint im Text als Platzhalter.</p>
    <label v-for="t in TEXTE" :key="t.id" :data-ziel="`ermessen/${t.id}`" class="block text-xs">{{ t.text }}<textarea v-model="form.wuerdigung[t.id]" rows="3" class="textarea textarea-sm w-full"></textarea></label>
  </section>
  <section class="mt-6 space-y-2" data-ziel="ermessen/dispositiv">
    <h2 class="font-semibold">Dispositiv</h2>
    <div class="grid items-end gap-2 sm:grid-cols-3">
      <label class="block text-xs">Anpassung an die Teuerung<select v-model="form.teuerung" class="select select-sm w-full"><option value="offen">offen (Platzhalter)</option><option value="ja">ja</option><option value="nein">nein</option></select></label>
      <template v-if="form.teuerung === 'ja'">
        <label class="block text-xs">Indexstand<input v-model="form.teuerungStand" class="input input-sm w-full" placeholder="z. B. Dezember 2026" /></label>
        <label class="block text-xs">Punkte<input v-model="form.teuerungPunkte" class="input input-sm w-full" /></label>
      </template>
    </div>
    <label class="flex items-center gap-2 text-sm"><input v-model="form.geleistet.aktiv" type="checkbox" class="checkbox checkbox-sm" /> Bereits geleistete Zahlungen anrechnen</label>
    <div v-if="form.geleistet.aktiv" class="grid gap-2 sm:grid-cols-3">
      <label class="block text-xs">Geleistet von<select v-model="form.geleistet.von" class="select select-sm w-full"><option v-for="e in form.eltern" :key="e.id" :value="e.id">{{ namen[e.id] }}</option></select></label>
      <label class="block text-xs">Betrag<input v-model.lazy="form.geleistet.betrag" class="input input-sm w-full text-right" inputmode="decimal" /></label>
      <label class="block text-xs">Zeitraum<input v-model="form.geleistet.zeitraum" class="input input-sm w-full" placeholder="z. B. März bis Juni 2026" /></label>
    </div>
  </section>
</template>
