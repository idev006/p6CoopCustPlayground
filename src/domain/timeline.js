// เส้นทางถึงวันหมดหนี้ สร้างจากตารางผ่อนชุดเดียวกับที่พิมพ์ จึงไม่มีตัวเลขแต่งขึ้น
import { yearBE } from './dates.js'
import { buildSchedule, installmentDate } from './schedule.js'

/** points[n] = สถานะหลังจ่ายงวดที่ n (0 = วันรับเงิน) marks = จุดน่าจดจำระหว่างทาง */
export function buildTimeline({ amount, stages, interestRate, payoutDate, dayBasis, firstInterest, birthYear }) {
  if (!payoutDate) return null
  const rows = buildSchedule(amount, stages, interestRate, { payoutDate, dayBasis, firstInterest })
  if (!rows?.length) return null
  const at = (no, balance) => {
    const date = no ? installmentDate(payoutDate, no) : payoutDate
    return { no, date, balance, left: balance / amount, age: yearBE(date) - birthYear }
  }
  const points = [at(0, amount), ...rows.map((r) => at(r.no, r.after))]
  const end = rows.length
  const marks = stages.slice(1).filter((s) => s.from <= end).map((s) => ({ no: s.from, kind: 'stage', amount: s.amount }))
  for (const [kind, left] of [['quarter', 0.75], ['half', 0.5]]) {
    const { no } = points.find((p) => p.left <= left)
    if (no < end) marks.push({ no, kind })
  }
  if (end > 24) marks.push({ no: end - 12, kind: 'lastYear' })
  marks.push({ no: end, kind: 'free' })
  const freed = stages[stages.length - 1].amount
  return { points, marks: marks.sort((a, b) => a.no - b.no), end, freed, freedYear: freed * 12 }
}
