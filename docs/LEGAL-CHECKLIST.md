# LEGAL & FOUNDER CHECKLIST — India, 2026

Stack: Supabase (Mumbai) + Capacitor Android and iOS apps + Netlify web, as in CLAUDE.md.

Not legal advice; a list of decisions with the numbers attached, so a lawyer's hour is spent deciding and
not discovering. Dates were read on 25 Oct 2026 — re-check the ones with a ⏳ before you rely on them.

---

## 1 · Who is the app's legal body, and who owns the data

| question | answer for v1 | when it must change |
| --- | --- | --- |
| Who publishes it? | **You, personally**, Play account in your name. Not "Graphic Era". | When a company exists (see §5) |
| Who is the data fiduciary under DPDP? | You. So the privacy policy names *you*, and deletion requests come to *you*. | Same |
| Can you say "GEU" in the name/subtitle? | No — and no crest in the icon. "for students at Graphic Era, in beta" in the *description* is defensible; a name that implies official status invites an IP complaint and an impersonation rejection. | If the university sponsors it, get that in writing and consider an org account in the institution's name |
| What about anyone who helps (a friend, a contributor)? | A one-page written split *before* users arrive: who owns the code, who owns the domain, what happens if one of you stops. Handshake deals curdle at 1,000 users. | Immediately |
| Who pays hosting? | You, from a card you control. If the college reimburses, keep invoices from day one. | — |

## 2 · Personal data: what you collect, in one table (this *is* the Data safety input)

| field | why | who else sees it | dies when |
| --- | --- | --- | --- |
| Name | shown on listings/requests | any student you're in contact with | account deleted |
| College email (`@…ac.in`) | login + verification, and **the** trust anchor | **never** before both sides accept a request | account deleted |
| Branch, year | shown on your profile and listings | logged-in students | account deleted |
| Skills you teach / want | matching, swaps, Team Up | logged-in students | account deleted |
| Semester, section, Team Up interests | Project eligibility, team suggestions | used for matching; not shown as a list | account deleted |
| Free-time windows | common-free-time computation | nobody sees your full times; others see only overlapping times | account deleted |
| 18+ confirmation, consent time and version | proof of age confirmation and consent | nobody (owner only) | account deleted |
| Team memberships, circle answers | Team Up, exchange circles | the other members | removed on deletion (circles you were in are deleted) |
| Reports you make, blocks | safety and moderation | moderators (reports); nobody (blocks) | reports kept without your name; blocks deleted |
| Listing text, price, notes | the actual service | logged-in students (not the public internet) | deleted with the account or on request |
| Listing photos (≤ 3), pickup spot | show the item and where to collect it | logged-in students, with the listing | deleted with the listing or the account |
| WhatsApp number (optional) | quick contact after acceptance | **only** the other side of an accepted request | account deleted |
| Request note (≤200 chars) | context for a request | the recipient | request kept for the other person with your name removed and the note cleared |
| Ratings + count | reputation | logged-in students | ratings you gave: stars kept, your name removed; ratings you received: deleted |
| Login (email code only; no passwords) | sign-in | nobody; handled by Supabase Auth | deleted |
| Session token, IP, timestamps | security, abuse | nobody; `audit_log` 180 d | rotated/deleted per §retention |

Not collected, deliberately: precise location, contact book, advertising ID, third-party analytics SDKs.
A phone number is collected only when a student adds the optional WhatsApp number. Item photos are in
the table above and must be in the Data safety form; location (EXIF) data is stripped on the phone before
upload. The same applies
when push notifications (device push token) and crash reporting (Sentry diagnostics) are added: each gets a row
here and in Data safety before it ships. **Keep that true** — the Data safety form is enforced
against reality, and a discrepancy is a policy strike, not a typo.

## 3 · DPDP Act 2023 — what actually applies to you, and when

- Phased commencement (G.S.R. 843(E), 13 Nov 2025): definitions + Board from **13 Nov 2025**; Consent
  Manager regime (s.6(9), Rule 4) from **13 Nov 2026** — and that is *not your obligation*, it's for
  entities acting as consent intermediaries; ⏳ **13 May 2027** is when the substantive Data Fiduciary
  duties bind you: notice (s.5), consent (s.6), **reasonable security safeguards (s.8(5), Rule 6)**,
  **breach notification to the Board within 72 hours (s.8(6), Rule 7)**, retention/erasure (Rule 8),
  data-principal rights (ss.11–14, Rule 5).
- What to do *now*, cheaply: (a) the notice — one screen at registration listing what you collect and
  why, with a plain "I agree"; (b) verifiable consent — store `consent_at` + `consent_version`;
  (c) withdrawal + erasure paths that actually work (the account-deletion flow, milestone 3);
  (d) security posture = `SECURITY.md`; (e) a breach log + the 72-hour template in `OPS.md` §7.
