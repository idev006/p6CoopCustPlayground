import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
// ที่เก็บของจริงอยู่ในเบราว์เซอร์ เทสต์นี้ไม่บันทึกอะไร
vi.hoisted(() => { const m = new Map(); const localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; globalThis.window ??= { localStorage, addEventListener() {} }; globalThis.localStorage ??= localStorage })
import { useDraft } from '../src/stores/draft.js'

describe('การขยับหนึ่งครั้ง', () => {
  let d
  const set = async (y, wait = 0) => { d.plan.years = y; await nextTick(); vi.advanceTimersByTime(wait) }
  beforeEach(async () => { vi.useFakeTimers(); setActivePinia(createPinia()); d = useDraft(); d.startSample(d.samples()[0].id); await set(10); d.resetHistory() })
  afterEach(() => vi.useRealTimers())
  const moved = () => d.move.causes.find((c) => c.kind === 'years').delta

  it('ลากแล้วหยุดค้างนานก็ยังเป็นครั้งเดียว ย้อนกลับได้ในครั้งเดียว', async () => {
    d.hold(true)
    await set(12, 2000); await set(16, 2000)
    d.hold(false); vi.advanceTimersByTime(400)
    expect(moved()).toBe(6)
    d.undo(); await nextTick()
    expect(d.plan.years).toBe(10)
    expect(d.past.length).toBe(0)
  })
  it('แตะครั้งเดียวเทียบกับค่าก่อนแตะ แม้เพิ่งย้อนกลับมา', async () => {
    await set(16, 400); d.undo(); await nextTick(); vi.advanceTimersByTime(400)
    d.hold(true); d.plan.years = 8; d.hold(false); await nextTick(); vi.advanceTimersByTime(400)
    expect(moved()).toBe(-2)
  })
})
