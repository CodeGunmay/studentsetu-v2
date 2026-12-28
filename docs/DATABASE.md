# DATABASE — StudentSetu on Supabase (milestone 2 design)

Postgres on Supabase (Mumbai). This file is the source of truth for tables, limits, deletion behaviour and
Row Level Security (RLS). Migrations and tests must match it; change this file first if the design changes.

## Principles
1. **RLS on every table, default deny.** No table is reachable without a policy that names who may do what.
2. **"Logged in" means a verified college account.** No anonymous reads anywhere. Sign-in is a 6-digit code
   emailed through Supabase Auth to a `@geu.ac.in` address; password sign-in is turned off in Auth settings.
   Enforce the domain on the server (an Auth hook, or a check when the profile is created; confirm the exact
   Supabase mechanism when implementing), never only in the app.
3. **Contact details are never readable by other students.** Email stays in `auth.users`; the optional
   WhatsApp number lives in the owner-only `profile_private`. Others get either only through `get_contact()`
   after an accepted request (section 3).
4. **State changes go through functions, not raw updates.** Accepting, declining, handing off, answering a
   circle and joining a team happen in `security definer` functions that check the rules and run as one
   transaction. Students can't flip a status column directly.
5. **Limits live in the database** (CHECK constraints). The app's limits are a courtesy; these are the law.
6. **Campus time:** "today" is `(now() at time zone 'Asia/Kolkata')::date`. A deadline is open through that date.
7. **Blocking hides both ways:** if A blocks B, neither sees the other's listings, teams or requests, and
   neither can send the other a request.

## 0 · First launch: which tables to create now

The first launch covers items and direct skill swaps (see `CLAUDE.md`, "First launch scope").
- **Create in the first migration:** `profiles`, `profile_private`, `items`, `item_photos`, `item_waitlist`,
  `requests` (kinds `item` and `swap` only), `reports`, `blocks`, `app_roles`, and the `item-photos` storage bucket.
- **Create later, when the matching feature switch is turned on:** `free_slots` and `circles` /
  `circle_members` (exchange circles), `tutor_listings` (peer tutors), `ratings`, `teams` / `team_members`
  (Team Up). Their designs below stay as they are. The `requests` columns and kinds that point at them
  (`tutor_listing_id`, `team_id`, kinds `paid` and `team`) are added in the same migration as those tables.
- The tests in section 5 apply to the tables that exist; tests for the later tables are added with them.

---

## 1 · Tables

### profiles (one per student; id = auth.users.id)
| column | type | rule |
|---|---|---|
| id | uuid PK | references auth.users(id) on delete cascade |
| name | text | 1–60 chars, trimmed |
| branch | text | 1–40 chars |
| year | smallint | 1–6 |
| teaches | text[] | ≤ 10 items, each 1–40 chars |
| wants | text[] | ≤ 10 items, each 1–40 chars |
| semester | smallint null | 1–10 |
| section | text null | ≤ 20 chars |
| open_to_teams | boolean | default false |
| team_interests | text[] | each in (hackathon, pbl, study); at least one if open_to_teams |
| created_at | timestamptz | default now() |

