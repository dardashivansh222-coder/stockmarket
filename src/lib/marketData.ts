import type { Candle, Instrument, Quote } from "./types";

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, "");
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const FUNCTION_URL = SUPABASE_URL ? `${SUPABASE_URL}/functions/v1/market-data` : null;

export type DataQuality = "LIVE" | "DELAYED" | "HISTORICAL" | "UNAVAILABLE";

export interface MarketDataStatus {
  quality: DataQuality;
  lastUpdate: number | null;
  message: string;
}

let cachedStatus: MarketDataStatus = {
  quality: "UNAVAILABLE",
  lastUpdate: null,
  message: "Market data has not been checked yet",
};

const listeners = new Set<(status: MarketDataStatus) => void>();

export function onStatusChange(listener: (status: MarketDataStatus) => void) {
  listeners.add(listener);
  listener(cachedStatus);
  return () => listeners.delete(listener);
}

function setStatus(quality: DataQuality, message: string) {
  cachedStatus = { quality, lastUpdate: Date.now(), message };
  listeners.forEach((listener) => listener(cachedStatus));
}

export function getStatus() {
  return cachedStatus;
}

async function callFunction(route: string, params: Record<string, string>): Promise<unknown> {
  if (!FUNCTION_URL || !SUPABASE_ANON_KEY) {
    throw new Error("Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
  }

  const url = new URL(`${FUNCTION_URL}/${route}`);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      apikey: SUPABASE_ANON_KEY,
      Accept: "application/json",
    },
  });

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const errorMessage =
      body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : `Market-data request failed (${response.status})`;
    throw new Error(errorMessage);
  }
  return body;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asArray(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    : [];
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function emptyQuote(instrument: Instrument): Quote {
  return {
    symbol: instrument.symbol,
    yahooSymbol: instrument.yahoo_suffix,
    price: null,
    previousClose: null,
    change: null,
    changePercent: null,
    open: null,
    high: null,
    low: null,
    volume: null,
    marketState: null,
    updatedAt: Date.now(),
  };
}

function unwrapYahooPayload(response: unknown): Record<string, unknown> {
  const outer = asRecord(response);
  // The Edge Function returns { source, data } for Yahoo quote/search/news routes.
  // Accept both wrapped and unwrapped responses to remain backward compatible.
  return asRecord(outer.data ?? response);
}

export async function fetchQuotes(instruments: Instrument[]): Promise<Map<string, Quote>> {
  const quotes = new Map<string, Quote>();
  if (instruments.length === 0) return quotes;

  const uniqueSymbols = [...new Set(instruments.map((instrument) => instrument.yahoo_suffix).filter(Boolean))];
  try {
    const response = await callFunction("quote", { symbols: uniqueSymbols.join(",") });
    const payload = unwrapYahooPayload(response);
    const quoteResponse = asRecord(payload.quoteResponse);
    const results = asArray(quoteResponse.result);
    const byYahooSymbol = new Map<string, Record<string, unknown>>();
    results.forEach((result) => {
      if (typeof result.symbol === "string") byYahooSymbol.set(result.symbol, result);
    });

    let receivedPrice = false;
    instruments.forEach((instrument) => {
      const result = byYahooSymbol.get(instrument.yahoo_suffix);
      if (!result) {
        quotes.set(instrument.symbol, emptyQuote(instrument));
        return;
      }

      const price = toNumber(result.regularMarketPrice);
      if (price !== null) receivedPrice = true;
      const providerTime = toNumber(result.regularMarketTime);

      quotes.set(instrument.symbol, {
        symbol: instrument.symbol,
        yahooSymbol: instrument.yahoo_suffix,
        price,
        previousClose: toNumber(result.previousClose ?? result.chartPreviousClose),
        change: toNumber(result.regularMarketChange),
        changePercent: toNumber(result.regularMarketChangePercent),
        open: toNumber(result.regularMarketOpen),
        high: toNumber(result.regularMarketDayHigh),
        low: toNumber(result.regularMarketDayLow),
        volume: toNumber(result.regularMarketVolume),
        marketState: typeof result.marketState === "string" ? result.marketState : null,
        updatedAt: providerTime !== null ? providerTime * 1000 : Date.now(),
      });
    });

    setStatus(
      receivedPrice ? "DELAYED" : "UNAVAILABLE",
      receivedPrice
        ? "Yahoo Finance quotes received. Treat as delayed/indicative data; this is not a guaranteed real-time NSE/BSE feed."
        : "The provider responded but returned no usable prices. Check symbols and provider availability.",
    );
  } catch (error) {
    instruments.forEach((instrument) => quotes.set(instrument.symbol, emptyQuote(instrument)));
    const message = error instanceof Error ? error.message : "Unknown market-data error";
    setStatus("UNAVAILABLE", `Market data unavailable: ${message}`);
  }

  return quotes;
}

export async function fetchCandles(
  yahooSymbol: string,
  range: string,
  interval: string,
): Promise<Candle[]> {
  const response = asRecord(await callFunction("chart", { symbol: yahooSymbol, range, interval }));
  // The Edge Function already converts Yahoo's chart response to { candles }.
  const candles = asArray(response.candles);
  const parsed = candles
    .map((candle) => ({
      time: toNumber(candle.time),
      open: toNumber(candle.open),
      high: toNumber(candle.high),
      low: toNumber(candle.low),
      close: toNumber(candle.close),
      volume: toNumber(candle.volume) ?? 0,
    }))
    .filter(
      (candle): candle is Candle =>
        candle.time !== null &&
        candle.open !== null &&
        candle.high !== null &&
        candle.low !== null &&
        candle.close !== null,
    );

  setStatus("HISTORICAL", "Historical candles received from Yahoo Finance.");
  return parsed;
}

export async function searchYahoo(query: string): Promise<Instrument[]> {
  const trimmedQuery = query.trim();
  if (!trimmedQuery) return [];

  try {
    const response = await callFunction("search", { q: trimmedQuery });
    const payload = unwrapYahooPayload(response);
    return asArray(payload.quotes)
      .filter((quote) => typeof quote.symbol === "string")
      .map((quote) => {
        const yahooSymbol = String(quote.symbol);
        return {
          symbol: yahooSymbol.replace(/\.(NS|BO)$/, "").replace(/^%5E|^\^/, ""),
          name: String(quote.shortname ?? quote.longname ?? yahooSymbol),
          exchange: yahooSymbol.endsWith(".BO") ? "BSE" : String(quote.exchDisp ?? "NSE"),
          sector: typeof quote.sector === "string" ? quote.sector : null,
          is_index: String(quote.quoteType ?? "").toUpperCase().includes("INDEX"),
          is_etf: String(quote.quoteType ?? "").toUpperCase() === "ETF",
          market_cap_category: null,
          yahoo_suffix: yahooSymbol,
        };
      });
  } catch (error) {
    console.error("Stock search failed:", error);
    return [];
  }
}

export interface NewsItem {
  title: string;
  publisher: string;
  link: string;
  publishedAt: number;
}

export async function fetchNews(query = "indian stock market"): Promise<NewsItem[]> {
  try {
    const response = await callFunction("news", { q: query });
    const payload = unwrapYahooPayload(response);
    return asArray(payload.news).map((item) => ({
      title: String(item.title ?? ""),
      publisher: String(item.publisher ?? item.publisherName ?? ""),
      link: String(item.link ?? asRecord(item.canonicalUrl).url ?? ""),
      publishedAt: (toNumber(item.providerPublishTime) ?? 0) * 1000,
    })).filter((item) => item.title.length > 0);
  } catch (error) {
    console.error("Market news request failed:", error);
    return [];
  }
}
