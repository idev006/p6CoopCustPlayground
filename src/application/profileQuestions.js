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
