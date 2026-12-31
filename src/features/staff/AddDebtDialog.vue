<script setup>
import { computed, ref } from 'vue'
import { DEBT_TYPES } from '../../domain/loan.js'
import { lastPaidProblem } from '../../application/inputProblems.js'
import ConfirmDialog from '../../ui/ConfirmDialog.vue'
import DateInput from '../../ui/DateInput.vue'
import FieldRow from '../../ui/FieldRow.vue'
import { thaiDate } from '../../ui/format.js'
import MoneyInput from '../../ui/MoneyInput.vue'
const props = defineProps({ payoutDate: String })
const emit = defineEmits(['add'])
const empty = () => ({ type: 'institution', lender: '', balance: null, monthly: null, limit: null, overdue: null, shareOffset: null, lastPaidDate: null, close: false })
const f = ref(empty())
const box = ref(null)
const own = computed(() => DEBT_TYPES[f.value.type].own)
const late = computed(() => (own.value ? lastPaidProblem(f.value.lastPaidDate, props.payoutDate) : ''))
const ready = computed(() => f.value.balance > 0 && (own.value ? !late.value : !!f.value.lender.trim()))
const open = () => { f.value = empty(); box.value.open() }
const add = () => emit('add', { ...f.value, lender: own.value ? '' : f.value.lender.trim(), monthly: f.value.monthly ?? 0, shareOffset: f.value.type === 'other_coop' ? f.value.shareOffset ?? 0 : 0, overdue: f.value.type === 'institution' ? f.value.overdue : null, lastPaidDate: own.value ? f.value.lastPaidDate : null })
defineExpose({ open })
</script>
<template>
  <ConfirmDialog ref="box" title="เพิ่มหนี้ที่พบ" confirm="เพิ่มหนี้" tone="btn-secondary" :disabled="!ready" @confirm="add">
    <p class="mb-3 muted">หนี้ที่อยู่ในเอกสารแต่ลูกค้าไม่ได้แจ้ง ตัวเลขทั้งหน้าจะคิดใหม่ทันที</p>
    <div class="grid sm:grid-cols-2 gap-3">
      <FieldRow label="ชนิดหนี้"><select v-model="f.type" class="select w-full h-11 text-base"><option v-for="(t, k) in DEBT_TYPES" :key="k" :value="k">{{ t.label }}</option></select></FieldRow>
      <FieldRow v-if="!own" label="ชื่อเจ้าหนี้"><input v-model="f.lender" class="input w-full h-11 text-base" /></FieldRow>
      <FieldRow v-else label="วันที่ชำระล่าสุด" :error="f.lastPaidDate ? late : ''" :hint="f.lastPaidDate ? thaiDate(f.lastPaidDate) : ''"><DateInput v-model="f.lastPaidDate" :max="payoutDate" /></FieldRow>
      <FieldRow label="ยอดคงเหลือ"><MoneyInput v-model="f.balance" /></FieldRow>
      <FieldRow label="ส่งต่อเดือน"><MoneyInput v-model="f.monthly" /></FieldRow>
      <FieldRow label="วงเงิน (ถ้ามี)"><MoneyInput v-model="f.limit" /></FieldRow>
      <FieldRow v-if="f.type === 'other_coop'" label="หุ้นที่หักลบได้ (ถ้ามี)"><MoneyInput v-model="f.shareOffset" /></FieldRow>
      <FieldRow v-if="f.type === 'institution'" label="ยอดค้างชำระ (ถ้ามี)"><MoneyInput v-model="f.overdue" /></FieldRow>
    </div>
    <label class="mt-3 flex items-center gap-3 min-h-11 cursor-pointer"><input v-model="f.close" type="checkbox" class="checkbox checkbox-secondary" />ปิดหนี้ก้อนนี้ด้วยเงินกู้ใหม่</label>
  </ConfirmDialog>
</template>
