// ตรวจความปลอดภัยของข้อมูลที่เก็บ: ข้อมูลจากรุ่นก่อน ที่เก็บเสีย สองแท็บ รายการตรวจ และขอบเขตของแต่ละชั้น
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { createSSRApp, nextTick, ssrContextKey } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
const store = vi.hoisted(() => {
  const m = new Map()
  const localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { if (m.full) throw new Error('QuotaExceededError'); m.set(k, String(v)) }, removeItem: (k) => m.delete(k) }
  Object.assign(globalThis, { localStorage, sessionStorage: { getItem: () => null, setItem() {} } })
  globalThis.window ??= globalThis
  window.localStorage = localStorage
  window.addEventListener ??= () => {}
  window.removeEventListener ??= () => {}
  globalThis.history ??= { state: null, replaceState() {} }
  return m
})
import { checklistOf, createLoanRequestService, effectiveInput } from '../src/application/loanRequests.js'
import { clone } from '../src/domain/clone.js'
import { DEFAULT_POLICY } from '../src/domain/policy.js'
import { createMockCoreSystem } from '../src/infrastructure/coreSystem.js'
import { createRequestRepository } from '../src/infrastructure/requestRepository.js'
import { useDraft } from '../src/stores/draft.js'
import { usePolicy } from '../src/stores/policy.js'
import { useRequests } from '../src/stores/requests.js'
import CasePage from '../src/features/staff/CasePage.vue'
import CalculationSheet from '../src/features/forms/CalculationSheet.vue'
import FormsPage from '../src/features/forms/FormsPage.vue'
import HomePage from '../src/features/home/HomePage.vue'
import ScheduleSheet from '../src/features/forms/ScheduleSheet.vue'
import TrackPage from '../src/features/customer/TrackPage.vue'

globalThis.document ??= { documentElement: { dataset: {} } } // หลัง import เพราะ Vue เช็ก document ตอนโหลด
const KEY = 'p6coop.v3.'
const customer = { role: 'customer', name: 'ลูกค้า' }
const staff = { role: 'staff', name: 'เจ้าหน้าที่' }
const clock = { now: () => '2026-12-01T00:00:00Z', today: () => '2026-12-01' }
const bank = { id: 'b', type: 'institution', lender: 'บัตรทดสอบ', balance: 30000, monthly: 900, shareOffset: 0, lastPaidDate: null, close: false }
const input = (plan = {}, more = {}) => ({
  member: { name: 'สมมติ ทดสอบ', phone: '0800000000', unit: 'หน่วยทดสอบ', memberNo: '1', gender: 'male', birthYear: 2530, salary: 40000, shares: 0, monthlyShare: 300, otherDeductions: 1000, existingInsurance: 0, guarantor1: '', guarantor2: '' },
  debts: [{ id: 'x', type: 'own_ordinary', lender: '', balance: 200000, monthly: 5000, shareOffset: 0, lastPaidDate: '2026-11-30', close: true }, { ...bank }],
  plan: { goal: 'lighter', wantCash: 50000, amount: 500000, years: 10, payoutDate: '2026-12-20', insuranceMode: 'full', steps: [], lastAmount: null, ...plan }, policy: { ...DEFAULT_POLICY }, ...more,
})
const memory = () => { const m = new Map(); return { m, list: async () => [...m.values()], get: async (id) => clone(m.get(id) ?? null), put: async (r) => (m.set(r.id, clone(r)), r) } }
let repo, svc
beforeEach(() => {
  store.clear(); store.full = false
  setActivePinia(createPinia())
  repo = memory()
  svc = createLoanRequestService({ requests: repo, coreSystem: { recordLoan: async () => ({ contractNo: '1 / 70' }) }, clock })
})
const checkAll = async (id) => { for (const i of checklistOf(repo.m.get(id))) await svc.setCheck(id, i.id, { done: true, value: i.value }) }
const reviewing = async (i = input()) => { const { id } = await svc.submit(i, customer); await svc.startReview(id, staff); await checkAll(id); return id }
const recorded = async (i) => { const id = await reviewing(i); await svc.verify(id, staff); return svc.record(id, staff) }

