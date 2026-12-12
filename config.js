/* =========================================================================
   config.js — the ONLY file you need to edit for settings. Commit it next to index.html.
   ========================================================================= */
window.SITE_OVERRIDES = {

  // MEMBERS: logins are usernames (member001 ... member100, plus the two admins). See SETUP-MEMBERS.md.
  requireLogin: false,                          // true = hide the WHOLE site behind the login. false = public page, chat/unlocks need login
  memberDomain: "drsika.example.com",           // internal e-mail domain behind usernames (leave as is; it is never used to send mail)
  accounts: { superAdmin: "superadmin", goddess: "drsika" },   // the two admin usernames

  // PAYMENTS: UPI ID that receives tributes and photo-copy purchases (double-check every character).
  upi: { id: "Drsikagulwani123@okhdfcbank", name: "Goddess Drsika" },
  currency: "₹",

  // LIVE with Agora (big audience). Paste your Agora App ID between the quotes. Leave "" to keep Agora switched off.
  live: { agoraAppId: "870033e8cc514be1a19687c2e8d073c9" },
  dm: "https://x.com/GoddessDrsikaa",      // where buyers send their payment screenshot

  // LIVE comments & likes for everyone: paste your Firebase web config (see SETUP.md). null = demo mode.
  // Example: firebase: { apiKey: "...", authDomain: "...", projectId: "...", appId: "..." },
  firebase: {
    apiKey: "AIzaSyBRZzUcZik3nEDEIYfxgFD3vkzDAPAPsYg",
    authDomain: "goddess-drsika.firebaseapp.com",
    projectId: "goddess-drsika",
    appId: "1:764645563433:web:1307303d292abfc206d038"
    // After you switch on Storage, copy its bucket name here if it is NOT goddess-drsika.firebasestorage.app, e.g.
    // , storageBucket: "goddess-drsika.appspot.com"
  },

  // PRICES (in rupees) for the 4 photo copies (p1-p4) and the full video (v1) - these are PLACEHOLDERS, set the real prices.
  products: {
    "p1": {
        "name": "Photo 1",
        "price": 500
    },
    "p2": {
        "name": "Photo 2",
        "price": 500
    },
    "p3": {
        "name": "Photo 3",
        "price": 500
    },
    "p4": {
        "name": "Photo 4",
        "price": 500
    },
    "v1": {
        "name": "Full video",
        "price": 500,
        "suffix": " \u2014 full video file"
    },
    "e01": {
        "name": "White dress, hotel suite",
        "price": 2500,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e02": {
        "name": "Poster artwork \u2014 Edition 1",
        "price": 8000,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e03": {
        "name": "Bathroom set \u2014 shimmer robe",
        "price": 6000,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e04": {
        "name": "Bathroom set \u2014 black dress",
        "price": 7500,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e05": {
        "name": "Poster artwork \u2014 Edition 2",
        "price": 8000,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e06": {
        "name": "Poster artwork \u2014 4-panel sheet",
        "price": 10000,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e07": {
        "name": "Poster artwork \u2014 Edition 3 (sunset)",
        "price": 9000,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e08": {
        "name": "Black dress, night skyline",
        "price": 1000,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e09": {
        "name": "Green satin dress selfie",
        "price": 800,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e10": {
        "name": "Mirror selfie, shimmer robe",
        "price": 1500,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e11": {
        "name": "Gold-brown top, wooden backdrop",
        "price": 500,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e12": {
        "name": "Blue & black, dark backdrop",
        "price": 3000,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e13": {
        "name": "Chair & drink, night out",
        "price": 1500,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e14": {
        "name": "Hotel bed, green outfit",
        "price": 3500,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e15": {
        "name": "Bubble bath",
        "price": 5000,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e16": {
        "name": "Video still A",
        "price": 700,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e17": {
        "name": "Video still B",
        "price": 700,
        "suffix": " \u2014 exclusive full-resolution file"
    },
    "e18": {
        "name": "Video still C",
        "price": 700,
        "suffix": " \u2014 exclusive full-resolution file"
    }
},

  // DAILY COMMAND: one is shown per day, in order. Edit freely.
  dailyCommands: [
    "Kneel first. Spend second. Speak last.",
    "Your wallet has one job today: pleasing Me.",
    "Check the tribute walls. Then check your balance. Then fix the difference.",
    "Good boys send before they’re asked.",
    "Silence is obedience. Payment is devotion.",
    "Today you will be generous. Don’t make Me say it twice.",
    "Clear your schedule. Clear your cart. Clear your debt to Me.",
    "Prove your loyalty before lunch.",
    "Less thinking. More sending.",
    "Be grateful. Be quick. Be Mine.",
    "A kneeling man never checks his balance.",
    "Today’s lesson: affection is earned in tribute.",
    "Make Me smile and I may notice you.",
    "Wallet open. Mind closed. Eyes down."
],

  // Optional: pin one command instead of the daily rotation ("" = off).
  pinnedCommand: "",

  // WISHLIST (Throne-style): items fans can gift or chip in towards, paid by UPI.
  //   id: unique short id | name | price: full target in rupees | raised: rupees already received (update by hand, or in Firebase, see SETUP.md 7)
  //   image: optional picture ("https://..." link, or a file you upload next to index.html e.g. "bag.jpg")
  //   Delete the three SAMPLE items (sample: true) and add her real wishes. An empty list hides the whole Wishlist section.
  wishlist: [
    {
        "id": "w1",
        "name": "Designer handbag",
        "price": 45000,
        "raised": 0,
        "sample": true
    },
    {
        "id": "w2",
        "name": "Perfume gift set",
        "price": 8000,
        "raised": 2500,
        "sample": true
    },
    {
        "id": "w3",
        "name": "Spa day",
        "price": 6000,
        "raised": 0,
        "sample": true
    }
],
  wishlistPresets: [500, 1000, 2000],   // quick "chip in" buttons (rupees)

  // TRAFFIC & CLICK STATS (optional, free): use ONE of these, see SETUP.md section 6.
  //   goatcounter: "yourcode"   (from yourcode.goatcounter.com)
  //   umami: { websiteId: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" }
  analytics: { goatcounter: "", umami: { src: "", websiteId: "" } }
};
