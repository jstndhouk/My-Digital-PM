# Set up your own Chief of Stuff

About 45 minutes. No coding needed for steps 1–4. Everything here works from a **Windows PC** (or a Mac) in a web browser.

When you're done you'll have your own private copy of the code, your own database, and your own website address. None of it is connected to the person who shared it with you.

> Menu names in Supabase and Vercel shift a little over time. If a label doesn't match exactly, look for the closest one.

---

## 0. Create three free accounts

1. **GitHub**: https://github.com/signup (you probably already have one, since that's how this was shared)
2. **Vercel**: https://vercel.com/signup → choose **Continue with GitHub** (this links the two)
3. **Supabase**: https://supabase.com/dashboard → sign up (GitHub sign-in is fine)

---

## 1. Make your own copy of the code

You were invited to a private repository. Accept the invitation (check your email or https://github.com/notifications), then:

1. Open the repository on GitHub.
2. Click the green **Use this template** button → **Create a new repository**.
3. Owner: **you**. Name: anything (e.g. `chief-of-stuff`). Choose **Private**. Click **Create repository**.

From now on, use **your** repository. It has no link back to the original, so nothing you do affects anyone else.

---

## 2. Set up the database (Supabase)

### 2.1 Create a project
Supabase dashboard → **New project**. Pick a name, set a strong database password (save it in your password manager), and choose the region closest to you. Wait a minute or two for it to finish.

### 2.2 Create all the tables
1. In your GitHub repository, open `supabase/setup.sql` → click **Raw** → select all (Ctrl+A) → copy (Ctrl+C).
2. In Supabase: left sidebar → **SQL Editor** → **New query** → paste → **Run**.
3. You should see "Success. No rows returned". If Supabase warns that the query includes destructive operations, that's expected; confirm.

Run it **once**, on a new empty project only.

### 2.3 Turn off public sign-ups
**Authentication → Sign In / Providers** (or **Providers → Email**) → turn **off** "Allow new users to sign up" → Save. Only accounts you create yourself (next step) can log in.

### 2.4 Create a secret for the scheduler
SQL Editor → New query → paste and **Run**:

```sql
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'cron_secret');
select decrypted_secret as cron_secret from vault.decrypted_secrets where name = 'cron_secret';
```

Copy the long value it shows. You'll paste it into Vercel in step 3 as `CRON_SECRET`.

### 2.5 Create your login
**Authentication → Users → Add user → Create new user**. Enter your email and a password, tick **Auto Confirm User**, and create it.

### 2.6 Copy two values for Vercel
**Project Settings → API Keys** (older dashboards: **Settings → API**):
- **Project URL** (looks like `https://abcd1234.supabase.co`). It's also under Project Settings → Data API.
- **anon / publishable key** (the public one, *not* `service_role` / secret)

---

## 3. Put it online (Vercel)

### 3.1 Deploy
1. Vercel dashboard → **Add New… → Project** → find your repository → **Import**. (If it isn't listed, click "Adjust GitHub App Permissions" and give Vercel access to it.)
2. Framework preset: **Vite** (detected automatically). Leave build settings alone.
3. Open **Environment Variables** and add:

| Name | Value |
|---|---|
| `VITE_SUPABASE_URL` | Project URL from 2.6 |
| `VITE_SUPABASE_ANON_KEY` | anon / publishable key from 2.6 |
| `CRON_SECRET` | the value from 2.4 (mark it **Sensitive**) |

4. Click **Deploy**. After a minute or two you get an address like `https://chief-of-stuff-abc.vercel.app`. Copy it. (You can add a nicer name or your own domain later under Settings → Domains.)

### 3.2 Tell each side about the other
1. **Vercel** → your project → **Settings → Environment Variables** → add `APP_URL` = your address, with **no** slash at the end. Then **Deployments** → ⋯ on the latest one → **Redeploy**.
2. **Supabase** → SQL Editor → run (with your address in it):
   ```sql
   select vault.create_secret('https://YOUR-ADDRESS.vercel.app', 'app_url');
   ```
3. **Supabase** → **Authentication → URL Configuration** → **Site URL** = your address → Save. Under **Redirect URLs** add your address, plus `http://localhost:5173` if you'll ever run it on your own computer.

---

## 4. Sign in and install it

1. Open your address and sign in with the email and password from 2.5.
2. **Windows (Edge):** ⋯ menu → **Apps → Install this site as an app**. **Windows (Chrome):** the install icon at the right end of the address bar (or ⋮ → **Cast, save and share → Install page as app**). It gets its own window, a Start menu entry and a taskbar icon. Right-click the taskbar icon → **Pin to taskbar**.
3. **iPhone:** open the address in Safari → Share → **Add to Home Screen**. **Android:** Chrome → ⋮ → **Add to Home screen / Install app**.

That's it: the app is fully working. Everything below is optional.

---

## 5. Optional: push notifications

The app can send a 7:30 am summary and a Sunday "do your weekly review" nudge.

1. Create a key pair. On any computer with Node.js installed (see step 6.1), run:
   ```
   npx web-push generate-vapid-keys
   ```
2. Vercel → Settings → Environment Variables: add `VITE_VAPID_PUBLIC_KEY` (the public key) and `VAPID_PRIVATE_KEY` (the private key, mark **Sensitive**). Redeploy.
3. In the app: **Settings → Notifications** → turn on for each device you want them on. (iPhone: only works from the Home Screen app, iOS 16.4+.)

**Time zone note:** the database scheduler pings at 11:30 and 12:30 UTC (and 19:00 and 20:00 UTC on Sundays), which lands on 7:30 am / 3 pm US Eastern in both winter and summer. If you live elsewhere, ask Claude Code to "change the push schedule for my time zone"; it's a small new migration.

---

## 6. Optional: change the app with Claude Code (Windows)

### 6.1 Install the tools (once)
1. **Git**: https://git-scm.com/download/win (default options are fine)
2. **Node.js LTS**: https://nodejs.org
3. **Claude Code**: https://claude.com/claude-code (follow the Windows instructions there)

### 6.2 Get the code onto your PC
In PowerShell (or ask Claude Code to do it):
```
git clone https://github.com/YOUR-USERNAME/YOUR-REPO.git chief-of-stuff
cd chief-of-stuff
copy .env.example .env.local
npm install
```
Open `.env.local` in Notepad and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (same values as in Vercel).

### 6.3 Run it and change it
- `npm run dev` → open http://localhost:5173. Changes appear as you save. It uses your real database, so it shows your real data.
- Start Claude Code in that folder and describe what you want. It reads `CLAUDE.md` and `SPEC.md` first.
- When you're happy: commit and push (Claude Code can do this). Vercel redeploys your site automatically in a minute or two.
- **Database changes:** new tables or columns go in a new file in `supabase/migrations/` (never edit an old one). Run the new file's SQL in Supabase's SQL Editor, then run `bash scripts/build-setup-sql.sh` (Git Bash) to refresh `setup.sql`.

---

## 7. Optional extras

| Extra | How |
|---|---|
| **Calendar on the dashboard** | Settings → Dashboard → paste a public/secret iCal link (iCloud "public calendar", Google "secret address in iCal format", Outlook "publish calendar → ICS"). |
| **Weather on the dashboard** | Settings → Dashboard → set your location. |
| **Workout calendar feed** | Settings → **Workouts in Apple Calendar** → copy the link → subscribe to it in any calendar app (Apple, Google, Outlook). |
| **Siri / Shortcuts capture (iPhone)** | Settings → **Capture keys (Shortcuts and Siri)** → create one, then follow `docs/iphone-shortcut.md`. |
| **Native Mac app** | Mac only: install Rust (https://rustup.rs) and Xcode Command Line Tools, then `npm run mac:build`. |
| **Native Windows app** | Not built yet. The installed web app (step 4) covers almost everything. If you want a tray icon and a global Alt+Space capture box, ask Claude Code to "make the Tauri app build for Windows". |
| **Remove things you won't use** | e.g. "remove the Monarch budget card and the Project LeanNation import". Claude Code will clean up the code. |

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Blank page or "Invalid API key" | Check `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in Vercel, then **Redeploy** (these are baked in at build time). |
| Can't sign in | Make sure the user exists and is confirmed (Authentication → Users), and that Site URL is set (3.2). |
| Sign-in link email goes to the wrong site | Authentication → URL Configuration → Site URL / Redirect URLs. |
| Everything stopped loading after a quiet week | Free Supabase projects pause when unused. Dashboard → your project → **Restore**. |
| No morning notification | Check step 5 is done, `app_url` and `cron_secret` exist in Vault, `CRON_SECRET` and `APP_URL` are set in Vercel, and you turned notifications on in the app on that device. |
| SQL error when running `setup.sql` | It must run on a **new, empty** project. Create a fresh project and run it again. |
