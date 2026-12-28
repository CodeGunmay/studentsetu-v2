# StudentSetu communication drafts

These are writing templates, not live delivery systems. Do not send them automatically yet.
All personal fields are placeholders. No credentials or student data belong here.

- D1: `email-templates.json` lists subjects and the eight plain-text/HTML pairs in `emails/`.
- D2: five help articles are in `app/src/content/help.js` and shown in Profile → Help and safety.
- D3: ten campus safety tips are in the same app content file and Help screen.
- D4: `moderator-replies.json` has six report categories with four replies each.
- D5: `push-notifications.json` has six event messages with titles up to 40 characters and bodies up to 90.

Run `node docs/communications/check.mjs` from the repository root to check the draft files.

## Review before delivery

- Choose a working [support email]. The account-deletion web URL is [to be decided].
- Sign-in is intended to use a college email ending in @geu.ac.in and a six-digit code.
  The [10]-minute expiry must match the server configuration; its confirmed value is [to be decided].
- The app signs in by emailed code only; there are no passwords. Real code emails start with the Accounts milestone (Supabase Auth).
- Do not replace current sign-in behaviour by editing email text alone. Complete the Accounts milestone first.
- Account-deletion copy follows the design in docs/LEGAL-CHECKLIST.md and legal/src/delete-account.md.
  Test the implemented deletion behaviour before enabling the confirmation email.
- Retention periods remain [to be decided]; do not copy sample values into production by assumption.
- Use removed-content replies only after a moderator has reviewed the report and actually removed the content.
  The reported-student reply is for that removal outcome, not for every incoming report.
- Never identify the reporter in a reply. Check each explanation against the recorded decision.
- Never put contact details, request notes, sign-in codes or other private details in a push notification.
- The app prototype's report/block screens do not provide a production moderation or messaging service.

See DELIVERY-PLAN.md for the remaining integration work. Nothing in these files sends email or push notifications.
