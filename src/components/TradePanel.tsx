import { useState } from "react";
import { formatINR } from "@/lib/market";
import { store } from "@/lib/tradingStore";
import type { OrderSide, OrderType } from "@/lib/types";
import { useSyncExternalStore } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";

export function TradePanel({ symbol, exchange }: { symbol: string; exchange: string }) {
  useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => Date.now()
  );
  const [side, setSide] = useState<OrderSide>("BUY");
  const [orderType, setOrderType] = useState<OrderType>("MARKET");
  const [quantity, setQuantity] = useState("");
  const [limitPrice, setLimitPrice] = useState("");
  const [stopPrice, setStopPrice] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const quote = store.getQuote(symbol);
  const ltp = quote?.price ?? 0;
  const qty = parseInt(quantity) || 0;
  const refPrice = orderType === "MARKET" ? ltp : parseFloat(limitPrice) || ltp;
  const estValue = qty * refPrice;

  const submit = async () => {
    setMsg(null);
    const result = await store.placeOrder({
      symbol,
      exchange,
      side,
      order_type: orderType,
      quantity: qty,
      limit_price: limitPrice ? parseFloat(limitPrice) : null,
      stop_price: stopPrice ? parseFloat(stopPrice) : null,
    });
    setMsg({ ok: result.ok, text: result.message });
    if (result.ok) {
      setQuantity("");
      setLimitPrice("");
      setStopPrice("");
    }
  };

  return (
    <div className="card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">Place Order</h3>
        <span className="text-xs text-slate-400">{symbol}</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => setSide("BUY")}
          className={`py-2 rounded-md font-medium text-sm transition-colors ${side === "BUY" ? "bg-gain text-white" : "border border-border-light dark:border-border-dark"}`}
        >
          BUY
        </button>
        <button
          onClick={() => setSide("SELL")}
          className={`py-2 rounded-md font-medium text-sm transition-colors ${side === "SELL" ? "bg-loss text-white" : "border border-border-light dark:border-border-dark"}`}
        >
          SELL
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {(["MARKET", "LIMIT", "SL", "SL-M"] as OrderType[]).map((t) => (
          <button
            key={t}
            onClick={() => setOrderType(t)}
            className={`py-1.5 rounded text-xs font-medium transition-colors ${
              orderType === t ? "bg-accent-primary text-white" : "border border-border-light dark:border-border-dark"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="text-xs flex justify-between text-slate-500 dark:text-slate-400">
        <span>LTP</span>
        <span className="font-mono">{ltp ? formatINR(ltp) : "No data"}</span>
      </div>

      <div>
        <label className="text-xs text-slate-500 dark:text-slate-400">Quantity</label>
        <input
          className="input mt-1"
          type="number"
          min="1"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="0"
        />
      </div>

      {(orderType === "LIMIT" || orderType === "SL") && (
        <div>
          <label className="text-xs text-slate-500 dark:text-slate-400">Limit Price</label>
          <input
            className="input mt-1"
            type="number"
            value={limitPrice}
            onChange={(e) => setLimitPrice(e.target.value)}
            placeholder={ltp ? ltp.toFixed(2) : "0.00"}
          />
        </div>
      )}

      {(orderType === "SL" || orderType === "SL-M") && (
        <div>
          <label className="text-xs text-slate-500 dark:text-slate-400">Trigger Price</label>
          <input
            className="input mt-1"
            type="number"
            value={stopPrice}
            onChange={(e) => setStopPrice(e.target.value)}
            placeholder="0.00"
          />
        </div>
      )}

      <div className="pt-2 border-t border-border-light dark:border-border-dark space-y-1 text-xs">
        <div className="flex justify-between">
          <span className="text-slate-500">Order Value</span>
          <span className="font-mono">{estValue ? formatINR(estValue) : "-"}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Available Cash</span>
          <span className="font-mono">{store.account ? formatINR(store.account.cash_balance) : "-"}</span>
        </div>
      </div>

      <button
        onClick={submit}
        disabled={qty <= 0 || (orderType === "MARKET" && !ltp)}
        className={`w-full py-2.5 rounded-md font-semibold text-sm ${side === "BUY" ? "btn-buy" : "btn-sell"}`}
      >
        {side} {qty || ""} {symbol}
      </button>

      {msg && (
        <div className={`flex items-start gap-2 text-xs p-2 rounded ${msg.ok ? "bg-gain/10 text-gain" : "bg-loss/10 text-loss"}`}>
          {msg.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
          <span>{msg.text}</span>
        </div>
      )}

      <p className="text-[10px] text-slate-400 leading-relaxed">
        Simulated execution. Limit/SL orders fill when LTP crosses your trigger based on delayed price feed. Charges applied: STT, exchange txn, GST, SEBI, stamp duty (discount broker model).
      </p>
    </div>
  );
}
