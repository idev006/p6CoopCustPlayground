<script setup>
// คำขอที่ส่งใหม่: ลูกค้าเปลี่ยนอะไรจากครั้งก่อน
import { itemText } from '../../ui/format.js'
defineProps({ request: { type: Object, required: true } })
const show = (c, value) => itemText({ kind: c.kind, value }) || 'ไม่ได้ระบุ'
</script>
<template>
  <section class="panel border-2 border-warning" aria-labelledby="change-title">
    <h2 id="change-title">ลูกค้าแก้อะไรในการส่งครั้งที่ {{ request.version }}</h2>
    <ul v-if="request.debtNotes?.length" class="mt-2 rounded-lg bg-warning text-warning-content p-3 num"><li v-for="t in request.debtNotes" :key="t">{{ t }}</li></ul>
    <table v-if="request.changes?.length" class="w-full mt-2 num [&_:is(th,td)]:py-2 [&_:is(th,td)]:align-top [&_td+td]:text-right [&_td+td]:pl-3">
      <thead><tr class="text-sm muted border-b border-base-300"><th scope="col" class="font-normal text-left">รายการ</th><th scope="col" class="font-normal text-right pl-3">ครั้งก่อน</th><th scope="col" class="font-normal text-right pl-3">ครั้งนี้</th></tr></thead>
      <tbody><tr v-for="c in request.changes" :key="c.id" class="border-b border-base-300 last:border-0"><td>{{ c.label }}</td><td class="muted">{{ show(c, c.from) }}</td><td class="font-semibold">{{ show(c, c.to) }}</td></tr></tbody>
    </table>
    <p v-else-if="request.changes && !request.debtNotes?.length" class="mt-1">ส่งมาใหม่โดยไม่ได้เปลี่ยนข้อมูล</p>
  </section>
</template>
