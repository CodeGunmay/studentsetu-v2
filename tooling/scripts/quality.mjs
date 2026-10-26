/**
 * The quality ratchet. `npm run quality`
 *
 * Why this exists instead of "just turn on strict lint and TS": this is a JavaScript codebase
 * written for a course, and switching on a real type checker today produces hundreds of errors in
 * files nobody is about to touch. That is not a reason to do nothing — it is a reason not to pretend.
 * So the ratchet records today's counts in docs/quality-baseline.json and fails CI the moment the
 * numbers get *worse*, which is the only gate that can be introduced without rewriting history.
 * Every PR is then allowed to make the codebase better and forbidden to make it worse; `--update`
 * lowers the baseline (never raise it by hand, and never commit a raise to get a merge).
 *
 *   node scripts/quality.mjs            # check against the baseline
 *   node scripts/quality.mjs --update   # write the current numbers as the new (lower) floor
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const BASELINE = resolve(ROOT, 'docs/quality-baseline.json');

// Both tools ship `bin/` entries that their "exports" map refuses to expose, so
// require.resolve() throws on them. Resolving node_modules by hand is what the
// `.bin` shims do anyway, and it keeps this working on Windows without a .cmd.
const tool = (pkg, bin) => {
  const p = resolve(ROOT, 'node_modules', pkg, bin);
  if (!existsSync(p)) {
    console.error(`\n  ${pkg}/${bin} is missing — run: npm install\n`);
    process.exit(2);
  }
  return p;
};
const run = (file, args) => {
  const out = spawnSync(process.execPath, [file, ...args], { cwd: ROOT, encoding: 'utf8' });
  return { stdout: out.stdout || '', stderr: out.stderr || '', status: out.status ?? 1 };
};

/* ------------------------------------------------------------- typescript */

const tsc = run(tool('typescript', 'bin/tsc'), ['--noEmit', '--pretty', 'false']);
const tscErrors = (tsc.stdout.match(/error TS\d+/g) || []).length;
const firstTsc = tsc.stdout
  .split('\n')
  .filter((l) => /error TS\d+/.test(l))
  .slice(0, 5);

/* ---------------------------------------------------------------- eslint */

const es = run(tool('eslint', 'bin/eslint.js'), ['.', '--format', 'json', '--no-warn-ignored']);
let eslintErrors = 0;
let eslintWarnings = 0;
const perRule = {};
try {
  const results = JSON.parse(es.stdout || '[]');
  for (const file of results) {
    for (const m of file.messages || []) {
      if (m.severity === 2) eslintErrors += 1;
      else if (m.severity === 1) eslintWarnings += 1;
      const key = m.ruleId || '(parse error)';
      perRule[key] = (perRule[key] || 0) + 1;
    }
  }
} catch {
  console.error('eslint did not produce JSON. Exit code', es.status);
  console.error(es.stdout.slice(0, 2000) || es.stderr.slice(0, 2000));
  process.exit(2);
}

const current = { tscErrors, eslintErrors, eslintWarnings, perRule, node: process.versions.node };
const fmt = (o) => `typecheck errors ${o.tscErrors} · lint errors ${o.eslintErrors} · warnings ${o.eslintWarnings}`;

if (!existsSync(resolve(ROOT, 'docs'))) mkdirSync(resolve(ROOT, 'docs'), { recursive: true });

if (process.argv.includes('--update')) {
  writeFileSync(BASELINE, JSON.stringify(current, null, 2) + '\n');
  console.log(`\nbaseline written: ${fmt(current)}\n`);
  process.exit(0);
}

if (!existsSync(BASELINE)) {
  console.error('\nNo docs/quality-baseline.json yet. Create it deliberately:\n\n  node scripts/quality.mjs --update\n');
  process.exit(2);
}

const base = JSON.parse(readFileSync(BASELINE, 'utf8'));
const worse = [];
for (const key of ['tscErrors', 'eslintErrors', 'eslintWarnings']) {
  if (current[key] > base[key]) worse.push(`${key}: ${base[key]} → ${current[key]}`);
}
const rulesWorse = Object.entries(current.perRule).filter(([rule, n]) => n > (base.perRule?.[rule] || 0));
const better = Object.entries(current.perRule).filter(([rule, n]) => n < (base.perRule?.[rule] || 0));

console.log(`\n  now      ${fmt(current)}`);
console.log(`  baseline ${fmt(base)}\n`);

if (worse.length) {
  console.error('  ✗ the codebase got harder to reason about:');
  for (const w of worse) console.error(`      ${w}`);
  console.error(
    '\n    Fix it rather than re-baselining. If a rule genuinely must change, change the\n    config, explain why in the PR, and only then run `node scripts/quality.mjs --update`.\n'
  );
  process.exit(1);
}
if (rulesWorse.length) {
  console.error('  ✗ these lint rules regressed even though the totals did not:');
  for (const [rule, n] of rulesWorse) console.error(`      ${rule}: ${base.perRule[rule] || 0} → ${n}`);
  console.error('');
  process.exit(1);
}
if (firstTsc.length && base.tscErrors === 0) console.log('  (typecheck is not yet clean; see tsconfig.json include)\n');
if (better.length) console.log(`  ✓ no regression · ${better.length} rule(s) got better — run: node scripts/quality.mjs --update\n`);
else console.log('  ✓ at or below baseline\n');
