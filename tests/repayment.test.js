import { describe, expect, it } from 'vitest'
import { calculateLoan } from '../src/domain/loan.js'
import { evaluateGates } from '../src/domain/gates.js'
import { describeMove, readBoard } from '../src/domain/game.js'
import { DEFAULT_POLICY } from '../src/domain/policy.js'
import { MAX_STAGES, splitLastStage } from '../src/domain/repayment.js'
import { buildSchedule } from '../src/domain/schedule.js'

const policy = { ...DEFAULT_POLICY }
const ctx = (plan = {}) => ({
  member: { gender: 'male', birthYear: 2530, salary: 60000, shares: 0, monthlyShare: 500, otherDeductions: 1000 },
  debts: [], policy, plan: { goal: 'lighter', amount: 1000000, years: 10, payoutDate: '2026-12-20', insuranceMode: 'full', steps: [], ...plan },
})
const calc = (plan) => calculateLoan(ctx(plan))

describe('ผ่อนหลายช่วง', () => {
  it('ไม่แบ่งช่วง ผลเท่าเดิมทุกค่า ทั้งแผนเก่าที่ไม่มี steps', () => {
    const r = calc()
    expect(r.stages).toEqual([{ from: 1, to: 120, months: 120, amount: 10700 }])
    expect(calc({ steps: undefined })).toEqual(r)
  })
  it('A1/P1, A2/P2 คงยอดตามที่กรอก ช่วงสุดท้ายปิดหนี้พอดีงวด', () => {
    const r = calc({ steps: [{ amount: 7000, months: 24 }, { amount: 10000, months: 36 }] })
    expect(r.stageIssue).toBeNull()
    expect(r.stages.map((s) => [s.from, s.to])).toEqual([[1, 24], [25, 60], [61, 120]])
    const rows = buildSchedule(1000000, r.stages, 0.05)
    expect(rows.slice(0, 24).every((x) => x.payment === 7000)).toBe(true)
    expect(rows.slice(24, 60).every((x) => x.payment === 10000)).toBe(true)
    expect(rows.at(-1).after).toBe(0)
    expect(rows.length).toBeLessThanOrEqual(120)
    expect(rows.length).toBeGreaterThan(117)
    expect(Math.round(rows.reduce((t, x) => t + x.principal, 0) * 100)).toBe(100000000)
    expect(r.totalInterest).toBeGreaterThan(calc().totalInterest)
  })
  it('จ่ายหนักก่อนเบาทีหลัง ดอกเบี้ยรวมน้อยลง', () => expect(calc({ steps: [{ amount: 15000, months: 24 }] }).totalInterest).toBeLessThan(calc().totalInterest))
  it('เกณฑ์เงินเดือนใช้ช่วงที่จ่ายมากที่สุด ไม่ใช่ช่วงแรก', () => {
    const r = calc({ steps: [{ amount: 5000, months: 60 }] })
    expect(r.installment).toBe(5000)
    expect(r.peakInstallment).toBeGreaterThan(10700)
    expect(r.slipLeft).toBe(60000 - r.peakInstallment - 1500)
    expect(readBoard(ctx({ steps: [{ amount: 5000, months: 60 }] })).mission.done).toBe(false)
  })
  it.each([
    ['ไม่พอดอกเบี้ย', [{ amount: 4166.67, months: 12 }], 0, 'ดอกเบี้ย'],
    ['งวดรวมเกิน', [{ amount: 9000, months: 60 }, { amount: 9000, months: 60 }], 1, 'งวดรวมเกิน'],
    ['หนี้หมดก่อน', [{ amount: 100000, months: 24 }], 0, 'หนี้หมดตั้งแต่งวดที่ 11'],
    ['ไม่กรอกงวด', [{ amount: 9000, months: null }], 0, 'อย่างน้อย 1 งวด'],
  ])('%s: บอกช่วงที่ผิด', (_, steps, at, text) => {
    const c = ctx({ steps }), r = calculateLoan(c)
    expect(r.stageIssue.at).toBe(at)
    expect(r.stageIssue.text).toContain(text)
    expect(evaluateGates(r, c).find((g) => g.id === 'stages').ok).toBe(false)
    expect(describeMove(ctx(), c).failed).toContain('ช่วงค่างวดใช้ได้จริง')
  })
  it('เพิ่มช่วงได้จนครบเพดาน และทุกครั้งใช้ได้จริง', () => {
    for (const [amount, years] of [[1000000, 20], [50000, 2], [4000000, 7]]) {
      let steps = []
      for (let i = 0; i < 8; i++) { const r = calc({ amount, years, steps }); expect(r.stageIssue).toBeNull(); steps = splitLastStage(r.stages, steps, amount, policy) }
      expect(steps.length).toBeLessThan(MAX_STAGES)
    }
  })
})

describe('เลือกจำนวนงวด', () => {
  it('ทุกงวดตั้งแต่ 24 ถึง 240 ไม่เพี้ยนจากเศษปี', () => { for (let n = 24; n <= 240; n++) expect(calc({ years: n / 12 }).months).toBe(n) })
  it('85 งวด ประกันและอายุคิด 8 ปีเต็ม', () => {
    const r = calc({ years: 85 / 12 })
    expect(r).toMatchObject({ months: 85, coverYears: 8, endAge: r.age + 8 })
    expect(r.premium).toBe(calc({ years: 8 }).premium)
  })
  it.each([[23, false], [24, true], [240, true], [241, false]])('%i งวด อยู่ในเกณฑ์ = %s', (n, ok) => {
    const c = ctx({ years: n / 12 }); c.policy = { ...policy, maxEndAge: 99 }
    expect(evaluateGates(calculateLoan(c), c).find((g) => g.id === 'age').ok).toBe(ok)
  })
})
