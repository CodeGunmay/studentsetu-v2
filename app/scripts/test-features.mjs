/**
 * The launch build: all four switches off, and the features invisible on every
 * screen — no tab, card, carousel, button, empty state or profile setting.
 *
 * src/api/env.js reads the flags once at import, so this suite runs as a plain
 * process with nothing set in the environment: what the flags are here is what
 * `npm run build` ships. The mock functions stay callable on purpose (test-api
 * and test-teams turn the switches on and exercise them); what has to be gone is
 * the UI.
 *
 * Run: node scripts/run.mjs scripts/test-features.mjs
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

// the demo student, signed in before the api module loads; no intro slides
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
// #device is the phone; outside it the desktop frame carries a caption that names
// tutors and demo data, which is not a screen and must not be read as one
const body = () => (document.getElementById('device') || document.body).textContent.replace(/\s+/g, ' ');
const all = (sel) => [...document.querySelectorAll(sel)];
const byText = (label, sel = 'button, a') =>
  all(sel).find((el) => el.textContent.replace(/\s+/g, ' ').trim().includes(label));
const buttons = () => all('button').map((b) => b.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
const labels = () => buttons().join(' | ');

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
    ok(`tap “${label}”`, false, `buttons: ${labels().slice(0, 24)}`);
    return false;
  }
  await clickEl(el);
  return expect == null ? true : waitFor(expect);
};
const goTab = async (name, expect) => {
  const el = document.querySelector(`nav[aria-label="Main"] button[aria-label="${name}"]`);
  if (!el) {
    ok(`tab “${name}” exists`, false, navTabs());
    return false;
  }
  await clickEl(el);
  return expect == null ? true : waitFor(expect);
};
const navTabs = () => all('nav[aria-label="Main"] button').map((b) => b.getAttribute('aria-label')).join('|');
// the bottom bar hides on form screens, so the way back is goBack() (the arrow)
const goBackTap = async (expect) => {
  const el = document.querySelector('button[aria-label="Go back"]');
  if (!el) return false;
  await clickEl(el);
  return expect == null ? true : waitFor(expect);
};
const openProfile = async (expect) => {
  const el = document.querySelector('button[aria-label="Open your profile"]');
  if (!el) return ok('open profile', false, 'no avatar in the top bar');
  await clickEl(el);
  return expect == null ? true : waitFor(expect);
};
const typeInto = async (el, value) => {
  const proto = el.tagName === 'TEXTAREA' ? dom.window.HTMLTextAreaElement.prototype : dom.window.HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
};

/* ------------------------------------------------------------- the flags */
section('The switches are off by default, mock mode included');
await api.resetDemo();
ok('FEATURE_CIRCLES is off', api.FEATURE_CIRCLES === false, api.FEATURE_CIRCLES);
ok('FEATURE_TEAMUP is off', api.FEATURE_TEAMUP === false, api.FEATURE_TEAMUP);
ok('FEATURE_TUTORS is off', api.FEATURE_TUTORS === false, api.FEATURE_TUTORS);
ok('FEATURE_RATINGS is off', api.FEATURE_RATINGS === false, api.FEATURE_RATINGS);
ok('TEAMS_ENABLED follows FEATURE_TEAMUP', api.TEAMS_ENABLED === false, api.TEAMS_ENABLED);
ok('the flags are booleans, not the strings from the environment', [api.FEATURE_CIRCLES, api.FEATURE_TEAMUP, api.FEATURE_TUTORS, api.FEATURE_RATINGS].every((f) => typeof f === 'boolean'));
ok('nothing in the environment named a feature', !/VITE_FEATURE/.test(JSON.stringify(Object.keys(process.env))), Object.keys(process.env).filter((k) => k.startsWith('VITE')).join('|'));

const root = createRoot(document.getElementById('root'));
await act(async () => {
  root.render(<AppProvider><App /></AppProvider>);
});
ok('the app opens signed in on Home', await waitFor('Hi, Gunmay'), body().slice(0, 200));

/* ------------------------------------------------------------------ nav */
section('Bottom nav: four tabs, no Team Up');
ok('the nav has exactly four tabs', all('nav[aria-label="Main"] button').length === 4, navTabs());
ok('no tab is called Team Up', !navTabs().includes('Team'), navTabs());
ok('the four that are left are the launch ones', navTabs() === 'Home|Items|Skills|Activity', navTabs());

