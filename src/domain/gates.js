// "ด่าน" ที่ทำให้ลูกค้ารู้ว่าแผนตอนนี้ใกล้เป้าหมายแค่ไหน
import { nn } from './money.js'
import { fixedLast } from './repayment.js'

export const GOALS = {
  lighter: { label: 'ผ่อนเบาที่สุด', hint: 'จ่ายหนี้ต่อเดือนให้น้อยที่สุด' },
  cheap: { label: 'จ่ายรวมน้อยที่สุด', hint: 'หมดหนี้เร็ว เสียดอกเบี้ยและเบี้ยประกันน้อย' },
  cash: { label: 'ได้เงินก้อน', hint: 'ได้เงินที่ต้องใช้ โดยไม่กู้เกิน' },
}

export function evaluateGates(result, { plan, policy }) {
  const wantCash = plan.goal === 'cash' ? nn(plan.wantCash) : 0
  const min = (policy.minYears ?? 2) * 12, max = policy.maxYears * 12
  const inRange = result.months >= min && result.months <= max
  const gates = [
    {
      id: 'cash', label: result.closing.length ? 'เงินกู้พอปิดหนี้ที่เลือก' : 'เงินกู้พอค่าหุ้นและประกัน',
      ok: result.netCash >= 0, fix: 'กดปุ่ม “กู้แค่พอดี” ในหน้าลองเล่น หรือเลือกปิดหนี้น้อยลง', value: result.netCash, unit: 'baht',
    },
    {
      id: 'salary', label: `เงินเดือนเหลืออย่างน้อย ${policy.minSalaryLeftPct}%`,
      ok: result.slipLeftPct >= policy.minSalaryLeftPct, fix: 'ผ่อนนานขึ้น หรือลดวงเงิน', value: result.slipLeftPct, unit: 'pct',
    },
    {
      id: 'age', label: `ผ่อน ${min}–${max} งวด และจบอายุไม่เกิน ${policy.maxEndAge} ปี`,
      ok: inRange && result.endAge <= policy.maxEndAge, fix: fixedLast(plan) != null ? (result.months < min ? 'ลดค่างวดช่วงสุดท้าย' : 'เพิ่มค่างวดช่วงสุดท้าย') : result.months < min ? 'เพิ่มจำนวนงวด' : 'ลดจำนวนงวด', value: result.endAge, unit: 'age',
    },
  ]
  gates.push(
    plan.goal === 'cash'
      ? { id: 'goal', label: 'ได้เงินก้อนตามที่ต้องการ', ok: result.netCash >= wantCash, fix: 'เพิ่มวงเงินอีกนิด', value: result.netCash, unit: 'baht' }
      : plan.goal === 'cheap' || !result.debtBefore
        ? { id: 'goal', label: 'จ่ายหนี้ทุกก้อนแล้วยังเหลือใช้', ok: result.pocketLeft > 0, fix: 'ผ่อนนานขึ้น หรือปิดหนี้ธนาคารด้วย', value: result.pocketLeft, unit: 'baht' }
        : { id: 'goal', label: 'จ่ายหนี้ต่อเดือนน้อยลงกว่าเดิม', ok: result.debtChange < 0, fix: 'ผ่อนนานขึ้น หรือปิดหนี้ที่ค่างวดสูง', value: result.debtChange, unit: 'delta' },
  )
  if (result.stageIssue) gates.push({ id: 'stages', label: 'ช่วงค่างวดใช้ได้จริง', ok: false, fix: result.stageIssue.text, value: result.stageIssue.at + 1, unit: 'stage' })
  return gates
}
