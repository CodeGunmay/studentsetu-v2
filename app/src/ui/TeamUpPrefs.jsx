import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import api from '../api';
import { useApp } from '../context/AppContext';
import { Field, Switch } from '../ui/Inputs';
import { TEAM_INTERESTS } from '../lib/format';

/**
 * The Profile switch the whole feature hangs on: "Open to teams".
 * Semester and section are what make Project matches correct; the kinds are what stop
 * a hackathon post from being sent to someone who only wants a study group.
 */
export default function TeamUpPrefs() {
  const { user, refreshUser, toast, version } = useApp();
  const [on, setOn] = useState(user?.openToTeams === true);
  const [interests, setInterests] = useState(user?.teamInterests || []);
  const [semester, setSemester] = useState(user?.semester ? String(user.semester) : '');
  const [section, setSection] = useState(user?.section || '');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  // the session can arrive after the first render, and a re-read can change it
  useEffect(() => {
    if (!user) return;
    setOn(user.openToTeams === true);
    setInterests(user.teamInterests || []);
    setSemester(user.semester ? String(user.semester) : '');
    setSection(user.section || '');
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.openToTeams, version]);

  const toggleKind = (value) =>
    setInterests((list) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]));

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setErrors({});
    try {
      await api.updateTeamProfile({ openToTeams: on, interests, semester, section });
      await refreshUser();
      toast(on ? 'You are open to teams' : 'No longer shown in team matches', on ? 'success' : 'info');
    } catch (err) {
      setErrors({ [err.field || 'form']: err.message });
      if (!err.field) toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const dirty =
    on !== (user?.openToTeams === true) ||
    interests.join('|') !== (user?.teamInterests || []).join('|') ||
    semester !== String(user?.semester ?? '') ||
    section !== (user?.section || '');

  return (
    <div className="card space-y-3 p-4">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
          <Users size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold text-slate-900 dark:text-white">Open to teams</p>
          <p className="text-[11.5px] muted">Let hackathon, Project and study-group posts find me</p>
        </div>
        <Switch checked={on} onChange={setOn} label="Open to teams" id="tu-on" />
      </div>

      {on && (
        <div className="space-y-3 animate-fade-up">
          <div>
            <p className="label">What I want to join</p>
            <div className="flex flex-wrap gap-1.5">
              {TEAM_INTERESTS.map((kind) => {
                const active = interests.includes(kind.value);
                return (
                  <button
                    key={kind.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleKind(kind.value)}
                    className={`min-h-11 rounded-full px-3 text-[13px] font-bold transition active:scale-95 ${
                      active
                        ? 'bg-brand-600 text-white shadow-lift'
                        : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'
                    }`}
                  >
                    {kind.label}
                  </button>
                );
              })}
            </div>
            {errors.interests && (
              <p className="mt-1.5 text-[12px] font-medium text-rose-600 dark:text-rose-400" role="alert">
                {errors.interests}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Semester" htmlFor="tu-sem" error={errors.semester} hint="For Project matching">
              <input
                id="tu-sem"
                type="number"
                min="1"
                max="10"
                inputMode="numeric"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                placeholder="3"
                className={`field ${errors.semester ? 'field-error' : ''}`}
              />
            </Field>
            <Field label="Section" htmlFor="tu-sec" error={errors.section} hint="e.g. ML-2">
              <input id="tu-sec" value={section} onChange={(e) => setSection(e.target.value)} placeholder="ML-2" className={`field ${errors.section ? 'field-error' : ''}`} autoComplete="off" />
            </Field>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={save}
              disabled={busy || !dirty}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 text-[13.5px] font-bold text-white transition active:scale-95 disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
            >
              {busy ? 'Saving…' : dirty ? 'Save' : 'Saved'}
            </button>
          </div>
          <p className="text-[11.5px] font-semibold muted">
            Your name, skills and free time are shared with team owners. Your email only unlocks if you are accepted.
          </p>
        </div>
      )}
      {errors.form && (
        <p className="text-[12px] font-medium text-rose-600 dark:text-rose-400" role="alert">
          {errors.form}
        </p>
      )}
    </div>
  );
}
