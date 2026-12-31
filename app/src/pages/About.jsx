import Page from './Page';

export default function About() {
  return (
    <Page
      title="About StudentSetu"
      intro="StudentSetu started from a simple problem: at Graphic Era, swapping notes, selling an old calculator or finding someone to learn from happens in scattered WhatsApp groups that are hard to search and hard to trust."
    >
      <h2>What it is</h2>
      <p>
        One place for students of one campus to pass on things they no longer need and to swap skills with each other. It
        starts at Graphic Era and will open to other campuses later.
      </p>

      <h2>Who builds it</h2>
      <p>
        StudentSetu is built by Gunmay Parganiha, a B.Tech CSE (AI and ML) student at Graphic Era. It is an independent
        student project, not an official Graphic Era app, and it does not use the university's name or crest.
      </p>

      <h2>Where it is now</h2>
      <p>
        The app is in testing and runs on demo data. Real sign-in and listings come with the backend, which is being built
        now. The first launch covers items and skill swaps; more features come after that.
      </p>
    </Page>
  );
}
