<script setup>
import { computed } from 'vue'
import { calculateLoan } from '../../domain/loan.js'
import { fixedLast, monthsOf } from '../../domain/repayment.js'
import { isTooOld } from '../../domain/gates.js'
import { maxYearsFor } from '../../domain/solver.js'
import { useDraft } from '../../stores/draft.js'
import { usePolicy } from '../../stores/policy.js'
import { useToast } from '../../ui/useToast.js'
import { baht, termText } from '../../ui/format.js'
import MoneyInput from '../../ui/MoneyInput.vue'
import Icon from '../../ui/Icon.vue'
import DebtBoard from './DebtBoard.vue'
import MissionCard from './MissionCard.vue'
import { useKeepPlan } from './useKeepPlan.js'
import RateAndPremium from './RateAndPremium.vue'
import StageEditor from './StageEditor.vue'
defineEmits(['compare'])
const draft = useDraft()
const { policy } = usePolicy()
const { show } = useToast()
const keep = useKeepPlan()
const nudge = (d) => { draft.plan.amount = Math.min(policy.maxLoan, Math.max(policy.minLoan, (draft.plan.amount || 0) + d)) }
const derived = computed(() => fixedLast(draft.plan) != null)
const minMonths = computed(() => policy.minYears * 12)
const maxMonths = computed(() => maxYearsFor(draft.input) * 12)
// ระหว่างพิมพ์ยังไม่ครบหลัก แผนเดิมค้างไว้ก่อน ค่าต่ำกว่าเกณฑ์จึงไม่เข้าแผน
const months = computed({ get: () => monthsOf(draft.plan), set: (n) => { if (n >= minMonths.value) draft.plan.years = Math.round(n) / 12 } })
const premiumOf = computed(() => Object.fromEntries(['full', 'topup'].map((insuranceMode) => [insuranceMode, calculateLoan({ ...draft.input, plan: { ...draft.plan, insuranceMode } }).premium])))
function fit() {
  const s = draft.suggest('fit')
  if (!s) show('วงเงินสูงสุดก็ยังไม่พอ ลองปิดหนี้น้อยลง', 'error')
  else if (s.issue) show(`ต้องกู้ ${baht(s.amount)} บาท แต่ค่างวดช่วงที่ ${s.issue.at + 1} ไม่พอดี ปรับช่วงนั้นหรือปิดหนี้น้อยลง`, 'error')
}
</script>
<template>
  <div class="bg-base-100 text-base-content rounded-box p-4 sm:p-6 grid grid-cols-1 gap-5">
    <MissionCard />
    <div>
      <div class="flex items-center justify-between gap-3">
        <label for="amount" class="font-semibold shrink-0">วงเงินกู้</label>
        <div class="w-48"><MoneyInput id="amount" v-model="draft.plan.amount" :min="policy.minLoan" :max="policy.maxLoan" /></div>
      </div>
      <input v-model.number="draft.plan.amount" type="range" :min="policy.minLoan" :max="policy.maxLoan" step="10000" class="range range-primary w-full mt-3" aria-label="เลื่อนปรับวงเงินกู้" />
      <div class="flex justify-between text-sm muted num"><span>{{ baht(policy.minLoan) }}</span><span>{{ baht(policy.maxLoan) }}</span></div>
      <div class="flex gap-2 mt-2"><button type="button" class="btn btn-soft flex-1 num" @click="nudge(-10000)">ลด 10,000</button><button type="button" class="btn btn-soft flex-1 num" @click="nudge(10000)">เพิ่ม 10,000</button></div>
    </div>
    <div>
      <div class="flex items-center justify-between gap-3">
        <label for="months" class="font-semibold shrink-0">ผ่อนกี่งวด</label>
        <div class="w-36"><MoneyInput id="months" v-model="months" unit="งวด" plain :disabled="derived" :min="minMonths" :max="maxMonths" /></div>
      </div>
      <input v-model.number="months" type="range" :min="minMonths" :max="Math.max(maxMonths, months)" step="12" :disabled="derived" class="range range-primary w-full mt-3" aria-label="เลื่อนปรับจำนวนงวด ทีละ 1 ปี" />
      <div class="flex justify-between text-sm muted num"><span>{{ minMonths }}</span><span>{{ termText(draft.plan.years) }} จบอายุ {{ draft.result.endAge }}</span><span>{{ Math.max(maxMonths, months) }}</span></div>
      <p v-if="!derived && maxMonths < policy.maxYears * 12" class="text-sm muted mt-1">{{ isTooOld(draft.result.age, policy) ? `อายุ ${draft.result.age} ปี เกินเกณฑ์แม้ผ่อนสั้นที่สุด ให้ปรึกษาเจ้าหน้าที่` : `อายุของคุณผ่อนได้ไม่เกิน ${maxMonths} งวด` }}</p>
      <p v-if="derived" class="text-sm mt-1">ระบบคิดจำนวนงวดให้ จากยอดช่วงสุดท้ายที่คุณกำหนด</p>
    </div>
    <RateAndPremium />
    <StageEditor />
    <DebtBoard v-if="draft.debts.length" />
    <label v-if="draft.member.existingInsurance > 0" class="flex items-center gap-3 min-h-11 cursor-pointer">
      <input v-model="draft.plan.insuranceMode" type="checkbox" true-value="topup" false-value="full" class="toggle toggle-primary" />
      <span class="leading-tight">ใช้ประกันเดิมต่อ ทำเพิ่มเฉพาะส่วนที่ขาด<span class="block text-sm muted num">เบี้ย {{ baht(premiumOf.topup) }} แทน {{ baht(premiumOf.full) }} บาท ให้เจ้าหน้าที่ดูวันหมดอายุประกันเดิมด้วย</span></span>
    </label>
    <div class="flex flex-wrap gap-2">
      <button type="button" class="btn btn-soft btn-primary" @click="fit"><Icon name="sliders" />กู้แค่พอดี</button>
      <button type="button" class="btn btn-ghost" :disabled="!draft.past.length" @click="draft.undo()"><Icon name="undo" />เลิกทำ</button>
      <button type="button" class="btn btn-ghost" @click="keep"><Icon name="bookmark" />เก็บแผนนี้</button>
      <button v-if="draft.saved.length" type="button" class="btn btn-ghost" @click="$emit('compare')"><Icon name="table" />เทียบ {{ draft.saved.length }} แผนที่เก็บ</button>
    </div>
  </div>
</template>
