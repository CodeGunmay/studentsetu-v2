/**
 * The trust features where a student actually meets them: the consent gate on the
 * registration form, the report sheet, and the block confirm on a profile sheet.
 *
 * HOW IT RUNS: the real `src/App.jsx` in jsdom against the mock api — the same
 * harness scripts/smoke.mjs uses, so a passing line here means a real tap on a real
 * button. This file is about the parts an API test cannot see: that the button is
 * *off* until both boxes are ticked, that a sheet refuses without a reason, and that
 * blocking a student visibly removes their listing from the grid.
 *
 * Run: node scripts/run.mjs scripts/test-trust-ui.mjs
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

// logged out, and no intro slides: this suite starts at the front door on purpose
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
const { contentKinds } = await import('../src/lib/format.js');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const body = () => document.body.textContent.replace(/\s+/g, ' ');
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
/** The top bar's back control has no text, only a name for the screen reader. */
const tapBack = async (expect) => {
  const el = document.querySelector('button[aria-label="Go back"]');
  if (!el) {
    ok('tap “Go back”', false, 'no back button in the top bar');
    return false;
  }
  await clickEl(el);
  return expect == null ? true : waitFor(expect);
};
/** There is no Profile tab: the avatar in the top bar is the door. */
const openProfile = async (expect) => {
  const el = document.querySelector('button[aria-label="Open your profile"]');
  if (!el) {
    ok('tap “your profile”', false, 'no avatar button in the top bar');
    return false;
  }
  await clickEl(el);
  return expect == null ? true : waitFor(expect);
};
const type = async (id, value) => {
  const el = document.getElementById(id);
  const proto = el.tagName === 'TEXTAREA' ? dom.window.HTMLTextAreaElement.prototype : dom.window.HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
};
const pick = async (id, value) => {
  const el = document.getElementById(id);
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value').set;
  await act(async () => {
    setter.call(el, value);
    el.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
};
const tick = async (id) => {
  const el = document.getElementById(id);
  if (!el) {
    ok(`tick “${id}”`, false, 'no such control');
    return false;
  }
  await clickEl(el);
  return true;
};

const root = createRoot(document.getElementById('root'));
await act(async () => {
  root.render(
    <AppProvider>
      <App />
    </AppProvider>
  );
});

const joinButton = () => byText('Join StudentSetu');

/* ------------------------------------------------------------------ consent */
section('The consent gate is part of the form, not a note under it');
ok('the app opens at the front door', await waitFor('Enter your college email'), body().slice(0, 160));
await type('login-email', 'person@gmail.com');
await tap('Send code', 'College emails must end with @geu.ac.in');
ok('a non-college email is refused before any code is sent', body().includes('College emails must end with @geu.ac.in'), body().slice(0, 240));
await type('login-email', 'trust.tester@geu.ac.in');
await tap('Send code', 'We sent a code to trust.tester@geu.ac.in');
ok('a new email hands over to the code screen', body().includes('We sent a code to trust.tester@geu.ac.in'), body().slice(0, 240));
await type('verify-code', '000000');
await tap('Confirm and continue', 'That code is not right');
ok('a wrong code shows its error under the field', body().includes('That code is not right') && document.getElementById('verify-code')?.getAttribute('aria-invalid') === 'true', body().slice(0, 240));
await type('verify-code', '123456');
await tap('Confirm and continue', 'Verified email: trust.tester@geu.ac.in');
ok('the right code opens the profile form', body().includes('Create your profile'), body().slice(0, 240));
ok('the register form is on screen', body().includes('Create your profile'), body().slice(0, 200));
ok('the panel says what is collected', body().includes('What we collect and why'), body().slice(0, 300));
ok('…names the skills, the free time and the listings', body().includes('The skills you teach and want to learn') && body().includes('When you are free') && body().includes('Your listings (with any photos and the pickup spot), tutor listings and requests'));
ok('…says contact details unlock only after acceptance', body().includes('Contact details are shared only after a request is accepted'));
ok('…and that the account can be deleted', body().includes('You can delete your account any time'));
ok('…and names the optional WhatsApp number', body().includes('Your WhatsApp number, if you add one'), body().slice(0, 300));
await type('reg-name', 'Trust Tester');
await pick('reg-branch', 'CSE');
await pick('reg-year', '2');
ok('the form is filled and the verified email is shown', body().includes('Verified email: trust.tester@geu.ac.in'), body().slice(0, 200));
ok('the button is off while neither box is ticked', joinButton()?.disabled === true, { disabled: joinButton()?.disabled });
ok('both boxes are real checkboxes, off to start', document.getElementById('reg-consent-age')?.getAttribute('aria-checked') === 'false' && document.getElementById('reg-consent-policy')?.getAttribute('aria-checked') === 'false');
await tap('Read the privacy policy', '[Final text to be added]');
ok('the link opens the privacy page, not a dead line of copy', body().includes('[Final text to be added]'), body().slice(0, 240));
ok('the legal page says its text is not written yet', body().includes('Final text to be added') && !body().includes('we may share your data with'));
ok('the page is titled, so it is a document and not a modal', body().includes('Privacy policy'), body().slice(0, 200));
ok('nothing that reads like legal wording was written for us', !/whereas|hereby|shall be deemed|we reserve the right/i.test(body()), body().slice(0, 200));
await tapBack();
ok('back on the form, which is still the form', !!document.getElementById('reg-consent-age') && !!document.getElementById('reg-name'));
// Honest note: reading the policy and coming back starts the register form again —
// its state lives in the screen, and this app keeps no draft store. So the fields are
// filled again here the way a student would refill them, and the ticks are re-checked
// below for the same reason.
await type('reg-name', 'Trust Tester');
await pick('reg-branch', 'CSE');
await pick('reg-year', '2');
ok('the button is off again on a fresh form', joinButton()?.disabled === true, { disabled: joinButton()?.disabled });
await tick('reg-consent-age');
ok('one tick is not enough: the button stays off', joinButton()?.disabled === true && document.getElementById('reg-consent-age').getAttribute('aria-checked') === 'true');
await tick('reg-consent-policy');
ok('both ticks, and the button is live', joinButton()?.disabled === false);
await tap('Join StudentSetu', 'Hi, Trust');
ok('and the new student is signed in', body().includes('Hi, Trust'), body().slice(0, 200));

/* ------------------------------------------------------------------ reports */
section('Reporting a listing, from the listing');
const grid0 = (await api.getBrowse({ sort: 'newest' })).items;
const ashasItem = grid0.find((i) => i.owner.id === 'u4');
const someoneElses = grid0.find((i) => i.owner.id !== 'u4');
await tap('Items', 'Sort');
await tap('Browse');
const card = all('a, button').find((el) => el.textContent.includes(ashasItem.title));
ok('her listing is in the grid to begin with', !!card, body().slice(0, 200));
await clickEl(card);
ok('the detail screen opened', await waitFor('Report this listing'), body().slice(0, 200));
await tap('Report this listing', 'Send report');
ok('the sheet is titled for what you are reporting', body().includes('Report this listing'), body().slice(0, 300));
ok('it says a person reads it, inside the sheet', body().includes('A person on this campus reads every report'));
ok('all six reasons are listed', ['Scam or fraud', 'Harassment', 'Inappropriate content', 'Impersonation', 'Selling exam papers, assignments or practical files', 'Other'].every((r) => body().includes(r)), body().slice(0, 400));
ok('and it is not a block by another name', body().includes('not a block'), body().slice(0, 300));
await tap('Send report');
ok('sending with no reason picked does nothing but say so', await waitFor('Pick a reason so we know what to look at'), body().slice(0, 300));
await tap('Selling exam papers, assignments or practical files');
await tap('Send report', 'Thanks — we review every report');
ok('the toast is the sentence the spec wrote', await waitFor('Thanks — we review every report within 24 hours.'), body().slice(0, 300));
ok('the listing is still there — reporting is not removing', body().includes(ashasItem.title), body().slice(0, 200));
await tap('Report this listing');
await tap('Other');
ok('“Other” asks for a note, and shows the 300 limit', body().includes('300'), body().slice(0, 400));
await tap('Send report');
ok('“Other” with no note refuses to send, and says where', await waitFor('tell us what happened'), body().slice(0, 300));
ok('the box caps typing at the 300-character limit', document.getElementById('report-note')?.getAttribute('maxlength') === '300', document.getElementById('report-note')?.getAttribute('maxlength'));
// A paste does not obey the attribute in every engine, so the validator caps it at send.
await type('report-note', 'x'.repeat(301));
await tap('Send report');
ok('a 301-character paste is refused by the validator as well', await waitFor('under 300 characters'), body().slice(0, 200));
await type('report-note', 'Asked for 500 rupees for the lab file, then never sent it.');
await tap('Send report');
ok('a real note sends, and the same sentence confirms it', await waitFor('Thanks — we review every report within 24 hours.'), body().slice(0, 240));
ok('the complaint about the long note is gone', !body().includes('under 300 characters'), body().slice(0, 200));

/* ------------------------------------------------------------------- block */
section('Blocking a student, from their profile sheet');
await tap('Profile', 'Block student');
ok('the sheet shows their skills, not a wall of text', body().includes('Block student') && body().includes('Report'), body().slice(0, 300));
await tap('Block student', 'One tap to undo it');
ok('the confirm step names what happens', body().includes('Block this student?') && body().includes('One tap to undo it, in Profile'), body().slice(0, 300));
await tap('Cancel');
ok('Cancel leaves them visible', !body().includes('Blocked Asha') && !!byText('Block student'));
await tap('Block student');
await tap('Block');
// Wait for the sentence, not the word: the sheet's own copy contains “Blocked students”
// while the confirm step is up, so a loose match would pass before the toast exists.
const kinds = contentKinds(api);
ok(
  'the toast says exactly what the block does',
  await waitFor(`Blocked Asha — their ${kinds} and requests are hidden from you`),
  body().slice(-260)
);
ok('the sheet closes itself once it is done', await waitFor(() => !body().includes('Block this student?')), body().slice(-200));
ok('and the block is on the record', (await api.getBlockedStudents()).students.map((row) => row.id).join(',') === 'u4');
await tap('Items', 'Sort');
await tap('Browse');
ok('the grid is on the Browse tab and full of other people’s listings', body().includes(someoneElses.title), body().slice(0, 300));
ok('their listing is gone from the grid', !body().includes(ashasItem.title), body().slice(0, 300));
// The list arrives a beat after the section header (the mock answers, then commits), so
// wait for the row itself rather than the heading.
await openProfile(() => !!byText('Unblock'));
ok('Profile lists the block, so it can be undone', body().includes('Blocked students') && body().includes('Asha'), ' | ' + body().slice(320, 1200));
await tap('Unblock', 'Nothing hidden');
ok('the list says so the moment it is empty', body().includes('Nothing hidden'), body().slice(0, 300));
await tap('Items', 'Sort');
await tap('Browse');
ok('Unblock puts the listing straight back on the grid', await waitFor(() => body().includes(ashasItem.title)), body().slice(0, 300));

// React's own "not wrapped in act" warning is a harness artifact, not an app bug:
// a notify() from the mock api can land between two acts. Anything else is a failure.
const real = errors.filter((e) => !/not wrapped in act/.test(e));
ok('no console errors escaped the run', real.length === 0, real.slice(0, 3).join(' | '));
console.log(`\n\x1b[1m${pass} passed, ${fail} failed\x1b[0m`);
process.exit(fail ? 1 : 0);
