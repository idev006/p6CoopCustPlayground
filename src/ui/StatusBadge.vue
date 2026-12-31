<script setup>
import { STATUS } from '../domain/workflow.js'
defineProps({ status: String })
const tone = { warning: 'badge-warning', info: 'badge-info', error: 'badge-error', success: 'badge-success' }
</script>
<template><span class="badge badge-soft whitespace-nowrap" :class="tone[STATUS[status].tone]">{{ STATUS[status].label }}</span></template>
