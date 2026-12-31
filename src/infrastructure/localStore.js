// Adapter: จำลองฐานข้อมูลด้วย localStorage ทุกเมธอดเป็น async เหมือนเรียก API จริง
const PREFIX = 'p6coop.v3.'
const wait = (ms = 120) => new Promise((r) => setTimeout(r, ms))
export const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v)

/** valid = รูปข้อมูลที่ยอมรับ อ่านไม่ออกหรือผิดรูปถือว่าว่าง แต่เก็บของเดิมไว้ที่ชื่อ .damaged ก่อนเขียนทับ */
export function createCollection(name, valid = isObject) {
  const key = PREFIX + name
  const read = () => {
    try { const v = JSON.parse(localStorage.getItem(key)); return valid(v) ? v : null } catch { return null }
  }
  const write = (value) => {
    const raw = localStorage.getItem(key)
    if (raw && raw !== 'null' && read() == null) localStorage.setItem(`${key}.damaged`, raw)
    localStorage.setItem(key, JSON.stringify(value))
    return value
  }
  return {
    async load() { await wait(); return read() },
    async save(value) { await wait(); return write(value) },
    /** อ่าน แก้ เขียน ในจังหวะเดียว แท็บอื่นแทรกกลางไม่ได้ */
    async update(fn) { await wait(); return write(fn(read())) },
    async clear() { localStorage.removeItem(key); localStorage.removeItem(`${key}.damaged`) },
    /** แท็บอื่นแก้ข้อมูล = เหมือนได้รับ event จาก server */
    subscribe(fn) {
      const h = (e) => { if (e.key === key || e.key === null) fn() }
      window.addEventListener('storage', h)
      return () => window.removeEventListener('storage', h)
    },
  }
}
