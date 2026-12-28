/**
 * Team Up form rules — one place, used by the Post-a-team screen and by the mock
 * API, so a draft that passes the form also passes the "server".
 *
 * The rules mirror docs/DATABASE.md (teams): title and skills are always required, and each type
 * adds its own. Errors are keyed by field name so the form can put them under the
 * right input, exactly like the existing forms.
 */
import { parseSlot, toSemester, uniqSkills } from '../api/logic.js';
import { campusDate, endOfCampusDay } from './campusDate.js';

export const TEAM_TYPE_OPTIONS = [
  { value: 'hackathon', label: 'Hackathon', hint: 'Build something for an event' },
  { value: 'pbl', label: 'Project', hint: 'Problem-based learning team' },
  { value: 'study', label: 'Study group', hint: 'Revise together, weekly' },
];

export const TEAM_LIMITS = { title: 80, description: 300, skills: 6, note: 200 };

const filled = (value) => String(value ?? '').trim();

/**
 * @returns {{[field:string]: string}} field -> error sentence (empty = valid)
 */
export function validateTeamDraft(draft = {}, { now = Date.now() } = {}) {
  const errors = {};
  const type = filled(draft.type);
  const title = filled(draft.title);

  if (!title) errors.title = 'Give the team a title';
  else if (title.length > TEAM_LIMITS.title) errors.title = `Keep the title under ${TEAM_LIMITS.title} characters`;

  const description = filled(draft.description);
  if (description.length > TEAM_LIMITS.description) errors.description = `Keep the description under ${TEAM_LIMITS.description} characters`;

  const skills = (Array.isArray(draft.skills) ? draft.skills : []).map(filled).filter(Boolean);
  if (!skills.length) errors.skills = 'Add at least one skill you need';
  else if (skills.length > TEAM_LIMITS.skills) errors.skills = `Up to ${TEAM_LIMITS.skills} skills`;

  const spots = Number(draft.spots);
  if (!draft.spots && draft.spots !== 0) errors.spots = 'How many people do you need?';
  else if (!Number.isInteger(spots) || spots < 1 || spots > 10) errors.spots = 'Pick 1 to 10 open spots';

  if (!TEAM_TYPE_OPTIONS.some((o) => o.value === type)) errors.type = 'Pick what kind of team this is';

  if (type === 'hackathon') {
    const deadline = filled(draft.deadline).slice(0, 10);
    if (!deadline) errors.deadline = 'A hackathon post needs a deadline';
    else {
      const due = endOfCampusDay(deadline);
      if (!Number.isFinite(due)) errors.deadline = 'That date is not readable';
      else if (deadline < campusDate(now)) errors.deadline = 'The deadline must be today or later';
    }
  }

  if (type === 'pbl') {
    const semester = toSemester(draft.semester);
    if (semester === null) errors.semester = 'Which semester? 1 to 10';
    if (!filled(draft.section)) errors.section = 'Which section? e.g. ML-2';
    else if (filled(draft.section).length > 12) errors.section = 'Keep the section short (e.g. ML-2)';
  }

  if (type === 'study') {
    if (filled(draft.subject).length < 2) errors.subject = 'What subject are you revising?';
    const window = parseSlot(draft.timeWindow);
    if (!window) errors.timeWindow = 'Use the free-time format, e.g. Thu 17:00-19:00';
  }

  return errors;
}

/** A draft that is valid, ready to POST. */
export function cleanTeamDraft(draft = {}) {
  const type = filled(draft.type);
  return {
    type,
    title: filled(draft.title).slice(0, TEAM_LIMITS.title),
    description: filled(draft.description).slice(0, TEAM_LIMITS.description),
    // deduped the same way the mock server does it, so both paths send one list
    skills: uniqSkills((Array.isArray(draft.skills) ? draft.skills : []).map(filled).filter(Boolean)).slice(0, TEAM_LIMITS.skills),
    spots: Number(draft.spots) || 0,
    deadline: type === 'hackathon' ? filled(draft.deadline).slice(0, 10) : '',
    event: type === 'hackathon' ? filled(draft.event) : '',
    semester: type === 'pbl' ? toSemester(draft.semester) : null,
    section: type === 'pbl' ? filled(draft.section) : '',
    subject: type === 'study' ? filled(draft.subject) : '',
    timeWindow: type === 'study' ? filled(draft.timeWindow) : '',
  };
}

/** The note on an application is optional, and short. */
export function validateApplyNote(note) {
  const text = filled(note);
  if (text.length > TEAM_LIMITS.note) return { note: `Keep your note under ${TEAM_LIMITS.note} characters` };
  return {};
}