/** รูปของข้อมูลที่รุ่นก่อนเก็บไว้ (เทียบกับผลจริงของ commit 35ceafd และ 08fffb4) */
const NEW_RESULT = ['firstInterest', 'openingDays', 'openingInterest']
const FIRST_RESULT = [...NEW_RESULT, 'payoutDate', 'dayBasis', 'interestRate', 'shareRate', 'lastPayment']
function aged(request, gone = NEW_RESULT) {
  const r = clone(request)
  delete r.staff.debts
  for (const i of [r.input, r.record?.input].filter(Boolean)) { delete i.policy.firstInterest; delete i.member.deductions }
  for (const k of ['confirm.bureau', 'debt.b.limit', 'debt.b.overdue']) delete r.checks[k]
  if (r.record) for (const k of gone) delete r.record.result[k]
  return r
}
async function html(component, props, rows) {
  const pinia = createPinia(), router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:x(.*)*', component: { render: () => null } }] })
  const app = createSSRApp(component, props).use(pinia).use(router)
  const errors = []
  app.config.errorHandler = (e) => { errors.push(e) }
  app.config.warnHandler = () => {}
  setActivePinia(pinia)
  useRequests().rows = rows
  const out = await renderToString(app)
  if (errors.length) throw errors[0]
  return out.replace(/<[^>]+>/g, ' ')
}
const broken = /NaN|undefined|Infinity|Invalid Date|∞/

describe('ข้อมูลที่รุ่นก่อนบันทึกไว้ยังใช้ได้', () => {
  it('คำขอทุกสถานะเปิดได้ทั้งหน้าลูกค้าและหน้าเจ้าหน้าที่', async () => {
    const steps = [{ amount: 4000, months: 24 }]
    const sent = await svc.submit(input({ steps }), customer)
    const id = await reviewing(input({ steps }))
    const review = clone(repo.m.get(id))
    const back = await svc.returnToCustomer(id, { note: 'ดูสลิป', flagged: ['member.salary'] }, staff)
    for (const r of [sent, review, back, { ...review, status: 'verified' }].map((x) => aged(x))) {
      for (const page of [TrackPage, CasePage]) expect(await html(page, { id: r.id }, [r])).not.toMatch(broken)
    }
  })
  it.each([['ก่อนแยกดอกเบี้ยช่วงแรก', NEW_RESULT, true], ['รุ่นแรกสุด ดอกเบี้ยรายเดือน', FIRST_RESULT, false]])('สัญญาที่บันทึกแล้ว พิมพ์และดูได้: %s', async (_, gone, daily) => {
    for (const steps of [[], [{ amount: 4000, months: 24 }]]) {
      const r = aged(await recorded(input({ steps })), gone)
      for (const page of [TrackPage, FormsPage]) expect(await html(page, { id: r.id }, [r])).not.toMatch(broken)
      const table = await html(ScheduleSheet, { request: r }, [r])
      expect(table).not.toMatch(broken)
      expect(table.includes('คิดรายวัน')).toBe(daily)
    }
  })
  it('คำขอที่กำลังตรวจจากรุ่นก่อน ต้องยืนยันเรื่องหนี้อื่นก่อน แล้วไปต่อจนบันทึกได้', async () => {
    const id = await reviewing()
    repo.m.set(id, aged(repo.m.get(id)))
    await expect(svc.verify(id, staff)).rejects.toThrow('ยังไม่ได้ตรวจ 1 รายการ')
    await svc.addDebt(id, { type: 'institution', lender: 'บัตรสอง', balance: 5000, monthly: 200 })
    await svc.setCheck(id, 'confirm.bureau', { done: true, value: true })
    await svc.verify(id, staff)
    expect((await svc.record(id, staff)).record.result.staying).toHaveLength(2)
  })
  it('ร่างและระเบียบของรุ่นก่อนโหลดได้ ค่าที่ตั้งเองยังอยู่ ช่องใหม่ได้ค่าเริ่มต้น', async () => {
    const old = input({ payoutDate: '2099-01-15' })
    store.set(`${KEY}draft`, JSON.stringify({ started: true, member: old.member, debts: old.debts, plan: old.plan, saved: [{ label: 'A', plan: old.plan, debts: old.debts }], editingId: null, answered: 5 }))
    const policy = { ...DEFAULT_POLICY, interestRate: 0.06 }; delete policy.firstInterest
    store.set(`${KEY}policy`, JSON.stringify(policy))
    await usePolicy().load()
    const d = useDraft(); await d.load()
    expect(usePolicy().policy).toEqual({ ...DEFAULT_POLICY, interestRate: 0.06 })
    expect(d.member.deductions).toBeNull()
    expect(d.result.otherDeductions).toBe(1000)
    expect(d.savedResults[0].result.netCash).toBe(d.result.netCash)
  })
})

