// Adapter: จำลองฐานข้อมูลด้วย localStorage ทุกเมธอดเป็น async เหมือนเรียก API จริง
const PREFIX = 'p6coop.v3.'
const wait = (ms = 120) => new Promise((r) => setTimeout(r, ms))

export function createCollection(name) {
  const key = PREFIX + name
  const read = () => {
    try { return JSON.parse(localStorage.getItem(key)) ?? null } catch { return null }
  }
  return {
    async load() { await wait(); return read() },
    async save(value) { await wait(); localStorage.setItem(key, JSON.stringify(value)); return value },
    async clear() { localStorage.removeItem(key) },
    /** แท็บอื่นแก้ข้อมูล = เหมือนได้รับ event จาก server */
    subscribe(fn) {
      const h = (e) => { if (e.key === key || e.key === null) fn() }
      window.addEventListener('storage', h)
      return () => window.removeEventListener('storage', h)
    },
  }
}
