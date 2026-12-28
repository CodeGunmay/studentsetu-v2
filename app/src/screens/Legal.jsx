import { AlertCircle, Clock, Mail, UserRound } from 'lucide-react';
import api from '../api';
import { useApp } from '../context/AppContext';
import { SectionHeader, TopBar } from '../ui/Chrome';
import Button from '../ui/Button';

/**
 * Legal and help: the four text pages, as a screen each.
 *
 * There is deliberately no legal text in here. Every section carries the string
 * "[Final text to be added]" until the words are written, because a plausible-sounding
 * placeholder in a privacy policy is worse than an empty one — it reads as finished, it
 * gets shipped, and then it is the sentence a complaint is built on. The structure is
 * real (these are the sections a campus app needs), the content is a hole you can see.
 *
 * Grievance officer is the one page with a different shape: the IT Rules require a
 * *named* human with a working contact in the app and on the site, with acknowledgement
 * inside 24 hours. The fields are here so nobody "forgets to add" the row later; they are
 * blank placeholders, and the app must not be installable for real until they are not.
 */

const PLACEHOLDER = '[Final text to be added]';

/** WhatsApp and photo sentences that are true today, printed under the matching privacy headings. */
const EXTRA_LINES = {
  'What we collect when you sign up':
    'If you add one, we also store your WhatsApp number. Photos you add to a listing are stored with it and shown to logged-in students with that listing.',
  'Who can see your contact details':
    'Your WhatsApp number is shown only to a student whose request you accept, or who accepts yours — never on your profile, listings or cards.',
  'How long we keep it, and how to delete it':
    'Deleting a listing deletes its photos. Deleting your account deletes your WhatsApp number and listing photos with everything else.',
};

const DOCS = {
  privacy: {
    title: 'Privacy policy',
    subtitle: 'What StudentSetu collects, and what it never does',
    sections: [
      'What we collect when you sign up',
      'Who can see your contact details',
      'Reports and blocks: what we keep when you use them',
      'Where your data lives, and who can read it',
      'How long we keep it, and how to delete it',
      'Your rights, and how to exercise them',
      'Changes to this policy',
    ],
  },
  terms: {
    title: 'Terms of use',
    subtitle: 'The rules for trading time and things on campus',
    sections: [
      'Who may use StudentSetu',
      'Listings, requests and what happens when you agree to meet',
      'Payment for tutoring is between you two',
      'What is not allowed on the platform',
      'Suspension and account deletion',
      'Liability, and who is responsible for what',
    ],
  },
  community: {
    title: 'Community rules',
    subtitle: 'One campus, so behaviour has consequences',
    sections: [
      'Be a person, not a listing',
      'No exam papers, assignments or practical files',
      'No contact-detail fishing before a request is accepted',
      'Selling, scamming and fake availability',
      'How reports are handled, and when a name is published',
      'Appealing a moderation decision',
    ],
  },
};

export default function Legal({ doc = 'privacy' }) {
  const { goBack, push } = useApp();
  const isGrievance = doc === 'grievance';
  const meta = DOCS[doc] || DOCS.privacy;

  return (
    <div className="flex h-full flex-col bg-canvas dark:bg-slate-950">
      <TopBar
        title={isGrievance ? 'Grievance officer' : meta.title}
        subtitle={isGrievance ? 'The human who handles complaints' : meta.subtitle}
        onBack={goBack}
        right={<span />}
      />

      <div className="no-bar flex-1 overflow-y-auto px-4 pb-10 pt-3">
        {isGrievance ? (
          <div className="space-y-4">
            <div className="card space-y-3 p-4">
              <OfficerRow icon={UserRound} label="Name" value="[Name]" />
              <OfficerRow icon={Mail} label="Email" value="[Email]" />
              <OfficerRow icon={Clock} label="Hours" value="[Hours]" />
              <p className="border-t hairline pt-3 text-[13.5px] font-semibold leading-snug text-slate-800 dark:text-slate-200">
                We acknowledge complaints within 24 hours.
              </p>
            </div>

            <div className="flex items-start gap-2 rounded-2xl bg-amber-50 p-3.5 ring-1 ring-amber-100 dark:bg-amber-500/10 dark:ring-amber-500/20">
              <AlertCircle size={15} className="mt-px shrink-0 text-amber-600 dark:text-amber-400" />
              <p className="text-[12.5px] leading-snug text-amber-900 dark:text-amber-200">
                These three lines are placeholders on purpose. This build cannot be published until a real
                officer, a working address and real hours are in here — a complaint with nowhere to go is worse
                than no button at all.
              </p>
            </div>

            <div>
              <SectionHeader title="What happens when you complain" />
              <div className="card p-4">
                <p className="text-[13px] leading-relaxed muted">{PLACEHOLDER}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            {meta.sections
              .filter((heading) => api.FEATURE_TUTORS || heading !== 'Payment for tutoring is between you two')
              .map((heading) => (
              <section key={heading} className="card p-4">
                <h2 className="text-[14.5px] font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {heading}
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed muted">{PLACEHOLDER}</p>
                {doc === 'privacy' && EXTRA_LINES[heading] && (
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">{EXTRA_LINES[heading]}</p>
                )}
              </section>
            ))}

            <div className="flex items-start gap-2 rounded-2xl bg-slate-100 p-3.5 dark:bg-slate-800/60">
              <AlertCircle size={15} className="mt-px shrink-0 text-slate-500" />
              <p className="text-[12.5px] leading-snug muted">
                Nothing below these headings is written yet. This page is the shape of the document, not the
                document.
              </p>
            </div>
          </div>
        )}

        {doc === 'privacy' && (
          <div className="mt-5">
            <SectionHeader title="The short version, from the sign-up screen" />
            <div className="card space-y-2 p-4">
              {[
                'Your name, college email, branch, year, skills, free time, listings (with photos and pickup spot) and requests',
                'Contact details are shared only after a request is accepted',
                'An optional WhatsApp number is stored, and shown only after an accepted request — deleting your account deletes it',
                'You can delete your account any time',
              ].map((line) => (
                <p key={line} className="flex gap-2 text-[13px] leading-snug text-slate-700 dark:text-slate-300">
                  <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                  {line}
                </p>
              ))}
              <Button
                className="mt-1"
                variant="soft"
                size="sm"
                onClick={() => push('legal', { doc: 'grievance' })}
              >
                Talk to the grievance officer
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function OfficerRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        <Icon size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11.5px] font-bold uppercase tracking-wide muted">{label}</p>
        <p className="truncate text-[14px] font-bold text-slate-900 dark:text-white">{value}</p>
      </div>
    </div>
  );
}
