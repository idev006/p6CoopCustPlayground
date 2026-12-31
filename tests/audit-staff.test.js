// มุมเจ้าหน้าที่: ค่าที่คาดหวังคิดจากกติกา ไม่ได้คัดจากผลของโปรแกรม
import { beforeEach, describe, expect, it } from 'vitest'
import { checklistOf, createLoanRequestService, effectiveInput, verifyBlockers } from '../src/application/loanRequests.js'
import { calculateLoan } from '../src/domain/loan.js'
import { debtFile, slipFile } from '../src/domain/memberFile.js'
import { DEFAULT_POLICY } from '../src/domain/policy.js'

const customer = { role: 'customer', name: 'ลูกค้าสมมติ' }
const staff = { role: 'staff', name: 'เจ้าหน้าที่สมมติ' }
const own = { id: 'x', type: 'own_ordinary', balance: 200000, monthly: 5000, lastPaidDate: '2026-11-30', close: true }
const card = { id: 'b', type: 'institution', lender: 'บัตรสมมติ', balance: 50000, monthly: 2000, close: false }
const input = ({ plan = {}, member = {}, policy = {}, debts = [own, card] } = {}) => structuredClone({
  member: { name: 'สมมติ', phone: '0800000000', unit: 'สภ.สมมติ', memberNo: '1', gender: 'male', birthYear: 2530, salary: 60000, shares: 0, monthlyShare: 300, otherDeductions: 1000, ...member },
  debts, plan: { amount: 500000, years: 10, payoutDate: '2026-12-20', goal: 'cheap', ...plan }, policy: { ...DEFAULT_POLICY, ...policy },
})
let svc, map
beforeEach(() => {
  map = new Map()
  svc = createLoanRequestService({
    requests: { list: async () => [...map.values()], get: async (id) => map.get(id) ?? null, put: async (r) => (map.set(r.id, r), r) },
    coreSystem: { recordLoan: async () => ({ contractNo: '1 / 70' }) },
    clock: { now: () => '2026-12-01T00:00:00Z', today: () => '2026-12-01' },
  })
})
const now = (id) => map.get(id)
const calc = (id) => calculateLoan(effectiveInput(now(id)))
const tick = async (id) => { for (const i of checklistOf(now(id))) if (!now(id).checks[i.id]?.done) await svc.setCheck(id, i.id, { done: true, value: i.value }) }
const reviewed = async (i) => { const { id } = await svc.submit(i, customer); await svc.startReview(id, staff); await tick(id); return id }
const bounce = async (id, i) => { await svc.returnToCustomer(id, { note: 'แก้แผน', flagged: [] }, staff); await svc.resubmit(id, i, customer); await svc.startReview(id, staff) }
// ค่าผิดต้องถูกกันตอนกรอกหรือตอนยืนยันก็ได้ ขอแค่ไปไม่ถึงสัญญา
const reachesContract = async (id, change) => {
  try { await change(); await tick(id); await svc.verify(id, staff) } catch { return false }
  return true
}

