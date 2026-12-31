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
  { key: 'interestRate', label: 'ดอกเบี้ยเงินกู้ต่อปี', unit: '%', percent: true, step: 0.25, source: 'excel', note: 'ทุกชีตใช้ PMT(5%/12, …)' },
  { key: 'firstInterest', label: 'ดอกเบี้ยวันรับเงินถึงสิ้นเดือนนั้น', options: [['first', 'รวมในงวดแรก'], ['separate', 'เก็บแยกสิ้นเดือน']], source: 'assumed', note: 'ยังไม่รู้ว่าสหกรณ์เก็บแบบไหน ค่างวดเท่ากันทั้งสองแบบ ต่างที่ตารางผ่อนและงวดสุดท้าย' },
  { key: 'shareRate', label: 'ต้องมีหุ้นอย่างน้อย', unit: '% ของยอดกู้', percent: true, step: 1, source: 'conflict', note: 'ใน Excel พบทั้ง 12% และ 15% ระบบใช้ 15% ตามเคสล่าสุด (ต.ค. 69)' },
  { key: 'insuranceDiscount', label: 'ส่วนลดเบี้ยประกัน', unit: '%', percent: true, zeroOk: true, source: 'excel', note: 'ตารางเบี้ยแบบ 874 และใบเสนอเบี้ยใช้ 20%' },
  { key: 'maxEndAge', label: 'ผ่อนจบอายุไม่เกิน', unit: 'ปี', step: 1, source: 'assumed', note: 'เคสอายุมากสุดใน Excel ผ่อนจบที่ 67 ปี' },
  { key: 'minSalaryLeftPct', label: 'เงินเดือนคงเหลือขั้นต่ำ', unit: '%', step: 1, source: 'assumed', note: 'Excel คำนวณ % ไว้ แต่ไม่ได้บอกเกณฑ์ผ่าน' },
  { key: 'maxYears', label: 'ผ่อนได้นานสุด', unit: 'ปี', step: 1, source: 'assumed', note: 'ตารางเบี้ยประกันรองรับ 2–20 ปี' },
  { key: 'maxLoan', label: 'วงเงินกู้สูงสุด', unit: 'บาท', step: 50000, source: 'assumed', note: 'เคสสูงสุดใน Excel คือ 2,400,000 บาท' },
]
