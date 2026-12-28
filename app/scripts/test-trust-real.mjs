/**
 * Real mode: the four trust functions must say no, in one voice, and say nothing else.
 *
 * HOW IT RUNS: the real `src/api/index.js` with USE_MOCK=false and `fetch()` swapped
 * for a stub, exactly like scripts/test-contract.mjs. MOCKED responses, not the C++
 * server — `npm run test:live` is the suite that talks to a running one.
 *
 * This file exists because of one rule in the brief: in real mode the new trust calls
 * throw `Not available yet`, and a refusal must never quietly become demo data. A
 * separate process is not a stylistic choice: src/api/env.js reads process.env once at
 * import time, so mock mode and real mode cannot coexist in one Node process.
 *
 * Run: node scripts/test-trust-real.mjs
 */
process.env.VITE_USE_MOCK = 'false';
process.env.VITE_API_BASE = 'http://cpp.test';
process.env.VITE_DEMO_HINTS = 'false';
process.env.VITE_TEAMUP_API = 'true'; // Team Up has its own flag; this suite is not about it

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};

const calls = [];
globalThis.fetch = async (input, init = {}) => {
  const u = new URL(String(input));
  calls.push({ method: init.method || 'GET', path: u.pathname, body: init.body ? JSON.parse(init.body) : null });
  const body = { ok: true };
  return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) };
};

const { default: api } = await import('../src/api/index.js');

let pass = 0;
let fail = 0;
const ok = (label, cond, extra = '') => {
  if (cond) {
    pass += 1;
    console.log(`  \x1b[32m✓\x1b[0m ${label}`);
  } else {
    fail += 1;
    console.log(`  \x1b[31m✗\x1b[0m ${label} ${extra ? `→ ${JSON.stringify(extra)}` : ''}`);
  }
};
const section = (t) => console.log(`\n\x1b[1m${t}\x1b[0m`);
const grab = async (fn) => {
  try {
    await fn();
    return null;
  } catch (e) {
    return e;
  }
};

section('This run is really real mode');
ok('USE_MOCK is off', api.USE_MOCK === false, api.USE_MOCK);
const reset = await grab(() => api.resetDemo());
ok('resetDemo keeps its own older refusal, so no demo row can be seeded into a live build', /mock mode/i.test(String(reset?.message)), reset?.message);

section('The four trust calls refuse with one sentence');
const TRUST = {
  reportContent: () => api.reportContent({ targetType: 'item', targetId: '1', reason: 'scam' }),
  blockStudent: () => api.blockStudent('2'),
  unblockStudent: () => api.unblockStudent('2'),
  getBlockedStudents: () => api.getBlockedStudents(),
};
for (const [name, run] of Object.entries(TRUST)) {
  const err = await grab(run);
  ok(`api.${name}() rejects`, !!err, err);
  ok(`…with exactly “Not available yet”`, String(err?.message) === 'Not available yet', err?.message);
  ok(`…as a 501 the client can recognise`, err?.status === 501 && err?.code === 'NOT_AVAILABLE_YET', { status: err?.status, code: err?.code });
}
ok('not one request left the app for any of them', calls.length === 0, calls.map((c) => c.method + ' ' + c.path));
ok('…so there was nothing to fall back to either: no list, no row, no fake success', calls.length === 0);

section('A refusal is a refusal, not an empty answer');
const blocked = await grab(() => api.getBlockedStudents());
ok('the blocked list does not resolve to [] in real mode', blocked !== null, blocked);
const reported = await grab(() => api.reportContent({ targetType: 'person', targetId: '7', reason: 'harassment', note: 'x'.repeat(400) }));
ok('it refuses before validating the note, so no half-written report exists', String(reported?.message) === 'Not available yet');
// account deletion works in real mode (tested against the real server by test-account-delete with SETU_REAL=1);
// here: an empty password is refused before anything is sent
const del = await grab(() => api.deleteAccount(''));
ok('delete without a password is refused before any request is sent', del?.field === 'password' && calls.length === 0, { field: del?.field, calls: calls.length });

section('Everything the app already did in real mode is untouched');
await grab(() => api.login({ email: 'gunmay@geu.ac.in', password: 'secret123' }));
ok('login still goes to the server', calls.some((c) => c.path === '/api/login' && c.method === 'POST'), calls.map((c) => c.path));
const before = calls.length;
const reg = await grab(() =>
  api.register({
    name: 'Real Kid',
    email: 'real.kid@geu.ac.in',
    branch: 'CSE',
    year: 1,
    password: 'secret123',
    teaches: ['Python'],
    consentAge: true,
    consentPolicy: true,
  })
);
ok('register still posts /api/register', calls.some((c) => c.path === '/api/register'), calls.map((c) => c.path));
ok('the two ticks do not invent fields on the wire — the C++ table has no columns for them yet', (() => {
  const body = calls.filter((c) => c.path === '/api/register').pop()?.body || {};
  return !('consentAge' in body) && !('consentPolicy' in body) && !('consentVersion' in body) && 'name' in body && 'teaches' in body;
})(), calls.filter((c) => c.path === '/api/register').pop()?.body);
ok('and a real-mode register does not require consent to be ticked (the gate is the form’s)', reg === null, reg?.message);
const meCall = calls.length;
await api.getMe().catch(() => {});
ok('the profile read still goes out as it always did', calls.length > before && calls.slice(meCall - 1).some((c) => c.path === '/api/me'), calls.slice(-3).map((c) => c.path));
ok('no trust request was made by any of that', calls.every((c) => !/report|block|delete/i.test(c.path)), calls.map((c) => c.path));

console.log(`\n\x1b[1m${pass} passed, ${fail} failed\x1b[0m`);
console.log('  (real-mode refusals against a stubbed transport — the C++ server was not involved)');
process.exit(fail ? 1 : 0);
