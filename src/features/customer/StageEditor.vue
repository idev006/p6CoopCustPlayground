<script setup>
// คงยอดชำระ A บาท เป็นเวลา P งวด ทีละช่วง ช่วงสุดท้ายระบบคิดให้
import { computed, ref } from 'vue'
import { MAX_STAGES, fixedLast, monthsOf, roundPay, splitLastStage } from '../../domain/repayment.js'
import { maxYearsFor } from '../../domain/solver.js'
import { clone } from '../../domain/clone.js'
import { useDraft } from '../../stores/draft.js'
import { baht, stagesOf } from '../../ui/format.js'
import StageTable from '../../ui/StageTable.vue'
import MoneyInput from '../../ui/MoneyInput.vue'
const draft = useDraft()
const r = computed(() => draft.result)
const steps = computed(() => draft.plan.steps)
const split = computed(() => steps.value.length > 0)
const issue = computed(() => r.value.stageIssue)
const total = computed(() => monthsOf(draft.plan))
const own = computed(() => fixedLast(draft.plan) != null)
// ลบตัวเลขจนว่างยังนับเป็น "กำหนดเอง" จึงเก็บเป็น 0 ไม่ใช่ null
const lastAmount = computed({ get: () => draft.plan.lastAmount, set: (v) => { draft.plan.lastAmount = v ?? 0 } })
const round = (n) => (n ? roundPay(n, draft.input.policy) : n)
const lastIssue = computed(() => own.value && issue.value?.at === steps.value.length)
const term = computed(() => draft.gates.find((g) => g.id === 'age'))
const last = computed(() => r.value.stages[r.value.stages.length - 1])
const lastShown = computed(() => stagesOf(r.value).at(-1))
const top = computed(() => Math.max(...r.value.stages.map((s) => s.amount)))
const fromOf = (i) => steps.value.slice(0, i).reduce((t, s) => t + (s.months || 0), 1)
const add = () => { draft.plan.steps = splitLastStage(r.value.stages, steps.value, r.value.amount, { ...draft.input.policy, interestRate: r.value.interestRate }) }
// สลับไปดูแบบเท่ากันแล้วกลับมา ช่วงที่ตั้งไว้ต้องยังอยู่
const kept = ref(null)
// คงยอดช่วงสุดท้ายทำให้จำนวนงวดเปลี่ยนตาม เลิกแบ่งช่วงต้องได้งวดที่เคยเลือกและไม่เกินเกณฑ์อายุ
const chosenYears = ref(null)
const clear = () => { if (own.value) draft.plan.years = Math.min(chosenYears.value ?? draft.plan.years, maxYearsFor(draft.input)); draft.plan.steps = []; draft.plan.lastAmount = null }
const level = () => { if (split.value) kept.value = clone({ steps: steps.value, lastAmount: draft.plan.lastAmount }); clear() }
const open = () => { if (split.value) return; chosenYears.value = draft.plan.years; kept.value ? Object.assign(draft.plan, clone(kept.value)) : add() }
const remove = (i) => { if (steps.value.length > 1) draft.plan.steps = steps.value.filter((_, k) => k !== i); else { kept.value = null; clear() } }
// ยอดที่ตั้งไว้อาจผ่อนยาวเกินเกณฑ์ กลับมาเลือกจำนวนงวดเองต้องได้เลขที่ใช้ได้
const limit = computed(() => Math.min(total.value, maxYearsFor(draft.input) * 12))
const byTerm = () => { const n = limit.value; draft.plan.lastAmount = null; draft.plan.years = n / 12 }
</script>
<template>
  <section aria-labelledby="pay-style">
    <h3 id="pay-style" class="font-semibold mb-2">จ่ายแบบไหน</h3>
    <div role="group" aria-labelledby="pay-style" class="grid grid-cols-2 gap-1 rounded-lg bg-base-200 p-1">
      <button type="button" class="min-h-11 px-2 rounded-md cursor-pointer leading-tight" :class="!split ? 'bg-base-100 text-primary font-semibold shadow-sm' : ''" :aria-pressed="!split" @click="level">เท่ากันทุกงวด</button>
      <button type="button" class="min-h-11 px-2 rounded-md cursor-pointer leading-tight" :class="split ? 'bg-base-100 text-primary font-semibold shadow-sm' : ''" :aria-pressed="split" @click="open">แบ่งเป็นช่วง</button>
    </div>
    <div v-if="split" class="tab-in mt-3">
      <div v-if="!issue" class="flex items-end gap-0.5 h-16 mb-3" aria-hidden="true">
        <span v-for="(s, i) in r.stages" :key="i" class="rounded-t-md bg-primary min-w-2 transition-all duration-300" :style="{ flexGrow: s.months, flexBasis: 0, height: `${(s.amount / top) * 100}%`, opacity: 0.55 + (0.45 * (i + 1)) / r.stages.length }"></span>
      </div>
      <ol class="grid gap-3">
        <li v-for="(s, i) in steps" :key="i" class="rounded-lg bg-base-200 p-3">
          <div class="flex items-center justify-between"><span class="font-medium num">ช่วงที่ {{ i + 1 }} <span class="muted font-normal">งวดที่ {{ fromOf(i) }}–{{ fromOf(i + 1) - 1 }}</span></span>
            <button type="button" class="btn btn-ghost btn-sm" :aria-label="`ลบช่วงที่ ${i + 1}`" @click="remove(i)">ลบ</button></div>
          <div class="grid grid-cols-[1.35fr_1fr] gap-2 mt-1">
            <label><span class="block text-sm">คงยอดชำระ</span><MoneyInput v-model="s.amount" @commit="s.amount = round($event)" :max="draft.plan.amount || 1e9" :invalid="issue?.at === i" /></label>
            <label><span class="block text-sm">เป็นเวลา</span><MoneyInput v-model="s.months" unit="งวด" :max="600" :invalid="issue?.at === i" /></label>
          </div>
          <p v-if="issue?.at === i" role="alert" class="text-sm text-error mt-1">{{ issue.text }}</p>
        </li>
        <li class="rounded-lg border-2 border-dashed p-3" :class="lastIssue ? 'border-error' : 'border-base-300'">
          <p class="font-medium num">ช่วงสุดท้าย <span v-if="!issue" class="muted font-normal">งวดที่ {{ lastShown.from }}–{{ lastShown.to }}</span></p>
          <div role="radiogroup" aria-label="ช่วงสุดท้ายคิดจากอะไร" class="grid gap-1 mt-2">
            <label class="flex items-center gap-2.5 min-h-10 cursor-pointer"><input type="radio" name="last-stage" class="radio radio-primary radio-sm" :checked="!own" @change="byTerm" />ให้หมดใน {{ limit }} งวด ระบบคิดค่างวด</label>
            <label class="flex items-center gap-2.5 min-h-10 cursor-pointer"><input type="radio" name="last-stage" class="radio radio-primary radio-sm" :checked="own" @change="chosenYears = draft.plan.years; draft.plan.lastAmount = last.amount" />คงยอดที่ฉันกำหนด ระบบคิดจำนวนงวด</label>
          </div>
          <label v-if="own" class="block mt-2"><span class="block text-sm">คงยอดชำระในงวดที่เหลือ</span><MoneyInput v-model="lastAmount" @commit="lastAmount = round($event)" :max="draft.plan.amount || 1e9" :invalid="lastIssue" /></label>
          <p v-if="lastIssue" role="alert" class="text-sm text-error mt-1">{{ issue.text }}</p>
          <p v-else-if="issue" class="muted mt-2">แก้ช่วงที่เป็นสีแดงก่อน แล้วระบบจะคิดให้</p>
          <p v-else-if="own" class="num mt-2">ผ่อนช่วงนี้ <b class="font-semibold">{{ last.months }}</b> งวด หมดหนี้งวดที่ <b class="font-semibold">{{ last.to }}</b><span class="block text-sm muted">งวดสุดท้ายจ่าย {{ baht(r.lastPayment) }} บาท</span></p>
          <p v-else class="num mt-2">คงยอดชำระ <b class="font-semibold">{{ baht(last.amount) }}</b> บาท เป็นเวลา <b class="font-semibold">{{ lastShown.months }}</b> งวด</p>
          <p v-if="own && !issue && !term.ok" role="alert" class="text-sm text-error mt-1">ไม่เข้าเกณฑ์: {{ term.label }} ลอง{{ term.fix }}</p>
        </li>
      </ol>
      <button v-if="r.stages.length < MAX_STAGES && !issue && last.months > 1" type="button" class="btn btn-soft btn-primary mt-3" @click="add">เพิ่มช่วง</button>
      <StageTable :result="r" title="สรุปแต่ละช่วง" class="mt-4" />
      <p class="text-sm muted mt-2">ค่างวดปัดขึ้นให้เต็มหลัก {{ baht(draft.input.policy.roundStep) }} บาท เกณฑ์เงินเดือนตรวจจากช่วงที่จ่ายมากที่สุด</p>
    </div>
  </section>
</template>
