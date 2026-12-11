// Builds the site into dist/. Run: node build.js   (BASE=https://your.domain node build.js)
const fs = require('fs'), path = require('path');
const { build } = require('./scaffold.js');
const TOOL = fs.readFileSync(path.join(__dirname, 'src/tool.html'), 'utf8');

const MORE = `<section class="sec"><div class="wrap">
  <h2>No daily limit. No account. No app to install.</h2>
  <p class="lede">Splitwise's free plan now caps how many expenses you can add each day and shows ads in between. Fair Split has no cap, no ads and no sign-up, and the group travels inside a link you send in your group chat.</p>
  <table class="compare"><thead><tr><th></th><th>Fair Split</th><th>Splitwise free plan</th></tr></thead><tbody>
    <tr><td>Expenses per day</td><td>Unlimited</td><td>Limited, with ads</td></tr>
    <tr><td>Account</td><td>None, for anyone in the group</td><td>Everyone signs up</td></tr>
    <tr><td>Sharing</td><td>A link that holds the group</td><td>Invite people to the app</td></tr>
    <tr><td>Uneven splits</td><td>Equally, by shares or exact amounts</td><td>Yes</td></tr>
    <tr><td>Fair rent by room size</td><td>Built in</td><td>No</td></tr>
    <tr><td>Your data</td><td>Stays on your device and in your link</td><td>On their servers</td></tr>
  </tbody></table>
</div></section>
<section class="sec"><div class="wrap">
  <h2>Settle a trip in three steps</h2>
  <ol class="steps">
    <li><h3>Add the people</h3><p>Just names. Nobody needs an account, an email or the app.</p></li>
    <li><h3>Log what each person paid</h3><p>Split equally, by shares (two for the couple), or by exact amounts for the one who skipped dessert.</p></li>
    <li><h3>Settle with the fewest payments</h3><p>Fair Split works out who pays whom so the group squares up in as few transfers as possible.</p></li>
  </ol>
</div></section>
<section class="sec"><div class="wrap"><h2>Questions</h2><div class="prose">{{FAQ}}</div></div></section>`;

const FAQ = [
  ['Is there a limit on expenses?', 'No. Add as many as you like, as fast as you like. There are no ads and no waiting.'],
  ['How does sharing work without an account?', 'Share link packs the whole group into the link, after the # sign. Browsers never send that part to a server, so the expenses go from your phone to your friend\'s through the chat you send it in, and nowhere else.'],
  ['What happens if two people edit the same group?', 'Each person has their own copy. Whoever keeps the books edits it and sends a fresh link when things change.'],
  ['Are the amounts exact?', 'Yes. Money is counted in whole cents, so a split always adds up to the exact total. When something doesn\'t divide evenly, the spare cents are handed out one each so nobody pays more than a cent extra.'],
  ['Is it free?', 'Yes. No account, no ads. It is funded by people who buy the author a coffee.'],
];
const RENT_FAQ = [
  ['How is fair rent worked out?', 'You choose how much of the rent pays for shared space, like the kitchen and living room. That part is split equally. The rest is split by bedroom size, and you can add an extra percentage to a room with a private bathroom, a balcony or more light.'],
  ['What percentage should shared space be?', 'Many households use 30 to 50%. A bigger share for common space makes the split more equal; a smaller one makes room size count for more.'],
  ['Does the total always match the rent?', 'Yes. Amounts are counted in whole cents and always add up to the exact rent.'],
];
// Page-specific answers, so each landing page answers its own search on its own (and isn't a near-copy of the home page).
const ANSWERS = {
  'splitwise-alternative': `<section class="sec"><div class="wrap"><div class="prose">
  <h2>Why are people leaving Splitwise?</h2>
  <p>Splitwise's free plan now limits how many new expenses you can add each day, and adds ads and a short wait before each entry. Users report limits of three to five expenses a day. A weekend trip can hit that by lunchtime, so the expenses either wait until tomorrow or someone pays for Pro.</p>
  <h2>How do I move my group from Splitwise to Fair Split?</h2>
  <ol>
    <li>In Splitwise, settle what you can, then note each person's open balance.</li>
    <li>Here, add the same people and enter each open balance as one expense (for example "Carried over from Splitwise").</li>
    <li>Send the share link to the group. From now on, log new costs here with no daily cap.</li>
  </ol>
  <p>What you give up: Fair Split has no bank or Venmo payments, and each person keeps their own copy of the group rather than one shared account. Whoever keeps the books sends a fresh link when things change.</p>
</div></div></section>`,
  'trip-expense-splitter': `<section class="sec"><div class="wrap"><div class="prose">
  <h2>How do you split trip expenses fairly?</h2>
  <p>Log each cost with who paid it, split each one among the people it was for, and settle once at the end with the fewest payments. Splitting cost by cost is fairer than dividing the total by headcount, because the person who skipped the boat trip doesn't pay for it.</p>
  <h2>Worked example: four friends, three costs</h2>
  <table class="compare"><thead><tr><th>Cost</th><th>Paid by</th><th>Split</th></tr></thead><tbody>
    <tr><td>Apartment, $900</td><td>Ana</td><td>All four</td></tr>
    <tr><td>Dinner, $240</td><td>Ben</td><td>All four</td></tr>
    <tr><td>Taxis, $60</td><td>Cara</td><td>All four</td></tr>
  </tbody></table>
  <p>The trip cost $1,200, so each person's share is $300. Ana paid $900 and is owed $600. Fair Split settles it in three payments: Dev pays Ana $300, Cara pays Ana $240, and Ben pays Ana $60. Nobody pays twice and nobody chases anyone else.</p>
</div></div></section>`,
  'rent-split-calculator': `<section class="sec"><div class="wrap"><div class="prose">
  <h2>How do you split rent fairly by room size?</h2>
  <p>Split the rent in two parts. One part pays for shared space (kitchen, living room, hallway) and is divided equally. The rest is divided by bedroom size, with an optional extra for a room with a private bathroom or balcony. Everyone pays the same for what they share and more for what only they use.</p>
  <h2>Worked example: $3,000 rent, three bedrooms</h2>
  <p>Shared space set to 40% of the rent. Room A is 180 sq ft with a private bathroom (+10%), room B is 140 sq ft and room C is 110 sq ft.</p>
  <table class="compare"><thead><tr><th>Room</th><th>Pays per month</th><th>Equal split would be</th></tr></thead><tbody>
    <tr><td>A: 180 sq ft, private bathroom</td><td>$1,195.54</td><td>$1,000.00</td></tr>
    <tr><td>B: 140 sq ft</td><td>$962.50</td><td>$1,000.00</td></tr>
    <tr><td>C: 110 sq ft</td><td>$841.96</td><td>$1,000.00</td></tr>
  </tbody></table>
  <p>The three amounts add up to exactly $3,000.00. Raise the shared-space percentage and the split moves closer to equal; lower it and room size counts for more.</p>
</div></div></section>`,
};

