# @studentsetu/matching

StudentSetu's matching rules in TypeScript, with no database and no framework, so the same code runs in the
app and in Supabase Edge Functions.

| File | What it does |
|---|---|
| `src/text.ts` | `cleanText`, `editDistance`, `similarity`, `fuzzyMatch` (typo-tolerant search: under 3 letters = word start; else part match, then 50% on the whole text, then 50% on each word) |
| `src/circles.ts` | `canLearn`, `findCircle` (direct swap first, then the smallest exchange circle of 3..4 by DFS with backtracking) |
| `src/slots.ts` | `parseSlot(s)`, `slotText`, `commonTime` ("Mon 14:00-17:00" free-time windows) |
| `src/teams.ts` | `skillMatched`, `cleanSection`, `matchTeam` (score, PBL semester/section, study-group free time), `rankTeams` |

## Tests
`npm install` then `npm test` (unit tests + a brute-force check on 3,000 random campuses) and `npm run typecheck`
(strict TypeScript).

Verified when written:
- `fuzzyMatch` and `editDistance` gave identical results to the original C code (PBL project, `matching/text.c`)
  on 5,000 generated inputs (typos, swaps, capitals, spaces, 1–2 letter queries): 0 differences.
- `findCircle` always found a circle exactly when one exists, always the smallest, every link valid (brute force).
- When several circles of the same size exist, the one returned may differ from the C version (neighbour order);
  both are correct.
