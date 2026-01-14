import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    server: {
        port: 3001,
        proxy: {
            '/upload': {
                target: 'http://localhost:4000',
                changeOrigin: true,
                timeout: 600000, // 10 minutes
                proxyTimeout: 600000
            }
        }
    }
})
