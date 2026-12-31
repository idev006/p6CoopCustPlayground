// ชั้น Application: use case ของทั้ง workflow รู้จักแค่ port ที่ส่งเข้ามา ไม่รู้ว่าเบื้องหลังเป็น localStorage
import { arabicDigits } from '../domain/digits.js'
import { calculateLoan } from '../domain/loan.js'
import { roundPlan } from '../domain/repayment.js'
import { buildJournal, buildTransfers } from '../domain/journal.js'
import { applyChecks, buildChecklist, isDerived, isPhone, pendingItems } from '../domain/verification.js'
import { transition } from '../domain/workflow.js'
import { yearBE } from '../domain/dates.js'
import { clone } from '../domain/clone.js'

/** ข้อมูลลูกค้า + เงื่อนไขที่เจ้าหน้าที่กำหนด (วันจ่าย, อัตราหุ้น) ยังไม่รวมค่าที่ติ๊กตรวจ */
export function baseInput(request) {
  const input = clone(request.input)
  input.plan.payoutDate = request.staff.payoutDate
  input.policy.shareRate = request.staff.shareRate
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

export function verifyBlockers(request) {
  const out = []
  const left = pendingItems(checklistOf(request), request.checks).length
  if (left) out.push(`ยังไม่ได้ตรวจ ${left} รายการ`)
  const r = calculateLoan(effectiveInput(request))
  if (r.netCash < 0) out.push('เงินกู้ไม่พอปิดหนี้และรายการหัก ต้องส่งกลับให้ลูกค้าปรับวงเงิน')
  if (!buildJournal(r).balanced) out.push('เดบิตไม่เท่ากับเครดิต')
  return out
}

// ปุ่มในหน้าจอกันไว้แล้ว แต่กติกาต้องอยู่ที่นี่ด้วย เพราะระบบจริงจะมีทางเข้าอื่น
const settleTerm = (raw, today) => {
  const input = { ...raw, member: { ...raw.member, phone: arabicDigits(raw.member.phone).trim() } }
  if (!isPhone(input.member.phone)) throw new Error('กรอกเบอร์โทรที่เจ้าหน้าที่ติดต่อได้')
  if (!(input.plan.payoutDate >= today)) throw new Error('วันที่อยากได้เงินผ่านไปแล้ว เลือกวันใหม่')
  if (input.plan.tryRate != null) throw new Error('แผนนี้ใช้อัตราดอกเบี้ยที่ลองเอง กลับเป็นอัตราของสหกรณ์ก่อนส่ง')
  const { stageIssue, years } = calculateLoan(input)
  if (stageIssue) throw new Error(`ช่วงผ่อนที่ ${stageIssue.at + 1}: ${stageIssue.text}`)
  return { ...input, plan: { ...roundPlan(input.plan, input.policy), years } }
}

export function createLoanRequestService({ requests, coreSystem, clock }) {
  const load = async (id) => {
    const r = await requests.get(id)
    if (!r) throw new Error('ไม่พบคำขอนี้')
    return r
  }
  const move = async (id, action, actor, note, patch = {}) => {
    const next = transition(await load(id), action, actor, clock.now(), note)
    return requests.put({ ...next, ...patch, updatedAt: clock.now() })
  }
  // บันทึกงานตรวจได้เฉพาะตอนที่คำขออยู่ในสถานะ "กำลังตรวจ"
  const patchReview = async (id, fn) => {
    const r = await load(id)
    if (r.status !== 'reviewing') throw new Error('คำขอนี้ไม่ได้อยู่ระหว่างตรวจ')
    return requests.put({ ...r, ...fn(r), updatedAt: clock.now() })
  }

  return {
    async submit(raw, actor) {
      const input = settleTerm(raw, clock.today())
      const at = clock.now()
      const year = yearBE(clock.today())
      const numbers = (await requests.list()).map((r) => Number(r.id.split('-')[2]) || 0)
      return requests.put({
        id: `REQ-${year}-${String(Math.max(0, ...numbers) + 1).padStart(3, '0')}`,
        version: 1, status: 'submitted', createdAt: at, updatedAt: at, input: clone(input),
        staff: { payoutDate: input.plan.payoutDate, shareRate: input.policy.shareRate },
        checks: {}, flagged: [], returnNote: '', record: null,
        history: [{ action: 'submit', to: 'submitted', by: actor.name, role: 'customer', at, note: '' }],
      })
    },

    /** ส่งแก้ไข: รายการที่ตรวจแล้วและค่าไม่เปลี่ยน ไม่ต้องตรวจซ้ำ */
    async resubmit(id, raw, actor) {
      const input = settleTerm(raw, clock.today())
      const old = await load(id)
      const before = Object.fromEntries(checklistOf(old).map((i) => [i.id, i.value]))
      const next = { ...old, input: clone(input), staff: { ...old.staff, payoutDate: input.plan.payoutDate } }
      const checks = {}
      for (const i of checklistOf(next)) {
        if (!isDerived(i.id) && old.checks[i.id] && before[i.id] === i.value && !old.flagged.includes(i.id)) checks[i.id] = old.checks[i.id]
      }
      // รอบสอง: ค่าที่คำนวณต่อ เทียบจากข้อเท็จจริงที่ยังเหลืออยู่จริง
      for (const i of checklistOf({ ...next, checks })) {
        if (isDerived(i.id) && old.checks[i.id] && before[i.id] === i.value && !old.flagged.includes(i.id)) checks[i.id] = old.checks[i.id]
      }
      return move(id, 'resubmit', actor, '', { input: next.input, staff: next.staff, checks, flagged: [], returnNote: '', version: old.version + 1 })
    },

    startReview: (id, actor) => move(id, 'startReview', actor),
    reopen: (id, actor) => move(id, 'reopen', actor),
    setCheck: (id, itemId, check) => patchReview(id, (r) => ({ checks: dropStale(r, { ...r, checks: { ...r.checks, [itemId]: check } }) })),

    /** เปลี่ยนวันจ่ายหรืออัตราหุ้น ทำให้ดอกเบี้ยและเบี้ยที่ติ๊กไว้ใช้ไม่ได้ ต้องตรวจใหม่ */
    setTerms: (id, terms) => patchReview(id, (r) => ({
      staff: { ...r.staff, ...terms },
      checks: Object.fromEntries(Object.entries(r.checks).filter(([k]) => !isDerived(k))),
    })),

    returnToCustomer(id, { note, flagged }, actor) {
      if (!note.trim()) throw new Error('กรุณาบอกลูกค้าว่าต้องแก้อะไร')
      return move(id, 'returnToCustomer', actor, note, { returnNote: note, flagged })
    },

    async verify(id, actor) {
      const blockers = verifyBlockers(await load(id))
      if (blockers.length) throw new Error(blockers[0])
      return move(id, 'verify', actor)
    },

    /** บันทึก = แช่แข็ง input, ผลคำนวณ และรายการบัญชี แบบฟอร์มอ่านจากก้อนนี้เท่านั้น */
    async record(id, actor) {
      const request = await load(id)
      transition(request, 'record', actor, clock.now())
      const input = effectiveInput(request)
      const result = calculateLoan(input)
      const { contractNo } = await coreSystem.recordLoan({ requestId: id, input, result })
      const record = clone({ contractNo, recordedAt: clock.now(), by: actor.name, input, result, journal: buildJournal(result), transfers: buildTransfers(result, input.member.name) })
      return move(id, 'record', actor, `สัญญาเลขที่ ${contractNo}`, { record })
    },
  }
}
