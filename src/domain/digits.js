/** ๐-๙ เป็น 0-9 แป้นพิมพ์ไทยบางรุ่นให้เลขไทย */
export const arabicDigits = (s) => String(s ?? '').replace(/[๐-๙]/g, (c) => c.charCodeAt(0) - 0x0e50)
