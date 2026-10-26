# StudentSetu (the venture)

## Goal
StudentSetu is a campus app for Graphic Era students: pass on items (free / barter / sell with a
first-come waitlist), swap skills (direct swaps and exchange circles of 3-4 students), find peer
tutors, and form academic teams (Team Up: hackathons, PBL teams, study groups).
End goal: the app live on the Google Play Store, run by the founder, used by real students.
Start with one campus (Graphic Era, including GEIMS / MBBS), then expand.

## Two separate tracks
- This repo is the VENTURE. Pick the best tools for a real product.
- The PBL coursework (C/C++ console app and C++ server) lives in a different repo and must not be
  changed from here. Its tested rules are a reference for behaviour, not code to copy.

## Stack (decided)
- App: the existing React + Vite + Tailwind app in `app/`, packaged for Android with Capacitor.
  All server calls go through one file: `app/src/api/index.js`. Screens never call the server directly.
- Language: move to TypeScript step by step.
- Backend: Supabase (Postgres, Auth, Storage, Edge Functions), Mumbai region.
- Security: Row Level Security on every table. Never put the service-role key in the app.
- Matching: port the matching rules (fuzzy skill match >= 50%, exchange circles by DFS up to 4,
  free-time overlap, team ranking) to TypeScript; use Postgres trigram search for typo-tolerant search.
- Push: Firebase Cloud Messaging via Capacitor. Errors: Sentry.

## Roadmap (one milestone at a time)
1. Foundation: ownership in writing, this repo, accounts, DECISIONS.md, CI on every push
2. Database + security model: schema, migrations, RLS on every table, RLS tests
3. Accounts: OTP sign-up limited to @geu.ac.in, onboarding, 18+ check, password reset, account deletion
4. Core features on Supabase: items, waitlists, barter + circles, tutoring, requests, ratings, Team Up
5. Trust, safety, notifications: report/block, moderation tool, posting limits, push + email, item photos
6. Legal (in parallel): privacy policy, terms, DPDP notice/consent, grievance contact, retention, college permission
7. Quality: TypeScript, unit + end-to-end + security + load tests, usability test with 5 students
8. Environments + ops: dev/staging/prod, CI/CD, Sentry, backups with a tested restore, uptime checks
9. Android app: Capacitor, target Android 16 (API 36), push, signing keys backed up, real-device tests
10. Play Console + closed test: listing, Data safety, content rating, reviewer login, 12+ testers for 14 days
11. Launch: production access, staged rollout, pilot at Graphic Era
12. Operate + grow: weekly KPIs, releases, security updates, yearly Android target update

Current milestone: 1 (Foundation) finishing; milestone 2 (database) next, designed in docs/DATABASE.md.

## Where things are
- `app/` — the React app (v7: Team Up, account deletion, consent + 18+ check, report/block, Legal and help).
- `packages/matching/` — matching engine in TypeScript (verified against the original C code); used by the app
  and later by Supabase Edge Functions.
- `docs/DATABASE.md` — milestone 2 design: tables, limits, RLS, functions, deletion rules, required tests.
  Implement it exactly; if something is impossible or unclear, stop and ask.
- `docs/SECURITY.md`, `docs/OPS.md`, `docs/LEGAL-CHECKLIST.md` — security checklist, operations runbook, legal map.
- `legal/` — privacy policy, terms, community rules, grievance and deletion pages with {{FIELDS}};
  `node legal/scripts/build-legal.mjs` builds them (refuses while fields are empty).
- `assets/play/` — app icons, feature graphic, poster for the Play listing.
- `tooling/` — lint/format/type-check tooling to adopt in milestone 7 (not wired in yet).

## Work split
- Claude Code (here): all building, testing, committing.
- Claude (chat): design and review — the database PR must be reviewed there before merging.
- Arena: interface screens only. Always give it a zip of `app/` from `main` made just before sending,
  never an older file (it twice built on an old version).
- ChatGPT: images, writing drafts.

## Rules already agreed
- Deadlines are campus dates in IST (UTC+05:30); a deadline stays open until 23:59:59 IST that day.
- A wrong password on a logged-in action is a 400 with the field, never a 401 (401 means "login gone").
- Contact details are shared only after a request is accepted.
- Points (if built later) can never be bought or cashed out.
- Academic integrity: no buying/selling assignments, practical files, leaked papers or team places.

## How to work in this repo
- Very simple variable names; nothing that looks fancy. Only a few small comments where really needed.
- Run and test every change before handing it over; fix errors first. Say clearly what was not tested.
- Never commit secrets (.env files, keys). Never put the Supabase service-role key in the app.
- Show changes and get approval before committing or pushing.
- The legal pages, the consent text in the app and docs/DATABASE.md must say the same thing about what data
  is collected, who sees it and what deletion does. If one changes, update the others in the same PR.
- Do not invent numbers or facts for slides or docs; mark estimates as estimates.
