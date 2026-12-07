/**
 * Response types. Prices, market caps, volumes, supplies and percentage changes are
 * decimal strings, exactly as the API reports them, or null when unavailable.
 * Counts, ranks, scores and analytics are numbers.
 */

/** A decimal string such as "48277.551052632", or null. */
export type Decimal = string | null;

// Response shapes can gain fields over time, so objects stay open for extra keys.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type JsonObject = Record<string, any>;

export interface ApiResponse<TData = JsonObject, TMeta = JsonObject> {
  data: TData;
  meta?: TMeta;
  [key: string]: unknown;
}

export interface Quote {
  id: string;
  symbol: string;
  name: string;
  nameid: string;
  rank: number | null;
  price_usd: Decimal;
  price_btc: Decimal;
  percent_change_1h: Decimal;
  percent_change_24h: Decimal;
  percent_change_7d: Decimal;
  market_cap_usd: Decimal;
  volume_24h_usd: Decimal;
  circulating_supply: Decimal;
  total_supply: Decimal;
  max_supply: Decimal;
  /** Present when a `currency` is requested. */
  price?: Decimal;
  market_cap?: Decimal;
  volume_24h?: Decimal;
  /** Present when `currencies` are requested, keyed by uppercase code. */
  prices?: Record<string, Decimal>;
  [key: string]: unknown;
}

export interface QuoteMeta {
  synced_at: string | null;
  next_start?: number | null;
  currency?: string;
  rate_per_usd?: string;
  [key: string]: unknown;
}

export interface PriceEntry {
  id: string;
  symbol: string;
  name: string;
  nameid: string;
  prices: Record<string, Decimal>;
  market_cap?: Record<string, Decimal>;
  volume_24h?: Record<string, Decimal>;
  percent_change_24h?: Decimal;
  [key: string]: unknown;
}

export interface PriceMeta {
  synced_at: string | null;
  vs: string[];
  not_found: string[];
  [key: string]: unknown;
}

export interface SearchResult {
  id: string;
  symbol: string;
  name: string;
  nameid: string;
  rank: number | null;
  logo: string | null;
  type: string;
  price_usd?: Decimal;
  percent_change_24h?: Decimal;
  updated_at?: number | null;
  contracts?: Contract[];
  [key: string]: unknown;
}

export interface Contract {
  chain: string;
  address: string;
}

export interface Candle {
  time: string;
  open: Decimal;
  high: Decimal;
  low: Decimal;
  close: Decimal;
  volume: Decimal;
}

export interface PricePoint {
  time: string;
  price: Decimal;
}

export interface Market {
  name: string | null;
  base: string | null;
  quote: string | null;
  price: Decimal;
  price_usd: Decimal;
  volume: Decimal;
  volume_usd: Decimal;
  time: string | null;
  [key: string]: unknown;
}

export type TechnicalRating = "strong_buy" | "buy" | "neutral" | "sell" | "strong_sell";

export interface Technicals {
  id: string;
  interval: string;
  rating: TechnicalRating;
  signals: { bullish: number; neutral: number; bearish: number };
  indicators: Record<string, number | null>;
  updated_at: number;
  [key: string]: unknown;
}

export interface Forecast {
  coin_id: string;
  symbol: string | null;
  currency: string;
  short_term: {
    tomorrow: Decimal;
    "7d": Decimal;
    "7d_range": { low: Decimal; high: Decimal } | null;
  } | null;
  long_term: Record<string, string> | null;
}

export interface ForecastMeta {
  model_version: string;
  generated_at: string | null;
  disclaimer: string;
  source_url: string | null;
}

export interface Liquidity {
  coin_id: string;
  symbol: string | null;
  liquidity: {
    rating: "high" | "medium" | "low" | "very_low" | "none";
    active_exchanges: number;
    active_pairs: number;
  };
  data_quality: {
    status: "normal" | "warning" | "stale" | "no_data";
    is_stale: boolean;
  };
}

export interface LiquidityMeta {
  data_as_of: string | null;
  source_url: string | null;
}

export interface Performance {
  id: string;
  returns: Record<"7d" | "30d" | "90d" | "1y" | "ytd", number | null>;
  ath_drawdown_pct: number | null;
  volatility_30d_annualized_pct: number | null;
  [key: string]: unknown;
}

export interface Conversion {
  from: JsonObject;
  to: JsonObject;
  amount: string;
  converted_amount: Decimal;
  rate: Decimal;
}

export interface Currency {
  code: string;
  rate_per_usd: string;
}

export interface Sector {
  id: string;
  name: string;
  coins: number;
  market_cap: number | null;
  volume_24h: number | null;
  change_24h: number | null;
}

export interface Exchange {
  id: string;
  name: string;
  name_id: string;
  volume_usd: Decimal;
  active_pairs: number;
  url: string;
  country: string;
  [key: string]: unknown;
}

export interface FearAndGreed {
  value: number;
  classification: "Extreme Fear" | "Fear" | "Neutral" | "Greed" | "Extreme Greed";
  observed_at: string | null;
}

export interface GlobalMarket {
  coins_count: number;
  active_markets: number;
  total_mcap: Decimal;
  total_volume: Decimal;
  btc_d: Decimal;
  eth_d: Decimal;
  mcap_change: Decimal;
  volume_change: Decimal;
  [key: string]: unknown;
}

export interface Movers {
  winners: Quote[];
  losers: Quote[];
}

export interface ScreenerRow extends Quote {
  sector_ids: string[];
  rsi_14: number | null;
  rating: TechnicalRating | null;
  volume_change_24h: Decimal;
}