- **Children (s.9, Rules 10–12): "child" = under 18, and processing their data needs verifiable parental
  consent — with real penalties for failing.** A college app still meets 17-year-old first-years.
  → Put an age gate in registration ("I am 18 or older" + the date stored), state it in the terms, and
  if an under-18 student appears, get written guardian consent or delete the account. This single checkbox
  is the cheapest legal risk-remover in this document, and it also matches Play's Family-policy choice in §4.
- Significant Data Fiduciary (s.10, Rule 13 — DPO, local representative, audits): triggered by Board
  notification based on volume/sensitivity. Not you at 1,000 users. Note it, move on.
- Penalty exposure is Schedule-based, in crores, and — the part people miss — the Board's first ask is
  your **records**: the data map, consent timestamps, the breach log. Keeping those three is 90 % of
  compliance for a small app.

## 4 · IT Act / IT Rules 2021 (as amended 10 Feb 2026) — you are an intermediary

StudentSetu hosts third-party content that other users see ⇒ **intermediary** under s.2(1)(w), and very
likely a *social media intermediary* under the amended Rule 3. Consequences you must build, not argue:

- [ ] **Grievance Officer**: name, contact, working hours **prominently published in the app and on the
      site** — a `Settings → Grievance Officer` row plus `/legal/grievance`.
- [ ] **Timelines** (see `OPS.md`): acknowledge every complaint within **24 h**. The 2026 amendment
      (notified 10 Feb 2026, in force 20 Feb 2026) is reported to cut the time to resolve general user
      complaints from 72 to **36 hours** and the removal deadline for lawful takedown orders to **3 hours**;
      intimate-image / impersonation complaints have their own shorter deadline. ⏳ Confirm the exact
      categories and hours with a lawyer or the official notification before launch, and build to the
      shortest one.
- [ ] Publish **rules and regulations, privacy policy and your care/retention terms** on the site
      (Rule 3(1)(b)&(c) family of duties), in English (Hindi is a nice-to-have under the "user's language"
      amendment — ⏳ confirm what applies at your size).
- [ ] Reasoned decision to the complainant, and an **appeal path** you actually read.
- [ ] "Significant" (SSMI) extras — Chief Compliance Officer, nodal contact 24×7, monthly compliance
      reports — attach at **5,000,000 registered users in India**. You are exempt by size, not by design,
      so keep the number in the back of the drawer.
- [ ] Safe harbour (s.79) depends on doing the above; that is the whole point of the 2-hour "remove now,
      review later" default.
- [ ] Takedown of user content must never look like arbitrary censorship in your terms: say what's banned,
      and say you'll explain.

## 5 · Business, tax, money

- [ ] **GST**: you are "the person doing business in the name of the app" once you take money — and the
      registration is free, self-service, needs PAN + Aadhaar + proof of address (a residential address is
      fine for a student). Do it when the first ₹ arrives; the 20-words-a-day version of your invoice
      workflow is `n8n`-free: a spreadsheet + a PDF generator.
- [ ] **Play's fees, for later**: a free app pays nothing. If you ever sell *digital* goods in the app,
      ⏳ read Google's current service-fee and billing rules for India at that time (they change); do not
      plan with remembered percentages.
- [ ] **Tutoring money is exempt from Play Billing** — physical/human services (a two-hour DBMS session at
      your hostel) are outside mandatory billing; keep the payment off-app, in UPI/cash, and say so in the
      listing. The moment you put a wallet, a coupon, or a "pay ₹199 to book" inside the app, you owe
      Google its rate *and* a billing integration — plus refunds, GST on commissions, and a consumer-law
      hat. Don't.
- [ ] **Entity**: proprietorship is free and enough until there's revenue. Convert to Pvt Ltd/LLP when any
      of: money moves in-app; you hire; someone invests; a university asks for an MoU; or the Play
      organisation account (D-U-N-S + legal name) becomes worth its exemption from the 12-tester rule for
      future apps. Costs: get a current quote from a CA (company registration and yearly compliance).
- [ ] **MSME/Udyam** registration (free) — trivial, and unlocks a current account + a scheme or two.
- [ ] **Startup India / DPIIT recognition** — worth 20 minutes once you have a Pvt Ltd and a website; the
      80-IAC tax holiday is irrelevant to a student app but the seed schemes and the patent fee rebate are not.

## 6 · Intellectual property

- [ ] Trademark "StudentSetu" in Class 9 + 42 (₹4,500 each for an individual/startup via the IP India
      portal; a TM attorney adds ₹4–8k). Do this **before** the name gets copied by a batchmate's fork.
