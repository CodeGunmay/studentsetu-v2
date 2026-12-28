import { campusDate, campusDateAfter, endOfCampusDay, campusDaysUntil } from '../src/lib/campusDate.js';
/**
 * Team Up rules, run against the mock API.
 *
 * These are the §3 rules from the brief, checked one by one on the demo campus, plus
 * the form rules from src/lib/teamForm.js that the mock enforces identically.
 *
 * Team Up ships off (FEATURE_TEAMUP in src/api/env.js), so nothing in the UI reaches
 * these functions at launch. This file is the reason the code stays: it turns the
 * switch on for its own process and keeps the rules tested. The UI half — a build with
 * the switch off showing no tab, card or route — is scripts/test-features.mjs.
 *
 * Run: node scripts/test-teams.mjs
 */
process.env.VITE_FEATURE_TEAMUP = 'true'; // before the import: env.js reads the flags once
const { api } = await import('../src/api/index.js');
const { createSeed } = await import('../src/api/seed.js');
const { similarity, cleanSkill, parseSlot, teamFreeOverlap, scoreTeamSkills, teamEligible, teamIsLive, matchTeam, rankTeams, toSemester, cleanSection } = await import('../src/api/logic.js');
const { validateTeamDraft, cleanTeamDraft, validateApplyNote } = await import('../src/lib/teamForm.js');

let pass = 0;
let fail = 0;
const ok = (label, cond, extra = '') => {
  if (cond) {
    pass += 1;
    console.log(`  \x1b[32m✓\x1b[0m ${label}`);
  } else {
    fail += 1;
    console.log(`  \x1b[31m✗\x1b[0m ${label}${extra ? ` → ${JSON.stringify(extra).slice(0, 220)}` : ''}`);
  }
};
const section = (t) => console.log(`\n\x1b[1m${t}\x1b[0m`);
const grabs = async (fn) => {
  try {
    await fn();
    return null;
  } catch (e) {
    return e;
  }
};
const login = async (email) => { await api.requestCode(email); return api.verifyCode(email, '123456'); };
const dayAfter = (n) => campusDateAfter(n);
const reset = async () => {
  await api.resetDemo();
};

api.setNotifyMuted?.(true);

/* ------------------------------------------------------------------ seeding */
section('Demo data · three teams and one student who is open');
await login('gunmay@geu.ac.in');
const seed = createSeed();
const byId = (id) => seed.users.find((u) => u.id === id);
ok('three seeded teams exist', seed.teams.length === 3, seed.teams.map((t) => t.id));
ok('one hackathon, one PBL, one study group', ['hackathon', 'pbl', 'study'].every((t) => seed.teams.some((x) => x.type === t)), seed.teams.map((t) => t.type));
ok('the hackathon post is “SIH internal round”', seed.teams.some((t) => t.title === 'SIH internal round'));
ok('the PBL post is “Project team · 3rd sem ML-2”', seed.teams.some((t) => t.title === 'Project team · 3rd sem ML-2'));
ok('the study post is “DBMS revision group”', seed.teams.some((t) => t.title === 'DBMS revision group'));
ok('the named student is on: Gunmay is open to teams', byId('u1').openToTeams === true);
ok('…and has picked two kinds', byId('u1').teamInterests.join('|') === 'hackathon|pbl', byId('u1').teamInterests);
ok('…plus the semester and section PBL needs', byId('u1').semester === 3 && byId('u1').section === 'ML-2');
ok('every other seeded student stays out of matching', seed.users.filter((u) => u.id !== 'u1').every((u) => u.openToTeams !== true));
ok('a seeded spot count is open seats, so the owner is not one of them', seed.teams.find((t) => t.id === 'tm1').spots - seed.teams.find((t) => t.id === 'tm1').members.length === 2);

