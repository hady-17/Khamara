import { defineConfig } from 'tsup';

// Production build. Workspace packages (@abaya/*) ship as TypeScript source,
// so they are bundled in. Every bare npm import stays external and is loaded
// from node_modules at runtime (pino in particular must not be bundled: its
// transports run in worker threads that resolve files from disk).
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'node20',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  noExternal: [/^@abaya\//],
  external: [/^(?!@abaya\/)[^./]/],
});
