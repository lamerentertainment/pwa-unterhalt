<script setup>
import { computed, ref } from 'vue';
import LoeschKnopf from './LoeschKnopf.vue';
import PhasenFeld from './PhasenFeld.vue';
import { BEZEICHNUNGEN, fuegePhaseEin, istVolljaehrig, loescheKind, loeschePhase, namenVon, neuesKind, phasenVorschlaege, VERFAHREN } from '../ui/formular.js';
import { datum } from '../texte/sprache.js';

const props = defineProps({ form: { type: Object, required: true } });
const namen = computed(() => namenVon(props.form));
const vorschlaege = computed(() => phasenVorschlaege(props.form));
const obhut = computed(() => [...props.form.eltern.map((e) => ({ id: e.id, text: namen.value[e.id] })), { id: 'alternierend', text: 'alternierend' }]);
const neueAb = ref('');
const einfuegen = () => { if (neueAb.value) { fuegePhaseEin(props.form, neueAb.value); neueAb.value = ''; } };
const grund = (p) => p.gruende.join('; ');
</script>
<template>
  <section class="space-y-3" data-ziel="fall/parteien">
    <h2 class="font-semibold">Verfahren und Parteien</h2>
    <div class="grid gap-2 sm:grid-cols-2">
      <label class="block text-xs">Verfahren<select v-model="form.verfahren" class="select select-sm w-full"><option v-for="v in VERFAHREN" :key="v.id" :value="v.id">{{ v.text }}</option></select></label>
      <label v-if="form.verfahren !== 'kindesunterhalt'" class="flex items-center gap-2 self-end pb-1 text-sm"><input v-model="form.ehegattenunterhalt" type="checkbox" class="checkbox checkbox-sm" /> Ehegattenunterhalt prüfen</label>
    </div>
    <div v-for="(e, n) in form.eltern" :key="e.id" class="grid items-end gap-2 sm:grid-cols-4">
      <label class="block text-xs">{{ n + 1 }}. Elternteil<select v-model="e.geschlecht" class="select select-sm w-full"><option value="m">Mann</option><option value="w">Frau</option></select></label>
      <label class="block text-xs">Bezeichnung<select v-model="e.bezeichnung" class="select select-sm w-full"><option v-for="b in BEZEICHNUNGEN" :key="b.id" :value="b.id">{{ b[e.geschlecht] }}</option></select></label>
      <label class="block text-xs">Vermögen<input v-model.lazy="e.vermoegen" class="input input-sm w-full text-right" inputmode="decimal" /></label>
      <label class="flex items-center gap-2 pb-1 text-sm"><input v-model="e.partnerschaft" type="checkbox" class="checkbox checkbox-sm" /> lebt in Partnerschaft</label>
    </div>
  </section>

  <section class="mt-6 space-y-3" data-ziel="fall/phasen">
    <h2 class="font-semibold">Phasen</h2>
    <div v-for="(p, i) in form.phasen" :key="p.id" class="flex flex-wrap items-end gap-2">
      <label class="block text-xs">Phase {{ i + 1 }} ab<input v-model.lazy="p.ab" type="date" class="input input-sm w-40" /></label>
      <label class="min-w-48 flex-1 text-xs">Grund<input v-model="p.grund" class="input input-sm w-full" /></label>
      <LoeschKnopf v-if="form.phasen.length > 1" :titel="`Phase ${i + 1} löschen`" @loeschen="loeschePhase(form, p.id)" />
    </div>
    <div class="flex flex-wrap items-end gap-2">
      <label class="block text-xs">Neue Phase ab<input v-model="neueAb" type="date" class="input input-sm w-40" /></label>
      <button type="button" class="btn btn-sm" :disabled="!neueAb" @click="einfuegen">Einfügen</button>
      <label class="ml-auto block text-xs">Ende (leer = offen)<input v-model.lazy="form.bis" type="date" class="input input-sm w-40" /></label>
    </div>
    <div v-if="vorschlaege.length" class="rounded-box bg-base-200 p-3 text-sm">
      <p class="mb-1 text-xs">Mögliche weitere Phasen nach Alter und Schulstufe der Kinder:</p>
      <button v-for="v in vorschlaege" :key="v.ab" type="button" class="btn btn-ghost btn-xs h-auto justify-start py-1 text-left font-normal" @click="fuegePhaseEin(form, v.ab, grund(v))">+ {{ datum(v.ab) }}: {{ grund(v) }}</button>
    </div>
  </section>

  <section class="mt-6 space-y-3">
    <h2 class="font-semibold">Kinder</h2>
    <div v-for="k in form.kinder" :key="k.id" :data-ziel="`fall/${k.id}`" class="space-y-2 rounded-box border border-base-300 p-3">
      <div class="grid items-end gap-2 sm:grid-cols-4">
        <label class="block text-xs">Name<input v-model="k.name" class="input input-sm w-full" /></label>
        <label class="block text-xs">Geschlecht<select v-model="k.geschlecht" class="select select-sm w-full"><option value="w">weiblich</option><option value="m">männlich</option></select></label>
        <label class="block text-xs">Geboren<input v-model.lazy="k.geboren" type="date" class="input input-sm w-full" /></label>
        <label class="block text-xs">Vermögen<input v-model.lazy="k.vermoegen" class="input input-sm w-full text-right" inputmode="decimal" /></label>
        <label class="block text-xs">Einschulung<input v-model.lazy="k.einschulung" type="date" class="input input-sm w-full" /></label>
        <label class="block text-xs">Übertritt Sekundarstufe<input v-model.lazy="k.sekundarstufe" type="date" class="input input-sm w-full" /></label>
        <LoeschKnopf class="justify-self-start sm:col-start-4 sm:justify-self-end" text="Kind entfernen" titel="Kind entfernen" @loeschen="loescheKind(form, k.id)" />
      </div>
      <div class="grid gap-2 sm:grid-cols-3">
        <div v-for="(p, i) in form.phasen" :key="p.id" class="text-xs">
          Obhut{{ form.phasen.length > 1 ? ` Phase ${i + 1}` : '' }}
          <p v-if="istVolljaehrig(k, p.ab)" class="py-1 text-sm">volljährig</p>
          <template v-else>
            <PhasenFeld :karte="k.obhut" :phasen="form.phasen" :i="i" :optionen="obhut" :name="`Obhut ${namen[k.id]}`" />
            <label v-if="k.obhut[p.id] === 'alternierend' || (i && Object.values(k.obhut).includes('alternierend') && !k.obhut[p.id])" class="mt-1 block">Betreuung {{ namen.e1 }} in %
              <PhasenFeld :karte="k.anteilE1" :phasen="form.phasen" :i="i" standard="50" art="zahl" :name="`Betreuungsanteil ${namen[k.id]}`" /></label>
          </template>
        </div>
      </div>
    </div>
    <button type="button" class="btn btn-sm" @click="form.kinder.push(neuesKind(form.kinder))">+ Kind</button>
  </section>
</template>
