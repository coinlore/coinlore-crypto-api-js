/** Base class for every error this package throws. */
export class CoinloreError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** The API could not be reached, or it did not answer in time. */
export class CoinloreConnectionError extends CoinloreError {}

/**
 * The API answered with an error status. `code` is the API's error code, such as
 * `coin_not_found`, or `null` when the response had no error body.
 */
export class APIError extends CoinloreError {
  readonly status: number;
  readonly code: string | null;
  readonly body: unknown;

  constructor(status: number, code: string | null, message: string, body?: unknown) {
    super(code ? `${status} ${code}: ${message}` : `${status}: ${message}`);
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** HTTP 400: a parameter was missing or invalid. */
export class InvalidParameterError extends APIError {}

/**
 * HTTP 404: the coin, exchange or sector does not exist, or it has no data for this
 * request (`technicals_not_available`, `forecast_not_available`,
 * `price_not_available`). Check `code` to tell them apart.
 */
export class NotFoundError extends APIError {}

/** HTTP 429: too many requests. */
export class RateLimitError extends APIError {}

/** HTTP 5xx: the API failed to answer the request. */
export class ServerError extends APIError {}

/** HTTP 503: the data behind the request is temporarily unavailable. */
export class DataUnavailableError extends ServerError {}

export function errorForStatus(status: number, code: string | null, message: string, body?: unknown): APIError {
  if (status === 400) return new InvalidParameterError(status, code, message, body);
  if (status === 404) return new NotFoundError(status, code, message, body);
  if (status === 429) return new RateLimitError(status, code, message, body);
  if (status === 503) return new DataUnavailableError(status, code, message, body);
  if (status >= 500) return new ServerError(status, code, message, body);
  return new APIError(status, code, message, body);
}
