import { useSyncExternalStore } from "react";
import { store } from "@/lib/tradingStore";
import { formatINR, formatCompact } from "@/lib/market";
import { PieChart, Wallet } from "lucide-react";

export function PortfolioPage() {
  useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => Date.now()
  );

  const holdings = store.holdings;
  const invested = holdings.reduce((s, h) => s + h.avg_price * h.quantity, 0);
  const currentValue = store.getInvestedValue();
  const totalPnl = currentValue - invested;
  const dailyPnl = store.getDailyPnl();
  const totalValue = store.getTotalPortfolioValue();

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Portfolio</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Portfolio Value" value={formatINR(totalValue)} />
        <StatCard label="Total Investment" value={formatINR(invested)} />
        <StatCard label="Current Value" value={formatINR(currentValue)} />
        <StatCard label="Total P&L" value={formatINR(totalPnl)} color={totalPnl >= 0 ? "text-gain" : "text-loss"} />
      </div>

      <div className="card p-4">
        <div className="flex items-center gap-2 mb-2">
          <Wallet className="w-4 h-4 text-accent-primary" />
          <span className="text-sm font-semibold">Today's P&L</span>
        </div>
        <div className={`text-2xl font-bold font-mono ${dailyPnl >= 0 ? "text-gain" : "text-loss"}`}>
          {formatINR(dailyPnl)}
        </div>
      </div>

      <HoldingsTable holdings={holdings} totalValue={totalValue} />
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
      <div className={`text-lg font-bold font-mono mt-1 ${color ?? ""}`}>{value}</div>
    </div>
  );
}

function HoldingsTable({ holdings, totalValue }: { holdings: typeof store.holdings; totalValue: number }) {
  if (holdings.length === 0) {
    return (
      <div className="card p-8 text-center text-sm text-slate-400">
        No holdings yet. Place a BUY order from the Trade page to get started.
      </div>
    );
  }
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border-light dark:border-border-dark">
            {["Stock", "Qty", "Avg Price", "LTP", "Invested", "Current Value", "P&L", "Day P&L", "Allocation"].map((h) => (
              <th key={h} className="table-header text-left px-3 py-2.5">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {holdings.map((h) => {
            const quote = store.getQuote(h.symbol);
            const ltp = quote?.price ?? h.avg_price;
            const invested = h.avg_price * h.quantity;
            const value = ltp * h.quantity;
            const pnl = value - invested;
            const pnlPct = invested > 0 ? (pnl / invested) * 100 : 0;
            const dayPnl = quote?.previousClose ? (ltp - quote.previousClose) * h.quantity : 0;
            const allocation = totalValue > 0 ? (value / totalValue) * 100 : 0;
            return (
              <tr key={h.symbol} className="border-b border-border-light dark:border-border-dark last:border-0 hover:bg-panel-light dark:hover:bg-panel-dark">
                <td className="px-3 py-2.5 font-medium">{h.symbol}</td>
                <td className="px-3 py-2.5 font-mono">{h.quantity}</td>
                <td className="px-3 py-2.5 font-mono">{h.avg_price.toFixed(2)}</td>
                <td className="px-3 py-2.5 font-mono">{ltp.toFixed(2)}</td>
                <td className="px-3 py-2.5 font-mono">{formatINR(invested)}</td>
                <td className="px-3 py-2.5 font-mono">{formatINR(value)}</td>
                <td className={`px-3 py-2.5 font-mono ${pnl >= 0 ? "text-gain" : "text-loss"}`}>
                  {formatINR(pnl)}
                  <div className="text-[10px] opacity-70">{pnlPct >= 0 ? "+" : ""}{pnlPct.toFixed(2)}%</div>
                </td>
                <td className={`px-3 py-2.5 font-mono ${dayPnl >= 0 ? "text-gain" : "text-loss"}`}>{formatINR(dayPnl)}</td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-1.5 bg-panel-light dark:bg-surface-dark rounded overflow-hidden">
                      <div className="h-full bg-accent-primary" style={{ width: `${allocation}%` }} />
                    </div>
                    <span className="text-xs text-slate-400">{allocation.toFixed(1)}%</span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
