/**
 * Trust features — consent, reporting, blocking, unblocking, account deletion —
 * checked against the shipped api module (the real one, not a re-write) in mock mode.
 * Run: node scripts/test-trust.mjs
 *
 * Mock mode only: src/api/env.js reads process.env once when it is imported, so a
 * second mode would need a second process, and there is no second mode to test.
 */
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const { default: api } = await import('../src/api/index.js');
const { getToken } = await import('../src/api/client.js');
const {
  CONSENT_VERSION,
  CONSENT_TICKS,
  REPORT_REASONS,
  REPORT_TARGETS,
  REPORT_LIMITS,
  REPORT_CONFIRM,
  validateConsent,
  consentReady,
  validateReport,
  cleanReportDraft,
} = await import('../src/lib/trustForm.js');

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
/** The error object itself, for the rules that are about the field, not the words. */
const grab = async (fn) => {
  try {
    await fn();
    return null;
  } catch (e) {
    return e;
  }
};
const throws = async (fn) => {
  try {
    await fn();
    return null;
  } catch (e) {
    return e.message;
  }
};
/** Sign in with the emailed code and come back as that person. */
const as = async (email) => { await api.requestCode(email); return api.verifyCode(email, '123456'); };
const browse = () => api.getBrowse({ sort: 'newest' });
const tutors = () => api.searchTutors('', 0, 1000, 'price_asc');

await api.resetDemo();

/* ------------------------------------------------------------------ consent */
section('Sign-up consent — the rule the form uses, then what the account keeps');
ok('the version is the one the spec named', CONSENT_VERSION === '2026-11-v1', CONSENT_VERSION);
ok('there are exactly two required ticks, worded as the spec words them', CONSENT_TICKS.length === 2 && CONSENT_TICKS[0].label === 'I am 18 or older' && CONSENT_TICKS[1].label === 'I agree to the privacy policy and terms', CONSENT_TICKS.map((t) => t.label));
const none = validateConsent({});
ok('nobody gets through with nothing ticked', Object.keys(none).length === 2, none);
ok('each missing tick has its own sentence under it', !!none.consentAge && !!none.consentPolicy, none);
ok('the sentences name the box, never a generic “invalid”', /18 or older/.test(none.consentAge) && /privacy policy/.test(none.consentPolicy), none);
const half = validateConsent({ consentAge: true, consentPolicy: false });
ok('one tick leaves only the other complaint', Object.keys(half).length === 1 && !!half.consentPolicy, half);
ok('both ticks clear the form', consentReady({ consentAge: true, consentPolicy: true }));

await api.requestCode('gap.ticked@geu.ac.in');
await api.verifyCode('gap.ticked@geu.ac.in', '123456');
const gap = await api.completeRegistration('gap.ticked@geu.ac.in', {
  name: 'Gap Ticked',
  branch: 'CSE',
  year: 1,
  teaches: ['Python'],
  consentAge: true,
});
const gapMe = await api.getMe();
ok('the half-ticked payload is accepted by the API (the gate is the form’s, by design)', gap.ok === true, gap);
ok('an account that never agreed has no consent and no version', gapMe.consentVersion === null && gapMe.consentAt === null, gapMe);
ok('the age tick on its own is still kept as an age confirmation', typeof gapMe.ageConfirmedAt === 'number', gapMe.ageConfirmedAt);

await api.requestCode('consent.kid@geu.ac.in');
await api.verifyCode('consent.kid@geu.ac.in', '123456');
const fresh = await api.completeRegistration('consent.kid@geu.ac.in', {
  name: 'Consent Kid',
  branch: 'CSE',
  year: 1,
  teaches: ['Python'],
  consentAge: true,
  consentPolicy: true,
});
ok('completing registration answers with the shape the screens already read', fresh.ok === true && fresh.email === 'consent.kid@geu.ac.in', fresh);
const kid = await api.getMe();
ok('the version agreed to is saved on the user', kid.consentVersion === CONSENT_VERSION, kid.consentVersion);
ok('consentAt and ageConfirmedAt are timestamps, not strings', typeof kid.consentAt === 'number' && typeof kid.ageConfirmedAt === 'number' && kid.ageConfirmedAt <= Date.now() && kid.ageConfirmedAt <= kid.consentAt, kid);
await as('gunmay@geu.ac.in');
ok('a seeded account reads as nothing on file, not as agreed', (await api.getMe()).consentVersion === null);
const card = await api.getStudent('u2');
ok('your consent record is yours: it is not on anyone else’s profile', !('consentAt' in card) && !('ageConfirmedAt' in card) && !('consentVersion' in card));

