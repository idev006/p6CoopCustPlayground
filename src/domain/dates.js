// วันที่ทุกตัวในระบบเป็นข้อความ YYYY-MM-DD (ค.ศ.) แล้วค่อยแปลงเป็น พ.ศ. ตอนแสดงผล
const parse = (s) => {
  const [y, m, d] = String(s).split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
export const toISO = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export function daysBetween(from, to) {
  if (!from || !to) return 0
  const days = Math.round((parse(to) - parse(from)) / 86400000)
  return Number.isFinite(days) ? Math.max(0, days) : 0
}
export const yearBE = (iso) => Number(String(iso).slice(0, 4)) + 543

/** ปีท้ายเลขสัญญา: สัญญาเดือน ต.ค. 69 ในเอกสารใช้ "/ 70" จึงตีความว่าปีบัญชีเริ่ม 1 ต.ค. */
export function fiscalYearBE(iso) {
  return yearBE(iso) + (Number(String(iso).slice(5, 7)) >= 10 ? 1 : 0)
}