describe('ค่าที่เป็นไปไม่ได้ต้องไปไม่ถึงสัญญา', () => {
  it.each(['0007-01-02', '2020-01-01'])('วันจ่ายเงินกู้ %s อยู่ก่อนวันที่ลูกค้าส่งคำขอ', async (payoutDate) => {
    const id = await reviewed(input())
    expect(await reachesContract(id, () => svc.setTerms(id, { payoutDate }))).toBe(false)
  })
  it('วันจ่ายที่พิมพ์ปีเป็น พ.ศ.', async () => {
    const id = await reviewed(input({ debts: [] }))
    expect(await reachesContract(id, () => svc.setTerms(id, { payoutDate: '2570-01-15' }))).toBe(false)
  })
  it('ปีเกิดที่แก้เป็น ค.ศ. (อายุ 582 ปี)', async () => {
    const id = await reviewed(input())
    expect(await reachesContract(id, () => svc.setCheck(id, 'member.birthYear', { done: true, value: 1987 }))).toBe(false)
  })
  it('หนี้ สอ.ภ.6 ที่เพิ่มโดยพิมพ์วันชำระล่าสุดเป็น พ.ศ. ต้องไม่กลายเป็นดอกเบี้ย 0', async () => {
    const id = await reviewed(input())
    expect(await reachesContract(id, () => svc.addDebt(id, { type: 'own_emergency', balance: 10000, monthly: 0, lastPaidDate: '2569-12-10', close: true }))).toBe(false)
  })
  it('เลื่อนวันจ่ายจนช่วงผ่อนที่ลูกค้าเลือกใช้ไม่ได้ ห้ามเปลี่ยนเป็นค่างวดอื่นแล้วบันทึก', async () => {
    // 6,000 x 36 = 216,000 ปิดเงินต้น 200,000 เกือบพอดี ดอกเบี้ยช่วงแรกสั้นลง 15 วันจึงหมดก่อนถึงช่วงสุดท้าย
    const id = await reviewed(input({ debts: [], plan: { amount: 200000, years: 4, steps: [{ amount: 6000, months: 36 }], payoutDate: '2027-01-14' } }))
    expect(calc(id).stages[0]).toMatchObject({ amount: 6000, months: 36 })
    expect(await reachesContract(id, () => svc.setTerms(id, { payoutDate: '2027-01-29' }))).toBe(false)
  })
})

describe('ส่งกลับแล้วส่งใหม่', () => {
  it('ลูกค้าลบหนี้ที่ตรวจแล้ว ต้องถามใหม่ว่าไม่มีหนี้อื่น', async () => {
    const id = await reviewed(input())
    await bounce(id, input({ debts: [own] }))
    expect(now(id).checks['confirm.bureau']).toBeUndefined()
    expect(verifyBlockers(now(id))).not.toEqual([])
  })
  it('ใช้ระเบียบชุดเดียวกันทั้งใบ: อัตราหุ้นที่เจ้าหน้าที่ไม่ได้แก้ ต้องตามแผนที่ส่งใหม่', async () => {
    const id = await reviewed(input())
    await bounce(id, input({ policy: { shareRate: 0.12, interestRate: 0.06 } }))
    expect(calc(id)).toMatchObject({ interestRate: 0.06, requiredShares: 60000 }) // 500,000 x 12%
  })
  it('อัตราหุ้นที่เจ้าหน้าที่เลือกเองยังอยู่ และต้องตรวจเบี้ยใหม่เมื่อวงเงินเปลี่ยน', async () => {
    const id = await reviewed(input())
    await svc.setTerms(id, { shareRate: 0.12 }); await tick(id)
    await bounce(id, input({ plan: { amount: 600000 } }))
    expect(calc(id).requiredShares).toBe(72000)
    expect(now(id).checks['plan.premiumOverride']).toBeUndefined()
  })
  it('เปลี่ยนจากแยกรายการหักเป็นยอดรวม ค่าที่เคยแก้รายช่องต้องไม่ค้าง', async () => {
    const id = await reviewed(input({ member: { deductions: { tax: 400, gpf: 500, funeral: 0, other: 100 } } }))
    await svc.setCheck(id, 'member.deductions.tax', { done: true, value: 900 })
    expect(calc(id).otherDeductions).toBe(1500)
    await bounce(id, input({ member: { otherDeductions: 800, deductions: null } }))
    expect(calc(id).otherDeductions).toBe(800)
    expect(checklistOf(now(id)).filter((i) => i.id.includes('eductions')).map((i) => i.id)).toEqual(['member.otherDeductions'])
    expect(now(id).checks['member.otherDeductions']).toBeUndefined()
  })
})

