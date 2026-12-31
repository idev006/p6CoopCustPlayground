import { nn, pmt, round2, sum } from './money.js'
import { daysBetween, yearBE } from './dates.js'
import { quotePremium } from './insurance.js'
import { summarizeSchedule } from './schedule.js'
import { fixedLast, monthsOf, planRepayment, wholeYears } from './repayment.js'

/**
 * ชนิดหนี้มีผลต่อเส้นทางเงิน จึงห้ามรวมเป็นก้อนเดียว
 *  own_*      = หนี้ สอ.ภ.6 เอง: สหกรณ์หักปิดภายใน คิดดอกเบี้ยรายวัน และลงบัญชีลดลูกหนี้
 *  other_coop = สหกรณ์อื่น: โอนเงินออกไปปิด หักลบหุ้นที่นั่นได้เมื่อลาออก
 *  institution= ธนาคาร/บัตร: โอนเงินออกไปปิด
 */
export const DEBT_TYPES = {
  own_ordinary: { label: 'เงินกู้สามัญ สอ.ภ.6', own: true, lender: 'สอ.ตำรวจภูธรภาค 6' },
  own_emergency: { label: 'เงินกู้ฉุกเฉิน สอ.ภ.6', own: true, lender: 'สอ.ตำรวจภูธรภาค 6' },
  other_coop: { label: 'สหกรณ์อื่น', own: false, lender: '' },
  institution: { label: 'ธนาคาร / บัตร / ไฟแนนซ์', own: false, lender: '' },
}

/** กรอกแยกรายการไว้ใช้ผลรวม ไม่แยกใช้ยอดเดียวที่ลูกค้าให้ */
export const deductionsOf = (member) => (member.deductions ? sum(Object.values(member.deductions), nn) : nn(member.otherDeductions))

export function settleDebt(debt, payoutDate, policy) {
  const own = !!DEBT_TYPES[debt.type]?.own
  const principal = nn(debt.balance)
  const days = own ? daysBetween(debt.lastPaidDate, payoutDate) : 0
  const interest = own
    ? debt.interestOverride ?? round2((principal * policy.interestRate * days) / policy.dayBasis)
    : 0
  const offset = debt.type === 'other_coop' ? Math.min(principal, nn(debt.shareOffset)) : 0
  return { ...debt, own, principal, days, interest: nn(interest), offset, total: round2(principal - offset + nn(interest)) }
}

/** หัวใจของระบบ: input เดียวกัน + ระเบียบเดียวกัน = คำตอบเดียวกันเสมอ ทั้งฝั่งลูกค้าและเจ้าหน้าที่ */
export function calculateLoan({ member, debts = [], plan, policy }) {
  const amount = nn(plan.amount)
  // tryRate = ลูกค้าลองอัตราอื่น มีผลเฉพาะสัญญาใหม่ ดอกเบี้ยปิดสัญญาเก่ายังใช้อัตราสหกรณ์
  const interestRate = plan.tryRate ?? policy.interestRate
  const { months, stages, issue: stageIssue } = planRepayment(amount, monthsOf(plan), plan.steps, { ...policy, interestRate, payoutDate: plan.payoutDate }, fixedLast(plan))
  const coverYears = wholeYears(months)
  const age = yearBE(plan.payoutDate) - Number(member.birthYear || 0)
  const endAge = age + coverYears

  const requiredShares = round2(amount * policy.shareRate)
  const sharesToBuy = round2(Math.max(0, requiredShares - nn(member.shares)))

  const capital = round2(Math.max(0, amount - sharesToBuy))
  const existingCapital = nn(member.existingInsurance)
  const topUp = plan.insuranceMode === 'topup' && existingCapital > 0
  const insuredCapital = topUp ? Math.max(0, capital - existingCapital) : capital
  const premiumIsQuote = plan.premiumOverride != null
  const quote = quotePremium({ gender: member.gender, age, years: coverYears, capital: insuredCapital, discount: policy.insuranceDiscount })
  const premium = premiumIsQuote ? nn(plan.premiumOverride) : quote.premium

  const settled = debts.map((d) => settleDebt(d, plan.payoutDate, policy))
  const closing = settled.filter((d) => d.close)
  const staying = settled.filter((d) => !d.close)
  const ownPayoff = sum(closing.filter((d) => d.own), (d) => d.total)
  const externalPayoff = sum(closing.filter((d) => !d.own), (d) => d.total)

  const releasedFromCoop = round2(amount - sharesToBuy - ownPayoff)
  const netCash = round2(releasedFromCoop - premium - externalPayoff)

  const rawInstallment = pmt(interestRate, months, amount)
  const installment = stages[0].amount
  // ผ่อนหลายช่วง: ทุกเกณฑ์รายเดือนคิดจากช่วงที่จ่ายมากที่สุด ไม่ให้ช่วงแรกที่เบาบังภาระจริง
  const peakInstallment = Math.max(...stages.map((s) => s.amount))
  const schedule = summarizeSchedule(amount, stages, interestRate, { payoutDate: plan.payoutDate, dayBasis: policy.dayBasis, firstInterest: policy.firstInterest })

  // หนี้ธนาคารปกติจ่ายเอง ไม่ได้ตัดผ่านสลิป จึงแยก "เหลือตามสลิป" กับ "เหลือใช้จริง"
  const viaSlip = (d) => d.type !== 'institution'
  const monthlyOf = (list) => sum(list, (d) => d.monthly)
  const salary = nn(member.salary)
  const monthlyShare = nn(member.monthlyShare)
  const otherDeductions = deductionsOf(member)
  const slipDebtLeft = monthlyOf(staying.filter(viaSlip))
  const selfPaidLeft = monthlyOf(staying.filter((d) => !viaSlip(d)))
  const slipLeft = round2(salary - peakInstallment - monthlyShare - slipDebtLeft - otherDeductions)
  const debtBefore = monthlyOf(settled)
  const debtAfter = round2(peakInstallment + slipDebtLeft + selfPaidLeft)

  return {
    payoutDate: plan.payoutDate, dayBasis: policy.dayBasis, firstInterest: policy.firstInterest, interestRate, shareRate: policy.shareRate,
    amount, months, years: months / 12, coverYears, age, endAge,
    requiredShares, sharesToBuy,
    capital, insuredCapital, existingCapital, topUp, premium, premiumIsQuote,
    premiumRate: quote.rate, premiumNote: quote.note,
    premiumGrossRate: quote.grossRate, premiumGross: quote.gross, premiumDiscount: quote.discount, premiumTable: quote.premium,
    closing, staying, ownPayoff, externalPayoff, releasedFromCoop, netCash,
    rawInstallment, installment, peakInstallment, stages, stageIssue, ...schedule,
    salary, monthlyShare, otherDeductions, slipDebtLeft, selfPaidLeft,
    slipLeft, slipLeftPct: salary ? Math.round(((slipLeft * 100) / salary) * 1e8) / 1e8 : 0, // เหลือ 20% พอดีต้องไม่กลายเป็น 19.999...
    pocketLeft: round2(slipLeft - selfPaidLeft),
    debtBefore, debtAfter, debtChange: round2(debtAfter - debtBefore),
  }
}
