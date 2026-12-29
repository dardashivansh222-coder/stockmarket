import { useEffect, useRef, useState } from "react";
import { Search, TrendingUp } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { searchYahoo } from "@/lib/marketData";
import type { Instrument } from "@/lib/types";

export function GlobalSearch({ onSelect }: { onSelect?: (symbol: string) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Instrument[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    if (query.trim().length < 1) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setLoading(true);
      const q = query.trim().toUpperCase();
      // Local instrument DB search first
      const { data } = await supabase
        .from("instruments")
        .select("*")
        .or(`symbol.ilike.%${q}%,name.ilike.%${q}%`)
        .limit(10);
      let local = (data ?? []) as Instrument[];
      // Also hit Yahoo for anything not in local DB
      if (local.length < 5) {
        const remote = await searchYahoo(query.trim());
        const known = new Set(local.map((i) => i.symbol));
        const extras = remote.filter((r) => !known.has(r.symbol)).slice(0, 8);
        local = [...local, ...extras];
      }
      setResults(local);
      setLoading(false);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <div ref={ref} className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
      <input
        className="input pl-9"
        placeholder="Search stocks (e.g. RELIANCE, Tata, HDFC)..."
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
      />
      {open && query.trim() && (
        <div className="absolute mt-1 w-full card shadow-lg max-h-80 overflow-y-auto z-50">
          {loading && results.length === 0 && (
            <div className="px-3 py-2 text-sm text-slate-400">Searching...</div>
          )}
          {!loading && results.length === 0 && (
            <div className="px-3 py-2 text-sm text-slate-400">No matches found</div>
          )}
          {results.map((r) => (
            <button
              key={`${r.exchange}-${r.symbol}`}
              className="w-full flex items-center justify-between px-3 py-2 hover:bg-panel-light dark:hover:bg-panel-dark text-left"
              onClick={() => {
                onSelect?.(r.symbol);
                setOpen(false);
                setQuery("");
                window.dispatchEvent(new CustomEvent("open-symbol", { detail: r.symbol }));
              }}
            >
              <div className="min-w-0">
                <div className="text-sm font-medium flex items-center gap-1.5">
                  {r.symbol}
                  {r.is_index && <span className="badge bg-accent-primary/10 text-accent-primary text-[10px]">INDEX</span>}
                  {r.is_etf && <span className="badge bg-accent-warning/10 text-accent-warning text-[10px]">ETF</span>}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{r.name}</div>
              </div>
              <div className="flex items-center gap-2 ml-2 shrink-0">
                <span className="text-[10px] text-slate-400">{r.exchange}</span>
                <TrendingUp className="w-3.5 h-3.5 text-slate-400" />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
