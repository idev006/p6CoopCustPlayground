export const COINS = 60

/** แบ่ง 60 เหรียญตามสัดส่วนเงิน กองที่มีเงินได้อย่างน้อย 1 เหรียญเสมอ เศษจากการปัดไปลงกองใหญ่สุด */
export function shareCoins(amounts, total) {
  if (!(total > 0)) return amounts.map(() => 0)
  const n = amounts.map((a) => (a > 0 ? Math.max(1, Math.round((a / total) * COINS)) : 0))
  const big = n.indexOf(Math.max(...n))
  if (n[big]) n[big] += COINS - n.reduce((x, y) => x + y, 0)
  return n
}
