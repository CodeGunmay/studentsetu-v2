/**
 * The native-shell behaviour: a full-screen column capped at 480px (no drawn
 * phone), safe-area padding on the top bars and sheets, goBack() behind every
 * back arrow and the browser back button, the bottom bar stepping aside on
 * form screens, the offline banner, and the build-time version on Profile.
 *
 * Run: node scripts/run.mjs scripts/test-native.mjs
 */
import { existsSync, readFileSync } from 'node:fs';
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
    console.log(`  \x1b[31m✗\x1b[0m ${label}${extra ? ` → ${String(extra).slice(0, 260)}` : ''}`);
  }
};
const section = (t) => console.log(`\n\x1b[1m${t}\x1b[0m`);

const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
const { default: App } = await import('../src/App.jsx');
const { AppProvider } = await import('../src/context/AppContext.jsx');
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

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
  const el = byText(label) || document.querySelector(`button[aria-label="${label}"]`);
  if (!el) {
    ok(`tap “${label}”`, false, all('button').map((b) => b.textContent.trim() || b.getAttribute('aria-label')).slice(0, 24).join(' | '));
    return false;
  }
  await clickEl(el);
  return expect == null ? true : waitFor(expect);
};
const goTab = async (name, expect) => {
  const el = document.querySelector(`nav[aria-label="Main"] button[aria-label="${name}"]`);
  if (!el) return false;
  await clickEl(el);
  return expect == null ? true : waitFor(expect);
};
const backButton = () => document.querySelector('button[aria-label="Go back"]');
const nav = () => document.querySelector('nav[aria-label="Main"]');
const fireWindow = async (name) => {
  await act(async () => {
    dom.window.dispatchEvent(new dom.window.Event(name));
    await wait(60);
  });
};

const root = createRoot(document.getElementById('root'));
await act(async () => {
  root.render(
    <AppProvider>
      <App />
    </AppProvider>
  );
});

