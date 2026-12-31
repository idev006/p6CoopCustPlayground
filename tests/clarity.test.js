// จุดที่คนลองเล่นแล้วงง: ระบบต้องเริ่มจากสิ่งที่ลูกค้าบอก บอกเมื่อปรับตัวเลขให้ และแก้คำขอเดิมได้
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
vi.hoisted(() => { const m = new Map(); const localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; globalThis.window ??= { localStorage, addEventListener() {} }; globalThis.localStorage ??= localStorage })
import { stagesOf } from '../src/ui/format.js'
import { readNumber } from '../src/domain/digits.js'
import { calculateLoan } from '../src/domain/loan.js'
import { DEFAULT_POLICY } from '../src/domain/policy.js'
import { suggestPlan } from '../src/domain/solver.js'
import { readBoard } from '../src/domain/game.js'
import { useDraft } from '../src/stores/draft.js'
import { newQuick, quickQuote } from '../src/application/quickQuote.js'
import { earlyText, lastPayText, openingText, payText } from '../src/ui/format.js'
import { checklistOf, correctionsOf, createLoanRequestService } from '../src/application/loanRequests.js'

describe('อ่านจำนวนที่คนพิมพ์', () => {
  it.each([['1.2 ล้าน', '', 1200000], ['1ล้าน 2แสน', '', 1200000], ['๕๐๐,๐๐๐', '', 500000], ['10 ปี', 'งวด', 120], ['10 ปี', '', 10], ['120', 'งวด', 120], ['abc', '', null], ['', '', null], ['5 หมื่น', 'บาท', 50000]])('%s (%s) = %s', (s, unit, n) => expect(readNumber(s, unit)).toBe(n))
})

describe('ช่องว่างระหว่างพิมพ์', () => {
  // หน้าถามเร็วเคยพังทั้งหน้าเมื่อลบยอดกู้จนว่าง
  it.each([['amount', null], ['amount', 0], ['months', null], ['budget', null], ['shares', null], ['payoff', null]])('%s = %s ข้อความทุกบรรทัดยังแสดงได้', (k, v) => {
    for (const by of ['months', 'budget']) {
      const { result: r, options } = quickQuote({ ...newQuick(), by, [k]: v }, { policy: DEFAULT_POLICY, today: '2026-12-31', payoutDate: '2027-01-14' })
      for (const x of [r, ...options]) expect(stagesOf(x).length).toBeGreaterThan(0)
      for (const x of [r, ...options]) for (const say of [earlyText, lastPayText, payText, openingText]) expect(() => say(x)).not.toThrow()
    }
  })
})

describe('คนที่ไม่ได้กู้ไปปิดหนี้', () => {
  const ctx = (goal, over = {}) => ({ member: { birthYear: 2530, gender: 'male', salary: 60000, shares: 0 }, debts: [], policy: { ...DEFAULT_POLICY }, plan: { goal, wantCash: 0, amount: 500000, years: 10, payoutDate: '2027-01-14', insuranceMode: 'full', steps: [], ...over } })
  it.each(['lighter', 'cheap'])('เฉลย %s ไม่ลดวงเงินที่ขอ เปลี่ยนแค่จำนวนงวด', (goal) => {
    const c = ctx(goal), s = suggestPlan(c, goal)
    expect(s).toEqual({ amount: 500000, years: goal === 'lighter' ? 20 : 2 })
    expect(readBoard({ ...c, plan: { ...c.plan, ...s } }).mission.done).toBe(true)
  })
  it('ผ่อนวงเงินที่ขอไม่ไหวเลย จึงเสนอวงเงินที่น้อยลง', () => {
    const c = ctx('lighter', { amount: 4000000 })
    c.member.salary = 15000
    expect(suggestPlan(c, 'lighter').amount).toBeLessThan(4000000)
  })
})

