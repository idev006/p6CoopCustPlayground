/** ๐-๙ เป็น 0-9 แป้นพิมพ์ไทยบางรุ่นให้เลขไทย */
export const arabicDigits = (s) => String(s ?? '').replace(/[๐-๙]/g, (c) => c.charCodeAt(0) - 0x0e50)

/** พิมพ์เครื่องหมายลบนำหน้าตัวเลข ทุกช่องรับเฉพาะค่าบวก จึงต้องบอกว่าตัดออกแล้ว */
export const hasMinus = (raw) => /^\s*[-−–]\s*\d/.test(arabicDigits(raw))

const WORDS = { ล้าน: 1e6, แสน: 1e5, หมื่น: 1e4, พัน: 1e3 }
/** อ่านจำนวนที่คนพิมพ์หรือวางมา: "1.2 ล้าน" "๕๐๐,๐๐๐" และ "10 ปี" ในช่องงวด ว่าง = null */
export function readNumber(raw, unit = '') {
  const s = arabicDigits(raw).replace(/,/g, '')
  const words = [...s.matchAll(/(\d+(?:\.\d+)?)\s*(ล้าน|แสน|หมื่น|พัน)/g)]
  if (words.length) return words.reduce((t, [, n, w]) => t + Number(n) * WORDS[w], 0)
  const digits = s.replace(/[^\d.]/g, '')
  if (!digits) return null
  const n = Number(digits) || 0
  return unit === 'งวด' && /\d\s*ปี/.test(s) ? n * 12 : n
}
