import { clone } from './clone.js'
import { calculateLoan, DEBT_TYPES } from './loan.js'

/** รายการที่เจ้าหน้าที่ต้องเทียบกับเอกสารจริง สร้างจากคำขอ จึงไม่มีช่องที่ลืมตรวจ */
/** facts = input ที่ทับด้วยข้อเท็จจริงที่ตรวจแล้ว ใช้คิดค่าที่คำนวณต่อ (ดอกเบี้ย เบี้ยประกัน) */
export function buildChecklist(input, facts = input) {
  const { member, debts, plan } = input
  const item = (id, label, evidence, value, kind = 'money') => ({ id, label, evidence, value, kind })
  const result = calculateLoan(facts)
  return [
    item('member.name', 'ชื่อ-สกุล', 'บัตรประชาชน และสลิปเงินเดือน', member.name, 'text'),
    item('member.birthYear', 'ปีเกิด (พ.ศ.)', 'บัตรประชาชน', member.birthYear, 'year'),
    item('member.gender', 'เพศ (ใช้คิดเบี้ยประกัน)', 'บัตรประชาชน', member.gender ?? null, 'gender'),
    item('member.salary', 'เงินเดือน + เงินเพิ่ม', 'สลิปเงินเดือน: รวมรับทั้งเดือน', member.salary),
    item('member.otherDeductions', 'หักอื่น ๆ ในสลิป', 'สลิปเงินเดือน: ภาษี กบข. ฌปก. ฯลฯ', member.otherDeductions),
    item('member.shares', 'ทุนเรือนหุ้น สอ.ภ.6', 'ใบเสร็จรับเงินล่าสุด', member.shares),
    item('member.monthlyShare', 'ส่งค่าหุ้นต่อเดือน', 'ใบเสร็จรับเงินล่าสุด', member.monthlyShare),
    ...(plan.insuranceMode === 'topup' ? [item('member.existingInsurance', 'ทุนประกันเดิมคงเหลือ', 'ระบบสหประกันชีวิต', member.existingInsurance)] : []),
    ...debts.flatMap((d) => {
      const name = DEBT_TYPES[d.type].own ? DEBT_TYPES[d.type].label : d.lender || DEBT_TYPES[d.type].label
      const own = DEBT_TYPES[d.type].own
      return [
        item(`debt.${d.id}.balance`, `${name}: ยอดคงเหลือ`, own ? 'ใบเสร็จรับเงินล่าสุด' : d.type === 'other_coop' ? 'หนังสือแจ้งยอดหนี้สหกรณ์' : 'รายงานเครดิตบูโร', d.balance),
        ...(d.monthly || !d.close ? [item(`debt.${d.id}.monthly`, `${name}: ส่งต่อเดือน`, d.type === 'institution' ? 'รายงานเครดิตบูโร' : 'สลิปเงินเดือน', d.monthly)] : []),
        ...(d.type === 'other_coop' && d.shareOffset ? [item(`debt.${d.id}.shareOffset`, `${name}: หุ้นที่หักลบได้`, 'หนังสือแจ้งยอดหุ้น', d.shareOffset)] : []),
        ...(own && d.close ? [item(`debt.${d.id}.interestOverride`, `${name}: ดอกเบี้ยถึงวันปิด`, 'ระบบสหกรณ์ ณ วันจ่ายเงินกู้', result.closing.find((x) => x.id === d.id)?.interest ?? 0)] : []),
      ]
    }),
    item('plan.premiumOverride', 'เบี้ยประกันชีวิตสุทธิ', result.premiumNote ? `ใบคำนวณของสหประกันชีวิต (${result.premiumNote})` : `ตารางเบี้ยแบบ 874: ${result.premiumRate.toFixed(2)} บาทต่อทุน 1,000`, result.premium),
  ]
}

/** นำค่าที่เจ้าหน้าที่ยืนยันมาทับข้อมูลลูกค้า โดยไม่แตะต้นฉบับ */
export function applyChecks(input, checks) {
  const out = clone(input)
  for (const [path, c] of Object.entries(checks)) {
    if (!c?.done) continue
    const [root, a, b] = path.split('.')
    if (root === 'debt') {
      const d = out.debts.find((x) => x.id === a)
      if (d) d[b] = c.value
    } else out[root][a] = c.value
  }
  return out
}

/** ค่าที่คำนวณต่อจากรายการอื่น ต้องตรวจใหม่เมื่อต้นทางเปลี่ยน */
export const isDerived = (id) => /(interestOverride|premiumOverride)$/.test(id)
export const isChanged = (item, check) => !!check?.done && check.value !== item.value
export const pendingItems = (list, checks) => list.filter((i) => !checks[i.id]?.done)
