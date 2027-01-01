<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { calculateLoan } from '../../domain/loan.js'
import { nameOfDebt } from '../../domain/memberFile.js'
import { evaluateGates } from '../../domain/gates.js'
import { buildJournal, buildTransfers } from '../../domain/journal.js'
import { checklistOf, effectiveInput, verifyBlockers } from '../../application/loanRequests.js'
import { groupByDoc, isNeeded, missingItems } from '../../domain/verification.js'
import { useRequests } from '../../stores/requests.js'
import { useSession } from '../../stores/session.js'
import { isStepped, openingText, baht, pct, satang, signed, termText, thaiDate } from '../../ui/format.js'
import { useCase } from './useCase.js'
import { useToast } from '../../ui/useToast.js'
import ConfirmDialog from '../../ui/ConfirmDialog.vue'
import DateInput from '../../ui/DateInput.vue'
import FieldRow from '../../ui/FieldRow.vue'
import GateList from '../../ui/GateList.vue'
import TableScroll from '../../ui/TableScroll.vue'
import StageList from '../../ui/StageList.vue'
import StatusBadge from '../../ui/StatusBadge.vue'
import ChangeList from './ChangeList.vue'
import AddDebtDialog from './AddDebtDialog.vue'
import CheckRow from './CheckRow.vue'
import JournalTable from './JournalTable.vue'
import MemberFile from './MemberFile.vue'
import StaffFrame from './StaffFrame.vue'
const props = defineProps({ id: String })
const router = useRouter()
const requests = useRequests()
const session = useSession()
const { attempt } = useToast()
const r = useCase(props)
const actor = computed(() => ({ role: 'staff', name: session.staffName.trim() || 'เจ้าหน้าที่' }))
const items = computed(() => checklistOf(r.value))
const needed = computed(() => items.value.filter(isNeeded))
const done = computed(() => needed.value.filter((i) => r.value.checks[i.id]?.done).length)
const docs = computed(() => groupByDoc(items.value))
const doneIn = (g) => g.items.filter((i) => isNeeded(i) && r.value.checks[i.id]?.done).length
const missing = computed(() => missingItems(items.value).filter((i) => !r.value.checks[i.id]?.done))
const asked = computed(() => calculateLoan(r.value.input))
const input = computed(() => effectiveInput(r.value))
const now = computed(() => calculateLoan(input.value))
const gates = computed(() => evaluateGates(now.value, input.value))
// เป้าหมายเป็นเรื่องที่ลูกค้าเลือกเอง ไม่ใช่เกณฑ์ของสหกรณ์
const failed = computed(() => gates.value.filter((g) => !g.ok && g.id !== 'goal'))
const journal = computed(() => buildJournal(now.value))
const transfers = computed(() => buildTransfers(now.value, input.value.member.name))
const blockers = computed(() => verifyBlockers(r.value))
const reviewing = computed(() => r.value.status === 'reviewing')
const stage = computed(() => (['verified', 'recorded'].includes(r.value.status) ? 1 : 0))
const flagged = computed(() => r.value.flagged)
const note = ref('')
const back = ref(null)
const commit = ref(null)
const adding = ref(null)
const found = computed(() => r.value.staff.debts ?? [])
const diff = [['ค่างวดเริ่มต้น', 'installment'], ['ซื้อหุ้นเพิ่ม', 'sharesToBuy'], ['เบี้ยประกัน', 'premium'], ['ปิดหนี้', 'payoff'], ['จ่ายสมาชิก', 'netCash'], ['เหลือในสลิป', 'slipLeft'], ['เหลือใช้จริง', 'pocketLeft']]
const val = (x, k) => (k === 'payoff' ? x.ownPayoff + x.externalPayoff : x[k])
const run = (name, ok, ...args) => attempt(() => requests.run(name, props.id, ...args), ok)
const flag = (id) => run('setFlag', '', id, !flagged.value.includes(id))
const terms = (patch) => run('setTerms', 'เปลี่ยนเงื่อนไขแล้ว กรุณาตรวจดอกเบี้ยและเบี้ยประกันอีกครั้ง', patch)
async function record() { if (await run('record', 'บันทึกแล้ว แบบฟอร์มพร้อมพิมพ์', actor.value)) router.push(`/staff/case/${props.id}/forms`) }
</script>
<template>
  <StaffFrame :request="r" :current="stage" :now="r.record ? 'บันทึกแล้ว ดูยอดบัญชีและยอดโอนย้อนหลังได้' : stage ? 'ดูยอดบัญชีและยอดโอนก่อนบันทึก' : 'เทียบตัวเลขลูกค้ากับเอกสารจริงทีละบรรทัด'" :goal="r.record ? 'พิมพ์แบบฟอร์มให้ลูกค้าเซ็น' : stage ? 'บันทึกและได้เลขที่สัญญา' : 'ยืนยันให้ครบทุกรายการ'">
    <div class="wrap py-6 grid grid-cols-1 lg:grid-cols-[1.7fr_1fr] gap-6 items-start">
      <div class="grid grid-cols-1 gap-6 min-w-0">
        <header>
          <div class="flex flex-wrap items-center gap-3"><span class="num">{{ r.id }}</span><StatusBadge :status="r.status" /></div>
          <h1 class="!text-2xl sm:!text-3xl mt-1">{{ r.input.member.name }}</h1>
          <p class="muted">ขอกู้ {{ baht(r.input.plan.amount) }} บาท ผ่อน {{ termText(r.input.plan.years) }}<template v-if="r.input.member.unit"> · {{ r.input.member.unit }}</template></p>
          <StageList :result="now" class="mt-1" />
          <p class="mt-1">โทร. <a v-if="r.input.member.phone" :href="`tel:${r.input.member.phone}`" class="num underline underline-offset-4">{{ r.input.member.phone }}</a><template v-else>ไม่ได้ให้ไว้</template></p>
        </header>

        <div v-if="r.status === 'submitted'" class="panel flex flex-wrap items-center justify-between gap-4">
          <p>เปิดตรวจแล้วลูกค้าจะเห็นว่าคำขอกำลังดำเนินการ</p>
          <button type="button" class="btn btn-secondary btn-lg" @click="run('startReview', '', actor)">เริ่มตรวจคำขอนี้</button>
        </div>
        <div v-if="r.status === 'returned'" class="panel"><h2>รอลูกค้าแก้ไข</h2><p class="whitespace-pre-line mt-1">{{ r.returnNote }}</p></div>

        <ChangeList v-if="!stage && r.version > 1" :request="r" />

        <MemberFile v-if="!stage" :input="input" :result="now" />

        <template v-if="!stage">
          <section class="panel">
            <h2>เงื่อนไขการคำนวณ</h2>
            <div class="grid sm:grid-cols-2 gap-4 mt-3">
              <FieldRow label="วันจ่ายเงินกู้" :hint="`${thaiDate(r.staff.payoutDate)} ใช้คิดดอกเบี้ยปิดสัญญาเก่า`"><DateInput :model-value="r.staff.payoutDate" :min="r.createdAt.slice(0, 10)" :disabled="!reviewing" @update:model-value="terms({ payoutDate: $event })" /></FieldRow>
              <FieldRow label="ต้องมีหุ้นอย่างน้อย" :hint="`ลูกค้าคำนวณด้วย ${+(r.input.policy.shareRate * 100).toFixed(2)}% เปลี่ยนที่นี่มีผลกับคำขอนี้เท่านั้น`">
                <select class="select w-full h-11 text-base" :value="r.staff.shareRate" :disabled="!reviewing" @change="terms({ shareRate: Number($event.target.value) })">
                  <option v-for="x in [...new Set([0.12, 0.15, r.staff.shareRate])].sort()" :key="x" :value="x">{{ +(x * 100).toFixed(2) }}% ของยอดกู้</option>
                </select>
              </FieldRow>
            </div>
          </section>
          <section class="panel">
            <div class="flex flex-wrap items-baseline justify-between gap-2"><h2>รายการตรวจ</h2><span class="num font-semibold">{{ done }}/{{ needed.length }}</span></div>
            <progress class="progress progress-secondary w-full" :value="done" :max="needed.length" aria-label="ความคืบหน้าการตรวจ"></progress>
            <p v-if="missing.length" role="status" class="mt-3 rounded-lg bg-warning text-warning-content p-3">ลูกค้ายังไม่ได้กรอก {{ missing.map((i) => i.label).join(', ') }} กด "เติมค่า" ก่อนยืนยัน</p>
            <section v-for="g in docs" :key="g.id" class="mt-6"><div class="flex items-baseline justify-between gap-3 border-b-2 border-base-300 pb-1"><h3 class="font-semibold text-lg">{{ g.label }}</h3><span class="num" :class="doneIn(g) === g.items.filter(isNeeded).length ? 'text-success font-semibold' : 'muted'">{{ doneIn(g) }}/{{ g.items.filter(isNeeded).length }}</span></div>
            <ul><CheckRow v-for="i in g.items" :key="i.id" :item="i" :check="r.checks[i.id]" :locked="!reviewing" :flagged="flagged.includes(i.id)" @set="run('setCheck', '', i.id, $event)" @flag="flag(i.id)" /></ul>
              <div v-if="g.id === 'bureau' && reviewing" class="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" class="btn btn-soft btn-secondary" @click="adding.open()">เพิ่มหนี้ที่พบ</button>
                <button v-for="d in found" :key="d.id" type="button" class="btn btn-ghost text-error" @click="run('removeDebt', 'ลบแล้ว', d.id)">ลบ {{ nameOfDebt(d) }} {{ baht(d.balance) }} ที่เพิ่มไว้</button>
              </div></section>
          </section>
        </template>

        <section v-else class="panel">
          <div class="flex flex-wrap items-center justify-between gap-2"><h2>รายการลงบัญชี</h2><span class="badge badge-soft" :class="journal.balanced ? 'badge-success' : 'badge-error'">{{ journal.balanced ? 'เดบิตเท่ากับเครดิต' : 'ยอดไม่ดุล' }}</span></div>
          <TableScroll label="รายการลงบัญชี" class="[&_table]:w-full [&_table]:min-w-max [&_:is(th,td)]:whitespace-nowrap [&_table]:text-sm [&_.r]:whitespace-nowrap [&_:is(th,td)]:p-2 [&_:is(th,td)]:border-b [&_:is(th,td)]:border-base-300 [&_th]:text-left [&_th]:font-semibold [&_.r]:text-right [&_thead_th:nth-child(3)]:text-right [&_thead_th:nth-child(5)]:text-right [&_.r]:tabular-nums"><JournalTable :journal="journal" /></TableScroll>
          <h2 class="mt-6">โอนผ่าน KTB</h2>
          <TableScroll label="รายการโอนผ่าน KTB"><table class="data-table long-names num">
            <thead><tr><th>ผู้รับโอน</th><th class="col-text">รายการ</th><th>บาท</th></tr></thead>
            <tbody><tr v-for="t in transfers.items" :key="t.to + t.note"><th>{{ t.to }}</th><td class="col-text">{{ t.note }}</td><td>{{ satang(t.amount) }}</td></tr><tr class="[&>*]:font-semibold"><th>รวม</th><td></td><td>{{ satang(transfers.total) }}</td></tr></tbody>
          </table></TableScroll>
        </section>
      </div>

      <aside class="grid gap-4 lg:sticky lg:top-4 min-w-0">
        <section class="panel">
          <h2>ผลหลังตรวจ</h2>
          <TableScroll label="ผลหลังตรวจเทียบกับที่ลูกค้าส่ง"><table class="data-table tight num">
            <thead class="text-base-content"><tr><th></th><th class="text-right">ลูกค้า</th><th class="text-right">ตรวจแล้ว</th><th>ต่าง</th></tr></thead>
            <tbody><tr v-for="[label, k] in diff" :key="k"><th>{{ label }}</th><td class="text-right">{{ baht(val(asked, k)) }}</td><td class="text-right"><b class="font-semibold">{{ baht(val(now, k)) }}</b></td><td class="text-warning">{{ baht(val(asked, k)) === baht(val(now, k)) ? '' : signed(val(now, k) - val(asked, k)) }}</td></tr></tbody>
          </table></TableScroll>
          <p class="mt-2">เงินเดือนเหลือ <b class="font-semibold num">{{ pct(now.slipLeftPct) }}</b> {{ isStepped(now) ? 'ในช่วงที่ผ่อนสูงสุด ' : '' }}ผ่อนจบอายุ <b class="font-semibold num">{{ now.endAge }}</b></p>
          <p v-if="openingText(now)" class="mt-1 num">ให้ลูกค้า{{ openingText(now) }}</p>
          <p v-if="now.premiumNote" class="text-sm text-warning mt-1">{{ now.premiumNote }} ต้องใช้ใบคำนวณของสหประกันชีวิต</p>
          <ul v-if="failed.length" class="mt-2 text-error"><li v-for="g in failed" :key="g.id">ไม่ผ่าน: {{ g.label }}</li></ul>
        </section>
        <section v-if="reviewing || r.status === 'verified'" class="panel grid gap-3">
          <FieldRow label="ผู้ตรวจ"><input class="input w-full h-11 text-base" :value="session.staffName" @change="session.setStaffName($event.target.value)" /></FieldRow>
          <template v-if="reviewing">
            <button type="button" class="btn btn-secondary btn-lg" :disabled="blockers.length > 0 || requests.busy" @click="run('verify', 'ยืนยันแล้ว ตรวจยอดบัญชีก่อนบันทึก', actor)">ยืนยันว่าถูกต้อง</button>
            <p v-for="b in blockers" :key="b" class="text-sm muted -mt-1">{{ b }}</p>
            <button type="button" class="btn btn-outline btn-error" @click="back.open()">ส่งกลับให้ลูกค้าแก้<template v-if="flagged.length"> ({{ flagged.length }} จุด)</template></button>
          </template>
          <template v-else>
            <button type="button" class="btn btn-secondary btn-lg" :disabled="requests.busy" @click="commit.open()">บันทึกลงระบบ</button>
            <button type="button" class="btn btn-ghost" @click="run('reopen', 'เปิดให้ตรวจใหม่แล้ว', actor)">กลับไปตรวจใหม่</button>
          </template>
        </section>
        <router-link v-if="r.record" :to="`/staff/case/${r.id}/forms`" class="btn btn-secondary btn-lg">เปิดแบบฟอร์ม</router-link>
      </aside>
      <section v-if="!stage" class="lg:col-span-2"><h2 class="mb-3">เกณฑ์ของแผนนี้</h2><GateList :gates="gates" /></section>
    </div>
    <ConfirmDialog ref="back" title="ส่งกลับให้ลูกค้าแก้ไข" confirm="ส่งกลับ" tone="btn-error" :disabled="!note.trim()" @confirm="run('returnToCustomer', 'ส่งกลับให้ลูกค้าแล้ว', { note }, actor)">
      <p v-if="flagged.length" class="mb-3">จุดที่เลือกไว้: {{ items.filter((i) => flagged.includes(i.id)).map((i) => i.label).join(', ') }}</p>
      <label for="note" class="font-medium">บอกลูกค้าว่าต้องแก้อะไร</label>
      <textarea id="note" v-model="note" rows="3" class="textarea w-full text-base mt-1"></textarea>
    </ConfirmDialog>
    <AddDebtDialog ref="adding" :payout-date="r.staff.payoutDate" @add="run('addDebt', 'เพิ่มแล้ว ตัวเลขคิดใหม่ทั้งหน้า', $event)" />
    <ConfirmDialog ref="commit" title="บันทึกลงระบบ?" confirm="บันทึก" tone="btn-secondary" @confirm="record">
      <p>ระบบจะออกเลขที่สัญญาและล็อกตัวเลขชุดนี้ แก้ไขภายหลังไม่ได้</p>
      <p class="mt-2">ยอดกู้ <b class="font-semibold num">{{ satang(now.amount) }}</b> จ่ายสมาชิก <b class="font-semibold num">{{ satang(now.netCash) }}</b> บาท</p>
      <div v-if="failed.length" class="mt-3 text-error"><p class="font-semibold">แผนนี้ยังไม่ผ่านเกณฑ์ {{ failed.length }} ข้อ</p><ul class="list-disc pl-5"><li v-for="g in failed" :key="g.id">{{ g.label }}</li></ul><p>ถ้าสหกรณ์อนุโลมแล้วจึงกดบันทึก</p></div>
    </ConfirmDialog>
  </StaffFrame>
</template>
