<script setup>
// "คิดมาจากไหน" ทุกบรรทัดบวกลบกันได้จริง ลูกค้าตรวจตามได้ด้วยเครื่องคิดเลข
import { computed } from 'vue'
import { DEBT_TYPES } from '../../domain/loan.js'
import { installmentDate } from '../../domain/schedule.js'
import { baht, isStepped, peakOf, satang, stagesOf, thaiDate, topUpText } from '../../ui/format.js'
const props = defineProps({ result: Object })
const ratePct = computed(() => (r.value.interestRate == null ? null : +(r.value.interestRate * 100).toFixed(2)))
const r = computed(() => props.result)
const loan = computed(() => [
  ['วงเงินกู้', r.value.amount],
  [`ซื้อหุ้นเพิ่ม (ต้องมี ${r.value.shareRate ? `${+(r.value.shareRate * 100).toFixed(2)}% ของวงเงิน = ` : ''}${satang(r.value.requiredShares)})`, -r.value.sharesToBuy],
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
  <div>
  <dl class="grid sm:grid-cols-2 gap-x-10 gap-y-3 rounded-lg bg-base-200 p-4 mb-5 num">
    <div v-if="r.debtBefore"><dt>จ่ายหนี้ทุกก้อนต่อเดือน{{ isStepped(r) ? ' (ช่วงที่ผ่อนสูงสุด)' : '' }}</dt><dd class="text-lg">จากเดิม {{ baht(r.debtBefore) }} เป็น <b class="font-semibold">{{ baht(r.debtAfter) }}</b> บาท <span class="block text-base">{{ r.debtChange < 0 ? `น้อยลง ${baht(-r.debtChange)}` : r.debtChange > 0 ? `เพิ่มขึ้น ${baht(r.debtChange)}` : 'เท่าเดิม' }}{{ r.debtChange ? ' บาท' : '' }}</span></dd></div>
    <div><dt>{{ ratePct == null ? 'ดอกเบี้ยเงินกู้นี้' : `ดอกเบี้ยเงินกู้นี้ ${ratePct}% ต่อปี` }}</dt><dd class="text-lg">รวม <b class="font-semibold">{{ baht(r.totalInterest) }}</b> บาท <span class="block text-base">หมดหนี้งวดที่ {{ r.actualMonths }}<template v-if="r.payoutDate"> ({{ thaiDate(installmentDate(r.payoutDate, r.actualMonths)) }})</template> จ่ายงวดสุดท้าย {{ baht(r.lastPayment) }}</span><span v-if="r.openingInterest" class="block text-base">รวมดอกเบี้ยช่วงแรก {{ r.openingDays }} วัน {{ satang(r.openingInterest) }} บาท เก็บแยก {{ thaiDate(installmentDate(r.payoutDate, 0)) }}</span></dd></div>
  </dl>
  <div class="grid md:grid-cols-2 gap-x-10 gap-y-6">
    <div v-for="[title, rows, foot, total] in [['เงินกู้ก้อนนี้', loan, r.netCash < 0 ? 'เงินยังขาด' : 'คุณได้รับเงิน', r.netCash], ['สลิปเงินเดือนหลังกู้', slip, 'เงินเดือนเหลือ', r.slipLeft]]" :key="title">
      <h3>{{ title }}</h3>
      <dl class="mt-1">
        <div v-for="[k, v] in rows" :key="k" class="flex justify-between gap-4 py-1.5 border-b border-base-300"><dt>{{ k }}</dt><dd class="num shrink-0">{{ v < 0 ? '−' : '' }}{{ satang(Math.abs(v)) }}</dd></div>
        <div class="flex justify-between gap-4 py-2 font-semibold text-lg"><dt>{{ foot }}</dt><dd class="num shrink-0" :class="total < 0 ? 'text-error' : ''">{{ satang(Math.abs(total)) }}</dd></div>
      </dl>
      <p v-if="title.startsWith('เงินกู้') && r.premium && r.premium === r.premiumTable" class="text-sm muted">เบี้ยก่อนลด {{ satang(r.premiumGross) }} ส่วนลด {{ satang(r.premiumDiscount) }} คิดจากทุนประกัน {{ satang(r.insuredCapital) }} บาท ที่อายุ {{ r.age }} ปี (ปีที่รับเงินลบปีเกิด)</p>
      <p v-if="title.startsWith('เงินกู้') && r.topUp" class="text-sm muted">ทุนที่ต้องมี {{ satang(r.capital) }} บาท (วงเงินกู้ลบหุ้นที่ซื้อเพิ่ม) {{ topUpText(r) }}</p>
      <p v-if="title.startsWith('เงินกู้') && r.premiumNote && !r.premiumIsQuote" class="text-sm text-warning">เบี้ยประกันยังไม่แน่นอน: {{ r.premiumNote }} เจ้าหน้าที่จะขอใบคำนวณให้</p>
      <p v-if="title.startsWith('สลิป') && r.selfPaidLeft" class="text-sm muted">ยังมีหนี้ที่จ่ายเองนอกสลิปอีกเดือนละ {{ satang(r.selfPaidLeft) }} เหลือใช้จริง {{ satang(r.pocketLeft) }} บาท</p>
    </div>
  </div>
  </div>
</template>
