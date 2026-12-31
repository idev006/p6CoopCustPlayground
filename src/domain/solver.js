// ตัวช่วยหาแผน: ลองค่าจริงผ่าน calculateLoan ไม่มีสูตรลัดแยกต่างหาก
import { calculateLoan } from './loan.js'
import { evaluateGates, isTooOld } from './gates.js'
import { nn } from './money.js'
import { fixedLast } from './repayment.js'

export const LOAN_STEP = 10000
const STEP = LOAN_STEP
const minYearsOf = (ctx) => ctx.policy.minYears ?? 2

/** วงเงินน้อยที่สุดที่หลังหักทุกอย่างแล้วเหลือเงินอย่างน้อย target บาท */
export function smallestLoanFor(ctx, target = 0) {
  const { policy } = ctx
  const net = (amount) => calculateLoan({ ...ctx, plan: { ...ctx.plan, amount, premiumOverride: null } }).netCash
  let lo = Math.ceil(policy.minLoan / STEP)
  let hi = Math.floor(policy.maxLoan / STEP)
  if (net(hi * STEP) < target) return null
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (net(mid * STEP) >= target) hi = mid
    else lo = mid + 1
  }
  // คงยอดช่วงสุดท้าย: กู้มากขึ้นทำให้ผ่อนนานขึ้นและเบี้ยกระโดด เงินที่ได้จึงไม่ได้เพิ่มตามวงเงินเสมอ ต้องไล่ดูทีละขั้น
  if (fixedLast(ctx.plan) != null) {
    for (let k = Math.ceil(policy.minLoan / STEP); k < lo; k++) {
      const r = calculateLoan({ ...ctx, plan: { ...ctx.plan, amount: k * STEP, premiumOverride: null } })
      if (r.netCash >= target && !r.stageIssue) return k * STEP
    }
  }
  return lo * STEP
}

export function maxYearsFor(ctx) {
  const { age } = calculateLoan({ ...ctx, plan: { ...ctx.plan, years: 1 } })
  return Math.max(minYearsOf(ctx), Math.min(ctx.policy.maxYears, ctx.policy.maxEndAge - age))
}

export function termOptions(ctx) {
  const limit = maxYearsFor(ctx)
  const first = minYearsOf(ctx)
  return Array.from({ length: ctx.policy.maxYears - first + 1 }, (_, i) => i + first).map((years) => {
    const r = calculateLoan({ ...ctx, plan: { ...ctx.plan, years, steps: [], premiumOverride: null } })
    return { years, installment: r.installment, totalInterest: r.totalInterest, premium: r.premium, slipLeftPct: r.slipLeftPct, netCash: r.netCash, endAge: r.endAge, debtChange: r.debtChange,
      slipOk: r.slipLeftPct >= ctx.policy.minSalaryLeftPct,
      ok: years <= limit && r.endAge <= ctx.policy.maxEndAge && r.slipLeftPct >= ctx.policy.minSalaryLeftPct && r.pocketLeft > 0 }
  })
}

export const cashTarget = ({ plan }) => (plan.goal === 'cash' ? nn(plan.wantCash) : 0)

const levelAt = (ctx, years) => ({ ...ctx, plan: { ...ctx.plan, years, steps: [], premiumOverride: null } }) // แผนเทียบใช้แบบเท่ากันทุกงวดเสมอ
const planWith = (ctx, years, amount) => {
  const c = levelAt(ctx, years), input = { ...c, plan: { ...c.plan, amount } }
  const r = calculateLoan(input)
  return { years, amount, r, ok: evaluateGates(r, input).every((g) => g.ok) }
}
const fitAt = (ctx, years) => {
  const amount = smallestLoanFor(levelAt(ctx, years), cashTarget(ctx))
  return amount == null ? null : planWith(ctx, years, amount)
}

