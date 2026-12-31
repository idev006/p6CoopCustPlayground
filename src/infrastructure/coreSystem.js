import { createCollection } from './localStore.js'
import { fiscalYearBE } from '../domain/dates.js'

/** จำลองระบบสหกรณ์จริง: รับข้อมูลที่ตรวจแล้ว คืนเลขที่สัญญา */
export function createMockCoreSystem() {
  const counter = createCollection('contracts')
  return {
    async recordLoan(payload) {
      const year = fiscalYearBE(payload.input.plan.payoutDate)
      const used = (await counter.load()) ?? {}
      const no = (used[year] ?? 0) + 1
      await counter.save({ ...used, [year]: no })
      return { contractNo: `${no} / ${String(year).slice(-2)}` }
    },
    clear: counter.clear,
  }
}
