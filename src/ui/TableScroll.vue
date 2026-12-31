<script setup>
// ครอบตารางทุกตัว: คอลัมน์กว้างเท่าที่ตัวเลขต้องใช้ จอแคบให้เลื่อนซ้ายขวาแทนการบีบ และบอกให้รู้ว่ายังมีคอลัมน์ทางขวา
import { onBeforeUnmount, onMounted, ref } from 'vue'
defineProps({ label: { type: String, required: true } })
defineOptions({ inheritAttrs: false })
const box = ref(null), wide = ref(false), more = ref(false)
function measure() {
  const e = box.value
  if (!e) return
  wide.value = e.scrollWidth - e.clientWidth > 2
  more.value = e.scrollLeft + e.clientWidth < e.scrollWidth - 2
}
let seen
onMounted(() => { seen = new ResizeObserver(measure); seen.observe(box.value); for (const c of box.value.children) seen.observe(c); measure() })
onBeforeUnmount(() => seen?.disconnect())
</script>
<template>
  <div class="mt-3">
    <p v-if="wide" class="text-sm muted mb-1">เลื่อนขวาดูต่อ</p>
    <div class="relative">
      <div ref="box" class="table-scroll" v-bind="$attrs" role="region" tabindex="0" :aria-label="label" @scroll.passive="measure"><slot /></div>
      <span v-if="more" class="table-more" aria-hidden="true"></span>
    </div>
  </div>
</template>
