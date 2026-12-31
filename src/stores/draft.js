import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { calculateLoan } from '../domain/loan.js'
import { GENDERS } from '../domain/insurance.js'
import { GOALS, evaluateGates } from '../domain/gates.js'
import { describeMove, readBoard } from '../domain/game.js'
import { fixedLast, monthsOf } from '../domain/repayment.js'
import { maxYearsFor, suggestPlan, termOptions } from '../domain/solver.js'
import { toISO } from '../domain/dates.js'
import { clone } from '../domain/clone.js'
import { emptyMember, sampleMembers } from '../infrastructure/sampleMembers.js'
import { clock, draftRepo } from '../container.js'
import { QUESTIONS, birthYearError } from '../application/profileQuestions.js'
import { lastPaidProblem } from '../application/inputProblems.js'
import { usePolicy } from './policy.js'

const endOfLastMonth = () => { const d = new Date(); return toISO(new Date(d.getFullYear(), d.getMonth(), 0)) }
export const inTwoWeeks = () => { const d = new Date(); return toISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 14)) }
const MAX_SAVED = 3
const newPlan = (over = {}) => {
  const p = { goal: 'lighter', wantCash: 50000, amount: 500000, years: 10, payoutDate: inTwoWeeks(), insuranceMode: 'full', steps: [], lastAmount: null, tryRate: null, ...over }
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
  // คงยอดช่วงสุดท้าย: จำนวนงวดเป็นผลลัพธ์ เขียนกลับให้แถบเลื่อนและคำขอเห็นเลขเดียวกัน
  watch(() => (fixedLast(plan.value) != null && !result.value.stageIssue ? result.value.months : null), (n) => { if (n && n !== monthsOf(plan.value)) plan.value.years = n / 12 })
  const gates = computed(() => evaluateGates(result.value, input.value))
  const passed = computed(() => gates.value.filter((g) => g.ok).length)
  const board = computed(() => readBoard(input.value, result.value, gates.value))
  const terms = computed(() => termOptions(input.value))

  const errors = computed(() => {
    const e = {}
    if (!member.value.name?.trim()) e.name = 'กรอกชื่อ-สกุล'
    if (!GENDERS[member.value.gender]) e.gender = 'เลือกเพศ เพราะเบี้ยประกันต่างกันมาก'
    const badYear = birthYearError(member.value.birthYear, clock.today(), policyStore.policy)
    if (badYear) e.birthYear = badYear
    if (!(member.value.salary > 0)) e.salary = 'กรอกเงินเดือนรวมเงินเพิ่ม'
    debts.value.forEach((d) => {
      if (!(d.balance > 0)) e[`debt.${d.id}`] = 'กรอกยอดคงเหลือ หรือลบรายการนี้'
      else if (d.type.startsWith('own') && lastPaidProblem(d.lastPaidDate, plan.value.payoutDate)) e[`debt.${d.id}`] = lastPaidProblem(d.lastPaidDate, plan.value.payoutDate)
      else if (!d.type.startsWith('own') && !d.lender?.trim()) e[`debt.${d.id}`] = 'กรอกชื่อเจ้าหนี้'
    })
    return e
  })
  const ready = computed(() => started.value && answered.value >= QUESTIONS.length && !Object.keys(errors.value).length)

  const snap = () => JSON.stringify({ plan: plan.value, debts: debts.value })
  let last = snap()
  let undoTimer = null
  let moving = false // อยู่ในการขยับครั้งเดียวกัน
  // จุดเริ่มของการขยับครั้งล่าสุด ลากแถบเลื่อนต่อเนื่องนับเป็นครั้งเดียว
  const moveFrom = ref(null)
  const moveNo = ref(0)
  const move = computed(() => (moveFrom.value ? describeMove({ ...input.value, ...JSON.parse(moveFrom.value) }, input.value) : null))
  const stopTimer = () => { clearTimeout(undoTimer); undoTimer = null }
  const resetHistory = () => { stopTimer(); moving = false; past.value = []; last = snap(); moveFrom.value = null }
  let held = false
  const settle = () => {
    undoTimer = null
    moving = false
    const now = snap()
    if (now !== last) { past.value = [...past.value.slice(-29), last]; last = now }
  }
  /** ระหว่างนิ้วยังจับอยู่ หยุดนานแค่ไหนก็นับเป็นการขยับครั้งเดียว */
  function hold(on) {
    if (held === on) return
    if (on && undoTimer !== null) { stopTimer(); settle() }
    held = on
    if (!on) { stopTimer(); undoTimer = setTimeout(settle, 350) }
  }
  watch([plan, debts], () => {
    if (!moving && snap() !== last) { moving = true; moveFrom.value = last; moveNo.value++ }
    stopTimer()
    undoTimer = setTimeout(function wait() { held ? (undoTimer = setTimeout(wait, 350)) : settle() }, 350)
  }, { deep: true })
  function undo() {
    const now = snap()
    const prev = now !== last ? last : past.value.pop()
    if (!prev) return
    stopTimer()
    moving = false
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
  const startBlank = () => begin({ member: emptyMember(), debts: [], plan: { start: 'fit' }, answers: 0 })
  /** ต่อจากหน้าถามเร็ว: ช่องที่กรอกแล้วติดมาด้วย ที่เหลือถามต่อ */
  const startFrom = ({ member: m, debts: d, plan: p }) => begin({ member: m, debts: d, plan: { ...p, start: 'keep' }, answers: 0 })
  /** แผนที่เล่นอยู่ต่างจากคำขอนี้ไหม ต่าง = ต้องถามก่อนแทนที่ */
  const samePlan = (r) => {
    const key = ({ member: m, debts: d, plan: p }) => JSON.stringify([m.name, m.birthYear, m.gender, m.salary, m.shares, d.map((x) => [x.type, x.lender, x.balance, x.monthly, x.close]), p.amount, monthsOf(p), p.steps ?? [], p.lastAmount ?? null, p.insuranceMode ?? 'full'])
    return key(input.value) === key(r.input)
  }
  const differsFrom = (r) => started.value && editingId.value !== r.id && !samePlan(r)
  /** แก้คำขอนี้แล้วจะเสียอะไร: draft = แผนที่ยังไม่เคยส่ง, saved = แผนที่เก็บไว้เทียบ, null = ไม่เสียอะไร */
  const lostBy = (r, sent) => (!differsFrom(r) ? null : !sent.some(samePlan) ? 'draft' : saved.value.length ? 'saved' : null)
  // แผนในมือคือคำขอนี้อยู่แล้ว ทำต่อจากเดิม ไม่ทิ้งสิ่งที่แก้ค้างหรือแผนที่เก็บไว้
  const editRequest = (r) => (started.value && !differsFrom(r) ? (editingId.value = r.id) : begin({ ...r.input, plan: { ...r.input.plan, premiumOverride: null }, id: r.id }))

  async function clear() { begin({ member: emptyMember(), debts: [], plan: {}, answers: 0 }); started.value = false; await draftRepo.clear() }

  const addDebt = (type) => debts.value.push({ id: `d${Date.now()}`, type, lender: '', balance: null, monthly: 0, shareOffset: 0, lastPaidDate: type.startsWith('own') ? endOfLastMonth() : null, close: true })
  /** แตะชนิดผิดแก้ได้ ไม่ต้องลบแล้วกรอกใหม่ */
  const setDebtType = (d, type) => Object.assign(d, { type, shareOffset: 0, lastPaidDate: type.startsWith('own') ? d.lastPaidDate ?? endOfLastMonth() : null })
  const removeDebt = (id) => { debts.value = debts.value.filter((d) => d.id !== id) }

  function suggest(kind) {
    const s = suggestPlan(input.value, kind)
    if (s && !s.issue) Object.assign(plan.value, s, kind === 'fit' ? {} : { steps: [], lastAmount: null })
    return s
  }
  /** แผนที่ยาวเกินเกณฑ์อายุ เริ่มที่จำนวนงวดมากสุดที่ผ่อนได้ คืนจำนวนงวดใหม่ให้หน้าจอแจ้งลูกค้า */
  function fitAge() {
    const max = maxYearsFor(input.value)
    if (fixedLast(plan.value) != null || !(plan.value.years > max)) return null
    plan.value.years = max
    resetHistory()
    return max * 12
  }
  /**
   * เปิดหน้าลองเล่นครั้งแรก: เริ่มจากแผนที่ตรงกับสิ่งที่ลูกค้าบอกมา ไม่ใช่ค่ากลางที่เงินขาดหรือภารกิจที่ชวนลดวงเงิน
   * fit = ยังไม่เคยเลือกวงเงิน, keep = เลือกวงเงินจากหน้าถามเร็วแล้ว คืนวงเงินใหม่ถ้าระบบตั้งให้
   */
  function firstLook() {
    const { start } = plan.value
    if (!start) return null
    delete plan.value.start
    const closing = debts.value.some((d) => d.close)
    const s = start === 'fit' && closing ? suggestPlan(input.value, 'fit') : null
    if (s && !s.issue) plan.value.amount = s.amount
    const cash = Math.floor(result.value.netCash / 1000) * 1000
    if (!s && cash > 0) Object.assign(plan.value, { goal: 'cash', wantCash: cash })
    resetHistory()
    return s && !s.issue ? s.amount : null
  }
  function keepPlan() {
    const key = (s) => JSON.stringify([s.plan, s.debts])
    const now = { plan: clone(plan.value), debts: clone(debts.value) }
    const same = saved.value.find((s) => key(s) === key(now))
    if (same) return { label: same.label, status: 'same' }
    // ไม่ลบแผนเก่าแทนลูกค้า ให้เลือกเองว่าจะทิ้งแผนไหน
    if (saved.value.length >= MAX_SAVED) return { label: null, status: 'full' }
    const label = 'ABC'.split('').find((c) => !saved.value.some((s) => s.label === c))
    saved.value = [...saved.value, { label, ...now }].sort((a, b) => a.label.localeCompare(b.label))
    return { label, status: 'saved' }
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
    const g = evaluateGates(r, i)
    return { ...s, result: r, passed: g.filter((x) => x.ok).length, gateCount: g.length, stageIssue: r.stageIssue }
  }))

  async function load() {
    const d = await draftRepo.load()
    if (d) {
      started.value = !!d.started; member.value = { ...emptyMember(), ...d.member }; debts.value = Array.isArray(d.debts) ? d.debts : []; plan.value = newPlan(d.plan)
      saved.value = Array.isArray(d.saved) ? d.saved : []; editingId.value = d.editingId ?? null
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
    samples, startSample, startBlank, startFrom, differsFrom, lostBy, editRequest, clear, addDebt, setDebtType, removeDebt, suggest, fitAge, firstLook, hold, undo, resetHistory, keepPlan, usePlan, dropPlan, load }
})
