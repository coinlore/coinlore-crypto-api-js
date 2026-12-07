import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  APIError,
  Coinlore,
  CoinloreConnectionError,
  CoinloreError,
  DataUnavailableError,
  InvalidParameterError,
  NotFoundError,
  RateLimitError,
  ServerError,
  VERSION,
  toNumber,
} from "../dist/index.js";

/** A fake fetch that answers from a queue and records each request. */
function fakeFetch(...responses) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    const next = responses.shift();
    if (next instanceof Error) throw next;
    const [status, body, headers = {}] = next;
    const text = typeof body === "string" ? body : JSON.stringify(body);
    return new Response(text, { status, headers });
  };
  return { fetch, calls };
}

function clientWith(responses, options = {}) {
  const { fetch, calls } = fakeFetch(...responses);
  const client = new Coinlore({ fetch, ...options });
  client.sleep = async () => {};
  return { client, calls };
}

const query = (call) => Object.fromEntries(new URL(call.url).searchParams);
const errorBody = (code, message = "failed") => ({ error: { code, message } });

describe("requests", () => {
  it("builds the ticker URL and returns the JSON", async () => {
    const body = { data: [{ id: "90", price_usd: "48277.551052632" }], meta: { synced_at: null } };
    const { client, calls } = clientWith([[200, body]]);
    assert.deepEqual(await client.ticker([90, 80], { currencies: ["EUR", "GBP"] }), body);
    assert.equal(calls[0].url, "https://api.coinlore.net/api/v2/ticker/?id=90,80&currencies=EUR,GBP");
  });

  it("leaves out undefined values", async () => {
    const { client, calls } = clientWith([[200, { data: [] }]]);
    await client.ohlcv(90);
    assert.equal(calls[0].url, "https://api.coinlore.net/api/v2/coin/ohlcv/?coin=90");
  });

  it("uses the right path and parameter names for each route", async () => {
    const cases = [
      [(c) => c.price("btc,eth", { vs: ["usd", "eur"], include: ["market_cap"] }), "price", { ids: "btc,eth", vs: "usd,eur", include: "market_cap" }],
      [(c) => c.search("bitcoin", { includeMarket: true }), "search", { q: "bitcoin", include: "market" }],
      [(c) => c.assets(), "assets", {}],
      [(c) => c.tickers({ start: 100, limit: 50, currency: "EUR" }), "tickers", { start: "100", limit: "50", currency: "EUR" }],
      [(c) => c.coinInfo(90), "coin/info", { id: "90" }],
      [(c) => c.history(90, { interval: "30m", limit: 10 }), "coin/history", { id: "90", interval: "30m", limit: "10" }],
      [(c) => c.sparklines(["bitcoin", 80], { period: "30d" }), "sparklines", { ids: "bitcoin,80", period: "30d" }],
      [(c) => c.markets(90), "coin/markets", { id: "90" }],
      [(c) => c.forecast(90), "coin/forecast", { id: "90" }],
      [(c) => c.liquidity(90), "coin/liquidity", { id: "90" }],
      [(c) => c.socialStats(90), "coin/social_stats", { id: "90" }],
      [(c) => c.compare([90, "ethereum"], { days: 30 }), "compare", { ids: "90,ethereum", days: "30" }],
      [(c) => c.currencies(), "currencies", {}],
      [(c) => c.convert("bitcoin", "EUR", "0.5"), "convert", { from: "bitcoin", to: "EUR", amount: "0.5" }],
      [(c) => c.sectors(), "sectors", {}],
      [(c) => c.sector("defi", { start: 100, limit: 50 }), "sector", { id: "defi", start: "100", limit: "50" }],
      [(c) => c.exchanges(), "exchanges", {}],
      [(c) => c.exchange(5), "exchange", { id: "5" }],
      [(c) => c.globalMarket(), "global", {}],
      [(c) => c.fearAndGreed(), "fear-and-greed", {}],
      [(c) => c.movers({ sort: "7d" }), "movers", { sort: "7d" }],
      [(c) => c.screener({ maxRsi: 30, rating: "bullish" }), "screener", { max_rsi: "30", rating: "bullish", start: "0", limit: "20" }],
    ];
    for (const [call, path, expected] of cases) {
      const { client, calls } = clientWith([[200, { data: {} }]]);
      await call(client);
      assert.ok(calls[0].url.startsWith(`https://api.coinlore.net/api/v2/${path}/`), path);
      assert.deepEqual(query(calls[0]), expected, path);
    }
  });

  it("wraps the two unwrapped routes", async () => {
    const { client } = clientWith([[200, { id: "90", rating: "sell" }], [200, { data: { id: "90" } }]]);
    assert.deepEqual(await client.technicals(90), { data: { id: "90", rating: "sell" } });
    assert.deepEqual(await client.performance(90), { data: { id: "90" } });
  });

  it("sends numbers without exponents", async () => {
    const { client, calls } = clientWith([[200, { data: {} }], [200, { data: {} }], [200, { data: {} }]]);
    await client.convert(90, "usd", 0.0000001);
    assert.equal(query(calls[0]).amount, "0.0000001");
    await client.screener({ minVolume: 1e21 });
    assert.equal(query(calls[1]).min_volume, "1000000000000000000000");
    await client.convert(90, "usd", 12345678901234567890n);
    assert.equal(query(calls[2]).amount, "12345678901234567890");
  });

  it("sends User-Agent and X-API-Key outside browsers", async () => {
    const { client, calls } = clientWith([[200, { data: {} }]], { userAgent: "my-bot/2", apiKey: "secret" });
    await client.globalMarket();
    assert.equal(calls[0].init.headers["User-Agent"], `coinlore-crypto-api-js/${VERSION} my-bot/2`);
    assert.equal(calls[0].init.headers["X-API-Key"], "secret");
  });

  it("sends only safelisted headers in browsers", async () => {
    globalThis.document = {};
    try {
      const { client, calls } = clientWith([[200, { data: {} }]]);
      await client.globalMarket();
      assert.deepEqual(Object.keys(calls[0].init.headers), ["Accept"]);
    } finally {
      delete globalThis.document;
    }
  });

  it("supports a custom base URL and CSV", async () => {
    const { client, calls } = clientWith([[200, "time,open\r\n"]], { baseUrl: "http://localhost:8080/" });
    assert.equal(await client.getCsv("coin/ohlcv", { coin: 90, limit: 2 }), "time,open\r\n");
    assert.equal(calls[0].url, "http://localhost:8080/api/v2/coin/ohlcv/?coin=90&limit=2&format=csv");
  });
});

