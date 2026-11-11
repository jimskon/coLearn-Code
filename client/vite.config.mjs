import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the API runs on the PORT in server/.env (default 4100);
// the dev server forwards /api there so the browser sees one origin.
const here = path.dirname(fileURLToPath(import.meta.url));
function apiPort() {
  try {
    const env = fs.readFileSync(path.join(here, '..', 'server', '.env'), 'utf8');
    const match = env.match(/^PORT=(\d+)/m);
    if (match) return Number(match[1]);
  } catch {
    /* no server/.env yet */
  }
  return 4100;
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': { target: `http://localhost:${apiPort()}`, changeOrigin: false } },
  },
  build: { outDir: 'dist', sourcemap: false },
});
