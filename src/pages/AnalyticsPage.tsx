import { useSyncExternalStore, useMemo } from "react";
import { store } from "@/lib/tradingStore";
import { formatINR } from "@/lib/market";
import { TrendingUp, TrendingDown, Percent, Activity } from "lucide-react";

export function AnalyticsPage() {
  useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => Date.now()
  );

  const executed = store.orders.filter((o) => o.status === "EXECUTED");
  const sells = executed.filter((o) => o.side === "SELL");
  const wins = sells.filter((o) => (o.realized_pnl ?? 0) > 0);
  const losses = sells.filter((o) => (o.realized_pnl ?? 0) <= 0);

  const equity = store.getTotalPortfolioValue();
  const starting = store.account?.starting_capital ?? 100000;
  const totalReturn = ((equity - starting) / starting) * 100;

  // Daily turnover from transactions grouped by day
  const dailyPnl = useMemo(() => {
    const map = new Map<string, number>();
    store.transactions.forEach((t) => {
      if (t.type === "BUY" || t.type === "SELL") {
        const day = t.created_at.slice(0, 10);
        map.set(day, (map.get(day) ?? 0) + Math.abs(t.amount));
      }
    });
    return [...map.entries()].sort();
  }, [store.transactions]);

  // Max drawdown from wallet balance history
  const maxDrawdown = useMemo(() => {
    let peak = starting;
    let maxDD = 0;
    [...store.transactions].reverse().forEach((t) => {
      if (t.balance_after != null) {
        peak = Math.max(peak, t.balance_after);
        const dd = ((peak - t.balance_after) / peak) * 100;
        maxDD = Math.max(maxDD, dd);
      }
    });
    return maxDD;
  }, [store.transactions, starting]);

  const winRate = sells.length > 0 ? (wins.length / sells.length) * 100 : 0;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Analytics</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatBox label="Total Return" value={`${totalReturn >= 0 ? "+" : ""}${totalReturn.toFixed(2)}%`} color={totalReturn >= 0 ? "text-gain" : "text-loss"} icon={Percent} />
        <StatBox label="Current Equity" value={formatINR(equity)} icon={Activity} />
        <StatBox label="Win Rate" value={`${winRate.toFixed(0)}%`} color={winRate >= 50 ? "text-gain" : "text-loss"} icon={TrendingUp} />
        <StatBox label="Max Drawdown" value={`${maxDrawdown.toFixed(2)}%`} color={maxDrawdown > 10 ? "text-loss" : ""} icon={TrendingDown} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-4">
          <h2 className="font-semibold text-sm mb-3">Trade Statistics</h2>
          <div className="space-y-2 text-sm">
            <Row label="Total Orders" value={String(store.orders.length)} />
            <Row label="Executed" value={String(executed.length)} />
            <Row label="Open" value={String(store.orders.filter((o) => o.status === "OPEN").length)} />
            <Row label="Cancelled" value={String(store.orders.filter((o) => o.status === "CANCELLED").length)} />
            <Row label="Winning Trades" value={String(wins.length)} valueClass="text-gain" />
            <Row label="Losing Trades" value={String(losses.length)} valueClass="text-loss" />
            <Row label="Total Realized P&L" value={formatINR(store.getTotalRealizedPnl())} valueClass={store.getTotalRealizedPnl() >= 0 ? "text-gain" : "text-loss"} />
            <Row label="Unrealized P&L" value={formatINR(store.getUnrealizedPnl())} valueClass={store.getUnrealizedPnl() >= 0 ? "text-gain" : "text-loss"} />
          </div>
        </div>

        <div className="card p-4">
          <h2 className="font-semibold text-sm mb-3">Sector Allocation</h2>
          {store.holdings.length === 0 ? (
            <p className="text-sm text-slate-400">No holdings to analyze</p>
          ) : (
            <div className="space-y-2">
              {store.holdings.map((h) => {
                const value = (store.getLTP(h.symbol) || h.avg_price) * h.quantity;
                const pct = (value / Math.max(store.getInvestedValue(), 1)) * 100;
                return (
                  <div key={h.symbol} className="flex items-center gap-2">
                    <span className="text-xs w-20 truncate">{h.symbol}</span>
                    <div className="flex-1 h-2 bg-panel-light dark:bg-surface-dark rounded overflow-hidden">
                      <div className="h-full bg-accent-primary" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-xs text-slate-400 w-12 text-right">{pct.toFixed(1)}%</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="card p-4">
        <h2 className="font-semibold text-sm mb-3">Daily Trading Activity (Turnover)</h2>
        {dailyPnl.length === 0 ? (
          <p className="text-sm text-slate-400">No trades yet</p>
        ) : (
          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {dailyPnl.slice(-20).reverse().map(([day, amt]) => (
              <div key={day} className="flex items-center gap-2 text-sm">
                <span className="text-xs text-slate-400 w-24">{day}</span>
                <div className="flex-1 h-2 bg-panel-light dark:bg-surface-dark rounded overflow-hidden">
                  <div className="h-full bg-accent-primary" style={{ width: `${Math.min((amt / Math.max(...dailyPnl.map(([, a]) => a))) * 100, 100)}%` }} />
                </div>
                <span className="text-xs font-mono w-24 text-right">{formatINR(amt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <BenchmarkNote />
    </div>
  );
}

function BenchmarkNote() {
  const nifty = store.getQuote("NIFTY50");
  return (
    <div className="card p-4">
      <h2 className="font-semibold text-sm mb-2">Benchmark Comparison</h2>
      <p className="text-xs text-slate-400 mb-3">
        Compare your portfolio return against Nifty 50 over the same period. Nifty is currently at {nifty?.price ? formatINR(nifty.price) : "unavailable"}.
      </p>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Benchmark tracking requires storing daily Nifty closes over your session lifetime. This comparison becomes meaningful after you have traded for a few days.
      </p>
    </div>
  );
}

function StatBox({ label, value, color, icon: Icon }: { label: string; value: string; color?: string; icon: typeof TrendingUp }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4 text-slate-400" />
        <span className="text-xs text-slate-500 dark:text-slate-400">{label}</span>
      </div>
      <div className={`text-lg font-bold font-mono mt-1 ${color ?? ""}`}>{value}</div>
    </div>
  );
}

function Row({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-500 dark:text-slate-400">{label}</span>
      <span className={`font-mono ${valueClass ?? ""}`}>{value}</span>
    </div>
  );
}
