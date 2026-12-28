/** Node ESM loader: lets the smoke test import the app's .jsx sources directly. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const EXTS = ['.jsx', '.js'];
const APP_VERSION = JSON.parse(readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')).version || '1.0.0';
const INDEXES = ['/index.jsx', '/index.js'];

export async function resolve(specifier, context, next) {
  if (specifier.startsWith('.') || specifier.startsWith('/')) {
    try {
      return await next(specifier, context);
    } catch (err) {
      for (const suffix of [...EXTS, ...INDEXES]) {
        try {
          return await next(specifier + suffix, context);
        } catch {
          /* keep looking */
        }
      }
      throw err;
    }
  }
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (!/\.(jsx|js|mjs)$/.test(url)) return next(url, context);
  const path = fileURLToPath(url);
  if (path.includes('node_modules')) return next(url, context);
  const source = readFileSync(path, 'utf8');
  // SETU_API_URL makes the app run against a live REST server instead of the
  // mock: the api module reads USE_MOCK / BASE_URL from import.meta.env, so the
  // define has to reach plain .js files too — not only ones holding JSX.
  const base = process.env.SETU_API_URL
    ? {
        VITE_USE_MOCK: 'false',
        VITE_API_BASE: process.env.SETU_API_URL,
        // a live suite reads once and asserts; a 15 s timer firing after the test
        // stopped wrapping updates in act() only produces warnings, so it is off
        // unless the run asks for it
        VITE_POLL_MS: process.env.SETU_POLL_MS || '0',
      }
    : {};
  // the four launch switches, same idea as SETU_API_URL: a UI suite that wants a
  // feature on says SETU_FEATURES=circles,teamup,tutors,ratings before the launcher.
  // Nothing listed stays off, so a plain run is the launch build.
  const wanted = (process.env.SETU_FEATURES || '').split(',').map((f) => f.trim().toUpperCase());
  const features = {};
  for (const flag of ['CIRCLES', 'TEAMUP', 'TUTORS', 'RATINGS']) features[`VITE_FEATURE_${flag}`] = wanted.includes(flag) ? 'true' : 'false';
  // a plain mock run reads process.env inside src/api/env.js; as soon as this loader
  // defines import.meta.env that read stops, so anything the suite set there (demo
  // hints, poll interval) has to be carried across or the run would silently differ
  const passed = {};
  for (const [key, value] of Object.entries(process.env)) if (key.startsWith('VITE_')) passed[key] = value;
  const define = { __APP_VERSION__: JSON.stringify(APP_VERSION) };
  if (Object.keys(base).length || process.env.SETU_FEATURES) {
    define['import.meta.env'] = JSON.stringify({ ...passed, ...base, ...features });
  }
  const hasJsx = /\.jsx$/.test(path) || /<[A-Za-z]/.test(source);
  if (!hasJsx && !Object.keys(define).length) return next(url, context);
  const { code } = transformSync(source, {
    loader: hasJsx ? 'jsx' : 'js',
    jsx: 'automatic',
    format: 'esm',
    target: 'node20',
    define,
  });
  return { format: 'module', source: code, shortCircuit: true };
}
