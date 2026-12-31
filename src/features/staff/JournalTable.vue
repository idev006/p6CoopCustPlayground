<script setup>
import { satang } from '../../ui/format.js'
defineProps({ journal: Object })
</script>
<template>
  <table class="grid-table">
    <thead><tr><th>รายการ</th><th>เดบิต</th><th>บาท</th><th>เครดิต</th><th>บาท</th></tr></thead>
    <tbody>
      <template v-for="(e, i) in journal.entries" :key="e.title">
        <tr v-for="n in Math.max(e.debit.length, e.credit.length)" :key="n">
          <td>{{ n === 1 ? `${i + 1}. ${e.title}` : '' }}</td>
          <td>{{ e.debit[n - 1]?.[0] }}</td><td class="r">{{ e.debit[n - 1] ? satang(e.debit[n - 1][1]) : '' }}</td>
          <td>{{ e.credit[n - 1]?.[0] }}</td><td class="r">{{ e.credit[n - 1] ? satang(e.credit[n - 1][1]) : '' }}</td>
        </tr>
      </template>
    </tbody>
    <tfoot><tr><th colspan="2">รวมเงินสดรับ</th><th class="r">{{ satang(journal.cashIn) }}</th><th>รวมเงินสดจ่าย</th><th class="r">{{ satang(journal.cashOut) }}</th></tr></tfoot>
  </table>
</template>
