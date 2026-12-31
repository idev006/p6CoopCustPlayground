import { clone } from './clone.js'
import { arabicDigits } from './digits.js'
import { calculateLoan, DEBT_TYPES } from './loan.js'

/**
 * เอกสารคือแกนร่วมของสองฝั่ง: ลูกค้าเห็นว่าต้องเตรียมใบไหน เจ้าหน้าที่หยิบทีละใบแล้วตรวจทุกบรรทัดของใบนั้น
 * bring = ลูกค้าต้องนำมา นอกนั้นเจ้าหน้าที่ดูจากระบบเอง
 */
export const DOCS = {
  id_card: { label: 'บัตรประชาชน', bring: true },
  slip: { label: 'สลิปเงินเดือนล่าสุด', bring: true },
  receipt: { label: 'ใบเสร็จรับเงิน สอ.ภ.6 ล่าสุด', bring: true },
  other_coop: { label: 'หนังสือแจ้งยอดหนี้และหุ้นจากสหกรณ์อื่น', bring: true },
  bureau: { label: 'รายงานเครดิตบูโร', bring: true },
  guarantor: { label: 'ผู้ค้ำประกัน', bring: false },
  system: { label: 'ระบบสหกรณ์และตารางเบี้ยประกัน', bring: false },
}
const isBlank = (v) => v == null || (typeof v === 'string' && !v.trim())

/**
 * ทุกค่าที่ลูกค้าให้มาและไปโผล่ในการคำนวณหรือแบบฟอร์มต้องอยู่ในรายการนี้ (มีชุดทดสอบคุม)
 * optional = เว้นว่างได้ staffOnly = ลูกค้าไม่ถูกถาม เจ้าหน้าที่เติมจากเอกสาร
 * facts = input ที่ทับด้วยข้อเท็จจริงที่ตรวจแล้ว ใช้คิดค่าที่คำนวณต่อ (ดอกเบี้ย เบี้ยประกัน)
 */
export function buildChecklist(input, facts = input) {
  const { member, debts, plan } = input
  const item = (id, doc, label, where, value, kind = 'money', extra = {}) => ({ id, doc, label, evidence: where, value: kind === 'money' && !extra.optional ? value ?? 0 : value ?? null, kind, ...extra })
  const text = (key, doc, label, where, extra) => item(`member.${key}`, doc, label, where, member[key] ?? '', 'text', extra)
  const result = calculateLoan(facts)
  const list = [
    text('name', 'id_card', 'ชื่อ-สกุล', 'ชื่อบนบัตร และยศตามสลิป'),
    item('member.birthYear', 'id_card', 'ปีเกิด (พ.ศ.)', 'วันเกิดบนบัตร', member.birthYear, 'year'),
    item('member.gender', 'id_card', 'เพศ', 'ใช้คิดเบี้ยประกัน', member.gender, 'gender'),
    text('unit', 'slip', 'สังกัด', 'หัวสลิป'),
    item('member.salary', 'slip', 'เงินเดือน + เงินเพิ่ม', 'รวมรับทั้งเดือน', member.salary),
    item('member.otherDeductions', 'slip', 'หักอื่น ๆ ในสลิป', 'ภาษี กบข. ฌปก. ฯลฯ', member.otherDeductions),
    text('memberNo', 'receipt', 'เลขสมาชิก', 'หัวใบเสร็จ หรือทะเบียนสมาชิก'),
    item('member.shares', 'receipt', 'ทุนเรือนหุ้น สอ.ภ.6', 'ช่องหุ้นคงเหลือ', member.shares),
    item('member.monthlyShare', 'receipt', 'ส่งค่าหุ้นต่อเดือน', 'ช่องค่าหุ้น', member.monthlyShare),
    ...(plan.insuranceMode === 'topup' ? [item('member.existingInsurance', 'system', 'ทุนประกันเดิมคงเหลือ', 'ระบบสหประกันชีวิต', member.existingInsurance)] : []),
    ...debts.flatMap((d) => {
      const own = DEBT_TYPES[d.type].own
      const name = own ? DEBT_TYPES[d.type].label : d.lender || DEBT_TYPES[d.type].label
      const doc = own ? 'receipt' : d.type === 'other_coop' ? 'other_coop' : 'bureau'
      const at = (key, ...rest) => item(`debt.${d.id}.${key}`, ...rest)
      return [
        ...(own ? [] : [at('lender', doc, `${name}: ชื่อเจ้าหนี้`, 'ใช้เป็นชื่อผู้รับโอน', d.lender ?? '', 'text')]),
        at('balance', doc, `${name}: ยอดคงเหลือ`, 'ยอดล่าสุด', d.balance),
        ...(doc === 'bureau' ? [] : [at('limit', doc, `${name}: วงเงินกู้เดิม`, 'วงเงินตามสัญญา', d.limit, 'money', { optional: true, staffOnly: true })]),
        ...(d.monthly || !d.close ? [at('monthly', doc === 'bureau' ? 'bureau' : 'slip', `${name}: ส่งต่อเดือน`, doc === 'bureau' ? 'ยอดผ่อนต่อเดือน' : 'รายการหักในสลิป', d.monthly)] : []),
        ...(d.type === 'other_coop' && d.shareOffset ? [at('shareOffset', doc, `${name}: หุ้นที่หักลบได้`, 'ยอดหุ้น', d.shareOffset)] : []),
        ...(own && d.close ? [at('interestOverride', 'system', `${name}: ดอกเบี้ยถึงวันปิด`, 'ระบบสหกรณ์ ณ วันจ่ายเงินกู้', result.closing.find((x) => x.id === d.id)?.interest)] : []),
      ]
    }),
    text('guarantor1', 'guarantor', 'ผู้ค้ำคนที่ 1', 'ยืนยันกับผู้ค้ำ', { optional: true }),
    text('guarantor2', 'guarantor', 'ผู้ค้ำคนที่ 2', 'ยืนยันกับผู้ค้ำ', { optional: true }),
    item('plan.premiumOverride', 'system', 'เบี้ยประกันชีวิตสุทธิ', result.premiumNote ? `ใบคำนวณของสหประกันชีวิต (${result.premiumNote})` : `ตารางเบี้ยแบบ 874: ${result.premiumRate.toFixed(2)} บาทต่อทุน 1,000`, result.premium),
  ]
  const order = Object.keys(DOCS)
  return list.sort((a, b) => order.indexOf(a.doc) - order.indexOf(b.doc))
}

/** จัดกลุ่มตามเอกสาร เฉพาะใบที่คำขอนี้ต้องใช้ */
export const groupByDoc = (list) => Object.entries(DOCS)
  .map(([id, doc]) => ({ id, ...doc, items: list.filter((i) => i.doc === id) }))
  .filter((g) => g.items.length)

/** ช่องที่ลูกค้ายังไม่กรอกแต่แบบฟอร์มต้องใช้ เจ้าหน้าที่ต้องเติมก่อนยืนยัน */
export const missingItems = (list) => list.filter((i) => !i.optional && isBlank(i.value))
export const isPhone = (v) => /^0\d{8,9}$/.test(arabicDigits(v).replace(/[\s-]/g, ''))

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
export const pendingItems = (list, checks) => list.filter((i) => !checks[i.id]?.done || (!i.optional && isBlank(checks[i.id].value)))
