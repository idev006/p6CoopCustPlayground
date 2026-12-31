<script setup>
import { ref, watch } from 'vue'
// ช่องตัวเลขที่ใส่ลูกน้ำให้เอง ไม่จัดรูปแบบระหว่างพิมพ์ เคอร์เซอร์จึงไม่กระโดด
const model = defineModel({ type: Number })
const props = defineProps({ unit: { type: String, default: 'บาท' }, plain: Boolean, min: { type: Number, default: 0 }, max: { type: Number, default: 1e9 }, invalid: Boolean, disabled: Boolean, id: String, label: String })
const emit = defineEmits(['commit'])
const fmt = (n) => (n == null || n === '' ? '' : props.plain ? String(n) : Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }))
const text = ref(fmt(model.value))
let focused = false
watch(model, (v) => { if (!focused) text.value = fmt(v) })
const parse = () => {
  const s = text.value.replace(/[^\d.]/g, '')
  return s === '' ? null : Math.round(Number(s) * 100) / 100 || 0
}
const onInput = (e) => { text.value = e.target.value; const n = parse(); model.value = n == null ? null : Math.min(props.max, n) }
const onBlur = () => {
  focused = false
  if (model.value != null && model.value < props.min) model.value = props.min
  text.value = fmt(model.value)
  emit('commit', model.value)
}
</script>
<template>
  <label class="input w-full h-11 text-base" :class="{ 'input-error': invalid }">
    <input :id="id" :aria-label="label" :value="text" :disabled="disabled" inputmode="decimal" autocomplete="off" class="num text-right" @focus="focused = true" @input="onInput" @blur="onBlur" />
    <span v-if="unit" class="muted text-sm">{{ unit }}</span>
  </label>
</template>
