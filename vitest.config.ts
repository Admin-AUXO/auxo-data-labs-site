import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["tests/auxo-score/**/*.test.ts", "tests/pay/**/*.test.ts", "tests/lead/**/*.test.ts"] },
});
