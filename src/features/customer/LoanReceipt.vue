<script setup>
// คำถามแรกของลูกค้า: เสียเบี้ยเท่าไร ต้องมีหุ้นเท่าไร ได้เงินกลับไปเท่าไร เรียงเป็นใบเสร็จ บวกลบตามได้
import { computed } from 'vue'
import { baht, openingText, thaiDate, topUpText } from '../../ui/format.js'
import Icon from '../../ui/Icon.vue'
import TweenNumber from '../../ui/TweenNumber.vue'
const props = defineProps({ result: Object, premiumUnknown: String })
const r = computed(() => props.result)
const whole = (n) => Math.round(n)
const rounded = computed(() => whole(r.value.amount) - whole(r.value.ownPayoff + r.value.externalPayoff) - whole(r.value.sharesToBuy) - whole(r.value.premium) !== whole(r.value.netCash))
const lines = computed(() => [
  { id: 'debts', icon: 'receipt', color: 'var(--coin-debts)', label: 'ปิดหนี้เดิม', amount: r.value.ownPayoff + r.value.externalPayoff, note: r.value.closing[0]?.id === 'quick' ? 'หักจากเงินกู้ไปปิดให้' : r.value.closing.length ? `${r.value.closing.length} ก้อน หักจากเงินกู้ไปปิดให้` : 'ไม่ได้เลือกปิดหนี้' },
  { id: 'shares', icon: 'building', color: 'var(--coin-shares)', label: 'ซื้อหุ้นเพิ่ม', amount: r.value.sharesToBuy, note: `ต้องมีหุ้น ${baht(r.value.requiredShares)} (${+(r.value.shareRate * 100).toFixed(2)}% ของเงินกู้) ${r.value.sharesToBuy ? `มีแล้ว ${baht(r.value.requiredShares - r.value.sharesToBuy)}` : 'คุณมีครบแล้ว'}` },
  { id: 'premium', icon: 'umbrella', color: 'var(--coin-premium)', label: 'เบี้ยประกันชีวิต', amount: r.value.premium, note: props.premiumUnknown ? props.premiumUnknown : r.value.topUp ? `${r.value.premium ? `จ่ายครั้งเดียว คุ้มครอง ${r.value.coverYears} ปี ` : ''}${topUpText(r.value)}` : r.value.premium ? `จ่ายครั้งเดียว คุ้มครอง ${r.value.coverYears} ปี${r.value.premiumNote && !r.value.premiumIsQuote ? ' ยังไม่แน่นอน' : ''}` : 'ไม่ต้องทำเพิ่ม' },
])
</script>
<template>
  <section class="rounded-box bg-base-100 text-base-content border border-base-300 p-4 num" aria-label="สรุปเงินที่จะได้รับ">
    <dl>
      <div class="flex justify-between gap-3 pb-2 font-semibold"><dt>เงินกู้ทั้งหมด</dt><dd><TweenNumber :value="r.amount" /></dd></div>
      <div v-for="l in lines" :key="l.id" class="flex items-center gap-3 py-2 border-t border-base-300">
        <span class="grid place-items-center size-9 shrink-0 rounded-full text-[#1f1c3a]" :style="{ background: l.color }"><Icon :name="l.icon" /></span>
        <dt class="flex-1 min-w-0 leading-snug">{{ l.label }}<span class="block text-sm muted">{{ l.note }}</span></dt>
        <dd v-if="l.id === 'premium' && premiumUnknown" class="shrink-0 text-lg font-semibold muted">?</dd>
        <dd v-else class="shrink-0 text-lg font-semibold">{{ l.amount ? '−' : '' }}<TweenNumber :value="l.amount" /></dd>
      </div>
      <div class="mt-1 flex flex-wrap items-center justify-between gap-x-3 rounded-lg px-3 py-2" :class="r.netCash < 0 ? 'bg-error text-error-content' : 'bg-accent text-accent-content'">
        <dt class="font-semibold leading-snug">{{ r.netCash < 0 ? 'เงินกู้ยังไม่พอ ขาดอีก' : 'คุณได้รับเงิน' }}<span v-if="premiumUnknown" class="block text-sm font-normal">ยังไม่หักเบี้ยประกัน</span><span v-else-if="r.netCash >= 0 && r.payoutDate" class="block text-sm font-normal">ประมาณ {{ thaiDate(r.payoutDate) }}</span></dt>
        <dd class="text-2xl font-semibold whitespace-nowrap"><TweenNumber :value="Math.abs(r.netCash)" /> บาท</dd>
      </div>
    </dl>
    <p v-if="openingText(r)" class="mt-3 rounded-lg border border-base-300 px-3 py-2 text-sm">{{ openingText(r) }}</p>
    <p v-if="rounded" class="mt-2 text-sm muted">แต่ละบรรทัดปัดเป็นบาทเต็ม ผลบวกอาจต่างกัน 1 บาท</p>
  </section>
</template>
