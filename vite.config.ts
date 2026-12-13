import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        '@bookmarks/shared': path.resolve(__dirname, 'packages/shared/src/index.ts'),
        '@bookmarks/validation': path.resolve(__dirname, 'packages/validation/src/index.ts'),
        '@bookmarks/firebase': path.resolve(__dirname, 'packages/firebase/src/index.ts'),
        '@bookmarks/bookmarks': path.resolve(__dirname, 'packages/bookmarks/src/index.ts'),
        '@bookmarks/sync': path.resolve(__dirname, 'packages/sync/src/index.ts'),
        '@bookmarks/drive-backup': path.resolve(__dirname, 'packages/drive-backup/src/index.ts'),
        '@bookmarks/web': path.resolve(__dirname, 'apps/web/src'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
