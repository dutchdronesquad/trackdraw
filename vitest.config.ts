import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@lang": path.resolve(import.meta.dirname, "lang"),
      // These packages publish separate CJS/ESM entries. Use ESM consistently
      // with the application and Three.js in scene tests.
      "@react-three/test-renderer": path.resolve(
        import.meta.dirname,
        "node_modules/@react-three/test-renderer/dist/react-three-test-renderer.esm.js"
      ),
      "@react-three/drei": path.resolve(
        import.meta.dirname,
        "node_modules/@react-three/drei/index.js"
      ),
      "@react-three/fiber": path.resolve(
        import.meta.dirname,
        "node_modules/@react-three/fiber/dist/react-three-fiber.esm.js"
      ),
    },
  },
  test: {
    environment: "node",
    fileParallelism: true,
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/setup.ts"],
    pool: "forks",
    restoreMocks: true,
    clearMocks: true,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.d.ts",
        "src/**/__tests__/**",
        "src/**/test-utils/**",
        "src/components/ui/**",
      ],
      reporter: ["text", "html", "json", "json-summary"],
      reportsDirectory: "./coverage",
    },
  },
});
