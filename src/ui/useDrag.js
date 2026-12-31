import { ref } from 'vue'
/**
 * ลากแนวนอนบนกราฟ ใช้ได้ทั้งนิ้วและเมาส์ at(0..1) = ตำแหน่งในกรอบ
 * เริ่มนับเมื่อขยับเกิน 5px นิ้วที่แค่เลื่อนหน้าผ่านกราฟจึงไม่เปลี่ยนแผน (กรอบต้องมี touch-pan-y)
 */
export function useDrag({ at, start, stop, tap = true }) {
  const dragging = ref(false)
  let x0 = null, y0 = 0, dragged = false // เบราว์เซอร์ส่ง click ตามหลังการลาก ต้องไม่นับเป็นแตะใหม่
  const send = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    at(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)))
  }
  const end = () => { x0 = null; if (dragging.value) { dragging.value = false; dragged = true; stop?.() } }
  const on = {
    pointerdown: (e) => { dragged = false; if (e.button === 0) { x0 = e.clientX; y0 = e.clientY } },
    pointermove: (e) => {
      if (x0 === null) return
      if (!dragging.value) {
        const dx = Math.abs(e.clientX - x0), dy = Math.abs(e.clientY - y0)
        if (Math.max(dx, dy) < 5) return
        if (e.pointerType !== 'mouse' && dy > dx) { x0 = null; return } // นิ้วกำลังเลื่อนหน้า แม้เฉียงเล็กน้อย
        dragging.value = true
        e.currentTarget.setPointerCapture(e.pointerId)
        start?.()
      }
      send(e)
    },
    pointerup: end, pointercancel: end,
    // ตอนย้าย capture มาที่กรอบ ลูกข้างในก็ส่ง event นี้ขึ้นมาด้วย ต้องนับเฉพาะของกรอบเอง
    lostpointercapture: (e) => { if (e.target === e.currentTarget) end() },
    // ปล่อยเมาส์นอกกรอบโดยยังไม่เริ่มลาก
    pointerleave: () => { if (!dragging.value) x0 = null },
  }
  if (tap) on.click = (e) => { if (dragged) { dragged = false; return } start?.(); send(e); stop?.() }
  return { dragging, on }
}
