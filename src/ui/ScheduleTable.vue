<script setup>
import { computed, ref } from 'vue'
import { buildSchedule, byYear, installmentDate } from '../domain/schedule.js'
import { baht, satang, stagesOf, thaiDate } from './format.js'
import StageList from './StageList.vue'
const props = defineProps({ result: Object, rate: Number, payoutDate: String })
const monthly = ref(false)
const rows = computed(() => buildSchedule(props.result.amount, stagesOf(props.result), props.rate) ?? [])
const years = computed(() => byYear(rows.value))
const last = computed(() => rows.value[rows.value.length - 1])
</script>
<template>
  <div v-if="last">
    <p>จ่าย {{ rows.length }} งวด งวดสุดท้าย {{ thaiDate(installmentDate(payoutDate, rows.length)) }} จำนวน {{ satang(last.payment) }} บาท</p>
    <StageList :result="result" class="mt-2" />
    <div role="group" aria-label="เลือกมุมมอง" class="join my-3">
      <button type="button" class="btn join-item" :class="{ 'btn-primary': !monthly }" :aria-pressed="!monthly" @click="monthly = false">รายปี</button>
      <button type="button" class="btn join-item" :class="{ 'btn-primary': monthly }" :aria-pressed="monthly" @click="monthly = true">รายงวด</button>
    </div>
    <div class="overflow-auto max-h-[28rem]" tabindex="0" aria-label="ตารางผ่อน">
      <table class="table num [&_:is(th,td)]:text-[0.9rem] sm:[&_:is(th,td)]:text-base [&_:is(th,td)]:px-1.5 sm:[&_:is(th,td)]:px-3 [&_:is(th,td)]:py-2">
        <thead class="text-base-content sticky top-0 bg-base-100"><tr><th>{{ monthly ? 'งวด' : 'ปีที่' }}</th><th class="text-right">ดอกเบี้ย</th><th class="text-right">เงินต้น</th><th class="text-right">คงเหลือ</th></tr></thead>
        <tbody v-if="monthly"><tr v-for="r in rows" :key="r.no"><td>{{ r.no }}<span class="block text-[0.82rem] muted whitespace-nowrap">{{ thaiDate(installmentDate(payoutDate, r.no)) }}</span></td><td class="text-right">{{ satang(r.interest) }}</td><td class="text-right">{{ satang(r.principal) }}</td><td class="text-right">{{ satang(r.after) }}</td></tr></tbody>
        <tbody v-else><tr v-for="y in years" :key="y.no"><td>{{ y.no }}</td><td class="text-right">{{ baht(y.interest) }}</td><td class="text-right">{{ baht(y.principal) }}</td><td class="text-right">{{ baht(y.after) }}</td></tr></tbody>
      </table>
    </div>
  </div>
</template>
