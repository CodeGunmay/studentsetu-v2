import { ChevronRight } from 'lucide-react';
import api from '../api';
import { useApp } from '../context/AppContext';
import { TopBar } from '../ui/Chrome';
import { helpPages, safetyTips } from '../content/help';

export default function Help({ topic }) {
  const { goBack, push } = useApp();
  const pages = helpPages.filter(
    (item) => (api.FEATURE_TUTORS || item.id !== 'tutoring') && (api.TEAMS_ENABLED || item.id !== 'teams'),
  );
  const page = pages.find((item) => item.id === topic);
  const safety = topic === 'safety';
  const lines = page
    ? page.paragraphs.filter((text) => {
        const low = text.toLowerCase();
        return (api.FEATURE_CIRCLES || !low.includes('circle')) && (api.TEAMS_ENABLED || !low.includes('team'));
      })
    : [];
  const addNote = (text) => {
    const low = text.toLowerCase();
    const aboutContact =
      low.includes('contact details') &&
      (low.includes('become visible') || low.includes('stay hidden until') || low.includes('see its members and their contact details'));
    return aboutContact
      ? `${text} You can then use the email or WhatsApp button in Activity to reach the other student.`
      : text;
  };
  const title = safety
    ? 'Meeting safely on campus'
    : page
      ? page.id === 'swaps' && !api.FEATURE_CIRCLES
        ? 'How skill swaps work'
        : page.title
      : 'Help and safety';

  return (
    <div className="flex h-full flex-col bg-canvas dark:bg-slate-950">
      <TopBar title={title} onBack={goBack} right={<span />} />
      <div className="no-bar flex-1 overflow-y-auto px-4 pb-10 pt-3">
        {page ? (
          <article className="card space-y-4 p-4 text-[14px] leading-relaxed text-slate-700 dark:text-slate-200">
            {lines.map((text) => <p key={text}>{addNote(text)}</p>)}
          </article>
        ) : safety ? (
          <ol className="card list-decimal space-y-3 py-4 pl-10 pr-4 text-[14px] leading-relaxed text-slate-700 dark:text-slate-200">
            {safetyTips.map((text) => <li key={text}>{text}</li>)}
          </ol>
        ) : (
          <div className="card divide-y divide-slate-100 dark:divide-slate-800">
            {[...pages, { id: 'safety', title: 'Meeting safely on campus' }].map((item) => (
              <button key={item.id} type="button" onClick={() => push('help', { topic: item.id })}
                className="flex w-full items-center justify-between gap-3 p-4 text-left text-[14px] font-bold text-slate-900 dark:text-white">
                <span>{item.id === 'swaps' && !api.FEATURE_CIRCLES ? 'How skill swaps work' : item.title}</span><ChevronRight size={17} aria-hidden="true" className="shrink-0 text-brand-500" />
              </button>
            ))}
          </div>
        )}
        <p className="mt-5 text-[12px] leading-relaxed muted">Built by students, not an official Graphic Era app</p>
      </div>
    </div>
  );
}
