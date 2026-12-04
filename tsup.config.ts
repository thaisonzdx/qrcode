import { defineConfig } from "tsup";

export default defineConfig({
  // `canvas` is a separate entry so server bundles never pull in DOM-only code.
  entry: ["src/index.ts", "src/canvas.ts"],
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  sourcemap: true,
  splitting: true,
  target: "es2020",
  treeshake: true,
});
