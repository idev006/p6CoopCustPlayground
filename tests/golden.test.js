// ชุดทดสอบเทียบกับตัวเลขจริงใน Excel (ตัดชื่อบุคคลออกแล้ว)
import { describe, expect, it } from 'vitest'
import { calculateLoan } from '../src/domain/loan.js'
import { DEFAULT_POLICY } from '../src/domain/policy.js'
import { buildJournal, buildTransfers } from '../src/domain/journal.js'
import { quotePremium } from '../src/domain/insurance.js'
import { pmt, roundUpTo, sum } from '../src/domain/money.js'
import { buildSchedule, byYear, installmentDate } from '../src/domain/schedule.js'
import { daysBetween, fiscalYearBE } from '../src/domain/dates.js'
import { smallestLoanFor, suggestPlan } from '../src/domain/solver.js'
import { transition, can } from '../src/domain/workflow.js'
import { applyChecks, buildChecklist } from '../src/domain/verification.js'

const premium = (capital, age, years, gender = 'male') => quotePremium({ capital, age, years, gender }).premium
const p15 = DEFAULT_POLICY
const p12 = { ...DEFAULT_POLICY, shareRate: 0.12 }

const caseA = {
  member: { name: 'A', gender: 'female', birthYear: 2516, salary: 52510, shares: 0, monthlyShare: 300, otherDeductions: 3188.08 },
  debts: [
    { id: 'c', type: 'other_coop', balance: 2619137.83, shareOffset: 783750, monthly: 40741.75, close: true },
    { id: 'b', type: 'institution', balance: 3655, monthly: 0, close: true },
  ],
  plan: { amount: 2400000, years: 7, payoutDate: '2026-10-15', goal: 'close' },
  policy: p15,
}

describe('ชีต "คำนวณ" (2.4 ล้าน, 7 ปี, หุ้น 15%)', () => {
  const r = calculateLoan(caseA)
  it('ค่างวด หุ้น ประกัน', () => {
    expect(r).toMatchObject({ installment: 34000, sharesToBuy: 360000, capital: 2040000, premium: 56671.2, age: 53, endAge: 60 })
  })
  it('เงินเหลือ และเงินเดือนคงเหลือ', () => {
    expect(r.netCash).toBe(144285.97)
    expect(r.slipLeft).toBe(15021.92)
    expect(r.slipLeftPct).toBeCloseTo(28.60773, 4)
    expect(r.debtChange).toBe(-6741.75)
  })
})

describe('ชีต "ลงบัญชี" (5 แสน, ปิดฉุกเฉิน)', () => {
  const r = calculateLoan({
    member: { gender: 'male', birthYear: 2540, salary: 20000, shares: 6000, monthlyShare: 300 },
    debts: [{ id: 'e', type: 'own_emergency', balance: 35595.86, monthly: 2000, lastPaidDate: '2026-06-30', close: true }],
    plan: { amount: 500000, years: 15, payoutDate: '2026-07-06', premiumOverride: 16635.52 }, policy: p12,
  })
  it('ยอดจ่ายสมาชิก', () => {
    expect(r.sharesToBuy).toBe(54000)
    expect(r.closing[0].interest).toBe(29.26)
    expect(r.netCash).toBe(393739.36)
    expect(r.installment).toBe(4000)
  })
  it('เดบิตเท่าเครดิต และยอดโอนเท่ายอดถอน', () => {
    const j = buildJournal(r)
    expect(j).toMatchObject({ cashIn: 516635.52, cashOut: 516635.52, balanced: true })
    expect(j.entries[1].debit[0][1]).toBe(410374.88)
    expect(buildTransfers(r, 'x')).toMatchObject({ total: 410374.88, matchesBank: true })
  })
})

