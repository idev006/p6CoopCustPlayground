// ตรวจเลขเงินด้วยวิธีคิดแยกอีกชุด: จำนวนเต็มสตางค์ (BigInt) ไม่ใช้ฟังก์ชันของโปรเจกต์ในการหาค่าคาดหวัง
// ข้อมูลเป็นเลขสุ่มจาก seed คงที่ ไม่มีข้อมูลบุคคลจริง · เพิ่มจำนวนเคสได้ด้วย AUDIT_N
import { describe, expect, it } from 'vitest'
import { calculateLoan } from '../src/domain/loan.js'
import { DEFAULT_POLICY } from '../src/domain/policy.js'
import { buildSchedule, byYear, totalOf } from '../src/domain/schedule.js'
import { stageFile } from '../src/domain/stageFile.js'
import { debtFile, slipFile } from '../src/domain/memberFile.js'
import { buildJournal, buildTransfers } from '../src/domain/journal.js'
import { quotePremium } from '../src/domain/insurance.js'
import { RATES } from '../src/domain/premiumRates.js'
import { smallestLoanFor } from '../src/domain/solver.js'
import { round2 } from '../src/domain/money.js'
import { checklistOf, createLoanRequestService } from '../src/application/loanRequests.js'

const N = Number(globalThis.process?.env?.AUDIT_N) || 120

// ---------- ชุดคำนวณอ้างอิง หน่วยเป็นสตางค์ ----------
const S = (baht) => Math.round(baht * 100)
const B = (satang) => satang / 100
/** ปัดครึ่งขึ้นของ a/b แบบจำนวนเต็ม (a >= 0) */
const divRound = (a, b) => Number((2n * a + b) / (2n * b))
const PPM = 1000000
const share = (satang, ratio) => divRound(BigInt(satang) * BigInt(Math.round(ratio * PPM)), BigInt(PPM))
const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
const lengthOf = (y, m) => [31, leap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]
const serial = (iso) => { // วันลำดับที่ นับเองจากปฏิทิน
  const [y, m, d] = iso.split('-').map(Number)
  let n = d
  for (let i = 1; i < m; i++) n += lengthOf(y, i)
  const p = y - 1
  return n + p * 365 + Math.floor(p / 4) - Math.floor(p / 100) + Math.floor(p / 400)
}
const pad = (n) => String(n).padStart(2, '0')
const monthEnd = (iso, k) => {
  let [y, m] = iso.split('-').map(Number)
  for (let i = 0; i < k; i++) if (++m > 12) { m = 1; y++ }
  return `${y}-${pad(m)}-${pad(lengthOf(y, m))}`
}
const dayInterest = (satang, rate, days) => divRound(BigInt(satang) * BigInt(Math.round(rate * PPM)) * BigInt(days), 365n * BigInt(PPM))
/** ค่างวดจากมูลค่าปัจจุบันของเงินงวดรวมกันทีละงวด แล้วปัดขึ้นหลักร้อย คืนเป็นสตางค์ */
const level = (satang, months, rate) => {
  let pv = 0, v = 1
  for (let i = 0; i < months; i++) { v /= 1 + rate / 12; pv += v }
  return Math.ceil(satang / pv / 10000 - 1e-9) * 10000
}

