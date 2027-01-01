import { describe, expect, it } from 'vitest'
import { levelPay, monthsForBudget, newQuick, quickQuote } from '../src/application/quickQuote.js'
import { calculateLoan } from '../src/domain/loan.js'
import { DEFAULT_POLICY as policy } from '../src/domain/policy.js'
import { lastPayText } from '../src/ui/format.js'

const env = { policy, today: '2026-12-31', payoutDate: '2027-01-14' }
const ask = (over = {}) => quickQuote({ ...newQuick(), ...over }, env)

describe('ถามเร็ว', () => {
  it('ใส่แค่ยอดกู้กับจำนวนงวด รู้ค่างวดและรายการหัก แต่ไม่เดาเบี้ยประกัน', () => {
    const { result: r, known } = ask({ amount: 500000, months: 120 })
    expect(known).toBe(false)
    expect(r).toMatchObject({ months: 120, installment: 5400, sharesToBuy: 75000, premium: 0, netCash: 425000 })
  })
  it('รู้ปีเกิดกับเพศแล้ว ตัวเลขเท่ากับหน้าลองเล่นทุกบาท', () => {
    const { result: r } = ask({ birthYear: 2530, gender: 'male', shares: 20000, payoff: 100000 })
    const full = calculateLoan({ policy, member: { name: 'ก', birthYear: 2530, gender: 'male', shares: 20000, salary: 40000, monthlyShare: 500 }, debts: [{ id: 'a', type: 'institution', lender: 'ข', balance: 100000, monthly: 3000, close: true }], plan: { amount: 500000, years: 10, payoutDate: env.payoutDate, insuranceMode: 'full', steps: [] } })
    for (const k of ['installment', 'premium', 'sharesToBuy', 'externalPayoff', 'netCash', 'totalInterest', 'lastPayment']) expect(r[k]).toBe(full[k])
    expect(r.netCash).toBeCloseTo(500000 - 100000 - 55000 - r.premium, 2)
  })
  it('รู้เงินที่ผ่อนไหว ได้จำนวนงวดสั้นที่สุดที่ไม่เกินนั้น', () => {
    for (const [amount, budget] of [[500000, 6000], [1200000, 15000], [80000, 1000]]) {
      const n = monthsForBudget(amount, budget, policy, 240)
      expect(levelPay(amount, n, policy)).toBeLessThanOrEqual(budget)
      if (n > 24) expect(levelPay(amount, n - 1, policy)).toBeGreaterThan(budget)
      expect(ask({ amount, by: 'budget', budget }).result.installment).toBe(levelPay(amount, n, policy))
    }
  })
  it('ผ่อนไหวน้อยไป บอกยอดที่พอจริง ใส่ยอดนั้นแล้วได้แผนเดียวกันและไม่มีงวดไหนเกิน', () => {
    for (const amount of [500000, 1000000, 2000000]) for (const more of [{}, { birthYear: 2513, gender: 'male' }]) {
      const low = ask({ amount, by: 'budget', budget: 1000, ...more })
      expect(low.overBudget).toBe(true)
      const again = ask({ amount, by: 'budget', budget: low.need, ...more })
      expect(again).toMatchObject({ overBudget: false, need: null, result: { months: low.result.months, installment: low.result.installment } })
      expect(Math.max(again.result.installment, again.result.lastPayment)).toBeLessThanOrEqual(low.need)
      expect(ask({ amount, by: 'budget', budget: low.need - 100, ...more }).overBudget).toBe(true)
    }
    // กู้ 1,000,000: 6,600 ผ่อนได้ 240 งวด แต่งวดสุดท้าย 12,696 จึงต้อง 6,700
    expect(ask({ amount: 1000000, by: 'budget', budget: 6600 }).need).toBe(6700)
    expect(ask({ by: 'budget', budget: null })).toMatchObject({ overBudget: true })
  })
  it('อายุจำกัดจำนวนงวด และบอกเมื่อเกินเกณฑ์', () => {
    expect(ask({ birthYear: 2508, gender: 'male' })).toMatchObject({ max: 60, overAge: true, tooOld: false })
    expect(ask({ birthYear: 2504, gender: 'male' }).tooOld).toBe(true)
    expect(ask({ birthYear: 1987 })).toMatchObject({ known: false, yearError: expect.stringContaining('2530') })
    expect(ask({ birthYear: 2508, gender: 'male' }).options.every((o) => o.endAge <= policy.maxEndAge)).toBe(true)
  })
  it('ช่องว่างไม่ทำให้พัง', () => {
    const { result: r } = ask({ amount: null, months: null, shares: null })
    expect([r.installment, r.netCash, r.totalInterest].every(Number.isFinite)).toBe(true)
  })
  it('คำตอบไม่เกินอายุที่ผ่อนได้ แม้ถามเกิน และบอกว่าเกิน', () => {
    const q = ask({ birthYear: 2511, gender: 'male', months: 120 })
    expect(q).toMatchObject({ max: 96, overAge: true, result: { months: 96, installment: 6400 } })
    expect(q.result.endAge).toBeLessThanOrEqual(policy.maxEndAge)
    expect(ask({ birthYear: 2511, gender: 'male', months: 96 }).overAge).toBe(false)
  })
  it('ผ่อนไหวเดือนละเท่าไร ทุกงวดรวมงวดสุดท้ายไม่เกินนั้น', () => {
    for (const [amount, budget] of [[620000, 5000], [1000000, 8000], [3447000, 28000], [4000000, 27000], [50000, 500]]) {
      const { result: r, overBudget } = ask({ amount, by: 'budget', budget })
      expect(overBudget).toBe(false)
      expect(Math.max(r.installment, r.lastPayment)).toBeLessThanOrEqual(budget)
    }
    expect(ask({ amount: 620000, by: 'budget', budget: 5000 }).result.months).toBe(176)
  })
  it('อายุจำกัดจนงวดสุดท้ายเกินงบ บอกว่าไม่พอและคิดที่ยอดที่พอจริง', () => {
    let seen = 0
    for (let amount = 500000; amount <= 3000000; amount += 10000) {
      const budget = levelPay(amount, 120, policy)
      const { result: r, overBudget, need } = ask({ amount, by: 'budget', budget, birthYear: 2513, gender: 'male' })
      expect(r.months).toBeLessThanOrEqual(120)
      expect(Math.max(r.installment, r.lastPayment)).toBeLessThanOrEqual(overBudget ? need : budget)
      if (overBudget) { seen++; expect(need).toBeGreaterThan(budget) }
      const plain = ask({ amount, months: 120, birthYear: 2513, gender: 'male' }).result
      if (plain.lastPayment > plain.installment * 1.2) expect(lastPayText(plain)).toContain('รายวัน')
    }
    expect(seen).toBeGreaterThan(0)
  })
})
