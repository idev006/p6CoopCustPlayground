import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { createAppRouter } from './router.js'
import { useDraft } from './stores/draft.js'
import { usePolicy } from './stores/policy.js'
import { useQuick } from './stores/quick.js'
import { useRequests } from './stores/requests.js'
import { useSession } from './stores/session.js'
import { guardRanges } from './ui/guardRanges.js'
import './style.css'

const app = createApp(App).use(createPinia())
useSession()
guardRanges()
// โหลดข้อมูลก่อนเปิด router เพื่อให้ guard ตัดสินจากสถานะจริง
Promise.allSettled([usePolicy().load(), useDraft().load(), useQuick().load(), useRequests().load()]).then(() => {
  app.use(createAppRouter()).mount('#app')
})
