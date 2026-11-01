import { cleanText, editDistance } from './text.js';
import { commonTime, parseSlot, slotText, type Slot } from './slots.js';

export type TeamType = 'hackathon' | 'pbl' | 'study';

export interface Team {
  id: string;
  type: TeamType;
  skills: string[];
  semester?: number;
  section?: string;
  timeWindow?: string;
  deadline?: string; // YYYY-MM-DD, campus date
  createdAt: number;
}

export interface Me {
  teaches: string[];
  semester?: number;
  section?: string;
  freeTime: Slot[];
}

export interface TeamMatch {
  team: Team;
  matched: string[];
  missing: string[];
  score: number;
  freeTogether: string;
  eligible: boolean;
}

// 'ML-2', 'ml 2' and 'ML2' are the same section
export function cleanSection(s: string): string {
  return s.toLowerCase().replace(/[ ._-]/g, '');
}

/* a needed skill is matched when it equals one of mine after cleaning, or is at
   least 50% similar; skills under 3 letters must match exactly */
export function skillMatched(needed: string, mine: string[]): boolean {
  const target = cleanText(needed);
  if (target === '') return false;
  const cleaned = mine.map(cleanText);
  if (cleaned.includes(target)) return true;
  if (target.length < 3) return false;
  return cleaned.some((s) => s.length >= 3 && 2 * editDistance(s, target) <= Math.max(s.length, target.length));
}

export function matchTeam(team: Team, me: Me): TeamMatch {
  const matched = team.skills.filter((s) => skillMatched(s, me.teaches));
  const missing = team.skills.filter((s) => !skillMatched(s, me.teaches));
  const score = team.skills.length ? matched.length / team.skills.length : 0;
  let freeTogether = '';
  if (team.type === 'study' && team.timeWindow) {
    const window = parseSlot(team.timeWindow);
    const both = window ? commonTime(me.freeTime, [window]) : [];
    if (both.length > 0) freeTogether = slotText(both[0]);
  }
  let eligible = true;
  if (team.type === 'pbl') {
    if (team.semester && me.semester !== team.semester) eligible = false;
    const sec = cleanSection(team.section ?? '');
    if (sec !== '' && cleanSection(me.section ?? '') !== sec) eligible = false;
  }
  if (team.type === 'study' && team.timeWindow && freeTogether === '') eligible = false;
  return { team, matched, missing, score, freeTogether, eligible };
}

const deadlineKey = (t: Team): string => t.deadline || '9999-99-99';

// best match: score, then sooner deadline, then newest; or by newest / deadline
export function rankTeams(list: TeamMatch[], sort: 'match' | 'new' | 'deadline' = 'match'): TeamMatch[] {
  return [...list].sort((a, b) => {
    if (sort === 'new') return b.team.createdAt - a.team.createdAt || a.team.id.localeCompare(b.team.id);
    if (sort === 'deadline') return deadlineKey(a.team).localeCompare(deadlineKey(b.team)) || a.team.id.localeCompare(b.team.id);
    return (
      b.score - a.score ||
      deadlineKey(a.team).localeCompare(deadlineKey(b.team)) ||
      b.team.createdAt - a.team.createdAt ||
      a.team.id.localeCompare(b.team.id)
    );
  });
}
