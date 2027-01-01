// ข้อความต้องตรงกับความจริงของแผน และไม่ขัดกันเอง
import { describe, expect, it } from 'vitest'
import { newQuick, quickQuote } from '../src/application/quickQuote.js'
import { evaluateGates } from '../src/domain/gates.js'
import { calculateLoan } from '../src/domain/loan.js'
import { DEFAULT_POLICY as policy } from '../src/domain/policy.js'
import { transition } from '../src/domain/workflow.js'
import { topUpText } from '../src/ui/format.js'

const ctx = (member, plan, debts = []) => ({ policy, debts, member: { name: 'สมมติ', gender: 'male', birthYear: 2530, salary: 40000, shares: 0, monthlyShare: 300, otherDeductions: 0, ...member }, plan: { goal: 'lighter', amount: 500000, years: 10, payoutDate: '2026-12-20', insuranceMode: 'full', steps: [], ...plan } })
const fixOf = (c, id) => evaluateGates(calculateLoan(c), c).find((g) => g.id === id)

describe('แผนที่ไม่มีทางผ่าน คำแนะนำไปทางเดียวกัน', () => {
  const bank = { id: 'a', type: 'institution', lender: 'ธนาคารสมมติ', balance: 1200000, monthly: 13000, close: true }
  it('เงินขาดและเงินเดือนไม่พอ: ไม่ชวนกู้เพิ่ม และไม่บอกว่ากู้พอดีแล้ว', () => {
    const c = ctx({ salary: 11000 }, { amount: 1400000, years: 20 }, [bank])
    const [cash, salary] = ['cash', 'salary'].map((id) => fixOf(c, id))
    expect([cash.ok, salary.ok]).toEqual([false, false])
    expect(cash.fix).not.toContain('กู้แค่พอดี')
    expect(cash.fix).toContain('ปรึกษาเจ้าหน้าที่')
    expect(salary.fix).not.toContain('พอดีแล้ว')
  })
  it('เงินขาดแต่เงินเดือนพอ ยังแนะนำกู้แค่พอดีเหมือนเดิม', () => {
    expect(fixOf(ctx({ salary: 90000 }, { amount: 1200000 }, [bank]), 'cash')).toMatchObject({ ok: false, fix: expect.stringContaining('กู้แค่พอดี') })
  })
})

it('ใช้ประกันเดิมต่อ บอกทุนเดิมและทุนที่ทำเพิ่ม', () => {
  // ทุนที่ต้องมี 500,000 − หุ้นที่ซื้อ 75,000 = 425,000
  const r = (existingInsurance, insuranceMode = 'topup') => calculateLoan(ctx({ existingInsurance }, { insuranceMode }))
  expect(topUpText(r(180000))).toMatch(/ประกันเดิมทุน 180,000 ต่อ ทำเพิ่มทุน 245,000 .*วันหมดอายุ/)
  expect(topUpText(r(600000))).toContain('ไม่ต้องทำเพิ่ม')
  expect(topUpText(r(180000, 'full'))).toBe('')
})

it('หน้าคำนวณเร็วบอกเหตุผลจริงที่ยังไม่รู้เบี้ย', () => {
  const why = (x) => quickQuote({ ...newQuick(), ...x }, { policy, today: '2026-12-01', payoutDate: '2026-12-20' }).premiumWhy
  expect(why({})).toBe('กรอกปีเกิดกับเพศ เพื่อรู้ยอดนี้')
  expect(why({ birthYear: 2530 })).toBe('เลือกเพศ เพื่อรู้ยอดนี้')
  expect(why({ gender: 'male' })).toBe('กรอกปีเกิด เพื่อรู้ยอดนี้')
  expect(why({ birthYear: 2497, gender: 'male' })).toContain('เกินเกณฑ์ 67 ปี')
  expect(why({ birthYear: 2530, gender: 'male' })).toBe('')
})

it('สถานะถูกเปลี่ยนไปก่อน บอกเป็นภาษาไทย ไม่มีชื่อคำสั่งในโค้ด', () => {
  const say = () => transition({ status: 'reviewing', history: [] }, 'record', { role: 'staff', name: 'ก' }, '2026-12-01')
  expect(say).toThrow('กำลังตรวจ')
  expect(say).not.toThrow(/[a-z]{3}/i)
})
