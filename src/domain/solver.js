// ตัวช่วยหาแผน: ลองค่าจริงผ่าน calculateLoan ไม่มีสูตรลัดแยกต่างหาก
import { calculateLoan } from './loan.js'
import { evaluateGates } from './gates.js'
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
    return { years, installment: r.installment, totalInterest: r.totalInterest, premium: r.premium, slipLeftPct: r.slipLeftPct, netCash: r.netCash, endAge: r.endAge,
      ok: years <= limit && r.endAge <= ctx.policy.maxEndAge && r.slipLeftPct >= ctx.policy.minSalaryLeftPct }
  })
}

export const cashTarget = ({ plan }) => (plan.goal === 'cash' ? nn(plan.wantCash) : 0)

const fitAt = (ctx, years) => {
  const c = { ...ctx, plan: { ...ctx.plan, years, steps: [], premiumOverride: null } } // แผนเทียบใช้แบบเท่ากันทุกงวดเสมอ
  const amount = smallestLoanFor(c, cashTarget(ctx))
  if (amount == null) return null
  const input = { ...c, plan: { ...c.plan, amount } }
  const r = calculateLoan(input)
  return { years, amount, r, ok: evaluateGates(r, input).every((g) => g.ok) }
}

/** ทุกจำนวนปีที่ทำได้ ใช้วงเงินน้อยที่สุดที่พอ แล้วเก็บเฉพาะแผนที่ผ่านทุกเกณฑ์ */
export function legalPlans(ctx) {
  const plans = []
  for (let y = minYearsOf(ctx); y <= maxYearsFor(ctx); y++) {
    const p = fitAt(ctx, y)
    if (p?.ok) plans.push(p)
  }
  return plans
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
