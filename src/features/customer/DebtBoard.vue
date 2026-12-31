<script setup>
// ลากการ์ดหนี้ข้ามช่องเพื่อเลือกว่าจะปิดหรือผ่อนต่อ สวิตช์บนการ์ดทำงานเดียวกันสำหรับคนที่ไม่ลาก
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { DEBT_TYPES } from '../../domain/loan.js'
import { useDraft } from '../../stores/draft.js'
import { baht } from '../../ui/format.js'
import Icon from '../../ui/Icon.vue'
const draft = useDraft()
const board = ref(null)
const drag = ref(null) // { id, dx, dy, over }
const r = computed(() => draft.result)
const zones = computed(() => [
  { close: true, title: 'ปิดด้วยเงินกู้นี้', sum: `ใช้เงิน ${baht(r.value.ownPayoff + r.value.externalPayoff)} บาท`, empty: 'ลากหนี้ที่อยากปิดมาวางที่นี่', drop: 'ปล่อยเพื่อปิดหนี้ก้อนนี้' },
  { close: false, title: 'ผ่อนต่อเอง', sum: `เดือนละ ${baht(r.value.slipDebtLeft + r.value.selfPaidLeft)} บาท`, empty: 'ลากหนี้ที่ยังไม่ปิดมาวางที่นี่', drop: 'ปล่อยเพื่อผ่อนต่อเอง' },
])
const nameOf = (d) => d.lender || DEBT_TYPES[d.type].label
const listOf = (close) => draft.debts.filter((d) => !!d.close === close)
const cards = () => [...board.value.querySelectorAll('[data-debt]')]

/** เปลี่ยนสถานะแล้วให้ทุกการ์ดเลื่อนจากที่เดิมไปที่ใหม่ */
async function settle(change) {
  const before = new Map(cards().map((el) => [el.dataset.debt, el.getBoundingClientRect()]))
  const focused = document.activeElement?.closest?.('[data-debt]')?.dataset.debt
  change()
  await nextTick()
  if (!board.value) return
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  for (const el of cards()) {
    if (el.dataset.debt === focused) el.querySelector('input').focus({ preventScroll: true })
    const a = before.get(el.dataset.debt), b = el.getBoundingClientRect()
    if (calm || !a || (Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1)) continue
    el.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' })
  }
}
const setClose = (d, close) => settle(() => { d.close = close })

