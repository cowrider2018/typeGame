import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Windows 上預設 threads 池偶發 collection 失敗，改用 forks 較穩定。
    pool: "forks",
    include: ["tests/**/*.test.ts"],
  },
});
