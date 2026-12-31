<script setup>
// ชื่อเจ้าหนี้อยู่ในหัวแถวแล้ว จึงไม่แสดงซ้ำ
// เอกสารที่ต้องเตรียม พร้อมตัวเลขที่เจ้าหน้าที่จะเทียบจากแต่ละใบ ใช้รายการเดียวกับหน้าตรวจ
import { computed } from 'vue'
import { groupByDoc } from '../../domain/verification.js'
import { itemText } from '../../ui/format.js'
const props = defineProps({ items: Array })
const docs = computed(() => groupByDoc(props.items.filter((i) => !i.staffOnly && !i.id.endsWith('.lender'))).map((g) => ({ ...g, items: g.items.filter((i) => i.kind !== 'confirm') })).filter((g) => g.bring))
</script>
<template>
  <ul class="grid md:grid-cols-2 gap-3">
    <li v-for="g in docs" :key="g.id" class="rounded-box border border-base-300 p-4 min-w-0">
      <h3 class="font-semibold">{{ g.label }}</h3>
      <p v-if="!g.items.length" class="muted mt-1">ให้เจ้าหน้าที่ดูว่าไม่มีหนี้อื่นที่ลืมแจ้ง</p>
      <dl class="mt-1 num">
        <div v-for="i in g.items" :key="i.id" class="flex justify-between gap-4 py-1"><dt class="muted min-w-0">{{ i.label }}</dt><dd class="text-right" :class="{ 'whitespace-nowrap': i.kind !== 'text', 'min-w-0 [overflow-wrap:anywhere]': i.kind === 'text', 'text-warning font-medium': !itemText(i) }">{{ itemText(i) || 'ยังไม่ได้กรอก' }}</dd></div>
      </dl>
    </li>
  </ul>
</template>
