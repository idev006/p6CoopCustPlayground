<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { yearBE } from '../../domain/dates.js'
import { GENDERS } from '../../domain/insurance.js'
import { DEBT_TYPES, deductionsOf } from '../../domain/loan.js'
import { DEDUCTIONS } from '../../domain/memberFile.js'
import { clock } from '../../container.js'
import { usePolicy } from '../../stores/policy.js'
import { useDraft } from '../../stores/draft.js'
import { baht } from '../../ui/format.js'
import CustomerFrame from './CustomerFrame.vue'
import DebtEditor from './DebtEditor.vue'
import { DONE, QUESTIONS, errorsOf, tooOldNote } from '../../application/profileQuestions.js'
import FieldRow from '../../ui/FieldRow.vue'
import MoneyInput from '../../ui/MoneyInput.vue'
import Icon from '../../ui/Icon.vue'
import StepBar from '../../ui/StepBar.vue'
const draft = useDraft()
const router = useRouter()
const route = useRoute()
const m = draft.member
const total = QUESTIONS.length
const at = computed(() => (route.query.q === DONE ? total : Math.max(0, QUESTIONS.findIndex((q) => q.id === route.query.q))))
const q = computed(() => QUESTIONS[at.value])
// ตอบครบแล้วเข้ามาแก้ข้อเดียว: เสร็จแล้วกลับหน้าสรุป ไม่ต้องไล่กดทุกข้อ
const editing = computed(() => draft.answered >= total && at.value < total)
const checked = ref(!!route.query.check)
const left = computed(() => (q.value ? errorsOf(q.value, draft.errors).length : Object.keys(draft.errors).length))
const err = (k) => (checked.value ? draft.errors[k] : '')
const to = (id) => ({ name: 'profile', query: { q: id } })
const back = computed(() => (editing.value ? { to: to(DONE), label: 'สรุปข้อมูล' } : at.value === 0 || !q.value ? { to: '/', label: 'หน้าแรก' } : { to: to(QUESTIONS[at.value - 1].id), label: 'ข้อก่อนหน้า' }))
const nextLabel = computed(() => (!q.value ? 'ลองเล่น' : editing.value ? 'เสร็จแล้ว' : q.value.id === 'debt' && !draft.debts.length ? 'ไม่มีหนี้' : 'ถัดไป'))
// เบี้ยและเกณฑ์อายุนับ ณ ปีที่รับเงิน ถ้าข้ามปีต้องบอก ไม่เช่นนั้นจะต่างจากหน้าลองเล่น
const policies = usePolicy()
// พิมพ์ครบสี่หลักหรือออกจากช่องแล้วจึงบอกว่าผิด ระหว่างพิมพ์ไม่ขัด
const yearLeft = ref(false)
watch(() => m.birthYear, () => { yearLeft.value = false }, { flush: 'sync' })
const yearError = computed(() => (m.birthYear && (m.birthYear >= 1000 || yearLeft.value) ? draft.errors.birthYear : '') || err('birthYear'))
const badYear = computed(() => q.value?.id === 'age' && !!m.birthYear && !!yearError.value)
const ageWarn = computed(() => (draft.errors.birthYear ? '' : tooOldNote(m.birthYear, draft.plan.payoutDate, policies.policy)))
const ageText = computed(() => { const y = yearBE(draft.plan.payoutDate); return `อายุ ${y - m.birthYear} ปี${y === yearBE(clock.today()) ? '' : ` ในปีที่รับเงิน (${y})`}` })
// ไม่บังคับแก้ เพราะบางคนจ่ายหนี้เกินเงินเดือนจริง แต่ส่วนใหญ่มาจากพิมพ์ศูนย์เกินหรือขาด
const doubt = computed(() => {
  const out = draft.debts.reduce((t, d) => t + (d.monthly || 0), 0) + deductionsOf(m) + (m.monthlyShare || 0)
  return m.salary > 0 && out > m.salary ? `รายจ่ายรวมเดือนละ ${baht(out)} บาท มากกว่าเงินเดือน ${baht(m.salary)} บาท ดูว่าพิมพ์เลขศูนย์เกินหรือขาดไหม` : ''
})
const splitDeductions = () => {
  if (m.deductions) { m.otherDeductions = deductionsOf(m); m.deductions = null } else m.deductions = { tax: null, gpf: null, funeral: null, other: m.otherDeductions || null }
}
const debtName = (d) => d.lender || DEBT_TYPES[d.type].label
const answers = computed(() => ({
  name: [m.name, m.unit, m.memberNo && `เลขสมาชิก ${m.memberNo}`],
  age: [m.birthYear && `พ.ศ. ${m.birthYear} ${ageText.value}`, GENDERS[m.gender]],
  pay: [m.salary > 0 && `${baht(m.salary)} บาท`, deductionsOf(m) > 0 && `หักอื่นในสลิป ${baht(deductionsOf(m))} บาท`],
  share: [m.shares > 0 ? `หุ้น ${baht(m.shares)} บาท` : 'ยังไม่มีหุ้น', `ส่งเดือนละ ${baht(m.monthlyShare)} บาท`, m.existingInsurance > 0 && `ทุนประกันเดิม ${baht(m.existingInsurance)} บาท`],
  debt: draft.debts.length ? draft.debts.map((d) => `${debtName(d)} เหลือ ${baht(d.balance)} ส่งเดือนละ ${baht(d.monthly)} บาท${d.shareOffset > 0 ? ` มีหุ้นที่นั่น ${baht(d.shareOffset)} บาท` : ''}`) : ['ไม่มีหนี้'],
}))

