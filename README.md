# StudentSetu

StudentSetu is an independent campus app for Graphic Era students, founded and run by
Gunmay Parganiha as its solo founder. Built by students, not an official Graphic Era app.

Students can pass on items and swap skills; peer tutoring and academic teams follow after launch.
The aim is to launch Android and iOS apps, beginning with one campus.

## Current state

The React app is a working prototype with demo data, built mobile-first for a later
Android and iOS release. The first launch covers:

- Items offered for free, barter or sale, with a first-come waitlist, up to 3 photos,
  a pickup spot and sharing to WhatsApp.
- Direct skill swaps.
- Sign-in with a 6-digit code emailed to a @geu.ac.in address (no passwords).
- An optional WhatsApp number, shown only after a request is accepted.
- Account deletion, consent screens, report/block, Help and safety guides.

Exchange circles, peer tutors, Team Up and ratings are built but switched off for the
first launch. Each has a build-time switch (`VITE_FEATURE_CIRCLES`, `VITE_FEATURE_TUTORS`,
`VITE_FEATURE_TEAMUP`, `VITE_FEATURE_RATINGS`); see `app/README.md`.

Production backend integration and release work remain on the roadmap. Passing mock tests
does not mean these features are ready for real student data.

## Architecture

- App: React, Vite and Tailwind; Android and iOS packaging with Capacitor is planned.
- Language: gradual adoption of TypeScript.
- Planned backend: Supabase Auth, Postgres, Storage and Edge Functions in the Mumbai region.
- Security: row-level security on every production table; no service-role key in the app.
- Matching: a standalone TypeScript package for fuzzy matching, exchange circles,
  free-time overlap and team ranking.

## Repository layout

| Path | Purpose |
| --- | --- |
| `app/` | App source and tests |
| `packages/matching/` | Matching rules and tests |
| `docs/` | Database, security, operations and legal design |
| `legal/` | Draft legal templates and their builder |
| `assets/play/` | App icons, feature graphic and campus poster |
| `tooling/` | Quality-tooling templates for later adoption |

The core React application is now available in `app/` on the main branch.
Additional supporting components, including the matching engine, database design,
legal templates, Play Store assets and communication documentation, are maintained
in separate pull requests and will be added as they are reviewed and merged.

## Local development

From `app/`, run `npm install`, then `npm run dev` for the demo.
Before proposing an app change, run `npm run test:all` and `npm run build`.

From `packages/matching/`, run `npm install`, `npm test` and `npm run typecheck`.

Never commit credentials, environment files or `legal/values.json`.
Legal pages remain drafts until their details are filled in and reviewed.
