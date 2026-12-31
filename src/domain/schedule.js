import { round2 } from './money.js'

/**
 * ตารางผ่อน: ดอกเบี้ยคิดเดือนละ 1/12 ของปี เหมือนเครื่องคำนวณสินเชื่อที่แนบในชีต "แบบเก่าลบใหม่"
 * งวดสุดท้ายจ่ายเท่าที่เหลือ เพราะค่างวดปัดขึ้น จึงมักจบเร็วกว่ากำหนดเล็กน้อย
 */
/** installment เป็นตัวเลขเดียว หรือ stages จาก planRepayment ก็ได้ ช่วงสุดท้ายใช้ต่อจนหมดหนี้ */
export function buildSchedule(principal, installment, annualRate) {
  const rows = []
  const stages = Array.isArray(installment) ? installment : [{ to: Infinity, amount: installment }]
  const payAt = (no) => (stages.find((s) => no <= s.to) ?? stages[stages.length - 1]).amount
  let balance = principal
  while (balance > 0.005 && rows.length < 600) {
    const due = payAt(rows.length + 1)
    if (!(due > 0)) break
    const interest = round2((balance * annualRate) / 12)
    if (due <= interest) return null // จ่ายไม่พอดอกเบี้ย ไม่มีวันหมด
    const payment = Math.min(due, round2(balance + interest))
    const paid = round2(payment - interest)
    const after = round2(balance - paid)
    rows.push({ no: rows.length + 1, before: balance, interest, principal: paid, payment, after })
    balance = after
  }
  return rows
}

export function summarizeSchedule(principal, installment, annualRate) {
  const rows = buildSchedule(principal, installment, annualRate)
  if (!rows) return { totalInterest: Infinity, actualMonths: Infinity, lastPayment: 0 }
  return { totalInterest: round2(rows.reduce((t, r) => t + r.interest, 0)), actualMonths: rows.length, lastPayment: rows[rows.length - 1]?.payment ?? 0 }
}

export const totalOf = (rows) => Object.fromEntries(['payment', 'interest', 'principal'].map((k) => [k, round2(rows.reduce((t, r) => t + r[k], 0))]))

export function byYear(rows) {
  const years = []
  for (let i = 0; i < rows.length; i += 12) {
    const part = rows.slice(i, i + 12)
    const add = (k) => round2(part.reduce((t, r) => t + r[k], 0))
    years.push({ no: years.length + 1, interest: add('interest'), principal: add('principal'), payment: add('payment'), after: part[part.length - 1].after })
  }
  return years
}

/** หักทุกสิ้นเดือน เริ่มเดือนถัดจากเดือนที่จ่ายเงินกู้ (เคสจริง: จ่าย มิ.ย. งวดแรก 31 ก.ค.) */
export function installmentDate(payoutDate, no) {
  const [y, m] = payoutDate.split('-').map(Number)
  const d = new Date(Date.UTC(y, m + no, 0))
  return d.toISOString().slice(0, 10)
}
