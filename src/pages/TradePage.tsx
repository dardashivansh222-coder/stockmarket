import { useSyncExternalStore, useEffect, useState } from "react";
import { store } from "@/lib/tradingStore";
import { supabase } from "@/lib/supabase";
import { TradePanel } from "@/components/TradePanel";
import { PriceChart } from "@/components/PriceChart";
import { formatINR, formatNumber, formatCompact } from "@/lib/market";
import type { Instrument } from "@/lib/types";
import { Plus, Trash2 } from "lucide-react";

export function TradePage({ instruments }: { instruments: Instrument[] }) {
  useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => Date.now()
  );
  const [symbol, setSymbol] = useState("RELIANCE");
  const [watchlistItems, setWatchlistItems] = useState<string[]>([]);
  const [addToWatch, setAddToWatch] = useState("");

  useEffect(() => {
    const handler = (e: Event) => setSymbol((e as CustomEvent<string>).detail);
    window.addEventListener("trade-symbol", handler);
    return () => window.removeEventListener("trade-symbol", handler);
  }, []);

  useEffect(() => {
    void (async () => {
      const { data: wl } = await supabase.from("watchlists").select("id").limit(1).maybeSingle();
      if (!wl) return;
      const { data: items } = await supabase.from("watchlist_items").select("symbol").eq("watchlist_id", wl.id);
      setWatchlistItems((items ?? []).map((i: { symbol: string }) => i.symbol));
    })();
  }, []);

  const inst = instruments.find((i) => i.symbol === symbol);
  const quote = store.getQuote(symbol);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4">
      <div className="space-y-4 min-w-0">
        <div className="card p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold">{symbol}</h1>
                {inst?.exchange && <span className="badge bg-panel-light dark:bg-panel-dark text-xs">{inst.exchange}</span>}
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400">{inst?.name ?? "Search for a stock using the search bar"}</p>
            </div>
            <div className="text-right">
              {quote?.price ? (
                <>
                  <div className="text-3xl font-bold font-mono">{formatINR(quote.price)}</div>
                  <div className={`text-sm font-medium ${quote.change! >= 0 ? "text-gain" : "text-loss"}`}>
                    {quote.change! >= 0 ? "+" : ""}{quote.change!.toFixed(2)} ({quote.changePercent!.toFixed(2)}%)
                  </div>
                </>
              ) : (
                <div className="text-sm text-slate-400">Price data unavailable</div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-4 pt-3 border-t border-border-light dark:border-border-dark">
            {[
              ["Open", quote?.open], ["High", quote?.high], ["Low", quote?.low],
              ["Prev Close", quote?.previousClose],
              ["Volume", quote?.volume != null ? formatCompact(quote.volume) : null],
            ].map(([label, val]) => (
              <div key={label as string}>
                <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
                <div className="text-sm font-mono mt-0.5">{val != null ? formatNumber(Number(val)) : "-"}</div>
              </div>
            ))}
          </div>
        </div>

        {inst && <PriceChart yahooSymbol={inst.yahoo_suffix} height={420} />}

        <MarketDepth symbol={symbol} />
      </div>

      <div className="space-y-4">
        <TradePanel symbol={symbol} exchange={inst?.exchange ?? "NSE"} />

        {/* Quick watch strip */}
        <div className="card p-3">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Quick Watch</h3>
          </div>
          <div className="space-y-0.5">
            {watchlistItems.slice(0, 8).map((sym) => {
              const q = store.getQuote(sym);
              return (
                <button
                  key={sym}
                  onClick={() => setSymbol(sym)}
                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-sm transition-colors ${symbol === sym ? "bg-accent-primary/10" : "hover:bg-panel-light dark:hover:bg-panel-dark"}`}
                >
                  <span className="font-medium">{sym}</span>
                  <span className={`font-mono text-xs ${(q?.changePercent ?? 0) >= 0 ? "text-gain" : "text-loss"}`}>
                    {q?.price ? formatINR(q.price) : "-"}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex gap-1 mt-2">
            <input
              className="input text-xs py-1"
              placeholder="Add symbol..."
              value={addToWatch}
              onChange={(e) => setAddToWatch(e.target.value.toUpperCase())}
            />
            <button
              className="btn-secondary px-2 py-1"
              onClick={async () => {
                if (!addToWatch.trim()) return;
                const { data: wl } = await supabase.from("watchlists").select("id").limit(1).maybeSingle();
                if (!wl) return;
                await supabase.from("watchlist_items").insert({ watchlist_id: wl.id, symbol: addToWatch.trim(), exchange: "NSE" });
                setWatchlistItems((prev) => [...prev, addToWatch.trim()]);
                setAddToWatch("");
              }}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function MarketDepth({ symbol }: { symbol: string }) {
  const quote = store.getQuote(symbol);
  const price = quote?.price ?? 0;
  const spread = price * 0.0005; // ~5 paise
  // Simulated depth - clearly labelled. Real depth requires NSE/BSE licensed feed.
  const rows = Array.from({ length: 5 }, (_, i) => ({
    bid: price - spread * (i + 1),
    ask: price + spread * (i + 1),
    bidQty: Math.floor(1000 / (i + 1) + Math.random() * 500),
    askQty: Math.floor(1000 / (i + 1) + Math.random() * 500),
  }));

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold text-sm">Market Depth</h2>
        <span className="badge bg-accent-warning/10 text-accent-warning text-[10px]">SIMULATED DEPTH</span>
      </div>
      <p className="text-[10px] text-slate-400 mb-2">
        Real order-book depth requires a licensed NSE/BSE data feed. This depth is generated from the last traded price and is for learning only.
      </p>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="table-header mb-1">Bid</div>
          {rows.map((r, i) => (
            <div key={i} className="flex justify-between text-xs py-1 border-b border-border-light dark:border-border-dark">
              <span className="font-mono text-gain">{r.bid.toFixed(2)}</span>
              <span className="font-mono text-slate-400">{r.bidQty}</span>
            </div>
          ))}
        </div>
        <div>
          <div className="table-header mb-1">Ask</div>
          {rows.map((r, i) => (
            <div key={i} className="flex justify-between text-xs py-1 border-b border-border-light dark:border-border-dark">
              <span className="font-mono text-loss">{r.ask.toFixed(2)}</span>
              <span className="font-mono text-slate-400">{r.askQty}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
