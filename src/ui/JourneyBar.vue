<script setup>
// ตอบ 3 คำถามเสมอ: อยู่ตรงไหน (เหรียญทอง) กำลังทำอะไร เป้าหมายคืออะไร
import Icon from './Icon.vue'
defineProps({ steps: Array, current: Number, now: String, goal: String, back: Object })
</script>
<template>
  <nav class="journey no-print bg-base-100 border-b border-base-300" aria-label="ขั้นตอน">
    <div class="wrap pt-3 pb-2.5">
      <router-link v-if="back" :to="back.to" class="inline-flex items-center gap-1.5 min-h-9 mb-1 text-primary font-medium hover:underline"><Icon name="back" />{{ back.label }}</router-link>
      <ol class="flex">
        <li v-for="(s, i) in steps" :key="s.label" class="relative flex-1 min-w-0">
          <span v-if="i" class="absolute top-[1.3rem] right-1/2 w-full h-1 -translate-y-1/2" :class="i <= current ? 'bg-primary' : 'bg-base-300'" aria-hidden="true"></span>
          <component :is="s.to && i !== current ? 'router-link' : 'span'" :to="s.to" class="group relative flex flex-col items-center gap-1 text-center rounded-lg" :aria-current="i === current ? 'step' : undefined" :aria-disabled="!s.to && i !== current ? 'true' : undefined">
            <span class="relative z-1 grid place-items-center size-[2.6rem] rounded-full border-[3px] transition-colors"
              :class="i === current ? 'journey-marker bg-accent border-[#9a6a00] text-accent-content' : i < current ? 'bg-primary border-primary text-primary-content group-hover:brightness-110' : s.to ? 'bg-base-100 border-primary text-primary group-hover:bg-base-200' : 'bg-base-100 border-base-300 text-base-content/60'">
              <Icon :name="i < current ? 'check' : s.icon" />
            </span>
            <span class="text-[0.82rem] sm:text-[0.95rem] leading-tight" :class="i === current ? 'font-semibold' : s.to ? 'text-primary group-hover:underline' : 'muted'">{{ s.label }}</span>
          </component>
        </li>
      </ol>
      <p class="mt-2 text-center text-[0.92rem] leading-snug"><span class="block sm:inline">{{ now }}</span> <span class="block sm:inline muted">เป้าหมาย: {{ goal }}</span></p>
    </div>
  </nav>
</template>
