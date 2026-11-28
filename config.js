/* =========================================================================
   config.js — the ONLY file you need to edit for settings. Commit it next to index.html.
   ========================================================================= */
window.SITE_OVERRIDES = {

  // PAYMENTS: UPI ID that receives tributes and photo-copy purchases (double-check every character).
  upi: { id: "Drsikagulwani123@okhdfcbank", name: "Goddess Drsika" },
  currency: "₹",
  dm: "https://x.com/GoddessDrsikaa",      // where buyers send their payment screenshot

  // LIVE comments & likes for everyone: paste your Firebase web config (see SETUP.md). null = demo mode.
  // Example: firebase: { apiKey: "...", authDomain: "...", projectId: "...", appId: "..." },
  firebase: null,

  // PHOTO COPY PRICES (in rupees) - these are PLACEHOLDERS, set the real prices.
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
  pinnedCommand: ""
};
