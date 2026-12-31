<script setup>
// เหรียญกลิ้งลงเนินหนี้ไปถึงวันหมดหนี้ ความสูงของเนินคือหนี้คงเหลือจริงในแต่ละงวด
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { buildTimeline } from '../../domain/timeline.js'
import { useDraft } from '../../stores/draft.js'
import { baht, thaiDate } from '../../ui/format.js'
import Confetti from '../../ui/Confetti.vue'
import { useDrag } from '../../ui/useDrag.js'
import Icon from '../../ui/Icon.vue'
const RIDE_MS = 7000
const TOP = 26, FOOT = 88 // % ของความสูงฉาก: ยอดเนิน และพื้น
const draft = useDraft()
const line = computed(() => {
  const { result: r, member, plan } = draft
  return r.stageIssue ? null : buildTimeline({ amount: r.amount, stages: r.stages, interestRate: r.interestRate, dayBasis: r.dayBasis, firstInterest: r.firstInterest, payoutDate: plan.payoutDate, birthYear: member.birthYear })
})
const pos = ref(0) // งวดที่เหรียญอยู่ เป็นทศนิยมได้ระหว่างกลิ้ง
const riding = ref(false)
const arrived = ref(false)
const now = computed(() => line.value.points[Math.min(line.value.end, Math.round(pos.value))])
const done = computed(() => now.value.no === line.value.end)
const progress = computed(() => pos.value / line.value.end)
const yOf = (left) => FOOT - left * (FOOT - TOP)
const hill = computed(() => {
  const { points, end } = line.value
  return `M-30 ${FOOT} L-30 ${TOP} ${points.map((p) => `L${((p.no / end) * 100).toFixed(2)} ${yOf(p.left).toFixed(2)}`).join(' ')} Z`
})
const coin = computed(() => {
  const { points, end } = line.value, i = Math.min(end - 1, Math.floor(pos.value)), f = pos.value - i
  return { left: `${progress.value * 100}%`, top: `${yOf(points[i].left + (points[i + 1].left - points[i].left) * f)}%` }
})
const say = (m) => ({
  quarter: 'ผ่านไปหนึ่งในสี่ของหนี้แล้ว', half: 'หนี้เหลือครึ่งเดียวแล้ว', lastYear: 'เข้าสู่ 12 งวดสุดท้าย', free: 'หมดหนี้สัญญานี้แล้ว', stage: `ค่างวดเปลี่ยนเป็น ${baht(m.amount)} บาท`,
}[m.kind])
const passed = computed(() => line.value.marks.filter((m) => m.no <= now.value.no).at(-1))
const story = computed(() => (passed.value ? say(passed.value) : now.value.no ? 'เริ่มผ่อนแล้ว หนี้ค่อย ๆ ลดลง' : 'วันรับเงินกู้ จุดเริ่มต้นของทาง'))