const heading = ref(null)
const slide = ref('0px')
const field = (sel) => document.querySelector(`#question :is(${sel})`)
// คอมเริ่มพิมพ์ได้ทันที มือถือไม่เด้งแป้นพิมพ์ขึ้นมาบังคำถาม
function focusStart() {
  const input = matchMedia('(pointer: fine)').matches && q.value && q.value.id !== 'debt' ? field('input') : null
  ;(input ?? heading.value)?.focus({ preventScroll: true })
}
onMounted(focusStart)
// การกรอกข้อมูลไม่ใช่การขยับแผน หน้าลองเล่นจึงเริ่มนับผลและเลิกทำใหม่
onBeforeUnmount(() => draft.resetHistory())
watch(at, async (now, old) => {
  slide.value = now > old ? '36px' : '-36px'
  checked.value = !!route.query.check
  await nextTick()
  focusStart()
})
async function next() {
  if (left.value) {
    if (!q.value) return router.push({ name: 'profile', query: { q: QUESTIONS.find((x) => errorsOf(x, draft.errors).length).id, check: 1 } })
    checked.value = true
    await nextTick()
    const bad = field('.input-error input, input.input-error, [data-invalid] input')
    bad?.focus({ preventScroll: true })
    bad?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    return
  }
  if (!q.value) return router.push('/play')
  const after = editing.value ? DONE : QUESTIONS[at.value + 1]?.id ?? DONE
  draft.answered = Math.max(draft.answered, at.value + 1)
  router.push(to(after))
}
</script>
<template>
  <CustomerFrame :current="0" :now="q ? (editing ? 'แก้คำตอบข้อนี้' : 'ตอบทีละข้อ สั้น ๆ') : 'ตรวจคำตอบอีกครั้ง'" goal="ให้ผลลัพธ์ใกล้เคียงของจริงที่สุด">
    <form class="flex-1 flex flex-col" novalidate @submit.prevent="next">
      <div class="wrap py-6 w-full">
        <div class="mx-auto w-full max-w-2xl">
          <div v-if="q && !editing" class="mb-4">
            <p class="text-sm muted num mb-1.5">ข้อ {{ at + 1 }} จาก {{ total }}</p>
            <div class="grid grid-cols-5 gap-1.5" aria-hidden="true"><span v-for="i in total" :key="i" class="h-1.5 rounded-full transition-colors duration-300" :class="i <= at + 1 ? 'bg-primary' : 'bg-base-300'"></span></div>
          </div>
          <section id="question" :key="at" class="panel question-in" :style="{ '--slide': slide }" aria-labelledby="question-title">
            <h1 id="question-title" ref="heading" tabindex="-1" class="!text-2xl sm:!text-3xl outline-none">{{ q ? q.title : 'ข้อมูลของฉัน' }}</h1>
            <p class="muted mt-1 mb-5">{{ q ? q.hint : 'ถูกต้องแล้วไปลองเล่นได้เลย หรือแตะแก้ไขเฉพาะข้อที่ต้องการ' }}</p>

            <div v-if="q?.id === 'name'" class="grid gap-4">
              <FieldRow label="ยศ ชื่อ-สกุล" :error="err('name')"><input v-model="m.name" class="input w-full h-11 text-base" :class="{ 'input-error': err('name') }" autocomplete="name" /></FieldRow>
              <div class="grid sm:grid-cols-2 gap-4">
                <FieldRow label="สังกัด" hint="เว้นว่างได้"><input v-model="m.unit" class="input w-full h-11 text-base" /></FieldRow>
                <FieldRow label="เลขสมาชิก" hint="ไม่ทราบ เว้นว่างได้"><input v-model="m.memberNo" class="input w-full h-11 text-base" /></FieldRow>
              </div>
            </div>
            <div v-else-if="q?.id === 'age'" class="grid gap-5">
              <FieldRow label="ปีเกิด (พ.ศ.)" :error="yearError" :warn="ageWarn" :hint="m.birthYear > 2400 ? ageText : 'เช่น 2525'"><MoneyInput v-model="m.birthYear" plain unit="" :invalid="!!yearError" @commit="yearLeft = true" /></FieldRow>
              <fieldset :data-invalid="err('gender') ? '' : undefined">
                <legend class="font-medium mb-1">เพศ</legend>
                <div class="grid grid-cols-2 gap-3">
                  <label v-for="(g, k) in GENDERS" :key="k" class="grid place-items-center min-h-14 rounded-lg border-2 cursor-pointer text-lg transition-colors has-focus-visible:outline-3 has-focus-visible:outline-accent" :class="m.gender === k ? 'border-primary bg-primary text-primary-content font-semibold' : err('gender') ? 'border-error' : 'border-base-300 hover:bg-base-200'"><input v-model="m.gender" type="radio" name="gender" :value="k" class="sr-only" />{{ g }}</label>
                </div>
                <p class="text-sm mt-1" :class="err('gender') ? 'text-error' : 'muted'">{{ err('gender') || 'เบี้ยประกันชีวิตชายและหญิงไม่เท่ากัน' }}</p>
              </fieldset>
            </div>
            <div v-else-if="q?.id === 'pay'" class="grid gap-4">
              <FieldRow label="เงินเดือนรวมเงินเพิ่ม" :error="err('salary')" :hint="m.salary > 0 && m.salary < 5000 ? `${baht(m.salary)} บาทต่อเดือน น้อยผิดปกติ ดูว่าพิมพ์เลขศูนย์ขาดไหม` : 'ช่อง “รวมรับทั้งเดือน” ในสลิป'"><MoneyInput v-model="m.salary" :invalid="!!err('salary')" /></FieldRow>
              <FieldRow v-if="!m.deductions" label="รายการหักอื่นในสลิป" hint="ภาษี กบข. ฌปก. รวมกัน ไม่นับหนี้และค่าหุ้น"><MoneyInput v-model="m.otherDeductions" /></FieldRow>
              <fieldset v-else class="border-2 border-base-300 rounded-box p-4 pt-2"><legend class="px-2 font-medium">รายการหักอื่นในสลิป</legend>
                <div class="grid sm:grid-cols-2 gap-3"><FieldRow v-for="(label, k) in DEDUCTIONS" :key="k" :label="label"><MoneyInput v-model="m.deductions[k]" /></FieldRow></div>
                <p class="mt-2 num">รวม <b class="font-semibold">{{ baht(deductionsOf(m)) }}</b> บาท <span class="muted">ไม่นับหนี้และค่าหุ้น</span></p>
                <p class="text-sm muted">ยอดรวมเดิมอยู่ในช่อง “หักอื่น ๆ” แยกภาษีหรือ กบข. ออกแล้ว ให้ลดช่องนั้นลงด้วย</p>
              </fieldset>
              <button type="button" class="btn btn-ghost justify-self-start text-primary -mt-2" @click="splitDeductions">{{ m.deductions ? 'กรอกยอดรวมช่องเดียว' : 'แยกเป็นรายการ ให้เจ้าหน้าที่ตรวจเร็วขึ้น' }}</button>
            </div>
            <div v-else-if="q?.id === 'share'" class="grid gap-4">
              <FieldRow label="หุ้นสะสมตอนนี้" hint="ดูจากใบเสร็จรับเงินของสหกรณ์ ช่องคงเหลือ"><MoneyInput v-model="m.shares" /></FieldRow>
              <FieldRow label="ส่งค่าหุ้นต่อเดือน"><MoneyInput v-model="m.monthlyShare" /></FieldRow>
              <FieldRow label="ทุนประกันเดิม" hint="ถ้ามีกรมธรรม์จากสัญญาเก่า ไม่มีใส่ 0"><MoneyInput v-model="m.existingInsurance" /></FieldRow>
            </div>
            <DebtEditor v-else-if="q" :show-errors="checked" />
            <p v-if="!q && doubt" role="status" class="rounded-lg bg-warning text-warning-content p-3 mb-4">{{ doubt }}</p>
            <dl v-if="!q">
              <div v-for="x in QUESTIONS" :key="x.id" class="flex items-start gap-3 py-3 border-t border-base-300">
                <div class="flex-1 min-w-0">
                  <dt class="text-sm muted">{{ x.short }}</dt>
                  <dd v-for="(a, i) in answers[x.id].filter(Boolean)" :key="i" class="num leading-snug" :class="{ 'font-medium': !i }">{{ a }}</dd>
                  <dd v-if="errorsOf(x, draft.errors).length" class="text-error">{{ draft.errors[errorsOf(x, draft.errors)[0]] }}</dd>
                </div>
                <router-link :to="to(x.id)" class="btn btn-ghost text-primary shrink-0" :aria-label="`แก้ไข${x.short}`">แก้ไข</router-link>
              </div>
            </dl>
          </section>
        </div>
      </div>
      <StepBar :back="back">
        <p class="text-right leading-tight" :class="(checked && left) || badYear ? 'text-error font-medium' : 'muted'">{{ badYear ? 'แก้ปีเกิดก่อน' : left ? `เหลืออีก ${left} ช่องที่ต้องกรอก` : '' }}</p>
        <template #next><button class="btn btn-primary">{{ nextLabel }}<Icon :name="editing ? 'check' : 'next'" /></button></template>
      </StepBar>
    </form>
  </CustomerFrame>
</template>
