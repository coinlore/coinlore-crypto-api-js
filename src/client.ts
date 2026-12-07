import { CoinloreConnectionError, CoinloreError, errorForStatus } from "./errors.js";
import type {
  ApiResponse,
  Candle,
  Conversion,
  Currency,
  Exchange,
  FearAndGreed,
  Forecast,
  ForecastMeta,
  GlobalMarket,
  JsonObject,
  Liquidity,
  LiquidityMeta,
  Market,
  Movers,
  Performance,
  PriceEntry,
  PriceMeta,
  PricePoint,
  Quote,
  QuoteMeta,
  ScreenerRow,
  SearchResult,
  Sector,
  Technicals,
} from "./types.js";
import { VERSION } from "./version.js";

export const DEFAULT_BASE_URL = "https://api.coinlore.net";

export type CoinId = number | string;
export type Ids = CoinId | readonly CoinId[];
export type Codes = string | readonly string[];
export type NumberLike = number | bigint | string;
type ParamValue = string | number | bigint | boolean | null | undefined | readonly (string | number | bigint)[];
export type Params = Record<string, ParamValue>;

export interface CoinloreOptions {
  /** API host, without a trailing `/api/v2`. Default `https://api.coinlore.net`. */
  baseUrl?: string;
  /** Milliseconds to wait for each response. Default 10000. */
  timeout?: number;
  /**
   * Extra attempts after a network error or an HTTP 429, 502, 503 or 504 response.
   * Default 2. Set 0 to disable retries.
   */
  maxRetries?: number;
  /** Optional key, sent as `X-API-Key`. The public API needs none. */
  apiKey?: string;
  /** Text added to the `User-Agent` header outside browsers, such as your app's name. */
  userAgent?: string;
  /** A `fetch` implementation. Defaults to the global `fetch`. */
  fetch?: typeof fetch;
}

export interface ScreenerFilters {
  minRsi?: NumberLike;
  maxRsi?: NumberLike;
  minVolume?: NumberLike;
  minMarketCap?: NumberLike;
  /** Sector slug from `sectors()`. */
  category?: string;
  /** `bullish`, `bearish`, or an exact daily rating such as `neutral` or `strong_buy`. */
  rating?: string;
  /** `market_cap` (default), `volume`, `volume_change` or `rsi`. */
  sort?: "market_cap" | "volume" | "volume_change" | "rsi";
  /** `desc` (default) or `asc`. */
  order?: "asc" | "desc";
}

// Statuses worth retrying: the request is safe to repeat and the cause is usually brief.
const RETRY_STATUSES = new Set([429, 502, 503, 504]);

/**
 * Client for the CoinLore cryptocurrency API v2.
 *
 * Every method resolves to the API's JSON: an object with `data` and, for most
 * routes, `meta`. Prices, volumes, supplies and percentage changes are decimal
 * strings, exactly as the API sends them.
 *
 * @example
 * const client = new Coinlore();
 * const { data } = await client.ticker(90);
 * console.log(data[0].price_usd);
 */
export class Coinlore {
  readonly baseUrl: string;
  readonly timeout: number;
  readonly maxRetries: number;
  readonly apiKey: string | undefined;
  readonly userAgent: string;
  private readonly fetchImpl: typeof fetch;
  /** @internal Replaceable in tests to skip retry waits. */
  sleep: (ms: number) => Promise<void> = sleep;

  constructor(options: CoinloreOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.timeout = options.timeout ?? 10_000;
    this.maxRetries = Math.max(0, Math.floor(options.maxRetries ?? 2));
    this.apiKey = options.apiKey;
    const agent = `coinlore-crypto-api-js/${VERSION}`;
    this.userAgent = options.userAgent ? `${agent} ${options.userAgent}` : agent;
    const fetchImpl = options.fetch ?? globalThis.fetch;
    if (typeof fetchImpl !== "function") {
      throw new CoinloreError("No fetch implementation found. Use Node.js 20+ or pass options.fetch.");
    }
    this.fetchImpl = fetchImpl;
  }

