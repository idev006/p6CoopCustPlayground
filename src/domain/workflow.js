// State machine ของคำขอ: เปลี่ยนสถานะได้เฉพาะเส้นทางที่ประกาศไว้เท่านั้น
export const STATUS = {
  submitted: { label: 'รอเจ้าหน้าที่ตรวจ', customer: 'ส่งแล้ว รอเจ้าหน้าที่เปิดตรวจ', tone: 'warning', step: 1 },
  reviewing: { label: 'กำลังตรวจ', customer: 'เจ้าหน้าที่กำลังเทียบกับเอกสารจริง', tone: 'info', step: 1 },
  returned: { label: 'รอลูกค้าแก้ไข', customer: 'มีข้อมูลที่ต้องแก้ไข', tone: 'error', step: 1 },
  verified: { label: 'ตรวจแล้ว รอบันทึก', customer: 'ข้อมูลถูกต้องแล้ว กำลังบันทึก', tone: 'info', step: 2 },
  recorded: { label: 'บันทึกแล้ว', customer: 'บันทึกแล้ว รอนัดเซ็นเอกสาร', tone: 'success', step: 3 },
}

const TRANSITIONS = {
  startReview: { from: ['submitted'], to: 'reviewing', by: 'staff' },
  returnToCustomer: { from: ['reviewing'], to: 'returned', by: 'staff' },
  recall: { from: ['submitted'], to: 'returned', by: 'customer' }, // ลูกค้าขอแก้เองก่อนเจ้าหน้าที่เปิดตรวจ
  resubmit: { from: ['returned'], to: 'submitted', by: 'customer' },
  verify: { from: ['reviewing'], to: 'verified', by: 'staff' },
  reopen: { from: ['verified'], to: 'reviewing', by: 'staff' },
  record: { from: ['verified'], to: 'recorded', by: 'staff' },
}

export const can = (action, status, role) => {
  const t = TRANSITIONS[action]
  return !!t && t.from.includes(status) && t.by === role
}

/** ลูกค้าดึงกลับมาแก้เอง ไม่ใช่เจ้าหน้าที่ส่งกลับ */
export const isRecalled = (r) => r?.status === 'returned' && r.history.at(-1).action === 'recall'

export function transition(request, action, actor, at, note = '') {
  if (!can(action, request.status, actor.role)) {
    throw new Error(`คำขอนี้เปลี่ยนสถานะเป็น “${STATUS[request.status]?.label}” แล้ว ดูข้อมูลล่าสุดก่อนทำต่อ`)
  }
  const { to } = TRANSITIONS[action]
  return { ...request, status: to, history: [...request.history, { action, to, by: actor.name, role: actor.role, at, note }] }
}
