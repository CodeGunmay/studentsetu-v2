# StudentSetu 🌉

A campus bridge app for Graphic Era students, one mobile-first PWA: **give away, barter or sell your
stuff**, and **swap skills directly** with someone who wants what you teach. React + Tailwind +
lucide-react, hooks only, no paid services, no third-party APIs, no auth or database in the
frontend. Every byte on screen comes from one module (`src/api/index.js`), which today answers from
an in-memory mock campus.

Four more features are **built and switched off** — exchange circles, Team Up, paid tutoring and
ratings. They are covered below, and nothing about them is on screen until a switch is turned on.

---

## Run it

```bash
npm install
npm run dev        # http://localhost:5173  (a phone-sized viewport is how it is designed)
npm run build      # production bundle in dist/
npm run preview    # serve the built app
npm test           # the three headless suites: mock api rules, Team Up rules, service worker
npm run test:all   # those three plus trust, the launch-build UI, and the UI with every switch on
```

The road to real students (backend, Android and iOS, launch) is in the root `CLAUDE.md` roadmap. Deploying: **[DEPLOY.md](DEPLOY.md)**.

Node **18.19+ / 20.6+** (the UI suites load `.jsx` through a module register hook); `engines.node`
says so. Windows: the same commands in PowerShell — `npm` scripts are shell-agnostic, and the launch
switches can be exported in the shell instead, e.g. `export VITE_FEATURE_CIRCLES=true`. There is no
`npm run lint` or `npm run typecheck` yet (that tooling is planned for a later milestone), so the
gates are the suites below plus `npm run build`.

### Mock data

| | |
| --- | --- |
| how | nothing to configure — `VITE_USE_MOCK` is unset, so the app is on the mock |
| data | seeded in `src/api/seed.js`: 5 students, 9 items, 5 tutor listings, 3 requests, 3 teams, with 300 ms fake latency |
| sign-in | emailed 6-digit code to a `@geu.ac.in` address — in the demo, `gunmay@geu.ac.in` / `ishwar@geu.ac.in` / `gaurav@geu.ac.in` all take the demo code |
| demo code | `123456` in mock mode, shown on screen only when `VITE_DEMO_HINTS=true` |
| demo controls | Profile → *Reset demo data*, *Force API errors*; both rows disappear when hints are off |

A screen never calls a server or reads a fixture: it goes through `src/api/index.js`, and
`src/api/seed.js` is the only place demo data lives. That is what makes the mock a stand-in rather
than a second implementation. The HTTP client (`src/api/client.js`) and the response adapters
(`src/api/adapters.js`) belong to an earlier REST server and will be replaced by the Supabase data layer
(milestone 2); `netlify.toml` builds the demo today — see [DEPLOY.md](DEPLOY.md).

### Launch switches

Four features are finished code that is not part of the first launch. Each one is a flag in
`src/api/env.js`, **off by default — in the mock campus as well as against a server** — and only the
exact string `"true"` turns one on:

| switch | what it hides when it is off |
| --- | --- |
| `FEATURE_CIRCLES` | the three-person exchange circle: Home teaser, the circle block and "Your circle for this skill" in Skills, the Circles tab in Activity, circle answers and circle rows everywhere |
| `FEATURE_TEAMUP` | the Team Up tab, Home's team door and carousel, the Profile preferences card, team rows in Activity. `TEAMS_ENABLED` follows this one switch, and real mode refuses to send a single `/api/teams*` request while it is off |
| `FEATURE_TUTORS` | the Paid tab in Skills, the *Top tutors* carousel on Home, session requests, the Tutoring row and the "as a tutor" score in Profile, the tutor slide in onboarding, and the tutoring clause of the terms page |
| `FEATURE_RATINGS` | every star score on the app — one `if` in `src/ui/Stars.jsx`, so no tutor card, owner card or profile header can show one |

Turning one on, three ways:

```bash
# 1. for the dev server, in .env.local (copy .env.example)
VITE_FEATURE_CIRCLES=true

# 2. for one command (PowerShell: $env:VITE_FEATURE_CIRCLES='true')
VITE_FEATURE_CIRCLES=true npm run dev
VITE_FEATURE_CIRCLES=true npm run build

# 3. for one UI suite run, which is how the tests cover the hidden features
npm run test:ui:full                                        # circles+teamup+tutors+ratings
node scripts/run.mjs scripts/smoke.mjs --features=circles,ratings
```

These are build-time values compiled into the bundle, so a visitor can never flip one. The code
behind them is untouched — switching a feature on later is a build flag, not a rewrite.
`VITE_TEAMUP_API` is gone: one switch (`FEATURE_TEAMUP`) now drives Team Up in both modes, because
`TEAMS_ENABLED` is no longer `mock OR flag`. One rule
crosses two switches: **"When I am free" in Profile belongs to circles and Team Up**, so it stays
hidden while both of those are off.

