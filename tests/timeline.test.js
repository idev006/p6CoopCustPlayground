import { describe, expect, it } from 'vitest'
import { buildTimeline } from '../src/domain/timeline.js'

const base = { amount: 700000, interestRate: 0.05, payoutDate: '2027-01-14', birthYear: 2530 }
const stages = [{ from: 1, to: 36, months: 36, amount: 5000 }, { from: 37, to: 60, months: 24, amount: 7000 }, { from: 61, to: 125, months: 65, amount: 9000 }]

describe('ทางไปวันหมดหนี้', () => {
  it('ตรงกับตารางผ่อน: จบงวดที่ 125 หนี้เป็นศูนย์', () => {
    const t = buildTimeline({ ...base, stages })
    expect(t.end).toBe(125)
    expect(t.points[0]).toMatchObject({ date: '2027-01-14', balance: 700000, left: 1, age: 40 })
    expect(t.points[60].balance).toBe(507948.87)
    expect(t.points[125]).toMatchObject({ date: '2037-06-30', balance: 0, age: 50 })
    expect(t).toMatchObject({ freed: 9000, freedYear: 108000 })
  })
  it('จุดระหว่างทางเรียงลำดับ และไม่มีจุดหลังวันหมดหนี้', () => {
    const { marks, points, end } = buildTimeline({ ...base, stages })
    expect(marks.map((m) => m.kind)).toEqual(['stage', 'quarter', 'stage', 'half', 'lastYear', 'free'])
    expect(marks.map((m) => m.no)).toEqual([...marks.map((m) => m.no)].sort((a, b) => a - b))
    const half = marks.find((m) => m.kind === 'half').no
    expect(points[half].balance).toBeLessThanOrEqual(350000)
    expect(points[half - 1].balance).toBeGreaterThan(350000)
    expect(marks.at(-1).no).toBe(end)
  })
  it('จ่ายไม่พอดอกเบี้ยหรือไม่มียอดกู้ ไม่มีเส้นทางให้แสดง', () => {
    const one = (amount) => [{ from: 1, to: 120, months: 120, amount }]
    expect(buildTimeline({ ...base, stages: one(100) })).toBeNull()
    expect(buildTimeline({ ...base, amount: 0, stages: one(100) })).toBeNull()
  })
})