  // ---------------------------------------------------------------- coins and quotes

  /**
   * Prices for up to 100 coins by ID, slug or symbol. `data` is keyed by each
   * identifier as given. Unknown identifiers are listed in `meta.not_found`.
   *
   * @param vs Up to 10 currency codes, default USD. `btc` is supported.
   * @param include Any of `market_cap`, `volume_24h` and `change_24h`.
   */
  price(ids: Ids, options: { vs?: Codes; include?: Codes } = {}): Promise<ApiResponse<Record<string, PriceEntry>, PriceMeta>> {
    return this.get<ApiResponse<Record<string, PriceEntry>, PriceMeta>>("price", { ids, ...options });
  }

  /**
   * Coins matching a name, symbol, slug or token contract address, best match first (up to 20).
   *
   * @param includeMarket Add `price_usd` and `percent_change_24h`.
   */
  search(query: string, options: { includeMarket?: boolean } = {}): Promise<ApiResponse<SearchResult[]>> {
    return this.get<ApiResponse<SearchResult[]>>("search", {
      q: query,
      include: options.includeMarket ? "market" : undefined,
    });
  }

  /** The asset directory. */
  assets(): Promise<ApiResponse<JsonObject[]>> {
    return this.get<ApiResponse<JsonObject[]>>("assets");
  }

  /**
   * Quotes for up to 100 coin IDs, in request order.
   *
   * @param currency Add `price`, `market_cap` and `volume_24h` in this currency, such as `EUR`.
   * @param currencies Add a `prices` object for up to 10 currencies. Use one or the other.
   */
  ticker(ids: Ids, options: { currency?: string; currencies?: Codes } = {}): Promise<ApiResponse<Quote[], QuoteMeta>> {
    return this.get<ApiResponse<Quote[], QuoteMeta>>("ticker", { id: ids, ...options });
  }

  /**
   * One page of quotes for all coins, by rank. `limit` is 1-100.
   * `meta.next_start` is the next page's `start`, or null at the end.
   */
  tickers(options: { start?: number; limit?: number; currency?: string; currencies?: Codes } = {}): Promise<ApiResponse<Quote[], QuoteMeta>> {
    return this.get<ApiResponse<Quote[], QuoteMeta>>("tickers", {
      start: options.start ?? 0,
      limit: options.limit ?? 100,
      currency: options.currency,
      currencies: options.currencies,
    });
  }

  /** Every coin's quote, fetching pages as needed. */
  iterTickers(options: { pageSize?: number; currency?: string; currencies?: Codes } = {}): AsyncGenerator<Quote> {
    const { pageSize = 100, ...rest } = options;
    return this.paginate((start) => this.tickers({ start, limit: pageSize, ...rest }));
  }

  /** Coin details, links, supply, price milestones, sectors and contracts. */
  coinInfo(coinId: CoinId): Promise<ApiResponse<JsonObject>> {
    return this.get<ApiResponse<JsonObject>>("coin/info", { id: coinId });
  }

  /** Daily USD candles, newest first. `limit` is 1-365 (default 365). */
  ohlcv(coinId: CoinId, options: { limit?: number } = {}): Promise<ApiResponse<Candle[]>> {
    return this.get<ApiResponse<Candle[]>>("coin/ohlcv", { coin: coinId, limit: options.limit });
  }

  /**
   * USD prices over the last 24 hours, oldest first.
   *
   * @param interval `1h` (default, up to 24 points) or `30m` (up to 48).
   */
  history(coinId: CoinId, options: { interval?: "1h" | "30m"; limit?: number } = {}): Promise<ApiResponse<PricePoint[]>> {
    return this.get<ApiResponse<PricePoint[]>>("coin/history", { id: coinId, ...options });
  }

  /**
   * Chart-ready USD price series for up to 20 coins.
   *
   * @param period `24h`, `7d` (default), `30d`, `90d` or `1y`.
   */
  sparklines(ids: Ids, options: { period?: "24h" | "7d" | "30d" | "90d" | "1y" } = {}): Promise<ApiResponse<Record<string, { id: string; prices: (number | null)[] }>>> {
    return this.get<ApiResponse<Record<string, { id: string; prices: (number | null)[] }>>>("sparklines", {
      ids,
      ...options,
    });
  }

