// แปลงผลคำนวณเป็น "เงินกู้ก้อนนี้ไปไหนบ้าง" ใช้ร่วมกันทั้งฉาก 3D และรายการตัวเลข
export const flowOf = (r) => [
  { id: 'debts', icon: 'receipt', label: 'ปิดหนี้เดิม', amount: r.ownPayoff + r.externalPayoff, color: 'var(--coin-debts)', hex: 0xff7d6e },
  { id: 'shares', icon: 'building', label: 'ซื้อหุ้นเพิ่ม', amount: r.sharesToBuy, color: 'var(--coin-shares)', hex: 0x9d99f5 },
  { id: 'premium', icon: 'umbrella', label: 'ประกันชีวิต', amount: r.premium, color: 'var(--coin-premium)', hex: 0x55c9bd },
  { id: 'pocket', icon: 'wallet', label: 'เข้ากระเป๋า', amount: r.netCash, color: 'var(--coin-pocket)', hex: 0xffcb3d },
]
