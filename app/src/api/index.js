/**
 * StudentSetu — the ONLY place the app talks to data.
 *
 * Today every function reads/writes an in-memory mock database with a 300 ms
 * fake delay. Flip USE_MOCK to false and the same functions hit a REST server
 * at BASE_URL instead (the route for each call is written above its body).
 * Components never import the mock database directly.
 */
import { createSeed, CATEGORIES, BRANCHES, DEMO_ACCOUNT } from './seed.js';
import {
  bestSuggestion,
  cleanSkill,
  findExchangeCircle,
  findOneWayTeachers,
  findTwoWaySwaps,
  sortBySortKey,
  taughtAs,
  textMatches,
  uniqSkills,
  commonFreeTime,
  parseSlot,
  parseSlots,
  rateStars,
  CODE_COOLDOWN_MS,
  matchTeam,
  rankTeams,
  teamIsLive,
  scoreTeamSkills,
  teamFreeOverlap,
  toSemester,
  TEAM_TYPES,
} from './logic.js';
import { cleanTeamDraft, validateTeamDraft } from '../lib/teamForm.js';
import {
  CONSENT_VERSION,
  REPORT_TARGETS,
  cleanReportDraft,
  validateReport,
  validateStudentId,
} from '../lib/trustForm.js';

/* Two data sources, one surface.

   USE_MOCK === true  -> the in-memory database below (default; nothing to run).
   USE_MOCK === false -> the C++ server documented above every function below,
                         through src/api/client.js + src/api/adapters.js.

   Both flags are build-time (see src/api/env.js):
     VITE_USE_MOCK=false VITE_API_BASE=http://localhost:8080 npm run dev

   There is deliberately NO fallback between them. If the C++ server is down,
   returns a bad status or is not configured, real mode throws and the screen
   shows ErrorState — it never quietly answers from the mock database, because a
   reviewer must not be able to mistake a dead API for a working one.

   Routes the mock-only demo controls used to have (/demo/reset, /demo/failure,
   /auth/demo) are not implemented on the C++ server at all, so the real-mode
   branch of each of those functions refuses instead of calling them.
*/
import * as A from './adapters.js';
import {
  BASE_URL,
  DEMO_HINTS,
  FEATURE_CIRCLES,
  FEATURE_RATINGS,
  FEATURE_TEAMUP,
  FEATURE_TUTORS,
  SHARE_BASE_URL,
  TEAMS_ENABLED,
  TOKEN_KEY,
  USE_MOCK,
} from './env.js';
import { ApiError } from './errors.js';
import { addUnauthorizedHandler, call, clearToken, getToken, setToken, setUnauthorizedHandler } from './client.js';
import { endOfCampusDay } from '../lib/campusDate.js';

/** Let the app react to a dead session as well (see AppContext). */
export { addUnauthorizedHandler };

export { BASE_URL, USE_MOCK, DEMO_HINTS, SHARE_BASE_URL };

const LATENCY = 300; // fake network delay for the mock

/* ------------------------------------------------------------------ state */

const readToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};
/* `null` has to actually remove the key: if it does not, a reload straight after
   logging out reads the old token and signs you back in. setToken/clearToken are
   the same two helpers the real client uses, and they swallow storage errors
   (private mode), so the session just stops surviving a reload there. */
const writeToken = (value) => (value ? setToken(value) : clearToken());

let db = createSeed();
/* The token is the only thing kept in localStorage. Sign-in codes and request
   bodies never go near it, and nothing here writes to the console. */
let sessionId = readToken();
let failureMode = false; // mock-only switch: makes the mock fail so error states are visible

const listeners = new Set();
let notifyMuted = false; // test-only: makes a mutation invisible to this tab (see below)

/** Every mutation tells all open screens to refetch. */
function notify() {
  if (notifyMuted) return;
  listeners.forEach((fn) => fn());
}

/**
 * Mock/test only: with notify muted, a change made through this same module
 * behaves like a change made in another browser tab — no local refresh signal,
 * so only a focus refresh or a poll can surface it. That is how the UI suite
 * proves requirement "another member's acceptance appears without reloading".
 */
export function setNotifyMuted(on) {
  notifyMuted = !!on;
}

setUnauthorizedHandler(() => {
  myId = null;
  notify();
});