  /** Up to 50 markets for a coin, highest USD volume first. */
  markets(coinId: CoinId): Promise<ApiResponse<Market[]>> {
    return this.get<ApiResponse<Market[]>>("coin/markets", { id: coinId });
  }

  /**
   * The daily technical rating, signal counts and indicators. Throws `NotFoundError`
   * with code `technicals_not_available` when the coin has no current snapshot.
   */
  async technicals(coinId: CoinId, options: { interval?: "1d" } = {}): Promise<ApiResponse<Technicals>> {
    return wrapped<Technicals>(await this.get("coin/technicals", { id: coinId, ...options }));
  }

  /**
   * Model price projections: tomorrow, 7 days and coming years. Forecasts are model
   * output, not guaranteed prices. Throws `NotFoundError` with code
   * `forecast_not_available` when the coin has none.
   */
  forecast(coinId: CoinId): Promise<ApiResponse<Forecast, ForecastMeta>> {
    return this.get<ApiResponse<Forecast, ForecastMeta>>("coin/forecast", { id: coinId });
  }

  /** Liquidity rating, active exchange and market counts, and data quality. */
  liquidity(coinId: CoinId): Promise<ApiResponse<Liquidity, LiquidityMeta>> {
    return this.get<ApiResponse<Liquidity, LiquidityMeta>>("coin/liquidity", { id: coinId });
  }

  /** 7d, 30d, 90d, 1y and YTD returns, ATH drawdown and 30-day volatility. */
  async performance(coinId: CoinId): Promise<ApiResponse<Performance>> {
    return wrapped<Performance>(await this.get("performance", { id: coinId }));
  }

  /** Reddit and Twitter statistics. */
  socialStats(coinId: CoinId): Promise<ApiResponse<JsonObject>> {
    return this.get<ApiResponse<JsonObject>>("coin/social_stats", { id: coinId });
  }

  /**
   * Compare 2 to 5 coins: returns, volatility, drawdown, correlation and a normalized
   * chart. `days` is 7-365 (default 90).
   */
  compare(ids: Ids, options: { days?: number } = {}): Promise<ApiResponse<JsonObject>> {
    return this.get<ApiResponse<JsonObject>>("compare", { ids, ...options });
  }

  // ---------------------------------------------------------------- currencies

  /** Supported currency codes and their rates per USD. */
  currencies(): Promise<ApiResponse<Currency[]>> {
    return this.get<ApiResponse<Currency[]>>("currencies");
  }

  /**
   * Convert an amount of a coin to another coin or a fiat currency.
   *
   * @param from Coin ID or slug.
   * @param to Coin ID, slug, or a currency code from `currencies()`.
   * @param amount Positive amount, default 1. Pass a string to keep exact precision.
   */
  convert(from: CoinId, to: CoinId, amount?: NumberLike): Promise<ApiResponse<Conversion>> {
    return this.get<ApiResponse<Conversion>>("convert", { from, to, amount });
  }

  // ---------------------------------------------------------------- sectors

  /** Every sector with its member count, market cap, volume and change. */
  sectors(): Promise<ApiResponse<Sector[]>> {
    return this.get<ApiResponse<Sector[]>>("sectors");
  }

  /** One page of a sector's member quotes, by market cap. `limit` is 1-100. */
  sector(sectorId: string, options: { start?: number; limit?: number } = {}): Promise<ApiResponse<Quote[], QuoteMeta>> {
    return this.get<ApiResponse<Quote[], QuoteMeta>>("sector", {
      id: sectorId,
      start: options.start ?? 0,
      limit: options.limit ?? 100,
    });
  }

  /** Every member quote of a sector, fetching pages as needed. */
  iterSector(sectorId: string, options: { pageSize?: number } = {}): AsyncGenerator<Quote> {
    const limit = options.pageSize ?? 100;
    return this.paginate((start) => this.sector(sectorId, { start, limit }));
  }

