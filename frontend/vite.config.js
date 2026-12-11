import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, transformWithOxc } from 'vite';
import react from '@vitejs/plugin-react';

// Our components are .js files that contain JSX (like Create React App).
// Vite only reads JSX in .jsx by default, so this compiles src/**/*.js as JSX first.
const jsxInJs = {
  name: 'jsx-in-js',
  enforce: 'pre',
  async transform(code, id) {
    if (!/\/src\/.*\.js$/.test(id)) return null;
    return transformWithOxc(code, id, { lang: 'jsx', jsx: { runtime: 'automatic' } });
  },
};

// public/mockServiceWorker.js (the mock API's worker) is only for `npm run dev`. Vite copies everything in public/
// into the build, so this deletes it from the output again: production never serves the mock worker.
const dropMockWorker = () => {
  let outDir;
  return {
    name: 'drop-mock-worker',
    apply: 'build',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir); },
    closeBundle() { rmSync(resolve(outDir, 'mockServiceWorker.js'), { force: true }); },
  };
};

export default defineConfig({
  plugins: [jsxInJs, react(), dropMockWorker()],
  // The dev-server dependency scanner has its own parser; tell it .js may contain JSX too.
  optimizeDeps: { rolldownOptions: { moduleTypes: { '.js': 'jsx' } } },
  // Calls to /api go to the Java backend (backend/, port 8080) when the mock API is off:  npm run dev:api
  server: { port: 5173, proxy: { '/api': 'http://localhost:8080' } },
  test: { environment: 'jsdom', setupFiles: './src/setupTests.js', css: false },
});