---

## Tests

| command | asserts | needs |
| --- | --- | --- |
| `npm run test:mock` | **187** business rules of the shipped `api` module — skills, waitlists, hand-offs, circles, ratings, verification, listing rules (pickup spot, blocked titles, 3-photo limit), WhatsApp-number privacy (absent before acceptance, present after — item, skill swap and hand-off), withdrawal, withheld fields, and a measured proof that a demo session issues **no request at all**. Turns the four switches on inside itself, because half of what it tests is switched off at launch | — |
| `npm run test:teams` | **154** Team Up rules on the mock: skill equality and the 50 % similarity bar, `score = matched/required`, Project semester + section, study-group free-time overlap, the never-suggest list, ≤ 5 ranked suggestions, one application per team, last-seat auto-close, deadlines, contacts only after acceptance. `VITE_FEATURE_TEAMUP` is set before the api module is imported | — |
| `npm run test:sw` | **19** rules of `public/sw.js`: v1 cache purged, `/api` and any `Authorization` request never intercepted, offline fallback for navigations only | — |
| `npm run test:trust` | **102** rules of consent, reporting, blocking and account deletion on the mock — including the account-deletion rules this file used to lean on another suite for: an empty confirmation refused on the confirmation field before anything is sent, still signed in after typing anything but DELETE, the local login cleared by the deletion, logging out afterwards does not fail, the deleted email treated as brand new, and another student is untouched | — |
| `npm run test:trust:ui` | **50** of the same rules as a real tap: the consent gate on the register form, the report sheet refusing without a reason, blocking removing a listing from the grid | — |
| `npm run test:features` | **58** checks on the launch build with every switch off: four nav tabs and no Team Up, no team door or carousel, no *Top tutors* row, no circle card or circle tab, no Paid tab or per-hour price, no star score on any surface, no "When I am free", items still free/barter/sell with no rent, contacts still hidden before an acceptance — and the mock functions still answering, since only the UI is hidden | — |
| `npm run test:ui` | **78** steps that render the actual screens in jsdom and click through the launch flows: sign-in, search with a typo, waitlist and hand-off, accept-reveals-email, profile edits, demo reset, emailed-code sign-in → profile form, error states, labels. With the switches off it never touches a hidden feature; `npm run test:ui:full` recompiles with all four on and the same file grows to **117** (circle consensus on the poll timer, the tutor board, the rating sheet, the whole Team Up tab) | — |

| `npm run test:native` | **37** checks of the phone shell: the 480px-capped column with no drawn phone frame, safe-area padding on top bars, `goBack()` behind every back arrow and the browser back button (a sheet closes before a screen pops; at a root tab back is left unhandled so the app can exit), the bottom bar hidden on form screens, the “No internet connection” banner on `offline`/`online`, and the version footer | — |
| `npm run test:help` | **23** checks of the Help and safety pages opened from Profile: each visible page opens and goes back, the safety tips list, tutoring/Team Up/circle help following their switches, and no “PBL” left in `src` (the internal type stays `pbl`) | — |

`npm test` runs the three dependency-free headless suites (`test-api`, `test-teams`, `test-sw`),
and `npm run test:all` adds `test-trust` plus the five jsdom UI runs. Every suite above runs against `src/api/seed.js`: no
test in this repository starts, mocks or talks to a server.

---

## Website and app addresses

The web build has a small public website in front of the app (React Router):

| Address | What it shows |
| --- | --- |
| `/` | Landing page: what StudentSetu is, launch features, how it works |
| `/how-it-works` | Signing in, passing on items, skill swaps, what cannot be listed |
| `/safety` | Contact details, meeting in person, report and block, deleting your account |
| `/about` | Why it exists, who builds it, where it is now |
| `/app` | The app itself (unchanged; it keeps its own screen navigation) |

Website pages share `src/pages/SiteLayout.jsx` (Navbar on top, Footer at the bottom). Website parts live
in `src/components/` (Navbar, Hero, Card, Footer); app parts stay in `src/ui/`. The website only lists
launch features. The installed home-screen app opens at `/app` (`start_url` in the manifest). The phone
app build sets `VITE_APP_ONLY=true` and skips the website.

## What is on screen

At launch, four tabs — Home, Items, Skills, Activity — plus Profile behind the avatar:

- **Home** — greeting, pending badge, search, the *Swaps for you* row and the *Recently
  listed items* row. Both are honest empty states when nothing matches: "No two-way swap yet. Add
  another skill you teach in Profile to unlock more matches."