let hold = null // จุดเริ่มกด ยังไม่นับเป็นการลากจนกว่าจะขยับเกิน 6px
let frame = 0
function down(e, d) {
  if (hold || e.button || e.target.closest('input')) return
  // นิ้วลากได้จากที่จับเท่านั้น ส่วนอื่นของการ์ดยังใช้เลื่อนหน้าจอ
  if (e.pointerType !== 'mouse' && !e.target.closest('[data-grip]')) return
  hold = { d, el: e.currentTarget, pid: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, scroll: scrollY }
  hold.el.setPointerCapture(e.pointerId)
  addEventListener('keydown', escape)
}
function update() {
  const dx = hold.x - hold.startX, dy = hold.y - hold.startY + scrollY - hold.scroll
  if (!drag.value && Math.hypot(dx, dy) < 6) return
  const zone = [...board.value.querySelectorAll('[data-zone]')].find((z) => {
    const b = z.getBoundingClientRect()
    return hold.x >= b.left && hold.x <= b.right && hold.y >= b.top && hold.y <= b.bottom
  })
  drag.value = { id: hold.d.id, dx, dy, over: zone ? zone.dataset.zone === 'true' : null }
  if (!frame) frame = requestAnimationFrame(edgeScroll)
}
// ลากชิดขอบจอแล้วเลื่อนหน้าให้ เผื่ออีกช่องอยู่นอกจอ
function edgeScroll() {
  frame = 0
  if (!drag.value || !hold) return
  const bar = document.querySelector('.stepbar')?.offsetHeight ?? 0
  const step = hold.y < 60 ? -8 : hold.y > innerHeight - bar - 40 ? 8 : 0
  if (step) { scrollBy({ top: step, behavior: 'instant' }); update() }
  if (!frame) frame = requestAnimationFrame(edgeScroll)
}
function move(e) { if (hold?.pid === e.pointerId) { hold.x = e.clientX; hold.y = e.clientY; update() } }
function finish(commit) {
  if (!hold) return
  const { d, el, pid } = hold
  const target = drag.value?.over
  const moved = !!drag.value
  hold = null
  cancelAnimationFrame(frame); frame = 0
  removeEventListener('keydown', escape)
  if (el.hasPointerCapture?.(pid)) el.releasePointerCapture(pid)
  if (moved) settle(() => { drag.value = null; if (commit && target != null && target !== !!d.close) d.close = target })
}
const up = (e) => { if (hold?.pid === e.pointerId) { move(e); finish(true) } }
const cancel = (e) => { if (hold?.pid === e.pointerId) finish(false) }
function escape(e) { if (e.key === 'Escape') finish(false) }
onBeforeUnmount(() => { hold = null; cancelAnimationFrame(frame); removeEventListener('keydown', escape) })
</script>
<template>
  <section ref="board" aria-labelledby="debt-board">
    <h3 id="debt-board" class="font-semibold">ปิดหนี้ก้อนไหนบ้าง</h3>
    <p class="text-sm muted mb-2">ลากการ์ดข้ามช่อง หรือแตะสวิตช์</p>
    <div class="grid grid-cols-1 gap-3">
      <div v-for="z in zones" :key="z.close" :data-zone="z.close" role="group" :aria-label="z.title" class="rounded-lg border-2 p-2 transition-colors"
        :class="drag?.over === z.close ? 'border-primary bg-primary/10' : z.close ? 'border-primary/40' : 'border-base-300'" :style="drag ? 'border-style: dashed' : ''">
        <div class="flex flex-wrap items-baseline justify-between gap-x-3 px-1 pb-2">
          <span class="font-medium" :class="{ 'text-primary': z.close }">{{ z.title }} <span class="num">({{ listOf(z.close).length }})</span></span>
          <span class="text-sm num">{{ drag?.over === z.close && !!draft.debts.find((d) => d.id === drag.id)?.close !== z.close ? z.drop : z.sum }}</span>
        </div>
        <ul class="grid grid-cols-1 gap-2">
          <li v-for="d in listOf(z.close)" :key="d.id" :data-debt="d.id" class="debt-card flex items-center gap-2 rounded-lg bg-base-200 pr-3 min-h-14 select-none cursor-grab"
            :class="{ 'is-dragging': drag?.id === d.id }" :style="drag?.id === d.id ? { transform: `translate(${drag.dx}px, ${drag.dy}px) rotate(1.5deg)` } : null"
            @pointerdown="down($event, d)" @pointermove="move" @pointerup="up" @pointercancel="cancel" @lostpointercapture="cancel">
            <span data-grip class="grid place-items-center w-11 self-stretch shrink-0 touch-none muted" aria-hidden="true"><Icon name="grip" class="[stroke-width:3]" /></span>
            <span class="flex-1 min-w-0 leading-tight py-1.5 [overflow-wrap:break-word]">{{ nameOf(d) }}<span class="block num font-medium min-[380px]:hidden">{{ baht(z.close ? Math.max(0, d.balance - (d.shareOffset || 0)) : d.balance) }}</span><span class="block text-sm muted num">เดือนละ {{ baht(d.monthly) }}</span><span v-if="z.close && d.shareOffset > 0" class="block text-sm muted num">หนี้ {{ baht(d.balance) }} หักหุ้นที่นั่น {{ baht(d.shareOffset) }} (ต้องลาออก)</span></span>
            <span class="num font-medium max-[379px]:hidden">{{ baht(z.close ? Math.max(0, d.balance - (d.shareOffset || 0)) : d.balance) }}</span>
            <label class="grid place-items-center size-11 -mr-1 shrink-0 cursor-pointer"><input type="checkbox" class="toggle toggle-primary" :checked="d.close" :aria-label="`ปิด${nameOf(d)}ด้วยเงินกู้นี้`" @change="setClose(d, $event.target.checked)" /></label>
          </li>
          <li v-if="!listOf(z.close).length" class="grid place-items-center min-h-14 text-sm muted text-center">{{ z.empty }}</li>
        </ul>
      </div>
    </div>
  </section>
</template>
