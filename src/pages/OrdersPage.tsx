import { useSyncExternalStore, useState } from "react";
import { store } from "@/lib/tradingStore";
import { formatINR } from "@/lib/market";
import type { Order } from "@/lib/types";
import { XCircle, Pencil } from "lucide-react";

export function OrdersPage() {
  useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => Date.now()
  );
  const [tab, setTab] = useState<"OPEN" | "EXECUTED" | "ALL">("OPEN");
  const [editing, setEditing] = useState<Order | null>(null);
  const [editQty, setEditQty] = useState("");
  const [editLimit, setEditLimit] = useState("");
  const [editStop, setEditStop] = useState("");

  const orders = store.orders.filter((o) =>
    tab === "ALL" ? true : tab === "OPEN" ? o.status === "OPEN" : o.status === "EXECUTED"
  );

  const startEdit = (o: Order) => {
    setEditing(o);
    setEditQty(String(o.quantity));
    setEditLimit(o.limit_price?.toString() ?? "");
    setEditStop(o.stop_price?.toString() ?? "");
  };

  const saveEdit = async () => {
    if (!editing) return;
    const updates: { quantity?: number; limit_price?: number; stop_price?: number } = {};
    if (editQty) updates.quantity = parseInt(editQty);
    if (editLimit) updates.limit_price = parseFloat(editLimit);
    if (editStop) updates.stop_price = parseFloat(editStop);
    await store.modifyOrder(editing.id, updates);
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Orders</h1>
        <div className="flex gap-1">
          {(["OPEN", "EXECUTED", "ALL"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                tab === t ? "bg-accent-primary text-white" : "hover:bg-panel-light dark:hover:bg-panel-dark"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border-light dark:border-border-dark">
              {["Time", "Symbol", "Side", "Type", "Qty", "Price", "Status", "Filled", "Charges", "Actions"].map((h) => (
                <th key={h} className="table-header text-left px-3 py-2.5">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 && (
              <tr><td colSpan={10} className="px-3 py-8 text-center text-slate-400">No {tab.toLowerCase()} orders</td></tr>
            )}
            {orders.map((o) => (
              <tr key={o.id} className="border-b border-border-light dark:border-border-dark last:border-0 hover:bg-panel-light dark:hover:bg-panel-dark">
                <td className="px-3 py-2.5 text-xs text-slate-400">{new Date(o.created_at).toLocaleString("en-IN", { hour12: false })}</td>
                <td className="px-3 py-2.5 font-medium">{o.symbol}</td>
                <td className={`px-3 py-2.5 font-semibold ${o.side === "BUY" ? "text-gain" : "text-loss"}`}>{o.side}</td>
                <td className="px-3 py-2.5 text-xs">{o.order_type}</td>
                <td className="px-3 py-2.5 font-mono">{o.quantity}</td>
                <td className="px-3 py-2.5 font-mono text-xs">
                  {o.order_type === "MARKET" ? "MKT" : `L:${o.limit_price ?? "-"} S:${o.stop_price ?? "-"}`}
                </td>
                <td className="px-3 py-2.5">
                  <StatusBadge status={o.status} />
                </td>
                <td className="px-3 py-2.5 font-mono text-xs">
                  {o.filled_quantity > 0 ? `${o.filled_quantity} @ ${o.filled_price?.toFixed(2)}` : "-"}
                </td>
                <td className="px-3 py-2.5 font-mono text-xs">{o.charges > 0 ? formatINR(o.charges) : "-"}</td>
                <td className="px-3 py-2.5">
                  {o.status === "OPEN" && (
                    <div className="flex items-center gap-1">
                      <button onClick={() => startEdit(o)} className="p-1.5 rounded hover:bg-panel-light dark:hover:bg-panel-dark" title="Modify">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => void store.cancelOrder(o.id)} className="p-1.5 rounded hover:bg-loss/10 text-loss" title="Cancel">
                        <XCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setEditing(null)}>
          <div className="card p-5 w-full max-w-sm space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold">Modify Order - {editing.symbol}</h3>
            <div>
              <label className="text-xs text-slate-500">Quantity</label>
              <input className="input mt-1" type="number" value={editQty} onChange={(e) => setEditQty(e.target.value)} />
            </div>
            {editing.order_type !== "SL-M" && (
              <div>
                <label className="text-xs text-slate-500">Limit Price</label>
                <input className="input mt-1" type="number" value={editLimit} onChange={(e) => setEditLimit(e.target.value)} />
              </div>
            )}
            {(editing.order_type === "SL" || editing.order_type === "SL-M") && (
              <div>
                <label className="text-xs text-slate-500">Trigger Price</label>
                <input className="input mt-1" type="number" value={editStop} onChange={(e) => setEditStop(e.target.value)} />
              </div>
            )}
            <div className="flex gap-2 pt-2">
              <button className="btn-primary flex-1" onClick={saveEdit}>Save</button>
              <button className="btn-secondary flex-1" onClick={() => setEditing(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: Order["status"] }) {
  const styles = {
    OPEN: "bg-accent-warning/10 text-accent-warning",
    EXECUTED: "bg-gain/10 text-gain",
    CANCELLED: "bg-slate-500/10 text-slate-500",
    REJECTED: "bg-loss/10 text-loss",
  };
  return <span className={`badge ${styles[status]}`}>{status}</span>;
}
