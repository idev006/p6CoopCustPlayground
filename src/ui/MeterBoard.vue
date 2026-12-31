<script setup>
// มาตรวัดบนพื้นเข้ม: เต็ม = ดีที่สุดเท่าที่ผ่านกติกาได้ ด้วยหนี้ที่เลือกปิดอยู่
import { computed } from 'vue'
import Icon from './Icon.vue'
import { baht } from './format.js'
const props = defineProps({ meters: Array, active: String, ok: Boolean })
const ICON = { monthly: 'feather', cost: 'percent', cash: 'cash' }
const LABEL = { monthly: 'เบาต่อเดือน', cost: 'จ่ายรวมน้อย', cash: 'เงินสดพอใช้' }
const text = (m) => ({
  monthly: `จ่ายหนี้เดือนละ ${baht(m.value)}`, cost: `ดอกเบี้ย+เบี้ย ${baht(m.value)}`,
  cash: m.value < 0 ? `ยังขาด ${baht(-m.value)}` : `เหลือ ${baht(m.value)}`,
}[m.id])
const limit = (m) => (m.id === 'cash' ? (m.target ? `ต้องการ ${baht(m.target)}` : 'ไม่ติดลบก็พอ') : m.best == null ? 'ยังไม่มีแผนที่ผ่าน' : `แผนที่ผ่านครบ ทำได้ดีสุด ${baht(m.best)}`)
const rows = computed(() => props.meters.map((m) => ({ ...m, label: LABEL[m.id], text: text(m), limit: limit(m), pct: Math.round(m.fill * 100) })))
</script>
<template>
  <ul class="grid sm:grid-cols-3 gap-2">
    <li v-for="m in rows" :key="m.id" class="rounded-lg px-3 py-2" :class="m.id === active ? 'bg-white/14 ring-2 ring-[#f2b72c]' : 'ring-1 ring-white/20'">
      <div class="flex sm:block flex-wrap items-baseline justify-between gap-x-3">
        <span class="font-semibold"><Icon :name="ICON[m.id]" class="inline-block mr-1.5 -mt-1" />{{ m.label }}<span v-if="m.id === active" class="sr-only"> ภารกิจตอนนี้</span></span>
        <span class="num text-[0.95rem] sm:block">{{ m.text }}</span>
      </div>
      <div role="meter" :aria-label="m.label" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="m.pct" :aria-valuetext="`${m.text} ${m.limit}`" class="h-3 rounded-full bg-white/20 overflow-hidden my-1">
        <div class="h-full rounded-full transition-[width] duration-300" :class="ok && m.pct >= 100 ? 'bg-[#72d79c]' : 'bg-[#b3affc]'" :style="{ width: Math.max(m.pct, 2) + '%' }"></div>
      </div>
      <p class="text-sm text-right sm:text-left num opacity-85 leading-tight">{{ m.limit }}</p>
    </li>
  </ul>
</template>
