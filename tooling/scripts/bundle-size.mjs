/**
 * Bundle budget. `npm run bundle-size`  (needs a built dist/: `npm run build` first)
 *
 * A TWA *is* this bundle, so its size is the app's download size, cold-start time and
 * the difference between working and not on hostel wifi. Budgets are ceilings, not
 * targets: the day one is exceeded, the answer is a code-split or a removed dependency,
 * not a raised number. Raise one in a PR only with a sentence about why it is worth it.
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { resolve, dirname } from 'node:path';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const ASSETS = resolve(ROOT, 'dist/assets');
// kB = 1000 bytes, which is the convention vite's build log uses, so `npm run build` and this script
// are measured in the same unit. They still differ by a few hundred bytes (vite logs the chunk it
// rendered, this reads the file on disk) and in gzip level (vite uses the default, this uses 9, so the
// gz number here is a touch smaller). Both differences are noise against a 500 kB ceiling; what matters
// is that the number in CI is the number this script prints, every run, forever comparable.
const LIMITS = { js: 500_000, css: 90_000, totalGz: 480_000 };

if (!existsSync(ASSETS) || !statSync(resolve(ROOT, 'dist')).isDirectory()) {
  console.error('\n  No dist/ to measure. Run: npm run build\n');
  process.exit(2);
}

const files = readdirSync(ASSETS).filter((f) => /\.(js|css)$/.test(f));
const rows = files.map((f) => {
  const buf = readFileSync(resolve(ASSETS, f));
  return {
    name: f,
    kind: f.endsWith('.css') ? 'css' : 'js',
    raw: buf.length,
    gz: gzipSync(buf, { level: 9 }).length,
    br: brotliCompressSync(buf).length,
  };
});
const kb = (n) => `${(n / 1000).toFixed(2)} kB`;
const byKind = (k) => rows.filter((r) => r.kind === k).reduce((a, r) => a + r.raw, 0);
const totalGz = rows.reduce((a, r) => a + r.gz, 0);

console.log('');
for (const r of rows) console.log(`  ${r.name.padEnd(34)} ${kb(r.raw).padStart(9)}  gz ${kb(r.gz).padStart(9)}  br ${kb(r.br).padStart(9)}`);
console.log('');

const fail = [];
if (byKind('js') > LIMITS.js) fail.push(`JS ${kb(byKind('js'))} over budget ${kb(LIMITS.js)}`);
if (byKind('css') > LIMITS.css) fail.push(`CSS ${kb(byKind('css'))} over budget ${kb(LIMITS.css)}`);
if (totalGz > LIMITS.totalGz) fail.push(`gzipped total ${kb(totalGz)} over budget ${kb(LIMITS.totalGz)}`);
console.log(
  `  js ${kb(byKind('js'))} (≤ ${kb(LIMITS.js)}) · css ${kb(byKind('css'))} (≤ ${kb(LIMITS.css)}) · gz total ${kb(totalGz)} (≤ ${kb(LIMITS.totalGz)})`
);
if (fail.length) {
  console.error('\n  ✗ bundle budget exceeded:');
  for (const f of fail) console.error(`      ${f}`);
  console.error(
    '\n    First suspects: a new dependency, an unmapped icon import, a screen that\n    should be lazy-loaded (React.lazy + Suspense), or the mock seed in a real-mode build.\n'
  );
  process.exit(1);
}
console.log('  ✓ inside budget\n');
