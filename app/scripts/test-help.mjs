/**
 * The Help and safety pages, opened the way a student opens them: Profile ->
 * "Help and safety" -> a page -> back with the arrow (goBack). Also checks the
 * pages follow the feature switches, and that no screen still says "PBL".
 *
 * Run: node scripts/run.mjs scripts/test-help.mjs
 */
import { JSDOM, VirtualConsole } from 'jsdom';

const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', (e) => errors.push(`jsdom: ${e.message}`));
vc.on('error', (...a) => errors.push(`console.error: ${a.map(String).join(' ')}`));

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'https://studentsetu.local/',
  pretendToBeVisual: true,
  virtualConsole: vc,
});

global.window = dom.window;
global.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, writable: true, configurable: true });
global.HTMLElement = dom.window.HTMLElement;
global.Element = dom.window.Element;
global.Event = dom.window.Event;
global.MouseEvent = dom.window.MouseEvent;
global.KeyboardEvent = dom.window.KeyboardEvent;
global.getComputedStyle = dom.window.getComputedStyle;
global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
global.cancelAnimationFrame = clearTimeout;
global.IS_REACT_ACT_ENVIRONMENT = true;
Object.defineProperty(globalThis, 'localStorage', { value: dom.window.localStorage, writable: true, configurable: true });

// signed in as the demo student, no intro slides
dom.window.localStorage.setItem('setu.token', 'u1');
dom.window.localStorage.setItem('setu.intro', '1');

let pass = 0;
let fail = 0;
const ok = (label, cond, extra = '') => {
  if (cond) {
    pass += 1;
    console.log(`  \x1b[32m✓\x1b[0m ${label}`);
  } else {
    fail += 1;
    console.log(`  \x1b[31m✗\x1b[0m ${label}${extra ? ` → ${String(extra).slice(0, 300)}` : ''}`);
  }
};
const section = (t) => console.log(`\n\x1b[1m${t}\x1b[0m`);

const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
const { default: App } = await import('../src/App.jsx');
const { AppProvider } = await import('../src/context/AppContext.jsx');
const api = (await import('../src/api')).default;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const body = () => (document.getElementById('device') || document.body).textContent.replace(/\s+/g, ' ');
const all = (sel) => [...document.querySelectorAll(sel)];
const byText = (label, sel = 'button, a') =>
  all(sel).find((el) => el.textContent.replace(/\s+/g, ' ').trim().includes(label));

async function waitFor(test, { timeout = 9000 } = {}) {
  const started = Date.now();
  for (;;) {
    await act(async () => {
      await wait(120);
    });
    let hit;
    try {
      hit = typeof test === 'function' ? !!test() : body().includes(test);
    } catch {
      hit = false;
    }
    if (hit) return true;
    if (Date.now() - started > timeout) return false;
  }
}
const clickEl = async (el) => {
  await act(async () => {
    el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }));
    await wait(30);
  });
};
const tap = async (label, expect) => {
  const el = byText(label);
  if (!el) {
    ok(`tap “${label}”`, false, `buttons: ${all('button').map((b) => b.textContent.trim()).slice(0, 24).join(' | ')}`);
    return false;
  }
  await clickEl(el);
  return expect == null ? true : waitFor(expect);
};
const back = async (expect) => {
  const el = document.querySelector('button[aria-label="Go back"]');
  if (!el) {
    ok('the back arrow is there', false, 'no Go back button');
    return false;
  }
  await clickEl(el);
  return expect == null ? true : waitFor(expect);
};

const root = createRoot(document.getElementById('root'));
await act(async () => {
  root.render(
    <AppProvider>
      <App />
    </AppProvider>,
  );
});
await api.resetDemo();
ok('the app opens signed in on Home', await waitFor('Hi, Gunmay'), body().slice(0, 200));

const tutorsOn = api.FEATURE_TUTORS === true;
const teamsOn = api.TEAMS_ENABLED === true;
const circlesOn = api.FEATURE_CIRCLES === true;