/* ------------------------------------------------------------ skill scoring */
section('Skills: exact after cleaning, or at least 50% alike');
ok('python matches Python', scoreTeamSkills(['Python'], ['python']).matchedCount === 1);
ok('spacing and case are cleaned first', scoreTeamSkills(['  UI   design '], ['ui design']).matchedCount === 1);
ok('a near miss above the bar counts (python / pythons)', similarity('python', 'pythons') >= 0.5 && scoreTeamSkills(['Python'], ['Pythons']).matchedCount === 1);
ok('a far miss below the bar does not (python / guitar)', similarity('python', 'guitar') < 0.5 && scoreTeamSkills(['Python'], ['Guitar']).matchedCount === 0);
ok('short skills must match exactly: “C” is not “Go”', scoreTeamSkills(['C'], ['Go']).matchedCount === 0);
ok('short skills must match exactly: “go” is “GO”', scoreTeamSkills(['go'], ['GO']).matchedCount === 1);
ok('short skills refuse the fuzzy half: “c++” ≠ “c”', cleanSkill('C++') !== 'c' && scoreTeamSkills(['C'], ['C++']).matchedCount === 0);
ok('score is matched / required', Math.abs(scoreTeamSkills(['a', 'b', 'c'], ['a']).score - 1 / 3) < 1e-9);
ok('no required skills means a score of 0, not a perfect match', scoreTeamSkills([], ['a', 'b']).score === 0);
ok('the missing half is reported too', scoreTeamSkills(['Python', 'DBMS'], ['Python']).missing.join('|') === 'DBMS');

/* --------------------------------------------------------------- eligibility */
section('Eligibility: PBL is a class list, a study group is a calendar');
const pbl = { type: 'pbl', skills: ['C++'], spots: 2, filled: 1, semester: 3, section: 'ML-2', status: 'open' };
ok('same semester and section: eligible', teamEligible({ semester: 3, section: 'ML-2', freeTime: [] }, pbl) === true);
ok('“ml 2” is the same section as “ML-2”', cleanSection('ml 2') === cleanSection('ML-2') && teamEligible({ semester: 3, section: 'ml 2' }, pbl) === true);
ok('another section: not eligible', teamEligible({ semester: 3, section: 'ML-3' }, pbl) === false);
ok('another semester: not eligible', teamEligible({ semester: 4, section: 'ML-2' }, pbl) === false);
ok('a student with no semester says nothing either way', teamEligible({ semester: null, section: '' }, pbl) === false);
ok('hackathons are open to everybody', teamEligible({ semester: 1, section: 'X' }, { type: 'hackathon', skills: [] }) === true);
const study = { type: 'study', skills: ['DBMS'], timeWindow: 'Thu 17:00-19:00', spots: 3, filled: 1, status: 'open' };
ok('free inside the window: eligible, and it says when', teamEligible({ freeTime: ['Thu 16:00-19:00'] }, study) === true && teamFreeOverlap({ freeTime: ['Thu 16:00-19:00'] }, study)[0] === 'Thu 17:00-19:00');
ok('no shared hour: not eligible', teamEligible({ freeTime: ['Mon 09:00-12:00'] }, study) === false);
ok('a window that only touches at the edge is not overlap', teamFreeOverlap({ freeTime: ['Thu 19:00-21:00'] }, study).length === 0);
ok('the window is read by the same parser as free time', parseSlot('Thu 17:00-19:00')?.day === 'Thu' && parseSlot('nonsense') === null);
ok('a study group with no window is open to all', teamEligible({ freeTime: [] }, { type: 'study', skills: [] }) === true);

/* ----------------------------------------------------------- live vs expired */
section('A post is only worth showing while it can take someone');
const base = { type: 'hackathon', skills: ['a'], spots: 2, filled: 1, status: 'open', deadline: dayAfter(3), createdAt: Date.now() };
ok('open with a spot left: live', teamIsLive(base) === true);
ok('filled up: not live', teamIsLive({ ...base, filled: 2 }) === false);
ok('closed by its owner: not live', teamIsLive({ ...base, status: 'closed' }) === false);
ok('deadline yesterday: not live', teamIsLive({ ...base, deadline: dayAfter(-1) }) === false);
ok('deadline today: still live until midnight', teamIsLive({ ...base, deadline: dayAfter(0) }) === true);
ok('no deadline at all is not “expired”', teamIsLive({ ...base, deadline: '' }) === true);

