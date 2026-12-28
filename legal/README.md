# Legal pages (privacy, terms, community rules, grievance officer, account deletion)

`src/*.md` are the reviewed drafts with {{FIELDS}} to fill. Nothing here is published until you build it.

## Fill and build
1. Copy `values.example.json` to `values.json` and fill every empty field (suggested defaults are pre-filled
   for the decisions; change any you disagree with).
2. `node scripts/build-legal.mjs` → draft build: `out/*.md` (text) and `out/web/legal/<page>/index.html`
   (web pages with a DRAFT banner). It refuses if any field is empty.
3. After the legal review is done and the [For legal review] items in the Terms are resolved:
   `node scripts/build-legal.mjs --final` → no banner; refuses if anything is unfilled or unreviewed.
4. Copy `out/web/legal/` into `app/public/legal/`, so the pages are served at
   `/legal/privacy/`, `/legal/terms/`, `/legal/community/`, `/legal/grievance/`, `/legal/delete-account/`.

## Before publishing
- Legal review by TBI's legal mentor or a lawyer (liability, governing law, disputes, payments wording).
- The website deletion page describes a one-time-code flow: that form is built in milestone 3 (account
  deletion on Supabase). Do not publish the page before the form works.
- When report and block ship, update the lines that say they are not built yet (terms.md, grievance.md).
- Every page must match what the app really does; if the app changes, change these pages in the same PR.
