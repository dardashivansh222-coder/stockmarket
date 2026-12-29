import { useMemo, useSyncExternalStore } from "react";
import { store } from "@/lib/tradingStore";
import { fetchNews, type NewsItem } from "@/lib/marketData";
import { formatINR, formatCompact } from "@/lib/market";
import type { Instrument } from "@/lib/types";
import { useEffect, useState } from "react";
import { TrendingUp, TrendingDown, Flame, LayoutGrid, RefreshCw, ArrowUpRight, ArrowDownRight, Wallet, PieChart } from "lucide-react";
import { RefreshButton } from "@/components/DataQualityBadge";

export function DashboardPage({ instruments, onRefresh }: { instruments: Instrument[]; onRefresh: () => void }) {
  useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => Date.now()
  );
  const [refreshing, setRefreshing] = useState(false);
  const [news, setNews] = useState<NewsItem[]>([]);

  useEffect(() => {
    fetchNews().then(setNews);
  }, []);

  const { gainers, losers, mostActive, sectors } = useMemo(() => {
    const withQuotes = instruments
      .filter((i) => !i.is_index)
      .map((i) => ({ inst: i, quote: store.getQuote(i.symbol) }))
      .filter((x) => x.quote?.changePercent != null);
    const sorted = [...withQuotes].sort((a, b) => (b.quote!.changePercent ?? 0) - (a.quote!.changePercent ?? 0));
    const active = [...withQuotes].sort((a, b) => (b.quote!.volume ?? 0) - (a.quote!.volume ?? 0));
    const sectorMap = new Map<string, { change: number; count: number }>();
    withQuotes.forEach(({ inst, quote }) => {
      const sector = inst.sector ?? "Other";
      const s = sectorMap.get(sector) ?? { change: 0, count: 0 };
      s.change += quote!.changePercent ?? 0;
      s.count += 1;
      sectorMap.set(sector, s);
    });
    const sectors = [...sectorMap.entries()]
      .map(([name, v]) => ({ name, avg: v.change / v.count, count: v.count }))
      .sort((a, b) => b.avg - a.avg);
    return {
      gainers: sorted.slice(0, 5),
      losers: sorted.slice(-5).reverse(),
      mostActive: active.slice(0, 5),
      sectors,
    };
  }, [instruments, store.quotes]);

  const nifty = store.getQuote("NIFTY50");
  const sensex = store.getQuote("SENSEX");
  const bankNifty = store.getQuote("BANKNIFTY");

  const invested = store.getInvestedValue();
  const totalValue = store.getTotalPortfolioValue();
  const unrealized = store.getUnrealizedPnl();
  const realized = store.getTotalRealizedPnl();
  const dailyPnl = store.getDailyPnl();

  const refresh = async () => {
    setRefreshing(true);
    onRefresh();
    setTimeout(() => setRefreshing(false), 1500);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Market Overview</h1>
        <RefreshButton onClick={refresh} loading={refreshing} />
      </div>

      {/* Indices */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { inst: nifty, name: "NIFTY 50", yahoo: "NIFTY50" },
          { inst: sensex, name: "SENSEX", yahoo: "SENSEX" },
          { inst: bankNifty, name: "BANK NIFTY", yahoo: "BANKNIFTY" },
        ].map(({ inst, name }) => (
          <div key={name} className="card p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">{name}</div>
            {inst?.price ? (
              <>
                <div className="text-2xl font-bold font-mono mt-1">{formatINR(inst.price)}</div>
                <div className={`flex items-center gap-1 text-sm font-medium ${inst.change! >= 0 ? "text-gain" : "text-loss"}`}>
                  {inst.change! >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                  {inst.change!.toFixed(2)} ({inst.changePercent!.toFixed(2)}%)
                </div>
              </>
            ) : (
              <div className="text-sm text-slate-400 mt-2">Data unavailable</div>
            )}
          </div>
        ))}
      </div>

      {/* Portfolio summary strip */}
      <div className="card p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-accent-primary" />
            <h2 className="font-semibold text-sm">Your Portfolio</h2>
          </div>
          <span className="text-xs text-slate-400">Virtual money</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: "Total Value", value: formatINR(totalValue) },
            { label: "Available Cash", value: formatINR(store.account?.cash_balance ?? 0) },
            { label: "Invested Value", value: formatINR(invested) },
            { label: "Unrealized P&L", value: formatINR(unrealized), color: unrealized >= 0 ? "text-gain" : "text-loss" },
            { label: "Realized P&L", value: formatINR(realized), color: realized >= 0 ? "text-gain" : "text-loss" },
          ].map((item) => (
            <div key={item.label}>
              <div className="text-xs text-slate-500 dark:text-slate-400">{item.label}</div>
              <div className={`font-mono font-semibold mt-0.5 ${item.color ?? ""}`}>{item.value}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 pt-3 border-t border-border-light dark:border-border-dark flex items-center gap-2 text-xs">
          <span className="text-slate-500">Today's P&L:</span>
          <span className={`font-mono font-medium ${dailyPnl >= 0 ? "text-gain" : "text-loss"}`}>{formatINR(dailyPnl)}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <MoversCard title="Top Gainers" icon={TrendingUp} iconClass="text-gain" rows={gainers} />
        <MoversCard title="Top Losers" icon={TrendingDown} iconClass="text-loss" rows={losers} />
        <MoversCard title="Most Active" icon={Flame} iconClass="text-accent-warning" rows={mostActive} showVolume />
        <div className="card p-4">
          <div className="flex items-center gap-2 mb-3">
            <PieChart className="w-4 h-4 text-accent-primary" />
            <h2 className="font-semibold text-sm">Sector Performance</h2>
          </div>
          <div className="space-y-1.5">
            {sectors.slice(0, 7).map((s) => (
              <div key={s.name} className="flex items-center gap-2">
                <span className="text-xs w-28 truncate">{s.name}</span>
                <div className="flex-1 h-2 bg-panel-light dark:bg-surface-dark rounded overflow-hidden">
                  <div
                    className={`h-full ${s.avg >= 0 ? "bg-gain" : "bg-loss"}`}
                    style={{ width: `${Math.min(Math.abs(s.avg) * 10, 100)}%` }}
                  />
                </div>
                <span className={`text-xs font-mono w-14 text-right ${s.avg >= 0 ? "text-gain" : "text-loss"}`}>
                  {s.avg >= 0 ? "+" : ""}{s.avg.toFixed(2)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* News */}
      <div className="card p-4">
        <div className="flex items-center gap-2 mb-3">
          <LayoutGrid className="w-4 h-4 text-accent-primary" />
          <h2 className="font-semibold text-sm">Market News</h2>
        </div>
        {news.length === 0 ? (
          <p className="text-sm text-slate-400">News feed unavailable right now.</p>
        ) : (
          <div className="space-y-2">
            {news.slice(0, 6).map((n, i) => (
              <a key={i} href={n.link} target="_blank" rel="noreferrer" className="block px-3 py-2 rounded hover:bg-panel-light dark:hover:bg-panel-dark">
                <div className="text-sm font-medium">{n.title}</div>
                <div className="text-xs text-slate-400 mt-0.5">{n.publisher} {n.publishedAt ? `- ${new Date(n.publishedAt).toLocaleString("en-IN")}` : ""}</div>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MoversCard({
  title, icon: Icon, iconClass, rows, showVolume,
}: {
  title: string;
  icon: typeof TrendingUp;
  iconClass: string;
  rows: Array<{ inst: Instrument; quote: ReturnType<typeof store.getQuote> }>;
  showVolume?: boolean;
}) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 mb-3">
        <Icon className={`w-4 h-4 ${iconClass}`} />
        <h2 className="font-semibold text-sm">{title}</h2>
      </div>
      <div className="space-y-1">
        {rows.length === 0 && <p className="text-sm text-slate-400">Waiting for price data...</p>}
        {rows.map(({ inst, quote }) => (
          <div key={inst.symbol} className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-panel-light dark:hover:bg-panel-dark">
            <div className="min-w-0">
              <div className="text-sm font-medium">{inst.symbol}</div>
              <div className="text-xs text-slate-400 truncate">{inst.name}</div>
            </div>
            <div className="text-right shrink-0 ml-2">
              <div className="text-sm font-mono">{quote?.price ? formatINR(quote.price) : "-"}</div>
              <div className={`text-xs font-mono ${(quote?.changePercent ?? 0) >= 0 ? "text-gain" : "text-loss"}`}>
                {quote?.changePercent != null ? `${quote.changePercent >= 0 ? "+" : ""}${quote.changePercent.toFixed(2)}%` : "-"}
                {showVolume && quote?.volume ? ` - Vol ${formatCompact(quote.volume)}` : ""}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
