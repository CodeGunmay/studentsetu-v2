# OPS — running StudentSetu once real students use it

Written so a tired person can follow it. Stack: Supabase (Mumbai) · Capacitor Android and iOS apps · Netlify web ·
Firebase Cloud Messaging · Sentry.

---

## 1 · Topology
```
Android + iOS (Capacitor)┐
Web app (Netlify)  ──────┼── Supabase project (Mumbai): Postgres + Auth + Storage + Edge Functions
                         │        └── custom SMTP (your domain) for OTP and notification emails
                         ├── Firebase Cloud Messaging (push)
                         └── Sentry (crashes and errors)
```

## 2 · Environments
- **Local:** `supabase start` on your laptop (Docker). All development and tests start here.
- **Staging:** a separate Supabase project + a Netlify branch deploy. Test every release here first.
- **Production:** real students. Never test on it; never run a migration on it that wasn't run on staging.
- Each environment has its own keys. The app build picks the environment from build settings, never by editing code.

## 3 · Releasing
**Database (migrations):**
- Every change is a migration file in `supabase/migrations/`, reviewed in a pull request with its RLS tests.
- CI applies migrations to staging on merge to `main`; production gets them only after a manual approval.
- Migrations go forward only. For each risky migration, write the undo SQL in the pull request before running it.

**Edge Functions:** deployed by CI from `main` to staging, then production with approval.

**Web app:** Netlify builds every pull request as a preview; `main` deploys to staging, production on approval.
Rollback = "Publish deploy" on the previous good build in Netlify.

**Android app:** bump `versionCode`, build a signed App Bundle, upload to the internal track, test on real
phones, then production as a **staged rollout** (for example 10% → 50% → 100%). If crashes rise, halt the rollout.

**iOS app:** bump the build number, archive in Xcode on a Mac, upload to App Store Connect, test through
TestFlight on real iPhones, then submit for review and release (phased release where available).

Release window: weekday mornings, never the evening before a fest, exams or the fresher drive.

## 4 · Backups and the restore drill
- Know your Supabase plan's backup schedule and how long backups are kept; write it here and in the privacy policy.
- Weekly: an extra encrypted database dump (`supabase db dump`) stored somewhere you control.
- **Once a month: restore the latest backup into staging** and check a few accounts and listings.
  Write the date and how long it took in `docs/incidents/restore-drills.md`. A backup never restored is a hope, not a backup.

## 5 · Monitoring (five numbers)
| Number | Where | Act when |
|---|---|---|
| Crash-free users | Play Console vitals + Sentry | below 99% |
| Errors per hour | Sentry | sudden jump after a release |
| Slow requests | Supabase reports | pages feel slow, or the p95 rises week on week |
| Sign-ups and active students per day | your usage counters | sudden drop |
| Open reports (moderation) | moderation queue | anything older than the deadline in section 6 |
Plus an uptime check (any free uptime monitor) on the web app and one Edge Function health route.

## 6 · Moderation — the daily job
- A named **Grievance Officer** (you, at first): name, email and hours shown in the app and on the website.
- Check the report queue **every day**. Acknowledge every complaint within **24 hours**, and resolve within the
  deadlines in `LEGAL-CHECKLIST.md` §4 (the 2026 IT Rules amendment shortened them; confirm the exact hours).
- Remove first, review after, for: scams, harassment, impersonation, intimate images, exam papers or assignments for sale.
- Every action is logged (who, what, why, when) and the person affected gets a short reason.

## 7 · Incident response
1. **Contain:** turn off the affected feature, revoke sessions, rotate any exposed key (service-role, SMTP, FCM).
2. **Assess:** what data, how many students, since when. Write everything down with times.
3. **Notify:** under the DPDP Rules, a personal-data breach must be reported to the Data Protection Board and
   the affected students (the rules set a detailed report within 72 hours) — check the current rule text and
   follow it. Tell TBI/your mentor if they're involved.
4. **Fix and review:** fix the cause, add a test that would have caught it, and write a short note in `docs/incidents/`.

## 8 · Weekly routine (30 minutes)
Sentry and Play vitals · Supabase usage vs plan limits · Dependabot alerts · moderation queue age ·
the five numbers · one thing to improve next week.

## 9 · Capacity
Watch the plan limits (database size, storage, monthly active users, email sends, egress) in the Supabase
dashboard. Upgrade when you reach about 70% of any limit, not at 100%. Expect busy peaks at the fresher drive,
before exams and at semester end.

## 10 · Accounts and recovery
All logins (GitHub, Supabase, Play Console, Netlify, Firebase, Sentry, domain, email) in a password manager,
with two-factor login and recovery codes stored offline. The Android upload key and its password are backed up
in two separate safe places.
