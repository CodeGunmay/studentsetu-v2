/**
 * A dev-only stand-in for the C++ server, speaking its exact dialect:
 * numeric ids, comma-joined lists, `{ ok: true, … }` envelopes, and only the
 * routes the frontend is allowed to call. It exists so that
 *
 *   node scripts/fake-cpp-server.mjs        # in another terminal
 *   SETU_API_URL=http://localhost:8080 npm run test:live
 *
 * can prove the real-mode wiring end to end without a C++ build. It is not a
 * backend: nothing is persisted, there is no email transport (the OTP is
 * '123456'), and it is never shipped — `dist/` does not contain this file.
 *
 *   SETU_FAKE_PORT=8080 node scripts/fake-cpp-server.mjs
 */
import { createServer } from 'node:http';
// Team Up rules are imported, not re-typed: the fixture and the client agree by
// construction, exactly the way a real server and this frontend must.
import { matchTeam, rankTeams, teamIsLive, toSemester, cleanSection, scoreTeamSkills, uniqSkills } from '../src/api/logic.js';
import { campusDate, campusDateAfter, endOfCampusDay } from '../src/lib/campusDate.js';

/* 8080 by default, so that the fixture and the real C++ server answer the same
   address the README and .env.example tell people about */
const PORT = Number(process.env.SETU_FAKE_PORT || process.env.PORT || 8080);
const OTP = '123456';

/** a deadline n days out, so the fixture never goes stale between runs */
const inDays = (n) => campusDateAfter(n);

const world = {
  users: [
    { id: 1, name: 'Gunmay Sharma', email: 'gunmay@geu.ac.in', branch: 'CSE', year: 3, openToTeams: 1, teamInterests: 'hackathon, pbl', semester: 3, section: 'ML-2', verified: 1, rating: 4.7, ratingCount: 27, teaches: 'C++, Public speaking', wants: 'Python, Guitar', freeTime: 'Mon 14:00-18:00, Tue 09:00-11:00, Thu 16:00-19:00', itemsListed: 2, swapsDone: 3 },
    { id: 2, name: 'Ishwar Prasad', email: 'ishwar@geu.ac.in', branch: 'CSE', year: 4, verified: 1, rating: 4.5, ratingCount: 12, teaches: 'Python, Django', wants: 'C++', freeTime: 'Mon 14:00-17:00, Wed 10:00-12:00', itemsListed: 1, swapsDone: 1 },
    { id: 3, name: 'Asha Rawat', email: 'asha@geu.ac.in', branch: 'IT', year: 2, verified: 1, rating: 4.8, ratingCount: 41, teaches: 'DBMS, Excel', wants: 'Public speaking', freeTime: 'Tue 09:00-11:00, Sat 08:00-12:00', itemsListed: 2, swapsDone: 5 },
  ],
  items: [
    { id: 11, ownerId: 3, title: 'DBMS notes 7th sem', category: 'Notes', mode: 'free', price: 0, available: 1, wantsInReturn: '' },
    { id: 12, ownerId: 1, title: 'Spare calculator', category: 'Electronics', mode: 'sell', price: 350, available: 1, wantsInReturn: '', waiting: ['Neha', 'Ravi'] },
    { id: 13, ownerId: 2, title: 'Guitar (acoustic)', category: 'Misc', mode: 'barter', price: 0, available: 1, wantsInReturn: 'C++ lessons' },
  ],
  requests: [
    { id: 21, fromId: 3, toId: 1, type: 'swap', skill: 'DBMS', itemId: 0, offerSkill: 'Excel', note: 'I can trade Excel for your C++', status: 'pending' },
    { id: 22, fromId: 1, toId: 3, type: 'item', skill: '', itemId: 11, offerSkill: '', note: 'Would like the notes', status: 'pending' },
  ],
  circles: [],
  ratings: [],
  teams: [
    { id: 41, ownerId: 2, type: 'hackathon', title: 'SIH internal round', description: 'Two days of building before the college round', skills: 'Python, UI design, DBMS', spots: 4, memberIds: '2, 3', deadline: inDays(21), semester: '', section: '', subject: '', timeWindow: '', event: 'Smart India Hackathon', status: 'open', createdAt: Date.now() - 3 * 3600e3 },
    { id: 42, ownerId: 3, type: 'pbl', title: 'PBL team · 3rd sem ML-2', description: 'Problem-based learning team for the semester project', skills: 'C++', spots: 2, memberIds: '3', deadline: '', semester: 3, section: 'ML-2', subject: '', timeWindow: '', event: '', status: 'open', createdAt: Date.now() - 3600e3 },
    { id: 43, ownerId: 2, type: 'study', title: 'DBMS revision group', description: 'Past papers, Thursday evenings', skills: 'DBMS', spots: 3, memberIds: '2', deadline: '', semester: '', section: '', subject: 'DBMS', timeWindow: 'Thu 17:00-19:00', event: '', status: 'open', createdAt: Date.now() - 6 * 3600e3 },
  ],
  tutorListings: [{ id: 31, ownerId: 3, subject: 'DBMS', pricePerHour: 250, description: '7th sem focus, past papers', active: 1, rating: 4.8, ratingCount: 41 }],
};