/** steps = [{ amount สตางค์, months }], last = สตางค์ หรือ null · คืน null เมื่อแผนใช้ไม่ได้ตามกติกาในเอกสาร */
function reference({ amount, rate, months, payoutDate, separate, steps, last }) {
  let balance = amount, accrued = 0, no = 0, from = separate ? monthEnd(payoutDate, 0) : payoutDate
  const rows = [], stages = []
  const opening = separate ? dayInterest(amount, rate, serial(from) - serial(payoutDate)) : 0
  const pay = (due, final) => {
    const to = monthEnd(payoutDate, ++no), days = serial(to) - serial(from), before = balance
    from = to
    const owedInterest = accrued + dayInterest(balance, rate, days), owed = balance + owedInterest
    const payment = final || owed - due <= 100 ? owed : due // เศษไม่เกิน 1 บาทรวมในงวดนั้น
    const interest = Math.min(payment, owedInterest)
    accrued = owedInterest - interest
    balance -= payment - interest
    rows.push({ no, days, before, interest, principal: payment - interest, payment, after: balance, accrued })
  }
  const enough = (due) => due > divRound(BigInt(balance) * BigInt(Math.round(rate * PPM)), 12n * BigInt(PPM))
  for (const s of steps) {
    if (!enough(s.amount) || (last == null && no + s.months >= months)) return null
    const start = no + 1
    for (let i = 0; i < s.months; i++) { pay(s.amount); if (balance <= 0) return null }
    stages.push({ from: start, to: no, months: s.months, amount: s.amount })
  }
  const start = no + 1
  let due
  if (last != null) {
    due = last
    if (!enough(due)) return null
    while (balance > 0 && no < 600) pay(due)
    if (balance > 0) return null
    months = no
  } else {
    due = level(balance + accrued, months - no, rate)
    while (balance > 0) pay(due, no + 1 >= months)
  }
  stages.push({ from: start, to: months, months: months - start + 1, amount: due })
  return { rows, stages, opening, months, interest: rows.reduce((t, r) => t + r.interest, opening) }
}

// ---------- ตัวสุ่มที่ทำซ้ำได้ ----------
function rng(seed) {
  const next = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1))
  return { next, int, pick: (list) => list[int(0, list.length - 1)] }
}
const dateIn = (r) => { const y = r.int(2026, 2033), m = r.int(1, 12), end = lengthOf(y, m); return `${y}-${pad(m)}-${pad(r.pick([1, end, r.int(1, end), r.int(1, end)]))}` }

function randomLoan(r, stageCount) {
  const amount = r.pick([r.int(5, 400) * 1000000, r.int(5000000, 400000000), r.int(5000000, 60000000), 5000000, 400000000])
  const months = r.int(24, 240), rate = r.pick([0.05, 0.05, 0.0475, 0.0625, 0.03]), base = level(amount, months, rate)
  const steps = []
  let room = months - 1
  for (let i = 1; i < stageCount && room > 0; i++) {
    const n = r.int(1, Math.max(1, Math.floor(room / (stageCount - i + 1))))
    steps.push({ amount: Math.ceil((base * (0.6 + r.next() * 0.9)) / 10000) * 10000, months: n }); room -= n
  }
  const last = steps.length && r.next() < 0.35 ? Math.ceil((base * (0.8 + r.next() * 0.7)) / 10000) * 10000 : null
  return { amount, rate, months, payoutDate: dateIn(r), separate: r.next() < 0.4, steps, last }
}
const planOf = (c) => ({ goal: 'lighter', amount: B(c.amount), years: c.months / 12, payoutDate: c.payoutDate, insuranceMode: 'full', steps: c.steps.map((s) => ({ amount: B(s.amount), months: s.months })), lastAmount: c.last == null ? null : B(c.last) })
const policyOf = (c, more) => ({ ...DEFAULT_POLICY, interestRate: c.rate, firstInterest: c.separate ? 'separate' : 'first', ...more })
const person = { gender: 'male', birthYear: 2530, salary: 60000, shares: 0, monthlyShare: 500, otherDeductions: 1000 }
const solve = (c) => calculateLoan({ member: person, debts: [], plan: planOf(c), policy: policyOf(c) })
const inSatang = (row) => Object.fromEntries(['no', 'days', 'before', 'interest', 'principal', 'payment', 'after', 'accrued'].map((k) => [k, k === 'no' || k === 'days' ? row[k] : S(row[k])]))

/** แผนแบ่งช่วงที่สุ่มได้ ตามจำนวนที่ขอ คัดเฉพาะที่ชุดอ้างอิงบอกว่าใช้ได้ */
function validLoans(seed, count, stagesOf) {
  const r = rng(seed), out = []
  while (out.length < count) { const c = randomLoan(r, stagesOf(r)), ref = reference(c); if (ref) out.push({ c, ref }) }
  return out
}

