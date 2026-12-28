/** Small display helpers shared by all screens. */

import { campusDaysUntil, endOfCampusDay } from './campusDate.js';
export function timeAgo(ts) {
  if (!ts) return 'just now';
  const diff = Math.max(0, Date.now() - ts);
  const min = Math.round(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function rupees(value) {
  if (value === null || value === undefined) return '';
  return `₹${Number(value).toLocaleString('en-IN')}`;
}

export const AVATAR_COLORS = {
  indigo: 'bg-indigo-500',
  emerald: 'bg-emerald-500',
  sky: 'bg-sky-500',
  rose: 'bg-rose-500',
  amber: 'bg-amber-500',
  violet: 'bg-violet-500',
};

export const MODE_STYLE = {
  free: {
    label: 'Free',
    chip: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/25',
    dot: 'bg-emerald-500',
    solid: 'bg-emerald-500',
  },
  barter: {
    label: 'Barter',
    chip: 'bg-purple-50 text-purple-700 ring-purple-200 dark:bg-purple-500/10 dark:text-purple-300 dark:ring-purple-500/25',
    dot: 'bg-purple-500',
    solid: 'bg-purple-500',
  },
  sell: {
    label: 'Sell',
    chip: 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-500/25',
    dot: 'bg-blue-500',
    solid: 'bg-blue-500',
  },
  paid: {
    label: 'Paid',
    chip: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25',
    dot: 'bg-amber-500',
    solid: 'bg-amber-500',
  },
};

/** Category → icon name + soft gradient for the placeholder image area. */
export const CATEGORY_ART = {
  Books: { gradient: 'from-indigo-500/15 to-blue-500/10', icon: 'BookOpen' },
  Notes: { gradient: 'from-violet-500/15 to-purple-500/10', icon: 'NotebookPen' },
  Calculator: { gradient: 'from-sky-500/15 to-cyan-500/10', icon: 'Calculator' },
  'Lab equipment': { gradient: 'from-emerald-500/15 to-teal-500/10', icon: 'FlaskConical' },
  Electronics: { gradient: 'from-amber-500/15 to-orange-500/10', icon: 'Cpu' },
  Stationery: { gradient: 'from-rose-500/15 to-pink-500/10', icon: 'Ruler' },
  Clothing: { gradient: 'from-fuchsia-500/15 to-purple-500/10', icon: 'Shirt' },
  Other: { gradient: 'from-slate-500/15 to-slate-400/10', icon: 'Package' },
};

/** Team Up: the three academic kinds, styled like the item mode tags. */
export const TEAM_STYLE = {
  hackathon: {
    label: 'Hackathon',
    chip: 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/25',
    dot: 'bg-indigo-500',
    solid: 'bg-indigo-500',
  },
  pbl: {
    label: 'Project',
    chip: 'bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-500/10 dark:text-teal-300 dark:ring-teal-500/25',
    dot: 'bg-teal-500',
    solid: 'bg-teal-500',
  },
  study: {
    label: 'Study group',
    chip: 'bg-cyan-50 text-cyan-700 ring-cyan-200 dark:bg-cyan-500/10 dark:text-cyan-300 dark:ring-cyan-500/25',
    dot: 'bg-cyan-500',
    solid: 'bg-cyan-500',
  },
};

export const TEAM_INTERESTS = [
  { value: 'hackathon', label: 'Hackathons' },
  { value: 'pbl', label: 'Project' },
  { value: 'study', label: 'Study groups' },
];

/** '2026-06-12' -> '12 Jun' — an absent deadline is simply not rendered. */
export function deadlineLabel(value) {
  if (!value) return null;
  const end = endOfCampusDay(value);
  if (!Number.isFinite(end)) return null;
  return new Date(end).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
}

/**
 * What blocking or deleting a student touches, worded for the features this build
 * actually has on. A sentence about tutor listings is a feature mention when the
 * tutor board is switched off, so it is not written until the switch is on.
 */
export function contentKinds(api) {
  const kinds = ['listings'];
  if (api.FEATURE_TUTORS) kinds.push('tutor listings');
  if (api.TEAMS_ENABLED) kinds.push('teams');
  if (kinds.length === 1) return kinds[0];
  return `${kinds.slice(0, -1).join(', ')} and ${kinds[kinds.length - 1]}`;
}

/** How long a post has left, in words. Never invented: no deadline, no phrase. */
export function deadlineSoon(value, now = Date.now()) {
  if (!value) return null;
  const days = campusDaysUntil(value, now);
  if (!Number.isFinite(days)) return null;
  if (days < 0) return 'Deadline passed';
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  if (days < 7) return `Due in ${days} days`;
  if (days < 14) return 'Due next week';
  return `Due in ${Math.round(days / 7)} weeks`;
}
