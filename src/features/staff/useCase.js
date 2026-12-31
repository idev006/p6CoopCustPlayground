import { computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useRequests } from '../../stores/requests.js'
import { useToast } from '../../ui/useToast.js'

/** คำขอที่เปิดอยู่ ถ้าอีกหน้าต่างล้างข้อมูลไปแล้ว ให้กลับคิวพร้อมบอกเหตุผล ค่าเดิมยังใช้วาดหน้าได้ระหว่างย้าย */
export function useCase(props, usable = (r) => !!r) {
  const requests = useRequests(), router = useRouter(), { show } = useToast()
  const find = () => { const r = requests.byId(props.id); return usable(r) ? r : null }
  let last = find()
  watch(find, (r) => { if (!r) { show('คำขอนี้ถูกล้างจากอีกหน้าต่างแล้ว', 'error'); router.replace('/staff') } })
  return computed(() => (last = find() ?? last))
}
