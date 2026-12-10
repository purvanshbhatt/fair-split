# Fair Split

Split costs with friends. No account, no limits.

**Live:** https://fair-split.vercel.app

**For:** Roommates, travel groups and friends splitting dinners.

## Why it exists

Splitwise's free plan now limits how many expenses you can add each day and shows ads. Fair Split has no cap, no ads and no sign-up, and shares a whole group as a link.

## Features

- Equal, share-based and exact-amount splits, counted in whole cents so totals are always exact
- Balances and the fewest payments to settle up, with "mark paid"
- Share link: the group is compressed into the URL after the #, which browsers never send to a server
- Several groups, 15 currencies, edit and delete
- Fair rent calculator: shared space split equally, the rest by bedroom size with extras for a private bathroom or balcony

## Private by design

Everything runs in your browser. Every page ships a Content-Security-Policy with `connect-src 'none'`, so the browser itself refuses to send anything to a server. You can check it in DevTools under Network. No account, cookies, analytics or ads.

## Run, test, build

```
node test.js     # core logic tests
node build.js    # builds dist/ (BASE=https://your.domain node build.js for your own domain)
cd dist && python3 -m http.server 8000
```

No npm dependencies. `lib.js` holds the logic (tested in `test.js`), `assets/app.js` the interface, `src/` the page markup, and `scaffold.js` generates every page with its SEO tags, sitemap, robots.txt and llms.txt. The build fails if a page breaks the SEO rules (one H1, title of 65 characters or less, description of 160 or less).

## Deploy

Import the repo in Vercel; `vercel.json` already holds the build command, output folder and security headers. On Cloudflare Pages, set build command `node build.js`, output directory `dist`, and copy the headers from `vercel.json` into a `_headers` file.

## Credits

Made by [Purvansh Bhatt](https://purvanshbhatt.github.io/). If it helped you, [buy me a coffee](https://buymeacoffee.com/purvanshbhatt).

Font: self-hosted under the SIL Open Font License (`assets/FONT-LICENSE.txt`). 

MIT licensed.
