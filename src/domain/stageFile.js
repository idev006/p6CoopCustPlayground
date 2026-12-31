// สรุปรายช่วงของแผนที่ค่างวดไม่เท่ากัน: ช่วงนี้จ่ายเดือนละเท่าไร ถึงเมื่อไร เหลือใช้เท่าไร และจบช่วงแล้วยังเป็นหนี้เท่าไร
import { round2 } from './money.js'
import { buildSchedule, installmentDate } from './schedule.js'

/** ค่างวดปัดขึ้น หนี้จึงอาจหมดก่อนครบงวดที่เลือก ช่วงที่แสดงต้องจบที่งวดสุดท้ายจริง (วงเงินว่างระหว่างพิมพ์ยังไม่มีงวดจริง คืนครบทุกช่วง) */
export const endedStages = (stages, actualMonths) => (actualMonths > 0 ? stages.filter((s) => s.from <= actualMonths).map((s) => (s.to > actualMonths ? { ...s, to: actualMonths, months: actualMonths - s.from + 1 } : s)) : stages)

/** คืน [] เมื่อผ่อนเท่ากันทุกงวด หรือช่วงที่กรอกยังใช้ไม่ได้ */
export function stageFile(r) {
  if (!(r.stages?.length > 1) || r.stageIssue) return []
  const rows = (r.interestRate != null && buildSchedule(r.amount, r.stages, r.interestRate, r)) || null
  const dated = !!r.payoutDate
  return endedStages(r.stages, r.actualMonths).map((s) => {
    const part = rows?.slice(s.from - 1, s.to) ?? []
    const more = r.peakInstallment - s.amount // ผลรวมคิดจากช่วงที่จ่ายมากที่สุด ช่วงที่จ่ายน้อยกว่าจึงเหลือมากกว่า
    const slipLeft = round2(r.slipLeft + more)
    return {
      ...s,
      start: dated ? installmentDate(r.payoutDate, s.from) : null,
      end: dated ? installmentDate(r.payoutDate, s.to) : null,
      interest: rows && round2(part.reduce((t, x) => t + x.interest, 0)),
      principal: rows && round2(part.reduce((t, x) => t + x.principal, 0)),
      after: rows && (part.at(-1)?.after ?? 0),
      slipLeft,
      slipLeftPct: r.salary > 0 ? (slipLeft / r.salary) * 100 : 0,
      pocketLeft: r.pocketLeft == null ? slipLeft : round2(r.pocketLeft + more),
      peak: s.amount === r.peakInstallment,
    }
  })
}
