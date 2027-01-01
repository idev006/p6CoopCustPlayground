// ข้อความเตือนตอนกรอก: อายุใกล้เกณฑ์ ค่าติดลบ และช่องระเบียบที่ใช้ไม่ได้
import { describe, expect, it } from 'vitest'
import { birthYearError, tooOldNote } from '../src/application/profileQuestions.js'
import { hasMinus, readNumber } from '../src/domain/digits.js'
import { DEFAULT_POLICY, POLICY_FIELDS, policyProblems } from '../src/domain/policy.js'

describe('อายุที่กรอกได้แต่ผ่อนสั้นที่สุดก็เกินเกณฑ์ 67 ปี', () => {
  const note = (age, payout = '2026-12-20') => tooOldNote(2569 - age, payout, DEFAULT_POLICY)
  it('65 ปีผ่อน 2 ปีจบที่ 67 พอดี ไม่เตือน ส่วน 66 และ 67 เตือนพร้อมอายุที่จบ', () => {
    expect(note(65)).toBe('')
    expect(note(66)).toContain('จบตอนอายุ 68')
    expect(note(67)).toContain('จบตอนอายุ 69')
    for (const age of [66, 67]) expect(birthYearError(2569 - age, '2026-12-01', DEFAULT_POLICY)).toBe('')
  })
  it('นับอายุ ณ ปีที่รับเงิน และใช้เกณฑ์จากระเบียบ', () => {
    expect(note(65, '2027-01-10')).toContain('อายุ 66 ปี')
    expect(tooOldNote(2503, '2026-12-20', { ...DEFAULT_POLICY, maxEndAge: 70 })).toBe('')
    expect(tooOldNote(null, '2026-12-20', DEFAULT_POLICY)).toBe('')
  })
})

it('รู้ว่าผู้ใช้พิมพ์เครื่องหมายลบนำหน้าตัวเลข', () => {
  expect(['-5000', ' - 5,000', '−5000', '–๕๐๐๐'].map(hasMinus)).toEqual([true, true, true, true])
  expect(['5000', '', null, '-', '5-6'].map(hasMinus)).toEqual([false, false, false, false, false])
  expect(readNumber('-5,000')).toBe(5000)
})

describe('ระเบียบที่กรอกผิด บอกเป็นรายช่อง', () => {
  const form = (patch) => ({ ...Object.fromEntries(POLICY_FIELDS.map((f) => [f.key, f.percent ? DEFAULT_POLICY[f.key] * 100 : DEFAULT_POLICY[f.key]])), ...patch })
  const bad = (patch) => policyProblems(form(patch), DEFAULT_POLICY)
  it('ค่าเริ่มต้นผ่านทุกช่อง และส่วนลดเบี้ย 0% ใช้ได้', () => {
    expect(bad({})).toEqual({})
    expect(bad({ insuranceDiscount: 0 })).toEqual({})
  })
  it('ชี้เฉพาะช่องที่ผิดพร้อมเหตุผล', () => {
    expect(bad({ interestRate: 0, shareRate: 100, maxEndAge: null })).toEqual({ interestRate: 'ต้องมากกว่า 0', shareRate: 'ต้องน้อยกว่า 100%', maxEndAge: 'กรอกตัวเลขในช่องนี้' })
    expect(bad({ maxYears: 50, maxEndAge: 5, interestRate: 99 })).toEqual({ maxYears: 'ต้องไม่เกิน 20 ปี', maxEndAge: 'ต้องอย่างน้อย 50 ปี', interestRate: 'ต้องไม่เกิน 20%' })
    expect(bad({ maxYears: 12.5, maxEndAge: 150 })).toEqual({ maxYears: 'กรอกเป็นปีเต็ม', maxEndAge: 'ต้องไม่เกิน 80 ปี' })
    expect(bad({ maxLoan: 50000, maxYears: 1 })).toEqual({ maxLoan: 'ต้องมากกว่าวงเงินขั้นต่ำ 50,000 บาท', maxYears: 'ต้องอย่างน้อย 2 ปี' })
  })
})
