<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useDraft } from '../../stores/draft.js'
import { useQuick } from '../../stores/quick.js'
import { useRequests } from '../../stores/requests.js'
import { useSession } from '../../stores/session.js'
import { useToast } from '../../ui/useToast.js'
import CoinFlow from '../../ui/CoinFlow.vue'
import ConfirmDialog from '../../ui/ConfirmDialog.vue'
import Icon from '../../ui/Icon.vue'
import PathLine from '../../ui/PathLine.vue'
import { flowOf } from '../../ui/flow.js'

const router = useRouter()
const draft = useDraft()
const quick = useQuick()
const session = useSession()
const requests = useRequests()
const { show } = useToast()
const wipe = ref(null)
const replace = ref(null)
const next = ref(null)
const returned = computed(() => requests.rows.find((r) => r.status === 'returned'))
const demoFlow = flowOf({ ownPayoff: 0, externalPayoff: 640000, sharesToBuy: 150000, premium: 30000, netCash: 180000 })
const journey = [
  { label: 'ลองเล่น', who: 'ลูกค้า', icon: 'sliders', text: 'ปรับจนได้แผนที่พอใจ แล้วกดส่ง' },
  { label: 'ตรวจ', who: 'เจ้าหน้าที่', icon: 'inspect', text: 'เทียบทุกตัวเลขกับเอกสารจริง' },
  { label: 'บันทึก', who: 'เจ้าหน้าที่', icon: 'ledger', text: 'เข้าระบบและได้เลขที่สัญญา' },
  { label: 'พิมพ์แบบฟอร์ม', who: 'เจ้าหน้าที่', icon: 'print', text: 'ข้อมูลเติมให้ครบ พร้อมเซ็น' },
]
const sampleIcon = { 'many-debts': 'receipt', refinance: 'cash' }
// มีแผนของตัวเองอยู่แล้ว ถามก่อนทับ เพราะกู้คืนไม่ได้
function ask(id) { next.value = id; draft.started ? replace.value.open() : start(id) }
function start(id) {
  session.enter('customer')
  id ? draft.startSample(id) : draft.startBlank()
  router.push(id ? '/play' : '/me')
}
function resume() { session.enter('customer'); router.push(draft.ready ? '/play' : '/me') }
function staff() { session.enter('staff'); router.push('/staff') }
async function clearAll() { await requests.clearAll(); await draft.clear(); quick.reset(); show('ล้างคำขอและร่างทั้งหมดแล้ว') }
</script>
<template>
  <section class="bg-[#2b2860] text-white">
    <div class="wrap py-8 lg:py-12 grid lg:grid-cols-[1fr_1.15fr] gap-8 items-center">
      <div>
        <h1>ลองวางแผนเงินกู้ให้พอใจ แล้วค่อยส่งให้เจ้าหน้าที่ตรวจ</h1>
        <p class="mt-3 text-lg opacity-90 max-w-prose">ดูได้ทันทีว่าเงินกู้ไปไหนบ้าง ผ่อนเดือนละเท่าไร และเงินเดือนเหลือพอใช้ไหม ลองกี่ครั้งก็ได้ ยังไม่มีผลผูกพัน</p>
        <div class="mt-6 flex flex-wrap gap-3">
          <router-link to="/quick" class="btn btn-lg" :class="draft.started ? 'btn-outline text-white border-white/60 hover:bg-white/12 hover:border-white order-2' : 'btn-accent'">กู้แล้วได้เท่าไร ดูเลย</router-link>
          <button v-if="draft.started" type="button" class="btn btn-accent btn-lg" @click="resume">{{ draft.ready ? 'เล่นแผนเดิมต่อ' : 'ตอบคำถามต่อ' }}</button>
          <button type="button" class="btn btn-lg btn-outline text-white border-white/60 hover:bg-white/12 hover:border-white" :class="{ 'order-3': draft.started }" @click="ask()">{{ draft.started ? 'เริ่มใหม่ด้วยข้อมูลของฉัน' : 'เริ่มด้วยข้อมูลของฉัน' }}</button>
        </div>
        <router-link v-if="returned" :to="`/track/${returned.id}`" class="mt-4 flex items-center gap-2 rounded-lg bg-warning text-warning-content p-3 font-medium"><Icon name="pin" />{{ returned.history.at(-1).action === 'recall' ? `คำขอ ${returned.id} ยังแก้ไม่เสร็จ แตะเพื่อทำต่อ` : `คำขอ ${returned.id} ถูกส่งกลับ แตะดูว่าต้องแก้อะไร` }}</router-link>
        <router-link v-if="requests.rows.length" to="/track" class="inline-flex items-center gap-1.5 min-h-11 mt-3 underline underline-offset-4"><Icon name="pin" />ดูคำขอที่ส่งไปแล้ว {{ requests.rows.length }} ใบ</router-link>
      </div>
      <CoinFlow :flow="demoFlow" :total="1000000" />
    </div>
  </section>

  <div class="wrap py-8 grid gap-10">
    <section>
      <h2>หรือลองกับข้อมูลสมมติ</h2>
      <div class="grid md:grid-cols-3 gap-4 mt-4">
        <button v-for="s in draft.samples()" :key="s.id" type="button" class="panel flex flex-col items-start text-left cursor-pointer lift" @click="ask(s.id)">
          <span class="grid place-items-center size-12 rounded-full bg-base-200 text-primary mb-3"><Icon :name="sampleIcon[s.id]" class="!size-6" /></span>
          <b class="text-lg font-semibold">{{ s.title }}</b>
          <span class="block muted mt-1">{{ s.summary }}</span>
          <span class="block mt-auto pt-3 text-primary font-medium flex items-center gap-1.5">ลองเล่นเคสนี้<Icon name="next" /></span>
        </button>
        <button type="button" class="rounded-box p-4 sm:p-6 flex flex-col items-start text-left cursor-pointer bg-[#0b5152] text-white lift" @click="staff">
          <span class="grid place-items-center size-12 rounded-full bg-white/16 mb-3"><Icon name="badge" class="!size-6" /></span>
          <b class="text-lg font-semibold">ฉันเป็นเจ้าหน้าที่</b>
          <span class="block opacity-90 mt-1">เปิดคิวคำขอ ตรวจความถูกต้อง บันทึก และพิมพ์แบบฟอร์ม</span>
          <span class="mt-auto pt-3 font-medium flex items-center gap-1.5">{{ requests.waiting ? `มี ${requests.waiting} คำขอรออยู่` : 'เข้าสู่คิวงาน' }}<Icon name="next" /></span>
        </button>
      </div>
    </section>
    <section>
      <h2>เส้นทางของคำขอหนึ่งใบ</h2>
      <PathLine class="panel mt-4" :items="journey" />
    </section>
    <button v-if="requests.rows.length || draft.started" type="button" class="btn btn-ghost justify-self-start" @click="wipe.open()">ล้างข้อมูลทดลองทั้งหมด</button>
  </div>
  <ConfirmDialog ref="replace" title="ทิ้งแผนที่ทำไว้?" confirm="ทิ้งแล้วเริ่มใหม่" @confirm="start(next)">ข้อมูล หนี้ และแผนที่เก็บไว้จะถูกแทนที่ และกู้คืนไม่ได้ ถ้ายังอยากใช้ ให้กดยกเลิกแล้วเลือกเล่นแผนเดิมต่อ</ConfirmDialog>
  <ConfirmDialog ref="wipe" title="ล้างข้อมูลทดลองทั้งหมด?" confirm="ล้างข้อมูล" tone="btn-error" @confirm="clearAll">ร่างแผนและคำขอทั้งหมดในเบราว์เซอร์นี้จะหายไป และกู้คืนไม่ได้</ConfirmDialog>
</template>
