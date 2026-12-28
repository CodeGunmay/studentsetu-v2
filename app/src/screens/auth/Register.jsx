import { useState } from 'react';
import { AlertCircle, FileText, GraduationCap, ShieldCheck, Users } from 'lucide-react';
import api from '../../api';
import { ALSO_TRUE, COLLECTED, CONSENT_TICKS, validateConsent } from '../../lib/trustForm';
import { useApp } from '../../context/AppContext';
import { TopBar } from '../../ui/Chrome';
import Button from '../../ui/Button';
import { Checkbox, Field, SelectInput } from '../../ui/Inputs';

const BRANCHES = ['CSE', 'IT', 'ECE', 'ME', 'CE', 'Other'];
const YEARS = ['1', '2', '3', '4', '5', '6'];

export default function Register({ email = '' } = {}) {
  const { goBack, replaceTop, signIn, push, toast } = useApp();
  const mail = email.trim().toLowerCase();
  const [form, setForm] = useState({ name: '', branch: '', year: '', consentAge: false, consentPolicy: false });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const consentGiven = !!form.consentAge && !!form.consentPolicy;

  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  if (!mail) {
    return (
      <div className="flex h-full flex-col bg-canvas dark:bg-slate-950">
        <TopBar title="Create your profile" subtitle="Your email is verified" onBack={goBack} right={<span />} />
        <div className="px-4 pt-4">
          <div className="card p-4">
            <p className="text-[14px] font-semibold leading-relaxed text-slate-800 dark:text-slate-100">Verify your college email first.</p>
            <p className="mt-1 text-[13px] leading-relaxed muted">We only create the profile after the emailed code checks out.</p>
            <Button className="mt-4" full onClick={() => replaceTop('login')}>
              Go to sign in
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Tell us your name';
    if (!form.branch) next.branch = 'Pick your branch';
    if (!form.year) next.year = 'Pick your year';
    Object.assign(next, validateConsent(form));
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    try {
      const result = await api.completeRegistration(mail, {
        name: form.name.trim(),
        branch: form.branch,
        year: Number(form.year),
        consentAge: form.consentAge,
        consentPolicy: form.consentPolicy,
      });
      await signIn(result);
      toast(`Welcome to StudentSetu, ${result.user?.name || form.name.trim()}`, 'success');
    } catch (err) {
      setErrors({ [err.field || 'form']: err.message });
      if (!err.field) toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-canvas dark:bg-slate-950">
      <TopBar title="Create your profile" subtitle="Your email is verified" onBack={goBack} right={<span />} />

      <div className="no-bar flex-1 overflow-y-auto px-4 pb-8 pt-3">
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-[13px] font-semibold text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-200 dark:ring-emerald-500/25">
            Verified email: {mail}
          </div>

          <Field label="Full name" htmlFor="reg-name" error={errors.name}>
            <input
              id="reg-name"
              value={form.name}
              onChange={(e) => set('name')(e.target.value)}
              placeholder="Gunmay Sharma"
              autoComplete="name"
              className={`field ${errors.name ? 'field-error' : ''}`}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Branch" htmlFor="reg-branch" error={errors.branch}>
              <SelectInput id="reg-branch" value={form.branch} onChange={set('branch')} options={BRANCHES} placeholder="Select" error={errors.branch} />
            </Field>
            <Field label="Year" htmlFor="reg-year" error={errors.year}>
              <SelectInput id="reg-year" value={form.year} onChange={set('year')} options={YEARS} placeholder="Select" error={errors.year} />
            </Field>
          </div>

          <div className="card space-y-3 p-4 pt-3.5" data-testid="consent-panel">
            <div>
              <p className="flex items-center gap-1.5 text-[13px] font-extrabold tracking-tight text-slate-900 dark:text-white">
                <ShieldCheck size={14} className="text-brand-500" /> What we collect and why
              </p>
              <ul className="mt-1.5 space-y-1">
                {COLLECTED.map((line) => (
                  <li key={line} className="flex gap-2 text-[12.5px] leading-snug muted">
                    <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-slate-400" />
                    {line}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[12.5px] leading-snug text-slate-700 dark:text-slate-300">
                {ALSO_TRUE[0]}. {ALSO_TRUE[1]}.
              </p>
              <button
                type="button"
                onClick={() => push('legal', { doc: 'privacy' })}
                className="mt-2 flex min-h-11 items-center gap-1.5 text-[13px] font-bold text-brand-700 underline decoration-brand-300 underline-offset-2 active:scale-95 dark:text-brand-300"
              >
                <FileText size={13} /> Read the privacy policy
              </button>
            </div>

            <div className="space-y-2 border-t hairline pt-3">
              <Checkbox
                id="reg-consent-age"
                name={CONSENT_TICKS[0].label}
                checked={form.consentAge}
                onChange={(on) => set('consentAge')(on)}
                label={CONSENT_TICKS[0].label}
                error={errors.consentAge}
              />
              <Checkbox
                id="reg-consent-policy"
                name={CONSENT_TICKS[1].label}
                checked={form.consentPolicy}
                onChange={(on) => set('consentPolicy')(on)}
                label={CONSENT_TICKS[1].label}
                error={errors.consentPolicy}
              />
            </div>

            {!consentGiven && (
              <p className="flex items-start gap-1.5 text-[12px] font-semibold leading-snug text-slate-500 dark:text-slate-400">
                <AlertCircle size={12} className="mt-px shrink-0" /> Tick both to continue — we cannot create the account without them.
              </p>
            )}
          </div>

          <Button type="submit" full size="lg" loading={busy} disabled={!consentGiven || busy} icon={Users}>
            Join StudentSetu
          </Button>
          <p className="flex items-center justify-center gap-1.5 pt-1 text-[12px] muted">
            <GraduationCap size={13} /> StudentSetu is limited to Graphic Era students.
          </p>
        </form>
      </div>
    </div>
  );
}
