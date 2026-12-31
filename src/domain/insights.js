// ตัวเลขสำหรับกราฟ คิดจากผลคำนวณชุดเดียวกับแผน ไม่มีสูตรการเงินใหม่ในไฟล์นี้
import { round2 } from './money.js'
import { buildSchedule, byYear } from './schedule.js'

/** เงินเดือนหนึ่งเดือนไปไหน ก่อนและหลังกู้ left ติดลบได้เมื่อไม่พอใช้ */
export function salaryPicture(r) {
  const other = round2(r.monthlyShare + r.otherDeductions)
  const row = (id, debt) => ({ id, debt, other, left: round2(r.salary - debt - other) })
  const rows = [...(r.debtBefore > 0 ? [row('before', r.debtBefore)] : []), row('after', r.debtAfter)]
  const scale = Math.max(r.salary, ...rows.map((x) => x.debt + x.other)) || 1
  return { rows, scale, gain: rows.length > 1 ? round2(rows[1].left - rows[0].left) : null }
}

/** ค่างวดแต่ละปี แยกดอกเบี้ยกับเงินต้น */
export function yearlySplit(r) {
  const rows = r.stageIssue ? null : buildSchedule(r.amount, r.stages, r.interestRate, r)
  return (rows ? byYear(rows) : []).map((y) => ({ ...y, interestShare: y.payment ? y.interest / y.payment : 0 }))
}

/** ผ่อนกี่ปี แลกอะไรกับอะไร */
export const termTradeOff = (terms) => ({
  monthly: terms.map((t) => ({ x: t.years, y: t.installment })),
  cost: terms.map((t) => ({ x: t.years, y: round2(t.totalInterest + t.premium) })),
})

/** จำนวนปีที่ค่างวดใกล้กับที่อยากจ่ายที่สุด */
export const yearsForPayment = (terms, want) => terms.reduce((a, b) => (Math.abs(b.installment - want) < Math.abs(a.installment - want) ? b : a)).years

/** ปีแรกและปีสุดท้ายที่ผ่านเกณฑ์เงินเดือนและอายุ ว่าง = ไม่มีปีไหนผ่าน */
export function allowedYears(terms) {
  const ok = terms.filter((t) => t.ok)
  return ok.length ? [ok[0].years, ok[ok.length - 1].years] : []
}

/** เส้นแกน 0 ถึงค่ากลม ๆ ที่ครอบค่าสูงสุด ไม่เกิน 4 ช่วง ไม่เหลือที่ว่างเกินจำเป็น */
export function axisTicks(max) {
  if (!(max > 0)) return [0, 1]
  const unit = 10 ** Math.floor(Math.log10(max / 4))
  const step = [1, 2, 2.5, 5, 10].map((k) => k * unit).find((s) => s * 4 >= max * (1 - 1e-9))
  return Array.from({ length: Math.ceil(max / step - 1e-9) + 1 }, (_, i) => i * step)
}
/** ค่าบนเส้นที่ตำแหน่ง x ใด ๆ (จำนวนงวดไม่ลงปีเต็มจะอยู่ระหว่างจุด) */
export function valueAt(points, x) {
  const i = points.findIndex((p) => p.x >= x)
  if (i <= 0) return points[i < 0 ? points.length - 1 : 0]?.y ?? 0
  const a = points[i - 1], b = points[i]
  return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x)
}