  // ---------------------------------------------------------------- exchanges

  /** The exchange directory. */
  exchanges(): Promise<ApiResponse<Exchange[]>> {
    return this.get<ApiResponse<Exchange[]>>("exchanges");
  }

  /** Exchange details and up to 100 trading pairs. */
  exchange(exchangeId: CoinId): Promise<ApiResponse<JsonObject>> {
    return this.get<ApiResponse<JsonObject>>("exchange", { id: exchangeId });
  }

  // ---------------------------------------------------------------- market overview

  /** Total market cap and volume, dominance and 24-hour changes. */
  globalMarket(): Promise<ApiResponse<GlobalMarket>> {
    return this.get<ApiResponse<GlobalMarket>>("global");
  }

  /** The Crypto Fear & Greed Index (0-100) from alternative.me. */
  fearAndGreed(): Promise<ApiResponse<FearAndGreed>> {
    return this.get<ApiResponse<FearAndGreed>>("fear-and-greed");
  }

  /** Up to 20 biggest winners and losers. `sort` is `1h`, `24h` (default) or `7d`. */
  movers(options: { sort?: "1h" | "24h" | "7d" } = {}): Promise<ApiResponse<Movers>> {
    return this.get<ApiResponse<Movers>>("movers", options);
  }

  /** Coins matching every given filter. Bounds are inclusive. */
  screener(filters: ScreenerFilters & { start?: number; limit?: number } = {}): Promise<ApiResponse<ScreenerRow[], JsonObject>> {
    return this.get<ApiResponse<ScreenerRow[], JsonObject>>("screener", {
      min_rsi: filters.minRsi,
      max_rsi: filters.maxRsi,
      min_volume: filters.minVolume,
      min_market_cap: filters.minMarketCap,
      category: filters.category,
      rating: filters.rating,
      sort: filters.sort,
      order: filters.order,
      start: filters.start ?? 0,
      limit: filters.limit ?? 20,
    });
  }

  /** Every coin matching the filters of `screener()`, fetching pages as needed. */
  iterScreener(filters: ScreenerFilters & { pageSize?: number } = {}): AsyncGenerator<ScreenerRow> {
    const { pageSize = 100, ...rest } = filters;
    return this.paginate((start) => this.screener({ ...rest, start, limit: pageSize }));
  }

  // ---------------------------------------------------------------- raw access

  /**
   * GET any v2 route and resolve to its JSON. `path` is relative to `/api/v2/`, such
   * as `coin/info`. Arrays are sent comma-separated and undefined or null values are
   * left out, so this also works for routes added after this release.
   */
  async get<T = ApiResponse>(path: string, params: Params = {}): Promise<T> {
    const text = await this.request(path, params);
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch (cause) {
      throw new CoinloreError(`The API returned invalid JSON for ${path}`, { cause });
    }
    if (data === null || typeof data !== "object" || Array.isArray(data)) {
      throw new CoinloreError(`The API returned unexpected JSON for ${path}`);
    }
    return data as T;
  }

  /**
   * GET a route as CSV text. Supported by `price`, `tickers`, `coin/ohlcv` and `coin/history`.
   *
   * @example
   * const csv = await client.getCsv("coin/ohlcv", { coin: 90, limit: 30 });
   */
  getCsv(path: string, params: Params = {}): Promise<string> {
    return this.request(path, { ...params, format: "csv" });
  }

  // ---------------------------------------------------------------- internals

  private async *paginate<T>(fetchPage: (start: number) => Promise<ApiResponse<T[], QuoteMeta | JsonObject>>) {
    let start: number | null = 0;
    while (start !== null) {
      const page: ApiResponse<T[], QuoteMeta | JsonObject> = await fetchPage(start);
      yield* page.data ?? [];
      const next = page.meta?.next_start;
      // Guard against a page that would not move forward.
      start = typeof next === "number" && next > start ? next : null;
    }
  }

