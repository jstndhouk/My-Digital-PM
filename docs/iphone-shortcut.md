# iPhone Shortcut: capture from anywhere

One Shortcut called **Chief** sends whatever you say or share to Chief of Stuff. It understands the same plain-language syntax as the app:

| You say / type | Result |
|---|---|
| `call Tom fri #follow !high` | Task "Call Tom", scheduled Friday, Follow-ups, high priority |
| `pay rent due dec 1 #admin` | Task with a deadline |
| `send deck owe @dana tmrw` | Follow-up: I owe Dana, scheduled tomorrow |
| `buy milk @kroger` | Milk on Kroger's Buy list (or back from the Library) |
| anything else | Lands in your Inbox |

Speaking tip: Siri doesn't type `#` or `!`, so for voice say plain things ("call Tom Friday") and tidy up later in the Inbox. Typing and the share sheet support the full syntax.

---

## 1. Make a capture key (Mac or iPhone, about 1 minute)
1. Open Chief of Stuff → **Settings** (on iPhone: More → Settings).
2. Under **Capture keys**, leave the name as "iPhone Shortcut" and tap **New key**.
3. Tap **Copy key**. It starts with `cos_` and is shown **only once**. If you lose it, revoke it and make a new one.
   - If you made it on the Mac, paste it into Notes so you can copy it on your iPhone (delete the note afterwards).

## 2. Build the Shortcut (iPhone, about 3 minutes)
Open the **Shortcuts** app → **+** (new shortcut). Name it **Chief** (tap the name at the top). Add these actions in order, using the search bar at the bottom to find each one:

1. **Receive** — tap the shortcut's ⓘ (Details) and turn on **Show in Share Sheet**. Back in the editor, the top block now says *"Receive Any input from Share Sheet"*: tap **Any** and choose only **Text** and **URLs**. Then tap *"If there's no input"* → **Ask For** → **Text**. That's all for this block; there's no prompt to set here, so Siri uses its own wording when it asks.
2. **Get Contents of URL**
   - URL: `https://YOUR-APP.vercel.app/api/capture`
   - Tap **▸ Show More**
   - Method: **POST**
   - Headers → **Add new header**: Key `x-api-key`, Value: *paste your key*
   - Request Body: **JSON** → **Add new field** → **Text**: Key `text`, Value: tap and choose the **Shortcut Input** variable
3. **Get Dictionary Value** — Get **Value** for key `message` in **Contents of URL**
4. **Stop and Output** — search "output", add it, and set it to the **Dictionary Value** variable. Set *"If there's nowhere to output"* to **Respond**. Siri then says and shows the reply (e.g. "Paper towels added to Kroger"). Don't use *Show Notification*: iOS hides it when a Shortcut runs through Siri. If *Stop and Output* is missing, use **Speak Text** with **Dictionary Value** instead.

Tap **Done**. Run it once from the Shortcuts app: type `test from shortcut`, and you should see the reply *"Added to Inbox: Test from shortcut"*. Then delete that test task in the app.

## 3. Hook it up
- **Siri:** say **"Hey Siri, Chief"**. Siri asks for the text; say the task.
- **Share sheet:** select text in any app (Mail, Messages, Safari) → **Share** → **Chief**. The selected text becomes the task.
- **Action button** (iPhone 15 Pro and later): Settings → **Action Button** → swipe to **Shortcut** → choose **Chief**.
- **Back Tap:** Settings → Accessibility → Touch → **Back Tap** → **Double Tap** → **Chief**. Then double-tap the back of your phone anywhere.
- **Home screen / widget:** long-press the home screen → **+** → Shortcuts → add the **Chief** widget.

## Optional: a "Buy" shortcut
Duplicate **Chief** (long-press → Duplicate), rename it **Buy**, and change the JSON `text` value to `buy ` followed by the **Shortcut Input** variable (type "buy", a space, then insert the variable). Now **"Hey Siri, Buy"** → *"paper towels"* adds paper towels to your first store's Buy list.

## Troubleshooting
- **"Invalid API key"**: the key was mistyped or revoked. Make a new one in Settings and paste it into the header again.
- **"Add a store in the app first"**: create a store in Shopping before using `buy …`.
- **Siri ran it but nothing seemed to happen**: check the app, as it probably worked. Use *Stop and Output* (step 4) so Siri tells you.
- **The task text isn't what you said**: Siri's AI (Apple Intelligence / ChatGPT) sometimes rewrites a phrase that sounds like a request to Siri. Say "Hey Siri, Chief", wait for the prompt, then speak the task. If it keeps happening, turn off the ChatGPT extension in Settings → Apple Intelligence & Siri.
- **"The network connection was lost"**: delete any empty row under *Headers*, so there's only the `x-api-key` one.
- **Nothing happens offline**: the Shortcut needs a connection (the app itself works offline; the Shortcut doesn't).
- **Security**: the key can only *add* tasks and shopping items. It can also look up your area, project, people and store *names* (that's how `#admin` or `@tom` get matched), but it can't read your tasks or change or delete anything. Revoke it in Settings any time.
