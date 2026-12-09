import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const backendProxy = {
  target: "http://127.0.0.1:8000",
  changeOrigin: true,
};

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        ...backendProxy,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
      "/research": backendProxy,
      "/jobs": backendProxy,
      "/outreach": backendProxy,
      "/crm": backendProxy,
      "/integrations": backendProxy,
      "/health": "http://127.0.0.1:8000",
    },
  },
});
