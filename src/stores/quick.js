import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { clock } from '../container.js'
import { newQuick, quickParts, quickQuote } from '../application/quickQuote.js'
import { inTwoWeeks } from './draft.js'
import { usePolicy } from './policy.js'

/** หน้าถามเร็ว จำค่าไว้ระหว่างเปิดเว็บ แต่ไม่ปนกับแผนที่ลูกค้าทำค้างไว้ */
export const useQuick = defineStore('quick', () => {
  const policy = usePolicy()
  const form = ref(newQuick())
  const payoutDate = inTwoWeeks()
  const quote = computed(() => quickQuote(form.value, { policy: policy.policy, today: clock.today(), payoutDate }))
  const parts = () => quickParts(form.value, Math.min(quote.value.result.months, quote.value.max))
  return { form, payoutDate, quote, parts }
})
