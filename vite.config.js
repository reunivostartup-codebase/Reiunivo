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
  // Socket.IO chat server (npm run server) is reached through the same origin in dev.
  server: { port: 5173, proxy: { '/socket.io': { target: 'http://localhost:3001', ws: true } } },
  test: { environment: 'jsdom', setupFiles: './src/setupTests.js', css: false },
});
