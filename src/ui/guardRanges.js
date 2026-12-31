/**
 * แถบเลื่อนกว้างเต็มจอ นิ้วที่ตั้งใจเลื่อนหน้าจึงโดนบ่อย และเบราว์เซอร์ให้ค่ากระโดดตั้งแต่แตะ
 * เมื่อรู้ว่าเป็นการเลื่อนหน้า (แนวตั้งมากกว่าแนวนอน หรือเบราว์เซอร์ยกเลิกการแตะ) คืนค่าก่อนแตะ
 */
export function guardRanges(root = document) {
  let held = null
  const restore = () => {
    if (!held) return
    const { el, value } = held
    held.scrolling = true
    if (el.value === value) return
    el.value = value
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }
  root.addEventListener('touchstart', (e) => {
    const el = e.target.closest?.('input[type=range]')
    held = el ? { el, value: el.value, x: e.touches[0].clientX, y: e.touches[0].clientY, decided: false, scrolling: false } : null
  }, { capture: true, passive: true })
  root.addEventListener('touchmove', (e) => {
    if (!held || held.decided) return
    const dx = Math.abs(e.touches[0].clientX - held.x), dy = Math.abs(e.touches[0].clientY - held.y)
    if (Math.max(dx, dy) < 5) return
    held.decided = true
    if (dy > dx) restore()
  }, { capture: true, passive: true })
  root.addEventListener('touchcancel', () => { restore(); held = null }, { capture: true })
  root.addEventListener('touchend', () => { if (held?.scrolling) restore(); held = null }, { capture: true })
  // ค่าที่แถบส่งมาหลังรู้แล้วว่าเป็นการเลื่อนหน้า ไม่ให้ถึงแผน
  root.addEventListener('input', (e) => {
    if (held?.scrolling && e.target === held.el && held.el.value !== held.value) { e.stopImmediatePropagation(); held.el.value = held.value }
  }, { capture: true })
}
