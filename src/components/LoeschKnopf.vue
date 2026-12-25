<script setup>
import { ref } from 'vue';
// Zweimal klicken statt Rückfrage-Dialog
const props = defineProps({ titel: { type: String, default: 'Löschen' }, text: { type: String, default: '✕' }, frage: { type: String, default: 'Löschen?' } });
const emit = defineEmits(['loeschen']);
const scharf = ref(false);
const klick = () => { if (scharf.value) emit('loeschen'); scharf.value = !scharf.value; };
</script>
<template>
  <button type="button" class="btn btn-xs" :class="scharf ? 'btn-error' : 'btn-ghost'" :title="props.titel" :aria-label="scharf ? `${titel}: bestätigen` : titel" @click="klick" @blur="scharf = false">{{ scharf ? frage : text }}</button>
</template>