export function subscribe(fn) {
  // (client side) would be an SSE / websocket stream in a real backend
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * DEMO CONTROL — mock mode only. Makes every call fail so the error states can
 * be seen without unplugging a server.
 *
 * It refuses in real mode rather than silently doing nothing: there is no
 * /api/demo/failure route on the C++ server, so there is nothing honest this
 * could do to a live campus database. The UI hides the switch when USE_MOCK is
 * false (see src/screens/Profile.jsx).
 */
export async function setFailureMode(on) {
  if (!USE_MOCK) throw new ApiError('Forced API errors are a mock-mode demo control, not an API feature.');
  failureMode = !!on;
  notify();
  return { failureMode };
}

export function getFailureMode() {
  return failureMode;
}

async function settle() {
  await new Promise((r) => setTimeout(r, LATENCY));
  if (failureMode) {
    throw new ApiError('Could not reach the StudentSetu server (demo failure mode is on — turn it off in Profile).');
  }
}

/* ------------------------------------------------------------------- real */

/**
 * Real mode only: talk to the C++ server, then convert. Nothing past these two
 * helpers is server-shaped, so the screens read the same objects in both modes.
 */
const GET = async (path, query, adapt) => {
  const data = await call('GET', `/api${path}`, { query });
  return adapt ? adapt(data) : data;
};
const POST = async (path, body, adapt) => {
  const data = await call('POST', `/api${path}`, { body });
  if (data?.token) setToken(data.token); // a verified code hands us a fresh token
  if (!USE_MOCK) notify(); // mutations refresh every open screen, like the mock does
  return adapt ? adapt(data) : data;
};

/** `isMine` needs to know who we are; ask once and remember. */
let myId = null;
let mePerson = null;
async function ensureMe() {
  if (USE_MOCK) return sessionId;
  if (!myId) {
    const data = await GET('/me');
    myId = A.toId(data.id ?? data.user?.id);
    mePerson = A.toMe(data);
  }
  return myId;
}
const ensureMeCache = () => myId; // for synchronous adapters inside .map()
const personOfMe = async () => (USE_MOCK ? personView(me()) : (await ensureMe(), mePerson));

/* -------------------------------------------------------------- utilities */

const me = () => {
  const user = db.users.find((u) => u.id === sessionId);
  if (!user) throw new ApiError('Your session expired. Please log in again.');
  return user;
};

const findItem = (id) => {
  const item = db.items.find((i) => i.id === id);
  if (!item) throw new ApiError('That listing no longer exists.');
  return item;
};

const initials = (name) =>
  String(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

/** Public profile — email is deliberately NOT included (privacy until accept). */
function personView(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    initials: initials(user.name),
    color: user.color,
    branch: user.branch,
    year: user.year,
    yearLabel: `${user.year}${['th', 'st', 'nd', 'rd'][user.year] || 'th'} year`,
    teaches: user.teaches,
    wants: user.wants,
    freeTime: user.freeTime || [],
    rating: user.rating || 0,
    ratingCount: user.ratingCount || 0,
    // mirrors adapters.toPerson: a badge needs the flag to be true, not merely present
    verified: user.verified === true,
  };
}

/** Contact details, revealed only once a request is accepted. */
function contactView(user) {
  if (!user) return null;
  return { id: user.id, name: user.name, email: user.email, whatsapp: user.whatsapp || null, initials: initials(user.name), color: user.color };
}

export const MODE_LABEL = { free: 'Free', barter: 'Barter', sell: 'Sell' };

function itemSearchText(item) {
  return [item.title, item.category, ...(item.wants || [])].join(' ');
}

function itemView(item) {
  const owner = db.users.find((u) => u.id === item.ownerId);
  const mine = owner && owner.id === sessionId;
  const position = item.mode === 'free' ? item.waitlist.indexOf(sessionId) : -1;
  const isWaiting = position >= 0;
  return {
    id: item.id,
    title: item.title,
    category: item.category,
    mode: item.mode,
    modeLabel: MODE_LABEL[item.mode],
    price: item.mode === 'sell' ? item.price : null,
    wants: item.wants || [],
    photos: item.photos || [],
    pickupSpot: item.pickupSpot || null,
    condition: item.condition,
    description: item.description,
    available: item.available,
    isMine: !!mine,
    owner: personView(owner),
    createdAt: item.createdAt,
    waitlistCount: item.waitlist.length,
    isWaiting,
    position: position >= 0 ? position + 1 : null,
    requestedByMe: db.requests.some(
      (r) => r.fromId === sessionId && r.itemId === item.id && r.status === 'pending'
    ),
    peopleAhead: item.waitlist.slice(0, Math.max(position, 0)).map((id) => db.users.find((u) => u.id === id)?.name).filter(Boolean),
  };
}

function tutoringView(t) {
  const tutor = db.users.find((u) => u.id === t.userId);
  const taken = db.requests.filter((r) => r.listingId === t.id && r.status === 'accepted').length;
  const pendingByMe = db.requests.some(
    (r) => r.fromId === sessionId && r.listingId === t.id && r.type === 'paid' && r.status === 'pending'
  );
  return {
    id: t.id,
    subject: t.subject,
    description: t.description,
    pricePerHour: t.pricePerHour,
    active: t.active,
    rating: t.rating,
    reviews: t.reviews,
    sessionsTaken: taken,
    pendingByMe,
    isMine: tutor && tutor.id === sessionId,
    tutor: personView(tutor),
    createdAt: t.createdAt,
  };
}

const TYPE_LABEL = {
  item: 'Item',
  swap: 'Skill swap',
  circle: 'Exchange circle',
  paid: 'Paid session',
  team: 'Team',
};

function requestView(r) {
  const from = db.users.find((u) => u.id === r.fromId);
  const to = db.users.find((u) => u.id === r.toId);
  const other = from.id === sessionId ? to : from;
  const direction = from.id === sessionId ? 'sent' : 'received';
  const accepted = r.status === 'accepted';
  const item = r.itemId ? db.items.find((i) => i.id === r.itemId) : null;
  const offer = r.offerItemId ? db.items.find((i) => i.id === r.offerItemId) : null;
  const tutoring = r.type === 'paid' ? db.tutorings.find((t) => t.id === r.listingId) : null;
  const circle = r.circleIds
    ? [sessionId, ...r.circleIds].map((id) => db.users.find((u) => u.id === id)).filter(Boolean).map(personView)
    : null;

  let title = r.note || 'Request';
  let subtitle = '';
  if (r.type === 'item' && item) {
    title = item.title;
    subtitle = offer ? `You offer: ${offer.title}` : `${MODE_LABEL[item.mode]}${item.mode === 'sell' ? ` · ₹${item.price}` : ''} · ${item.category}`;
    if (offer) subtitle = `${MODE_LABEL[item.mode]} · you both have something to give`;
  } else if (r.type === 'swap') {
    title = `Skill swap · ${r.skill}`;
    subtitle =
      direction === 'received'
        ? `${from?.name} wants to learn ${r.skill} from you`
        : `You asked ${to?.name} to teach you ${r.skill}`;
  } else if (r.type === 'circle') {
    title = `Exchange circle · ${r.skill}`;
    subtitle = circle ? circle.map((p) => p.name).join(' → ') : 'Circular skill exchange';
  } else if (r.type === 'paid' && tutoring) {
    title = `Paid session · ${tutoring.subject}`;
    subtitle = `₹${tutoring.pricePerHour}/hr · ${direction === 'received' ? (from?.name ?? '') : (to?.name ?? '')}`;
  } else if (r.type === TEAM_KIND) {
    const team = db.teams.find((t) => t.id === r.listingId);
    const seats = team ? Math.max(0, Number(team.spots) - (team.members || []).length) : 0;
    title = team ? `Team · ${team.title}` : r.note || 'Team application';
    subtitle = team
      ? direction === 'received'
        ? `${from?.name || 'Someone'} wants to join · ${seats} spot${seats === 1 ? '' : 's'} left`
        : `You asked to join ${team.title}`
      : 'Team application';
  }

  return {
    id: r.id,
    type: r.type,
    typeLabel: TYPE_LABEL[r.type],
    status: r.status,
    direction,
    canRespond: direction === 'received' && r.status === 'pending',
    title,
    subtitle,
    note: r.note,
    skill: r.skill,
    item: item ? { id: item.id, title: item.title, mode: item.mode, available: item.available, modeLabel: MODE_LABEL[item.mode] } : null,
    offer: offer ? { id: offer.id, title: offer.title, mode: offer.mode, available: offer.available } : null,
    tutoring: tutoring ? { id: tutoring.id, subject: tutoring.subject, pricePerHour: tutoring.pricePerHour } : null,
    team:
      r.type === TEAM_KIND && db.teams.some((t) => t.id === r.listingId)
        ? (() => {
            const t = db.teams.find((x) => x.id === r.listingId);
            return { id: t.id, title: t.title, type: t.type, spotsLeft: Math.max(0, Number(t.spots) - (t.members || []).length) };
          })()
        : null,
    circle,
    other: personView(other),
    // Contacts exist on both sides of an accepted request; nothing is revealed
    // before that, and nothing is invented here either.
    contactVisible: accepted,
    otherContact: accepted ? contactView(other) : null,
    canCancel: direction === 'sent' && r.status === 'pending',
    canRate:
      accepted && r.type !== 'item' && !db.ratings.some((e) => e.requestId === r.id && e.byId === sessionId),
    createdAt: r.createdAt,
    autoDeclined: r.autoDeclined,
    cancelled: r.cancelled === true,
  };
}

/* ---------------------------------------------------------------- circles */

/**
 * Mock circles. One invitation row per member lives in db.requests (those are
 * what the inbox renders) and is grouped by circleTag; db.circles says who was
 * in it. The STATE is derived, never stored:
 *
 *   every member accepted        -> active    (the consensus that unlocks emails)
 *   anyone declined, or I quit   -> cancelled
 *   otherwise                    -> waiting
 */
function circleRows(circleId) {
  return db.requests.filter((r) => r.circleTag === circleId);
}

function circleState(circle, viewerId) {
  if (!circle) return null;
  const rows = circleRows(circle.id);
  const byId = (id) => db.users.find((u) => u.id === id);
  const members = circle.memberIds
    .map((id) => {
      const student = personView(byId(id));
      if (!student) return null;
      let answer = id === circle.ownerId ? 'yes' : 'waiting';
      const row = rows.find((r) => r.toId === id);
      if (row) answer = row.status === 'accepted' ? 'yes' : row.status === 'declined' || row.status === 'cancelled' ? 'no' : 'waiting';
      return { student, answer, contact: null };
    })
    .filter(Boolean);

  const status = members.some((m) => m.answer === 'no')
    ? 'cancelled'
    : members.every((m) => m.answer === 'yes')
    ? 'active'
    : 'waiting';

  // consensus shares the contact details, not my own yes
  if (status === 'active') {
    members.forEach((m) => {
      if (m.student.id !== viewerId) m.contact = contactView(byId(m.student.id));
    });
  }

  const myRow = rows.find((r) => r.toId === viewerId);
  const mine = members.find((m) => m.student.id === viewerId);
  const links = [];
  if (members.length > 1) {
    for (let i = 0; i < members.length; i += 1) {
      links.push({ learner: members[i].student, teacher: members[(i + 1) % members.length].student, skill: circle.skill });
    }
  }

  return {
    id: circle.id,
    skill: circle.skill,
    status,
    size: members.length,
    members,
    links,
    edges: links.map((l) => ({ from: l.learner.name, to: l.teacher.name, skill: l.skill })),
    waitingForMe: !!myRow && myRow.status === 'pending' && viewerId !== circle.ownerId,
    myAnswer: mine ? mine.answer : null,
    waitingCount: members.filter((m) => m.answer === 'waiting').length,
    yesCount: members.filter((m) => m.answer === 'yes').length,
    contactsVisible: status === 'active',
    canAnswer: !!myRow && myRow.status === 'pending' && viewerId !== circle.ownerId,
    iInitiated: circle.ownerId === viewerId,
    createdAt: circle.createdAt,
  };
}

function circlesOf(viewerId) {
  return db.circles
    .filter((c) => c.memberIds.includes(viewerId))
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((c) => circleState(c, viewerId))
    .filter(Boolean);
}

/** Recompute a student's mean from the seeded base plus everything rated since. */
function recomputeRating(user) {
  const added = db.ratings.filter((r) => r.toId === user.id);
  const baseSum = (user.baseRating || 0) * (user.baseCount || 0);
  const baseCount = user.baseCount || 0;
  if (!added.length) {
    user.rating = user.baseRating || 0;
    user.ratingCount = baseCount;
    return;
  }
  const sum = baseSum + added.reduce((total, r) => total + Number(r.stars), 0);
  user.rating = Math.round((sum / (baseCount + added.length)) * 10) / 10;
  user.ratingCount = baseCount + added.length;
}

/* ------------------------------------------------------------------- auth */

const DEMO_CODE = '123456';
const hint = (value) => (DEMO_HINTS ? value : null);
const cleanEmail = (email) => cleanSkill(email || '');
const pendingSignups = () => (db.pendingSignups ||= []);

function collegeEmail(email) {
  const key = cleanEmail(email);
  if (!key) throw new ApiError('Enter your college email', 'email');
  if (!key.endsWith('@geu.ac.in')) throw new ApiError('College emails must end with @geu.ac.in', 'email');
  return key;
}

function assertCodeReady(sentAt) {
  const wait = CODE_COOLDOWN_MS - (Date.now() - (sentAt || 0));
  if (sentAt && wait > 0) throw new ApiError(`You can ask for another code in ${Math.ceil(wait / 1000)}s.`, 'code');
}

const isNewFlag = (data) => data?.isNew === true || data?.newUser === true || data?.isNew === 1 || data?.newUser === 1;

/** POST /auth/request-code { email } → { ok, isNew, devCode } */
export async function requestCode(email) {
  const key = collegeEmail(email);

  if (!USE_MOCK) {
    const data = await POST('/auth/request-code', { email: key });
    const isNew = isNewFlag(data);
    return { ok: true, email: key, isNew, newUser: isNew, devCode: hint(data.devCode ?? null), message: 'We sent a 6-digit code to your college email.' };
  }

  await settle();
  const user = db.users.find((u) => u.email === key);
  if (user) {
    assertCodeReady(user.codeSentAt);
    user.code = DEMO_CODE;
    user.codeSentAt = Date.now();
    notify();
    return { ok: true, email: key, isNew: false, newUser: false, devCode: hint(DEMO_CODE), message: 'We sent a 6-digit code to your college email.' };
  }

  let pending = pendingSignups().find((item) => item.email === key);
  if (!pending) {
    pending = { email: key, code: null, codeSentAt: 0, emailVerified: false };
    pendingSignups().push(pending);
  }
  assertCodeReady(pending.codeSentAt);
  pending.code = DEMO_CODE;
  pending.codeSentAt = Date.now();
  pending.emailVerified = false;
  notify();
  return { ok: true, email: key, isNew: true, newUser: true, devCode: hint(DEMO_CODE), message: 'We sent a 6-digit code to your college email.' };
}

/** POST /auth/verify-code { email, code } → existing students get a session; new emails get isNew. */
export async function verifyCode(email, code) {
  const key = collegeEmail(email);
  const digits = String(code || '').replace(/\D/g, '');

  if (!USE_MOCK) {
    const data = await POST('/auth/verify-code', { email: key, code: digits });
    const isNew = isNewFlag(data);
    const raw = data.user || data;
    if (!isNew && (data.token || raw?.id)) {
      myId = A.toId(raw.id);
      mePerson = A.toMe(raw);
    }
    return { ok: true, email: key, isNew, newUser: isNew, token: data.token || null, user: !isNew && (data.token || raw?.id) ? A.toMe(raw) : null };
  }

  await settle();
  if (digits.length !== 6) throw new ApiError('Enter the 6-digit code we sent you.', 'code');

  const user = db.users.find((u) => u.email === key);
  if (user) {
    if (user.code !== digits) throw new ApiError('That code is not right. Check the email, or send a new one.', 'code');
    user.code = null;
    user.codeSentAt = 0;
    sessionId = user.id;
    myId = user.id;
    writeToken(user.id);
    notify();
    return { ok: true, email: key, isNew: false, newUser: false, token: user.id, user: mePayload(user) };
  }

  const pending = pendingSignups().find((item) => item.email === key);
  if (!pending) throw new ApiError('Request a code for this email first.', 'email');
  if (pending.code !== digits) throw new ApiError('That code is not right. Check the email, or send a new one.', 'code');
  pending.code = null;
  pending.codeSentAt = 0;
  pending.emailVerified = true;
  notify();
  return { ok: true, email: key, isNew: true, newUser: true, token: null, user: null };
}

/** POST /auth/complete-registration { email, name, branch, year, teaches, wants, consentAge, consentPolicy } */
export async function completeRegistration(email, profile = {}) {
  const key = collegeEmail(email);
  const name = String(profile.name || '').trim();
  const branch = profile.branch;
  const year = Number(profile.year);
  const teaches = uniqSkills(profile.teaches || []);
  const wants = uniqSkills(profile.wants || []);

  if (name.length < 2) throw new ApiError('Enter your full name', 'name');
  if (!BRANCHES.includes(branch)) throw new ApiError('Pick your branch', 'branch');
  if (!(year >= 1 && year <= 6)) throw new ApiError('Pick your year (1 to 6)', 'year');

  if (!USE_MOCK) {
    const data = await POST('/auth/complete-registration', {
      email: key,
      name,
      branch,
      year,
      teaches: A.joinList(teaches),
      wants: A.joinList(wants),
      consentAge: !!profile.consentAge,
      consentPolicy: !!profile.consentPolicy,
    });
    const raw = data.user || data;
    myId = A.toId(raw?.id);
    mePerson = raw && (raw.id || raw.email || raw.name) ? A.toMe(raw) : null;
    return { ok: true, email: key, isNew: true, newUser: true, token: data.token || null, user: mePerson };
  }

  await settle();
  const pending = pendingSignups().find((item) => item.email === key);
  if (!pending?.emailVerified) throw new ApiError('Verify the code we emailed you first.', 'code');
  if (db.users.some((u) => u.email === key)) throw new ApiError('That email is already registered', 'email');

  // The form enforces the ticks; the mock records what it is told, as before.
  const user = {
    id: `u${db.seq.user++}`,
    name,
    email: key,
    branch,
    year,
    teaches,
    wants,
    freeTime: [],
    rating: 0,
    ratingCount: 0,
    color: 'violet',
    verified: true,
    whatsapp: '',
    joinedAt: Date.now(),
    ageConfirmedAt: profile.consentAge ? Date.now() : null,
    consentAt: profile.consentAge && profile.consentPolicy ? Date.now() : null,
    consentVersion: profile.consentAge && profile.consentPolicy ? CONSENT_VERSION : null,
  };
  db.users.push(user);
  db.pendingSignups = pendingSignups().filter((item) => item.email !== key);
  sessionId = user.id;
  myId = user.id;
  writeToken(user.id);
  notify();
  return { ok: true, email: key, isNew: true, newUser: true, token: user.id, user: mePayload(user) };
}

/** POST /api/logout */
export async function logout() {
  if (!USE_MOCK) {
    try {
      // no token left (e.g. the account was just deleted): only the local sign-out is needed
      if (getToken()) await POST('/logout', {});
    } finally {
      clearToken();
      myId = null;
      notify();
    }
    return { ok: true };
  }
  await settle();
  sessionId = null;
  myId = null;
  writeToken(null);
  notify();
  return { ok: true };
}

/**
 * Delete my account and everything about it (Play Store + DPDP requirement).
 * Real mode: POST /api/me/delete { confirmation }. The student types DELETE so
 * a borrowed, unlocked phone cannot delete an account with one stray tap.
 */
export async function deleteAccount(confirmation) {
  const text = String(confirmation || '').trim();
  if (text !== 'DELETE') throw new ApiError('Type DELETE to confirm.', 'confirmation');
  if (!USE_MOCK) {
    await POST('/me/delete', { confirmation: text });
    clearToken();
    myId = null;
    mePerson = null;
    notify();
    return { ok: true, deleted: true };
  }
  await settle();
  const user = db.users.find((u) => u.id === sessionId);
  if (!user) throw new ApiError('Please log in again.', null, { status: 401 });
  const id = user.id;
  const myItems = new Set(db.items.filter((i) => i.ownerId === id).map((i) => i.id));
  const myTeams = new Set(db.teams.filter((t) => t.ownerId === id).map((t) => t.id));
  const mentions = (row) => ['fromId', 'toId', 'userId', 'raterId', 'rateeId', 'ownerId'].some((k) => row[k] === id);
  db.items = db.items.filter((i) => i.ownerId !== id).map((i) => ({ ...i, waitlist: (i.waitlist || []).filter((w) => w !== id) }));
  db.tutorings = db.tutorings.filter((t) => t.userId !== id);
  db.teams = db.teams.filter((t) => t.ownerId !== id).map((t) => ({ ...t, members: (t.members || []).filter((m) => m !== id) }));
  db.requests = db.requests.filter(
    (r) => !mentions(r) && !myItems.has(r.itemId) && !(r.type === 'team' && myTeams.has(r.listingId)) && !(r.circleIds || []).includes(id)
  );
  db.ratings = db.ratings.filter((r) => !mentions(r));
  db.circles = db.circles.filter((c) => !(c.memberIds || []).includes(id) && c.ownerId !== id);
  // blocks involving the student go; reports they made stay without their name (privacy policy)
  db.blocks = (db.blocks || []).filter((b) => b.blockerId !== id && b.blockedId !== id);
  db.pendingSignups = pendingSignups().filter((item) => item.email !== user.email);
  db.reports = (db.reports || []).map((r) => (r.byId === id ? { ...r, byId: null } : r));
  db.users = db.users.filter((u) => u.id !== id);
  sessionId = null;
  myId = null;
  writeToken(null);
  notify();
  return { ok: true, deleted: true };
}

/** The UI's sort keys, translated to what the C++ server calls them. */
const SORT_OUT = { newest: 'new', price_asc: 'low', price_desc: 'high', rating: 'rating' };

/** The signed-in shape every screen reads (person + email + a few counts). */
function mePayload(user) {
  const itemsListed = db.items.filter((i) => i.ownerId === user.id).length;
  const swapsDone = db.requests.filter(
    (r) => (r.toId === user.id || r.fromId === user.id) && ['swap', 'circle'].includes(r.type) && r.status === 'accepted'
  ).length;
  const requestsTotal = db.requests.filter((r) => r.fromId === user.id || r.toId === user.id).length;
  return {
    ...personView(user),
    email: user.email,
    verified: user.verified !== false,
    itemsListed,
    swapsDone,
    requestsTotal,
    pendingReceived: db.requests.filter(
      (r) => r.toId === user.id && r.status === 'pending' && !isBlockedBy(user.id, r.fromId)
    ).length,
    teachingCount: db.tutorings.filter((t) => t.userId === user.id).length,
    // Consent is only ever readable by the person who gave it: these three are absent
    // from personView (so a profile card cannot see them) and null for a seeded account,
    // which predates the consent screen — "nothing on file", not "agreed".
    consentVersion: user.consentVersion ?? null,
    consentAt: user.consentAt ?? null,
    ageConfirmedAt: user.ageConfirmedAt ?? null,
    // My own number, readable only by me (it is absent from personView, so no
    // profile, card or person sheet can carry it).
    whatsapp: user.whatsapp || '',
  };
}

/** GET /api/me → Me */
export async function getMe() {
  if (!USE_MOCK) {
    const data = await GET('/me');
    const me = A.toMe(data);
    myId = me.id;
    // the server's Me carries no counters, so the Profile hides them in real mode
    return { ...me, itemsListed: null, swapsDone: null, requestsTotal: null, pendingReceived: null, teachingCount: null };
  }
  await settle();
  const user = me();
  return {
    ...mePayload(user),
    blockedCount: blockedIdsOf(user.id).length,
    openToTeams: user.openToTeams === true,
    teamInterests: user.teamInterests || [],
    semester: user.semester ?? null,
    section: user.section || '',
  };
}

/** POST /api/me/skills { teaches, wants } — flat, so lists are strings */
export async function updateSkills({ teaches, wants }) {
  if (!USE_MOCK) {
    const data = await POST('/me/skills', { teaches: A.joinList(teaches), wants: A.joinList(wants) });
    notify();
    return A.toPerson(data.user || data);
  }
  await settle();
  const user = me();
  const cleanTeach = uniqSkills(teaches || []);
  const cleanWant = uniqSkills(wants || []);
  if (!cleanTeach.length) throw new ApiError('Keep at least one skill you can teach', 'teaches');
  user.teaches = cleanTeach;
  user.wants = cleanWant;
  notify();
  return personView(user);
}

/** POST /api/me/whatsapp { whatsapp } — optional 10-digit Indian mobile, +91 welcome. */
export async function updateWhatsApp(number) {
  const raw = String(number || '').replace(/[\s-]/g, '');
  let digits = raw.startsWith('+91') ? raw.slice(3) : raw;
  if (/^91\d{10}$/.test(digits)) digits = digits.slice(2);
  if (digits && !/^[6-9]\d{9}$/.test(digits)) {
    throw new ApiError('Enter a 10-digit Indian mobile number (starting +91 is fine, or leave it blank)', 'whatsapp');
  }
  if (!USE_MOCK) {
    await POST('/me/whatsapp', { whatsapp: digits });
    notify();
    return { whatsapp: digits };
  }
  await settle();
  const user = me();
  user.whatsapp = digits;
  notify();
  return { whatsapp: digits };
}

/* ------------------------------------------------------------------ items */

/** GET /api/categories */
export async function getCategories() {
  if (!USE_MOCK) return GET('/items/categories', undefined, (data) => A.toCategories(data));
  await settle();
  const mine = sessionId;
  return CATEGORIES.map((name) => ({
    name,
    count: db.items
      .filter((i) => i.category === name && i.available && i.ownerId !== mine && !isBlockedBy(mine, i.ownerId))
      .length,
  })).filter((c) => c.count > 0);
}

/** GET /api/items?q=&mode=&sort= — 50% similarity search, never my own listings */
export async function searchItems(q, mode = 'all', sort = 'newest') {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    const data = await GET('/items', { q, mode: mode === 'all' ? '' : mode, sort: SORT_OUT[sort] || sort });
    const items = ((data && data.items) || []).map((row) => A.toItem(row, viewer));
    // the server has no "did you mean" endpoint: an empty result is the answer
    return { items, suggestion: null, query: cleanSkill(q), total: items.length };
  }
  await settle();
  const user = me();
  const query = cleanSkill(q);
  if (!query) return { items: [], suggestion: null, query: '', total: 0 }; // empty query -> no results

  const visible = db.items.filter((i) => i.ownerId !== user.id && i.available && !isBlockedBy(user.id, i.ownerId));
  const hits = visible.filter((i) => textMatches(query, itemSearchText(i)));
  const items = sortBySortKey(hits, sort).map(itemView);

  let suggestion = null;
  if (!items.length) {
    const best = bestSuggestion(
      query,
      visible.map((i) => ({ text: i.title, id: i.id }))
    );
    if (best) suggestion = { text: best.text, id: best.id };
  }
  return { items, suggestion, query, total: items.length };
}

