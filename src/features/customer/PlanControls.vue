<script setup>
import { computed } from 'vue'
import { calculateLoan } from '../../domain/loan.js'
import { monthsOf } from '../../domain/repayment.js'
import { maxYearsFor } from '../../domain/solver.js'
import { useDraft } from '../../stores/draft.js'
import { usePolicy } from '../../stores/policy.js'
import { useToast } from '../../ui/useToast.js'
import { baht, termText } from '../../ui/format.js'
import MoneyInput from '../../ui/MoneyInput.vue'
import Icon from '../../ui/Icon.vue'
import DebtBoard from './DebtBoard.vue'
import MissionCard from './MissionCard.vue'
import StageEditor from './StageEditor.vue'
const draft = useDraft()
const { policy } = usePolicy()
const { show } = useToast()
const minMonths = computed(() => policy.minYears * 12)
const maxMonths = computed(() => maxYearsFor(draft.input) * 12)
// ระหว่างพิมพ์ยังไม่ครบหลัก แผนเดิมค้างไว้ก่อน ค่าต่ำกว่าเกณฑ์จึงไม่เข้าแผน
const months = computed({ get: () => monthsOf(draft.plan), set: (n) => { if (n >= minMonths.value) draft.plan.years = Math.round(n) / 12 } })
const premiumOf = computed(() => Object.fromEntries(['full', 'topup'].map((insuranceMode) => [insuranceMode, calculateLoan({ ...draft.input, plan: { ...draft.plan, insuranceMode } }).premium])))
function fit() {
  if (!draft.suggest('fit')) show('วงเงินสูงสุดก็ยังไม่พอ ลองปิดหนี้น้อยลง', 'error')
}
</script>
<template>
  <div class="bg-base-100 text-base-content rounded-box p-4 sm:p-6 grid gap-5">
    <MissionCard />
    <div>
      <div class="flex items-center justify-between gap-3">
        <label for="amount" class="font-semibold shrink-0">วงเงินกู้</label>
        <div class="w-48"><MoneyInput id="amount" v-model="draft.plan.amount" :min="policy.minLoan" :max="policy.maxLoan" /></div>
      </div>
      <input v-model.number="draft.plan.amount" type="range" :min="policy.minLoan" :max="policy.maxLoan" step="10000" class="range range-primary w-full mt-3" aria-label="เลื่อนปรับวงเงินกู้" />
      <div class="flex justify-between text-sm muted num"><span>{{ baht(policy.minLoan) }}</span><span>{{ baht(policy.maxLoan) }}</span></div>
    </div>
    <div>
      <div class="flex items-center justify-between gap-3">
        <label for="months" class="font-semibold shrink-0">ผ่อนกี่งวด</label>
        <div class="w-36"><MoneyInput id="months" v-model="months" unit="งวด" plain :min="minMonths" :max="maxMonths" /></div>
      </div>
      <input v-model.number="months" type="range" :min="minMonths" :max="Math.max(maxMonths, months)" step="12" class="range range-primary w-full mt-3" aria-label="เลื่อนปรับจำนวนงวด ทีละ 1 ปี" />
      <div class="flex justify-between text-sm muted num"><span>{{ minMonths }}</span><span>{{ termText(draft.plan.years) }} จบอายุ {{ draft.result.endAge }}</span><span>{{ maxMonths }}</span></div>
    </div>
    <StageEditor />
    <DebtBoard v-if="draft.debts.length" />
    <label v-if="draft.member.existingInsurance > 0" class="flex items-center gap-3 min-h-11 cursor-pointer">
      <input v-model="draft.plan.insuranceMode" type="checkbox" true-value="topup" false-value="full" class="toggle toggle-primary" />
      <span class="leading-tight">ใช้ประกันเดิมต่อ ทำเพิ่มเฉพาะส่วนที่ขาด<span class="block text-sm muted num">เบี้ย {{ baht(premiumOf.topup) }} แทน {{ baht(premiumOf.full) }} บาท ให้เจ้าหน้าที่ดูวันหมดอายุประกันเดิมด้วย</span></span>
    </label>
    <div class="flex flex-wrap gap-2">
      <button type="button" class="btn btn-soft btn-primary" @click="fit"><Icon name="check" />กู้แค่พอดี</button>
      <button type="button" class="btn btn-ghost" :disabled="!draft.past.length" @click="draft.undo()"><Icon name="undo" />เลิกทำ</button>
      <button type="button" class="btn btn-ghost" @click="show(`เก็บเป็นแผน ${draft.keepPlan()} แล้ว ดูได้ที่แท็บเทียบแผน`)"><Icon name="bookmark" />เก็บแผนนี้</button>
    </div>
  </div>
</template>
