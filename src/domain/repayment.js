// ผ่อนหลายช่วง: คงยอดชำระ A1 บาท P1 งวด, A2 บาท P2 งวด, ... ช่วงสุดท้ายระบบคิดให้หนี้หมดพอดีงวดที่เลือก
import { nn, pmt, round2, roundUpTo } from './money.js'

export const MAX_STAGES = 6
/** จำนวนงวดมีที่เดียวคือ plan.years (เป็นเศษปีได้) เพื่อไม่ให้ปีกับงวดขัดกัน */
export const monthsOf = (plan) => Math.round(nn(plan.years) * 12)
/** ประกันและอายุคิดเป็นปีเต็ม เศษปีปัดขึ้น */
export const wholeYears = (months) => Math.ceil(months / 12)

const monthly = (balance, rate) => round2((balance * rate) / 12)

/**
 * คืน stages [{ from, to, months, amount }] และ issue { at, text } เมื่อช่วงที่กรอกใช้จริงไม่ได้
 * ถ้ามี issue ตัวเลขถอยไปใช้แบบเท่ากันทุกงวด เพื่อไม่ให้หน้าจอแสดงค่าที่เป็นไปไม่ได้
 */
export function planRepayment(amount, months, steps, { interestRate, roundStep }) {
  const levelAmount = (balance, n) => roundUpTo(pmt(interestRate, n, balance), roundStep)
  const level = [{ from: 1, to: months, months, amount: levelAmount(amount, months) }]
  const fail = (at, text) => ({ stages: level, issue: { at, text } })
  const stages = []
  let balance = amount
  let used = 0
  for (const [i, s] of (steps ?? []).entries()) {
    const n = Math.round(nn(s.months)), pay = nn(s.amount)
    if (n < 1) return fail(i, 'กรอกจำนวนงวดอย่างน้อย 1 งวด')
    if (used + n >= months) return fail(i, `งวดรวมเกิน ต้องเหลือให้ช่วงสุดท้ายอย่างน้อย 1 งวดจาก ${months} งวด`)
    const interest = monthly(balance, interestRate)
    if (pay <= interest) return fail(i, `ต้องมากกว่าดอกเบี้ยเดือนละ ${interest.toLocaleString('en-US')} บาท ไม่เช่นนั้นหนี้ไม่ลด`)
    for (let k = 0; k < n; k++) {
      balance = round2(balance + monthly(balance, interestRate) - pay)
      if (balance <= 0) return fail(i, `หนี้หมดตั้งแต่งวดที่ ${used + k + 1} ลดค่างวดหรือลดจำนวนงวดของช่วงนี้`)
    }
    stages.push({ from: used + 1, to: used + n, months: n, amount: pay })
    used += n
  }
  if (!stages.length) return { stages: level, issue: null }
  stages.push({ from: used + 1, to: months, months: months - used, amount: levelAmount(balance, months - used) })
  return { stages, issue: null }
}

/** แบ่งช่วงสุดท้ายออกเป็นสองช่วง ครั้งแรกตั้งให้เริ่มเบากว่าเล็กน้อยเพื่อให้เห็นผลของการแบ่ง */
export function splitLastStage(stages, steps, amount, { interestRate, roundStep }) {
  const last = stages[stages.length - 1]
  if (stages.length >= MAX_STAGES || last.months < 2) return steps
  const lighter = Math.max(roundUpTo(last.amount * 0.85, roundStep), roundUpTo(monthly(amount, interestRate) + 1, roundStep))
  return [...steps, { amount: steps.length ? last.amount : lighter, months: Math.min(24, Math.floor(last.months / 2)) }]
}
