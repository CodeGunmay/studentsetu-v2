import { useState } from 'react';
import { ArrowRight, BadgeCheck, CalendarClock, Copy, Flag, Lock, Mail, Send, ShieldCheck, UserRound, Users } from 'lucide-react';
import api from '../api';
import { useApp } from '../context/AppContext';
import { useAsync } from '../lib/hooks';
import { deadlineLabel, deadlineSoon, timeAgo } from '../lib/format';
import { SectionHeader, TopBar } from '../ui/Chrome';
import Button from '../ui/Button';
import Avatar from '../ui/Avatar';
import { SkillChips, TeamTypeTag } from '../ui/Cards';
import { ErrorState, EmptyState, CardSkeleton } from '../ui/States';
import PersonSheet from '../ui/PersonSheet';
import ReportSheet from '../ui/ReportSheet';
import { Field } from '../ui/Inputs';
import { validateApplyNote } from '../lib/teamForm';
import { copyText } from '../lib/hooks';

/**
 * One team: what it needs, who is in, and one button. The button either asks to
 * join, or — when it is your own post — hands you the applicants.
 */
export default function TeamDetail({ id }) {
  const { goBack, toast, version, refreshAll, user } = useApp();
  const state = useAsync(() => api.getTeam(id), [id, version]);
  const [note, setNote] = useState('');
  const [openNote, setOpenNote] = useState(false);
  const [busy, setBusy] = useState('');
  const [errors, setErrors] = useState({});
  // who is on the other side of this team, and the report about it
  const [personId, setPersonId] = useState(null);
  const [reportOpen, setReportOpen] = useState(false);

  const team = state.data;
  const run = async (key, fn, done) => {
    if (busy) return;
    setBusy(key);
    try {
      await fn();
      done?.();
      refreshAll();
    } catch (err) {
      toast(err.message || 'Something went wrong', 'error');
    } finally {
      setBusy('');
    }
  };

  if (state.loading) {
    return (
      <div className="flex h-full flex-col bg-canvas dark:bg-slate-950">
        <TopBar title="Team" onBack={goBack} right={<span />} />
        <div className="screen-pad space-y-3 pt-3">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </div>
    );
  }
  if (state.error) {
    return (
      <div className="flex h-full flex-col bg-canvas dark:bg-slate-950">
        <TopBar title="Team" onBack={goBack} right={<span />} />
        <ErrorState message={state.error.message} onRetry={state.reload} />
      </div>
    );
  }
  if (!team) {
    return (
      <div className="flex h-full flex-col bg-canvas dark:bg-slate-950">
        <TopBar title="Team" onBack={goBack} right={<span />} />
        <EmptyState icon={Users} title="That team is gone" message="It may have been closed and removed." actionLabel="Back to teams" onAction={goBack} />
      </div>
    );
  }

  const soon = deadlineSoon(team.deadline);
  const metaRows = [
    team.type === 'pbl' && team.semester ? { label: 'Semester', value: `${team.semester}${['st', 'nd', 'rd'][team.semester - 1] || 'th'} sem` } : null,
    team.type === 'pbl' && team.section ? { label: 'Section', value: team.section } : null,
    team.type === 'study' && team.subject ? { label: 'Subject', value: team.subject } : null,
    team.type === 'study' && team.timeWindow ? { label: 'Meets', value: team.timeWindow } : null,
    team.type === 'hackathon' && team.event ? { label: 'Event', value: team.event } : null,
    team.deadline ? { label: 'Deadline', value: `${deadlineLabel(team.deadline) || team.deadline}${soon ? ` · ${soon}` : ''}` } : null,
    team.match?.freeTogether ? { label: 'You are both free', value: team.match.freeTogether } : null,
  ].filter(Boolean);

  return (
    <div className="flex h-full flex-col bg-canvas dark:bg-slate-950">
      <TopBar title={team.typeLabel} subtitle={team.isMine ? 'Your post' : `${team.spotsLeft} spot${team.spotsLeft === 1 ? '' : 's'} left`} onBack={goBack} right={<span />} />

      <div className="no-bar min-h-0 flex-1 overflow-y-auto px-4 pb-10 pt-3">
        <section className="card p-4">
          <div className="flex items-start justify-between gap-2">
            <h1 className="text-[19px] font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white">{team.title}</h1>
            <TeamTypeTag type={team.type} size="xs" />
          </div>

          <div className="mt-3 flex w-full items-center gap-2.5">
            <Avatar name={team.owner.name} color={team.owner.color} size="sm" ring={false} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] font-bold text-slate-900 dark:text-white">
                {team.isMine ? 'You' : team.owner.name}
                {team.owner.verified === true && <BadgeCheck size={12} className="ml-1 inline text-brand-500" />}
              </span>
              <span className="block truncate text-[11.5px] muted">
                {team.owner.branch} · posted {timeAgo(team.createdAt)}
              </span>
            </span>
          </div>

          {/* the two things you can do about a post: look at the person, or flag it */}
          <div className="mt-2 flex items-center gap-1 border-t hairline pt-2">
            {!team.isMine && team.owner.id ? (
              <button
                type="button"
                onClick={() => setPersonId(team.owner.id)}
                className="flex min-h-11 items-center gap-1 rounded-lg px-3 text-[11.5px] font-bold text-slate-600 transition hover:bg-slate-100 active:scale-95 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <UserRound size={11} /> View profile
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="ml-auto flex min-h-11 items-center gap-1 rounded-lg px-3 text-[11.5px] font-bold text-rose-600 transition hover:bg-rose-50 active:scale-95 dark:text-rose-400 dark:hover:bg-rose-500/10"
            >
              <Flag size={11} /> Report team
            </button>
          </div>

          {team.description && (
            <p className="mt-3 text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-200">{team.description}</p>
          )}

          {/* seats */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-[12px] font-bold">
              <span className="text-slate-700 dark:text-slate-200">
                {team.filled} of {team.spots} in
              </span>
              <span className={team.closed ? 'muted' : 'text-emerald-600 dark:text-emerald-400'}>
                {team.closed ? 'Not taking members' : team.spotsLeft === 1 ? '1 spot left' : `${team.spotsLeft} spots left`}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <span
                className={`block h-full rounded-full transition-all ${team.closed ? 'bg-slate-400' : 'bg-emerald-500'}`}
                style={{ width: `${Math.min(100, Math.round((team.filled / Math.max(1, team.spots)) * 100))}%` }}
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(team.members || []).map((m) =>
                m.id === user?.id ? (
                  <span
                    key={m.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 py-1 pl-1 pr-2.5 text-[12px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  >
                    <Avatar name={m.name} color={m.color} size="xs" ring={false} />
                    You
                  </span>
                ) : (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPersonId(m.id)}
                    title={`See ${m.name}'s profile`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-slate-100 py-2 pl-1 pr-2.5 text-[12px] font-semibold text-slate-600 transition hover:bg-brand-50 hover:text-brand-700 active:scale-95 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-brand-500/15"
                  >
                    <Avatar name={m.name} color={m.color} size="xs" ring={false} />
                    {m.name}
                  </button>
                )
              )}
            </div>
          </div>

          {!!(team.skills || []).length && (
            <div className="mt-4">
              <p className="label">Skills wanted</p>
              <SkillChips skills={team.skills} matched={team.match?.matched} max={6} />
              {team.match?.missing?.length > 0 && (
                <p className="mt-1.5 text-[11.5px] font-semibold muted">
                  You do not have {team.match.missing.slice(0, 3).join(', ')} yet — you can still ask.
                </p>
              )}
            </div>
          )}

          {!!metaRows.length && (
            <dl className="mt-4 divide-y divide-slate-100 rounded-2xl bg-slate-50 px-3 dark:divide-slate-800 dark:bg-slate-900/60">
              {metaRows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-[12px] font-semibold muted">{row.label}</dt>
                  <dd className="truncate text-[12.5px] font-bold text-slate-800 dark:text-slate-100">{row.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        {team.isMine ? (
          <OwnerPanel team={team} busy={busy} onBusy={run} onReload={state.reload} toast={toast} />
        ) : (
          <section className="mt-5">
            <SectionHeader title="Ask to join" subtitle="A note is optional — say why you fit" />
            <div className="card p-3.5">
              {team.ownerContact ? (
                <div>
                  <p className="flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                    <BadgeCheck size={13} /> You are in — contact unlocked
                  </p>
                  <div className="mt-2 flex items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-sm dark:bg-slate-900">
                    <Mail size={14} className="shrink-0 text-emerald-600" />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-slate-800 dark:text-slate-100">{team.ownerContact.email}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyText(team.ownerContact.email);
                        toast(ok ? 'Email copied to clipboard' : 'Could not copy', ok ? 'success' : 'error');
                      }}
                      className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-slate-100 px-3 text-[11.5px] font-extrabold text-slate-700 active:scale-95 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Copy size={12} /> Copy
                    </button>
                    <a
                      href={`mailto:${team.ownerContact.email}?subject=${encodeURIComponent('StudentSetu — ' + team.title)}`}
                      className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-brand-600 px-3 text-[11.5px] font-extrabold text-white active:scale-95"
                    >
                      Email <ArrowRight size={12} />
                    </a>
                  </div>
                </div>
              ) : team.applied === 'accepted' ? (
                <p className="text-[13px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Accepted — the team did not share an email yet. It will appear here when it does.
                </p>
              ) : team.applied === 'pending' ? (
                <div className="flex items-center gap-2">
                  <p className="min-w-0 flex-1 flex items-center gap-1.5 text-[12.5px] font-semibold muted">
                    <CalendarClock size={13} /> {team.owner.name} has your request.
                  </p>
                  <Button size="sm" variant="outline" disabled loading={busy === 'withdraw'} onClick={() => run('withdraw', () => api.cancelRequest(team.applicationId))}>
                    Requested
                  </Button>
                </div>
              ) : team.canApply ? (
                <>
                  {!openNote ? (
                    <Button full icon={Send} onClick={() => setOpenNote(true)}>
                      Ask to join
                    </Button>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const found = validateApplyNote(note);
                        setErrors(found);
                        if (Object.keys(found).length) return;
                        run('apply', () => api.applyToTeam(team.id, note), () => {
                          setOpenNote(false);
                          setNote('');
                          toast('Request sent', 'success');
                        });
                      }}
                      className="space-y-2.5"
                      noValidate
                    >
                      <Field label={`Note to ${team.owner.name}`} htmlFor="td-note" error={errors.note} hint="Optional, up to 200 characters">
                        <textarea
                          id="td-note"
                          value={note}
                          rows={3}
                          maxLength={240}
                          onChange={(e) => {
                            setNote(e.target.value);
                            setErrors({});
                          }}
                          placeholder={`Why you fit ${team.title}`}
                          className="field resize-none"
                        />
                      </Field>
                      <div className="flex gap-2">
                        <Button variant="outline" className="flex-1" onClick={() => setOpenNote(false)}>
                          Cancel
                        </Button>
                        <Button type="submit" className="flex-[1.6]" icon={Send} loading={busy === 'apply'}>
                          Send request
                        </Button>
                      </div>
                    </form>
                  )}
                  <p className="mt-2.5 flex items-start gap-1.5 text-[11.5px] font-semibold muted">
                    <ShieldCheck size={13} className="mt-px shrink-0 text-slate-400" />
                    {team.owner.name} only sees your name, skills and note. Your email unlocks if you are accepted.
                  </p>
                </>
              ) : (
                <p className="flex items-center gap-1.5 text-[13px] font-semibold muted">
                  <Lock size={14} /> {team.closed ? 'This team is closed.' : 'This team has no spots left.'}
                </p>
              )}
            </div>
          </section>
        )}
      </div>

      <ReportSheet
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="team"
        targetId={team.id}
        targetLabel={`“${team.title}”`}
      />
      <PersonSheet open={!!personId} onClose={() => setPersonId(null)} studentId={personId} />
    </div>
  );
}

/** The owner's queue: accept, decline, close. Same buttons as Activity. */
function OwnerPanel({ team, busy, onBusy, onReload, toast }) {
  const [done, setDone] = useState({});
  const applicants = (team.applicants || []).filter((a) => a.status === 'pending');
  const others = (team.applicants || []).filter((a) => a.status !== 'pending');
  const answer = (key, fn, id) =>
    onBusy(key, fn, () => {
      setDone((d) => ({ ...d, [id]: key }));
      onReload();
    });

  return (
    <section className="mt-5">
      <SectionHeader
        title="Applicants"
        subtitle={applicants.length ? `${applicants.length} waiting on you` : 'Nobody is waiting right now'}
        actionLabel={team.closed ? null : 'Close team'}
        onAction={
          team.closed
            ? null
            : () => onBusy('close', () => api.closeTeam(team.id), () => toast('Team closed', 'success'))
        }
      />
      {team.closed && (
        <p className="mb-2 rounded-2xl bg-slate-100 px-3 py-2 text-[12px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          Closed — it no longer appears in anyone’s matches.
        </p>
      )}
      <div className="space-y-2.5">
        {applicants.map((a) => (
          <div key={a.id} className="card p-3">
            <div className="flex items-center gap-2.5">
              <Avatar name={a.other?.name} color={a.other?.color} size="sm" ring={false} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-bold text-slate-900 dark:text-white">{a.other?.name}</p>
                <p className="truncate text-[11.5px] muted">
                  {a.other?.branch} · {a.matched?.length ? `matches ${a.matched.join(', ')}` : 'no listed skill match'}
                </p>
              </div>
              <span className="shrink-0 text-[11px] muted">{a.createdAt ? timeAgo(a.createdAt) : ''}</span>
            </div>
            {a.note && <p className="mt-2 rounded-xl bg-slate-50 px-2.5 py-2 text-[12.5px] leading-snug text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">{a.note}</p>}
            <div className="mt-2.5 flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" disabled={!!busy} loading={busy === `decline-${a.id}`} onClick={() => answer(`decline-${a.id}`, () => api.declineRequest(a.id), a.id)}>
                Decline
              </Button>
              <Button size="sm" variant="success" className="flex-[1.4]" disabled={!!busy} loading={busy === `accept-${a.id}`} onClick={() => answer(`accept-${a.id}`, () => api.acceptRequest(a.id), a.id)}>
                Accept
              </Button>
            </div>
          </div>
        ))}
        {!applicants.length &&
          (others.length ? (
            <p className="card px-3.5 py-3 text-[12.5px] muted">
              {others.filter((o) => o.status === 'accepted').length} accepted · {others.filter((o) => o.status !== 'accepted').length} not accepted
            </p>
          ) : (
            <p className="card px-3.5 py-3 text-[12.5px] muted">
              Nobody has asked yet. Students who are open to teams see this post in their matches.
            </p>
          ))}
        {Object.keys(done).length > 0 && (
          <p className="text-[11.5px] font-semibold muted">Your answers are saved; the students see them in Activity.</p>
        )}
      </div>
    </section>
  );
}
