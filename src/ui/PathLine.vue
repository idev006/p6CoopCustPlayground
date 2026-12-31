<script setup>
// เส้นทางของคำขอ: แนวตั้งบนมือถือ แนวนอนบนจอกว้าง (vertical = แนวตั้งเสมอ)
import Icon from './Icon.vue'
defineProps({ items: Array, vertical: Boolean, current: { type: Number, default: -1 } })
</script>
<template>
  <ol class="grid" :class="{ 'sm:flex': !vertical }">
    <li v-for="(s, i) in items" :key="s.label" class="relative flex gap-3 pb-6 last:pb-0" :class="{ 'sm:flex-col sm:flex-1 sm:items-center sm:text-center sm:gap-2 sm:pb-0 sm:px-2': !vertical }" :aria-current="i === current ? 'step' : undefined">
      <span v-if="i < items.length - 1" class="absolute left-[1.4rem] top-6 bottom-0 w-1 bg-base-300 overflow-hidden" :class="{ 'sm:left-1/2 sm:top-[1.4rem] sm:bottom-auto sm:w-full sm:h-1': !vertical }" aria-hidden="true">
        <span v-if="i < current" class="path-fill absolute inset-0 bg-primary" :class="{ 'path-down': vertical }" :style="{ animationDelay: i * 260 + 'ms' }"></span>
      </span>
      <span class="relative z-1 grid place-items-center size-12 shrink-0 rounded-full border-[3px]" :class="i === current ? 'bg-accent border-[#9a6a00] text-accent-content path-here' : i < current ? 'bg-primary border-primary text-primary-content' : current < 0 ? 'bg-base-100 border-primary text-primary' : 'bg-base-100 border-base-300 text-base-content/60'"><Icon :name="i < current ? 'check' : s.icon" class="!size-6" /></span>
      <div class="pt-1.5" :class="{ 'sm:pt-0': !vertical }"><b class="font-semibold">{{ s.label }}</b><span v-if="s.who" class="text-sm muted"> {{ s.who }}</span><p v-if="s.now && i === current" class="muted leading-snug">{{ s.now }}</p><p v-if="s.text" class="muted leading-snug">{{ s.text }}</p></div>
    </li>
  </ol>
</template>