describe('ตารางผ่อนเทียบชุดคำนวณแยก', () => {
  const same = ({ c, ref }) => {
    const got = solve(c), rows = buildSchedule(got.amount, got.stages, got.interestRate, got), tag = JSON.stringify(c)
    expect(got.stageIssue, tag).toBeNull()
    expect(got.stages.map((s) => ({ ...s, amount: S(s.amount) })), tag).toEqual(ref.stages)
    expect(JSON.stringify(rows.map(inSatang)), tag).toBe(JSON.stringify(ref.rows)) // เทียบเป็นข้อความเพราะเร็วกว่ามาก
    expect([S(got.totalInterest), got.actualMonths, S(got.lastPayment), S(got.openingInterest), got.months], tag).toEqual([ref.interest, ref.rows.length, ref.rows.at(-1).payment, ref.opening, ref.months])
  }
  it('เท่ากันทุกงวด: ตรงทุกแถวถึงสตางค์', () => validLoans(11, N, () => 1).forEach(same))
  it('แบ่ง 2–6 ช่วง ขึ้นและลง ทั้งแบบคิดช่วงสุดท้ายเองและคงยอด: ตรงทุกแถวถึงสตางค์', () => validLoans(22, N, (r) => r.int(2, 6)).forEach(same))
  it('แผนที่ใช้ไม่ได้ ระบบต้องบอกว่าใช้ไม่ได้ตรงกัน', () => {
    const r = rng(33)
    let bad = 0
    for (let i = 0; i < N; i++) { const c = randomLoan(r, r.int(2, 6)), ref = reference(c); if (!ref) bad++; expect(!!solve(c).stageIssue, JSON.stringify(c)).toBe(!ref) }
    expect(bad).toBeGreaterThan(0)
  })
  it('เงินต้นรวมเท่ายอดกู้ ดอกเบี้ยรวมเท่ายอดรวม และรายปีรวมเท่ารายงวด', () => {
    for (const { c, ref } of validLoans(44, N, (r) => r.int(1, 6))) {
      const got = solve(c), rows = buildSchedule(got.amount, got.stages, got.interestRate, got), t = totalOf(rows, got.openingInterest), years = byYear(rows, got.openingInterest)
      expect(S(t.principal)).toBe(c.amount)
      expect(S(t.interest)).toBe(ref.interest)
      expect(S(t.payment)).toBe(c.amount + ref.interest)
      for (const k of ['principal', 'interest', 'payment']) expect(years.reduce((x, y) => x + S(y[k]), 0)).toBe(S(t[k]))
      expect(rows.at(-1)).toMatchObject({ after: 0, accrued: 0 })
    }
  })
})

describe('สรุปรายช่วง', () => {
  const cases = validLoans(55, N, (r) => r.int(2, 6))
  it('ช่วงต่อกันครบทุกงวด ยอดท้ายช่วง ดอกเบี้ย เงินต้น และเงินเหลือในสลิปตรงกับตารางแยก', () => {
    for (const { c, ref } of cases) {
      const got = solve(c), list = stageFile(got), tag = JSON.stringify(c)
      expect(list.length).toBe(ref.stages.length)
      let next = 1
      list.forEach((s, i) => {
        const part = ref.rows.filter((x) => x.no >= ref.stages[i].from && x.no <= ref.stages[i].to)
        expect(s.from).toBe(next); next = s.to + 1
        expect(s.start).toBe(monthEnd(c.payoutDate, s.from))
        expect([S(s.after), S(s.interest), S(s.principal)], tag).toEqual([part.at(-1).after, part.reduce((t, x) => t + x.interest, 0), part.reduce((t, x) => t + x.principal, 0)])
        expect(S(s.slipLeft), tag).toBe(6000000 - 50000 - 100000 - ref.stages[i].amount)
      })
      expect([ref.months, ref.rows.length]).toContain(next - 1) // งวดตามแผน หรืองวดที่หมดหนี้จริง
      expect(list.reduce((t, s) => t + S(s.principal), 0)).toBe(c.amount)
      expect(list.reduce((t, s) => t + S(s.interest), 0) + ref.opening).toBe(ref.interest)
    }
  })
})

