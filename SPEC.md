# Chief of Stuff v2 — Build Spec

*Status: planning · Owner: original author · Builder: Claude Code · Last updated: 2026-11-27*

## 1. Why we're rebuilding

The current Chief of Stuff (Replit, React + Express + Replit KV) works, but:

- **It's laggy.** Every action goes from the browser to the Express server to the KV store and back, and Replit hosting adds a slow start-up after idle time.
- **the original owner doesn't use it on his phone.** That defeats half the point. Capture and shopping happen away from the desk.
- **It grew in pieces.** Tasks, AI Projects, Shopping, Meals, Workouts and Dashboard were each added as their own surface.

v2 starts with no data (nothing is migrated from Replit). It's built with Claude Code, installed on the Mac as an app, and designed to be **instant and phone-first**.

**Retired as part of this:** Docket (the GitHub-based task system) and the OpenClaw integration. v2 has no outside dependency on either.

## 2. Product principles

1. **Instant, always.** Every tap or keystroke updates the screen within 100 ms. The app never waits on the network to show a change.
2. **Capture beats organization.** Getting something in takes under 3 seconds from anywhere. Sorting happens later, in the Inbox or the weekly review.
3. **Phone for capture, shopping and today. Mac for planning and review.** Each device is designed for what you actually do on it, not as a shrunken or stretched copy of the other.
4. **One task model, many views.** No separate boards that do the same thing.
5. **A small core plus plug-in modules.** Modules (Meals, Workouts, Dashboard) read from and write to the core. They never complicate it.
6. **Dense and calm.** Keep the existing visual language (section 9).

## 3. Architecture

| Layer | Choice | Why |
|---|---|---|
| Frontend | Vite + React + TypeScript | Same mental model as v1, fast builds |
| Data/sync | Supabase (Postgres + Auth + Realtime) | Already part of the portfolio's shared infrastructure; real database; changes sync live between Mac and phone |
| Local cache | TanStack Query with persistence to IndexedDB, plus optimistic updates | The app opens straight from cache and edits show up immediately; this is the fix for the lag |
| Hosting | Vercel | Fast global delivery; serverless functions for the API and AI calls |
| Mac app | Tauri v2 wrapper (phase 2) | Global quick-capture hotkey, menu-bar icon, native notifications, opens at login |
| Mac app (phase 1) | Safari → "Add to Dock" | Works immediately with zero extra build work |
| iPhone | Home-screen PWA with Web Push enabled | Notifications work for home-screen PWAs on current iOS |
| AI | Claude API via a Vercel serverless function (key kept server-side) | Plain-language capture parsing, project breakdown, day planning, review summaries |
| Auth | Supabase Auth, single user, long-lived session (magic link or passkey) | It's now on the public internet, so it needs a login, but the original owner should almost never see it |

**Performance budget:**
- Opening from a home-screen icon: under 1 s from cache, under 2 s cold on cellular
- Any interaction: under 100 ms to the screen updating
- Main JS bundle: under 250 KB gzipped (modules lazy-loaded)

**Offline:** reading works fully offline, which matters for Store mode in a store with bad signal. Writes queue up and sync when the connection returns.

## 4. Data model (core)

- **areas** — Cleaning, Home, Household Projects, Admin, Follow-ups (editable list; color + sort order)
- **projects** — name, area (optional), status (active/someday/done), goal or notes. Covers household projects, AI builds and Best Life Ever goals alike.
- **tasks**
  - title, notes, area_id, project_id (optional), parent_id (subtasks)
  - status: `inbox · backlog · up_next · in_progress · done`
  - priority (none/low/med/high) — shown as the 3px left stripe
  - blocked (flag + reason)
  - `scheduled_for` (the day the original owner plans to do it) ≠ `due_date` (the deadline)
  - recurrence: rule + mode (`fixed` e.g. every Monday, or `after_completion` e.g. 2 weeks after last done)
  - person_id + follow_up_direction (`i_owe` / `waiting_on`)
  - type: `task` | `shopping_trip` (a trip has store_id and pulls its item list live)
  - completed_at, archived_at, sort_order, timestamps
