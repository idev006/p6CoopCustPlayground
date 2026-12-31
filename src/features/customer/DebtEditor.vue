<script setup>
import { nextTick } from 'vue'
import { DEBT_TYPES } from '../../domain/loan.js'
import { useDraft } from '../../stores/draft.js'
import { thaiDate } from '../../ui/format.js'
import MoneyInput from '../../ui/MoneyInput.vue'
import DateInput from '../../ui/DateInput.vue'
import FieldRow from '../../ui/FieldRow.vue'
import Icon from '../../ui/Icon.vue'
const props = defineProps({ showErrors: Boolean })
const draft = useDraft()
const icons = { own_ordinary: 'ledger', own_emergency: 'cash', other_coop: 'building', institution: 'receipt' }
// ข้อความผิดต้องอยู่ใต้ช่องที่ผิดจริง
const err = (d, field) => {
  const text = props.showErrors ? draft.errors[`debt.${d.id}`] : ''
  return text && (d.balance > 0 ? 'lender' : 'balance') === field ? text : ''
}
async function add(type) {
  draft.addDebt(type)
  await nextTick()
  const card = [...document.querySelectorAll('[data-debt-card]')].at(-1)
  card?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  card?.querySelector('input')?.focus({ preventScroll: true })
}
</script>
<template>
  <div class="grid gap-4">
    <fieldset v-for="d in draft.debts" :key="d.id" data-debt-card class="tab-in border-2 border-base-300 rounded-box p-4 pt-2">
      <legend class="px-2 font-semibold">{{ DEBT_TYPES[d.type].label }}</legend>
      <div class="grid sm:grid-cols-2 gap-4">
        <FieldRow label="ชนิดหนี้"><select class="select w-full h-11 text-base" :value="d.type" @change="draft.setDebtType(d, $event.target.value)"><option v-for="(t, k) in DEBT_TYPES" :key="k" :value="k">{{ t.label }}</option></select></FieldRow>
        <FieldRow v-if="!DEBT_TYPES[d.type].own" label="ชื่อเจ้าหนี้" :error="err(d, 'lender')"><input v-model="d.lender" class="input w-full h-11 text-base" :class="{ 'input-error': err(d, 'lender') }" /></FieldRow>
        <FieldRow label="ยอดคงเหลือ" :error="err(d, 'balance')"><MoneyInput v-model="d.balance" :invalid="!!err(d, 'balance')" /></FieldRow>
        <FieldRow label="ส่งต่อเดือน" :hint="d.balance > 0 && !d.monthly ? 'ยังเป็น 0 ถ้าผ่อนอยู่ให้กรอก ไม่เช่นนั้นจะเทียบกับค่างวดเดิมผิด' : ''"><MoneyInput v-model="d.monthly" /></FieldRow>
        <FieldRow v-if="d.type === 'other_coop'" label="หุ้นของฉันที่สหกรณ์นั้น" hint="เมื่อลาออก นำหุ้นมาหักหนี้ได้"><MoneyInput v-model="d.shareOffset" /></FieldRow>
        <FieldRow v-if="DEBT_TYPES[d.type].own" label="วันที่ชำระล่าสุด" :hint="`${thaiDate(d.lastPaidDate)} ใช้คิดดอกเบี้ยถึงวันปิดสัญญา`"><DateInput v-model="d.lastPaidDate" /></FieldRow>
      </div>
      <button type="button" class="btn btn-ghost btn-sm mt-3 text-error" @click="draft.removeDebt(d.id)">ลบหนี้รายการนี้</button>
    </fieldset>
    <p class="font-medium -mb-2">{{ draft.debts.length ? 'มีหนี้ก้อนอื่นอีกไหม' : 'แตะชนิดหนี้ที่มี' }}</p>
    <div class="grid sm:grid-cols-2 gap-2">
      <button v-for="(t, k) in DEBT_TYPES" :key="k" type="button" class="flex items-center gap-3 min-h-14 px-3 rounded-lg border-2 border-base-300 hover:bg-base-200 text-left cursor-pointer" @click="add(k)"><Icon :name="icons[k]" class="!size-6 text-primary" /><span class="flex-1 leading-tight">{{ t.label }}</span><span class="text-primary text-xl" aria-hidden="true">+</span></button>
    </div>
  </div>
</template>
