import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { calculateLoan } from '../domain/loan.js'
import { GENDERS } from '../domain/insurance.js'
import { GOALS, evaluateGates } from '../domain/gates.js'
import { describeMove, readBoard } from '../domain/game.js'
import { suggestPlan, termOptions } from '../domain/solver.js'
import { toISO, yearBE } from '../domain/dates.js'
import { clone } from '../domain/clone.js'
import { emptyMember, sampleMembers } from '../infrastructure/sampleMembers.js'
import { clock, draftRepo } from '../container.js'
import { QUESTIONS } from '../application/profileQuestions.js'
import { usePolicy } from './policy.js'

const endOfLastMonth = () => { const d = new Date(); return toISO(new Date(d.getFullYear(), d.getMonth(), 0)) }
const inTwoWeeks = () => { const d = new Date(); return toISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 14)) }
const newPlan = (over = {}) => {
  const p = { goal: 'lighter', wantCash: 50000, amount: 500000, years: 10, payoutDate: inTwoWeeks(), insuranceMode: 'full', steps: [], ...over }
  return GOALS[p.goal] ? p : { ...p, goal: 'lighter' } // ร่างเก่าใช้เป้าหมายที่เลิกแล้ว
}

/** สมุดร่างของลูกค้า: แก้ได้อิสระ ยังไม่เกี่ยวกับคำขอที่ส่งไปแล้ว */
export const useDraft = defineStore('draft', () => {
  const policyStore = usePolicy()
  const started = ref(false)
  const member = ref(emptyMember())
  const debts = ref([])
  const plan = ref(newPlan())
  const saved = ref([])
  const editingId = ref(null)
  const past = ref([])
  const answered = ref(0) // ตอบคำถามในหน้าข้อมูลของฉันไปแล้วกี่ข้อ

  const input = computed(() => ({ member: member.value, debts: debts.value, plan: plan.value, policy: policyStore.policy }))
  const result = computed(() => calculateLoan(input.value))
  const gates = computed(() => evaluateGates(result.value, input.value))
  const passed = computed(() => gates.value.filter((g) => g.ok).length)
  const board = computed(() => readBoard(input.value, result.value, gates.value))
  const terms = computed(() => termOptions(input.value))

  const errors = computed(() => {
    const e = {}
    const age = yearBE(clock.today()) - Number(member.value.birthYear || 0)
    if (!member.value.name?.trim()) e.name = 'กรอกชื่อ-สกุล'
    if (!GENDERS[member.value.gender]) e.gender = 'เลือกเพศ เพราะเบี้ยประกันต่างกันมาก'
    if (!(age >= 18 && age <= policyStore.policy.maxEndAge)) e.birthYear = 'กรอกปีเกิดเป็น พ.ศ. เช่น 2525'
    if (!(member.value.salary > 0)) e.salary = 'กรอกเงินเดือนรวมเงินเพิ่ม'
    debts.value.forEach((d) => {
      if (!(d.balance > 0)) e[`debt.${d.id}`] = 'กรอกยอดคงเหลือ หรือลบรายการนี้'
      else if (!d.type.startsWith('own') && !d.lender?.trim()) e[`debt.${d.id}`] = 'กรอกชื่อเจ้าหนี้'
    })
    return e
  })
  const ready = computed(() => started.value && answered.value >= QUESTIONS.length && !Object.keys(errors.value).length)

  const snap = () => JSON.stringify({ plan: plan.value, debts: debts.value })
  let last = snap()
  let undoTimer = null
  // จุดเริ่มของการขยับครั้งล่าสุด ลากแถบเลื่อนต่อเนื่องนับเป็นครั้งเดียว
  const moveFrom = ref(null)
  const moveNo = ref(0)
  const move = computed(() => (moveFrom.value ? describeMove({ ...input.value, ...JSON.parse(moveFrom.value) }, input.value) : null))
  const stopTimer = () => { clearTimeout(undoTimer); undoTimer = null }
  const resetHistory = () => { stopTimer(); past.value = []; last = snap(); moveFrom.value = null }
  watch([plan, debts], () => {
    if (undoTimer === null && snap() !== last) { moveFrom.value = last; moveNo.value++ }
    stopTimer()
    undoTimer = setTimeout(() => {
      undoTimer = null
      const now = snap()
      if (now !== last) { past.value = [...past.value.slice(-29), last]; last = now }
    }, 350)
  }, { deep: true })
  function undo() {
    const now = snap()
    const prev = now !== last ? last : past.value.pop()
    if (!prev) return
    stopTimer()
    moveFrom.value = now
    moveNo.value++
    const p = JSON.parse(prev)
    plan.value = p.plan; debts.value = p.debts; last = prev
  }

  function begin({ member: m, debts: d, plan: p, id = null, answers = QUESTIONS.length }) {
    member.value = { ...emptyMember(), ...clone(m) }
    debts.value = clone(d)
    plan.value = newPlan(clone(p))
    saved.value = []
    editingId.value = id
    answered.value = answers
    started.value = true
    resetHistory()
  }
  const samples = () => sampleMembers(endOfLastMonth())
  const startSample = (id) => {
    const s = samples().find((x) => x.id === id)
    begin({ member: s.member, debts: s.debts, plan: { goal: s.goal, wantCash: s.wantCash ?? 50000, amount: s.amount, years: s.years } })
  }
  const startBlank = () => begin({ member: emptyMember(), debts: [], plan: {}, answers: 0 })
  const editRequest = (r) => begin({ ...r.input, plan: { ...r.input.plan, premiumOverride: null }, id: r.id })

  const addDebt = (type) => debts.value.push({ id: `d${Date.now()}`, type, lender: '', balance: null, monthly: 0, shareOffset: 0, lastPaidDate: type.startsWith('own') ? endOfLastMonth() : null, close: true })
  const removeDebt = (id) => { debts.value = debts.value.filter((d) => d.id !== id) }

  function suggest(kind) {
    const s = suggestPlan(input.value, kind)
    if (s) Object.assign(plan.value, s, kind === 'fit' ? {} : { steps: [] })
    return s
  }
  function keepPlan() {
    const label = 'ABCDEFGHIJ'.split('').find((c) => !saved.value.some((s) => s.label === c)) ?? '?'
    saved.value = [...saved.value.slice(-2), { label, plan: clone(plan.value), debts: clone(debts.value) }]
    return label
  }
  const usePlan = (s) => {
    plan.value = newPlan({ ...clone(s.plan), payoutDate: plan.value.payoutDate })
    // ข้อมูลหนี้อาจถูกแก้หลังเก็บแผน จึงคืนเฉพาะการเลือกว่าจะปิดก้อนไหน
    debts.value.forEach((d) => { const o = s.debts.find((x) => x.id === d.id); if (o) d.close = o.close })
  }
  const dropPlan = (label) => { saved.value = saved.value.filter((s) => s.label !== label) }
  const savedResults = computed(() => saved.value.map((s) => {
    const list = debts.value.map((d) => ({ ...d, close: s.debts.find((x) => x.id === d.id)?.close ?? d.close }))
    const i = { ...input.value, debts: list, plan: { ...s.plan, payoutDate: plan.value.payoutDate } }
    const r = calculateLoan(i)
    return { ...s, result: r, passed: evaluateGates(r, i).filter((g) => g.ok).length, stageIssue: r.stageIssue }
  }))

  async function load() {
    const d = await draftRepo.load()
    if (d) {
      started.value = d.started; member.value = d.member; debts.value = d.debts; plan.value = newPlan(d.plan)
      saved.value = d.saved; editingId.value = d.editingId
      answered.value = d.answered ?? QUESTIONS.length // ร่างเก่ากรอกครบในหน้าเดียวแล้ว
      if (plan.value.payoutDate < clock.today()) plan.value.payoutDate = inTwoWeeks()
      resetHistory()
    }
    let t
    watch([started, member, debts, plan, saved, editingId, answered], () => {
      clearTimeout(t)
      t = setTimeout(() => draftRepo.save({ started: started.value, member: member.value, debts: debts.value, plan: plan.value, saved: saved.value, editingId: editingId.value, answered: answered.value }), 250)
    }, { deep: true })
  }

  return { started, member, debts, plan, saved, editingId, answered, past, input, result, gates, passed, board, move, moveNo, terms, errors, ready, savedResults,
    samples, startSample, startBlank, editRequest, addDebt, removeDebt, suggest, undo, resetHistory, keepPlan, usePlan, dropPlan, load }
})
