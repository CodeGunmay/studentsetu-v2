import { ArrowLeft, ChevronRight, Search, X } from 'lucide-react';
import Avatar from './Avatar';
import { useApp } from '../context/AppContext';

/** Search input with a clear button — used on Home and Items. */
export function SearchBar({ value, onChange, placeholder = 'Search items or skills', onSubmit, autoFocus = false, hint }) {
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
      }}
      className="relative"
    >
      <label htmlFor="setu-search" className="sr-only">
        {placeholder}
      </label>
      <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        id="setu-search"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="field h-12 rounded-2xl pl-10 pr-10 text-[14px] shadow-card"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X size={16} />
        </button>
      ) : null}
      {hint && <p className="hint">{hint}</p>}
    </form>
  );
}

/** Sticky screen header: back button, title, avatar (→ Profile). */
export function TopBar({ title, subtitle, onBack, right, sticky = true, large = false }) {
  const { user, push } = useApp();
  return (
    <header
      className={`${sticky ? 'sticky top-0 z-20' : ''} border-b hairline bg-canvas/85 px-4 pb-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur-xl dark:bg-slate-950/80`}
    >
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="-ml-1.5 grid h-11 w-11 shrink-0 place-items-center rounded-full text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft size={19} />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1
            className={`truncate font-extrabold tracking-tight text-slate-900 dark:text-white ${
              large ? 'text-[22px]' : 'text-[16px]'
            }`}
          >
            {title}
          </h1>
          {subtitle && <p className="truncate text-[12px] font-medium muted">{subtitle}</p>}
        </div>
        {right}
        {!right && (
          <button
            type="button"
            onClick={() => push('profile')}
            aria-label="Open your profile"
            className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-full transition active:scale-95"
          >
            <Avatar name={user?.name || '?'} color={user?.color} size="sm" />
          </button>
        )}
      </div>
    </header>
  );
}

/** Section header inside a screen, with an optional "See all" action. */
export function SectionHeader({ title, actionLabel, onAction, subtitle, actionAria }) {
  return (
    <div className="mb-2.5 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white">{title}</h2>
        {subtitle && <p className="mt-0.5 truncate text-[12px] muted">{subtitle}</p>}
      </div>
      {actionLabel && (
        <button
          type="button"
          onClick={onAction}
          aria-label={actionAria || undefined}
          className="inline-flex min-h-11 shrink-0 items-center gap-0.5 rounded-lg px-2.5 text-[13px] font-bold text-brand-600 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10"
        >
          {actionLabel}
          <ChevronRight size={15} />
        </button>
      )}
    </div>
  );
}
