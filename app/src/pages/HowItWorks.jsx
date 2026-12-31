import Page from './Page';

export default function HowItWorks() {
  return (
    <Page
      title="How it works"
      intro="StudentSetu is for Graphic Era students. Everything happens between students on the same campus, and you meet in person to hand things over."
    >
      <h2>Signing in</h2>
      <p>
        Enter your @geu.ac.in email and we send you a 6-digit code. There are no passwords. Only students with a college
        email can join, and you must be 18 or older.
      </p>

      <h2>Passing on an item</h2>
      <ul>
        <li>List it with up to 3 photos and choose: free, barter or sell.</li>
        <li>Pick a pickup spot on campus, like the library or the canteen.</li>
        <li>Students who want it join a waitlist. The first in line gets it first.</li>
        <li>When you accept a request, you both see each other's contact details and meet to hand it over.</li>
      </ul>

      <h2>Swapping skills</h2>
      <ul>
        <li>Add what you can teach and what you want to learn.</li>
        <li>StudentSetu shows students who teach what you want and want what you teach.</li>
        <li>Send a swap request. Once it is accepted, you agree on a time and place yourselves.</li>
      </ul>

      <h2>What you cannot list</h2>
      <p>
        No assignments, practical files, leaked papers or team places, whether for money or for free. Listings like these are
        refused.
      </p>
    </Page>
  );
}