let seq = 100;
const nextId = () => ++seq;

const list = (v) => String(v ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const user = (id) => world.users.find((u) => u.id === Number(id));

const person = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  branch: u.branch,
  year: u.year,
  verified: u.verified ? '1' : '0', // §1: "1"/"0" on the wire
  rating: u.rating ?? null,
  ratingCount: u.ratingCount ?? 0,
  teaches: u.teaches || '',
  wants: u.wants || '',
  freeTime: u.freeTime || '',
  itemsListed: u.itemsListed ?? 0,
  swapsDone: u.swapsDone ?? 0,
  // Team Up: "1"/"0" on the wire like every other flag, absent means "not sharing"
  openToTeams: u.openToTeams ? '1' : '0',
  teamInterests: u.teamInterests || '',
  semester: u.semester ?? '',
  section: u.section || '',
});

/** What a request row may say about its team: enough to label it, nothing else. */
const teamBrief = (r) => {
  const t = world.teams.find((x) => x.id === r.teamId);
  if (!t) return undefined;
  return { id: t.id, title: t.title, type: t.type, spotsLeft: Math.max(0, Number(t.spots) - list(t.memberIds).length) };
};

/** A team row, flat, with the numbers the app is allowed to be told about. */
const teamRow = (t, viewer) => {
  const members = list(t.memberIds).map(Number);
  const mine = viewer ? world.requests.find((r) => r.type === 'team' && r.teamId === t.id && r.fromId === viewer.id) : null;
  const accepted = mine && mine.status === 'accepted';
  const row = {
    id: t.id,
    type: t.type,
    title: t.title,
    description: t.description || '',
    skills: t.skills || '',
    spots: Number(t.spots),
    filled: members.length,
    status: t.status,
    deadline: t.deadline || '',
    semester: t.semester ?? '',
    section: t.section || '',
    subject: t.subject || '',
    timeWindow: t.timeWindow || '',
    event: t.event || '',
    ownerId: t.ownerId,
    owner: person(user(t.ownerId)),
    members: members.join(', '),
    createdAt: t.createdAt,
    applied: mine ? mine.status : '',
    applicationId: mine ? mine.id : '',
    canApply: t.status === 'open' && teamIsLive(t) && !(viewer && (viewer.id === t.ownerId || members.includes(viewer.id) || mine)) ? '1' : '0',
    // the owner's address is only ever released through an accepted application
    contact: accepted ? user(t.ownerId).email : '',
  };
  if (viewer && viewer.id === t.ownerId) {
    const applicants = world.requests.filter((r) => r.type === 'team' && r.teamId === t.id);
    row.applicants = applicants.map((r) => ({ ...request(r), matched: scoreTeamSkills(list(t.skills), user(r.fromId)?.teaches ? list(user(r.fromId).teaches) : []).matched }));
    row.pendingCount = applicants.filter((r) => r.status === 'pending').length;
    row.acceptedCount = applicants.filter((r) => r.status === 'accepted').length;
  }
  return row;
};

/** The student shape the matcher needs (the mock keeps the same field names). */
const matcherUser = (u) =>
  u && {
    id: u.id,
    teaches: list(u.teaches),
    freeTime: list(u.freeTime),
    semester: u.semester ?? null,
    section: u.section || '',
    openToTeams: !!u.openToTeams,
    teamInterests: list(u.teamInterests),
  };

const item = (it) => ({
  id: it.id,
  title: it.title,
  category: it.category,
  mode: it.mode,
  price: it.price,
  ownerId: it.ownerId,
  owner: person(user(it.ownerId)),
  active: it.available ? '1' : '0',
  available: it.available ? '1' : '0', // the older spelling, kept readable on both sides
  wantsInReturn: it.wantsInReturn || '',
  waitlistCount: (it.waiting || []).length,
});

/** GET /api/items/mine answers wrapper rows: { item, waiting: [names] } */
const mineRow = (it) => ({ item: item(it), waiting: it.waiting || [] });