describe('หนี้ที่เจ้าหน้าที่พบเพิ่ม', () => {
  it.each([
    ['own_ordinary', true, { ownPayoff: 73, externalPayoff: 0, slipDebtLeft: 0, selfPaidLeft: 0 }],
    ['own_emergency', false, { ownPayoff: 0, externalPayoff: 0, slipDebtLeft: 700, selfPaidLeft: 0 }],
    ['other_coop', true, { ownPayoff: 0, externalPayoff: 73, slipDebtLeft: 0, selfPaidLeft: 0 }],
    ['other_coop', false, { ownPayoff: 0, externalPayoff: 0, slipDebtLeft: 700, selfPaidLeft: 0 }],
    ['institution', true, { ownPayoff: 0, externalPayoff: 73, slipDebtLeft: 0, selfPaidLeft: 0 }],
    ['institution', false, { ownPayoff: 0, externalPayoff: 0, slipDebtLeft: 0, selfPaidLeft: 700 }],
  ])('%s ปิด=%s ไปถูกช่อง และลบแล้วกลับเท่าเดิม', async (type, close, want) => {
    const id = await reviewed(input({ debts: [] })), before = calc(id)
    // 73,000 x 5% x 10 วัน / 365 = 100 บาท คิดเฉพาะหนี้ สอ.ภ.6
    await svc.addDebt(id, { type, lender: 'เจ้าหนี้สมมติ', balance: 73000, monthly: 700, lastPaidDate: '2026-12-10', close })
    const r = calc(id), paid = (k) => (want[k] ? 73000 + (k === 'ownPayoff' ? 100 : 0) : 0)
    expect(r).toMatchObject({ ownPayoff: paid('ownPayoff'), externalPayoff: paid('externalPayoff'), slipDebtLeft: want.slipDebtLeft, selfPaidLeft: want.selfPaidLeft })
    expect(r.netCash).toBeCloseTo(before.netCash - r.ownPayoff - r.externalPayoff, 2)
    expect(debtFile(r).total).toEqual({ balance: 73000, monthly: 700, overdue: 0 })
    const slip = slipFile(effectiveInput(now(id)), r)
    expect(slip.left.after).toBe(r.slipLeft)
    expect(slip.pocket.after).toBe(r.pocketLeft)
    await svc.removeDebt(id, 'staff1')
    expect(calc(id)).toEqual(before)
    expect(now(id).checks['confirm.bureau']).toBeUndefined()
  })
  it('แก้ยอดหนี้ สอ.ภ.6 หลังตรวจดอกเบี้ย ต้องตรวจดอกเบี้ยใหม่ตามยอดใหม่', async () => {
    const id = await reviewed(input({ debts: [{ ...own, lastPaidDate: '2026-12-10' }] }))
    await svc.setCheck(id, 'debt.x.balance', { done: true, value: 73000 })
    expect(now(id).checks['debt.x.interestOverride']).toBeUndefined()
    expect(checklistOf(now(id)).find((i) => i.id === 'debt.x.interestOverride').value).toBe(100)
  })
})

