import { describe, expect, it } from 'vitest'
import { allowedYears, axisTicks, yearsForPayment, salaryPicture, termTradeOff, valueAt, yearlySplit, shorterOption } from '../src/domain/insights.js'
import { calculateLoan } from '../src/domain/loan.js'
import { DEFAULT_POLICY } from '../src/domain/policy.js'

const calc = (over = {}) => calculateLoan({
  member: { name: 'ก', gender: 'male', birthYear: 2530, salary: 40000, shares: 0, monthlyShare: 500, otherDeductions: 1500 },
  debts: [{ id: 'a', type: 'institution', lender: 'ธ', balance: 200000, monthly: 9000, close: true }, { id: 'b', type: 'institution', lender: 'รถ', balance: 300000, monthly: 7000, close: false }],
  plan: { amount: 500000, years: 10, payoutDate: '2026-12-20', goal: 'lighter', ...over }, policy: { ...DEFAULT_POLICY },
})
describe('กราฟ', () => {
  it('เงินเดือนทุกแท่งรวมได้เท่าเงินเดือน และรวมหนี้ที่ไม่ได้ปิด', () => {
    const r = calc(), p = salaryPicture(r)
    for (const x of p.rows) expect(x.debt + x.other + x.left).toBe(40000)
    expect(p.rows[0]).toMatchObject({ id: 'before', debt: 16000, left: 22000 })
    expect(p.rows[1].debt).toBe(r.installment + 7000)
    expect(p.gain).toBe(9000 - r.installment)
  })
  it('รายปีรวมกันเท่ายอดกู้และดอกเบี้ยรวม', () => {
    const r = calc(), y = yearlySplit(r), sum = (k) => +y.reduce((t, x) => t + x[k], 0).toFixed(2)
    expect(sum('principal')).toBe(500000)
    expect(sum('interest')).toBe(r.totalInterest)
    expect(y[0].interestShare).toBeGreaterThan(y.at(-1).interestShare)
  })
  it('ลากแท่งเงินเดือนได้จำนวนปีที่ค่างวดใกล้ที่สุด และรู้ช่วงที่ยังไม่ผ่าน', () => {
    const t = [[2, 900, false], [3, 600, true], [4, 500, true], [5, 450, false]].map(([years, installment, ok]) => ({ years, installment, ok }))
    expect([9999, 610, 540, 460, 0].map((w) => yearsForPayment(t, w))).toEqual([2, 3, 4, 5, 5])
    expect(allowedYears(t)).toEqual([3, 4])
    expect(allowedYears(t.map((x) => ({ ...x, ok: x.years === 5 })))).toEqual([5, 5])
    expect(allowedYears(t.map((x) => ({ ...x, ok: false })))).toEqual([])
    expect(allowedYears([])).toEqual([])
  })
  it('แกนครอบค่าสูงสุดเสมอ และอ่านค่าระหว่างจุดได้', () => {
    for (const m of [1, 37, 2800, 18100, 99999, 461307]) { const t = axisTicks(m); expect(t.at(-1)).toBeGreaterThanOrEqual(m); expect(t.at(-1)).toBeLessThan(m * 1.6); expect(t.length).toBeLessThanOrEqual(5) }
    const pts = [{ x: 2, y: 100 }, { x: 4, y: 200 }]
    expect([1, 2, 3, 4, 9].map((x) => valueAt(pts, x))).toEqual([100, 100, 150, 200, 200])
    expect(termTradeOff([{ years: 2, installment: 5, totalInterest: 1.1, premium: 2.2 }]).cost).toEqual([{ x: 2, y: 3.3 }])
  })
})

describe('ทางเลือกที่ผ่อนสั้นลง', () => {
  const t = (years, installment, totalInterest, ok = true) => ({ years, installment, totalInterest, ok })
  const r = { years: 15, installment: 100, totalInterest: 900, stages: [{}], stageIssue: null }
  it('เลือกปีที่ใกล้ 5 ปีก่อน และผ่านเกณฑ์เท่านั้น', () => {
    expect(shorterOption([t(9, 160, 500), t(10, 150, 600, false), t(14, 105, 850), t(16, 90, 950)], r)).toEqual({ years: 9, more: 60, save: 400 })
  })
  it('ไม่เสนอปีที่ทำให้จ่ายหนี้หนักกว่าเดิม ถ้าแผนตอนนี้เบากว่าเดิม', () => {
    const terms = [{ ...t(10, 150, 600), debtChange: 20 }, { ...t(12, 120, 700), debtChange: -5 }]
    expect(shorterOption(terms, { ...r, debtChange: -30 }).years).toBe(12)
    expect(shorterOption(terms, { ...r, debtChange: 5 }).years).toBe(10)
  })
  it('กราฟใช้ค่าจริงของแผนที่ไม่ลงปีเต็ม', () => {
    const terms = [t(8, 6500, 90), t(9, 6000, 100)], plan = { years: 100 / 12, installment: 6400, totalInterest: 95, premium: 0, stages: [{}], stageIssue: null }
    const g = termTradeOff(terms.map((x) => ({ ...x, premium: 0 })), plan)
    expect(valueAt(g.monthly, 100 / 12)).toBe(6400)
    expect(valueAt(g.cost, 100 / 12)).toBe(95)
  })
  it('ไม่มีปีที่สั้นกว่า หรือแบ่งช่วงอยู่ ไม่เสนอ', () => {
    expect(shorterOption([t(15, 100, 900), t(16, 90, 950)], r)).toBeNull()
    expect(shorterOption([t(10, 150, 600)], { ...r, stages: [{}, {}] })).toBeNull()
  })
})
