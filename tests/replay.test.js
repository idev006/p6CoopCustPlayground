// จุดที่พบจากการลองเล่นบนเว็บจริงรอบสอง ค่าที่คาดหวังคิดจากกติกา
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
vi.hoisted(() => { const m = new Map(); const localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; globalThis.window ??= { localStorage, addEventListener() {} }; globalThis.localStorage ??= localStorage })
import { useDraft } from '../src/stores/draft.js'
import { checklistOf, createLoanRequestService } from '../src/application/loanRequests.js'
import { ruleChanges } from '../src/domain/changes.js'
import { calculateLoan } from '../src/domain/loan.js'
import { DEFAULT_POLICY } from '../src/domain/policy.js'
import { isRecalled } from '../src/domain/workflow.js'
import { earlyText, isStepped, leftText } from '../src/ui/format.js'

const customer = { role: 'customer', name: 'ลูกค้าสมมติ' }, staff = { role: 'staff', name: 'เจ้าหน้าที่สมมติ' }
const card = { id: 'b', type: 'institution', lender: 'บัตรสมมติ', balance: 50000, monthly: 2000, close: false }
const input = (plan = {}, policy = {}) => structuredClone({
  member: { name: 'สมมติ', phone: '0800000000', unit: 'สภ.สมมติ', memberNo: '1', gender: 'male', birthYear: 2530, salary: 60000, shares: 0, monthlyShare: 300, otherDeductions: 1000, guarantor1: '', guarantor2: '' },
  debts: [card], plan: { goal: 'cash', wantCash: 0, amount: 500000, years: 10, payoutDate: '2026-12-20', insuranceMode: 'full', steps: [], ...plan }, policy: { ...DEFAULT_POLICY, ...policy },
})
let map, svc
beforeEach(() => {
  map = new Map()
  svc = createLoanRequestService({ requests: { list: async () => [...map.values()], get: async (id) => map.get(id) ?? null, put: async (r) => (map.set(r.id, r), r) }, coreSystem: {}, clock: { now: () => '2026-12-01T00:00:00Z', today: () => '2026-12-01' } })
})
const sent = async (i = input()) => (await svc.submit(i, customer)).id
const reviewing = async (i) => { const id = await sent(i); await svc.startReview(id, staff); return id }

describe('ระเบียบเปลี่ยนระหว่างที่คำขอถูกส่งกลับ', () => {
  const back = async (i, next) => { const id = await reviewing(i); await svc.returnToCustomer(id, { note: 'ดูอีกที' }, staff); await svc.resubmit(id, next, customer); return map.get(id) }
  it('ลูกค้าไม่ได้แก้อะไร ต้องไม่ขึ้นว่าลูกค้าแก้ค่างวด', async () => {
    const r = await back(input(), input({}, { interestRate: 0.0625, shareRate: 0.12 }))
    expect(r.changes).toEqual([])
    expect(r.rules.slice(0, 2).map((c) => [c.from, c.to])).toEqual([['5%', '6.25%'], ['15% ของยอดกู้', '12% ของยอดกู้'].map((t) => t.replace(' ของยอดกู้', ''))])
    // หุ้น 15% ของ 500,000 = 75,000 เหลือ 12% = 60,000
    expect(r.rules.find((c) => c.label === 'ซื้อหุ้นเพิ่ม')).toMatchObject({ from: '75,000', to: '60,000' })
  })
  it('ลูกค้าแก้วงเงินด้วย แยกสองเรื่องออกจากกัน', async () => {
    const r = await back(input(), input({ amount: 600000 }, { interestRate: 0.0625 }))
    expect(r.changes.map((c) => c.id)).toEqual(['plan.amount', 'plan.pay'])
    const pay = (i) => calculateLoan(i).installment.toLocaleString('en-US')
    expect(r.changes[1]).toMatchObject({ from: pay(input({}, { interestRate: 0.0625 })), to: pay(input({ amount: 600000 }, { interestRate: 0.0625 })) })
  })
  it('ระเบียบเดิม ไม่มีอะไรต้องแจ้ง แม้คำขอเก่าไม่มีช่องระเบียบที่เพิ่มภายหลัง', () => {
    const i = input(); delete i.policy.firstInterest
    expect(ruleChanges(i, DEFAULT_POLICY)).toEqual([])
  })
  it('เจ้าหน้าที่กำหนดอัตราหุ้นเองไว้ ไม่บอกว่าหุ้นเปลี่ยนตามระเบียบ', async () => {
    const id = await reviewing(); await svc.setTerms(id, { shareRate: 0.12 })
    await svc.returnToCustomer(id, { note: 'ดูอีกที' }, staff)
    await svc.resubmit(id, input({}, { shareRate: 0.2 }), customer)
    expect([map.get(id).staff.shareRate, map.get(id).rules]).toEqual([0.12, []])
  })
})

