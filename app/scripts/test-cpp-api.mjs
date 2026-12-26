/**
 * `npm run test:cpp` — every check the frontend can make about the C++ API, in
 * one command, with nothing to install and nothing to start by hand:
 *
 *   1. scripts/test-contract.mjs   the wire dialect against a stubbed transport
 *   2. scripts/test-teams.mjs      the Team Up rules against the mock
 *   3. scripts/test-live.mjs       the real-mode app over a socket, against
 *                                  scripts/fake-cpp-server.mjs — started here on
 *                                  127.0.0.1, once with Team Up compiled out and
 *                                  once with it compiled in, then a write run
 *
 * WHAT GREEN MEANS: the frontend keeps its side of CHANGES.md. The server in step 3
 * is this repo's own fixture, so this run does **not** prove that a particular C++
 * build implements the contract — for that, point the same suite at the real thing:
 *
 *   SETU_API_URL=http://the-cpp-server:8080 SETU_EMAIL=… SETU_PASSWORD=… npm run test:live
 *
 * If something is already listening on the port, this script says so instead of
 * quietly testing the wrong server. Windows, macOS and Linux all work: no shell
 * variables, no `PORT=1` prefixes, no signals beyond child.kill().
 */
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.SETU_FAKE_PORT || process.env.PORT || 8080);
const ORIGIN = `http://127.0.0.1:${PORT}`;
const RUN = process.execPath;
// fileURLToPath, not `new URL(...).pathname`: on Windows the latter yields
// "/C:/Users/…" and every spawn below would fail on it.
const HERE = fileURLToPath(new URL('..', import.meta.url));
const node = (args, env = {}) => spawn(RUN, args, { cwd: HERE, stdio: 'inherit', env: { ...process.env, ...env } });

let failed = [];
const step = async (label, args, env) => {
  console.log(`\n\x1b[1m▶ ${label}\x1b[0m\n`);
  const child = node(args, env);
  const code = await new Promise((resolve) => child.on('exit', resolve));
  if (code !== 0) failed.push(label);
  return code;
};

/* 1 + 2: no server involved */
await step('contract — the C++ dialect against a stubbed transport', ['scripts/test-contract.mjs']);
await step('teams — the Team Up rules against the mock', ['scripts/test-teams.mjs']);

/* 3: the fixture, over a socket */
console.log(`\n\x1b[1m▶ starting the fixture on ${ORIGIN}\x1b[0m\n`);
const fake = node(['scripts/fake-cpp-server.mjs'], { SETU_FAKE_PORT: String(PORT) });
let ready = false;
for (let i = 0; i < 40 && !ready; i += 1) {
  await sleep(120);
  ready = await fetch(`${ORIGIN}/api/items`)
    .then((res) => res.status < 500)
    .catch(() => false);
}
if (!ready) {
  fake.kill();
  console.error(
    `\n  Nothing answered on ${ORIGIN} within ~5 s.\n` +
      `  Something else may own that port — if the real C++ server is running there,\n` +
      `  stop this and run the live suite against it directly:\n\n` +
      `    SETU_API_URL=${ORIGIN} SETU_EMAIL=… SETU_PASSWORD=… npm run test:live\n\n`
  );
  process.exit(1);
}

const creds = {
  SETU_API_URL: ORIGIN,
  SETU_EMAIL: process.env.SETU_EMAIL || 'gunmay@geu.ac.in',
  SETU_PASSWORD: process.env.SETU_PASSWORD || '123456',
  SETU_PEER_EMAIL: process.env.SETU_PEER_EMAIL || 'asha@geu.ac.in',
  SETU_PEER_PASSWORD: process.env.SETU_PEER_PASSWORD || '123456',
};
try {
  await step('live — real mode with Team Up compiled out', ['scripts/run.mjs', 'scripts/test-live.mjs'], creds);
  await step('live — real mode with Team Up compiled in (read-only)', ['scripts/run.mjs', 'scripts/test-live.mjs', '--teams'], creds);
  await step('live — the write side, including the eight team routes', ['scripts/run.mjs', 'scripts/test-live.mjs', '--teams'], { ...creds, SETU_LIVE_WRITE: '1' });
} finally {
  fake.kill();
}

console.log(
  failed.length
    ? `\n\x1b[1m${failed.length} of 5 steps failed:\x1b[0m ${failed.join(' · ')}\n`
    : '\n\x1b[1mnpm run test:cpp — all five steps green.\x1b[0m\n  Against the fixture in this repo. Not a statement about any C++ build.\n'
);
process.exit(failed.length ? 1 : 0);
