<script setup>
// กราฟเส้นแกนเดียว: ชี้เพื่ออ่านค่า แตะหรือลากเพื่อเลือก ค่าที่เลือกอยู่มีเส้นตั้งและจุดเสมอ
// from = ค่าก่อนเริ่มลาก โชว์เป็นจุดโปร่งพร้อมผลต่าง, allowed = [แรก, สุดท้าย] ที่ผ่านเกณฑ์ ([] = ไม่มี, ไม่ส่ง = ไม่จำกัด)
import { computed, ref } from 'vue'
import { axisTicks, valueAt } from '../domain/insights.js'
import { useDrag } from './useDrag.js'
import { useSeen } from './useSeen.js'
const props = defineProps({ series: Array, at: Number, label: String, xText: Function, yText: Function, from: Number, allowed: Array })
const emit = defineEmits(['start', 'stop', 'pick'])
const box = ref(null)
const seen = useSeen(box)
const hover = ref(null)
const xs = computed(() => props.series[0].points.map((p) => p.x).filter(Number.isInteger))
const lo = computed(() => xs.value[0]), hi = computed(() => xs.value[xs.value.length - 1])
const ticks = computed(() => axisTicks(Math.max(...props.series.flatMap((s) => s.points.map((p) => p.y)))))
const left = (x) => ((Math.min(hi.value, Math.max(lo.value, x)) - lo.value) / (hi.value - lo.value || 1)) * 100
const top = (y) => 100 - (y / ticks.value[ticks.value.length - 1]) * 100
const line = (s) => s.points.map((p) => `${left(p.x)},${top(p.y)}`).join(' ')
const x = computed(() => hover.value ?? props.at)
const near = (f) => { const v = lo.value + f * (hi.value - lo.value); return xs.value.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a)) }
const { dragging, on } = useDrag({ start: () => emit('start'), stop: () => emit('stop'), at: (f) => { hover.value = null; const v = near(f); if (v !== props.at) emit('pick', v) } })
const peek = (e) => { if (e.pointerType !== 'mouse' || e.buttons) return; const r = box.value.getBoundingClientRect(); hover.value = near((e.clientX - r.left) / r.width) }
const moved = computed(() => props.from != null && hover.value == null && props.from !== props.at)
const change = (s) => { const d = Math.round(valueAt(s.points, props.at) - valueAt(s.points, props.from)); return d ? `${d < 0 ? 'ลดลง' : 'เพิ่มขึ้น'} ${props.yText(Math.abs(d))}` : 'เท่าเดิม' }
const isBlocked = computed(() => !!props.allowed && !(x.value >= props.allowed[0] && x.value <= props.allowed[1]))
const shades = computed(() => (!props.allowed ? [] : !props.allowed.length ? [[lo.value, hi.value]] : [[lo.value, props.allowed[0]], [props.allowed[1], hi.value]].filter(([a, b]) => a < b)))
</script>
<template>
  <figure class="min-w-0" :aria-label="label">
    <div class="flex flex-wrap items-baseline gap-x-5 gap-y-1 min-h-8 num" aria-live="off">
      <span class="font-semibold">{{ xText(x) }}</span>
      <span v-for="s in series" :key="s.name" class="flex items-center gap-1.5"><i class="w-4 h-0.5 rounded-full" :style="{ background: s.color }"></i><b class="font-semibold">{{ yText(valueAt(s.points, x)) }}</b><span class="text-sm muted">{{ s.name }}</span></span>
    </div>
    <p class="min-h-7 num text-[0.95rem]"><template v-if="moved"><span v-for="s in series" :key="s.name">{{ change(s) }}</span><span class="muted ml-1.5">จากตอน{{ xText(from) }}</span></template><span v-if="isBlocked" class="font-medium" :class="{ 'ml-2': moved }">ยังไม่ผ่านเกณฑ์</span></p>
    <div ref="box" class="relative h-44 mt-3 ml-[4.6rem] mr-2 touch-pan-y select-none" :class="dragging ? 'cursor-grabbing' : 'cursor-grab'" v-on="on" @pointermove="peek" @pointerleave="hover = null">
      <div v-for="([a, b]) in shades" :key="a" class="absolute inset-y-0 bg-base-content/10" :style="{ left: `${left(a)}%`, width: `${left(b) - left(a)}%` }"></div>
      <div v-for="t in ticks" :key="t" class="absolute inset-x-0 border-t border-base-300" :style="{ top: `${top(t)}%` }"><span class="absolute right-full mr-2 -translate-y-1/2 text-xs muted num">{{ yText(t) }}</span></div>
      <div class="chart-reveal absolute inset-0" :class="{ on: seen }">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="absolute inset-0 size-full overflow-visible" aria-hidden="true">
          <polygon v-if="series.length === 1" :points="`${left(lo)},100 ${line(series[0])} ${left(hi)},100`" :fill="series[0].color" opacity=".12" />
          <polyline v-for="s in series" :key="s.name" :points="line(s)" fill="none" :stroke="s.color" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />
        </svg>
        <i class="absolute inset-y-0 w-px bg-base-content/50" :style="{ left: `${left(x)}%` }"></i>
        <template v-if="moved"><i v-for="s in series" :key="`from-${s.name}`" class="absolute size-4 -translate-1/2 rounded-full border-2 bg-base-100" :style="{ left: `${left(from)}%`, top: `${top(valueAt(s.points, from))}%`, borderColor: s.color }"></i></template>
        <i v-for="s in series" :key="s.name" class="chart-dot absolute size-5 -translate-1/2 rounded-full border-2 border-base-100" :class="{ 'transition-all duration-150': hover == null, grab: dragging }" :style="{ left: `${left(x)}%`, top: `${top(valueAt(s.points, x))}%`, background: s.color }"></i>
      </div>
    </div>
    <div class="flex justify-between text-sm muted num mt-2 ml-[4.6rem]"><span>{{ xText(lo) }}</span><span>{{ xText(hi) }}</span></div>
  </figure>
</template>