- **people** — name, notes (for follow-ups)
- **stores** — name, sections in aisle order
- **shopping_items** — name, store_id, section, list (`provisions` / `buy` / `considering`), active (an inactive Provisions item sits in that store's Library for one-tap reactivation)
- **api_keys** — for Shortcuts and other outside writers (x-api-key header)

Modules add their own tables: recipes, meal_slots, workout_templates, workout_days, reviews.

## 5. Core features (Phase 1–2)

### 5.1 Inbox and capture
- Anything captured without an area lands in the **Inbox**
- **Plain-language parsing**: `call Tom fri #followups !high` → title "Call Tom", scheduled Friday, area Follow-ups, high priority. Simple rules handle the common patterns; Claude handles anything they can't.
- **Ways to capture:**
  - Mac: ⌘K command bar → "New task"; global hotkey in the Tauri phase (e.g. ⌥Space opens a floating capture box from any app)
  - iPhone: a big + button in the app; an **Apple Shortcut** that posts to `/api/capture` (works from Siri, the share sheet, the Action button, Back Tap)
  - "Add to shopping" also works from the same Shortcut (`buy milk @kroger`)
- Inbox processing: work through items one at a time with the keyboard (assign area → schedule → next)

### 5.2 Views
- **Today** (default landing): Dashboard strip at the top, then scheduled-today tasks, overdue tasks, and today's follow-ups. On the phone this is the whole app's home screen.
- **Week**: a 7-day grid; drag tasks onto days; the workout row lives here (module)
- **Board**: kanban by status, grouped into rows by area *or* by project (toggle). This replaces the separate AI Projects surface.
- **Projects**: list of projects with progress; opening one shows its tasks and subtasks
- **Follow-ups**: grouped by person, split into "I owe" and "Waiting on"
- Clicking a card opens a **right-side drawer** on Mac and a **bottom sheet** on the phone

### 5.3 Recurring tasks
- Fixed schedule (every Monday, the 1st of each month) or based on completion (2 weeks after last done)
- Completing one creates the next occurrence immediately

### 5.4 Shopping
- Keep from v1: Provisions / Buy List / Considering, the per-store Library, and Store mode
- New: items sorted by **store section** in aisle order; Store mode is phone-first, with huge tap targets and checked items sinking to the bottom
- Shopping-trip tasks pull that store's Buy List live until the trip is completed

### 5.5 Keyboard-first on Mac
- ⌘K command bar (create, jump to, search, run any action)
- J/K to move · Enter opens · E edit · S schedule · D due · 1/2/3 priority · B block · X complete · ⌘Z undo everywhere
- `?` shows the shortcut sheet

### 5.6 Basics
- Search across everything (titles, notes, shopping)
- Archive instead of delete; deletes go to a 30-day trash
- Nightly JSON export to Supabase storage, plus a manual "Export all"
- Notifications: a daily morning summary and due reminders (Web Push on phone, native on Mac)

## 6. Modules (Phase 3)

### 6.1 Weekly Review — the Best Life Ever Sunday ritual — built 2026-11-28
A guided, step-by-step flow at `/review` (saved as you go; resumes on any device):
1. Clear the Inbox
2. Overdue and slipped tasks: reschedule, demote or drop
3. Projects: is each one moving? Set the next action for each
4. Follow-ups: who's owed what
5. Plan meals for the week (Meals module) → generates the shopping list
6. Plan workouts for the week (Workouts row)
7. Schedule the week (drag onto Week view)
8. Short reflection (3 prompts) saved as a review record

Step 5 is the Meals planner and step 6 the Workouts planner.

### 6.2 Meals (replaces Fridge) — built 2026-11-28
At `/meals` (Plan and Recipes tabs); also step 5 of the Weekly Review and a line on the dashboard.
- Recipe library (ingredients, tags, rough macros)
- Weekly plan: breakfast / lunch / dinner; one slot can hold several recipes (main + sides)
- Sunday batch-prep sequencing
- Rough daily macros, for reference only
- "Generate shopping list" → adds missing ingredients to the Buy List under the right store and section

### 6.3 Workouts — built 2026-11-28
At `/workouts`; also on the Week view, step 6 of the Weekly Review, Today and the dashboard.
- Workout templates; drag onto days in the Week view
- **Apple Calendar sync via a subscribable ICS feed** (built as `/api/workouts.ics?key=cosf_…`). This replaces the old OpenClaw push. Apple Calendar subscribes once and refreshes on its own.
- The same feed can optionally include tasks that have a scheduled time

### 6.4 Dashboard (replaces Wagner Ledger cards) — built 2026-11-28
A full-screen kitchen screen at `/dashboard` for a landscape iPad (A16), separate from Today. Always dark.
- **Top left:** big clock, weather (temp, condition, high/low), date, the calendar's Now/Next line and all-day events, a one-line rain tip, and a daily quote.
- **Right:** Top 3 tasks (high priority first, then the rest of today in order; tap the ring to complete), pills for overdue / Inbox / follow-ups, and This week.
- **Bottom timeline, 6 AM–10 PM:** temperature line with a fill that fades downward, rain-chance bars, daylight shading with sunrise/sunset markers, TV-guide event blocks (next one outlined in mint), now playhead, past hours dimmed.
- **Kitchen mode:** screen wake lock; night mode 10 pm–5 am (dim clock plus tomorrow's first event, tap to peek for a minute, `?night` previews it); reloads itself at 3:30 am; shows an Offline note and keeps the saved data.
- Current-events and learning-pipeline cards are **dropped for now**, since they depended on OpenClaw. Revisit if the learning pipeline gets a new home.

## 7. AI layer (Phase 4)
All AI features are optional buttons. Nothing happens automatically.
- **Break down**: project or task → suggested subtasks (accept or edit)
- **Plan my day**: suggests a realistic Today list from the backlog, the due dates and what's already scheduled
- **Review summary**: what got done, what keeps slipping, patterns across weeks
- **Capture fallback**: parses messy plain-language input

## 8. Phases and done criteria

| Phase | Scope | Done when |
|---|---|---|
| **1. Core** | Supabase schema + auth, Today/Week/Board/Projects/Follow-ups views, Inbox, drawer/sheet editing, Shopping + Store mode, offline cache, PWA install on iPhone + Mac Dock | the original owner uses it on his phone daily for a week without it feeling slow |
| **2. Mac + capture** | Tauri wrapper with global hotkey + menu bar, ⌘K, keyboard shortcuts, plain-language parsing, `/api/capture` + iPhone Shortcut, recurring tasks, notifications | Capture takes under 3 s from either device |
| **3. Modules** | Weekly Review, Meals, Workouts + ICS feed, Dashboard | A full Sunday review runs end to end in the app |
| **4. AI** | Break down, Plan my day, Review summary | Each feature saves time in real use, or it gets cut |



## 9. Design language (carried over from v1)
- Density first: ~56px cards, 13px card titles, 11px meta, Geist font
- Dark navy: #0D1220 base; #131A2A / #1A2334 surfaces; blue-tinted borders
- Cyan-teal #2DD4BF accent, used sparingly
- Priority = 3px colored left stripe; blocked = card flag, not a column
- Flat bordered cards; shadows only on floating panels
- **Phone adaptations:** 44px minimum tap targets, bottom tab bar (Today · Inbox · + · Shopping · More), swipe right to complete, swipe left to schedule

## 10. Out of scope / retired
- Migrating data from the Replit app (starting fresh)
- OpenClaw integration (no longer used)
- Docket (GitHub Issues task system), to be shut down
- Sharing or multiple users
- Separate AI Projects surface (now projects inside Tasks)

## Backlog (later MVP)
- **AI features (Phase 4): deferred, 2026-12-07.** Justin chose to skip them until the app is set up and working day to day. Revisit for a later MVP: Break down, Plan my day, Review summary, and the capture fallback for messy text. They need a separate pay-as-you-go Claude API key kept server-side in Vercel.

## 11. Open questions
- Name: keep "Chief of Stuff" for v2?
- Is a native iPhone wrapper (Capacitor, sideloaded with the Apple developer account) ever worth it, if the PWA still doesn't get used on the phone?

## 12. Decisions log

*Phase 1 (Core), built 2026-11-27.*

**Infrastructure**
- **Supabase:** a dedicated free project, `chief-of-stuff` (US East / Ohio), separate from the other portfolio projects. Migrations live in `supabase/migrations/`.
- **Hosting:** Vercel project `chief-of-stuff`, auto-deploying from your private GitHub repo (`main` = production).
- **Versions:** Vite 8, React 19, TypeScript 7, Tailwind 4, React Router 8, TanStack Query 5.

**Security and auth**
- Every table has `user_id default auth.uid()` and an "owner only" row-level-security policy. Public sign-ups are **off**, so the one account is created in the Supabase dashboard. The Supabase security advisor runs clean.
- **Sign-in: password is the primary method, magic link the backup.** Supabase's built-in email can't be edited without custom SMTP, so it carries only a link, not a code. On the iPhone, links open in Safari, which doesn't share storage with the home-screen app, so the PWA signs in with a password set in Settings. The session refreshes itself, so sign-in is rare. *Revisit:* passkeys, or custom SMTP (e.g. Resend) to add a code to the email and lift the email rate limit.

**Sync and offline**
- **One cache entry per table, holding all rows, persisted to IndexedDB.** At single-user scale a full fetch is small, and it avoids delta-sync complexity. Revisit if any table passes ~5k rows.
- **IDs are generated on the client** (`crypto.randomUUID()`), so items created offline work immediately and nothing is swapped when they sync.
- **Writes run serially, in order** (TanStack mutation scope `sync`). Offline they pause, are persisted with the cache, and resume after a reload. Rows with a pending write are never overwritten by a refetch or a realtime echo.
- **Conflicts:** last write wins (single user).
- **Delete** = `deleted_at` (Trash). A pg_cron job purges anything older than 30 days nightly at 03:00 UTC. **Archive** = `archived_at`.

**Tasks**
- Giving an Inbox task an area or project moves it to Backlog. Quick-add with no area and no date lands in the Inbox.
- Scheduling an Inbox or Backlog task promotes it to Up next.
- Today shows Overdue, Today, Follow-ups (follow-up tasks due or scheduled ≤ today), In progress, and a collapsed "Done today".
- The Board's Done column shows the last 14 days. The swimlane choice (area/project) is remembered per device.
- Drag and drop (dnd-kit) is on the desktop Week and Board views. On the phone, Week is a day list (swipe left to reschedule), and Board cards are dragged with a short press-and-hold.

**Shopping**
- **Provisions** = staples needed now. Finishing a trip sends bought provisions back to the store's **Library** (inactive), and "+ Need it" reactivates them in one tap.
- **Buy list** = one-off items. Finishing a trip moves bought ones to the Trash, so a mistake can be undone for 30 days.
- **Considering** items are never shown in Store mode.
- **Shopping trips are in Phase 1 (lightweight):** a task of type `shopping_trip` with a store shows that store's live remaining count and links to Store mode. Finishing the trip completes it.

**Design (changed after Phase 1)**
- §9's navy-and-flat look was replaced with **"Midnight glass"**: a near-black canvas with an aurora glow, frosted-glass cards and sheets, a teal→violet signature gradient, a floating glass tab dock, big iOS-style titles on the phone, and completion/progress animations. the original owner wanted the iPhone app to feel modern and impressive, without being tied to the original palette. The Mac layout stays dense. Details are in CLAUDE.md "Design system".
- The Today hero has a greeting, a large date, a glowing progress ring (done / total today) and status chips (overdue, left, follow-ups, Inbox).
- **2026-11-28: "Graphite + glass" replaced Midnight glass**, at the original owner's request (he wanted it sleeker and more modern, with "a little glass" kept). Calm graphite surfaces and one mint signal colour (`accent`, taken from the app icon) instead of the aurora and the teal→violet gradient. Cards and buttons are solid so lists stay crisp; frosted glass is only on floating layers (dock, sheets, Mac sidebar and drawer, command bar, capture), over one soft mint glow at the top. **Priority moved from the glowing left stripe to the checkbox ring colour**, plus a "High" tag so it doesn't rely on colour alone. The area colour wash on cards is gone (the area dot remains). **A light theme was added**: Settings → Appearance (System / Light / Dark, saved per device). The source of truth is the "Chief of Stuff" design system artifact (tokens, components, guidelines) and the mock-ups canvas; CLAUDE.md "Design system" has the summary.

**PWA**
- vite-plugin-pwa with `registerType: 'prompt'`: a new version shows a "Reload" toast rather than reloading mid-edit. The whole app (all views and fonts) is precached.
- Icon (redone 2026-11-28 to match Graphite + glass): the app's checked checkbox, a mint disc with a dark check on a graphite tile with the soft mint glow. The earlier knot-and-check icon was too busy at small sizes. Sources are SVG in `design/` (`icon.svg` full-bleed for iPhone/PWA, `icon-mac.svg` on Apple's 824px grid with shadow, `tray.svg` menu-bar template), rendered to `design/icon-master-1024.png` / `icon-mac-1024.png`; Mac sizes come from `npx tauri icon design/icon-mac-1024.png -o src-tauri/icons` (delete the android/ios folders it adds). `design/icon-concepts.html` shows the three options considered.

**Measured performance** (production build, local)
- Main JS: 169 KB gzipped (budget 250).
- Cold first paint: 144 ms with 205 KB transferred.
- Repeat open: 64 ms, served entirely by the service worker.

**Deferred to Phase 2+** (hooks left in place)
- Recurrence columns exist but have no UI.
- `api_keys` table exists, with no `/api/capture` yet.
- `settings` table exists. Per-device UI preferences use localStorage for now.
- `DashboardSlot` placeholder on Today; workout-row placeholder in Week.
- `src/modules/` reserved for Phase 3 modules.

### Phase 2 (Mac + capture), built 2026-11-27

**Capture syntax** (one parser in `src/lib/capture.ts`, shared by the app and `/api/capture`)
- **Dates:** `today`/`tod`, `tmrw`, weekdays (`fri` = the next one, counting today), `next week`, `in 3 days`, `dec 5`, `12/5` → *scheduled*. Prefix with `due`/`by` for a *deadline*.
- Dates are only read at the **start or end** of the text, so "ask about Friday plans" keeps its title.
- **Tags:** `#area` and `+project` (partial names match), `!high`/`!med`/`!low` (or `!3`/`!2`/`!1`), `@name` = waiting on, `owe @name` = I owe (an unknown name creates a person).
- **Shopping:** a line starting with `buy` is shopping (`buy milk @kroger`), *unless* it also has task tags (`buy posts +fence !2` is a task). Shopping captures reuse an existing item: a Library staple is reactivated, and a Considering item moves to Buy.
- **Repeats:** a phrase at the end: `every mon`, `every weekday`, `every 2 weeks`, `monthly on the 1st`, `every 3 months after done`.

**Keyboard (Mac)**
- ⌘K command bar: create with parsing, jump to views/projects/stores, find tasks, act on the selected task.
- J/K cursor; X, S, D, 1/2/3, B, A, ⌫, E/Enter, N, `/`, G+letter; `?` shows the sheet.
- ⌘Z undoes anything that showed an Undo toast (a shared undo history, 50 deep).

**Capture API + iPhone Shortcut**
- `POST /api/capture` (edge) with an `x-api-key` header. Keys are created in Settings and shown once; only the SHA-256 hash is stored.
- The key is checked inside Postgres (`capture_context` / `capture_insert`, SECURITY DEFINER), so **no service-role key exists anywhere**.
- The user's time zone is saved in `settings.prefs.timezone` so "today" is local.
- Shortcut guide: `docs/iphone-shortcut.md`. Use **Stop and Output**, not Show Notification, so Siri says the result. Siri's AI can rewrite requests that sound like questions to Siri.

**Recurring tasks**
- Stored as an RRULE-like string (`FREQ=WEEKLY;INTERVAL=1;BYDAY=1`) plus a mode: `fixed` (calendar) or `after_completion`.
- Completing creates the next copy immediately, with unchecked subtasks and the same do/due gap. Undo removes it.
- **Every** completion path (checkbox, swipe, X, Board → Done, editor, finishing a store trip) goes through `completeTask`.

**Notifications**
- Web Push with VAPID. The iPhone needs the home-screen app (Apple's rule).
- The 7:30 summary is triggered by **Supabase pg_cron** at 11:30 and 12:30 UTC; whichever run is 7:xx local time sends (daylight-saving safe), once a day. Vercel's free cron isn't minute-precise, which is why the schedule lives in Supabase.
- Shared secret: Vercel `CRON_SECRET` plus Supabase Vault `cron_secret`. The private push key lives only in Vercel. Toggle: Settings → Notifications.
- The Mac app does its **own** native 7:30 notification from local data (no web push inside the app).

**Mac app (Tauri v2)**
- Built and run locally, so it isn't code-signed. Gatekeeper doesn't block apps built on the same Mac. Developer ID signing and notarization are only needed if it's ever distributed; the original owner has an Apple Developer account for that.
- The app bundles its files (instant, offline) and has no service worker. A rebuild (`npm run mac:build`) picks up app changes; auto-update is a future step.
- Signs in with a password (email links can't open inside the app).
- ⌥Space toggles a floating capture window; clicking away or Esc hides it.
- Closing the main window keeps the app in the menu bar. Open at login is on by default and can be toggled in the menu bar.

### Dashboard module, built 2026-11-28
- **Weather:** Open-Meteo (free, no key), °F, refreshed every 30 min and kept in the saved query cache. Location comes from the device (asked once, rounded to about 1 km, saved per device in localStorage), with a US ZIP fallback via zippopotam.us in Settings → Dashboard. Rain is "likely" at 50%+ and a "small chance" at 30%+. New `rain` colour token for both themes.
- **Calendars:** answers the open question: iCloud public calendar links work well. `GET /api/calendar` (edge) reads the links from `settings.prefs.calendars` through RLS with the user's own token (still no service-role key), fetches them, expands repeats with **ical.js** (in the pure `src/lib/ics.ts`) and returns today plus 7 days. It accepts any https/webcal feed (Partiful works too), with guards: no plain http, IP addresses or local names; 10 s timeout; 5 MB cap; the reply must be a real calendar. Refreshed every 15 min, cached for offline. ical.js is server-only, so the app bundle didn't grow.
- **Path note:** `/api/calendar` is the dashboard's reader; the outgoing Workouts feed is `/api/workouts.ics`.
- **Quotes:** 50 bundled quotes (`src/modules/dashboard/quotes.ts`), one per calendar day, same on every device. Only quotes whose source is certain; commonly misattributed lines are left out. Tone follows the original owner's Daily Perspective entries.
- **Per-device settings** (localStorage): weather location and "Open to the dashboard on this device" (the app start redirects `/` to `/dashboard`). Calendar links are per account.
- **Not done:** a glow that shifts with the time of day (not chosen); calendar events in This week (tasks only for now).

### Weekly Review module, built 2026-11-28
- **Table `reviews`** (migration 0007): one per week, `week_of` = the Sunday it's done on; it plans the Mon–Sun after. Started Thu–Sat it counts for the coming Sunday; Mon–Wed, for the one just gone. Stores `step` (resume point), `answers` (reflections, meal/workout notes) and a `stats` snapshot on finish (tasks finished that week, tasks planned for the next). Synced like the core tables (optimistic, offline, realtime) and purged from the trash after 30 days.
- **Flow:** progress bar (tap to jump), Back/Next, every task action one tap with an Undo toast. Overdue offers Next week (Monday) / Unschedule / Clear deadline / Backlog / Done / Drop; Projects flags any active project with no up-next task and adds one inline; Schedule the week offers Mon–Sun chips for up-next tasks with no day.
- **Prompts (the original owner's pick):** What went well this week? What got in the way? What matters most next week?
- **Nudges (the original owner's pick):** a Weekly review card on Today on Sundays until finished, plus a push at 3 pm local on Sundays: pg_cron 19:00 and 20:00 UTC → `/api/review-reminder` (secret-guarded, like the morning summary; migration 0008), skipped if the review is done. Toggle in Settings → Notifications. The old `DashboardSlot` placeholder on Today is gone; the review card took its place.

### Meals module, built 2026-11-28
- **Tables** (migration 0009): `recipes` (ingredients as jsonb `{text, name, qty, unit}`, steps, prep/cook minutes, per-serving calories/protein/carbs/fat, `prep_ahead`, tags, link, notes) and `meal_slots` (date + breakfast/lunch/dinner, a recipe **or** a plain title like Leftovers; several per slot). Synced like the core tables.
- **Adding recipes (the original owner's pick: type/paste + link):** paste ingredients one per line; `src/lib/ingredients.ts` reads amount/unit/name (fractions, ranges, notes in brackets, prep words after commas). **From a link:** `POST /api/recipe-import` (edge, signed-in, same link guards as calendars via `src/lib/safeUrl.ts`) reads the schema.org Recipe data sites embed (`src/lib/recipeLd.ts`) and fills the editor for review. **Limit:** big sites behind bot protection (Allrecipes, Serious Eats, Simply Recipes, Budget Bytes, Cookie and Kate in testing) refuse automated reads, so those need pasting; smaller blogs (e.g. Love & Lemons) import fully.
- **Macros (the original owner's pick):** calories, protein, carbs and fat per serving; each day on the plan shows rough totals (recipe × servings eaten).
- **Shopping list:** combines the week's ingredients (plurals merged, same-unit amounts added, a recipe counts each time it's planned), cupboard staples (salt, pepper, water…) start unticked, things bought before keep their store/aisle (Provisions come back from the Library, Buy items are re-listed, already-listed ones are skipped), new ones go to a chosen store with a "For: recipe" note. One Undo reverts the lot. No pantry inventory.
- **Sunday prep:** prep-ahead recipes on the week's plan, longest first, total time, ticks kept per week on the device.
- **Plan week:** defaults to the current week, or next week on Sundays. The review plans the week after its Sunday.
- **Dashboard (the original owner's pick):** today's meals under the Next line: all three before 10:30, lunch + dinner until 2 pm, then dinner.

### Workouts module, built 2026-11-28
- **Detail (the original owner's pick): simple.** `workout_templates` (name, kind, minutes) and `workout_days` (date, optional HH:MM start, done tick). A planned workout copies name/kind/minutes from its template, so editing a template doesn't rewrite history. One-offs can be typed. No per-set logging.
- **Planning:** the Workouts page (week columns on the Mac, list on the phone); on the Mac Week view, drag a template onto a day or drag a planned workout to move it (`TaskDnd` got `onDropOther` / `<Draggable>`); Weekly Review step 6.
- **Apple Calendar feed:** `GET /api/workouts.ics?key=cosf_…` (edge), written by `src/lib/icsWrite.ts`. **All-day unless timed (the original owner's pick)**; timed ones are blocks of their length (an hour if unknown) in the user's time zone; done ones get a ✓; 30 days back to 90 ahead; Apple refreshes about hourly. The key is **separate and read-only** (not a capture key): made in Settings → Workouts in Apple Calendar, shown once, only its SHA-256 kept in `settings.prefs.feed_key_hash`; `workouts_feed(key)` (SECURITY DEFINER, anon-callable, migration 0010) can only read workouts. A new link replaces the old; Turn off removes it.
- **Showing today's workout (the original owner's pick: dashboard + Today):** Today has a Workout card with a tick; the dashboard shows a Workout line until it's done, and timed workouts become timeline blocks and count for Now/Next.
- **Phase 3 is now feature-complete** (Weekly Review, Meals, Workouts + feed, Dashboard). Its done-when, "a full Sunday review runs end to end in the app", is the original owner's to confirm on a real Sunday.


### Project LeanNation menu in Meals, added 2026-11-29
- Optional: the original owner buys weekly meals from Project LeanNation (one store location).  To use it, change the store id in `src/modules/meals/pln.ts`, or ignore the button. Their website has no per-meal links, but the store has a public JSON feed (`apiv2.projectleannation.com/public/stores/<Intown id>`) that browsers may read (CORS `*`). So the app fetches it directly; there's no server piece and no key.
- **Meals → Recipes → "Project LeanNation menu"** (`src/modules/meals/pln.ts`, tested): **both plans (the original owner's pick)**. Lifestyle meals keep their name; Athlete ones get " (Athlete)". All are tagged `Project LeanNation` + the plan. Each gets 1 serving, calories/protein/carbs/fat, the description as notes, and microwave instructions as steps. There are no ingredients, so they never land on the shopping list.
- **Refresh button, not a one-time import (the original owner's pick):** it adds new meals and updates macros on existing ones (matched by name). It never revives a meal you trashed, and it keeps meals that have left the menu, so past plans stay intact. Protein balls ("Lean Cheats") are left out (the original owner's pick).

### Flex budget on the dashboard (Monarch), added 2026-11-29
- **Why:** Optional: shows a Monarch Fixed & Flex budget on the dashboard. It stays hidden unless a snapshot is written (see below).
- **Data route (the original owner's pick): a scheduled Claude routine, not a direct Monarch login.** Monarch has no official API. The alternative, its private API with a login token kept in Vercel, would put a full-access token on the server and could break without warning. Instead, a scheduled Claude routine (set up separately in your own Claude account) runs at 11:30 and 17:30 UTC (6:30 am and 12:30 pm Eastern in winter, an hour later in summer). Each run reads `GetBudget` through the Monarch connector and saves totals with `select public.budget_put(json)` through the Supabase connector. The routine may use only those two tools (`permitted_tools`). No new secrets anywhere.
- **Table `budget_snapshot`** (migration 0011): one row (`data` jsonb + `updated_at`); the app may read it but never write it. `budget_put` is SECURITY DEFINER with execute revoked from anon and authenticated, so only the database owner (the routine) can call it. It checks the shape before saving. Only totals are stored (month, flex budget/spent, flex categories); no transactions or merchants.
- **Dashboard (the original owner's pick: flex left + 4 bars):** left column, under the day's lines (the right column had no room). It shows "$X left / $X over of $<flex budget> · N days to go", then the four biggest flex categories as bars. A tick marks where spending would be if spread evenly over the month. Colours: mint on track, amber spending faster than the month, red over. The block hides until the month's first snapshot arrives and shows "As of …" if the numbers are more than 36 hours old. The app checks every 30 minutes and keeps the last snapshot for offline.

### Typed-in meals with rough macros, added 2026-11-29
- the original owner eats out sometimes and wants it in the plan without making a recipe (and without any web lookup of nutrition).
- **Always offered:** while typing in a meal slot, "Add '…' as a note" is the first chip, even when recipes match (with 39 Project LeanNation recipes, Enter on "Steak tacos" would otherwise pick a recipe).
- **Rough macros (migration 0012):** `meal_slots` gained optional `calories`/`protein`/`carbs`/`fat` (integers, null = unknown). Tap a typed-in meal to rename it and fill in what you know; the chip shows "~950 cal". `dayMacros` adds them as entered (recipes still count per serving × servings). Copy last week carries them.

### Macro targets on the meal plan, added 2026-11-29
- **Targets:** protein, carbs and fat in grams; calories are worked out from them (4/4/9). Stored per account in `settings.prefs.macro_targets`; edited from the plan's "Targets" button (calories are worked out from the grams, not entered).
- **Each day** (Mac column header / phone card) shows calories, P, C and F with the difference to target underneath. **Amber** = more than 10% off in the direction that matters: protein short, or calories/carbs/fat over. More protein or fewer carbs than target is never flagged.
- **Week line** above the plan: the daily average over days that have any macros (unplanned days don't drag it down), against the targets. It shows in the Weekly Review meal step too, since that uses the same plan.
- **"≈" = rough total**: a day (or the week average) gets "≈" in front of its calories when any meal that day is missing a number (a typed-in meal with only calories, a recipe with no fat listed, "Leftovers" with nothing entered). Hover says why.
- **Today's macros** show in a Meals card on the Today screen (today's meals plus the macro line; tap opens the plan) and as a "Today:" line under the meals on the kitchen dashboard. Same numbers and amber rule as the plan (`src/modules/meals/TodayMeals.tsx`).
- Protein top-up suggestions were offered and declined (2026-11-29).

### Snacks, skipped meals and weigh-ins (roadmap step 1), added 2026-11-29
- **The plan counts as what was eaten (the original owner's pick: trust the plan).** No daily confirming. Two additions keep it honest (migration 0013):
  - A **Snacks** row on every day of the plan. It also shows on Today and the dashboard.
  - **Skipped** on a planned meal (`meal_slots.skipped`). The ⊘ button appears on today and past days: always visible on the phone, on hover on the Mac. A skipped meal stays visible, struck through, and counts as zero. It doesn't make the day "≈".
  - The old "Skip" chip in the picker now adds a "Skipped" entry that counts as zero. Copy last week copies skipped recipes as planned and leaves out bare "Skipped" entries.
- **Weigh-in on Today** (`body_stats`: date, weight lb, body fat %, lean mass lb, muscle lb, source manual/health; trash like other tables).
  - Type today's weight. "+ Body fat, lean, muscle" opens the other fields, for numbers copied from the scale's app.
  - Once saved, the card shows the reading, the **7-day average** and the change from the 7 days before. A single reading swings with water, so the trend is the number to watch (`src/modules/body/trend.ts`).
  - Tap the card to edit or remove the reading. If a day has two readings, the latest saved wins.
  - No unique-per-day rule in the database yet, so two offline entries can't make a sync fail. The Apple Health endpoint will update the day's row.


### Food to Apple Health, added 2026-11-29
- **The app can't write to Apple Health itself** (only native iPhone apps can), so an **iPhone Shortcut** does it. A native app would need a $99/year developer account and a second app to maintain.
- **`/api/nutrition`** (edge, migration 0014): `GET` returns a day's calories, protein, carbs and fat. The default is yesterday in your time zone. `POST {date}` marks that day as sent.
  - It uses a **capture key** (`x-api-key`). The totals are worked out in the database by `nutrition_day`, using the same rules as the app: skipped meals count as zero, recipe macros × servings, and typed-in meals use their rough numbers.
  - The sent days are kept in `settings.prefs.health_nutrition_sent`, the last 60.
- **It sends yesterday, once.** Health adds entries up, and a Shortcut can't edit or delete what it logged. So the Shortcut sends a settled day once, and `next: "log"` is only returned for a day that hasn't been sent yet. Running it twice is safe.
  - Changing a day after it's been sent doesn't reach Health.
- The Shortcut recipe (Get Contents of URL → If next is log → four Log Health Sample actions dated yesterday → POST to mark it sent) is in **Settings → Food to Apple Health**, with the last day sent.

### Tailored for Justin, 2026-12-07
- **Removed** the original owner's Monarch flex-budget card, Project LeanNation menu import and Food to Apple Health shortcut (code, `api/nutrition.ts`, settings). Migration 0015 drops their database objects; 0011 and 0014 stay as history.
- **Notifications at 8 am Eastern:** the morning summary runs daily and the weekly-review nudge on Sundays, both at 8:00. pg_cron pings at 12:00 and 13:00 UTC; the api functions send from the run that lands at 8:xx local (7:45–8:30 for the summary, 7:45–9:00 for the review). The Mac app's native summary also moved to 8:00.
- **Starter data (migration 0016):** new accounts get the areas Health, Fitness, Meals, Travel, Home and Admin, and Kroger as the first store with its sections in a typical aisle order. The original Follow-ups area is gone; the Follow-ups view works by person, not by area, so nothing depends on it.
- **Weekly-review nudge moved to Sundays at 12 noon Eastern** (pg_cron 16:00 and 17:00 UTC; sends between 11:45 and 13:00 local).
- **AI features deferred** to the backlog above.

### Travel module, added 2026-12-07
- **Why:** Justin wanted a dedicated place for trips rather than using Projects.
- **Tables** (migration 0017): `trips` (name, destination, start/end date, notes) and `trip_items` (one row per booking or packing item: `kind` flight / lodging / transport / activity / other / packing, title, date, `HH:MM` time, confirmation #, link, notes, `checked` for packing). Synced like the core tables (optimistic, offline, realtime) and purged from the trash after 30 days.
- **`/travel`:** trips soonest first with a countdown chip ("In 12 days", "Happening now"), booking count and packing progress; past trips folded away below.
- **`/travel/:id`:** edit name, destination and dates (setting Leave past Return moves Return along); bookings listed by date and time, tapping one expands it to edit confirmation #, link (only `https://` links are made clickable) and notes; a packing list with tick-off (packed items sink to the bottom), and on an empty list "Start from another trip's packing list".
- **Not done yet:** trips on the Today screen, the dashboard or the Week view; trip to-dos (use tasks in the Travel area for now).
