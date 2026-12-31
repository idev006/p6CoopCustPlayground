// ชั้น Application: use case ของทั้ง workflow รู้จักแค่ port ที่ส่งเข้ามา ไม่รู้ว่าเบื้องหลังเป็น localStorage
import { arabicDigits } from '../domain/digits.js'
import { calculateLoan, DEBT_TYPES } from '../domain/loan.js'
import { roundPlan } from '../domain/repayment.js'
import { buildJournal, buildTransfers } from '../domain/journal.js'
import { applyChecks, buildChecklist, isDerived, isPhone, pendingItems } from '../domain/verification.js'
import { transition } from '../domain/workflow.js'
import { yearBE } from '../domain/dates.js'
import { clone } from '../domain/clone.js'
import { changesBetween, ruleChanges } from '../domain/changes.js'
import { nameOfDebt } from '../domain/memberFile.js'
import { inputProblems, lastPaidProblem, payoutProblem } from './inputProblems.js'

/** ข้อมูลลูกค้า + เงื่อนไขที่เจ้าหน้าที่กำหนด (วันจ่าย, อัตราหุ้น) + หนี้ที่เจ้าหน้าที่พบเพิ่ม ยังไม่รวมค่าที่ติ๊กตรวจ */
export function baseInput(request) {
  const input = clone(request.input)
  input.plan.payoutDate = request.staff.payoutDate
  input.policy.shareRate = request.staff.shareRate
  input.debts.push(...clone(request.staff.debts ?? [])) // หนี้ที่เจ้าหน้าที่พบเพิ่ม เก็บแยกจากที่ลูกค้าแจ้ง
  return input
}
export function checklistOf(request) {
  const base = baseInput(request)
  const facts = Object.fromEntries(Object.entries(request.checks).filter(([k]) => !isDerived(k)))
  return buildChecklist(base, applyChecks(base, facts))
}
/** ตัดผลตรวจของค่าที่คำนวณต่อ ถ้าค่าตามสูตรไม่เท่าเดิมแล้ว */
function dropStale(before, after) {
  const old = Object.fromEntries(checklistOf(before).map((i) => [i.id, i.value]))
  const checks = { ...after.checks }
  for (const i of checklistOf(after)) if (isDerived(i.id) && old[i.id] !== i.value) delete checks[i.id]
  return checks
}
export const effectiveInput = (request) => applyChecks(baseInput(request), request.checks)

/** ค่าที่เจ้าหน้าที่แก้จากที่ลูกค้าแจ้ง ลูกค้าต้องรู้ว่าตัวเลขเปลี่ยนเพราะอะไร */
export const correctionsOf = (request) => checklistOf(request)
  .filter((i) => !i.staffOnly && i.kind !== 'confirm' && request.checks[i.id]?.done && (request.checks[i.id].value ?? '') !== (i.value ?? ''))
  .map((i) => ({ id: i.id, label: i.label, kind: i.kind, from: i.value, to: request.checks[i.id].value }))

export function verifyBlockers(request) {
  const out = []
  const left = pendingItems(checklistOf(request), request.checks).length
  if (left) out.push(`ยังไม่ได้ตรวจ ${left} รายการ`)
  const input = effectiveInput(request), r = calculateLoan(input)
  // เปลี่ยนวันจ่ายหรือแก้ค่าแล้ว แผนที่ลูกค้าเลือกอาจใช้ไม่ได้ ห้ามบันทึกด้วยค่างวดที่ลูกค้าไม่ได้เลือก
  out.push(...inputProblems(input, request.createdAt))
  if (r.netCash < 0) out.push('เงินกู้ไม่พอปิดหนี้และรายการหัก ต้องส่งกลับให้ลูกค้าปรับวงเงิน')
  if (!buildJournal(r).balanced) out.push('เดบิตไม่เท่ากับเครดิต')
  return out
}

// ปุ่มในหน้าจอกันไว้แล้ว แต่กติกาต้องอยู่ที่นี่ด้วย เพราะระบบจริงจะมีทางเข้าอื่น
const settleTerm = (raw, today) => {
  const input = { ...raw, member: { ...raw.member, phone: arabicDigits(raw.member.phone).trim() } }
  if (!isPhone(input.member.phone)) throw new Error('กรอกเบอร์โทรที่เจ้าหน้าที่ติดต่อได้')
  if (input.plan.tryRate != null) throw new Error('แผนนี้ใช้อัตราดอกเบี้ยที่ลองเอง กลับเป็นอัตราของสหกรณ์ก่อนส่ง')
  const [problem] = inputProblems(input, today)
  if (problem) throw new Error(problem)
  const { years } = calculateLoan(input)
  return { ...input, plan: { ...roundPlan(input.plan, input.policy), years } }
}

