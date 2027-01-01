// "ด่าน" ที่ทำให้ลูกค้ารู้ว่าแผนตอนนี้ใกล้เป้าหมายแค่ไหน
import { nn } from './money.js'
import { fixedLast } from './repayment.js'

export const GOALS = {
  lighter: { label: 'ผ่อนเบาที่สุด', hint: 'จ่ายหนี้ต่อเดือนให้น้อยที่สุด' },
  cheap: { label: 'จ่ายรวมน้อยที่สุด', hint: 'หมดหนี้เร็ว เสียดอกเบี้ยและเบี้ยประกันน้อย' },
  cash: { label: 'ได้เงินก้อน', hint: 'ได้เงินที่ต้องใช้ โดยไม่กู้เกิน' },
}

/** อายุเกินเกณฑ์แม้เลือกจำนวนงวดสั้นที่สุด */
export const isTooOld = (age, policy) => age + (policy.minYears ?? 2) > policy.maxEndAge

/** เสนอเฉพาะทางที่ยังขยับได้จริง: ผ่อนนานสุดแล้วไม่บอกให้ผ่อนนานขึ้น เงินพอดีแล้วไม่บอกให้ลดวงเงิน */
function easeFix(result, { plan, policy }, spare) {
  const ways = []
  if (result.months < Math.min(policy.maxYears, policy.maxEndAge - result.age) * 12) ways.push('ผ่อนนานขึ้น')
  if (result.netCash - spare >= 10000 && result.amount > policy.minLoan) ways.push('ลดวงเงิน')
  if (result.staying.length) ways.push('ปิดหนี้ที่ยังเหลือด้วย')
  if (ways.length) return ways.join(' หรือ ')
  return result.netCash < 0 ? 'ปรึกษาเจ้าหน้าที่ ผ่อนนานสุดแล้วเงินเดือนก็ยังไม่พอ' : 'ปรึกษาเจ้าหน้าที่ แผนนี้ผ่อนนานสุดและกู้พอดีแล้ว'
}

export function evaluateGates(result, { plan, policy }) {
  const wantCash = plan.goal === 'cash' ? nn(plan.wantCash) : 0
  const min = (policy.minYears ?? 2) * 12, max = policy.maxYears * 12
  const ease = easeFix(result, { plan, policy }, wantCash)
  // กู้เพิ่มให้พอปิดหนี้ = ค่างวดสูงขึ้น ถ้าเงินเดือนไม่พออยู่แล้วและไม่มีทางผ่อนเบาลง อย่าแนะนำให้กู้เพิ่ม
  const stuck = ease.startsWith('ปรึกษา') && (result.slipLeftPct < policy.minSalaryLeftPct || result.pocketLeft <= 0)
  const inRange = result.months >= min && result.months <= max
  const gates = [
    {
      id: 'cash', label: result.closing.length ? 'เงินกู้พอปิดหนี้ที่เลือก' : 'เงินกู้พอค่าหุ้นและประกัน',
      ok: result.netCash >= 0, fix: stuck ? `${result.closing.length ? 'เลือกปิดหนี้น้อยลง หรือ' : ''}ปรึกษาเจ้าหน้าที่ กู้เพิ่มแล้วเงินเดือนจะยิ่งไม่พอ` : 'กดปุ่ม “กู้แค่พอดี” ในหน้าลองเล่น หรือเลือกปิดหนี้น้อยลง', value: result.netCash, unit: 'baht',
    },
    {
      id: 'salary', label: `เงินเดือนเหลืออย่างน้อย ${policy.minSalaryLeftPct}%`,
      ok: result.slipLeftPct >= policy.minSalaryLeftPct, fix: ease, value: result.slipLeftPct, unit: 'pct',
    },
    {
      id: 'age', label: `ผ่อน ${min}–${max} งวด และจบอายุไม่เกิน ${policy.maxEndAge} ปี`,
      ok: inRange && result.endAge <= policy.maxEndAge, fix: isTooOld(result.age, policy) ? 'ปรึกษาเจ้าหน้าที่ อายุเกินเกณฑ์แม้ผ่อนสั้นที่สุด' : fixedLast(plan) != null ? (result.months < min ? 'ลดค่างวดช่วงสุดท้าย' : 'เพิ่มค่างวดช่วงสุดท้าย') : result.months < min ? 'เพิ่มจำนวนงวด' : 'ลดจำนวนงวด', value: result.endAge, unit: 'age',
    },
  ]
  // เกณฑ์เงินเดือนดูเฉพาะสลิป หนี้ที่จ่ายเอง (ธนาคาร รถ บัตร) ไม่อยู่ในนั้น จึงต้องดูเงินเหลือใช้จริงด้วยทุกภารกิจ
  gates.push({ id: 'pocket', label: 'จ่ายหนี้ทุกก้อนแล้วยังเหลือใช้', ok: result.pocketLeft > 0, fix: ease, value: result.pocketLeft, unit: 'baht' })
  if (plan.goal === 'cash') gates.push({ id: 'goal', label: 'ได้เงินก้อนตามที่ต้องการ', ok: result.netCash >= wantCash, fix: 'เพิ่มวงเงินอีกนิด', value: result.netCash, unit: 'baht' })
  else if (plan.goal !== 'cheap' && result.debtBefore) gates.push({ id: 'goal', label: 'จ่ายหนี้ต่อเดือนน้อยลงกว่าเดิม', ok: result.debtChange < 0, fix: ease, value: result.debtChange, unit: 'delta' })
  if (!(plan.amount >= (policy.minLoan ?? 1) && plan.amount <= policy.maxLoan)) gates.unshift({ id: 'amount', label: `วงเงินกู้ ${(policy.minLoan ?? 1).toLocaleString('en-US')}–${policy.maxLoan.toLocaleString('en-US')} บาท`, ok: false, fix: 'กรอกวงเงินกู้ใหม่', value: nn(plan.amount), unit: 'baht' })
  if (result.stageIssue) gates.push({ id: 'stages', label: 'ช่วงค่างวดใช้ได้จริง', ok: false, fix: result.stageIssue.text, value: result.stageIssue.at + 1, unit: 'stage' })
  return gates
}
