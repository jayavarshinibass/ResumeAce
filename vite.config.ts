import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' -> relative asset paths, so the build works inside the
// Android app (Capacitor) and on any static host.
export default defineConfig({
  base: './',
  plugins: [react()],
})
