import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // `npm run dev` forwards /api to a backend on your machine, the same way Nginx does in the container.
  server: {
    port: 3000,
    proxy: { '/api': process.env.BACKEND_URL || 'http://localhost:5000' },
  },
  preview: {
    port: 4173,
    proxy: { '/api': process.env.BACKEND_URL || 'http://localhost:5000' },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    coverage: { reporter: ['text', 'lcov'], include: ['src/**/*.{js,jsx}'], exclude: ['src/main.jsx', 'src/test/**'] },
  },
});