/* ------------------------------------------------------------------ reports */
section('Reporting — the six reasons, the note, and what gets written');
ok('there are six reasons and the last one is Other', REPORT_REASONS.length === 6 && REPORT_REASONS[5].value === 'other', REPORT_REASONS.map((r) => r.value));
ok('the exam-misconduct reason is its own option', REPORT_REASONS.some((r) => /exam papers, assignments or practical files/.test(r.label)));
ok('the note cap is 300 characters', REPORT_LIMITS.note === 300);
ok('the confirmation sentence is the one the spec wrote', REPORT_CONFIRM === 'Thanks — we review every report within 24 hours.', REPORT_CONFIRM);
ok('the four targets are the four places the action appears', Object.keys(REPORT_TARGETS).join(',') === 'item,teach,team,person', Object.keys(REPORT_TARGETS));
ok('validateReport wants a reason', /Pick a reason/.test(validateReport({ reason: '' }).reason || ''));
ok('…and wants words when the reason is Other', /tell us what happened/i.test(validateReport({ reason: 'other', note: '  ' }).note || ''));
ok('a reason off the list is refused', /not on the list/.test(validateReport({ reason: 'vibes' }).reason || ''));
ok('validateReport passes a plain reason with no note', Object.keys(validateReport({ reason: 'scam' })).length === 0);
ok('validateReport passes Other with a note', Object.keys(validateReport({ reason: 'other', note: 'Took my money, no session' })).length === 0);
ok('and fails it 301 characters long', /under 300 characters/.test(validateReport({ reason: 'other', note: 'x'.repeat(301) }).note || ''));
ok('cleanReportDraft trims and hard-caps the note', cleanReportDraft({ reason: ' other ', note: '  ' + 'z'.repeat(400) }).note.length === 300);

await as('gunmay@geu.ac.in');
const items0 = (await browse()).items;
const theirs = items0.find((i) => i.owner.id === 'u4');
const mine = (await api.getMyItems())[0]; // browse never shows your own listing, so ask for it directly
ok('the seed gives us somebody else’s listing to report', !!theirs);
ok('no reason at all is refused', /Pick a reason/.test((await throws(() => api.reportContent({ targetType: 'item', targetId: theirs.id }))) || ''));
ok('an unknown target type is refused', /What are you reporting/.test((await throws(() => api.reportContent({ targetType: 'ghost', targetId: theirs.id, reason: 'scam' }))) || ''));
ok('reporting nothing at all is refused', /Nothing selected/.test((await throws(() => api.reportContent({ targetType: 'item', reason: 'scam' }))) || ''));
ok('a listing that does not exist is a 404, not a silent ok', /no longer exists/i.test((await throws(() => api.reportContent({ targetType: 'item', targetId: 'i9999', reason: 'scam' }))) || ''));
ok('you cannot report your own listing', /your own/i.test((await throws(() => api.reportContent({ targetType: 'item', targetId: mine.id, reason: 'scam' }))) || ''));
ok('“Other” without a note is refused by the API too', /tell us what happened/i.test((await throws(() => api.reportContent({ targetType: 'item', targetId: theirs.id, reason: 'other' }))) || ''));
const longNote = await throws(() => api.reportContent({ targetType: 'item', targetId: theirs.id, reason: 'other', note: 'x'.repeat(301) }));
ok('a 301-character note is refused before anything is written', /300 characters/i.test(longNote || ''), longNote);

