<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useDraft } from '../../stores/draft.js'
import { useRequests } from '../../stores/requests.js'
import { baht, termText, thaiDate } from '../../ui/format.js'
import { useToast } from '../../ui/useToast.js'
import FieldRow from '../../ui/FieldRow.vue'
import Icon from '../../ui/Icon.vue'
import StepBar from '../../ui/StepBar.vue'
import GateList from '../../ui/GateList.vue'
import CustomerFrame from './CustomerFrame.vue'
import StageList from '../../ui/StageList.vue'
import MoneyTrail from './MoneyTrail.vue'
const draft = useDraft()
const requests = useRequests()
const router = useRouter()
const { attempt } = useToast()
const agreed = ref(false)
const r = computed(() => draft.result)
const waiting = computed(() => (draft.editingId ? null : requests.rows.find((x) => ['submitted', 'reviewing', 'verified'].includes(x.status) && x.input.member.name === draft.member.name)))
const blocked = computed(() => (r.value.netCash < 0 ? 'เงินกู้ยังไม่พอ กลับไปปรับก่อน' : r.value.stageIssue ? `ช่วงผ่อนที่ ${r.value.stageIssue.at + 1} ยังใช้ไม่ได้ กลับไปแก้ก่อน` : ''))
async function send() {
  const actor = { role: 'customer', name: draft.member.name }
  const saved = await attempt(() => (draft.editingId ? requests.run('resubmit', draft.editingId, draft.input, actor) : requests.run('submit', draft.input, actor)))
  if (!saved) return
  draft.editingId = null
  router.push(`/track/${saved.id}`)
}
</script>
<template>
  <CustomerFrame :current="2" now="อ่านแผนอีกครั้งก่อนส่ง" goal="ส่งให้เจ้าหน้าที่ตรวจกับเอกสารจริง">
    <div class="wrap py-6 grid gap-6">
      <p v-if="waiting" role="status" class="rounded-box bg-warning text-warning-content p-4">คุณส่งคำขอ {{ waiting.id }} ไปแล้ว และเจ้าหน้าที่ยังทำไม่เสร็จ ถ้าส่งอีกจะเป็นคำขอใหม่อีกใบ <router-link :to="`/track/${waiting.id}`" class="underline underline-offset-4 font-medium whitespace-nowrap">ดูคำขอเดิม</router-link></p>
      <section class="panel">
        <h1 class="!text-2xl sm:!text-3xl">กู้ {{ baht(r.amount) }} บาท ผ่อน {{ termText(r.years) }} {{ r.stages.length > 1 ? 'เริ่มเดือนละ' : 'เดือนละ' }} {{ baht(r.installment) }} บาท</h1>
        <StageList :result="r" class="mt-2" />
        <p class="muted mt-1">{{ draft.member.name }}<template v-if="draft.member.unit"> · {{ draft.member.unit }}</template> · คาดว่ารับเงิน {{ thaiDate(draft.plan.payoutDate) }}</p>
        <MoneyTrail class="mt-5" :result="r" />
      </section>
      <section v-if="draft.passed < draft.gates.length">
        <h2 class="mb-1">ยังไม่ผ่าน {{ draft.gates.length - draft.passed }} ข้อ</h2>
        <p class="muted mb-3">{{ blocked ? 'ต้องปรับก่อน จึงจะส่งได้' : 'ส่งให้เจ้าหน้าที่ช่วยดูได้ แต่อาจถูกขอให้ปรับแผน' }}</p>
        <GateList :gates="draft.gates.filter((g) => !g.ok)" />
      </section>
      <section class="panel">
        <h2>ผู้ค้ำประกัน</h2>
        <p class="muted mb-4">ยังไม่แน่ใจ เว้นว่างไว้ก่อนได้</p>
        <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <FieldRow label="คนที่ 1"><input v-model="draft.member.guarantor1" class="input w-full h-11 text-base" /></FieldRow>
          <FieldRow label="คนที่ 2"><input v-model="draft.member.guarantor2" class="input w-full h-11 text-base" /></FieldRow>
          <FieldRow label="วันที่อยากได้เงิน" :hint="thaiDate(draft.plan.payoutDate)"><input v-model="draft.plan.payoutDate" type="date" class="input w-full h-11 text-base" /></FieldRow>
        </div>
      </section>
      <section class="panel">
        <h2>เตรียมเอกสารให้เจ้าหน้าที่ดู</h2>
        <ul class="list-disc pl-5 mt-2">
          <li>บัตรประชาชน และสลิปเงินเดือนล่าสุด</li>
          <li v-if="draft.debts.some((d) => d.type.startsWith('own'))">ใบเสร็จรับเงิน สอ.ภ.6 ล่าสุด</li>
          <li v-if="draft.debts.some((d) => d.type === 'other_coop')">หนังสือแจ้งยอดหนี้และหุ้นจากสหกรณ์อื่น</li>
          <li v-if="draft.debts.some((d) => d.type === 'institution')">รายงานเครดิตบูโร</li>
        </ul>
        <label class="flex items-start gap-3 mt-5 cursor-pointer"><input v-model="agreed" type="checkbox" class="checkbox checkbox-primary mt-0.5" /><span>ข้อมูลถูกต้องตามที่ฉันทราบ ยินยอมให้เจ้าหน้าที่สหกรณ์ใช้ตรวจสอบคำขอนี้ และเข้าใจว่าการส่งยังไม่ใช่การอนุมัติ</span></label>
      </section>
    </div>
    <StepBar :back="{ to: '/play', label: 'ลองเล่น' }">
      <p v-if="blocked || !agreed" class="muted text-right leading-tight">{{ blocked || 'ติ๊กยืนยันข้อมูลก่อนส่ง' }}</p>
      <template #next><button type="button" class="btn btn-primary" :disabled="!agreed || !!blocked || !draft.plan.payoutDate || requests.busy" @click="send">{{ draft.editingId ? 'ส่งข้อมูลที่แก้แล้ว' : 'ส่งให้เจ้าหน้าที่ตรวจ' }}<Icon name="send" /></button></template>
    </StepBar>
  </CustomerFrame>
</template>
