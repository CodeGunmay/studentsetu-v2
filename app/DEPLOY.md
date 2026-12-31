# Deploying StudentSetu

## Today: the demo build

There is no backend yet, so every build runs on the demo data in `src/api/seed.js`.
Nothing is shared between visitors and nothing survives a reload.

- `netlify.toml` builds this demo (`VITE_USE_MOCK = "true"`) for review links.
- `npm run build` produces the same demo in `dist/` for any static host.
- `vite.config.js` refuses a real-mode build (`VITE_USE_MOCK=false`) whose API address is empty or a
  placeholder, so a broken build cannot be published by mistake.

## Next: the real backend (milestone 2)

The backend will be Supabase (Mumbai), designed in `docs/DATABASE.md`. Its data layer replaces the
real-mode branch of `src/api/index.js` (written for an earlier REST server that will not be used).
Do not build real mode until that work is merged; this file will then describe the Supabase settings.

## Then: Android and iOS (milestone 3)

The app will be packaged with Capacitor. The mobile build sets `VITE_DISABLE_SW=true` (no web service
worker inside the app) and `VITE_APP_ONLY=true` (opens straight into the app, without the website pages). Release steps for both stores are in `docs/OPS.md`.
