<script setup>
import { ref, useId } from 'vue'
defineProps({ title: String, confirm: { type: String, default: 'ยืนยัน' }, tone: { type: String, default: 'btn-primary' }, disabled: Boolean })
const emit = defineEmits(['confirm'])
const el = ref(null)
const titleId = useId()
defineExpose({ open: () => el.value.showModal(), close: () => el.value.close() })
</script>
<template>
  <dialog ref="el" :aria-labelledby="titleId" class="modal modal-bottom sm:modal-middle">
    <div class="modal-box">
      <h2 :id="titleId">{{ title }}</h2>
      <div class="py-4"><slot /></div>
      <div class="flex justify-end gap-2">
        <button type="button" class="btn btn-ghost" @click="el.close()">ยกเลิก</button>
        <button type="button" class="btn" :class="tone" :disabled="disabled" @click="el.close(); emit('confirm')">{{ confirm }}</button>
      </div>
    </div>
    <form method="dialog" class="modal-backdrop"><button aria-label="ปิด">ปิด</button></form>
  </dialog>
</template>
