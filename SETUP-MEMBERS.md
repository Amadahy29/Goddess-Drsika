# Members, chat and drops — setup (about 10 minutes, once)

Everything below is done in the Firebase console of your existing project **goddess-drsika**. Nothing else changes: UPI payments still go straight to `Drsikagulwani123@okhdfcbank`.

## 1. Switch on logins
Firebase console → **Authentication → Sign-in method → Email/Password → Enable**.

## 2. Create the 102 accounts
Open `admin-setup/create-accounts.html` on your computer (double-click), choose `CREDENTIALS.csv`, press **Create accounts**.
- The two admins are created first, then the 100 members. Safe to re-run; existing accounts are skipped.
- Firebase limits sign-ups per hour. If it says it is slowing down, the page waits and continues by itself (or run it again later).
- **Do this before publishing the new site**, and do not put `admin-setup/` or `CREDENTIALS.csv` on GitHub.

## 3. Publish the security rules (this is what makes the logins real)
- **Firestore Database → Rules**: paste all of `firestore.rules` → Publish.
- **Storage** (for videos she drops): Build → Storage → *Get started* → then **Rules**: paste `storage.rules` → Publish.
  Firebase may ask to allow the Storage rules to look at Firestore: accept. New Storage buckets can require the pay-as-you-go plan; the free monthly allowance still applies.

## 4. Upload the site
Replace the files in your GitHub repo (`Goddess-Drsika`) with the contents of the `site/` folder: `index.html`, `config.js`, `members.js`, `members.css`, `sw.js`, `manifest.json`, `assets/`, `icons/`, rules files. Wait ~1–2 minutes for GitHub Pages.

## Who can do what
| | Public visitor | Member (member001–100) | Goddess (`drsika`) | Super admin (`superadmin`) |
|---|---|---|---|---|
| See site, vault previews, pay by UPI | ✓ | ✓ | ✓ | ✓ |
| Chat with Drsika, open unlocked drops | | ✓ (own chat only) | | |
| Read and reply to every chat | | | ✓ | ✓ |
| Drop videos/photos for sale, edit, delete | | | ✓ | ✓ |
| Confirm payments (unlocks the member's drop) | | | ✓ | ✓ |
| Member list, manual unlock, wishlist progress | | | | ✓ |

Only those two usernames are admins. The rules decide this by login address, so nobody can make themselves admin from the browser.

## How a sale works
1. Drsika opens **Member Lounge → Drop Studio**, drags a video in, sets title + price, **Publish**. It appears under **New Drops** on the public page (blurred).
2. A member (logged in) taps **Unlock**, pays by UPI from the cart (the order code `DRS-XXXX` is in the UPI note), and sends the screenshot as before, or just writes in the chat.
3. Drsika checks her UPI app / bank, then in **Orders** taps **Confirm**. The drop instantly opens for that member under **My Unlocked**.
UPI cannot tell a website that money arrived, so confirming is a human step. That keeps billing 100% on her UPI with no middleman.

## Changing things
- **Hide the whole site behind the login:** in `config.js` set `requireLogin: true`.
- **Password reset for a member:** Firebase console → Authentication → Users → ⋮ → *Reset password* is by e-mail (they have none), so instead delete the user there and re-create it with the create page (a one-row CSV).
- **Prices, UPI ID, daily commands, wishlist:** still in `config.js` as before.

## Keep private
`CREDENTIALS.csv` holds every password. Share each member only their own line. Change the two admin passwords if you ever shared them.
