<script setup>
// โปรยครั้งเดียวแล้วจบ ใช้กับสองจังหวะเท่านั้น: ถึงวันหมดหนี้ และส่งคำขอสำเร็จ กล่องแม่ต้องเป็น relative overflow-hidden
const colors = ['--coin-pocket', '--coin-debts', '--coin-premium', '--coin-shares']
const bits = Array.from({ length: 36 }, (_, i) => ({
  left: `${(i * 61) % 100}%`, background: `var(${colors[i % 4]})`, animationDelay: `${((i * 37) % 50) / 100}s`,
  '--drift': `${((i * 53) % 90) - 45}px`, '--turn': `${360 + ((i * 97) % 540)}deg`, borderRadius: i % 3 ? '2px' : '50%',
}))
</script>
<template><div class="confetti" aria-hidden="true"><i v-for="(b, i) in bits" :key="i" :style="b"></i></div></template>
