import { defineStore } from 'pinia'
import { ref } from 'vue'

// sessionStorage แยกตามแท็บ: เปิดลูกค้าแท็บหนึ่ง เจ้าหน้าที่อีกแท็บหนึ่งพร้อมกันได้
export const useSession = defineStore('session', () => {
  const role = ref(sessionStorage.getItem('p6coop.role') || '')
  const staffName = ref(sessionStorage.getItem('p6coop.staff') || 'เจ้าหน้าที่ ทดลอง')
  const theme = ref(localStorage.getItem('p6coop.theme') || 'coop')
  document.documentElement.dataset.theme = theme.value

  function enter(next) { role.value = next; sessionStorage.setItem('p6coop.role', next) }
  function setStaffName(name) { staffName.value = name; sessionStorage.setItem('p6coop.staff', name) }
  function toggleTheme() {
    theme.value = theme.value === 'coop' ? 'coopnight' : 'coop'
    document.documentElement.dataset.theme = theme.value
    localStorage.setItem('p6coop.theme', theme.value)
  }
  return { role, staffName, theme, enter, setStaffName, toggleTheme }
})
