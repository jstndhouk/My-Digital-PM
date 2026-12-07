# Chief of Stuff

A fast, personal "life OS": tasks, shopping, meals, workouts and a daily dashboard in one app. It's built for one person, runs in any browser, installs like an app on a computer or phone, and keeps working offline.

This is a **shared copy** of someone else's build. Nothing in it is connected to their accounts. You set up your own (free) database and hosting, and from then on it's entirely yours to use and change.

- **Set it up:** [`SETUP.md`](SETUP.md) (about 45 minutes, no coding needed)
- **How the pieces fit together:** [`docs/HOSTING.md`](docs/HOSTING.md)
- **Full design and decisions:** [`SPEC.md`](SPEC.md)
- **Working conventions for Claude Code:** [`CLAUDE.md`](CLAUDE.md)

## What it does

| Area | What you get |
|---|---|
| **Capture** | Type plain language anywhere: `call Tom fri #follow-ups !high` becomes a high-priority task for Friday in Follow-ups. `buy milk @kroger` goes on that store's shopping list. ⌘K / Ctrl+K opens a command bar. |
| **Inbox** | Anything without a home lands here, to be sorted later. |
| **Today** | A dashboard (calendar, weather, meals, next up), then what's scheduled, overdue and owed today. |
| **Week** | Seven-day grid; drag tasks between days. Workouts live here too. |
| **Board** | Kanban by status (backlog → up next → in progress → done), grouped by area or project. |
| **Projects** | Projects with progress and subtasks. |
| **Follow-ups** | Per person: what you owe them and what you're waiting on. |
| **Shopping** | Per-store lists sorted by aisle, a "Library" of regulars to re-add in one tap, and a big-button Store mode for the phone. |
| **Meals** | Recipe library (paste ingredients or import from a recipe link), weekly plan, batch-prep list, rough macros, and "generate shopping list". |
| **Workouts** | Templates you drag onto days, plus a calendar feed you can subscribe to in Apple/Google/Outlook calendar. |
| **Weekly review** | A guided Sunday routine: clear the inbox, fix slipped tasks, check projects, plan meals and workouts, reflect. |
| **Basics** | Recurring tasks, search, archive, 30-day trash, keyboard shortcuts (press `?`), optional push notifications. |

A few features are specific to the original owner and are **optional / hidden until set up**: the Monarch budget card on the dashboard, the Project LeanNation menu import in Meals, and the Apple Health shortcuts. Ignore them, or ask Claude Code to remove them.

## Where it runs

| Device | How |
|---|---|
| **Windows PC** | Open your site in Edge or Chrome → install it as an app (SETUP.md step 4). Own window, taskbar icon, works offline. |
| **Mac** | Same as above (Chrome/Edge/Safari "Add to Dock"), or build the native Mac app with `npm run mac:build` (adds a menu-bar icon and a ⌥Space quick-capture box). |
| **iPhone / Android** | Open your site in Safari (iPhone) or Chrome (Android) → Add to Home Screen. |

## Tech in one paragraph

React + TypeScript front end (Vite, Tailwind), a Supabase Postgres database with login and live sync, hosted on Vercel, with a few small server functions in `api/`. Everything you see comes from a local cache first, so taps feel instant, and changes sync in the background. The optional Mac app is a thin Tauri wrapper. Details in `docs/HOSTING.md`.

## Changing it

The easiest way is **Claude Code**: open this folder in it and describe what you want ("add a Habits page", "remove the Meals module", "make the accent colour orange"). `CLAUDE.md` and `SPEC.md` explain the app to Claude, so it follows the existing patterns. Push your changes to GitHub and Vercel redeploys the site automatically.
