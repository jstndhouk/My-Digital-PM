# Chief of Stuff v2 — working conventions

**SPEC.md is the source of truth** for scope, architecture, data model and design. Read it before starting work. Record decisions in its Decisions log (§12).

The owner may not be a professional developer: explain decisions briefly in plain English, and stop to ask about accounts, keys or judgment calls.

This copy was shared from another person's build. `SETUP.md` explains how to stand up your own instance; `docs/HOSTING.md` shows how the pieces fit together. SPEC.md's decisions log records the original owner's choices: change anything you like.

## Stack
- Vite + React 19 + TypeScript (strict), Tailwind v4 (tokens in `src/index.css` `@theme`)
- Supabase (Postgres + Auth + Realtime). Client in `src/lib/supabase.ts`.
- TanStack Query, persisted to IndexedDB (idb-keyval). React Router. date-fns. dnd-kit (lazy, only on Board/Week).
- PWA via vite-plugin-pwa. Hosted on Vercel.
- Package manager: npm. Commands: `npm run dev`, `npm run build`, `npm run lint`.
- **Mac app (Tauri, `src-tauri/`) bundles its own copy of the app and does not update from Vercel.** After shipping a feature, run `npm run mac:build`, quit the app, and replace `/Applications/Chief of Stuff.app` with `src-tauri/target/release/bundle/macos/Chief of Stuff.app`.

## Data rules (these are what keep the app instant)
- **The UI never waits on the network.** Screens render from the TanStack Query cache; every mutation is optimistic.
- **IDs are created on the client** (`crypto.randomUUID()`), so items made offline work right away.
- All writes go through the mutation helpers in `src/data/` (never call `supabase.from(...)` from a component). Mutations have registered defaults (`setMutationDefaults`) so offline writes survive reloads and resume on reconnect.
- Realtime changes patch the cache directly; they never trigger a refetch storm.
- Each table has `user_id uuid default auth.uid()` and RLS `user_id = auth.uid()`. Sign-ups are disabled; it is a single-user app.
- Delete = set `deleted_at` (trash, purged after 30 days). Archive = set `archived_at`.
- Conflict rule: last write wins (single user).
- Migrations live in `supabase/migrations/NNNN_name.sql`. Never edit one that has been applied; add a new one.

## Server pieces (Vercel `api/` + Supabase)
- `api/capture.ts` (edge): Shortcuts/Siri capture. API keys are hashed in `api_keys`; checked by `capture_context` / `capture_insert` (SECURITY DEFINER).
- `api/push-test.ts`, `api/morning.ts` (Node): Web Push via `web-push` (ESM: use `import * as webpush`). Morning summary is pinged by Supabase **pg_cron** (`ping_morning`, 11:30 and 12:30 UTC) with a shared secret.
- **Secrets:** `VAPID_PRIVATE_KEY` and `CRON_SECRET` live only in Vercel env (sensitive). `CRON_SECRET` is also in Supabase Vault as `cron_secret`. The public VAPID key is `VITE_VAPID_PUBLIC_KEY`. There is **no service-role key anywhere**; keep it that way (use guarded SECURITY DEFINER functions instead).
- `api/review-reminder.ts` (Node): Sunday 3 pm weekly-review push, pinged by pg_cron (`ping_review_reminder`, Sundays 19:00 and 20:00 UTC); data via `review_reminder_due` / `review_reminder_mark` (secret-guarded SECURITY DEFINER).
- `api/workouts.ics.ts` (edge): Apple Calendar feed of planned workouts; `?key=cosf_…` is a separate read-only feed key checked by `workouts_feed` (only its hash is in `settings.prefs.feed_key_hash`). Written by `src/lib/icsWrite.ts`.
- `api/nutrition.ts` (edge): food to Apple Health. An iPhone Shortcut GETs yesterday's calories/macros (`nutrition_day`) with a capture key, logs them with "Log Health Sample", then POSTs to mark the day sent (`nutrition_mark_sent`, `settings.prefs.health_nutrition_sent`) so nothing is double-counted.
- `api/recipe-import.ts` (edge): signed-in; fetches a recipe page and returns the schema.org Recipe it embeds (`src/lib/recipeLd.ts`). Link guards for any user-supplied URL live in `src/lib/safeUrl.ts`.
- `api/calendar.ts` (edge): reads the dashboard's calendar links (`settings.prefs.calendars`) with the user's token and returns expanded events (parser: `src/lib/ics.ts`, ical.js; server-only).
- **Monarch flex budget:** a claude.ai cloud routine ("Chief of Stuff: Monarch flex budget snapshot", 11:30 + 17:30 UTC) reads Monarch `GetBudget` and calls `budget_put(jsonb)` (owner-only) via the Supabase connector; the dashboard reads `budget_snapshot` (`src/modules/dashboard/budget.ts`).
- `api/` files can't import from `src/` except the pure `src/lib/capture.ts` / `recurrence.ts` / `ics.ts` / `safeUrl.ts` / `recipeLd.ts` / `ingredients.ts` / `icsWrite.ts` (edge function bundles them). Type-check with `npx tsc -p api/tsconfig.json --noEmit`.

