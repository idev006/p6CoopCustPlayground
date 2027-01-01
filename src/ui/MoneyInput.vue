<script setup>
import { computed, ref, watch } from 'vue'
import { hasMinus, readNumber } from '../domain/digits.js'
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
  const n = readNumber(text.value, props.unit)
  if (n == null) return null
  return whole() ? Math.trunc(n) : Math.round(n * 100) / 100 || 0
}
// แตะครั้งแรก = พิมพ์ทับค่าเดิม ไม่งั้นเลขเดิมต่อท้าย เช่นแตะหน้า 0 แล้วพิมพ์ 60000 กลายเป็น 600,000 แตะซ้ำเพื่อแก้เฉพาะหลัก
let fresh = false
// ปรับตัวเลขแทนลูกค้าเมื่อไร ต้องบอกเสมอ ข้อความหายเมื่อค่าเปลี่ยนไปจากนั้น
const fixed = ref(null)
let over = false
const notice = computed(() => (fixed.value && fixed.value.at === model.value ? fixed.value.text : ''))
const onFocus = () => { focused = true; fresh = true; over = false; fixed.value = null; if (model.value === 0) text.value = '' }
const onClick = (e) => { if (fresh && e.target.selectionStart === e.target.selectionEnd) e.target.select(); fresh = false }
const onInput = (e) => { fresh = false; text.value = e.target.value; const n = parse(); over = n > props.max; put(n == null ? null : Math.min(props.max, n)) }
const onBlur = () => {
  focused = false
  const low = (latest ?? 0) < props.min
  if (low) put(props.min)
  const minus = !low && !over && latest > 0 && hasMinus(text.value)
  if (minus) fixed.value = { at: latest, text: `ช่องนี้ใส่ค่าติดลบไม่ได้ ใช้ ${fmt(latest)} แทน` }
  if (low || over) fixed.value = { at: latest, text: `${low ? 'ต่ำสุด' : 'สูงสุด'} ${fmt(latest)} ${props.unit} ปรับให้แล้ว` }
  text.value = fmt(latest)
  emit('commit', latest)
}
</script>
<template>
  <span class="block w-full min-w-0">
  <label class="input w-full h-11 text-base" :class="{ 'input-error': invalid }">
    <input :id="id" :aria-label="label" :value="text" :disabled="disabled" :aria-invalid="invalid || undefined" inputmode="decimal" autocomplete="off" class="num text-right" :placeholder="model === 0 ? '0' : undefined" @focus="onFocus" @click="onClick" @input="onInput" @blur="onBlur" />
    <span v-if="unit" class="muted text-sm">{{ unit }}</span>
  </label>
  <span v-if="notice" role="status" class="block text-sm text-warning font-medium mt-1 num">{{ notice }}</span>
  </span>
</template>