describe('ชีต "แบบใหม่หมด (2)" (3.4 แสน, 15 ปี)', () => {
  const input = {
    member: { gender: 'male', birthYear: 2537, salary: 15800, shares: 25200, monthlyShare: 300, otherDeductions: 1583.14, existingInsurance: 182400 },
    debts: [{ id: 'o', type: 'own_ordinary', balance: 193990.58, monthly: 3000, lastPaidDate: '2026-05-31', close: true }],
    plan: { amount: 340000, years: 15, payoutDate: '2026-06-26' }, policy: p12,
  }
  it('ตรงกับใบคำนวณ', () => {
    const r = calculateLoan(input)
    expect(r).toMatchObject({ installment: 2700, sharesToBuy: 15600, capital: 324400, premium: 11354, slipLeft: 11216.86, endAge: 47 })
    expect(r.closing[0].interest).toBe(690.93)
  })
  it('ทำประกันเพิ่มเฉพาะส่วนต่าง', () => {
    const r = calculateLoan({ ...input, plan: { ...input.plan, insuranceMode: 'topup' } })
    expect(r).toMatchObject({ insuredCapital: 142000, premium: 4970 })
  })
})

describe('ชีต "คำนวณ ภ.6" (5 แสน, อายุ 60)', () => {
  it('เงินเหลือหลังปิดหนี้', () => {
    const r = calculateLoan({
      member: { gender: 'male', birthYear: 2509, salary: 31880, shares: 0, monthlyShare: 500 },
      debts: [{ id: 'c', type: 'other_coop', balance: 168507.64, close: true }],
      plan: { amount: 500000, years: 7, payoutDate: '2026-06-15' }, policy: p12,
    })
    expect(r).toMatchObject({ installment: 7100, premium: 47564, netCash: 223928.36, endAge: 67, slipLeft: 24280 })
  })
  it.each([[5, 9500, 34509.2], [6, 8100, 42636], [7, 7100, 47564], [8, 6400, 55981.2]])('%i ปี', (y, inst, prem) => {
    expect(roundUpTo(pmt(0.05, y * 12, 500000))).toBe(inst)
    expect(premium(440000, 60, y)).toBe(prem)
  })
})

describe('ใบเสนอเบี้ยสหประกันชีวิต', () => {
  it.each([[1360000, 32, 15, 47600], [1275000, 32, 15, 44625], [182400, 32, 7, 2697.7], [289200, 32, 13, 8519.83], [446000, 29, 15, 13344.32]])(
    'ทุน %i อายุ %i %i ปี', (c, a, y, p) => expect(premium(c, a, y)).toBe(p))
})

describe('ตารางเบี้ย 874', () => {
  it('ตรงกับตัวอย่างในเครื่องคำนวณเบี้ย', () => expect(premium(1000000, 35, 10)).toBe(25660))
  it('ทุนที่ใช้จริงในชีต "ลงบัญชี" คือ 556,000 ไม่ใช่ 446,000', () => {
    expect(premium(556000, 29, 15)).toBe(16635.52)
    expect(premium(446000, 29, 15)).toBe(13344.32)
  })
  it('เตือนเมื่ออยู่นอกตาราง', () => {
    const note = (o) => quotePremium({ gender: 'male', age: 40, years: 10, capital: 500000, ...o }).note
    expect(note({})).toBe('')
    expect(note({ gender: null })).toContain('เพศ')
    expect(note({ age: 24 })).toContain('25–70')
    expect(note({ age: 60, years: 15 })).toBe('')
    expect(note({ age: 60, years: 16 })).toContain('2–15')
    expect(note({ capital: 90000 })).toContain('100,000')
    expect(note({ capital: 3000001 })).toContain('3,000,000')
  })
})

