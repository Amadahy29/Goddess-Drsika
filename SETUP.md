# Goddess Drsika site — setup

## 1. Put it on GitHub (this is a NEW, separate site, so make a new repository)
1. github.com → **+ → New repository** → name it e.g. `goddess-drsika` → Public → **Create repository**.
2. Unzip `drsika-site.zip`. In the new repo tap **uploading an existing file** (or Add file → Upload files).
3. Drag in **everything** from the unzipped folder: `index.html`, `config.js`, `manifest.json`, `sw.js`, the `icons` folder, `preview.mp4` (the 4-second video preview), `entry-audio.mp3` (optional backup).
   Wait until all files finish uploading → **Commit changes**.
4. **Settings → Pages** → Source: *Deploy from a branch* → Branch: **main** / **(root)** → **Save**.
5. After 1–3 minutes the site is live at `https://YOUR-USERNAME.github.io/goddess-drsika/`.

## 2. Edit settings later
Open `config.js` on GitHub → pencil icon → edit → **Commit changes**. Set REAL prices there (photos and the full video are ₹500 placeholders). Upload the new `config.js` too, or add the `v1` (video) product to your old one.

## 3. UPI cart & tributes — how it works
- The cart builds a UPI payment link (her UPI ID, the exact total, and an order code in the note). On a phone it opens the UPI app; on a computer it shows a QR to scan.
- UPI cannot tell the website that a payment happened. After paying, the buyer sends the payment screenshot + order code to @GoddessDrsikaa on X,
  and she sends the full-resolution copies by hand. The website only ever shows watermarked previews.
- Keep the original photos OFF the website and the repository.
- Test first: pay a tiny amount yourself and check it arrives in her account with the order code in the note.
- Her bank/UPI app may limit or flag many small incoming payments on a personal UPI ID; check with the bank.

## 3a. Exclusive Vault
The vault shows only blurred, low-detail previews, so the real pictures cannot be seen or downloaded from the website. After a UPI payment the buyer
sends the screenshot + order code on X and the full picture is sent by hand. Keep the originals OFF GitHub. Set each price in `config.js`
(`e01`…`e18`).

## 3b. Locked video
The site only contains a 4-second preview (`preview.mp4`). The rest of the video is NOT on the website; it is sold as "Full video" in the cart and
sent by hand after the UPI payment, exactly like the photo copies. Keep the full original video off GitHub.

## 4. Live comments & likes (free Firebase) — optional
Until connected they work in demo mode (visible only on each visitor's own device).
1. console.firebase.google.com → Add project → **Build → Firestore Database → Create database** (production mode).
2. **Rules** tab → paste everything from `firestore.rules` → **Publish**.
3. Project settings (gear) → Your apps → Web `</>` → register → copy the config values.
4. In `config.js` set `firebase: { apiKey: "…", authDomain: "…", projectId: "…", appId: "…" },` → commit.
Delete spam in Firebase console → Firestore → `comments`.

## 5. Welcome audio
Plays once when a visitor taps "I am 18 or older — Enter" (browsers only allow sound after a tap). A speaker button in the top bar replays it.

## 6. See your numbers (visitors, clicks, money)
**Visitors & clicks (free):** GitHub's own "Traffic" tab only counts visits to the repository page, not your live website, so add an analytics tool.
1. Go to goatcounter.com → sign up and choose a code (e.g. `goddessdrsika`). (Alternative: Umami Cloud, same idea.)
2. In `config.js` set `analytics: { goatcounter: "goddessdrsika", ... }` → commit.
3. Open `https://goddessdrsika.goatcounter.com`: visitors, countries, where they came from, plus **events**: `age_gate_enter`, `add_to_cart`,
   `checkout_started`, `pay_open_clicked`, `tribute_pay_clicked`, `copy_upi_id`, `click_throne`, `click_loyalfans`, `click_x_main`, `video_preview_ended`, `like`, `share_click`, `comment_posted`.
   Check the tool's current terms (free-plan limits and adult-content rules) before relying on it.

**Tributes & money — what is and isn't possible:**
- A UPI payment goes straight to her bank. The website is never told whether it succeeded, so NO website can show "successful payments" for UPI.
- What the site CAN show: how many people *started* a checkout or a tribute, and for how much (events above, and the private `intents` list in Firebase:
  console → Firestore → `intents`, each with an order code like `DRS-4ZIV` / `TRB-9KQ2`, items and amount).
- The real, confirmed money is in her UPI app / bank statement. The order code is in the payment note, so each credit can be matched to an intent.
  Real total = the credits that match. (Throne and LoyalFans show their own earnings in their dashboards.)

## 7. Wishlist (Throne-style gifts)
- Edit the `wishlist` list in `config.js`: delete the 3 SAMPLE items and add her real wishes (name, full price, optional image link). An empty list hides the section.
- Visitors tap a preset amount, "Gift ₹…" (the remaining amount) or a custom "Chip in" amount. It opens a UPI payment with a gift code (e.g. `GFT-7QX2`) in the note.
- UPI can't confirm payments to the site, so progress bars only move when YOU update them after you see the money arrive. Two ways:
  1. Simple: change `raised: 2500` in `config.js` and commit (live in ~1–2 minutes).
  2. Instant (needs Firebase from section 4): Firebase console → Firestore → **Start collection** `wishlist` → Document ID = the item `id` (e.g. `w2`) → field `raised` (number) = rupees received.
     Edit that number any time; every visitor's page updates live. Paste the latest `firestore.rules` first.
- When `raised` reaches the price, the item shows **GIFTED ✓** and the Gift buttons disappear.
- Throne also ships the gift and hides the address. This site cannot: it collects money only. She buys/ordered the item herself.
