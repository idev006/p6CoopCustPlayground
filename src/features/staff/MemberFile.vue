<script setup>
// แฟ้มสมาชิก: ตัวเลขที่ตรวจแล้วทับค่าลูกค้าทันที จึงเป็นภาพล่าสุดเสมอ
import { computed } from 'vue'
import { GENDERS } from '../../domain/insurance.js'
import { debtFile, slipFile } from '../../domain/memberFile.js'
import StageTable from '../../ui/StageTable.vue'
import { baht, pct, satang } from '../../ui/format.js'
const props = defineProps({ input: Object, result: Object })
const m = computed(() => props.input.member)
const slip = computed(() => slipFile(props.input, props.result))
const debts = computed(() => debtFile(props.result))
const facts = computed(() => [
  ['เลขสมาชิก', m.value.memberNo], ['สังกัด', m.value.unit], ['อายุ', `${props.result.age} ปี (เกิด ${m.value.birthYear})`], ['เพศ', GENDERS[m.value.gender]],
  ['หุ้นสะสม', `${satang(m.value.shares)} บาท`], ['ส่งหุ้นต่อเดือน', `${satang(m.value.monthlyShare)} บาท`],
  ['ทุนประกันเดิม', m.value.existingInsurance > 0 ? `${satang(m.value.existingInsurance)} บาท` : 'ไม่มี'], ['ผู้ค้ำประกัน', [m.value.guarantor1, m.value.guarantor2].filter((x) => x?.trim()).join(', ')],
])
const cut = (n) => (n ? `−${satang(n)}` : '0.00')
const owed = (n) => (n < 0 ? `ขาด ${satang(-n)}` : satang(n))
</script>
<template>
  <section class="panel grid gap-6" aria-label="แฟ้มสมาชิก">
    <div>
      <h2>ข้อมูลสมาชิก</h2>
      <dl class="mt-2 grid grid-cols-2 md:grid-cols-4 gap-x-5 gap-y-3 num"><div v-for="[k, v] in facts" :key="k" class="min-w-0"><dt class="text-sm muted">{{ k }}</dt><dd class="font-medium [overflow-wrap:anywhere]" :class="{ 'text-warning': !v }">{{ v || 'ยังไม่ระบุ' }}</dd></div></dl>
    </div>
    <div>
      <h2>เงินเดือนและยอดหักในสลิป</h2>
      <table class="w-full mt-2 num [&_:is(th,td)]:py-1.5 [&_:is(th,td):not(:first-child)]:text-right [&_:is(th,td):not(:first-child)]:pl-3 [&_tr]:border-b [&_tr]:border-base-300">
        <thead class="text-sm muted"><tr><th class="text-left font-normal">บาทต่อเดือน</th><th class="font-normal">ตอนนี้</th><th class="font-normal">หลังกู้</th></tr></thead>
        <tbody>
          <tr class="font-semibold"><th class="text-left font-semibold">เงินเดือน + เงินเพิ่ม</th><td>{{ satang(slip.salary) }}</td><td>{{ satang(slip.salary) }}</td></tr>
          <tr v-for="(l, i) in slip.lines" :key="i"><th class="text-left font-normal">{{ l.label }}</th><td>{{ cut(l.before) }}</td><td :class="{ 'text-success font-medium': l.before && !l.after }">{{ l.before && !l.after ? 'ปิดแล้ว' : cut(l.after) }}</td></tr>
          <tr class="font-semibold"><th class="text-left font-semibold">เหลือในสลิป</th><td :class="{ 'text-error': slip.left.before < 0 }">{{ owed(slip.left.before) }}</td><td :class="{ 'text-error': slip.left.after < 0 }">{{ owed(slip.left.after) }}<span class="block text-sm font-normal muted">{{ pct(result.slipLeftPct) }}</span></td></tr>
          <template v-if="slip.selfPaid.before">
            <tr><th class="text-left font-normal">หนี้ธนาคารที่จ่ายเอง</th><td>{{ cut(slip.selfPaid.before) }}</td><td :class="{ 'text-success font-medium': !slip.selfPaid.after }">{{ slip.selfPaid.after ? cut(slip.selfPaid.after) : 'ปิดแล้ว' }}</td></tr>
            <tr class="font-semibold"><th class="text-left font-semibold">เหลือใช้จริง</th><td :class="{ 'text-error': slip.pocket.before < 0 }">{{ owed(slip.pocket.before) }}</td><td :class="{ 'text-error': slip.pocket.after < 0 }">{{ owed(slip.pocket.after) }}</td></tr>
          </template>
        </tbody>
      </table>
    </div>
    <StageTable :result="result" staff title="ค่างวดเงินกู้ใหม่แต่ละช่วง" />
    <div>
      <h2>หนี้ทั้งหมด</h2>
      <p class="num mt-1">คงเหลือรวม <b class="font-semibold">{{ baht(debts.total.balance) }}</b> ส่งเดือนละ <b class="font-semibold">{{ baht(debts.total.monthly) }}</b> บาท<b v-if="debts.total.overdue" class="font-semibold text-error"> ค้างชำระ {{ baht(debts.total.overdue) }}</b></p>
      <div v-for="g in debts.groups" :key="g.id" class="mt-4">
        <div class="flex flex-wrap items-baseline justify-between gap-x-4 border-b-2 border-base-300 pb-1"><h3 class="font-semibold">{{ g.label }}</h3><span v-if="g.rows.length" class="text-sm muted num">รวม {{ baht(g.total.balance) }} ส่ง {{ baht(g.total.monthly) }}</span></div>
        <p v-if="!g.rows.length" class="muted py-2">ลูกค้าไม่ได้แจ้ง</p>
        <ul><li v-for="d in g.rows" :key="d.id" class="py-2.5 border-b border-base-300 last:border-0 grid sm:grid-cols-[1.3fr_2fr] gap-x-4 gap-y-1 num">
          <p class="min-w-0"><b class="font-medium">{{ d.name }}</b><span class="flex flex-wrap gap-1.5 mt-0.5"><span class="badge badge-soft" :class="d.close ? 'badge-success' : 'badge-neutral'">{{ d.close ? 'ปิดด้วยเงินกู้นี้' : 'คงไว้' }}</span><span v-if="d.byStaff" class="badge badge-soft badge-warning">เจ้าหน้าที่พบเพิ่ม</span></span></p>
          <dl class="grid grid-cols-3 gap-2 text-right"><div><dt class="text-sm muted">วงเงิน</dt><dd>{{ d.limit == null ? '–' : baht(d.limit) }}</dd></div><div><dt class="text-sm muted">คงเหลือ</dt><dd class="font-medium">{{ baht(d.balance) }}</dd></div><div><dt class="text-sm muted">ส่งต่อเดือน</dt><dd>{{ baht(d.monthly) }}</dd></div></dl>
          <p v-if="d.overdue" class="text-error font-medium sm:col-span-2">ค้างชำระ {{ baht(d.overdue) }} บาท</p>
        </li></ul>
      </div>
    </div>
  </section>
</template>