## Code layout
- `src/lib/` — infrastructure (supabase client, query client, persistence, dates)
- `src/data/` — types, query hooks and mutations per table
- `src/components/` — shared UI (TaskCard, TaskEditor, Sheet, etc.)
- `src/routes/` — one file per view, lazy-loaded
- `src/modules/` — Phase 3 modules. `dashboard/` (kitchen iPad screen, `/dashboard`), `review/` (Weekly Review, `/review`) `meals/` (recipes + weekly plan, `/meals`) and `workouts/` (`/workouts`, plus the Week view row) are built. Modules read/write core data via `src/data/`; they never change core tables' shape.

## Design system: "Graphite + glass" (replaced Midnight glass on 2026-11-28)
Full system (tokens, components, guidelines) is the "Chief of Stuff" design system artifact; mock-ups are on the "Chief of Stuff Mock-ups" canvas.
- **Two themes.** Raw values are `--cos-*` in `src/index.css` (`:root` = dark, `:root[data-theme='light']` = light); Tailwind colours (`bg-surface`, `text-muted`…) point at them, so components never branch on theme. `src/lib/theme.ts` + the inline script in `index.html` set `data-theme` (Settings → Appearance: System / Light / Dark, per device)
- Surfaces: `canvas` (page), `surface` (cards, solid), `surface-2` (hover, inputs, tracks), `surface-3` (pressed/selected). Edges: `line` (hairlines), `line-strong` (edges that mark a control, 3:1)
- Text: `ink`, `muted`, `dim`, all ≥4.5:1 on canvas/surface/surface-2 in both themes. Never hard-code hex or `white/…` colours: they break light mode
- **One signal colour**: `accent` (mint) for the one primary thing on screen: primary button, +, checked boxes, active tab, progress. Text on an accent fill is `text-on-accent`. Tints: `accent-soft` (selected card, active nav). `accent-2` (iris) is only for repeats. No gradients except the glow
- **Glass only on floating layers** (dock, sheets, Mac sidebar and drawer, command bar, capture, toasts): `glass` (with float shadow) / `glass-strong` utilities. Cards, buttons and lists stay solid. `.glow` in Shell is the one soft mint light at the top
- **Priority = checkbox ring colour** (`PRIORITY_RING` in TaskCard: `prio-high` / `prio-med` / `prio-low`), plus a "High" tag. Blocked = a card flag (`blocked`), never a column. The area shows as a small dot, no card wash
- Shadows: `shadow-float` for floating things only, `shadow-press` for the faint lift on cards. No coloured glows
- **Phone**: big iOS-style titles (34px, tight tracking), 15px card titles, rounded-2xl cards, floating glass dock (Today · Inbox · + · Shopping · More) with a sliding `accent-soft` highlight, 44px minimum tap targets, swipe right = complete, swipe left = schedule, 16px inputs so iOS doesn't zoom
- **Mac** (`md:` breakpoint and up): stays dense: 13px card titles, 11px meta, ~56px cards
- **Motion**: `rise` on page entry, check pop + burst then slide-out on complete (`COMPLETE_MS` in TaskCard), spring on the dock highlight, progress ring animates. Respect `prefers-reduced-motion` (handled globally)
- Font: Geist

## Performance budget (requirements)
- Any interaction updates the screen in <100 ms
- Open from cache <1 s; <2 s cold on cellular
- Main JS bundle <250 KB gzipped; routes lazy-loaded. Check with `npm run build`.

## Demo mode and screenshots
- `?demo` on the dev server (`src/dev/flag.ts`, `src/dev/demo.ts`): made-up data, no sign-in, no network, nothing saved; dev-only, not in the production build.
- `node scripts/screenshots.mjs [outDir]` (dev server running) saves iPhone, Mac and iPad PNGs at retina size to `screenshots/` (gitignored). `ONLY=iphone,mac-week` limits it; `CLOCK=` sets the fake time.

## Git
- Small commits, one working step each, clear messages. Never commit `.env.local`.