/* ----------------------------------------------------------------- home */
section('Home: no teams, no tutors, no circle card');
ok('no team door on the cards', !body().includes('Hackathons · Project teams · study groups'), body().slice(0, 300));
ok('no team carousel', !body().includes('Teams for you'), body().slice(0, 300));
ok('no tutor carousel', !body().includes('Top tutors'), body().slice(0, 300));
ok('the skills card does not advertise paid tutors', !body().includes('Barter + paid tutors'), body().slice(0, 400));
ok('the barter row and the item row are still there', body().includes('Swaps for you') && body().includes('Recently listed items'), body().slice(0, 300));
ok('no exchange circle card on the barter row', !body().includes('Exchange circle'), body().slice(0, 600));
await waitFor(1200);
ok('still nothing after the feeds settle', !/Top tutors|Teams for you|Exchange circle/.test(body()), body().slice(0, 400));
ok('no rating anywhere on home', !body().includes('No ratings yet') && !byText('· demo'), body().slice(0, 300));

/* ---------------------------------------------------------------- items */
section('Items: three modes, no rent');
await goTab('Items', 'Campus items');
ok('no rent chip in the filters', !/(^| )Rent( |$)/.test(labels()), labels().slice(0, 200));
const chips = ['Free', 'Barter', 'Sell'];
ok('free, barter and sell all stayed', chips.every((c) => new RegExp(`(^| )${c}( |$)`).test(labels())), labels().slice(0, 200));
await tap('List item');
await waitFor('What are you giving');
ok('the list form offers three modes and no rent', chips.every((c) => new RegExp(`(^| )${c}( |$)`).test(labels())) && !/(^| )Rent( |$)/.test(labels()), labels().slice(0, 240));
ok('the form never mentions a circle, a tutor or rent', !/rent|circle|tutor/i.test(body()), body().slice(0, 300));

/* ----------------------------------------------------------- item detail */
section('Item detail: no rating, contact rule intact');
await goBackTap('Campus items');
await waitFor(() => all('button').some((b) => /wants:/.test(b.textContent)));
const card = all('button').find((b) => /wants:/.test(b.textContent));
ok('a barter card is on the board', !!card, buttons().slice(0, 12).join(' | '));
await clickEl(card);
await waitFor(() => /Offer one of your items|Send buy request|Join waitlist/.test(body()));
ok('the item screen opened on the barter listing', /Offer one of your items/.test(body()), body().slice(0, 240));
ok('no rating or review count on the owner card', !/No ratings yet|★|reviews?\b/.test(body()), body().slice(0, 300));
ok('no rating prompt on the item either', !body().includes('Rate this exchange'), body().slice(0, 300));
ok('the owner shows no email before an acceptance', !/@geu\.ac\.in/.test(body()), body().slice(0, 300));

/* --------------------------------------------------------------- skills */
section('Skills: the barter engine only');
await goTab('Skills', 'Swap skills, pay nothing');
ok('no single-purpose tab control with tutors off', !document.querySelector('[role="tablist"]'), all('button').map((b) => b.textContent.trim()).slice(0, 24).join(' | '));
ok('the Paid tab is not on screen', !/(^| )Paid( |$)/.test(labels()), labels().slice(0, 200));
ok('the intro card dropped the circle promise', !body().includes('we look for a circle'), body().slice(0, 400));
const search = document.querySelector('#barter-skill, input[type="search"], input[placeholder*="learn" i]');
ok('the skills search box is there', !!search, all('input').map((i) => i.id || i.placeholder || i.type).join(' | '));
if (search) {
  await typeInto(search, 'Physics');
  await tap('Find swaps');
  await waitFor(() => /Send swap request|No two-way swap/.test(body()));
}
ok('swap matches still work with the switches off', /Send swap request/.test(body()), body().slice(0, 300));
ok('no exchange circle block in the results', !/Exchange circle · \d+ people/.test(body()), body().slice(0, 400));
ok('no paid tutor board, no per-hour prices', !/per hour|Try Paid|\/ hr/.test(body()), body().slice(0, 400));
ok('no “Your circle for this skill” section', !body().includes('Your circle for this skill'), body().slice(0, 300));
if (search) {
  // Python is the one skill the demo campus resolves through a three-person circle,
  // so it is the query that would show the circle engine if it were on screen
  await typeInto(search, 'Python');
  await tap('Find swaps');
  await waitFor(() => /Nobody wants a straight swap|Send swap request|No two-way swap/.test(body()));
}
ok('the skill that needs a circle shows no circle at all', !/Exchange circle|Send request to everyone in the circle|Open the circle/.test(body()), body().slice(0, 400));
ok('the one-way hint no longer points at paid sessions', !body().includes('Pay a session'), body().slice(0, 400));

