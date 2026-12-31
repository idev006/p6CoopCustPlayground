"""ดึงอัตราเบี้ย (ก่อนลด ต่อทุน 1,000 บาท) จาก doc/ตารางเบี้ย.xlsx ไปเป็น src/domain/premiumRates.js
ใช้เมื่อได้ตารางใหม่: python scripts/extract_premium_rates.py"""
import json, re, sys
import openpyxl
wb = openpyxl.load_workbook('doc/ตารางเบี้ย.xlsx')

def read(name, pattern):
    ws = wb[name]
    terms = [ws.cell(6, c).value for c in range(3, 22)]
    assert terms == list(range(2, 21)), terms
    out = {}
    for r in range(7, 53):
        row = []
        for c in range(3, 22):
            v = ws.cell(r, c).value
            if v in (None, '', '-'):
                row.append(None); continue
            m = re.match(pattern, str(v))
            assert m, (name, r, c, v)
            row.append(float(m.group(1)))
        while row and row[-1] is None: row.pop()
        assert None not in row, (name, r)
        out[ws.cell(r, 2).value] = row
    assert list(out) == list(range(25, 71))
    return out

rates = {}
for key, th in (('male', 'ชาย'), ('female', 'หญิง')):
    rates[key] = read(f'อัตราเดิม_{th}', r'=ROUND\(([\d.]+)\*')
    disc = read(f'เพศ{th}_ลด20%', r'=IF\(ROUND\(MOD\(([\d.]+)\*')
    bad = [(a, i + 2) for a in rates[key] for i, x in enumerate(rates[key][a]) if disc[a][i:i + 1] != [x]]
    print(key, 'cells', sum(map(len, rates[key].values())), 'mismatch with discounted sheet:', bad)
    print('  max term by age:', {a: len(v) + 1 for a, v in rates[key].items() if len(v) < 19})
    print('  not increasing by term:', [(a, i + 3) for a, v in rates[key].items() for i in range(len(v) - 1) if v[i + 1] <= v[i]])
    print('  not increasing by age:', [(a, i + 2) for a in range(26, 71) for i in range(len(rates[key][a])) if rates[key][a][i] < rates[key][a - 1][i]][:20])
lines = ['// สร้างจาก doc/ตารางเบี้ย.xlsx ด้วย scripts/extract_premium_rates.py ห้ามแก้มือ',
         '// อัตราก่อนลด ต่อทุน 1,000 บาท: RATES[เพศ][อายุ][ปี - 2]', 'export const RATES = {']
for k, t in rates.items():
    lines.append(f'  {k}: {{')
    lines += [f'    {a}: {json.dumps(v)},' for a, v in t.items()]
    lines.append('  },')
open('src/domain/premiumRates.js', 'w', encoding='utf-8', newline='\n').write('\n'.join(lines + ['}', '']))
