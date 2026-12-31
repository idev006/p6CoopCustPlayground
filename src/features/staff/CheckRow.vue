<script setup>
import { computed, ref } from 'vue'
import { GENDERS } from '../../domain/insurance.js'
import { satang } from '../../ui/format.js'
import MoneyInput from '../../ui/MoneyInput.vue'
const props = defineProps({ item: Object, check: Object, locked: Boolean, flagged: Boolean })
const emit = defineEmits(['set', 'flag'])
const editing = ref(false)
const draftValue = ref(null)
const show = (v) => (props.item.kind === 'gender' ? GENDERS[v] || 'ยังไม่ระบุ' : props.item.kind === 'money' ? satang(v) : v || '–')
const changed = computed(() => props.check?.done && props.check.value !== props.item.value)
function edit() { draftValue.value = props.check?.value ?? props.item.value; editing.value = true }
function save() {
  const v = draftValue.value
  if (v == null || v === '') return
  emit('set', { done: true, value: v })
  editing.value = false
}
</script>
<template>
  <li class="py-3 border-b border-base-300 last:border-0 grid md:grid-cols-[1.5fr_1fr_auto] gap-x-5 gap-y-2 items-center">
    <div class="min-w-0"><p class="font-medium leading-snug">{{ item.label }}</p><p class="text-sm muted">เทียบกับ {{ item.evidence }}</p></div>
    <form v-if="editing" class="flex gap-2 md:col-span-2" @submit.prevent="save">
      <select v-if="item.kind === 'gender'" v-model="draftValue" class="select flex-1 h-11 text-base" :aria-label="item.label"><option v-for="(g, k) in GENDERS" :key="k" :value="k">{{ g }}</option></select>
      <MoneyInput v-else-if="item.kind !== 'text'" v-model="draftValue" :plain="item.kind === 'year'" :unit="item.kind === 'year' ? '' : 'บาท'" :label="`ค่าที่ถูกต้องของ ${item.label}`" />
      <input v-else v-model="draftValue" class="input flex-1 h-11 text-base" :aria-label="`ค่าที่ถูกต้องของ ${item.label}`" />
      <button class="btn btn-secondary">ใช้ค่านี้</button><button type="button" class="btn btn-ghost" @click="editing = false">ยกเลิก</button>
    </form>
    <template v-else>
      <p class="num md:text-right text-lg" :class="{ 'text-base': item.kind === 'text' }">
        <template v-if="changed"><s class="muted text-base">{{ show(item.value) }}</s> <b class="font-semibold text-warning">{{ show(check.value) }}</b></template>
        <template v-else>{{ show(item.value) }}</template>
      </p>
      <div class="flex flex-wrap gap-1.5 md:justify-end md:w-72">
        <template v-if="!locked">
          <button type="button" class="btn" :class="check?.done && !changed ? 'btn-success' : 'btn-soft btn-success'" :aria-pressed="!!check?.done && !changed" :disabled="item.kind === 'gender' && !item.value" @click="emit('set', { done: true, value: item.value })">ตรง</button>
          <button type="button" class="btn" :class="changed ? 'btn-warning' : 'btn-soft'" @click="edit">แก้ค่า</button>
          <button type="button" class="btn" :class="flagged ? 'btn-error' : 'btn-ghost'" :aria-pressed="flagged" @click="emit('flag')">ให้ลูกค้าแก้</button>
        </template>
        <span v-else-if="check?.done" :class="changed ? 'text-warning' : 'text-success'">{{ changed ? 'แก้โดยเจ้าหน้าที่' : 'ตรงกับเอกสาร' }}</span>
      </div>
    </template>
  </li>
</template>
