<script setup>
import { computed } from 'vue'
import { baht, pct } from './format.js'
const props = defineProps({ terms: Array, years: Number })
defineEmits(['pick'])
const rows = computed(() => props.terms.filter((t) => [3, 5, 6, 7, 8, 10, 12, 15, 20, props.years].includes(t.years)))
const top = computed(() => Math.max(...rows.value.map((r) => r.installment)))
</script>
<template>
  <div>
    <div class="grid grid-cols-[3.2rem_minmax(0,1fr)_4.6rem_3.6rem] sm:grid-cols-[4rem_minmax(0,1fr)_7rem_7rem_7rem] gap-x-2 text-sm muted px-2 pb-1">
      <span>ผ่อน</span><span>ค่างวดต่อเดือน</span><span class="text-right">ดอกเบี้ยรวม</span><span class="hidden sm:block text-right">เบี้ยประกัน</span><span class="text-right">เงินเดือนเหลือ</span>
    </div>
    <button v-for="t in rows" :key="t.years" type="button" :aria-pressed="t.years === years" @click="$emit('pick', t.years)"
      class="grid grid-cols-[3.2rem_minmax(0,1fr)_4.6rem_3.6rem] sm:grid-cols-[4rem_minmax(0,1fr)_7rem_7rem_7rem] gap-x-2 items-center w-full min-h-11 px-2 rounded-lg text-left cursor-pointer hover:bg-base-200" :class="{ 'bg-base-200 font-semibold': t.years === years }">
      <span>{{ t.years }} ปี</span>
      <span class="flex items-center gap-2 min-w-0">
        <span class="term-bar h-5 rounded-sm transition-[width,background-color] duration-300" :class="t.years === years ? 'bg-primary' : t.ok ? 'bg-primary/40' : 'bg-base-300'" :style="{ width: (t.installment / top) * 62 + '%' }"></span>
        <span class="num">{{ baht(t.installment) }}</span>
      </span>
      <span class="num text-right">{{ baht(t.totalInterest) }}</span>
      <span class="hidden sm:block num text-right">{{ baht(t.premium) }}</span>
      <span class="num text-right" :class="t.slipOk ? '' : 'text-error'">{{ pct(t.slipLeftPct) }}</span>
    </button>
    <p class="text-sm muted mt-2">แท่งสีจางคือยังไม่ผ่านเกณฑ์เงินเดือน เงินเหลือใช้ หรืออายุ ตัวเลขแดงคือเงินเดือนเหลือต่ำกว่าเกณฑ์</p>
  </div>
</template>