/* ------------------------------------------------------------------ profile */
section('Profile -> Help and safety');
const avatar = document.querySelector('button[aria-label="Open your profile"]');
if (avatar) await clickEl(avatar);
ok('Profile opens', await waitFor('Legal and help'), body().slice(0, 240));
ok('the Legal and help section has a Help and safety row', !!byText('Help and safety'), body().slice(-400));
await tap('Help and safety', 'How items work');
ok('the help list opens', body().includes('How items work') && body().includes('Meeting safely on campus'), body().slice(0, 300));
ok('the tutoring page follows its switch', !!byText('How peer tutoring works') === tutorsOn, `tutorsOn=${tutorsOn}`);
ok('the Team Up page follows its switch', !!byText('How Team Up works') === teamsOn, `teamsOn=${teamsOn}`);
ok(
  'the swaps row follows the circles switch',
  circlesOn ? !!byText('exchange circles') : !!byText('How skill swaps work') && !byText('exchange circles'),
  `circlesOn=${circlesOn}`,
);

/* --------------------------------------------------------------------- items */
section('Items page, and back');
await tap('How items work', 'first-come waitlist');
ok('the items page opens', body().includes('join its first-come waitlist'), body().slice(0, 240));
ok('it says to use the email or WhatsApp button in Activity', body().includes('email or WhatsApp button in Activity'), body().slice(-320));
await back('Meeting safely on campus');
ok('the back arrow returns to the help list', body().includes('How items work') && !body().includes('first-come waitlist'), body().slice(0, 240));

/* --------------------------------------------------------------------- swaps */
section('Swaps page, and back');
await tap(circlesOn ? 'exchange circles' : 'How skill swaps work', 'direct swap connects');
ok('the swaps page opens', body().includes('direct swap connects'), body().slice(0, 240));
if (!circlesOn) ok('no circle paragraphs with circles off', !body().toLowerCase().includes('circle'), body().slice(0, 300));
await back('Meeting safely on campus');
ok('back on the help list again', body().includes('Your privacy'));

/* ------------------------------------------------------- tutoring and teams */
if (tutorsOn) {
  section('Tutoring page (switch on)');
  await tap('How peer tutoring works', 'Peer tutoring helps');
  ok('the tutoring page opens with the Activity note', body().includes('contact details become visible in the app') && body().includes('email or WhatsApp button in Activity'), body().slice(0, 320));
  await back('Meeting safely on campus');
}
if (teamsOn) {
  section('Team Up page (switch on)');
  await tap('How Team Up works', 'Team Up helps');
  ok('the teams page opens and says Project teams', body().includes('Project teams') && body().includes('email or WhatsApp button in Activity'), body().slice(0, 320));
  await back('Meeting safely on campus');
}

/* ------------------------------------------------------------------- privacy */
section('Privacy page');
await tap('Your privacy', 'logged-in students');
ok('the privacy page opens', body().includes('rather than publishing it on the public internet'), body().slice(0, 240));
if (!circlesOn && !teamsOn) {
  ok('circle and team paragraphs are hidden while both are off', !body().includes('exchange circle') && !body().includes('accepted team'), body().slice(0, 400));
}
await back('Meeting safely on campus');

/* -------------------------------------------------------------------- safety */
section('Safety page lists its tips');
await tap('Meeting safely on campus', 'Meet in a busy');
const tips = all('ol li');
ok('the safety page lists ten tips', tips.length === 10, tips.length);
ok('the tips include the sign-in code rule', body().includes('Never share sign-in codes'), body().slice(0, 300));
await back('How items work');
ok('back on the list after safety', body().includes('Your privacy') && !body().includes('Never share sign-in codes'));
await back('Legal and help');
ok('back on Profile after the list', body().includes('Help and safety'), body().slice(0, 240));

/* -------------------------------------------------------------- no more PBL */
section('User-visible wording');
{
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|jsx)$/.test(entry.name)) files.push(full);
    }
  };
  walk(fileURLToPath(new URL('../src', import.meta.url)));
  const hits = files.filter((f) => /\bPBL\b/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(process.cwd(), f));
  ok('no PBL is left anywhere in src', hits.length === 0, hits.join(' | '));
  const format = fs.readFileSync(new URL('../src/lib/format.js', import.meta.url), 'utf8');
  ok("the internal type value is still 'pbl'", format.includes("value: 'pbl'"));
  ok('the help copy says Project teams', !/\bPBL\b/.test(fs.readFileSync(new URL('../src/content/help.js', import.meta.url), 'utf8')));
}

const real = errors.filter((e) => !/not wrapped in act/.test(e));
ok('no console errors escaped the run', real.length === 0, real.slice(0, 3).join(' | '));
console.log(`\n\x1b[1m${pass} passed, ${fail} failed\x1b[0m`);
process.exit(fail ? 1 : 0);
