# Free Crypto API for JavaScript & TypeScript – CoinLore SDK

[![npm version](https://img.shields.io/npm/v/coinlore-crypto-api.svg)](https://www.npmjs.com/package/coinlore-crypto-api)
[![Node.js 20+](https://img.shields.io/badge/node-20%2B-brightgreen.svg)](https://www.npmjs.com/package/coinlore-crypto-api)
[![Tests](https://github.com/coinlore/coinlore-crypto-api-js/actions/workflows/tests.yml/badge.svg)](https://github.com/coinlore/coinlore-crypto-api-js/actions/workflows/tests.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/coinlore/coinlore-crypto-api-js/blob/main/LICENSE)
[![API v2](https://img.shields.io/badge/API-v2-orange.svg)](https://www.coinlore.com/cryptocurrency-data-api)
[![API key: not required](https://img.shields.io/badge/API%20key-not%20required-brightgreen.svg)](https://www.coinlore.com/cryptocurrency-data-api)

**Free Crypto API for JavaScript & TypeScript. 15,000+ cryptocurrencies. 26 endpoints. No API key or registration required for public API access.**

The official JavaScript and TypeScript SDK for the free [CoinLore Cryptocurrency API](https://www.coinlore.com/cryptocurrency-data-api) (v2). Access live cryptocurrency prices, historical market data, market capitalization, trading volume and advanced crypto analytics for 15,000+ cryptocurrencies, from Node.js, browsers, Deno, Bun and edge runtimes.

[API documentation](https://www.coinlore.com/cryptocurrency-data-api) · [MCP server for AI assistants](https://www.coinlore.com/crypto-mcp-server) · [CoinLore website](https://www.coinlore.com) · [Changelog](https://github.com/coinlore/coinlore-crypto-api-js/blob/main/CHANGELOG.md) · [Report an issue](https://github.com/coinlore/coinlore-crypto-api-js/issues)

## Installation

```bash
npm install coinlore-crypto-api
```

Also works with `pnpm add`, `yarn add` and `bun add`. In Deno, import `npm:coinlore-crypto-api`.

## Quick start

```js
import { Coinlore } from "coinlore-crypto-api";

const client = new Coinlore();

// Get Bitcoin and Ethereum prices
const prices = await client.price(["bitcoin", "ethereum"]);
console.log(prices.data.bitcoin.prices.USD);   // '48277.551052632'

// Get historical Bitcoin prices: the last 30 daily candles
console.log(await client.ohlcv(90, { limit: 30 }));

// Get technical analysis
console.log(await client.technicals(90));
```

No API key or configuration required. The package is ESM. CommonJS code can also use `const { Coinlore } = require("coinlore-crypto-api")` on Node.js 20.19+ and 22.12+, where `require()` of ES modules is enabled by default; earlier Node.js versions need `import()`.

Every method resolves to the API's JSON: an object with `data` and, for most routes, `meta`, which holds sync times, pagination and sources. Coins can be named by slug or symbol in `price()`, `search()`, `compare()` and `convert()`. Other methods take CoinLore's numeric coin ID (Bitcoin is `90`, Ethereum `80`), which `price()` and `search()` return.

Prices, market caps, volumes, supplies and percentage changes arrive as decimal strings, exactly as the API reports them. Counts, ranks, scores and analytics such as returns, volatility and indicator values are numbers. Use `toNumber()` for calculations where about 15 significant digits are enough, or a decimal library when you need exact arithmetic:

```js
import { toNumber } from "coinlore-crypto-api";

const { data } = await client.ticker(90);
toNumber(data[0].price_usd);   // 48277.551052632
```

> This SDK supports CoinLore API v2. The existing [v1 SDK](https://github.com/coinlore/NodeJS-Client-For-CoinLore-API) (`npm install coinlore-crypto-prices`) remains available, and both packages can be installed side by side.

## Features

- **Live cryptocurrency prices**: Bitcoin, Ethereum, Solana and thousands of altcoins, in USD, BTC and 10+ fiat currencies.
- **Historical market data**: daily OHLCV candles, price history and sparklines.
- **Technical analysis**: RSI, indicators and daily technical ratings.
- **Price predictions**: short-term and long-term model-based forecasts.
- **Exchange data**: trading pairs, volumes, liquidity ratings and market information.
- **Crypto market analytics**: market dominance, the Fear & Greed Index, sectors, performance comparisons and cryptocurrency screening.
- **Zero runtime dependencies**: built on the standard `fetch`. Works in Node.js 20+, browsers, Deno, Bun and Cloudflare Workers.
- **Fully typed**: written in TypeScript, with types for responses, options and errors.
- **Decimal precision**: prices arrive as decimal strings, so no precision is lost before you choose how to handle them.
- **Reliable requests**: automatic retries, typed errors and async iterators for pagination.

## Endpoint coverage

| Category | Features |
| --- | --- |
| Cryptocurrency prices | Live quotes, market caps, trading volumes, prices in 10+ fiat currencies, conversion |
| Historical data | Daily OHLCV candles, intraday prices for the last 24 hours, sparklines |
| Technical analysis | RSI, MACD, moving averages and daily technical ratings |
| Price predictions | Short-term and long-term forecasts |
| Market analytics | Fear & Greed Index, market dominance, top gainers and losers |
| Research tools | Screener, coin comparisons, performance and volatility |
| Exchange data | Trading pairs, liquidity ratings, exchange information |
| Asset discovery | Search by name, symbol or contract address, sectors, asset directory |

## Use cases

- Cryptocurrency portfolio trackers and dashboards
- Crypto price widgets and tickers for websites
- Trading bots and quantitative research
- Cryptocurrency price alerts and market monitoring
- Discord and Telegram crypto bots
- AI agents and cryptocurrency research applications
- Cryptocurrency screeners and market research tools
- Crypto websites, React, Vue and Next.js apps

## AI assistants (MCP)

Working with an AI assistant or agent instead of code? The free [CoinLore MCP server](https://www.coinlore.com/crypto-mcp-server) connects Claude, Cursor, VS Code and other Model Context Protocol clients to the same market data, with 27 read-only tools and no API key. Add this server URL to your client:

```
https://mcp.coinlore.com/mcp
```

See the [MCP server documentation](https://www.coinlore.com/crypto-mcp-server) for setup in each client.

## Examples

```js
// Prices by slug, symbol or ID, in several currencies
await client.price(["bitcoin", "eth", 90], { vs: ["usd", "eur"], include: ["change_24h"] });

// Full quotes: price, market cap, volume, supply and 1h/24h/7d changes
await client.ticker([90, 80]);

// Find a coin by name or token contract address
await client.search("solana");
await client.search("0xdac17f958d2ee523a2206206994597c13d831ec7");

// Every coin's quote, 100 per request
for await (const quote of client.iterTickers()) {
  console.log(quote.rank, quote.symbol, quote.price_usd);
}

// Daily candles, newest first, and the last 24 hours of prices
await client.ohlcv(90, { limit: 30 });
await client.history(90, { interval: "30m" });

// Coin details, markets, technicals, forecast and liquidity
await client.coinInfo(90);
await client.markets(90);
await client.technicals(90);    // daily rating: strong_buy ... strong_sell
await client.forecast(90);      // model projections, not guaranteed prices
await client.liquidity(90);     // rating and data quality

// Compare coins and convert amounts
await client.compare([90, "ethereum"], { days: 90 });
await client.convert("bitcoin", "EUR", "0.25");

// Market overview
await client.globalMarket();
await client.fearAndGreed();
await client.movers({ sort: "24h" });

// Oversold large caps with a bullish rating
for await (const coin of client.iterScreener({ maxRsi: 30, minMarketCap: 1e9, rating: "bullish" })) {
  console.log(coin.symbol, coin.rsi_14);
}
```

## Methods

| Method | Route |
| --- | --- |
| `price(ids, { vs, include })` | `/api/v2/price/` |
| `search(query, { includeMarket })` | `/api/v2/search/` |
| `assets()` | `/api/v2/assets/` |
| `ticker(ids, { currency, currencies })` | `/api/v2/ticker/` |
| `tickers({ start, limit, currency, currencies })`, `iterTickers({ pageSize, ... })` | `/api/v2/tickers/` |
| `coinInfo(coinId)` | `/api/v2/coin/info/` |
| `ohlcv(coinId, { limit })` | `/api/v2/coin/ohlcv/` |
| `history(coinId, { interval, limit })` | `/api/v2/coin/history/` |
| `sparklines(ids, { period })` | `/api/v2/sparklines/` |
| `markets(coinId)` | `/api/v2/coin/markets/` |
| `technicals(coinId, { interval })` | `/api/v2/coin/technicals/` |
| `forecast(coinId)` | `/api/v2/coin/forecast/` |
| `liquidity(coinId)` | `/api/v2/coin/liquidity/` |
| `performance(coinId)` | `/api/v2/performance/` |
| `socialStats(coinId)` | `/api/v2/coin/social_stats/` |
| `compare(ids, { days })` | `/api/v2/compare/` |
| `currencies()` | `/api/v2/currencies/` |
| `convert(from, to, amount)` | `/api/v2/convert/` |
| `sectors()` | `/api/v2/sectors/` |
| `sector(sectorId, { start, limit })`, `iterSector(sectorId, { pageSize })` | `/api/v2/sector/` |
| `exchanges()` | `/api/v2/exchanges/` |
| `exchange(exchangeId)` | `/api/v2/exchange/` |
| `globalMarket()` | `/api/v2/global/` |
| `fearAndGreed()` | `/api/v2/fear-and-greed/` |
| `movers({ sort })` | `/api/v2/movers/` |
| `screener({ ... })`, `iterScreener({ pageSize, ... })` | `/api/v2/screener/` |

Lists can be given as arrays or comma-separated strings. Numbers can be numbers, bigints or strings. Pass strings for exact amounts.

`get(path, params)` calls any v2 route, including ones added after this release. `getCsv(path, params)` returns CSV text from routes that support it (`price`, `tickers`, `coin/ohlcv`, `coin/history`):

```js
await client.get("coin/info", { id: 90 });
const csv = await client.getCsv("coin/ohlcv", { coin: 90, limit: 365 });
```

## Errors

```js
import { Coinlore, NotFoundError, CoinloreError } from "coinlore-crypto-api";

const client = new Coinlore();
try {
  await client.forecast(12345);
} catch (error) {
  if (error instanceof NotFoundError) {
    console.log(error.code);   // coin_not_found or forecast_not_available
  } else if (error instanceof CoinloreError) {
    console.log("Request failed:", error.message);
  } else {
    throw error;
  }
}
```

| Error | When |
| --- | --- |
| `InvalidParameterError` | HTTP 400, a missing or invalid parameter |
| `NotFoundError` | HTTP 404: unknown coin, exchange or sector, or no data such as `technicals_not_available` |
| `RateLimitError` | HTTP 429 |
| `DataUnavailableError` | HTTP 503, data temporarily unavailable |
| `ServerError` | Other HTTP 5xx |
| `APIError` | Base of the above; has `status`, `code` and `body` |
| `CoinloreConnectionError` | The API could not be reached or did not answer in time |
| `CoinloreError` | Base of every error here |

Network errors and HTTP 429, 502, 503 and 504 responses are retried twice with backoff, following `Retry-After` when sent. Other errors are thrown at once.

## Data freshness and fair use

Prices are refreshed every few minutes, not tick by tick, and responses can be cached briefly on the way to you. Quote responses include `meta.synced_at`, the time of the price snapshot they come from. Daily data such as OHLCV candles, technical ratings and forecasts update once a day.

The public API has no monthly request quotas. Fair-use and rate limits may apply: keep to around one request per second, cache results you reuse, and avoid polling the same route more often than the data changes. Requests that hit a rate limit throw `RateLimitError` after the client's automatic retries.

## Options

```js
const client = new Coinlore({
  baseUrl: "https://api.coinlore.net",  // the default
  timeout: 10_000,        // milliseconds per request
  maxRetries: 2,          // 0 disables retries
  userAgent: "my-app/1.0",
  fetch: customFetch,     // optional fetch implementation
});
```

Requests go to the official API host, `https://api.coinlore.net`. Change `baseUrl` only to route requests through your own proxy or mirror.

Browser requests work because the CoinLore API answers with an `Access-Control-Allow-Origin: *` CORS header. In browsers, the client also sends no custom headers, so each request is a simple CORS request with no preflight. A self-hosted or proxied `baseUrl` must send that CORS header too. `userAgent` applies outside browsers.

## Development

```bash
npm install
npm test              # build, then offline tests
npm run test:live     # calls the real API
```

## License

MIT
