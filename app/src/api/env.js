/**
 * Which data source the app runs on. Read once, shared by the api module and
 * the HTTP client so neither can disagree with the other.
 *
 *   USE_MOCK true   -> the in-memory mock in index.js (default; no server needed)
 *   USE_MOCK false  -> the C++ server at BASE_URL (`/api/...`, GET + POST only)
 *
 * Both flags are BUILD-TIME. Vite inlines `import.meta.env.VITE_*` into the
 * bundle, so changing them means rebuilding (or restarting `npm run dev`) — a
 * visitor can never flip them, and a real-mode build can never fall back to the
 * mock database because the mock branches are not in that bundle at all.
 *
 * Copy `.env.example` to `.env.local` instead of exporting shell variables.
 * Outside a browser (the Node test harnesses) the same names are read from
 * `process.env`, which is how the mock suites turn a launch switch on for one
 * run without touching a file. Where both exist — a test that compiles the app
 * with `scripts/run.mjs --features=...` — the compiled value wins and anything
 * the suite only set in the environment still reaches the app.
 *
 * Run against the server with:
 *   VITE_USE_MOCK=false VITE_API_BASE=http://localhost:8080 npm run dev
 */
function readEnv() {
  const fromNode = typeof process !== 'undefined' && process && process.env ? process.env : {};
  const fromVite = typeof import.meta !== 'undefined' && import.meta && typeof import.meta.env === 'object' ? import.meta.env : {};
  return { ...fromNode, ...fromVite };
}

const ENV = readEnv();

/** anything but the literal string 'false' keeps the mock — a typo cannot go to a live API by accident */
export const USE_MOCK = ENV.VITE_USE_MOCK !== 'false';
export const REAL_MODE = !USE_MOCK;

/** '' (same origin) is a valid choice when a proxy or reverse proxy fronts the API. */
export const BASE_URL = ENV.VITE_API_BASE ?? '';
export const TOKEN_KEY = ENV.VITE_TOKEN_KEY || 'setu.token';

/** Public link prefix for one listing, used by Share. Placeholder until a domain is chosen. */
export const SHARE_BASE_URL = ENV.VITE_SHARE_BASE_URL || 'https://studentsetu.example/item/';

/** Dev server / explicit opt-in. A production bundle never gets these flags on its own. */
const IS_DEV = ENV.DEV === true || ENV.DEV === 'true' || ENV.NODE_ENV === 'development';
// two spellings of the same switch: VITE_DEMO_HINTS is what this app has always
// used, VITE_SHOW_DEV_OTP is the older name. Either turns the hints on in mock
// mode; netlify.toml pins both to false.
const EXPLICIT = ENV.VITE_DEMO_HINTS === 'true' || ENV.VITE_SHOW_DEV_OTP === 'true';

/**
 * Where a reviewer is allowed to be shown the demo sign-in code.
 * Mock mode AND (dev server OR an explicit VITE_DEMO_HINTS=true). Real mode and
 * production builds get no code, and nothing like this is ever logged.
 */
export const DEMO_HINTS = USE_MOCK && (IS_DEV || EXPLICIT);

/**
 * How often an open screen re-reads the server when it is visible and focused,
 * so another member's acceptance shows up without a reload. 0 turns polling off.
 */
export const POLL_MS = Number(ENV.VITE_POLL_MS ?? (USE_MOCK ? 0 : 15000));

/**
 * LAUNCH SWITCHES — four features are built but not part of the first launch, so
 * each one is off by default, in mock mode as well as real mode. Only the exact
 * string "true" turns one on:  VITE_FEATURE_CIRCLES=true npm run dev
 *
 * A switch hides its whole feature in the UI — no tab, card, carousel, button,
 * empty state or profile setting mentions it. The code behind it stays, and the
 * mock tests turn the flags on so those rules stay covered.
 */
const feature = (name) => ENV[name] === 'true';

export const FEATURE_CIRCLES = feature('VITE_FEATURE_CIRCLES');
export const FEATURE_TEAMUP = feature('VITE_FEATURE_TEAMUP');
export const FEATURE_TUTORS = feature('VITE_FEATURE_TUTORS');
export const FEATURE_RATINGS = feature('VITE_FEATURE_RATINGS');

/** Team Up is the one switch the data layer also obeys: /api/teams stays untouched. */
export const TEAMS_ENABLED = FEATURE_TEAMUP;
