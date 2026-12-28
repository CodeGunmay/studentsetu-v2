# SECURITY — the standard StudentSetu is held to

Stack: Supabase (Postgres, Auth, Storage, Edge Functions, Mumbai) · React app packaged with Capacitor ·
web on Netlify. Checklist style, based on OWASP ASVS (web) and MASVS (mobile). Tick items as they become
true; a tick means "tested", not "written".

The single biggest risk in this stack: **the app talks to the database directly**, so Row Level Security
(section 4) is what stops one student reading or changing another student's data. Treat it that way.

---

## 1 · Transport
- [ ] HTTPS only, everywhere (Supabase and Netlify provide it). HSTS on the web origin.
- [ ] Android: cleartext traffic disabled (Capacitor default; check `android:usesCleartextTraffic` is not true).
- [ ] No API address, key or URL hard-coded except the Supabase URL and the **anon** key (public by design).

## 2 · Web response headers (Netlify `_headers`)
- [ ] Content-Security-Policy: `default-src 'self'`; `script-src 'self'` (no inline, no eval, no third-party
      scripts); `connect-src 'self' https://<project>.supabase.co wss://<project>.supabase.co` (+ Sentry);
      `img-src 'self' data: https://<project>.supabase.co`. Run it as Report-Only for a week first.
- [ ] `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
      `Permissions-Policy` (camera only if photos need it; mic and location off), `Cross-Origin-Opener-Policy: same-origin`.
- [ ] Hashed assets `immutable, max-age=31536000`; `index.html` and `sw.js` `no-cache`.

## 3 · Authentication and secrets
- [ ] Sign-up only with a college email: enforce `@geu.ac.in` **on the server** (Supabase Auth hook or
      database trigger), not only in the form.
- [ ] Email OTP through Supabase Auth with custom SMTP (your domain), rate limits configured in the
      dashboard, CAPTCHA (Turnstile or hCaptcha) on sign-up if abuse appears.
- [ ] 18+ confirmation stored with a date (`age_confirmed_at`), plus `consent_at` and `consent_version`.
- [ ] Sessions: Supabase access tokens are short-lived with refresh-token rotation; "log out of all
      devices" uses Supabase's global sign-out.
- [ ] The **service-role key never appears in the app, the repo or a screenshot**: only in Edge Function
      secrets and GitHub Actions secrets. Rotate it if it ever leaks.
- [ ] Two-factor login on GitHub, Supabase, Google Play Console, Netlify, Sentry, the domain registrar.

## 4 · Authorisation: Row Level Security on every table
- [ ] RLS **enabled on every table**, default deny; a CI check fails if any table has RLS off.
- [ ] Separate policies for select / insert / update / delete; never one "allow all" policy.
- [ ] Email and contact details are **not readable** by other students until a request between them is
      accepted (separate table or a function that checks the accepted request).
- [ ] Students can only create rows as themselves (`auth.uid()` checks on insert and update).
- [ ] Storage buckets have their own policies (upload only to your own folder; public read only where
      intended).
- [ ] Edge Functions verify the user's JWT and re-check permissions; they never trust IDs sent by the app.
- [ ] **RLS tests**: automated tests that log in as two different students and prove A cannot read, change
      or delete B's data, for every table. These run in CI.

## 5 · Input and output
- [ ] Database constraints match the app's limits (lengths, numbers, allowed values) — the database is the
      authority, the form is a courtesy. Shared validation with `zod` in the app and Edge Functions.
- [ ] Never build SQL from strings; use supabase-js or parameterised SQL only.
- [ ] React escapes text by default; **`dangerouslySetInnerHTML` is banned** (a CI grep enforces it).
- [ ] Email templates have fixed text with substituted fields; no user text in email headers.
- [ ] Photo uploads (milestone 5): size and type limits, re-encoded on the phone, location (EXIF) removed.

## 6 · Tokens on the device
- [ ] supabase-js stores the session in the app's web storage by default. Decide and write down: keep it
      (CSP above is then the main XSS defence) or move the session to secure native storage with a
      Capacitor storage adapter.
- [ ] Android `allowBackup="false"` (or backup rules excluding app data), so sessions don't travel to
      another phone through cloud backup.
- [ ] On an expired or revoked session, the app clears local data and returns to login (no endless errors).

## 7 · Data at rest, retention, deletion
- [ ] Collect only what the data map in `LEGAL-CHECKLIST.md` §2 lists.
- [ ] Account deletion removes the Supabase Auth user and every row about them (cascades checked by a test),
      in the app and from the public deletion page.
- [ ] Retention written down: deleted accounts gone immediately; logs kept a fixed time; backups age out on
      the provider's schedule (state that period in the privacy policy).

## 8 · Abuse, spam, availability
- [ ] Posting limits per student (listings, requests, team posts per hour/day) enforced in the database or
      an Edge Function, not just the app.
- [ ] Report and block on listings, profiles and team posts; a moderation queue you check daily.
- [ ] Banned content written in the community rules: scams, harassment, impersonation, selling exam papers,
      assignments, practical files or team places.

## 9 · Supply chain
- [ ] `npm ci` with the committed lockfile; Dependabot alerts on; `npm audit` reviewed in CI.
- [ ] GitHub secret scanning on; a secret scanner (e.g. gitleaks) in CI.
- [ ] GitHub Actions pinned to verified versions (check every pin exists before relying on it).
- [ ] Only official / well-known Capacitor plugins; each new dependency gets a one-line reason in the PR.

## 10 · Client hygiene
- [ ] No secrets in the JavaScript bundle (only the Supabase URL and anon key).
- [ ] Source maps uploaded to Sentry, not served publicly; Sentry configured to drop emails and tokens.
- [ ] No debug logging of personal data in release builds.

## 11 · Android and Play
- [ ] Release builds signed with the **upload key**; Play App Signing on; the upload key and keystore
      password backed up in two safe places (losing them makes updates painful).
- [ ] Target Android 16 (API 36); minimal permissions, each asked at the moment it's needed
      (notifications on Android 13+, camera/photos only for item photos).
- [ ] Deep links as verified App Links only.
- [ ] Never ship a debug build; `debuggable` false in release.
- [ ] The Play Data safety form matches what the app really collects.

## 11b · iOS and the App Store
- [ ] Builds archived and signed in Xcode on a Mac with your own Apple Developer account; signing
      certificates and the account's recovery details backed up.
- [ ] Permissions asked only when needed, each with a plain purpose string (camera and photo library for
      item photos, notifications).
- [ ] Universal Links only for deep links.
- [ ] App Store "App Privacy" answers match the same data table as the Play Data safety form.
- [ ] A reviewer sign-in route that works with code-only, domain-locked sign-in (see `LEGAL-CHECKLIST.md` §7).

## 12 · Process
- [ ] `docs/security/threat-model.md`: what we protect, from whom, and the decisions above.
- [ ] Every pull request: tests green, RLS tests green, no new secret, a short security note if it touches
      auth, data access or uploads.
- [ ] A breach plan in `OPS.md`, including the DPDP duty to report to the Data Protection Board.
- [ ] A trusted person with emergency access instructions (sealed), in case you are unreachable.
- [ ] Review this file once a semester.
