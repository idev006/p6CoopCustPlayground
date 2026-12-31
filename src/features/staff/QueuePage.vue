<script setup>
import { computed, ref } from 'vue'
import { useRequests } from '../../stores/requests.js'
import { termText, baht, thaiDateTime } from '../../ui/format.js'
import { arabicDigits } from '../../domain/digits.js'
import StatusBadge from '../../ui/StatusBadge.vue'
const requests = useRequests()
const filter = ref('todo')
const q = ref('')
const groups = {
  todo: { label: 'ต้องทำ', has: ['submitted', 'reviewing', 'verified'] },
  returned: { label: 'รอลูกค้าแก้', has: ['returned'] },
  recorded: { label: 'บันทึกแล้ว', has: ['recorded'] },
}
const count = (g) => requests.rows.filter((r) => g.has.includes(r.status)).length
// เบอร์มีขีดหรือไม่มี เลขไทยหรืออารบิก ต้องหาเจอเหมือนกัน
const key = (s) => arabicDigits(s).toLowerCase().replace(/[\s-]/g, '')
const rows = computed(() => requests.rows
  .filter((r) => groups[filter.value].has.includes(r.status) && [r.id, r.input.member.name, r.input.member.unit, r.input.member.memberNo, r.input.member.phone].some((v) => key(v).includes(key(q.value))))
  .sort((a, b) => a.createdAt.localeCompare(b.createdAt)))
const resentAt = (r) => r.history.findLast((h) => h.action === 'resubmit')?.at
const next = { submitted: 'เปิดตรวจ', reviewing: 'ตรวจต่อ', verified: 'บันทึกลงระบบ', returned: 'ดูคำขอ', recorded: 'ดูแบบฟอร์ม' }
</script>
<template>
  <div class="wrap py-6 grid gap-5">
    <div><h1>คิวคำขอเงินกู้</h1><p class="muted">เรียงตามเวลาที่ส่งครั้งแรก เลือกคำขอเพื่อตรวจ บันทึก และพิมพ์แบบฟอร์ม</p></div>
    <div class="flex flex-wrap gap-3 justify-between">
      <div role="tablist" class="tabs tabs-box bg-base-300">
        <button v-for="(g, k) in groups" :key="k" role="tab" type="button" class="tab h-11" :class="{ 'tab-active': filter === k }" :aria-selected="filter === k" @click="filter = k">{{ g.label }} {{ count(g) }}</button>
      </div>
      <input v-model="q" type="search" class="input h-11 text-base w-full sm:w-72" placeholder="ชื่อ สังกัด เบอร์โทร เลขคำขอ" aria-label="ค้นหาคำขอ" />
    </div>
    <ul v-if="rows.length" class="grid gap-3">
      <li v-for="r in rows" :key="r.id">
        <router-link :to="r.record ? `/staff/case/${r.id}/forms` : `/staff/case/${r.id}`" class="panel !p-4 grid sm:grid-cols-[1.4fr_1fr_auto_auto] gap-x-6 gap-y-1 items-center hover:bg-base-300/50">
          <span class="min-w-0"><b class="font-semibold">{{ r.input.member.name }}</b><span class="block text-sm muted">{{ r.id }} · ส่ง {{ thaiDateTime(r.createdAt) }}<template v-if="r.version > 1"> · ส่งครั้งที่ {{ r.version }} {{ thaiDateTime(resentAt(r)) }}</template></span></span>
          <span class="num">{{ baht(r.input.plan.amount) }} บาท / {{ termText(r.input.plan.years) }}</span>
          <span><StatusBadge :status="r.status" /></span>
          <span class="text-secondary font-medium">{{ next[r.status] }}</span>
        </router-link>
      </li>
    </ul>
    <div v-else class="panel text-center py-12 muted">{{ q ? 'ไม่พบคำขอที่ค้นหา' : 'ไม่มีคำขอในกลุ่มนี้ ลองส่งแผนจากมุมลูกค้าก่อน' }}</div>
  </div>
</template>
