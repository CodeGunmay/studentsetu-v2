import Page from './Page';

export default function Safety() {
  return (
    <Page
      title="Safety"
      intro="You meet real people from your campus, so StudentSetu is built to share as little as possible until you choose to."
    >
      <h2>Your contact details</h2>
      <p>
        Your college email and your WhatsApp number (if you add one) are hidden. They are shown to another student only
        after you accept their request, never on your profile or on a listing.
      </p>

      <h2>Meeting in person</h2>
      <ul>
        <li>Always meet in a public spot on campus, like the library or the canteen.</li>
        <li>Check an item before you pay. Payments happen between you; there are no refunds through the app.</li>
        <li>If something feels wrong, leave.</li>
      </ul>

      <h2>Report and block</h2>
      <p>
        You can report a listing or a student, and block anyone. Blocking works both ways: neither of you sees the other's
        listings or requests. Reports are reviewed by a moderator.
      </p>

      <h2>Deleting your account</h2>
      <p>
        You can delete your account from your profile at any time. You confirm it by typing DELETE.
      </p>
    </Page>
  );
}