describe("errors", () => {
  it("maps error codes to error classes", async () => {
    const cases = [
      [400, "invalid_parameter", InvalidParameterError],
      [404, "coin_not_found", NotFoundError],
      [404, "forecast_not_available", NotFoundError],
      [405, "method_not_allowed", APIError],
      [500, "internal_error", ServerError],
    ];
    for (const [status, code, cls] of cases) {
      const { client } = clientWith([[status, errorBody(code, "Nope.")]]);
      await assert.rejects(client.coinInfo(1), (error) => {
        assert.ok(error instanceof cls, code);
        assert.ok(error instanceof CoinloreError);
        assert.equal(error.status, status);
        assert.equal(error.code, code);
        assert.equal(error.message, `${status} ${code}: Nope.`);
        assert.equal(error.name, cls.name);
        return true;
      });
    }
  });

  it("handles a non-JSON error body", async () => {
    const { client } = clientWith([[502, "<html>Bad Gateway</html>"], [502, "<html/>"], [502, "<html/>"]]);
    await assert.rejects(client.globalMarket(), (error) => error instanceof ServerError && error.code === null);
  });

  it("rejects invalid JSON on success", async () => {
    const { client } = clientWith([[200, "not json"]]);
    await assert.rejects(client.globalMarket(), CoinloreError);
  });
});

