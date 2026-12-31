<script setup>
// แถบล่างแบบเดียวกันทุกหน้า: ซ้ายกลับ ขวาไปต่อ
import { onBeforeUnmount, onMounted } from 'vue'
import Icon from './Icon.vue'
import ToastLine from './ToastLine.vue'
import { toastDocks } from './useToast.js'
defineProps({ back: Object })
// ข้อความแจ้งลอยเหนือแถบเสมอ แม้แถบสูงขึ้นเพราะโชว์ผลการปรับ
onMounted(() => { toastDocks.value++ })
onBeforeUnmount(() => { toastDocks.value-- })
</script>
<template>
  <div class="stepbar no-print sticky bottom-0 z-20 bg-base-100 border-t border-base-300 mt-auto">
    <ToastLine class="absolute inset-x-0 bottom-full mb-3" />
    <div class="wrap py-2.5">
      <slot name="top" />
      <div class="flex items-center gap-3">
        <router-link v-if="back" :to="back.to" class="btn btn-ghost px-2 sm:px-4" :aria-label="`กลับไป${back.label}`"><Icon name="back" /><span class="hidden sm:inline">{{ back.label }}</span></router-link>
        <div class="flex-1 min-w-0"><slot /></div>
        <slot name="next" />
      </div>
    </div>
  </div>
</template>
