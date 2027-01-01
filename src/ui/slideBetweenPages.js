import { nextTick } from 'vue'

// ไปขั้นถัดไป หน้าเลื่อนเข้าจากขวา ย้อนกลับเลื่อนเข้าจากซ้าย ทิศทางช่วยบอกว่าอยู่ตรงไหนของเส้นทาง
const ORDER = ['home', 'quick', 'profile', 'play', 'review', 'track', 'queue', 'premium', 'policy', 'case', 'forms']

/** ใช้ View Transitions ของเบราว์เซอร์ ถ้าไม่มีก็เปลี่ยนหน้าทันที */
export function slideBetweenPages(router) {
  let arrived, slide = null, shown = false
  router.beforeResolve((to, from) => {
    if (!document.startViewTransition || document.hidden || !from.name || to.name === from.name) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    document.documentElement.dataset.slide = ORDER.indexOf(to.name) >= ORDER.indexOf(from.name) ? 'next' : 'back'
    shown = false
    return new Promise((go) => {
      setTimeout(go, 250) // เครื่องช้าหรือไม่มีเฟรม: เปลี่ยนหน้าเลย ห้ามให้ปุ่มค้างเพราะแอนิเมชัน
      const t = document.startViewTransition(() => new Promise((done) => { arrived = done; go() }))
      slide = t
      t.finished.catch(() => {}).then(() => { if (slide === t) slide = null })
      // ถูกข้ามเมื่อผู้ใช้กดเร็ว ไม่ใช่ข้อผิดพลาด
      for (const p of [t.ready, t.finished, t.updateCallbackDone]) p.catch(() => {})
    })
  })
  router.afterEach(async () => { await nextTick(); shown = true; arrived?.(); arrived = null })
  // ระหว่างเลื่อนหน้า ภาพแอนิเมชันบังปุ่มไว้ การแตะจึงหายเงียบ: แตะเมื่อไรให้จบแอนิเมชันแล้วส่งการแตะต่อไปที่ปุ่มซึ่งเห็นอยู่
  // หน้าใหม่ยังไม่ขึ้น (shown = false) ไม่ส่งต่อ กันปุ่มของหน้าเดิมทำงานซ้ำ เช่น ส่งคำขอสองใบ
  addEventListener('pointerdown', () => slide?.skipTransition(), true)
  addEventListener('click', (e) => {
    if (!shown || !e.isTrusted || e.target !== document.documentElement) return
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('button, a, label, input, select, textarea, summary, [role=button]')
    if (!el) return
    e.stopPropagation()
    el.focus({ preventScroll: true })
    el.click()
  }, true)
}
