import { Activity, GraduationCap, Home, Package, Plus, Users } from 'lucide-react';
import { useApp, TABS } from '../context/AppContext';

const ALL_TABS = [
  { name: 'home', label: 'Home', icon: Home },
  { name: 'items', label: 'Items', icon: Package },
  { name: 'skills', label: 'Skills', icon: GraduationCap },
  { name: 'teams', label: 'Team Up', icon: Users },
  { name: 'activity', label: 'Activity', icon: Activity },
];

export default function BottomNav() {
  const { current, goTab, pendingCount } = useApp();
  // Team Up only appears in the bar when the feature is on; nothing else changes.
  const tabs = ALL_TABS.filter((t) => TABS.includes(t.name));
  const root = ['profile', 'legal', 'help'].includes(current.name)
    ? null
    : TABS.includes(current.name)
      ? current.name
      : TAB_OF[current.name] || 'home';


  return (
    <nav
      aria-label="Main"
      className="relative z-30 shrink-0 border-t hairline bg-white/90 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-xl dark:bg-slate-950/85"
    >
      <div className="flex items-stretch">
        {tabs.map((tab) => {
          const active = root === tab.name;
          const badge = tab.name === 'activity' && pendingCount > 0 ? pendingCount : null;
          return (
            <button
              key={tab.name}
              type="button"
              aria-label={tab.label}
              aria-current={active ? 'page' : undefined}
              onClick={() => goTab(tab.name)}
              className={`relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl transition active:scale-95 ${
                active ? 'text-brand-600 dark:text-brand-300' : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              <span className="relative">
                <tab.icon size={21} strokeWidth={active ? 2.5 : 2} />
                {badge && (
                  <span className="absolute -right-2.5 -top-1.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white ring-2 ring-white dark:ring-slate-950">
                    {badge}
                  </span>
                )}
              </span>
              <span className="text-[10.5px] font-bold tracking-tight">{tab.label}</span>
              {active && <span className="absolute -top-[7px] h-1 w-8 rounded-full bg-brand-600 dark:bg-brand-400" />}
            </button>
          );
        })}
      </div>
      <div className="mx-auto mt-0.5 h-1 w-32 rounded-full bg-slate-300/70 dark:bg-slate-700" aria-hidden="true" />
    </nav>
  );
}

/**
 * Screens reached from a tab belong to that tab, so the nav stays lit up. Names,
 * not positions: the fifth tab only exists when Team Up is on.
 */
const TAB_OF = {
  item: 'items',
  listItem: 'items',
  skills: 'skills',
  team: 'teams',
  postTeam: 'teams',
  activity: 'activity',
  home: 'home',
};

/**
 * Floating action button. `label` is the accessible name, `children` the visible
 * text (the default keeps the Items tab exactly as it was).
 */
export function Fab({ onClick, label = 'List an item', children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="absolute bottom-4 right-4 z-30 inline-flex h-14 items-center gap-2 rounded-full bg-brand-600 px-5 text-[14px] font-bold text-white
        shadow-[0_16px_36px_-12px_rgba(79,70,229,.85)] transition active:scale-95 hover:bg-brand-700"
    >
      <Plus size={20} strokeWidth={2.6} />
      {children ?? 'List item'}
    </button>
  );
}
