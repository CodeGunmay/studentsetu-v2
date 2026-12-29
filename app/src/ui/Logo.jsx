/** The S path: one road shaped like an S, with a student (amber dot) at each end. */
export function SetuMark({ size = 28, className = '' }) {
  const thick = size <= 24 ? 7 : 6;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role="img"
      aria-label="StudentSetu logo"
    >
      <path
        d="M40.7 17 A10 10 0 1 0 32 32 A10 10 0 1 1 23.3 47"
        stroke="currentColor"
        strokeWidth={thick}
        strokeLinecap="round"
      />
      <circle cx="40.7" cy="17" r={thick - 1} fill="#F59E0B" />
      <circle cx="23.3" cy="47" r={thick - 1} fill="#F59E0B" />
    </svg>
  );
}

export default function Logo({ size = 24, tone = 'brand', className = '' }) {
  const color = tone === 'light' ? 'text-white' : 'text-brand-600 dark:text-brand-300';
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span
        className={`grid place-items-center rounded-xl ${
          tone === 'light' ? 'bg-white/15' : 'bg-brand-600 text-white shadow-lift'
        }`}
        style={{ width: size + 12, height: size + 12 }}
      >
        <SetuMark size={size} className="text-white" />
      </span>
      <span className={`text-[19px] font-extrabold tracking-tight ${tone === 'light' ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
        Student<span className={tone === 'light' ? 'text-accent-300' : 'text-brand-600 dark:text-brand-300'}>Setu</span>
      </span>
    </span>
  );
}
