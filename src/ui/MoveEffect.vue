<script setup>
// ผลของการขยับครั้งล่าสุด บอกเป็นคำ ไม่พึ่งสีอย่างเดียว
import { computed } from 'vue'
import { DEBT_TYPES } from '../domain/loan.js'
import { baht } from './format.js'
const props = defineProps({ move: Object })
const cause = (c) => ({
  years: () => {
    const n = Math.round(Math.abs(c.delta) * 12)
    return `${c.delta > 0 ? 'ผ่อนนานขึ้น' : 'ผ่อนสั้นลง'} ${n % 12 ? `${n} งวด` : `${n / 12} ปี`}`
  },
  steps: () => (c.split ? 'ปรับช่วงค่างวด' : 'กลับเป็นผ่อนเท่ากันทุกงวด'),
  amount: () => (c.delta > 0 ? `กู้เพิ่ม ${baht(c.delta)}` : `กู้น้อยลง ${baht(-c.delta)}`),
  debt: () => `${c.close ? 'ปิด' : 'ไม่ปิด'}${c.debt.lender || DEBT_TYPES[c.debt.type].label}`,
  insurance: () => (c.topup ? 'ใช้ประกันเดิมต่อ' : 'ทำประกันใหม่เต็มทุน'),
  rate: () => `ดอกเบี้ย ${+(c.from * 100).toFixed(2)}% เป็น ${+(c.to * 100).toFixed(2)}%`,
  date: () => 'เปลี่ยนวันจ่ายเงินกู้', edit: () => 'แก้ข้อมูลหนี้',
}[c.kind]())
const title = computed(() => props.move?.causes.map(cause).join(' และ '))
// เงินสดเพิ่มไม่ใช้สีเขียว เพราะมักมาจากการกู้เพิ่ม
const chips = computed(() => (props.move.invalid ? [] : [['monthly', 'ต่อเดือน', true], ['cost', 'จ่ายรวม', true], ['cash', 'เงินสด', false]]).flatMap(([id, label, judged]) => {
  const d = Math.round(props.move[id])
  return d ? [{ id, text: `${label}${d > 0 ? 'เพิ่ม' : 'ลด'} ${baht(Math.abs(d))}`, tone: !judged ? 'bg-base-200 text-base-content' : d < 0 ? 'bg-success text-success-content' : 'bg-warning text-warning-content' }] : []
}))
</script>
<template>
  <div role="status" class="lg:flex lg:flex-wrap lg:items-center lg:gap-x-4">
    <template v-if="move">
      <p class="font-medium leading-snug">{{ title }} <span v-if="chips.length" class="font-normal text-sm">(เทียบกับก่อนปรับ)</span></p>
      <p class="flex flex-wrap gap-1.5 mt-1 lg:mt-0">
        <span v-for="c in chips" :key="c.id" class="rounded-md px-2 py-0.5 text-[0.9rem] num whitespace-nowrap" :class="c.tone">{{ c.text }}</span>
        <span v-if="!chips.length && !move.invalid" class="text-sm">ตัวเลขไม่เปลี่ยน</span>
      </p>
      <p v-if="move.failed.length" class="text-sm mt-1 lg:mt-0">ไม่ผ่านแล้ว: {{ move.failed.join(', ') }}</p>
      <p v-else-if="move.passed.length" class="text-sm mt-1 lg:mt-0">ผ่านเพิ่ม: {{ move.passed.join(', ') }}</p>
    </template>
  </div>
</template>
