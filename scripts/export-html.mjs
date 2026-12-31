import { copyFileSync, statSync } from 'node:fs'
const out = 'coop_loan_playground_v3.html'
copyFileSync('dist/index.html', out)
console.log(`${out} (${Math.round(statSync(out).size / 1024)} KB)`)
