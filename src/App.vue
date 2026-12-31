<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useRequests } from './stores/requests.js'
import { useSession } from './stores/session.js'
import { useToast } from './ui/useToast.js'
import Icon from './ui/Icon.vue'
const route = useRoute()
const router = useRouter()
const session = useSession()
const requests = useRequests()
const { toast } = useToast()
const area = computed(() => route.meta.role ?? 'customer')
const views = computed(() => [{ role: 'customer', label: 'ลูกค้า', icon: 'user' }, { role: 'staff', label: 'เจ้าหน้าที่', icon: 'badge' }].map((v) => ({ ...v, on: area.value === v.role })))
const staffTabs = computed(() => [
  { to: '/staff', label: requests.waiting ? `คิวงาน (${requests.waiting})` : 'คิวงาน', on: ['queue', 'case', 'forms'].includes(route.name) },
  { to: '/staff/premium', label: 'คำนวณเบี้ย', on: route.name === 'premium' },
  { to: '/staff/rules', label: 'ระเบียบ', on: route.name === 'policy' },
])
function switchTo(role) { if (role !== area.value) router.push(role === 'staff' ? '/staff' : '/') }
</script>
<template>
  <div class="min-h-dvh flex flex-col" :class="{ 'staff-area': area === 'staff' }">
    <header class="app-header no-print text-white" :class="area === 'staff' ? 'bg-[#0b5152]' : 'bg-[#2b2860]'">
      <div class="wrap flex items-center gap-x-2 sm:gap-x-4 min-h-14 py-1.5">
        <router-link to="/" class="flex items-center gap-2.5 mr-auto min-h-11">
          <svg viewBox="0 0 32 32" class="size-8 shrink-0" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#f2b72c" /><circle cx="16" cy="16" r="11.5" fill="none" stroke="#9a6a00" stroke-width="1.4" /><path d="M10 20.5h12M11.5 17h9M13 13.500h6" stroke="#5c3f00" stroke-width="2.2" stroke-linecap="round" /></svg>
          <span class="leading-tight whitespace-nowrap"><b class="font-semibold block">วางแผนเงินกู้</b><span class="text-[0.78rem] sm:text-[0.82rem] opacity-85">สอ.ตำรวจภูธรภาค 6</span></span>
        </router-link>
        <div class="flex rounded-lg bg-black/25 p-1" role="group" aria-label="เลือกมุมมอง">
          <button v-for="v in views" :key="v.role" type="button" class="flex items-center gap-1.5 px-2.5 sm:px-3 min-h-9 rounded-md cursor-pointer text-[0.95rem]" :class="v.on ? 'bg-white text-[#1f1c3a] font-semibold' : 'hover:bg-white/14'" :aria-pressed="v.on" @click="switchTo(v.role)"><Icon :name="v.icon" class="hidden sm:block" />{{ v.label }}</button>
        </div>
          <button type="button" class="size-11 -mr-2 grid place-items-center rounded-lg hover:bg-white/12 cursor-pointer" :aria-label="session.theme === 'coop' ? 'ใช้ธีมมืด' : 'ใช้ธีมสว่าง'" @click="session.toggleTheme()">
            <svg viewBox="0 0 20 20" class="size-5" fill="currentColor" aria-hidden="true"><path v-if="session.theme === 'coop'" d="M16.500 12.600A7 7 0 017.400 3.500 7 7 0 1016.500 12.600z" /><g v-else><circle cx="10" cy="10" r="4" /><path d="M10 1.500v2.500M10 16v2.500M1.500 10H4M16 10h2.500M4 4l1.700 1.700M14.300 14.300L16 16M16 4l-1.700 1.700M5.700 14.300L4 16" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" /></g></svg>
          </button>
      </div>
      <nav v-if="area === 'staff'" class="wrap flex gap-1 text-[0.95rem]" aria-label="เมนูเจ้าหน้าที่">
        <router-link v-for="t in staffTabs" :key="t.to" :to="t.to" class="px-3 min-h-11 grid place-items-center border-b-[3px]" :class="t.on ? 'border-accent font-semibold' : 'border-transparent opacity-90 hover:border-white/40'" :aria-current="t.on ? 'page' : undefined">{{ t.label }}</router-link>
      </nav>
    </header>
    <main class="flex-1 flex flex-col"><router-view :key="route.name + (route.params.id ?? '')" /></main>
    <footer class="no-print wrap py-5 text-sm muted">ต้นแบบสำหรับทดลอง ข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น ตัวเลขเป็นการประมาณ ไม่ใช่การอนุมัติเงินกู้</footer>
    <div class="no-print toast toast-center z-50 mb-20 w-full max-w-md px-4" role="status" aria-live="polite">
      <div v-if="toast" class="alert whitespace-normal" :class="toast.tone === 'error' ? 'alert-error' : 'alert-success'">{{ toast.text }}</div>
    </div>
  </div>
</template>
