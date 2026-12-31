import { nn, round2 } from './money.js'
import { RATES } from './premiumRates.js'

export const GENDERS = { male: 'ชาย', female: 'หญิง' }
export const INSURANCE_LIMITS = { minAge: 25, maxAge: 70, minTerm: 2, maxTerm: 20, minCapital: 100000, maxCapital: 3000000 }
/** จำนวนปีที่ทำประกันได้ตามอายุ */
export const insurableTerms = (gender, age) => (RATES[gender]?.[age] ?? []).map((_, i) => i + 2)
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))

/**
 * เบี้ยประกันกลุ่มแบบ 874 สหสินเกื้อทรัพย์ ตาม doc/ตารางเบี้ย.xlsx
 * อัตราสุทธิปัด 2 ตำแหน่งก่อน แล้วคูณทุน ตรงกับใบเสนอเบี้ยและเคสจริงถึงสตางค์
 * นอกช่วงของตาราง: ใช้อัตราใกล้สุดเพื่อให้คำนวณต่อได้ และบอกเหตุผลใน note เสมอ
 */
export function quotePremium({ gender, age, years, capital, discount = 0.2 }) {
  const cap = nn(capital)
  if (!cap) return { premium: 0, rate: 0, grossRate: 0, gross: 0, discount: 0, note: '' }
  const L = INSURANCE_LIMITS
  const table = RATES[gender] ?? RATES.male
  const row = table[clamp(Math.round(age) || L.minAge, L.minAge, L.maxAge)]
  const lastTerm = row.length + 1
  const grossRate = row[clamp(Math.round(years), L.minTerm, lastTerm) - 2]
  const rate = round2(grossRate * (1 - discount))
  let note = ''
  if (!RATES[gender]) note = 'ยังไม่ระบุเพศ'
  else if (age < L.minAge || age > L.maxAge) note = `ตารางเบี้ยมีเฉพาะอายุ ${L.minAge}–${L.maxAge} ปี`
  else if (years < L.minTerm || years > lastTerm) note = `อายุ ${age} ปี ทำประกันได้ ${L.minTerm}–${lastTerm} ปี`
  else if (cap < L.minCapital) note = 'ทุนประกันต่ำกว่า 100,000 บาท'
  else if (cap > L.maxCapital) note = 'ทุนประกันเกิน 3,000,000 บาท'
  const premium = round2((cap * rate) / 1000)
  const gross = round2((cap * grossRate) / 1000)
  return { premium, rate, grossRate, gross, discount: round2(gross - premium), note }
}
