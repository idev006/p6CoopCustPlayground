import { useDraft } from '../../stores/draft.js'
import { useToast } from '../../ui/useToast.js'

/** เก็บแผนแล้วบอกผลเป็นคำเดียวกันทุกปุ่ม */
export function useKeepPlan() {
  const draft = useDraft()
  const { show } = useToast()
  return () => {
    const { label, status } = draft.keepPlan()
    if (status === 'full') show('เก็บครบ 3 แผนแล้ว ลบแผนที่ไม่ใช้ในแท็บเทียบแผนก่อน', 'error')
    else show(status === 'same' ? `เหมือนแผน ${label} ที่เก็บไว้แล้ว` : `เก็บเป็นแผน ${label} แล้ว ดูได้ที่แท็บเทียบแผน`)
  }
}