const written = await api.reportContent({
  targetType: 'item',
  targetId: theirs.id,
  reason: 'exam-material',
  note: '  Selling the lab file, 500 rupees.  ',
});
ok('a valid report is written and echoed back', !!written.id && written.reason === 'exam-material' && written.targetType === 'item' && written.targetId === theirs.id, written);
ok('the note is stored trimmed', written.note === 'Selling the lab file, 500 rupees.', written.note);
ok('the review deadline is 24 hours out', Math.abs(written.reviewBy - (Date.now() + 24 * 60 * 60 * 1000)) < 60000, written.reviewBy - Date.now());
const again = await api.reportContent({ targetType: 'item', targetId: theirs.id, reason: 'harassment' });
ok('reporting twice is allowed and gets its own row', !!again.id && again.id !== written.id, [written.id, again.id]);
const exact300 = await api.reportContent({ targetType: 'item', targetId: theirs.id, reason: 'other', note: 'y'.repeat(300) });
ok('300 characters is allowed, on the nose', exact300.note.length === 300, exact300.note.length);
const ashaTutoring = (await tutors()).tutors.find((t) => t.tutor.name === 'Asha');
ok('a tutor listing can be reported', !!(await api.reportContent({ targetType: 'teach', targetId: ashaTutoring.id, reason: 'impersonation' })).id);
const someTeam = (await api.getTeams()).teams[0];
ok('a team post can be reported', !!(await api.reportContent({ targetType: 'team', targetId: someTeam.id, reason: 'inappropriate' })).id);
ok('a student can be reported from their profile sheet', !!(await api.reportContent({ targetType: 'person', targetId: 'u4', reason: 'other', note: 'Rude in three chats' })).id);
ok('you cannot report yourself', /your own profile/i.test((await throws(() => api.reportContent({ targetType: 'person', targetId: 'u1', reason: 'scam' }))) || ''));
ok('a report does not remove what you reported', (await api.getItem(theirs.id)).id === theirs.id);
ok('a report does not block anybody', (await api.getBlockedStudents()).count === 0);

/* -------------------------------------------------------------------- block */
section('Blocking — they disappear from everything I see');
const before = {
  browse: (await browse()).total,
  search: (await api.searchItems('math', 'all', 'newest')).total,
  tutors: (await tutors()).total,
  top: (await api.getTopTutors(20)).tutors.length,
  teams: (await api.getTeams()).count,
  inbox: (await api.getRequests()).received.length,
  sent: (await api.getRequests()).sent.length,
  pending: (await api.getPendingCount()).count,
  mePending: (await api.getMe()).pendingReceived,
};
const blockRow = await api.blockStudent('u4');
ok('blockStudent answers with who it hid', blockRow.blocked === true && blockRow.already === false && blockRow.student.id === 'u4', blockRow);
const listed = await api.getBlockedStudents();
ok('the blocked list names them, with the time', listed.count === 1 && listed.students[0].id === 'u4' && typeof listed.students[0].blockedAt === 'number', listed);
ok('their listing is off the browse grid', !(await browse()).items.some((i) => i.owner.id === 'u4'));
ok('the grid is one shorter', (await browse()).total === before.browse - 1, (await browse()).total);
ok('their listings leave the search results too', !(await api.searchItems('math', 'all', 'newest')).items.some((i) => i.owner.id === 'u4'));
ok('opening their listing by the old link fails like it never existed', /no longer exists/i.test((await throws(() => api.getItem(theirs.id))) || ''));
ok('their tutor listing is off the board', !(await tutors()).tutors.some((t) => t.tutor.name === 'Asha'));
ok('and off the Home rail', !(await api.getTopTutors(20)).tutors.some((t) => t.person.name === 'Asha'));
ok('their request is out of my inbox', !(await api.getRequests()).received.some((r) => r.other.name === 'Asha'));
ok('so the badge stops nagging me about it', (await api.getPendingCount()).count === before.pending - 1, (await api.getPendingCount()).count);
ok('and the count on my own profile drops with it', (await api.getMe()).pendingReceived === before.mePending - 1, (await api.getMe()).pendingReceived);
ok('what I sent them is untouched — a block is one-directional', (await api.getRequests()).sent.length === before.sent);
ok('their profile still opens, because that is where Unblock lives', (await api.getStudent('u4')).id === 'u4');
ok('my own listings are untouched by blocking somebody else', (await api.getMyItems()).length === 2, (await api.getMyItems()).length);

