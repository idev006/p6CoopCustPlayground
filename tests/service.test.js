// ทดสอบทั้ง workflow ด้วย adapter ในหน่วยความจำ พิสูจน์ว่าเปลี่ยนที่เก็บข้อมูลได้โดยไม่แตะ use case
import { beforeEach, describe, expect, it } from 'vitest'
import { checklistOf, createLoanRequestService } from '../src/application/loanRequests.js'
import { readFileSync } from 'node:fs'
import { missingItems } from '../src/domain/verification.js'
import { DEFAULT_POLICY } from '../src/domain/policy.js'

const customer = { role: 'customer', name: 'ลูกค้า' }
const staff = { role: 'staff', name: 'เจ้าหน้าที่' }
const input = (over = {}) => ({
  member: { name: 'ก', phone: '0800000000', unit: 'สภ.ก', memberNo: '1', gender: 'male', birthYear: 2530, salary: 40000, shares: 0, monthlyShare: 300, otherDeductions: 1000 },
  debts: [{ id: 'x', type: 'own_ordinary', balance: 200000, monthly: 5000, lastPaidDate: '2026-11-30', close: true }],
  plan: { amount: 500000, years: 10, payoutDate: '2026-12-20', goal: 'close', ...over }, policy: { ...DEFAULT_POLICY },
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
const checkAll = async (id) => { for (const i of checklistOf(map.get(id))) await svc.setCheck(id, i.id, { done: true, value: i.value }) }

describe('ลูกค้าส่ง → ตรวจ → บันทึก', () => {
  it('ผ่านครบเส้นทางและแช่แข็งผลลัพธ์', async () => {
    const { id } = await svc.submit(input(), customer)
    await svc.startReview(id, staff)
    await expect(svc.verify(id, staff)).rejects.toThrow('ยังไม่ได้ตรวจ')
    await checkAll(id)
    await svc.verify(id, staff)
    const r = await svc.record(id, staff)
    expect(r.status).toBe('recorded')
    expect(r.record.journal.balanced).toBe(true)
    expect(r.record.transfers.matchesBank).toBe(true)
    await expect(svc.setCheck(id, 'member.salary', { done: true, value: 1 })).rejects.toThrow()
    await expect(svc.record(id, staff)).rejects.toThrow()
  })
  it('ผ่อนหลายช่วงที่ใช้ไม่ได้ ส่งไม่ได้ ที่ใช้ได้ถูกแช่แข็งไปกับสัญญา', async () => {
    await expect(svc.submit(input({ payoutDate: '2026-11-30' }), customer)).rejects.toThrow('ผ่านไปแล้ว')
    await expect(svc.submit(input({ tryRate: 0.04 }), customer)).rejects.toThrow('อัตราดอกเบี้ยที่ลองเอง')
    await expect(svc.submit(input({ steps: [{ amount: 100, months: 12 }] }), customer)).rejects.toThrow('ช่วงผ่อนที่ 1')
    const { id } = await svc.submit(input({ steps: [{ amount: 4000, months: 24 }] }), customer)
    await svc.startReview(id, staff); await checkAll(id); await svc.verify(id, staff)
    const { result } = (await svc.record(id, staff)).record
    expect(result.stages).toHaveLength(2)
    expect(result.stages[0]).toMatchObject({ amount: 4000, months: 24 })
  })
  it('เปลี่ยนวันจ่าย ต้องตรวจดอกเบี้ยและเบี้ยใหม่', async () => {
    const { id } = await svc.submit(input(), customer)
    await svc.startReview(id, staff)
    await checkAll(id)
    const r = await svc.setTerms(id, { payoutDate: '2026-12-25' })
    expect(r.checks['plan.premiumOverride']).toBeUndefined()
    expect(r.checks['debt.x.interestOverride']).toBeUndefined()
    expect(r.checks['member.salary'].done).toBe(true)
  })
  it('แก้เพศหลังตรวจเบี้ยแล้ว ต้องตรวจเบี้ยใหม่ด้วยอัตราใหม่', async () => {
    const { id } = await svc.submit(input(), customer)
    await svc.startReview(id, staff)
    await checkAll(id)
    const before = checklistOf(map.get(id)).find((i) => i.id === 'plan.premiumOverride').value
    const r = await svc.setCheck(id, 'member.gender', { done: true, value: 'female' })
    expect(r.checks['plan.premiumOverride']).toBeUndefined()
    expect(r.checks['debt.x.interestOverride'].done).toBe(true)
    expect(checklistOf(r).find((i) => i.id === 'plan.premiumOverride').value).toBeLessThan(before / 2)
  })
  it('ส่งแก้ไข: จำเฉพาะรายการที่ค่าไม่เปลี่ยนและไม่ถูกตีกลับ', async () => {
    const { id } = await svc.submit(input(), customer)
    await svc.startReview(id, staff)
    await checkAll(id)
    await svc.returnToCustomer(id, { note: 'ดูสลิป', flagged: ['member.salary'] }, staff)
    const r = await svc.resubmit(id, input({ amount: 600000 }), customer)
    expect(r.version).toBe(2)
    expect(r.checks['member.birthYear'].done).toBe(true)
    expect(r.checks['member.salary']).toBeUndefined()
    expect(r.checks['plan.premiumOverride']).toBeUndefined()
  })
  it('ไม่มีเบอร์โทรที่ใช้ได้ ส่งไม่ได้', async () => {
    const i = input()
    for (const phone of ['', '12345', undefined]) await expect(svc.submit({ ...i, member: { ...i.member, phone } }, customer)).rejects.toThrow('เบอร์โทร')
    await svc.submit({ ...i, member: { ...i.member, phone: '080-000-0000' } }, customer)
  })
  it('ช่องที่แบบฟอร์มต้องใช้แต่ลูกค้าเว้นไว้ เจ้าหน้าที่ต้องเติมก่อน ส่วนผู้ค้ำเว้นได้', async () => {
    const i = input()
    const { id } = await svc.submit({ ...i, member: { ...i.member, unit: '', memberNo: undefined } }, customer)
    expect(missingItems(checklistOf(map.get(id))).map((x) => x.id)).toEqual(['member.unit', 'member.memberNo'])
    await svc.startReview(id, staff); await checkAll(id)
    await expect(svc.verify(id, staff)).rejects.toThrow('ยังไม่ได้ตรวจ 2 รายการ')
    await svc.setCheck(id, 'member.unit', { done: true, value: 'สภ.ข' })
    await svc.setCheck(id, 'member.memberNo', { done: true, value: '77' })
    await svc.setCheck(id, 'member.guarantor1', { done: true, value: 'ผู้ค้ำ' })
    await svc.setCheck(id, 'debt.x.limit', { done: true, value: 300000 })
    await svc.verify(id, staff)
    const { input: used, result } = (await svc.record(id, staff)).record
    expect(used.member).toMatchObject({ unit: 'สภ.ข', memberNo: '77', guarantor1: 'ผู้ค้ำ' })
    expect(result.closing[0].limit).toBe(300000)
  })
  it('ทุกช่องของลูกค้าที่พิมพ์ในแบบฟอร์มอยู่ในรายการตรวจ', async () => {
    const sheet = readFileSync('src/features/forms/CalculationSheet.vue', 'utf8')
    const printed = [...new Set([...sheet.matchAll(/\bm\.(\w+)/g)].map((x) => x[1]))].filter((k) => k !== 'phone')
    const ids = checklistOf(await svc.submit(input(), customer)).map((x) => x.id)
    expect(printed.length).toBeGreaterThan(5)
    for (const k of printed) expect(ids).toContain(`member.${k}`)
  })
  it('ยืนยันไม่ได้ถ้าเงินไม่พอปิดหนี้', async () => {
    const { id } = await svc.submit(input({ amount: 100000 }), customer)
    await svc.startReview(id, staff)
    await checkAll(id)
    await expect(svc.verify(id, staff)).rejects.toThrow('เงินกู้ไม่พอ')
  })
})
