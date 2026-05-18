import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:5179",
      "/health": "http://127.0.0.1:5179",
      "/ws": {
        target: "ws://127.0.0.1:5179",
        ws: true
      }
    }
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["tests/setup.ts"],
    exclude: ["tests/smoke/**", "node_modules/**", "dist/**"]
  }
});