describe('ที่เก็บข้อมูลเสีย ไม่ครบ หรือเต็ม', () => {
  it('รายการคำขออ่านไม่ออก ส่งคำขอใหม่ต้องไม่ลบข้อมูลเดิมทิ้งเงียบ ๆ', async () => {
    const damaged = JSON.stringify([{ id: 'REQ-2569-007', note: 'ของเดิม' }]).slice(0, -2)
    store.set(`${KEY}requests`, damaged)
    const live = createLoanRequestService({ requests: createRequestRepository(), coreSystem: createMockCoreSystem(), clock })
    await live.submit(input(), customer).catch(() => {})
    expect([...store.values()].some((v) => v.includes(damaged))).toBe(true)
  })
  it('รายการคำขอเป็น JSON แต่ไม่ใช่รายการ เว็บยังเปิดได้', async () => {
    store.set(`${KEY}requests`, '{}')
    const s = useRequests(); await s.load()
    expect(() => s.waiting).not.toThrow()
  })
  it('ร่างที่มีไม่ครบทุกช่องยังเปิดได้', async () => {
    store.set(`${KEY}draft`, JSON.stringify({ started: true, member: { name: 'สมมติ' } }))
    const d = useDraft()
    await expect(d.load()).resolves.toBeUndefined()
    expect(() => [d.errors, d.result, d.savedResults]).not.toThrow()
  })
  it('ที่เก็บเต็ม: แจ้งว่าไม่สำเร็จ และคำขอเดิมไม่เสีย', async () => {
    const live = createLoanRequestService({ requests: createRequestRepository(), coreSystem: createMockCoreSystem(), clock })
    const { id } = await live.submit(input(), customer)
    const before = store.get(`${KEY}requests`)
    store.full = true
    await expect(live.startReview(id, staff)).rejects.toThrow()
    expect(store.get(`${KEY}requests`)).toBe(before)
  })
  it('กดล้างข้อมูลทดลอง ร่างของลูกค้าถูกล้างจริงตามที่แจ้ง', async () => {
    const pinia = createPinia(), router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { render: () => null } }] })
    setActivePinia(pinia)
    const d = useDraft(); await d.load()
    d.startSample(d.samples()[0].id); d.member.name = 'ชื่อที่ต้องหายไป'
    await new Promise((r) => setTimeout(r, 450))
    expect(store.get(`${KEY}draft`)).toContain('ชื่อที่ต้องหายไป')
    const app = createSSRApp({ render: () => null }).use(pinia).use(router).provide(ssrContextKey, {})
    await app.runWithContext(() => HomePage.setup({}, { expose() {}, emit() {}, attrs: {}, slots: {} })).clearAll()
    await nextTick(); await new Promise((r) => setTimeout(r, 450))
    expect(store.get(`${KEY}draft`) ?? '').not.toContain('ชื่อที่ต้องหายไป')
  })
})

