// แฟ้มสมาชิก: สิ่งที่เจ้าหน้าที่ต้องเห็นพร้อมกันก่อนตรวจ สลิปเหลือเท่าไร และเป็นหนี้ที่ไหนบ้าง
import { DEBT_TYPES } from './loan.js'
import { nn, round2, sum } from './money.js'

export const DEDUCTIONS = { tax: 'ภาษี', gpf: 'กบข. หรือประกันสังคม', funeral: 'ฌาปนกิจ (ฌปก.)', other: 'หักอื่น ๆ' }

/** สลิปตอนนี้เทียบกับหลังกู้ เฉพาะรายการที่ตัดผ่านสลิป หนี้ธนาคารจ่ายเองจึงแยกไว้ท้าย */
export function slipFile(input, r) {
  const { member } = input
  const all = [...r.closing, ...r.staying]
  const viaSlip = all.filter((d) => d.type !== 'institution')
  const lines = [
    { label: 'ค่าหุ้น สอ.ภ.6', before: r.monthlyShare, after: r.monthlyShare },
    ...(member.deductions ? Object.entries(DEDUCTIONS).map(([k, label]) => ({ label, before: nn(member.deductions[k]), after: nn(member.deductions[k]) })) : [{ label: 'หักอื่น ๆ รวม', before: r.otherDeductions, after: r.otherDeductions }]),
    ...viaSlip.map((d) => ({ label: `หนี้ ${nameOfDebt(d)}`, before: nn(d.monthly), after: d.close ? 0 : nn(d.monthly) })),
    { label: r.stages?.length > 1 ? 'ค่างวดเงินกู้ใหม่ (ช่วงที่จ่ายมากที่สุด)' : 'ค่างวดเงินกู้ใหม่', before: 0, after: r.peakInstallment },
  ].filter((l) => l.before || l.after)
  const left = (k) => round2(r.salary - sum(lines, (l) => l[k]))
  const own = all.filter((d) => d.type === 'institution')
  const selfPaid = { before: sum(own, (d) => d.monthly), after: r.selfPaidLeft }
  return { salary: r.salary, lines, left: { before: left('before'), after: left('after') }, selfPaid, pocket: { before: round2(left('before') - selfPaid.before), after: round2(left('after') - selfPaid.after) } }
}

export const nameOfDebt = (d) => (DEBT_TYPES[d.type].own ? DEBT_TYPES[d.type].label : d.lender || DEBT_TYPES[d.type].label)

/** หนี้ทุกก้อน จัดตามเอกสารที่ใช้ตรวจ */
export function debtFile(r) {
  const rows = [...r.closing, ...r.staying].map((d) => ({ id: d.id, name: nameOfDebt(d), source: d.type === 'institution' ? 'bureau' : 'coop', limit: d.limit ?? null, balance: d.principal, monthly: nn(d.monthly), overdue: nn(d.overdue), close: !!d.close, byStaff: !!d.byStaff }))
  const totals = (list) => ({ balance: sum(list, (d) => d.balance), monthly: sum(list, (d) => d.monthly), overdue: sum(list, (d) => d.overdue) })
  return {
    groups: [{ id: 'coop', label: 'หนี้สหกรณ์' }, { id: 'bureau', label: 'หนี้ในเครดิตบูโร' }].map((g) => { const list = rows.filter((d) => d.source === g.id); return { ...g, rows: list, total: totals(list) } }),
    total: totals(rows),
  }
}