/** GET /api/items?mode=&sort=&category=&limit= — plain browse, no query */
export async function getBrowse({ mode = 'all', sort = 'newest', category = 'all', limit } = {}) {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    // a category is its own route here; everything else is a filtered browse
    const data =
      category && category !== 'all'
        ? await GET('/items/category', { name: category })
        : await GET('/items', { mode: mode === 'all' ? '' : mode, sort: SORT_OUT[sort] || sort });
    let items = ((data && data.items) || []).map((row) => A.toItem(row, viewer));
    if (limit) items = items.slice(0, limit);
    return { items, total: items.length, suggestion: null, query: '' };
  }
  await settle();
  const user = me();
  let list = db.items.filter((i) => i.ownerId !== user.id && i.available && !isBlockedBy(user.id, i.ownerId));
  if (mode !== 'all') list = list.filter((i) => i.mode === mode);
  if (category && category !== 'all') list = list.filter((i) => i.category === category);
  const items = sortBySortKey(list, sort).map(itemView);
  return { items: limit ? items.slice(0, limit) : items, total: items.length, suggestion: null, query: '' };
}

/** GET /api/items/:id */
export async function getItem(id) {
  if (!USE_MOCK) return GET('/items/one', { id: A.fromId(id) }, (data) => A.toItem(data, ensureMeCache()));
  await settle();
  const item = findItem(id);
  // a blocked owner's listing is not merely missing from a list — opening the old
  // link has to fail the same way, or "disappears from everything I see" is a lie
  if (sessionId && item.ownerId !== sessionId && isBlockedBy(sessionId, item.ownerId)) {
    throw new ApiError('That listing no longer exists.', null, { status: 404 });
  }
  return itemView(item);
}

/** POST /api/items */
export async function listItem(payload) {
  if (!USE_MOCK) {
    const wants = uniqSkills(payload.wants || []);
    return POST(
      '/items',
      {
        title: String(payload.title || '').trim(),
        category: payload.category,
        mode: payload.mode,
        price: payload.mode === 'sell' ? Number(payload.price) : 0,
        pickupSpot: String(payload.pickupSpot || '').trim(),
        wantsInReturn: A.joinList(wants),
      },
      (data) => A.toItem(data, ensureMeCache())
    );
  }
  await settle();
  const user = me();
  const title = String(payload.title || '').trim();
  const mode = payload.mode;
  if (title.length < 3) throw new ApiError('Give your item a clear title (3+ characters)', 'title');
  const blockedWords = ['assignment', 'practical file', 'exam paper', 'question paper'];
  if (blockedWords.some((word) => title.toLowerCase().includes(word))) {
    throw new ApiError('Listings for assignments, practical files, exam papers or question papers are not allowed here.', 'title');
  }
  const pickupSpot = String(payload.pickupSpot || '').trim();
  if (!pickupSpot) throw new ApiError('Pick a pickup spot', 'pickupSpot');
  if (pickupSpot.length > 40) throw new ApiError('Pickup spot is too long — 40 characters max', 'pickupSpot');
  if (!CATEGORIES.includes(payload.category)) throw new ApiError('Pick a category', 'category');
  if (!['free', 'barter', 'sell'].includes(mode)) throw new ApiError('Pick how you want to pass it on', 'mode');

  const wants = uniqSkills(payload.wants || []).map((w) => w.replace(/\s+/g, ' '));
  if (mode === 'barter' && !wants.length) throw new ApiError('Say what you want in return', 'wants');
  const price = mode === 'sell' ? Number(payload.price) : null;
  if (mode === 'sell' && (!Number.isFinite(price) || price <= 0 || price > 100000)) {
    throw new ApiError('Enter a price in rupees (more than 0)', 'price');
  }

  const item = {
    id: `i${db.seq.item++}`,
    ownerId: user.id,
    title,
    category: payload.category,
    mode,
    price: mode === 'sell' ? Math.round(price) : null,
    wants: mode === 'barter' ? wants : [],
    pickupSpot,
    photos: [],
    condition: String(payload.condition || 'Good').trim() || 'Good',
    description: String(payload.description || '').trim(),
    available: true,
    waitlist: [],
    createdAt: Date.now(),
  };
  db.items.unshift(item);
  notify();
  return itemView(item);
}

/** POST /api/items/photos { id, photos } — photos are resized data URLs from the browser. */
export async function addItemPhotos(id, photos) {
  const list = Array.isArray(photos) ? photos : [];
  if (list.length > 3) throw new ApiError('You can add up to 3 photos.', 'photos');
  if (list.some((p) => typeof p !== 'string' || !p.startsWith('data:image/'))) {
    throw new ApiError('Photos must be images.', 'photos');
  }
  if (!USE_MOCK) {
    await POST('/items/photos', { id: A.fromId(id), photos: list });
    return { ok: true, photos: list };
  }
  await settle();
  const user = me();
  const item = findItem(id);
  if (item.ownerId !== user.id) throw new ApiError('Only the owner can add photos to a listing.');
  item.photos = list.slice();
  notify();
  return { ok: true, photos: item.photos };
}

