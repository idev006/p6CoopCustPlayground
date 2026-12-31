<script setup>
import { computed } from 'vue'
import { satang, thaiDate } from '../../ui/format.js'
import JournalTable from '../staff/JournalTable.vue'
const props = defineProps({ request: Object })
const rec = computed(() => props.request.record)
</script>
<template>
  <article class="sheet">
    <p class="text-right">สัญญาเงินกู้ เลขที่ <b>{{ rec.contractNo }}</b></p>
    <h2>ใบลงบัญชีและรายการโอน</h2>
    <p class="text-center">{{ rec.input.member.name }} · วันที่จ่ายเงินกู้ {{ thaiDate(rec.input.plan.payoutDate) }}</p>
    <h3 class="!mt-6">สมุดรายวันทั่วไป</h3>
    <JournalTable :journal="rec.journal" />
    <h3 class="!mt-6">รายการโอนผ่าน KTB</h3>
    <table class="grid-table"><thead><tr><th>ลำดับ</th><th>ผู้รับโอน</th><th>รายการ</th><th>บาท</th></tr></thead>
      <tbody><tr v-for="(t, i) in rec.transfers.items" :key="i"><td class="text-center">{{ i + 1 }}</td><td>{{ t.to }}</td><td>{{ t.note }}</td><td class="r">{{ satang(t.amount) }}</td></tr></tbody>
      <tfoot><tr><th colspan="3">รวมโอน (เท่ากับยอดถอนธนาคาร)</th><th class="r">{{ satang(rec.transfers.total) }}</th></tr></tfoot></table>
    <div class="grid grid-cols-2 gap-10 mt-16 text-center">
      <div>ลงชื่อ ........................................ ผู้จัดทำ<p class="mt-1">({{ rec.by }})</p></div>
      <div>ลงชื่อ ........................................ ผู้จัดการ/เหรัญญิก<p class="mt-1">(........................................)</p></div>
    </div>
    <p class="absolute bottom-[9mm] left-[14mm] right-[14mm] text-[11px]">คำขอ {{ request.id }} · จัดทำจากระบบต้นแบบ</p>
  </article>
</template>
