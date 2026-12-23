import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function precacheManifestPlugin(): Plugin {
  const collectFiles = (dir: string, rootDir: string, acc: string[]): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        collectFiles(fullPath, rootDir, acc);
        continue;
      }
      if (!entry.isFile()) continue;
      const rel = path.relative(rootDir, fullPath).split(path.sep).join('/');
      if (rel === 'sw.js' || rel === 'precache-manifest.json' || rel.endsWith('.map')) continue;
      const url = `./${rel}`;
      if (url.includes('://') || url.startsWith('//')) continue;
      acc.push(url);
    }
  };

  return {
    name: 'otogaku-precache-manifest',
    apply: 'build',
    writeBundle(options) {
      const outDir = options.dir ? path.resolve(options.dir) : path.resolve('dist');
      if (!fs.existsSync(outDir)) return;
      const files: string[] = [];
      collectFiles(outDir, outDir, files);
      const manifest = ['./', ...Array.from(new Set(files)).sort()];
      const manifestJson = `${JSON.stringify(manifest, null, 2)}\n`;
      fs.writeFileSync(path.join(outDir, 'precache-manifest.json'), manifestJson, 'utf-8');

      // Stamp dist/sw.js with a content-derived revision hash covering all precached assets
      // (including unversioned index.html, manifest.webmanifest, and icons) so any change
      // forces a Service Worker update and atomically precaches the new asset graph.
      const hasher = crypto.createHash('sha256');
      hasher.update(manifestJson);
      for (const relUrl of manifest) {
        if (relUrl === './') continue;
        const filePath = path.join(outDir, relUrl.slice(2));
        if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          hasher.update(relUrl);
          hasher.update(fs.readFileSync(filePath));
        }
      }
      const revision = hasher.digest('hex').slice(0, 10);
      const swPath = path.join(outDir, 'sw.js');
      if (fs.existsSync(swPath)) {
        const swSource = fs.readFileSync(swPath, 'utf-8');
        const stamped = swSource.replace('__OTOGAKU_CACHE_VERSION__', `otogaku-static-v7-${revision}`);
        fs.writeFileSync(swPath, stamped, 'utf-8');
      }
    },
  };
}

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
  plugins: [react(), tailwindcss(), precacheManifestPlugin()],
});
