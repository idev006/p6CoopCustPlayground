<script setup>
// "คิดมาจากไหน" ทุกบรรทัดบวกลบกันได้จริง ลูกค้าตรวจตามได้ด้วยเครื่องคิดเลข
import { computed } from 'vue'
import { DEBT_TYPES } from '../../domain/loan.js'
import { peakOf, satang, stagesOf } from '../../ui/format.js'
const props = defineProps({ result: Object })
const r = computed(() => props.result)
const loan = computed(() => [
  ['วงเงินกู้', r.value.amount],
  [`ซื้อหุ้นเพิ่ม (ต้องมี ${satang(r.value.requiredShares)})`, -r.value.sharesToBuy],
  [r.value.premiumIsQuote ? 'เบี้ยประกันชีวิต' : r.value.premium ? `เบี้ยประกันชีวิต (${r.value.premiumRate.toFixed(2)} ต่อทุน 1,000)` : 'เบี้ยประกันชีวิต', -r.value.premium],
  ...r.value.closing.map((d) => [`ปิด${d.lender || DEBT_TYPES[d.type].label}${d.offset ? ' หลังหักหุ้น' : ''}${d.interest ? ` รวมดอกเบี้ย ${d.days} วัน` : ''}`, -d.total]),
])
const slip = computed(() => [
  ['เงินเดือนรวมเงินเพิ่ม', r.value.salary],
  [stagesOf(r.value).length > 1 ? 'ค่างวดใหม่ (ช่วงที่จ่ายมากที่สุด)' : 'ค่างวดใหม่', -peakOf(r.value)],
  ['ส่งค่าหุ้น', -r.value.monthlyShare],
  ['หนี้ที่ยังไม่ปิด (ตัดผ่านสลิป)', -r.value.slipDebtLeft],
  ['หักอื่น ๆ ในสลิป', -r.value.otherDeductions],
].filter(([, v], i) => i < 2 || v))
</script>
<template>
  <div class="grid md:grid-cols-2 gap-x-10 gap-y-6">
    <div v-for="[title, rows, foot, total] in [['เงินกู้ก้อนนี้', loan, r.netCash < 0 ? 'เงินยังขาด' : 'เหลือเข้ากระเป๋า', r.netCash], ['สลิปเงินเดือนหลังกู้', slip, 'เงินเดือนเหลือ', r.slipLeft]]" :key="title">
      <h3>{{ title }}</h3>
      <dl class="mt-1">
        <div v-for="[k, v] in rows" :key="k" class="flex justify-between gap-4 py-1.5 border-b border-base-300"><dt>{{ k }}</dt><dd class="num shrink-0">{{ v < 0 ? '−' : '' }}{{ satang(Math.abs(v)) }}</dd></div>
        <div class="flex justify-between gap-4 py-2 font-semibold text-lg"><dt>{{ foot }}</dt><dd class="num shrink-0" :class="total < 0 ? 'text-error' : ''">{{ satang(Math.abs(total)) }}</dd></div>
      </dl>
      <p v-if="title.startsWith('เงินกู้') && r.premium && r.premium === r.premiumTable" class="text-sm muted">เบี้ยก่อนลด {{ satang(r.premiumGross) }} ส่วนลด {{ satang(r.premiumDiscount) }} คิดจากทุนประกัน {{ satang(r.insuredCapital) }} บาท</p>
      <p v-if="title.startsWith('เงินกู้') && r.premiumNote && !r.premiumIsQuote" class="text-sm text-warning">เบี้ยประกันยังไม่แน่นอน: {{ r.premiumNote }} เจ้าหน้าที่จะขอใบคำนวณให้</p>
      <p v-if="title.startsWith('สลิป') && r.selfPaidLeft" class="text-sm muted">ยังมีหนี้ที่จ่ายเองนอกสลิปอีกเดือนละ {{ satang(r.selfPaidLeft) }} เหลือใช้จริง {{ satang(r.pocketLeft) }} บาท</p>
    </div>
  </div>
</template>
