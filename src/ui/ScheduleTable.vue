<script setup>
import { computed, ref } from 'vue'
import { buildSchedule, byYear, installmentDate, totalOf } from '../domain/schedule.js'
import { baht, satang, stagesOf, thaiDate } from './format.js'
import StageList from './StageList.vue'
const props = defineProps({ result: Object, rate: Number, payoutDate: String })
const monthly = ref(false)
const rows = computed(() => buildSchedule(props.result.amount, stagesOf(props.result), props.rate, props.result) ?? [])
const years = computed(() => byYear(rows.value))
const total = computed(() => totalOf(rows.value))
const show = (n) => (monthly.value ? satang(n) : baht(n))
const last = computed(() => rows.value[rows.value.length - 1])
</script>
<template>
  <div v-if="last">
    <p>จ่าย {{ rows.length }} งวด งวดสุดท้าย {{ thaiDate(installmentDate(payoutDate, rows.length)) }} จำนวน {{ satang(last.payment) }} บาท</p>
    <p v-if="rows[0].days != null" class="text-sm muted num mt-1">ดอกเบี้ยคิดรายวัน: เงินต้นคงเหลือ × {{ +(rate * 100).toFixed(2) }}% × จำนวนวัน ÷ {{ result.dayBasis }} งวดแรกนับจากวันรับเงิน {{ rows[0].days }} วัน</p>
    <StageList :result="result" class="mt-2" />
    <div role="group" aria-label="เลือกมุมมอง" class="join my-3">
      <button type="button" class="btn join-item" :class="{ 'btn-primary': !monthly }" :aria-pressed="!monthly" @click="monthly = false">รายปี</button>
      <button type="button" class="btn join-item" :class="{ 'btn-primary': monthly }" :aria-pressed="monthly" @click="monthly = true">รายงวด</button>
    </div>
    <div class="overflow-auto max-h-[28rem]" tabindex="0" aria-label="ตารางผ่อน">
      <table class="table num [&_:is(th,td)]:text-[0.8rem] sm:[&_:is(th,td)]:text-base [&_:is(th,td)]:px-1 sm:[&_:is(th,td)]:px-3 [&_:is(th,td)]:py-2 [&_:is(th,td):not(:first-child)]:text-right">
        <thead class="text-base-content sticky top-0 bg-base-100"><tr><th>{{ monthly ? 'งวด' : 'ปีที่' }}</th><th>{{ monthly ? 'ค่างวด' : 'จ่ายทั้งปี' }}</th><th>ดอกเบี้ย</th><th>เงินต้น</th><th>คงเหลือ</th></tr></thead>
        <tbody v-if="monthly"><tr v-for="r in rows" :key="r.no"><td>{{ r.no }}<span class="block text-[0.72rem] sm:text-[0.82rem] muted whitespace-nowrap">{{ thaiDate(installmentDate(payoutDate, r.no)) }}</span></td><td class="font-semibold">{{ satang(r.payment) }}</td><td>{{ satang(r.interest) }}</td><td>{{ satang(r.principal) }}</td><td>{{ satang(r.after) }}</td></tr></tbody>
        <tbody v-else><tr v-for="y in years" :key="y.no"><td>{{ y.no }}</td><td class="font-semibold">{{ baht(y.payment) }}</td><td>{{ baht(y.interest) }}</td><td>{{ baht(y.principal) }}</td><td>{{ baht(y.after) }}</td></tr></tbody>
        <tfoot class="text-base-content sticky bottom-0 bg-base-100"><tr><th>รวม</th><th>{{ show(total.payment) }}</th><th>{{ show(total.interest) }}</th><th>{{ show(total.principal) }}</th><th></th></tr></tfoot>
      </table>
    </div>
  </div>
</template>
