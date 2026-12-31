<script setup>
import { computed, nextTick, ref } from 'vue'
import { useRequests } from '../../stores/requests.js'
import { thaiDateTime } from '../../ui/format.js'
import StaffFrame from '../staff/StaffFrame.vue'
import CalculationSheet from './CalculationSheet.vue'
import LedgerSheet from './LedgerSheet.vue'
import ScheduleSheet from './ScheduleSheet.vue'
const props = defineProps({ id: String })
const requests = useRequests()
const r = computed(() => requests.byId(props.id))
const withSchedule = ref(false)
const pages = ref(null)
const count = ref(2)
const recount = async () => { await nextTick(); count.value = pages.value.children.length }
const print = () => window.print()
</script>
<template>
  <StaffFrame :request="r" :current="2" now="บันทึกเรียบร้อย ข้อมูลเติมในแบบฟอร์มให้แล้ว" goal="พิมพ์ให้ลูกค้าเซ็น">
    <div class="no-print wrap py-6 flex flex-wrap items-center justify-between gap-4">
      <div><h1 class="!text-2xl sm:!text-3xl">สัญญาเลขที่ {{ r.record.contractNo }}</h1><p class="muted">บันทึกโดย {{ r.record.by }} เมื่อ {{ thaiDateTime(r.record.recordedAt) }}</p></div>
      <div class="flex flex-wrap items-center gap-2"><label class="flex items-center gap-2 min-h-11 mr-2 cursor-pointer"><input v-model="withSchedule" type="checkbox" class="checkbox checkbox-primary" @change="recount" />แนบตารางผ่อน</label><router-link to="/staff" class="btn btn-ghost btn-lg">กลับคิวงาน</router-link><button type="button" class="btn btn-secondary btn-lg" @click="print">พิมพ์ {{ count }} หน้า</button></div>
    </div>
    <div class="sheet-scroll overflow-x-auto px-4 pb-8">
      <div ref="pages" class="w-fit mx-auto grid gap-6 print:block"><CalculationSheet class="shadow-lg" :request="r" /><LedgerSheet class="shadow-lg" :request="r" /><ScheduleSheet v-if="withSchedule" :request="r" /></div>
    </div>
  </StaffFrame>
</template>
