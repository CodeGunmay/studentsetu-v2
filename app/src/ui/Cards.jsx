import {
  BadgeCheck,
  BookOpen,
  Calculator,
  ClipboardList,
  Cpu,
  FlaskConical,
  NotebookPen,
  Package,
  Ruler,
  Shirt,
  Tag,
  Trophy,
  Users,
} from 'lucide-react';
import { CATEGORY_ART, MODE_STYLE, deadlineSoon, deadlineLabel, rupees, TEAM_STYLE, timeAgo } from '../lib/format';
import Avatar from './Avatar';
import { Check } from 'lucide-react';

const ICONS = {
  BookOpen,
  Calculator,
  Cpu,
  FlaskConical,
  NotebookPen,
  Package,
  Ruler,
  Shirt,
  Tag,
};

export function CategoryIcon({ category, size = 22, className = '' }) {
  const name = CATEGORY_ART[category]?.icon || 'Package';
  const Icon = ICONS[name] || Package;
  return <Icon size={size} strokeWidth={1.9} className={className} />;
}

export function ModeTag({ mode, children, size = 'sm' }) {
  const style = MODE_STYLE[mode] || MODE_STYLE.free;
  const pad = size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-[11px]';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-bold uppercase tracking-wide ring-1 ${style.chip} ${pad}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {children ?? style.label}
    </span>
  );
}

