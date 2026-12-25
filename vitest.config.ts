import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@config\//, replacement: at("./config/") },
      { find: /^@\//, replacement: at("./src/") },
      // `server-only` throws outside the Next bundler; tests run server code directly.
      { find: "server-only", replacement: at("./tests/helpers/empty.ts") },
    ],
  },
  test: { include: ["tests/**/*.test.ts"], environment: "node" },
});
