<script setup>
import { computed } from 'vue'
import { useDraft } from '../../stores/draft.js'
import JourneyBar from '../../ui/JourneyBar.vue'
defineProps({ current: Number, now: String, goal: String })
const draft = useDraft()
const steps = computed(() => [
  { label: 'ข้อมูลของฉัน', icon: 'user', to: draft.started ? '/me' : null },
  { label: 'ลองเล่น', icon: 'sliders', to: draft.ready ? '/play' : null },
  { label: 'ตรวจและส่ง', icon: 'send', to: draft.ready ? '/review' : null },
  { label: 'ติดตามผล', icon: 'pin', to: '/track' },
])
</script>
<template>
  <JourneyBar :steps="steps" :current="current" :now="now" :goal="goal" />
  <p v-if="draft.editingId && current < 3" class="no-print bg-warning text-warning-content"><span class="wrap block py-2">กำลังแก้ไขคำขอ {{ draft.editingId }} ที่เจ้าหน้าที่ส่งกลับมา</span></p>
  <slot />
</template>
