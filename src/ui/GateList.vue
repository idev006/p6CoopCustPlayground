<script setup>
import { gateValue } from './format.js'
defineProps({ gates: Array })
</script>
<template>
  <ul class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
    <li v-for="g in gates" :key="g.id" class="panel !p-4 flex gap-3">
      <span class="grid place-items-center size-8 shrink-0 rounded-full transition-colors" :class="g.ok ? 'bg-success text-success-content' : 'bg-base-300 text-base-content'">
        <svg :key="g.ok" viewBox="0 0 16 16" class="size-4" :class="{ 'draw-check': g.ok }" aria-hidden="true"><path :d="g.ok ? 'M3 8.5l3.2 3L13 4.5' : 'M8 3.5v5.5M8 11.4v1.4'" fill="none" stroke="currentColor" stroke-width="2.2" /></svg>
      </span>
      <div class="min-w-0">
        <p class="leading-snug">{{ g.label }}</p>
        <p class="font-semibold num" :class="g.ok ? 'text-success' : 'text-error'">{{ gateValue(g) }}</p>
        <p v-if="!g.ok" class="text-sm muted">ลอง: {{ g.fix }}</p>
      </div>
    </li>
  </ul>
</template>
