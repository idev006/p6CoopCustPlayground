import { describe, expect, it } from 'vitest'
import { calculateLoan } from '../src/domain/loan.js'
import { evaluateGates } from '../src/domain/gates.js'
import { describeMove, readBoard } from '../src/domain/game.js'
import { DEFAULT_POLICY } from '../src/domain/policy.js'
import { MAX_STAGES, roundPlan, splitLastStage } from '../src/domain/repayment.js'
import { readBoard } from '../src/domain/game.js'
import { round2 } from '../src/domain/money.js'
import { suggestPlan } from '../src/domain/solver.js'
import { stageFile } from '../src/domain/stageFile.js'
import { buildSchedule, totalOf } from '../src/domain/schedule.js'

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
    ['ไม่พอดอกเบี้ย', [{ amount: 4100, months: 12 }], 0, 'ดอกเบี้ย'],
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

describe('ปัดสตางค์แบบ Excel', () => {
  it('ครึ่งสตางค์ปัดขึ้นทุกครั้ง', () => {
    expect(round2((34.8 * 0.05) / 12)).toBe(0.15)
    expect([round2(1.005), round2(-1.005), round2(0.1449), round2(null), Object.is(round2(-0), 0) || round2(-0) === 0]).toEqual([1.01, -1.01, 0.14, 0, true])
    // ยอด 120, 360, 600 … สตางค์ ดอกเบี้ย 5%/12 ลงครึ่งสตางค์พอดีทุกยอด
    for (let k = 0; k < 200000; k += 7) expect(round2((((240 * k + 120) / 100) * 0.05) / 12)).toBe((k + 1) / 100)
  })
})