describe('จุดที่ให้ลูกค้าแก้', () => {
  it('เก็บทันที ถอนได้ และไปถึงลูกค้าโดยหน้าจอไม่ต้องส่งซ้ำ', async () => {
    const id = await reviewing()
    await svc.setFlag(id, 'member.salary', true); await svc.setFlag(id, 'member.name', true); await svc.setFlag(id, 'member.name', false)
    expect(map.get(id).flagged).toEqual(['member.salary'])
    expect((await svc.returnToCustomer(id, { note: 'ดูสลิป' }, staff)).flagged).toEqual(['member.salary'])
  })
  it('รายการที่ไม่มีอยู่จริง หรือยังไม่เปิดตรวจ ทำเครื่องหมายไม่ได้', async () => {
    const id = await sent()
    await expect(svc.setFlag(id, 'member.salary', true)).rejects.toThrow()
    await svc.startReview(id, staff)
    await expect(svc.setFlag(id, 'ไม่มี', true)).rejects.toThrow()
  })
  it('ลบหนี้ที่เจ้าหน้าที่เพิ่ม เครื่องหมายของหนี้นั้นหายด้วย และยืนยันแล้วไม่ค้าง', async () => {
    const id = await reviewing()
    await svc.addDebt(id, { type: 'institution', lender: 'เจ้าหนี้สมมติ', balance: 1000, monthly: 100 })
    const d = map.get(id).staff.debts[0].id
    await svc.setFlag(id, checklistOf(map.get(id)).find((i) => i.id.startsWith(`debt.${d}.`)).id, true)
    await svc.removeDebt(id, d)
    expect(map.get(id).flagged).toEqual([])
    await svc.setFlag(id, 'member.name', true)
    for (const i of checklistOf(map.get(id))) await svc.setCheck(id, i.id, { done: true, value: i.value })
    expect((await svc.verify(id, staff)).flagged).toEqual([])
  })
})

it('แยกออกว่าลูกค้าดึงกลับเอง หรือเจ้าหน้าที่ส่งกลับ', async () => {
  const id = await sent()
  expect(isRecalled(map.get(id))).toBe(false)
  await svc.recall(id, customer)
  expect(isRecalled(map.get(id))).toBe(true)
  await svc.resubmit(id, input(), customer); await svc.startReview(id, staff); await svc.returnToCustomer(id, { note: 'x' }, staff)
  expect(isRecalled(map.get(id))).toBe(false)
  expect(isRecalled(undefined)).toBe(false)
})

describe('เตือนก่อนแทนที่แผน เฉพาะเมื่อจะเสียของจริง', () => {
  let d
  const copy = (id) => ({ id, input: JSON.parse(JSON.stringify(d.input)) })
  beforeEach(() => { setActivePinia(createPinia()); d = useDraft(); d.startSample('refinance') })
  it('แผนในมือส่งไปแล้ว ไม่เตือน เว้นแต่มีแผนที่เก็บไว้เทียบ', () => {
    const a = copy('A'); d.plan.amount += 50000; const b = copy('B')
    expect([d.lostBy(a, [a, b]), d.lostBy(a, [a])]).toEqual([null, 'draft'])
    d.keepPlan()
    expect(d.lostBy(a, [a, b])).toBe('saved')
  })
  it('แก้ต่อจากที่ส่งแล้ว แม้เปลี่ยนแค่แบบประกัน ก็ยังเตือน', () => {
    const a = copy('A'); d.plan.amount += 50000; const b = copy('B'); d.plan.insuranceMode = 'topup'
    expect(d.lostBy(a, [a, b])).toBe('draft')
  })
})

describe('ข้อความของแผน', () => {
  it('ผ่อนเป็นช่วง ยอดเหลือใช้ต้องบอกว่าเป็นช่วงที่ผ่อนสูงสุด ผ่อนเท่ากันไม่ต้องบอก', () => {
    const even = calculateLoan(input()), step = calculateLoan(input({ steps: [{ months: 36, amount: 4000 }] }))
    expect([isStepped(even), isStepped(step), step.stageIssue ?? null]).toEqual([false, true, null])
    expect(leftText(even)).not.toContain('ช่วงที่')
    // เงินเดือน 60,000 หักหุ้น 300 หักอื่น 1,000 หนี้บัตร 2,000 และค่างวดช่วงสูงสุด
    expect(leftText(step)).toBe(`ช่วงที่ผ่อนสูงสุด จ่ายครบแล้วเหลือใช้เดือนละ ${(60000 - 3300 - step.peakInstallment).toLocaleString('en-US')} บาท`)
  })
  it('ยังไม่มียอดกู้ ไม่บอกว่าหมดก่อนที่งวด 0', () => expect(earlyText(calculateLoan(input({ amount: 0 })))).toBe(''))
})
