<script setup>
import { sprung, vergiss } from '../ui/sprung.js';
defineEmits(['gehe', 'zurueck']);
</script>
<template>
  <div v-if="sprung.ziele.length" class="sticky top-0 z-10 -mx-4 mb-3 border-b border-base-300 bg-base-200 px-4 py-2 text-xs" role="region" aria-label="Herkunft">
    <div class="flex items-start gap-2">
      <p class="min-w-0 flex-1"><b class="font-medium">{{ sprung.titel }}</b>{{ sprung.ziele.length > 1 ? ' beruht auf:' : '' }}</p>
      <button type="button" class="btn btn-ghost btn-xs lg:hidden" @click="$emit('zurueck')">Zurück zum Text</button>
      <button type="button" class="btn btn-ghost btn-xs" aria-label="Herkunft schliessen" @click="vergiss">✕</button>
    </div>
    <div v-if="sprung.ziele.length > 1" class="mt-1 flex flex-wrap gap-1">
      <button v-for="z in sprung.ziele" :key="z.key" type="button" class="btn btn-xs" :class="z.key === sprung.aktiv ? 'btn-neutral' : 'font-normal'" :aria-current="z.key === sprung.aktiv || undefined" @click="$emit('gehe', z)">{{ z.text }}</button>
    </div>
  </div>
</template>