/** GET /api/items/mine */
export async function getMyItems() {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    const data = await GET('/items/mine');
    return ((data && data.items) || []).map((row) => A.toMyItem(row, viewer));
  }
  await settle();
  const user = me();
  return db.items
    .filter((i) => i.ownerId === user.id)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((i) => ({
      ...itemView(i),
      waitingNames: i.waitlist.map((id) => db.users.find((u) => u.id === id)?.name).filter(Boolean),
      openRequests: db.requests.filter((r) => r.itemId === i.id && r.status === 'pending').length,
    }));
}

/** POST /api/items/:id/requests  (body: { offerItemId }) */
export async function requestItem(id, offerItemId = null) {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    const data = await POST('/items/request', { id: A.fromId(id), offer: offerItemId ? A.fromId(offerItemId) : 0 });
    // a free item answers with a queue place; barter/sell answer with a request
    if (data && data.place !== undefined && !data.request) return { place: Number(data.place), ok: true };
    return {
      request: A.toRequest(data.request, viewer),
      owner: data.request?.listing ? A.toPerson(data.request.listing.owner) : null,
    };
  }
  await settle();
  const user = me();
  const item = findItem(id);
  if (item.ownerId === user.id) throw new ApiError('This is your own listing.');
  if (!item.available) throw new ApiError('This item is no longer available.');
  if (item.mode === 'free') throw new ApiError('Free items use the waitlist — join it instead.');
  assertCanAsk(item.ownerId);

  let offer = null;
  if (item.mode === 'barter') {
    if (!offerItemId) throw new ApiError('Pick one of your items to offer', 'offerItemId');
    offer = findItem(offerItemId);
    if (offer.ownerId !== user.id) throw new ApiError('You can only offer your own items.');
    if (!offer.available) throw new ApiError('That item is already taken.');
  }

  const dup = db.requests.find(
    (r) => r.fromId === user.id && r.toId === item.ownerId && r.type === 'item' && r.listingId === item.id && r.status === 'pending'
  );
  if (dup) throw new ApiError('You already sent a request for this item — it is still pending.');

  const request = {
    id: `r${db.seq.request++}`,
    fromId: user.id,
    toId: item.ownerId,
    type: 'item',
    skill: null,
    listingId: item.id,
    itemId: item.id,
    offerItemId: offer ? offer.id : null,
    note: offer
      ? `Swap my "${offer.title}" for your "${item.title}"`
      : `I would like to buy "${item.title}" for ₹${item.price}`,
    status: 'pending',
    autoDeclined: false,
    createdAt: Date.now(),
  };
  db.requests.unshift(request);
  notify();
  return { request: requestView(request), owner: personView(db.users.find((u) => u.id === item.ownerId)) };
}

/** POST /api/items/active { id, active: "0" } — the server has no DELETE verb */
export async function removeItem(id) {
  if (!USE_MOCK) {
    // there is no DELETE on this server: "remove" means "stop showing it"
    await POST('/items/active', { id: A.fromId(id), active: '0' });
    return { ok: true };
  }
  await settle();
  const user = me();
  const item = findItem(id);
  if (item.ownerId !== user.id) throw new ApiError('Only the owner can remove a listing.');
  db.items = db.items.filter((i) => i.id !== id);
  // anyone waiting is let go, and pending requests for it are closed out
  db.requests
    .filter((r) => r.itemId === id && r.status === 'pending')
    .forEach((r) => {
      r.status = 'declined';
      r.autoDeclined = true;
    });
  notify();
  return { ok: true, title: item.title };
}

/** POST /api/items/:id/waitlist */
export async function joinWaitlist(id) {
  if (!USE_MOCK) {
    const data = await POST('/items/request', { id: A.fromId(id) });
    return { position: Number(data.place || 0), total: null, ahead: [] };
  }
  await settle();
  const user = me();
  const item = findItem(id);
  if (item.mode !== 'free') throw new ApiError('Only free items have a waitlist.');
  if (item.ownerId === user.id) throw new ApiError('You cannot join the waitlist for your own item.');
  if (!item.available) throw new ApiError('This item has already been given away.');
  assertCanAsk(item.ownerId);
  const existing = item.waitlist.indexOf(user.id);
  if (existing >= 0) throw new ApiError(`You are already #${existing + 1} in line.`);
  item.waitlist.push(user.id);
  notify();
  return {
    position: item.waitlist.length,
    total: item.waitlist.length,
    ahead: item.waitlist.slice(0, -1).map((uid) => db.users.find((u) => u.id === uid)?.name).filter(Boolean),
  };
}

/** POST /api/items/:id/hand-off — give the free item to the first person in line */
export async function handOff(id) {
  if (!USE_MOCK) {
    const data = await POST('/items/handoff', { id: A.fromId(id) });
    return A.toHandoff(data || {});
  }
  await settle();
  const user = me();
  const item = findItem(id);
  if (item.ownerId !== user.id) throw new ApiError('Only the owner can hand off an item.');
  // the server answers a second hand-off with 409; the mock says the same thing
  // instead of quietly giving the item to the next person in line
  if (!item.available) throw new ApiError('This item has already been handed over.', null, { status: 409 });
  if (!item.waitlist.length) throw new ApiError('Nobody is waiting for this item yet.');

  const [nextId, ...rest] = item.waitlist;
  item.waitlist = []; // the queue is done with: nobody is left to hand to
  item.available = false;

  const next = db.users.find((u) => u.id === nextId);
  db.requests.unshift({
    id: `r${db.seq.request++}`,
    fromId: nextId,
    toId: user.id,
    type: 'item',
    skill: null,
    listingId: item.id,
    itemId: item.id,
    offerItemId: null,
    note: `Waitlist hand-off of "${item.title}"`,
    status: 'accepted',
    autoDeclined: false,
    createdAt: Date.now(),
  });
  const others = db.requests.filter((r) => r.itemId === item.id && r.status === 'pending');
  others.forEach((r) => {
    r.status = 'declined';
    r.autoDeclined = true;
  });
  notify();
  // `remaining` is who else was in line and is now told it is gone; `declinedOthers`
  // counts the pending requests closed alongside. Both are facts from this db,
  // and in real mode they arrive as null when the server does not report them.
  return { to: contactView(next), itemTitle: item.title, remaining: rest.length, declinedOthers: others.length };
}

/** POST /api/items/active { id, active: "1" | "0" } */
export async function setItemActive(id, active) {
  if (!USE_MOCK) {
    // flat, POST-only: availability travels as the string "1"/"0"
    const data = await POST('/items/active', { id: A.fromId(id), active: active ? '1' : '0' });
    return A.toItem(data, ensureMeCache());
  }
  await settle();
  const user = me();
  const item = findItem(id);
  if (item.ownerId !== user.id) throw new ApiError('Only the owner can change this listing.');
  item.available = !!active;
  notify();
  return itemView(item);
}

/* ------------------------------------------------------------------ skills */

/** GET /api/barter?skill= → { swaps, circle, oneWay } */
export async function findBarter(skill) {
  if (!USE_MOCK) {
    const wanted = cleanSkill(skill);
    if (!wanted) return { skill: '', skillLabel: '', swaps: [], circle: null, oneWay: [] };
    const viewer = await ensureMe();
    const data = await GET('/barter', { skill: wanted });
    const swaps = ((data && data.swaps) || []).map((row) => A.toSwap(row, wanted));
    const links = (data && data.circle) || [];
    let circle = null;
    if (!swaps.length && links.length) {
      const circles = await GET('/circles');
      circle = A.toCircle({
        links,
        circleMembers: data.circleMembers,
        me: viewer,
        mePerson: await personOfMe(),
        alreadySent: ((circles && circles.circles) || []).some((c) => cleanSkill(c.skill || '') === wanted),
      });
    }
    return {
      skill: wanted,
      skillLabel: swaps[0]?.skillLabel || wanted,
      swaps,
      circle,
      oneWay: ((data && data.oneWay) || []).map((person) => {
        const peer = A.toPerson(person);
        return { peer, teaches: peer?.teaches || [], wants: [] };
      }),
    };
  }
  await settle();
  const user = me();
  const wanted = cleanSkill(skill);
  if (!wanted) return { skill: '', skillLabel: '', swaps: [], circle: null, oneWay: [] };

  const swaps = findTwoWaySwaps(user, wanted, db.users).map(({ user: peer, score, matchedSkills }) => ({
    peer: personView(peer),
    score,
    teaches: peer.teaches,
    // matchedSkills are canonical (lowercased) — show them the way I wrote them
    wantsFromYou: matchedSkills.map((skillName) => (user.teaches || []).find((t) => cleanSkill(t) === skillName) || skillName),
    skill: wanted,
    skillLabel: taughtAs(peer, wanted),
    alreadyRequested: db.requests.some(
      (r) =>
        r.fromId === user.id &&
        r.toId === peer.id &&
        r.type === 'swap' &&
        cleanSkill(r.skill) === wanted &&
        r.status === 'pending'
    ),
  }));

  let circle = null;
  if (!swaps.length) {
    const found = findExchangeCircle(user, wanted, db.users);
    if (found) {
      const memberIds = found.ids.filter((id) => id !== user.id);
      circle = {
        size: found.size,
        ids: found.ids,
        alreadySent: memberIds.some((id) =>
          db.requests.some(
            (r) =>
              r.fromId === user.id &&
              r.toId === id &&
              r.type === 'circle' &&
              cleanSkill(r.skill) === wanted &&
              r.status === 'pending'
          )
        ),
        people: [personView(user), ...found.people.map(personView)],
        edges: found.edges.map((e) => ({
          from: personView(db.users.find((u) => u.id === e.from))?.name,
          to: personView(db.users.find((u) => u.id === e.to))?.name,
          skill: e.skill,
        })),
        memberIds,
        note: found.edges.map((e) => e.skill),
      };
    }
  }

  const oneWay = swaps.length || circle ? [] : findOneWayTeachers(user, wanted, db.users).map(({ user: peer, wants }) => ({
    peer: personView(peer),
    teaches: peer.teaches,
    wants,
  }));

  // Someone on campus teaches this skill — borrow their casing so headings never read "Dbms".
  const teacher = db.users.find((u) => (u.teaches || []).some((t) => cleanSkill(t) === wanted));
  return { skill: wanted, skillLabel: taughtAs(teacher, skill), swaps, circle, oneWay };
}

/** POST /api/swaps (body: { toId, skill }) */
export async function sendSwapRequest(toId, skill) {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    const data = await POST('/barter/request', { to: A.fromId(toId), skill });
    return { request: A.toRequest(data.request, viewer), sentTo: data.request ? A.toPerson(data.request.to) : null };
  }
  await settle();
  const user = me();
  const peer = db.users.find((u) => u.id === toId);
  if (!peer) throw new ApiError('That student is not on StudentSetu.');
  if (peer.id === user.id) throw new ApiError('You cannot swap skills with yourself.');
  assertCanAsk(peer.id);
  const wanted = cleanSkill(skill);
  if (!wanted) throw new ApiError('Tell them which skill you want to learn.');

  const dup = db.requests.find(
    (r) =>
      r.fromId === user.id &&
      r.toId === peer.id &&
      r.type === 'swap' &&
      cleanSkill(r.skill) === wanted &&
      r.status === 'pending'
  );
  if (dup) throw new ApiError('A swap request for this skill is already pending.');

  const label = uniqSkills([taughtAs(peer, skill)])[0]; // "DBMS", never "dbms"
  const request = {
    id: `r${db.seq.request++}`,
    fromId: user.id,
    toId: peer.id,
    type: 'swap',
    skill: label,
    listingId: null,
    itemId: null,
    offerItemId: null,
    circleIds: null,
    note: `Swap: I teach ${user.teaches.join(' + ')} for ${label}`,
    status: 'pending',
    autoDeclined: false,
    createdAt: Date.now(),
  };
  db.requests.unshift(request);
  notify();
  return { request: requestView(request), sentTo: personView(peer) };
}

