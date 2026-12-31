<script setup>
// คำถามแรกของคนอยากกู้: กู้เท่านี้ถูกหักอะไร ได้เงินเท่าไร ผ่อนกี่งวด งวดละเท่าไร
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { GENDERS } from '../../domain/insurance.js'
import { installmentDate } from '../../domain/schedule.js'
import { useDraft } from '../../stores/draft.js'
import { usePolicy } from '../../stores/policy.js'
import { useQuick } from '../../stores/quick.js'
import { baht, earlyText, lastPayText, thaiDate } from '../../ui/format.js'
import ConfirmDialog from '../../ui/ConfirmDialog.vue'
import FieldRow from '../../ui/FieldRow.vue'
import Icon from '../../ui/Icon.vue'
import MoneyInput from '../../ui/MoneyInput.vue'
import ScheduleTable from '../../ui/ScheduleTable.vue'
import StepBar from '../../ui/StepBar.vue'
import TableScroll from '../../ui/TableScroll.vue'
import TweenNumber from '../../ui/TweenNumber.vue'
import LoanReceipt from './LoanReceipt.vue'
const router = useRouter()
const draft = useDraft()
const quick = useQuick()
const { policy } = usePolicy()
const f = quick.form
const q = computed(() => quick.quote)
const r = computed(() => q.value.result)
// ระหว่างลบหรือพิมพ์ยอดกู้ยังไม่ครบ ไม่แสดงคำตอบที่ไม่มีความหมาย
const typing = computed(() => !(f.amount >= policy.minLoan))
const replace = ref(null)
const WAYS = { months: 'รู้จำนวนงวด', budget: 'รู้ว่าผ่อนไหวเดือนละเท่าไร' }
const pick = (months) => { f.by = 'months'; f.months = months }
const go = () => { draft.startFrom(quick.parts()); router.push('/me') }
const next = () => (draft.started ? replace.value.open() : go())
</script>
<template>
  <div class="flex-1 flex flex-col">
    <div class="wrap py-6 w-full grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-6 items-start">
      <section class="panel grid gap-5" aria-labelledby="quick-title">
        <div><h1 id="quick-title" class="!text-2xl sm:!text-3xl">อยากกู้เท่าไร</h1><p class="muted mt-1">ใส่ยอดกู้กับวิธีผ่อน คำตอบขึ้นทันที ไม่ต้องกรอกชื่อ</p></div>
        <div>
          <label for="q-amount" class="block font-medium mb-1">ยอดกู้</label>
          <MoneyInput id="q-amount" v-model="f.amount" :min="policy.minLoan" :max="policy.maxLoan" />
          <input v-model.number="f.amount" type="range" :min="policy.minLoan" :max="policy.maxLoan" step="10000" class="range range-primary w-full mt-3" aria-label="เลื่อนปรับยอดกู้" />
          <div class="flex justify-between text-sm muted num"><span>{{ baht(policy.minLoan) }}</span><span>{{ baht(policy.maxLoan) }}</span></div>
        </div>
        <fieldset>
          <legend class="font-medium mb-1">การผ่อน</legend>
          <div class="grid grid-cols-2 gap-2">
            <label v-for="(w, k) in WAYS" :key="k" class="grid place-items-center text-center leading-tight min-h-14 px-2 rounded-lg border-2 cursor-pointer transition-colors has-focus-visible:outline-3 has-focus-visible:outline-accent" :class="f.by === k ? 'border-primary bg-primary text-primary-content font-semibold' : 'border-base-300 hover:bg-base-200'"><input v-model="f.by" type="radio" name="quick-by" :value="k" class="sr-only" />{{ w }}</label>
          </div>
          <div class="mt-3">
            <FieldRow v-if="f.by === 'months'" label="ผ่อนกี่งวด" :hint="`${policy.minYears * 12}–${q.tooOld ? policy.maxYears * 12 : q.max} งวด`" :error="q.overAge && !q.tooOld ? `อายุของคุณผ่อนได้ไม่เกิน ${q.max} งวด คำตอบจึงคิดที่ ${q.max} งวด` : ''"><MoneyInput v-model="f.months" plain unit="งวด" :min="policy.minYears * 12" :max="policy.maxYears * 12" /></FieldRow>
            <FieldRow v-else label="ผ่อนไหวเดือนละ" hint="ระบบหาจำนวนงวดที่สั้นที่สุด ที่ทุกงวดไม่เกินนี้" :error="q.overBudget ? `ยังไม่พอ ผ่อนนานสุด ${q.max} งวด ต้องเดือนละ ${baht(r.installment)} บาท` : ''"><MoneyInput v-model="f.budget" /></FieldRow>
          </div>
        </fieldset>
        <div class="border-t border-base-300 pt-4 grid gap-4">
          <div><h2 class="!text-lg">ให้ตัวเลขตรงกับคุณ</h2><p class="text-sm muted">ปีเกิดกับเพศใช้คิดเบี้ยประกัน ช่องที่ไม่มีเว้นไว้ได้</p></div>
          <div class="grid grid-cols-2 gap-3">
            <FieldRow label="ปีเกิด (พ.ศ.)" :error="q.yearError" hint="เช่น 2525"><MoneyInput v-model="f.birthYear" plain unit="" :invalid="!!q.yearError" /></FieldRow>
            <fieldset><legend class="font-medium mb-1">เพศ</legend><div class="grid grid-cols-2 gap-1.5">
              <label v-for="(g, k) in GENDERS" :key="k" class="grid place-items-center h-11 rounded-lg border-2 cursor-pointer transition-colors has-focus-visible:outline-3 has-focus-visible:outline-accent" :class="f.gender === k ? 'border-primary bg-primary text-primary-content font-semibold' : 'border-base-300 hover:bg-base-200'"><input v-model="f.gender" type="radio" name="quick-gender" :value="k" class="sr-only" />{{ g }}</label>
            </div></fieldset>
            <FieldRow label="หุ้นที่มีแล้ว"><MoneyInput v-model="f.shares" /></FieldRow>
            <FieldRow label="หนี้เดิมที่จะปิด"><MoneyInput v-model="f.payoff" /></FieldRow>
          </div>
        </div>
      </section>

      <section v-if="typing" class="rounded-box bg-[#2b2860] text-white p-6 text-lg" aria-label="คำตอบ">ใส่ยอดกู้ตั้งแต่ {{ baht(policy.minLoan) }} บาทขึ้นไป แล้วคำตอบจะขึ้นตรงนี้</section>
      <section v-else class="grid gap-4 min-w-0" aria-label="คำตอบ">
        <div class="rounded-box bg-[#2b2860] text-white p-4 sm:p-6">
          <p class="opacity-90 num">กู้ {{ baht(r.amount) }} บาท ดอกเบี้ย {{ +(r.interestRate * 100).toFixed(2) }}% ต่อปี</p>
          <p class="mt-1 text-2xl sm:text-3xl font-semibold leading-snug num">ผ่อน {{ r.months }} งวด <span class="whitespace-nowrap">งวดละ <TweenNumber :value="r.installment" /> บาท</span></p>
          <p class="mt-1 num opacity-90">งวดแรก {{ thaiDate(installmentDate(quick.payoutDate, 1)) }} งวดสุดท้าย {{ thaiDate(installmentDate(quick.payoutDate, r.actualMonths)) }} จำนวน {{ baht(r.lastPayment) }} บาท</p>
          <p v-for="t in [earlyText(r), lastPayText(r)].filter(Boolean)" :key="t" class="mt-1 num opacity-90">{{ t }}</p>
          <p class="mt-3 w-fit rounded-lg bg-[#ffd98a] text-[#3d2a00] px-3 py-1 font-semibold num">ดอกเบี้ยรวม {{ baht(r.totalInterest) }}</p>
          <p v-if="q.tooOld" class="mt-2 font-medium text-[#ffd98a]">อายุ {{ r.age }} ปี เกินเกณฑ์แม้ผ่อนสั้นที่สุด ให้ปรึกษาเจ้าหน้าที่</p>
          <p v-if="q.known && r.premiumNote" class="mt-2 text-[#ffd98a]">เบี้ยประกันยังไม่แน่นอน: {{ r.premiumNote }}</p>
          <LoanReceipt class="mt-4" :result="r" :premium-unknown="!q.known" />
        </div>
        <div class="panel">
          <h2>ถ้าผ่อนสั้นหรือยาวกว่านี้</h2>
          <p class="muted mb-2">แตะเพื่อเลือก{{ q.known ? '' : ' เงินที่ได้รับยังไม่หักเบี้ยประกัน' }}</p>
          <TableScroll label="เทียบจำนวนงวด"><div class="pick-table">
          <div class="pick-row grid-cols-[3.5rem_repeat(3,minmax(6.5rem,1fr))] text-sm muted pb-1 text-right"><span class="text-left">งวด</span><span>งวดละ</span><span>ดอกเบี้ยรวม</span><span>ได้รับเงิน</span></div>
          <button v-for="o in q.options" :key="o.months" type="button" :aria-pressed="o.months === r.months" class="pick-row grid-cols-[3.5rem_repeat(3,minmax(6.5rem,1fr))] min-h-11 rounded-lg text-right num cursor-pointer hover:bg-base-200" :class="{ 'bg-base-200 font-semibold': o.months === r.months }" @click="pick(o.months)">
            <span class="text-left">{{ o.months }}</span><span>{{ baht(o.installment) }}</span><span>{{ baht(o.totalInterest) }}</span><span :class="{ 'text-error': o.netCash < 0 }">{{ o.netCash < 0 ? `ขาด ${baht(-o.netCash)}` : baht(o.netCash) }}</span>
          </button>
          </div></TableScroll>
        </div>
        <div class="panel"><h2 class="mb-1">รายละเอียดการส่ง</h2><ScheduleTable :result="r" :rate="r.interestRate" :payout-date="quick.payoutDate" /></div>
        <p class="muted">ยังไม่ได้ดูว่าเงินเดือนพอผ่อนไหม กด “วางแผนต่อ” แล้วตอบเรื่องเงินเดือนกับหนี้ ช่องที่กรอกไว้แล้วไม่ต้องกรอกซ้ำ</p>
      </section>
    </div>
    <StepBar :back="{ to: '/', label: 'หน้าแรก' }">
      <dl v-if="!typing" class="flex justify-center gap-3 sm:gap-10 leading-tight">
        <div class="hidden min-[480px]:block"><dt class="text-sm muted">ผ่อน</dt><dd class="font-semibold num whitespace-nowrap">{{ r.months }} งวด</dd></div>
        <div><dt class="text-sm muted whitespace-nowrap">งวดละ</dt><dd class="font-semibold"><TweenNumber :value="r.installment" /></dd></div>
        <div><dt class="text-sm muted whitespace-nowrap">{{ r.netCash < 0 ? 'เงินขาด' : 'ได้รับเงิน' }}</dt><dd class="font-semibold" :class="{ 'text-error': r.netCash < 0 }"><TweenNumber :value="Math.abs(r.netCash)" /></dd></div>
      </dl>
      <template #next><button type="button" class="btn btn-primary" @click="next">วางแผนต่อ<Icon name="next" class="max-[374px]:hidden" /></button></template>
    </StepBar>
    <ConfirmDialog ref="replace" title="ทิ้งแผนที่ทำไว้?" confirm="ทิ้งแล้วเริ่มใหม่" @confirm="go">คุณมีแผนที่ทำค้างไว้ ถ้าไปต่อจากหน้านี้ ข้อมูล หนี้ และแผนเดิมจะถูกแทนที่ และกู้คืนไม่ได้</ConfirmDialog>
  </div>
</template>
