import { fuzzyMatch } from './text.js';

export interface Student {
  id: string;
  teaches: string[];
  wants: string[];
}

// the skill b can teach a (first of a's wants that b teaches), or '' if none
export function canLearn(a: Student, b: Student): string {
  for (const want of a.wants) {
    const skill = b.teaches.find((t) => fuzzyMatch(t, want));
    if (skill !== undefined) return skill;
  }
  return '';
}

/* edge a -> b means a can learn from b. My own edges only go to people who teach
   what I searched for. Returns the ids in order starting with me: two ids for a
   direct swap, or a circle of 3..maxSize. Smallest first. [] if none. */
export function findCircle(me: Student, others: Student[], query: string, maxSize = 4): string[] {
  const people = others.filter((s) => s.id !== me.id);
  const edges = new Map<string, string[]>();
  edges.set(me.id, people.filter((s) => s.teaches.some((t) => fuzzyMatch(t, query))).map((s) => s.id));
  for (const a of people) {
    const list: string[] = [];
    for (const b of [me, ...people]) {
      if (b.id === a.id) continue;
      if (b.id === me.id ? canLearn(a, me) !== '' : canLearn(a, b) !== '') list.push(b.id);
    }
    edges.set(a.id, list);
  }
  const next = (id: string): string[] => edges.get(id) ?? [];

  for (const id of next(me.id)) if (next(id).includes(me.id)) return [me.id, id];

  const limitMax = Math.min(maxSize, people.length + 1);
  for (let limit = 3; limit <= limitMax; limit++) {
    const path = [me.id];
    const seen = new Set([me.id]);
    const dfs = (cur: string): boolean => {
      for (const to of next(cur)) {
        if (to === me.id && path.length >= 3) return true;
        if (seen.has(to) || path.length === limit) continue;
        seen.add(to);
        path.push(to);
        if (dfs(to)) return true;
        path.pop();
        seen.delete(to);
      }
      return false;
    };
    if (dfs(me.id)) return path;
  }
  return [];
}
