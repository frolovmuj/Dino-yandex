import { defineConfig } from 'vite';
import playgamaBridge from '@playgama/bridge/vite';

export default defineConfig({
  base: './',
  plugins: [playgamaBridge({ mode: 'local' })],
  server: { port: 5173, strictPort: true },
  build: { target: 'es2020' },
});
