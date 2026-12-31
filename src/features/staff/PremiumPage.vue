<script setup>
// เทียบเท่าชีต "เครื่องคำนวณเบี้ย" ใช้สูตรเดียวกับในคำขอ
import { computed, reactive, watch } from 'vue'
import { GENDERS, INSURANCE_LIMITS as L, insurableTerms, quotePremium } from '../../domain/insurance.js'
import { usePolicy } from '../../stores/policy.js'
import { baht, satang } from '../../ui/format.js'
import FieldRow from '../../ui/FieldRow.vue'
import MoneyInput from '../../ui/MoneyInput.vue'
const store = usePolicy()
const f = reactive({ gender: 'male', age: 35, years: 10, capital: 1000000 })
const quote = (years) => quotePremium({ ...f, years, discount: store.policy.insuranceDiscount })
const terms = computed(() => insurableTerms(f.gender, f.age))
const q = computed(() => (terms.value.includes(f.years) && f.capital ? quote(f.years) : null))
watch(terms, (t) => { if (t.length && !t.includes(f.years)) f.years = t[t.length - 1] })
const off = computed(() => +(store.policy.insuranceDiscount * 100).toFixed(2))
</script>
<template>
  <div class="wrap py-6 grid gap-5">
    <div><h1>คำนวณเบี้ยประกัน</h1><p class="muted">แบบ 874 สหสินเกื้อทรัพย์ ใช้ตอบลูกค้าโดยไม่ต้องสร้างแผนกู้</p></div>
    <div class="grid lg:grid-cols-[1fr_1.3fr] gap-5 items-start">
      <section class="panel grid gap-4">
        <FieldRow label="เพศ"><select v-model="f.gender" class="select w-full h-11 text-base"><option v-for="(g, k) in GENDERS" :key="k" :value="k">{{ g }}</option></select></FieldRow>
        <FieldRow label="อายุ" :hint="`${L.minAge}–${L.maxAge} ปี`" :error="terms.length ? '' : `กรอกอายุ ${L.minAge}–${L.maxAge} ปี`"><MoneyInput v-model="f.age" plain unit="ปี" :invalid="!terms.length" /></FieldRow>
        <FieldRow label="ทุนประกัน" hint="ยอดกู้ หักหุ้นที่ซื้อเพิ่ม"><MoneyInput v-model="f.capital" /></FieldRow>
        <div class="border-t border-base-300 pt-4" aria-live="polite">
          <template v-if="q">
            <p>เบี้ยสุทธิ คุ้มครอง {{ f.years }} ปี</p>
            <p class="text-4xl font-semibold num text-secondary">{{ satang(q.premium) }} <span class="text-lg">บาท</span></p>
            <dl class="mt-3 num">
              <div class="flex justify-between py-1"><dt>ก่อนลด ({{ satang(q.grossRate) }} ต่อทุน 1,000)</dt><dd>{{ satang(q.gross) }}</dd></div>
              <div class="flex justify-between py-1"><dt>ส่วนลด {{ off }}% (เหลือ {{ satang(q.rate) }})</dt><dd>−{{ satang(q.discount) }}</dd></div>
            </dl>
            <p v-if="q.note" class="text-warning mt-2">{{ q.note }} ต้องขอใบคำนวณจากสหประกันชีวิต</p>
          </template>
          <p v-else class="muted">กรอกอายุและทุนประกันให้ครบ</p>
        </div>
      </section>
      <section class="panel">
        <h2>เลือกจำนวนปี</h2>
        <div class="grid grid-cols-[4rem_1fr_1fr] px-2 mt-2 text-sm muted"><span>คุ้มครอง</span><span class="text-right">ต่อทุน 1,000</span><span class="text-right">เบี้ยสุทธิ</span></div>
        <button v-for="y in terms" :key="y" type="button" :aria-pressed="y === f.years" class="grid grid-cols-[4rem_1fr_1fr] items-center w-full min-h-11 px-2 rounded-lg num text-left cursor-pointer hover:bg-base-200" :class="{ 'bg-base-200 font-semibold': y === f.years }" @click="f.years = y">
          <span>{{ y }} ปี</span><span class="text-right">{{ satang(quote(y).rate) }}</span><span class="text-right">{{ baht(quote(y).premium) }}</span>
        </button>
      </section>
    </div>
  </div>
</template>
