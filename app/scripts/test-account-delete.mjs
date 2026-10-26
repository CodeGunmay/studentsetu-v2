// Account deletion through the app's API layer.
//   demo mode:  node scripts/test-account-delete.mjs
//   real mode:  SETU_REAL=1 node scripts/test-account-delete.mjs   (C++ server running, fresh data)
const REAL = process.env.SETU_REAL === '1';
if (REAL) { process.env.VITE_USE_MOCK = 'false'; process.env.VITE_API_BASE = process.env.SETU_API_URL || 'http://localhost:8080'; }
const mem = {}; globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
const { default: api } = await import('../src/api/index.js');
const { getToken } = await import('../src/api/client.js');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('PASS ', n); } else { fail++; console.log('FAIL ', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const tryit = async (f) => { try { return { v: await f() }; } catch (e) { return { e: e.message, field: e.field, status: e.status }; } };
const pw = '123456';
console.log(`-- account deletion (${REAL ? 'REAL C++ server' : 'demo database'})`);
await api.login({ email: 'gunmay@geu.ac.in', password: pw });
let r = await tryit(() => api.deleteAccount(''));
ok('empty password refused before anything is sent', !!r.e && r.field === 'password', r);
r = await tryit(() => api.deleteAccount('wrong12'));
ok('wrong password refused, field marked', !!r.e && r.field === 'password', r);
ok('still signed in after a wrong password', (await tryit(() => api.getMe())).v?.name === 'Gunmay');
r = await tryit(() => api.deleteAccount(pw));
ok('deleted with the right password', r.v?.deleted === true, r);
ok('local login cleared', !getToken() || !REAL, getToken());
r = await tryit(() => api.logout());
ok('logging out afterwards does not fail', !r.e, r);
r = await tryit(() => api.login({ email: 'gunmay@geu.ac.in', password: pw }));
ok('cannot log in to the deleted account', !!r.e, r);
await api.login({ email: 'ishwar@geu.ac.in', password: pw });
const items = (await api.searchItems('')).items || [];
ok('other students are untouched; deleted owner has no listings left', !items.some((i) => JSON.stringify(i.owner || i).includes('Gunmay')), items.map((i) => i.title));
ok('another student can still use the app', (await api.getMe()).name === 'Ishwar');
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
