<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { GOALS } from '../../domain/gates.js'
import { shorterOption } from '../../domain/insights.js'
import { useDraft } from '../../stores/draft.js'
import { earlyText, baht, gateValue, payText, pct, termText } from '../../ui/format.js'
import { flowOf } from '../../ui/flow.js'
import { useToast } from '../../ui/useToast.js'
import CoinFlow from '../../ui/CoinFlow.vue'
import MeterBoard from '../../ui/MeterBoard.vue'
import MoveEffect from '../../ui/MoveEffect.vue'
import GateList from '../../ui/GateList.vue'
import TermPicker from '../../ui/TermPicker.vue'
import ScheduleTable from '../../ui/ScheduleTable.vue'
import Icon from '../../ui/Icon.vue'
import StepBar from '../../ui/StepBar.vue'
import TweenNumber from '../../ui/TweenNumber.vue'
import CustomerFrame from './CustomerFrame.vue'
import FreedomRide from './FreedomRide.vue'
import LoanReceipt from './LoanReceipt.vue'
import MoneyTrail from './MoneyTrail.vue'
import PlanCharts from './PlanCharts.vue'
import PlanControls from './PlanControls.vue'
import SavedPlans from './SavedPlans.vue'
const draft = useDraft()
const r = computed(() => draft.result)
const { show } = useToast()
onMounted(() => { const n = draft.fitAge(); const amount = draft.firstLook()
  const said = [n && `ปรับเป็น ${n} งวด นานสุดตามเกณฑ์อายุ`, amount && `ตั้งวงเงินไว้ ${baht(amount)} บาท พอปิดหนี้และรายการหัก ปรับได้`].filter(Boolean)
  if (said.length) show(said.join(' '))
})
// เงินขาดกับเงินไม่พอใช้มีบรรทัดของตัวเองแล้ว
const failing = computed(() => draft.gates.filter((g) => !g.ok && ['salary', 'age'].includes(g.id)))
const shorter = computed(() => shorterOption(draft.terms, r.value))
const tab = ref('terms')
const tabs = [
  { id: 'terms', label: 'จำนวนงวด', icon: 'bars' }, { id: 'saved', label: 'เทียบแผน', icon: 'bookmark' },
  { id: 'schedule', label: 'ตารางผ่อน', icon: 'table' }, { id: 'how', label: 'วิธีคิด', icon: 'list' },
]
// เปลี่ยนเฉพาะเมื่อเริ่มขยับครั้งใหม่ ระหว่างลากจึงไม่เด้งซ้ำ
const moveKey = computed(() => draft.moveNo)
// ผลการขยับโชว์ 8 วินาทีหลังหยุดขยับ แล้วคืนพื้นที่จอ
const fresh = ref(false)
let hide
watch(() => [draft.moveNo, draft.plan, draft.debts], () => { fresh.value = true; clearTimeout(hide); hide = setTimeout(() => { fresh.value = false }, 8000) }, { deep: true })
onBeforeUnmount(() => clearTimeout(hide))
const meterOf = { lighter: 'monthly', cheap: 'cost', cash: 'cash' }
// เลือกจำนวนงวดเอง = เลิกคงยอดช่วงสุดท้าย
const pickYears = (y) => { draft.plan.lastAmount = null; draft.plan.years = y }
const toFuture = () => document.querySelector('#future, [aria-label="กราฟของแผนนี้"]')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
const detail = ref(null)
function compare() { tab.value = 'saved'; detail.value.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }
const all = computed(() => draft.passed === draft.gates.length)
</script>
<template>
  <CustomerFrame :current="1" now="ปรับตัวเลขแล้วดูเงินขยับ" :goal="`${GOALS[draft.plan.goal].label} และผ่านครบทุกข้อ`">
    <section class="bg-[#2b2860] text-white">
      <div class="wrap py-6 grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-6 items-start">
        <div class="lg:sticky lg:top-4 min-w-0">
          <h1 class="!text-2xl sm:!text-3xl"><span class="whitespace-nowrap">{{ r.stages.length > 1 ? 'เริ่มผ่อนเดือนละ' : 'ผ่อนเดือนละ' }} <TweenNumber :value="r.installment" /></span> <span class="whitespace-nowrap">{{ r.netCash < 0 ? 'แต่เงินยังขาด' : 'ได้รับเงิน' }} <TweenNumber :value="Math.abs(r.netCash)" /></span></h1>
          <p class="opacity-90 mt-1">กู้ {{ baht(r.amount) }} บาท ผ่อน {{ termText(r.years) }} ดอกเบี้ย {{ +(r.interestRate * 100).toFixed(2) }}% ต่อปี{{ draft.plan.tryRate == null ? '' : ' (อัตราที่ลอง)' }}</p>
          <p class="mt-2 num flex flex-wrap gap-2 sm:text-lg font-semibold"><span v-if="r.debtBefore && r.debtChange < 0 && r.netCash >= 0" class="rounded-lg bg-[#72d79c] text-[#06301a] px-2.5 sm:px-3 py-1">เบาลงเดือนละ <TweenNumber :value="-r.debtChange" /></span><span class="rounded-lg bg-[#ffd98a] text-[#3d2a00] px-2.5 sm:px-3 py-1">ดอกเบี้ยรวม <TweenNumber :value="r.totalInterest" /></span></p>
          <p v-if="r.debtBefore" class="mt-2 num">จ่ายหนี้ทุกก้อนเดือนละ {{ baht(r.debtAfter) }} บาท จากเดิม {{ baht(r.debtBefore) }}</p>
          <p class="mt-1 num font-medium" :class="r.pocketLeft > 0 ? '' : 'rounded-lg bg-error text-error-content px-3 py-1 w-fit'">{{ r.pocketLeft > 0 ? `จ่ายครบแล้วเหลือใช้เดือนละ ${baht(r.pocketLeft)} บาท` : `เงินเดือนไม่พอ ขาดเดือนละ ${baht(-r.pocketLeft)} บาท` }}</p>
          <p v-for="g in failing" :key="g.id" class="mt-1 num font-medium text-[#ffd98a]">ยังไม่ผ่านเกณฑ์: {{ g.label }} (ตอนนี้ {{ gateValue(g) }})</p>
          <p v-if="r.stages.length > 1" class="mt-1 num">แบ่ง {{ r.stages.length }} ช่วง เดือนละ {{ payText(r) }} บาท</p>
          <p v-if="earlyText(r)" class="mt-1 num">{{ earlyText(r) }}</p>
          <p v-if="r.stageIssue" class="mt-1 text-[#ffd98a]">ช่วงที่ {{ r.stageIssue.at + 1 }} ยังใช้ไม่ได้ ตัวเลขตอนนี้คิดแบบเท่ากันทุกงวดไปก่อน</p>
          <p v-if="r.premiumNote" class="mt-1 text-[#ffd98a]">เบี้ยประกันยังไม่แน่นอน: {{ r.premiumNote }}</p>
          <LoanReceipt class="mt-4" :result="r" />
          <div v-if="shorter" class="mt-3 rounded-box border border-white/35 p-3 num flex flex-wrap items-center justify-between gap-x-4 gap-y-2"><p>ถ้าผ่อน {{ shorter.years }} ปี จ่ายเพิ่มเดือนละ {{ baht(shorter.more) }}<b class="block font-semibold text-[#ffd98a]">ประหยัดดอกเบี้ยและเบี้ยประกัน {{ baht(shorter.save) }} บาท</b></p><button type="button" class="btn btn-sm !h-11 bg-white text-[#1f1c3a] border-0" @click="pickYears(shorter.years)">ลอง {{ shorter.years }} ปี</button></div>
          <CoinFlow class="mt-2" labels-only :flow="flowOf(r)" :total="r.amount" :happy="draft.board.mission.done" />
          <button type="button" class="btn btn-accent btn-lg w-full mt-4" @click="toFuture"><Icon name="bars" />ดูวันหมดหนี้และกราฟ</button>
          <MeterBoard class="mt-4" :meters="draft.board.meters" :ok="all" :active="meterOf[draft.plan.goal]" />
        </div>
        <PlanControls @compare="compare" />
      </div>
    </section>
    <div class="wrap py-6 grid grid-cols-1 gap-6">
      <FreedomRide id="future" class="scroll-mt-4" />
      <PlanCharts @pick="pickYears" />
      <section>
        <h2 class="mb-3">{{ all ? 'แผนนี้ผ่านครบทุกข้อ' : `ผ่านแล้ว ${draft.passed} จาก ${draft.gates.length} ข้อ` }}</h2>
        <GateList :gates="draft.gates" />
      </section>
      <section ref="detail" class="panel scroll-mt-4">
        <div role="tablist" aria-label="รายละเอียดของแผน" class="grid grid-cols-4 gap-1 rounded-lg bg-base-200 p-1 mb-5">
          <button v-for="t in tabs" :id="`tab-${t.id}`" :key="t.id" type="button" role="tab" aria-controls="plan-detail" :aria-selected="tab === t.id" class="flex flex-col sm:flex-row items-center justify-center gap-x-2 gap-y-0.5 min-h-12 py-1.5 rounded-md cursor-pointer text-[0.85rem] sm:text-base leading-tight" :class="tab === t.id ? 'bg-base-100 text-primary font-semibold shadow-sm' : 'hover:bg-base-300/60'" @click="tab = t.id"><Icon :name="t.icon" />{{ t.label }}</button>
        </div>
        <div id="plan-detail" :key="tab" role="tabpanel" :aria-labelledby="`tab-${tab}`" class="tab-in">
          <template v-if="tab === 'terms'">
            <h2>ผ่อนสั้นหรือยาวดี</h2>
            <p class="muted mb-3">ผ่อนนานค่างวดเบา แต่จ่ายดอกเบี้ยและเบี้ยประกันมากขึ้น แตะเพื่อเลือก<template v-if="r.stages.length > 1"> ค่างวดในตารางนี้คิดแบบเท่ากันทุกงวด</template></p>
            <TermPicker :terms="draft.terms" :years="draft.plan.years" @pick="pickYears" />
          </template>
          <SavedPlans v-else-if="tab === 'saved'" />
          <template v-else-if="tab === 'schedule'"><h2 class="mb-1">ตารางผ่อน</h2><ScheduleTable :result="r" :rate="r.interestRate" :payout-date="draft.plan.payoutDate" /></template>
          <template v-else><h2 class="mb-3">วิธีคิดทีละบรรทัด</h2><MoneyTrail :result="r" /></template>
        </div>
      </section>
    </div>
    <StepBar :back="{ to: '/me', label: 'ข้อมูลของฉัน' }">
      <template #top><MoveEffect v-if="draft.move && fresh" :key="moveKey" class="move-in pb-2" :move="draft.move" /></template>
      <dl class="flex justify-center gap-3 sm:gap-10 leading-tight">
        <div><dt class="text-sm muted whitespace-nowrap">{{ r.stages.length > 1 ? 'งวดสูงสุด' : 'ค่างวด' }}</dt><dd class="font-semibold"><TweenNumber :value="r.peakInstallment" /></dd></div>
        <div><dt class="text-sm muted whitespace-nowrap">{{ r.netCash < 0 ? 'เงินขาด' : 'ได้รับเงิน' }}</dt><dd class="font-semibold" :class="{ 'text-error': r.netCash < 0 }"><TweenNumber :value="Math.abs(r.netCash)" /></dd></div>
        <div class="hidden min-[480px]:block"><dt class="text-sm muted">เงินเดือนเหลือ</dt><dd class="font-semibold num">{{ pct(r.slipLeftPct) }}</dd></div>
        <div class="hidden" :class="r.peakInstallment >= 1e5 || Math.abs(r.netCash) >= 1e6 ? 'min-[480px]:block' : 'min-[375px]:block'"><dt class="text-sm muted">ผ่าน</dt><dd class="font-semibold num" :class="all ? 'text-success' : 'text-warning'">{{ draft.passed }}/{{ draft.gates.length }}</dd></div>
      </dl>
      <template #next><router-link to="/review" class="btn btn-primary">ตรวจและส่ง<Icon name="next" class="max-[374px]:hidden" /></router-link></template>
    </StepBar>
  </CustomerFrame>
</template>
