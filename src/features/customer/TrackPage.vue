<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { calculateLoan } from '../../domain/loan.js'
import { nameOfDebt } from '../../domain/memberFile.js'
import { isRecalled, STATUS } from '../../domain/workflow.js'
import { checklistOf, correctionsOf, effectiveInput } from '../../application/loanRequests.js'
import { useDraft } from '../../stores/draft.js'
import { useRequests } from '../../stores/requests.js'
import { isStepped, itemText, openingText, payText, termText, baht, thaiDateTime, topUpText } from '../../ui/format.js'
import { useToast } from '../../ui/useToast.js'
import ConfirmDialog from '../../ui/ConfirmDialog.vue'
import Confetti from '../../ui/Confetti.vue'
import StageTable from '../../ui/StageTable.vue'
import TableScroll from '../../ui/TableScroll.vue'
import PathLine from '../../ui/PathLine.vue'
import StatusBadge from '../../ui/StatusBadge.vue'
import DocumentList from './DocumentList.vue'
import CustomerFrame from './CustomerFrame.vue'
const props = defineProps({ id: String })
const router = useRouter()
const draft = useDraft()
const requests = useRequests()
const { attempt } = useToast()
const r = computed(() => (props.id ? requests.byId(props.id) : requests.rows[0]))
// ฉลองเฉพาะตอนเพิ่งกดส่ง รีเฟรชแล้วไม่โปรยซ้ำ
const justSent = ref(!!history.state?.sent)
if (justSent.value) history.replaceState({ ...history.state, sent: false }, '')
const stages = [{ label: 'ส่งคำขอ', icon: 'send' }, { label: 'เจ้าหน้าที่ตรวจ', icon: 'inspect' }, { label: 'บันทึกลงระบบ', icon: 'ledger' }, { label: 'พร้อมเซ็นเอกสาร', icon: 'print' }]
const mine = computed(() => calculateLoan(r.value.input))
const final = computed(() => r.value.record?.result)
const found = computed(() => (r.value.record ? r.value.record.input.debts.filter((d) => d.byStaff) : r.value.status === 'returned' ? effectiveInput(r.value).debts.filter((d) => d.byStaff) : []))
const items = computed(() => checklistOf(r.value))
const flagged = computed(() => items.value.filter((i) => r.value.flagged.includes(i.id)))
const recalled = computed(() => isRecalled(r.value))
const corrected = computed(() => (r.value.record || r.value.status === 'returned' ? correctionsOf(r.value) : []))
const say = (c, value) => itemText({ kind: c.kind, value }) || 'ว่าง'
const atPeak = computed(() => ([mine.value, final.value].some((x) => x && isStepped(x)) ? ' (ช่วงที่ผ่อนสูงสุด)' : ''))
const compare = computed(() => [
  ['ค่างวดต่อเดือน', 'pay'], ['วงเงินกู้', 'amount'], ['ต้องมีหุ้นรวม', 'requiredShares'], ['ซื้อหุ้นเพิ่ม', 'sharesToBuy'], ['เบี้ยประกันชีวิต', 'premium'], ['ปิดหนี้', 'payoff'], ['คุณได้รับเงิน', 'netCash'], [`เงินเดือนเหลือในสลิป${atPeak.value}`, 'slipLeft'], [`เหลือใช้จริงต่อเดือน${atPeak.value}`, 'pocketLeft'], ['ดอกเบี้ยรวม', 'totalInterest'],
])
const cell = (x, k) => (k === 'pay' ? payText(x) : baht(k === 'payoff' ? x.ownPayoff + x.externalPayoff : x[k]))
const replace = ref(null)
async function edit() {
  if (r.value.status === 'submitted' && !(await attempt(() => requests.run('recall', r.value.id, { role: 'customer', name: r.value.input.member.name })))) return
  draft.editRequest(r.value)
  router.push('/me')
}
const risk = computed(() => (r.value ? draft.lostBy(r.value, requests.rows) : null))
const fix = () => (risk.value ? replace.value.open() : edit())
</script>
<template>
  <CustomerFrame :current="3" now="ดูว่าคำขอไปถึงไหนแล้ว" goal="ได้เลขที่สัญญาและนัดเซ็นเอกสาร">
    <div class="wrap py-6 grid gap-6">
      <div v-if="!r" class="panel text-center py-12">
        <h1 class="!text-2xl">{{ id ? `ไม่พบคำขอ ${id.slice(0, 30)}` : 'ยังไม่มีคำขอที่ส่งไป' }}</h1>
        <p class="muted mt-2 mb-5">{{ id ? 'คำขอเก็บไว้เฉพาะในเครื่องที่ส่ง ตรวจเลขที่คำขอ หรือเปิดจากเครื่องเดิม' : 'ลองเล่นจนได้แผนที่พอใจ แล้วกดส่ง คำขอจะมาอยู่ที่นี่' }}</p>
        <router-link :to="draft.started ? '/play' : '/'" class="btn btn-primary">ไปทดลองเล่น</router-link>
      </div>
      <template v-else>
        <div class="grid lg:grid-cols-2 gap-6 items-start">
        <section class="panel relative overflow-hidden" aria-live="polite">
          <Confetti v-if="justSent" />
          <p v-if="justSent" class="mission-won mb-4 rounded-box bg-success text-success-content p-4"><b class="block text-lg font-semibold">ส่งแผนเรียบร้อย</b>นี่คือรุ่นทดลอง คำขออยู่ในเบราว์เซอร์นี้เท่านั้น ยังไม่ถึงสหกรณ์จริง ลองสลับเป็น “เจ้าหน้าที่” ด้านบนเพื่อดูขั้นตอนตรวจต่อได้</p>
          <div class="flex flex-wrap items-center gap-3"><span class="num">{{ r.id }}</span><StatusBadge :status="r.status" /></div>
          <h1 class="!text-2xl sm:!text-3xl mt-2">{{ recalled ? 'คุณกำลังแก้คำขอนี้' : STATUS[r.status].customer }}</h1>
          <p v-if="r.record" class="text-lg mt-1">สัญญาเลขที่ <b class="font-semibold num">{{ r.record.contractNo }}</b></p>
          <PathLine vertical class="mt-6" :items="stages" :current="STATUS[r.status].step" />
          <div v-if="r.status === 'submitted'" class="mt-5"><p class="muted">อยากเปลี่ยนตัวเลข แก้ใบเดิมได้จนกว่าเจ้าหน้าที่จะเปิดตรวจ ไม่ต้องส่งใบใหม่</p><button type="button" class="btn btn-soft btn-primary mt-2" :disabled="requests.busy" @click="fix">แก้คำขอนี้</button></div>
          <p v-else-if="['reviewing', 'verified'].includes(r.status)" class="mt-5 muted">ถ้าอยากเปลี่ยนตัวเลข ให้แจ้งเจ้าหน้าที่ส่งคำขอกลับมา</p>
          <div v-if="recalled" class="mt-5 rounded-box bg-warning text-warning-content p-4"><p>คำขอยังไม่กลับเข้าคิว แก้เสร็จแล้วต้องกดส่งอีกครั้ง</p><button type="button" class="btn mt-3" @click="fix">แก้ต่อ</button></div>
          <div v-else-if="r.status === 'returned'" class="mt-5 rounded-box bg-error text-error-content p-4">
            <p class="font-semibold">เจ้าหน้าที่แจ้งว่า</p><p class="whitespace-pre-line">{{ r.returnNote }}</p>
            <p v-if="flagged.length" class="mt-2">จุดที่ต้องดู: {{ flagged.map((f) => f.label).join(', ') }}</p>
            <p v-for="d in found" :key="d.id" class="mt-2 num">เจ้าหน้าที่เพิ่ม {{ nameOfDebt(d) }} {{ baht(d.balance) }} บาท ไว้แล้ว ไม่ต้องกรอกซ้ำ</p>
            <template v-if="corrected.length"><p class="mt-2">เจ้าหน้าที่แก้ให้แล้ว ไม่ต้องแก้ซ้ำ</p><ul class="num"><li v-for="c in corrected" :key="c.id">{{ c.label }} จาก {{ say(c, c.from) }} เป็น {{ say(c, c.to) }}</li></ul></template>
            <button type="button" class="btn mt-4" @click="fix">แก้ไขแล้วส่งใหม่</button>
          </div>
        </section>
        <section class="panel">
          <h2>{{ final ? 'ตัวเลขที่เจ้าหน้าที่ยืนยัน' : 'แผนที่ส่งไป' }}</h2>
          <p class="muted">กู้ {{ baht(r.input.plan.amount) }} บาท ผ่อน {{ termText(r.input.plan.years) }}</p>
          <StageTable :result="final ?? mine" class="mt-1" />
          <TableScroll label="ตัวเลขของแผน"><table class="data-table num">
            <thead v-if="final"><tr><th></th><th class="text-right">ที่ส่งไป</th><th class="text-right">ยืนยันแล้ว</th></tr></thead>
            <tbody><tr v-for="[label, key] in compare" :key="key"><th>{{ label }}</th><td class="text-right">{{ cell(mine, key) }}</td><td v-if="final" class="text-right font-semibold" :class="{ 'text-warning': cell(final, key) !== cell(mine, key) }">{{ cell(final, key) }}</td></tr></tbody>
          </table></TableScroll>
          <div v-if="final && corrected.length" class="mt-3"><p class="font-medium">ตัวเลขที่เจ้าหน้าที่แก้ตามเอกสาร</p><ul class="num"><li v-for="c in corrected" :key="c.id">{{ c.label }} จาก {{ say(c, c.from) }} เป็น {{ say(c, c.to) }}</li></ul></div>
          <p v-for="d in final ? found : []" :key="d.id" class="mt-2 num">เจ้าหน้าที่พบหนี้เพิ่ม: {{ nameOfDebt(d) }} คงเหลือ {{ baht(d.balance) }} ส่งเดือนละ {{ baht(d.monthly) }} บาท</p>
          <p v-if="topUpText(final ?? mine)" class="mt-2 num">{{ topUpText(final ?? mine) }}</p>
          <p v-if="openingText(final ?? mine)" class="mt-2 num">{{ openingText(final ?? mine) }}</p>
        </section>
        </div>
        <section v-if="!r.record" class="panel">
          <h2>เอกสารที่ต้องเตรียม</h2>
          <p class="muted mb-4">นำมาให้เจ้าหน้าที่เทียบกับตัวเลขที่คุณส่ง</p>
          <DocumentList :items="items" />
        </section>
        <section class="panel">
          <h2>ความเคลื่อนไหว</h2>
          <ul class="mt-2"><li v-for="(h, i) in [...r.history].reverse()" :key="i" class="py-2 border-b border-base-300 last:border-0 flex flex-wrap justify-between gap-x-4"><span>{{ h.action === 'submit' ? 'ส่งคำขอ' : h.action === 'resubmit' ? 'ส่งข้อมูลที่แก้แล้ว' : h.action === 'recall' ? 'คุณขอแก้คำขอ' : STATUS[h.to].customer }}</span><span class="muted num">{{ thaiDateTime(h.at) }}</span></li></ul>
        </section>
        <section v-if="requests.rows.length > 1">
          <h2 class="mb-3">คำขออื่น</h2>
          <div class="grid sm:grid-cols-2 gap-3"><router-link v-for="o in requests.rows.filter((x) => x.id !== r.id)" :key="o.id" :to="`/track/${o.id}`" class="panel !p-4 flex flex-wrap justify-between gap-2"><span class="num">{{ o.id }} · {{ baht(o.input.plan.amount) }}</span><StatusBadge :status="o.status" /></router-link></div>
        </section>
      </template>
    </div>
    <ConfirmDialog v-if="r" ref="replace" title="แทนที่แผนที่เล่นอยู่?" confirm="แก้คำขอนี้" @confirm="edit">{{ risk === 'saved' ? `คุณมีแผนที่เก็บไว้เทียบ ${draft.saved.length} แผน ถ้าแก้คำขอ ${r.id} ตอนนี้ แผนที่เก็บไว้จะหาย และกู้คืนไม่ได้` : `คุณมีแผนอื่นที่ยังไม่ได้ส่ง ถ้าแก้คำขอ ${r.id} ตอนนี้ แผนนั้นและแผนที่เก็บไว้จะถูกแทนที่ และกู้คืนไม่ได้` }}</ConfirmDialog>
  </CustomerFrame>
</template>