/** Item tile: placeholder art with the category icon, title, mode tag, owner. */
export function ItemCard({ item, onClick, className = '', dense = false }) {
  const art = CATEGORY_ART[item.category] || CATEGORY_ART.Other;
  const modeLine =
    item.mode === 'sell'
      ? rupees(item.price)
      : item.mode === 'barter'
      ? `wants: ${item.wants.join(', ')}`
      : item.waitlistCount
      ? `${item.waitlistCount} waiting`
      : 'Free for anyone';


  return (
    <button
      type="button"
      onClick={onClick}
      className={`card group w-full overflow-hidden text-left transition active:scale-[.99] hover:shadow-lg ${className}`}
    >
      <div className="flex gap-3 p-3">
        <div
          className={`relative grid h-[76px] w-[76px] shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br ${art.gradient} dark:from-slate-800 dark:to-slate-800/40`}
        >
          {item.photos?.[0] ? (
            <img src={item.photos[0]} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <span className="text-slate-700 dark:text-slate-300">
              <CategoryIcon category={item.category} size={26} />
            </span>
          )}
          {item.available === false && (
            <span className="absolute inset-0 grid place-items-center rounded-xl bg-slate-900/55 text-[10px] font-extrabold uppercase tracking-wide text-white">
              Taken
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 text-[14.5px] font-bold leading-snug tracking-tight text-slate-900 dark:text-white">
              {item.title}
            </h3>
            <ModeTag mode={item.mode} size="xs" />
          </div>
          <p className={`mt-1 text-[12px] font-semibold muted ${item.mode === 'barter' ? 'text-purple-600 dark:text-purple-300' : ''} ${item.mode === 'sell' ? 'text-blue-600 dark:text-blue-300' : ''}`}>
            {item.category} · {modeLine}
          </p>
          {!dense && (
            <div className="mt-2 flex items-center gap-1.5">
              <Avatar name={item.owner?.name} color={item.owner?.color} size="xs" ring={false} />
              <span className="truncate text-[12px] font-semibold text-slate-600 dark:text-slate-300">
                {item.isMine ? 'You' : item.owner?.name || 'Student'}
                {item.owner?.verified === true && <BadgeCheck size={11} className="ml-0.5 inline text-brand-500" />}
              </span>
              {/* a listing with no date from the server shows no date */}
              <span className="ml-auto shrink-0 text-[11px] muted">{item.createdAt ? timeAgo(item.createdAt) : null}</span>
            </div>
          )}
        </div>
      </div>
    </button>
  );
}

/** Compact tile for the horizontal carousels on Home. */
export function MiniItemCard({ item, onClick }) {
  const art = CATEGORY_ART[item.category] || CATEGORY_ART.Other;
  return (
    <button
      type="button"
      onClick={onClick}
      className="card w-[164px] shrink-0 snap-start-item overflow-hidden text-left transition active:scale-[.98]"
    >
      <div className={`relative grid h-[92px] place-items-center overflow-hidden bg-gradient-to-br ${art.gradient} dark:from-slate-800 dark:to-slate-800/30`}>
        {item.photos?.[0] ? (
          <img src={item.photos[0]} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <span className="text-slate-700 dark:text-slate-200">
            <CategoryIcon category={item.category} size={30} />
          </span>
        )}
        <span className="absolute left-2 top-2">
          <ModeTag mode={item.mode} size="xs" />
        </span>
      </div>
      <div className="p-2.5">
        <h3 className="line-clamp-1 text-[13.5px] font-bold tracking-tight text-slate-900 dark:text-white">{item.title}</h3>
        <p className="mt-0.5 line-clamp-1 text-[11.5px] muted">
          {item.mode === 'sell' ? rupees(item.price) : item.mode === 'barter' ? `wants ${item.wants.join(', ')}` : 'Free'} · {item.owner?.name}
        </p>
      </div>
    </button>
  );
}


/* ------------------------------------------------------------------ team up */

export const TEAM_ICONS = { hackathon: Trophy, pbl: ClipboardList, study: BookOpen };

export function TeamTypeTag({ type, children, size = 'sm' }) {
  const style = TEAM_STYLE[type] || TEAM_STYLE.study;
  const pad = size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-[11px]';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-bold uppercase tracking-wide ring-1 ${style.chip} ${pad}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {children ?? style.label}
    </span>
  );
}

/** Needed skills, with the ones the student already has highlighted. */
export function SkillChips({ skills = [], matched = [], max = 6 }) {
  const have = new Set(matched.map((s) => String(s).toLowerCase()));
  return (
    <div className="flex flex-wrap gap-1.5">
      {skills.slice(0, max).map((skill) => {
        const hit = have.has(String(skill).toLowerCase());
        return (
          <span
            key={skill}
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-bold ${
              hit
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/25'
                : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'
            }`}
          >
            {hit ? <Check size={11} strokeWidth={3} /> : <span className="h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />}
            {skill}
          </span>
        );
      })}
    </div>
  );
}

/** Team tile: what kind, what it needs, how many seats are left. */
export function TeamCard({ team, onOpen, className = '' }) {
  const style = TEAM_STYLE[team.type] || TEAM_STYLE.study;
  const Icon = TEAM_ICONS[team.type] || Users;
  const soon = deadlineSoon(team.deadline);
  const seats = team.spotsLeft === 1 ? '1 spot left' : `${team.spotsLeft} spots left`;
  const meta = [
    team.type === 'pbl' && team.semester ? `${team.semester}${ordinal(team.semester)} sem · ${team.section || 'no section'}` : null,
    team.type === 'study' && team.subject ? team.subject : null,
    team.type === 'study' && team.timeWindow ? team.timeWindow : null,
    team.type === 'hackathon' && team.event ? team.event : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`card group w-full overflow-hidden text-left transition active:scale-[.99] hover:shadow-lg ${className}`}
    >
      <div className="flex gap-3 p-3">
        <span
          className={`grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl text-white shadow-md ${style.solid}`}
          aria-hidden="true"
        >
          <Icon size={22} strokeWidth={2.1} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 text-[14.5px] font-bold leading-snug tracking-tight text-slate-900 dark:text-white">
              {team.title}
            </h3>
            <TeamTypeTag type={team.type} size="xs" />
          </div>
          <p className="mt-1 truncate text-[12px] font-semibold muted">
            {seats}
            {meta ? ` · ${meta}` : ''}
          </p>
          {!!(team.skills || []).length && (
            <div className="mt-2">
              <SkillChips skills={team.skills} matched={team.match?.matched} />
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
            {team.match?.matchedCount > 0 && (
              <span className="text-[11.5px] font-extrabold text-emerald-600 dark:text-emerald-400">
                You match {team.match.matchedCount} of {team.match.requiredCount} skills
              </span>
            )}
            {team.match?.freeTogether && (
              <span className="text-[11.5px] font-extrabold text-emerald-600 dark:text-emerald-400">
                Free together {team.match.freeTogether}
              </span>
            )}
            {soon && (
              <span className={`text-[11.5px] font-bold ${soon.startsWith('Deadline') || soon === 'Due today' ? 'text-rose-600 dark:text-rose-400' : 'muted'}`}>
                {soon}
                {deadlineLabel(team.deadline) ? ` · ${deadlineLabel(team.deadline)}` : ''}
              </span>
            )}
            <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[11.5px] font-bold text-slate-400 dark:text-slate-500">
              <Avatar name={team.owner?.name} color={team.owner?.color} size="xs" ring={false} />
              {team.isMine ? 'Yours' : team.owner?.name || 'Student'}
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}

/** Compact team tile for the Home carousel. */
export function TeamMiniCard({ team, onOpen }) {
  const style = TEAM_STYLE[team.type] || TEAM_STYLE.study;
  const Icon = TEAM_ICONS[team.type] || Users;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="card w-[164px] shrink-0 snap-start-item overflow-hidden text-left transition active:scale-[.98]"
    >
      <div className={`relative flex h-[64px] items-center gap-2 bg-gradient-to-br ${style.chip} px-3`}>
        <Icon size={20} strokeWidth={2.1} />
        <span className="text-[11px] font-extrabold uppercase tracking-wide">{style.label}</span>
        <span className="absolute right-2 top-2 rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-700 dark:bg-slate-900/80 dark:text-slate-200">
          {team.spotsLeft}
        </span>
      </div>
      <div className="p-2.5">
        <h3 className="line-clamp-2 text-[13.5px] font-bold leading-snug tracking-tight text-slate-900 dark:text-white">{team.title}</h3>
        <p className="mt-0.5 line-clamp-1 text-[11.5px] muted">
          {team.match?.matchedCount
            ? `${team.match.matchedCount}/${team.match.requiredCount} skills`
            : team.timeWindow || deadlineLabel(team.deadline) || `${team.spotsLeft} spots`}
        </p>
      </div>
    </button>
  );
}

function ordinal(n) {
  const v = Number(n);
  if (v === 1) return 'st';
  if (v === 2) return 'nd';
  if (v === 3) return 'rd';
  return 'th';
}
