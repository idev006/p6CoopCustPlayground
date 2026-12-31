<script setup>
import { computed, ref } from 'vue'
import { GENDERS } from '../../domain/insurance.js'
import { itemText } from '../../ui/format.js'
import MoneyInput from '../../ui/MoneyInput.vue'
const props = defineProps({ item: Object, check: Object, locked: Boolean, flagged: Boolean })
const emit = defineEmits(['set', 'flag'])
const editing = ref(false)
const draftValue = ref(null)
const show = (v) => itemText({ kind: props.item.kind, value: v }) || (props.item.optional ? 'ไม่ได้ระบุ' : 'ยังไม่ได้กรอก')
const confirm = computed(() => props.item.kind === 'confirm')
const blank = computed(() => !itemText(props.item))
const changed = computed(() => props.check?.done && props.check.value !== props.item.value)
function edit() { draftValue.value = props.check?.value ?? props.item.value; editing.value = true }
function save() {
  const raw = draftValue.value, v = typeof raw === 'string' ? raw.trim() : raw
  if (v == null || v === '') {
    if (!props.item.optional) return
    emit('set', { done: true, value: props.item.kind === 'text' ? '' : null })
    editing.value = false
    return
  }
  emit('set', { done: true, value: v })
  editing.value = false
}
</script>
<template>
  <li class="py-3 border-b border-base-300 last:border-0 grid md:grid-cols-[1.5fr_1fr_auto] gap-x-5 gap-y-2 items-center">
    <div class="min-w-0"><p class="font-medium leading-snug">{{ item.label }}</p><p class="text-sm muted">{{ item.evidence }}</p></div>
    <form v-if="editing" class="flex gap-2 md:col-span-2" @submit.prevent="save">
      <select v-if="item.kind === 'gender'" v-model="draftValue" class="select flex-1 h-11 text-base" :aria-label="item.label"><option v-for="(g, k) in GENDERS" :key="k" :value="k">{{ g }}</option></select>
      <MoneyInput v-else-if="item.kind !== 'text'" v-model="draftValue" :plain="item.kind === 'year'" :unit="item.kind === 'year' ? '' : 'บาท'" :label="`ค่าที่ถูกต้องของ ${item.label}`" />
      <input v-else v-model="draftValue" class="input flex-1 h-11 text-base" :aria-label="`ค่าที่ถูกต้องของ ${item.label}`" />
      <button class="btn btn-secondary" :disabled="!item.optional && !String(draftValue ?? '').trim()">ใช้ค่านี้</button><button type="button" class="btn btn-ghost" @click="editing = false">ยกเลิก</button>
    </form>
    <template v-else>
      <p class="num md:text-right text-lg" :class="{ 'text-base': item.kind === 'text' }">
        <template v-if="confirm" />
        <template v-else-if="changed"><s v-if="!blank" class="muted text-base">{{ show(item.value) }}</s> <b class="font-semibold text-warning">{{ show(check.value) }}</b></template>
        <template v-else>{{ show(item.value) }}</template>
      </p>
      <div class="flex flex-wrap gap-1.5 md:justify-end md:w-72">
        <button v-if="confirm && !locked" type="button" class="btn" :class="check?.done ? 'btn-success' : 'btn-soft btn-success'" :aria-pressed="!!check?.done" @click="emit('set', { done: true, value: true })">ไม่มีแล้ว</button>
        <span v-else-if="confirm" class="text-success">{{ check?.done ? 'ไม่มีหนี้อื่น' : '' }}</span>
        <template v-else-if="!locked">
          <button v-if="!(blank && !changed && item.optional && item.staffOnly)" type="button" class="btn" :class="changed ? 'btn-ghost' : check?.done ? 'btn-success' : 'btn-soft btn-success'" :aria-pressed="!!check?.done && !changed" :disabled="blank && !item.optional" @click="emit('set', { done: true, value: item.value })">{{ blank && item.optional ? (changed ? 'ล้างค่าที่เติม' : 'เว้นว่าง') : changed ? 'คืนค่าลูกค้า' : 'ตรง' }}</button>
          <button type="button" class="btn" :class="changed ? 'btn-warning' : 'btn-soft'" @click="edit">{{ blank && !changed ? 'เติมค่า' : 'แก้ค่า' }}</button>
          <button v-if="!item.staffOnly" type="button" class="btn" :class="flagged ? 'btn-error' : 'btn-ghost'" :aria-pressed="flagged" @click="emit('flag')">ให้ลูกค้าแก้</button>
        </template>
        <span v-else-if="check?.done" :class="changed ? 'text-warning' : 'text-success'">{{ changed ? (blank ? 'เติมโดยเจ้าหน้าที่' : 'แก้โดยเจ้าหน้าที่') : blank ? 'เว้นว่าง' : 'ตรงกับเอกสาร' }}</span>
      </div>
    </template>
  </li>
</template>