const page = (slug, nav, preset, title, desc, h1, lede, faq = FAQ) => ({ slug, nav, preset, title, desc, faq,
  body: TOOL.replace('{{H1}}', h1).replace('{{LEDE}}', lede) + (ANSWERS[slug] || '') + MORE });

build({
  root: __dirname, name: 'Fair Split', slug: 'fair-split', themeColor: '#c2255c', category: 'FinanceApplication',
  scripts: ['lib.js', 'assets/app.js'],
  logo: '<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="13" fill="#c2255c"/><path d="M14 4v20M5 14h18" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="14" cy="14" r="4" fill="#fff"/></svg>',
  llms: 'Fair Split splits group expenses for trips, roommates and dinners with no account and no daily limit. It supports equal, share-based and exact splits, shows balances, works out the fewest payments to settle up, shares a group as a self-contained link, and includes a fair rent calculator that splits rent by bedroom size.',
  privacy: 'Groups are stored in this browser. A share link carries the group after the # sign, which browsers never send to the server.',
  pages: [
    page('', 'Split expenses', 'split', 'Split Expenses With Friends, No Account or Limits | Fair Split',
      'Split trip, roommate and dinner costs with no sign-up and no daily expense limit. Fewest-payments settle up and a share link. Free, private, in your browser.',
      'Split costs with friends. No account, no limits.', 'Log who paid for what, split it equally or unevenly, and see the fewest payments that square everyone up. Share the whole group as a link; nobody signs up.'),
    page('splitwise-alternative', 'Splitwise alternative', 'split', 'Free Splitwise Alternative With No Daily Limit | Fair Split',
      'Hit Splitwise\'s daily expense limit? Fair Split has unlimited expenses, no ads and no account, with fewest-payment settle up and share links.',
      'The Splitwise alternative with no daily limit', 'Splitwise\'s free plan caps how many expenses you can add a day. Fair Split doesn\'t, and nobody in your group needs an account.',
      [['Can I move my group from Splitwise?', 'Splitwise lets you export a group as a spreadsheet. Add the people here, then re-enter the open balances as expenses, or start fresh from today.'], ...FAQ]),
    page('trip-expense-splitter', 'Trips', 'split', 'Trip Expense Splitter for Group Travel | Fair Split',
      'Split group trip costs: accommodation, dinners, taxis. Uneven splits, any currency, and the fewest payments to settle up. Free, no app or account needed.',
      'Split trip costs without the spreadsheet', 'Log costs as you go, from the apartment to the airport taxi, and settle up at the end with the fewest possible payments. Works on any phone, no app needed.'),
    page('rent-split-calculator', 'Fair rent', 'rent', 'Fair Rent Split Calculator by Room Size | Fair Split',
      'Split rent fairly between roommates by bedroom size, with extra for a private bathroom or balcony. Totals to the exact cent. Free rent calculator.',
      'Split the rent fairly by room size', 'Bigger room, bigger share; private bathroom, a little more. Choose how much of the rent covers shared space and see what each person pays.', RENT_FAQ),
  ],
});
