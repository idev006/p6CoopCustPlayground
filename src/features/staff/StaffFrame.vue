<script setup>
import { computed } from 'vue'
import JourneyBar from '../../ui/JourneyBar.vue'
const props = defineProps({ request: Object, current: Number, now: String, goal: String })
const steps = computed(() => [
  { label: 'ตรวจข้อมูล', icon: 'inspect', to: `/staff/case/${props.request.id}` },
  { label: 'บันทึกลงระบบ', icon: 'ledger', to: null },
  { label: 'พิมพ์แบบฟอร์ม', icon: 'print', to: props.request.record ? `/staff/case/${props.request.id}/forms` : null },
])
</script>
<template>
  <JourneyBar :steps="steps" :current="current" :now="now" :goal="goal" :back="{ to: '/staff', label: 'กลับคิวงาน' }" />
  <slot />
</template>
