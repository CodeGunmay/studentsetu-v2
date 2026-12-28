import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const home = dirname(fileURLToPath(import.meta.url));
const load = (name) => JSON.parse(readFileSync(resolve(home, name), 'utf8'));
const mail = load('email-templates.json');
const push = load('push-notifications.json');
const replies = load('moderator-replies.json');
const footer = 'Built by students, not an official Graphic Era app';
const events = ['request-received', 'request-accepted', 'waitlist-turn', 'circle-invite', 'team-application-received', 'team-application-accepted'];
assert.match(mail.status, /DRAFT/);
assert.match(push.status, /DRAFT/);
assert.match(replies.status, /DRAFT/);
assert.deepEqual(mail.templates.map((item) => item.id).sort(), ['sign-in-code', ...events, 'account-deleted'].sort());
assert.deepEqual(push.events.map((item) => item.id).sort(), [...events].sort());

for (const item of mail.templates) {
  assert.ok(item.subject && !/[\r\n]/.test(item.subject), `${item.id}: invalid subject`);
  const text = readFileSync(resolve(home, item.text), 'utf8');
  const html = readFileSync(resolve(home, item.html), 'utf8');
  assert.ok(text.includes(footer) && html.includes(footer), `${item.id}: missing footer`);
  assert.ok(text.includes('[support email]') && html.includes('[support email]'), `${item.id}: missing support placeholder`);
  assert.ok(html.includes('#4F46E5') && html.includes('#F59E0B'), `${item.id}: missing brand colours`);
  assert.ok(!/<(?:img|script|iframe)\b|javascript:/i.test(html), `${item.id}: external or executable content`);
  const fields = (value) => [...new Set(value.match(/\[[^\]]+\]/g) || [])].sort();
  assert.deepEqual(fields(text), fields(html), `${item.id}: text and HTML placeholders differ`);
  const esc = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#x27;');
  for (const paragraph of text.trim().split('\n\n').slice(0, -1)) {
    assert.ok(html.includes(esc(paragraph)), `${item.id}: text and HTML copy differ`);
  }
}
for (const item of push.events) {
  assert.ok(item.title.trim() && [...item.title].length <= 40, `${item.id}: title exceeds 40 characters`);
  assert.ok(item.body.trim() && [...item.body].length <= 90, `${item.id}: body exceeds 90 characters`);
  assert.ok(!/\[[^\]]+\]|@|https?:|sign-in code/i.test(item.title + item.body), `${item.id}: private or unresolved push text`);
}
assert.deepEqual(Object.keys(replies.reasons).sort(), ['scam', 'harassment', 'inappropriate', 'impersonation', 'exam-material', 'other'].sort());
for (const [reason, texts] of Object.entries(replies.reasons)) {
  assert.deepEqual(Object.keys(texts).sort(), ['acknowledgement', 'removed', 'no-action', 'reported-student-after-removal'].sort());
  assert.ok(Object.values(texts).every((text) => typeof text === 'string' && text.trim()), `${reason}: missing reply`);
}
console.log('PASS: 8 email pairs, 24 moderator replies, 6 push messages, brand colours, matching copy and character limits.');
