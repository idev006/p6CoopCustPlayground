<script setup>
import { computed, reactive, ref } from 'vue'
import { POLICY_FIELDS, policyProblems } from '../../domain/policy.js'
import { round2 } from '../../domain/money.js'
import { usePolicy } from '../../stores/policy.js'
import { useToast } from '../../ui/useToast.js'
import MoneyInput from '../../ui/MoneyInput.vue'
const store = usePolicy()
const { show } = useToast()
const read = () => Object.fromEntries(POLICY_FIELDS.map((f) => [f.key, f.percent ? round2(store.policy[f.key] * 100) : store.policy[f.key]]))
const form = reactive(read())
const tag = { excel: ['ตามเอกสารสหกรณ์', 'badge-success'], conflict: ['รอสหกรณ์ยืนยัน', 'badge-warning'], assumed: ['ค่าสมมติ ปรับได้', 'badge-info'] }
// เตือนหลังกดบันทึกครั้งแรก จากนั้นข้อความหายเองเมื่อแก้ช่องนั้นถูก
const tried = ref(false)
const problems = computed(() => (tried.value ? policyProblems(form, store.policy) : {}))
async function save() {
  tried.value = true
  const wrong = POLICY_FIELDS.filter((f) => problems.value[f.key])
  if (wrong.length) {
    document.getElementById(wrong[0].key)?.focus()
    return show(`ยังไม่ได้บันทึก แก้ช่องนี้ก่อน: ${wrong.map((f) => f.label).join(', ')}`, 'error')
  }
  await store.save({ ...store.policy, ...Object.fromEntries(POLICY_FIELDS.map((f) => [f.key, f.percent ? form[f.key] / 100 : form[f.key]])) })
  tried.value = false
  show('บันทึกระเบียบแล้ว มีผลกับแผนที่ยังไม่ส่ง')
}
async function reset() { await store.reset(); tried.value = false; Object.assign(form, read()); show('คืนค่าเริ่มต้นแล้ว') }
</script>
<template>
  <div class="wrap py-6 grid gap-5">
    <div><h1>ระเบียบที่ใช้คำนวณ</h1><p class="muted">แก้แล้วมีผลกับแผนใหม่ คำขอที่ส่งแล้วใช้ระเบียบ ณ วันที่ส่ง ถ้าส่งกลับให้ลูกค้าแล้วส่งใหม่ จะใช้ระเบียบล่าสุด</p></div>
    <form class="panel" @submit.prevent="save">
      <div v-for="f in POLICY_FIELDS" :key="f.key" class="grid sm:grid-cols-[1.6fr_1fr] gap-x-6 gap-y-2 items-center py-4 border-b border-base-300">
        <label :for="f.key"><span class="font-medium">{{ f.label }}</span> <span class="badge badge-soft ml-1" :class="tag[f.source][1]">{{ tag[f.source][0] }}</span><span class="block text-sm muted">{{ f.note }}</span></label>
        <select v-if="f.options" :id="f.key" v-model="form[f.key]" class="select w-full h-11 text-base"><option v-for="[v, t] in f.options" :key="v" :value="v">{{ t }}</option></select>
        <div v-else class="min-w-0"><MoneyInput :id="f.key" v-model="form[f.key]" :unit="f.unit" :invalid="!!problems[f.key]" /><p v-if="problems[f.key]" class="text-sm text-error font-medium mt-1 num">{{ problems[f.key] }}</p></div>
      </div>
      <div class="flex flex-wrap gap-3 mt-5"><button class="btn btn-secondary">บันทึกระเบียบ</button><button type="button" class="btn btn-ghost" @click="reset">คืนค่าเริ่มต้น</button></div>
    </form>
  </div>
</template>
