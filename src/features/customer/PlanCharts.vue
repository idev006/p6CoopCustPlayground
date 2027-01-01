<script setup>
// สามกราฟ สามคำถามของลูกค้า: เหลือใช้เท่าไร จ่ายไปเป็นอะไร และผ่อนสั้นหรือยาวแลกอะไรกัน
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { allowedYears, axisTicks, salaryPicture, termTradeOff, yearlySplit, yearsForPayment } from '../../domain/insights.js'
import { useDraft } from '../../stores/draft.js'
import { baht, pct, termText } from '../../ui/format.js'
import { useDrag } from '../../ui/useDrag.js'
import { useSeen } from '../../ui/useSeen.js'
import LineChart from '../../ui/LineChart.vue'
import TableScroll from '../../ui/TableScroll.vue'
import TweenNumber from '../../ui/TweenNumber.vue'
const emit = defineEmits(['pick'])
const draft = useDraft()
const r = computed(() => draft.result)

const PARTS = [{ k: 'debt', label: 'จ่ายหนี้', color: 'var(--chart-debt)' }, { k: 'other', label: 'หุ้น ภาษี และหักอื่น', color: 'var(--chart-rest)' }, { k: 'left', label: 'เหลือใช้', color: 'var(--chart-left)' }]
const NAMES = { before: 'ตอนนี้', after: 'หลังกู้' }
const salary = computed(() => salaryPicture(r.value))
const share = (v) => (Math.max(0, v) / salary.value.scale) * 100
const salaryBox = ref(null), salarySeen = useSeen(salaryBox)

const years = computed(() => yearlySplit(r.value))
const top = computed(() => axisTicks(Math.max(0, ...years.value.map((y) => y.payment))))
const picked = ref(0)
watch(() => years.value.length, () => { picked.value = 0 })
const year = computed(() => years.value[picked.value])
const yearBox = ref(null), yearSeen = useSeen(yearBox)
const h = (v) => `${(v / top.value[top.value.length - 1]) * 100}%`

const trade = computed(() => termTradeOff(draft.terms, r.value))
const span = computed(() => [draft.terms[0]?.years, draft.terms.at(-1)?.years])
const now = computed(() => draft.plan.years)
const allowed = computed(() => allowedYears(draft.terms))

// แผนก่อนเริ่มลากครั้งล่าสุด ใช้เทียบผลและย้อนกลับ แก้อย่างอื่นนอกจากจำนวนงวดเมื่อไรก็เทียบไม่ได้แล้ว
const origin = ref(null)
// มือยังจับอยู่ = ขยับครั้งเดียว ปล่อยนอกหน้าต่างก็ต้องจบ
const grab = () => { begin(); draft.hold(true) }
const release = () => draft.hold(false)
onBeforeUnmount(release)
const begin = () => { origin.value = { years: draft.plan.years, lastAmount: draft.plan.lastAmount } }
const pick = (y) => { if (y !== draft.plan.years) emit('pick', y) }
const restore = () => { Object.assign(draft.plan, origin.value); origin.value = null }
watch(() => JSON.stringify([draft.debts, draft.member, { ...draft.plan, years: 0, lastAmount: 0 }]), () => { origin.value = null })
const moved = computed(() => origin.value && origin.value.years !== now.value)

