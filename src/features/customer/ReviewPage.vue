<script setup>
import { clock } from '../../container.js'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { buildChecklist, isPhone, missingItems } from '../../domain/verification.js'
import { inputProblems, payoutProblem } from '../../application/inputProblems.js'
import { useDraft } from '../../stores/draft.js'
import { useRequests } from '../../stores/requests.js'
import { baht, earlyText, lastPayText, leftText, termText, thaiDate } from '../../ui/format.js'
import { useToast } from '../../ui/useToast.js'
import DateInput from '../../ui/DateInput.vue'
import FieldRow from '../../ui/FieldRow.vue'
import Icon from '../../ui/Icon.vue'
import StepBar from '../../ui/StepBar.vue'
import GateList from '../../ui/GateList.vue'
import CustomerFrame from './CustomerFrame.vue'
import StageTable from '../../ui/StageTable.vue'
import DocumentList from './DocumentList.vue'
import LoanReceipt from './LoanReceipt.vue'
import MoneyTrail from './MoneyTrail.vue'
const draft = useDraft()
const requests = useRequests()
const router = useRouter()
const { attempt } = useToast()
const agreed = ref(false)
const why = ref(null)
const r = computed(() => draft.result)
const waiting = computed(() => (draft.editingId ? null : requests.rows.find((x) => ['submitted', 'reviewing', 'verified'].includes(x.status) && x.input.member.name === draft.member.name)))
const items = computed(() => buildChecklist(draft.input))
const missing = computed(() => missingItems(items.value))
const today = clock.today()
const phoneOk = computed(() => isPhone(draft.member.phone))
const blocked = computed(() => (r.value.netCash < 0 ? 'เงินกู้ยังไม่พอ กลับไปปรับก่อน' : draft.plan.tryRate != null ? 'แผนนี้ใช้ดอกเบี้ยที่ลองเอง' : inputProblems(draft.input, today)[0] ?? ''))
const dateIssue = computed(() => payoutProblem(draft.plan.payoutDate, today))
function toDate() { const el = document.getElementById('payout-date'); el?.scrollIntoView({ block: 'center' }); el?.focus({ preventScroll: true }) }
async function send() {
  const actor = { role: 'customer', name: draft.member.name }
  const saved = await attempt(() => (draft.editingId ? requests.run('resubmit', draft.editingId, draft.input, actor) : requests.run('submit', draft.input, actor)))
  if (!saved) return
  draft.editingId = null
  router.push({ path: `/track/${saved.id}`, state: { sent: true } })
}
</script>
<template>
  <CustomerFrame :current="2" now="อ่านแผนอีกครั้งก่อนส่ง" goal="ส่งให้เจ้าหน้าที่ตรวจกับเอกสารจริง">
    <div class="wrap py-6 grid gap-6">
      <p v-if="waiting" role="status" class="rounded-box bg-warning text-warning-content p-4">คุณส่งคำขอ {{ waiting.id }} ไปแล้ว และเจ้าหน้าที่ยังทำไม่เสร็จ ถ้าส่งอีกจะเป็นคำขอใหม่อีกใบ <router-link :to="`/track/${waiting.id}`" class="underline underline-offset-4 font-medium whitespace-nowrap">ดูคำขอเดิม</router-link></p>
      <div v-if="draft.plan.tryRate != null" role="alert" class="rounded-box bg-warning text-warning-content p-4 flex flex-wrap items-center justify-between gap-3 num"><p>แผนนี้คิดดอกเบี้ย {{ +(r.interestRate * 100).toFixed(2) }}% ที่คุณลองเอง ส่งได้เฉพาะอัตราของสหกรณ์</p><button type="button" class="btn" @click="draft.plan.tryRate = null">ใช้ {{ +(draft.input.policy.interestRate * 100).toFixed(2) }}% ของสหกรณ์</button></div>
      <p class="rounded-box border-2 border-warning p-4"><b class="font-semibold">รุ่นทดลอง</b> คำขอเก็บอยู่ในเบราว์เซอร์นี้เท่านั้น ยังไม่ส่งถึงสหกรณ์จริง</p>
      <div v-if="blocked" ref="why" role="alert" class="rounded-box bg-error text-error-content p-4 scroll-mt-4"><b class="font-semibold">ยังส่งไม่ได้</b> {{ blocked }} <button v-if="blocked === dateIssue" type="button" class="underline underline-offset-4 font-medium whitespace-nowrap cursor-pointer" @click="toDate">ไปที่ช่องวันที่</button><router-link v-else to="/play" class="underline underline-offset-4 font-medium whitespace-nowrap">กลับไปแก้แผน</router-link></div>
      <section class="panel">
        <h1 class="!text-2xl sm:!text-3xl">กู้ {{ baht(r.amount) }} บาท ผ่อน {{ termText(r.years) }} {{ r.stages.length > 1 ? 'เริ่มเดือนละ' : 'เดือนละ' }} {{ baht(r.installment) }} บาท</h1>
        <StageTable :result="r" class="mt-2" />
        <p class="muted mt-1">{{ draft.member.name }}<template v-if="draft.member.unit"> · {{ draft.member.unit }}</template> · คาดว่ารับเงิน {{ thaiDate(draft.plan.payoutDate) }}</p>
        <p class="mt-2 num">ดอกเบี้ยรวม {{ baht(r.totalInterest) }} บาท</p>
        <p v-for="t in [earlyText(r), lastPayText(r)].filter(Boolean)" :key="t" class="mt-1 num muted">{{ t }}</p>
        <p class="mt-1 num font-medium" :class="r.pocketLeft > 0 ? '' : 'text-error'">{{ leftText(r) }}</p>
        <LoanReceipt class="mt-5" :result="r" />
        <details class="mt-4"><summary class="cursor-pointer min-h-11 flex items-center font-medium text-primary underline underline-offset-4">ดูวิธีคิดทีละบรรทัด</summary><MoneyTrail class="mt-2" :result="r" /></details>
      </section>
      <section v-if="draft.passed < draft.gates.length">
        <h2 class="mb-1">ยังไม่ผ่าน {{ draft.gates.length - draft.passed }} ข้อ</h2>
        <p class="muted mb-3">{{ blocked ? 'ต้องปรับก่อน จึงจะส่งได้' : 'ส่งให้เจ้าหน้าที่ช่วยดูได้ แต่อาจถูกขอให้ปรับแผน' }}</p>
        <GateList :gates="draft.gates.filter((g) => !g.ok)" />
      </section>
      <section class="panel">
        <h2>ให้เจ้าหน้าที่ติดต่อและพิมพ์แบบฟอร์ม</h2>
        <p class="muted mb-4">ช่องที่ไม่แน่ใจเว้นไว้ได้ เจ้าหน้าที่จะถามตอนตรวจ</p>
        <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <FieldRow label="เบอร์โทร (ต้องกรอก)" :error="draft.member.phone && !phoneOk ? 'กรอกตัวเลข 9–10 หลัก ขึ้นต้นด้วย 0' : ''" hint="ใช้ติดต่อเรื่องคำขอนี้และนัดเซ็น"><input v-model="draft.member.phone" type="tel" inputmode="tel" autocomplete="tel" class="input w-full h-11 text-base" /></FieldRow>
          <FieldRow label="สังกัด"><input v-model="draft.member.unit" class="input w-full h-11 text-base" /></FieldRow>
          <FieldRow label="เลขสมาชิก"><input v-model="draft.member.memberNo" class="input w-full h-11 text-base" /></FieldRow>
          <FieldRow label="ผู้ค้ำคนที่ 1" hint="ยศ ชื่อ-สกุล"><input v-model="draft.member.guarantor1" class="input w-full h-11 text-base" /></FieldRow>
          <FieldRow label="ผู้ค้ำคนที่ 2" hint="ยศ ชื่อ-สกุล"><input v-model="draft.member.guarantor2" class="input w-full h-11 text-base" /></FieldRow>
          <FieldRow label="วันที่อยากได้เงิน" :error="dateIssue && `${thaiDate(draft.plan.payoutDate)} ใช้ไม่ได้ ${dateIssue}`" :hint="thaiDate(draft.plan.payoutDate)"><DateInput id="payout-date" :class="{ 'input-error': dateIssue }" v-model="draft.plan.payoutDate" :min="today" /></FieldRow>
        </div>
      </section>
      <section class="panel">
        <div class="flex flex-wrap items-baseline justify-between gap-2"><h2>เอกสารที่ต้องเตรียม</h2><router-link :to="{ name: 'profile', query: { q: 'all' } }" class="btn btn-ghost btn-sm text-primary">แก้ตัวเลข</router-link></div>
        <p class="muted mb-4">เทียบตัวเลขกับเอกสารก่อนส่ง เจ้าหน้าที่จะตรวจตามรายการเดียวกันนี้</p>
        <DocumentList :items="items" />
        <p v-if="missing.length" class="mt-4">ยังไม่ได้กรอก {{ missing.map((i) => i.label).join(', ') }} ส่งได้ แต่เจ้าหน้าที่ต้องถามเพิ่ม</p>
        <label class="flex items-start gap-3 mt-5 cursor-pointer"><input v-model="agreed" type="checkbox" class="checkbox checkbox-primary mt-0.5" /><span>ข้อมูลถูกต้องตามที่ฉันทราบ ยินยอมให้เจ้าหน้าที่สหกรณ์ใช้ตรวจสอบคำขอนี้ และเข้าใจว่าการส่งยังไม่ใช่การอนุมัติ</span></label>
      </section>
    </div>
    <StepBar :back="{ to: '/play', label: 'ลองเล่น' }">
      <button v-if="blocked" type="button" class="block ml-auto min-h-11 text-right leading-tight text-error underline underline-offset-4 cursor-pointer" @click="why.scrollIntoView({ block: 'center' })">ดูว่าทำไมส่งไม่ได้</button>
      <p v-else-if="!phoneOk || !agreed" class="muted text-right leading-tight">{{ (!phoneOk && (draft.member.phone ? 'เบอร์โทรยังไม่ถูกต้อง ต้องมี 9–10 หลัก' : 'กรอกเบอร์โทรก่อนส่ง')) || 'ติ๊กยืนยันข้อมูลก่อนส่ง' }}</p>
      <p v-else-if="waiting" class="text-warning text-right leading-tight">มีคำขอ {{ waiting.id }} รออยู่แล้ว</p>
      <template #next><button type="button" class="btn btn-primary" :disabled="!agreed || !phoneOk || !!blocked || !draft.plan.payoutDate || requests.busy" @click="send">{{ draft.editingId ? 'ส่งข้อมูลที่แก้แล้ว' : waiting ? 'ส่งเป็นคำขอใหม่' : 'ส่งให้เจ้าหน้าที่ตรวจ' }}<Icon name="send" /></button></template>
    </StepBar>
  </CustomerFrame>
</template>
