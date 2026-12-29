const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const YF_HOSTS = ["https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function yfFetch(path: string): Promise<unknown> {
  let lastErr = "";
  for (const host of YF_HOSTS) {
    try {
      const res = await fetch(host + path, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
          Accept: "application/json",
        },
      });
      if (!res.ok) {
        lastErr = `HTTP ${res.status}`;
        continue;
      }
      return await res.json();
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
    }
  }
  throw new Error(`Yahoo Finance unavailable: ${lastErr}`);
}

interface YfChartResponse {
  chart: {
    result?: Array<{
      meta: Record<string, unknown>;
      timestamp?: number[];
      indicators: {
        quote?: Array<{
          open?: (number | null)[];
          high?: (number | null)[];
          low?: (number | null)[];
          close?: (number | null)[];
          volume?: (number | null)[];
        }>;
      };
    }>;
    error?: { code: string; description: string } | null;
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const route = url.pathname.replace(/^\/market-data/, "").replace(/^\//, "");
    const symbols = url.searchParams.get("symbols") ?? "";
    const symbol = url.searchParams.get("symbol") ?? "";

    if (route === "quote") {
      if (!symbols) return json({ error: "symbols query param required" }, 400);
      const data = await yfFetch(`/v7/finance/quote?symbols=${encodeURIComponent(symbols)}&fields=regularMarketPrice,previousClose,regularMarketChange,regularMarketChangePercent,regularMarketDayHigh,regularMarketDayLow,regularMarketOpen,regularMarketVolume,shortName,longName,marketState,regularMarketTime,currency,exchangeName`);
      return json({ source: "yahoo-finance", data });
    }

    if (route === "chart") {
      if (!symbol) return json({ error: "symbol query param required" }, 400);
      const range = url.searchParams.get("range") ?? "1mo";
      const interval = url.searchParams.get("interval") ?? "1d";
      const data = (await yfFetch(`/v8/finance/chart/${encodeURIComponent(symbol)}?range=${encodeURIComponent(range)}&interval=${encodeURIComponent(interval)}&includePrePost=false`)) as YfChartResponse;
      const r = data.chart.result?.[0];
      if (!r) return json({ source: "yahoo-finance", error: data.chart.error?.description ?? "No data for this symbol" }, 404);
      const q = r.indicators.quote?.[0];
      const candles = (r.timestamp ?? [])
        .map((t, i) => ({
          time: t,
          open: q?.open?.[i] ?? null,
          high: q?.high?.[i] ?? null,
          low: q?.low?.[i] ?? null,
          close: q?.close?.[i] ?? null,
          volume: q?.volume?.[i] ?? null,
        }))
        .filter((c) => c.close != null && c.open != null && c.high != null && c.low != null);
      return json({ source: "yahoo-finance", meta: r.meta, candles });
    }

    if (route === "search") {
      const q = url.searchParams.get("q") ?? "";
      if (!q) return json({ quotes: [] });
      const data = await yfFetch(`/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=20&newsCount=0&lang=en-IN&region=IN`);
      return json({ source: "yahoo-finance", data });
    }

    if (route === "news") {
      const q = url.searchParams.get("q") || "indian stock market";
      const data = await yfFetch(`/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=0&newsCount=15&lang=en-IN&region=IN`);
      return json({ source: "yahoo-finance", data });
    }

    return json({ error: "Unknown route. Use /quote, /chart, /search, /news" }, 404);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Market data unavailable" }, 502);
  }
});
