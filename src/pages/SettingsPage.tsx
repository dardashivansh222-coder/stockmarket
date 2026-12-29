import { useSyncExternalStore, useState } from "react";
import { store } from "@/lib/tradingStore";
import { formatINR } from "@/lib/market";
import { ShieldCheck, RotateCcw, Wallet, Info, AlertTriangle, CheckCircle2, XCircle } from "lucide-react";

type Msg = { ok: boolean; text: string } | null;

export function SettingsPage() {
  useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => Date.now()
  );
  const [newCapital, setNewCapital] = useState("");
  const [mode, setMode] = useState<"apply" | "fresh">("apply");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const parsed = parseFloat(newCapital);
  const valid = !isNaN(parsed) && parsed >= 1000 && parsed <= 100000000;

  const applyChange = async () => {
    setConfirmOpen(false);
    const result = await store.editStartingCapital(parsed, mode);
    setMsg({ ok: result.ok, text: result.message });
    if (result.ok) setNewCapital("");
  };

  const doReset = async () => {
    setResetOpen(false);
    const result = await store.resetAccount();
    setMsg({ ok: result.ok, text: result.message });
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <h1 className="text-xl font-bold">Settings</h1>

      {msg && (
        <div className={`flex items-start gap-2 text-sm p-3 rounded-md ${msg.ok ? "bg-gain/10 text-gain" : "bg-loss/10 text-loss"}`}>
          {msg.ok ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 shrink-0 mt-0.5" />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Account summary */}
      <div className="card p-4">
        <div className="flex items-center gap-2 mb-3">
          <Wallet className="w-4 h-4 text-accent-primary" />
          <h2 className="font-semibold text-sm">Virtual Wallet</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Starting Capital</div>
            <div className="font-mono font-semibold mt-0.5">{formatINR(store.account?.starting_capital ?? 0)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Available Cash</div>
            <div className="font-mono font-semibold mt-0.5">{formatINR(store.account?.cash_balance ?? 0)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Portfolio Value</div>
            <div className="font-mono font-semibold mt-0.5">{formatINR(store.getTotalPortfolioValue())}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Invested Value</div>
            <div className="font-mono font-semibold mt-0.5">{formatINR(store.getInvestedValue())}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Realized P&L</div>
            <div className={`font-mono font-semibold mt-0.5 ${store.getTotalRealizedPnl() >= 0 ? "text-gain" : "text-loss"}`}>
              {formatINR(store.getTotalRealizedPnl())}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Unrealized P&L</div>
            <div className={`font-mono font-semibold mt-0.5 ${store.getUnrealizedPnl() >= 0 ? "text-gain" : "text-loss"}`}>
              {formatINR(store.getUnrealizedPnl())}
            </div>
          </div>
        </div>
      </div>

      {/* Edit starting capital */}
      <div className="card p-4 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-accent-primary" />
          <h2 className="font-semibold text-sm">Edit Starting Capital</h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {[50000, 100000, 500000, 1000000].map((amt) => (
            <button
              key={amt}
              className="btn-secondary text-xs py-1.5"
              onClick={() => setNewCapital(String(amt))}
            >
              {formatINR(amt)}
            </button>
          ))}
        </div>

        <div>
          <label className="text-xs text-slate-500 dark:text-slate-400">New starting capital (₹1,000 to ₹10,00,00,000)</label>
          <input
            className="input mt-1"
            type="number"
            value={newCapital}
            onChange={(e) => setNewCapital(e.target.value)}
            placeholder="e.g. 100000"
          />
        </div>

        <div className="space-y-2">
          <label className="flex items-start gap-2 text-sm cursor-pointer">
            <input
              type="radio"
              name="mode"
              checked={mode === "apply"}
              onChange={() => setMode("apply")}
              className="mt-0.5"
            />
            <span>
              <strong>Keep my current practice account.</strong> Update the starting-capital figure only. All
              transactions, holdings, orders and profit/loss history are preserved exactly as they are.
            </span>
          </label>
          <label className="flex items-start gap-2 text-sm cursor-pointer">
            <input
              type="radio"
              name="mode"
              checked={mode === "fresh"}
              onChange={() => setMode("fresh")}
              className="mt-0.5"
            />
            <span>
              <strong>Start a fresh session.</strong> This clears all orders, holdings and the transaction
              ledger, and sets the wallet to the new capital. Your history is permanently wiped — only choose
              this for a completely new practice run.
            </span>
          </label>
        </div>

        <button
          className="btn-primary"
          disabled={!valid}
          onClick={() => setConfirmOpen(true)}
        >
          Apply Starting Capital
        </button>
        {!valid && newCapital && (
          <p className="text-xs text-loss">Enter an amount between ₹1,000 and ₹10,00,00,000</p>
        )}
      </div>

      <div className="card p-4 space-y-3 border-loss/30">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-loss" />
          <h2 className="font-semibold text-sm">Danger Zone</h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Resetting the account clears all orders, holdings and ledger entries, and restores the wallet to the
          current starting capital of {formatINR(store.account?.starting_capital ?? 0)}. This cannot be undone.
        </p>
        <button className="btn-sell" onClick={() => setResetOpen(true)}>
          <RotateCcw className="w-4 h-4 inline mr-1.5" /> Reset Virtual Account
        </button>
      </div>

      <div className="card p-4 flex items-start gap-2">
        <Info className="w-4 h-4 text-accent-primary shrink-0 mt-0.5" />
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Simulation assumptions: zero brokerage (discount-broker style), charges include STT (0.025% on sell),
          exchange transaction fee (0.00322%), SEBI fee, GST (18% on brokerage+txn+SEBI) and stamp duty (0.015%
          on buy). Limit and stop orders fill when the last traded price crosses your trigger, using the
          near-live Yahoo Finance feed (may be delayed up to 15 minutes during market hours). No real broker
          connection exists anywhere in this app — every order is simulated against virtual money.
        </p>
      </div>

      {/* Confirm starting capital modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setConfirmOpen(false)}>
          <div className="card p-5 w-full max-w-md space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold">Confirm Starting Capital Change</h3>
            {mode === "apply" ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                You are updating the starting-capital figure to <strong>{formatINR(parsed)}</strong>. Your wallet
                balance, holdings, orders and complete transaction history will remain untouched. Historical
                profits and losses will not change.
              </p>
            ) : (
              <p className="text-sm text-loss">
                You are starting a <strong>fresh session</strong> with <strong>{formatINR(parsed)}</strong>. All
                current orders, holdings and transaction history will be permanently deleted. This cannot be undone.
              </p>
            )}
            <div className="flex gap-2 pt-2">
              <button className="btn-primary flex-1" onClick={() => void applyChange()}>
                {mode === "apply" ? "Yes, update figure" : "Yes, start fresh session"}
              </button>
              <button className="btn-secondary flex-1" onClick={() => setConfirmOpen(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm reset modal */}
      {resetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setResetOpen(false)}>
          <div className="card p-5 w-full max-w-md space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold">Reset Virtual Account</h3>
            <p className="text-sm text-loss">
              This clears all orders, holdings and the transaction ledger, and restores your wallet to{" "}
              {formatINR(store.account?.starting_capital ?? 0)}. This cannot be undone.
            </p>
            <div className="flex gap-2 pt-2">
              <button className="btn-sell flex-1" onClick={() => void doReset()}>Yes, reset everything</button>
              <button className="btn-secondary flex-1" onClick={() => setResetOpen(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
