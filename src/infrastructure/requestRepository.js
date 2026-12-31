import { createCollection } from './localStore.js'

const conflict = (text) => Object.assign(new Error(text), { code: 'conflict' })

/** Port: list / get / put / clear / subscribe เปลี่ยนเป็น REST, GAS หรือ Supabase ได้โดยคงชื่อเมธอดเดิม */
export function createRequestRepository() {
  const db = createCollection('requests', Array.isArray)
  const all = async () => (await db.load()) ?? []
  return {
    list: all,
    async get(id) { return (await all()).find((r) => r.id === id) ?? null },
    /** expected = updatedAt ที่อ่านมาก่อนแก้, null = ต้องเป็นใบใหม่ ไม่ตรงแปลว่ามีแท็บอื่นแก้ไปแล้ว */
    async put(request, expected) {
      await db.update((stored) => {
        const rows = [...(stored ?? [])]
        const i = rows.findIndex((r) => r.id === request.id)
        if (expected === null && i >= 0) throw conflict('เลขคำขอซ้ำ')
        if (expected && rows[i]?.updatedAt !== expected) throw conflict('คำขอนี้ถูกแก้จากอีกหน้าจอ ลองทำรายการนี้อีกครั้ง')
        if (i < 0) rows.unshift(request)
        else rows[i] = request
        return rows
      })
      return request
    },
    clear: db.clear,
    subscribe: db.subscribe,
  }
}
