<script setup>
// "ใบคำนวณเงินกู้" เรียงหัวข้อ 1-7 ตามแบบฟอร์มใน Excel
import { computed } from 'vue'
import { DEBT_TYPES } from '../../domain/loan.js'
import { openingText, peakOf, satang, stagesOf, thaiDate } from '../../ui/format.js'
const props = defineProps({ request: Object })
const rec = computed(() => props.request.record)
const m = computed(() => rec.value.input.member)
const r = computed(() => rec.value.result)
const all = computed(() => [...r.value.closing, ...r.value.staying])
const pad = (list, n) => [...list, ...Array(Math.max(0, n - list.length)).fill(null)]
// หนี้ที่ไม่ปิดไม่มีดอกเบี้ยถึงวันปิดและไม่หักหุ้น
const coop = computed(() => pad(all.value.filter((d) => d.type !== 'institution').map((d) => (d.close ? d : { ...d, interest: 0, offset: 0, total: d.principal })), 3))
const inst = computed(() => pad(all.value.filter((d) => d.type === 'institution'), Math.max(1, 7 - coop.value.length)))
const nameOf = (d) => (d ? `${d.lender || DEBT_TYPES[d.type].label}${d.close ? '' : ' (ไม่ปิด)'}` : '\u00a0')
const total = (list, k) => satang(list.filter(Boolean).reduce((t, d) => t + (d[k] || 0), 0))
const split = computed(() => stagesOf(r.value).length > 1)
// รายการมากกว่าปกติ ย่อระยะให้ยังอยู่ในหน้าเดียว
const tight = computed(() => coop.value.length + inst.value.length > 8 || stagesOf(r.value).length > 3)
const slip = computed(() => [
  ['เงินเดือน + เงินเพิ่ม', r.value.salary], [`รวมส่งหนี้/เดือน ให้ สอ.ภ.6${split.value ? ' (ช่วงสูงสุด)' : ''}`, peakOf(r.value)], ['ส่งหุ้น/เดือน', r.value.monthlyShare],
  ['หนี้อื่นที่ยังตัดผ่านสลิป', r.value.slipDebtLeft], ['หักอื่น ๆ ในสลิป', r.value.otherDeductions],
])
</script>
<template>
  <article class="sheet" :class="{ 'sheet-tight': tight }">
    <p class="text-right">สัญญาเงินกู้ เลขที่ <b>{{ rec.contractNo }}</b></p>
    <h2>ใบคำนวณเงินกู้</h2>
    <p class="text-center">สหกรณ์ออมทรัพย์ตำรวจภูธรภาค 6 จำกัด</p>
    <div class="grid grid-cols-[auto_1.5fr_auto_1fr_auto_.7fr] gap-x-2 gap-y-1 mt-4 items-baseline">
      <span>1. ชื่อ</span><span class="fill">{{ m.name }}</span><span>เลขสมาชิก</span><span class="fill">{{ m.memberNo }}</span><span>อายุ (ปี)</span><span class="fill r">{{ r.age }}</span>
      <span>2. เงินเดือน+เพิ่ม</span><span class="fill r">{{ satang(r.salary) }}</span><span>สังกัด</span><span class="fill">{{ m.unit }}</span><span>พ.ศ. เกิด</span><span class="fill r">{{ m.birthYear }}</span>
      <span>3. ทุนเรือนหุ้น</span><span class="fill r">{{ satang(m.shares) }}</span><span>ส่งหุ้น/เดือน</span><span class="fill r">{{ satang(r.monthlyShare) }}</span><span></span><span></span>
    </div>
    <div class="grid grid-cols-[auto_1.6fr_auto_1fr] gap-x-2 mt-1 items-baseline"><span>เลขประจำตัวประชาชน</span><span class="fill"></span><span>โทร.</span><span class="fill">{{ m.phone }}</span></div>
    <div class="grid grid-cols-[1.35fr_1fr] gap-x-5">
      <div>
        <h3>4. หนี้สหกรณ์</h3>
        <table class="grid-table text-[11.5px] [&_:is(th,td)]:!px-1"><thead><tr><th>ภาระหนี้เดิม</th><th>วงเงินกู้</th><th>คงเหลือ</th><th>หุ้น/ดอกเบี้ย</th><th>ส่งต่อเดือน</th></tr></thead>
          <tbody><tr v-for="(d, i) in coop" :key="i"><td>{{ nameOf(d) }}</td><td class="r">{{ d?.limit ? satang(d.limit) : '' }}</td><td class="r">{{ d ? satang(d.principal) : '' }}</td><td class="r">{{ d ? (d.own && d.close ? `+${satang(d.interest)}` : d.offset ? `−${satang(d.offset)}` : '') : '' }}</td><td class="r">{{ d ? satang(d.monthly) : '' }}</td></tr></tbody>
          <tfoot><tr><th>รวมสุทธิ</th><th class="r" colspan="3">{{ total(coop, 'total') }}</th><th class="r">{{ total(coop, 'monthly') }}</th></tr></tfoot></table>
        <h3>5. ภาระหนี้สินอื่น</h3>
        <table class="grid-table"><thead><tr><th>หนี้สถาบันการเงิน</th><th>คงเหลือ</th><th>ส่งต่อเดือน</th></tr></thead>
          <tbody><tr v-for="(d, i) in inst" :key="i"><td>{{ nameOf(d) }}</td><td class="r">{{ d ? satang(d.principal) : '' }}</td><td class="r">{{ d ? satang(d.monthly) : '' }}</td></tr></tbody>
          <tfoot><tr><th>รวม</th><th class="r">{{ total(inst, 'total') }}</th><th class="r">{{ total(inst, 'monthly') }}</th></tr></tfoot></table>
        <h3>6. รวมหนี้ที่ปิดด้วยเงินกู้นี้</h3>
        <table class="grid-table"><tbody>
          <tr><td>สหกรณ์</td><td class="r">{{ total(r.closing.filter((d) => d.type !== 'institution'), 'total') }}</td></tr>
          <tr><td>สถาบัน (เครดิตบูโร)</td><td class="r">{{ total(r.closing.filter((d) => d.type === 'institution'), 'total') }}</td></tr>
          <tr><th>รวมหนี้</th><th class="r">{{ total(r.closing, 'total') }}</th></tr></tbody></table>
      </div>
      <div>
        <h3>ยอดขอกู้</h3>
        <table class="grid-table"><tbody>
          <tr><td>ยอดขอกู้</td><td class="r"><b>{{ satang(r.amount) }}</b></td></tr><tr><td>จำนวนงวด</td><td class="r">{{ r.months }}<template v-if="r.actualMonths < r.months"> (หมดงวดที่ {{ r.actualMonths }})</template></td></tr>
          <tr v-if="!split"><td>ค่างวด</td><td class="r"><b>{{ satang(r.installment) }}</b></td></tr><tr v-else><td colspan="2" class="text-[11px] leading-[1.25]"><span v-for="s in stagesOf(r)" :key="s.from" class="flex justify-between"><span>ค่างวด งวดที่ {{ s.from }}–{{ s.to }}</span><b>{{ satang(s.amount) }}</b></span></td></tr><tr><td>ถึงอายุ</td><td class="r">{{ r.endAge }}</td></tr></tbody></table>
        <h3>ผู้ค้ำประกัน</h3>
        <p class="fill">1. {{ m.guarantor1 }}</p><p class="fill mt-1">2. {{ m.guarantor2 }}</p>
        <h3>ประกันชีวิต</h3>
        <table class="grid-table"><tbody>
          <tr><td>คุ้มครอง (ปี)</td><td class="r">{{ r.coverYears ?? r.years }}</td></tr><tr><td>ทุนประกัน</td><td class="r">{{ satang(r.capital) }}</td></tr>
          <tr v-if="r.topUp"><td>ทำเพิ่มจากทุนเดิม</td><td class="r">{{ satang(r.insuredCapital) }}</td></tr><template v-if="r.premiumGross && r.premium === r.premiumTable"><tr><td>เบี้ยก่อนลด ({{ satang(r.premiumGrossRate) }}/1,000)</td><td class="r">{{ satang(r.premiumGross) }}</td></tr><tr><td>ส่วนลด</td><td class="r">{{ satang(r.premiumDiscount) }}</td></tr></template><tr><td>เบี้ยประกัน</td><td class="r">{{ satang(r.premium) }}</td></tr></tbody></table>
        <h3>หุ้น</h3>
        <table class="grid-table"><tbody>
          <tr><td>ระเบียบ {{ +(rec.input.policy.shareRate * 100).toFixed(2) }}%</td><td class="r">{{ satang(r.requiredShares) }}</td></tr><tr><td>หุ้นมีสะสม</td><td class="r">{{ satang(m.shares) }}</td></tr>
          <tr><th>ซื้อหุ้นเพิ่ม</th><th class="r">{{ satang(r.sharesToBuy) }}</th></tr></tbody></table>
      </div>
    </div>
    <h3>7. สรุป (หลังจากกู้แล้ว)</h3>
    <div class="grid grid-cols-2 gap-x-5">
      <table class="grid-table self-start"><tbody>
        <tr v-for="[k, v] in slip" :key="k"><td>{{ k }}</td><td class="r">{{ satang(v) }}</td></tr>
        <tr><th>เงินเดือนคงเหลือ</th><th class="r">{{ satang(r.slipLeft) }}</th></tr><tr><th>คิดเป็น</th><th class="r">{{ r.slipLeftPct.toFixed(2) }} %</th></tr></tbody></table>
      <table class="grid-table self-start"><tbody>
        <tr><td>ยอดกู้</td><td class="r">{{ satang(r.amount) }}</td></tr><tr><td>หัก ซื้อหุ้นเพิ่ม</td><td class="r">{{ satang(r.sharesToBuy) }}</td></tr>
        <tr><td>หัก เบี้ยประกัน</td><td class="r">{{ satang(r.premium) }}</td></tr><tr><td>หัก ปิดหนี้</td><td class="r">{{ total(r.closing, 'total') }}</td></tr>
        <tr><th>เหลือจ่ายสมาชิก</th><th class="r">{{ satang(r.netCash) }}</th></tr></tbody></table>
    </div>
    <p v-if="openingText(r)" class="mt-1">{{ openingText(r) }}</p>
    <div class="grid grid-cols-2 gap-10 text-center" :class="split ? 'mt-3' : openingText(r) ? 'mt-5' : 'mt-9'">
      <div>ลงชื่อ ........................................ ผู้กู้<p class="mt-1">({{ m.name }})</p></div>
      <div>ลงชื่อ ........................................ ผู้ตรวจสอบ<p class="mt-1">({{ rec.by }})</p></div>
    </div>
    <p class="absolute bottom-[9mm] left-[14mm] right-[14mm] text-[11px]">คำขอ {{ request.id }} · วันจ่ายเงินกู้ {{ thaiDate(rec.input.plan.payoutDate) }} · จัดทำจากระบบต้นแบบ</p>
  </article>
</template>
