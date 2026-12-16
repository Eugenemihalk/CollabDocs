import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (
            /node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(
              id,
            )
          )
            return 'react';
          if (/node_modules\/(prosemirror-|@tiptap\/(core|pm)\/)/.test(id))
            return 'editor-core';
          if (
            id.includes('/@tiptap/extension-') ||
            id.includes('/@tiptap/starter-kit/')
          )
            return 'editor-extensions';
          if (
            /node_modules\/(yjs|y-|lib0|@hocuspocus|@tiptap\/y-tiptap)/.test(id)
          )
            return 'collaboration';
          if (id.includes('/zod/')) return 'validation';
          if (id.includes('/@radix-ui/')) return 'dialogs';
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
      '/collaboration': { target: 'ws://localhost:1234', ws: true },
      '/socket.io': { target: 'http://localhost:4000', ws: true },
    },
  },
});