describe("retries", () => {
  it("retries then succeeds", async () => {
    const { client, calls } = clientWith([
      [503, errorBody("data_unavailable")],
      new TypeError("fetch failed"),
      [200, { data: { ok: true } }],
    ]);
    assert.deepEqual(await client.globalMarket(), { data: { ok: true } });
    assert.equal(calls.length, 3);
  });

  it("gives up after maxRetries", async () => {
    const { client, calls } = clientWith(Array(3).fill([503, errorBody("data_unavailable")]));
    await assert.rejects(client.globalMarket(), DataUnavailableError);
    assert.equal(calls.length, 3);
  });

  it("follows Retry-After", async () => {
    const { client } = clientWith([[429, errorBody("rate_limited"), { "Retry-After": "3" }], [200, { data: {} }]]);
    const waits = [];
    client.sleep = async (ms) => void waits.push(ms);
    await client.globalMarket();
    assert.deepEqual(waits, [3000]);
  });

  it("throws RateLimitError without retries", async () => {
    const { client } = clientWith([[429, errorBody("rate_limited")]], { maxRetries: 0 });
    await assert.rejects(client.globalMarket(), RateLimitError);
  });

  it("does not retry client errors", async () => {
    const { client, calls } = clientWith([[404, errorBody("coin_not_found")]]);
    await assert.rejects(client.ticker(999999), NotFoundError);
    assert.equal(calls.length, 1);
  });

  it("does not retry certificate errors", async () => {
    const certError = new TypeError("fetch failed", { cause: { code: "UNABLE_TO_GET_ISSUER_CERT_LOCALLY", message: "unable to get local issuer certificate" } });
    const { client, calls } = clientWith([certError, certError, certError]);
    await assert.rejects(client.globalMarket(), CoinloreConnectionError);
    assert.equal(calls.length, 1);
  });

  it("times out", async () => {
    const fetch = (url, init) =>
      new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));
    const client = new Coinlore({ fetch, timeout: 20, maxRetries: 0 });
    await assert.rejects(client.globalMarket(), (error) => error instanceof CoinloreConnectionError && /20 ms/.test(error.message));
  });
});

describe("pagination", () => {
  it("iterTickers follows next_start", async () => {
    const { client, calls } = clientWith([
      [200, { data: [{ id: "1" }, { id: "2" }], meta: { next_start: 2 } }],
      [200, { data: [{ id: "3" }], meta: { next_start: null } }],
    ]);
    const ids = [];
    for await (const quote of client.iterTickers({ pageSize: 2 })) ids.push(quote.id);
    assert.deepEqual(ids, ["1", "2", "3"]);
    assert.deepEqual(query(calls[1]), { start: "2", limit: "2" });
  });

  it("stops when next_start does not advance", async () => {
    const { client, calls } = clientWith([[200, { data: [{ id: "1" }], meta: { next_start: 0 } }]]);
    const rows = [];
    for await (const row of client.iterScreener({ maxRsi: 30 })) rows.push(row);
    assert.equal(rows.length, 1);
    assert.equal(calls.length, 1);
  });

  it("iterSector", async () => {
    const { client, calls } = clientWith([[200, { data: [{ id: "5" }], meta: { next_start: null } }]]);
    const rows = [];
    for await (const row of client.iterSector("defi")) rows.push(row);
    assert.deepEqual(rows, [{ id: "5" }]);
    assert.deepEqual(query(calls[0]), { id: "defi", start: "0", limit: "100" });
  });
});

describe("toNumber", () => {
  it("converts decimal strings", () => {
    assert.equal(toNumber("48277.551052632"), 48277.551052632);
    assert.equal(toNumber("3.4418712619083136e+17"), 3.4418712619083136e17);
    assert.equal(toNumber(null), null);
    assert.equal(toNumber("n/a"), null);
    assert.equal(toNumber(""), null);
    assert.equal(toNumber(true), null);
  });
});

describe("version", () => {
  it("matches package.json and jsr.json", async () => {
    const { readFile } = await import("node:fs/promises");
    const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
    assert.equal(VERSION, pkg.version);
    const jsr = JSON.parse(await readFile(new URL("../jsr.json", import.meta.url), "utf8"));
    assert.equal(jsr.version, pkg.version);
  });
});
