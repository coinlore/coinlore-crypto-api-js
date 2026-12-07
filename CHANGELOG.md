# Changelog

## 1.0.0

First release, for the CoinLore API v2. Install with `npm install coinlore-crypto-api`. The v1 SDK (`npm install coinlore-crypto-prices`) is a separate package for the v1 API, and both can be installed side by side.

- `Coinlore` client for every v2 route, including forecasts, liquidity, technicals, screener, compare, sectors and fear and greed.
- Written in TypeScript with response types. No runtime dependencies; uses the standard `fetch` and runs on Node.js 20+, browsers, Deno, Bun and edge runtimes.
- Typed errors for API error codes, retries for temporary failures, and async iterators for paginated routes.
- `toNumber()` for decimal strings, and `getCsv()` for CSV output.
