// Bundles the API (including the workspace's @nestville/shared TypeScript source) into dist/.
// npm dependencies stay external: the server installs them with `npm ci`.
import { build } from 'esbuild';
import { readFileSync, rmSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const external = Object.keys(pkg.dependencies ?? {}).filter((d) => d !== '@nestville/shared');

rmSync(new URL('./dist', import.meta.url), { recursive: true, force: true });

await build({
  entryPoints: {
    index: 'src/index.ts',
    seed: 'src/seed/run.ts',
    'demo-reset': 'src/seed/reset-demo.ts',
  },
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  sourcemap: true,
  external,
  logLevel: 'info',
});