describe('คงยอดช่วงสุดท้ายที่กำหนดเอง', () => {
  const steps = [{ amount: 5000, months: 36 }, { amount: 7000, months: 24 }]
  it.each([[500000, 90, 7828.8], [700000, 125, 6178.02], [800000, 145, 1701.07], [1000000, 189, 6283.5]])('กู้ %i: 5,000/7,000/9,000 หมดงวดที่ %i', (amount, months, lastPayment) => {
    const r = calc({ amount, steps, lastAmount: 9000 })
    expect(r).toMatchObject({ stageIssue: null, months, actualMonths: months, lastPayment, peakInstallment: 9000, coverYears: Math.ceil(months / 12) })
    expect(r.stages.at(-1)).toEqual({ from: 61, to: months, months: months - 60, amount: 9000 })
    expect(calc({ amount, steps, lastAmount: 9000, years: 3 })).toEqual(r) // จำนวนงวดเดิมไม่มีผล
  })
  it.each([[300000, 9000, 1, 'หนี้หมดตั้งแต่'], [1200000, 9000, 0, 'ดอกเบี้ย'], [700000, 0, 2, 'ดอกเบี้ย'], [700000, 2200, 2, 'เกิน 600 งวด']])('กู้ %i คงยอด %i บอกช่วงที่ผิด', (amount, lastAmount, at, text) => {
    const { stageIssue } = calc({ amount, steps, lastAmount })
    expect(stageIssue.at).toBe(at); expect(stageIssue.text).toContain(text)
  })
  it('ผ่อนนานเกินเกณฑ์ ใช้คำนวณได้แต่ไม่ผ่านเกณฑ์งวด', () => {
    const c = ctx({ amount: 1000000, steps, lastAmount: 5000 }), r = calculateLoan(c)
    expect(r.months).toBeGreaterThan(240)
    expect(evaluateGates(r, c).find((g) => g.id === 'age')).toMatchObject({ ok: false, fix: 'เพิ่มค่างวดช่วงสุดท้าย' })
  })
  it('กู้แค่พอดี คงยอดทุกช่วงและเงินพอ', () => {
    const c = ctx({ steps, lastAmount: 9000, goal: 'cash', wantCash: 300000 }), s = suggestPlan(c, 'fit')
    const r = calculateLoan({ ...c, plan: { ...c.plan, ...s } })
    expect(r.netCash).toBeGreaterThanOrEqual(300000)
    expect(r.months).toBe(Math.round(s.years * 12))
  })
  it.each([[9000], [null]])('กู้แค่พอดี ไม่เสนอวงเงินที่ช่วงค่างวดผ่อนไม่ไหว (ช่วงสุดท้าย %s)', (lastAmount) => {
    const s = suggestPlan(ctx({ steps, lastAmount, goal: 'cash', wantCash: 1500000 }), 'fit')
    expect(s.issue).toMatchObject({ at: 0 }); expect(s.years).toBeUndefined()
  })
  it('ภารกิจเงินก้อน: วงเงินที่พอดีคิดจากช่วงผ่อนจริง กู้เกินหนึ่งขั้นไม่นับว่าสำเร็จ', () => {
    const c = ctx({ steps, lastAmount: 9000, goal: 'cash', wantCash: 300000 }), s = suggestPlan(c, 'fit')
    const at = (amount) => readBoard({ ...c, plan: { ...c.plan, amount } }).mission.done
    expect([at(s.amount), at(s.amount + 10000)]).toEqual([true, false])
  })
  it('ค่างวดที่ลูกค้าพิมพ์เองปัดขึ้นเต็มหลักร้อยทุกช่วง', () => {
    const odd = calc({ amount: 700000, steps: [{ amount: 4950, months: 36 }, { amount: 6901, months: 24 }], lastAmount: 8999.5 })
    expect(odd.stages.map((s) => s.amount)).toEqual([5000, 7000, 9000])
    expect(roundPlan({ steps: [{ amount: 4950, months: 36 }], lastAmount: 8999.5 }, policy)).toMatchObject({ steps: [{ amount: 5000 }], lastAmount: 9000 })
  })
  it('ตารางผ่อน: ค่างวด = ดอกเบี้ย + เงินต้น ทุกแถว และผลรวมเงินต้นเท่าวงเงิน', () => {
    const rows = buildSchedule(700000, calc({ amount: 700000, steps, lastAmount: 9000 }).stages, 0.05), t = totalOf(rows)
    expect(rows.every((r) => round2(r.interest + r.principal) === r.payment)).toBe(true)
    expect(t).toEqual({ principal: 700000, interest: 228285.9, payment: 928285.9 })
  })
  it('ผ่อนเท่ากันทุกงวด ไม่สนยอดที่ค้างไว้', () => expect(calc({ lastAmount: 9000 })).toEqual(calc()))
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

describe('สรุปรายช่วง', () => {
  it('เท่ากันทุกงวดหรือช่วงใช้ไม่ได้ ไม่มีตาราง', () => {
    expect(stageFile(calc())).toEqual([])
    expect(stageFile(calc({ steps: [{ amount: 100, months: 12 }] }))).toEqual([])
  })
  it('ยอดรวมทุกช่วงตรงกับแผน และเงินเหลือคิดตามค่างวดของช่วงนั้น', () => {
    const r = calc({ steps: [{ amount: 7000, months: 36 }, { amount: 10000, months: 24 }] }), f = stageFile(r)
    const rows = buildSchedule(r.amount, r.stages, r.interestRate, r)
    expect(f.map((s) => [s.from, s.to])).toEqual([[1, 36], [37, 60], [61, 120]])
    expect(f.map((s) => s.after)).toEqual([rows[35].after, rows[59].after, 0])
    expect(round2(f.reduce((t, s) => t + s.principal, 0))).toBe(1000000)
    expect(round2(f.reduce((t, s) => t + s.interest, r.openingInterest))).toBe(r.totalInterest)
    expect(f[0]).toMatchObject({ start: '2027-01-31', end: '2029-12-31', slipLeft: 60000 - 500 - 1000 - 7000 })
    expect(f.find((s) => s.peak).slipLeft).toBe(r.slipLeft)
  })
  it('ช่วงหลังจ่ายน้อยลงได้', () => {
    const f = stageFile(calc({ steps: [{ amount: 20000, months: 36 }] }))
    expect(f[1].amount).toBeLessThan(20000)
    expect(f[1].pocketLeft).toBeGreaterThan(f[0].pocketLeft)
  })
})
