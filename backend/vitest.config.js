import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { globalSetup: "test/setup.js", include: ["test/**/*.test.js"], testTimeout: 20_000 },
});