/** a Person when the id resolves, null when it does not — a row must not 500 */
const maybePerson = (id) => {
  const u = user(Number(id));
  return u ? person(u) : null;
};

const tutorListing = (t) => ({
  id: t.id,
  subject: t.subject,
  about: t.about || t.description || '',
  price: t.price ?? t.pricePerHour ?? 0,
  active: t.active ? '1' : '0',
  owner: person(user(t.ownerId)),
});

const request = (r) => ({
  id: r.id,
  fromId: r.fromId,
  toId: r.toId,
  from: maybePerson(r.fromId),
  to: maybePerson(r.toId),
  contact: r.contact ?? null, // revealed by /api/requests/accept, to the *other* side
  kind: r.type, // the contract's word for this, `type` is the older spelling
  type: r.type,
  skill: r.skill || '',
  offerSkill: r.offerSkill || '',
  itemId: r.itemId || 0,
  note: r.note || '',
  status: r.status,
  from: person(user(r.fromId)),
  to: person(user(r.toId)),
  contact: r.status === 'accepted' ? user(r.fromId).email : '',
});

/* long opaque tokens, like the real server hands out — a short guessable one
   would let a test pass that should not */
const tokens = new Map();
const tokenOf = new Map();
world.users.forEach((u) => {
  const value = `tok-${u.id}-${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 12)}`;
  tokens.set(value, u.id);
  tokenOf.set(u.id, value);
});

const authenticate = (req) => {
  const header = req.headers.authorization || '';
  const id = tokens.get(header.replace(/^Bearer\s+/i, ''));
  return id ? user(id) : null;
};

