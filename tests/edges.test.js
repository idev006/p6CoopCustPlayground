import { describe, expect, it } from 'vitest'
import { evaluateGates } from '../src/domain/gates.js'
import { calculateLoan } from '../src/domain/loan.js'
import { DEFAULT_POLICY } from '../src/domain/policy.js'
import { buildSchedule } from '../src/domain/schedule.js'
import { termOptions } from '../src/domain/solver.js'
import { pmt, roundUpTo } from '../src/domain/money.js'

const ctx = (member, plan) => ({
  member: { name: 'ก', gender: 'male', birthYear: 2530, salary: 60000, shares: 0, monthlyShare: 0, otherDeductions: 0, ...member }, debts: [],
  plan: { goal: 'lighter', amount: 50000, years: 2, payoutDate: '2026-12-20', ...plan }, policy: { ...DEFAULT_POLICY },
})
describe('ลองอัตราดอกเบี้ยเอง', () => {
  it('มีผลกับค่างวดและดอกเบี้ยของสัญญาใหม่ แต่ไม่กระทบเบี้ยและดอกเบี้ยปิดสัญญาเก่า', () => {
    const c = ctx({}, { amount: 1000000, years: 10 })
    c.debts = [{ id: 'o', type: 'own_ordinary', balance: 200000, monthly: 3000, lastPaidDate: '2026-11-30', close: true }]
    const at = (tryRate) => calculateLoan({ ...c, plan: { ...c.plan, tryRate } })
    const base = at(null), high = at(0.06)
    expect(high.interestRate).toBe(0.06)
    expect(high.installment).toBe(roundUpTo(pmt(0.06, 120, 1000000), 100))
    expect(high.totalInterest).toBeGreaterThan(base.totalInterest)
    expect([high.premium, high.closing[0].interest]).toEqual([base.premium, base.closing[0].interest])
    expect(at(0.05)).toEqual(base)
  })
})
describe('ปลายขอบที่ทีมตรวจพบ', () => {
  it('เงินเดือนเหลือ 20% พอดีถือว่าผ่าน', () => {
    const c = ctx({ salary: 10241, otherDeductions: 5992.8 }), r = calculateLoan(c)
    expect(r.slipLeft).toBe(2048.2)
    expect(evaluateGates(r, c).find((g) => g.id === 'salary').ok).toBe(true)
  })
  it('อายุเกินจนผ่อนปีไหนก็ไม่ได้ ตารางจำนวนปีต้องไม่บอกว่าผ่าน', () => {
    expect(termOptions(ctx({ birthYear: 2503 })).some((t) => t.ok)).toBe(false)
  })
  it('เศษสตางค์ไม่ทำให้มีงวดเกินจากที่เลือก และเงินต้นยังรวมครบ', () => {
    for (const [amount, n] of [[333657, 36], [411475, 28], [484881, 240]]) {
      const rows = buildSchedule(amount, roundUpTo(pmt(0.05, n, amount), 100), 0.05)
      expect(rows.length).toBe(n)
      expect(rows.at(-1).after).toBe(0)
      expect(+rows.reduce((t, r) => t + r.principal, 0).toFixed(2)).toBe(amount)
    }
  })
})
