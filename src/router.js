import { createRouter, createWebHashHistory } from 'vue-router'
import { questionFor } from './application/profileQuestions.js'
import { slideBetweenPages } from './ui/slideBetweenPages.js'
import { useToast } from './ui/useToast.js'
import { useDraft } from './stores/draft.js'
import { useRequests } from './stores/requests.js'
import { useSession } from './stores/session.js'
import HomePage from './features/home/HomePage.vue'
import ProfilePage from './features/customer/ProfilePage.vue'
import QuickPage from './features/customer/QuickPage.vue'
import PlayPage from './features/customer/PlayPage.vue'
import ReviewPage from './features/customer/ReviewPage.vue'
import TrackPage from './features/customer/TrackPage.vue'
import QueuePage from './features/staff/QueuePage.vue'
import CasePage from './features/staff/CasePage.vue'
import FormsPage from './features/forms/FormsPage.vue'
import PremiumPage from './features/staff/PremiumPage.vue'
import PolicyPage from './features/staff/PolicyPage.vue'

const customer = { role: 'customer' }
const staff = { role: 'staff' }

export function createAppRouter() {
  const router = createRouter({
    history: createWebHashHistory(),
    scrollBehavior: (to, from, saved) => saved ?? { top: 0 },
    routes: [
      { path: '/', name: 'home', component: HomePage },
      { path: '/quick', name: 'quick', component: QuickPage, meta: customer },
      { path: '/me', name: 'profile', component: ProfilePage, meta: { ...customer, needs: 'started' } },
      { path: '/play', name: 'play', component: PlayPage, meta: { ...customer, needs: 'ready' } },
      { path: '/review', name: 'review', component: ReviewPage, meta: { ...customer, needs: 'ready' } },
      { path: '/track/:id?', name: 'track', component: TrackPage, meta: customer, props: true },
      { path: '/staff', name: 'queue', component: QueuePage, meta: staff },
      { path: '/staff/rules', name: 'policy', component: PolicyPage, meta: staff },
      { path: '/staff/premium', name: 'premium', component: PremiumPage, meta: staff },
      { path: '/staff/case/:id', name: 'case', component: CasePage, meta: { ...staff, needs: 'request' }, props: true },
      { path: '/staff/case/:id/forms', name: 'forms', component: FormsPage, meta: { ...staff, needs: 'record' }, props: true },
      { path: '/:rest(.*)*', redirect: '/' },
    ],
  })
  // ข้ามขั้นตอนไม่ได้: พาไปขั้นที่ยังทำไม่เสร็จแทนการแสดงหน้าว่าง
  router.beforeEach((to) => {
    const draft = useDraft()
    // ต้นแบบยังไม่มี login: เปิดหน้าไหนก็เข้ามุมนั้นเลย ไม่เด้งกลับหน้าแรกให้งง
    if (to.meta.role) useSession().enter(to.meta.role)
    if (to.meta.needs === 'started' && !draft.started) return { name: 'home' }
    if (to.name === 'profile') {
      const q = questionFor(to.query.q, draft.answered, draft.errors)
      if (q !== to.query.q) return { name: 'profile', query: { ...to.query, q }, replace: true }
    }
    if (to.meta.needs === 'ready' && !draft.ready) return draft.started ? { name: 'profile', query: { check: 1 } } : { name: 'home' }
    if (to.meta.needs === 'request' || to.meta.needs === 'record') {
      const r = useRequests().byId(to.params.id)
      if (!r) {
        useToast().show(`ไม่พบคำขอ ${String(to.params.id).slice(0, 30)} ในเครื่องนี้ เลือกคำขอจากคิวแทน`, 'error')
        return { name: 'queue' }
      }
      if (to.meta.needs === 'record' && !r.record) return { name: 'case', params: { id: r.id } }
    }
  })
  slideBetweenPages(router)
  return router
}