- **Items** — browse with mode chips **free / barter / sell**, fuzzy "did you mean", listing detail,
  waitlist position on free items, owner-only hand-off, pause/resume, and a five-field list form.
  There is no rent mode anywhere: no chip, no picker entry, no seeded item.
- **Skills** — **Barter only**. Type a skill, get the students who teach it and want what you teach,
  and send a swap request. Acceptance is what unlocks an email, on both sides.
- **Activity** — Received / Sent. Accept or decline what came to you, cancel what you sent, and see
  the other person's contact details appear only once the request is agreed.
- **Profile** — verified identity, stats, the skills editor, blocked students, theme switch, sign
  out, demo controls, and the app version (from `package.json`, injected at build time) at the
  very bottom.
- **Auth** — splash, onboarding (two slides at launch), one college-email field that sends a
  6-digit code, a **confirm-your-email** screen (60-second resend cooldown, Change email), and —
  only after the code checks out — the profile form (name, branch, year 1–6, the two consent
  ticks) for a new student.

Hidden behind the switches, and absent from every one of those screens until it is on:
exchange **circles** (a three-person loop that forms only when every member says yes), **Team Up**
(hackathon / Project / study-group boards, the post form and the applicant queue), **paid tutoring**
(the tutor board, session requests, your own teaching listings), and **ratings** (stars and scores
next to any name).

Data honesty rules the UI follows: a field the server does not have is **absent from the interface**
(never "Unknown", never `0`, never a fake timestamp); an unanswered request is *waiting*, not *no*;
**contacts appear only after the other side accepts** — for an item, a swap, a session or a team.

---

## Layout

```
src/
  api/          env.js (the four launch switches) · client.js · adapters.js · index.js · seed.js · logic.js · errors.js
  context/      AppContext.jsx — session, navigation stack and goBack(), toasts, theme, polling, TABS
  screens/      one file per screen (Home, Items, ItemDetail, ListItem, Skills, Activity, Profile, Legal,
                Teams, TeamDetail, PostTeam) and auth/ for splash, onboarding, login, register, verify
  ui/           Button, Inputs, Cards, States, Chrome, BottomSheet, CircleCard, ExchangeCircle, Stars,
                TeamUpPrefs, PersonSheet, ReportSheet, …
  components/   website parts: Navbar, Hero, Card, Footer
  pages/        website pages: SiteLayout, Landing, HowItWorks, Safety, About, Page
  Site.jsx      the routes (website pages and /app)
  lib/          hooks.js (useAsync, useOnActive, usePolling, useExclusive, useDebounced), format.js,
                campusDate.js, teamForm.js, trustForm.js
public/         sw.js (offline shell cache — never touches /api), manifest icons
scripts/        test-api · test-teams · test-sw · test-trust · test-trust-ui · test-features · test-native · smoke
                plus run.mjs (the loader launcher UI suites run through) and shoot.mjs
```

The screens under `src/screens/` and the components under `src/ui/` read the launch switches off the
`api` object (`api.FEATURE_CIRCLES`, `api.TEAMS_ENABLED`, …). One component is the exception:
`src/ui/Stars.jsx` imports `FEATURE_RATINGS` from `src/api/env.js`, because it is the single place a
score is rendered and the whole rule is one `if` there.

---

## Ship it

```bash
npm run build      # dist/ is a folder of static files
```

Host `dist/` on Netlify, Cloudflare Pages, Vercel, GitHub Pages or nginx. No Node runtime, no server
code. **Do not "Run and deploy" this repo from Netlify** — Netlify would read `netlify.toml` and use
its `[build]` section; use **Deploy manually** with the `dist/` folder. Build settings by hand: build
command `npm run build`, publish directory `dist`.

`netlify.toml` ships the launch build: the demo campus, no demo hints, and all four launch switches
pinned to `"false"`. `public/sw.js` is a **network-first service worker** — an HTML page is never
served from cache, so a reload shows the new version. Its `precache` holds only the app shell, and a
v1 cache from an earlier build is deleted on activate. If you ship a PWA with an old
`stale-while-revalidate` worker, students keep the old bundle; `npm run test:sw` is what proves this
one does not. The mobile (Capacitor) build sets `VITE_DISABLE_SW=true` instead: no worker is
registered, and any worker an older web build left behind is unregistered at startup.

---

**Notes.** There is no CI workflow yet; run `npm run test:all` and `npm run build` before every change.
**Vite only inlines `VITE_`-prefixed variables**: an
unprefixed one is `undefined` in the client and silently false, so a flag that must reach the browser
carries the prefix in all three places — code, `.env.example`, `netlify.toml`.