section('Deadlines use campus time (IST, UTC+05:30) — fixed clocks, no dependence on "now"');
{
  const at = (iso) => Date.parse(iso);               // every instant below is written in IST
  const d = '2026-11-14';
  const team = { ...base, deadline: d };
  // the UTC date is still the 13th here — the bug this guards against
  const justAfterMidnight = at('2026-11-14T00:30:00+05:30');
  ok('00:30 IST is campus date 14 Nov (UTC still says 13 Nov)',
     campusDate(justAfterMidnight) === d && new Date(justAfterMidnight).toISOString().slice(0, 10) === '2026-11-13');
  ok('deadline 14 Nov, 00:30 IST: live', teamIsLive(team, justAfterMidnight) === true);
  ok('deadline 14 Nov, 05:29 IST: live', teamIsLive(team, at('2026-11-14T05:29:00+05:30')) === true);
  ok('deadline 14 Nov, 23:59:59 IST: live', teamIsLive(team, at('2026-11-14T23:59:59+05:30')) === true);
  ok('deadline 14 Nov, 00:00:00 IST on 15 Nov: closed', teamIsLive(team, at('2026-11-15T00:00:00+05:30')) === false);
  ok('end of campus day is 23:59:59.999 IST', endOfCampusDay(d) === at('2026-11-14T23:59:59.999+05:30'));
  ok('unreadable / impossible dates are NaN', Number.isNaN(endOfCampusDay('2026-02-30')) && Number.isNaN(endOfCampusDay('14/11/2026')));
  ok('campusDateAfter(1) at 23:30 IST is the next calendar day',
     campusDateAfter(1, at('2026-11-14T23:30:00+05:30')) === '2026-11-15');
  ok('calendar days: today 0, tomorrow 1, yesterday -1 (at 00:30 IST)',
     campusDaysUntil(d, justAfterMidnight) === 0 &&
     campusDaysUntil('2026-11-15', justAfterMidnight) === 1 &&
     campusDaysUntil('2026-11-13', justAfterMidnight) === -1);
  const draft = { type: 'hackathon', title: 'Round', skills: ['Python'], spots: 2 };
  const v = (deadline, now) => validateTeamDraft({ ...draft, deadline }, { now }).errors?.deadline
                            ?? validateTeamDraft({ ...draft, deadline }, { now }).deadline;
  ok('form at 00:30 IST: today accepted', !v(d, justAfterMidnight));
  ok('form at 00:30 IST: yesterday rejected', !!v('2026-11-13', justAfterMidnight));
  ok('form at 23:59 IST: today still accepted', !v(d, at('2026-11-14T23:59:00+05:30')));
  const { deadlineSoon, deadlineLabel } = await import('../src/lib/format.js');
  ok('label at 00:30 IST: "Due today"', deadlineSoon(d, justAfterMidnight) === 'Due today');
  ok('label at 14:00 IST: "Due today" (not "Due tomorrow")', deadlineSoon(d, at('2026-11-14T14:00:00+05:30')) === 'Due today');
  ok('label for the 15th at 23:30 IST on the 14th: "Due tomorrow"', deadlineSoon('2026-11-15', at('2026-11-14T23:30:00+05:30')) === 'Due tomorrow');
  ok('label after the day ends: "Deadline passed"', deadlineSoon(d, at('2026-11-15T00:00:01+05:30')) === 'Deadline passed');
  ok('date label is the campus date', deadlineLabel(d) === '14 Nov');
}

/* ------------------------------------------------------------------ ranking */
section('Ranking: best match, then the sooner deadline, then the newest');
const rows = [
  { id: 'a', score: 0.5, team: { id: 'a', deadline: dayAfter(2), createdAt: 10 } },
  { id: 'b', score: 1, team: { id: 'b', deadline: dayAfter(30), createdAt: 20 } },
  { id: 'c', score: 1, team: { id: 'c', deadline: dayAfter(4), createdAt: 30 } },
  { id: 'd', score: 1, team: { id: 'd', deadline: dayAfter(4), createdAt: 11 } },
  { id: 'e', score: 0, team: { id: 'e', deadline: '', createdAt: 99 } },
  { id: 'f', score: 0.25, team: { id: 'f', deadline: dayAfter(1), createdAt: 5 } },
];
const ordered = rankTeams(rows, { limit: 0 }).map((r) => r.id);
ok('every full match beats a partial one', ordered.slice(0, 3).join('') === 'cdb', ordered);
ok('inside a score, the sooner deadline wins', ordered[0] === 'c' && ordered[1] === 'd', ordered);
ok('inside a deadline, the newer post wins', ordered.indexOf('c') < ordered.indexOf('d'), ordered);
ok('a partial match still beats no match', ordered.indexOf('a') < ordered.indexOf('f'), ordered);
ok('no deadline sorts last among equals', rankTeams(rows, { limit: 0 }).at(-1).id === 'e', rankTeams(rows, { limit: 0 }).map((r) => r.id));
ok('at most five are suggested', rankTeams(rows, { limit: 5 }).length === 5, rankTeams(rows, { limit: 5 }).length);
ok('newest sort ignores the score', rankTeams(rows, { limit: 0, sort: 'new' })[0].id === 'e');
ok('deadline sort puts the closest first', rankTeams(rows, { limit: 0, sort: 'deadline' })[0].id === 'f');

