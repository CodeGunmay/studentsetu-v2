import { useState } from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import api from '../../api';
import { useApp } from '../../context/AppContext';
import Button from '../../ui/Button';
import Logo from '../../ui/Logo';
import { Field } from '../../ui/Inputs';

export default function Login() {
  const { push, toast } = useApp();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setFormError('');
    const mail = email.trim().toLowerCase();
    if (!mail) {
      setError('Enter your college email');
      return;
    }
    if (!mail.endsWith('@geu.ac.in')) {
      setError('College emails must end with @geu.ac.in');
      return;
    }
    setBusy(true);
    try {
      const result = await api.requestCode(mail);
      push('verify', { email: mail, isNew: result.isNew, devCode: result.devCode || '' });
      toast(result.message || 'We sent a 6-digit code to your college email.', 'success');
    } catch (err) {
      if (err.field === 'email') setError(err.message);
      else setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-brand-600">
      <div className="absolute -left-20 -top-16 h-64 w-64 rounded-full bg-brand-400/40 blur-2xl" />
      <div className="absolute -bottom-28 -right-12 h-72 w-72 rounded-full bg-accent-500/25 blur-3xl" />

      <div className="relative px-6 pt-[max(1.75rem,env(safe-area-inset-top))] text-white">
        <Logo size={22} tone="light" />
        <h1 className="mt-7 text-[27px] font-extrabold leading-tight tracking-tight">Welcome back.</h1>
        <p className="mt-1.5 text-[14px] text-white/75">Enter your college email and we will send a sign-in code.</p>
      </div>

      <div className="relative mt-7 flex-1 overflow-y-auto rounded-t-[30px] bg-canvas px-5 pb-6 pt-6 dark:bg-slate-950">
        {formError && (
          <div className="mb-4 rounded-2xl bg-rose-50 px-4 py-3 text-[13px] font-semibold text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/25">
            {formError}
          </div>
        )}

        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="College email" htmlFor="login-email" error={error}>
            <input
              id="login-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@geu.ac.in"
              aria-invalid={!!error}
              className={`field ${error ? 'field-error' : ''}`}
            />
          </Field>

          <Button type="submit" full size="lg" loading={busy} icon={busy ? undefined : ArrowRight}>
            Send code
          </Button>
        </form>

        <div className="mt-6 rounded-2xl bg-white p-3.5 text-[12.5px] leading-relaxed muted shadow-card dark:bg-slate-900">
          <span className="mb-1 flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
            <ShieldCheck size={14} className="text-emerald-500" /> Privacy on StudentSetu
          </span>
          Sign-in is by emailed code only. Your email stays hidden until you accept a request, and the app shows a verified badge only when
          the server actually says so.
        </div>
      </div>
    </div>
  );
}
