import { supabase } from "./supabase";
import type { Candle, Instrument, Quote } from "./types";

const FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/market-data`;

export type DataQuality = "LIVE" | "DELAYED" | "HISTORICAL" | "UNAVAILABLE";

interface MarketDataStatus {
  quality: DataQuality;
  lastUpdate: number | null;
  message: string;
}

let cachedStatus: MarketDataStatus = { quality: "UNAVAILABLE", lastUpdate: null, message: "Not yet connected" };
const listeners = new Set<(s: MarketDataStatus) => void>();

export function onStatusChange(fn: (s: MarketDataStatus) => void) {
  listeners.add(fn);
  fn(cachedStatus);
  return () => listeners.delete(fn);
}

function setStatus(quality: DataQuality, message: string) {
  cachedStatus = { quality, lastUpdate: Date.now(), message };
  listeners.forEach((fn) => fn(cachedStatus));
}

export function getStatus() {
  return cachedStatus;
}

async function callFunction(route: string, params: Record<string, string>): Promise<unknown> {
  const url = new URL(`${FUNCTION_URL}/${route}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}` },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: `Request failed (${res.status})` }));
    throw new Error((body as { error?: string }).error ?? `Request failed (${res.status})`);
  }
  return res.json();
}

interface YfQuoteResponse {
  quoteResponse?: { result?: Array<Record<string, unknown>> };
}

function toNumber(v: unknown): number | null {
  return typeof v === "number" ? v : null;
}

export async function fetchQuotes(instruments: Instrument[]): Promise<Map<string, Quote>> {
  if (instruments.length === 0) return new Map();
  const yahooSymbols = [...new Set(instruments.map((i) => i.yahoo_suffix))];
  const quotes = new Map<string, Quote>();
  try {
    const data = await callFunction("quote", { symbols: yahooSymbols.join(",") }) as YfQuoteResponse;
    const results = data.quoteResponse?.result ?? [];
    const byYahoo = new Map<string, Record<string, unknown>>();
    results.forEach((r) => byYahoo.set(String(r.symbol), r));
    let anyPrice = false;
    instruments.forEach((inst) => {
      const r = byYahoo.get(inst.yahoo_suffix);
      if (!r) {
        quotes.set(inst.symbol, {
          symbol: inst.symbol,
          yahooSymbol: inst.yahoo_suffix,
          price: null, previousClose: null, change: null, changePercent: null,
          open: null, high: null, low: null, volume: null,
          marketState: null, updatedAt: Date.now(),
        });
        return;
      }
      const price = toNumber(r.regularMarketPrice);
      if (price != null) anyPrice = true;
      quotes.set(inst.symbol, {
        symbol: inst.symbol,
        yahooSymbol: inst.yahoo_suffix,
        price,
        previousClose: toNumber(r.previousClose ?? r.chartPreviousClose),
        change: toNumber(r.regularMarketChange),
        changePercent: toNumber(r.regularMarketChangePercent),
        open: toNumber(r.regularMarketOpen),
        high: toNumber(r.regularMarketDayHigh),
        low: toNumber(r.regularMarketDayLow),
        volume: toNumber(r.regularMarketVolume),
        marketState: (r.marketState as string) ?? null,
        updatedAt: Date.now(),
      });
    });
    if (anyPrice) {
      setStatus("DELAYED", "Live NSE/BSE prices via Yahoo Finance (may be delayed up to 15 min during market hours)");
    } else {
      setStatus("UNAVAILABLE", "Connected but no price data returned — showing fallback");
    }
  } catch {
    setStatus("UNAVAILABLE", "Market data connection failed — showing fallback prices");
  }
  return quotes;
}

export async function fetchCandles(
  yahooSymbol: string,
  range: string,
  interval: string
): Promise<Candle[]> {
  const data = await callFunction("chart", { symbol: yahooSymbol, range, interval }) as {
    candles?: Candle[];
  };
  return (data.candles ?? []).map((c) => ({
    ...c,
    time: c.time,
    open: Number(c.open),
    high: Number(c.high),
    low: Number(c.low),
    close: Number(c.close),
    volume: Number(c.volume ?? 0),
  }));
}

interface YfSearchResponse {
  quotes?: Array<Record<string, unknown>>;
}

export async function searchYahoo(query: string): Promise<Instrument[]> {
  try {
    const data = await callFunction("search", { q: query }) as YfSearchResponse;
    return (data.quotes ?? [])
      .filter((q) => typeof q.symbol === "string")
      .map((q) => ({
        symbol: String(q.symbol).replace(/\.(NS|BO)$/, "").replace("%5E", "").replace("^", ""),
        name: String(q.shortname ?? q.longname ?? "Unknown"),
        exchange: String(q.symbol).endsWith(".BO") ? "BSE" : String(q.exchDisp ?? "NSE"),
        sector: String(q.sector ?? "") || null,
        is_index: String(q.quoteType ?? "").includes("INDEX"),
        is_etf: String(q.quoteType ?? "") === "ETF",
        market_cap_category: null,
        yahoo_suffix: String(q.symbol),
      }));
  } catch {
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
    const data = await callFunction("news", { q: query }) as { news?: Array<Record<string, unknown>> };
    return (data.news ?? []).map((n) => ({
      title: String(n.title ?? ""),
      publisher: String(n.publisher ?? ""),
      link: String(n.link ?? ""),
      publishedAt: Number(n.providerPublishTime ?? 0) * 1000,
    }));
  } catch {
    return [];
  }
}
