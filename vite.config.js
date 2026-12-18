import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages 배포 시 워크플로가 VITE_BASE 를 /저장소이름/ 으로 넣어 줍니다.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
})