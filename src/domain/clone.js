/** ใช้ JSON เพราะข้อมูลในระบบเป็น plain data ทั้งหมด และ structuredClone รับ Proxy ของ Vue ไม่ได้ */
export const clone = (x) => JSON.parse(JSON.stringify(x))
