import { describe, expect, it } from 'vitest'
import { calculateLoan } from '../src/domain/loan.js'
import { DEFAULT_POLICY } from '../src/domain/policy.js'
import { yearlySplit } from '../src/domain/insights.js'
import { buildSchedule, totalOf } from '../src/domain/schedule.js'

// ค่าคาดหวังคำนวณแยกด้วย Python จากปฏิทินจริง
const ctx = (plan, policy) => ({
  member: { gender: 'male', birthYear: 2530, salary: 60000, shares: 0, monthlyShare: 500, otherDeductions: 1000 }, debts: [], policy: { ...DEFAULT_POLICY, ...policy },
  plan: { goal: 'lighter', amount: 1700000, years: 10, payoutDate: '2027-12-20', insuranceMode: 'full', steps: [], ...plan },
})
const of = (plan, policy) => { const r = calculateLoan(ctx(plan, policy)); return { r, rows: buildSchedule(r.amount, r.stages, r.interestRate, r) } }

describe('ดอกเบี้ยรายวัน', () => {
  it('นับวันจริงทุกงวด งวดแรกจากวันรับเงิน ก.พ. ปีอธิกสุรทิน 29 วัน', () => {
    const { rows } = of()
    expect(rows.slice(0, 4).map((x) => x.days)).toEqual([42, 29, 31, 30])
    expect(rows[0].interest).toBe(9780.82) // 1,700,000 x 5% x 42 / 365
    expect(rows[1].interest).toBe(Math.round(((rows[0].after * 0.05 * 29) / 365) * 100) / 100)
  })
  it('ค่างวดยังตรงกับ Excel (PMT ปัดขึ้นหลักร้อย) และจบในงวดที่เลือกเสมอ', () => {
    for (const payoutDate of ['2027-01-01', '2027-06-15', '2027-12-31']) for (const years of [2, 10, 20]) {
      const { r, rows } = of({ payoutDate, years }), t = totalOf(rows)
      expect(r.installment).toBe({ 2: 74600, 10: 18100, 20: 11300 }[years])
      expect(rows.length).toBeLessThanOrEqual(years * 12)
      expect(t.principal).toBe(1700000)
      expect(t.interest).toBe(r.totalInterest)
      expect(rows.at(-1)).toMatchObject({ after: 0, accrued: 0, payment: r.lastPayment })
    }
  })
  it('งวดแรกยาวจนค่างวดไม่พอดอกเบี้ย ค้างไว้งวดถัดไป เงินต้นไม่เพิ่ม', () => {
    const { rows } = of({ years: 20, payoutDate: '2027-12-01' })
    expect(rows[0]).toMatchObject({ days: 61, principal: 0, payment: 11300, after: 1700000 })
    expect(rows[0].accrued).toBe(2905.48)
    expect(rows[1].principal).toBe(1641.1)
  })
  it('สัญญาที่บันทึกก่อนเปลี่ยนวิธี (ไม่มี dayBasis) ยังพิมพ์ตารางเดิม', () => {
    expect(buildSchedule(340000, 2700, 0.05)[0]).toMatchObject({ days: null, interest: 1416.67 })
  })
  it('เก็บดอกเบี้ยช่วงแรกแยก: งวดแรกนับจากสิ้นเดือน ค่างวดและเงินที่ได้เท่าเดิม', () => {
    const together = of().r, { r, rows } = of({}, { firstInterest: 'separate' })
    expect(r).toMatchObject({ openingDays: 11, openingInterest: 2561.64, installment: together.installment, netCash: together.netCash })
    expect(rows[0]).toMatchObject({ days: 31, interest: 7219.18 })
    expect(r.lastPayment).toBeLessThan(together.lastPayment)
    expect(totalOf(rows, r.openingInterest).interest).toBe(r.totalInterest)
    expect(yearlySplit(r).reduce((t, y) => t + Math.round(y.interest * 100), 0)).toBe(Math.round(r.totalInterest * 100))
  })
  it('รับเงินวันสิ้นเดือน สองแบบต้องเท่ากัน และระเบียบเดิมที่ไม่มีค่านี้ = รวมในงวดแรก', () => {
    const pay = { payoutDate: '2027-12-31' }
    expect(of(pay, { firstInterest: 'separate' }).rows).toEqual(of(pay).rows)
    expect(of(pay, { firstInterest: 'separate' }).r.openingInterest).toBe(0)
    expect(of({}, { firstInterest: undefined }).rows).toEqual(of().rows)
  })
})
