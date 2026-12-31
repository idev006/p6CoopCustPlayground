import { GENDERS } from '../domain/insurance.js'
const f0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const f2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const clean = (n) => (Object.is(Math.round(n), -0) ? 0 : n)
export const baht = (n) => f0.format(clean(Number(n) || 0))
export const satang = (n) => f2.format(Number(n) || 0)
export const pct = (n) => `${(Number(n) || 0).toFixed(1)}%`
export const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${baht(Math.abs(n))}`
// ISO วันล้วนต้องเติมเวลา ไม่เช่นนั้นจะถูกอ่านเป็น UTC
const asDate = (iso) => new Date(iso?.length === 10 ? `${iso}T00:00:00` : iso)
export const thaiDate = (iso) => (iso ? asDate(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) : '–')
export const thaiDateTime = (iso) => (iso ? asDate(iso).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–')
/** ผลที่บันทึกก่อนมีการแบ่งช่วง ไม่มี stages */
export const stagesOf = (r) => r.stages ?? [{ from: 1, to: r.months, months: r.months, amount: r.installment }]
export const peakOf = (r) => r.peakInstallment ?? r.installment
export const payText = (r) => {
  const a = stagesOf(r).map((s) => s.amount)
  return a.length > 3 ? `${baht(Math.min(...a))}–${baht(Math.max(...a))}` : a.map(baht).join(' → ')
}
export const termText = (years) => {
  const n = Math.round((Number(years) || 0) * 12), y = Math.floor(n / 12), m = n % 12
  return `${n} งวด (${[y && `${y} ปี`, m && `${m} เดือน`].filter(Boolean).join(' ') || '0 ปี'})`
}
/** ค่าของรายการตรวจเป็นข้อความ ว่าง = ยังไม่มีข้อมูล */
export const itemText = ({ kind, value }) => (value == null || String(value).trim() === '' ? '' : kind === 'gender' ? GENDERS[value] ?? '' : kind === 'money' ? satang(value) : String(value))
export const gateValue = (g) => ({
  baht: `${baht(g.value)} บาท`, pct: pct(g.value), age: `อายุ ${g.value} ปี`, stage: `ช่วงที่ ${g.value} ต้องแก้`, delta: g.value === 0 ? 'เท่าเดิม' : `${signed(g.value)} บาท`,
}[g.unit])
