// ค่าที่เป็นไปไม่ได้ต้องไปไม่ถึงสัญญา ใช้กติกาเดียวกันทั้งตอนลูกค้าส่งและตอนเจ้าหน้าที่ยืนยัน
import { yearBE } from '../domain/dates.js'
import { DEBT_TYPES, calculateLoan } from '../domain/loan.js'

const MAX_AHEAD_DAYS = 366
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s ?? '') && !Number.isNaN(Date.parse(s))
const addDays = (iso, n) => new Date(Date.parse(iso.slice(0, 10)) + n * 86400000).toISOString().slice(0, 10)
const ceHint = (s) => { const y = Number(s.slice(0, 4)); return y >= 2400 ? `ปีในช่องวันที่ต้องเป็น ค.ศ. (พ.ศ. ${y} คือ ${y - 543})` : '' }

/** since = วันแรกที่ยอมรับ (วันที่ลูกค้าส่ง) ว่าง = ใช้ได้ */
export function payoutProblem(date, since) {
  if (!isDate(date)) return 'เลือกวันจ่ายเงินกู้'
  if (ceHint(date)) return ceHint(date)
  if (date < since.slice(0, 10)) return 'วันจ่ายเงินกู้ต้องตั้งแต่วันที่ส่งคำขอเป็นต้นไป เลือกวันใหม่'
  return date > addDays(since, MAX_AHEAD_DAYS) ? 'วันจ่ายเงินกู้ต้องไม่เกิน 1 ปีข้างหน้า' : ''
}
export function lastPaidProblem(date, payoutDate) {
  if (!isDate(date)) return 'กรอกวันที่ชำระล่าสุด'
  if (ceHint(date)) return ceHint(date)
  if (date < '2000-01-01') return 'ตรวจปีของวันที่ชำระล่าสุด'
  return date > payoutDate ? 'วันที่ชำระล่าสุดต้องไม่อยู่หลังวันจ่ายเงินกู้' : ''
}
export const amountProblem = (amount, policy) => (amount >= (policy.minLoan ?? 1) && amount <= policy.maxLoan ? '' : `วงเงินกู้ต้องอยู่ระหว่าง ${(policy.minLoan ?? 1).toLocaleString('en-US')} ถึง ${policy.maxLoan.toLocaleString('en-US')} บาท`)

export function inputProblems(input, since) {
  const { member, debts, plan, policy } = input
  const out = [amountProblem(plan.amount, policy), payoutProblem(plan.payoutDate, since)]
  const age = yearBE(since) - Number(member.birthYear)
  // เว้นว่าง = รายการตรวจถามอยู่แล้ว ที่นี่ดูเฉพาะเลขที่เป็นไปไม่ได้ เช่น กรอกเป็น ค.ศ.
  if (member.birthYear && !(Number.isInteger(age) && age >= 18 && age <= 110)) out.push(`ปีเกิด ${member.birthYear} ใช้ไม่ได้ กรอกเป็น พ.ศ. เช่น 2525`)
  for (const d of debts) if (d.close && DEBT_TYPES[d.type].own) { const p = lastPaidProblem(d.lastPaidDate, plan.payoutDate); if (p) out.push(`${DEBT_TYPES[d.type].label}: ${p}`) }
  const { stageIssue } = calculateLoan(input)
  if (stageIssue) out.push(`ช่วงผ่อนที่ ${stageIssue.at + 1}: ${stageIssue.text}`)
  return out.filter(Boolean)
}
