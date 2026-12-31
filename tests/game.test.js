import { describe, expect, it } from 'vitest'
import { calculateLoan } from '../src/domain/loan.js'
import { evaluateGates } from '../src/domain/gates.js'
import { costOf, describeMove, readBoard } from '../src/domain/game.js'
import { DEFAULT_POLICY } from '../src/domain/policy.js'
import { legalPlans, maxYearsFor, suggestPlan } from '../src/domain/solver.js'
import { COINS, shareCoins } from '../src/ui/shareCoins.js'
import { sampleMembers } from '../src/infrastructure/sampleMembers.js'

const ctxOf = (i, over = {}) => {
  const s = sampleMembers('2026-11-30')[i]
  return { member: s.member, debts: s.debts, policy: { ...DEFAULT_POLICY }, plan: { goal: s.goal, wantCash: s.wantCash ?? 0, amount: s.amount, years: s.years, payoutDate: '2027-01-14', insuranceMode: 'full', ...over } }
}
const apply = (ctx, p) => ({ ...ctx, plan: { ...ctx.plan, ...p } })
const meter = (b, id) => b.meters.find((m) => m.id === id)

describe('ภารกิจ', () => {
  it.each([[0, 'lighter'], [0, 'cheap'], [0, 'cash'], [1, 'lighter'], [1, 'cheap'], [1, 'cash']])('ตัวอย่าง %i ภารกิจ %s: เฉลยผ่านทุกเกณฑ์และทำภารกิจสำเร็จ', (i, goal) => {
    const ctx = ctxOf(i, { goal, wantCash: 100000 })
    const solved = apply(ctx, suggestPlan(ctx, goal))
    expect(evaluateGates(calculateLoan(solved), solved).every((g) => g.ok)).toBe(true)
    const b = readBoard(solved)
    expect(b.mission.done).toBe(true)
    if (goal !== 'cash') expect(meter(b, goal === 'cheap' ? 'cost' : 'monthly').fill).toBe(1)
  })
  it('ไม่มีแผนใดที่ผ่านกติกาดีกว่าเฉลย', () => {
    const ctx = ctxOf(0)
    const light = calculateLoan(apply(ctx, suggestPlan(ctx, 'lighter')))
    const cheap = calculateLoan(apply(ctx, suggestPlan({ ...ctx, plan: { ...ctx.plan, goal: 'cheap' } }, 'cheap')))
    for (let years = 2; years <= maxYearsFor(ctx); years++) for (let amount = 1400000; amount <= 2200000; amount += 10000) {
      const c = apply(ctx, { years, amount }); const r = calculateLoan(c)
      if (evaluateGates(r, c).every((g) => g.ok)) expect(r.debtAfter).toBeGreaterThanOrEqual(light.debtAfter)
      const k = apply(c, { goal: 'cheap' })
      if (evaluateGates(r, k).every((g) => g.ok)) expect(costOf(r)).toBeGreaterThanOrEqual(costOf(cheap))
    }
  })
  it('หมดหนี้เร็วสุดกับจ่ายรวมน้อยสุดคือแผนเดียวกัน จึงเป็นภารกิจเดียว', () => {
    for (const i of [0, 1]) {
      const ctx = ctxOf(i, { goal: 'cheap' })
      expect(suggestPlan(ctx, 'cheap').years).toBe(Math.min(...legalPlans(ctx).map((p) => p.years)))
    }
  })
  it('กู้เกินไม่ช่วยให้มาตรวัดใดดีขึ้น และภารกิจเงินก้อนไม่สำเร็จ', () => {
    const ctx = ctxOf(1); const fit = apply(ctx, suggestPlan(ctx, 'cash'))
    const over = apply(fit, { amount: fit.plan.amount + 100000 })
    const a = readBoard(fit), b = readBoard(over)
    a.meters.forEach((m, i) => expect(b.meters[i].fill).toBeLessThanOrEqual(m.fill))
    expect(b.mission).toMatchObject({ done: false, hint: 'ลดวงเงินกู้' })
  })
  it('คำใบ้พาไปถูกทาง และบอกเมื่อไม่มีแผนที่ผ่าน', () => {
    expect(readBoard(ctxOf(0)).mission).toMatchObject({ done: false, hint: 'ผ่อนนานขึ้น' })
    expect(readBoard(ctxOf(0, { goal: 'cheap' })).mission.hint).toBe('ผ่อนสั้นลง')
    const poor = ctxOf(0); poor.member = { ...poor.member, salary: 9000 }
    expect(readBoard(poor)).toMatchObject({ blocked: true, mission: { done: false, plan: null } })
  })
  it('คนไม่มีหนี้เดิมก็ผ่านได้', () => {
    const ctx = { ...ctxOf(1, { goal: 'lighter' }), debts: [] }
    expect(readBoard(ctx).blocked).toBe(false)
  })
})

describe('ผลของการขยับ', () => {
  it('ผ่อนสั้นลง: ต่อเดือนเพิ่ม จ่ายรวมลด ตรงกับผลต่างจริง', () => {
    const a = ctxOf(0), b = apply(a, { years: 8 })
    const m = describeMove(a, b), x = calculateLoan(a), y = calculateLoan(b)
    expect(m.causes).toEqual([{ kind: 'years', delta: -2 }])
    expect(m.monthly).toBeCloseTo(y.debtAfter - x.debtAfter, 2)
    expect(m.cost).toBeCloseTo(costOf(y) - costOf(x), 2)
    expect(m.monthly).toBeGreaterThan(0)
    expect(m.cost).toBeLessThan(0)
  })
  it('บอกเกณฑ์ที่เพิ่งหลุด และหนี้ที่เพิ่งเลิกปิด', () => {
    const a = ctxOf(0)
    expect(describeMove(a, apply(a, { amount: 1000000 })).failed).toContain('เงินกู้พอปิดหนี้ที่เลือก')
    const b = { ...a, debts: a.debts.map((d) => (d.id === 'd2' ? { ...d, close: false } : d)) }
    expect(describeMove(a, b).causes).toMatchObject([{ kind: 'debt', close: false }])
  })
  it('เปลี่ยนแค่ภารกิจ ไม่นับเป็นการขยับ', () => { const a = ctxOf(0); expect(describeMove(a, apply(a, { goal: 'cash' }))).toBeNull() })
})

describe('แบ่งเหรียญ', () => {
  it.each([[[1315000, 244500, 225519, 4981], 1790000], [[640000, 150000, 30000, 180000], 1000000], [[1315000, 231000, 214356, -60356], 1700000], [[0, 0, 100, 499900], 500000]])('%j', (amounts, total) => {
    const n = shareCoins(amounts, total)
    expect(n.reduce((a, b) => a + b)).toBe(COINS)
    amounts.forEach((a, i) => (a > 0 ? expect(n[i]).toBeGreaterThanOrEqual(1) : expect(n[i]).toBe(0)))
  })
})
