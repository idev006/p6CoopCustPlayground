// Composition root: จุดเดียวที่เลือกว่าจะใช้ adapter ตัวไหน
// ต่อระบบจริง: เขียน adapter ใหม่ที่มีเมธอดชุดเดิม แล้วเปลี่ยน 3 บรรทัดนี้
import { createCollection } from './infrastructure/localStore.js'
import { createRequestRepository } from './infrastructure/requestRepository.js'
import { createMockCoreSystem } from './infrastructure/coreSystem.js'
import { systemClock } from './infrastructure/clock.js'
import { createLoanRequestService } from './application/loanRequests.js'

export const clock = systemClock
export const requestRepo = createRequestRepository()
export const coreSystem = createMockCoreSystem()
export const draftRepo = createCollection('draft')
export const quickRepo = createCollection('quick')
export const policyRepo = createCollection('policy')
export const loanRequests = createLoanRequestService({ requests: requestRepo, coreSystem, clock })