/** POST /api/swaps/circle (body: { memberIds, skill }) */
export async function sendCircleRequest(memberIds, skill) {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    // FIX (from the C++ test): the server reads members[0] as the creator and
    // pre-answers it 'yes'. So the list must start with me, whatever the screen
    // passed and whether or not it already included me — never a duplicate.
    const me = A.fromId(viewer);
    const others = (memberIds || []).map(A.fromId).filter((id) => id !== undefined && id !== null && id !== '' && String(id) !== String(me));
    const members = [me, ...others];
    // the server wants one flat "1, 2, 3" string of member ids
    const data = await POST('/circles', { members: A.joinList(members), skill });
    const circle = A.toCircleState(data.circle || data, viewer);
    return { sent: circle?.members.length || 0, to: (circle?.members || []).map((m) => m.student), circle };
  }
  await settle();
  const user = me();
  const ids = (memberIds || []).filter((id) => id !== user.id && db.users.some((u) => u.id === id));
  ids.forEach((id) => assertCanAsk(id));
  if (!ids.length) throw new ApiError('No circle members to notify.');
  // keep the teacher's own casing for the circle's skill label
  const teacher = db.users.find((u) => (u.teaches || []).some((t) => cleanSkill(t) === cleanSkill(skill)));
  const label = uniqSkills([taughtAs(teacher, skill)])[0] || skill;

  // same group + same skill twice is the same ask: reuse the open circle
  const open = db.circles.find(
    (c) =>
      c.ownerId === user.id &&
      cleanSkill(c.skill) === cleanSkill(label) &&
      c.memberIds.length === ids.length + 1 &&
      ids.every((id) => c.memberIds.includes(id)) &&
      ['waiting', 'active'].includes(circleState(c, user.id).status)
  );
  if (open) {
    const state = circleState(open, user.id);
    throw new ApiError(
      state.status === 'active'
        ? `Your ${label} circle is already agreed — open Activity to see it.`
        : `Your ${label} circle is still waiting on ${state.waitingCount} people.`,
      null,
      { status: 409, circle: state }
    );
  }

  const circle = {
    id: `c${db.seq.circle++}`,
    ownerId: user.id,
    skill: label,
    memberIds: [user.id, ...ids],
    createdAt: Date.now(),
  };
  db.circles.push(circle);

  const created = ids.map((toId) => {
    const dup = db.requests.find(
      (r) =>
        r.fromId === user.id &&
        r.toId === toId &&
        r.type === 'circle' &&
        cleanSkill(r.skill) === cleanSkill(label) &&
        r.status === 'pending'
    );
    if (dup) return dup;
    const request = {
      id: `r${db.seq.request++}`,
      fromId: user.id,
      toId,
      type: 'circle',
      skill: label,
      listingId: null,
      itemId: null,
      offerItemId: null,
      circleIds: ids.filter((x) => x !== toId),
      note: `Circle for ${label}: everyone learns by teaching the next person`,
      status: 'pending',
      autoDeclined: false,
      circleTag: circle.id,
      createdAt: Date.now(),
    };
    db.requests.unshift(request);
    return request;
  });
  notify();
  return {
    sent: created.length,
    to: ids.map((id) => personView(db.users.find((u) => u.id === id))),
    circle: circleState(circle, user.id),
  };
}

/* ------------------------------------------------------------------- paid */

/** GET /api/tutors?subject=&min=&max=&sort= */
export async function searchTutors(subject, min = 0, max = 1000, sort = 'price_asc') {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    const data = await GET('/tutors', { subject: subject || '', min, max, sort: SORT_OUT[sort] || sort || 'low' });
    const tutors = ((data && data.tutors) || []).map((row) => A.toTutor(row, viewer));
    return { tutors, total: tutors.length, query: cleanSkill(subject) };
  }
  await settle();
  const user = me();
  const query = cleanSkill(subject);
  let list = db.tutorings.filter(
    (t) => t.active && db.users.find((u) => u.id === t.userId)?.id !== user.id && !isBlockedBy(user.id, t.userId)
  );
  if (query) list = list.filter((t) => textMatches(query, t.subject));
  list = list.filter((t) => t.pricePerHour >= Number(min) && t.pricePerHour <= Number(max));
  const sorted = [...list].sort((a, b) => {
    if (sort === 'price_desc') return b.pricePerHour - a.pricePerHour || a.id.localeCompare(b.id);
    if (sort === 'rating') {
      const rate = (t) => (t.reviews ? t.rating : -1); // unrated tutors go last, not first
      return rate(b) - rate(a) || a.pricePerHour - b.pricePerHour || a.id.localeCompare(b.id);
    }
    return a.pricePerHour - b.pricePerHour || a.id.localeCompare(b.id);
  });
  return { tutors: sorted.map(tutoringView), total: sorted.length, query };
}

/** POST /api/teach { subject, about, price } — the row comes back as { listing } */
export async function addTeaching({ subject, description, pricePerHour }) {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    const data = await POST('/teach', { subject, about: description, price: Number(pricePerHour) });
    return A.toTutor(data, viewer);
  }
  await settle();
  const user = me();
  const cleanSubject = String(subject || '').trim();
  const price = Number(pricePerHour);
  if (cleanSubject.length < 3) throw new ApiError('Say what you teach (3+ characters)', 'subject');
  if (String(description || '').trim().length < 10) throw new ApiError('Add a short description (10+ characters)', 'description');
  if (!Number.isFinite(price) || price <= 0) throw new ApiError('Enter an hourly price above ₹0', 'pricePerHour');
  if (price > 5000) throw new ApiError('Keep peer prices fair — ₹5000/hr max', 'pricePerHour');

  const tutoring = {
    id: `t${db.seq.tutoring++}`,
    userId: user.id,
    subject: cleanSubject,
    description: String(description).trim(),
    pricePerHour: Math.round(price),
    active: true,
    rating: 5,
    reviews: 0,
    createdAt: Date.now(),
  };
  db.tutorings.unshift(tutoring);
  notify();
  return tutoringView(tutoring);
}

/** GET /api/teach/mine → the same { id, subject, about, price, active, owner } rows */
export async function getMyTeaching() {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    const data = await GET('/teach/mine');
    return ((data && data.listings) || []).map((row) => A.toTutor(row, viewer));
  }
  await settle();
  const user = me();
  return db.tutorings
    .filter((t) => t.userId === user.id)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((t) => ({
      ...tutoringView(t),
      pendingStudents: db.requests.filter((r) => r.listingId === t.id && r.status === 'pending').length,
    }));
}

/** POST /api/teach/active { id, active: "1" | "0" } */
export async function setTeachingActive(id, active) {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    const data = await POST('/teach/active', { id: A.fromId(id), active: active ? '1' : '0' });
    return A.toTutor(data, viewer);
  }
  await settle();
  const user = me();
  const tutoring = db.tutorings.find((t) => t.id === id);
  if (!tutoring) throw new ApiError('That listing no longer exists.');
  if (tutoring.userId !== user.id) throw new ApiError('Only you can pause your own listing.');
  tutoring.active = !!active;
  notify();
  return tutoringView(tutoring);
}

/** POST /api/tutors/request { id } — the listing id; there are no path params on this API */
export async function requestTutor(id) {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    const data = await POST('/tutors/request', { id: A.fromId(id) });
    return { request: A.toRequest(data.request, viewer), tutor: data.request ? A.toPerson(data.request.to) : null };
  }
  await settle();
  const user = me();
  const tutoring = db.tutorings.find((t) => t.id === id);
  if (!tutoring) throw new ApiError('That tutor is not available.');
  if (tutoring.userId === user.id) throw new ApiError('This is your own tutor listing.');
  if (!tutoring.active) throw new ApiError('This tutor has paused new students.');
  assertCanAsk(tutoring.userId);

  const dup = db.requests.find(
    (r) => r.fromId === user.id && r.listingId === tutoring.id && r.type === 'paid' && r.status === 'pending'
  );
  if (dup) throw new ApiError('Your session request to this tutor is still pending.');

  const request = {
    id: `r${db.seq.request++}`,
    fromId: user.id,
    toId: tutoring.userId,
    type: 'paid',
    skill: null,
    listingId: tutoring.id,
    itemId: null,
    offerItemId: null,
    note: `Session request: ${tutoring.subject}`,
    status: 'pending',
    autoDeclined: false,
    createdAt: Date.now(),
  };
  db.requests.unshift(request);
  notify();
  return { request: requestView(request), tutor: personView(db.users.find((u) => u.id === tutoring.userId)) };
}

/* --------------------------------------------------------------- requests */

/** GET /api/requests → { received, sent } */
export async function getRequests() {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    const data = await GET('/requests');
    const map = (list) => (list || []).map((row) => A.toRequest(row, viewer));
    return { received: map(data.received), sent: map(data.sent), pendingCount: Number(data.newCount || 0) };
  }
  await settle();
  const user = me();
  const all = db.requests
    .filter((r) => (r.fromId === user.id || r.toId === user.id) && !incomingFromBlocked(r, user.id))
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(requestView);
  return {
    received: all.filter((r) => r.direction === 'received'),
    sent: all.filter((r) => r.direction === 'sent'),
  };
}

/** GET /api/requests/pending-count */
export async function getPendingCount() {
  if (!USE_MOCK) {
    // newCount from /api/requests is the badge — there is no count-only route
    const data = await GET('/requests');
    return { count: Number(data.newCount || 0) };
  }
  await settle();
  const user = me();
  return {
    count: db.requests.filter((r) => r.toId === user.id && r.status === 'pending' && !isBlockedBy(user.id, r.fromId))
      .length,
  };
}

/** POST /api/requests/:id/accept */
/**
 * The accept reply is either a bare Request row, or an envelope
 * { request, contact?, itemTitle?, declinedOthers?, declinedApplicants?, ... }.
 * Every sibling the server sends is kept next to the adapted request. A contact
 * belongs to the OTHER participant of this request; a value the server did not
 * send stays undefined (unknown) — never an invented 0 or null title.
 */
export function readAcceptReply(data, viewer) {
  const body = data && typeof data === 'object' ? data : {};
  const isEnvelope = !!body.request && typeof body.request === 'object';
  const row = isEnvelope ? body.request : body;
  const request = A.toRequest(row, viewer);
  const { request: _row, ok: _ok, ...siblings } = isEnvelope ? body : {};

  // contact: nested on the row (existing behaviour) first, then a sibling in the envelope
  let contact = request.otherContact || undefined;
  if (!contact && isEnvelope && siblings.contact) {
    const raw = typeof siblings.contact === 'string' ? { email: siblings.contact } : siblings.contact;
    const named = raw.id ?? raw.studentId ?? raw.person?.id;
    const other = request.other;
    // attach only to the other participant; an address that names someone else is not theirs
    if (other && raw.email && (named == null || A.toId(named) === other.id)) {
      contact = A.toContact(other, raw.email);
    }
  }
  if (contact && request.status === 'accepted') {
    request.otherContact = contact;
    request.contactVisible = true;
  }

  const count = (v) => (v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));
  const itemTitle = typeof siblings.itemTitle === 'string' && siblings.itemTitle
    ? siblings.itemTitle
    : request.type === 'item' && row.listing?.title ? row.listing.title : undefined;

  return {
    ...siblings,
    request,
    contact,
    itemTitle,
    declinedOthers: count(siblings.declinedOthers),
    declinedApplicants: count(siblings.declinedApplicants),
  };
}

