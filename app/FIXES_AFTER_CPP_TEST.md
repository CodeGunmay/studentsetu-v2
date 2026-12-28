# FIXES AFTER THE C++ TEST — the small things that were wrong, and what keeps them fixed

**Read this file before you change anything in `src/api/`.** Every entry below was found by running
the app against a server that speaks the C++ dialect and watching the UI get something wrong. None of
them looks like a bug from the client side alone — which is why they are written down.

A note on provenance, so nobody trusts this file more than it deserves: an earlier version of it did
not survive into this tree. What is here was re-derived today from the code and the suites that guard
it (each entry names the file, the line's comment and the assertion), not copied from a remembered
document. If you have the original, diff it against this and keep whichever is stricter.

---

## 1 · A circle's creator is `members[0]`, and the server pre-answers that row `yes`

**Symptom.** A student opened the Skills screen, proposed a three-way circle, and the Activity row
said *you are waiting for your own answer*. The circle looked unfinished to the person who had just
finished proposing it.

**The rule.** `POST /api/circles` takes one flat `members` list and reads position 0 as the creator:
that entry comes back `answer: "yes"`, everyone else `waiting`. There is no separate `createdBy` field
to set.

**The fix.** `sendCircleRequest()` puts the viewer first, whatever order the screen passed, and drops
the viewer if the screen already included them — a duplicate id at the head would be read as a second
member. `src/api/index.js`, the block commented `FIX (from the C++ test)`; the dedupe is by `String()`
because ids arrive from the wire as numbers and from the app as strings.

**Kept honest by.** `test:contract` — the stub asserts the outgoing body starts with the caller's id and
contains it once, and that `waitingForMe` is false for the creator's own row.

**Do not "clean this up"** by passing the picked members through in selection order. The UI's order is
the order the student tapped; the server's order is a role.

## 2 · An adapter used as a whole-response mapper loses its siblings

**Symptom.** `POST /api/requests/accept` answered with the request *and* `contact`, `itemTitle` and
`declinedOthers`; the app showed no contact card after a successful accept. The same thing happened to
`declinedApplicants` after closing a team, so the owner never learned that three people were let down.

**The rule.** `A.toRequest()` / `A.toTeam()` map **a row**, not an **envelope**. Handing them the whole
response body silently drops every sibling of the row.

**The fix (as actually implemented).**
- `acceptRequest` (real mode) now goes through `readAcceptReply()` in `src/api/index.js`. It accepts a
  bare Request row **or** an envelope `{ request, contact?, itemTitle?, declinedOthers?,
  declinedApplicants?, … }`. Every envelope sibling is kept next to the adapted request. A contact nested
  in the row is used first (existing behaviour); otherwise an envelope `contact` is attached to the
  **other participant** of that request, and a contact that names someone else is ignored. Values the
  server did not send stay `undefined` (unknown); it no longer returns an invented `itemTitle: null` or
  `declinedOthers: 0`. (The earlier version of this file claimed this fix already existed; it did not.)
- `closeTeam` (real mode) re-attaches `declinedApplicants`, but still uses
  `Number(data.declinedApplicants) || 0`, so a **missing** count is reported as `0`. This was not changed
  in this round; it should get the same "unknown stays undefined" treatment when Team Up reaches the
  C++ server.

**Kept honest by.**
- `test:contract` (stub transport, **not** the real C++ server): direct tests of `readAcceptReply()` with a
  bare row and with an envelope plus siblings, and `acceptRequest` end to end through the stub in both shapes.
- `test:real` (the **real** C++ server): the accept reply's contact is the other participant, and counts
  the server does not send stay unknown.

## 3 · A `400` without a `field` still has to land on an input

**Symptom.** Server-side validation messages appeared as a toast at the bottom of the sheet; the field
that caused it stayed red-free and the student retyped the same value.

**The rule.** The server *may* send `field` with a `400`; it does not have to, and some paths don't.

**The fix.** `fieldFor(message)` in `src/api/client.js:88-92` maps the wording of the known messages
onto a field name, and `throw new ApiError(message, data.field ?? fieldFor(message), …)` (`:177`)
prefers whatever the server said. This is a **fallback for red text placement, nothing more**: the
server's own `field` always wins, the guess is never presented as the server's answer, and a message
that matches nothing leaves `field: null` so the screen shows the sentence on its own.

**Kept honest by.** `test:contract`: *"a 400 whose wording names a field still gets one"* posts a bad
free-time slot through `client.js` itself and expects `field: "freeTime"`, and *"a sentence that names
nothing invents nothing"* accepts a request id that is not there and expects `field: null`.
`test:teams` checks the other half — that the field the mock reports is the field the form highlights
for the same rule.

## 4 · Two things that look like bugs and are not

- `A.toTutor()` reads `raw.listing && !raw.subject ? raw.listing : raw` on purpose, because four call
  sites share it and two of them hand it a whole envelope: `POST /api/teach` and `POST /api/teach/active`
  answer `{ "ok": true, "listing": { ... } }`, while the rows from `GET /api/tutors` (`tutors[]`) and
  `GET /api/teach/mine` (`listings[]`) are passed to it directly. Deleting the unwrap to make the mapper
  "take one shape" leaves `addTeaching` returning a tutor with no subject, which the Skills screen
  renders as a blank row instead of an error. If the envelope ever changes, unwrap at the call site.
- `GET /api/teams` returns `spots` as the **whole team size, owner included**. The client sends
  `open seats + 1` when posting, so `spots: 4, filled: 2` means two seats left. Normalising that to
  "seats still free" on one side only makes the two disagree by exactly one person.

---

## What is *not* in this file

Nothing here has been verified against a real C++ binary — see CHANGES.md §6 and §7 for what the suites
actually talk to (`scripts/fake-cpp-server.mjs` and a stubbed `fetch`, both written from the same
document). `npm run test:cpp` re-runs every layer of it in one command, including Team Up compiled both
ways; when the C++ server changes, that is the run to make pass, and any entry above that stops
matching reality should be corrected here rather than left as folklore.


## Real-server check (keep this)

`npm run test:cpp` now runs against this repo's fake server only (its own comment says so).
`npm run test:real` (`scripts/test-real-cpp.mjs`) is the check against the REAL C++ server:
42 core checks plus 9 checks that Team Up stays switched off in real mode (no `/api/teams` calls).
Run it with `server.bat` running and a fresh `studentsetu.txt` before accepting any new version.
Last result: 53 passed, 0 failed (including the accept-reply checks).

## Deadlines use one calendar: campus time (IST)

Deadlines are calendar dates in India Standard Time (UTC+05:30, no daylight saving); a deadline stays
open until 23:59:59.999 IST that day. `src/lib/campusDate.js` is the only place this is defined, and every
deadline check, label, form rule, demo date and fixture uses it. Before this, the test and the Post-a-team
form built "today" in UTC while the live check used the device's local time, so between 00:00 and 05:30
IST "today's deadline" could fail, and a deadline due tonight was labelled "Due tomorrow".
`test:teams` checks this with fixed instants around midnight (no dependence on the current clock), and
passes with the machine set to Asia/Kolkata, UTC and America/Los_Angeles.

## Team Up and account deletion on the real server

The C++ server now has the eight Team Up routes and account deletion. Real-server checks:
- `npm run test:real` – core app, Team Up switched off (53 checks)
- `npm run test:real-teams` – Team Up switched on (31 checks)
- `SETU_REAL=1 npm run test:delete` – account deletion (9 checks; `npm run test:delete` alone runs it on the demo database)
Each needs `server.bat` running with a fresh `studentsetu.txt`.

A wrong password on `/api/me/delete` (and on password change) is a **400 with the field**, never a 401: in this API a
401 means "your login is gone", so the app would log the student out for a typo. Keep it that way.
Logging out skips the server call when no login is left (right after deleting the account).
