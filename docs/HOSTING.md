# How Chief of Stuff is hosted

Four services, all with free tiers that are plenty for one person. Each one does one job.

```mermaid
flowchart LR
  subgraph You["Your devices"]
    PC["Windows PC<br/>(installed web app)"]
    Phone["Phone<br/>(Home Screen app)"]
    Mac["Mac app (optional)<br/>Tauri wrapper"]
  end

  subgraph GH["GitHub"]
    Repo["Your private repo<br/>(the code)"]
  end

  subgraph V["Vercel"]
    Site["Website<br/>(the app's files)"]
    Fns["Server functions /api<br/>capture · calendar · recipe import<br/>morning push · review nudge · workout feed"]
  end

  subgraph SB["Supabase"]
    DB[("Postgres database<br/>tasks, shopping, meals…")]
    Auth["Login (Auth)"]
    RT["Realtime<br/>(live sync between devices)"]
    Cron["pg_cron scheduler<br/>+ Vault (secrets)"]
  end

  CC["Claude Code<br/>(how you change the app)"]

  CC -- "edits code, git push" --> Repo
  Repo -- "every push auto-deploys" --> Site
  PC & Phone & Mac -- "load the app" --> Site
  PC & Phone & Mac -- "read/write data directly<br/>(only your rows, enforced by the database)" --> DB
  PC & Phone & Mac -- "sign in" --> Auth
  RT -- "changes pushed live" --> PC & Phone & Mac
  Cron -- "7:30 am & Sunday pings<br/>(with a shared secret)" --> Fns
  Fns -- "reads your data" --> DB
  Fns -- "web push notification" --> Phone & PC
```

## What each service does

| Service | Job | What's stored there | Free tier notes |
|---|---|---|---|
| **GitHub** | Holds the code. | The source code only. Never your data or keys. | Private repos are free. |
| **Vercel** | Hosts the website and runs the small server functions in `api/`. Rebuilds automatically on every push to GitHub. | Environment variables (keys) under Settings → Environment Variables. | Hobby plan is free for personal use. |
| **Supabase** | The database, login, live sync between devices, and the scheduler that sends the morning summary. | All your data. Two secrets in Vault (`cron_secret`, `app_url`). | Free plan. A free project **pauses after about a week with no use**; opening the app counts as use. If it pauses, press *Restore* in the Supabase dashboard. |
| **Claude Code** *(optional)* | How you change the app without hand-writing code. | Nothing; it works on the folder on your computer. | Needs a Claude plan. |

The native Mac app (`npm run mac:build`) is the same website packaged with Tauri. It's built on your own Mac and isn't hosted anywhere.

## Keys and where they live

| Name | Where | Secret? | What it's for |
|---|---|---|---|
| `VITE_SUPABASE_URL` | Vercel + `.env.local` | No | Your Supabase project's address |
| `VITE_SUPABASE_ANON_KEY` | Vercel + `.env.local` | No (it's meant to be public; the database's row rules protect your data) | Lets the app talk to Supabase |
| `VITE_VAPID_PUBLIC_KEY` | Vercel + `.env.local` | No | Push notifications (optional) |
| `VAPID_PRIVATE_KEY` | Vercel only | **Yes** | Push notifications (optional) |
| `CRON_SECRET` | Vercel only **and** Supabase Vault as `cron_secret` | **Yes** | Proves the scheduled pings really come from your database |
| `APP_URL` | Vercel only **and** Supabase Vault as `app_url` | No | Where the scheduler should send its pings |

There is deliberately **no Supabase "service role" key** anywhere. It can bypass every security rule, so the app never uses one.

## Security in one paragraph

Every table has a `user_id` column and a row-level security rule `user_id = auth.uid()`, so even with the public key, a signed-in person only ever sees their own rows. Sign-ups are turned off, so the only accounts are ones you create in the Supabase dashboard. Server functions that run without a login (the scheduler pings, Siri/Shortcuts capture) are guarded by a shared secret or a hashed API key you create in Settings.
