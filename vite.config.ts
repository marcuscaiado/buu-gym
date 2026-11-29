import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    rollupOptions: {
      output: {
        // Keep large, rarely-changing libraries in their own cacheable chunks.
        manualChunks: {
          pixi: ['pixi.js'],
          gsap: ['gsap'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
});
