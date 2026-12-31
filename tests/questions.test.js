import { describe, expect, it } from 'vitest'
import { DONE, QUESTIONS, errorsOf, questionFor } from '../src/application/profileQuestions.js'

const n = QUESTIONS.length
describe('ลำดับคำถาม', () => {
  it('เริ่มใหม่ได้ข้อแรก และข้ามไปข้อที่ยังไม่ถึงไม่ได้', () => {
    for (const wanted of [undefined, 'debt', DONE, 'ไม่มีจริง']) expect(questionFor(wanted, 0, { name: 'x' })).toBe('name')
  })
  it('ย้อนไปข้อที่ตอบแล้วได้ และทำต่อจากที่ค้าง', () => {
    expect(questionFor('age', 3, {})).toBe('age')
    expect(questionFor(undefined, 3, {})).toBe('share')
    expect(questionFor(undefined, 4, {})).toBe('debt') // ยังไม่ถามเรื่องหนี้ แม้ช่องบังคับครบแล้ว
  })
  it('ตอบครบเห็นสรุป ถ้ามีข้อผิดพาไปข้อนั้น', () => {
    expect(questionFor(undefined, n, {})).toBe(DONE)
    expect(questionFor(undefined, n, { salary: 'x' })).toBe('pay')
    expect(questionFor(undefined, n, { 'debt.d1': 'x' })).toBe('debt')
  })
  it('ช่องบังคับทุกช่องมีข้อที่รับผิดชอบเพียงข้อเดียว', () => {
    for (const k of ['name', 'birthYear', 'gender', 'salary', 'debt.d1']) expect(QUESTIONS.filter((q) => errorsOf(q, { [k]: 'x' }).length)).toHaveLength(1)
  })
})
