import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Mail, ShieldCheck, Smartphone } from 'lucide-react';
import api, { DEMO_HINTS } from '../../api';
import { useApp } from '../../context/AppContext';
import Button from '../../ui/Button';
import { Field } from '../../ui/Inputs';
import { TopBar } from '../../ui/Chrome';

export default function Verify({ email = '', isNew = false, devCode = '' } = {}) {
  const { goBack, replaceTop, signIn, toast } = useApp();
  const mail = email.trim().toLowerCase();
  const [code, setCode] = useState(DEMO_HINTS && devCode ? String(devCode) : '');
  const [error, setError] = useState('');
  const [field, setField] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(60);
  const input = useRef(null);

  useEffect(() => {
    if (!cooldown) return undefined;
    const id = setInterval(() => setCooldown((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  useEffect(() => {
    input.current?.focus?.();
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setField('');
    setBusy(true);
    try {
      const result = await api.verifyCode(mail, code);
      if (result.isNew || result.newUser) {
        replaceTop('register', { email: mail });
        toast('Email verified — finish your profile', 'success');
        return;
      }
      await signIn(result);
      toast(`Welcome back, ${result.user?.name || 'to StudentSetu'}`, 'success');
    } catch (err) {
      setError(err.message);
      setField(err.field || '');
      setBusy(false);
    }
  };

  const resend = async () => {
    if (cooldown > 0 || busy) return;
    setError('');
    setField('');
    try {
      const result = await api.requestCode(mail);
      setCooldown(60);
      if (result.devCode) setCode(String(result.devCode));
      toast(result.message || 'A fresh code is on its way', 'success');
    } catch (err) {
      setError(err.message);
      setField(err.field || '');
    }
  };

  return (
    <div className="flex h-full flex-col bg-canvas dark:bg-slate-950">
      <TopBar title="Confirm your email" subtitle={isNew ? 'One code, then your profile details' : "One code, then you're in"} onBack={goBack} right={<span />} />

      <div className="no-bar flex-1 overflow-y-auto px-4 pb-8 pt-3">
        {error && field !== 'code' && (
          <div
            role="alert"
            className="mb-4 rounded-2xl bg-rose-50 px-4 py-3 text-[13px] font-semibold text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/25"
          >
            {error}
          </div>
        )}

        <div className="card p-4">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
            <Mail size={19} />
          </span>
          <h2 className="mt-3 text-[16px] font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white">
            We sent a code to {mail || 'your college email'}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed muted">
            It is valid once. {isNew ? 'Once confirmed, we will ask for your name, branch and year.' : "Once confirmed, you're signed in."}
          </p>
        </div>

        <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
          <Field
            label="6-digit code"
            htmlFor="verify-code"
            error={field === 'code' ? error : ''}
            hint={DEMO_HINTS && devCode ? `Demo code: ${devCode}` : undefined}
          >
            <input
              id="verify-code"
              ref={input}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="••••••"
              aria-invalid={field === 'code'}
              className={`field font-mono text-[18px] tracking-[0.4em] ${field === 'code' ? 'field-error' : ''}`}
            />
          </Field>

          <Button type="submit" full size="lg" loading={busy} icon={busy ? undefined : ArrowRight} disabled={code.length !== 6}>
            Confirm and continue
          </Button>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={resend}
              disabled={cooldown > 0}
              aria-label="Resend code"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-bold text-brand-600 transition active:scale-95 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-60 dark:text-brand-300 dark:hover:bg-brand-500/10"
            >
              <Smartphone size={13} /> {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
            </button>
            <span className="text-[11.5px] muted">Not in your inbox? Check spam, then resend.</span>
          </div>
        </form>

        <div className="mt-6 rounded-2xl bg-white p-3.5 text-[12.5px] leading-relaxed muted shadow-card dark:bg-slate-900">
          <span className="mb-1 flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
            <ShieldCheck size={14} className="text-emerald-500" /> Why the code
          </span>
          A verified @geu.ac.in address is what keeps this campus-only. The code is the only proof we ask for, and we never keep it after
          you confirm.
        </div>

        <p className="mt-6 text-center text-[13px] muted">
          Wrong address?{' '}
          <button type="button" onClick={goBack} className="inline-flex min-h-11 items-center px-1 font-bold text-brand-600 underline-offset-2 hover:underline dark:text-brand-300">
            Change email
          </button>
        </p>
      </div>
    </div>
  );
}