  /** The full URL for a route and parameters. */
  url(path: string, params: Params = {}): string {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      const encoded = encodeParam(value);
      if (encoded !== undefined) query.append(key, encoded);
    }
    const search = query.toString().replace(/%2C/g, ",");
    return `${this.baseUrl}/api/v2/${path.replace(/^\/+|\/+$/g, "")}/${search ? `?${search}` : ""}`;
  }

  private headers(): Record<string, string> {
    // Browsers would send a CORS preflight for custom headers, which the API does not
    // answer, so only the safelisted Accept header is sent there.
    const headers: Record<string, string> = { Accept: "application/json, text/csv" };
    if (!isBrowser()) headers["User-Agent"] = this.userAgent;
    if (this.apiKey) headers["X-API-Key"] = this.apiKey;
    return headers;
  }

  private async request(path: string, params: Params): Promise<string> {
    const url = this.url(path, params);
    const headers = this.headers();
    for (let attempt = 0; ; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      let response: Response;
      let text: string;
      try {
        response = await this.fetchImpl(url, { method: "GET", headers, signal: controller.signal });
        text = await response.text();
      } catch (cause) {
        if (attempt < this.maxRetries && !isCertificateError(cause)) {
          await this.sleep(retryDelay(attempt, null));
          continue;
        }
        const reason = controller.signal.aborted ? `no response within ${this.timeout} ms` : describe(cause);
        throw new CoinloreConnectionError(`Could not reach ${this.baseUrl}: ${reason}`, { cause });
      } finally {
        clearTimeout(timer);
      }

      if (response.ok) return text;
      if (RETRY_STATUSES.has(response.status) && attempt < this.maxRetries) {
        await this.sleep(retryDelay(attempt, response.headers.get("Retry-After")));
        continue;
      }
      throw apiError(response.status, text);
    }
  }
}

function wrapped<T>(body: JsonObject): ApiResponse<T> {
  // /coin/technicals/ and /performance/ return their fields at the top level, unlike
  // every other v2 route. Wrap them so every method returns the same shape, and keep
  // working if the API starts wrapping them itself.
  return ("data" in body ? body : { data: body }) as ApiResponse<T>;
}

function encodeParam(value: ParamValue): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "number") return plainNumber(value);
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "string") return value;
  return value
    .map((item) => encodeParam(item))
    .filter((item): item is string => item !== undefined)
    .join(",");
}

function plainNumber(value: number): string {
  // The API accepts plain decimals only, so never send exponents such as 1e-7.
  if (!Number.isFinite(value)) throw new RangeError(`Cannot send ${value} to the API`);
  return value.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 20 });
}

function apiError(status: number, text: string): CoinloreError {
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    // Not JSON, such as a proxy error page; the status alone is enough.
  }
  const error = (body as { error?: { code?: unknown; message?: unknown } } | null)?.error;
  const code = typeof error?.code === "string" ? error.code : null;
  const message = typeof error?.message === "string" ? error.message : `HTTP ${status}`;
  return errorForStatus(status, code, message, body);
}

function isBrowser(): boolean {
  return typeof (globalThis as { document?: unknown }).document !== "undefined";
}

function isCertificateError(error: unknown): boolean {
  const code = (error as { cause?: { code?: unknown } })?.cause?.code;
  return typeof code === "string" && /CERT|SELF_SIGNED|UNABLE_TO_(GET|VERIFY)/.test(code);
}

function describe(error: unknown): string {
  const cause = (error as { cause?: { message?: unknown; code?: unknown } })?.cause;
  if (cause && typeof cause.message === "string") return cause.message;
  return error instanceof Error ? error.message : String(error);
}

function retryDelay(attempt: number, retryAfter: string | null): number {
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.min(30, Math.max(0, seconds)) * 1000;
  }
  return Math.min(8000, 500 * 2 ** attempt) * (0.5 + Math.random() / 2);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * A decimal string as a JavaScript number, or null. Numbers carry about 15-17
 * significant digits, so keep the string when exact values matter.
 */
export function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || typeof value === "boolean" || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