describe('เปิดหน้าลองเล่นครั้งแรก', () => {
  let d
  beforeEach(() => { setActivePinia(createPinia()); d = useDraft() })
  const me = { name: 'สมมติ', birthYear: 2530, gender: 'male', salary: 60000, shares: 0 }
  it('ต่อจากหน้าถามเร็ว: คงวงเงินเดิม และภารกิจคือเงินที่จะได้รับ', () => {
    d.startFrom({ member: me, debts: [], plan: { amount: 500000, years: 10 } })
    expect(d.firstLook()).toBeNull()
    expect(d.plan).toMatchObject({ goal: 'cash', amount: 500000, years: 10 })
    expect(d.result.netCash - d.plan.wantCash).toBeGreaterThanOrEqual(0)
    expect(d.result.netCash - d.plan.wantCash).toBeLessThan(1000)
    expect(d.board.mission.done).toBe(true)
    expect('start' in d.plan).toBe(false)
  })
  it('กรอกหนี้เองแล้วเข้ามา: วงเงินพอปิดหนี้ตั้งแต่แรก ครั้งต่อไปไม่ถูกตั้งใหม่', () => {
    d.startBlank()
    Object.assign(d.member, me)
    d.addDebt('institution')
    Object.assign(d.debts[0], { lender: 'ธนาคารสมมติ', balance: 592000, monthly: 9000 })
    expect(d.result.netCash).toBeLessThan(0)
    const amount = d.firstLook()
    expect(d.plan).toMatchObject({ amount, goal: 'lighter' })
    expect(d.result.netCash).toBeGreaterThanOrEqual(0)
    d.plan.amount = 900000
    expect(d.firstLook()).toBeNull()
    expect(d.plan.amount).toBe(900000)
  })
  it('เปลี่ยนชนิดหนี้ได้โดยยอดยังอยู่', () => {
    d.startBlank(); d.addDebt('institution')
    Object.assign(d.debts[0], { balance: 100000, monthly: 3000 })
    d.setDebtType(d.debts[0], 'own_ordinary')
    expect(d.debts[0]).toMatchObject({ type: 'own_ordinary', balance: 100000, monthly: 3000, lastPaidDate: expect.stringMatching(/^20\d\d-/) })
    expect(d.errors[`debt.${d.debts[0].id}`]).toBeUndefined()
    d.setDebtType(d.debts[0], 'other_coop')
    expect(d.debts[0].lastPaidDate).toBeNull()
  })
})

describe('แก้คำขอเดิมและรู้ว่าเจ้าหน้าที่แก้อะไร', () => {
  const customer = { role: 'customer', name: 'ก' }, staff = { role: 'staff', name: 'ข' }
  const input = () => ({
    member: { name: 'สมมติ', phone: '0800000000', unit: 'สภ.สมมติ', memberNo: '1', gender: 'male', birthYear: 2530, salary: 60000, shares: 0, monthlyShare: 300, otherDeductions: 1000, guarantor1: '', guarantor2: '' },
    debts: [], plan: { goal: 'cash', wantCash: 0, amount: 500000, years: 10, payoutDate: '2026-12-20', insuranceMode: 'full', steps: [] }, policy: { ...DEFAULT_POLICY },
  })
  let map, svc
  beforeEach(() => {
    map = new Map()
    svc = createLoanRequestService({ requests: { list: async () => [...map.values()], get: async (id) => map.get(id) ?? null, put: async (r) => (map.set(r.id, r), r) }, coreSystem: {}, clock: { now: () => '2026-12-01T00:00:00Z', today: () => '2026-12-01' } })
  })
  it('ดึงกลับมาแก้แล้วส่งใหม่ ยังเป็นใบเดิมใบเดียว', async () => {
    const { id } = await svc.submit(input(), customer)
    expect((await svc.recall(id, customer)).status).toBe('returned')
    const i = input(); i.plan.amount = 600000
    const r = await svc.resubmit(id, i, customer)
    expect([map.size, r.status, r.version, r.changes[0].id]).toEqual([1, 'submitted', 2, 'plan.amount'])
  })
  it('เจ้าหน้าที่เปิดตรวจแล้วดึงกลับเองไม่ได้ และเจ้าหน้าที่ดึงแทนไม่ได้', async () => {
    const { id } = await svc.submit(input(), customer)
    await expect(svc.recall(id, staff)).rejects.toThrow()
    await svc.startReview(id, staff)
    await expect(svc.recall(id, customer)).rejects.toThrow('แจ้งเจ้าหน้าที่')
  })
  it('บอกเฉพาะค่าที่เจ้าหน้าที่แก้ และส่งใหม่โดยไม่แตะช่องนั้น ค่าที่แก้ยังอยู่', async () => {
    const { id } = await svc.submit(input(), customer)
    await svc.startReview(id, staff)
    for (const i of checklistOf(map.get(id))) await svc.setCheck(id, i.id, { done: true, value: i.id === 'member.salary' ? 55000 : i.value })
    expect(correctionsOf(map.get(id)).map((c) => [c.id, c.from, c.to])).toEqual([['member.salary', 60000, 55000]])
    await svc.returnToCustomer(id, { note: 'แก้วงเงิน', flagged: [] }, staff)
    const i = input(); i.plan.amount = 450000
    await svc.resubmit(id, i, customer)
    expect(correctionsOf(map.get(id)).map((c) => c.id)).toEqual(['member.salary'])
    expect(calculateLoan(map.get(id).input).salary).toBe(60000)
  })
})
