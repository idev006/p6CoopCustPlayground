import { defineStore } from 'pinia'
import { ref } from 'vue'
import { DEFAULT_POLICY } from '../domain/policy.js'
import { policyRepo } from '../container.js'

export const usePolicy = defineStore('policy', () => {
  const policy = ref({ ...DEFAULT_POLICY })
  const load = async () => { policy.value = { ...DEFAULT_POLICY, ...(await policyRepo.load()) } }
  const save = async (next) => { policy.value = { ...next }; await policyRepo.save(policy.value) }
  const reset = () => save({ ...DEFAULT_POLICY })
  policyRepo.subscribe(load)
  return { policy, load, save, reset }
})
