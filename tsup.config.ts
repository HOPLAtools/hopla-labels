import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  treeshake: true,
  // pdf-lib + fontkit are PEER deps — never bundle them, so the consumer's
  // single pinned copy is used (no double-bundled PDF engine in the Worker/app).
  external: ['pdf-lib', '@pdf-lib/fontkit'],
});