function handle(method, path, query, body, req) {
  const me = authenticate(req);
  const send = (out) => out;
  const need = () => (me ? null : send({ status: 401, body: { ok: false, error: 'Invalid or expired token' } }));

  if (method === 'POST' && path === '/api/login') {
    const u = world.users.find((x) => x.email === String(body.email || '').toLowerCase());
    if (!u || String(body.password || '') !== (u.password || '123456')) return { status: 401, body: { ok: false, error: 'Email or password is wrong', field: 'password' } };
    if (!u.verified) return { status: 403, body: { ok: false, error: 'Confirm your college email first', email: u.email, devOtp: OTP } };
    return { status: 200, body: { ok: true, token: tokenOf.get(u.id), user: person(u) } };
  }
  // like the C++ server: wrong password is a 400 with the field (401 would mean "login gone")
  if (method === 'POST' && path === '/api/me/delete') {
    if (!me) return need();
    if (String(body.password || '') !== (me.password || '123456')) return { status: 400, body: { ok: false, error: 'Password is wrong', field: 'password' } };
    const id = me.id;
    world.users = world.users.filter((u) => u.id !== id);
    world.requests = world.requests.filter((r) => r.fromId !== id && r.toId !== id);
    world.teams = world.teams.filter((t) => t.ownerId !== id).map((t) => ({ ...t, memberIds: list(t.memberIds).filter((m) => Number(m) !== id).join(', ') }));
    world.items = world.items.filter((i) => i.ownerId !== id);
    return { status: 200, body: { ok: true, deleted: true } };
  }
  if (method === 'POST' && path === '/api/register') {
    if (world.users.some((u) => u.email === body.email)) return { status: 409, body: { ok: false, error: 'That email already has an account', field: 'email' } };
    if (String(body.password || '').length < 6) return { status: 400, body: { ok: false, error: 'Password must be at least 6 characters', field: 'password' } };
    const u = { id: nextId(), password: String(body.password || ''), name: body.name, email: body.email, branch: body.branch, year: Number(body.year), verified: 0, teaches: list(body.teaches).join(', '), wants: list(body.wants).join(', '), freeTime: '' };
    world.users.push(u);
    return { status: 201, body: { ok: true, userId: u.id, email: u.email, devOtp: OTP } };
  }
  if (method === 'POST' && path === '/api/verify') {
    const u = world.users.find((x) => x.email === body.email);
    if (!u) return { status: 404, body: { ok: false, error: 'No account uses that email', field: 'email' } };
    if (String(body.otp) !== OTP) return { status: 400, body: { ok: false, error: 'That code is not right', field: 'otp' } };
    u.verified = 1;
    return { status: 200, body: { ok: true, token: tokenOf.get(u.id), user: person(u) } };
  }
  if (method === 'POST' && path === '/api/logout') return { status: 200, body: { ok: true } };

  if (path === '/api/me' && method === 'GET') return need() || { body: { ok: true, ...person(me) } };
  if (path === '/api/me/skills' && method === 'POST') {
    if (!list(body.teaches).length) return { status: 400, body: { ok: false, error: 'Teach at least one thing', field: 'teaches' } };
    me.teaches = list(body.teaches).join(', ');
    me.wants = list(body.wants).join(', ');
    return { body: { ok: true, ...person(me) } };
  }
  if (path === '/api/me/free-time' && method === 'POST') {
    me.freeTime = list(body.freeTime).join(', ');
    return { body: { ok: true, freeTime: me.freeTime } };
  }
  if (path === '/api/items/categories' && method === 'GET') {
    const counts = new Map();
    world.items.forEach((i) => counts.set(i.category, (counts.get(i.category) || 0) + 1));
    return { body: { ok: true, categories: [...counts].map(([name, count]) => ({ name, count })) } };
  }
  if (path === '/api/items' && method === 'GET') {
    const q = String(query.q || '').toLowerCase();
    const rows = world.items.filter((i) => i.ownerId !== me?.id && i.available && (!q || i.title.toLowerCase().includes(q)));
    return need() || { body: { ok: true, items: rows.map(item), total: rows.length } };
  }
  if (path === '/api/items' && method === 'POST') {
    if (!me) return need();
    const it = { id: nextId(), ownerId: me.id, title: body.title, category: body.category, mode: body.mode, price: Number(body.price || 0), available: 1, wantsInReturn: body.wantsInReturn || '' };
    world.items.push(it);
    return { status: 201, body: { ok: true, item: item(it) } };
  }
  if (path === '/api/items/one' && method === 'GET') {
    const it = world.items.find((i) => i.id === Number(query.id));
    return it ? { body: { ok: true, ...item(it) } } : { status: 404, body: { ok: false, error: 'That listing is gone' } };
  }
  if (path === '/api/items/category' && method === 'GET') {
    // the same rows as the browse feed, filtered by one category name
    const rows = world.items.filter((i) => i.available && i.ownerId !== me?.id && (!query.name || i.category === query.name));
    return { body: { ok: true, items: rows.map(item), count: rows.length } };
  }
  if (path === '/api/items/mine' && method === 'GET') {
    if (!me) return need();
    return { body: { ok: true, items: world.items.filter((i) => i.ownerId === me.id).map(mineRow) } };
  }
  if (path === '/api/items/active' && method === 'POST') {
    const it = world.items.find((i) => i.id === Number(body.id));
    if (!it) return { status: 404, body: { ok: false, error: 'That listing is gone' } };
    it.available = body.active === '1' || body.active === 1 ? 1 : 0;
    return { body: { ok: true, item: item(it) } };
  }
  if (path === '/api/requests' && method === 'GET') {
    if (!me) return need();
    const mine = world.requests.filter((r) => r.toId === me.id || r.fromId === me.id);
    return {
      body: {
        ok: true,
        received: mine.filter((r) => r.toId === me.id).map((r) => ({ ...request(r), team: teamBrief(r) })),
        sent: mine.filter((r) => r.fromId === me.id).map((r) => ({ ...request(r), team: teamBrief(r) })),
        pending: mine.filter((r) => r.toId === me.id && r.status === 'pending').length,
      },
    };
  }
  if (path === '/api/requests/accept' && method === 'POST') {
    const r = world.requests.find((x) => x.id === Number(body.id ?? body.request));
    if (!r) return { status: 404, body: { ok: false, error: 'That request is gone' } };
    if (r.toId !== me?.id) return { status: 403, body: { ok: false, error: 'Only the person asked can accept' } };
    if (r.status !== 'pending') return { status: 409, body: { ok: false, error: 'That request was answered already' } };
    r.status = 'accepted';
    // who gets the email is the other participant, whoever the row was pointed at
    const otherId = r.fromId === me.id ? r.toId : r.fromId;
    r.contact = user(otherId)?.email || null;
    let declinedOthers = 0;
    if (r.type === 'team') {
      const t = world.teams.find((x) => x.id === r.teamId);
      if (t) {
        const members = list(t.memberIds).map(Number);
        if (!members.includes(r.fromId)) t.memberIds = [...members, r.fromId].join(', ');
        if (list(t.memberIds).length >= Number(t.spots)) {
          t.status = 'closed';
          world.requests
            .filter((x) => x.type === 'team' && x.teamId === t.id && x.status === 'pending' && x.id !== r.id)
            .forEach((x) => {
              x.status = 'declined';
              declinedOthers += 1;
            });
        }
      }
    }
    return { body: { ok: true, request: request(r), declinedOthers } };
  }
  if (path === '/api/requests/decline' && method === 'POST') {
    const r = world.requests.find((x) => x.id === Number(body.id ?? body.request));
    if (!r) return { status: 404, body: { ok: false, error: 'That request is gone' } };
    if (r.toId !== me?.id) return { status: 403, body: { ok: false, error: 'Only the person asked can decline' } };
    if (r.status !== 'pending') return { status: 409, body: { ok: false, error: 'That request was answered already' } };
    r.status = 'declined';
    return { body: { ok: true, request: request(r) } };
  }
  // the sender taking their own ask back: a different outcome from a decline
  if (path === '/api/requests/cancel' && method === 'POST') {
    const r = world.requests.find((x) => x.id === Number(body.id ?? body.request));
    if (!r) return { status: 404, body: { ok: false, error: 'That request is gone' } };
    if (r.fromId !== me?.id) return { status: 403, body: { ok: false, error: 'Only the sender may withdraw a request' } };
    if (r.status !== 'pending') return { status: 409, body: { ok: false, error: 'That request was answered already' } };
    r.status = 'cancelled';
    return { body: { ok: true, request: request(r) } };
  }
  if (path === '/api/barter/request' && method === 'POST') {
    const r = { id: nextId(), fromId: me.id, toId: Number(body.to), type: 'swap', skill: body.skill || '', offerSkill: '', itemId: 0, note: body.note || '', status: 'pending' };
    world.requests.push(r);
    return { status: 201, body: { ok: true, request: request(r) } };
  }
  if (path === '/api/barter' && method === 'GET') {
    // swaps are people whose teaches match what I asked for; `circle` is a list
    // of links, and an empty one means "no circle is possible", not "null"
    const want = String(query.skill || '').toLowerCase();
    const swaps = world.users
      .filter((u) => u.id !== me?.id && list(u.teaches).some((t) => t.toLowerCase() === want))
      .map((u) => ({ student: person(u), teaches: u.teaches, wantsFromYou: u.wants || '', score: 1 }));
    return need() || { body: { ok: true, skill: want, swaps, circle: [], circleMembers: [], oneWay: [] } };
  }
  if (path === '/api/circles' && method === 'GET') {
    if (!me) return need();
    const circles = world.circles.filter((c) => c.members.some((m) => m.studentId === me.id));
    return { body: { ok: true, circles, count: circles.length, waitingForMe: 0 } };
  }
  if (path === '/api/circles' && method === 'POST') {
    const circle = { id: `c${nextId()}`, skill: body.skill, status: 'waiting', members: list(body.members).map((id) => ({ student: person(user(id)), answer: 'waiting' })) };
    circle.members[0] = { ...circle.members[0], answer: 'yes' };
    world.circles.push(circle);
    return { status: 201, body: { ok: true, circle, sent: circle.members.length - 1 } };
  }
  if (path === '/api/circles/answer' && method === 'POST') {
    const circle = world.circles.find((c) => c.id === body.circle);
    if (!circle) return { status: 404, body: { ok: false, error: 'That circle is gone' } };
    const member = circle.members.find((m) => m.student.id === me?.id);
    if (!member) return { status: 403, body: { ok: false, error: 'You are not in that circle' } };
    member.answer = body.yes === '1' || body.yes === 1 || body.yes === true ? 'yes' : 'no';
    circle.status = circle.members.every((m) => m.answer === 'yes') ? 'active' : circle.members.some((m) => m.answer === 'no') ? 'cancelled' : 'waiting';
    return { body: { ok: true, circle, status: circle.status } };
  }
  if (path === '/api/ratings' && method === 'POST') {
    const stars = Number(body.stars);
    if (!(stars >= 1 && stars <= 5)) return { status: 400, body: { ok: false, error: 'Rate from 1 to 5 stars', field: 'stars' } };
    if (world.ratings.some((r) => r.fromId === me.id && r.request === body.request)) return { status: 409, body: { ok: false, error: 'You already rated this exchange' } };
    const r = world.requests.find((x) => x.id === Number(body.request));
    const other = user(r && (r.fromId === me.id ? r.toId : r.fromId));
    // a rating is only worth storing against an exchange that exists — never crash the process
    if (!r || !other) return { status: 404, body: { ok: false, error: 'No such exchange to rate' } };
    world.ratings.push({ fromId: me.id, request: body.request, stars });
    const count = (other.ratingCount || 0) + 1;
    other.rating = Math.round((((other.rating || 0) * (other.ratingCount || 0) + stars) / count) * 10) / 10;
    other.ratingCount = count;
    return { body: { ok: true, rating: other.rating, ratingCount: count } };
  }
  if (path === '/api/student' && method === 'GET') {
    const u = user(query.id);
    if (!u) return { status: 404, body: { ok: false, error: 'No such student' } };
    const p = person(u);
    delete p.email; // emails stay behind an accepted exchange
    return { body: { ok: true, ...p } };
  }
  if (path === '/api/meet' && method === 'GET') {
    const other = user(query.with);
    if (!other) return { status: 404, body: { ok: false, error: 'No such student' } };
    const mine = list(me?.freeTime);
    const theirs = list(other.freeTime);
    return { body: { ok: true, commonFreeTime: mine.filter((slot) => theirs.includes(slot)).join(', '), them: other.name } };
  }
  if (path === '/api/tutors' && method === 'GET') {
    const rows = world.tutorListings.filter((t) => t.active && (!query.subject || t.subject.toLowerCase().includes(String(query.subject).toLowerCase())));
    return { body: { ok: true, tutors: rows.map(tutorListing) } };
  }
  if (path === '/api/top-tutors' && method === 'GET') {
    const rows = [...world.tutorListings].sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, Number(query.k || 6));
    return { body: { ok: true, tutors: rows.map((t) => ({ id: t.id, subject: t.subject, pricePerHour: t.pricePerHour, tutor: person(user(t.ownerId)), rating: t.rating ?? null, ratingCount: t.ratingCount ?? 0 })) } };
  }
  if (path === '/api/teach' && method === 'POST') {
    // the client sends { subject, about, price }; pricePerHour/description are read too
    const t = {
      id: nextId(),
      ownerId: me.id,
      subject: body.subject,
      about: body.about ?? body.description ?? '',
      price: Number(body.price ?? body.pricePerHour ?? 0),
      active: 1,
    };
    world.tutorListings.push(t);
    return { status: 201, body: { ok: true, listing: tutorListing(t) } };
  }
  if (path === '/api/teach/mine' && method === 'GET') {
    if (!me) return need();
    return { body: { ok: true, listings: world.tutorListings.filter((t) => t.ownerId === me.id).map(tutorListing) } };
  }
  if (path === '/api/teach/active' && method === 'POST') {
    const t = world.tutorListings.find((x) => x.id === Number(body.id));
    if (!t) return { status: 404, body: { ok: false, error: 'No such listing' } };
    t.active = body.active === '1' || body.active === 1 || body.active === true ? 1 : 0;
    return { body: { ok: true, listing: tutorListing(t) } };
  }
  if (path === '/api/tutors/request' && method === 'POST') {
    // { id } is the listing id; the server works out who teaches it
    const listingId = Number(body.id ?? body.tutor ?? body.to);
    const t = world.tutorListings.find((x) => x.id === listingId);
    const r = { id: nextId(), fromId: me.id, toId: t ? t.ownerId : listingId, type: 'tutor', skill: '', offerSkill: '', itemId: 0, note: body.note || '', status: 'pending' };
    world.requests.push(r);
    return { status: 201, body: { ok: true, request: request(r) } };
  }
  if (path === '/api/items/request' && method === 'POST') {
    const r = { id: nextId(), fromId: me.id, toId: user(world.items.find((i) => i.id === Number(body.id))?.ownerId || 1)?.id || 1, type: 'item', skill: '', offerSkill: '', itemId: Number(body.id), note: body.note || '', status: 'pending' };
    world.requests.push(r);
    return { status: 201, body: { ok: true, request: request(r) } };
  }
  if (path === '/api/items/handoff' && method === 'POST') {
    if (!world.items.some((i) => i.id === Number(body.id))) return { status: 409, body: { ok: false, error: 'That item has already been handed over' } };
    return { body: { ok: true, to: person(world.users[1]), remaining: 0, declinedOthers: 0 } };
  }
  if (path === '/api/otp/resend' && method === 'POST') return { body: { ok: true, devOtp: OTP } };

  /* ------------------------------------------------------------ team up */
  if (path === '/api/teams' && method === 'GET') {
    if (!me) return need();
    const q = String(query.q || '').toLowerCase();
    let rows = world.teams.filter((t) => t.ownerId !== me.id && teamIsLive(t));
    if (query.type && query.type !== 'all') rows = rows.filter((t) => t.type === query.type);
    if (q) rows = rows.filter((t) => `${t.title} ${t.subject} ${t.event} ${t.skills}`.toLowerCase().includes(q));
    const view = matcherUser(me);
    const scored = rows.map((t) => ({ team: t, view: teamRow(t, me), ...matchTeam(t, view) }));
    const ordered = rankTeams(scored, { sort: query.sort || 'match', limit: 0 });
    return { body: { ok: true, teams: ordered.map((row) => ({ ...row.view, matched: row.matched.join(', '), missing: row.missing.join(', '), score: row.score })), count: ordered.length } };
  }
  if (path === '/api/teams/suggested' && method === 'GET') {
    if (!me) return need();
    const view = matcherUser(me);
    if (!view.openToTeams) return { body: { ok: true, teams: [], count: 0 } };
    const applied = new Set(world.requests.filter((r) => r.type === 'team' && r.fromId === me.id && ['pending', 'accepted'].includes(r.status)).map((r) => r.teamId));
    const rows = world.teams
      .filter((t) => teamIsLive(t) && t.ownerId !== me.id && !list(t.memberIds).map(Number).includes(me.id) && !applied.has(t.id))
      .filter((t) => !view.teamInterests.length || view.teamInterests.includes(t.type))
      .map((t) => ({ team: t, view: teamRow(t, me), ...matchTeam(t, view) }))
      .filter((row) => row.eligible);
    const top = rankTeams(rows, { sort: 'match', limit: 5 });
    return {
      body: {
        ok: true,
        teams: top.map((row) => ({ ...row.view, matched: row.matched.join(', '), missing: row.missing.join(', '), score: row.score, freeTogether: row.freeTogether || '', eligible: row.eligible ? '1' : '0' })),
        count: top.length,
      },
    };
  }
  if (path === '/api/teams/one' && method === 'GET') {
    if (!me) return need();
    const t = world.teams.find((x) => x.id === Number(query.id));
    if (!t) return { status: 404, body: { ok: false, error: 'That team is gone' } };
    return { body: { ok: true, team: teamRow(t, me) } };
  }
  if (path === '/api/teams/mine' && method === 'GET') {
    if (!me) return need();
    const rows = world.teams.filter((t) => t.ownerId === me.id).map((t) => teamRow(t, me));
    return { body: { ok: true, teams: rows, count: rows.length, pendingCount: rows.reduce((n, r) => n + (r.pendingCount || 0), 0) } };
  }
  if (path === '/api/teams' && method === 'POST') {
    if (!me) return need();
    const title = String(body.title || '').trim();
    const skills = uniqSkills(list(body.skills));
    const spots = Number(body.spots);
    if (!title) return { status: 400, body: { ok: false, error: 'Give the team a title', field: 'title' } };
    if (title.length > 80) return { status: 400, body: { ok: false, error: 'Keep the title under 80 characters', field: 'title' } };
    if (!skills.length) return { status: 400, body: { ok: false, error: 'Add at least one skill you need', field: 'skills' } };
    if (skills.length > 6) return { status: 400, body: { ok: false, error: 'Up to 6 skills', field: 'skills' } };
    if (!Number.isInteger(spots) || spots < 1 || spots > 10) return { status: 400, body: { ok: false, error: 'Pick 1 to 10 open spots', field: 'spots' } };
    const type = String(body.type || '');
    if (!['hackathon', 'pbl', 'study'].includes(type)) return { status: 400, body: { ok: false, error: 'Pick what kind of team this is', field: 'type' } };
    const t = {
      id: nextId(), ownerId: me.id, type, title,
      description: String(body.description || '').trim(),
      skills: skills.join(', '), spots, memberIds: String(me.id),
      deadline: '', semester: '', section: '', subject: '', timeWindow: '', event: '',
      status: 'open', createdAt: Date.now(),
    };
    if (type === 'hackathon') {
      t.deadline = String(body.deadline || '').slice(0, 10);
      t.event = String(body.event || '').trim();
      if (!t.deadline) return { status: 400, body: { ok: false, error: 'A hackathon post needs a deadline', field: 'deadline' } };
      if (!Number.isFinite(endOfCampusDay(t.deadline)) || t.deadline < campusDate()) return { status: 400, body: { ok: false, error: 'The deadline must be today or later', field: 'deadline' } };
    }
    if (type === 'pbl') {
      t.semester = toSemester(body.semester);
      t.section = String(body.section || '').trim();
      if (t.semester === null) return { status: 400, body: { ok: false, error: 'Which semester? 1 to 10', field: 'semester' } };
      if (!t.section) return { status: 400, body: { ok: false, error: 'Which section? e.g. ML-2', field: 'section' } };
    }
    if (type === 'study') {
      t.subject = String(body.subject || '').trim();
      t.timeWindow = String(body.timeWindow || '').trim();
      if (t.subject.length < 2) return { status: 400, body: { ok: false, error: 'What subject are you revising?', field: 'subject' } };
      if (!/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\s+\d{1,2}:\d{2}-\d{1,2}:\d{2}$/i.test(t.timeWindow)) {
        return { status: 400, body: { ok: false, error: 'Use the free-time format, e.g. Thu 17:00-19:00', field: 'timeWindow' } };
      }
    }
    world.teams.unshift(t);
    return { status: 201, body: { ok: true, team: teamRow(t, me) } };
  }
  if (path === '/api/teams/apply' && method === 'POST') {
    if (!me) return need();
    const t = world.teams.find((x) => x.id === Number(body.id));
    if (!t) return { status: 404, body: { ok: false, error: 'That team is gone' } };
    if (t.ownerId === me.id) return { status: 403, body: { ok: false, error: 'You run this team' } };
    if (list(t.memberIds).map(Number).includes(me.id)) return { status: 409, body: { ok: false, error: 'You are already in this team' } };
    if (t.status !== 'open') return { status: 409, body: { ok: false, error: 'This team is closed' } };
    if (!teamIsLive(t)) return { status: 409, body: { ok: false, error: 'This team has no spots left or is past its deadline' } };
    if (world.requests.some((r) => r.type === 'team' && r.teamId === t.id && r.fromId === me.id && ['pending', 'accepted'].includes(r.status))) {
      return { status: 409, body: { ok: false, error: 'You have already asked to join this team' } };
    }
    const note = String(body.note || '').trim();
    if (note.length > 200) return { status: 400, body: { ok: false, error: 'Keep your note under 200 characters', field: 'note' } };
    const r = { id: nextId(), fromId: me.id, toId: t.ownerId, type: 'team', teamId: t.id, skill: t.subject || t.title, itemId: 0, note: note || `Wants to join ${t.title}`, status: 'pending' };
    world.requests.unshift(r);
    return { body: { ok: true, request: request(r) } };
  }
  if (path === '/api/teams/close' && method === 'POST') {
    if (!me) return need();
    const t = world.teams.find((x) => x.id === Number(body.id));
    if (!t) return { status: 404, body: { ok: false, error: 'That team is gone' } };
    if (t.ownerId !== me.id) return { status: 403, body: { ok: false, error: 'Only the person who posted a team can close it' } };
    if (t.status === 'closed') return { status: 409, body: { ok: false, error: 'This team is already closed' } };
    t.status = 'closed';
    let declined = 0;
    world.requests
      .filter((r) => r.type === 'team' && r.teamId === t.id && r.status === 'pending')
      .forEach((r) => {
        r.status = 'declined';
        declined += 1;
      });
    return { body: { ok: true, team: teamRow(t, me), declinedApplicants: declined } };
  }
  if (path === '/api/me/teams' && method === 'POST') {
    if (!me) return need();
    me.openToTeams = body.openToTeams === '1' || body.openToTeams === 1 || body.openToTeams === true ? 1 : 0;
    me.teamInterests = uniqSkills(list(body.interests).filter((i) => ['hackathon', 'pbl', 'study'].includes(cleanSection(i)))).join(', ');
    me.semester = body.semester === '' || body.semester == null ? '' : toSemester(body.semester);
    me.section = String(body.section || '').trim();
    if (me.openToTeams && !list(me.teamInterests).length) return { status: 400, body: { ok: false, error: 'Pick at least one kind of team you are open to', field: 'interests' } };
    return { body: { ok: true, user: person(me) } };
  }

  return { status: 404, body: { ok: false, error: `no such route: ${method} ${path}` } };
}

const server = createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  const cors = {
    'Access-Control-Allow-Origin': req.headers.origin || '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
  if (req.method === 'OPTIONS') {
    res.writeHead(204, cors);
    res.end();
    return;
  }
  let raw = '';
  req.on('data', (c) => {
    raw += c;
  });
  req.on('end', () => {
    let body = {};
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json', ...cors });
      res.end(JSON.stringify({ ok: false, error: 'Body is not JSON' }));
      return;
    }
    const out = handle(req.method, url.pathname.replace(/\/$/, ''), Object.fromEntries(url.searchParams), body, req) || { body: { ok: true } };
    console.log(`  ${String(out.status || 200).padEnd(3)} ${req.method} ${url.pathname}${url.search}`);
    res.writeHead(out.status || 200, { 'Content-Type': 'application/json; charset=utf-8', ...cors });
    res.end(JSON.stringify(out.body));
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  fake C++-shaped API on http://localhost:${PORT}  (any of: ${world.users.map((u) => u.email).join(', ')} / 123456)\n  Ctrl-C to stop. In another terminal:\n    SETU_API_URL=http://localhost:${PORT} SETU_EMAIL=gunmay@geu.ac.in SETU_PASSWORD=123456 npm run test:live\n`);
});