// จำนวนช่อง ผลรวม และผลรวมถ่วงน้ำหนัก (อายุ x 31 + ปี) อ่านจากตารางเบี้ยโดยตรงด้วย Python หน่วยสตางค์
describe('เบี้ยประกัน', () => {
  it.each([['male', 754, 7013868, 11469822152], ['female', 754, 3698610, 6240011157]])('อัตราทั้งตาราง %s ตรงกับไฟล์ต้นทาง', (sex, cells, total, weighted) => {
    let n = 0, t = 0, w = 0
    for (const [age, row] of Object.entries(RATES[sex])) row.forEach((x, i) => { n++; t += S(x); w += S(x) * (age * 31 + i + 2) })
    expect([n, t, w]).toEqual([cells, total, weighted])
  })
  it('ปัดอัตราหลังลดก่อนคูณทุน ตรงทุกช่องของตาราง', () => {
    const r = rng(66)
    for (const gender of ['male', 'female']) for (const [age, row] of Object.entries(RATES[gender])) row.forEach((gross, i) => {
      const capital = r.int(10000000, 300000000), net = divRound(BigInt(S(gross)) * 8n, 10n)
      const q = quotePremium({ gender, age: Number(age), years: i + 2, capital: B(capital) })
      expect([S(q.rate), S(q.premium), q.note]).toEqual([net, divRound(BigInt(capital) * BigInt(net), 100000n), ''])
    })
  })
})

// ---------- ทั้งคำขอ: หุ้น หนี้ เบี้ย เงินสุทธิ สลิป บัญชี ----------
function randomRequest(r) {
  let c; do c = randomLoan(r, r.int(1, 4)); while (!reference(c))
  const type = () => r.pick(['own_ordinary', 'own_emergency', 'other_coop', 'institution'])
  const debts = Array.from({ length: r.int(0, 6) }, (_, i) => {
    const balance = r.int(0, 60000000), y = r.int(2024, 2026), m = r.int(1, 12)
    return { id: `d${i}`, type: type(), lender: `L${i}`, balance: B(balance), monthly: B(r.int(0, 1500000)), shareOffset: r.next() < 0.5 ? B(r.int(0, 70000000)) : 0, lastPaidDate: `${y}-${pad(m)}-${pad(lengthOf(y, m))}`, close: r.next() < 0.6 }
  })
  const list = { tax: r.int(0, 200000), gpf: r.int(0, 200000), funeral: r.int(0, 80000), other: r.int(0, 300000) }
  const total = Object.values(list).reduce((a, b) => a + b, 0)
  const itemised = r.next() < 0.5
  const member = { name: 'x', gender: r.pick(['male', 'female']), birthYear: r.int(2516, 2540), salary: B(r.int(1500000, 9000000)), shares: B(r.int(0, 30000000)), monthlyShare: B(r.int(0, 300000)), existingInsurance: r.next() < 0.4 ? B(r.int(0, 60000000)) : 0,
    ...(itemised ? { otherDeductions: 999999, deductions: Object.fromEntries(Object.entries(list).map(([k, v]) => [k, B(v)])) } : { otherDeductions: B(total) }) }
  const policy = policyOf(c, { shareRate: r.pick([0.12, 0.15]) })
  const plan = { ...planOf(c), insuranceMode: r.pick(['full', 'topup']) }
  return { c, input: { member, debts, plan, policy }, deductions: total }
}
function expected({ c, input, deductions }) {
  const { member, debts, plan, policy } = input, ref = reference(c)
  const buy = Math.max(0, share(c.amount, policy.shareRate) - S(member.shares))
  let capital = c.amount - buy
  if (plan.insuranceMode === 'topup') capital = Math.max(0, capital - S(member.existingInsurance))
  const years = Math.max(2, Math.ceil(ref.months / 12)), age = Number(c.payoutDate.slice(0, 4)) + 543 - member.birthYear
  const row = RATES[member.gender][Math.min(70, Math.max(25, age))] // ค่าในตารางตรวจกับไฟล์ต้นทางแล้วข้างบน
  const net = divRound(BigInt(S(row[Math.min(years - 2, row.length - 1)])) * 8n, 10n)
  const premium = divRound(BigInt(capital) * BigInt(net), 100000n)
  const settle = debts.map((d) => {
    const own = d.type.startsWith('own'), bal = S(d.balance), days = own ? Math.max(0, serial(c.payoutDate) - serial(d.lastPaidDate)) : 0
    const interest = dayInterest(bal, c.rate, days)
    return { d, own, bal, interest, total: bal + interest - (d.type === 'other_coop' ? Math.min(bal, S(d.shareOffset)) : 0) }
  })
  const add = (list, f) => list.reduce((t, x) => t + f(x), 0)
  const closed = settle.filter((x) => x.d.close), left = settle.filter((x) => !x.d.close)
  const own = add(closed.filter((x) => x.own), (x) => x.total), out = add(closed.filter((x) => !x.own), (x) => x.total)
  const peak = Math.max(...ref.stages.map((s) => s.amount)), slip = (x) => x.d.type !== 'institution', monthly = (x) => S(x.d.monthly)
  const fixed = S(member.salary) - S(member.monthlyShare) - deductions
  const slipLeft = fixed - peak - add(left.filter(slip), monthly), pocketLeft = slipLeft - add(left.filter((x) => !slip(x)), monthly)
  return { settle, buy, capital, premium, own, out, net: c.amount - buy - premium - own - out, released: c.amount - buy - own, slipLeft, pocketLeft,
    slipBefore: fixed - add(settle.filter(slip), monthly), pocketBefore: fixed - add(settle, monthly), balances: add(settle, (x) => x.bal), monthly: add(settle, monthly) }
}
const requests = (() => { const r = rng(77); return Array.from({ length: N }, () => randomRequest(r)) })()

