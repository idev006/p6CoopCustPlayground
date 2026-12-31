<script setup>
import { ref, watch } from 'vue'
import { arabicDigits } from '../domain/digits.js'
// ช่องตัวเลขที่ใส่ลูกน้ำให้เอง ไม่จัดรูปแบบระหว่างพิมพ์ เคอร์เซอร์จึงไม่กระโดด
const model = defineModel({ type: Number })
const props = defineProps({ unit: { type: String, default: 'บาท' }, plain: Boolean, min: { type: Number, default: 0 }, max: { type: Number, default: 1e9 }, invalid: Boolean, disabled: Boolean, id: String, label: String })
const emit = defineEmits(['commit'])
const fmt = (n) => (n == null || n === '' ? '' : props.plain ? String(n) : Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }))
const text = ref(fmt(model.value))
let focused = false
// model.value ฝั่งลูกอัปเดตหลังแม่วาดใหม่ จึงจำค่าล่าสุดไว้เอง ออกจากช่องเร็วแค่ไหนก็ไม่ได้ค่าเก่า
let latest = model.value
const put = (v) => { latest = v; model.value = v }
watch(model, (v) => { latest = v; if (!focused) text.value = fmt(v) })
const whole = () => props.unit === 'งวด' || (props.plain && !props.unit) // งวดและปีไม่มีทศนิยม
const parse = () => {
  const s = arabicDigits(text.value).replace(/[^\d.]/g, '')
  if (s === '') return null
  return whole() ? Math.trunc(Number(s) || 0) : Math.round(Number(s) * 100) / 100 || 0
}
// แตะครั้งแรก = พิมพ์ทับค่าเดิม ไม่งั้นเลขเดิมต่อท้าย เช่นแตะหน้า 0 แล้วพิมพ์ 60000 กลายเป็น 600,000 แตะซ้ำเพื่อแก้เฉพาะหลัก
let fresh = false
const onFocus = () => { focused = true; fresh = true; if (model.value === 0) text.value = '' }
const onClick = (e) => { if (fresh && e.target.selectionStart === e.target.selectionEnd) e.target.select(); fresh = false }
const onInput = (e) => { fresh = false; text.value = e.target.value; const n = parse(); put(n == null ? null : Math.min(props.max, n)) }
const onBlur = () => {
  focused = false
  if ((latest ?? 0) < props.min) put(props.min)
  text.value = fmt(latest)
  emit('commit', latest)
}
</script>
<template>
  <label class="input w-full h-11 text-base" :class="{ 'input-error': invalid }">
    <input :id="id" :aria-label="label" :value="text" :disabled="disabled" inputmode="decimal" autocomplete="off" class="num text-right" :placeholder="model === 0 ? '0' : undefined" @focus="onFocus" @click="onClick" @input="onInput" @blur="onBlur" />
    <span v-if="unit" class="muted text-sm">{{ unit }}</span>
  </label>
</template>
