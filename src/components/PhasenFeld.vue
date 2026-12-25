<script setup>
import { computed } from 'vue';
import { betrag, wertAm } from '../ui/formular.js';
// Ein Wert für eine Phase; leer = Wert der vorherigen Phase (als Platzhalter gezeigt)
const props = defineProps({
  karte: { type: Object, required: true }, phasen: { type: Array, required: true }, i: { type: Number, required: true },
  optionen: { type: Array, default: null }, standard: { type: String, default: '' }, name: { type: String, required: true },
  art: { type: String, default: 'betrag' },
});
const id = computed(() => props.phasen[props.i].id);
const geerbt = computed(() => (props.i ? wertAm(props.karte, props.phasen, props.i - 1) : ''));
const wert = computed({
  get: () => props.karte[id.value] ?? '',
  set: (w) => { if (w === '') delete props.karte[id.value]; else props.karte[id.value] = w; },
});
const label = computed(() => `${props.name}${props.phasen.length > 1 ? `, Phase ${props.i + 1}` : ''}`);
const geerbtText = computed(() => props.optionen?.find((o) => o.id === geerbt.value)?.text ?? 'wählen');
const ungueltig = computed(() => {
  if (props.art !== 'betrag') return false;
  try { betrag(wert.value); return false; } catch { return true; }
});
</script>
<template>
  <select v-if="optionen" v-model="wert" class="select select-sm w-full" :aria-label="label">
    <option value="">{{ geerbt ? `wie vorher (${geerbtText})` : '– wählen –' }}</option>
    <option v-for="o in optionen" :key="o.id" :value="o.id">{{ o.text }}</option>
  </select>
  <input v-else v-model.lazy.trim="wert" type="text" class="input input-sm w-full" :class="{ 'text-right tabular-nums': art !== 'text', 'input-error': ungueltig }"
    :inputmode="art === 'text' ? 'text' : 'decimal'" :placeholder="geerbt || standard" :aria-label="label" :aria-invalid="ungueltig" />
</template>
