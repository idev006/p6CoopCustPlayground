import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
vi.hoisted(() => { const m = new Map(); const localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; globalThis.window ??= { localStorage, addEventListener() {} }; globalThis.localStorage ??= localStorage })
import { createLoanRequestService } from '../src/application/loanRequests.js'
import { birthYearError } from '../src/application/profileQuestions.js'
import { newQuick, quickParts, quickQuote } from '../src/application/quickQuote.js'
import { evaluateGates } from '../src/domain/gates.js'
import { calculateLoan, deductionsOf } from '../src/domain/loan.js'
import { DEFAULT_POLICY as policy } from '../src/domain/policy.js'
import { buildSchedule } from '../src/domain/schedule.js'
import { stageFile } from '../src/domain/stageFile.js'
import { useDraft } from '../src/stores/draft.js'

const today = '2026-12-31'
const ctx = (plan = {}, member = {}, debts = []) => ({
  policy, debts,
  member: { name: 'ทดสอบ สมมติ', phone: '0800000000', gender: 'male', birthYear: 2530, salary: 45000, shares: 0, monthlyShare: 300, otherDeductions: 0, existingInsurance: 0, ...member },
  plan: { goal: 'lighter', amount: 300000, years: 10, payoutDate: '2027-01-14', insuranceMode: 'full', steps: [], lastAmount: null, tryRate: null, ...plan },
})
const customer = { role: 'customer', name: 'ทดสอบ สมมติ' }
const service = () => {
  const rows = []
  const requests = { list: async () => rows, get: async (id) => rows.find((r) => r.id === id) ?? null, put: async (r) => { const i = rows.findIndex((x) => x.id === r.id); if (i < 0) rows.push(r); else rows[i] = r; return r } }
  return createLoanRequestService({ requests, coreSystem: {}, clock: { today: () => today, now: () => `${today}T09:00:00` } })
}
const falling = { steps: [{ amount: 9000, months: 12 }, { amount: 5000, months: 12 }, { amount: 3000, months: 12 }] }

describe('วงเงินว่างหรือต่ำกว่าเกณฑ์', () => {
  it('วงเงินปกติส่งได้', async () => expect((await service().submit(ctx(), customer)).status).toBe('submitted'))
  it.each([[null], [0], [policy.minLoan - 1]])('วงเงิน %s ส่งคำขอไม่ได้', async (amount) => {
    await expect(service().submit(ctx({ amount }), customer)).rejects.toThrow()
  })
  it('วงเงินว่าง ต้องไม่บอกว่าผ่านครบทุกข้อ', () => {
    const c = ctx({ amount: null })
    expect(evaluateGates(calculateLoan(c), c).every((g) => g.ok)).toBe(false)
  })
})

describe('วันที่อยากได้เงิน', () => {
  it('พิมพ์ปี พ.ศ. ในช่องวันที่ (2570 = พ.ศ. 3113) ส่งคำขอไม่ได้', async () => {
    await expect(service().submit(ctx({ payoutDate: '2570-01-20' }), customer)).rejects.toThrow()
  })
})

describe('ผ่อนหลายช่วงแบบจ่ายน้อยลง', () => {
  it('ทุกช่วงต่อกันไม่มีช่องว่าง หนี้คงเหลือตรงกับตาราง และเงินต้นรวมเท่าวงเงิน', () => {
    const r = calculateLoan(ctx(falling)), rows = buildSchedule(r.amount, r.stages, r.interestRate, r), list = stageFile(r)
    expect(r.stageIssue).toBeNull()
    expect(list.map((s) => s.from)).toEqual([1, 13, 25, 37])
    for (const s of list.slice(0, -1)) expect(s.after).toBe(rows[s.to - 1].after)
    expect(rows.slice(0, 36).map((x) => x.payment)).toEqual([...Array(12).fill(9000), ...Array(12).fill(5000), ...Array(12).fill(3000)])
    expect(rows.reduce((t, x) => t + x.principal, 0)).toBeCloseTo(300000, 2)
    expect(r.peakInstallment).toBe(9000)
  })
  it('คงยอดช่วงสุดท้าย: จำนวนงวดที่บอกเท่ากับจำนวนแถวในตาราง', () => {
    const r = calculateLoan(ctx({ steps: [{ amount: 9000, months: 24 }], lastAmount: 2000 }))
    expect(buildSchedule(r.amount, r.stages, r.interestRate, r)).toHaveLength(r.months)
    expect(stageFile(r).at(-1).to).toBe(r.months)
  })
  it('วันจบช่วงสุดท้ายในสรุป ตรงกับงวดสุดท้ายในตารางผ่อน', () => {
    // 9,000 x 24 แล้ว 1,400: ค่างวดปัดขึ้นทำให้หนี้หมดงวดที่ 115 ไม่ใช่ 120 งวดแรก ก.พ. 2570 งวดที่ 115 คือ ส.ค. 2579
    const r = calculateLoan(ctx({ steps: [{ amount: 9000, months: 24 }] }))
    expect(buildSchedule(r.amount, r.stages, r.interestRate, r)).toHaveLength(115)
    expect(stageFile(r).at(-1).end).toBe('2036-08-31')
  })
})

