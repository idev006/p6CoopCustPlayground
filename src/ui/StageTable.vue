<script setup>
// ค่างวดแต่ละช่วงที่ไม่เท่ากัน อ่านอย่างเดียว ไม่แสดงเมื่อผ่อนเท่ากันทุกงวด
import { computed } from 'vue'
import { stageFile } from '../domain/stageFile.js'
import { baht, monthYear, pct } from './format.js'
const props = defineProps({ result: Object, staff: Boolean, title: { type: String, default: 'จ่ายแต่ละช่วง' } })
const list = computed(() => stageFile(props.result))
const left = (s) => (props.staff ? s.slipLeft : s.pocketLeft)
</script>
<template>
  <section v-if="list.length" class="num" aria-label="ค่างวดแต่ละช่วง">
    <h3 class="font-semibold">{{ title }}</h3>
    <ol class="mt-1">
      <li v-for="(s, i) in list" :key="i" class="py-3 border-b border-base-300 last:border-0">
        <div class="flex flex-wrap items-baseline justify-between gap-x-3">
          <span><b class="font-medium">งวดที่ {{ s.from }}–{{ s.to }}</b> <span class="muted text-sm whitespace-nowrap">{{ s.months }} งวด</span></span>
          <span class="whitespace-nowrap">เดือนละ <b class="font-semibold text-lg">{{ baht(s.amount) }}</b> บาท</span>
        </div>
        <span class="block h-2 rounded-full bg-base-200 my-1.5" aria-hidden="true"><span class="block h-full rounded-full bg-primary transition-all duration-300" :style="{ width: `${(s.amount / result.peakInstallment) * 100}%` }"></span></span>
        <p v-if="s.start" class="text-sm muted">{{ monthYear(s.start) }} ถึง {{ monthYear(s.end) }}</p>
        <dl class="grid grid-cols-2 gap-x-4 mt-1">
          <div><dt class="text-sm muted">{{ staff ? 'เหลือในสลิป' : 'เหลือใช้ต่อเดือน' }}</dt><dd class="font-medium" :class="{ 'text-error': left(s) < 0 }">{{ left(s) < 0 ? `ขาด ${baht(-left(s))}` : baht(left(s)) }}<span v-if="staff" class="muted font-normal text-sm ml-2">{{ pct(s.slipLeftPct) }}</span></dd></div>
          <div v-if="s.after != null"><dt class="text-sm muted">หนี้เมื่อจบช่วง</dt><dd class="font-medium" :class="{ 'text-success': !s.after }">{{ s.after ? baht(s.after) : 'หมดหนี้' }}</dd></div>
        </dl>
      </li>
    </ol>
  </section>
</template>
