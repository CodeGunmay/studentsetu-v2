/**
 * Trust-and-safety form rules — consent, reports and blocks — in one place, used by
 * the screens AND by the mock API, so a draft that passes the sheet also passes the
 * "server". Same shape as src/lib/teamForm.js on purpose: validation returns a
 * field -> sentence map, so a screen puts the error under the right control.
 *
 * These are the rules the app can enforce today. The *text* of the policies is not
 * here: the screens carry "[Final text to be added]" until the words are written.
 */

/** Bumped whenever the consent wording changes; stored on the user as consentVersion. */
export const CONSENT_VERSION = '2026-12-v2';

export const CONSENT_FIELDS = ['ageConfirmedAt', 'consentAt', 'consentVersion'];

/** The two required ticks. `key` is the form field, so an error lands under the right box. */
export const CONSENT_TICKS = [
  { key: 'consentAge', label: 'I am 18 or older' },
  { key: 'consentPolicy', label: 'I agree to the privacy policy and terms' },
];

/** What the panel tells a student before they tick anything. Short, and true of the mock. */
export const COLLECTED = [
  'Your name and college email',
  'Your WhatsApp number, if you add one',
  'Your branch and year',
  'The skills you teach and want to learn',
  'When you are free',
  'Your listings (with any photos and the pickup spot), tutor listings and requests',
  'Your semester, section and Team Up choices, if you add them',
];

export const ALSO_TRUE = [
  'Contact details are shared only after a request is accepted, a circle is agreed, or you join the same team',
  'You can delete your account any time — your WhatsApp number and listing photos are deleted with it',
];

/**
 * Report reasons. `sla` is the review promise shown after a report is filed — the
 * number is a product decision, not a legal one, and every reason is reviewed.
 * "Selling exam papers, assignments or practical files" is its own reason because it
 * needs a different action from the moderator than a rude comment does.
 */
export const REPORT_REASONS = [
  { value: 'scam', label: 'Scam or fraud', hint: 'Money or goods taken, nothing delivered' },
  { value: 'harassment', label: 'Harassment', hint: 'Threats, bullying, repeated unwanted contact' },
  { value: 'inappropriate', label: 'Inappropriate content', hint: 'Obscene, hateful or unsafe material' },
  { value: 'impersonation', label: 'Impersonation', hint: 'Somebody pretending to be you or another student' },
  { value: 'exam-material', label: 'Selling exam papers, assignments or practical files', hint: 'Academic misconduct' },
  { value: 'other', label: 'Other', hint: 'Tell us what happened' },
];

/** What a report can be filed against. Mirrors the four places the action appears. */
export const REPORT_TARGETS = {
  item: 'this listing',
  teach: 'this tutor listing',
  team: 'this team',
  person: 'this student',
};

export const REPORT_LIMITS = { note: 300 };

export const REPORT_CONFIRM = 'Thanks — we review every report within 24 hours.';

const filled = (value) => String(value ?? '').trim();

/** A reason is required; "Other" additionally needs the note to be worth reading. */
export function validateReport(draft = {}) {
  const errors = {};
  const reason = filled(draft.reason);
  const note = filled(draft.note);

  if (!reason) errors.reason = 'Pick a reason so we know what to look at';
  else if (!REPORT_REASONS.some((r) => r.value === reason)) errors.reason = 'That reason is not on the list';

  if (note.length > REPORT_LIMITS.note) errors.note = `Keep the note under ${REPORT_LIMITS.note} characters`;
  if (reason === 'other' && !note) errors.note = 'With “Other”, tell us what happened';

  return errors;
}

/** The note is stored trimmed and hard-capped, so a long paste cannot reach the row. */
export function cleanReportDraft(draft = {}) {
  const note = filled(draft.note).slice(0, REPORT_LIMITS.note);
  return { reason: filled(draft.reason), note };
}

/** Both ticks, or registration does not proceed. */
export function validateConsent(draft = {}) {
  const errors = {};
  if (!draft.consentAge) errors.consentAge = 'You must confirm you are 18 or older';
  if (!draft.consentPolicy) errors.consentPolicy = 'Please agree to the privacy policy and terms';
  return errors;
}

export const consentReady = (draft = {}) => Object.keys(validateConsent(draft)).length === 0;

/**
 * A block is per-student and has no list limit on purpose: if a student needs to
 * block three people in a week, the app must not be the thing that stops them.
 * The id is validated, never guessed, so a stale screen cannot block a stranger.
 */
export function validateStudentId(id) {
  const value = filled(id);
  if (!value) return { id: '', error: 'No student selected' };
  return { id: value, error: '' };
}