describe('ส่งแก้ไขแล้วเจ้าหน้าที่ต้องรู้ว่าอะไรเปลี่ยน', () => {
  it('วันจ่ายที่เจ้าหน้าที่แก้ไว้ยังอยู่ ถ้าลูกค้าไม่ได้เปลี่ยนวัน และตามลูกค้าเมื่อเปลี่ยน', async () => {
    const id = await reviewed(input())
    await svc.setTerms(id, { payoutDate: '2027-01-25' })
    await bounce(id, input({ plan: { amount: 600000 } }))
    expect(now(id).staff.payoutDate).toBe('2027-01-25')
    await bounce(id, input({ plan: { amount: 600000, payoutDate: '2027-02-05' } }))
    expect(now(id).staff.payoutDate).toBe('2027-02-05')
  })
  it('บอกหนี้ที่ลูกค้าลบหรือเพิ่ม และเตือนเรื่องซ้ำเมื่อเจ้าหน้าที่เคยเพิ่มหนี้ไว้', async () => {
    const id = await reviewed(input({ debts: [own] }))
    await svc.addDebt(id, { type: 'institution', lender: 'ไฟแนนซ์สมมติ', balance: 40000, monthly: 0, close: true })
    await bounce(id, input({ debts: [{ id: 'n', type: 'institution', lender: 'ไฟแนนซ์สมมติ', balance: 40000, monthly: 0, shareOffset: 0, lastPaidDate: null, close: true }] }))
    const { debtNotes } = now(id)
    expect(debtNotes).toHaveLength(2)
    expect(debtNotes[0]).toContain('ลบหนี้ออก')
    expect(debtNotes[1]).toMatch(/เพิ่มหนี้: ไฟแนนซ์สมมติ 40,000.*ไม่ซ้ำ/)
    expect(verifyBlockers(now(id))).not.toEqual([])
  })
  it('บอกค่าเดิมกับค่าใหม่ของทุกอย่างที่ลูกค้าแก้ และไม่บอกสิ่งที่ไม่ได้แก้', async () => {
    const id = await reviewed(input())
    await bounce(id, input({ member: { salary: 47000 }, plan: { amount: 600000, years: 12 }, debts: [own, { ...card, balance: 45000, close: true }] }))
    const got = Object.fromEntries(now(id).changes.map((c) => [c.id, [c.from, c.to]]))
    expect(got).toEqual({
      'plan.amount': [500000, 600000], 'plan.months': [120, 144], 'plan.pay': ['5,400', '5,600'],
      'member.salary': [60000, 47000], 'debt.b.balance': [50000, 45000], 'debt.b.close': ['ผ่อนต่อ', 'ปิดหนี้'],
    })
  })
  it('เทียบกับการส่งครั้งก่อนเท่านั้น หนี้ที่เพิ่มทั้งก้อนไม่ซ้ำกับคำเตือนเรื่องหนี้', async () => {
    const id = await reviewed(input({ debts: [own] }))
    await bounce(id, input({ debts: [own, card] }))
    expect(now(id).changes).toEqual([])
    expect(now(id).debtNotes).toHaveLength(1)
    await bounce(id, input({ debts: [own, card], plan: { payoutDate: '2027-01-10' } }))
    expect(now(id).changes.map((c) => c.id)).toEqual(['plan.payoutDate'])
    expect(now(id).debtNotes).toEqual([])
  })
  it('แบ่งช่วงค่างวดก็เห็น', async () => {
    const id = await reviewed(input())
    await bounce(id, input({ plan: { steps: [{ amount: 4000, months: 24 }] } }))
    const pay = now(id).changes.find((c) => c.id === 'plan.pay')
    expect(pay.from).toBe('5,400')
    expect(pay.to).toMatch(/^4,000 \(24 งวด\), /)
  })
})

describe('ยืนยันแล้วเปิดตรวจใหม่', () => {
  it('ค่าที่ตรวจไว้ยังอยู่ แก้แล้วบันทึกด้วยค่าใหม่ และสัญญาที่บันทึกแล้วไม่เปลี่ยนตามวัตถุเดิม', async () => {
    const i = input(), id = await reviewed(i)
    await svc.verify(id, staff)
    await expect(svc.setCheck(id, 'member.salary', { done: true, value: 1 })).rejects.toThrow()
    await svc.reopen(id, staff)
    expect(verifyBlockers(now(id))).toEqual([])
    await svc.setCheck(id, 'member.salary', { done: true, value: 55000 })
    await svc.verify(id, staff)
    const { record } = await svc.record(id, staff)
    expect(record.result.salary).toBe(55000)
    i.policy.interestRate = 0.09
    expect(now(id).record.input.policy.interestRate).toBe(0.05)
    await expect(svc.reopen(id, staff)).rejects.toThrow()
  })
})
