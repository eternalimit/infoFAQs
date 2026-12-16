# YOUR.FACTORY — Edition 0 development fork

A private development fork of YOUR.SHOP at InfoFAQs commit
`d993d3972686789c77ee3394fe5f95cf461cca03`.

This first playable baseline is a factory **outlet**: it buys finished goods from
the simulated wholesale exchange and sells to real-time customers. It does not
yet simulate conversion of raw materials, production lines or machine capacity.
Those mechanics can be designed in this independent fork without changing
YOUR.SHOP's frozen rules.

- Separate path: `/games/your-factory/`
- Browser storage prefix: `your-factory-outlet-v1` (daily scores, archives and
  narrator preference inherit this prefix). Never import or overwrite YOUR.SHOP.
- Engine algorithms unchanged from the fork point; only player display name and
  exported namespace changed. All milestones are derived from actual campaign
  history, not new economic rewards.
- The current game is not in the public site's deployment allowlist or navigation.
  Publication requires a separate authorized change.

## Test

```sh
node scripts/your-factory.test.cjs
node scripts/your-factory-ui.test.cjs
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium webkit
node scripts/your-factory-browser.test.cjs chromium
node scripts/your-factory-browser.test.cjs webkit
```

© 2026 Richard Nathan Stein. All rights reserved. Your Company Incorporated.
