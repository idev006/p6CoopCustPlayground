// สิ่งที่ลูกค้าเปลี่ยนระหว่างการส่งสองครั้ง เจ้าหน้าที่จะได้ไม่ต้องไล่หาเองว่าอะไรต่างจากรอบก่อน
import { calculateLoan } from './loan.js'
import { nameOfDebt } from './memberFile.js'
import { monthsOf } from './repayment.js'
import { endedStages } from './stageFile.js'
import { buildChecklist, isDerived } from './verification.js'

const money = (n) => Number(n).toLocaleString('en-US')
function planLines({ plan, member, ...input }) {
  const r = calculateLoan({ plan, member, ...input })
  const stages = r.stageIssue ? r.stages : endedStages(r.stages, r.actualMonths)
  return [
    { id: 'plan.amount', label: 'วงเงินกู้', kind: 'money', value: plan.amount },
    { id: 'plan.months', label: 'จำนวนงวด', kind: 'number', value: monthsOf(plan) },
    { id: 'plan.pay', label: 'ค่างวด', kind: 'text', value: stages.length > 1 ? stages.map((s) => `${money(s.amount)} (${s.months} งวด)`).join(', ') : money(r.installment) },
    { id: 'plan.payoutDate', label: 'วันที่อยากได้เงิน', kind: 'date', value: plan.payoutDate },
    { id: 'plan.insuranceMode', label: 'ประกันชีวิต', kind: 'text', value: plan.insuranceMode === 'topup' ? 'ใช้ของเดิม ทำเพิ่มส่วนที่ขาด' : 'ทำใหม่เต็มจำนวน' },
    { id: 'member.phone', label: 'เบอร์โทร', kind: 'text', value: member.phone ?? '' },
  ]
}
const linesOf = (input) => [
  ...planLines(input),
  ...input.debts.map((d) => ({ id: `debt.${d.id}.close`, label: `${nameOfDebt(d)}: ใช้เงินกู้นี้`, kind: 'text', value: d.close ? 'ปิดหนี้' : 'ผ่อนต่อ' })),
  // ค่าที่ระบบคำนวณต่อเปลี่ยนตามอยู่แล้ว และช่องที่เจ้าหน้าที่เติมเองไม่ใช่ของลูกค้า
  ...buildChecklist(input).filter((i) => !isDerived(i.id) && !i.staffOnly && i.kind !== 'confirm'),
]

/** คืน [{ id, label, kind, from, to }] หนี้ที่เพิ่มหรือลบทั้งก้อนแจ้งแยกแล้วใน debtNotes จึงไม่ซ้ำที่นี่ */
export function changesBetween(before, after) {
  const kept = (id) => !id.startsWith('debt.') || [before, after].every((x) => x.debts.some((d) => d.id === id.split('.')[1]))
  const old = new Map(linesOf(before).map((l) => [l.id, l])), now = new Map(linesOf(after).map((l) => [l.id, l]))
  return [...new Set([...now.keys(), ...old.keys()])].filter(kept).map((id) => {
    const a = old.get(id), b = now.get(id), { label, kind } = b ?? a
    return { id, label, kind, from: a?.value ?? null, to: b?.value ?? null }
  }).filter((c) => (c.from ?? '') !== (c.to ?? '') && !(c.kind === 'money' && !Number(c.from) && !Number(c.to)))
}
