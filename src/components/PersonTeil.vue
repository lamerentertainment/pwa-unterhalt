<script setup>
import { computed } from 'vue';
import PhasenFeld from './PhasenFeld.vue';
import PostenTabelle from './PostenTabelle.vue';
import { namenVon, wertAm } from '../ui/formular.js';

const props = defineProps({ form: { type: Object, required: true }, person: { type: Object, required: true } });
const namen = computed(() => namenVon(props.form));
const name = computed(() => namen.value[props.person.id]);
const kind = computed(() => props.form.kinder.some((k) => k.id === props.person.id));
const elternNamen = computed(() => props.form.eltern.map((e) => ({ id: e.id, text: namen.value[e.id] })));
const MANKO = [{ id: 'ja', text: 'ganz betreuungsbedingt' }, { id: 'hoechstens', text: 'höchstens im Betrag von' }, { id: 'nein', text: 'nicht betreuungsbedingt' }];
</script>
<template>
  <section class="space-y-2" :data-ziel="`${person.id}/einkommen`">
    <h2 class="font-semibold">Einkommen</h2>
    <PostenTabelle :form="form" :person="person" :name="name" feld="einkommen" :kind="kind" :eltern-namen="elternNamen" />
    <label class="block text-xs" :data-ziel="`${person.id}/wuerdigungEinkommen`">Würdigung zum Einkommen<textarea v-model="person.wuerdigungEinkommen" rows="2" class="textarea textarea-sm w-full"></textarea></label>
  </section>
  <section class="mt-6 space-y-2" :data-ziel="`${person.id}/bedarf`">
    <h2 class="font-semibold">Bedarf</h2>
    <PostenTabelle :form="form" :person="person" :name="name" feld="bedarf" :kind="kind" :eltern-namen="elternNamen" />
    <label class="block text-xs" :data-ziel="`${person.id}/wuerdigungBedarf`">Würdigung zum Bedarf<textarea v-model="person.wuerdigungBedarf" rows="2" class="textarea textarea-sm w-full"></textarea></label>
  </section>
  <section v-if="!kind" class="mt-6 space-y-2" :data-ziel="`${person.id}/manko`">
    <h2 class="font-semibold">Manko und Sparquote</h2>
    <p class="text-xs text-base-content/70">Die Angaben zum Manko wirken nur, wenn das Einkommen den eigenen Bedarf nicht deckt. Altersvorsorge (Stufe «fam.: Vorsorge») und die Steuern auf dem Ehegattenunterhalt zählt die App nicht zum Betreuungsunterhalt.</p>
    <div v-for="(p, i) in form.phasen" :key="p.id" class="grid items-end gap-2 sm:grid-cols-4">
      <div class="text-xs">Manko{{ form.phasen.length > 1 ? `, Phase ${i + 1}` : '' }}<PhasenFeld :karte="person.betreuungsbedingt" :phasen="form.phasen" :i="i" :optionen="MANKO" :name="`${name}, Manko`" /></div>
      <div v-if="wertAm(person.betreuungsbedingt, form.phasen, i) === 'hoechstens'" class="text-xs">Höchstbetrag<PhasenFeld :karte="person.hoechstens" :phasen="form.phasen" :i="i" :name="`${name}, Höchstbetrag`" /></div>
      <div class="text-xs sm:col-span-2">Begründung (ganzer Satz)<PhasenFeld :karte="person.mankoGrund" :phasen="form.phasen" :i="i" art="text" :name="`${name}, Begründung Manko`" /></div>
      <div class="text-xs">Sparquote<PhasenFeld :karte="person.sparquote" :phasen="form.phasen" :i="i" :name="`${name}, Sparquote`" /></div>
    </div>
  </section>
</template>
