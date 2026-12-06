import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// The React app talks only to the ParcelFlow API Gateway (port 8090).
// In development, requests to /api and /actuator are proxied to the gateway,
// so the browser never makes a cross-origin call (no CORS issue at all).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_PROXY_TARGET || 'http://localhost:8090';

  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': { target, changeOrigin: true },
        '/actuator': { target, changeOrigin: true },
      },
    },
    preview: {
      port: 4173,
      proxy: {
        '/api': { target, changeOrigin: true },
        '/actuator': { target, changeOrigin: true },
      },
    },
  };
});
