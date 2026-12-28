import { useEffect, useState } from 'react';
import { Ban, Flag, ShieldCheck, Sparkles, GraduationCap, BadgeCheck } from 'lucide-react';
import api from '../api';
import { useAsync } from '../lib/hooks';
import { useApp } from '../context/AppContext';
import { contentKinds } from '../lib/format';
import Avatar from './Avatar';
import Button from './Button';
import BottomSheet from './BottomSheet';
import Rating from './Stars';
import ReportSheet from './ReportSheet';
import { SkillChips } from './Cards';

/**
 * A student's profile sheet: who they are, and the two things you are allowed to do
 * about a person — report them, or stop seeing them.
 *
 * The block button is a confirm step, never a single tap, because "block" is trivially
 * mis-tapped in a list and silently destructive: the other person's listings, tutor
 * listings, teams and requests vanish from your campus. Restoring it is one tap on the
 * row in Profile → Blocked students, and this sheet says so, in the sentence that
 * appears after you do it.
 */
export default function PersonSheet({ open, onClose, studentId }) {
  const { toast } = useApp();
  const [report, setReport] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);

  // Deliberately not keyed on `version`: this is a snapshot of somebody else's public
  // card, taken when the sheet opens. Nothing in this app edits another student's
  // profile while you are looking at it, and re-running on every local mutation would
  // restart the fetch mid-animation — which is how the sheet ends up stuck on
  // "Loading…" with no name to put in the toast.
  const state = useAsync(() => (open && studentId ? api.getStudent(studentId) : Promise.resolve(null)), [
    open,
    studentId,
  ]);
  const person = state.data;

  useEffect(() => {
    if (!open) {
      setConfirming(false);
      setReport(false);
      setBusy(false);
      setBlocked(false);
    }
  }, [open]);

  const doBlock = async () => {
    setBusy(true);
    try {
      await api.blockStudent(studentId);
      setBlocked(true);
      setConfirming(false);
      onClose?.();
      toast(`Blocked ${person?.name || 'them'} — their ${contentKinds(api)} and requests are hidden from you`, 'success');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const doUnblock = async () => {
    setBusy(true);
    try {
      await api.unblockStudent(studentId);
      setBlocked(false);
      toast(`${person?.name || 'They'} are back in your campus`, 'success');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <BottomSheet
        open={open && !report}
        onClose={onClose}
        title={confirming ? 'Block this student?' : person?.name || 'Student'}
        subtitle={confirming ? 'One tap to undo it, in Profile' : person ? `${person.branch} · ${person.yearLabel}` : ''}
        footer={
          confirming ? (
            <div className="flex gap-2">
              <Button full variant="outline" disabled={busy} onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button full variant="danger" icon={Ban} loading={busy} disabled={busy} onClick={doBlock}>
                Block
              </Button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Button full variant="outline" icon={Flag} onClick={() => setReport(true)}>
                Report
              </Button>
              {blocked ? (
                <Button full variant="soft" icon={ShieldCheck} loading={busy} disabled={busy} onClick={doUnblock}>
                  Unblock
                </Button>
              ) : (
                <Button full variant="soft" icon={Ban} onClick={() => setConfirming(true)}>
                  Block student
                </Button>
              )}
            </div>
          )
        }
      >
        {confirming ? (
          <div className="pb-5 space-y-2.5">
            <p className="text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-300">
              You will stop seeing <b>{person?.name}</b>’s {contentKinds(api)}, and they cannot send you
              requests. Nothing is deleted, and nobody is told.
            </p>
            <p className="text-[12.5px] muted">
              Change your mind in Profile → Blocked students → Unblock. Reports are separate: blocking does not file
              one.
            </p>
          </div>
        ) : person ? (
          <div className="pb-5 space-y-3.5">
            <div className="flex items-center gap-3">
              <Avatar name={person.name} color={person.color} size="lg" ring={false} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {person.name}
                  {person.verified && <BadgeCheck size={13} className="shrink-0 text-brand-500" />}
                </p>
                <p className="mt-0.5 text-[12px] muted">
                  <GraduationCap size={11} className="mr-1 inline" />
                  {person.branch} · {person.yearLabel}
                </p>
                {api.FEATURE_RATINGS && (
                <div className="mt-1">
                  <Rating rating={person.rating} count={person.ratingCount} />
                </div>
              )}
              </div>
            </div>

            <div>
              <p className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide muted">
                <Sparkles size={12} /> Can teach
              </p>
              <SkillChips skills={person.teaches} />
            </div>
            {person.wants?.length ? (
              <div>
                <p className="text-[11.5px] font-bold uppercase tracking-wide muted">Want to learn</p>
                <SkillChips skills={person.wants} />
              </div>
            ) : null}

            <p className="text-[12px] leading-snug muted">
              Their email stays private. It unlocks for both of you only when one of you accepts a request.
            </p>
          </div>
        ) : (
          <p className="pb-5 text-[13px] muted">{state.loading ? 'Loading…' : 'That profile could not be loaded.'}</p>
        )}
      </BottomSheet>

      <ReportSheet
        open={report}
        onClose={() => setReport(false)}
        targetType="person"
        targetId={studentId}
        targetLabel={person ? `${person.name}’s profile` : 'this student'}
      />
    </>
  );
}