export function createLoanRequestService({ requests, coreSystem, clock }) {
  const load = async (id) => {
    const r = await requests.get(id)
    if (!r) throw new Error('ไม่พบคำขอนี้')
    return r
  }
  const move = async (id, action, actor, note, patch = {}) => {
    const old = await load(id)
    const next = transition(old, action, actor, clock.now(), note)
    return requests.put({ ...next, ...patch, updatedAt: clock.now() }, old.updatedAt)
  }
  // บันทึกงานตรวจได้เฉพาะตอนที่คำขออยู่ในสถานะ "กำลังตรวจ"
  const patchReview = async (id, fn) => {
    const r = await load(id)
    if (r.status !== 'reviewing') throw new Error('คำขอนี้ไม่ได้อยู่ระหว่างตรวจ')
    return requests.put({ ...r, ...fn(r), updatedAt: clock.now() }, r.updatedAt)
  }

  return {
    async submit(raw, actor) {
      const input = settleTerm(raw, clock.today())
      const at = clock.now()
      const year = yearBE(clock.today())
      const make = (no) => ({
        id: `REQ-${year}-${String(no).padStart(3, '0')}`,
        version: 1, status: 'submitted', createdAt: at, updatedAt: at, input: clone(input),
        staff: { payoutDate: input.plan.payoutDate, shareRate: input.policy.shareRate },
        checks: {}, flagged: [], returnNote: '', record: null,
        history: [{ action: 'submit', to: 'submitted', by: actor.name, role: 'customer', at, note: '' }],
      })
      // แท็บอื่นอาจส่งพร้อมกันและได้เลขเดียวกัน เลขชนให้ขอเลขใหม่
      for (let tries = 0; ; tries++) {
        const numbers = (await requests.list()).map((r) => Number(r.id.split('-')[2]) || 0)
        try { return await requests.put(make(Math.max(0, ...numbers) + 1), null) } catch (e) { if (e.code !== 'conflict' || tries >= 9) throw e }
      }
    },

    /** ส่งแก้ไข: รายการที่ตรวจแล้วและค่าไม่เปลี่ยน ไม่ต้องตรวจซ้ำ */
    async resubmit(id, raw, actor) {
      const input = settleTerm(raw, clock.today())
      const old = await load(id)
      const before = Object.fromEntries(checklistOf(old).map((i) => [i.id, i.value]))
      const next = { ...old, input: clone(input), staff: { ...old.staff } }
      // วันจ่ายและอัตราหุ้นที่เจ้าหน้าที่แก้ไว้ยังอยู่ ถ้าไม่ได้แก้ให้ตามแผนและระเบียบชุดที่ส่งใหม่
      if (input.plan.payoutDate !== old.input.plan.payoutDate || old.staff.payoutDate < clock.today()) next.staff.payoutDate = input.plan.payoutDate
      if (old.staff.shareRate === old.input.policy.shareRate) next.staff.shareRate = input.policy.shareRate
      // อัตราหุ้นที่เจ้าหน้าที่กำหนดเองไม่ขยับตามระเบียบ จึงไม่นับว่าเปลี่ยน
      const rules = ruleChanges(old.input, next.staff.shareRate === input.policy.shareRate ? input.policy : { ...input.policy, shareRate: old.input.policy.shareRate })
      const gone = old.input.debts.filter((d) => !input.debts.some((x) => x.id === d.id)), added = input.debts.filter((d) => !old.input.debts.some((x) => x.id === d.id))
      const line = (d) => `${nameOfDebt(d)} ${Number(d.balance).toLocaleString('en-US')} บาท`
      const debtNotes = [...gone.map((d) => `ลูกค้าลบหนี้ออก: ${line(d)}`), ...added.map((d) => `ลูกค้าเพิ่มหนี้: ${line(d)}${old.staff.debts?.length ? ' ดูว่าไม่ซ้ำกับหนี้ที่เจ้าหน้าที่เพิ่มไว้' : ''}`)]
      const checks = {}
      for (const i of checklistOf(next)) {
        if (!isDerived(i.id) && old.checks[i.id] && before[i.id] === i.value && !old.flagged.includes(i.id)) checks[i.id] = old.checks[i.id]
      }
      // รอบสอง: ค่าที่คำนวณต่อ เทียบจากข้อเท็จจริงที่ยังเหลืออยู่จริง
      for (const i of checklistOf({ ...next, checks })) {
        if (isDerived(i.id) && old.checks[i.id] && before[i.id] === i.value && !old.flagged.includes(i.id)) checks[i.id] = old.checks[i.id]
      }
      if (debtNotes.length) delete checks['confirm.bureau']
      return move(id, 'resubmit', actor, '', { debtNotes, rules, changes: changesBetween(old.input, next.input), input: next.input, staff: next.staff, checks, flagged: [], returnNote: '', version: old.version + 1 })
    },

    /** ลูกค้าดึงคำขอกลับมาแก้เองได้ จนกว่าเจ้าหน้าที่จะเปิดตรวจ จึงไม่ต้องส่งคำขอซ้ำ */
    async recall(id, actor) {
      if ((await load(id)).status !== 'submitted') throw new Error('เจ้าหน้าที่เปิดตรวจแล้ว ให้แจ้งเจ้าหน้าที่ส่งคำขอกลับมา')
      return move(id, 'recall', actor, '', { returnNote: 'ลูกค้าขอแก้คำขอเอง', flagged: [] })
    },
    startReview: (id, actor) => move(id, 'startReview', actor),
    reopen: (id, actor) => move(id, 'reopen', actor),
    setCheck: (id, itemId, check) => patchReview(id, (r) => {
      if (!checklistOf(r).some((i) => i.id === itemId)) throw new Error('ไม่มีรายการนี้ในรายการตรวจ')
      return { checks: dropStale(r, { ...r, checks: { ...r.checks, [itemId]: check } }) }
    }),

    /** จุดที่จะให้ลูกค้าแก้ เก็บทันที รีเฟรชหรือสลับหน้าแล้วไม่หาย */
    setFlag: (id, itemId, on) => patchReview(id, (r) => {
      if (on && !checklistOf(r).some((i) => i.id === itemId)) throw new Error('ไม่มีรายการนี้ในรายการตรวจ')
      return { flagged: [...r.flagged.filter((x) => x !== itemId), ...(on ? [itemId] : [])] }
    }),

    /** หนี้ที่พบในบูโรหรือสลิปแต่ลูกค้าไม่ได้แจ้ง เจ้าหน้าที่อ่านจากเอกสารอยู่แล้วจึงนับว่าตรวจแล้ว เว้นดอกเบี้ยที่ระบบคิด */
    addDebt: (id, raw) => patchReview(id, (r) => {
      const own = DEBT_TYPES[raw.type]?.own
      if (own === undefined) throw new Error('เลือกชนิดหนี้')
      if (!own && !raw.lender?.trim()) throw new Error('กรอกชื่อเจ้าหนี้')
      if (!(raw.balance > 0)) throw new Error('กรอกยอดคงเหลือ')
      const late = own && lastPaidProblem(raw.lastPaidDate, r.staff.payoutDate)
      if (late) throw new Error(late)
      const old = r.staff.debts ?? []
      const debt = { shareOffset: 0, monthly: 0, close: false, ...clone(raw), id: `staff${Math.max(0, ...old.map((d) => Number(d.id.slice(5)))) + 1}`, byStaff: true }
      const next = { ...r, staff: { ...r.staff, debts: [...old, debt] } }
      const seen = Object.fromEntries(checklistOf(next).filter((i) => i.id.startsWith(`debt.${debt.id}.`) && !isDerived(i.id)).map((i) => [i.id, { done: true, value: i.value }]))
      const checks = { ...r.checks, ...seen }
      delete checks['confirm.bureau'] // เจอเพิ่มหนึ่งก้อน ต้องดูให้แน่ใจอีกครั้งว่าหมดแล้ว
      return { staff: next.staff, checks: dropStale(r, { ...next, checks }) }
    }),
    removeDebt: (id, debtId) => patchReview(id, (r) => ({
      staff: { ...r.staff, debts: (r.staff.debts ?? []).filter((d) => d.id !== debtId) },
      checks: Object.fromEntries(Object.entries(r.checks).filter(([k]) => !k.startsWith(`debt.${debtId}.`) && k !== 'confirm.bureau')),
      flagged: r.flagged.filter((k) => !k.startsWith(`debt.${debtId}.`)),
    })),

    /** เปลี่ยนวันจ่ายหรืออัตราหุ้น ทำให้ดอกเบี้ยและเบี้ยที่ติ๊กไว้ใช้ไม่ได้ ต้องตรวจใหม่ */
    setTerms: (id, terms) => patchReview(id, (r) => {
      const problem = terms.payoutDate !== undefined && payoutProblem(terms.payoutDate, r.createdAt)
      if (problem) throw new Error(problem)
      return { staff: { ...r.staff, ...terms }, checks: Object.fromEntries(Object.entries(r.checks).filter(([k]) => !isDerived(k))) }
    }),

    async returnToCustomer(id, { note, flagged }, actor) {
      if (!note.trim()) throw new Error('กรุณาบอกลูกค้าว่าต้องแก้อะไร')
      return move(id, 'returnToCustomer', actor, note, { returnNote: note, flagged: flagged ?? (await load(id)).flagged })
    },

    async verify(id, actor) {
      const blockers = verifyBlockers(await load(id))
      if (blockers.length) throw new Error(blockers[0])
      return move(id, 'verify', actor, '', { flagged: [] })
    },

    /** บันทึก = แช่แข็ง input, ผลคำนวณ และรายการบัญชี แบบฟอร์มอ่านจากก้อนนี้เท่านั้น */
    async record(id, actor) {
      const request = await load(id)
      transition(request, 'record', actor, clock.now())
      const [blocked] = verifyBlockers(request) // คำขอที่ยืนยันจากรุ่นก่อนอาจยังไม่ผ่านกติกาใหม่
      if (blocked) throw new Error(`${blocked} กลับไปตรวจใหม่ก่อนบันทึก`)
      const input = effectiveInput(request)
      const result = calculateLoan(input)
      const { contractNo } = await coreSystem.recordLoan({ requestId: id, input, result })
      const record = clone({ contractNo, recordedAt: clock.now(), by: actor.name, input, result, journal: buildJournal(result), transfers: buildTransfers(result, input.member.name) })
      return move(id, 'record', actor, `สัญญาเลขที่ ${contractNo}`, { record })
    },
  }
}