describe('สองแท็บและการกดซ้ำ', () => {
  const tab = () => createLoanRequestService({ requests: createRequestRepository(), coreSystem: createMockCoreSystem(), clock })
  it('สองแท็บส่งคำขอพร้อมกัน ไม่มีใบไหนหาย', async () => {
    const sent = await Promise.all([tab().submit(input(), customer), tab().submit(input({ amount: 600000 }), customer)])
    expect(new Set(sent.map((r) => r.id)).size).toBe(2)
    expect(await createRequestRepository().list()).toHaveLength(2)
  })
  it('สองแท็บแก้คนละคำขอพร้อมกัน งานของทั้งสองแท็บยังอยู่', async () => {
    const a = tab(), b = tab()
    const one = await a.submit(input(), customer), two = await a.submit(input(), customer)
    await Promise.all([a.startReview(one.id, staff), b.startReview(two.id, staff)])
    expect((await createRequestRepository().list()).map((r) => r.status)).toEqual(['reviewing', 'reviewing'])
  })
  it('สองแท็บแก้คำขอเดียวกันพร้อมกัน คนที่ช้ากว่าต้องรู้ ไม่ทับงานคนแรกเงียบ ๆ', async () => {
    let n = 0
    const ticking = { ...clock, now: () => `2026-12-01T00:00:0${n++}Z` }
    const mk = () => createLoanRequestService({ requests: createRequestRepository(), coreSystem: createMockCoreSystem(), clock: ticking })
    const a = mk(), b = mk(), { id } = await a.submit(input(), customer)
    await a.startReview(id, staff)
    const both = await Promise.allSettled([a.setCheck(id, 'member.salary', { done: true, value: 41000 }), b.setCheck(id, 'member.shares', { done: true, value: 5000 })])
    expect(both.map((x) => x.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(both.find((x) => x.reason).reason.message).toContain('อีกหน้าจอ')
  })
  it('สองแท็บออกเลขสัญญาพร้อมกัน เลขไม่ซ้ำ', async () => {
    const no = await Promise.all([createMockCoreSystem(), createMockCoreSystem()].map((c) => c.recordLoan({ input: input() })))
    expect(new Set(no.map((x) => x.contractNo)).size).toBe(2)
  })
  it('ตัวนับเลขสัญญาเสีย ต้องไม่ออกเลขซ้ำกับสัญญาที่บันทึกแล้ว', async () => {
    const live = tab(), no = []
    for (let k = 0; k < 2; k++) {
      const { id } = await live.submit(input(), customer); await live.startReview(id, staff)
      const rows = JSON.parse(store.get(`${KEY}requests`)), r = rows.find((x) => x.id === id)
      r.checks = Object.fromEntries(checklistOf(r).map((i) => [i.id, { done: true, value: i.value }])); store.set(`${KEY}requests`, JSON.stringify(rows))
      await live.verify(id, staff)
      const done = await live.record(id, staff).catch(() => null)
      if (done) no.push(done.record.contractNo)
      store.set(`${KEY}contracts`, '{"2570":')
    }
    expect(new Set(no).size).toBe(no.length)
  }, 15000)
  it('กดติ๊กรัว ๆ ในแท็บเดียว ทุกค่าถูกเก็บ และกดบันทึกซ้ำได้เลขสัญญาเดียว', async () => {
    const s = useRequests()
    const { id } = await s.run('submit', input({ payoutDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10) }, { debts: [] }), customer)
    s.run('startReview', id, staff)
    const items = checklistOf(await createRequestRepository().get(id))
    await Promise.all(items.map((i) => s.run('setCheck', id, i.id, { done: true, value: i.value })))
    expect(Object.keys(s.byId(id).checks)).toHaveLength(items.length)
    await s.run('verify', id, staff)
    const twice = await Promise.allSettled([s.run('record', id, staff), s.run('record', id, staff)])
    expect(twice.map((x) => x.status)).toEqual(['fulfilled', 'rejected'])
    expect(Object.values(JSON.parse(store.get(`${KEY}contracts`)))).toEqual([1])
  }, 30000)
})

describe('สถานะและรายการตรวจ', () => {
  it('ทุกคำสั่งแก้ไขถูกปฏิเสธหลังยืนยันและหลังบันทึก และผู้กดผิดบทบาททำไม่ได้', async () => {
    const id = await reviewing()
    await expect(svc.verify(id, customer)).rejects.toThrow()
    await svc.verify(id, staff)
    const locked = async () => {
      const before = clone(repo.m.get(id))
      const tries = [() => svc.setCheck(id, 'member.salary', { done: true, value: 1 }), () => svc.setTerms(id, { shareRate: 0.12 }), () => svc.addDebt(id, { ...bank }), () => svc.removeDebt(id, 'b'),
        () => svc.returnToCustomer(id, { note: 'x', flagged: [] }, staff), () => svc.resubmit(id, input(), customer), () => svc.startReview(id, staff), () => svc.verify(id, staff), () => svc.record(id, customer)]
      for (const t of tries) await expect(t()).rejects.toThrow()
      expect(repo.m.get(id)).toEqual(before)
    }
    await locked()
    await svc.record(id, staff)
    await locked()
    await expect(svc.reopen(id, staff)).rejects.toThrow()
  })
  it('แบบฟอร์มพิมพ์จากก้อนที่บันทึก แม้ข้อมูลต้นทางของคำขอถูกเปลี่ยน', async () => {
    const r = await recorded(), before = await html(CalculationSheet, { request: r }, [r])
    const moved = clone(r)
    Object.assign(moved.input.policy, { interestRate: 0.2, shareRate: 0.5 }); moved.input.member.salary = 1; moved.staff = { payoutDate: '2030-01-01', shareRate: 0.9 }; moved.checks = {}
    expect(await html(CalculationSheet, { request: moved }, [moved])).toBe(before)
  })
  it('ลูกค้าลบหนี้ออกตอนส่งแก้ไข ต้องยืนยันใหม่ว่าไม่มีหนี้อื่นนอกจากที่แจ้ง', async () => {
    const id = await reviewing()
    await svc.returnToCustomer(id, { note: 'ดูวงเงิน', flagged: [] }, staff)
    const r = await svc.resubmit(id, { ...input(), debts: input().debts.filter((d) => d.id !== 'b') }, customer)
    expect(r.checks['confirm.bureau']).toBeUndefined()
  })
  it('เปลี่ยนวันจ่ายจนช่วงค่างวดที่ลูกค้าเลือกใช้ไม่ได้ ต้องยืนยันไม่ผ่าน ไม่ใช่บันทึกเป็นเท่ากันทุกงวด', async () => {
    const plan = { amount: 120000, years: 3, payoutDate: '2026-12-01', steps: [{ amount: 3700, months: 35 }] }
    const { id } = await svc.submit(input(plan, { debts: [] }), customer)
    await svc.startReview(id, staff)
    await svc.setTerms(id, { payoutDate: '2026-12-31' })
    await checkAll(id)
    expect(await svc.verify(id, staff).then((r) => r.status, () => 'ปฏิเสธ')).toBe('ปฏิเสธ')
  })
  it('รายการที่ไม่อยู่ในรายการตรวจ เขียนทับระเบียบหรือแผนไม่ได้', async () => {
    const id = await reviewing(), before = effectiveInput(repo.m.get(id))
    for (const k of ['policy.interestRate', 'plan.amount', 'debt.x.close', 'member.salary.extra']) await svc.setCheck(id, k, { done: true, value: 0 }).catch(() => {})
    expect(effectiveInput(repo.m.get(id))).toEqual(before)
  })
  it('รายการตรวจที่ชื่อแปลก ไม่แตะ prototype ของทั้งระบบ', () => {
    const r = { input: input(), staff: { payoutDate: '2026-12-20', shareRate: 0.15 }, checks: JSON.parse('{"__proto__.auditMark":{"done":true,"value":1}}') }
    try { effectiveInput(r) } catch { /* ปฏิเสธก็ได้ */ }
    const leaked = {}.auditMark
    delete Object.prototype.auditMark
    expect(leaked).toBeUndefined()
  })
  it('หนี้ที่เจ้าหน้าที่พบ: แก้ยอดแล้วดอกเบี้ยต้องตรวจใหม่ ค่าที่แก้อยู่ครบหลังส่งแก้ไขจนถึงสัญญา', async () => {
    const id = await reviewing()
    await svc.addDebt(id, { type: 'own_emergency', balance: 20000, monthly: 1000, lastPaidDate: '2026-11-30', close: true })
    await checkAll(id)
    let r = await svc.setCheck(id, 'debt.staff1.balance', { done: true, value: 25000 })
    expect(r.checks['debt.staff1.interestOverride']).toBeUndefined()
    expect(r.checks['debt.x.interestOverride'].done).toBe(true)
    await svc.returnToCustomer(id, { note: 'ดูวงเงิน', flagged: [] }, staff)
    r = await svc.resubmit(id, input({ amount: 600000 }), customer)
    expect(r.checks['debt.staff1.balance'].value).toBe(25000)
    await svc.startReview(id, staff)
    for (const i of checklistOf(repo.m.get(id))) if (!repo.m.get(id).checks[i.id]) await svc.setCheck(id, i.id, { done: true, value: i.value })
    await svc.verify(id, staff)
    const { record } = await svc.record(id, staff)
    expect(record.result.closing.find((d) => d.id === 'staff1')).toMatchObject({ principal: 25000, byStaff: true })
    expect(record.journal.balanced && record.transfers.matchesBank).toBe(true)
  })
  it('คำสั่งไม่แก้ข้อมูลที่รับเข้ามา', async () => {
    const i = input({ steps: [{ amount: 4010, months: 24 }] }), copy = clone(i)
    const id = await reviewing(i)
    const debt = { type: 'institution', lender: 'บัตรสอง', balance: 5000, monthly: 200, close: false }, raw = clone(debt)
    const r = await svc.addDebt(id, debt)
    const seen = clone(r); checklistOf(r); effectiveInput(r)
    expect([i, debt, r]).toEqual([copy, raw, seen])
  })
})

describe('ขอบเขตของแต่ละชั้น', () => {
  const imports = (dir) => readdirSync(dir).filter((f) => f.endsWith('.js')).flatMap((f) => [...readFileSync(`${dir}/${f}`, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => `${f} ${m[1]}`))
  it('domain นำเข้าเฉพาะ domain และ application นำเข้าเฉพาะ domain กับชั้นเดียวกัน', () => {
    const domain = imports('src/domain'), application = imports('src/application')
    expect(domain.length).toBeGreaterThan(10)
    expect(domain.filter((x) => !/ \.\/\w+\.js$/.test(x))).toEqual([])
    expect(application.filter((x) => !/ (\.\/|\.\.\/domain\/)\w+\.js$/.test(x))).toEqual([])
  })
})
