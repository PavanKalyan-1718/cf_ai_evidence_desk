import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.test.jsonc" },
      // Local development secrets must never override the synthetic test identity.
      miniflare: {
        bindings: { APP_TOKEN: "test-only-reviewer-token-not-a-secret" },
      },
    }),
  ],
  test: {
    fileParallelism: false,
    include: ["tests/runtime.test.ts", "tests/regressions.test.ts"],
  },
});
