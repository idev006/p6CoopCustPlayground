import { isTooOld } from '../domain/gates.js'
import { yearBE } from '../domain/dates.js'
// คำถามในหน้า "ข้อมูลของฉัน" เรียงจากง่ายไปยาก หนึ่งหน้าถามเรื่องเดียว
// keys = ช่องบังคับของกลุ่มนั้น ตรงกับชื่อใน draft.errors
export const QUESTIONS = [
  { id: 'name', short: 'ชื่อและสังกัด', title: 'คุณชื่ออะไร', hint: 'ใช้ในแบบฟอร์มที่เจ้าหน้าที่จะพิมพ์ให้เซ็น', keys: ['name'] },
  { id: 'age', short: 'ปีเกิดและเพศ', title: 'เกิดปีไหน', hint: 'ใช้คิดเบี้ยประกัน และดูว่าผ่อนได้นานสุดกี่งวด', keys: ['birthYear', 'gender'] },
  { id: 'pay', short: 'เงินเดือน', title: 'เงินเดือนเท่าไร', hint: 'หยิบสลิปเงินเดือนล่าสุดมาดูได้เลย', keys: ['salary'] },
  { id: 'share', short: 'หุ้นและประกัน', title: 'มีหุ้นกับ สอ.ภ.6 เท่าไร', hint: 'ยังไม่เป็นสมาชิก กดถัดไปได้เลย', keys: [] },
  { id: 'debt', short: 'หนี้ที่มีอยู่', title: 'ตอนนี้มีหนี้อะไรบ้าง', hint: 'แตะชนิดหนี้เพื่อเพิ่มทีละก้อน จะปิดก้อนไหนค่อยเลือกในหน้าถัดไป', keys: ['debt.'] },
]
export const DONE = 'all'
export const errorsOf = (q, errors) => Object.keys(errors).filter((k) => q.keys.some((x) => (x.endsWith('.') ? k.startsWith(x) : k === x)))

/**
 * คำถามที่ควรเปิด: กลับมาแก้ได้ทุกข้อที่เคยตอบ แต่ข้ามไปข้อที่ยังไม่ถึงไม่ได้
 * answered = จำนวนข้อที่กดถัดไปแล้ว ครบทุกข้อจึงเปิดหน้าสรุปได้
 */
export function questionFor(wanted, answered, errors) {
  const at = wanted === DONE ? QUESTIONS.length : QUESTIONS.findIndex((q) => q.id === wanted)
  if (at >= 0 && at <= answered) return wanted
  const bad = QUESTIONS.slice(0, answered).find((q) => errorsOf(q, errors).length)
  return bad?.id ?? QUESTIONS[answered]?.id ?? DONE
}

/** บอกสาเหตุจริงที่ปีเกิดใช้ไม่ได้ ว่าง = ใช้ได้ */
export function birthYearError(birthYear, today, policy) {
  if (birthYear && !Number.isInteger(Number(birthYear))) return 'กรอกปีเกิดเป็นปีเต็ม เช่น 2525'
  const now = yearBE(today), age = now - Number(birthYear || 0)
  if (age >= 18 && age <= policy.maxEndAge) return ''
  const be = Number(birthYear) + 543
  if (now - be >= 18 && now - be <= policy.maxEndAge) return `กรอกเป็น พ.ศ. ค.ศ. ${birthYear} คือ พ.ศ. ${be}`
  if (age > policy.maxEndAge && age <= 110) return `อายุ ${age} ปี เกินเกณฑ์ ${policy.maxEndAge} ปี ให้ปรึกษาเจ้าหน้าที่`
  return age >= 0 && age < 18 ? 'อายุต้อง 18 ปีขึ้นไป' : 'กรอกปีเกิดเป็น พ.ศ. เช่น 2525'
}

/** อายุยังกรอกได้ แต่แม้ผ่อนสั้นที่สุดก็จบเกินเกณฑ์ บอกตั้งแต่ตอนกรอก ว่าง = ไม่ต้องเตือน */
export function tooOldNote(birthYear, payoutDate, policy) {
  const age = yearBE(payoutDate) - Number(birthYear || 0)
  if (!birthYear || !isTooOld(age, policy)) return ''
  return `อายุ ${age} ปี ผ่อนสั้นที่สุด ${policy.minYears} ปี จะจบตอนอายุ ${age + policy.minYears} เกินเกณฑ์ ${policy.maxEndAge} ปี ลองคำนวณต่อได้ แต่ควรปรึกษาเจ้าหน้าที่ก่อน`
}
