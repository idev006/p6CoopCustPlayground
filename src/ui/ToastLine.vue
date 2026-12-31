<script setup>
import { useToast } from './useToast.js'
const { toast } = useToast()
</script>
<template>
  <div class="no-print pointer-events-none mx-auto w-full max-w-md px-4" role="status" aria-live="polite">
    <div v-if="toast" class="alert whitespace-normal shadow-lg" :class="toast.tone === 'error' ? 'alert-error' : 'alert-success'">{{ toast.text }}</div>
  </div>
</template>