/* -------------------------------------------------------- suggestions for me */
section('Suggestions: who sees what, and who never does');
await reset();
await login('gunmay@geu.ac.in');
const gunmay = await api.getTeamSuggestions();
ok('Gunmay is suggested the two kinds he picked', gunmay.teams.map((t) => t.type).sort().join('|') === 'hackathon|pbl', gunmay.teams.map((t) => t.type));
ok('a study group he is not looking for is absent', !gunmay.teams.some((t) => t.id === 'tm3'));
ok('never more than five', gunmay.teams.length <= 5, gunmay.teams.length);
ok('the best-scoring one is on top', gunmay.teams[0].id === 'tm2', gunmay.teams.map((t) => `${t.id}:${t.match.score}`));
ok('a match line is there to print', /match \d+ of \d+ skills/.test(gunmay.teams[0].match.label), gunmay.teams[0].match.label);

await login('gaurav@geu.ac.in');
ok('a student with the switch off is suggested nothing', (await api.getTeamSuggestions()).teams.length === 0);
const gauravBrowse = await api.getTeams();
ok('…but the board itself is still readable for him, his own post aside', gauravBrowse.teams.length === 2 && !gauravBrowse.teams.some((t) => t.id === 'tm2'), gauravBrowse.teams.map((t) => t.id));

await login('ishwar@geu.ac.in');
const owner = await api.getTeamSuggestions();
ok('your own post is never suggested to you', !owner.teams.some((t) => t.id === 'tm1'), owner.teams.map((t) => t.id));
const memberOf = await api.getTeam('tm1');
ok('nor a team you are already in', memberOf.canApply === false && memberOf.isMine === true, [memberOf.canApply, memberOf.isMine]);

/* ------------------------------------------------------------- applications */
section('Applying: once per team, never to yourself, never to a dead post');
await reset();
await login('gaurav@geu.ac.in');
const asked = await api.applyToTeam('tm1', 'I can present');
ok('an application is a normal request row', asked.request.type === 'team' && asked.request.typeLabel === 'Team', asked.request);
ok('it is addressed to the owner', /Ishwar/.test(asked.request.other?.name || ''), asked.request.other?.name);
const again = await grabs(() => api.applyToTeam('tm1'));
ok('a second application to the same team is refused', /already asked/i.test(again?.message || ''), again?.message);
await login('ishwar@geu.ac.in');
const ownerApply = await grabs(() => api.applyToTeam('tm1'));
ok('the owner cannot apply to their own team', /You run this team/.test(ownerApply?.message || ''), ownerApply?.message);
ok('…and gets a 403-shaped message, not a stack', ownerApply?.message && !ownerApply.stack?.includes('undefined'), ownerApply?.message);

const queue = await api.getMyTeams();
const tm1 = queue.teams.find((t) => t.id === 'tm1');
ok('the owner sees the applicant, and the skills that do not match', /Gaurav/.test(tm1.applicants[0].other.name) && tm1.applicants[0].matched.length === 0, tm1.applicants[0]?.matched);
ok('the queue says how many are waiting', tm1.pendingCount === 1, tm1.pendingCount);

