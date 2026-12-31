import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { coreSystem, loanRequests, requestRepo } from '../container.js'

export const useRequests = defineStore('requests', () => {
  const rows = ref([])
  const busy = ref(false)
  const load = async () => { rows.value = await requestRepo.list() }
  const byId = (id) => rows.value.find((r) => r.id === id)
  const waiting = computed(() => rows.value.filter((r) => ['submitted', 'reviewing', 'verified'].includes(r.status)).length)

  // คำสั่งทำทีละรายการ กันการบันทึกทับกันเมื่อกดเร็ว
  let queue = Promise.resolve()
  function run(name, ...args) {
    const job = queue.then(async () => {
      busy.value = true
      try {
        const saved = await loanRequests[name](...args)
        await load()
        return saved
      } finally { busy.value = false }
    })
    queue = job.catch(() => {})
    return job
  }
  const clearAll = async () => { await requestRepo.clear(); await coreSystem.clear(); await load() }
  requestRepo.subscribe(load)
  return { rows, busy, waiting, load, byId, run, clearAll }
})
