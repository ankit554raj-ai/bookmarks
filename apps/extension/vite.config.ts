import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, type Plugin } from 'vite';

const extDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(extDir, '../..');
const outDir = path.resolve(rootDir, 'dist-extension');
const publicDir = path.resolve(extDir, 'public');
const manifestSrc = path.resolve(extDir, 'manifest.json');

function extensionManifestPlugin(): Plugin {
  return {
    name: 'extension-manifest-and-verify',
    apply: 'build',
    generateBundle() {
      if (!fs.existsSync(manifestSrc)) {
        this.error(`Missing extension manifest at ${manifestSrc}`);
      }
      const raw = fs.readFileSync(manifestSrc, 'utf-8');
      JSON.parse(raw); // Validate JSON before emitting
      this.emitFile({
        type: 'asset',
        fileName: 'manifest.json',
        source: raw,
      });
    },
    closeBundle() {
      const requiredFiles = [
        'manifest.json',
        'popup.html',
        'sidepanel.html',
        'background.js',
        'icons/icon-16.png',
        'icons/icon-48.png',
        'icons/icon-128.png',
      ];
      const missing = requiredFiles.filter((rel) => !fs.existsSync(path.join(outDir, rel)));
      if (missing.length > 0) {
        throw new Error(
          `Chrome extension build incomplete in ${outDir}. Missing: ${missing.join(', ')}`
        );
      }
    },
  };
}

export default defineConfig({
  root: extDir,
  base: './',
  publicDir,
  plugins: [react(), tailwindcss(), extensionManifestPlugin()],
  resolve: {
    alias: {
      '@bookmarks/shared': path.resolve(rootDir, 'packages/shared/src/index.ts'),
      '@bookmarks/validation': path.resolve(rootDir, 'packages/validation/src/index.ts'),
      '@bookmarks/firebase': path.resolve(rootDir, 'packages/firebase/src/index.ts'),
      '@bookmarks/bookmarks': path.resolve(rootDir, 'packages/bookmarks/src/index.ts'),
      '@bookmarks/sync': path.resolve(rootDir, 'packages/sync/src/index.ts'),
      '@bookmarks/drive-backup': path.resolve(rootDir, 'packages/drive-backup/src/index.ts'),
    },
  },
  build: {
    outDir,
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: path.resolve(extDir, 'popup.html'),
        sidepanel: path.resolve(extDir, 'sidepanel.html'),
        background: path.resolve(extDir, 'src/background.ts'),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          if (chunkInfo.name === 'background') return 'background.js';
          return 'assets/[name]-[hash].js';
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
