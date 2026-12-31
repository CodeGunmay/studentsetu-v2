import { Link } from 'react-router-dom';
import { Package, Repeat, ShieldCheck } from 'lucide-react';
import Hero from '../components/Hero';
import Card from '../components/Card';

const features = [
  {
    title: 'Pass on items',
    description: 'Books, calculators, lab coats and more. Give them away free, barter or sell. First come, first served.',
    icon: <Package size={22} />,
    action: { label: 'How it works', to: '/how-it-works' },
  },
  {
    title: 'Swap skills',
    description: 'Teach what you know and learn what you want from another student. No money changes hands.',
    icon: <Repeat size={22} />,
    action: { label: 'How swaps work', to: '/how-it-works' },
  },
  {
    title: 'Safe by design',
    description: 'Sign in with your college email. Contact details are shared only after you accept a request.',
    icon: <ShieldCheck size={22} />,
    action: { label: 'Safety', to: '/safety' },
  },
];

const steps = [
  'Sign in with your @geu.ac.in email',
  'List an item or request a swap',
  'Meet at a public spot on campus',
];

export default function Landing() {
  return (
    <>
      <Hero
        title="Pass on items. Swap skills. Built by GEU students."
        subtitle="Give away, barter or sell your old stuff, and swap what you know for what you want to learn, with students from your own campus."
        buttonText="Join StudentSetu"
        buttonTo="/app"
        image="/site/app-home.jpg"
        imageAlt="The StudentSetu app home screen"
      />

      <p className="mx-auto max-w-6xl px-4 text-sm text-slate-500 sm:px-6">
        Preview: the app runs on demo data until launch, so nothing you post is saved or shared yet.
      </p>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-bold text-slate-900">What you can do</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <Card key={feature.title} {...feature} />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-bold text-slate-900">How it works</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 font-bold text-white">
                {index + 1}
              </span>
              <span className="font-medium text-slate-800">{step}</span>
            </li>
          ))}
        </ol>
        <Link to="/how-it-works" className="mt-6 inline-block text-sm font-semibold text-brand-700 hover:underline">
          Read the full guide →
        </Link>
      </section>
    </>
  );
}
