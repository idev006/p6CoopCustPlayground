<script setup>
// ดอกเบี้ยลองอัตราอื่นได้ แต่ส่งคำขอได้เฉพาะอัตราของสหกรณ์ เบี้ยประกันคิดให้เอง โชว์ที่มาทุกขั้น
import { computed } from 'vue'
import { GENDERS } from '../../domain/insurance.js'
import { useDraft } from '../../stores/draft.js'
import { usePolicy } from '../../stores/policy.js'
import { satang } from '../../ui/format.js'
import MoneyInput from '../../ui/MoneyInput.vue'
import TweenNumber from '../../ui/TweenNumber.vue'
const MIN = 0.25, MAX = 15, STEP = 0.25
const draft = useDraft()
const store = usePolicy()
const r = computed(() => draft.result)
const pctOf = (x) => +(x * 100).toFixed(2)
const coop = computed(() => pctOf(store.policy.interestRate))
const rate = computed({
  get: () => pctOf(r.value.interestRate),
  // ระหว่างพิมพ์ เช่น 0 ก่อนจะเป็น 0.5 ยังไม่เข้าแผน
  set: (n) => { if (n >= MIN) draft.plan.tryRate = n === coop.value ? null : +(Math.min(MAX, n) / 100).toFixed(6) },
})
const nudge = (d) => { rate.value = Math.min(MAX, Math.max(MIN, +(rate.value + d).toFixed(2))) }
const lines = computed(() => [
  ['ทุนประกัน = วงเงินกู้ลบหุ้นที่ซื้อเพิ่ม', r.value.capital],
  ...(r.value.topUp ? [['ลบทุนประกันเดิม เหลือทำเพิ่ม', r.value.insuredCapital]] : []),
  [`อัตราต่อทุน 1,000 (${GENDERS[draft.member.gender] ?? 'ยังไม่ระบุเพศ'} ${r.value.age} ปี คุ้มครอง ${r.value.coverYears} ปี)`, r.value.premiumGrossRate],
  ['เบี้ยก่อนลด', r.value.premiumGross],
  [`ส่วนลด ${pctOf(store.policy.insuranceDiscount)}%`, -r.value.premiumDiscount],
])
</script>
<template>
  <section class="grid gap-5" aria-label="ดอกเบี้ยและเบี้ยประกัน">
    <div>
      <div class="flex items-center justify-between gap-3">
        <label for="rate" class="font-semibold">อัตราดอกเบี้ยต่อปี</label>
        <div class="flex gap-1.5 shrink-0"><button type="button" class="btn btn-soft btn-square !h-11" aria-label="ลดอัตราดอกเบี้ย 0.25" @click="nudge(-STEP)">−</button><div class="w-28"><MoneyInput id="rate" v-model="rate" unit="%" plain :min="MIN" :max="MAX" /></div><button type="button" class="btn btn-soft btn-square !h-11" aria-label="เพิ่มอัตราดอกเบี้ย 0.25" @click="nudge(STEP)">+</button></div>
      </div>
      <p class="mt-2 num">ดอกเบี้ยรวมตลอดสัญญา <b class="font-semibold"><TweenNumber :value="r.totalInterest" /></b> บาท</p>
      <p class="text-sm muted num">คิดรายวันแบบลดต้นลดดอก เงินต้นคงเหลือ × อัตรา × จำนวนวัน ÷ {{ r.dayBasis }}</p>
      <p v-if="r.lastPayment > r.stages.at(-1).amount" class="text-sm num">งวดสุดท้ายจ่าย {{ satang(r.lastPayment) }} บาท มากกว่าปกติ เพราะ{{ r.firstInterest === 'separate' ? 'ดอกเบี้ยคิดตามจำนวนวันจริง' : 'ดอกเบี้ยงวดแรกนับตั้งแต่วันรับเงิน' }}</p>
      <p v-if="r.openingInterest" class="text-sm num">รวมดอกเบี้ยช่วงแรก {{ r.openingDays }} วัน {{ satang(r.openingInterest) }} บาท ที่เก็บแยกตอนสิ้นเดือนที่รับเงิน</p>
      <p v-if="draft.plan.tryRate == null" class="text-sm muted num">{{ coop }}% คืออัตราที่สหกรณ์ตั้งไว้ ลองอัตราอื่นได้</p>
      <p v-else class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 num"><span>กำลังลองอัตราอื่น สหกรณ์ตั้งไว้ {{ coop }}%</span><button type="button" class="btn btn-soft btn-sm" @click="draft.plan.tryRate = null">กลับเป็น {{ coop }}%</button></p>
    </div>
    <div class="rounded-lg bg-base-200 p-4 num">
      <div class="flex items-baseline justify-between gap-3"><h3>เบี้ยประกันเงินกู้</h3><p class="text-xl font-semibold whitespace-nowrap"><TweenNumber :value="r.premium" /> บาท</p></div>
      <p class="text-sm muted">คิดให้อัตโนมัติ จ่ายครั้งเดียวโดยหักจากเงินกู้</p>
      <dl v-if="r.premium && !r.premiumIsQuote" class="mt-2">
        <div v-for="[k, v] in lines" :key="k" class="flex justify-between gap-4 py-1 border-t border-base-300 text-[0.95rem]"><dt>{{ k }}</dt><dd class="shrink-0">{{ v < 0 ? '−' : '' }}{{ satang(Math.abs(v)) }}</dd></div>
      </dl>
      <p v-if="r.premiumNote" class="mt-2 text-sm">ยังไม่แน่นอน: {{ r.premiumNote }}</p>
    </div>
  </section>
</template>
