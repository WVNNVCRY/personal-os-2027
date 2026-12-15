import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const base = process.env.VITE_BASE_PATH || '/';
if (!base.startsWith('/') || !base.endsWith('/')) {
  throw new Error('VITE_BASE_PATH must start and end with /');
}

export default defineConfig({
  base,
  cacheDir:
    process.env.PW_DEV_SERVER === '1'
      ? 'node_modules/.vite-tests'
      : 'node_modules/.vite',
  plugins: [
    react(),
    {
      name: 'offline-build',
      apply: 'build',
      enforce: 'post',
      generateBundle(_, bundle) {
        const assets = Object.keys(bundle).filter((name) =>
          /\.(js|css)$/.test(name),
        );
        const version = createHash('sha256')
          .update(assets.sort().join('|'))
          .digest('hex')
          .slice(0, 12);
        const source = readFileSync(
          new URL('./src/service-worker.template.js', import.meta.url),
          'utf8',
        )
          .replace('__CACHE_PREFIX__', JSON.stringify(`personal-os:${base}:`))
          .replace('__BUILD_VERSION__', JSON.stringify(version))
          .replace(
            '__PRECACHE__',
            JSON.stringify([
              './',
              './index.html',
              ...assets.map((name) => `./${name}`),
            ]),
          );
        this.emitFile({ type: 'asset', fileName: 'sw.js', source });
        this.emitFile({ type: 'asset', fileName: '.nojekyll', source: '' });
      },
    },
  ],
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
});
