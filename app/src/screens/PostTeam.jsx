import { useState } from 'react';
import { CheckCheck, ShieldCheck, Trophy, Users } from 'lucide-react';
import api from '../api';
import { useApp } from '../context/AppContext';
import { SectionHeader, TopBar } from '../ui/Chrome';
import Button from '../ui/Button';
import { ChipInput, Field, Segmented } from '../ui/Inputs';
import { SkillChips, TeamTypeTag } from '../ui/Cards';
import { cleanTeamDraft, TEAM_LIMITS, TEAM_TYPE_OPTIONS, validateTeamDraft } from '../lib/teamForm';
import { deadlineLabel } from '../lib/format';
import { campusDate } from '../lib/campusDate';

const SPOTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const today = () => campusDate();

/**
 * Post a team: the three academic kinds, each with its own extra questions.
 * The rules live in src/lib/teamForm.js — the same file the mock API validates with,
 * so a draft accepted here is accepted by the server too.
 */
export default function PostTeam({ type = 'hackathon' } = {}) {
  const { pop, replaceTop, goTab, toast } = useApp();
  const [form, setForm] = useState({
    type: TEAM_TYPE_OPTIONS.some((o) => o.value === type) ? type : 'hackathon',
    title: '',
    description: '',
    skills: [],
    spots: 2,
    event: '',
    deadline: '',
    semester: '',
    section: '',
    subject: '',
    timeWindow: '',
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = async (event) => {
    event.preventDefault();
    const found = validateTeamDraft(form);
    setErrors(found);
    if (Object.keys(found).length) {
      toast('Check the highlighted fields', 'error');
      return;
    }
    if (busy) return; // one post per tap
    setBusy(true);
    try {
      const team = await api.postTeam(cleanTeamDraft(form));
      toast('Team posted — students open to teams will see it', 'success');
      replaceTop('team', { id: team.id });
    } catch (err) {
      setErrors({ [err.field || 'form']: err.message });
      toast(err.message || 'Could not post that', 'error');
      setBusy(false);
    }
  };

  const preview = { ...cleanTeamDraft(form), spotsLeft: Number(form.spots) || 0, filled: 1, spots: (Number(form.spots) || 0) + 1 };

  return (
    <div className="flex h-full flex-col bg-canvas dark:bg-slate-950">
      <TopBar title="Post a team" subtitle="Hackathon · Project · study group" onBack={pop} right={<span />} />

      <div className="no-bar min-h-0 flex-1 overflow-y-auto px-4 pb-10 pt-3">
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div>
            <p className="label">What kind of team?</p>
            <Segmented value={form.type} onChange={set('type')} options={TEAM_TYPE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))} />
            <p className="hint">{TEAM_TYPE_OPTIONS.find((o) => o.value === form.type)?.hint}</p>
            {errors.type && <p className="mt-1.5 text-[12px] font-medium text-rose-600 dark:text-rose-400" role="alert">{errors.type}</p>}
          </div>

          <Field label="Title" htmlFor="pt-title" error={errors.title} hint={`What this team is for, e.g. “SIH internal round” (${TEAM_LIMITS.title} characters max)`}>
            <input
              id="pt-title"
              value={form.title}
              onChange={(e) => set('title')(e.target.value)}
              maxLength={TEAM_LIMITS.title + 20}
              placeholder="SIH internal round — 2 left"
              className={`field ${errors.title ? 'field-error' : ''}`}
              autoComplete="off"
            />
          </Field>

          <Field label="What do you need from them?" htmlFor="pt-desc" error={errors.description} hint="Optional — plan, commitment, how you work">
            <textarea
              id="pt-desc"
              value={form.description}
              rows={3}
              maxLength={TEAM_LIMITS.description + 40}
              onChange={(e) => set('description')(e.target.value)}
              placeholder="Two days of building before the internal round, we present together"
              className={`field resize-none ${errors.description ? 'field-error' : ''}`}
            />
          </Field>

          <Field label="Skills you need" htmlFor="pt-skills" error={errors.skills} hint={`Type and press Enter — 1 to ${TEAM_LIMITS.skills} skills. Students are matched on these.`}>
            <ChipInput id="pt-skills" values={form.skills} onChange={set('skills')} max={TEAM_LIMITS.skills} placeholder="e.g. Python, UI design" />
          </Field>

          <Field label="How many spots are open?" htmlFor="pt-spots" error={errors.spots} hint="You are on the team already, so this does not count you">
            <div className="flex flex-wrap gap-1.5" id="pt-spots" role="group" aria-label="Open spots">
              {SPOTS.slice(0, 6).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => set('spots')(n)}
                  aria-pressed={Number(form.spots) === n}
                  className={`h-10 w-11 rounded-xl text-[14px] font-extrabold transition active:scale-95 ${
                    Number(form.spots) === n
                      ? 'bg-brand-600 text-white shadow-lift'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </Field>

          {form.type === 'hackathon' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Event" htmlFor="pt-event" error={errors.event} className="col-span-2">
                <input id="pt-event" value={form.event} onChange={(e) => set('event')(e.target.value)} placeholder="Smart India Hackathon" className="field" autoComplete="off" />
              </Field>
              <Field label="Deadline" htmlFor="pt-deadline" error={errors.deadline} hint="Today or later" className="col-span-2">
                <input id="pt-deadline" type="date" min={today()} value={form.deadline} onChange={(e) => set('deadline')(e.target.value)} className={`field ${errors.deadline ? 'field-error' : ''}`} />
              </Field>
            </div>
          )}

          {form.type === 'pbl' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Semester" htmlFor="pt-sem" error={errors.semester}>
                <input
                  id="pt-sem"
                  type="number"
                  min="1"
                  max="10"
                  inputMode="numeric"
                  value={form.semester}
                  onChange={(e) => set('semester')(e.target.value)}
                  placeholder="3"
                  className={`field ${errors.semester ? 'field-error' : ''}`}
                />
              </Field>
              <Field label="Section" htmlFor="pt-sec" error={errors.section}>
                <input id="pt-sec" value={form.section} onChange={(e) => set('section')(e.target.value)} placeholder="ML-2" className={`field ${errors.section ? 'field-error' : ''}`} autoComplete="off" />
              </Field>
              <p className="col-span-2 -mt-1 text-[11.5px] font-semibold muted">
                Only students in the same semester and section see this in their matches.
              </p>
            </div>
          )}

          {form.type === 'study' && (
            <div className="space-y-3">
              <Field label="Subject" htmlFor="pt-subject" error={errors.subject}>
                <input id="pt-subject" value={form.subject} onChange={(e) => set('subject')(e.target.value)} placeholder="DBMS" className={`field ${errors.subject ? 'field-error' : ''}`} autoComplete="off" />
              </Field>
              <Field label="When you meet" htmlFor="pt-window" error={errors.timeWindow} hint="Same format as free time — day plus hours, e.g. Thu 17:00-19:00">
                <input id="pt-window" value={form.timeWindow} onChange={(e) => set('timeWindow')(e.target.value)} placeholder="Thu 17:00-19:00" className={`field ${errors.timeWindow ? 'field-error' : ''}`} autoComplete="off" />
              </Field>
            </div>
          )}

          <div className="rounded-2xl bg-slate-100 px-3.5 py-3 text-[12px] font-semibold leading-relaxed text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
            <p className="flex items-start gap-1.5">
              <ShieldCheck size={14} className="mt-px shrink-0 text-slate-400" />
              Matches see your post, not your contact details.
            </p>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => goTab('teams')}>
              Not now
            </Button>
            <Button type="submit" className="flex-[1.6]" icon={CheckCheck} loading={busy}>
              Post team
            </Button>
          </div>

          {errors.form && (
            <p className="text-[12.5px] font-semibold text-rose-600 dark:text-rose-400" role="alert">
              {errors.form}
            </p>
          )}

          {/* live preview of the tile other students see */}
          <div>
            <SectionHeader title="Preview" subtitle="Exactly what your matches will show" />
            <div className="card p-3.5">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[15px] font-bold leading-snug tracking-tight text-slate-900 dark:text-white">
                  {form.title.trim() || 'Your team title'}
                </h3>
                <TeamTypeTag type={form.type} size="xs" />
              </div>
              <p className="mt-1 text-[12px] font-semibold muted">
                {preview.spotsLeft} spot{preview.spotsLeft === 1 ? '' : 's'} left
                {form.type === 'pbl' && form.semester ? ` · ${form.semester}${ordinal(form.semester)} sem${form.section ? ` · ${form.section}` : ''}` : ''}
                {form.type === 'study' && form.subject ? ` · ${form.subject}${form.timeWindow ? ` · ${form.timeWindow}` : ''}` : ''}
                {form.type === 'hackathon' && form.deadline ? ` · due ${deadlineLabel(form.deadline)}` : ''}
              </p>
              <div className="mt-2">
                <SkillChips skills={preview.skills} />
              </div>
              <div className="mt-2.5 flex items-center gap-1.5 text-[11.5px] font-bold muted">
                <Users size={12} /> {preview.spots} in total · <Trophy size={12} /> ranked by skill match for each student
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function ordinal(n) {
  const v = Number(n);
  if (v === 1) return 'st';
  if (v === 2) return 'nd';
  if (v === 3) return 'rd';
  return 'th';
}
