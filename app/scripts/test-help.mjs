import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { helpPages, safetyTips } from '../src/content/help.js';

for (const page of helpPages) {
  const words = page.paragraphs.join(' ').split(/\s+/).length;
  assert.ok(words >= 150 && words <= 300, `${page.id}: help length`);
}
const errors = [];
const console = new VirtualConsole();
console.on('jsdomError', (error) => errors.push(error.message));
console.on('error', (...parts) => errors.push(parts.join(' ')));
const dom = new JSDOM('<div id="root"></div>', { url: 'https://studentsetu.local/', pretendToBeVisual: true, virtualConsole: console });
for (const name of ['window', 'document', 'HTMLElement', 'Element', 'Event', 'MouseEvent', 'KeyboardEvent', 'localStorage']) {
  Object.defineProperty(globalThis, name, { value: name === 'window' ? dom.window : dom.window[name], configurable: true, writable: true });
}
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.getComputedStyle = dom.window.getComputedStyle;
globalThis.requestAnimationFrame = (next) => setTimeout(() => next(Date.now()), 0);
globalThis.cancelAnimationFrame = clearTimeout;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
localStorage.setItem('setu.token', 'u1');
localStorage.setItem('setu.intro', '1');
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
const { default: App } = await import('../src/App.jsx');
const { AppProvider } = await import('../src/context/AppContext.jsx');
const wait = (time) => new Promise((done) => setTimeout(done, time));
const text = () => document.body.textContent;
const click = async (button) => {
  assert.ok(button, 'Expected navigation button');
  await act(async () => { button.click(); await wait(50); });
};
const button = (label) => [...document.querySelectorAll('button')].find((item) => item.textContent.includes(label));
async function until(test) {
  for (let n = 0; n < 100; n++) {
    await act(async () => { await wait(100); });
    if (test()) return;
  }
  assert.fail('Screen did not finish loading');
}
const root = createRoot(document.getElementById('root'));
try {
  await act(async () => { root.render(<AppProvider><App /></AppProvider>); });
  await until(() => text().includes('Hi, Gunmay'));
  await click(document.querySelector('button[aria-label="Open your profile"]'));
  await until(() => text().includes('Help and safety'));
  await click(button('Help and safety'));
  assert.equal(document.querySelector('h1').textContent, 'Help and safety');
  for (const page of helpPages) {
    await click(button(page.title));
    assert.equal(document.querySelector('h1').textContent, page.title);
    for (const paragraph of page.paragraphs) assert.ok(text().includes(paragraph), `${page.id}: missing copy`);
    assert.ok(text().includes('Built by students, not an official Graphic Era app'));
    await click(document.querySelector('button[aria-label="Go back"]'));
    assert.equal(document.querySelector('h1').textContent, 'Help and safety');
  }
  await click(button('Meeting safely on campus'));
  assert.equal(document.querySelectorAll('ol li').length, 10);
  for (const tip of safetyTips) assert.ok(text().includes(tip));
  await click(document.querySelector('button[aria-label="Go back"]'));
  await click(document.querySelector('button[aria-label="Go back"]'));
  assert.ok(text().includes('Delete my account'), 'Back returns to Profile');
} finally {
  await act(async () => { root.unmount(); });
  dom.window.close();
}
assert.deepEqual(errors, [], 'No rendering errors');
globalThis.console.log('PASS: Profile help link, all 5 complete articles, 10 safety tips, footer and back navigation.');
