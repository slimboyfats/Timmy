import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative asset paths so the build works from any static host or folder.
  base: './',
  // Older iPads keep older Safari: lower the syntax so it parses there.
  build: { target: ['es2020', 'safari14'], chunkSizeWarningLimit: 4096 },
});