- [ ] Domain: you own it, renewed annually with auto-renew + a 2-year lock; registrar lock on.
- [ ] Review licences for the app assets and dependencies: Plus Jakarta Sans is SIL OFL (fine to
      self-host), `lucide-react` is ISC (fine), Tailwind MIT (fine). Keep `node_modules`-level licence
      list in `THIRD-PARTY-NOTICES.md` — generate it (`license-checker`) and commit it; it costs 3 minutes
      and answers a university legal question before it's asked.
- [ ] Nothing in the app may use the university's crest, timetable data, exam calendar or student records
      without written permission. Build only on what a student types themselves.

## 7 · The Play Console forms, in the order that avoids rework

1. **Content rating** (IARC) — answer that users create text and can contact each other.
2. **Target audience & keywords** — declare **18+ only** (the app's rule: an 18+ confirmation at sign-up,
   matching the DPDP §3 age gate; keeps you out of the Families/Teacher-approved regime).
3. **Privacy policy** URL → `https://studentsetu.in/legal/privacy`, public, no login, in-app twin.
4. **Data safety** → from the §2 table: collected = name, email, user ID, phone number (optional),
   photos, other UGC, approximate demographic (branch/semester); *not shared*; *encrypted in transit*; *deletable on request*; then the
   **Data deletion questions**: yes in-app + the public account-deletion page.
5. **App access** → a dedicated reviewer account, seeded with a real-looking account (2 listings with
   photos, 1 pending request). Sign-in is code-only and domain-locked, so give reviewers a working route:
   a reviewer email whose code they can receive, or a reviewer-only fixed code that is switched on only
   for review (decide in milestone 4). Without it the reviewer is stuck at a form — that is a rejection,
   not a delay. Apple's App Review needs the same.
6. **Ads: none. IAP: none. UGC: yes. Messaging (1:1, off-app after accept): yes.**
7. **Account deletion URL** + **contact email/phone** (a phone number you answer, not a VOIP).
8. **Store listing** — title ≤30 chars, short ≤80, full ≤4,000; icon 512×512 PNG; ≥2 phone screenshots;
   no superlatives about GEU; a "built by students" line; and a support email on your domain.

## 8 · Texts you must write (and where they live)

| document | reachable at | must say |
| --- | --- | --- |
| Privacy policy | `/legal/privacy` + in-app | the §2 table, in plain English; safeguards; retention numbers; breach practice; age floor; a named contact |
| Terms of use | `/legal/terms` | who may join (students with a valid college email), what's banned (scams, impersonation, harassment, selling exam papers/answers — that last one is how campus apps get shut down), your moderation rights, the 2-hour/7-day promise, no warranty, your liability capped at… (it's free, say "no fee, no liability") |
| Community rules | `/legal/community` | what a listing may contain; the contact-after-accept rule; how reporting works and what happens next |
| Grievance page | `/legal/grievance` | officer name, email, hours, the SLA table, the appeal route |
| Account deletion | `/legal/delete-account` | works with the app uninstalled; no login wall; states the effect (what's anonymised, what's deleted, how long backups take to age out) |
| Consent record | DB, not a page | `consent_at`, `consent_version`, `age_confirmed_at` |

## 9 · University-specific (the part nobody tells student founders)

- [ ] Read the institution's IT/ICT policy on hosting a service that touches student data. If a professor
      or the T&P cell helped (server, domain, dataset), get the arrangement in one email — "yes, go ahead,
      don't use the crest" is enough to survive a later query.
- [ ] If you touch **academic records, attendance, or ERP data** at any point, stop and get written
      permission: that turns a friendly swap board into a data-processing relationship with the university
      as fiduciary, and different obligations entirely.
- [ ] A faculty sponsor makes the closed test (milestone 10) easy (12 students is a workshop), and a
      student-club endorsement is worth more than any ad you can buy. Neither is worth the crest in the
      app name.
- [ ] Campus placements angle: this app is a portfolio artefact. The code can stay private; a public
      README or portfolio page is enough, and `docs/incidents/` + this file — "we ran a moderation SLA and two restore drills" is
      a senior conversation, not a student one.

## 10 · What is *not* your problem yet (so you stop worrying about it)

HIPAA-style health data (don't ever add it), PCI-DSS (no card data — never store it), SOC 2 (nobody will
ask at 1,000 users), cross-border transfer restrictions (the database is in Supabase's Mumbai region), DPDP SDF
duties, the Consent Manager regime, export-control/US crypto review (TLS only, self-hosted, no strong
crypto you invented), iOS (Capacitor can build an iOS app later, but Apple's review is a separate
question — v2, not v1).
