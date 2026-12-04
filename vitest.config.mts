import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

// Node 25+ ships its own (experimental) global `localStorage`, which is
// undefined unless `--localstorage-file` is given and shadows jsdom's working
// one. Turn it off in the test workers so tests use jsdom's Storage.
const nodeMajor = Number(process.versions.node.split(".")[0]);
const execArgv = nodeMajor >= 22 ? ["--no-experimental-webstorage"] : [];

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/unit/**/*.test.{ts,tsx}", "tests/components/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    execArgv,
    coverage: { include: ["src/**"], exclude: ["src/components/ui/**"] },
  },
});