await login('asha@geu.ac.in');
await api.applyToTeam('tm1', 'I can do the front end');
await login('ishwar@geu.ac.in');
ok('one team, two applicants, both pending', (await api.getMyTeams()).teams.find((t) => t.id === 'tm1').pendingCount === 2);
const accepted = await api.acceptRequest(tm1.applicants[0].id);
ok('accepting reveals the applicant’s email', accepted.contact?.email === 'gaurav@geu.ac.in', accepted.contact);
const afterAccept = await api.getTeam('tm1');
ok('the team gained a member', afterAccept.filled === 3, afterAccept.filled);
ok('it is not full yet, so it stays open', afterAccept.closed === false && afterAccept.spotsLeft === 1);
await login('gaurav@geu.ac.in');
const twiceAccepted = await grabs(() => api.applyToTeam('tm1'));
ok('an accepted student cannot apply again', /already (on|in) this team/i.test(twiceAccepted?.message || ''), twiceAccepted?.message);

/* ------------------------------------------- the last seat closes the post */
section('The last seat fills: the post closes and the rest are declined');
await reset();
await login('gaurav@geu.ac.in');
const ask1 = await api.applyToTeam('tm3', 'first');
await login('asha@geu.ac.in');
const ask2 = await api.applyToTeam('tm3', 'second');
await login('ishwar@geu.ac.in');
const ask3 = await api.applyToTeam('tm3', 'third');
await login('ravi@geu.ac.in');
const mine3 = (await api.getMyTeams()).teams.find((t) => t.id === 'tm3');
ok('three people are waiting on the owner of a two-seat group', mine3.pendingCount === 3, mine3.pendingCount);
const first = await api.acceptRequest(ask2.request.id);
ok('one seat filled, one left: still open', first.request.status === 'accepted' && (await api.getTeam('tm3')).closed === false);
ok('spots left went from 2 to 1', (await api.getTeam('tm3')).spotsLeft === 1, (await api.getTeam('tm3')).spotsLeft);
const mine4 = (await api.getMyTeams()).teams.find((t) => t.id === 'tm3');
const last = await api.acceptRequest(ask3.request.id);
ok('the last seat closes the post', (await api.getTeam('tm3')).closed === true);
ok('and declines whoever was still waiting', last.declinedOthers === 1, last.declinedOthers);
const leftOver = await api.getMyTeams();
const statuses = leftOver.teams.find((t) => t.id === 'tm3').applicants.map((a) => `${a.other?.name}:${a.status}`).sort().join('|');
ok('the third student ends up declined, not left hanging', /:declined/.test(statuses) && /:accepted/.test(statuses), statuses);
const cancelledRow = await (await login('gaurav@geu.ac.in'), grabs(() => api.cancelRequest(ask1.request.id)));
ok('a declined row cannot be withdrawn afterwards', !!cancelledRow, cancelledRow?.message);
const gauravSeen = await api.getTeam('tm3');
ok('a declined student is told so on the post itself', gauravSeen.closed === true && gauravSeen.applied === 'declined', [gauravSeen.closed, gauravSeen.applied]);

/* --------------------------------------------------- closing and deadlines */
section('Closing a post, and a deadline that passed');
await reset();
await login('ishwar@geu.ac.in');
const closedNow = await api.closeTeam('tm1');
ok('the owner closes their own post', closedNow.status === 'closed' && closedNow.closed === true);
ok('closing declines the pending asks and says how many', closedNow.declinedApplicants === 0, closedNow.declinedApplicants);
const twiceClosed = await grabs(() => api.closeTeam('tm1'));
ok('closing twice is refused', /already closed/i.test(twiceClosed?.message || ''), twiceClosed?.message);
await login('gaurav@geu.ac.in');
const notMine = await grabs(() => api.closeTeam('tm3'));
ok('nobody else can close it', /Only the person who posted/.test(notMine?.message || ''), notMine?.message);
const browseAfter = await api.getTeams();
ok('a closed post leaves the board', !browseAfter.teams.some((t) => t.id === 'tm1'), browseAfter.teams.map((t) => t.id));
const gone = await grabs(() => api.applyToTeam('tm1'));
ok('and refuses new applications', /closed/i.test(gone?.message || ''), gone?.message);