export async function acceptRequest(id) {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    const data = await POST('/requests/accept', { id: A.fromId(id) });
    return readAcceptReply(data, viewer);
  }
  await settle();
  const user = me();
  const request = db.requests.find((r) => r.id === id);
  if (!request) throw new ApiError('That request no longer exists.');
  if (request.toId !== user.id) throw new ApiError('Only the receiver can accept a request.');
  if (request.status !== 'pending') throw new ApiError(`Already ${request.status}.`);

  request.status = 'accepted';
  request.acceptedAt = Date.now();

  let declinedOthers = 0;
  let itemTitle = null;
  if (request.type === TEAM_KIND && request.listingId) {
    const team = db.teams.find((t) => t.id === request.listingId);
    if (team) {
      if (!(team.members || []).includes(request.fromId)) team.members = [...(team.members || []), request.fromId];
      // a full team is over: everyone still pending is declined, not left hanging
      if (teamOpenSeats(team) <= 0 && team.status !== 'closed') {
        team.status = 'closed';
        db.requests
          .filter((r) => r.type === TEAM_KIND && r.listingId === team.id && r.status === 'pending' && r.id !== request.id)
          .forEach((r) => {
            r.status = 'declined';
            r.autoDeclined = true;
            declinedOthers += 1;
          });
      }
    }
  }
  if (request.type === 'item' && request.itemId) {
    const item = db.items.find((i) => i.id === request.itemId);
    if (item) {
      item.available = false;
      itemTitle = item.title;
    }
    const offer = request.offerItemId ? db.items.find((i) => i.id === request.offerItemId) : null;
    if (offer) offer.available = false;
    // both listings are gone, so every other pending request touching either one is declined
    const affected = new Set([request.itemId, offer ? offer.id : null].filter(Boolean));
    db.requests
      .filter(
        (r) => r.id !== request.id && r.status === 'pending' && (affected.has(r.itemId) || affected.has(r.offerItemId))
      )
      .forEach((r) => {
        r.status = 'declined';
        r.autoDeclined = true;
        declinedOthers += 1;
      });
  }

  notify();
  return {
    request: requestView(request),
    contact: contactView(db.users.find((u) => u.id === request.fromId)),
    itemTitle,
    declinedOthers,
  };
}

/** POST /api/requests/decline { id } — the receiver says no. */
export async function declineRequest(id) {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    const data = await POST('/requests/decline', { id: A.fromId(id) });
    return { request: A.toRequest(data.request || data, viewer) };
  }
  await settle();
  const user = me();
  const request = db.requests.find((r) => r.id === id);
  if (!request) throw new ApiError('That request no longer exists.');
  if (request.toId !== user.id) throw new ApiError('Only the receiver can decline a request.');
  if (request.status !== 'pending') throw new ApiError(`Already ${request.status}.`);
  request.status = 'declined';
  request.declinedAt = Date.now();
  notify();
  return { request: requestView(request) };
}

/* -------------------------------------------------- availability, circles,
                                                    ratings (C++ contract) */

/** Lines the user typed -> the canonical "Mon 14:00-17:00" spelling. */
function cleanSlots(lines) {
  const list = (Array.isArray(lines) ? lines : String(lines || '').split(/[,\n]/)).map((raw) => String(raw).trim()).filter(Boolean);
  const out = [];
  for (const line of list) {
    const slot = parseSlot(line);
    if (!slot) throw new ApiError('Use a line like "Mon 14:00-17:00" — day, then a start and end time.', 'freeTime');
    if (!out.includes(slot.text)) out.push(slot.text);
  }
  if (out.length > 8) throw new ApiError('Keep it to the 8 busiest windows — that is plenty to match on.', 'freeTime');
  return out;
}

/** POST /api/me/free-time { freeTime: "Mon 14:00-17:00, Tue 09:00-11:00" } */
export async function setFreeTime(lines) {
  const slots = cleanSlots(lines);

  if (!USE_MOCK) {
    const data = await POST('/me/free-time', { freeTime: A.joinList(slots) });
    return A.toList(data.freeTime ?? slots);
  }

  await settle();
  const user = me();
  user.freeTime = slots;
  notify();
  return slots;
}

/** GET /api/student?id= -> Person (never an email: that stays behind accept). */
export async function getStudent(id) {
  if (!USE_MOCK) return GET('/student', { id: A.fromId(id) }, (data) => A.toPerson(data.student || data));
  await settle();
  const user = db.users.find((u) => u.id === String(id));
  if (!user) throw new ApiError('That student is not on StudentSetu.');
  return personView(user);
}

/** GET /api/meet?with= -> the time slots we can both actually make. */
export async function getMeet(otherId) {
  if (!USE_MOCK) {
    const data = await GET('/meet', { with: A.fromId(otherId) });
    return { slots: A.toMeet(data), query: A.toId(otherId) };
  }
  await settle();
  const user = me();
  const other = db.users.find((u) => u.id === String(otherId));
  if (!other) throw new ApiError('That student is not on StudentSetu.');
  return { slots: commonFreeTime(user.freeTime || [], other.freeTime || []), query: String(otherId) };
}

/** GET /api/top-tutors?k= -> the Home row, ranked by the server. */
export async function getTopTutors(k = 6) {
  if (!USE_MOCK) {
    const data = await GET('/top-tutors', { k });
    return { tutors: ((data && data.tutors) || []).map((row) => A.toTopTutorRow(row)) };
  }
  await settle();
  const user = me();
  const list = db.tutorings
    .filter((t) => t.active && t.userId !== user.id && !isBlockedBy(user.id, t.userId))
    .map((t) => ({ tutor: db.users.find((u) => u.id === t.userId), t }))
    .filter((row) => row.tutor)
    .sort((a, b) => (b.t.reviews ? b.t.rating : -1) - (a.t.reviews ? a.t.rating : -1) || a.t.pricePerHour - b.t.pricePerHour)
    .slice(0, Number(k) || 6);
  return {
    tutors: list.map(({ tutor, t }) => ({
      id: t.id,
      person: personView(tutor),
      subject: t.subject,
      pricePerHour: t.pricePerHour,
      rating: t.reviews ? t.rating : null,
      ratingCount: t.reviews,
      rated: t.reviews > 0,
    })),
  };
}

/**
 * GET /api/circles -> my circles and the invitations waiting on me.
 * An empty list means no circle: the caller shows the finder again, never an
 * empty ring or a "0 people" card.
 */
export async function getMyCircles() {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    const data = await GET('/circles');
    return A.toCircleList(data, viewer);
  }
  await settle();
  const circles = circlesOf(sessionId);
  return { circles, count: circles.length, waitingForMe: circles.filter((c) => c.waitingForMe).length };
}

/** POST /api/circles/answer { id, yes: "1" | "0" } — the consensus vote. */
export async function answerCircle(id, yes) {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    const data = await POST('/circles/answer', { id: A.fromId(id), yes: yes ? '1' : '0' });
    const raw = data.circle || data;
    return { circle: raw && raw.id !== undefined ? A.toCircleState(raw, viewer) : null, status: data.status || null };
  }

  await settle();
  const user = me();
  const circle = db.circles.find((c) => c.id === String(id));
  if (!circle) throw new ApiError('That circle no longer exists.', null, { status: 404 });

  // the person who proposed it has no invitation to answer: saying "no" to your
  // own circle is how you cancel it, which closes it for everybody
  if (circle.ownerId === user.id) {
    if (yes) throw new ApiError('You proposed this circle — there is nothing for you to accept.');
    const mine = db.requests.filter((r) => r.circleTag === circle.id && r.fromId === user.id);
    if (!mine.length) throw new ApiError('This circle is already closed.', null, { status: 409 });
    // the founder has no invitation to decline: saying no takes the invitations
    // back, so those rows are cancelled, not declined
    mine.forEach((r) => {
      r.status = 'cancelled';
      r.cancelled = true;
    });
    notify();
    const closed = circleState(circle, user.id);
    return { circle: closed, status: closed.status };
  }

  const row = db.requests.find((r) => r.circleTag === circle.id && r.toId === user.id);
  if (!row) throw new ApiError('You are not waiting on an invitation here.', null, { status: 403 });
  if (row.status !== 'pending') throw new ApiError(`You already ${row.status === 'accepted' ? 'accepted' : 'declined'} this.`, null, { status: 409 });
  row.status = yes ? 'accepted' : 'declined';
  row.answeredAt = Date.now();
  notify();
  return { circle: circleState(circle, user.id), status: circleState(circle, user.id).status };
}

/**
 * POST /api/requests/cancel { id } — withdraw a request I sent.
 *
 * A different route from /requests/decline, and a different outcome: declining is
 * the receiver answering "no", cancelling is the sender taking it back, and the
 * server records the row as "cancelled" rather than "declined". Cancelling a
 * circle I started withdraws every invitation in it.
 */
export async function cancelRequest(id) {
  if (!USE_MOCK) {
    const viewer = await ensureMe();
    const data = await POST('/requests/cancel', { id: A.fromId(id) });
    const raw = data.request || data;
    return { ok: true, request: raw && raw.id !== undefined ? A.toRequest(raw, viewer) : null };
  }

  await settle();
  const user = me();
  const request = db.requests.find((r) => r.id === id);
  if (!request) throw new ApiError('That request no longer exists.', null, { status: 404 });
  if (request.fromId !== user.id) throw new ApiError('You can only withdraw a request you sent.', null, { status: 403 });
  if (request.status !== 'pending') throw new ApiError(`This request is already ${request.status}.`, null, { status: 409 });

  if (request.circleTag) {
    db.requests.filter((r) => r.circleTag === request.circleTag && r.fromId === user.id).forEach((r) => {
      r.status = 'cancelled';
      r.cancelled = true;
    });
  } else {
    request.status = 'cancelled';
    request.cancelled = true;
  }
  notify();
  return { ok: true, request: requestView(request) };
}

/**
 * POST /api/ratings { request, stars }. One rating per person per exchange;
 * a second attempt is a conflict, and the screen refreshes instead of resending.
 */
export async function rateRequest(requestId, stars) {
  const score = Math.round(Number(stars));
  if (!(score >= 1 && score <= 5)) throw new ApiError('Pick 1 to 5 stars.', 'stars');

  if (!USE_MOCK) {
    const data = await POST('/ratings', { request: A.fromId(requestId), stars: score });
    return {
      ok: true,
      rating: data.rating === undefined ? null : Number(data.rating),
      ratingCount: data.ratingCount === undefined ? null : Number(data.ratingCount),
    };
  }

  await settle();
  const user = me();
  const request = db.requests.find((r) => r.id === String(requestId));
  if (!request) throw new ApiError('That exchange is not on your record.', null, { status: 404 });
  if (request.status !== 'accepted') throw new ApiError('Only an exchange you both accepted can be rated.', null, { status: 409 });
  if (![request.fromId, request.toId].includes(user.id)) throw new ApiError('You were not part of this exchange.', null, { status: 403 });
  if (db.ratings.some((r) => r.requestId === request.id && r.byId === user.id)) {
    throw new ApiError('You have already rated this exchange.', null, { status: 409 });
  }

  const otherId = request.fromId === user.id ? request.toId : request.fromId;
  db.ratings.push({ id: `v${db.seq.rating++}`, requestId: request.id, byId: user.id, toId: otherId, stars: score, createdAt: Date.now() });
  const other = db.users.find((u) => u.id === otherId);
  if (other) recomputeRating(other);
  notify();
  return { ok: true, rating: other ? other.rating : null, ratingCount: other ? other.ratingCount : null };
}

/* ------------------------------------------------------------------- demo */

/** POST /api/demo/reset — put the mock database back to its seed values */
export async function resetDemo() {
  if (!USE_MOCK) throw new ApiError('Demo data only exists in mock mode.');
  await settle();
  db = createSeed();
  sessionId = DEMO_ACCOUNT.email ? db.users[0].id : null;
  writeToken(db.users[0].id);
  notify();
  return { ok: true, user: personView(db.users[0]) };
}

export const api = {
  deleteAccount,
  USE_MOCK,
  BASE_URL,
  SHARE_BASE_URL,
  requestCode,
  verifyCode,
  completeRegistration,
  logout,
  getMe,
  updateSkills,
  updateWhatsApp,
  getCategories,
  searchItems,
  getBrowse,
  getItem,
  listItem,
  addItemPhotos,
  getMyItems,
  requestItem,
  joinWaitlist,
  handOff,
  setItemActive,
  removeItem,
  findBarter,
  sendSwapRequest,
  sendCircleRequest,
  searchTutors,
  addTeaching,
  getMyTeaching,
  setTeachingActive,
  requestTutor,
  getRequests,
  getPendingCount,
  acceptRequest,
  declineRequest,
  cancelRequest,
  getMyCircles,
  answerCircle,
  getTopTutors,
  getStudent,
  getMeet,
  setFreeTime,
  rateRequest,
  getTeams,
  getTeamSuggestions,
  getTeam,
  getMyTeams,
  postTeam,
  applyToTeam,
  closeTeam,
  updateTeamProfile,
  reportContent,
  blockStudent,
  unblockStudent,
  getBlockedStudents,
  TEAMS_ENABLED,
  FEATURE_TEAMUP,
  FEATURE_CIRCLES,
  FEATURE_TUTORS,
  FEATURE_RATINGS,
  resetDemo,
  subscribe,
  setFailureMode,
  getFailureMode,
  DEMO_HINTS,
  setNotifyMuted,
};

