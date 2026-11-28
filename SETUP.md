# Goddess Drsika site — setup

## 1. Put it on GitHub (this is a NEW, separate site, so make a new repository)
1. github.com → **+ → New repository** → name it e.g. `goddess-drsika` → Public → **Create repository**.
2. Unzip `drsika-site.zip`. In the new repo tap **uploading an existing file** (or Add file → Upload files).
3. Drag in **everything** from the unzipped folder: `index.html`, `config.js`, `manifest.json`, `sw.js`, the `icons` folder, `entry-audio.mp3` (optional backup).
   Wait until all files finish uploading → **Commit changes**.
4. **Settings → Pages** → Source: *Deploy from a branch* → Branch: **main** / **(root)** → **Save**.
5. After 1–3 minutes the site is live at `https://YOUR-USERNAME.github.io/goddess-drsika/`.

## 2. Edit settings later
Open `config.js` on GitHub → pencil icon → edit → **Commit changes**. Set REAL photo-copy prices there (the ₹500 values are placeholders).

## 3. UPI cart & tributes — how it works
- The cart builds a UPI payment link (her UPI ID, the exact total, and an order code in the note). On a phone it opens the UPI app; on a computer it shows a QR to scan.
- UPI cannot tell the website that a payment happened. After paying, the buyer sends the payment screenshot + order code to @GoddessDrsikaa on X,
  and she sends the full-resolution copies by hand. The website only ever shows watermarked previews.
- Keep the original photos OFF the website and the repository.
- Test first: pay a tiny amount yourself and check it arrives in her account with the order code in the note.
- Her bank/UPI app may limit or flag many small incoming payments on a personal UPI ID; check with the bank.

## 4. Live comments & likes (free Firebase) — optional
Until connected they work in demo mode (visible only on each visitor's own device).
1. console.firebase.google.com → Add project → **Build → Firestore Database → Create database** (production mode).
2. **Rules** tab → paste everything from `firestore.rules` → **Publish**.
3. Project settings (gear) → Your apps → Web `</>` → register → copy the config values.
4. In `config.js` set `firebase: { apiKey: "…", authDomain: "…", projectId: "…", appId: "…" },` → commit.
Delete spam in Firebase console → Firestore → `comments`.

## 5. Welcome audio
Plays once when a visitor taps "I am 18 or older — Enter" (browsers only allow sound after a tap). A speaker button in the top bar replays it.