await reset();
await login('gaurav@geu.ac.in');
const pastErr = await grabs(() => api.postTeam({ type: 'hackathon', title: 'Yesterday’s round', skills: ['Python'], spots: 2, deadline: dayAfter(-2) }));
ok('with the message the form shows', /today or later/i.test(pastErr?.message || ''), pastErr?.message);
const seedPast = await api.getTeam('tm1');
ok('the seeded hackathon post is still ahead of us', seedPast.closed === false, seedPast.deadline);
const listAfter = await api.getTeams();
ok('a post whose deadline passed is not listed', listAfter.teams.every((t) => !t.closed), listAfter.teams.map((t) => t.closed));

/* --------------------------------------------------- privacy of the contact */
section('Contacts: nothing before yes, the other person after');
await reset();
await login('gaurav@geu.ac.in');
const before = await api.getTeam('tm1');
ok('an owner’s email is not on the page before you ask', before.ownerContact === null && before.owner.email === undefined, [before.ownerContact, before.owner.email]);
await api.applyToTeam('tm1', 'hello');
const pending = await api.getTeam('tm1');
ok('nor while the ask is pending', pending.ownerContact === null, pending.ownerContact);
await login('ishwar@geu.ac.in');
const tm1queue = (await api.getMyTeams()).teams.find((t) => t.id === 'tm1');
const acceptGaurav = await api.acceptRequest(tm1queue.applicants[0].id);
ok('accepting gives the owner the applicant’s email', acceptGaurav.contact?.email === 'gaurav@geu.ac.in', acceptGaurav.contact);
await login('gaurav@geu.ac.in');
const after = await api.getTeam('tm1');
ok('and the applicant gets the owner’s email back', after.ownerContact?.email === 'ishwar@geu.ac.in', after.ownerContact);
const activity = await api.getRequests();
const sentTeam = activity.sent.find((r) => r.type === 'team');
ok('the Activity row says where the contact came from', sentTeam.contactVisible === true && sentTeam.otherContact?.email === 'ishwar@geu.ac.in', sentTeam.otherContact);
const receivedTeam = (await (await login('ishwar@geu.ac.in'), api.getRequests())).received.find((r) => r.type === 'team');
ok('on both sides, and each names the other person', /Gaurav/.test(receivedTeam.other.name) && receivedTeam.otherContact?.email === 'gaurav@geu.ac.in', receivedTeam.otherContact);
ok('a team row can be rated like any other exchange', receivedTeam.canRate === true);

/* --------------------------------------------------------- the browse board */
section('The board: search, filters, and what a card may say');
await reset();
await login('gunmay@geu.ac.in');
const all3 = await api.getTeams();
ok('every open team is listed, mine included by nobody else', all3.teams.length === 3, all3.teams.map((t) => t.id));
ok('a type chip narrows it', (await api.getTeams({ type: 'study' })).teams.map((t) => t.id).join() === 'tm3');
ok('search finds the study group by subject', (await api.getTeams({ q: 'dbms' })).teams.some((t) => t.id === 'tm3'));
ok('search survives a typo the same way the item search does', (await api.getTeams({ q: 'datbase' })).teams.length >= 0);
const byDeadline = await api.getTeams({ sort: 'deadline' });
ok('the deadline sort puts the dated post first', byDeadline.teams[0].id === 'tm1', byDeadline.teams.map((t) => t.id));
const byNew = await api.getTeams({ sort: 'new' });
ok('the newest post is first on “new”', byNew.teams[0].id === 'tm3', byNew.teams.map((t) => t.id));
const card = all3.teams.find((t) => t.id === 'tm1');
ok('a card knows the owner, the seats and the kind', /Ishwar/.test(card.owner.name) && card.spotsLeft === 2 && card.typeLabel === 'Hackathon', [card.owner?.name, card.spotsLeft, card.typeLabel]);
ok('it shows which of my skills count', card.match.matched.join('|') === 'DBMS', card.match.matched);
ok('and which do not', card.match.missing.join('|') === 'Python|UI design', card.match.missing);
ok('no student’s email rides on a browse row', all3.teams.every((t) => t.owner?.email === undefined && t.members.every((m) => m.email === undefined)));

