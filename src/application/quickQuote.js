// ถามเร็ว: ใส่ไม่กี่ช่องก็รู้ว่าถูกหักอะไร ได้เงินเท่าไร ผ่อนกี่งวด งวดละเท่าไร ใช้สูตรชุดเดียวกับหน้าลองเล่นทั้งหมด
import { yearBE } from '../domain/dates.js'
import { calculateLoan } from '../domain/loan.js'
import { nn, pmt, roundUpTo } from '../domain/money.js'
import { birthYearError } from './profileQuestions.js'

export const newQuick = () => ({ amount: 500000, by: 'months', months: 120, budget: 6000, birthYear: null, gender: null, shares: 0, payoff: null })

export const levelPay = (amount, months, policy) => roundUpTo(pmt(policy.interestRate, months, nn(amount)), policy.roundStep)

/** รู้ว่าผ่อนไหวเดือนละเท่าไร หาจำนวนงวดน้อยที่สุดที่ค่างวดไม่เกินนั้น null = ผ่อนนานสุดแล้วก็ยังเกิน */
export function monthsForBudget(amount, budget, policy, max) {
  for (let n = policy.minYears * 12; n <= max; n++) if (levelPay(amount, n, policy) <= nn(budget)) return n
  return null
}

/** ส่วนที่ส่งต่อให้หน้าลองเล่น เจ้าหนี้เว้นว่างไว้ให้ลูกค้ากรอกเองภายหลัง */
export const quickParts = (q, months) => ({
  member: { birthYear: q.birthYear, gender: q.gender, shares: nn(q.shares) },
  debts: nn(q.payoff) ? [{ id: 'quick', type: 'institution', lender: '', balance: nn(q.payoff), monthly: 0, shareOffset: 0, lastPaidDate: null, close: true }] : [],
  plan: { amount: nn(q.amount), years: months / 12 },
})

export function quickQuote(q, { policy, today, payoutDate }) {
  const min = policy.minYears * 12, most = policy.maxYears * 12
  const yearError = q.birthYear ? birthYearError(q.birthYear, today, policy) : ''
  const age = q.birthYear && !yearError ? yearBE(payoutDate) - q.birthYear : null
  const ageMax = age == null ? most : Math.min(most, (policy.maxEndAge - age) * 12)
  const tooOld = ageMax < min
  const max = Math.max(min, ageMax)
  const known = age != null && !!q.gender // เบี้ยขึ้นกับอายุและเพศ ไม่รู้ก็ไม่เดา
  const calc = (months) => {
    const p = quickParts(q, months)
    return calculateLoan({ ...p, policy, plan: { ...p.plan, payoutDate, insuranceMode: 'full', steps: [], ...(known ? {} : { premiumOverride: 0 }) } })
  }
  const asked = Math.min(most, Math.max(min, Math.round(nn(q.months)) || min))
  const found = q.by === 'budget' ? monthsForBudget(q.amount, q.budget, policy, max) : null
  // คำตอบต้องเป็นแผนที่ทำได้จริง อายุไม่ถึงจำนวนงวดที่ถาม ให้คิดที่จำนวนงวดนานสุดที่ผ่อนได้
  let result = calc(q.by === 'budget' ? found ?? max : Math.min(asked, max))
  // "ผ่อนไหวเดือนละ" รวมงวดสุดท้ายด้วย เพิ่มงวดจนยอดที่เหลือไม่เกินงบ หาไม่ได้จึงใช้แผนเดิม
  if (found) for (let n = found, r = result; n <= max; r = calc(++n)) if (r.lastPayment <= nn(q.budget)) { result = r; break }
  const options = []
  for (let y = policy.minYears; y * 12 <= max; y++) if ([2, 3, 5, 7, 10, 12, 15, 20].includes(y) || y * 12 === max) options.push(calc(y * 12))
  return { result, options, known, yearError, tooOld, max, overAge: q.by !== 'budget' && asked > max, overBudget: q.by === 'budget' && found == null }
}
