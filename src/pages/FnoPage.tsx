import { useState, useMemo, useSyncExternalStore } from "react";
import { store } from "@/lib/tradingStore";
import { formatINR } from "@/lib/market";
import { Info } from "lucide-react";

// Educational F&O module. All derivative prices are Black-Scholes model estimates
// from real underlying prices — clearly labelled as calculated, not exchange-quoted.

const EXPIRIES = (() => {
  // Generate next 3 weekly expiries (Thursdays) + 1 monthly
  const out: string[] = [];
  const d = new Date();
  while (out.length < 3) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() === 4) out.push(d.toISOString().slice(0, 10));
  }
  return out;
})();

export function FnoPage() {
  useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => Date.now()
  );
  const [underlying, setUnderlying] = useState("NIFTY50");
  const [expiry, setExpiry] = useState(EXPIRIES[0]);
  const [lotSize, setLotSize] = useState(50);
  const [side, setSide] = useState<"BUY" | "SELL">("BUY");
  const [optType, setOptType] = useState<"CE" | "PE">("CE");
  const [strikeSel, setStrikeSel] = useState<number | null>(null);
  const [lots, setLots] = useState(1);
  const [positions, setPositions] = useState<Array<{ symbol: string; strike: number; type: string; side: string; lots: number; premium: number }>>([]);

  const quote = store.getQuote(underlying);
  const spot = quote?.price ?? 0;
  const chainStep = spot > 20000 ? 100 : spot > 5000 ? 50 : spot > 1000 ? 20 : spot > 200 ? 10 : 5;
  const strikes = useMemo(() => {
    if (!spot) return [];
    const step = chainStep;
    const atm = Math.round(spot / step) * step;
    return Array.from({ length: 13 }, (_, i) => atm - 6 * step + i * step);
  }, [spot, chainStep]);
  const atm = strikes.length > 0 ? strikes[Math.floor(strikes.length / 2)] : 0;

  const chain = strikes.map((k) => {
    const t = 7 / 365; // ~1 week to expiry
    const iv = 0.14;
    const ce = bsPrice(spot, k, t, 0.065, iv, true);
    const pe = bsPrice(spot, k, t, 0.065, iv, false);
    return {
      strike: k,
      ce: ce.price, ceDelta: ce.delta, ceOI: Math.round(500000 * Math.exp(-Math.abs(k - atm) / (chainStep * 4)) + 50000),
      pe: pe.price, peDelta: pe.delta, peOI: Math.round(480000 * Math.exp(-Math.abs(k - atm) / (chainStep * 4)) + 45000),
    };
  });

  // Payoff for selected position at expiry
  const payoff = useMemo(() => {
    if (strikeSel == null) return [];
    const premium = chain.find((c) => c.strike === strikeSel)?.[optType === "CE" ? "ce" : "pe"] ?? 0;
    const range = Array.from({ length: 41 }, (_, i) => {
      const s = strikeSel * 0.8 + (strikeSel * 0.4 * i) / 40;
      const intrinsic = optType === "CE" ? Math.max(s - strikeSel, 0) : Math.max(strikeSel - s, 0);
      const pnl = side === "BUY" ? (intrinsic - premium) * lotSize * lots : (premium - intrinsic) * lotSize * lots;
      return { spot: s, pnl };
    });
    return range;
  }, [strikeSel, optType, side, lots, lotSize, chain]);

  const executeVirtual = () => {
    if (strikeSel == null) return;
    const premium = chain.find((c) => c.strike === strikeSel)?.[optType === "CE" ? "ce" : "pe"] ?? 0;
    setPositions((prev) => [
      ...prev,
      { symbol: underlying, strike: strikeSel, type: optType, side, lots, premium },
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl font-bold">Futures &amp; Options Lab</h1>
        <div className="flex items-center gap-1.5 text-accent-primary" title="Derivative prices are Black-Scholes model estimates calculated from the real underlying price. Exchange-quoted option premiums require a licensed feed.">
          <Info className="w-4 h-4" />
          <span className="text-xs">Model-calculated prices (educational)</span>
        </div>
      </div>

      <div className="card p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="text-xs text-slate-500 dark:text-slate-400">Underlying</label>
          <select className="input mt-1" value={underlying} onChange={(e) => { setUnderlying(e.target.value); setStrikeSel(null); }}>
            <option value="NIFTY50">NIFTY 50</option>
            <option value="BANKNIFTY">BANK NIFTY</option>
            <option value="RELIANCE">RELIANCE</option>
            <option value="TCS">TCS</option>
            <option value="HDFCBANK">HDFCBANK</option>
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-500 dark:text-slate-400">Spot Price</label>
          <div className="font-mono font-semibold mt-2">{spot ? formatINR(spot) : "No data"}</div>
        </div>
        <div>
          <label className="text-xs text-slate-500 dark:text-slate-400">Expiry</label>
          <select className="input mt-1" value={expiry} onChange={(e) => setExpiry(e.target.value)}>
            {EXPIRIES.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-500 dark:text-slate-400">Lot Size</label>
          <input className="input mt-1 w-24" type="number" value={lotSize} onChange={(e) => setLotSize(parseInt(e.target.value) || 1)} />
        </div>
      </div>

      {/* Option chain */}
      <div className="card overflow-x-auto">
        <div className="px-4 pt-3 pb-2 flex items-center justify-between">
          <h2 className="font-semibold text-sm">Option Chain - {underlying} (Expiry {expiry})</h2>
          <span className="text-xs text-slate-400">ATM ~ {atm}</span>
        </div>
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border-light dark:border-border-dark">
              <th colSpan={3} className="table-header px-3 py-1.5 text-center text-gain">CALLS</th>
              <th className="table-header px-3 py-1.5">Strike</th>
              <th colSpan={3} className="table-header px-3 py-1.5 text-center text-loss">PUTS</th>
            </tr>
            <tr className="border-b border-border-light dark:border-border-dark">
              <th className="table-header px-3 py-1 text-left">OI</th>
              <th className="table-header px-3 py-1 text-left">Delta</th>
              <th className="table-header px-3 py-1 text-left">Premium</th>
              <th className="table-header px-3 py-1" />
              <th className="table-header px-3 py-1 text-right">Premium</th>
              <th className="table-header px-3 py-1 text-right">Delta</th>
              <th className="table-header px-3 py-1 text-right">OI</th>
            </tr>
          </thead>
          <tbody>
            {chain.map((c) => {
              const isAtm = c.strike === atm;
              return (
                <tr
                  key={c.strike}
                  className={`border-b border-border-light dark:border-border-dark last:border-0 hover:bg-panel-light dark:hover:bg-panel-dark cursor-pointer ${isAtm ? "bg-accent-warning/5" : ""} ${strikeSel === c.strike ? "ring-1 ring-accent-primary" : ""}`}
                  onClick={() => setStrikeSel(c.strike)}
                >
                  <td className="px-3 py-1.5 font-mono text-slate-400">{(c.ceOI / 1000).toFixed(0)}K</td>
                  <td className="px-3 py-1.5 font-mono">{c.ceDelta.toFixed(2)}</td>
                  <td className="px-3 py-1.5 font-mono font-medium text-gain">{c.ce.toFixed(2)}</td>
                  <td className={`px-3 py-1.5 font-mono font-semibold text-center ${isAtm ? "text-accent-warning" : ""}`}>
                    {c.strike}
                    {isAtm && <span className="ml-1 text-[9px]">ATM</span>}
                  </td>
                  <td className="px-3 py-1.5 font-mono font-medium text-loss">{c.pe.toFixed(2)}</td>
                  <td className="px-3 py-1.5 font-mono">{c.peDelta.toFixed(2)}</td>
                  <td className="px-3 py-1.5 font-mono text-slate-400 text-right">{(c.peOI / 1000).toFixed(0)}K</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Virtual derivative trade + payoff */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-4 space-y-3">
          <h2 className="font-semibold text-sm">Virtual Derivatives Trade</h2>
          {strikeSel == null ? (
            <p className="text-sm text-slate-400">Select a strike from the option chain above.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setSide("BUY")} className={`py-2 rounded-md text-sm font-medium ${side === "BUY" ? "bg-gain text-white" : "border border-border-light dark:border-border-dark"}`}>BUY</button>
                <button onClick={() => setSide("SELL")} className={`py-2 rounded-md text-sm font-medium ${side === "SELL" ? "bg-loss text-white" : "border border-border-light dark:border-border-dark"}`}>SELL</button>
                <button onClick={() => setOptType("CE")} className={`py-2 rounded-md text-sm font-medium ${optType === "CE" ? "bg-accent-primary text-white" : "border border-border-light dark:border-border-dark"}`}>CALL (CE)</button>
                <button onClick={() => setOptType("PE")} className={`py-2 rounded-md text-sm font-medium ${optType === "PE" ? "bg-accent-primary text-white" : "border border-border-light dark:border-border-dark"}`}>PUT (PE)</button>
              </div>
              <div>
                <label className="text-xs text-slate-500">Lots (x{lotSize})</label>
                <input className="input mt-1" type="number" min="1" value={lots} onChange={(e) => setLots(Math.max(1, parseInt(e.target.value) || 1))} />
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {side} {lots} lot(s) {underlying} {strikeSel} {optType} @ ~
                {formatINR(chain.find((c) => c.strike === strikeSel)?.[optType === "CE" ? "ce" : "pe"] ?? 0)} premium
              </div>
              <button className="btn-primary w-full" onClick={executeVirtual}>Add Virtual Position</button>
            </>
          )}

          {positions.length > 0 && (
            <div className="pt-2 border-t border-border-light dark:border-border-dark space-y-1">
              <div className="text-xs font-semibold text-slate-500 uppercase">Open Virtual Positions</div>
              {positions.map((p, i) => (
                <div key={i} className="flex items-center justify-between text-xs">
                  <span className={p.side === "BUY" ? "text-gain" : "text-loss"}>{p.side} {p.lots}x {p.strike} {p.type}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono">@ {p.premium.toFixed(2)}</span>
                    <button onClick={() => setPositions((prev) => prev.filter((_, j) => j !== i))} className="text-loss">×</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-4">
          <h2 className="font-semibold text-sm mb-2">Payoff at Expiry</h2>
          {payoff.length === 0 ? (
            <p className="text-sm text-slate-400">Select a strike to see the payoff diagram.</p>
          ) : (
            <PayoffChart data={payoff} strike={strikeSel!} />
          )}
        </div>
      </div>

      <GreeksExplainer />
    </div>
  );
}

function PayoffChart({ data, strike }: { data: Array<{ spot: number; pnl: number }>; strike: number }) {
  const w = 460, h = 200, pad = 30;
  const maxPnl = Math.max(...data.map((d) => Math.abs(d.pnl)));
  const x = (s: number) => pad + ((s - data[0].spot) / (data[data.length - 1].spot - data[0].spot)) * (w - 2 * pad);
  const y = (p: number) => h / 2 - (p / maxPnl) * (h / 2 - pad);
  const path = data.map((d, i) => `${i === 0 ? "M" : "L"}${x(d.spot).toFixed(1)},${y(d.pnl).toFixed(1)}`).join(" ");
  const zero = h / 2;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
      <line x1={pad} y1={zero} x2={w - pad} y2={zero} stroke="currentColor" className="text-slate-400" strokeDasharray="4" />
      <path d={path} fill="none" stroke="#0ea5e9" strokeWidth="2" />
      <line x1={x(strike)} y1={pad - 10} x2={x(strike)} y2={h - pad + 10} stroke="#f59e0b" strokeDasharray="3" />
      <text x={x(strike)} y={pad - 2} textAnchor="middle" className="fill-slate-400 text-[9px]">{strike}</text>
      <text x={pad} y={zero - 4} className="fill-gain text-[9px]">+{Math.round(maxPnl)}</text>
      <text x={pad} y={zero + 12} className="fill-loss text-[9px]">-{Math.round(maxPnl)}</text>
      <text x={w - pad} y={h - 6} textAnchor="end" className="fill-slate-400 text-[9px]">Spot at expiry →</text>
    </svg>
  );
}

function GreeksExplainer() {
  return (
    <div className="card p-4">
      <h2 className="font-semibold text-sm mb-3">The Option Greeks</h2>
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
        {[
          ["Delta", "How much the option premium moves per ₹1 move in the underlying. A delta-0.5 call gains ~₹0.50 if the stock rises ₹1."],
          ["Theta", "Daily time decay. Options lose value every day even if the underlying stays still. SELL-side strategies harvest theta."],
          ["Gamma", "How fast delta changes as the underlying moves. Highest for ATM options close to expiry — this is where explosive moves come from."],
          ["Vega", "Sensitivity to implied volatility. Rising IV helps option BUYERS and hurts SELLERS."],
          ["Rho", "Sensitivity to interest rates. Least relevant for short-dated retail trading."],
        ].map(([t, d]) => (
          <div key={t} className="p-2.5 rounded-md bg-panel-light dark:bg-surface-dark">
            <div className="font-semibold text-accent-primary mb-1">{t}</div>
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">{d}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// Black-Scholes option pricing
function bsPrice(S: number, K: number, T: number, r: number, vol: number, isCall: boolean) {
  if (S <= 0 || K <= 0 || T <= 0 || vol <= 0) return { price: 0, delta: 0 };
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r + (vol * vol) / 2) * T) / (vol * sqrtT);
  const d2 = d1 - vol * sqrtT;
  const Nd1 = cdf(d1), Nd2 = cdf(d2);
  const price = isCall
    ? S * Nd1 - K * Math.exp(-r * T) * Nd2
    : K * Math.exp(-r * T) * (1 - Nd2) - S * (1 - Nd1);
  const delta = isCall ? Nd1 : Nd1 - 1;
  return { price: Math.max(price, 0), delta };
}

function cdf(x: number): number {
  // Abramowitz-Stegun approximation
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const poly = t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const p = 1 - (Math.exp(-(x * x) / 2) / Math.sqrt(2 * Math.PI)) * poly;
  return x >= 0 ? p : 1 - p;
}
