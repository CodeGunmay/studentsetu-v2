import { useEffect, useState } from 'react';
import { Flag, ShieldAlert } from 'lucide-react';
import api from '../api';
import { REPORT_CONFIRM, REPORT_LIMITS, REPORT_REASONS, REPORT_TARGETS, validateReport } from '../lib/trustForm';
import { useApp } from '../context/AppContext';
import Button from './Button';
import BottomSheet from './BottomSheet';
import { Field, PickRow } from './Inputs';

/**
 * The report sheet: one reason, an optional note, one confirmation.
 *
 * It is the same component on every surface — item detail, tutor listing, team detail
 * and a student's profile — because a report is the same act wherever you are standing
 * when you decide to make one. What differs is only `targetType` / `targetId`, and the
 * screen never builds the payload shape itself: that lives here, next to the rules.
 *
 * The note cap is a character count, not a truncation: `maxLength` stops the keystroke,
 * and validateReport re-checks it, so a pasted 4,000-character wall meets the same rule
 * as a typed one. The reason is required because a queue of reasonless reports cannot be
 * triaged, and 24 hours is a promise this app can actually keep.
 */
export default function ReportSheet({ open, onClose, targetType = 'item', targetId = null, targetLabel = '' }) {
  const { toast } = useApp();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});

  // every time the sheet opens it is a new report: no half-written note from the last one
  useEffect(() => {
    if (open) {
      setReason('');
      setNote('');
      setErrors({});
      setBusy(false);
    }
  }, [open]);

  const what = targetLabel || REPORT_TARGETS[targetType] || 'this';
  const remaining = REPORT_LIMITS.note - note.length;

  const send = async () => {
    const found = validateReport({ reason, note });
    if (Object.keys(found).length) {
      setErrors(found);
      return;
    }
    setBusy(true);
    try {
      await api.reportContent({ targetType, targetId, reason, note });
      onClose?.();
      toast(REPORT_CONFIRM, 'success');
    } catch (err) {
      // a real error (not a validation one) still belongs under something, so an
      // un-fielded failure rides on the reason list rather than vanishing into a toast
      if (err.field) setErrors({ [err.field]: err.message });
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={`Report ${what}`}
      subtitle="A person on this campus reads every report"
      footer={
        <Button full size="lg" variant="danger" loading={busy} disabled={busy} icon={Flag} onClick={send}>
          Send report
        </Button>
      }
    >
      <div className="space-y-2.5 pb-5">
        <div className="flex items-start gap-2 rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-100 dark:bg-amber-500/10 dark:ring-amber-500/20">
          <ShieldAlert size={15} className="mt-px shrink-0 text-amber-600 dark:text-amber-400" />
          <p className="text-[12.5px] leading-snug text-amber-900 dark:text-amber-200">
            Reporting is not a block. If somebody is bothering you, block them too — it hides their listings,
            teams and requests from you straight away.
          </p>
        </div>

        <p className="pt-1 text-[11.5px] font-bold uppercase tracking-wide muted">What is wrong with it?</p>
        {REPORT_REASONS.map((r) => (
          <PickRow
            key={r.value}
            title={r.label}
            subtitle={r.hint}
            selected={reason === r.value}
            onClick={() => {
              setReason(r.value);
              setErrors((e) => ({ ...e, reason: undefined }));
            }}
          />
        ))}
        {errors.reason && <p className="text-[12px] font-semibold text-rose-600 dark:text-rose-400">{errors.reason}</p>}

        <div className="pt-1">
          <Field
            label="Anything else we should read?"
            htmlFor="report-note"
            error={errors.note}
            hint={`${remaining} character${remaining === 1 ? '' : 's'} left · required for “Other”`}
          >
            <textarea
              id="report-note"
              rows={3}
              value={note}
              maxLength={REPORT_LIMITS.note}
              onChange={(e) => {
                setNote(e.target.value);
                setErrors((x) => ({ ...x, note: undefined }));
              }}
              placeholder="What happened, in your words. Screenshots help, but you cannot attach them yet."
              className={`field resize-none ${errors.note ? 'field-error' : ''}`}
            />
          </Field>
        </div>
      </div>
    </BottomSheet>
  );
}