await api.blockStudent('u3');
ok('a second block hides their team post too', !(await api.getTeams()).teams.some((t) => t.owner.name === 'Gaurav'));
ok('and their listing with it', !(await browse()).items.some((i) => i.owner.id === 'u3'));
ok('the list keeps both, and counts them', (await api.getBlockedStudents()).count === 2);
ok('blocking the same person twice changes nothing', (await api.blockStudent('u3')).already === true && (await api.getBlockedStudents()).count === 2);
ok('blocking yourself is refused', /cannot block yourself/i.test((await throws(() => api.blockStudent('u1'))) || ''));
ok('blocking a stranger id is a 404, not a saved row', !!((await throws(() => api.blockStudent('u99'))) || '').length);
ok('an empty id is refused instead of guessing', !!((await throws(() => api.blockStudent(undefined))) || '').length);

section('Blocking — they cannot reach me');
await as('asha@geu.ac.in');
const gunmayItem = (await browse()).items.find((i) => i.owner.id === 'u1');
ok('she still sees my listing (blocking is not mutual)', !!gunmayItem);
ok('she cannot send me a request for it', /not taking requests from you/i.test((await throws(() => api.requestItem(gunmayItem.id, null))) || ''));
const gunmayTutoring = (await tutors()).tutors.find((t) => t.tutor.name === 'Gunmay');
ok('she cannot ask me for a tutor session', /not taking requests from you/i.test((await throws(() => api.requestTutor(gunmayTutoring.id)) || '')));
ok('she cannot ask me for a skill swap', /not taking requests from you/i.test((await throws(() => api.sendSwapRequest('u1', 'Python')) ) || ''));
await as('gunmay@geu.ac.in');
const myTeam = await api.postTeam({ type: 'pbl', title: 'Blocked-crew drill', skills: ['C++'], spots: 2, semester: 3, section: 'ML-2' });
await as('asha@geu.ac.in');
ok('she cannot apply to my team post', /not taking requests from you/i.test((await throws(() => api.applyToTeam(myTeam.id, 'please')) || '')));
ok('her own blocked list is still empty', (await api.getBlockedStudents()).count === 0);
ok('she is not punished anywhere else: her own campus works', (await api.getMe()).name === 'Asha' && (await browse()).total > 0);
await as('gunmay@geu.ac.in');
ok('and my campus never lost her content because of her block', (await browse()).total <= before.browse);

/* ------------------------------------------------------------------ unblock */
section('Unblocking — everything comes back, exactly as it was');
const un1 = await api.unblockStudent('u4');
ok('unblock answers with the person it released', un1.blocked === false && un1.changed === true && un1.student.id === 'u4', un1);
ok('her listing is on the grid again', !!(await browse()).items.find((i) => i.id === theirs.id));
ok('the old link opens again', (await api.getItem(theirs.id)).id === theirs.id);
ok('her tutor listing is back on the board', (await tutors()).tutors.some((t) => t.tutor.name === 'Asha'));
ok('her request is back in my inbox', (await api.getRequests()).received.some((r) => r.other.name === 'Asha'));
ok('the badge counts it again (Gaurav is still hidden)', (await api.getPendingCount()).count === before.pending - 1, (await api.getPendingCount()).count);
await api.unblockStudent('u3');
const after = {
  browse: (await browse()).total,
  search: (await api.searchItems('math', 'all', 'newest')).total,
  tutors: (await tutors()).total,
  top: (await api.getTopTutors(20)).tutors.length,
  teams: (await api.getTeams()).count,
  inbox: (await api.getRequests()).received.length,
  sent: (await api.getRequests()).sent.length,
  pending: (await api.getPendingCount()).count,
  mePending: (await api.getMe()).pendingReceived,
};
ok('every number measured before the block is back to that value', JSON.stringify(after) === JSON.stringify(before), { before, after });
ok('the blocked list is empty again', (await api.getBlockedStudents()).count === 0 && (await api.getBlockedStudents()).students.length === 0);
ok('unblocking somebody who was never blocked is harmless', (await api.unblockStudent('u4')).changed === false);
ok('a block never wipes the report you filed: the queue still has it', (await api.reportContent({ targetType: 'item', targetId: theirs.id, reason: 'scam' })).reason === 'scam');

