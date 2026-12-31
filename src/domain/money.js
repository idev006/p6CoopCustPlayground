// ชั้น Domain: ฟังก์ชันบริสุทธิ์ ไม่รู้จัก Vue, localStorage หรือ API ใด ๆ
/** เทียบเท่า ROUND(x,2) ใน Excel: ครึ่งสตางค์ปัดออกจากศูนย์เสมอ แม้เลขทศนิยมของเครื่องจะเก็บ 0.145 เป็น 0.14499… */
export const round2 = (n) => {
  const x = Number(n) || 0
  return (Math.sign(x) * Math.round(Math.abs(x) * 100 * (1 + 1e-14))) / 100
}
export const nn = (n) => Math.max(0, Number(n) || 0)
export const sum = (list, pick = (x) => x) => round2(list.reduce((t, x) => t + (Number(pick(x)) || 0), 0))

/** เทียบเท่า ROUNDUP(x,-2) ใน Excel เมื่อ step = 100 */
export const roundUpTo = (n, step = 100) => (n <= 0 ? 0 : Math.ceil(n / step - 1e-9) * step)

/** เทียบเท่า -PMT(rate/12, months, principal) */
export function pmt(annualRate, months, principal) {
  if (months <= 0 || principal <= 0) return 0
  const r = annualRate / 12
  return r === 0 ? principal / months : (principal * r) / (1 - (1 + r) ** -months)
}
