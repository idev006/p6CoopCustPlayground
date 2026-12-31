<script setup>
// ค่างวดแต่ละช่วงที่ไม่เท่ากัน อ่านอย่างเดียว ไม่แสดงเมื่อผ่อนเท่ากันทุกงวด
import { computed } from 'vue'
import { stageFile } from '../domain/stageFile.js'
import TableScroll from './TableScroll.vue'
import { baht, monthYear, pct } from './format.js'
const props = defineProps({ result: Object, staff: Boolean, title: { type: String, default: 'จ่ายแต่ละช่วง' } })
const list = computed(() => stageFile(props.result))
const left = (s) => (props.staff ? s.slipLeft : s.pocketLeft)
</script>
<template>
  <section v-if="list.length" class="num" aria-label="ค่างวดแต่ละช่วง">
    <h3 class="font-semibold">{{ title }}</h3>
    <TableScroll :label="title"><table class="data-table">
      <thead><tr><th>งวดที่</th><th>จำนวน</th><th>เดือนละ</th><th>{{ staff ? 'เหลือในสลิป' : 'เหลือใช้ต่อเดือน' }}</th><th v-if="staff">เหลือ %</th><th v-if="list[0].after != null">หนี้เมื่อจบช่วง</th><template v-if="list[0].start"><th>ตั้งแต่</th><th>ถึง</th></template></tr></thead>
      <tbody><tr v-for="(s, i) in list" :key="i">
        <td>{{ s.from }}–{{ s.to }}</td><td>{{ s.months }} งวด</td><td class="font-semibold">{{ baht(s.amount) }}</td>
        <td :class="{ 'text-error': left(s) < 0 }">{{ left(s) < 0 ? `ขาด ${baht(-left(s))}` : baht(left(s)) }}</td><td v-if="staff">{{ pct(s.slipLeftPct) }}</td>
        <td v-if="s.after != null" :class="{ 'text-success': !s.after }">{{ s.after ? baht(s.after) : 'หมดหนี้' }}</td><template v-if="s.start"><td>{{ monthYear(s.start) }}</td><td>{{ monthYear(s.end) }}</td></template>
      </tr></tbody>
    </table></TableScroll>
  </section>
</template>
