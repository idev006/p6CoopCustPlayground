// ระเบียบที่ "เปลี่ยนได้" อยู่ที่นี่ที่เดียว ห้ามเขียนตัวเลขเหล่านี้ไว้ในหน้าจอ
export const DEFAULT_POLICY = Object.freeze({
  interestRate: 0.05,
  shareRate: 0.15,
  roundStep: 100,
  dayBasis: 365,
  firstInterest: 'first', // first = รวมในงวดแรก, separate = เก็บแยกสิ้นเดือนที่รับเงิน
  maxEndAge: 67,
  minSalaryLeftPct: 20,
  minYears: 2,
  maxYears: 20,
  insuranceDiscount: 0.2,
  minLoan: 50000,
  maxLoan: 4000000,
})

// source: 'excel' = พบในไฟล์จริง, 'assumed' = ยังไม่พบหลักฐาน ต้องให้สหกรณ์ยืนยัน
export const POLICY_FIELDS = [
  { key: 'interestRate', label: 'ดอกเบี้ยเงินกู้ต่อปี', unit: '%', percent: true, step: 0.25, source: 'excel', note: 'อัตราตามใบคำนวณของสหกรณ์ คิดดอกเบี้ยเป็นรายวัน' },
  { key: 'firstInterest', label: 'ดอกเบี้ยวันรับเงินถึงสิ้นเดือนนั้น', options: [['first', 'รวมในงวดแรก'], ['separate', 'เก็บแยกสิ้นเดือน']], source: 'assumed', note: 'ค่างวดเท่ากันทั้งสองแบบ ต่างที่ตารางผ่อนและงวดสุดท้าย' },
  { key: 'shareRate', label: 'ต้องมีหุ้นอย่างน้อย', unit: '% ของยอดกู้', percent: true, step: 1, source: 'conflict', note: 'เอกสารสหกรณ์มีทั้ง 12% และ 15% ใช้ 15% ไปก่อน' },
  { key: 'insuranceDiscount', label: 'ส่วนลดเบี้ยประกัน', unit: '%', percent: true, zeroOk: true, source: 'excel', note: 'ตามใบเสนอเบี้ยประกันแบบ 874' },
  { key: 'maxEndAge', label: 'ผ่อนจบอายุไม่เกิน', unit: 'ปี', step: 1, source: 'assumed', note: 'ผ่อนจบหลังอายุนี้ ลูกค้าจะเห็นว่าไม่ผ่านเกณฑ์' },
  { key: 'minSalaryLeftPct', label: 'เงินเดือนคงเหลือขั้นต่ำ', unit: '%', step: 1, source: 'assumed', note: 'เหลือในสลิปน้อยกว่านี้ ลูกค้าจะเห็นว่าไม่ผ่านเกณฑ์' },
  { key: 'maxYears', label: 'ผ่อนได้นานสุด', unit: 'ปี', step: 1, source: 'assumed', note: 'ตารางเบี้ยประกันรองรับ 2–20 ปี' },
  { key: 'maxLoan', label: 'วงเงินกู้สูงสุด', unit: 'บาท', step: 50000, source: 'assumed', note: 'ลูกค้ากรอกเกินนี้ไม่ได้' },
]
