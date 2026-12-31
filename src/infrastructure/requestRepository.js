import { createCollection } from './localStore.js'

/** Port: list / get / put / clear / subscribe เปลี่ยนเป็น REST, GAS หรือ Supabase ได้โดยคงชื่อเมธอดเดิม */
export function createRequestRepository() {
  const db = createCollection('requests')
  const all = async () => (await db.load()) ?? []
  return {
    list: all,
    async get(id) { return (await all()).find((r) => r.id === id) ?? null },
    async put(request) {
      const rows = await all()
      const i = rows.findIndex((r) => r.id === request.id)
      if (i < 0) rows.unshift(request)
      else rows[i] = request
      await db.save(rows)
      return request
    },
    clear: db.clear,
    subscribe: db.subscribe,
  }
}
