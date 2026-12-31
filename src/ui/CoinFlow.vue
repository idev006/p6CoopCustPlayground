<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createCoinScene } from './coinScene.js'
import { COINS, shareCoins } from './shareCoins.js'
import { baht } from './format.js'
import Icon from './Icon.vue'
import TweenNumber from './TweenNumber.vue'
const props = defineProps({ flow: Array, total: Number, happy: Boolean, labelsOnly: Boolean })
const canvas = ref(null)
const failed = ref(false)
const fit = ref(1)
const short = computed(() => props.flow.findIndex((f) => f.amount < 0))
const counts = computed(() => shareCoins(props.flow.map((f) => f.amount), props.total))
const share = (f) => Math.max(0, Math.min(100, (f.amount / (props.total || 1)) * 100))
let scene
onMounted(() => {
  canvas.value.addEventListener('fit', (e) => { fit.value = e.detail })
  try {
    scene = createCoinScene(canvas.value, props.flow.map((f) => f.hex))
    scene.set(counts.value, short.value)
  } catch { failed.value = true }
})
onBeforeUnmount(() => scene?.dispose())
watch(() => `${counts.value} ${short.value}`, () => scene?.set(counts.value, short.value))
watch(() => props.happy, (v) => { if (v) setTimeout(() => scene?.cheer(), 700) })
</script>
<template>
  <figure class="min-w-0">
    <canvas v-show="!failed" ref="canvas" class="block w-full h-52 sm:h-64" role="img" :aria-label="`เงินกู้ ${baht(total)} บาท แบ่งเป็น ` + flow.map((f) => `${f.label} ${baht(f.amount)}`).join(', ')"></canvas>
    <div v-if="failed" class="flex items-end gap-3 h-40 px-3" aria-hidden="true">
      <div v-for="f in flow" :key="f.id" class="flex-1 rounded-t-lg" :style="{ height: share(f) + '%', background: f.color }"></div>
    </div>
    <dl class="grid grid-cols-4 mx-auto" :style="{ width: failed ? '100%' : fit * 100 + '%', minWidth: 'min(100%, 21rem)' }">
      <div v-for="f in flow" :key="f.id" class="text-center px-0.5 min-w-0">
        <dt class="text-[0.82rem] sm:text-base leading-tight"><span class="grid place-items-center size-9 sm:size-10 rounded-full mx-auto mb-1 text-[#1f1c3a]" :style="{ background: f.color }"><Icon :name="f.icon" /></span>{{ f.amount < 0 ? 'เงินยังขาด' : f.label }}</dt>
        <dd v-if="!labelsOnly" class="font-semibold num text-[0.95rem] sm:text-xl" :class="{ 'text-[#ffb3aa]': f.amount < 0 }"><TweenNumber :value="Math.abs(f.amount)" /></dd>
      </div>
    </dl>
    <figcaption class="text-center text-sm opacity-80 mt-2">1 เหรียญ ≈ {{ baht(total / COINS) }} บาท</figcaption>
  </figure>
</template>
