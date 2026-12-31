<script setup>
import { computed } from 'vue'
import { ruleChanges } from '../../domain/changes.js'
import { isRecalled } from '../../domain/workflow.js'
import { usePolicy } from '../../stores/policy.js'
import { useRequests } from '../../stores/requests.js'
import { useDraft } from '../../stores/draft.js'
import JourneyBar from '../../ui/JourneyBar.vue'
defineProps({ current: Number, now: String, goal: String })
const draft = useDraft()
const requests = useRequests()
const policies = usePolicy()
const editing = computed(() => (draft.editingId ? requests.byId(draft.editingId) : null))
const recalled = computed(() => isRecalled(editing.value))
// ส่งใหม่ใช้ระเบียบล่าสุด ค่างวดอาจเปลี่ยนทั้งที่ลูกค้าไม่ได้แก้อะไร ต้องบอกก่อน
const rules = computed(() => (editing.value ? ruleChanges(editing.value.input, policies.policy) : []))
const steps = computed(() => [
  { label: 'ข้อมูลของฉัน', icon: 'user', to: draft.started ? '/me' : null },
  { label: 'ลองเล่น', icon: 'sliders', to: draft.ready ? '/play' : null },
  { label: 'ตรวจและส่ง', icon: 'send', to: draft.ready ? '/review' : null },
  { label: 'ติดตามผล', icon: 'pin', to: '/track' },
])
</script>
<template>
  <JourneyBar :steps="steps" :current="current" :now="now" :goal="goal" />
  <p v-if="draft.editingId && current < 3" class="no-print bg-warning text-warning-content"><span class="wrap block py-2">กำลังแก้ไขคำขอ {{ draft.editingId }} {{ recalled ? 'ที่คุณดึงกลับมาแก้เอง แก้เสร็จแล้วต้องกดส่งอีกครั้ง' : 'ที่เจ้าหน้าที่ส่งกลับมา' }}<b v-if="!recalled && editing?.returnNote" class="block font-semibold whitespace-pre-line">ต้องแก้: {{ editing.returnNote }}</b><span v-if="rules.length" class="block num">ระเบียบสหกรณ์เปลี่ยนหลังส่งครั้งก่อน ตัวเลขของแผนเดิมจึงเปลี่ยน: {{ rules.map((c) => `${c.label} ${c.from} เป็น ${c.to}`).join(', ') }}</span></span></p>
  <slot />
</template>
