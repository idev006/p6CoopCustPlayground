import { ref } from 'vue'
const toast = ref(null)
/** จำนวนแถบล่างที่แสดงข้อความให้แล้ว ถ้ามี App ไม่ต้องแสดงซ้ำ */
export const toastDocks = ref(0)
let t
export function useToast() {
  const show = (text, tone = 'success') => { toast.value = { text, tone }; clearTimeout(t); t = setTimeout(() => { toast.value = null }, 4000) }
  /** ห่อคำสั่ง async: สำเร็จหรือพลาดก็บอกผู้ใช้เสมอ */
  const attempt = async (job, ok) => {
    try { const r = await job(); if (ok) show(ok); return r ?? true } catch (e) { show(e.message, 'error'); return null }
  }
  return { toast, show, attempt }
}
