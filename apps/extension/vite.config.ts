import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

const rootDir = path.resolve(__dirname, '../..');

export default defineConfig({
  root: __dirname,
  publicDir: path.resolve(__dirname, 'public'),
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'copy-extension-manifest',
      closeBundle() {
        const outDir = path.resolve(rootDir, 'dist-extension');
        const manifestSrc = path.resolve(__dirname, 'manifest.json');
        if (fs.existsSync(outDir) && fs.existsSync(manifestSrc)) {
          fs.copyFileSync(manifestSrc, path.join(outDir, 'manifest.json'));
        }
      },
    },
  ],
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
    outDir: path.resolve(rootDir, 'dist-extension'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: path.resolve(__dirname, 'popup.html'),
        sidepanel: path.resolve(__dirname, 'sidepanel.html'),
        background: path.resolve(__dirname, 'src/background.ts'),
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
