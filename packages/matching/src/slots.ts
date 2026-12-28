export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export interface Slot {
  day: number; // 0 = Monday
  start: number; // minutes from midnight
  end: number;
}

function toMinutes(text: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text);
  if (m === null) return -1;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 24 || min > 59 || (h === 24 && min > 0)) return -1;
  return h * 60 + min;
}

// "Thu 17:00-19:00" -> slot, or null if it is not readable
export function parseSlot(text: string): Slot | null {
  const m = /^([a-z]{3})[a-z]*\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/i.exec(text.trim());
  if (m === null) return null;
  const day = DAYS.findIndex((d) => d.toLowerCase() === m[1].toLowerCase());
  const start = toMinutes(m[2]);
  const end = toMinutes(m[3]);
  if (day === -1 || start < 0 || end < 0 || end <= start) return null;
  return { day, start, end };
}

// "Mon 14:00-17:00, Wed 10:00-12:00" -> slots, or null if any part is not readable
export function parseSlots(text: string): Slot[] | null {
  const parts = text.split(',').map((p) => p.trim()).filter((p) => p !== '');
  const slots: Slot[] = [];
  for (const p of parts) {
    const s = parseSlot(p);
    if (s === null) return null;
    slots.push(s);
  }
  return slots;
}

const two = (n: number): string => String(n).padStart(2, '0');
export function slotText(s: Slot): string {
  return `${DAYS[s.day]} ${two(Math.floor(s.start / 60))}:${two(s.start % 60)}-${two(Math.floor(s.end / 60))}:${two(s.end % 60)}`;
}

// every time both people are free, sorted by day then start
export function commonTime(a: Slot[], b: Slot[]): Slot[] {
  const both: Slot[] = [];
  for (const x of a)
    for (const y of b) {
      if (x.day !== y.day) continue;
      const start = Math.max(x.start, y.start);
      const end = Math.min(x.end, y.end);
      if (start < end) both.push({ day: x.day, start, end });
    }
  return both.sort((p, q) => p.day - q.day || p.start - q.start);
}
