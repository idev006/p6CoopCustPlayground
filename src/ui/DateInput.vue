<script setup>
// ช่องวันที่: ระหว่างพิมพ์ปีทีละหลัก เบราว์เซอร์แจ้งค่าเช่น 0002-01-20 จึงส่งออกเฉพาะวันที่ที่เป็นไปได้
// และไม่เขียนทับช่องขณะผู้ใช้ยังพิมพ์อยู่
import { onMounted, ref, watch } from 'vue'
const model = defineModel({ type: String })
defineProps({ min: String, max: String, disabled: Boolean, label: String })
const el = ref(null)
let typing = false
// คนไทยมักพิมพ์ปีเป็น พ.ศ. แปลงให้ แล้ววันที่ใต้ช่องแสดงผลให้ตรวจ
const toCE = (v) => { const y = Number(v.slice(0, 4)); return y >= 2400 ? `${y - 543}${v.slice(4)}` : v }
const good = (v) => /^(20)\d\d-/.test(v)
const show = () => { if (el.value) el.value.value = model.value ?? '' }
onMounted(show)
watch(model, () => { if (!typing) show() })
function change(e) { const v = toCE(e.target.value); if (good(v) && v !== model.value) model.value = v }
function blur() { typing = false; show() }
</script>
<template>
  <input ref="el" type="date" class="input w-full h-11 text-base" :min="min" :max="max" :disabled="disabled" :aria-label="label" @focus="typing = true" @change="change" @blur="blur" @keydown.enter="blur" />
</template>
