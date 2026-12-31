// ผ่อนหลายช่วง: คงยอดชำระ A1 บาท P1 งวด, A2 บาท P2 งวด, ... ช่วงสุดท้ายเลือกได้สองแบบ:
//  lastAmount ว่าง = หมดในจำนวนงวดที่เลือก ระบบคิดค่างวด / มี lastAmount = คงยอดนั้นจนหมดหนี้ ระบบคิดจำนวนงวด
import { nn, pmt, roundUpTo } from './money.js'
import { averageInterest as monthly, payOnce } from './schedule.js'

export const MAX_STAGES = 6
const MAX_MONTHS = 600 // กันวนไม่จบ เกณฑ์งวดจริงของสหกรณ์อยู่ใน gates
/** จำนวนงวดมีที่เดียวคือ plan.years (เป็นเศษปีได้) เพื่อไม่ให้ปีกับงวดขัดกัน */
export const monthsOf = (plan) => Math.round(nn(plan.years) * 12)
/** มีผลเฉพาะเมื่อแบ่งช่วง */
export const fixedLast = (plan) => (plan.steps?.length ? plan.lastAmount ?? null : null)
/** ประกันและอายุคิดเป็นปีเต็ม เศษปีปัดขึ้น */
export const wholeYears = (months) => Math.ceil(months / 12)

/** ค่างวดทุกช่วงเป็นหลักร้อยเต็ม (policy.roundStep) ทั้งที่ระบบคิดและที่ลูกค้ากำหนด เว้นงวดสุดท้ายที่จ่ายเท่าที่เหลือ */
export const roundPay = (amount, { roundStep }) => roundUpTo(nn(amount), roundStep)
export const roundPlan = (plan, policy) => ({
  ...plan,
  steps: (plan.steps ?? []).map((s) => ({ ...s, amount: roundPay(s.amount, policy) })),
  lastAmount: plan.lastAmount == null ? null : roundPay(plan.lastAmount, policy),
})

/**
 * คืน months ที่ใช้จริง, stages [{ from, to, months, amount }] และ issue { at, text } เมื่อช่วงที่กรอกใช้จริงไม่ได้
 * ถ้ามี issue ตัวเลขถอยไปใช้แบบเท่ากันทุกงวด เพื่อไม่ให้หน้าจอแสดงค่าที่เป็นไปไม่ได้
 */
export function planRepayment(amount, months, steps, { interestRate, roundStep, payoutDate, dayBasis, firstInterest }, lastAmount = null) {
  const cal = { payoutDate, dayBasis, firstInterest }
  const levelAmount = (balance, n) => roundUpTo(pmt(interestRate, n, balance), roundStep)
  const level = [{ from: 1, to: months, months, amount: levelAmount(amount, months) }]
  const fail = (at, text) => ({ months, stages: level, issue: { at, text } })
  const stages = []
  let balance = amount
  let accrued = 0
  let used = 0
  const pay1 = (due, no) => { const row = payOnce({ balance, accrued }, due, no, interestRate, cal); balance = row.after; accrued = row.accrued }
  for (const [i, s] of (steps ?? []).entries()) {
    const n = Math.round(nn(s.months)), pay = roundPay(s.amount, { roundStep })
    if (n < 1) return fail(i, 'กรอกจำนวนงวดอย่างน้อย 1 งวด')
    if (lastAmount == null && used + n >= months) return fail(i, `งวดรวมเกิน ต้องเหลือให้ช่วงสุดท้ายอย่างน้อย 1 งวดจาก ${months} งวด`)
    const interest = monthly(balance, interestRate)
    if (pay <= interest) return fail(i, `ต้องมากกว่าดอกเบี้ยเดือนละ ${interest.toLocaleString('en-US')} บาท ไม่เช่นนั้นหนี้ไม่ลด`)
    for (let k = 0; k < n; k++) {
      pay1(pay, used + k + 1)
      if (balance <= 0) return fail(i, `หนี้หมดตั้งแต่งวดที่ ${used + k + 1} ลดค่างวดหรือลดจำนวนงวดของช่วงนี้`)
    }
    stages.push({ from: used + 1, to: used + n, months: n, amount: pay })
    used += n
  }
  if (!stages.length) return { months, stages: level, issue: null }
  if (lastAmount != null) {
    const at = stages.length, interest = monthly(balance, interestRate), pay = roundPay(lastAmount, { roundStep })
    if (pay <= interest) return fail(at, `ต้องมากกว่าดอกเบี้ยเดือนละ ${interest.toLocaleString('en-US')} บาท ไม่เช่นนั้นหนี้ไม่ลด`)
    let n = 0
    while (balance > 0 && used + n < MAX_MONTHS) { n++; pay1(pay, used + n) }
    if (balance > 0) return fail(at, `ผ่อนเกิน ${MAX_MONTHS} งวดก็ยังไม่หมด เพิ่มค่างวดช่วงนี้`)
    stages.push({ from: used + 1, to: used + n, months: n, amount: pay })
    return { months: used + n, stages, issue: null }
  }
  stages.push({ from: used + 1, to: months, months: months - used, amount: levelAmount(balance + accrued, months - used) })
  return { months, stages, issue: null }
}

/** แบ่งช่วงสุดท้ายออกเป็นสองช่วง ครั้งแรกตั้งให้เริ่มเบากว่าเล็กน้อยเพื่อให้เห็นผลของการแบ่ง */
export function splitLastStage(stages, steps, amount, { interestRate, roundStep }) {
  const last = stages[stages.length - 1]
  if (stages.length >= MAX_STAGES || last.months < 2) return steps
  const lighter = Math.max(roundUpTo(last.amount * 0.85, roundStep), roundUpTo(monthly(amount, interestRate) + 1, roundStep))
  return [...steps, { amount: steps.length ? last.amount : lighter, months: Math.min(24, Math.floor(last.months / 2)) }]
}
