<script setup>
import { useDraft } from '../../stores/draft.js'
import { baht, payText, pct, termText } from '../../ui/format.js'
import { useKeepPlan } from './useKeepPlan.js'
const draft = useDraft()
const rows = [
  ['วงเงินกู้', (r) => baht(r.amount)], ['ผ่อน', (r) => termText(r.years)], ['ค่างวดต่อเดือน', payText],
  ['ปิดหนี้', (r) => (r.closing.length ? `${r.closing.length} ก้อน` : 'ไม่ปิด')], ['จ่ายหนี้ทุกก้อนต่อเดือน', (r) => baht(r.debtAfter)],
  ['คุณได้รับเงิน', (r) => baht(r.netCash)], ['ซื้อหุ้นเพิ่ม', (r) => baht(r.sharesToBuy)], ['เงินเดือนเหลือในสลิป', (r) => pct(r.slipLeftPct)], ['เหลือใช้จริงต่อเดือน', (r) => baht(r.pocketLeft)],
  ['ดอกเบี้ยเงินกู้นี้', (r) => baht(r.totalInterest)], ['เบี้ยประกัน', (r) => baht(r.premium)],
]
const keep = useKeepPlan()
defineExpose({ keep })
</script>
<template>
  <section>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div><h2>เทียบแผน</h2><p class="muted">เก็บได้ 3 แผน แล้วปรับต่อเพื่อเทียบกัน</p></div>
      <button type="button" class="btn btn-primary btn-outline" @click="keep">เก็บแผนตอนนี้</button>
    </div>
    <div v-if="draft.saved.length" class="overflow-x-auto mt-4" tabindex="0" aria-label="ตารางเทียบแผน เลื่อนซ้ายขวาได้">
      <table class="table text-[0.95rem] sm:text-base num max-sm:[&_:is(th,td)]:px-1.5">
        <thead class="text-base-content"><tr><th class="sticky left-0 bg-base-100"></th><th class="text-right">ตอนนี้</th><th v-for="s in draft.savedResults" :key="s.label" class="text-right">แผน {{ s.label }}</th></tr></thead>
        <tbody>
          <tr v-for="[label, get] in rows" :key="label"><th class="font-normal sticky left-0 bg-base-100 max-w-24 sm:max-w-none">{{ label }}</th><td class="text-right font-semibold">{{ get(draft.result) }}</td><td v-for="s in draft.savedResults" :key="s.label" class="text-right">{{ get(s.result) }}</td></tr>
          <tr><th class="font-normal sticky left-0 bg-base-100">ผ่านเป้า</th><td class="text-right font-semibold">{{ draft.passed }}/{{ draft.gates.length }}</td><td v-for="s in draft.savedResults" :key="s.label" class="text-right">{{ s.passed }}/{{ s.gateCount }}</td></tr>
          <tr><td></td><td></td><td v-for="s in draft.savedResults" :key="s.label" class="text-right whitespace-nowrap">
            <button type="button" class="btn btn-sm btn-soft btn-primary" @click="draft.usePlan(s)">ใช้แผน {{ s.label }}</button>
            <button type="button" class="btn btn-sm btn-ghost" @click="draft.dropPlan(s.label)">ลบ {{ s.label }}</button>
          </td></tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
