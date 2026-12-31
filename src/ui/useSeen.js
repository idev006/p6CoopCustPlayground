import { onBeforeUnmount, ref, watch } from 'vue'
/**
 * จริงเมื่อเลื่อนมาเห็นครั้งแรก กราฟจึงโตขึ้นตอนที่ลูกค้ามองอยู่
 * กราฟอาจโผล่ทีหลังหน้า (ตอนเปิดยังคำนวณไม่ได้) จึงเริ่มเฝ้าเมื่อมีตัวกราฟจริง
 * มีตัวเช็กตำแหน่งสำรอง เพราะถ้าสัญญาณของเบราว์เซอร์ไม่มา กราฟจะว่างเปล่า
 */
export function useSeen(el) {
  const seen = ref(false)
  let io, timer
  const stop = () => { io?.disconnect(); clearInterval(timer) }
  const show = () => { seen.value = true; stop() }
  watch(el, (node) => {
    stop()
    if (!node || seen.value) return
    io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) show() }, { threshold: 0.25 })
    io.observe(node)
    timer = setInterval(() => {
      const r = node.getBoundingClientRect()
      if (r.height && r.top + r.height * 0.25 < innerHeight && r.bottom > 0) show()
    }, 500)
  }, { flush: 'post' })
  onBeforeUnmount(stop)
  return seen
}
