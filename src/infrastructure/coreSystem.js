import { createCollection } from './localStore.js'
import { fiscalYearBE } from '../domain/dates.js'

/** จำลองระบบสหกรณ์จริง: รับข้อมูลที่ตรวจแล้ว คืนเลขที่สัญญา */
export function createMockCoreSystem() {
  const counter = createCollection('contracts')
  const requests = createCollection('requests', Array.isArray)
  return {
    async recordLoan(payload) {
      const year = fiscalYearBE(payload.input.plan.payoutDate), tail = String(year).slice(-2)
      // ตัวนับอาจเสียหรือถูกล้าง จึงดูเลขที่ออกไปแล้วด้วย
      const issued = ((await requests.load()) ?? []).map((r) => String(r.record?.contractNo ?? '').split(' / ')).filter((x) => x[1] === tail).map((x) => Number(x[0]) || 0)
      const used = await counter.update((c) => ({ ...c, [year]: Math.max(0, Number(c?.[year]) || 0, ...issued) + 1 }))
      return { contractNo: `${used[year]} / ${tail}` }
    },
    clear: counter.clear,
  }
}