describe('ทั้งคำขอเทียบชุดคำนวณแยก', () => {
  it('หุ้นที่ต้องซื้อ ดอกเบี้ยค้าง หักหุ้นที่อื่น เบี้ย และเงินสุทธิ', () => {
    for (const q of requests) {
      const e = expected(q), got = calculateLoan(q.input), tag = JSON.stringify(q.input)
      expect([got.sharesToBuy, got.insuredCapital, got.premium, got.ownPayoff, got.externalPayoff, got.releasedFromCoop, got.netCash].map(S), tag).toEqual([e.buy, e.capital, e.premium, e.own, e.out, e.released, e.net])
      const all = [...got.closing, ...got.staying]
      for (const x of e.settle) { const d = all.find((y) => y.id === x.d.id); expect([S(d.interest), S(d.total)], tag).toEqual([x.interest, x.total]) }
      expect([S(got.slipLeft), S(got.pocketLeft)], tag).toEqual([e.slipLeft, e.pocketLeft])
    }
  })
  it('แฟ้มสมาชิกและสลิปรวมได้เท่าผลคำนวณ ทั้งหักแยกรายการและยอดรวม', () => {
    for (const q of requests) {
      const e = expected(q), got = calculateLoan(q.input), f = slipFile(q.input, got), t = debtFile(got).total
      expect([f.left.before, f.left.after, f.pocket.before, f.pocket.after].map(S)).toEqual([e.slipBefore, e.slipLeft, e.pocketBefore, e.pocketLeft])
      expect([S(t.balance), S(t.monthly)]).toEqual([e.balances, e.monthly])
    }
  })
  it('เดบิตเท่าเครดิต เงินสดดุล และยอดโอนรวมเท่ายอดถอน', () => {
    let checked = 0
    for (const q of requests) {
      const e = expected(q), got = calculateLoan(q.input), j = buildJournal(got), t = buildTransfers(got, 'x')
      expect(t.items.reduce((x, i) => x + S(i.amount), 0)).toBe(e.released)
      if (e.net < 0) continue // เงินไม่พอ บันทึกไม่ได้อยู่แล้ว
      checked++
      const add = (list) => list.reduce((x, [, v]) => x + S(v), 0), cash = (side) => add(j.entries.flatMap((x) => x[side]).filter(([a]) => a === 'เงินสด'))
      for (const x of j.entries) expect(add(x.debit)).toBe(add(x.credit))
      expect(cash('debit')).toBe(cash('credit'))
      expect([j.balanced, t.matchesBank, S(j.cashOut)]).toEqual([true, true, c0(q, e)])
    }
    expect(checked).toBeGreaterThan(N / 10)
  })
})
const c0 = (q, e) => q.c.amount + e.premium // เงินสดออก = จ่ายเงินกู้ + นำส่งเบี้ย

