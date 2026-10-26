# Code-quality tooling (from arena) — adopt in milestone 7

Files: `eslint.config.js` (lint), `.prettierrc.json` + `.prettierignore` (formatting), `tsconfig.json`
(type-checks the plain JS in src/api and src/lib, no rewrite needed), `scripts/quality.mjs` (one command for
all checks) and `scripts/bundle-size.mjs` (fails if the app bundle grows past a budget).

How to adopt (in Claude Code, on a new branch):
1. Copy these files into `app/` (scripts into `app/scripts/`).
2. Install the tools at their CURRENT versions (do not copy arena's pinned versions blindly):
   `npm install -D eslint @eslint/js eslint-plugin-react-hooks globals prettier typescript @types/node`
3. Add to app/package.json scripts:
   "lint": "eslint .", "typecheck": "tsc --noEmit", "format": "prettier --write .",
   "format:check": "prettier --check .", "quality": "node scripts/quality.mjs",
   "bundle-size": "node scripts/bundle-size.mjs"
4. Run them; fix or baseline the reported issues; add them to CI.
5. Run `prettier --write .` in its OWN commit (formatting only), so real changes stay readable.