/** ทุกจำนวนปีที่ทำได้ ใช้วงเงินน้อยที่สุดที่พอ (หรือวงเงินที่ขอ ถ้าไม่ได้ปิดหนี้) แล้วเก็บเฉพาะแผนที่ผ่านทุกเกณฑ์ */
export function legalPlans(ctx) {
  const collect = (planAt) => {
    const plans = []
    for (let y = minYearsOf(ctx); y <= maxYearsFor(ctx); y++) {
      const p = planAt(y)
      if (p?.ok) plans.push(p)
    }
    return plans
  }
  // ไม่ได้กู้ไปปิดหนี้ วงเงินคือสิ่งที่ลูกค้าต้องการ เฉลยเปลี่ยนได้เฉพาะจำนวนงวด ไม่ใช่ลดวงเงินเหลือต่ำสุด
  const { amount } = ctx.plan
  if (ctx.plan.goal !== 'cash' && !ctx.debts.some((d) => d.close) && amount >= ctx.policy.minLoan && amount <= ctx.policy.maxLoan) {
    const same = collect((years) => planWith(ctx, years, amount))
    if (same.length) return same
  }
  return collect((y) => fitAt(ctx, y))
}

/** ไม่มีแผนไหนผ่านเลยเพราะอะไร คำแนะนำจะได้เป็นทางที่ลองแล้วว่าไปได้จริง: age | cash | debts | goal | none */
export function whyBlocked(ctx) {
  if (isTooOld(calculateLoan(ctx).age, ctx.policy)) return 'age'
  const max = maxYearsFor(ctx), years = [...new Set([max, Math.max(minYearsOf(ctx), Math.round(max / 2))])]
  const works = (c) => years.some((y) => fitAt(c, y)?.ok)
  if (cashTarget(ctx) && works({ ...ctx, plan: { ...ctx.plan, wantCash: 0 } })) return 'cash'
  const n = Math.min(ctx.debts.length, 5) // เกิน 5 ก้อนลองสลับเฉพาะ 5 ก้อนแรก
  for (let mask = 0; mask < 2 ** n; mask++) {
    if (works({ ...ctx, debts: ctx.debts.map((d, i) => (i < n ? { ...d, close: !!(mask & (1 << i)) } : d)) })) return 'debts'
  }
  return ctx.plan.goal !== 'cheap' && works({ ...ctx, plan: { ...ctx.plan, goal: 'cheap' } }) ? 'goal' : 'none'
}

const least = (plans, value) => plans.reduce((a, b) => (value(b) < value(a) ? b : a))
/** แผนที่ตอบภารกิจดีที่สุด: เบาต่อเดือน / จ่ายรวมน้อย / ได้เงินก้อนโดยกู้ไม่เกินที่ใช้ */
export function bestOf(plans, goal, years) {
  if (!plans.length) return null
  if (goal === 'cheap') return least(plans, (p) => p.r.totalInterest + p.r.premium)
  if (goal === 'cash') return plans.find((p) => p.years === years) ?? least(plans, (p) => p.amount)
  return least(plans, (p) => p.r.debtAfter)
}

/** วงเงินพอแล้ว แต่ช่วงค่างวดที่ลูกค้ากำหนดต้องผ่อนวงเงินนั้นไหวด้วย ไม่ไหวคืน issue แทนแผน */
const payable = (ctx, s) => {
  const r = calculateLoan({ ...ctx, plan: { ...ctx.plan, ...s } })
  return r.stageIssue ? { amount: s.amount, issue: r.stageIssue } : { amount: s.amount, years: fixedLast(ctx.plan) != null ? r.years : s.years }
}

/** kind: 'fit' = วงเงินพอดีที่จำนวนปีเดิม, นอกนั้นคือชื่อภารกิจ */
export function suggestPlan(ctx, kind) {
  // คงยอดช่วงสุดท้ายไว้: จำนวนงวดขยับตามวงเงิน จึงหาวงเงินจากแผนที่แบ่งช่วงจริง
  if (kind === 'fit' && fixedLast(ctx.plan) != null) {
    const amount = smallestLoanFor(ctx, cashTarget(ctx))
    return amount && payable(ctx, { amount, years: ctx.plan.years })
  }
  const s = kind === 'fit' ? fitAt(ctx, Math.min(ctx.plan.years, maxYearsFor(ctx))) : bestOf(legalPlans(ctx), kind, nn(ctx.plan.years))
  if (!s) return s
  return kind === 'fit' ? payable(ctx, { years: s.years, amount: s.amount }) : { years: s.years, amount: s.amount }
}
