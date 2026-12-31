<script setup>
// ไอคอนชุดเดียวทั้งระบบ: เส้นหนาเท่ากัน ใช้สีตามข้อความ
defineProps({ name: String })
const PATHS = {
  user: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 20.500c0-4 4-6 8-6s8 2 8 6',
  sliders: 'M4 7h8.500M17.500 7H20M4 17h2.500M11.500 17H20M15 4.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM9 14.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z',
  send: 'M21 3L10 14M21 3l-7 18-4-7-7-4z',
  pin: 'M12 21s7-6.500 7-12a7 7 0 10-14 0c0 5.500 7 12 7 12zM12 6.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z',
  inspect: 'M13 3H6v18h5M13 3l5 5v2M13 3v5h5M16 13a3 3 0 100 6 3 3 0 000-6zM18.300 18.300L21 21',
  ledger: 'M5 4h12a2 2 0 012 2v14H7a2 2 0 01-2-2zM5 18a2 2 0 012-2h12M9 8h6',
  print: 'M7 9V4h10v5M7 17H4v-6a2 2 0 012-2h12a2 2 0 012 2v6h-3M7 14h10v6H7z',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  building: 'M3 9l9-5 9 5zM5 9v9M10 9v9M14 9v9M19 9v9M3 20.500h18',
  umbrella: 'M3 12a9 9 0 0118 0zM12 12v6.500a2 2 0 01-4 0M12 3V1.500',
  wallet: 'M4 7h14a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h10v2M15.500 13.500h1',
  feather: 'M20 4c-6 0-12 3-12 10v2h2c7 0 10-6 10-12zM4 20L15 9',
  percent: 'M5 19L19 5M7.500 5a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM16.500 14a2.500 2.500 0 100 5 2.500 2.500 0 000-5z',
  cash: 'M3 6h18v12H3zM12 9a3 3 0 100 6 3 3 0 000-6z',
  undo: 'M9 4L4 9l5 5M4 9h10a5.500 5.500 0 010 11h-3',
  bookmark: 'M6 4h12v16l-6-4-6 4z',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  next: 'M5 12h14M13 6l6 6-6 6',
  back: 'M19 12H5M11 6l-6 6 6 6',
  bars: 'M5 20V10M12 20V4M19 20v-7',
  table: 'M4 5h16v14H4zM4 10h16M4 14.500h16M10 5v14',
  grip: 'M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01',
  list: 'M5 6h14M5 12h14M5 18h9',
  badge: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2.200 2.200L15.500 10',
}
</script>
<template>
  <svg viewBox="0 0 24 24" class="size-5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="PATHS[name]" /></svg>
</template>
