<script setup>
// คงยอดชำระ A บาท เป็นเวลา P งวด ทีละช่วง ช่วงสุดท้ายระบบคิดให้
import { computed } from 'vue'
import { MAX_STAGES, monthsOf, splitLastStage } from '../../domain/repayment.js'
import { useDraft } from '../../stores/draft.js'
import { baht } from '../../ui/format.js'
import MoneyInput from '../../ui/MoneyInput.vue'
const draft = useDraft()
const r = computed(() => draft.result)
const steps = computed(() => draft.plan.steps)
const split = computed(() => steps.value.length > 0)
const issue = computed(() => r.value.stageIssue)
const total = computed(() => monthsOf(draft.plan))
const fixed = computed(() => steps.value.reduce((t, s) => t + (s.months || 0), 0))
const last = computed(() => r.value.stages[r.value.stages.length - 1])
const top = computed(() => Math.max(...r.value.stages.map((s) => s.amount)))
const fromOf = (i) => steps.value.slice(0, i).reduce((t, s) => t + (s.months || 0), 1)
const add = () => { draft.plan.steps = splitLastStage(r.value.stages, steps.value, r.value.amount, draft.input.policy) }
const remove = (i) => { draft.plan.steps = steps.value.filter((_, k) => k !== i) }
</script>
<template>
  <section aria-labelledby="pay-style">
    <h3 id="pay-style" class="font-semibold mb-2">จ่ายแบบไหน</h3>
    <div role="group" aria-labelledby="pay-style" class="grid grid-cols-2 gap-1 rounded-lg bg-base-200 p-1">
      <button type="button" class="min-h-11 px-2 rounded-md cursor-pointer leading-tight" :class="!split ? 'bg-base-100 text-primary font-semibold shadow-sm' : ''" :aria-pressed="!split" @click="draft.plan.steps = []">เท่ากันทุกงวด</button>
      <button type="button" class="min-h-11 px-2 rounded-md cursor-pointer leading-tight" :class="split ? 'bg-base-100 text-primary font-semibold shadow-sm' : ''" :aria-pressed="split" @click="split || add()">แบ่งเป็นช่วง</button>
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
            <label><span class="block text-sm">คงยอดชำระ</span><MoneyInput v-model="s.amount" :max="draft.plan.amount || 1e9" :invalid="issue?.at === i" /></label>
            <label><span class="block text-sm">เป็นเวลา</span><MoneyInput v-model="s.months" unit="งวด" :max="total" :invalid="issue?.at === i" /></label>
          </div>
          <p v-if="issue?.at === i" role="alert" class="text-sm text-error mt-1">{{ issue.text }}</p>
        </li>
        <li class="rounded-lg border-2 border-dashed border-base-300 p-3">
          <p class="font-medium num">ช่วงสุดท้าย <span v-if="!issue" class="muted font-normal">งวดที่ {{ last.from }}–{{ last.to }}</span></p>
          <p v-if="issue" class="muted">แก้ช่วงที่เป็นสีแดงก่อน แล้วระบบจะคิดให้</p>
          <p v-else class="num">คงยอดชำระ <b class="font-semibold">{{ baht(last.amount) }}</b> บาท เป็นเวลา <b class="font-semibold">{{ total - fixed }}</b> งวด<span class="block text-sm muted">ระบบคิดให้ เพื่อให้หนี้หมดใน {{ total }} งวด</span></p>
        </li>
      </ol>
      <button v-if="r.stages.length < MAX_STAGES && !issue && last.months > 1" type="button" class="btn btn-soft btn-primary mt-3" @click="add">เพิ่มช่วง</button>
      <p class="text-sm muted mt-2">เกณฑ์เงินเดือนตรวจจากช่วงที่จ่ายมากที่สุด</p>
    </div>
  </section>
</template>
