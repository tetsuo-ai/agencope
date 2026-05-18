import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:5179",
      "/health": "http://127.0.0.1:5179"
    }
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["tests/setup.ts"],
    exclude: ["tests/smoke/**", "tests/smoke-raw/**", "tests/visual/**", "node_modules/**", "dist/**"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      reportsDirectory: "coverage",
      include: ["server/**/*.ts", "src/**/*.{ts,tsx}"],
      exclude: [
        "server/acp/AcpTypes.ts",
        "src/main.tsx",
        "src/vite-env.d.ts"
      ],
      thresholds: {
        statements: 100,
        branches: 100,
        functions: 100,
        lines: 100
      }
    }
  }
});