describe('ข้อมูลของฉัน', () => {
  it('ปีเกิดต้องเป็นปีเต็ม', () => {
    expect(birthYearError(2530, today, policy)).toBe('')
    expect(birthYearError(2530.5, today, policy)).not.toBe('')
  })
  it('แยกรายการหักแล้วรวมกลับ เงินเดือนเหลือเท่าเดิม', () => {
    const split = { otherDeductions: 9999, deductions: { tax: 650, gpf: 1200, funeral: null, other: 1000 } }
    expect(deductionsOf(split)).toBe(2850)
    expect(calculateLoan(ctx({}, split)).slipLeft).toBe(calculateLoan(ctx({}, { otherDeductions: 2850 })).slipLeft)
  })
  it('ข้อมูลจากหน้าถามเร็วติดไปคำนวณต่อ ได้เงินเท่าเดิม', () => {
    const q = { ...newQuick(), amount: 800000, months: 85, birthYear: 2530, gender: 'female', shares: 50000, payoff: 200000 }
    const { result } = quickQuote(q, { policy, today, payoutDate: '2027-01-14' }), p = quickParts(q, 85)
    const next = calculateLoan(ctx(p.plan, p.member, p.debts))
    expect([next.months, next.installment, next.netCash]).toEqual([85, result.installment, result.netCash])
    expect(next.sharesToBuy).toBe(800000 * 0.15 - 50000)
  })
})

describe('ร่างของลูกค้า', () => {
  let d
  beforeEach(() => { setActivePinia(createPinia()); d = useDraft() })
  it('หนี้ สอ.ภ.6 ที่ไม่มีวันชำระล่าสุด ต้องเตือน เพราะดอกเบี้ยปิดสัญญาจะกลายเป็น 0', () => {
    d.startSample('refinance')
    expect(d.result.closing[0].interest).toBeGreaterThan(0)
    expect(d.errors).toEqual({})
    d.debts[0].lastPaidDate = ''
    expect(Object.keys(d.errors)).toContain(`debt.${d.debts[0].id}`)
  })
  it('แตะ “แก้ไขแล้วส่งใหม่” ซ้ำในคำขอเดิม สิ่งที่แก้ค้างไว้ต้องไม่หาย', () => {
    const request = { id: 'REQ-2569-001', input: ctx() }
    d.editRequest(request)
    d.member.salary = 50000
    d.editRequest(request)
    expect(d.member.salary).toBe(50000)
  })
  it('แผนในมือตรงกับคำขอ: แก้ต่อได้เลย แผนที่เก็บไว้ยังอยู่ ต่างกันจึงต้องถามก่อน', () => {
    d.startSample('refinance')
    d.keepPlan()
    const request = { id: 'REQ-2569-001', input: JSON.parse(JSON.stringify(d.input)) }
    expect(d.differsFrom(request)).toBe(false)
    d.editRequest(request)
    expect([d.editingId, d.saved.length]).toEqual([request.id, 1])
    d.editingId = null
    d.plan.amount += 10000
    expect(d.differsFrom(request)).toBe(true)
    d.editRequest(request)
    expect(d.plan.amount).toBe(request.input.plan.amount)
  })
})
