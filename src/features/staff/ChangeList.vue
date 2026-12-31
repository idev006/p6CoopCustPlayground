<script setup>
// คำขอที่ส่งใหม่: ลูกค้าเปลี่ยนอะไรจากครั้งก่อน
import TableScroll from '../../ui/TableScroll.vue'
import { itemText } from '../../ui/format.js'
defineProps({ request: { type: Object, required: true } })
const show = (c, value) => itemText({ kind: c.kind, value }) || 'ไม่ได้ระบุ'
</script>
<template>
  <section class="panel border-2 border-warning" aria-labelledby="change-title">
    <h2 id="change-title">ลูกค้าแก้อะไรในการส่งครั้งที่ {{ request.version }}</h2>
    <p v-if="request.rules?.length" class="mt-2 rounded-lg bg-info text-info-content p-3 num"><b class="block font-semibold">ระเบียบเปลี่ยนหลังส่งครั้งก่อน ไม่ใช่ลูกค้าแก้</b><span v-for="c in request.rules" :key="c.label" class="block">{{ c.label }} {{ c.from }} เป็น {{ c.to }}</span></p>
    <ul v-if="request.debtNotes?.length" class="mt-2 rounded-lg bg-warning text-warning-content p-3 num"><li v-for="t in request.debtNotes" :key="t">{{ t }}</li></ul>
    <TableScroll v-if="request.changes?.length" label="สิ่งที่ลูกค้าเปลี่ยน"><table class="data-table long-names num">
      <thead><tr class="text-sm muted"><th scope="col" class="font-normal text-left">รายการ</th><th scope="col" class="font-normal text-right pl-3">ครั้งก่อน</th><th scope="col" class="font-normal text-right pl-3">ครั้งนี้</th></tr></thead>
      <tbody><tr v-for="c in request.changes" :key="c.id" ><td>{{ c.label }}</td><td class="muted">{{ show(c, c.from) }}</td><td class="font-semibold">{{ show(c, c.to) }}</td></tr></tbody>
    </table></TableScroll>
    <p v-else-if="request.changes && !request.debtNotes?.length" class="mt-1">ลูกค้าส่งมาใหม่โดยไม่ได้เปลี่ยนข้อมูล</p>
  </section>
</template>
