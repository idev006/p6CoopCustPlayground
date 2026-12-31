import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// ผลลัพธ์คือ HTML ไฟล์เดียว ดับเบิลคลิกเปิดได้ ไม่ต้องต่ออินเทอร์เน็ต
export default defineConfig({
  plugins: [vue(), tailwindcss(), viteSingleFile()],
  build: { chunkSizeWarningLimit: 3000 },
  test: { include: ['tests/**/*.test.js'] },
})
