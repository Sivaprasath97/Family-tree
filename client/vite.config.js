import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// API port: 5000 by default; set API_PORT if 5000 is taken by another app
const apiPort = process.env.API_PORT || 5000;

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true, // also listen on your Wi-Fi IP so you can open it on your phone
    proxy: { '/api': `http://localhost:${apiPort}` },
  },
});