// ค่าคงที่ชุดนี้คำนวณด้วย Python (Decimal + ปฏิทินมาตรฐาน) แยกจากทั้งโปรเจกต์และชุดอ้างอิงด้านบน
describe('ขอบและค่าที่คิดด้วย Python', () => {
  const loan = (amount, months, payoutDate, more = {}, separate = false) => {
    const r = calculateLoan({ member: person, debts: [], policy: { ...DEFAULT_POLICY, firstInterest: separate ? 'separate' : 'first' }, plan: { amount, years: months / 12, payoutDate, insuranceMode: 'full', steps: [], ...more } })
    const rows = buildSchedule(r.amount, r.stages, r.interestRate, r)
    return { pay: r.stages.at(-1).amount, count: rows.length, interest: r.totalInterest, last: r.lastPayment, opening: r.openingInterest, first: [rows[0].days, rows[0].interest, rows[0].after], second: [rows[1].days, rows[1].interest, rows[1].after] }
  }
  it('ยอดต่ำสุด รับเงินวันสุดท้ายของเดือน', () => expect(loan(50000, 240, '2027-01-31')).toEqual({ pay: 400, count: 177, interest: 20781.71, last: 381.71, opening: 0, first: [28, 191.78, 49791.78], second: [31, 211.44, 49603.22] }))
  it('ยอดสูงสุด รับเงินวันแรกของเดือน งวดแรก 61 วัน จ่ายไม่พอดอกเบี้ย', () => expect(loan(4000000, 240, '2027-07-01')).toEqual({ pay: 26400, count: 240, interest: 2383473.62, last: 73873.62, opening: 0, first: [61, 26400, 4000000], second: [30, 23463.02, 3997063.02] }))
  it('ยอดสูงสุด เก็บดอกเบี้ยช่วงแรกแยก', () => expect(loan(4000000, 240, '2027-07-01', {}, true)).toEqual({ pay: 26400, count: 240, interest: 2355556.58, last: 29518.22, opening: 16438.36, first: [31, 16986.3, 3990586.3], second: [30, 16399.67, 3980585.97] }))
  it('ยอดมีเศษสตางค์ รับเงิน 29 ก.พ.', () => expect(loan(1234567.89, 85, '2028-02-29')).toEqual({ pay: 17300, count: 85, interest: 234014.52, last: 15382.41, opening: 0, first: [31, 5242.69, 1222510.58], second: [30, 5024.02, 1210234.6] }))
  it('ช่วงขึ้นแล้วลง', () => expect(loan(1000000, 120, '2027-12-31', { steps: [{ amount: 9000, months: 24 }, { amount: 12000, months: 24 }, { amount: 15000, months: 12 }] })).toMatchObject({ pay: 9800, count: 120, interest: 270781.85, last: 8581.85 }))
  it('ช่วงลดลงและคงยอดช่วงสุดท้าย', () => expect(loan(1000000, 120, '2027-12-01', { steps: [{ amount: 16000, months: 24 }, { amount: 12000, months: 24 }], lastAmount: 8000 })).toMatchObject({ pay: 8000, count: 117, interest: 223508.28, last: 7508.28 }))
  it('ปัดครึ่งสตางค์ขึ้นเสมอ', () => {
    const r = rng(88)
    for (let i = 0; i < 5000; i++) { const mills = r.int(0, 4000000000); expect(S(round2(mills / 1000)), String(mills)).toBe(Math.floor((mills + 5) / 10)) }
  })
})

