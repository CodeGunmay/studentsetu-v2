# StudentSetu (the venture)

## Goal
StudentSetu is a campus app for Graphic Era students: pass on items (free / barter / sell with a
first-come waitlist), swap skills (direct swaps and exchange circles of 3-4 students), find peer
tutors, and form academic teams (Team Up: hackathons, Project teams, study groups).
End goal: the app live on Google Play and the App Store, run by the founder, used by real students.
Start with one campus (Graphic Era, including GEIMS / MBBS), then expand.

Near-term target: 100 real Graphic Era students using the app, with completed hand-offs and swaps,
to bring back to the TBI-GEU pre-incubation follow-up.

## First launch scope
- In: items (free / barter / sell, waitlist, up to 3 photos, pickup spot, share to WhatsApp),
  direct skill swaps, sign-in with an emailed code, optional WhatsApp number shown after acceptance,
  report/block, account deletion, Help and safety.
- Built but switched off (build-time switches, all "false" for launch): exchange circles
  (`VITE_FEATURE_CIRCLES`), peer tutors (`VITE_FEATURE_TUTORS`), Team Up (`VITE_FEATURE_TEAMUP`),
  ratings (`VITE_FEATURE_RATINGS`). Hide, never delete; bring each back only after launch.
- Out for now: "rent" mode, in-app payments, in-app chat, passwords.

## Ownership
- StudentSetu is an independent venture run by Gunmay Parganiha as its solo founder.
- Pick tools for a real product and work only in this venture repository.
- Keep coursework (PBL) material, the C++ server and their history out of this repo.

## Stack (decided)
- App: the existing React + Vite + Tailwind app in `app/`, packaged for Android and iOS with Capacitor.
  All server calls go through one file: `app/src/api/index.js`. Screens never call the server directly.
- Sign-in: 6-digit code emailed to a @geu.ac.in address (Supabase Auth), with a dedicated email sender.
  No passwords anywhere.
- Language: move to TypeScript step by step, after launch.
- Backend: Supabase (Postgres, Auth, Storage, Edge Functions), Mumbai region.
- Security: Row Level Security on every table. Never put the service-role key in the app.
- Photos: Supabase Storage; resized and re-encoded on the phone before upload (no location data).
- Matching: port the matching rules (fuzzy skill match >= 50%, exchange circles by DFS up to 4,
  free-time overlap, team ranking) to TypeScript; use Postgres trigram search for typo-tolerant search.
  Only direct skill matching is needed for the first launch.
- Push: Firebase Cloud Messaging (Android) and Apple push via Capacitor. Errors: Sentry.

## Roadmap (one milestone at a time; estimates, not commitments)
1. Clean-up and decisions: launch scope (done), PRs #5-#9 merged (done), store developer accounts
   (Play + Apple) still to open.
2. Backend on Supabase (critical path): launch tables only (profiles, items, waitlist, photos,
   requests, swap skills, reports, blocks), RLS on every table with RLS tests, email-code sign-in,
   data layer rewritten for Supabase with the demo mode kept for development.
3. Mobile app: Capacitor Android + iOS builds, native back button (wire to `goBack()`), camera,
   push, icons and splash, signing keys backed up, real-device tests at the iOS Development Centre.
4. Launch readiness: published privacy policy, terms, grievance contact and deletion page; moderation
   of reports; usage tracking; reviewer test login; Play Data safety and Apple App Privacy forms;
   25-30 real listings seeded before opening.
5. Test channels: Play closed test (12+ testers for 14 days, required for a new personal account)
   and TestFlight.
6. Public release and campus growth: weekly numbers (verified students, listings, requests,
   completed hand-offs, returning students) until 100 active students; re-pitch TBI.
7. After launch: bring back switched-off features one at a time, TypeScript, CI, staging, backups,
   load tests.

Current milestone: 1 finishing (store accounts); milestone 2 (Supabase backend) next, designed in
`docs/DATABASE.md`.

## Where things are
- `app/` — the React app on demo data: code sign-in, items with photos and pickup spot, direct swaps,
  WhatsApp contact after acceptance, report/block, account deletion, consent + 18+ check, Help and
  Legal, feature switches in `app/src/api/env.js`. Tests: `npm test` and `npm run test:all`.
  The real-mode branch of `app/src/api/` (client, adapters) was written for an earlier REST server;
  milestone 2 replaces it with the Supabase data layer. `app/DEPLOY.md` says how builds work today.
- `packages/matching/` — matching engine in TypeScript (`npm test`, `npm run typecheck`).
- `docs/DATABASE.md` — milestone 2 design: tables, limits, RLS, functions, deletion rules, required tests.
  Implement it exactly; if something is impossible or unclear, stop and ask.
- `docs/SECURITY.md`, `docs/OPS.md`, `docs/LEGAL-CHECKLIST.md` — security checklist, operations runbook,
  legal and store-form map.
- `docs/communications/` — email and push texts, moderator replies (`node docs/communications/check.mjs`).
- `legal/` — privacy, terms, community rules, grievance and deletion pages with {{FIELDS}};
  `node legal/scripts/build-legal.mjs` refuses to build while fields are empty.
- `assets/play/` — app icons, feature graphic, poster. `tooling/` — lint/format/type-check, not wired in yet.

## Reviews
- The database PR (milestone 2) gets a separate design review before it is merged.
- Interface work made outside this repo must continue from the current `app/` (never an older copy).
  Review it and re-run every test before it reaches GitHub.

## Conventions
- Commit messages: `type: short description`, with type `feat`, `fix`, `chore` or `refactor`
  (for example `fix: mobile navigation layout`). No tool names, generated-by footers or co-author trailers.
- Pull requests follow `.github/pull_request_template.md`: Summary, Changes made, Technical implementation,
  Testing performed, Screenshots. No generated-by footers.
- Documentation and code comments describe the project only; they do not name the tools used to write them.

## Rules already agreed
- Deadlines are campus dates in IST (UTC+05:30); a deadline stays open until 23:59:59 IST that day.
- Sign-in is by emailed code only. A wrong or expired code is a 400 with the field; 401 always means
  "login gone". Account deletion is confirmed by typing DELETE.
- Contact details (college email and the optional WhatsApp number) are shared only after a request
  is accepted, and never appear in profiles, cards, person sheets or api responses before that.
- Points (if built later) can never be bought or cashed out.
- Academic integrity: no buying/selling assignments, practical files, leaked papers or team places.
  Listing titles with these terms are refused.
- Branding: "Built by students, not an official Graphic Era app". No university crest or marks.
- Age: 18+ only for launch (under-18 users would need verifiable parental consent under the DPDP Act).

## How to work in this repo
- Very simple variable names; nothing that looks fancy. Only a few small comments where really needed.
- Run and test every change before handing it over; fix errors first. Say clearly what was not tested.
- Never commit secrets (.env files, keys). Never put the Supabase service-role key in the app.
- Show changes and get approval before committing or pushing. Work on a branch; `main` changes only
  through a pull request the founder merges.
- The legal pages, the consent text in the app and docs/DATABASE.md must say the same thing about what data
  is collected (including photos and the WhatsApp number), who sees it and what deletion does.
  If one changes, update the others in the same PR (or in paired PRs merged together).
- Do not invent numbers or facts for slides or docs; mark estimates as estimates.
