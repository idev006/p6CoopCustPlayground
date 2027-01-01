<script setup>
defineProps({ label: String, hint: String, error: String, warn: String })
</script>
<template>
  <label class="block min-w-0">
    <span class="block font-medium mb-1">{{ label }}</span>
    <slot />
    <span v-if="error" class="block text-sm text-error mt-1">{{ error }}</span>
    <span v-else-if="warn" role="status" class="block text-sm text-warning font-medium mt-1 num">{{ warn }}</span>
    <span v-else-if="hint" class="block text-sm muted mt-1">{{ hint }}</span>
  </label>
</template>