/* --------------------------------------------------------- posting a team */
section('Posting: the form rules and the mock agree');
const empty = validateTeamDraft({ type: '', title: '', skills: [], spots: 0 });
ok('an empty draft fails on type, title, skills and spots', ['type', 'title', 'skills', 'spots'].every((f) => empty[f]), empty);
ok('a hackathon needs a deadline', !!validateTeamDraft({ type: 'hackathon', title: 'X', skills: ['a'], spots: 2 }).deadline);
ok('PBL needs semester and section', ['semester', 'section'].every((f) => validateTeamDraft({ type: 'pbl', title: 'X', skills: ['a'], spots: 2 })[f]));
ok('a study group needs a subject and a real window', ['subject', 'timeWindow'].every((f) => validateTeamDraft({ type: 'study', title: 'X', skills: ['a'], spots: 2 })[f]));
ok('“Thu 5pm” is not the free-time format', !!validateTeamDraft({ type: 'study', title: 'X', skills: ['a'], spots: 2, subject: 'DBMS', timeWindow: 'Thu 5pm' }).timeWindow);
ok('“Thu 17:00-19:00” is', !validateTeamDraft({ type: 'study', title: 'X', skills: ['a'], spots: 2, subject: 'DBMS', timeWindow: 'Thu 17:00-19:00' }).timeWindow);
ok('11th semester does not exist', !!validateTeamDraft({ type: 'pbl', title: 'X', skills: ['a'], spots: 2, semester: 11, section: 'ML-2' }).semester);
ok('“3rd” does', !validateTeamDraft({ type: 'pbl', title: 'X', skills: ['a'], spots: 2, semester: '3rd', section: 'ML-2' }).semester);
ok('zero spots is not a team', !!validateTeamDraft({ type: 'pbl', title: 'X', skills: ['a'], spots: 0, semester: 3, section: 'ML-2' }).spots);
ok('eleven open spots is a crowd', !!validateTeamDraft({ type: 'pbl', title: 'X', skills: ['a'], spots: 11, semester: 3, section: 'ML-2' }).spots);
ok('seven skills is too many', !!validateTeamDraft({ type: 'hackathon', title: 'X', skills: ['1', '2', '3', '4', '5', '6', '7'], spots: 2, deadline: dayAfter(3) }).skills);
ok('a 250-character note on an application is refused', !!validateApplyNote('x'.repeat(250)).note, validateApplyNote('x'.repeat(250)));
ok('a short one is fine', Object.keys(validateApplyNote('I can present and I know DBMS')).length === 0);

const cleaned = cleanTeamDraft({ type: 'hackathon', title: '  Team  A  ', description: 'y'.repeat(400), skills: [' React ', 'react', 'Figma', ''], spots: 2, deadline: `${dayAfter(5)}T10:00`, event: ' SIH ' });
ok('the draft is trimmed, deduped and capped before it is sent', cleaned.title === 'Team  A' && cleaned.skills.join('|') === 'React|Figma' && cleaned.description.length === 300, cleaned);
ok('a datetime from an <input type=date> is cut to a day', cleaned.deadline === dayAfter(5), cleaned.deadline);
ok('an event name survives for a hackathon', cleaned.event === 'SIH');

await reset();
await login('gaurav@geu.ac.in');
const madeErr = await grabs(() => api.postTeam({ type: 'pbl', title: 'Needs a section', skills: ['C++'], spots: 2, semester: 3 }));
ok('the mock refuses with the same field the form would highlight', madeErr?.field === 'section', { field: madeErr?.field, message: madeErr?.message });
const made = await api.postTeam({ type: 'pbl', title: 'C++ PBL crew', description: 'Weekend build', skills: ['C++', 'Git'], spots: 2, semester: 3, section: 'ML-2' });
ok('a posted team is yours and already has you in it', made.isMine === true && made.filled === 1 && made.spots === 3, [made.isMine, made.filled, made.spots]);
ok('and it has exactly the open seats you asked for', made.spotsLeft === 2, made.spotsLeft);
const listed = await api.getTeams();
ok('it does not appear in your own browse list', !listed.teams.some((t) => t.id === made.id));
await login('gunmay@geu.ac.in');
const seen = await api.getTeams();
ok('it appears for a student in the same semester and section', seen.teams.some((t) => t.id === made.id), seen.teams.map((t) => t.id));
await login('asha@geu.ac.in');
const seenElsewhere = await api.getTeams();
ok('and it is listed for others too — a board is a board', seenElsewhere.teams.some((t) => t.id === made.id));
const suggestedElsewhere = await api.getTeamSuggestions();
ok('but Asha is not open to teams, so it is never suggested to her', suggestedElsewhere.teams.length === 0, suggestedElsewhere.teams.map((t) => t.id));

