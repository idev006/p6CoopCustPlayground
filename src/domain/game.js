// กติกาเกมวางแผน: วัดว่าแผน "ใกล้ดีที่สุดเท่าที่ทำได้จริง" แค่ไหน
// ตั้งใจไม่ให้คะแนนจากยอดกู้ที่สูงขึ้น เงินสดเกินเป้าไม่ได้มาตรวัดเพิ่ม
import { evaluateGates } from './gates.js'
import { calculateLoan } from './loan.js'
import { nn, round2 } from './money.js'
import { fixedLast } from './repayment.js'
import { LOAN_STEP, bestOf, cashTarget, legalPlans, smallestLoanFor, whyBlocked } from './solver.js'

/** ราคาที่จ่ายให้สัญญาใหม่ นอกจากเงินต้น */
export const costOf = (r) => round2(r.totalInterest + r.premium)
const clamp01 = (n) => Math.min(1, Math.max(0, n))
const between = (value, best, worst) => (worst > best ? clamp01((worst - value) / (worst - best)) : value <= best ? 1 : 0)

/**
 * เทียบกับแผนที่ผ่านกติกาทั้งหมด โดยใช้หนี้ที่เลือกปิดอยู่ตอนนี้
 * blocked = ไม่มีแผนใดผ่านเลยด้วยหนี้ชุดนี้
 */
export function readBoard(ctx, result = calculateLoan(ctx), gates = evaluateGates(result, ctx)) {
  const plans = legalPlans(ctx)
  const target = cashTarget(ctx)
  const passed = gates.every((g) => g.ok)
  const cash = { id: 'cash', value: result.netCash, target, fill: target ? clamp01(result.netCash / target) : result.netCash >= 0 ? 1 : 0 }
  if (!plans.length) {
    return {
      blocked: true, why: whyBlocked(ctx),
      meters: [{ id: 'monthly', value: result.debtAfter, best: null, fill: 0 }, { id: 'cost', value: costOf(result), best: null, fill: 0 }, cash],
      mission: { done: false, gap: null, hint: gates.find((g) => !g.ok)?.fix ?? '', plan: null, tradeOff: 0 },
    }
  }
  const monthly = plans.map((p) => p.r.debtAfter)
  const cost = plans.map((p) => costOf(p.r))
  // เฉลยขยับวงเงินทีละ 10,000 แผนที่ผ่านครบของลูกค้าจึงอาจดีกว่าเล็กน้อย นับเป็นค่าดีสุดด้วย
  if (passed) { monthly.push(result.debtAfter); cost.push(costOf(result)) }
  const best = { monthly: Math.min(...monthly), cost: Math.min(...cost) }
  const meters = [
    { id: 'monthly', value: result.debtAfter, best: best.monthly, fill: between(result.debtAfter, best.monthly, Math.max(...monthly)) },
    { id: 'cost', value: costOf(result), best: best.cost, fill: between(costOf(result), best.cost, Math.max(...cost)) },
    cash,
  ]

  const goal = ctx.plan.goal
  const aim = bestOf(plans, goal, nn(ctx.plan.years))
  let gap, near
  if (goal === 'cash') { 
    // แบ่งช่วงแล้วเบี้ยเปลี่ยน วงเงินที่พอดีจึงต้องหาจากแผนที่แบ่งช่วงจริง ไม่ใช่แผนเท่ากันทุกงวด
    const enough = ctx.plan.steps?.length && !result.stageIssue ? smallestLoanFor(ctx, target) : null
    gap = round2(result.amount - (enough ?? aim.amount)); near = gap < LOAN_STEP
  }
  else if (goal === 'cheap') { gap = round2(costOf(result) - best.cost); near = gap <= Math.max(1000, best.cost * 0.01) }
  else { gap = round2(result.debtAfter - best.monthly); near = gap <= ctx.policy.roundStep }
  const done = passed && near

  let hint = ''
  if (!passed) hint = gates.find((g) => !g.ok).fix
  else if (!done) {
    if (goal === 'lighter' && ctx.plan.steps?.length && aim.years === nn(ctx.plan.years)) hint = 'ผ่อนเท่ากันทุกงวด'
    else if (goal !== 'cash' && aim.years !== nn(ctx.plan.years)) hint = aim.years > ctx.plan.years ? 'ผ่อนนานขึ้น' : 'ผ่อนสั้นลง'
    else hint = 'ลดวงเงินกู้'
  }
  // ของแลก: ผ่อนเบาแลกกับจ่ายรวมมากขึ้น จ่ายรวมน้อยแลกกับค่างวดสูงขึ้น
  const tradeOff = round2(goal === 'cheap' ? result.debtAfter - best.monthly : costOf(result) - best.cost)
  return { blocked: false, meters, mission: { done, gap, hint, plan: { years: aim.years, amount: aim.amount }, tradeOff } }
}

/** การขยับหนึ่งครั้งเปลี่ยนอะไรบ้าง ใช้เป้าหมายปัจจุบันทั้งก่อนและหลัง คืน null ถ้าตัวเลขไม่ขยับ */
export function describeMove(before, after) {
  const a = before.plan, b = after.plan
  const causes = []
  if (nn(a.years) !== nn(b.years)) causes.push({ kind: 'years', delta: nn(b.years) - nn(a.years) })
  if (nn(a.amount) !== nn(b.amount)) causes.push({ kind: 'amount', delta: nn(b.amount) - nn(a.amount) })
  if ((a.tryRate ?? null) !== (b.tryRate ?? null)) causes.push({ kind: 'rate', from: a.tryRate ?? before.policy.interestRate, to: b.tryRate ?? after.policy.interestRate })
  const shape = (p) => JSON.stringify([p.steps ?? [], fixedLast(p)])
  if (shape(a) !== shape(b)) causes.push({ kind: 'steps', split: !!b.steps?.length })
  if (a.insuranceMode !== b.insuranceMode) causes.push({ kind: 'insurance', topup: b.insuranceMode === 'topup' })
  if (a.payoutDate !== b.payoutDate) causes.push({ kind: 'date' })
  const strip = (d) => JSON.stringify({ ...d, close: null })
  let edited = before.debts.length !== after.debts.length
  for (const d of after.debts) {
    const o = before.debts.find((x) => x.id === d.id)
    if (!o || strip(o) !== strip(d)) edited = true
    else if (o.close !== d.close) causes.push({ kind: 'debt', debt: d, close: d.close })
  }
  if (edited) causes.push({ kind: 'edit' })
  if (!causes.length) return null

  const start = { ...before, plan: { ...a, goal: b.goal, wantCash: b.wantCash } }
  const from = calculateLoan(start), to = calculateLoan(after)
  const oldGates = evaluateGates(from, start), newGates = evaluateGates(to, after)
  const flipped = (ok) => newGates.filter((g) => g.ok === ok && (oldGates.find((o) => o.id === g.id)?.ok ?? true) !== ok).map((g) => g.label)
  // ช่วงที่ใช้ไม่ได้คิดแบบเท่ากันทุกงวดไปก่อน ผลต่างจึงไม่มีความหมาย
  const invalid = !!(from.stageIssue || to.stageIssue)
  return {
    causes, invalid,
    monthly: round2(to.debtAfter - from.debtAfter), cost: round2(costOf(to) - costOf(from)), cash: round2(to.netCash - from.netCash),
    passed: flipped(true), failed: flipped(false),
  }
}