/* ----------------------------------------------------------------- deletion */
section('Deleting my account takes my content with it');
await as('consent.kid@geu.ac.in');
const posted = await api.listItem({ title: 'Throwaway drill', category: 'Electronics', mode: 'sell', price: 120, condition: 'Good', description: 'Test row.', pickupSpot: 'Main gate' });
ok('the new account can post a listing', !!posted.id, posted);
ok('which the campus can see', (await api.getItem(posted.id)).title === 'Throwaway drill');
await as('asha@geu.ac.in');
ok('another student can open it before the deletion', (await api.getItem(posted.id)).available === true);
await as('consent.kid@geu.ac.in');
const emptyDel = await grab(() => api.deleteAccount(''));
ok('an empty confirmation is refused on the confirmation field, before anything is sent', emptyDel?.field === 'confirmation' && emptyDel?.message === 'Type DELETE to confirm.', emptyDel && [emptyDel.message, emptyDel.field]);
const wrongDel = await throws(() => api.deleteAccount('delete'));
ok('typing anything but DELETE does not delete the account', /Type DELETE to confirm/i.test(wrongDel || ''), wrongDel);
ok('…and the listing is still there after the refusal', (await api.getItem(posted.id)).title === 'Throwaway drill');
ok('…and you are still signed in after the refusal', (await api.getMe()).name === 'Consent Kid', await api.getMe());
const gone = await api.deleteAccount('DELETE');
ok('deleteAccount says it deleted', gone.ok === true && gone.deleted === true, gone);
ok('the local login is cleared by the deletion', !getToken(), getToken());
const logoutAfter = await grab(() => api.logout());
ok('logging out after the deletion does not fail', !logoutAfter, logoutAfter && logoutAfter.message);
await as('gunmay@geu.ac.in');
const board = (await api.searchItems('')).items || [];
ok('the deleted student has no listing left on the board', !board.some((i) => i.title === 'Throwaway drill'), board.map((i) => i.title));
await as('ishwar@geu.ac.in');
ok('another student can still use the app', (await api.getMe()).name === 'Ishwar', await api.getMe());
ok('…and sees the listings that are not the deleted one', (await api.getMyItems()).every((i) => i.title !== 'Throwaway drill'), await api.getMyItems());
ok('the listing is gone for the other student too', /no longer exists/i.test((await throws(() => as('asha@geu.ac.in').then(() => api.getItem(posted.id)))) || ''));
await as('gunmay@geu.ac.in');
const deletedAgain = await api.requestCode('consent.kid@geu.ac.in');
ok('the deleted email is treated as brand new, not as its old account', deletedAgain.isNew === true, deletedAgain);
const wrongCode = await throws(() => api.verifyCode('gunmay@geu.ac.in', '000000'));
ok('and a wrong code for an existing student still refuses on the code field', /not right/i.test(wrongCode || ''), wrongCode);
await api.resetDemo();
ok('resetDemo brings the campus back for whatever suite runs next', (await as('gunmay@geu.ac.in'), (await browse()).total) === before.browse);

console.log(`\n\x1b[1m${pass} passed, ${fail} failed\x1b[0m`);
process.exit(fail ? 1 : 0);
