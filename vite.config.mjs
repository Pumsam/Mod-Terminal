import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' file: data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-src 'none'",
  "worker-src 'none'",
  "media-src 'none'",
].join('; ');

function productionCsp() {
  return {
    name: 'mod-terminal-production-csp',
    apply: 'build',
    transformIndexHtml(html) {
      const replacement = `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`;
      return /<meta http-equiv="Content-Security-Policy"[^>]*\/?>/.test(html)
        ? html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*\/?>/, replacement)
        : html.replace('<head>', `<head>\n    ${replacement}`);
    },
  };
}

export default defineConfig({
  plugins: [react(), productionCsp()],
  base: './',
  build: {
    outDir: 'app-dist',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1500,
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