// ลากขอบแท่งหนี้ = บอกว่าอยากจ่ายหนี้เดือนละเท่าไร แล้วหาจำนวนปีให้ สเกลตรึงไว้ตลอดการลาก
const canPull = computed(() => !draft.plan.steps.length && draft.terms.length > 1)
let pullScale = 1
const pull = useDrag({ tap: false, stop: release, start: () => { grab(); pullScale = salary.value.scale }, at: (f) => canPull.value && pick(yearsForPayment(draft.terms, f * pullScale - (r.value.debtAfter - r.value.installment))) })
const nudge = (d) => { const y = Math.round(now.value) + d; if (y >= span.value[0] && y <= span.value[1]) { begin(); pick(y) } }
const sweep = useDrag({ tap: false, at: (f) => { picked.value = Math.min(years.value.length - 1, Math.floor(f * years.value.length)) } })
const yearsText = (x) => (Number.isInteger(x) ? `ผ่อน ${x} ปี` : termText(x))
</script>
<template>
  <section class="grid grid-cols-1 lg:grid-cols-2 gap-6" aria-label="กราฟของแผนนี้">
    <div class="panel">
      <h2>เงินเดือนหนึ่งเดือนไปไหนบ้าง</h2>
      <p class="num mt-1 text-lg"><template v-if="salary.gain > 0">เหลือใช้เพิ่มเดือนละ <b class="font-semibold"><TweenNumber :value="salary.gain" /></b> บาท</template><template v-else-if="salary.gain < 0">เหลือใช้น้อยลงเดือนละ <b class="font-semibold"><TweenNumber :value="-salary.gain" /></b> บาท</template><template v-else>เหลือใช้เดือนละ <b class="font-semibold"><TweenNumber :value="salary.rows.at(-1).left" /></b> บาท</template></p>
      <div ref="salaryBox" class="grid gap-4 mt-5">
        <div v-for="row in salary.rows" :key="row.id">
          <p class="font-medium mb-1">{{ NAMES[row.id] }}</p>
          <div class="relative" :class="{ 'touch-pan-y select-none': row.id === 'after' && canPull, 'cursor-grabbing': pull.dragging.value }" v-on="row.id === 'after' ? pull.on : {}">
          <div class="flex gap-0.5 h-12" role="img" :aria-label="`${NAMES[row.id]} ` + PARTS.map((p) => `${p.label} ${baht(row[p.k])}`).join(', ')">
            <div v-for="p in PARTS" v-show="row[p.k] > 0" :key="p.k" class="chart-grow-x rounded flex items-center px-2 text-[0.95rem] font-semibold num whitespace-nowrap" :style="{ width: salarySeen ? `${share(row[p.k])}%` : '0%', background: p.color, color: 'var(--chart-ink)' }"><span v-if="salarySeen && share(row[p.k]) > 21" class="chart-label">{{ baht(row[p.k]) }}</span></div>
          </div>
          <span v-if="row.id === 'after' && canPull && salarySeen" role="slider" tabindex="0" class="chart-grip" :class="{ grab: pull.dragging.value }" :style="{ left: `${share(row.debt)}%` }" aria-label="อยากจ่ายหนี้เดือนละเท่าไร" :aria-valuemin="span[0]" :aria-valuemax="span[1]" :aria-valuenow="Math.round(now)" :aria-valuetext="`จ่ายหนี้เดือนละ ${baht(row.debt)} บาท ${yearsText(now)}`" @keydown.left.prevent="nudge(1)" @keydown.right.prevent="nudge(-1)"></span>
          </div>
          <p v-if="row.id === 'after' && canPull" class="mt-2 num"><b class="font-semibold">{{ yearsText(now) }}</b> <span class="muted">ลากขอบแท่งไปทางซ้ายเพื่อจ่ายหนี้ต่อเดือนให้น้อยลง</span></p>
        </div>
      </div>
      <TableScroll label="เงินเดือนแบ่งไปไหน"><table class="data-table tight num">
        <thead class="text-sm"><tr><th class="font-normal muted">บาทต่อเดือน</th><th v-for="row in salary.rows" :key="row.id" class="font-normal muted">{{ NAMES[row.id] }}</th></tr></thead>
        <tbody><tr v-for="p in PARTS" :key="p.k"><th><i class="inline-block size-3 rounded-sm mr-2" :style="{ background: p.color }"></i>{{ p.label }}</th><td v-for="row in salary.rows" :key="row.id" class="font-medium" :class="{ 'text-error': row[p.k] < 0 }">{{ row[p.k] < 0 ? `ขาด ${baht(-row[p.k])}` : baht(row[p.k]) }}</td></tr></tbody>
      </table></TableScroll>
    </div>

    <div v-if="year" class="panel">
      <h2>เงินที่ผ่อนกลายเป็นอะไร</h2>
      <p class="mt-1 text-lg num">ปีแรกเป็นดอกเบี้ย {{ pct(years[0].interestShare * 100) }}<template v-if="years.length > 1"> ปีสุดท้ายเหลือ {{ pct(years.at(-1).interestShare * 100) }}</template></p>
      <div class="flex flex-wrap items-baseline gap-x-5 gap-y-1 mt-4 num" aria-live="polite">
        <b class="font-semibold">ปีที่ {{ year.no }}</b>
        <span><i class="inline-block size-3 rounded-sm mr-1.5" style="background: var(--chart-debt)"></i><b class="font-semibold">{{ baht(year.interest) }}</b> <span class="text-sm muted">ดอกเบี้ย</span></span>
        <span><i class="inline-block size-3 rounded-sm mr-1.5" style="background: var(--chart-principal)"></i><b class="font-semibold">{{ baht(year.principal) }}</b> <span class="text-sm muted">เงินต้น</span></span>
      </div>
      <div ref="yearBox" class="relative h-52 mt-5 ml-[4.2rem]">
        <div v-for="t in top" :key="t" class="absolute inset-x-0 border-t border-base-300" :style="{ bottom: h(t) }"><span class="absolute right-full mr-2 -translate-y-1/2 text-xs muted num">{{ baht(t) }}</span></div>
        <div class="absolute inset-0 flex touch-pan-y select-none" v-on="sweep.on">
          <button v-for="(y, i) in years" :key="y.no" type="button" class="group flex-1 min-w-0 flex flex-col justify-end items-center gap-0.5 cursor-pointer" :aria-label="`ปีที่ ${y.no} ดอกเบี้ย ${baht(y.interest)} เงินต้น ${baht(y.principal)}`" :aria-pressed="picked === i" @pointerenter="picked = i" @focus="picked = i" @click="picked = i">
            <span v-for="[k, c] in [['interest', '--chart-debt'], ['principal', '--chart-principal']]" :key="k" class="chart-grow-y w-[70%] max-w-6" :class="[k === 'interest' ? 'rounded-t' : '', picked === i ? '' : 'opacity-65']" :style="{ height: yearSeen ? h(y[k]) : '0%', background: `var(${c})`, transitionDelay: yearSeen ? `${i * 25}ms` : '0ms' }"></span>
          </button>
        </div>
      </div>
      <div class="flex justify-between text-sm muted num mt-2 ml-[4.2rem]"><span>ปีที่ 1</span><span v-if="years.length > 1">ปีที่ {{ years.length }}</span></div>
      <p class="text-sm muted mt-2">แตะหรือลากผ่านแท่งเพื่อดูตัวเลข ดูทุกงวดได้ในแท็บตารางผ่อน</p>
    </div>

    <div v-if="draft.terms.length > 1" class="panel lg:col-span-2">
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 min-h-12"><h2>ผ่อนสั้นหรือยาว แลกอะไรกัน</h2><button v-if="moved" type="button" class="btn btn-outline" @click="restore">กลับไป{{ yearsText(origin.years) }}</button></div>
      <p class="muted mt-1">จับจุดบนกราฟไหนก็ได้แล้วลาก แผนทั้งหน้าจะเปลี่ยนตาม<template v-if="allowed[0] !== span[0] || allowed[1] !== span[1]"> พื้นสีเทาคือยังไม่ผ่านเกณฑ์เงินเดือน เงินเหลือใช้ หรืออายุ</template><template v-if="r.stages.length > 1"> กราฟนี้คิดแบบเท่ากันทุกงวด</template></p>
      <input type="range" class="range range-primary w-full mt-4" :min="span[0]" :max="span[1]" step="1" :value="Math.round(now)" aria-label="ผ่อนกี่ปี" :aria-valuetext="yearsText(now)" @pointerdown="grab" @pointerup="release" @pointercancel="release" @change="release" @keydown="begin" @input="pick(Number($event.target.value))" />
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-5">
        <div><h3>จ่ายต่อเดือน ยิ่งนานยิ่งเบา</h3><LineChart class="mt-2" label="ค่างวดต่อเดือนตามจำนวนปี" :series="[{ name: 'บาทต่อเดือน', color: 'var(--chart-principal)', points: trade.monthly }]" :at="now" :x-text="yearsText" :y-text="baht" :from="origin?.years" :allowed="allowed" @start="grab" @stop="release" @pick="pick" /></div>
        <div><h3>ดอกเบี้ยและเบี้ยประกันรวม ยิ่งนานยิ่งแพง</h3><LineChart class="mt-2" label="ดอกเบี้ยและเบี้ยประกันรวมตามจำนวนปี" :series="[{ name: 'บาทตลอดสัญญา', color: 'var(--chart-debt)', points: trade.cost }]" :at="now" :x-text="yearsText" :y-text="baht" :from="origin?.years" :allowed="allowed" @start="grab" @stop="release" @pick="pick" /></div>
      </div>
    </div>
  </section>
</template>
