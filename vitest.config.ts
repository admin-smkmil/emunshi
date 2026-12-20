import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: true,
    restoreMocks: true,
    // The hub waits for a minimum splash duration and uses real timers. Hosted
    // Windows runners can be slow under load; allow a full UI flow to finish
    // without changing any assertion or production timing.
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