// ให้เห็นทั้งฉากและตัวเลขใต้ฉากก่อนเหรียญเริ่มกลิ้ง
const box = ref(null)
function reveal(behavior) {
  const { top, bottom } = box.value.getBoundingClientRect(), bar = document.querySelector('.stepbar')?.offsetHeight ?? 0
  if (top < 0 || bottom > innerHeight - bar) box.value.scrollIntoView({ block: 'start', behavior })
}
let frame, guard
function stop() { cancelAnimationFrame(frame); clearTimeout(guard); riding.value = false }
function arrive() { stop(); pos.value = line.value.end; arrived.value = true }
function ride() {
  if (riding.value) return stop()
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  reveal(still ? 'auto' : 'smooth')
  if (still) return arrive()
  if (done.value) { pos.value = 0; arrived.value = false }
  const from = pos.value, span = line.value.end - from, ms = Math.max(1200, (RIDE_MS * span) / line.value.end)
  const t0 = performance.now()
  riding.value = true
  const tick = (t) => {
    const k = Math.min(1, Math.max(0, (t - t0) / ms))
    pos.value = from + span * k
    k < 1 ? (frame = requestAnimationFrame(tick)) : arrive()
  }
  frame = requestAnimationFrame(tick)
  guard = setTimeout(arrive, ms + 800) // แท็บที่ซ่อนอยู่ไม่มี frame
}
function moveTo(n) { stop(); pos.value = n; arrived.value = done.value }
const scene = useDrag({ at: (f) => moveTo(Math.round(f * line.value.end)) })
// แผนเปลี่ยน ทางก็เปลี่ยน เริ่มจากวันรับเงินใหม่
watch(() => JSON.stringify([line.value?.end, draft.result.amount, draft.result.stages, draft.plan.payoutDate]), () => { stop(); pos.value = 0; arrived.value = false })
onBeforeUnmount(stop)
</script>
<template>
  <section v-if="line" ref="box" class="panel !p-0 overflow-hidden" aria-labelledby="ride-title">
    <div class="p-4 sm:px-6 sm:pt-6 flex flex-wrap items-center justify-between gap-3">
      <div class="min-w-0"><h2 id="ride-title">อีกกี่ปีถึงวันหมดหนี้</h2><p class="muted">กดเล่น หรือจับเหรียญลากไปดูปีที่อยากรู้</p></div>
      <button type="button" class="btn btn-accent btn-lg" @click="ride">{{ riding ? 'หยุดดูตรงนี้' : done ? 'ดูอีกครั้ง' : 'กลิ้งไปวันหมดหนี้' }}</button>
    </div>
    <div class="ride-sky relative h-52 sm:h-64 overflow-hidden" aria-hidden="true">
      <div class="ride-dawn absolute inset-0" :style="{ opacity: progress ** 1.6 }"></div>
      <div class="ride-sun absolute" :style="{ top: `${96 - progress * 72}%` }"></div>
      <div class="ride-land absolute inset-x-0 bottom-0" :style="{ top: `${FOOT}%` }"></div>
      <!-- เนิน จุด และเหรียญอยู่ในกรอบเดียวกัน จึงตรงกันทุกขนาดจอ เนินยื่นออกขอบซ้ายให้เต็มจอ -->
      <div class="absolute inset-y-0 inset-x-7 touch-pan-y select-none" :class="scene.dragging.value ? 'cursor-grabbing' : 'cursor-grab'" v-on="scene.on">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="absolute inset-0 size-full overflow-visible"><path :d="hill" fill="#ff7d6e" /></svg>
        <span v-for="m in line.marks" :key="m.kind + m.no" class="absolute size-3 -translate-1/2 rounded-full border-2 border-white" :class="m.no <= now.no ? 'bg-[#ffcb3d]' : 'bg-[#2b2860]'" :style="{ left: `${(m.no / line.end) * 100}%`, top: `${yOf(line.points[m.no].left)}%` }"></span>
        <span class="ride-coin" :style="{ ...coin, rotate: `${progress * 1440}deg` }">฿</span>
      </div>
      <Confetti v-if="arrived" />
    </div>
    <div class="p-4 sm:p-6">
      <input type="range" min="0" :max="line.end" :value="Math.round(pos)" class="range range-primary w-full" aria-label="เลื่อนดูงวดที่" :aria-valuetext="`งวดที่ ${now.no} หนี้เหลือ ${baht(now.balance)} บาท`" @input="moveTo(Number($event.target.value))" />
      <p class="mt-3 text-lg font-semibold num" aria-live="polite">{{ story }}</p>
      <dl class="mt-1 grid grid-cols-3 gap-2 num">
        <div><dt class="text-sm muted">{{ now.no ? `งวดที่ ${now.no}` : 'รับเงิน' }}</dt><dd class="font-semibold sm:text-xl">{{ thaiDate(now.date) }}</dd></div>
        <div><dt class="text-sm muted">ตอนนั้นคุณอายุ</dt><dd class="font-semibold sm:text-xl">{{ now.age }} ปี</dd></div>
        <div><dt class="text-sm muted">หนี้เหลือ</dt><dd class="font-semibold sm:text-xl">{{ baht(now.balance) }}</dd></div>
      </dl>
      <div v-if="done" class="tab-in mt-4 rounded-box bg-success text-success-content p-4 flex gap-3">
        <Icon name="wallet" class="!size-7 mt-0.5" />
        <div><p class="font-semibold text-lg num">จากนี้เงินเหลือเพิ่มเดือนละ {{ baht(line.freed) }} บาท</p><p class="num">ถ้าเก็บไว้ทุกเดือน ครบปีจะมี {{ baht(line.freedYear) }} บาท<template v-if="draft.result.staying.length"> ยังไม่นับหนี้อีก {{ draft.result.staying.length }} ก้อนที่ไม่ได้ปิดในแผนนี้</template></p></div>
      </div>
    </div>
  </section>
</template>
