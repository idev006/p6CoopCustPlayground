import { round2, sum } from './money.js'

/** สมุดรายวัน 6 คู่บัญชี ตามชีต "ลงบัญชี" (ชีตเดียวที่ยอดเดบิต = เครดิตจริง) */
export function buildJournal(r) {
  const own = r.closing.filter((d) => d.own)
  const pick = (type, key) => sum(own.filter((d) => d.type === type), (d) => d[key])
  const payoff = [
    ['ลูกหนี้ฉุกเฉิน', pick('own_emergency', 'principal')],
    ['ดอกเบี้ยฉุกเฉิน', pick('own_emergency', 'interest')],
    ['ลูกหนี้สามัญ', pick('own_ordinary', 'principal')],
    ['ดอกเบี้ยสามัญ', pick('own_ordinary', 'interest')],
  ].filter(([, v]) => v > 0)
  const pair = (title, dr, cr, amount) => ({ title, debit: [[dr, amount]], credit: [[cr, amount]] })
  const entries = [
    pair('จ่ายเงินกู้', 'ลูกหนี้เงินกู้สามัญ', 'เงินสด', r.amount),
    pair('ถอนเงินจ่ายเงินกู้', 'เงินสด', 'ธนาคาร', r.releasedFromCoop),
    pair('รับค่าหุ้น', 'เงินสด', 'ทุนเรือนหุ้น', r.sharesToBuy),
    pair('รับเงินประกัน', 'เงินสด', 'ประกันรอนำส่ง', r.premium),
    pair('จ่ายเงินประกัน', 'ประกันรอนำส่ง', 'เงินสด', r.premium),
    { title: 'ปิดสัญญาเก่า', debit: [['เงินสด', r.ownPayoff]], credit: payoff },
  ].filter((e) => sum(e.debit, (x) => x[1]) > 0)
  const cash = (side) => sum(entries.flatMap((e) => e[side]).filter(([a]) => a === 'เงินสด'), (x) => x[1])
  const cashIn = cash('debit')
  const cashOut = cash('credit')
  const balanced = round2(cashIn - cashOut) === 0 &&
    entries.every((e) => round2(sum(e.debit, (x) => x[1]) - sum(e.credit, (x) => x[1])) === 0)
  return { entries, cashIn, cashOut, balanced }
}

/** รายการโอน KTB: รวมกันต้องเท่ากับยอดถอนธนาคาร */
export function buildTransfers(r, memberName) {
  const items = [
    { to: memberName, note: 'เงินกู้คงเหลือจ่ายสมาชิก', amount: r.netCash },
    { to: 'บริษัท สหประกันชีวิต', note: 'เบี้ยประกันชีวิต', amount: r.premium },
    ...r.closing.filter((d) => !d.own).map((d) => ({ to: d.lender || 'เจ้าหนี้ภายนอก', note: 'ชำระปิดหนี้', amount: d.total })),
  ].filter((t) => t.amount !== 0)
  const total = sum(items, (t) => t.amount)
  return { items, total, matchesBank: total === r.releasedFromCoop }
}
