import { useSyncExternalStore, useEffect, useState, useMemo } from "react";
import { store } from "@/lib/tradingStore";
import { supabase } from "@/lib/supabase";
import { fetchQuotes } from "@/lib/marketData";
import { formatINR, formatCompact } from "@/lib/market";
import type { Instrument, Watchlist, WatchlistItem } from "@/lib/types";
import { Plus, Trash2, Star } from "lucide-react";

export function WatchlistPage() {
  useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => Date.now()
  );
  const [lists, setLists] = useState<Watchlist[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [newName, setNewName] = useState("");
  const [addSymbol, setAddSymbol] = useState("");
  const [instruments, setInstruments] = useState<Instrument[]>([]);

  useEffect(() => {
    void (async () => {
      const { data: listsData } = await supabase.from("watchlists").select("*").order("created_at");
      const l = (listsData ?? []) as Watchlist[];
      setLists(l);
      if (l.length > 0) setActiveId(l[0].id);
      const { data: instData } = await supabase.from("instruments").select("*");
      setInstruments((instData ?? []) as Instrument[]);
    })();
  }, []);

  useEffect(() => {
    if (!activeId) return;
    void (async () => {
      const { data } = await supabase.from("watchlist_items").select("*").eq("watchlist_id", activeId);
      setItems((data ?? []) as WatchlistItem[]);
    })();
  }, [activeId]);

  const refreshQuotes = async (syms: string[]) => {
    const targets = instruments.filter((i) => syms.includes(i.symbol));
    if (targets.length > 0) {
      const q = await fetchQuotes(targets);
      // merge into store
      const merged = new Map(store.quotes);
      q.forEach((v, k) => merged.set(k, v));
      store.setQuotes(merged);
    }
  };

  const createList = async () => {
    if (!newName.trim()) return;
    const { data } = await supabase.from("watchlists").insert({ name: newName.trim() }).select().maybeSingle();
    if (data) {
      setLists((prev) => [...prev, data as Watchlist]);
      setActiveId((data as Watchlist).id);
      setNewName("");
    }
  };

  const deleteList = async (id: string) => {
    await supabase.from("watchlists").delete().eq("id", id);
    const remaining = lists.filter((l) => l.id !== id);
    setLists(remaining);
    if (activeId === id) setActiveId(remaining[0]?.id ?? null);
  };

  const addSymbolToList = async () => {
    if (!addSymbol.trim() || !activeId) return;
    const sym = addSymbol.trim().toUpperCase();
    const inst = instruments.find((i) => i.symbol === sym);
    await supabase.from("watchlist_items").insert({
      watchlist_id: activeId,
      symbol: sym,
      exchange: inst?.exchange ?? "NSE",
    });
    setItems((prev) => [...prev, { id: crypto.randomUUID(), watchlist_id: activeId, symbol: sym, exchange: inst?.exchange ?? "NSE" }]);
    setAddSymbol("");
    void refreshQuotes([sym]);
  };

  const removeSymbol = async (id: string) => {
    await supabase.from("watchlist_items").delete().eq("id", id);
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const visibleSymbols = useMemo(() => items.map((i) => i.symbol), [items]);

  useEffect(() => {
    if (visibleSymbols.length > 0) void refreshQuotes(visibleSymbols);
  }, [visibleSymbols.join(",")]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-bold mr-2">Watchlists</h1>
        {lists.map((l) => (
          <div key={l.id} className="flex items-center">
            <button
              onClick={() => setActiveId(l.id)}
              className={`px-3 py-1.5 rounded-l-md text-sm font-medium transition-colors ${
                activeId === l.id ? "bg-accent-primary text-white" : "hover:bg-panel-light dark:hover:bg-panel-dark"
              }`}
            >
              {l.name}
            </button>
            <button
              onClick={() => void deleteList(l.id)}
              className={`px-2 py-1.5 rounded-r-md transition-colors ${activeId === l.id ? "bg-accent-primary text-white" : "text-slate-400 hover:text-loss"}`}
              title="Delete watchlist"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        <div className="flex gap-1 ml-2">
          <input className="input text-xs py-1.5 w-32" placeholder="New list name" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void createList()} />
          <button className="btn-secondary px-2.5 py-1.5" onClick={() => void createList()}><Plus className="w-4 h-4" /></button>
        </div>
      </div>

      {activeId && (
        <div className="flex gap-2 items-center">
          <input
            className="input text-sm max-w-xs"
            placeholder="Add symbol (e.g. TCS)"
            value={addSymbol}
            onChange={(e) => setAddSymbol(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === "Enter" && void addSymbolToList()}
          />
          <button className="btn-primary py-1.5" onClick={() => void addSymbolToList()}>Add</button>
        </div>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border-light dark:border-border-dark">
              {["", "Symbol", "LTP", "Change", "Change %", "Volume", "Open", "High", "Low", "Prev Close", ""].map((h) => (
                <th key={h} className="table-header text-left px-3 py-2.5">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr><td colSpan={11} className="px-3 py-8 text-center text-slate-400">No symbols in this watchlist. Add one above.</td></tr>
            )}
            {items.map((item) => {
              const q = store.getQuote(item.symbol);
              const pct = q?.changePercent;
              return (
                <tr key={item.id} className="border-b border-border-light dark:border-border-dark last:border-0 hover:bg-panel-light dark:hover:bg-panel-dark">
                  <td className="px-3 py-2.5"><Star className="w-3.5 h-3.5 text-accent-warning" /></td>
                  <td className="px-3 py-2.5 font-medium">{item.symbol}</td>
                  <td className="px-3 py-2.5 font-mono">{q?.price ? formatINR(q.price) : "-"}</td>
                  <td className={`px-3 py-2.5 font-mono ${(pct ?? 0) >= 0 ? "text-gain" : "text-loss"}`}>{q?.change != null ? q.change.toFixed(2) : "-"}</td>
                  <td className={`px-3 py-2.5 font-mono ${(pct ?? 0) >= 0 ? "text-gain" : "text-loss"}`}>{pct != null ? `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%` : "-"}</td>
                  <td className="px-3 py-2.5 font-mono text-xs">{q?.volume ? formatCompact(q.volume) : "-"}</td>
                  <td className="px-3 py-2.5 font-mono text-xs">{q?.open?.toFixed(2) ?? "-"}</td>
                  <td className="px-3 py-2.5 font-mono text-xs">{q?.high?.toFixed(2) ?? "-"}</td>
                  <td className="px-3 py-2.5 font-mono text-xs">{q?.low?.toFixed(2) ?? "-"}</td>
                  <td className="px-3 py-2.5 font-mono text-xs">{q?.previousClose?.toFixed(2) ?? "-"}</td>
                  <td className="px-3 py-2.5">
                    <button onClick={() => void removeSymbol(item.id)} className="p-1 rounded text-slate-400 hover:text-loss" title="Remove">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
