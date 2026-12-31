<script setup>
import { computed, ref, watch } from 'vue'
import { GOALS } from '../../domain/gates.js'
import { useDraft } from '../../stores/draft.js'
import { baht } from '../../ui/format.js'
import Icon from '../../ui/Icon.vue'
import MoneyInput from '../../ui/MoneyInput.vue'
const draft = useDraft()
const icons = { lighter: 'feather', cheap: 'percent', cash: 'cash' }
const goal = computed(() => draft.plan.goal)
const m = computed(() => draft.board.mission)
const allPass = computed(() => draft.passed === draft.gates.length)
const hinting = ref(false)
watch(goal, () => { hinting.value = false })
const status = computed(() => {
  if (draft.board.blocked) return {
    age: `อายุ ${draft.result.age} ปี เกินเกณฑ์แม้ผ่อนสั้นที่สุด ให้ปรึกษาเจ้าหน้าที่`,
    cash: 'ยังไม่มีแผนที่ได้เงินก้อนเท่านี้และผ่านทุกข้อ ลองลดเงินก้อนที่ต้องการ',
    debts: 'หนี้ชุดนี้ยังไม่มีแผนที่ผ่านทุกข้อ ลองเลือกปิดหนี้ต่างไปจากนี้',
    goal: 'ภารกิจนี้ยังไม่มีแผนที่ผ่านทุกข้อ ลองเลือก “จ่ายรวมน้อยที่สุด”',
    none: 'ลองหลายแบบแล้วยังไม่พบแผนที่ผ่านทุกข้อ ให้ปรึกษาเจ้าหน้าที่ หรือดูว่ากรอกเงินเดือนและหนี้ถูกไหม',
  }[draft.board.why]
  if (m.value.done) return { lighter: 'สำเร็จ ผ่อนเบากว่านี้ไม่ได้แล้ว', cheap: 'สำเร็จ จ่ายรวมน้อยกว่านี้ไม่ได้แล้ว', cash: 'สำเร็จ ได้เงินครบโดยไม่กู้เกิน' }[goal.value]
  if (!allPass.value) return `ผ่านแล้ว ${draft.passed} จาก ${draft.gates.length} ข้อ ทำให้ครบก่อนนะ`
  const gap = baht(m.value.gap)
  return { lighter: `ยังเบาได้อีกเดือนละ ${gap} บาท`, cheap: `ยังประหยัดได้อีก ${gap} บาท`, cash: `ได้เงินครบแล้ว แต่กู้เกินที่ใช้ ${gap} บาท` }[goal.value]
})
// เฉลยอาจลดเงินที่ลูกค้าตั้งใจกู้ ต้องบอกก่อนกด
const cut = computed(() => { const p = m.value.plan; return !m.value.done && p && draft.plan.amount - p.amount >= 10000 ? p.amount : 0 })
const tradeOff = computed(() => {
  if (!m.value.done || m.value.tradeOff < 1) return ''
  return goal.value === 'cheap' ? `แลกกับจ่ายต่อเดือนสูงกว่าแผนเบาสุด ${baht(m.value.tradeOff)} บาท` : `แลกกับจ่ายรวมมากกว่าแผนประหยัดสุด ${baht(m.value.tradeOff)} บาท`
})
</script>
<template>
  <section aria-labelledby="mission">
    <h2 id="mission" class="!text-lg mb-2">เลือกภารกิจ</h2>
    <div class="grid grid-cols-3 gap-2">
      <label v-for="(g, k) in GOALS" :key="k" class="grid place-items-center gap-1 text-center text-[0.92rem] sm:text-base leading-tight min-h-20 transition-colors px-1.5 py-2 rounded-lg border-2 cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-accent" :class="goal === k ? 'border-primary bg-primary text-primary-content font-semibold' : 'border-base-300 hover:bg-base-200'">
        <input v-model="draft.plan.goal" type="radio" name="mission" :value="k" class="sr-only" /><Icon :name="icons[k]" class="!size-6" />{{ g.label }}
      </label>
    </div>
    <p class="text-sm muted mt-2">{{ GOALS[goal].hint }}</p>
    <div v-if="goal === 'cash'" class="mt-2 flex items-center gap-3">
      <label for="want" class="shrink-0">เงินก้อนที่ต้องการ</label><MoneyInput id="want" v-model="draft.plan.wantCash" />
    </div>
    <div class="mt-3 rounded-lg p-3" :class="m.done ? 'mission-won bg-success text-success-content' : 'bg-base-200'">
      <p class="font-semibold num" aria-live="polite">{{ status }}</p>
      <p v-if="tradeOff" class="num">{{ tradeOff }}</p>
      <p v-if="goal === 'cheap' && draft.result.staying.length" class="text-sm">ยังไม่รวมดอกเบี้ยของหนี้ {{ draft.result.staying.length }} ก้อนที่ไม่ได้ปิด บัตรเครดิตมักแพงกว่าเงินกู้นี้</p>
      <p v-if="hinting && !m.done && m.hint" class="mt-1">ลอง: {{ m.hint }}</p>
      <p v-if="cut && !draft.board.blocked" class="mt-1 num">เฉลยจะลดวงเงินจาก {{ baht(draft.plan.amount) }} เหลือ {{ baht(cut) }} บาท{{ goal === 'cash' ? '' : ' ถ้าอยากได้เงินก้อนด้วย เลือก “ได้เงินก้อน”' }}</p>
      <div v-if="!m.done && !draft.board.blocked" class="flex flex-wrap gap-2 mt-2">
        <button v-if="!hinting" type="button" class="btn btn-primary" @click="hinting = true">ขอคำใบ้</button>
        <button type="button" class="btn btn-ghost" @click="draft.suggest(goal)">ดูเฉลย</button>
      </div>
    </div>
  </section>
</template>