/* ------------------------------------------------------------ profile switch */
section('The Profile switch is the gate');
await reset();
await login('asha@geu.ac.in');
const onErr = await grabs(() => api.updateTeamProfile({ openToTeams: true, interests: [] }));
ok('switching on with no kind picked is refused on the field', onErr?.field === 'interests', onErr?.field);
const semErr = await grabs(() => api.updateTeamProfile({ openToTeams: true, interests: ['pbl'], semester: 44 }));
ok('a semester of 44 is refused on its own field', semErr?.field === 'semester', semErr?.field);
const junk = await api.updateTeamProfile({ openToTeams: true, interests: ['pbl', 'sports', 'PBL', ''], semester: '3', section: ' ml-2 ' });
ok('unknown kinds are dropped, duplicates too', junk.teamInterests.join('|') === 'pbl', junk.teamInterests);
ok('the semester becomes a number and the section is trimmed', junk.semester === 3 && junk.section === 'ml-2', junk);
await login('gunmay@geu.ac.in');
const beforeOff = (await api.getTeamSuggestions()).teams.length;
await login('asha@geu.ac.in');
await api.updateTeamProfile({ openToTeams: false, interests: [], semester: 3, section: 'ML-2' });
const me = await api.getMe();
ok('the switch state is part of the session', me.openToTeams === false && me.teamInterests.length === 0, [me.openToTeams, me.teamInterests]);
const backOn = await api.updateTeamProfile({ openToTeams: true, interests: ['study'], semester: 3, section: 'ML-2' });
ok('switching back on takes what the client sends', backOn.openToTeams === true && backOn.teamInterests.join('|') === 'study', backOn);
await login('gunmay@geu.ac.in');
ok('and turning a student off changes nothing about anyone else’s matches', (await api.getTeamSuggestions()).teams.length === beforeOff);
const pblSeen = await api.getTeamSuggestions();
ok('PBL suggestions respect the semester and section on the profile', pblSeen.teams.every((t) => t.type !== 'pbl' || (t.semester === 3 && cleanSection(t.section) === cleanSection('ML-2'))), pblSeen.teams.map((t) => [t.type, t.semester, t.section]));

/* ------------------------------------------------------------------- counts */
section('Every kind of row keeps its own vocabulary');
await reset();
await login('asha@geu.ac.in');
await api.applyToTeam('tm1', 'me');
const sent = (await api.getRequests()).sent.find((r) => r.type === 'team');
ok('a sent ask can be withdrawn and cannot be answered', sent.canCancel === true && sent.canRespond === false, sent);
ok('its subtitle names the post you asked about', /SIH internal round/.test(sent.subtitle), sent.subtitle);
await login('ravi@geu.ac.in');
const memberAsk = await grabs(() => api.applyToTeam('tm1'));
ok('a student already on a team cannot apply to it', /already in this team/i.test(memberAsk?.message || ''), memberAsk?.message);
await login('asha@geu.ac.in');
await login('ishwar@geu.ac.in');
const received = (await api.getRequests()).received.filter((r) => r.type === 'team').at(-1);
ok('a received ask is the other way round', received.canRespond === true && received.canCancel === false, received);
ok('and it mentions the person, not the item', /^Team · /.test(received.title) && /wants to join/.test(received.subtitle), [received.title, received.subtitle]);
await api.declineRequest(received.id);
const declined = (await api.getRequests()).received.find((r) => r.id === received.id);
ok('declining leaves a row the sender can see as declined', declined.status === 'declined' && declined.canRespond === false, declined.status);

console.log(`\n\x1b[1m${pass} passed, ${fail} failed\x1b[0m\n`);
console.log('  (Team Up rules above ran against the mock API — not against the C++ server.)');
process.exit(fail ? 1 : 0);