export default api;

/* ═══════════════════════════════════════════════════════════ team up (mock) */

/**
 * Team Up — academic teams only: hackathons, Project teams, study groups.
 *
 * MOCK MODE runs the Team Up matching rules (docs/DATABASE.md, teams) against the demo
 * campus. REAL MODE talks to the routes the C++ server is being asked to add, and
 * refuses outright while VITE_FEATURE_TEAMUP is not "true" — there is no fall-through
 * to the demo campus, so a deployment without those routes shows no Team Up at all
 * rather than pretending to have data.
 */

const TEAM_KIND = 'team';

const refuseTeams = () => {
  if (!TEAMS_ENABLED) {
    throw new ApiError('Team Up is not enabled on this deployment — it needs VITE_FEATURE_TEAMUP="true" and a server with /api/teams routes.');
  }
};

const teamById = (id) => {
  const team = db.teams.find((t) => t.id === id);
  if (!team) throw new ApiError('That team no longer exists.', null, { status: 404 });
  return team;
};

const teamOpenSeats = (team) => Math.max(0, Number(team.spots) - (team.members || []).length);
const teamIsPastDeadline = (team, now = Date.now()) => {
  if (!team.deadline) return false;
  const due = endOfCampusDay(team.deadline);
  return Number.isFinite(due) && due < now;
};
// the one live-team rule (open, a seat left, deadline not past) lives in logic.js,
// so the mock and the proposed server cannot drift apart
const teamIsListable = (team, now = Date.now()) =>
  teamIsLive({ ...team, filled: (team.members || []).length }, now);

