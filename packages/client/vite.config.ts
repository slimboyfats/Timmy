import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative asset paths so the build works from any static host or folder.
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 4096 },
});