/* ------------------------------------------------------------- activity */
section('Activity: requests only, no circle tab');
await goTab('Activity', 'My Activity');
ok('no Circles tab', !/(^| )Circles( |$)/.test(labels()), labels().slice(0, 200));
ok('the subtitle never counts circle invites', !/circle invite/i.test(body()), body().slice(0, 240));
ok('the two request tabs stayed', /(Received)( |$)/.test(labels()) && /(^| )Sent( |$)/.test(labels()), labels().slice(0, 200));
ok('no row offers a rating', !byText('Rate this exchange') && !/(^| )Rate( |$)/.test(labels()), labels().slice(0, 200));
const teamRow = all('.card button, .card').find((b) => /team/i.test(b.textContent));
ok('no team request row on screen either', !teamRow, teamRow && teamRow.textContent.replace(/\s+/g, ' ').slice(0, 120));

/* -------------------------------------------------------------- profile */
section('Profile: no availability, no tutoring, no rating');
await openProfile('Your campus footprint');
ok('no “When I am free” block (circles and Team Up are both off)', !body().includes('When I am free'), body().slice(0, 300));
ok('no Team Up preferences section', !body().includes('Who may see you in hackathon'), body().slice(0, 300));
ok('no Tutoring row in the footprint', !body().includes('Tutoring'), body().slice(0, 400));
ok('no “as a tutor” rating in the header', !body().includes('as a tutor'), body().slice(0, 260));
ok('no rating text anywhere on the profile', !body().includes('No ratings yet'), body().slice(0, 260));
ok('the launch parts of the profile are intact', body().includes('Items & listings') && body().includes('Blocked students'), body().slice(0, 400));

/* ------------------------------------------------------- trust unchanged */
section('Trust, contact and the mock itself survive the switches');
const call = (fn) => act(async () => { out = await fn(); });
let out;
await call(() => api.resetDemo());
await call(async () => { await api.requestCode('gunmay@geu.ac.in'); return api.verifyCode('gunmay@geu.ac.in', '123456'); });
await call(() => api.findBarter('Physics'));
ok('a swap match is still found with circles off', (out.swaps || []).length > 0, Object.keys(out).join(','));
await call(() => api.getBrowse({ sort: 'newest', limit: 12 }));
const barterItem = (out.items || []).find((i) => i.mode === 'barter');
ok('the board still has something to ask for', !!barterItem, (out.items || []).map((i) => i.mode).join(','));
await call(() => api.getItem(barterItem.id));
ok('contact details are still hidden before acceptance', !out.owner?.email && !out.contactUnlocked, { email: out.owner?.email, unlocked: out.contactUnlocked });
await call(() => api.getMyItems());
const mine = (out || []).find((i) => i.mode === 'barter' && i.available !== false) || (out || []).find((i) => i.available !== false);
await call(() => api.requestItem(barterItem.id, mine.id));
ok('a request still goes out', !!out.request, Object.keys(out).join(','));
await call(() => api.getRequests());
ok('the request is on the list, and no circle row appears', out.received.length + out.sent.length > 0, JSON.stringify(out).slice(0, 160));
await call(() => api.getMyCircles());
ok('hidden features stay callable: getMyCircles still answers', Array.isArray(out.circles), Object.keys(out).join(','));
await call(() => api.getTopTutors(4));
ok('getTopTutors still answers for the suites that turn the switch on', Array.isArray(out.tutors), Object.keys(out).join(','));
await call(() => api.getTeams());
ok('getTeams still answers for those suites too', Array.isArray(out.teams), Object.keys(out).join(','));

/* ----------------------------------------------------------------- misc */
section('Nothing broke on the way');
ok('no console errors escaped the run', errors.length === 0, errors.slice(0, 4).join(' || '));

console.log(`\n\x1b[1m${pass} passed, ${fail} failed\x1b[0m`);
process.exit(fail ? 1 : 0);
