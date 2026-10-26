import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanText, editDistance, similarity, fuzzyMatch } from '../src/text.js';
import { canLearn, findCircle, type Student } from '../src/circles.js';
import { parseSlot, parseSlots, slotText, commonTime } from '../src/slots.js';
import { skillMatched, cleanSection, matchTeam, rankTeams, type Team, type Me } from '../src/teams.js';

test('text: cleaning, distance, similarity', () => {
  assert.equal(cleanText('  Spare   CALCULATOR \n'), 'spare calculator');
  assert.equal(editDistance('cat', 'cut'), 1);
  assert.equal(editDistance('', 'abc'), 3);
  assert.equal(editDistance('kitten', 'sitting'), 3);
  assert.equal(similarity('python', 'pyhton'), 67);
  assert.equal(similarity('', ''), 0);
});

test('text: fuzzy search rules (same cases as the C tests)', () => {
  assert.ok(fuzzyMatch('Spare Calculator', 'calclator'), 'typo');
  assert.ok(fuzzyMatch('Spare Calculator', 'calc'), 'part');
  assert.ok(fuzzyMatch('abcd', 'abxy'), 'exactly 50%');
  assert.ok(fuzzyMatch('DBMS', 'db x'), 'short words: 50% is loose');
  assert.ok(fuzzyMatch('Python Programming', 'pyhton'), 'word by word');
  assert.ok(fuzzyMatch('C++', 'c'), 'short query: word start');
  assert.ok(!fuzzyMatch('Physics', 'c'), 'short query: not inside a word');
  assert.ok(!fuzzyMatch('DBMS', 'java'), 'unrelated');
  assert.ok(!fuzzyMatch('DBMS', ''), 'empty query');
  assert.ok(!fuzzyMatch('', 'dbms'), 'empty text');
});

const gunmay: Student = { id: '1', teaches: ['C++', 'DBMS'], wants: ['Python'] };
const ishwar: Student = { id: '2', teaches: ['Python'], wants: ['Java'] };
const gaurav: Student = { id: '3', teaches: ['Java'], wants: ['C++'] };

test('circles: direct swap first, then a circle', () => {
  assert.equal(canLearn(ishwar, gaurav), 'Java');
  assert.equal(canLearn(gaurav, ishwar), '');
  assert.deepEqual(findCircle(gunmay, [ishwar, gaurav], 'python'), ['1', '2', '3']);
  const asha: Student = { id: '4', teaches: ['Pyhton basics'], wants: ['dbms'] };
  assert.deepEqual(findCircle(gunmay, [ishwar, gaurav, asha], 'python'), ['1', '4'], 'direct swap beats a circle, typo tolerated');
  assert.deepEqual(findCircle(gunmay, [gaurav], 'python'), [], 'nobody teaches python');
  assert.deepEqual(findCircle(gunmay, [gunmay, ishwar, gaurav], 'python'), ['1', '2', '3'], 'me in the list is ignored');
});

test('circles: 4-person circle, and the size limit', () => {
  const a: Student = { id: 'a', teaches: ['Python'], wants: ['Java'] };
  const b: Student = { id: 'b', teaches: ['Java'], wants: ['Figma'] };
  const c: Student = { id: 'c', teaches: ['Figma'], wants: ['C++'] };
  assert.deepEqual(findCircle(gunmay, [a, b, c], 'python'), ['1', 'a', 'b', 'c']);
  assert.deepEqual(findCircle(gunmay, [a, b, c], 'python', 3), [], 'limit 3 refuses a 4-circle');
});

// brute force: the smallest circle through me, trying every ordered group up to size 4
function bruteSmallest(me: Student, others: Student[], query: string): number {
  const ok = (x: Student, y: Student) => (x.id === me.id ? y.teaches.some((t) => fuzzyMatch(t, query)) : canLearn(x, y) !== '');
  for (const o of others) if (ok(me, o) && ok(o, me)) return 2;
  for (const p of others) for (const q of others) {
    if (p === q) continue;
    if (ok(me, p) && ok(p, q) && ok(q, me)) return 3;
  }
  for (const p of others) for (const q of others) for (const r of others) {
    if (new Set([p, q, r]).size < 3) continue;
    if (ok(me, p) && ok(p, q) && ok(q, r) && ok(r, me)) return 4;
  }
  return 0;
}

