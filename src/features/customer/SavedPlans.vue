<script setup>
import { useDraft } from '../../stores/draft.js'
import { baht, payText, pct, termText } from '../../ui/format.js'
import { useToast } from '../../ui/useToast.js'
const draft = useDraft()
const { show } = useToast()
const rows = [
  ['วงเงินกู้', (r) => baht(r.amount)], ['ผ่อน', (r) => termText(r.years)], ['ค่างวดต่อเดือน', payText],
  ['เข้ากระเป๋า', (r) => baht(r.netCash)], ['เงินเดือนเหลือ', (r) => pct(r.slipLeftPct)], ['ดอกเบี้ยรวม', (r) => baht(r.totalInterest)],
]
function keep() { show(`เก็บเป็นแผน ${draft.keepPlan()} แล้ว`) }
defineExpose({ keep })
</script>
<template>
  <section>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div><h2>เทียบแผน</h2><p class="muted">เก็บได้ 3 แผน แล้วปรับต่อเพื่อเทียบกัน</p></div>
      <button type="button" class="btn btn-primary btn-outline" @click="keep">เก็บแผนตอนนี้</button>
    </div>
    <div v-if="draft.saved.length" class="overflow-x-auto mt-4">
      <table class="table text-base num">
        <thead class="text-base-content"><tr><th></th><th class="text-right">ตอนนี้</th><th v-for="s in draft.savedResults" :key="s.label" class="text-right">แผน {{ s.label }}</th></tr></thead>
        <tbody>
          <tr v-for="[label, get] in rows" :key="label"><th class="font-normal">{{ label }}</th><td class="text-right font-semibold">{{ get(draft.result) }}</td><td v-for="s in draft.savedResults" :key="s.label" class="text-right">{{ get(s.result) }}</td></tr>
          <tr><th class="font-normal">ผ่านเป้า</th><td class="text-right font-semibold">{{ draft.passed }}/{{ draft.gates.length }}</td><td v-for="s in draft.savedResults" :key="s.label" class="text-right">{{ s.passed }}/{{ s.stageIssue ? 5 : 4 }}</td></tr>
          <tr><td></td><td></td><td v-for="s in draft.savedResults" :key="s.label" class="text-right whitespace-nowrap">
            <button type="button" class="btn btn-sm btn-soft btn-primary" @click="draft.usePlan(s)">ใช้แผนนี้</button>
            <button type="button" class="btn btn-sm btn-ghost" :aria-label="`ลบแผน ${s.label}`" @click="draft.dropPlan(s.label)">ลบ</button>
          </td></tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