describe('ตัวช่วยหาแผน', () => {
  it('วงเงินน้อยสุดที่ปิดหนี้พอ', () => {
    const a = smallestLoanFor(caseA)
    const net = (amount) => calculateLoan({ ...caseA, plan: { ...caseA.plan, amount } }).netCash
    expect(net(a)).toBeGreaterThanOrEqual(0)
    expect(net(a - 10000)).toBeLessThan(0)
  })
  it('จบเร็วสุดต้องยังผ่านเกณฑ์เงินเดือน', () => {
    const s = suggestPlan(caseA, 'cheap')
    const r = calculateLoan({ ...caseA, plan: { ...caseA.plan, ...s } })
    expect(r.slipLeftPct).toBeGreaterThanOrEqual(p15.minSalaryLeftPct)
  })
  it('บอกว่าไม่มีคำตอบเมื่อหนี้เกินวงเงินสูงสุด', () => {
    expect(smallestLoanFor({ ...caseA, policy: { ...p15, maxLoan: 1000000 } })).toBeNull()
  })
})

describe('workflow และการตรวจ', () => {
  const staff = { role: 'staff', name: 's' }
  it('ข้ามขั้นไม่ได้', () => {
    expect(() => transition({ status: 'submitted', history: [] }, 'record', staff, 't')).toThrow()
    expect(can('verify', 'reviewing', 'customer')).toBe(false)
    expect(can('record', 'recorded', 'staff')).toBe(false)
  })
  it('ค่าที่ยืนยันไม่แก้ต้นฉบับ และมีผลต่อการคำนวณ', () => {
    const list = buildChecklist(caseA)
    const checks = Object.fromEntries(list.map((i) => [i.id, { done: true, value: i.value }]))
    checks['debt.b.balance'].value = 5000
    const out = applyChecks(caseA, checks)
    expect(caseA.debts[1].balance).toBe(3655)
    expect(calculateLoan(out).netCash).toBe(142940.97)
  })
})

it('วันที่และปีบัญชี', () => {
  expect(daysBetween('2026-05-31', '2026-06-26')).toBe(26)
  expect(fiscalYearBE('2026-10-01')).toBe(2570)
  expect(fiscalYearBE('2026-07-06')).toBe(2569)
})

describe('ตารางผ่อน เทียบกับภาพเครื่องคำนวณสินเชื่อใน Excel (340,000 งวดละ 2,700)', () => {
  const rows = buildSchedule(340000, 2700, 0.05)
  it.each([
    [1, 340000, 1416.67, 1283.33, '2026-07-31'], [2, 338716.67, 1411.32, 1288.68, '2026-08-31'], [3, 337427.99, 1405.95, 1294.05, '2026-09-30'], [4, 336133.94, 1400.56, 1299.44, '2026-10-31'],
    [79, 222006.3, 925.03, 1774.97, '2033-01-31'], [80, 220231.33, 917.63, 1782.37, '2033-02-28'], [88, 205762.69, 857.34, 1842.66, '2033-10-31'],
  ])('งวดที่ %i', (no, before, interest, principal, date) => {
    expect(rows[no - 1]).toMatchObject({ no, before, interest, principal, payment: 2700 })
    expect(installmentDate('2026-06-26', no)).toBe(date)
  })
  it('จ่ายครบพอดี และยอดรายปีรวมเท่ารายงวด', () => {
    const last = rows[rows.length - 1]
    expect(last.after).toBe(0)
    expect(last.payment).toBeLessThanOrEqual(2700)
    expect(rows.length).toBeLessThanOrEqual(180)
    expect(sum(rows, (r) => r.principal)).toBe(340000)
    expect(sum(byYear(rows), (r) => r.payment)).toBe(sum(rows, (r) => r.payment))
  })
  it('ค่างวดไม่พอดอกเบี้ย คืน null', () => expect(buildSchedule(1000000, 4000, 0.05)).toBeNull())
})

it('ที่มาของเบี้ย ตรงกับใบเสนอของสหประกันชีวิต', () => {
  expect(quotePremium({ gender: 'male', age: 32, years: 15, capital: 1275000 })).toMatchObject({ gross: 55781.25, discount: 11156.25, premium: 44625 })
  expect(quotePremium({ gender: 'male', age: 35, years: 10, capital: 1000000 })).toMatchObject({ grossRate: 32.07, rate: 25.66, gross: 32070, discount: 6410, premium: 25660 })
})
