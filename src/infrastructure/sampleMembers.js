// บุคคลสมมติทั้งหมด ห้ามใส่ข้อมูลสมาชิกจริงในไฟล์นี้
export const sampleMembers = (lastPaidDate) => [
  {
    id: 'many-debts', title: 'มีหนี้หลายที่', summary: 'หนี้สหกรณ์อื่นและบัตร รวมค่างวด 30,700 บาทต่อเดือน', goal: 'lighter', amount: 1700000, years: 10,
    member: { name: 'ร.ต.ต.ตัวอย่าง รวมหนี้', phone: '0800000001', gender: 'male', memberNo: 'T-001', unit: 'สภ.ตัวอย่าง', birthYear: 2521, salary: 48200, shares: 24000, monthlyShare: 500, otherDeductions: 2850, deductions: { tax: 650, gpf: 1200, funeral: 600, other: 400 }, existingInsurance: 0, guarantor1: 'ร.ต.อ.สมมติ หนึ่ง', guarantor2: 'ด.ต.สมมติ สอง' },
    debts: [
      { id: 'd1', type: 'other_coop', lender: 'สหกรณ์ออมทรัพย์ตัวอย่าง', balance: 1650000, shareOffset: 420000, monthly: 26500, close: true },
      { id: 'd2', type: 'institution', lender: 'บัตรเครดิตตัวอย่าง', balance: 85000, monthly: 4200, close: true },
    ],
  },
  {
    id: 'refinance', title: 'มีสัญญาเดิมกับ สอ.ภ.6', summary: 'อยากได้เงินก้อนเพิ่ม โดยปิดสัญญาเก่าแล้วทำใหม่', goal: 'cash', wantCash: 100000, amount: 350000, years: 15,
    member: { name: 'ส.ต.ท.หญิงตัวอย่าง ต่อสัญญา', phone: '0800000002', gender: 'female', memberNo: 'T-002', unit: 'บก.ตัวอย่าง', birthYear: 2538, salary: 17600, shares: 25200, monthlyShare: 300, otherDeductions: 1580, existingInsurance: 180000, guarantor1: 'ส.ต.อ.สมมติ สาม', guarantor2: '' },
    debts: [{ id: 'd1', type: 'own_ordinary', lender: '', balance: 194000, monthly: 3000, lastPaidDate, close: true }],
  },
]
export const emptyMember = () => ({ name: '', phone: '', gender: null, memberNo: '', unit: '', birthYear: null, salary: null, shares: 0, monthlyShare: 300, otherDeductions: 0, deductions: null, existingInsurance: 0, guarantor1: '', guarantor2: '' })