/* ------------------------------------------------------------------ shell */
section('Full-screen shell, no drawn phone');
ok('the app opens signed in on Home', await waitFor('Hi, Gunmay'), body().slice(0, 200));
const device = document.getElementById('device');
ok('there is still one app column to scope reads to', !!device);
ok('it is capped at 480px on wider screens', !!device && device.className.includes('max-w-[480px]'), device?.className);
ok('it fills the screen height', !!device && device.className.includes('app-shell'), device?.className);
ok('no 390 × 844 desktop frame caption', !body().includes('390 × 844'), body().slice(-200));
ok('PhoneFrame.jsx is deleted', !existsSync(new URL('../src/ui/PhoneFrame.jsx', import.meta.url)));
ok('App.jsx no longer imports it', !readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8').includes('PhoneFrame'));

/* ------------------------------------------------------------- touch size */
section('Touch targets');
ok('the bottom bar is on a root tab', !!nav());
ok('every tab button is at least 52px tall', all('nav[aria-label="Main"] button').every((b) => b.className.includes('min-h-[52px]')));

/* ---------------------------------------------------------- safe-area top */
section('Safe areas');
await goTab('Items', 'Campus items');
const topBar = document.querySelector('header');
ok('a top bar pads for the notch', !!topBar && topBar.className.includes('env(safe-area-inset-top)'), topBar?.className);
ok('a top bar keeps its title', body().includes('Campus items'));

/* --------------------------------------------------------- form + goBack */
section('Bottom bar hides on a form screen; its back arrow still works');
await tap('List item', 'List an item');
ok('the list form is open', body().includes('List an item'));
const photoInput = document.querySelector('#li-photos');
ok('the form takes camera photos', !!photoInput && photoInput.getAttribute('accept') === 'image/*' && photoInput.getAttribute('capture') === 'environment', photoInput?.outerHTML);
ok('the form offers the quick pickup spots', ['Main gate', 'Library', 'Canteen', 'CS/IT block', 'Boys hostel', 'Girls hostel'].every((spot) => body().includes(spot)), body().slice(0, 300));
ok('the listing-rules line is under the form', body().includes('No assignments, practical files, exam papers or team places. Listings that break this are removed.'), body().slice(-300));
ok('the bottom navigation is gone while the form is open', !nav(), all('nav').map((n) => n.getAttribute('aria-label')).join('|'));
ok('the back arrow is a thumb-sized target', !!backButton() && /h-11/.test(backButton().className), backButton()?.className);
if (backButton()) await clickEl(backButton());
ok('goBack popped back to Items', await waitFor('Campus items'), body().slice(0, 200));
ok('the bottom navigation is back', !!nav());

/* -------------------------------------------------- back closes a sheet */
section('Browser back closes a sheet before it pops a screen');
await waitFor(() => document.querySelector('button[aria-label="Sort listings"]'));
await tap('Sort listings', 'Sort listings');
ok('the sort sheet opened', !!document.querySelector('[role="dialog"]'), body().slice(0, 240));
await fireWindow('popstate');
ok('popstate closed the sheet', await waitFor(() => !document.querySelector('[role="dialog"]')), body().slice(0, 240));
ok('…and the Items screen stayed put', body().includes('Campus items'), body().slice(0, 200));

/* ------------------------------------------------- back pops one screen */
section('Browser back pops the screen stack');
await waitFor(() => all('button').some((b) => /wants:/.test(b.textContent)));
const card = all('button').find((b) => /wants:/.test(b.textContent));
ok('a barter card is on the board', !!card);
if (card) await clickEl(card);
ok('the item screen opened', await waitFor(() => /Offer one of your items/.test(body())), body().slice(0, 240));
await fireWindow('popstate');
ok('popstate popped back to Items', await waitFor('Campus items'), body().slice(0, 200));

/* ------------------------------------------------------- back at the root */
section('Browser back on a root tab hands back false (app may exit)');
await goTab('Home', 'Hi, Gunmay');
await fireWindow('popstate');
await wait(250);
ok('still on Home: nothing popped, nothing crashed', body().includes('Hi, Gunmay'), body().slice(0, 200));

/* --------------------------------------------------------------- offline */
section('Offline banner');
ok('no banner while online', !body().includes('No internet connection'));
await fireWindow('offline');
ok('the banner appears when the browser goes offline', await waitFor('No internet connection'), body().slice(0, 240));
await fireWindow('online');
ok('and hides again when back online', await waitFor(() => !body().includes('No internet connection')));

/* ----------------------------------------------------- keyboard scrolling */
section('Keyboard: a focused field scrolls into view without errors');
await goTab('Home', 'Hi, Gunmay');
const search = document.querySelector('#setu-search');
ok('the home search field is there', !!search);
if (search) {
  await act(async () => {
    search.dispatchEvent(new dom.window.FocusEvent('focusin', { bubbles: true }));
    await wait(500);
  });
}
ok('no errors from the focus scroll', errors.length === 0, errors.join(' | '));

/* ---------------------------------------------------------------- profile */
section('Profile: build-time version at the bottom');
const avatar = document.querySelector('button[aria-label="Open your profile"]');
if (avatar) await clickEl(avatar);
ok('the profile opened', await waitFor('Your campus footprint'), body().slice(0, 240));
ok(`the footer shows v${pkg.version} from package.json`, body().includes(`v${pkg.version}`), body().slice(-240));
ok('the profile back arrow is 44px too', !!backButton() && /h-11/.test(backButton().className), backButton()?.className);

/* ------------------------------------------------------------- sw switch */
section('Service worker switch');
const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
ok('main.jsx honours VITE_DISABLE_SW', main.includes("VITE_DISABLE_SW === 'true'"), main.slice(-420));
ok('.env.example documents the flag', readFileSync(new URL('../.env.example', import.meta.url), 'utf8').includes('VITE_DISABLE_SW'));

/* ------------------------------------------------------------------ misc */
section('Nothing broke on the way');
ok('no console or jsdom errors', errors.length === 0, errors.join(' | ').slice(0, 300));

console.log(`\n\x1b[1m${pass} passed, ${fail} failed\x1b[0m`);
process.exit(fail ? 1 : 0);