### profile_private (owner-only details; id = profiles.id)
| column | type | rule |
|---|---|---|
| id | uuid PK | references profiles(id) on delete cascade |
| age_confirmed_at | timestamptz | not null (18+ confirmed at sign-up) |
| consent_at | timestamptz | not null |
| consent_version | text | not null, e.g. '2026-12-v2' (the app's `CONSENT_VERSION`) |
| whatsapp | text null | optional; exactly 10 digits, first digit 6–9 (Indian mobile, stored without +91). Readable only by the owner; others get it only through `get_contact()` |

### free_slots (owner-only; others see overlaps through functions, never the raw times)
| column | type | rule |
|---|---|---|
| id | bigint identity PK | |
| user_id | uuid | references profiles on delete cascade |
| day | smallint | 0–6 (0 = Monday) |
| start_min, end_min | smallint | 0–1440, start < end; at most 8 slots per student (trigger) |

### items
| column | type | rule |
|---|---|---|
| id | bigint identity PK | |
| owner_id | uuid | references profiles on delete cascade |
| title | text | 1–80 |
| category | text | 1–40 |
| mode | text | free / barter / sell |
| price | integer null | required and 1–100000 when mode = sell; null otherwise |
| wants_in_return | text null | 1–80, only when mode = barter |
| description | text null | ≤ 300 |
| pickup_spot | text | 1–40, trimmed (for example "Library", "Main gate") |
| status | text | active / handed_off / removed (default active) |
| created_at | timestamptz | default now() |

Title rule (academic integrity): a CHECK refuses a title containing, in any letter case, "assignment",
"practical file", "exam paper" or "question paper" — the same list as the app.

### item_photos (up to 3 per item)
| column | type | rule |
|---|---|---|
| id | bigint identity PK | |
| item_id | bigint | references items on delete cascade |
| owner_id | uuid | references profiles on delete cascade; must equal the item's owner |
| path | text | storage object path `<owner_id>/<item_id>/<random>.jpg` in bucket `item-photos` |
| position | smallint | 0–2; unique (item_id, position) |
| created_at | timestamptz | default now() |

At most 3 rows per item (trigger). Removing an item (status → removed) or deleting it deletes its photo rows,
and the photo files are deleted too (section 3).

**Storage bucket `item-photos`:** private (no public URLs). Upload only by a logged-in student into their own
folder (`<auth.uid()>/…`); JPEG only; at most 2 MB per file (a design limit — the app already sends a JPEG
resized to 1280 px on the long side, re-encoded so location data is removed). Read by logged-in students
who can read the item, through signed URLs or a storage policy that checks the item's visibility.

### item_waitlist (first come, first served for free items)
| column | type | rule |
|---|---|---|
| item_id | bigint | references items on delete cascade |
| user_id | uuid | references profiles on delete cascade |
| joined_at | timestamptz | default now(); queue order = joined_at, then user_id |
| PK | (item_id, user_id) | can't join twice; can't join your own item; item must be active and free |

### tutor_listings
| column | type | rule |
|---|---|---|
| id | bigint identity PK | |
| owner_id | uuid | references profiles on delete cascade |
| kind | text | teach / learn |
| subject | text | 1–40 |
| about | text null | ≤ 200 |
| price_per_hour | integer | 0–5000 (0 = free) |
| active | boolean | default true |

### requests (one table for every kind)
| column | type | rule |
|---|---|---|
| id | bigint identity PK | |
| kind | text | item / swap / paid / team |
| from_id | uuid null | references profiles **on delete set null** (anonymised) |
| to_id | uuid null | references profiles **on delete set null** (anonymised) |
| item_id | bigint null | references items on delete cascade; required for kind item |
| offer_item_id | bigint null | references items on delete set null; only for barter offers |
| tutor_listing_id | bigint null | references tutor_listings on delete cascade; required for kind paid |
| team_id | bigint null | references teams on delete cascade; required for kind team |
| skill | text null | 1–40; required for kind swap |
| note | text null | ≤ 200; **cleared to null when either person deletes their account** (trigger) |
| status | text | pending / accepted / declined / cancelled |
| created_at, answered_at | timestamptz | |
Extra rules: from_id ≠ to_id; only one *pending* request per (from_id, kind, target); no request between
blocked students.

### circles and circle_members (exchange circles of 3–4)
- **circles:** id, creator_id (on delete cascade), skill (1–40), status (pending / active / declined), created_at.
- **circle_members:** circle_id (on delete cascade), user_id (on delete cascade), position (0..3, creator = 0),
  answer (pending / yes / no). 3 or 4 members. Active only when every member says yes; any "no" declines it.
- If a member deletes their account, the circle is deleted (it can't complete without them).

### ratings
| column | type | rule |
|---|---|---|
| id | bigint identity PK | |
| request_id | bigint | references requests on delete set null |
| from_id | uuid null | references profiles **on delete set null** (score kept, name removed) |
| to_id | uuid | references profiles on delete cascade |
| stars | smallint | 1–5 |
Unique (request_id, from_id): one rating per person per accepted request.

### teams and team_members (Team Up)
- **teams:** id, owner_id (on delete cascade), type (hackathon / pbl / study), title (1–80), description (≤ 300),
  skills text[] (1–6 items, each 1–40), spots (1–10, whole team including owner), semester (1–10, required for
  pbl), section (required for pbl), subject (2–40, required for study), time_window (required for study, one
  "Day HH:MM-HH:MM"), event (≤ 80), deadline (date; required for hackathon, ≥ campus today when created),
  status (open / closed), created_at.
- **team_members:** team_id (on delete cascade), user_id (on delete cascade), joined_at; the owner is inserted
  as the first member. Accepting the last spot closes the team and declines other pending applications.

### reports and blocks (milestone 5 tables, created now so the shape is fixed)
- **reports:** id, reporter_id (on delete set null), target_type (item / tutor_listing / team / profile),
  target_id, reason (scam / harassment / inappropriate / impersonation / academic_dishonesty / other),
  note (≤ 300), status (open / actioned / dismissed), created_at, handled_at, action_note.
- **blocks:** blocker_id, blocked_id (both on delete cascade), created_at; PK (blocker_id, blocked_id);
  blocker ≠ blocked.

### app_roles (moderators)
- user_id (on delete cascade), role ('moderator'). Only changed by you through the dashboard or a migration.

---

## 2 · Who can do what (RLS)

"me" = `auth.uid()`. "Not blocked" = no row in `blocks` in either direction between me and the row's owner.

| table | read | create | change | delete |
|---|---|---|---|---|
| profiles | any logged-in student, not blocked | only my own (id = me), via sign-up | my own | via account deletion only |
| profile_private | only my own | only my own | my own (consent re-confirm) | via account deletion |
| free_slots | only my own | my own (max 8) | my own | my own |
| items | active items, not blocked; plus all of my own | owner = me | my own (title, text, price, pickup spot; removing via `remove_item()`) | my own |
| item_photos | same as the item it belongs to | owner of the item = me, at most 3 | none | my own |
| item_waitlist | my own rows; the item's owner sees the whole queue | myself only, free + active + not mine + not blocked | none | my own row (leave the queue) |
| tutor_listings | active, not blocked; plus my own | owner = me | my own | my own |
| requests | where I am from_id or to_id | from_id = me, to ≠ me, not blocked, target valid | **none directly** (functions only) | none (cancel via function) |
| circles / members | circles I'm a member of | via `create_circle()` only | via `answer_circle()` only | none |
| ratings | any logged-in student (stars only; rater shown only if not deleted) | via `rate()` only | none | none |
| teams | live teams, not blocked; plus my own and teams I'm in | owner = me (via `create_team()` checks) | my own (text fields; closing via `close_team()`) | my own |
| team_members | members of teams I own or belong to | via functions only | none | leaving: my own row |
| reports | my own; moderators see all | reporter = me | moderators only | none |
| blocks | my own (as blocker) | blocker = me | none | my own (unblock) |
| app_roles | nobody through the API | nobody | nobody | nobody |

---

## 3 · Functions (all `security definer`, `set search_path = public`, re-check `auth.uid()`)
- `accept_request(id)`: only the receiver; pending only. Item: marks the item handed off, declines other pending
  requests for it. Team: adds the member; closes the team when full, declining other pending applications;
  refuses if the team is closed/full/past deadline (marks the request declined). Returns the request plus
  `declined_others`.
- `decline_request(id)` (receiver), `cancel_request(id)` (sender): pending only.
- `hand_off_item(item_id)`: owner only; gives a free item to the first person in the queue (by joined_at),
  removes them from the queue, records an accepted item request.
- `create_circle(skill, member_ids[])`: creator first; 3–4 distinct students, no blocks among them;
  `answer_circle(circle_id, yes)`.
- `rate(request_id, stars)`: only a party to an *accepted* request; once.
- `create_team(...)`, `apply_to_team(team_id, note)`, `close_team(team_id)`.
- `get_contact(other_id)`: returns the other student's email and WhatsApp number (null if they added none)
  **only if** an accepted request (or active circle, or shared team) exists between us; otherwise null.
- `remove_item(item_id)`: owner only; sets status to removed, declines pending requests for it, empties its
  waitlist and deletes its `item_photos` rows. An Edge Function deletes the matching files from `item-photos`.
- `common_free_time(other_id)`: returns only the overlapping windows, never the other person's full schedule.
- `campus_today()`: `(now() at time zone 'Asia/Kolkata')::date`.
Account deletion runs in an Edge Function with the service-role key: it deletes the student's folder in the
`item-photos` bucket, then deletes the auth user, and the foreign keys above do the rest (cascade or
anonymise; the WhatsApp number goes with `profile_private`). The app asks the student to type DELETE first.

## 4 · Search
Enable `pg_trgm`; GIN trigram indexes on `items.title`, `tutor_listings.subject` and `teams.title` to fetch
candidates fast. The final match decision uses the matching engine (`packages/matching`), so results follow
the same rules as everywhere else.

## 5 · Tests (must pass before this milestone is done)
Run with `supabase test db` (pgTAP), using at least three test students A, B, C:
1. RLS is enabled on every table in `public` (a test lists them; any table without RLS fails).
2. A cannot read B's profile_private, free_slots, requests between B and C, or B's waitlist rows.
3. A cannot insert or update rows as B (items, tutor listings, teams, requests, ratings, reports, blocks).
4. A cannot change any request's status directly; only through the functions, and only when allowed.
5. `get_contact` returns null before acceptance and B's email after A's request is accepted.
6. Blocking: after A blocks B, each sees none of the other's items, listings or teams, and requests fail.
7. Waitlist: joining twice, joining your own item, or joining a non-free item fails; hand-off follows queue order.
8. Teams: deadline before campus today is refused; the last accepted spot closes the team and declines the rest.
9. Deletion: deleting B removes B's profile, items, listings, teams, slots, waitlist rows and blocks; B's
   requests remain for the other person with B's id set to null and the note cleared; ratings B gave keep their
   stars with from_id null; ratings B received are removed.
10. Limits: an 81-character title, 11 skills, a 301-character note, a sell item without a price — all refused.
11. WhatsApp: A cannot read B's `profile_private`; `get_contact` returns B's WhatsApp number only after an
    accepted request, and a number that is not 10 digits starting 6–9 is refused.
12. Photos: a 4th photo on one item is refused; A cannot add a photo row to B's item or upload into B's folder;
    removing an item deletes its photo rows.
13. Item rules: a title containing "Question Paper" (any case) is refused; an item without a pickup spot, or
    with a 41-character one, is refused.
14. Deletion (photos and WhatsApp): after B is deleted, no `item_photos` rows or `item-photos` files of B's
    remain, and B's WhatsApp number is gone.
