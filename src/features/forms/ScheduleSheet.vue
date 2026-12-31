<script setup>
import { computed } from 'vue'
import { buildSchedule, installmentDate, totalOf } from '../../domain/schedule.js'
import { satang, stagesOf, thaiDate } from '../../ui/format.js'
const props = defineProps({ request: Object })
const PER_COLUMN = 45
const rec = computed(() => props.request.record)
const rows = computed(() => buildSchedule(rec.value.result.amount, stagesOf(rec.value.result), rec.value.input.policy.interestRate, rec.value.result) ?? [])
const daily = computed(() => rows.value[0]?.days != null) // สัญญาที่บันทึกก่อนเปลี่ยนวิธี ยังพิมพ์ตามที่บันทึกไว้
const opening = computed(() => rec.value.result.openingInterest ?? 0)
const total = computed(() => totalOf(rows.value, opening.value))
const pages = computed(() => {
  const out = []
  for (let i = 0; i < rows.value.length; i += PER_COLUMN * 2) out.push([rows.value.slice(i, i + PER_COLUMN), rows.value.slice(i + PER_COLUMN, i + PER_COLUMN * 2)])
  return out
})
</script>
<template>
  <article v-for="(columns, p) in pages" :key="p" class="sheet shadow-lg">
    <p class="text-right">สัญญาเงินกู้ เลขที่ <b>{{ rec.contractNo }}</b></p>
    <h2>ตารางผ่อนชำระ</h2>
    <p class="text-center">{{ rec.input.member.name }} · กู้ {{ satang(rec.result.amount) }} บาท ดอกเบี้ย {{ +(rec.input.policy.interestRate * 100).toFixed(2) }}% ต่อปี · {{ daily ? 'คิดรายวัน · ' : '' }}ค่างวด {{ stagesOf(rec.result).map((s, i, a) => (a.length > 1 ? `งวดที่ ${s.from}–${s.to} ` : '') + satang(s.amount)).join(', ') }} บาท</p>
    <p v-if="opening && !p" class="text-center">ดอกเบี้ยช่วงแรก {{ rec.result.openingDays }} วัน เก็บแยกวันที่ {{ thaiDate(installmentDate(rec.input.plan.payoutDate, 0)) }} จำนวน {{ satang(opening) }} บาท (รวมอยู่ในยอดรวมท้ายหน้า)</p>
    <div class="grid grid-cols-2 gap-3 mt-3 items-start text-[10px] leading-[1.25]">
      <table v-for="(list, c) in columns.filter((x) => x.length)" :key="c" class="grid-table [&_:is(th,td)]:!py-[2px] [&_:is(th,td)]:!px-[3px]">
        <thead><tr><th>งวด</th><th>วันที่หัก</th><th v-if="daily">วัน</th><th>ค่างวด</th><th>ดอกเบี้ย</th><th>เงินต้น</th><th>คงเหลือ</th></tr></thead>
        <tbody><tr v-for="r in list" :key="r.no"><td class="r">{{ r.no }}</td><td class="r">{{ thaiDate(installmentDate(rec.input.plan.payoutDate, r.no)) }}</td><td v-if="daily" class="r">{{ r.days }}</td><td class="r">{{ satang(r.payment) }}</td><td class="r">{{ satang(r.interest) }}</td><td class="r">{{ satang(r.principal) }}</td><td class="r">{{ satang(r.after) }}</td></tr></tbody>
      </table>
    </div>
    <p class="absolute bottom-[9mm] left-[14mm] right-[14mm] text-[11px]">คำขอ {{ request.id }} · หน้า {{ p + 1 }}/{{ pages.length }} · รวมจ่าย {{ satang(total.payment) }} ดอกเบี้ย {{ satang(total.interest) }} งวดสุดท้ายจ่าย {{ satang(rows[rows.length - 1].payment) }} บาท · ยอดจริงขึ้นกับวันที่หักเงินของสหกรณ์</p>
  </article>
</template>
