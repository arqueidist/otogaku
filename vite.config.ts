import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/vexflow/')) {
            if (id.endsWith('_glyphs.js')) return id.includes('bravura') ? 'bravura' : 'notation-fonts';
            return 'vexflow';
          }
          if (/\/node_modules\/(tone|standardized-audio-context)\//.test(id)) return 'tone';
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react-vendor';
          if (id.includes('/src/data/')) return 'course-data';
        },
      },
    },
  },
  plugins: [react(), tailwindcss()],
});
