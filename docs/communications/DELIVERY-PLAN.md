# Delivery integration — not implemented by this change

## Accounts milestone: sign-in code

- Choose the delivery provider and verified sender: [to be decided].
- Enforce eligible @geu.ac.in email addresses on the server.
- Generate and check six-digit codes on the server. Confirm expiry, retry limits and resend behaviour: [to be decided].
- Apply the sign-in HTML and text only after connecting the provider's real code placeholder.
- Never log, push, or ask a student to send their code to support.
- Test successful sign-in, wrong/expired codes and resend behaviour before release.

## Core backend and notifications milestones: event messages

- Connect request, waitlist, circle and team events only after their database changes succeed.
- Check the recipient is eligible to see the event and respect block rules.
- Send a waitlist-turn message only when the recipient actually becomes next; do not promise a reservation.
- Prevent duplicate messages when an event is retried.
- Keep contact details inside the app and make notification taps require a valid signed-in session.
- Delivery preferences and retry handling: [to be decided].

## Account deletion

- Validate implementation against the legal checklist and database deletion tests.
- Send confirmation only after deletion succeeds. How to deliver it after removing the sign-in record: [to be decided].
- Do not retain a deleted student's email in a new table merely to support this template.
- Fill confirmed retention values before enabling the message.

## Push

- Connect Capacitor/FCM, permission prompts and device-token registration in the notifications milestone.
- Add device-token collection to the data map before enabling it.
- Test notification taps while signed in, signed out and after account deletion.
- Do not send authentication codes or sensitive details on the lock screen.

## Moderation

- Build the protected moderation workflow and review permissions first.
- Record the decision and action before sending an outcome message.
- Fill factual reasons and the working support address; do not reveal the reporter.
- Reply channel, response timing and further-review process: [to be decided].
