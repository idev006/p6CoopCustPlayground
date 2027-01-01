import { GENDERS } from '../domain/insurance.js'
import { installmentDate } from '../domain/schedule.js'
import { endedStages } from '../domain/stageFile.js'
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
export const monthYear = (iso) => asDate(iso).toLocaleDateString('th-TH', { month: 'short', year: 'numeric' })
export const thaiDateTime = (iso) => (iso ? asDate(iso).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–')
/** ผลที่บันทึกก่อนมีการแบ่งช่วง ไม่มี stages */
export const stagesOf = (r) => (r.stages ? endedStages(r.stages, r.stageIssue ? null : r.actualMonths) : [{ from: 1, to: r.months, months: r.months, amount: r.installment }])
/** ว่าง = ผ่อนครบตามงวดที่เลือก */
export const earlyText = (r) => (!r.stageIssue && r.actualMonths > 0 && r.actualMonths < r.months ? `ค่างวดปัดขึ้นหลักร้อย หนี้จึงหมดก่อนที่งวด ${r.actualMonths}` : '')
/** งวดสุดท้ายรวบยอดที่เหลือ บอกเมื่อมากกว่าค่างวดปกติชัดเจน */
export const lastPayText = (r) => (!r.stageIssue && r.lastPayment > stagesOf(r).at(-1).amount * 1.2 ? `งวดสุดท้ายจ่าย ${satang(r.lastPayment)} บาท มากกว่างวดปกติ เพราะดอกเบี้ยคิดเป็นรายวัน ยอดที่เหลือจึงมารวมที่งวดนี้` : '')
export const peakOf = (r) => r.peakInstallment ?? r.installment
/** ค่างวดไม่เท่ากันทุกช่วง ยอดเหลือใช้จึงเป็นของช่วงที่ผ่อนสูงสุด ต้องบอกกำกับ */
export const isStepped = (r) => new Set(stagesOf(r).map((s) => s.amount)).size > 1
export const leftText = (r) => {
  const at = isStepped(r) ? 'ช่วงที่ผ่อนสูงสุด ' : ''
  return r.pocketLeft > 0 ? `${at}จ่ายครบแล้วเหลือใช้เดือนละ ${baht(r.pocketLeft)} บาท` : `${at}เงินเดือนไม่พอ ขาดเดือนละ ${baht(-r.pocketLeft)} บาท`
}
export const payText = (r) => {
  const a = stagesOf(r).map((s) => s.amount)
  return a.length > 3 ? `${baht(Math.min(...a))}–${baht(Math.max(...a))}` : a.map(baht).join(' → ')
}
export const termText = (years) => {
  const n = Math.round((Number(years) || 0) * 12), y = Math.floor(n / 12), m = n % 12
  return `${n} งวด (${[y && `${y} ปี`, m && `${m} เดือน`].filter(Boolean).join(' ') || '0 ปี'})`
}
/** ค่าของรายการตรวจเป็นข้อความ ว่าง = ยังไม่มีข้อมูล */
export const itemText = ({ kind, value }) => (value == null || String(value).trim() === '' ? '' : kind === 'confirm' ? 'ต้องดู' : kind === 'gender' ? GENDERS[value] ?? '' : kind === 'money' ? satang(value) : kind === 'date' ? thaiDate(value) : String(value))
export const gateValue = (g) => ({
  baht: `${baht(g.value)} บาท`, pct: pct(g.value), age: `อายุ ${g.value} ปี`, stage: `ช่วงที่ ${g.value} ต้องแก้`, delta: g.value === 0 ? 'เท่าเดิม' : `${signed(g.value)} บาท`,
}[g.unit])
/** ดอกเบี้ยช่วงแรกที่ระเบียบให้เก็บแยก ว่าง = ไม่มี */
export const openingText = (r) => (r.openingInterest ? `จ่ายดอกเบี้ยช่วงแรก ${r.openingDays} วัน แยกอีก ${satang(r.openingInterest)} บาท วันที่ ${thaiDate(installmentDate(r.payoutDate, 0))} ก่อนเริ่มผ่อนงวดที่ 1` : '')

/** เบี้ยถูกลงเพราะใช้ประกันเดิมต่อ ต้องบอกทุกหน้าที่แสดงเบี้ย เพราะยอดนี้เปลี่ยนได้ถ้าประกันเดิมหมดอายุ */
export const topUpText = (r) => (r.topUp ? `ใช้ประกันเดิมทุน ${baht(r.existingCapital)} ต่อ ${r.insuredCapital ? `ทำเพิ่มทุน ${baht(r.insuredCapital)}` : 'ไม่ต้องทำเพิ่ม'} ให้เจ้าหน้าที่ดูวันหมดอายุประกันเดิมด้วย` : '')
