import { defineConfig } from "vitest/config";

// On its own, so tests don't load the Cloudflare and Next plugins from vite.config.ts.
export default defineConfig({ test: { include: ["lib/**/*.test.ts"] } });
