import { nextTick } from 'vue'

// ไปขั้นถัดไป หน้าเลื่อนเข้าจากขวา ย้อนกลับเลื่อนเข้าจากซ้าย ทิศทางช่วยบอกว่าอยู่ตรงไหนของเส้นทาง
const ORDER = ['home', 'quick', 'profile', 'play', 'review', 'track', 'queue', 'premium', 'policy', 'case', 'forms']

/** ใช้ View Transitions ของเบราว์เซอร์ ถ้าไม่มีก็เปลี่ยนหน้าทันที */
export function slideBetweenPages(router) {
  let arrived
  router.beforeResolve((to, from) => {
    if (!document.startViewTransition || document.hidden || !from.name || to.name === from.name) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    document.documentElement.dataset.slide = ORDER.indexOf(to.name) >= ORDER.indexOf(from.name) ? 'next' : 'back'
    return new Promise((go) => {
      setTimeout(go, 250) // เครื่องช้าหรือไม่มีเฟรม: เปลี่ยนหน้าเลย ห้ามให้ปุ่มค้างเพราะแอนิเมชัน
      const t = document.startViewTransition(() => new Promise((done) => { arrived = done; go() }))
      // ถูกข้ามเมื่อผู้ใช้กดเร็ว ไม่ใช่ข้อผิดพลาด
      for (const p of [t.ready, t.finished, t.updateCallbackDone]) p.catch(() => {})
    })
  })
  router.afterEach(async () => { await nextTick(); arrived?.(); arrived = null })
}
