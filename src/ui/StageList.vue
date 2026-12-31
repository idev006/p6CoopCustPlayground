<script setup>
// ค่างวดแต่ละช่วง อ่านอย่างเดียว ไม่แสดงเมื่อผ่อนเท่ากันทุกงวด
import { baht, stagesOf } from './format.js'
defineProps({ result: Object })
</script>
<template>
  <ul v-if="stagesOf(result).length > 1" class="num">
    <li v-for="(s, i) in stagesOf(result)" :key="i">งวดที่ {{ s.from }}–{{ s.to }} เดือนละ <b class="font-semibold">{{ baht(s.amount) }}</b> บาท <span class="muted whitespace-nowrap">({{ s.months }} งวด)</span></li>
  </ul>
</template>