// ---------- ข้อผิดที่ยืนยันแล้ว ทดสอบจะแดงจนกว่าจะแก้โค้ด ----------
describe('ข้อผิดที่พบ', () => {
  // ลูกค้าวางแผน 28,600 x 24 งวด แล้ว 400 x 2 งวด เลื่อนวันจ่ายเงินทำให้หนี้หมดก่อนช่วงสุดท้าย
  it('เจ้าหน้าที่เลื่อนวันจ่ายจนแผนแบ่งช่วงใช้ไม่ได้ ต้องไม่บันทึกสัญญาด้วยค่างวดที่ลูกค้าไม่ได้เลือก', async () => {
    const map = new Map(), staff = { role: 'staff', name: 's' }
    const svc = createLoanRequestService({
      requests: { list: async () => [...map.values()], get: async (id) => map.get(id) ?? null, put: async (x) => (map.set(x.id, x), x) },
      coreSystem: { recordLoan: async () => ({ contractNo: '1 / 70' }) }, clock: { now: () => '2026-12-01T00:00:00Z', today: () => '2026-12-01' },
    })
    const { id } = await svc.submit({ debts: [], policy: { ...DEFAULT_POLICY }, member: { ...person, name: 'x', phone: '0800000000', unit: 'u', memberNo: '1' },
      plan: { amount: 650000, years: 26 / 12, payoutDate: '2027-01-01', goal: 'lighter', insuranceMode: 'full', steps: [{ amount: 28600, months: 24 }] } }, { role: 'customer', name: 'c' })
    await svc.startReview(id, staff)
    const check = async () => { for (const i of checklistOf(map.get(id))) await svc.setCheck(id, i.id, { done: true, value: i.value }) }
    await check()
    expect(calculateLoan(map.get(id).input).stages.map((s) => s.amount)).toEqual([28600, 400])
    let recorded = null
    try { await svc.setTerms(id, { payoutDate: '2027-01-30' }); await check(); await svc.verify(id, staff); recorded = (await svc.record(id, staff)).record } catch { /* ปฏิเสธคือผลที่ถูก */ }
    expect(recorded?.result.stages.map((s) => s.amount) ?? 'ไม่บันทึก').toBe('ไม่บันทึก')
  })
  // Python: 200,000 บาท 240 งวด, 2,000 x 12 แล้ว 1,300 หมดหนี้งวดที่ 231 = 30 เม.ย. 2589
  it('วันจบของช่วงสุดท้ายต้องเป็นวันที่หมดหนี้จริง ไม่ใช่วันตามจำนวนงวดที่เลือก', () => {
    const r = calculateLoan({ member: person, debts: [], policy: DEFAULT_POLICY, plan: { amount: 200000, years: 20, payoutDate: '2027-01-15', insuranceMode: 'full', steps: [{ amount: 2000, months: 12 }] } })
    expect(r.actualMonths).toBe(231)
    expect(stageFile(r).at(-1).end).toBe(monthEnd('2027-01-15', 231))
  })
  // คงยอดช่วงสุดท้าย: จำนวนปีคุ้มครองเพิ่มตามวงเงิน เบี้ยจึงกระโดด เงินสุทธิไม่ได้เพิ่มตามวงเงินเสมอ
  it('“กู้แค่พอดี” ต้องได้วงเงินน้อยที่สุดที่พอจริง', () => {
    const member = { ...person, birthYear: 2512, shares: 29956 }, debts = [{ id: 'a', type: 'institution', lender: 'L', balance: 897113, monthly: 5000, close: true }]
    const caseOf = (amount) => { const c = { amount: S(amount), rate: 0.05, months: 120, payoutDate: '2027-01-15', separate: false, steps: [{ amount: 1980000, months: 12 }], last: 1070000 }; return { c, input: { member, debts, plan: planOf(c), policy: policyOf(c) }, deductions: 100000 } }
    let least = 50000
    while (!reference(caseOf(least).c) || expected(caseOf(least)).net < 0) least += 10000
    expect(smallestLoanFor(caseOf(1000000).input, 0)).toBe(least)
  })
})
