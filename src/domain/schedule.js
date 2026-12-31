import { daysBetween } from './dates.js'
import { round2 } from './money.js'

/** เศษจากการปัดสตางค์ทุกงวด ไม่เกินนี้รวมไว้ในงวดนั้นเลย ไม่เปิดงวดใหม่ที่ต้องจ่ายไม่กี่สตางค์ */
export const RESIDUE = 1
const MAX_ROWS = 600

/** หักทุกสิ้นเดือน เริ่มเดือนถัดจากเดือนที่จ่ายเงินกู้ (เคสจริง: จ่าย มิ.ย. งวดแรก 31 ก.ค.) */
export function installmentDate(payoutDate, no) {
  const [y, m] = payoutDate.split('-').map(Number)
  const d = new Date(Date.UTC(y, m + no, 0))
  return d.toISOString().slice(0, 10)
}

// จำนวนวันของแต่ละงวดใช้ซ้ำทุกครั้งที่ลองแผน จึงจำไว้ต่อวันรับเงิน
// งวดแรกนับจากวันรับเงิน หรือจากสิ้นเดือนที่รับเงินถ้าเก็บดอกเบี้ยช่วงแรกแยก
const memo = new Map()
const isSeparate = (cal) => cal.firstInterest === 'separate'
function periodDays(cal) {
  const { payoutDate } = cal, key = `${payoutDate}${isSeparate(cal)}`
  if (!memo.has(key)) {
    if (memo.size > 50) memo.clear()
    let from = isSeparate(cal) ? installmentDate(payoutDate, 0) : payoutDate
    memo.set(key, Array.from({ length: MAX_ROWS }, (_, i) => { const to = installmentDate(payoutDate, i + 1), n = daysBetween(from, to); from = to; return n }))
  }
  return memo.get(key)
}
const isDaily = (cal) => cal?.dayBasis > 0 && /^\d{4}-\d{2}-\d{2}$/.test(cal.payoutDate ?? '')

/** ดอกเบี้ยเฉลี่ยต่อเดือน ใช้ดูว่าค่างวดพอดอกเบี้ยไหม ไม่ใช้คิดเงินจริง */
export const averageInterest = (balance, annualRate) => round2((balance * annualRate) / 12)

/** ดอกเบี้ยวันรับเงินถึงสิ้นเดือนนั้น เฉพาะเมื่อระเบียบให้เก็บแยก (firstInterest = 'separate') ไม่อยู่ในงวดใด */
export function openingInterest(principal, annualRate, cal) {
  if (!isDaily(cal) || !isSeparate(cal)) return { openingDays: 0, openingInterest: 0 }
  const openingDays = daysBetween(cal.payoutDate, installmentDate(cal.payoutDate, 0))
  return { openingDays, openingInterest: round2((principal * annualRate * openingDays) / cal.dayBasis) }
}

/**
 * จ่ายหนึ่งงวด ดอกเบี้ย = เงินต้นคงเหลือ x อัตรา x จำนวนวันจริง / dayBasis หักดอกเบี้ยก่อน ที่เหลือจึงตัดเงินต้น
 * ดอกเบี้ยที่จ่ายไม่ครบ (งวดแรกอาจนับถึง 61 วัน) ค้างไว้งวดถัดไปโดยไม่คิดดอกซ้อน
 * cal = { payoutDate, dayBasis, firstInterest } ไม่ส่ง = 1/12 ของปีต่อเดือน ใช้กับสัญญาที่บันทึกก่อนเปลี่ยนเป็นรายวันเท่านั้น
 */
export function payOnce({ balance, accrued = 0 }, due, no, annualRate, cal, final = false) {
  const days = isDaily(cal) ? periodDays(cal)[no - 1] : null
  const added = days == null ? averageInterest(balance, annualRate) : round2((balance * annualRate * days) / cal.dayBasis)
  const interestDue = round2(accrued + added), owed = round2(balance + interestDue)
  const payment = final || owed - due <= RESIDUE ? owed : due
  const interest = Math.min(payment, interestDue), principal = round2(payment - interest)
  return { no, days, before: balance, interest, principal, payment, after: round2(balance - principal), accrued: round2(interestDue - interest) }
}

/**
 * ตารางผ่อน งวดสุดท้ายของสัญญาจ่ายเท่าที่เหลือ ซึ่งอาจน้อยหรือมากกว่าค่างวดปกติ
 * installment เป็นตัวเลขเดียว หรือ stages จาก planRepayment ก็ได้
 */
export function buildSchedule(principal, installment, annualRate, cal) {
  const rows = []
  const stages = Array.isArray(installment) ? installment : [{ to: Infinity, amount: installment }]
  const end = stages[stages.length - 1].to
  let state = { balance: principal, accrued: 0 }
  while (state.balance > 0.005 && rows.length < MAX_ROWS) {
    const no = rows.length + 1
    const due = (stages.find((s) => no <= s.to) ?? stages[stages.length - 1]).amount
    if (!(due > 0)) break
    if (due <= averageInterest(state.balance, annualRate)) return null // จ่ายไม่พอดอกเบี้ย ไม่มีวันหมด
    const row = payOnce(state, due, no, annualRate, cal, no >= end)
    rows.push(row)
    state = { balance: row.after, accrued: row.accrued }
  }
  return rows
}

export function summarizeSchedule(principal, installment, annualRate, cal) {
  const rows = buildSchedule(principal, installment, annualRate, cal)
  const opening = openingInterest(principal, annualRate, cal)
  if (!rows) return { ...opening, totalInterest: Infinity, actualMonths: Infinity, lastPayment: 0 }
  return { ...opening, totalInterest: round2(rows.reduce((t, r) => t + r.interest, opening.openingInterest)), actualMonths: rows.length, lastPayment: rows[rows.length - 1]?.payment ?? 0 }
}

// opening = ดอกเบี้ยช่วงแรกที่เก็บแยก นับรวมในยอดรวมและในปีแรก
export const totalOf = (rows, opening = 0) => Object.fromEntries(['payment', 'interest', 'principal'].map((k) => [k, round2(rows.reduce((t, r) => t + r[k], k === 'principal' ? 0 : opening))]))

export function byYear(rows, opening = 0) {
  const years = []
  for (let i = 0; i < rows.length; i += 12) {
    const part = rows.slice(i, i + 12)
    const add = (k) => round2(part.reduce((t, r) => t + r[k], i || k === 'principal' ? 0 : opening))
    years.push({ no: years.length + 1, interest: add('interest'), principal: add('principal'), payment: add('payment'), after: part[part.length - 1].after })
  }
  return years
}
