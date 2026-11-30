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

export default defineConfig({
  plugins: [jsxInJs, react()],
  // The dev-server dependency scanner has its own parser; tell it .js may contain JSX too.
  optimizeDeps: { rolldownOptions: { moduleTypes: { '.js': 'jsx' } } },
  // Calls to /api go to the Java backend (backend/, port 8080) when the mock API is off:  npm run dev:api
  server: { port: 5173, proxy: { '/api': 'http://localhost:8080' } },
  test: { environment: 'jsdom', setupFiles: './src/setupTests.js', css: false },
});