test('circles: 3,000 random campuses agree with brute force', () => {
  const skills = ['Python', 'Java', 'C++', 'DBMS', 'Figma', 'Maths', 'Physics', 'DSA'];
  let seed = 42;
  const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed % n);
  const pick = () => skills[rand(skills.length)];
  let found = 0;
  for (let run = 0; run < 3000; run++) {
    const people: Student[] = [];
    const n = 2 + rand(6);
    for (let i = 0; i < n; i++) people.push({ id: 's' + i, teaches: [pick()], wants: [pick()] });
    const me: Student = { id: 'me', teaches: [pick()], wants: [pick()] };
    const query = pick();
    const circle = findCircle(me, people, query);
    const expect = bruteSmallest(me, people, query);
    assert.equal(circle.length, expect, `run ${run}: size ${circle.length}, brute force ${expect}`);
    if (circle.length) {
      found++;
      assert.equal(circle[0], 'me');
      assert.equal(new Set(circle).size, circle.length, 'nobody twice');
      const byId = new Map([[me.id, me], ...people.map((p) => [p.id, p] as [string, Student])]);
      for (let i = 0; i < circle.length; i++) {
        const x = byId.get(circle[i])!, y = byId.get(circle[(i + 1) % circle.length])!;
        const link = x.id === 'me' ? y.teaches.some((t) => fuzzyMatch(t, query)) : canLearn(x, y) !== '';
        assert.ok(link, `run ${run}: broken link ${x.id} -> ${y.id}`);
      }
    }
  }
  assert.ok(found > 300, `enough circles exercised (${found})`);
});

test('slots: parsing and common free time', () => {
  assert.deepEqual(parseSlot('Thu 17:00-19:00'), { day: 3, start: 1020, end: 1140 });
  assert.equal(parseSlot('thursday 9:30 - 11:00')?.start, 570);
  assert.equal(parseSlot('Thu 19:00-17:00'), null, 'end before start');
  assert.equal(parseSlot('Xyz 10:00-11:00'), null, 'bad day');
  assert.equal(parseSlot('Mon 25:00-26:00'), null, 'bad hour');
  assert.equal(parseSlots('Mon 14:00-17:00, oops'), null, 'one bad part fails all');
  const mine = parseSlots('Mon 14:00-17:00, Wed 10:00-12:00, Thu 16:00-19:00')!;
  const theirs = parseSlots('Mon 15:00-18:00, Thu 17:00-19:00')!;
  assert.deepEqual(commonTime(mine, theirs).map(slotText), ['Mon 15:00-17:00', 'Thu 17:00-19:00']);
  assert.deepEqual(commonTime(mine, parseSlots('Tue 10:00-12:00')!), []);
});

const me: Me = { teaches: ['C++', 'DBMS'], semester: 3, section: 'ML-2', freeTime: parseSlots('Thu 16:00-19:00')! };
const t = (x: Partial<Team> & { id: string; type: Team['type'] }): Team => ({ skills: [], createdAt: 0, ...x });

test('teams: skill matching and sections', () => {
  assert.ok(skillMatched('dbms', ['DBMS']));
  assert.ok(skillMatched('Pyhton', ['python']), 'typo tolerated');
  assert.ok(!skillMatched('C', ['C++']), 'under 3 letters must be exact');
  assert.ok(skillMatched('C', ['c']));
  assert.equal(cleanSection('ML-2'), cleanSection('ml 2'));
});

test('teams: eligibility and scores', () => {
  const sih = matchTeam(t({ id: 'sih', type: 'hackathon', skills: ['Python', 'UI design', 'DBMS'] }), me);
  assert.deepEqual([sih.matched, sih.missing], [['DBMS'], ['Python', 'UI design']]);
  assert.equal(Math.round(sih.score * 100), 33);
  assert.ok(matchTeam(t({ id: 'p', type: 'pbl', skills: ['C++'], semester: 3, section: 'ml2' }), me).eligible);
  assert.ok(!matchTeam(t({ id: 'p', type: 'pbl', skills: ['C++'], semester: 4, section: 'ML-2' }), me).eligible, 'other semester');
  assert.ok(!matchTeam(t({ id: 'p', type: 'pbl', skills: ['C++'], semester: 3, section: 'ML-3' }), me).eligible, 'other section');
  const study = matchTeam(t({ id: 's', type: 'study', skills: ['DBMS'], timeWindow: 'Thu 17:00-19:00' }), me);
  assert.equal(study.freeTogether, 'Thu 17:00-19:00');
  assert.ok(!matchTeam(t({ id: 's', type: 'study', skills: ['DBMS'], timeWindow: 'Fri 17:00-19:00' }), me).eligible, 'not free then');
});

test('teams: ranking', () => {
  const list = [
    matchTeam(t({ id: 'a', type: 'hackathon', skills: ['Python', 'DBMS'], deadline: '2026-12-01', createdAt: 1 }), me),
    matchTeam(t({ id: 'b', type: 'hackathon', skills: ['DBMS'], createdAt: 2 }), me),
    matchTeam(t({ id: 'c', type: 'hackathon', skills: ['C++'], deadline: '2026-11-20', createdAt: 3 }), me),
  ];
  assert.deepEqual(rankTeams(list).map((m) => m.team.id), ['c', 'b', 'a'], 'score, then sooner deadline');
  assert.deepEqual(rankTeams(list, 'new').map((m) => m.team.id), ['c', 'b', 'a']);
  assert.deepEqual(rankTeams(list, 'deadline').map((m) => m.team.id), ['c', 'a', 'b'], 'no deadline last');
});
