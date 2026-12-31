import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { clock, quickRepo } from '../container.js'
import { newQuick, quickParts, quickQuote } from '../application/quickQuote.js'
import { inTwoWeeks } from './draft.js'
import { usePolicy } from './policy.js'

/** หน้าถามเร็ว จำค่าไว้แม้รีเฟรช แต่ไม่ปนกับแผนที่ลูกค้าทำค้างไว้ */
export const useQuick = defineStore('quick', () => {
  const policy = usePolicy()
  const form = ref(newQuick())
  const payoutDate = inTwoWeeks()
  const quote = computed(() => quickQuote(form.value, { policy: policy.policy, today: clock.today(), payoutDate }))
  const parts = () => quickParts(form.value, quote.value.result.months)
  async function load() {
    const saved = await quickRepo.load(), blank = newQuick()
    if (saved) form.value = Object.fromEntries(Object.keys(blank).map((k) => [k, saved[k] === undefined ? blank[k] : saved[k]]))
    let t
    watch(form, (v) => { clearTimeout(t); t = setTimeout(() => quickRepo.save(v), 250) }, { deep: true })
  }
  const reset = () => { form.value = newQuick() }
  return { load, reset, form, payoutDate, quote, parts }
})
