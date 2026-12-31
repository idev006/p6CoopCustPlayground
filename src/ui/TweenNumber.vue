<script setup>
// ตัวเลขวิ่งไปหาค่าใหม่ เริ่มต้นแสดงค่าจริงทันที
import { onBeforeUnmount, ref, watch } from 'vue'
import { baht } from './format.js'
const props = defineProps({ value: Number, format: { type: Function, default: baht } })
const shown = ref(props.value)
let frame, guard
const stop = () => { cancelAnimationFrame(frame); clearTimeout(guard) }
watch(() => props.value, (to) => {
  stop()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { shown.value = to; return }
  const from = shown.value, t0 = performance.now()
  const tick = (now) => {
    const t = Math.min(1, Math.max(0, (now - t0) / 380))
    shown.value = t < 1 ? from + (to - from) * (1 - (1 - t) ** 3) : to
    if (t < 1) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  guard = setTimeout(() => { stop(); shown.value = to }, 600) // แท็บที่ซ่อนอยู่ไม่มี frame
})
onBeforeUnmount(stop)
</script>
<template><span class="num">{{ format(shown) }}</span></template>
