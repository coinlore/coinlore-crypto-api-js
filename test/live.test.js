// Calls every method against the real API. Run with `npm run test:live`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { Coinlore, InvalidParameterError, NotFoundError, toNumber } from "../dist/index.js";

const live = process.env.COINLORE_LIVE === "1";
const client = new Coinlore({ baseUrl: process.env.COINLORE_BASE_URL });

describe("live API", { skip: !live && "set COINLORE_LIVE=1 to call the real API" }, () => {
  it("returns quotes", async () => {
    const { data } = await client.ticker(90);
    assert.equal(data[0].symbol, "BTC");
    assert.ok(toNumber(data[0].price_usd) > 0);
    const page = await client.tickers({ limit: 2 });
    assert.equal(page.data.length, 2);
    assert.equal(page.meta.next_start, 2);
    assert.ok("btc" in (await client.price(["btc"], { vs: ["usd", "eur"] })).data);
  });

  it("answers on every route", async () => {
    const calls = {
      search: (c) => c.search("bitcoin"),
      assets: (c) => c.assets(),
      coinInfo: (c) => c.coinInfo(90),
      ohlcv: (c) => c.ohlcv(90, { limit: 2 }),
      history: (c) => c.history(90, { limit: 2 }),
      sparklines: (c) => c.sparklines(["bitcoin"], { period: "24h" }),
      markets: (c) => c.markets(90),
      technicals: (c) => c.technicals(90),
      forecast: (c) => c.forecast(90),
      liquidity: (c) => c.liquidity(90),
      performance: (c) => c.performance(90),
      socialStats: (c) => c.socialStats(90),
      compare: (c) => c.compare([90, 80], { days: 30 }),
      currencies: (c) => c.currencies(),
      convert: (c) => c.convert("bitcoin", "EUR", "0.5"),
      sectors: (c) => c.sectors(),
      exchanges: (c) => c.exchanges(),
      globalMarket: (c) => c.globalMarket(),
      fearAndGreed: (c) => c.fearAndGreed(),
      movers: (c) => c.movers(),
      screener: (c) => c.screener({ minMarketCap: 1e9, limit: 5 }),
    };
    for (const [name, call] of Object.entries(calls)) {
      const response = await call(client);
      assert.ok("data" in response, name);
    }
  });

  it("reads a sector and an exchange from the directories", async () => {
    const sector = (await client.sectors()).data[0].id;
    assert.ok("data" in (await client.sector(sector, { limit: 2 })));
    const exchange = (await client.exchanges()).data[0].id;
    assert.ok("data" in (await client.exchange(exchange)));
  });

  it("returns CSV", async () => {
    const csv = await client.getCsv("coin/ohlcv", { coin: 90, limit: 2 });
    assert.ok(csv.startsWith("time,"));
    assert.equal(csv.trim().split(/\r?\n/).length, 3);
  });

  it("throws typed errors", async () => {
    await assert.rejects(client.coinInfo(999999999), (error) => error instanceof NotFoundError && error.code === "coin_not_found");
    await assert.rejects(client.tickers({ limit: 0 }), InvalidParameterError);
  });
});