/** My application state on a team, so the screens never recompute it. */
function myTeamApplication(teamId) {
  if (!sessionId) return null;
  const row = db.requests
    .filter((r) => r.type === TEAM_KIND && r.listingId === teamId && r.fromId === sessionId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
  return row ? { id: row.id, status: row.status } : null;
}

function teamView(team, { matchFor = null } = {}) {
  if (!team) return null;
  const owner = db.users.find((u) => u.id === team.ownerId);
  const members = (team.members || []).map((id) => db.users.find((u) => u.id === id)).filter(Boolean);
  const meUser = sessionId ? db.users.find((u) => u.id === sessionId) : null;
  const application = myTeamApplication(team.id);
  const scored = meUser ? matchTeamPublic(team, meUser) : null;
  const view = {
    id: team.id,
    type: team.type,
    typeLabel: { hackathon: 'Hackathon', pbl: 'Project team', study: 'Study group' }[team.type] || 'Team',
    title: team.title,
    description: team.description || '',
    skills: team.skills || [],
    spots: team.spots,
    filled: (team.members || []).length,
    spotsLeft: teamOpenSeats(team),
    deadline: team.deadline || null,
    semester: team.semester ?? null,
    section: team.section || '',
    subject: team.subject || '',
    timeWindow: team.timeWindow || '',
    event: team.event || '',
    status: team.status,
    closed: team.status === 'closed' || teamIsPastDeadline(team),
    isMine: !!meUser && meUser.id === team.ownerId,
    owner: personView(owner),
    members: members.map(personView),
    // the owner's email belongs to an accepted application and nothing else
    ownerContact: application && application.status === 'accepted' ? contactView(owner) : null,
    createdAt: team.createdAt,
    applied: application ? application.status : null,
    applicationId: application ? application.id : null,
    match: matchFor && scored ? scored : null,
    eligible: scored ? scored.eligible : true,
    canApply:
      !!meUser &&
      !teamIsPastDeadline(team) &&
      team.status !== 'closed' &&
      teamOpenSeats(team) > 0 &&
      meUser.id !== team.ownerId &&
      !(team.members || []).includes(meUser.id) &&
      !application,
  };
  return view;
}

/** The same scoring the server will do: skills, eligibility, free-time overlap. */
function matchTeamPublic(team, user) {
  const scored = matchTeam(
    {
      type: team.type,
      skills: team.skills || [],
      spots: team.spots,
      filled: (team.members || []).length,
      deadline: team.deadline || null,
      semester: team.semester ?? null,
      section: team.section || '',
      timeWindow: team.timeWindow || '',
      status: team.status,
      createdAt: team.createdAt,
    },
    user
  );
  return {
    matched: scored.matched,
    missing: scored.missing,
    matchedCount: scored.matchedCount,
    requiredCount: scored.requiredCount,
    score: scored.score,
    freeTogether: team.type === 'study' ? teamFreeOverlap(user, team)[0] || null : null,
    eligible: scored.eligible,
    label:
      team.type === 'study' && teamFreeOverlap(user, team)[0]
        ? `Free together ${teamFreeOverlap(user, team)[0]}`
        : (team.skills || []).length
        ? `You match ${scored.matched.length} of ${(team.skills || []).length} skills`
        : 'No skills required',
  };
}

/** Which students are worth suggesting to whom — §3's exclusions, in one place. */
function teamCandidatesFor(user) {
  const applied = new Set(
    db.requests.filter((r) => r.type === TEAM_KIND && r.fromId === user.id && ['pending', 'accepted'].includes(r.status)).map((r) => r.listingId)
  );
  return db.teams.filter((t) => {
    if (t.ownerId === user.id) return false; // never your own post
    if ((t.members || []).includes(user.id)) return false; // never a team you are in
    if (applied.has(t.id)) return false; // never one you already asked about
    return true;
  });
}

/**
 * GET /api/teams?type=&q=&sort= — every live team, mine excluded, ranked for me.
 * `sort` is `match | new | deadline`.
 */
export async function getTeams({ type = 'all', q = '', sort = 'match' } = {}) {
  if (!USE_MOCK) {
    refuseTeams();
    const viewer = await ensureMe();
    const data = await GET('/teams', { type: type === 'all' ? '' : type, q: q || '', sort });
    const rows = ((data && data.teams) || []).map((row) => A.toTeam(row, viewer));
    return { teams: rows, count: rows.length, query: cleanSkill(q) };
  }
  await settle();
  const user = me();
  const text = cleanSkill(q);
  let list = db.teams.filter(
    (t) => t.ownerId !== user.id && teamIsListable(t) && !isBlockedBy(user.id, t.ownerId)
  );
  if (type && type !== 'all') list = list.filter((t) => t.type === type);
  if (text) {
    list = list.filter((t) =>
      textMatches(text, [t.title, t.subject, t.event, ...(t.skills || [])].filter(Boolean).join(' '))
    );
  }
  const rows = list.map((t) => {
    const match = matchTeamPublic(t, user);
    return { view: { ...teamView(t), match, eligible: match.eligible }, team: t };
  });
  const ranked = rankTeams(rows, { sort, limit: 0 }).map((row) => row.view);
  return { teams: ranked, count: ranked.length, query: text };
}

/**
 * GET /api/teams/suggested — at most 5, for me only.
 * A student with "Open to teams" off is never suggested, and neither is anybody
 * ineligible (Project semester/section) or unavailable (study-group window).
 */
export async function getTeamSuggestions() {
  if (!USE_MOCK) {
    refuseTeams();
    const viewer = await ensureMe();
    const data = await GET('/teams/suggested');
    const rows = ((data && data.teams) || []).map((row) => A.toTeamSuggestion(row, viewer));
    return { teams: rows, count: rows.length };
  }
  await settle();
  const user = me();
  if (!user.openToTeams) return { teams: [], count: 0 };
  const interests = user.teamInterests || [];
  const rows = teamCandidatesFor(user)
    .filter((t) => teamIsListable(t) && !isBlockedBy(user.id, t.ownerId))
    .filter((t) => !interests.length || interests.includes(t.type))
    .map((t) => {
      const match = matchTeamPublic(t, user);
      return { view: { ...teamView(t), match, eligible: match.eligible }, team: t, score: match.score };
    })
    .filter((row) => row.view.eligible);
  const top = rankTeams(rows, { sort: 'match', limit: 5 }).map((row) => row.view);
  return { teams: top, count: top.length };
}

/** GET /api/teams/one?id= */
export async function getTeam(id) {
  if (!USE_MOCK) {
    refuseTeams();
    const viewer = await ensureMe();
    const data = await GET('/teams/one', { id: A.fromId(id) });
    return A.toTeam(data.team || data, viewer);
  }
  await settle();
  const user = me();
  const team = teamById(id);
  const view = teamView(team, { matchFor: user });
  // an owner reads their queue on the team itself, so the sheet needs no second call
  return view.isMine ? { ...view, ...myTeamQueue(team) } : view;
}

/** Pending and answered applications on one team, scored against its needs. */
function myTeamQueue(team) {
  const applicants = db.requests
    .filter((r) => r.type === TEAM_KIND && r.listingId === team.id)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((r) => {
      const applicant = db.users.find((u) => u.id === r.fromId);
      const scored = scoreTeamSkills(team.skills || [], applicant?.teaches || []);
      return { ...requestView(r), matched: scored.matched, matchedCount: scored.matchedCount };
    });
  return {
    applicants,
    pendingCount: applicants.filter((a) => a.status === 'pending').length,
    acceptedCount: applicants.filter((a) => a.status === 'accepted').length,
  };
}

/** GET /api/teams/mine — my posts with their applicants. */
export async function getMyTeams() {
  if (!USE_MOCK) {
    refuseTeams();
    const viewer = await ensureMe();
    const data = await GET('/teams/mine');
    const rows = ((data && data.teams) || []).map((row) => A.toMyTeam(row, viewer));
    return { teams: rows, count: rows.length };
  }
  await settle();
  const user = me();
  const rows = db.teams
    .filter((t) => t.ownerId === user.id)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((t) => {
      return { ...teamView(t, { matchFor: null }), ...myTeamQueue(t) };
    });
  const pendingCount = rows.reduce((n, t) => n + (t.pendingCount || 0), 0);
  return { teams: rows, count: rows.length, pendingCount };
}

/**
 * POST /api/teams { type,title,description,skills,spots,deadline,semester,section,subject,timeWindow }
 * The mock validates exactly what the server is asked to validate, so a screen
 * that passes here will pass there.
 */
export async function postTeam(raw = {}) {
  const errors = validateTeamDraft(raw);
  if (Object.keys(errors).length) {
    const field = Object.keys(errors)[0];
    throw new ApiError(errors[field], field);
  }
  // validated on what the screen typed, then cleaned once here: both modes send this
  const draft = cleanTeamDraft(raw);
  if (!USE_MOCK) {
    refuseTeams();
    const viewer = await ensureMe();
    const body = {
      type: draft.type,
      title: draft.title,
      description: draft.description,
      skills: A.joinList(draft.skills),
      spots: draft.spots + 1, // the server counts the owner's own seat
      deadline: draft.deadline || '',
      semester: draft.type === 'pbl' ? Number(draft.semester) : '',
      section: draft.type === 'pbl' ? draft.section : '',
      subject: draft.type === 'study' ? draft.subject : '',
      timeWindow: draft.type === 'study' ? draft.timeWindow : '',
    };
    const data = await POST('/teams', body);
    return A.toTeam(data.team || data, viewer);
  }
  await settle();
  const user = me();
  const openSeats = draft.spots;
  const team = {
    id: `tm${db.seq.team++}`,
    ownerId: user.id,
    type: draft.type,
    title: String(draft.title).trim(),
    description: String(draft.description || '').trim(),
    skills: uniqSkills(draft.skills || []),
    spots: 1 + openSeats,
    members: [user.id],
    deadline: draft.type === 'hackathon' ? String(draft.deadline).slice(0, 10) : '',
    semester: draft.type === 'pbl' ? Number(draft.semester) : null,
    section: draft.type === 'pbl' ? String(draft.section).trim() : '',
    subject: draft.type === 'study' ? String(draft.subject).trim() : '',
    timeWindow: draft.type === 'study' ? String(draft.timeWindow).trim() : '',
    event: draft.type === 'hackathon' ? String(draft.event || '').trim() : '',
    status: 'open',
    createdAt: Date.now(),
  };
  db.teams.unshift(team);
  notify();
  return teamView(team, { matchFor: user });
}

/** POST /api/teams/apply { id, note } — one pending application per student. */
export async function applyToTeam(id, note = '') {
  if (!USE_MOCK) {
    refuseTeams();
    const viewer = await ensureMe();
    const data = await POST('/teams/apply', { id: A.fromId(id), note: String(note || '').trim() });
    const raw = data.request || data;
    return { ok: true, request: raw && raw.id !== undefined ? A.toRequest(raw, viewer) : null };
  }
  await settle();
  const user = me();
  const team = teamById(id);
  if (team.ownerId === user.id) throw new ApiError('You run this team — there is nothing to apply for.', null, { status: 403 });
  assertCanAsk(team.ownerId);
  if ((team.members || []).includes(user.id)) throw new ApiError('You are already in this team.');
  if (team.status === 'closed') throw new ApiError('This team is closed.', null, { status: 409 });
  if (teamOpenSeats(team) <= 0) throw new ApiError('This team is full.', null, { status: 409 });
  if (teamIsPastDeadline(team)) throw new ApiError('The deadline for this team has passed.', null, { status: 409 });
  const existing = db.requests.find(
    (r) => r.type === TEAM_KIND && r.listingId === team.id && r.fromId === user.id && ['pending', 'accepted'].includes(r.status)
  );
  if (existing) throw new ApiError(existing.status === 'accepted' ? 'You are already on this team.' : 'You have already asked to join this team.', null, { status: 409 });

  const trimmed = String(note || '').trim();
  if (trimmed.length > 200) throw new ApiError('Keep your note under 200 characters.', 'note');

  const request = {
    id: `r${db.seq.request++}`,
    fromId: user.id,
    toId: team.ownerId,
    type: TEAM_KIND,
    skill: team.subject || team.title,
    listingId: team.id,
    itemId: null,
    offerItemId: null,
    note: trimmed || `Wants to join ${team.title}`,
    status: 'pending',
    autoDeclined: false,
    createdAt: Date.now(),
  };
  db.requests.unshift(request);
  notify();
  return { ok: true, request: requestView(request) };
}

/** POST /api/teams/close { id } — the owner stops taking applicants. */
export async function closeTeam(id) {
  if (!USE_MOCK) {
    refuseTeams();
    const viewer = await ensureMe();
    const data = await POST('/teams/close', { id: A.fromId(id) });
    // the server counts the asks its close declined; the screen prints that number
    return { ...A.toTeam(data.team || data, viewer), declinedApplicants: Number(data.declinedApplicants) || 0 };
  }
  await settle();
  const user = me();
  const team = teamById(id);
  if (team.ownerId !== user.id) throw new ApiError('Only the person who posted a team can close it.', null, { status: 403 });
  if (team.status === 'closed') throw new ApiError('This team is already closed.');
  team.status = 'closed';
  let declined = 0;
  db.requests
    .filter((r) => r.type === TEAM_KIND && r.listingId === team.id && r.status === 'pending')
    .forEach((r) => {
      r.status = 'declined';
      r.autoDeclined = true;
      declined += 1;
    });
  notify();
  return { ...teamView(team, { matchFor: user }), declinedApplicants: declined };
}

/** POST /api/me/teams { openToTeams, interests, semester, section } */
export async function updateTeamProfile(prefs = {}) {
  const interests = Array.isArray(prefs.interests) ? prefs.interests : String(prefs.interests || '').split(',');
  // a set, in the order given: "pbl, Project, sports" is one pick, not three
  const clean = [];
  for (const item of interests) {
    const value = String(item).trim().toLowerCase();
    if (TEAM_TYPES.includes(value) && !clean.includes(value)) clean.push(value);
  }
  if (prefs.openToTeams && !clean.length) throw new ApiError('Pick at least one kind of team you are open to.', 'interests');
  const semester = prefs.semester === '' || prefs.semester === undefined || prefs.semester === null ? null : toSemester(prefs.semester);
  if (prefs.semester && semester === null) throw new ApiError('Semester is a number from 1 to 10.', 'semester');
  const section = String(prefs.section || '').trim();
  if (section.length > 12) throw new ApiError('Keep the section short (e.g. ML-2).', 'section');

  if (!USE_MOCK) {
    refuseTeams();
    const data = await POST('/me/teams', {
      openToTeams: prefs.openToTeams ? '1' : '0',
      interests: A.joinList(clean),
      semester: semester === null ? '' : String(semester),
      section,
    });
    return A.toTeamPrefs(data.user || data);
  }
  await settle();
  const user = me();
  user.openToTeams = !!prefs.openToTeams;
  user.teamInterests = clean;
  user.semester = semester;
  user.section = section;
  notify();
  return { openToTeams: user.openToTeams, teamInterests: user.teamInterests, semester: user.semester, section: user.section };
}

/* ══════════════════════════════════════ trust & safety (report · block · delete) */

/**
 * Reporting, blocking and account deletion.
 *
 * THE RULE, stated once: all five functions below are MOCK-ONLY. There is no
 * `/api/report`, `/api/block`, `/api/blocks`, or account-delete route on the C++
 * server yet, so in real mode each one throws 'Not available yet' before it does
 * anything else — it never reads the demo database as a stand-in, which is the same
 * refusal the Team Up flag uses when `VITE_FEATURE_TEAMUP` is off. A deployment without
 * the backend shows a Report action that says so honestly, and nothing else.
 *
 * What the mock models, and why it is worth modelling:
 *  • a report is a row with a reason, an optional note and a review deadline — the
 *    queue a human works, not a counter;
 *  • a block is one-directional and hides the blocked student's content from *my*
 *    reads only (their view of me is untouched — blocking is not "unpublish me");
 *  • blocking also stops the blocked student from reaching me, because a mute that
 *    still lets the messages arrive is not a block;
 *  • deleting the account removes the rows and nothing else, and the caller then
 *    logs out through the existing `logout()` path.
 */

const TRUST_UNAVAILABLE = 'Not available yet';

/** Every trust call starts with this in real mode. No fallback, no silent success. */
function refuseTrust(feature) {
  throw new ApiError(TRUST_UNAVAILABLE, null, { status: 501, code: 'NOT_AVAILABLE_YET', feature });
}

const REVIEW_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Every id this viewer has blocked. */
function blockedIdsOf(userId) {
  if (!userId) return [];
  return db.blocks.filter((b) => b.blockerId === userId).map((b) => b.blockedId);
}

/** Is `ownerId` blocked by `viewerId`? Self and unknowns are never blocked. */
function isBlockedBy(viewerId, ownerId) {
  if (!viewerId || !ownerId || viewerId === ownerId) return false;
  return db.blocks.some((b) => b.blockerId === viewerId && b.blockedId === ownerId);
}

/** A row I should not see: something the blocked person sent me. */
function incomingFromBlocked(row, viewerId) {
  return row.fromId !== viewerId && isBlockedBy(viewerId, row.fromId);
}

/**
 * The send-side rule. Deliberately an explicit refusal rather than a silent drop:
 * a student who quietly "sends" into a void cannot tell a bug from a block, and in a
 * demo that ambiguity reads as broken software. A real deployment may prefer silence;
 * that is a policy call for the moderation spec, not a bug here.
 */
function assertCanAsk(targetId) {
  const user = me();
  if (isBlockedBy(targetId, user.id)) {
    throw new ApiError('That student is not taking requests from you.', null, { status: 403 });
  }
}

/** Which row a report is about, and what to call it in the confirmation. */
function trustTarget(targetType, targetId) {
  const id = String(targetId ?? '');
  if (!Object.prototype.hasOwnProperty.call(REPORT_TARGETS, targetType)) {
    throw new ApiError('What are you reporting?', 'targetType');
  }
  if (!id) throw new ApiError('Nothing selected to report.', 'targetId');
  const table = { item: db.items, teach: db.tutorings, team: db.teams, person: db.users }[targetType];
  const key = { item: 'id', teach: 'id', team: 'id', person: 'id' }[targetType];
  const row = table.find((x) => String(x[key]) === id);
  if (!row) throw new ApiError('That ' + REPORT_TARGETS[targetType].replace(/^this /, '') + ' no longer exists.', null, { status: 404 });
  return row;
}

/** POST /api/report — not implemented by the C++ server; refuses in real mode. */
export async function reportContent(payload = {}) {
  if (!USE_MOCK) refuseTrust('reportContent');
  const { targetType, targetId } = payload;
  await settle();
  const user = me();

  const errors = validateReport(payload);
  if (Object.keys(errors).length) {
    const [field, message] = Object.entries(errors)[0];
    throw new ApiError(message, field);
  }
  const row = trustTarget(targetType, targetId);
  if (targetType === 'person' && String(row.id) === user.id) throw new ApiError('You cannot report your own profile.', 'targetId');
  const ownerKey = { item: 'ownerId', teach: 'userId', team: 'ownerId' }[targetType];
  if (ownerKey && String(row[ownerKey]) === user.id) throw new ApiError('This is your own post.', 'targetId');

  const { reason, note } = cleanReportDraft(payload);
  const at = Date.now();
  const report = {
    id: `rep${db.seq.report++}`,
    byId: user.id,
    targetType,
    targetId: String(row.id),
    ownerId: ownerKey ? String(row[ownerKey]) : String(row.id),
    reason,
    note,
    at,
    reviewBy: at + REVIEW_WINDOW_MS,
    status: 'open',
  };
  db.reports.push(report);
  notify();
  return { id: report.id, reason, targetType, targetId: report.targetId, reviewBy: report.reviewBy, note: report.note };
}

/** POST /api/block { id } — one-directional, idempotent. */
export async function blockStudent(id) {
  if (!USE_MOCK) refuseTrust('blockStudent');
  const { id: studentId, error } = validateStudentId(id);
  if (error) throw new ApiError(error, 'id');
  await settle();
  const user = me();
  if (studentId === user.id) throw new ApiError('You cannot block yourself.', 'id');
  const student = db.users.find((u) => u.id === studentId);
  if (!student) throw new ApiError('That student is not on StudentSetu.', 'id', { status: 404 });

  const existing = db.blocks.find((b) => b.blockerId === user.id && b.blockedId === studentId);
  if (!existing) {
    db.blocks.push({ id: `blk${db.seq.block++}`, blockerId: user.id, blockedId: studentId, at: Date.now() });
    notify();
  }
  return { blocked: true, already: !!existing, student: personView(student) };
}

/** POST /api/block { id, remove: 1 } — restores every listing, tutor and team. */
export async function unblockStudent(id) {
  if (!USE_MOCK) refuseTrust('unblockStudent');
  const { id: studentId, error } = validateStudentId(id);
  if (error) throw new ApiError(error, 'id');
  await settle();
  const user = me();
  const before = db.blocks.length;
  db.blocks = db.blocks.filter((b) => !(b.blockerId === user.id && b.blockedId === studentId));
  const removed = before - db.blocks.length;
  if (removed) notify();
  const student = db.users.find((u) => u.id === studentId);
  return { blocked: false, changed: removed > 0, student: personView(student) };
}

/** GET /api/blocks — the Profile list. Empty is a normal answer. */
export async function getBlockedStudents() {
  if (!USE_MOCK) refuseTrust('getBlockedStudents');
  await settle();
  const user = me();
  const rows = db.blocks
    .filter((b) => b.blockerId === user.id)
    .sort((a, b) => b.at - a.at)
    .map((b) => {
      const student = db.users.find((u) => u.id === b.blockedId);
      return student ? { ...personView(student), blockedAt: b.at } : null;
    })
    .filter(Boolean);
  return { students: rows, count: rows.length };
}

